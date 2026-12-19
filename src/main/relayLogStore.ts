// API反代的请求日志：本机转发服务每转发一个请求记一条，存一份累计统计
//
// 和本地反代的 proxyLogStore 同一个做法：单独的不加密 electron-store（日志只有用量元信息，没有 Key 和内容），
// 内存里一份数组，改动后防抖落盘，退出时同步落盘。沿用旧版「从会话文件整理日志」时的文件名 kiro-relay-logs，
// 清除全部数据时的辅助库清单（dataBackup 的 AUX_STORES）不用跟着改；旧版留下的字段读到时清掉。
import Store from 'electron-store'
import { watching } from './activity'
import { bufferedWrite } from './bufferedWrite'
import { t } from './i18n'
import type { RelayLogEntry, RelayLogStats } from '../shared/types'

/** 最多留多少条：比本地反代多，agent 一次任务就能发几十上百个请求 */
const RELAY_LOG_CAPACITY = 1000

interface Schema {
  logs: RelayLogEntry[]
  stats: RelayLogStats
}

function emptyRelayStats(): RelayLogStats {
  return {
    requests: 0,
    succeeded: 0,
    failed: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0
  }
}

let store: Store<Schema>

let logs: RelayLogEntry[] = []
let stats: RelayLogStats = emptyRelayStats()
let loaded = false

/** 新版的条目都有 state；旧版从会话文件整理的条目没有，丢掉 */
function isCurrentEntry(value: unknown): value is RelayLogEntry {
  const e = value as Partial<RelayLogEntry> | null
  return !!e && typeof e === 'object' && typeof e.id === 'number' && typeof e.state === 'string'
}

function load(): void {
  if (loaded) return
  store = new Store<Schema>({ name: 'kiro-relay-logs', defaults: { logs: [], stats: emptyRelayStats() } })
  const snapshot = store.store
  // 旧版的扫描游标与时间：已经用不上
  for (const legacy of ['cursors', 'lastScanAt']) {
    if (Object.hasOwn(snapshot, legacy)) store.delete(legacy as keyof Schema)
  }
  const raw = snapshot.logs
  let changed = false
  logs = (Array.isArray(raw) ? raw : []).filter(isCurrentEntry).slice(0, RELAY_LOG_CAPACITY)
  // 上次退出时还没结束的请求：连接已经断了，记成失败
  for (const entry of logs) {
    if (entry.state === 'pending' || entry.state === 'streaming') {
      changed = true
      entry.state = 'error'
      entry.error ??= t('relay.forwardInterrupted')
    }
  }
  const storedStats = snapshot.stats as Partial<RelayLogStats> | undefined
  stats = { ...emptyRelayStats(), ...(storedStats && typeof storedStats === 'object' ? storedStats : {}) }
  // 旧版的统计没有成功 / 失败数，按已有日志补一个大概
  if (!storedStats || typeof storedStats.succeeded !== 'number') {
    changed = true
    stats.succeeded = logs.filter((e) => e.state === 'success').length
    stats.failed = logs.filter((e) => e.state === 'error').length
  }
  loaded = true
  if (changed) scheduleRelayLogFlush()
}

let notify: (event: 'log', payload: unknown) => void = () => undefined

export const localRelayLogs = {
  bind(notifier: typeof notify): void {
    notify = notifier
  },
  snapshot(): Schema {
    load()
    return { logs: logs.map(entry => ({ ...entry })), stats: { ...stats } }
  },
  clear(): void {
    load()
    logs = []
    stats = emptyRelayStats()
    flush(true)
    if (watching('relay:log')) notify('log', null)
  }
}

export function recordRelayLog(stage: 'begin' | 'body' | 'headers' | 'finish', entry: RelayLogEntry): void {
  // This store already holds the same entry by reference.
  if (stage === 'body') return
  load()
  if (stage === 'begin') {
    stats.requests++
    logs.unshift(entry)
    if (logs.length > RELAY_LOG_CAPACITY) logs.length = RELAY_LOG_CAPACITY
    scheduleRelayLogFlush()
  } else if (stage === 'finish') {
    if (entry.state === 'success') {
      stats.succeeded++
      stats.inputTokens += entry.inputTokens ?? 0
      stats.outputTokens += entry.outputTokens ?? 0
      stats.cacheReadTokens += entry.cacheReadTokens ?? 0
      stats.cacheCreationTokens += entry.cacheCreationTokens ?? 0
    } else {
      stats.failed++
    }
    scheduleRelayLogFlush()
  }
  if (watching('relay:log')) notify('log', { entry: { ...entry }, stats: { ...stats } })
}

/** 下一条日志的 id：接着已有的最大值往下编，重启后也不会和旧的撞 */
export function nextRelayLogId(): number {
  load()
  return logs.reduce((max, e) => Math.max(max, e.id), 0) + 1
}

const { flush, schedule: scheduleRelayLogFlush } = bufferedWrite(() => {
  if (loaded) store.set({ logs, stats })
})
export const flushRelayLogs = flush
