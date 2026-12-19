// 系统日志使用定长环形缓冲区进行筛选，批量写入轮转文件，供重启后恢复和导出。
import { app } from 'electron'
import { logText } from '../shared/logText'
import * as path from 'path'
import * as fs from 'fs/promises'
import { LOG_LEVELS, type LogEntry, type LogLevel, type LogQuery, type LogQueryResult } from '../shared/types'

/** 内存里最多保留多少条，超出丢弃最旧的 */
const MEMORY_CAPACITY = 50_000
/** 单个分片文件最多多少条 */
const LINES_PER_FILE = 5_000
/** 最多保留多少个分片文件 */
const KEEP_FILES = 10
/** 写盘批量间隔 */
const FLUSH_INTERVAL_MS = 800
/** 环形缓冲：写满后从头覆盖，entries 的物理顺序不代表时间顺序 */
const buffer: (LogEntry | undefined)[] = []
let writeIndex = 0
let stored = 0
let nextId = 1
// 最近一次系统时间回拨后的首条记录。跨越回拨点时不能按时间二分查找。
let orderedFromId = 0

/** 各级别计数，随环形覆盖同步增减，避免每次查询都全量统计 */
const counts: Record<LogLevel, number> = { debug: 0, info: 0, warn: 0, error: 0 }
/** 分类 -> 条数，计数归零即从下拉选项里移除 */
const categoryCounts = new Map<string, number>()

/** 待落盘队列 */
let pending: LogEntry[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null

/** 当前分片文件与已写行数 */
let currentFile: string | null = null
let currentLines = 0

let notify: ((total: number) => void) | null = null

// 磁盘

export function getLogDir(): string {
  return path.join(app.getPath('userData'), 'logs')
}

function newFileName(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  return path.join(getLogDir(), `app-${stamp}.log`)
}

/** 清掉超出保留份数的旧分片。文件名带 ISO 时间戳，字典序即时间序 */
async function pruneFiles(): Promise<void> {
  try {
    const dir = getLogDir()
    const files = (await fs.readdir(dir)).filter((f) => f.startsWith('app-') && f.endsWith('.log')).sort()
    for (const stale of files.slice(0, Math.max(0, files.length - KEEP_FILES))) {
      await fs.unlink(path.join(dir, stale)).catch(() => undefined)
    }
  } catch {
    // 目录还不存在等情况直接忽略
  }
}

/** 进行中的那一轮落盘；null 表示空闲 */
let flushing: Promise<void> | null = null

/**
 * 把待落盘队列写出去，按分片上限自动换文件。
 * 上一轮还没写完时直接跳过本轮：两轮并发会往同一个分片交错追加、行数也会算错。
 * 跳过不丢数据，新日志留在 pending 里等下一轮。
 */
function flush(): Promise<void> {
  if (flushing || pending.length === 0) return Promise.resolve()
  const batch = pending
  pending = []
  flushing = writeBatch(batch).finally(() => {
    flushing = null
    if (pending.length) scheduleFlush()
  })
  return flushing
}

async function writeBatch(batch: LogEntry[]): Promise<void> {
  try {
    await fs.mkdir(getLogDir(), { recursive: true })
    let offset = 0
    while (offset < batch.length) {
      if (!currentFile || currentLines >= LINES_PER_FILE) {
        currentFile = newFileName()
        currentLines = 0
        await pruneFiles()
      }
      const room = LINES_PER_FILE - currentLines
      const slice = batch.slice(offset, offset + room)
      offset += slice.length
      const text = slice.map((e) => JSON.stringify(e)).join('\n') + '\n'
      await fs.appendFile(currentFile, text, 'utf-8')
      currentLines += slice.length
    }
  } catch {
    // 写盘失败不能影响主流程，也不能再走 log() 否则可能递归
  }
}

// 写入

/** 从 `[Category] message` 里拆出分类；没有前缀则归到 App */
function splitCategory(raw: string): { category: string; message: string } {
  const match = /^\[([^\]]{1,24})\]\s*(.*)$/s.exec(raw)
  if (!match?.[1]) return { category: 'App', message: raw }
  return { category: match[1], message: match[2] || raw }
}

