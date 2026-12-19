import { randomBytes, timingSafeEqual } from 'node:crypto'
import { loadAdminUI } from './admin-ui.mjs'
import { proxyInput, testProxy } from './outbound.mjs'
import { build, log, outbound, proxyLabel } from './logger.mjs'
import { describeFailure, fetchLatest, isNewer } from './update.mjs'

function redirect(res, path) {
  res.writeHead(302, { Location: path })
  res.end()
}
const cookies = '__Host-kiro_admin='
const lifetime = 8 * 60 * 60 * 1000
const policy = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"

function reply(res, status, data = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

async function payload(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw new Error('invalid')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 8192) throw new Error('invalid')
    chunks.push(chunk)
  }
  const value = JSON.parse(Buffer.concat(chunks).toString())
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid')
  return value
}

function publicConfig(proxy) {
  if (!proxy) return { configured: false, enabled: false }
  const { enabled, type, host, port, username } = proxy
  return { configured: true, enabled, type, host, port, hasAuth: !!username }
}

// 两类可清空的数据：预览接口固定范围和数量，确认时凭一次性令牌删除
const clearTargets = {
  records: { preview: 'previewClear', clear: 'clearRecords', label: '连接记录' },
  audit: { preview: 'previewAudit', clear: 'clearAudit', label: '操作日志' }
}
const updateTtl = 10 * 60 * 1000

