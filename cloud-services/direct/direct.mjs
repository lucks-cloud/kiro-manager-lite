import { createServer } from 'node:http'
import { createConnection } from 'node:net'
import { connect as tlsConnect } from 'node:tls'
import { once } from 'node:events'
import { forward, loadKeyPair } from './directChannel.mjs'

// 直连服务：后端是明文端点，可解密令牌 / API Key / 对话用于精准排查。
const mode = 'direct-v1'
const tunnelProtocol = 'kiro-direct-v1'
const operations = new Set(['login', 'import', 'models', 'chat', 'test'])

function domains(input) {
  const names = (input || '').toLowerCase().split(',').map(s => s.trim())
  for (const name of names) {
    if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name) ||
        name.length > 253) {
      throw new Error('Invalid direct domain in DIRECT_HOSTS')
    }
  }
  return new Set(names)
}

function reject(socket, status) {
  socket.once('error', () => socket.destroy())
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy())
}

// base 承载 /admin 管理后台与连接记录（server.mjs 的 createRelay）；本服务自己处理 /healthz、/v1/mode 与加密隧道。
export function createDirectService(base, hostList, deps) {
  const { admin, target, dial, dialProxy, keys } = deps
  // 默认与 Kiro 建立 TLS；测试可注入自定义上游，隔离真实网络。
  const makeUpstream = deps.makeUpstream ?? ((host, proxy, signal) => connectUpstream(host, proxy, dial, dialProxy, signal))
  const hosts = domains(hostList)
  const accepts = req => hosts.has(req.headers.host?.toLowerCase())
  const tunnels = new Set()

  const server = createServer({ maxHeaderSize: 8192, headersTimeout: 10000, requestTimeout: 15000 }, (req, res) => {
    if (req.method === 'GET' && req.url === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify({ ok: true, protocol: tunnelProtocol, mode }))
    }
    // 桌面端据此判断地址模式并取得用于协商会话密钥的后端公钥。
    if (req.method === 'GET' && req.url === '/v1/mode') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify({
        ok: true, mode: 'direct', protocol: tunnelProtocol, key: keys.raw.toString('base64url')
      }))
    }
    if (!accepts(req)) return res.writeHead(421, { Connection: 'close' }).end()
    base.emit('request', req, res)
  })
  server.maxConnections = base.maxConnections
  server.on('connect', (...args) => base.emit('connect', ...args))

  server.on('upgrade', (req, client, head) => {
    client.on('error', () => client.destroy())
    const host = target(req.url)
    const operation = req.headers['x-kiro-operation']
    if (!host || !accepts(req) || req.method !== 'GET' || req.headers.upgrade !== tunnelProtocol ||
        req.headers.origin !== undefined || req.headers['transfer-encoding'] ||
        req.headers['content-length'] || head.length || !operations.has(operation)) {
      return reject(client, '400 Bad Request')
    }

    const domain = (req.headers.host ?? '').split(':')[0].toLowerCase()
    const proxy = admin?.proxy
    const controller = new AbortController()
    const readBase = client.bytesRead
    let writtenBase = 0
    let channel, record, sampler
    let ready = false
    let done = false
    const debugId = operation !== 'test' ? req.headers['x-kiro-debug-id'] : undefined
    try {
      record = admin?.begin(/^[a-z0-9.-]{1,253}$/.test(domain) ? domain : '-', req.url,
        proxy ? 'proxy' : 'direct', operation, debugId)
    } catch { return reject(client, '503 Service Unavailable') }
    const timer = setTimeout(() => end('timeout'), 15000)
    function end(status) {
      if (done) return
      done = true
      clearTimeout(timer)
      clearInterval(sampler)
      tunnels.delete(end)
      controller.abort()
      channel?.close()
      const up = ready ? Math.max(0, client.bytesRead - readBase) : 0
      const down = ready ? Math.max(0, client.bytesWritten - writtenBase) : 0
      if (!client.destroyed && !ready) reject(client, '502 Bad Gateway')
      else client.destroy()
      try { record?.end(status, up, down) } catch { console.error('Connection metadata write failed') }
    }
    tunnels.add(end)
    client.once('close', () => end(ready ? 'done' : 'interrupted'))

    // 101 后进入握手；内层请求的明文在后端解密，不在握手阶段发送任何业务字节。
    client.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: ' +
      tunnelProtocol + '\r\nX-Kiro-Cloud-Mode: ' + mode + '\r\n\r\n')
    writtenBase = client.bytesWritten

    forward(client, {
      privateKey: keys.privateKey,
      signal: controller.signal,
      host,
      resolveHost: target,
      connectUpstream: (name, signal) => makeUpstream(name, proxy, signal),
      onReady() {
        if (done) return
        clearTimeout(timer)
        // 隧道内可能先后连接业务主机与刷新端点，连接寿命以客户端为准。
        client.setTimeout(300_000, () => end('timeout'))
        record?.ready()
        ready = true
        if (record) {
          let up = 0, down = 0, changed = Date.now(), idle = false
          sampler = setInterval(() => {
            const sent = client.bytesRead - readBase
            const received = client.bytesWritten - writtenBase
            if (sent !== up || received !== down) {
              up = sent; down = received; changed = Date.now(); idle = false
            } else if (!idle && Date.now() - changed >= 3000) {
              idle = true
            } else return
            try { record.progress(idle, up, down) } catch { console.error('Connection metadata write failed') }
          }, 1000).unref()
        }
      },
      onPrincipal(value) { try { record?.principal(value) } catch { /* 记录失败不影响转发 */ } }
    }).then(result => {
      channel = result
      if (done) result.close()
    }).catch(() => end('failed'))
  })

  server.interrupt = () => { for (const end of tunnels) end('interrupted') }
  server.once('close', () => base.close())
  return server
}

// 取得到 Kiro 的 TLS 连接：直连或经住宅代理建立裸连接后，在其上做 TLS 并校验上游证书。
async function connectUpstream(host, proxy, dial, dialProxy, signal) {
  let raw
  if (proxy) {
    raw = await dialProxy(proxy, host, signal)
  } else {
    raw = dial({ host, port: 443 })
    try {
      await once(raw, 'connect', { signal })
    } catch (error) {
      raw.destroy()
      throw error
    }
  }
  try {
    const remote = tlsConnect({ socket: raw, servername: host, rejectUnauthorized: true, ALPNProtocols: ['http/1.1'] })
    remote.once('error', () => remote.destroy())
    await once(remote, 'secureConnect', { signal })
    return remote
  } catch (error) {
    raw.destroy()
    throw error
  }
}

if (import.meta.main) {
  process.umask(0o077)
  // 管理后台、存储、住宅代理出口与上游白名单都在本项目内，随镜像一起构建。
  const { createRelay, target } = await import('./server.mjs')
  const { dialProxy } = await import('./outbound.mjs')
  const { createAdmin } = await import('./admin.mjs')
  const { openStore } = await import('./storage.mjs')
  const { join } = await import('node:path')
  const dir = '/app/data'
  const admin = createAdmin(openStore(dir))
  const base = createRelay(createConnection, admin)
  const keys = loadKeyPair(join(dir, 'direct.key'))
  const server = createDirectService(base, process.env.DIRECT_HOSTS, {
    admin, target, dial: createConnection, dialProxy, keys
  })
  server.listen(8080, '0.0.0.0')
  process.once('SIGTERM', () => {
    server.interrupt()
    base.interrupt()
    server.close()
  })
}
