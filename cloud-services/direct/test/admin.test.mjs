import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import tls from 'node:tls'
import { createAdmin } from '../src/admin.mjs'
import { createRelay } from '../src/server.mjs'
import { openStore } from '../src/storage.mjs'
import { testProxy } from '../src/outbound.mjs'
import { build } from '../src/logger.mjs'
import { fetchLatest, isNewer } from '../src/update.mjs'

function directory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'relay-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.interrupt?.()
    server.closeAllConnections?.()
    server.close()
  })
  return server.address().port
}

function client(port) {
  const base = 'http://127.0.0.1:' + port
  let cookie = ''
  async function call(path, body, extra = {}) {
    const res = await fetch(base + '/admin/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, 'x-kiro-admin': '1', 'Content-Type': 'application/json', ...extra },
      body: body && JSON.stringify(body)
    })
    const header = res.headers.get('set-cookie')
    if (header) cookie = header.split(';')[0]
    return { status: res.status, data: await res.json(), header }
  }
  return { base, call }
}

function upgrade(port, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/v1/tunnel/management/us-east-1',
      headers: { Host: 'relay.example.org', Upgrade: 'kiro-tls-v1', Connection: 'Upgrade', ...headers } })
    req.once('error', reject)
    req.once('response', res => { res.resume(); resolve({ status: res.statusCode, headers: res.headers }) })
    req.once('upgrade', (res, socket) => resolve({ status: res.statusCode, socket }))
    req.end()
  })
}

test('login ships alone, each page and its assets require the current host session for GET and HEAD', async t => {
  const store = openStore(directory(t))
  const { base, call } = client(await listen(t, createRelay(undefined, createAdmin(store))))
  const get = (path, cookie = '', method = 'GET') =>
    fetch(base + '/admin' + path, { method, headers: { cookie }, redirect: 'manual' })
  const linked = html => [...html.matchAll(/(?:src|href)="\/admin(\/assets\/[^"]+)"/g)].map(m => m[1])
  const files = readdirSync(new URL('../dist/assets/', import.meta.url)).map(file => '/assets/' + file)
  const manifest = JSON.parse(readFileSync(new URL('../dist/.vite/manifest.json', import.meta.url), 'utf8'))
  const entry = name => '/' + Object.values(manifest).find(item => item.isEntry && item.name === name).file
  const pages = ['overview', 'records', 'proxy', 'audit', 'about']
  const nonces = new Set()
  let shared
  for (const path of ['', '/', '/login']) {
    const res = await get(path)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const html = await res.text()
    const nonce = html.match(/property="csp-nonce" nonce="([^"]+)"/)[1]
    assert.ok(res.headers.get('content-security-policy').includes("style-src 'self' 'nonce-" + nonce + "'"))
    assert.doesNotMatch(res.headers.get('content-security-policy'), /unsafe-inline|unsafe-eval/)
    nonces.add(nonce)
    assert.ok(!html.includes(store.adminKey))
    assert.match(html, /Kiro Cloud Service/)
    shared = new Set(linked(html))
    assert.ok(shared.has(entry('login')))
    for (const name of pages) assert.ok(!shared.has(entry(name)))
  }
  assert.equal(nonces.size, 3)
  const protectedFiles = files.filter(file => !shared.has(file))
  assert.ok(protectedFiles.length >= pages.length)
  for (const file of shared) {
    const res = await get(file)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const content = await res.text()
    assert.doesNotMatch(content, /api\/stats|records\/preview|住宅代理|清空连接记录|连接趋势/)
    if (file === entry('login')) {
      assert.match(content, /github\.com\/lucks-cloud\/kiro-manager-lite/)
      assert.match(content, /Powered by/)
    }
  }
  for (const path of ['/login.js', '/console.css', '/private/layout.html', '/assets/layout.html', '/.vite/manifest.json']) {
    assert.equal((await get(path)).status, 404)
  }
  for (const method of ['GET', 'HEAD']) {
    for (const name of pages) {
      const res = await get('/' + name, '', method)
      assert.equal(res.status, 302)
      assert.equal(res.headers.get('location'), '/admin')
      assert.equal(await res.text(), '')
    }
    for (const file of protectedFiles) assert.equal((await get(file, '', method)).status, 401, file)
  }
  const { header } = await call('login', { key: store.adminKey })
  const cookie = header.split(';')[0]
  assert.equal((await get('', cookie)).headers.get('location'), '/admin/overview')
  for (const page of pages) {
    const res = await get('/' + page, cookie)
    assert.equal(res.status, 200)
    const links = linked(await res.text())
    assert.ok(links.includes(entry(page)))
    for (const name of ['login', ...pages]) if (name !== page) assert.ok(!links.includes(entry(name)))
    assert.ok(links.every(file => files.includes(file)))
  }
  for (const file of protectedFiles) {
    const res = await get(file, cookie)
    assert.equal(res.status, 200, file)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.ok((await res.text()).length > 0)
    assert.equal((await get(file, cookie, 'HEAD')).status, 200)
  }
  await call('logout', {})
  assert.equal((await get('/overview', cookie)).status, 302)
  assert.equal((await get(entry('records'), cookie)).status, 401)
  const next = (await call('login', { key: store.adminKey })).header.split(';')[0]
  const expired = Date.now() + 9 * 60 * 60_000
  t.mock.method(Date, 'now', () => expired)
  assert.equal((await get('/records', next)).status, 302)
  assert.equal((await get(entry('proxy'), next)).status, 401)
  assert.equal((await call('stats')).status, 401)
})