function decCategory(category: string): void {
  const left = (categoryCounts.get(category) ?? 1) - 1
  if (left <= 0) categoryCounts.delete(category)
  else categoryCounts.set(category, left)
}

function indexEntry(entry: LogEntry): void {
  const last = buffer[(writeIndex + MEMORY_CAPACITY - 1) % MEMORY_CAPACITY]
  if (last && entry.at < last.at) orderedFromId = entry.id
  // 覆盖位置上的记录先从统计中扣除。
  const replaced = buffer[writeIndex]
  if (replaced) {
    if (activeFilter?.bits[writeIndex]) {
      activeFilter.bits[writeIndex] = 0
      activeFilter.matched--
    }
    counts[replaced.level]--
    decCategory(replaced.category)
  } else {
    stored++
  }
  buffer[writeIndex] = entry
  writeIndex = (writeIndex + 1) % MEMORY_CAPACITY

  counts[entry.level]++
  categoryCounts.set(entry.category, (categoryCounts.get(entry.category) ?? 0) + 1)
}

/** 记录一条日志 */
export function log(level: LogLevel, raw: string): void {
  const text = logText(raw)
  const { category, message } = splitCategory(text)
  const entry: LogEntry = { id: nextId++, at: Date.now(), level, category, message }

  indexEntry(entry)
  pending.push(entry)
  scheduleFlush()
  scheduleNotify()
}

/**
 * 「有新日志」的推送合并成每 NOTIFY_MS 一次。
 * 若每写一行就推一次 IPC，批量刷新时渲染层每条 console.info 都要转发回来再推回去，
 * 一来一回把 IPC 打满。界面按 700ms 节流重查，这里合并不影响实时性。
 */
const NOTIFY_MS = 250
let notifyTimer: ReturnType<typeof setTimeout> | null = null

function scheduleNotify(): void {
  if (!notify || notifyTimer) return
  notifyTimer = setTimeout(() => {
    notifyTimer = null
    notify?.(stored)
  }, NOTIFY_MS)
}

// 查询

// 每个物理槽位只保存一个命中标记，覆盖或过期时扣减计数。
interface FilterIndex {
  key: string
  cursor: number
  since?: number
  start: number
  matched: number
  bits: Uint8Array
}
let activeFilter: FilterIndex | undefined

function slot(id: number): number {
  return (writeIndex + MEMORY_CAPACITY - (nextId - id)) % MEMORY_CAPACITY
}

function lowerBound(first: number, since: number): number {
  let end = nextId
  while (first < end) {
    const mid = first + Math.floor((end - first) / 2)
    if (buffer[slot(mid)]!.at < since) first = mid + 1
    else end = mid
  }
  return first
}

