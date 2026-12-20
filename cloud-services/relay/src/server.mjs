import { createServer } from 'node:http'
import { createConnection } from 'node:net'
import { once } from 'node:events'
import { createAdmin } from './admin.mjs'
import { openStore } from './storage.mjs'
import { dialProxy } from './outbound.mjs'
import { build, log, outbound } from './logger.mjs'
import { pathToFileURL } from 'node:url'

const protocol = 'kiro-tls-v1'
const regions = new Set([
  'us-east-1', 'us-east-2', 'us-west-1', 'us-west-2', 'ca-central-1', 'ca-west-1',
  'eu-central-1', 'eu-central-2', 'eu-west-1', 'eu-west-2', 'eu-west-3', 'eu-north-1',
  'eu-south-1', 'eu-south-2', 'ap-east-1', 'ap-east-2', 'ap-northeast-1',
  'ap-northeast-2', 'ap-northeast-3', 'ap-southeast-1', 'ap-southeast-2', 'ap-southeast-3',
  'ap-southeast-4', 'ap-southeast-5', 'ap-southeast-6', 'ap-southeast-7', 'ap-south-1',
  'ap-south-2', 'sa-east-1', 'me-south-1', 'me-central-1', 'af-south-1', 'il-central-1',
  'mx-central-1'
])

// 只接受服务代号和已知区域，绝不接受 URL、端口、IP 或客户端提供的主机名。
export function target(path) {
  if (path === '/v1/tunnel/portal') return 'app.kiro.dev'
  if (path === '/v1/tunnel/auth') return 'prod.us-east-1.auth.desktop.kiro.dev'
  const match = /^\/v1\/tunnel\/(oidc|codewhisperer|q|runtime|management)\/([a-z0-9-]+)$/.exec(path)
  if (!match || !regions.has(match[2])) return null
  const [, service, region] = match
  const suffix = service === 'runtime' || service === 'management' ? 'kiro.dev' : 'amazonaws.com'
  return `${service}.${region}.${suffix}`
}