test('upgrade preserves old records without inventing labels and recovers interrupted sessions', t => {
  const dir = directory(t)
  const old = new DatabaseSync(join(dir, 'relay.sqlite'))
  old.exec('CREATE TABLE tunnels (id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER, domain TEXT,' +
    ' service TEXT, region TEXT, route TEXT, status TEXT, latency INTEGER, duration INTEGER, up INTEGER, down INTEGER)')
  old.prepare('INSERT INTO tunnels(time,status,duration) VALUES(?,?,?)').run(Date.now(), 'done', 56)
  old.close()
  const store = openStore(dir)
  const path = '/v1/tunnel/management/us-east-1'
  assert.equal(store.detail(1).operation, 'unknown')
  assert.equal(store.detail(1).debugId, null)
  assert.equal(store.detail(1).duration, 56)
  const conn = store.begin('test.invalid', path, 'direct', 'login')
  conn.ready()
  conn.progress(true, 45, 600)
  store.close()
  const updated = openStore(dir)
  t.after(() => updated.close())
  assert.equal(updated.detail(2).status, 'interrupted')
  assert.equal(updated.detail(2).down, 600)
  assert.equal(updated.detail(2).operation, 'login')
  assert.equal(updated.detail(2).debugId, null)
  assert.equal(updated.query(new URLSearchParams('operation=login')).totals.total, 1)
  assert.equal(updated.query(new URLSearchParams('operation=unknown')).totals.total, 1)
})

test('only exact opaque debug references for business operations are stored and searchable', async t => {
  const store = openStore(directory(t))
  const { call } = client(await listen(t, createRelay(undefined, createAdmin(store))))
  const id = '0123456789abcdef01234567'
  const add = (value, op = 'models') =>
    store.begin('managed.example', '/v1/tunnel/q/us-east-1', 'direct', op, value).end('done', 0, 0)
  add(id)
  add(id.slice(0, -1) + '8', 'chat')
  const invalid = [id.toUpperCase(), id + 'a', id.slice(1), '%', 'arbitrary text', ' ' + id, id + '\n']
  for (const value of [...invalid, [id], null]) add(value)
  for (const op of ['test', 'refresh', 'unknown']) add(id, op)
  const all = store.query(new URLSearchParams('debugId='))
  assert.equal(all.totals.total, 14)
  assert.equal(all.rows.filter(row => row.debugId === null).length, 12)
  assert.equal((await call('stats?debugId=' + id)).status, 401)
  await call('login', { key: store.adminKey })
  const { data } = await call('stats?debugId=' + id)
  assert.equal(data.totals.total, 1)
  assert.equal(data.byOperation.models, 1)
  assert.equal(data.series.reduce((n, bucket) => n + bucket.total, 0), 1)
  assert.deepEqual(data.rows.map(row => row.debugId), [id])
  assert.equal((await call('records/1')).data.row.debugId, id)
  for (const query of [...invalid.map(value => 'debugId=' + encodeURIComponent(value)),
    'debugId=' + id + '&operation=chat', 'debugId=' + id + '&debugId=' + id]) {
    const empty = (await call('stats?' + query)).data
    assert.equal(empty.totals.total, 0)
    assert.deepEqual(empty.rows, [])
  }
})

