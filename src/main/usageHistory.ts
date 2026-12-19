// 账号与 API Key 共用积分历史。内存中更新快照，批量刷新合并落盘。
import Store from 'electron-store'
import type { AccountUsage, RecentUsage, UsageHistoryColumns, UsageHistoryEntry } from '../shared/types'

/** 每个账号最多保留的记录数，超出丢弃最早的 */
const MAX_ENTRIES_PER_ACCOUNT = 2000
/** 积分变化小于这个值当作没变（接口返回的浮点尾差） */
const EPSILON = 1e-6
/** 追加记录后的落盘延迟，把批量刷新期间的写入合并成一次 */
const FLUSH_DELAY_MS = 1000

type HistoryMap = Record<string, UsageHistoryEntry[]>

interface Schema {
  /** accountId -> 按时间升序的记录 */
  history: HistoryMap
}

const store = new Store<Schema>({
  name: 'kiro-usage-history',
  defaults: { history: {} }
})

/** 整张表的内存副本，读写都走它 */
let cache: HistoryMap | null = null
let dirty = false
let flushTimer: NodeJS.Timeout | null = null

function history(): HistoryMap {
  return cache ??= Object.assign(Object.create(null) as HistoryMap, store.get('history'))
}

/** 立即落盘，并取消待执行的延迟落盘（应用退出前也要调一次） */
export function flushUsageHistory(): void {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  if (cache && dirty) {
    store.set('history', cache)
    dirty = false
  }
}

function scheduleFlush(): void {
  if (flushTimer) return
  flushTimer = setTimeout(flushUsageHistory, FLUSH_DELAY_MS)
  // 不因为这个定时器阻止进程退出
  flushTimer.unref?.()
}

/** 一次遍历汇总全部赠送额度；没有赠送额度时两个字段都留空 */
function sumBonuses(usage: AccountUsage): { current?: number; limit?: number } {
  const bonuses = usage.bonuses
  if (!bonuses?.length) return {}
  let current = 0
  let limit = 0
  for (const bonus of bonuses) {
    current += bonus.current || 0
    limit += bonus.limit || 0
  }
  return { current, limit }
}

const extraColumns = [
  'baseCurrent', 'baseLimit', 'freeTrialCurrent', 'freeTrialLimit', 'bonusCurrent', 'bonusLimit'
] as const

/** 长时间序列按列通过 IPC 传输，只有出现过的赠送或试用字段才分配列。 */
export function getUsageHistory(accountId: string, mode?: 'columns'): UsageHistoryEntry[] | UsageHistoryColumns {
  const rows = history()[accountId] ?? []
  if (mode !== 'columns' || rows.length < 128) return rows
  const result: UsageHistoryColumns = {
    at: [], current: [], limit: [], delta: [], percentUsed: [], extra: {},
    minTime: rows[0]!.at, maxTime: rows[0]!.at, maxCurrent: 0, consumed: 0
  }
  rows.forEach((row, index) => {
    result.at.push(row.at)
    result.current.push(row.current)
    result.limit.push(row.limit)
    result.delta.push(row.delta)
    result.percentUsed.push(row.percentUsed)
    result.minTime = Math.min(result.minTime, row.at)
    result.maxTime = Math.max(result.maxTime, row.at)
    result.maxCurrent = Math.max(result.maxCurrent, row.current)
    result.consumed += Math.max(0, row.delta)
    for (const key of extraColumns) {
      const value = row[key]
      if (value == null) continue
      const column = result.extra[key] ??= new Array<number | null>(rows.length).fill(null)
      column[index] = value
    }
  })
  return result
}

const HALF_HOUR_MS = 30 * 60_000
const HOUR_MS = 60 * 60_000
const DAY_MS = 24 * HOUR_MS

type Totals = Record<string, RecentUsage>

interface RecentCursor {
  revision: number
  at: number
  due: Map<string, number>
  timer: NodeJS.Timeout
}

// 每个窗口只保留一组查询的 ID 和下次变化时间。停止分钟轮询后自动释放。
const readers = new Map<number, RecentCursor>()
let revision = 0

function changed(id: string): void {
  dirty = true
  for (const { due } of readers.values()) {
    if (due.has(id)) due.set(id, -Infinity)
  }
}

/** 只累计正消耗。边界时刻仍在窗口内，下一毫秒才移出。 */
function summarize(entries: UsageHistoryEntry[], at: number, id: string, result: Totals): number {
  let m30 = 0, m60 = 0, h24 = 0
  let due = Infinity
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i]
    if (!entry) continue
    const time = Number(entry.at)
    const age = at - time
    if (age > DAY_MS) break
    if (!(entry.delta > 0)) continue
    if (age < 0) {
      due = Math.min(due, time)
      continue
    }
    h24 += entry.delta
    if (age <= HOUR_MS) m60 += entry.delta
    if (age <= HALF_HOUR_MS) m30 += entry.delta
    const window = age <= HALF_HOUR_MS ? HALF_HOUR_MS : age <= HOUR_MS ? HOUR_MS : DAY_MS
    due = Math.min(due, Math.floor(time + window) + 1)
  }
  result[id] = { m30: Number(m30.toFixed(6)), m60: Number(m60.toFixed(6)), h24: Number(h24.toFixed(6)) }
  return due
}

