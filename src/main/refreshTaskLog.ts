// 账号刷新任务日志：记录每次手动 / 自动刷新密钥与用量的过程与逐个账号的结果
//
// 单独一个 store 文件：一条日志可能带上千个账号的结果，和账号数据混在一起会拖慢主库写盘。
// 渲染进程按条 upsert，这里在内存里维护整张表，合并成一次防抖落盘。
import Store from 'electron-store'
import {
  REFRESH_TASK_LOG_LIMIT,
  refreshTaskScopeOf,
  type RefreshTaskLog,
  type RefreshTaskScope
} from '../shared/types'

const REFRESH_TASK_LOG_STORE = 'kiro-refresh-task-log'

const FLUSH_DELAY_MS = 1000

interface Schema {
  /** 最新的在前 */
  logs: RefreshTaskLog[]
}

const store = new Store<Schema>({
  name: REFRESH_TASK_LOG_STORE,
  defaults: { logs: [] }
})

let cache: RefreshTaskLog[] | null = null
let flushTimer: NodeJS.Timeout | null = null

/** 结束时间取最后一条结果的时间，没有结果就用开始时间，耗时才不会被算成「到现在为止」 */
function markAborted(log: RefreshTaskLog): void {
  log.status = 'aborted'
  log.finishedAt ??= log.items?.at(-1)?.at ?? log.startedAt
}

function logs(): RefreshTaskLog[] {
  if (!cache) {
    const raw = store.get('logs')
    cache = Array.isArray(raw) ? raw : []
    // 上次退出（关闭软件、崩溃）时还在跑的任务不会再有结果了，冷启动时统一标成「已中止」
    let changed = false
    for (const log of cache) {
      if (log.status === 'running') {
        markAborted(log)
        changed = true
      }
    }
    if (changed) scheduleFlush()
  }
  return cache
}

export function flushRefreshTaskLog(): void {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  if (cache) store.set('logs', cache)
}

function scheduleFlush(): void {
  if (flushTimer) return
  flushTimer = setTimeout(flushRefreshTaskLog, FLUSH_DELAY_MS)
  flushTimer.unref?.()
}

export function getRefreshTaskLogs(mode?: 'summary' | 'detail', id?: string): RefreshTaskLog[] {
  const list = logs()
  if (mode === 'summary') return list.map(log => ({ ...log, items: [] }))
  if (mode === 'detail') {
    const entry = typeof id === 'string' && list.find(log => log.id === id)
    return entry ? [entry] : []
  }
  return list
}

/**
 * 界面重新加载（强制刷新、热更新）时调用：主进程没重启，内存里仍是「进行中」的残留，
 * 而跑它的那个页面已经没了，同样标成「已中止」。keepIds 是新页面自己刚开的任务，不动。
 */
export function abortStaleRefreshTaskLogs(keepIds: string[], mode?: 'cleanup'): RefreshTaskLog[] {
  const list = logs()
  const keep = new Set(keepIds)
  let changed = false
  for (const log of list) {
    if (log.status === 'running' && !keep.has(log.id)) {
      markAborted(log)
      changed = true
    }
  }
  if (changed) scheduleFlush()
  return mode === 'cleanup' ? [] : list
}

/** 账号刷新与 API Key 刷新各保留最近 REFRESH_TASK_LOG_LIMIT 条（列表最新在前） */
function trimPerScope(list: RefreshTaskLog[]): RefreshTaskLog[] {
  const seen: Record<string, number> = {}
  return list.filter((log) => {
    const scope = refreshTaskScopeOf(log.kind)
    seen[scope] = (seen[scope] ?? 0) + 1
    return seen[scope] <= REFRESH_TASK_LOG_LIMIT
  })
}

/** 按 id 替换或插到最前，超出上限丢弃同类里最早的 */
export function upsertRefreshTaskLog(entry: RefreshTaskLog, offset?: number): number {
  if (!entry || typeof entry.id !== 'string' || (offset !== undefined && !Array.isArray(entry.items))) {
    throw Error('Invalid refresh log')
  }
  const list = logs()
  const index = list.findIndex((log) => log.id === entry.id)
  if (offset !== undefined) {
    const before = list[index]
    if (!Number.isSafeInteger(offset) || offset <= 0 || !before || before.status !== 'running' ||
        before.startedAt !== entry.startedAt || before.kind !== entry.kind ||
        before.trigger !== entry.trigger || before.total !== entry.total ||
        before.items?.length !== offset || !Number.isSafeInteger(entry.success) ||
        !Number.isSafeInteger(entry.failed) || entry.success < before.success ||
        entry.failed < before.failed || entry.success + entry.failed !== offset + entry.items.length) {
      throw Error('Refresh log changed')
    }
    entry = { ...entry, items: before.items.concat(entry.items) }
  }
  if (index >= 0) list[index] = entry
  else list.unshift(entry)
  cache = trimPerScope(list)
  scheduleFlush()
  return entry.items?.length ?? 0
}

/** 清空日志；传 scope 时只清这一类（任务管理弹窗各管各的），不传清全部（初始化） */
export function clearRefreshTaskLogs(scope?: RefreshTaskScope): number {
  const list = logs()
  const keep = scope ? list.filter((log) => refreshTaskScopeOf(log.kind) !== scope) : []
  const count = list.length - keep.length
  cache = keep
  flushRefreshTaskLog()
  return count
}