test('overview counts four operation types across pages and services within the selected domain and range', async t => {
  const store = openStore(directory(t))
  const { call } = client(await listen(t, createRelay(undefined, createAdmin(store))))
  const add = (operation, domain = 'a.example', path = '/v1/tunnel/q/us-east-1') =>
    store.begin(domain, path, 'direct', operation).end('done', 0, 0)
  const now = Date.now()
  const clock = t.mock.method(Date, 'now', () => now - 48 * 3600000)
  add('login')
  clock.mock.restore()
  for (let i = 0; i < 24; i++) add('models')
  add('models', 'a.example', '/v1/tunnel/management/eu-west-1')
  for (const operation of ['import', 'login', 'chat', 'chat', 'test', undefined]) add(operation)
  add('import', 'b.example')

  await call('login', { key: store.adminKey })
  const { data } = await call('stats?range=24h&domain=a.example&page=2')
  assert.equal(data.rows.length, 6)
  assert.equal(data.totals.total, 31)
  assert.deepEqual(data.byOperation, { models: 25, import: 1, login: 1, chat: 2 })
  assert.deepEqual((await call('stats?range=7d')).data.byOperation, { models: 25, import: 2, login: 2, chat: 2 })
  assert.deepEqual((await call('stats?domain=empty.example')).data.byOperation, { models: 0, import: 0, login: 0, chat: 0 })
})

