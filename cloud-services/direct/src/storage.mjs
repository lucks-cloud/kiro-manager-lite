import { randomBytes, randomInt, createCipheriv, createDecipheriv } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const hour = 3600000
const ranges = { '24h': [24, 1], '7d': [28, 6], '30d': [30, 24] }
const clearHours = { '1h': 1, '6h': 6, '1d': 24, '3d': 72, '7d': 168, '30d': 720, all: null }
const pageSize = 25
const debugOperations = new Set(['login', 'models', 'import', 'chat'])
const operations = new Set([...debugOperations, 'usage', 'refresh', 'test', 'gateway', 'other'])
const validDebugId = value => typeof value === 'string' && /^[0-9a-f]{24}$/.test(value)
// 操作日志的类型：筛选和计数在服务端完成，未列出的事件只计入全部
const auditTypes = {
  auth: ['login', 'login_failed', 'logout'],
  proxy: ['test_ok', 'test_failed', 'saved', 'enabled', 'disabled', 'cleared'],
  service: ['service_started', 'service_stopped'],
  data: ['records_cleared', 'audit_cleared']
}
// 可清空的表和清空后写入的操作日志事件
const clearable = { tunnels: 'records_cleared', audit: 'audit_cleared' }
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

function secret(path, generate) {
  try { return readFileSync(path, 'utf8').trim() } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  const value = generate()
  writeFileSync(path, value + '\n', { mode: 0o600, flag: 'wx' })
  return value
}