export function createAdmin(store, { probe = testProxy, latest = mode => fetchLatest(mode) } = {}) {
  const ui = loadAdminUI()
  const sessions = new Map()
  const attempts = new Map()
  const key = Buffer.from(store.adminKey)
  let proxy = store.readProxy()
  let service = store.readService()
  let busy = false
  const changes = new Set()
  const stops = new Set()
  const sweep = setInterval(() => {
    for (const [id, item] of sessions) if (item.until <= Date.now()) sessions.delete(id)
    for (const [ip, item] of attempts) if (item.until <= Date.now()) attempts.delete(ip)
  }, 60000).unref()

  function login(req, res, body) {
    const ip = req.headers['x-real-ip'] || req.socket.remoteAddress
    const now = Date.now()
    let limits = attempts.get(ip)
    if (!limits || limits.until <= now) limits = { count: 0, until: now + 300000 }
    if (limits.count >= 6 || attempts.size > 8192) return reply(res, 429)
    const supplied = Buffer.from(typeof body.key === 'string' ? body.key : '')
    if (supplied.length !== key.length || !timingSafeEqual(supplied, key)) {
      limits.count++
      attempts.set(ip, limits)
      store.audit('login_failed')
      return reply(res, 401)
    }
    attempts.delete(ip)
    const id = randomBytes(32).toString('hex')
    if (sessions.size >= 64) sessions.delete(sessions.keys().next().value)
    sessions.set(id, { until: now + lifetime, host: req.headers.host })
    res.setHeader('Set-Cookie', cookies + id + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + lifetime / 1000)
    store.audit('login')
    reply(res, 200, { ok: true })
  }

  async function configure(req, res, body) {
    if (busy) return reply(res, 409)
    busy = true
    try {
      let next
      if (body.action === 'disable' && proxy) {
        next = { ...proxy, enabled: false }
      } else if (body.action === 'clear' && !proxy?.enabled) {
        next = null
      } else if (body.action === 'save' || body.action === 'test') {
        try { next = proxyInput(body, proxy) } catch { return reply(res, 400) }
        if (body.action === 'save' && typeof body.enabled !== 'boolean') return reply(res, 400)
        next.enabled = body.enabled === true
        if (body.action === 'test' || next.enabled) {
          let ms
          try { ms = await probe(next) } catch (e) {
            store.audit('test_failed')
            log.warn('住宅代理测试失败（' + proxyLabel(next) + '）：' + (e?.message || e) + '。原配置未更改')
            return reply(res, 502)
          }
          if (body.action === 'test') {
            store.audit('test_ok')
            log.info('住宅代理测试通过（' + proxyLabel(next) + '），耗时 ' + ms + ' ms')
            return reply(res, 200, { ms })
          }
        }
      } else return reply(res, 400)
      if (res.destroyed) return
      const reroute = (next?.enabled || proxy?.enabled) && JSON.stringify(next) !== JSON.stringify(proxy)
      store.saveProxy(next)
      proxy = next
      if (reroute) for (const change of changes) change()
      const event = !next ? 'cleared' : next.enabled ? 'enabled' : body.action === 'disable' ? 'disabled' : 'saved'
      store.audit(event)
      const interrupted = reroute ? '，已断开进行中的连接' : ''
      log.info({
        cleared: '已清除住宅代理配置',
        enabled: '出站已切换为' + outbound(next) + interrupted,
        disabled: '住宅代理已停用，出站恢复为服务器直连' + interrupted,
        saved: '已保存住宅代理配置（未启用），出站为服务器直连' + interrupted
      }[event])
      reply(res, 200, { proxy: publicConfig(proxy) })
    } finally {
      busy = false
    }
  }

  // 检查更新：同一结果缓存 10 分钟，并发请求共用一次读取；失败不缓存，下次点击重新读取。
  let release
  function readRelease() {
    if (!release || Date.now() - release.at > updateTtl) {
      const task = latest(build.mode)
      release = { at: Date.now(), task }
      task.catch(() => { if (release?.task === task) release = undefined })
    }
    return release
  }
  async function checkUpdate(res) {
    const { at, task } = readRelease()
    let found
    try { found = await task } catch (e) {
      log.warn('检查更新失败：' + describeFailure(e))
      return reply(res, 502)
    }
    const available = isNewer(found.version, build.version)
    reply(res, 200, {
      current: build.version, latest: found.version, available, checkedAt: at,
      changelog: available ? found.changelog : null
    })
  }

  function previewData(res, session, kind) {
    const snapshot = store[clearTargets[kind].preview]()
    const token = randomBytes(16).toString('hex')
    session.previews = { ...session.previews, [kind]: { ...snapshot, token } }
    reply(res, 200, { counts: snapshot.counts, starts: snapshot.starts, now: snapshot.now, token })
  }
  function clearData(res, session, kind, data) {
    const snapshot = session.previews?.[kind]
    if (!snapshot || data.token !== snapshot.token || Date.now() - snapshot.now > 120000) return reply(res, 409)
    const deleted = store[clearTargets[kind].clear](data.range, snapshot)
    if (deleted === null) return reply(res, 400)
    delete session.previews[kind]
    log.info('已清空' + clearTargets[kind].label + ' ' + deleted + ' 条，范围：' + data.range)
    reply(res, 200, { deleted })
  }

  // 停止后隧道握手一律返回 503，并立即断开进行中的连接；/healthz、/v1/mode 和管理后台不受影响。
  function switchService(res, body) {
    if (body.action !== 'stop' && body.action !== 'start') return reply(res, 400)
    const running = body.action === 'start'
    if (running !== service.running) {
      service = store.saveService(running)
      store.audit(running ? 'service_started' : 'service_stopped')
      if (!running) for (const stop of stops) stop()
      log.info(running ? '服务已启动，开始接受隧道请求' : '服务已停止，新的隧道请求返回 503，已断开进行中的连接')
    }
    reply(res, 200, { ...service })
  }

  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Security-Policy', policy)
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const path = req.url.split('?')[0]
    const id = req.headers.cookie?.split(/;\s*/).find(v => v.startsWith(cookies))?.slice(cookies.length)
    const session = sessions.get(id)
    const signedIn = session && session.until > Date.now() && session.host === req.headers.host
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (path === '/admin' || path === '/admin/' || path === '/admin/login') {
        return signedIn ? redirect(res, '/admin/overview') : ui.page(res, '/admin/login', policy)
      }
      if (ui.pages.has(path)) return signedIn ? ui.page(res, path, policy) : redirect(res, '/admin')
      const item = ui.assets.get(path)
      if (item) return item.public || signedIn ? ui.asset(req, res, item) : reply(res, 401)
    }
    if (!path.startsWith('/admin/api/')) return reply(res, 404)
    if (req.headers['x-kiro-admin'] !== '1' || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
      return reply(res, 403)
    }
    const origin = req.headers.origin
    if (origin && origin !== 'https://' + req.headers.host &&
        !(origin === 'http://' + req.headers.host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host))) {
      return reply(res, 403)
    }
    const post = req.method === 'POST'
    const isLogin = post && path === '/admin/api/login'
    if (!isLogin && !signedIn) return reply(res, 401)
    if (req.method === 'GET' && path === '/admin/api/stats') {
      const stats = store.query(new URL(req.url, 'https://localhost').searchParams)
      return reply(res, 200, { ...stats, proxy: publicConfig(proxy), service: { ...service } })
    }
    if (req.method === 'GET' && path === '/admin/api/audit') {
      const audit = store.auditQuery(new URL(req.url, 'https://localhost').searchParams)
      return reply(res, 200, { ...audit, proxy: publicConfig(proxy), service: { ...service } })
    }
    if (req.method === 'GET' && path === '/admin/api/service') return reply(res, 200, { ...service })
    if (req.method === 'GET' && path === '/admin/api/update') return checkUpdate(res)
    const record = /^\/admin\/api\/records\/([1-9]\d{0,15})$/.exec(path)
    if (req.method === 'GET' && record && Number.isSafeInteger(Number(record[1]))) {
      const row = store.detail(Number(record[1]))
      return row ? reply(res, 200, { row, now: Date.now() }) : reply(res, 404)
    }
    if (!post) return reply(res, 404)
    let data
    try { data = await payload(req) } catch { return reply(res, 400) }
    if (isLogin) return login(req, res, data)
    const clearing = /^\/admin\/api\/(records|audit)\/(preview|clear)$/.exec(path)
    if (clearing) {
      return clearing[2] === 'preview' ? previewData(res, session, clearing[1]) : clearData(res, session, clearing[1], data)
    }
    if (path === '/admin/api/logout') {
      sessions.delete(id)
      res.setHeader('Set-Cookie', cookies + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0')
      store.audit('logout')
      return reply(res, 200)
    }
    if (path === '/admin/api/proxy') return configure(req, res, data)
    if (path === '/admin/api/service') return switchService(res, data)
    return reply(res, 404)
  }
  return {
    get proxy() { return proxy?.enabled ? proxy : null },
    get running() { return service.running },
    begin: store.begin,
    onChange(callback) { changes.add(callback); return () => changes.delete(callback) },
    onStop(callback) { stops.add(callback); return () => stops.delete(callback) },
    close() { clearInterval(sweep); store.close() },
    handle(req, res) {
      handle(req, res).catch(e => {
        log.error('管理接口出错（' + req.method + ' ' + req.url.split('?')[0] + '）：' + (e?.message || e))
        if (!res.headersSent) reply(res, 500)
        else res.destroy()
      })
    }
  }
}