test('live record, idle and resumed traffic, operation filter, authenticated details and final byte counts', async t => {
  const store = openStore(directory(t))
  const echo = await listen(t, net.createServer(socket => socket.pipe(socket)))
  const relay = createRelay(() => net.connect(echo, '127.0.0.1'), createAdmin(store))
  const port = await listen(t, relay)
  const { call } = client(port)
  assert.equal((await call('records/1')).status, 401)
  await call('login', { key: store.adminKey })
  assert.equal((await call('records/999')).status, 404)
  const { socket } = await upgrade(port, {
    'X-Kiro-Operation': 'chat', 'X-Kiro-Cloud-Mode': 'managed-v1', 'X-Kiro-Debug-Id': '0123456789abcdef01234567'
  })
  t.after(() => socket.destroy())
  const detail = async () => (await call('records/1')).data.row
  const waitFor = async status => {
    for (let i = 0; i < 65; i++) {
      const row = await detail()
      if (row.status === status) return row
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    assert.fail('missing status ' + status)
  }
  socket.write('abc')
  await once(socket, 'data')
  assert.equal((await detail()).operation, 'chat')
  assert.equal((await detail()).debugId, null, 'the public relay must ignore an incoming debug header')
  const quiet = await waitFor('idle')
  assert.equal(quiet.up, 3)
  assert.equal(quiet.down, 3)
  assert.equal(quiet.duration, null)
  assert.equal((await call('stats?operation=chat&status=idle')).data.totals.live, 1)
  socket.write('defg')
  await once(socket, 'data')
  assert.equal((await waitFor('active')).down, 7)
  socket.end()
  await once(socket, 'close')
  const ended = await waitFor('done')
  assert.equal(ended.up, 7)
  assert.equal(ended.down, 7)
  assert.ok(ended.duration > 0)
  const untrusted = await upgrade(port, { 'X-Kiro-Operation': 'unrecognized-input' })
  untrusted.socket.end()
  await once(untrusted.socket, 'close')
  const { data } = await call('stats?operation=unknown')
  assert.equal(data.totals.total, 1)
  assert.equal(data.rows[0].operation, 'unknown')
  assert(!JSON.stringify(data).includes('unrecognized-input'))
})

test('clear intervals include their start boundary and retain post-preview connections, including same-ms arrivals', t => {
  const now = Date.now()
  t.mock.method(Date, 'now', () => now)
  for (const [range, hours] of Object.entries({ '1h': 1, '6h': 6, '1d': 24, '3d': 72, '7d': 168, '30d': 720, all: null })) {
    const dir = directory(t)
    const store = openStore(dir)
    try {
      const db = new DatabaseSync(join(dir, 'relay.sqlite'))
      const insert = db.prepare("INSERT INTO tunnels(time,domain,status) VALUES(?,?,'done')")
      const start = now - (hours ?? 720) * 3600000
      insert.run(start - 1, 'older.invalid')
      insert.run(start, 'a.invalid')
      insert.run(now, 'b.invalid')
      db.close()
      const preview = store.previewClear()
      const count = range === 'all' ? 3 : 2
      assert.equal(preview.counts[range], count)
      const fresh = store.begin('a.invalid', '/v1/tunnel/auth', 'direct', 'import')
      assert.equal(store.clearRecords(range, preview), count)
      assert.equal(!!store.detail(1), range !== 'all')
      assert.equal(store.detail(2), undefined)
      assert.equal(store.detail(3), undefined)
      fresh.ready()
      fresh.end('done', 24, 32)
      assert.equal(store.detail(4).up, 24)
    } finally { store.close() }
  }
})

test('retention does not remove older rows when cleared records leave gaps in IDs', t => {
  const dir = directory(t)
  const store = openStore(dir)
  const db = new DatabaseSync(join(dir, 'relay.sqlite'))
  db.prepare("INSERT INTO tunnels(id,time,status) VALUES(1,?,'done'),(200005,?,'done')")
    .run(Date.now() - 7200000, Date.now())
  db.close()
  assert.equal(store.clearRecords('1h', store.previewClear()), 1)
  store.begin('a.invalid', '/v1/tunnel/auth', 'direct', 'import').end('done', 1, 2)
  store.close()
  const reopened = openStore(dir)
  t.after(() => reopened.close())
  assert.equal(reopened.previewClear().counts.all, 2)
  assert.equal(reopened.detail(1).status, 'done')
})

test('authenticated clear uses a short-lived single-use preview, preserves settings, audit and live traffic', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const store = openStore(directory(t))
  const echo = await listen(t, net.createServer(socket => socket.pipe(socket)))
  const port = await listen(t, createRelay(() => net.connect(echo, '127.0.0.1'), createAdmin(store)))
  const { call } = client(port)
  const preview = () => call('records/preview', {})
  const clear = (token, range, headers) => call('records/clear', { token, range }, headers)
  assert.equal((await preview()).status, 401)
  assert.equal((await clear('x', 'all')).status, 401)
  await call('login', { key: store.adminKey })
  store.saveProxy({ enabled: false, type: 'https', host: 'saved.invalid', port: 443 })
  const { socket } = await upgrade(port)
  t.after(() => socket.destroy())
  const a = (await preview()).data
  assert.equal(a.counts.all, 1)
  assert.equal((await call('records/clear')).status, 404)
  assert.equal((await clear(a.token, 'all', { origin: 'https://other.invalid' })).status, 403)
  const other = client(port)
  await other.call('login', { key: store.adminKey })
  assert.equal((await other.call('records/clear', { token: a.token, range: 'all' })).status, 409)
  for (const bad of [null, undefined, '0h', '31d', 'constructor', ['all']]) {
    assert.equal((await clear(a.token, bad)).status, 400)
  }
  now += 121000
  assert.equal((await clear(a.token, 'all')).status, 409)
  const b = (await preview()).data
  assert.equal(b.counts.all, 1)
  assert.equal((await clear(b.token, 'all')).data.deleted, 1)
  assert.equal((await clear(b.token, 'all')).status, 409)
  socket.write('still open')
  assert.equal((await once(socket, 'data'))[0].toString(), 'still open')
  socket.end()
  await once(socket, 'close')
  assert.equal((await call('records/1')).status, 404)
  const { data } = await call('stats')
  assert.equal(data.totals.total, 0)
  assert.equal(data.rows.length, 0)
  assert.equal(data.series.every(s => !s.total), true)
  assert.equal(data.events, undefined)
  const events = (await call('audit')).data.rows.map(e => e.event)
  assert(events.includes('records_cleared'))
  assert(events.includes('login'))
  assert.equal(store.readProxy().host, 'saved.invalid')
})

