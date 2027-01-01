import { action, observable } from 'mobx'
import { cell, derive, snapshot, singleton } from '@/state/cell'
import {
  REFRESH_TASK_LOG_LIMIT,
  refreshTaskScopeOf,
  type RefreshDetailQuery,
  type RefreshStepResult,
  type RefreshTaskDetail,
  type RefreshTaskItem,
  type RefreshTaskKind,
  type RefreshTaskLog,
  type RefreshTaskScope,
  type RefreshTaskStatus,
  type RefreshTaskTrigger
} from '@shared/types'
import { toPlain } from '@/utils/ipc'
import { t } from '@/i18n'

/** 任务进行中时多久落一次盘：中途退出也能留下大部分结果 */
const RUNNING_SAVE_MS = 10_000
export const DETAIL_PAGE_SIZE = 50

/** 一个账号的分步结果；没有执行的步骤不传 */
export interface RefreshSteps {
  key?: RefreshStepResult
  usage?: RefreshStepResult
}

/** 一条进行中的任务日志的写入句柄 */
interface RefreshTaskRecorder {
  /** 这条日志的 id，界面上点进度条打开它 */
  readonly id: string
  skip(): void
  record(accountId: string, email: string, steps: RefreshSteps): void
  finish(status: Exclude<RefreshTaskStatus, 'running'>): void
}

interface TaskWrite {
  offset: number
  pending: boolean
  writing?: Promise<void>
}

/** 仅复制这次要发的明细。旧主进程全量写成功但不回报长度，后续仍发全量。 */
async function send(entry: RefreshTaskLog, offset: number): Promise<'saved' | 'legacy' | null> {
  const raw = entry
  const count = raw.items.length
  try {
    const result = offset
      ? await window.api.upsertRefreshTaskLog(toPlain({ ...raw, items: raw.items.slice(offset) }), offset)
      : await window.api.upsertRefreshTaskLog(toPlain(raw))
    if (!result.success) return null
    if (result.data?.savedItems === count) return 'saved'
    return !offset && result.data == null ? 'legacy' : null
  } catch {
    return null
  }
}

/** 这类任务会执行哪些步骤 */
export function kindSteps(kind: RefreshTaskKind): { key: boolean; usage: boolean } {
  return { key: kind === 'key' || kind === 'both', usage: kind !== 'key' }
}

/** 列表最新在前：账号刷新与 API Key 刷新各留最近 REFRESH_TASK_LOG_LIMIT 条 */
function trimPerScope(list: RefreshTaskLog[]): RefreshTaskLog[] {
  const seen: Record<string, number> = {}
  return list.filter((log) => {
    const scope = refreshTaskScopeOf(log.kind)
    seen[scope] = (seen[scope] ?? 0) + 1
    return seen[scope] <= REFRESH_TASK_LOG_LIMIT
  })
}

function validPage(entry: RefreshTaskDetail, requested: number): boolean {
  const page = entry.detailPage
  if (!page || typeof page.version !== 'string' || !page.version || !Array.isArray(page.indices)) return false
  const { total, matched, okCount, indices } = page
  if (![total, matched, okCount].every(n => Number.isSafeInteger(n) && n >= 0)
    || matched > total || okCount > total) return false
  const actual = Math.min(requested, Math.max(1, Math.ceil(matched / DETAIL_PAGE_SIZE)))
  return page.page === actual && entry.items.length === indices.length
    && indices.length === Math.min(DETAIL_PAGE_SIZE, matched - (actual - 1) * DETAIL_PAGE_SIZE)
    && indices.every((n, i) => Number.isSafeInteger(n) && n >= 0 && n < (i ? indices[i - 1] ?? 0 : total))
}

/** 仅在用户读取历史时兼容返回整表或拒绝分页参数的主进程。 */
async function readHistory(
  current: () => boolean,
  id?: string,
  query: RefreshDetailQuery = { page: 1, filter: 'all', keyword: '' }
): Promise<RefreshTaskDetail[] | null> {
  for (const legacy of [false, true]) {
    if (!current()) return null
    try {
      const result = legacy
        ? await window.api.listRefreshTaskLogs()
        : id === undefined
          ? await window.api.listRefreshTaskLogs('summary')
          : await window.api.listRefreshTaskLogs('detail', id, query)
      if (!current()) return null
      if (!result.success || !Array.isArray(result.data)) continue
      if (id === undefined) return result.data.map((log) => ({ ...log, items: [] }))
      const match = result.data.find((log) => log.id === id)
      if (!match) return []
      if (!Array.isArray(match.items)) continue
      if (match.detailPage) {
        if (!legacy && validPage(match, query.page)) return [match]
        continue
      }
      if (match.items.length >= match.success + match.failed) return [match]
    } catch {
      // 旧协议也读不到时由弹窗显示失败，允许重试。
    }
  }
  return null
}

