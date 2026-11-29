import { acceptHMRUpdate, defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  REFRESH_TASK_LOG_LIMIT,
  refreshTaskScopeOf,
  type RefreshStepResult,
  type RefreshTaskKind,
  type RefreshTaskLog,
  type RefreshTaskScope,
  type RefreshTaskStatus,
  type RefreshTaskTrigger
} from '@shared/types'
import { toPlain } from '@/utils/ipc'

/** 任务进行中时多久落一次盘：中途退出也能留下大部分结果 */
const RUNNING_SAVE_MS = 10_000

/** 一个账号的分步结果；没有执行的步骤不传 */
export interface RefreshSteps {
  key?: RefreshStepResult
  usage?: RefreshStepResult
}

/** 一条进行中的任务日志的写入句柄 */
export interface RefreshTaskRecorder {
  /** 这条日志的 id，界面上点进度条打开它 */
  readonly id: string
  record(accountId: string, email: string, steps: RefreshSteps): void
  finish(status: Exclude<RefreshTaskStatus, 'running'>): void
}

const KEY_STEP_LABEL = '刷新密钥'
const USAGE_STEP_LABEL = '刷新用量'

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

/**
 * 账号刷新任务日志（设置 → 账号刷新 → 任务管理）。
 * 数据落在主进程的独立 store 里，这里持有一份最新在前的副本供界面展示。
 */
export const useRefreshLogStore = defineStore('refreshLog', () => {
  const logs = ref<RefreshTaskLog[]>([])
  let loaded: Promise<void> | null = null

  /** 正在查看「刷新结果」的任务 id；任何地方（任务管理、标题栏进度）都可以设置它来打开详情 */
  const detailId = ref<string | null>(null)

  /** 某一类的日志（最新在前） */
  function logsOf(scope: RefreshTaskScope): RefreshTaskLog[] {
    return logs.value.filter((log) => refreshTaskScopeOf(log.kind) === scope)
  }

  /** API Key 刷新当前进行中的那条（同一时间只有一轮在跑）；账号刷新的日志 id 由 accounts store 按通道记录 */
  const runningApiKeyLog = computed(
    () => logs.value.find((log) => log.status === 'running' && log.kind === 'apikey') ?? null
  )

  function openDetail(id: string): void {
    detailId.value = id
  }

  function closeDetail(): void {
    detailId.value = null
  }

  function load(force = false): Promise<void> {
    if (!loaded || force) {
      /*
       * 本页面的第一次加载顺带清理残留：强制重新加载页面时主进程没重启，
       * 上一个页面开的任务在主进程里仍是「进行中」，却再也不会有人更新它。
       * 只保留本页面自己开的任务（内存里的），其余「进行中」一律标成已中止。
       * 关闭软件后冷启动的情况由主进程读盘时处理。
       */
      const request = loaded
        ? window.api.listRefreshTaskLogs()
        : window.api.abortStaleRefreshTaskLogs(logs.value.map((log) => log.id))
      loaded = request.then((res) => {
        if (!res.success || !res.data) return
        // 加载期间可能已经开了新任务，按 id 合并，内存里的优先
        const local = new Map(logs.value.map((log) => [log.id, log]))
        const merged = [...logs.value]
        for (const log of res.data) if (!local.has(log.id)) merged.push(log)
        merged.sort((a, b) => b.startedAt - a.startedAt)
        logs.value = trimPerScope(merged)
      })
    }
    return loaded
  }

  // 应用启动即清理一次，不必等用户打开任务管理
  void load()

  function save(entry: RefreshTaskLog): void {
    void window.api.upsertRefreshTaskLog(toPlain(entry))
  }

  function begin(kind: RefreshTaskKind, trigger: RefreshTaskTrigger, total: number): RefreshTaskRecorder {
    void load()
    logs.value.unshift({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      trigger,
      startedAt: Date.now(),
      total,
      success: 0,
      failed: 0,
      keyCount: { ok: 0, fail: 0 },
      usageCount: { ok: 0, fail: 0 },
      status: 'running',
      items: []
    })
    logs.value = trimPerScope(logs.value)
    // 取回响应式代理，后续修改才会刷新界面
    const entry = logs.value[0]
    save(entry)

    let lastSave = Date.now()
    return {
      id: entry.id,
      record(accountId, email, steps) {
        const { key, usage } = steps
        const failures: string[] = []
        if (key && !key.ok) failures.push(`${KEY_STEP_LABEL}失败：${key.error || '未知错误'}`)
        if (usage && !usage.ok) failures.push(`${USAGE_STEP_LABEL}失败：${usage.error || '未知错误'}`)
        const ok = failures.length === 0
        entry.items.push({
          accountId,
          email,
          ok,
          error: ok ? undefined : failures.join('；'),
          key,
          usage,
          at: Date.now()
        })
        if (ok) entry.success++
        else entry.failed++
        if (key) key.ok ? entry.keyCount.ok++ : entry.keyCount.fail++
        if (usage) usage.ok ? entry.usageCount.ok++ : entry.usageCount.fail++
        if (Date.now() - lastSave >= RUNNING_SAVE_MS) {
          lastSave = Date.now()
          save(entry)
        }
      },
      finish(status) {
        entry.status = status
        entry.finishedAt = Date.now()
        save(entry)
      }
    }
  }

  /** 只清这一类；进行中的任务还会继续写，保留它们 */
  async function clear(scope: RefreshTaskScope): Promise<number> {
    const keep = logs.value.filter(
      (log) => refreshTaskScopeOf(log.kind) !== scope || log.status === 'running'
    )
    const running = keep.filter((log) => refreshTaskScopeOf(log.kind) === scope)
    const res = await window.api.clearRefreshTaskLogs(scope)
    logs.value = keep
    for (const log of running) save(log)
    if (detailId.value && !keep.some((log) => log.id === detailId.value)) detailId.value = null
    return Math.max(0, (res.data?.cleared ?? 0) - running.length)
  }

  return { logs, logsOf, runningApiKeyLog, detailId, openDetail, closeDetail, load, begin, clear }
})

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useRefreshLogStore, import.meta.hot))