test('local management key, protected dashboard, encrypted configuration, retention and logout', async t => {
  const dir = directory(t)
  const store = openStore(dir)
  assert.match(store.adminKey, /^[a-zA-Z0-9]{32}$/)
  assert.equal(statSync(join(dir, 'admin.key')).mode & 0o777, 0o600)
  const admin = createAdmin(store, { probe: async () => { throw Error('unavailable') } })
  const server = createRelay(undefined, admin)
  const { base, call } = client(await listen(t, server))
  const html = await (await fetch(base + '/admin')).text()
  assert(html.includes('Kiro Cloud') && !html.includes(store.adminKey))
  assert.equal((await call('stats')).status, 401)
  assert.equal((await call('login', { key: 'no' })).status, 401)
  const login = await call('login', { key: store.adminKey })
  assert.equal(login.status, 200)
  assert.match(login.header, /Secure; HttpOnly; SameSite=Strict/)
  assert.equal((await call('stats', null, { origin: 'https://other.invalid' })).status, 403)
  const input = { action: 'save', type: 'http', host: 'fixture.example.org', port: 8080,
    username: 'fake-user', password: 'fixture-only-password', enabled: false }
  assert.equal((await call('proxy', input)).status, 200)
  assert.equal((await call('proxy', { ...input, enabled: true })).status, 502)
  assert.equal((await call('proxy', { ...input, host: 'other.invalid', keep: true })).status, 400)
  assert.equal((await call('proxy', { ...input, host: 'bad/path' })).status, 400)
  const info = await call('stats')
  assert.equal(info.data.proxy.enabled, false)
  assert.equal(info.data.proxy.hasAuth, true)
  for (const value of [store.adminKey, input.password, input.username]) assert(!JSON.stringify(info).includes(value))
  await call('logout', {})
  assert.equal((await call('stats')).status, 401)
  await new Promise(resolve => server.close(resolve))
  assert(!readFileSync(join(dir, 'relay.sqlite')).includes(input.password))
  const reopened = openStore(dir)
  assert.equal(reopened.adminKey, store.adminKey)
  assert.equal(reopened.readProxy().password, input.password)
  assert(reopened.auditQuery(new URLSearchParams()).rows.some(e => e.event === 'test_failed'))
  reopened.close()
})

test('stopping the service refuses tunnels with 503 and closes open ones, keeps health, mode and admin, and persists', async t => {
  const dir = directory(t)
  const store = openStore(dir)
  const echo = await listen(t, net.createServer(socket => socket.pipe(socket)))
  const server = createRelay(() => net.connect(echo, '127.0.0.1'), createAdmin(store))
  const port = await listen(t, server)
  const { base, call } = client(port)
  assert.equal((await call('service')).status, 401)
  assert.equal((await call('service', { action: 'stop' })).status, 401)
  await call('login', { key: store.adminKey })
  assert.deepEqual((await call('service')).data, { running: true, changedAt: null })

  const open = await upgrade(port)
  assert.equal(open.status, 101)
  const closed = once(open.socket, 'close')
  open.socket.resume()
  const stopped = await call('service', { action: 'stop' })
  assert.equal(stopped.status, 200)
  assert.equal(stopped.data.running, false)
  assert.ok(stopped.data.changedAt > 0)
  await closed

  const refused = await upgrade(port)
  assert.equal(refused.status, 503)
  assert.equal(refused.headers['x-kiro-service'], 'stopped')
  // 桌面端靠 /v1/mode 识别模式、Docker 靠 /healthz 判断存活，停止服务时两者照常返回。
  assert.equal((await fetch(base + '/healthz')).status, 200)
  assert.equal((await (await fetch(base + '/v1/mode')).json()).mode, 'relay')
  assert.equal((await fetch(base + '/admin/overview', { redirect: 'manual' })).status, 302)
  const stats = await call('stats')
  assert.equal(stats.status, 200)
  assert.equal(stats.data.service.running, false)
  // 被拒的握手不建立上游连接，也不计入连接记录。
  assert.equal(stats.data.totals.total, 1)

  // 重复停止不改时间、不重复记录；非法动作被拒。
  assert.equal((await call('service', { action: 'stop' })).data.changedAt, stopped.data.changedAt)
  assert.equal((await call('service', { action: 'pause' })).status, 400)
  assert.equal((await call('service', {})).status, 400)

  const started = await call('service', { action: 'start' })
  assert.equal(started.data.running, true)
  const again = await upgrade(port)
  assert.equal(again.status, 101)
  again.socket.destroy()
  const events = (await call('audit?type=service')).data.rows.map(e => e.event)
  assert.deepEqual(events, ['service_started', 'service_stopped'])

  // 停止状态写入数据卷，重启后仍保持停止。
  assert.equal((await call('service', { action: 'stop' })).data.running, false)
  server.closeAllConnections()
  await new Promise(resolve => server.close(resolve))
  const reopened = openStore(dir)
  assert.equal(reopened.readService().running, false)
  reopened.close()
})