function reject(socket, status, headers = '') {
  socket.once('error', () => socket.destroy())
  socket.end(`HTTP/1.1 ${status}\r\n${headers}Connection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy())
}
// 后台停止服务时的握手应答。桌面端按连不上处理，官方地址会改用其他地址。
export const stoppedHeader = 'X-Kiro-Service: stopped\r\n'

async function connect(host, proxy, dial, signal) {
  if (proxy) {
    const socket = await dialProxy(proxy, host, signal)
    socket.setNoDelay(true)
    return socket
  }
  const socket = dial({ host, port: 443, noDelay: true })
  try {
    await once(socket, 'connect', { signal })
    return socket
  } catch (e) {
    socket.destroy()
    throw e
  }
}

export function createRelay(dial = createConnection, admin = null) {
  const server = createServer({
    maxHeaderSize: 8192, headersTimeout: 10_000, requestTimeout: 15000
  }, (req, res) => {
    if (req.method === 'GET' && (req.url === '/healthz' || req.url === '/')) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify({ ok: true, protocol }))
    }
    // 桌面端据此判断该地址用双层 TLS 中继，还是 AES-256-GCM 加密通道的直连。中继无需暴露公钥。
    if (req.method === 'GET' && req.url === '/v1/mode') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify({ ok: true, protocol, mode: 'relay' }))
    }
    if (admin && req.url.startsWith('/admin')) return admin.handle(req, res)
    res.writeHead(404, { Connection: 'close' }).end()
  })

  const tunnels = new Set()
  function interrupt() {
    for (const end of tunnels) end('interrupted')
  }
  const unsubscribe = admin?.onChange(interrupt)
  const unstop = admin?.onStop?.(interrupt)
  server.once('close', () => { unsubscribe?.(); unstop?.(); admin?.close() })
  server.interrupt = interrupt
  server.maxConnections = 512
  server.on('connect', (_req, socket) => reject(socket, '405 Method Not Allowed'))
  server.on('upgrade', (req, client, head) => {
    client.on('error', () => client.destroy())
    const host = target(req.url)
    if (!host || req.method !== 'GET' || req.headers.upgrade !== protocol ||
        req.headers.origin !== undefined || req.headers['transfer-encoding'] ||
        req.headers['content-length'] || head.length) {
      return reject(client, '400 Bad Request')
    }
    if (admin?.running === false) return reject(client, '503 Service Unavailable', stoppedHeader)

    const domain = (req.headers.host ?? '').split(':')[0].toLowerCase()
    const proxy = admin?.proxy
    const controller = new AbortController()
    const readBase = client.bytesRead
    let writtenBase = 0
    let remote, record, sampler
    let ready = false
    let done = false
    try {
      // 只有私有入口会设置该属性，公共中转不读取客户端声明的调试编号头。
      record = admin?.begin(/^[a-z0-9.-]{1,253}$/.test(domain) ? domain : '-', req.url,
        proxy ? 'proxy' : 'direct', req.headers['x-kiro-operation'], req.debugId)
    } catch { return reject(client, '503 Service Unavailable') }
    const timer = setTimeout(() => end('timeout'), 15000)
    function end(status) {
      if (done) return
      done = true
      clearTimeout(timer)
      clearInterval(sampler)
      tunnels.delete(end)
      if (!ready) controller.abort()
      remote?.destroy()
      const up = ready ? Math.max(0, client.bytesRead - readBase) : 0
      const down = ready ? Math.max(0, client.bytesWritten - writtenBase) : 0
      if (!client.destroyed && !ready && !client.readableEnded) reject(client, '502 Bad Gateway')
      else client.destroy()
      try { record?.end(status, up, down) } catch { log.error('连接记录写入失败') }
    }
    tunnels.add(end)
    client.once('close', () => end(ready ? 'done' : 'interrupted'))
    client.once('end', () => { if (!ready) end('interrupted') })
    connect(host, proxy, dial, controller.signal).then(socket => {
      if (done) return socket.destroy()
      clearTimeout(timer)
      remote = socket
      remote.once('error', () => end('failed'))
      remote.once('close', hadError => {
        if (done) return
        if (hadError || !remote.readableEnded) return end('failed')
        if (client.destroyed || client.writableFinished) return end('done')
        // pipe 会结束写端。慢速下游仍可能有待发送字节，等最后一段写完再释放。
        client.once('finish', () => end('done'))
        client.setTimeout(300_000, () => end('timeout'))
      })
      remote.setTimeout(300_000, () => end('timeout'))
      record?.ready()
      ready = true
      client.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: ' + protocol + '\r\n\r\n')
      writtenBase = client.bytesWritten
      // 仅采样两端的字节计数。无数据时可能仍在等待首字或保活，不能据此结束连接。
      if (record) {
        let up = 0, down = 0, changed = Date.now(), idle = false
        sampler = setInterval(() => {
          const sent = client.bytesRead - readBase
          const received = client.bytesWritten - writtenBase
          if (sent !== up || received !== down) {
            up = sent
            down = received
            changed = Date.now()
            idle = false
          } else if (!idle && Date.now() - changed >= 3000) {
            idle = true
          } else return
          try { record.progress(idle, up, down) } catch { log.error('连接记录写入失败') }
        }, 1000).unref()
      }
      // 只透传桌面端与目标服务间的加密字节，不解析内层数据。
      client.pipe(remote).pipe(client)
    }).catch(() => end('failed'))
  })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077)
  const store = openStore(process.env.RELAY_DATA || '/app/data')
  const admin = createAdmin(store)
  const server = createRelay(createConnection, admin)
  server.once('error', e => {
    log.error('监听 0.0.0.0:8080 失败：' + e.message)
    process.exit(1)
  })
  server.listen(8080, '0.0.0.0', () => {
    log.info('已启动 v' + build.version + '，监听 0.0.0.0:8080，服务' + (admin.running ? '运行中' : '已停止') +
      '，出站：' + outbound(admin.proxy))
    if (!admin.running) log.warn('服务处于停止状态，隧道请求会返回 503，可在后台顶部点「启动服务」恢复')
  })
  process.once('SIGTERM', () => {
    log.info('收到退出信号，断开进行中的连接后关闭')
    server.interrupt()
    server.close()
  })
}
