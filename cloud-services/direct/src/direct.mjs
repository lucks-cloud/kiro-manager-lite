import { createServer } from 'node:http'
import { createConnection } from 'node:net'
import { connect as tlsConnect } from 'node:tls'
import { once } from 'node:events'
import { forward, loadKeyPair } from './directChannel.mjs'
import { build, log, outbound } from './logger.mjs'

// 直连服务：加密传输。桌面端用后端公钥协商出 AES-256-GCM 会话密钥，请求在加密通道内发送（见 directChannel.mjs）。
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

function reject(socket, status, headers = '') {
  socket.once('error', () => socket.destroy())
  socket.end(`HTTP/1.1 ${status}\r\n${headers}Connection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy())
}
// 后台停止服务时的握手应答，与中继一致。
const stoppedHeader = 'X-Kiro-Service: stopped\r\n'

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
    if (admin?.running === false) return reject(client, '503 Service Unavailable', stoppedHeader)

    const domain = (req.headers.host ?? '').split(':')[0].toLowerCase()
    const proxy = admin?.proxy
    const controller = new AbortController()
    const readBase = client.bytesRead
    let writtenBase = 0
    let channel, record, sampler, probe
    let upgraded = false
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
      probe?.destroy()
      channel?.close()
      const up = ready ? Math.max(0, client.bytesRead - readBase) : 0
      const down = ready ? Math.max(0, client.bytesWritten - writtenBase) : 0
      if (!client.destroyed && !upgraded && !client.readableEnded) reject(client, '502 Bad Gateway')
      else client.destroy()
      try { record?.end(status, up, down) } catch { log.error('连接记录写入失败') }
    }
    tunnels.add(end)
    client.once('close', () => end(ready ? 'done' : 'interrupted'))
    client.once('end', () => { if (!ready) end('interrupted') })

    function onReady() {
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
          try { record.progress(idle, up, down) } catch { log.error('连接记录写入失败') }
        }, 1000).unref()
      }
    }

    async function start() {
      // v1 客户端收到 101 就视为测试成功。先完成上游 TLS，再复用该连接处理握手。
      if (operation === 'test') {
        probe = await makeUpstream(host, proxy, controller.signal)
        if (done) return probe.destroy()
      }
      upgraded = true
      client.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: ' +
        tunnelProtocol + '\r\nX-Kiro-Cloud-Mode: ' + mode + '\r\n\r\n')
      writtenBase = client.bytesWritten

      channel = await forward(client, {
        privateKey: keys.privateKey,
        preconnected: probe,
        signal: controller.signal,
        host,
        resolveHost: target,
        connectUpstream: (name, signal) => makeUpstream(name, proxy, signal),
        onReady,
        onPrincipal(value) { try { record?.principal(value) } catch { /* 记录失败不影响转发 */ } }
      })
      if (done) channel.close()
    }
    start().catch(() => end('failed'))
  })

  server.interrupt = () => { for (const end of tunnels) end('interrupted') }
  // 后台停止服务时断开进行中的直连隧道。
  const unstop = admin?.onStop?.(server.interrupt)
  server.once('close', () => { unstop?.(); base.close() })
  return server
}

// 取得到 Kiro 的 TLS 连接：直连或经住宅代理建立裸连接后，在其上做 TLS 并校验上游证书。
async function connectUpstream(host, proxy, dial, dialProxy, signal) {
  let raw
  if (proxy) {
    raw = await dialProxy(proxy, host, signal)
    raw.setNoDelay(true)
  } else {
    raw = dial({ host, port: 443, noDelay: true })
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
  let server
  try {
    server = createDirectService(base, process.env.DIRECT_HOSTS, {
      admin, target, dial: createConnection, dialProxy, keys
    })
  } catch (e) {
    log.error(/DIRECT_HOSTS/.test(e.message)
      ? 'DIRECT_HOSTS 缺失或格式错误。请在 .env 里设为逗号分隔的域名，不带协议、端口和路径，例如 direct.example.org'
      : '启动失败：' + e.message)
    process.exit(1)
  }
  server.once('error', e => {
    log.error('监听 0.0.0.0:8080 失败：' + e.message)
    process.exit(1)
  })
  server.listen(8080, '0.0.0.0', () => {
    const hosts = process.env.DIRECT_HOSTS.split(',').map(name => name.trim().toLowerCase()).join('、')
    log.info('已启动 v' + build.version + '，监听 0.0.0.0:8080，域名：' + hosts + '，服务' +
      (admin.running ? '运行中' : '已停止') + '，出站：' + outbound(admin.proxy))
    if (!admin.running) log.warn('服务处于停止状态，隧道请求会返回 503，可在后台顶部点「启动服务」恢复')
  })
  process.once('SIGTERM', () => {
    log.info('收到退出信号，断开进行中的连接后关闭')
    server.interrupt()
    base.interrupt()
    server.close()
  })
}