test('operation log filters by type, pages and counts, and clears through its own preview leaving a marker', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const store = openStore(directory(t))
  const { call } = client(await listen(t, createRelay(undefined, createAdmin(store))))
  assert.equal((await call('audit')).status, 401)
  assert.equal((await call('audit/preview', {})).status, 401)
  now -= 3 * 3600000
  for (const event of ['test_ok', 'saved', 'service_stopped', 'service_started']) store.audit(event)
  for (let i = 0; i < 26; i++) store.audit('login_failed')
  now += 3 * 3600000
  await call('login', { key: store.adminKey })
  store.audit('records_cleared')
  store.audit('future_event')

  const all = (await call('audit')).data
  assert.deepEqual(all.counts, { all: 33, auth: 27, proxy: 2, service: 2, data: 1 })
  assert.equal(all.total, 33)
  assert.equal(all.rows.length, 25)
  assert.equal(all.rows[0].event, 'future_event')
  assert.equal(all.pages, 2)
  assert.equal((await call('audit?page=9')).data.page, 2)
  assert.deepEqual((await call('audit?type=proxy')).data.rows.map(e => e.event), ['saved', 'test_ok'])
  assert.equal((await call('audit?type=data')).data.total, 1)
  assert.equal((await call('audit?type=constructor')).data.total, 33)
  // 只含操作类型和时间，不带凭据或来源
  assert.deepEqual(Object.keys(all.rows[0]).sort(), ['event', 'id', 'time'])
  assert.equal(all.service.running, true)
  assert.equal(all.proxy.configured, false)

  // 连接记录的令牌不能清空操作日志，反之亦然
  const records = (await call('records/preview', {})).data
  assert.equal((await call('audit/clear', { token: records.token, range: 'all' })).status, 409)
  const preview = (await call('audit/preview', {})).data
  assert.equal((await call('records/clear', { token: preview.token, range: 'all' })).status, 409)
  assert.equal(preview.counts['1h'], 3)
  assert.equal(preview.counts.all, 33)
  assert.equal((await call('audit/clear', { token: preview.token, range: '0h' })).status, 400)
  assert.equal((await call('audit/clear', { token: preview.token, range: '1h' })).data.deleted, 3)
  assert.equal((await call('audit/clear', { token: preview.token, range: '1h' })).status, 409)
  let rows = (await call('audit')).data.rows.map(e => e.event)
  assert.equal(rows[0], 'audit_cleared')
  assert.equal(rows.length, 25)

  // 「全部」只删预览前的日志：预览之后的登录和清空标记保留
  const everything = (await call('audit/preview', {})).data
  now += 1000
  store.audit('logout')
  assert.equal((await call('audit/clear', { token: everything.token, range: 'all' })).data.deleted, 31)
  rows = (await call('audit')).data.rows.map(e => e.event)
  assert.deepEqual(rows, ['audit_cleared', 'logout'])
  assert.equal((await call('records/clear', { token: records.token, range: 'all' })).data.deleted, 0)
})