export function openStore(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const adminKey = secret(join(dir, 'admin.key'), () =>
    Array.from({ length: 32 }, () => alphabet[randomInt(alphabet.length)]).join(''))
  const key = Buffer.from(secret(join(dir, 'config.key'), () => randomBytes(32).toString('hex')), 'hex')
  if (!/^[a-zA-Z0-9]{32}$/.test(adminKey) || key.length !== 32) throw new Error('Invalid data directory keys')

  const db = new DatabaseSync(join(dir, 'relay.sqlite'))
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000; PRAGMA temp_store=MEMORY')
  db.exec('CREATE TABLE IF NOT EXISTS config (id INTEGER PRIMARY KEY, value BLOB NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, time INTEGER, event TEXT);' +
    'CREATE TABLE IF NOT EXISTS service (id INTEGER PRIMARY KEY CHECK (id = 1), running INTEGER NOT NULL, changed INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS tunnels (id INTEGER PRIMARY KEY AUTOINCREMENT, time INTEGER, domain TEXT,' +
    ' service TEXT, region TEXT, route TEXT, status TEXT, latency INTEGER, duration INTEGER, up INTEGER, down INTEGER);' +
    'CREATE INDEX IF NOT EXISTS by_time ON tunnels(time);' +
    'CREATE INDEX IF NOT EXISTS by_domain ON tunnels(domain,time)')
  const columns = new Set(db.prepare('PRAGMA table_info(tunnels)').all().map(column => column.name))
  if (!columns.has('operation')) {
    db.exec("ALTER TABLE tunnels ADD COLUMN operation TEXT NOT NULL DEFAULT 'unknown'")
  }
  if (!columns.has('debugId')) db.exec('ALTER TABLE tunnels ADD COLUMN debugId TEXT')
  db.exec('CREATE INDEX IF NOT EXISTS by_debug_id ON tunnels(debugId) WHERE debugId IS NOT NULL')
  // 按请求头算出的账户 / API Key 指纹，便于按请求定位来源；不保存原始凭据。
  if (!columns.has('principal')) db.exec('ALTER TABLE tunnels ADD COLUMN principal TEXT')
  db.exec("UPDATE tunnels SET status='interrupted' WHERE status IN ('opening','active','idle')")
  function readProxy() {
    const row = db.prepare('SELECT value FROM config WHERE id=1').get()
    if (!row) return null
    const buf = Buffer.from(row.value)
    const cipher = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12))
    cipher.setAuthTag(buf.subarray(12, 28))
    return JSON.parse(Buffer.concat([cipher.update(buf.subarray(28)), cipher.final()]).toString())
  }
  function saveProxy(config) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const body = Buffer.concat([cipher.update(JSON.stringify(config)), cipher.final()])
    db.prepare('INSERT OR REPLACE INTO config(id,value) VALUES(1,?)')
      .run(Buffer.concat([iv, cipher.getAuthTag(), body]))
  }

  // 服务启停状态。没有记录时视为运行中；停止后重启容器仍保持停止，需在后台手动启动。
  function readService() {
    const row = db.prepare('SELECT running, changed FROM service WHERE id=1').get()
    return row ? { running: row.running === 1, changedAt: row.changed } : { running: true, changedAt: null }
  }
  function saveService(running) {
    const changedAt = Date.now()
    db.prepare('INSERT OR REPLACE INTO service(id,running,changed) VALUES(1,?,?)').run(running ? 1 : 0, changedAt)
    return { running, changedAt }
  }

  const insert = db.prepare('INSERT INTO tunnels(time,domain,service,region,route,operation,debugId,status,up,down) VALUES(?,?,?,?,?,?,?,?,0,0)')
  const connected = db.prepare("UPDATE tunnels SET status='active',latency=? WHERE id=?")
  const progress = db.prepare('UPDATE tunnels SET status=?,up=?,down=? WHERE id=?')
  const byId = db.prepare('SELECT * FROM tunnels WHERE id=?')
  const finish = db.prepare('UPDATE tunnels SET status=?,duration=?,up=?,down=? WHERE id=?')
  const setPrincipal = db.prepare('UPDATE tunnels SET principal=? WHERE id=?')
  function begin(domain, path, route, label, debugId) {
    // 只接受约定的操作类别和一次连接的随机编号，不保存自由文本。
    const operation = operations.has(label) ? label : 'unknown'
    const reference = debugOperations.has(operation) && validDebugId(debugId) ? debugId : null
    const [, , , service, region = ''] = path.split('/')
    const start = Date.now()
    const id = insert.run(start, domain, service, region, route, operation, reference, 'opening').lastInsertRowid
    return {
      ready() { connected.run(Date.now() - start, id) },
      progress(idle, up, down) { progress.run(idle ? 'idle' : 'active', up, down, id) },
      // 解析请求后登记来源指纹，限长并去除控制字符。
      principal(value) {
        if (typeof value !== 'string' || !value) return
        setPrincipal.run(value.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 120), id)
      },
      end(status, up, down) { finish.run(status, Date.now() - start, up, down, id) }
    }
  }
  function audit(event) {
    db.prepare('INSERT INTO audit(time,event) VALUES(?,?)').run(Date.now(), event)
  }
  // 固定预览时的时间边界和最大 ID，确认期间新增的连接或日志不在本次清理范围内。
  // 操作日志的 ID 在全部清空后会重新从小号开始，所以「全部」也要限定在预览时间之前。
  function preview(table) {
    const now = Date.now()
    const lastId = db.prepare('SELECT COALESCE(MAX(id),0) AS id FROM ' + table).get().id
    const count = db.prepare('SELECT COUNT(*) AS n FROM ' + table + ' WHERE time BETWEEN ? AND ?')
    const counts = {}, starts = {}
    for (const [range, hours] of Object.entries(clearHours)) {
      starts[range] = hours === null ? null : now - hours * hour
      counts[range] = hours === null ? db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n
        : count.get(starts[range], now).n
    }
    return { now, lastId, counts, starts }
  }
  function clear(table, range, snapshot) {
    if (typeof range !== 'string' || !Object.hasOwn(clearHours, range)) return null
    const start = snapshot.starts[range]
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = db.prepare('DELETE FROM ' + table + ' WHERE id <= ? AND time BETWEEN ? AND ?')
        .run(snapshot.lastId, start ?? Number.MIN_SAFE_INTEGER, snapshot.now)
      // 清空操作日志时，这条记录写在删除之后，日志里始终留有清空的时间。
      audit(clearable[table])
      db.exec('COMMIT')
      return result.changes
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function auditQuery(params) {
    const type = params.get('type')
    const events = Object.hasOwn(auditTypes, type) ? auditTypes[type] : null
    const where = events ? ' WHERE event IN (' + events.map(() => '?').join(',') + ')' : ''
    const args = events || []
    const total = db.prepare('SELECT COUNT(*) AS n FROM audit' + where).get(...args).n
    const pages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.max(1, Math.min(pages, Math.trunc(Number(params.get('page'))) || 1))
    const rows = db.prepare('SELECT id,time,event FROM audit' + where + ' ORDER BY id DESC LIMIT ? OFFSET ?')
      .all(...args, pageSize, (page - 1) * pageSize)
    const counts = { all: 0, ...Object.fromEntries(Object.keys(auditTypes).map(key => [key, 0])) }
    for (const { event, n } of db.prepare('SELECT event, COUNT(*) AS n FROM audit GROUP BY event').all()) {
      counts.all += n
      const key = Object.keys(auditTypes).find(name => auditTypes[name].includes(event))
      if (key) counts[key] += n
    }
    return { now: Date.now(), rows, total, page, pages, counts }
  }
  function prune() {
    const cutoff = Date.now() - 720 * hour
    // 手动清空会留下 ID 空洞，以实际行数计算保留上限。
    db.prepare("DELETE FROM tunnels WHERE status NOT IN ('opening','active','idle') AND " +
      '(time < ? OR id <= (SELECT id FROM tunnels ORDER BY id DESC LIMIT 1 OFFSET 200000))').run(cutoff)
    db.prepare('DELETE FROM audit WHERE time < ? OR id <= (SELECT MAX(id) - 2000 FROM audit)').run(cutoff)
  }
  prune()
  const timer = setInterval(prune, 300000).unref()

  function query(params) {
    const range = params.get('range')
    const [count, hours] = Object.hasOwn(ranges, range) ? ranges[range] : ranges['24h']
    const now = Date.now()
    const step = hours * hour
    const from = now - count * step
    const args = [from]
    let where = 'time >= ?'
    for (const field of ['domain', 'service', 'status', 'route', 'operation']) {
      const value = params.get(field)
      if (!value) continue
      where += ' AND ' + field + '=?'
      args.push(value)
    }
    const ids = params.getAll('debugId')
    if (ids.length > 1 || (ids[0] && !validDebugId(ids[0]))) {
      where += ' AND 0'
    } else if (ids[0]) {
      where += ' AND debugId=?'
      args.push(ids[0])
    }
    const table = ' FROM tunnels WHERE ' + where
    const fields = "COUNT(*) AS total, COUNT(latency) AS connected, ROUND(AVG(latency)) AS latency," +
      " SUM(CASE WHEN status IN ('failed','timeout') THEN 1 ELSE 0 END) AS failures," +
      " SUM(CASE WHEN status IN ('active','opening','idle') THEN 1 ELSE 0 END) AS live," +
      ' SUM(up) AS up, SUM(down) AS down,' +
      " COUNT(*) FILTER (WHERE operation='models') AS models," +
      " COUNT(*) FILTER (WHERE operation='import') AS imports," +
      " COUNT(*) FILTER (WHERE operation='login') AS login," +
      " COUNT(*) FILTER (WHERE operation='chat') AS chat"
    // 与总数共用一次聚合，避免分页、服务和区域影响操作类型的归类。
    const { models, imports, login, chat, ...totals } = db.prepare('SELECT ' + fields + table).get(...args)
    const byOperation = { models, import: imports, login, chat }
    const pages = Math.max(1, Math.ceil(totals.total / pageSize))
    const page = Math.max(1, Math.min(pages, Math.trunc(Number(params.get('page'))) || 1))
    const rows = db.prepare('SELECT *' + table + ' ORDER BY id DESC LIMIT ? OFFSET ?')
      .all(...args, pageSize, (page - 1) * pageSize)
    const series = Array.from({ length: count }, (_, i) => ({ time: from + i * step, total: 0, failures: 0 }))
    const buckets = db.prepare('SELECT CAST((time-?)/? AS INTEGER) AS bucket, COUNT(*) AS total,' +
      " SUM(CASE WHEN status IN ('failed','timeout') THEN 1 ELSE 0 END) AS failures" + table + ' GROUP BY bucket')
      .all(from, step, ...args)
    for (const { bucket, total, failures } of buckets) {
      const slot = series[Math.min(count - 1, bucket)]
      slot.total += total
      slot.failures += failures
    }
    return {
      now, totals, series, byOperation, rows, page, pages,
      domains: db.prepare('SELECT DISTINCT domain FROM tunnels ORDER BY domain LIMIT 100').all().map(r => r.domain)
    }
  }

  return {
    adminKey, saveProxy, readProxy, readService, saveService, begin, audit, query, auditQuery,
    previewClear: () => preview('tunnels'),
    clearRecords: (range, snapshot) => clear('tunnels', range, snapshot),
    previewAudit: () => preview('audit'),
    clearAudit: (range, snapshot) => clear('audit', range, snapshot),
    detail(id) { return byId.get(id) },
    close() { clearInterval(timer); db.close() }
  }
}