export function getRecentUsage(subjectIds: string[], at = Date.now()): Totals {
  const all = history()
  const result: Totals = Object.create(null)
  for (const id of subjectIds) {
    const entries = all[id]
    if (entries?.length) summarize(entries, at, id, result)
  }
  return result
}

/** 首次提交完整成员，续读只返回写入、删除或跨过时间边界的条目。 */
export function pollRecentUsage(owner: number, ids: string[] | null, since: number, at = Date.now()) {
  const active = readers.get(owner)
  if (ids?.length === 0) {
    // 释放请求可能晚于新页面的首读，只能回收同一版本。
    if (active && active.revision === since) {
      clearTimeout(active.timer)
      readers.delete(owner)
    }
    return { data: {} }
  }
  let due: Map<string, number>
  let partial = false
  if (ids) {
    due = new Map()
    for (const id of ids) due.set(id, 0)
  } else {
    if (!active || active.revision !== since) return { retry: true }
    due = active.due
    partial = at >= active.at
  }
  const all = history()
  const data: Totals = Object.create(null)
  const removed: string[] = []
  for (const [id, deadline] of due) {
    if (partial && deadline > at) continue
    const entries = all[id]
    if (entries?.length) {
      due.set(id, summarize(entries, at, id, data))
    } else {
      due.set(id, Infinity)
      if (partial) removed.push(id)
    }
  }
  if (active) clearTimeout(active.timer)
  const timer = setTimeout(() => readers.delete(owner), 120_000)
  timer.unref?.()
  readers.set(owner, { revision: ++revision, at, due, timer })
  return { data, revision, partial, removed }
}

/**
 * 记录一次积分快照。
 *
 * 只有积分或额度真的变了才落一条，否则每分钟一次的自动刷新会把日志灌满。
 * 返回是否写入了新记录。
 */
export function appendUsagePoint(accountId: string, usage: AccountUsage): boolean {
  if (!accountId || !usage) return false

  const all = history()
  const entries = all[accountId] ?? []
  const last = entries.at(-1)

  const current = usage.current || 0
  const limit = usage.limit || 0
  if (last && Math.abs(last.current - current) < EPSILON && last.limit === limit) return false

  const bonus = sumBonuses(usage)
  entries.push({
    at: usage.lastUpdated || Date.now(),
    current,
    limit,
    percentUsed: usage.percentUsed || 0,
    delta: last ? Number((current - last.current).toFixed(6)) : 0,
    baseCurrent: usage.baseCurrent,
    baseLimit: usage.baseLimit,
    freeTrialCurrent: usage.freeTrialCurrent,
    freeTrialLimit: usage.freeTrialLimit,
    bonusCurrent: bonus.current,
    bonusLimit: bonus.limit
  })

  // 超量时截掉最早的部分
  all[accountId] =
    entries.length > MAX_ENTRIES_PER_ACCOUNT ? entries.slice(-MAX_ENTRIES_PER_ACCOUNT) : entries
  changed(accountId)
  scheduleFlush()
  return true
}

export function clearUsageHistory(accountId: string): number {
  return clearUsageHistories([accountId])
}

/** 先移除整批记录，再合并为一次同步写盘。 */
export function clearUsageHistories(ids: readonly string[]): number {
  if (!ids.length) return 0
  const all = history()
  let count = 0
  for (const id of ids) {
    const size = all[id]?.length
    if (!size) continue
    count += size
    delete all[id]
    changed(id)
  }
  if (count) flushUsageHistory()
  return count
}

/** 删除已经不存在的 API Key 留下的用量历史。 */
export function pruneKeyUsageHistory(keepKeyIds: string[]): number {
  const keep = new Set(keepKeyIds.map((id) => `key:${id}`))
  const all = history()
  let removed = 0
  for (const id of Object.keys(all)) {
    if (!id.startsWith('key:') || keep.has(id)) continue
    delete all[id]
    changed(id)
    removed++
  }
  if (removed) flushUsageHistory()
  return removed
}

/** 删除已经不存在的账号留下的历史；API Key 使用独立 key: 命名空间，由 Key 删除流程清理。 */
export function pruneUsageHistory(keepAccountIds: string[]): number {
  const keep = new Set(keepAccountIds)
  const all = history()
  let removed = 0
  for (const id of Object.keys(all)) {
    if (id.startsWith('key:') || keep.has(id)) continue
    delete all[id]
    changed(id)
    removed++
  }
  if (removed) flushUsageHistory()
  return removed
}