test('update check reads the release once per ten minutes, compares versions and does not cache failures', async t => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const store = openStore(directory(t))
  const calls = []
  let next = () => ({ version: '99.0.0', changelog: '## [99.0.0] - 2099-01-01\n\n- 新功能' })
  const latest = async mode => { calls.push(mode); return next() }
  const { call } = client(await listen(t, createRelay(undefined, createAdmin(store, { latest }))))
  assert.equal((await call('update')).status, 401)
  assert.equal(calls.length, 0)
  await call('login', { key: store.adminKey })

  const found = (await call('update')).data
  assert.deepEqual(calls, [build.mode])
  assert.equal(found.current, build.version)
  assert.equal(found.latest, '99.0.0')
  assert.equal(found.available, true)
  assert.match(found.changelog, /99\.0\.0/)
  assert.equal(found.checkedAt, now)
  now += 9 * 60000
  assert.equal((await call('update')).data.checkedAt, found.checkedAt)
  assert.equal(calls.length, 1)

  now += 2 * 60000
  next = () => ({ version: build.version, changelog: '## [' + build.version + ']' })
  const same = (await call('update')).data
  assert.equal(calls.length, 2)
  assert.equal(same.available, false)
  assert.equal(same.changelog, null)

  now += 11 * 60000
  next = () => { throw new Error('offline') }
  assert.equal((await call('update')).status, 502)
  next = () => ({ version: null, changelog: null })
  const unknown = (await call('update')).data
  assert.equal(calls.length, 4)
  assert.equal(unknown.latest, null)
  assert.equal(unknown.available, false)
})

