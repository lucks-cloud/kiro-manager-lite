// 本地反代的用量统计（按账号、按反代 Key）：单独一个不加密的小文件，内存累加、合并落盘
//
// 每个请求都会更新统计。主库是加密的整份文件（含全部账号，约 2MB），写一次要整份加密重写，
// 主线程上十几毫秒；统计放在这里，一次落盘只写这一个小文件。
// 内容只有账号邮箱、请求数、积分、token 数这类元信息，和请求日志同一级别，不加密。
// 1.5 秒内的变更合成一次写；停止反代、导出备份、退出应用时会立即 flush，被强杀最多丢最后 1.5 秒。
import Store from 'electron-store'
import { bufferedWrite } from './bufferedWrite'
import { addStats, emptyStats, keyUsageRows, type AccountDelta, type UsageLookup } from './proxyUsageRows'
import { migrateLegacyProxyUsage } from './store'
import type { ProxyAccountUsage, ProxyKeyUsage } from '../shared/types'

interface Schema {
  /** 按账号累计 */
  accounts: ProxyAccountUsage[]
  /** 按反代 Key 累计，键是 Key 的 id */
  keys: Record<string, ProxyKeyUsage>
  /** 已从主库搬过来；搬过一次就不再看主库 */
  migrated: boolean
}

let store: Store<Schema>
let cache: { accounts: ProxyAccountUsage[]; keys: Record<string, ProxyKeyUsage> } | null = null

/** 首次读取时载入；主库里还留着统计的（升级上来的用户）搬到这里并从主库删掉 */
function data(): { accounts: ProxyAccountUsage[]; keys: Record<string, ProxyKeyUsage> } {
  if (cache) return cache
  store = new Store<Schema>({
    name: 'kiro-proxy-usage',
    defaults: { accounts: [], keys: {}, migrated: false }
  })
  const snapshot = store.store
  const { accounts, keys } = snapshot.migrated ? snapshot : migrateLegacyProxyUsage(legacy => {
    store.set({ ...legacy, migrated: true })
  })
  cache = {
    accounts: Array.isArray(accounts) ? accounts : [],
    keys: keys && typeof keys === 'object' ? keys : {}
  }
  return cache
}

export const { flush: flushUsage, schedule: scheduleUsageFlush } = bufferedWrite(() => {
  if (cache) store.set({ accounts: cache.accounts, keys: cache.keys })
})

export const {
  keyUsage,
  recordKeyUsage, resetProxyKeyUsage, stagePromotion
} = keyUsageRows<ProxyKeyUsage>(
  data,
  keyId => ({ keyId, total: emptyStats(), byModel: {}, byDay: {}, recent: [] }),
  (entry, keyId) => ({ ...entry, keyId }),
  event => {
    if (event.op === 'reset' || event.op === 'promote') return flushUsage(true)
    if (event.op === 'record') {
      const { record, day, id } = event
      const usage = data().keys[id]
      addStats((usage.byModel[record.model] ??= emptyStats()), record)
      addStats((usage.byDay[day] ??= emptyStats()), record)
      // The statistics dialog supports arbitrary historical date ranges.
      usage.recent.unshift(record)
    }
    scheduleUsageFlush()
  }
)

// Preserve legacy duplicates: update the first row and display the last.
let first: Map<string, number> | undefined
let duplicates: Map<string, number> | undefined
function positions(rows: ProxyAccountUsage[]) {
  if (first) return first
  const index = new Map<string, number>()
  for (let i = 0; i < rows.length; i++) {
    const id = rows[i].accountId
    if (index.has(id)) (duplicates ??= new Map()).set(id, i)
    else index.set(id, i)
  }
  return first = index
}

function latestAccountUsage(id: string): ProxyAccountUsage | undefined {
  const rows = data().accounts
  const index = positions(rows)
  const at = duplicates?.get(id) ?? index.get(id)
  return at === undefined ? undefined : rows[at]
}

export function recordAccountUsage(delta: AccountDelta): void {
  const id = delta.accountId
  const rows = data().accounts
  const index = positions(rows)
  const at = index.get(id)
  const previous = at === undefined ? undefined : rows[at]
  const row = {
    ...previous,
    accountId: id,
    email: delta.email,
    requests: (previous?.requests ?? 0) + 1,
    failed: (previous?.failed ?? 0) + (delta.failed ? 1 : 0),
    credits: (previous?.credits ?? 0) + delta.credits,
    inputTokens: (previous?.inputTokens ?? 0) + delta.inputTokens,
    outputTokens: (previous?.outputTokens ?? 0) + delta.outputTokens,
    totalResponseMs: (previous?.totalResponseMs ?? 0) + delta.durationMs,
    lastUsedAt: delta.at
  }
  if (at === undefined) {
    index.set(id, rows.length)
    rows.push(row)
  } else rows[at] = row
  scheduleUsageFlush()
}

export function clearAccountUsage(): void {
  data().accounts = []
  first = duplicates = undefined
  flushUsage(true)
}

export function accountUsage(): ProxyAccountUsage[] {
  return data().accounts
}

export function accountUsageLookup(): UsageLookup {
  return latestAccountUsage
}

export function accountStatistics(): Record<string, unknown> {
  /*
   * accountStats：按账号 id 的字典。
   * 数据是持久化的累计值，不只算本次启动以来，重启后不会清零。
   */
  const accountStats: Record<string, unknown> = {}
  for (const item of accountUsage()) {
    const input = item.inputTokens ?? 0
    const output = item.outputTokens ?? 0
    const totalMs = item.totalResponseMs ?? 0
    accountStats[item.accountId] = {
      email: item.email,
      requests: item.requests,
      tokens: input + output,
      inputTokens: input,
      outputTokens: output,
      errors: item.failed,
      credits: item.credits,
      lastUsed: item.lastUsedAt,
      avgResponseTime: item.requests ? Math.round(totalMs / item.requests) : 0,
      totalResponseTime: totalMs
    }
  }
  return accountStats
}
