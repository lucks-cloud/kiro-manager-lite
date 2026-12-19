import { randomBytes, timingSafeEqual } from 'node:crypto'
import { loadAdminUI } from './admin-ui.mjs'
import { proxyInput, testProxy } from './outbound.mjs'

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

export function createAdmin(store, { probe = testProxy } = {}) {
  const ui = loadAdminUI()
  const sessions = new Map()
  const attempts = new Map()
  const key = Buffer.from(store.adminKey)
  let proxy = store.readProxy()
  let busy = false
  const changes = new Set()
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
          try { ms = await probe(next) } catch {
            store.audit('test_failed')
            return reply(res, 502)
          }
          if (body.action === 'test') {
            store.audit('test_ok')
            return reply(res, 200, { ms })
          }
        }
      } else return reply(res, 400)
      if (res.destroyed) return
      const reroute = (next?.enabled || proxy?.enabled) && JSON.stringify(next) !== JSON.stringify(proxy)
      store.saveProxy(next)
      proxy = next
      if (reroute) for (const change of changes) change()
      store.audit(!next ? 'cleared' : next.enabled ? 'enabled' : body.action === 'disable' ? 'disabled' : 'saved')
      reply(res, 200, { proxy: publicConfig(proxy) })
    } finally {
      busy = false
    }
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
      return reply(res, 200, { ...stats, proxy: publicConfig(proxy) })
    }
    const record = /^\/admin\/api\/records\/([1-9]\d{0,15})$/.exec(path)
    if (req.method === 'GET' && record && Number.isSafeInteger(Number(record[1]))) {
      const row = store.detail(Number(record[1]))
      return row ? reply(res, 200, { row, now: Date.now() }) : reply(res, 404)
    }
    if (!post) return reply(res, 404)
    let data
    try { data = await payload(req) } catch { return reply(res, 400) }
    if (isLogin) return login(req, res, data)
    if (path === '/admin/api/records/preview') {
      const preview = store.previewClear()
      const token = randomBytes(16).toString('hex')
      session.clearPreview = { ...preview, token }
      return reply(res, 200, { counts: preview.counts, starts: preview.starts, now: preview.now, token })
    }
    if (path === '/admin/api/records/clear') {
      const preview = session.clearPreview
      if (!preview || data.token !== preview.token || Date.now() - preview.now > 120000) {
        return reply(res, 409)
      }
      const deleted = store.clearRecords(data.range, preview)
      if (deleted === null) return reply(res, 400)
      delete session.clearPreview
      return reply(res, 200, { deleted })
    }
    if (path === '/admin/api/logout') {
      sessions.delete(id)
      res.setHeader('Set-Cookie', cookies + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0')
      store.audit('logout')
      return reply(res, 200)
    }
    if (path === '/admin/api/proxy') return configure(req, res, data)
    return reply(res, 404)
  }
  return {
    get proxy() { return proxy?.enabled ? proxy : null },
    begin: store.begin,
    onChange(callback) { changes.add(callback); return () => changes.delete(callback) },
    close() { clearInterval(sweep); store.close() },
    handle(req, res) {
      handle(req, res).catch(() => {
        if (!res.headersSent) reply(res, 500)
        else res.destroy()
      })
    }
  }
}