test('release lookup only reads the fixed GitHub files and tolerates a missing changelog', async () => {
  for (const [a, b, expected] of [['1.10.0', '1.9.9', true], ['2.0.0', '2.0.0', false], ['1.2.0', '1.10.0', false],
    ['1.2', '1.0.0', false], [null, '1.0.0', false], ['1.0.0', 'unknown', false]]) {
    assert.equal(isNewer(a, b), expected, a + ' vs ' + b)
  }
  const seen = []
  const reply = (status, body) => new Response(body, { status })
  const files = { 'package.json': reply(200, '{"name":"x","version":"1.3.0"}'), 'CHANGELOG.md': reply(404, 'nope') }
  const fetcher = async (url, options) => {
    seen.push(url)
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    return files[url.split('/').pop()].clone()
  }
  assert.deepEqual(await fetchLatest('relay', { fetcher }), { version: '1.3.0', changelog: null })
  assert.deepEqual(seen.sort(), [
    'https://raw.githubusercontent.com/lucks-cloud/kiro-manager-lite/main/cloud-services/relay/CHANGELOG.md',
    'https://raw.githubusercontent.com/lucks-cloud/kiro-manager-lite/main/cloud-services/relay/package.json'
  ])
  files['package.json'] = reply(200, '{"name":"x"}')
  files['CHANGELOG.md'] = reply(200, '## [1.3.0]')
  assert.deepEqual(await fetchLatest('direct', { fetcher }), { version: null, changelog: '## [1.3.0]' })
  files['package.json'] = reply(500, 'error')
  await assert.rejects(fetchLatest('relay', { fetcher }), /HTTP 500/)
  files['package.json'] = reply(404, 'missing')
  await assert.rejects(fetchLatest('relay', { fetcher }), /package\.json/)
  await assert.rejects(fetchLatest('../other', { fetcher }), /未知/)
  const slow = (url, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  await assert.rejects(fetchLatest('relay', { fetcher: slow, timeout: 20 }), { name: 'TimeoutError' })
})

test('switch closes old tunnels, HTTP CONNECT is enforced, failures never retry directly, records are aggregate-only', async t => {
  const store = openStore(directory(t))
  let direct = 0, connects = 0, refusing = false
  const echo = await listen(t, net.createServer(socket => socket.pipe(socket)))
  const proxy = http.createServer()
  proxy.on('connect', (req, socket) => {
    connects++
    assert.equal(req.url, 'management.us-east-1.kiro.dev:443')
    assert.equal(req.headers['proxy-authorization'], 'Basic ' + Buffer.from('test:example').toString('base64'))
    if (refusing) return socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n')
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
    socket.pipe(socket)
  })
  const proxyPort = await listen(t, proxy)
  const relay = createRelay(() => { direct++; return net.connect(echo, '127.0.0.1') }, createAdmin(store, { probe: async () => 5 }))
  const port = await listen(t, relay)
  const { call } = client(port)
  await call('login', { key: store.adminKey })
  const first = await upgrade(port)
  const closed = once(first.socket, 'close')
  const cfg = { action: 'save', enabled: true, type: 'http', host: '127.0.0.1', port: proxyPort, username: 'test', password: 'example' }
  assert.equal((await call('proxy', cfg)).status, 200)
  first.socket.resume()
  await closed
  const tunnel = await upgrade(port)
  assert.equal(tunnel.status, 101)
  const content = 'relay-test-data'
  tunnel.socket.write(content)
  assert.equal((await once(tunnel.socket, 'data'))[0].toString(), content)
  tunnel.socket.end()
  await once(tunnel.socket, 'close')
  refusing = true
  assert.equal((await upgrade(port)).status, 502)
  assert.equal(connects, 2)
  assert.equal(direct, 1)
  const { data } = await call('stats?route=proxy&domain=relay.example.org')
  assert.equal(data.totals.total, 2)
  assert.equal(data.totals.failures, 1)
  assert.equal(data.totals.up, content.length)
  assert.equal(data.totals.down, content.length)
  assert.equal(data.series.reduce((sum, row) => sum + row.total, 0), 2)
  assert(!JSON.stringify(data).includes(content))
  assert.equal((await call('proxy', { action: 'disable' })).status, 200)
  assert.equal((await call('proxy', { action: 'clear' })).status, 200)
  assert.equal(store.readProxy(), null)
})

test('a real TLS handshake to the fixed test destination through local HTTP, HTTPS and SOCKS5 fixtures', async t => {
  const dir = directory(t)
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1,DNS:management.us-east-1.kiro.dev',
    '-keyout', 'key.pem', '-out', 'cert.pem'], { cwd: dir, stdio: 'ignore' })
  const cert = readFileSync(join(dir, 'cert.pem'), 'utf8')
  const options = { cert, key: readFileSync(join(dir, 'key.pem')) }
  const previous = tls.getCACertificates()
  tls.setDefaultCACertificates([cert])
  t.after(() => tls.setDefaultCACertificates(previous))
  const upstream = await listen(t, tls.createServer(options, socket => socket.end()))
  function forward(socket) {
    const next = net.connect(upstream, '127.0.0.1')
    next.on('error', () => socket.destroy())
    socket.on('error', () => next.destroy())
    socket.pipe(next).pipe(socket)
  }
  for (const type of ['http', 'https']) {
    const proxy = type === 'https' ? https.createServer(options) : http.createServer()
    proxy.on('connect', (req, socket) => {
      assert.equal(req.url, 'management.us-east-1.kiro.dev:443')
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      forward(socket)
    })
    const port = await listen(t, proxy)
    assert(await testProxy({ type, host: '127.0.0.1', port }) >= 0)
  }
  const socks = net.createServer(async socket => {
    const [methods] = await once(socket, 'data')
    assert.deepEqual([...methods], [5, 1, 2])
    socket.write(Buffer.from([5, 2]))
    const [auth] = await once(socket, 'data')
    assert.deepEqual([...auth], [1, 1, 117, 1, 112])
    socket.write(Buffer.from([1, 0]))
    const [connect] = await once(socket, 'data')
    assert.equal(connect.subarray(5, -2).toString(), 'management.us-east-1.kiro.dev')
    assert.equal(connect.readUInt16BE(connect.length - 2), 443)
    socket.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 1, 187]))
    forward(socket)
  })
  const port = await listen(t, socks)
  assert(await testProxy({ type: 'socks5', host: '127.0.0.1', port, username: 'u', password: 'p' }) >= 0)
})