export function queryLogs(query: LogQuery = {}): LogQueryResult {
  const { keyword, levels, category, since, previousSince, limit = 1000, afterId } = query
  const needle = keyword?.trim().toLowerCase()
  const levelSet = levels?.length ? new Set(levels) : null
  const cursor = stored ? nextId - 1 : 0
  const firstId = nextId - stored
  const ordered = since === undefined || firstId >= orderedFromId
  const start = ordered && since !== undefined ? lowerBound(firstId, since) : firstId
  const filtered = !!(levelSet || category || needle || !ordered)
  const key = filtered && ordered ? JSON.stringify([needle, levels, category, limit]) : ''
  const sameWindow = since === undefined
    ? previousSince === undefined
    : previousSince !== undefined && since >= previousSince
  const delta = ordered && sameWindow && afterId !== undefined && Number.isSafeInteger(afterId)
    && afterId >= firstId && afterId <= cursor
    && (!filtered || (activeFilter?.key === key && activeFilter.cursor === afterId && activeFilter.since === previousSince))

  let cache: FilterIndex | undefined
  if (key) {
    if (delta && activeFilter) {
      cache = activeFilter
      // 已被环形缓冲覆盖的行由 indexEntry 处理，这里只移除时间窗口滑出的部分。
      const end = Math.min(start, cache.cursor + 1)
      for (let id = Math.max(firstId, cache.start); id < end; id++) {
        const pos = slot(id)
        cache.matched -= cache.bits[pos]!
        cache.bits[pos] = 0
      }
      cache.start = start
      cache.since = since
    } else {
      cache = { key, cursor, start, since, matched: 0, bits: new Uint8Array(MEMORY_CAPACITY) }
    }
  }
  const hits: LogEntry[] = []
  let matched = cache?.matched ?? 0
  const inWindow = nextId - start
  const available = delta ? Math.min(inWindow, cursor - afterId) : inWindow
  const scan = filtered ? available : Math.min(available, Math.max(0, Math.ceil(limit)))
  for (let i = 1; i <= scan; i++) {
    const pos = (writeIndex - i + MEMORY_CAPACITY) % MEMORY_CAPACITY
    const entry = buffer[pos]
    if (!entry || (levelSet && !levelSet.has(entry.level))) continue
    if (category && entry.category !== category) continue
    if (!ordered && since !== undefined && entry.at < since) continue
    if (needle && !`${entry.category} ${entry.message}`.toLowerCase().includes(needle)) continue
    if (cache) cache.bits[pos] = 1
    matched++
    if (hits.length < limit) hits.push(entry)
  }
  if (cache) {
    cache.matched = matched
    cache.cursor = cursor
    activeFilter = cache
  }
  return {
    entries: hits.reverse(),
    cursor,
    ...(delta ? { afterId, firstId } : {}),
    matched: filtered ? matched : inWindow,
    total: stored,
    counts: { ...counts },
    categories: [...categoryCounts.keys()].sort()
  }
}

/** 清空内存与磁盘上的全部日志 */
export async function clearLogs(): Promise<void> {
  while (flushing) await flushing
  if (flushTimer) clearTimeout(flushTimer)
  if (notifyTimer) clearTimeout(notifyTimer)
  flushTimer = notifyTimer = null
  activeFilter = undefined
  buffer.length = 0
  writeIndex = 0
  stored = 0
  orderedFromId = 0
  pending = []
  for (const level of LOG_LEVELS) counts[level] = 0
  categoryCounts.clear()
  currentFile = null
  currentLines = 0
  // 清理期间收到的新日志保留到下一批，防止旧分片在删除后又被写回。
  flushing = removeLogFiles().finally(() => {
    flushing = null
    if (pending.length) scheduleFlush()
  })
  await flushing
  notify?.(stored)
}

async function removeLogFiles(): Promise<void> {
  try {
    const dir = getLogDir()
    const files = await fs.readdir(dir)
    for (const file of files.filter((f) => f.startsWith('app-') && f.endsWith('.log'))) {
      await fs.unlink(path.join(dir, file)).catch(() => undefined)
    }
  } catch {
    // 目录不存在即无需清理
  }
}

/** 导出为纯文本，供界面下载。不传筛选就是全部 */
export function exportLogs(query: LogQuery = {}): string {
  const { entries } = queryLogs({ ...query, afterId: undefined, limit: MEMORY_CAPACITY })
  return entries
    .map((e) => `${new Date(e.at).toISOString()} [${e.level.toUpperCase()}] [${e.category}] ${e.message}`)
    .join('\n')
}

// 只在有新日志时唤醒。写入中的新增条目交给 finally 安排下一批。
function scheduleFlush(): void {
  if (flushTimer || flushing) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    void flush()
  }, FLUSH_INTERVAL_MS)
  flushTimer.unref()
}

export function initLogger(onAppend: (total: number) => void): void {
  notify = onAppend
}

/** 退出前把剩余日志刷出去 */
export async function shutdownLogger(): Promise<void> {
  if (notifyTimer) clearTimeout(notifyTimer)
  notifyTimer = null
  // 定时器那一轮可能还没写完：等它结束，再把剩下的刷出去
  while (flushing) await flushing
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = null
  await flush()
}