export const getRefreshLogStore = singleton(() => {
  // 只有本页创建的记录可以写回。旧记录只缓存摘要，逐条结果随详情弹窗释放。
  const local = snapshot<RefreshTaskLog[]>([])
  const summaries = snapshot<RefreshTaskLog[]>([])
  const released = new WeakSet<RefreshTaskLog>()
  const writes = new Map<RefreshTaskLog, TaskWrite>()
  const clearing = { account: 0, apikey: 0 }
  const logs = derive(() => {
    const own = new Set(local.value.map((log) => log.id))
    const merged = [...local.value, ...summaries.value.filter((log) => !own.has(log.id))]
    return trimPerScope(merged.sort((a, b) => b.startedAt - a.startedAt))
  })
  let revision = 0
  const clearedAt = { account: 0, apikey: 0 }

  /** 正在查看「刷新结果」的任务 id；任何地方（任务管理、标题栏进度）都可以设置它来打开详情 */
  const detailId = cell<string | null>(null)
  const detail = snapshot<RefreshTaskDetail | null>(null)
  const detailError = cell(false)
  const detailLoading = cell(false)
  let detailRequest = 0

  /** 某一类的日志（最新在前） */
  function logsOf(scope: RefreshTaskScope): RefreshTaskLog[] {
    return logs.value.filter((log) => refreshTaskScopeOf(log.kind) === scope)
  }

  /** API Key 刷新当前进行中的那条（同一时间只有一轮在跑）；账号刷新的日志 id 由 accounts store 按通道记录 */
  const runningApiKeyLog = derive(
    () => local.value.find((log) => log.status === 'running' && log.kind === 'apikey') ?? null
  )

  function openDetail(id: string): Promise<void> {
    detailRequest = 0
    detail.value = null
    detailError.value = false
    detailLoading.value = false
    detailId.value = id
    detail.value = local.value.find((log) => log.id === id && !released.has(log)) ?? null
    return detail.value ? Promise.resolve() : requestDetail(id)
  }

  async function requestDetail(id: string, query?: RefreshDetailQuery): Promise<void> {
    const request = ++revision
    detailRequest = request
    detailLoading.value = true
    const entry = (await readHistory(() => request === detailRequest, id, query))?.[0]
    if (request !== detailRequest) return
    detailLoading.value = false
    if (!entry) {
      detail.value = null
      detailError.value = true
    } else if (clearedAt[refreshTaskScopeOf(entry.kind)] > request) closeDetail()
    else detail.value = entry
  }

  async function loadDetailPage(query: RefreshDetailQuery): Promise<void> {
    if (detail.value?.detailPage) await requestDetail(detail.value.id, query)
  }

  function closeDetail(): void {
    detailRequest = 0
    detail.value = null
    detailId.value = null
    detailLoading.value = false
    detailError.value = false
  }

  async function cleanup(legacy = false): Promise<boolean> {
    try {
      const result = legacy
        ? await window.api.abortStaleRefreshTaskLogs(local.value.map((log) => log.id))
        : await window.api.abortStaleRefreshTaskLogs([], 'cleanup')
      return result.success
    } catch {
      return false
    }
  }

  // 页面重新加载时中止未完成任务，避免启动时加载或持有历史明细。
  let cleaned = cleanup()
  let loaded: Promise<boolean> | null = null
  function load(force = false): Promise<boolean> {
    if (loaded && !force) return loaded
    const started = ++revision
    const request: Promise<boolean> = cleaned.then(async (ok) => {
      if (loaded !== request) return true
      if (!ok) cleaned = cleanup(true)
      const rows = (ok || (await cleaned)) ? await readHistory(() => loaded === request) : null
      if (loaded !== request) return true
      if (!rows) {
        loaded = null
        return false
      }
      // 清空与读取交错时，只丢弃被清空的那一类旧摘要。
      summaries.value = rows.filter((row) => clearedAt[refreshTaskScopeOf(row.kind)] < started)
      return true
    })
    loaded = request
    return request
  }

  // 同一任务只允许一个在途写入。等待期间仅标记需要再写，不保存中间副本。
  async function flush(entry: RefreshTaskLog, state: TaskWrite, scope: RefreshTaskScope): Promise<void> {
    while (state.pending && !clearing[scope]) {
      state.pending = false
      const count = entry.items.length
      const final = entry.status !== 'running'
      const offset = state.offset
      const result = await send(entry, offset)
      state.offset = result === 'saved' ? count : 0
      // 增量基线丢失或回复不完整时，用最新状态重发一次全量。
      if (!result && offset) state.pending = true
      if (final && !state.pending) {
        writes.delete(entry)
        if (result) {
          // 已打开的弹窗继续持有明细，关掉后只剩摘要。
          if (detail.value === entry) detail.value = { ...entry }
          released.add(entry)
          entry.items = []
        }
      }
    }
    state.writing = undefined
  }

  function save(entry: RefreshTaskLog): void {
    const state = writes.get(entry)
    if (!state) return
    state.pending = true
    const scope = refreshTaskScopeOf(entry.kind)
    if (!state.writing && !clearing[scope]) state.writing = flush(entry, state, scope)
  }

  function begin(kind: RefreshTaskKind, trigger: RefreshTaskTrigger, total: number): RefreshTaskRecorder {
    const entry = observable<RefreshTaskLog>({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      trigger,
      startedAt: Date.now(),
      total,
      skipped: 0,
      success: 0,
      failed: 0,
      keyCount: { ok: 0, fail: 0 },
      usageCount: { ok: 0, fail: 0 },
      status: 'running',
      // 明细只追加，观察数组和汇总计数即可，避免为每一步结果创建深层代理。
      items: observable.array<RefreshTaskItem>([], { deep: false })
    })
    local.value = trimPerScope([entry, ...local.value])
    writes.set(entry, { offset: 0, pending: false })
    save(entry)

    let lastSave = Date.now()
    return {
      id: entry.id,
      // 保持计划总数和增量保存的明细偏移不变。未发请求的条目不生成结果行。
      skip: action(() => {
        if (entry.status === 'running') entry.skipped = (entry.skipped ?? 0) + 1
      }),
      record: action((accountId: string, email: string, steps: RefreshSteps) => {
        if (entry.status !== 'running') return
        const { key, usage } = steps
        const at = Date.now()
        const failures: string[] = []
        if (key && !key.ok) {
          failures.push(t('accountTasks.refreshKeyFailed', { error: key.error || t('accountTasks.unknownError') }))
        }
        if (usage && !usage.ok) {
          failures.push(t('accountTasks.refreshUsageFailed', { error: usage.error || t('accountTasks.unknownError') }))
        }
        const ok = failures.length === 0
        entry.items.push({
          accountId,
          email,
          ok,
          error: ok ? undefined : failures.join(t('accountTasks.failureSeparator')),
          key,
          usage,
          at
        })
        if (ok) entry.success++
        else entry.failed++
        if (key) key.ok ? entry.keyCount.ok++ : entry.keyCount.fail++
        if (usage) usage.ok ? entry.usageCount.ok++ : entry.usageCount.fail++
        if (at - lastSave >= RUNNING_SAVE_MS) {
          lastSave = at
          save(entry)
        }
      }),
      finish(status) {
        if (entry.status !== 'running') return
        entry.status = status
        entry.finishedAt = Date.now()
        save(entry)
      }
    }
  }

  /** 只清这一类；进行中的任务还会继续写，保留它们 */
  async function clear(scope: RefreshTaskScope): Promise<number | null> {
    const own = [...new Set([...local.value, ...writes.keys()])].filter((log) => refreshTaskScopeOf(log.kind) === scope)
    const running = own.filter((log) => log.status === 'running')
    const remove = new Set(own.filter((log) => log.status !== 'running').map((log) => log.id))
    // 先等本类已发的写入返回。清理期间开始或完成的任务在清理后再写，另一类照常运行。
    clearing[scope]++
    try {
      const pending = own.map((log) => writes.get(log)?.writing).filter(Boolean)
      if (pending.length) await Promise.all(pending)
      const res = await window.api.clearRefreshTaskLogs(scope).catch(() => null)
      if (!res?.success || !res.data) return null
      clearedAt[scope] = ++revision
      const opened = detail.value ?? logs.value.find((log) => log.id === detailId.value)
      local.value = local.value.filter((log) => !remove.has(log.id))
      summaries.value = summaries.value.filter((log) => refreshTaskScopeOf(log.kind) !== scope)
      for (const log of own) {
        const state = writes.get(log)
        if (!state) continue
        if (remove.has(log.id)) writes.delete(log)
        else {
          state.offset = 0
          state.pending = true
        }
      }
      if (opened && refreshTaskScopeOf(opened.kind) === scope && !local.value.some((log) => log.id === opened.id)) {
        closeDetail()
      }
      return Math.max(0, res.data.cleared - running.length)
    } finally {
      clearing[scope]--
      if (!clearing[scope]) {
        for (const [log, state] of writes) {
          if (state.pending && refreshTaskScopeOf(log.kind) === scope) save(log)
        }
      }
    }
  }

  return {
    get logs() { return logs.value }, logsOf, get runningApiKeyLog() { return runningApiKeyLog.value }, get detailId() { return detailId.value }, get detail() { return detail.value }, get detailError() { return detailError.value }, get detailLoading() { return detailLoading.value },
    openDetail, loadDetailPage, closeDetail, load, begin, clear
  }
})
