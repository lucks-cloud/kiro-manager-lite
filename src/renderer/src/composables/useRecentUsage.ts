// 「近半小时 / 近 1 小时 / 近 1 天积分用量」排序所需的数据。
//
// 数据来自主进程的积分变化日志（每次刷新用量时记一条快照，带与上一条的增量），
// 只在用户真的选了这些排序时才去取，平时零开销。
// 用量刷新后（快照变化）与时间流逝（窗口在滑动）都会让结果变化，所以：
//  - 监听 version（调用方传入，用量一变它就变）立即重取；
//  - 窗口可见时每分钟更新一次。
import { shallowRef, triggerRef, watch, type Ref } from 'vue'
import type { RecentUsage } from '@shared/types'
import { RECENT_SORT_FIELDS, parseSortKey, type SortField, type SortKey } from '@/utils/listSort'
import { uiVisible, visibleSubscription } from '@/utils/visibleInterval'

const REFRESH_MS = 60_000

/** 定时轮询复用同一数组；仅在表的顺序或内容发生变化时核对成员。 */
function sameMembers(a: string[], b: string[]): boolean {
  if (a === b || (a.length === b.length && a.every((id, i) => id === b[i]))) return true
  const left = new Set(a)
  const right = new Set(b)
  if (left.size !== right.size) return false
  for (const id of left) if (!right.has(id)) return false
  return true
}

export function useRecentUsage(options: {
  sortKey: Ref<SortKey>
  /** 参与排序的条目 id（主进程侧的 subject id，API Key 要带 key: 前缀） */
  subjectIds: () => string[]
  /** 用量变化的版本号：变了就重取 */
  version: () => unknown
}): {
  /** 取某条目在某个窗口内的消耗；没有记录时返回 undefined（排在最后） */
  valueOf: (subjectId: string, field: SortField) => number | undefined
} {
  // 增量只触及变更行，避免深层代理。Map 也允许 __proto__ 等任意 ID。
  const values = shallowRef(new Map<string, RecentUsage>())
  let ids: string[] | undefined
  let cursor: { ids: string[]; revision: number } | undefined
  let pending = false
  let queued = false
  // 每次挂载创建新的标记，忽略上次挂载后才返回的结果。
  let session: symbol | undefined

  // removed 仅增量响应携带。全量以响应中的成员为准，区分无记录与用量为零。
  function apply(data: Record<string, RecentUsage>, removed?: string[]): void {
    const table = values.value
    let changed = false
    for (const id of removed ?? table.keys()) {
      if (!Object.hasOwn(data, id) && table.delete(id)) changed = true
    }
    for (const id in data) {
      if (!Object.hasOwn(data, id)) continue
      const a = table.get(id)
      const b = data[id]
      if (!a || a.m30 !== b.m30 || a.m60 !== b.m60 || a.h24 !== b.h24) {
        table.set(id, b)
        changed = true
      }
    }
    if (changed) triggerRef(values)
  }

  // 在途时只标记需要追读，等实际发请求才映射最新一版的全表 ID。
  async function load(): Promise<void> {
    if (!session || !uiVisible()) return
    if (pending) {
      queued = true
      return
    }
    pending = true
    const current = session
    try {
      ids ??= options.subjectIds()
      const subjects = ids
      let revision = cursor && sameMembers(cursor.ids, subjects) ? cursor.revision : 0
      // 只有已应用的响应才可续读。失败、空表或过期时下轮重新取全量。
      cursor = undefined
      if (!subjects.length) {
        apply({})
        return
      }
      let res = await window.api.getRecentUsage(revision ? null : subjects, revision)
      if (current !== session || !uiVisible()) return
      if (res.success && res.retry && revision) {
        // 已排队时由 finally 带最新成员重读，避免再发送一次过时的全表。
        if (queued) return
        revision = 0
        res = await window.api.getRecentUsage(subjects, 0)
        if (current !== session || !uiVisible()) return
      }
      // 持续刷新时先展示本轮结果，随后立即追读。隐藏、切换排序或卸载后的回复作废。
      if (!res.success || !res.data || res.retry || (!revision && res.partial)) return
      const next = res.revision ?? 0
      if (Number.isSafeInteger(next) && next > 0) {
        cursor = { ids: subjects, revision: next }
      }
      apply(res.data, res.partial ? res.removed ?? [] : undefined)
    } catch {
      // 暂时保留最后一次成功结果，下一次更新或定时查询会重试。
    } finally {
      pending = false
      if (queued) {
        queued = false
        void load()
      }
    }
  }

  function attach(): () => void {
    session = Symbol()
    const timer = setInterval(load, REFRESH_MS)
    const stop = watch(options.version, () => {
      ids = undefined
      void load()
    })
    return () => {
      session = undefined
      queued = false
      ids = undefined
      cursor = undefined
      stop()
      clearInterval(timer)
    }
  }

  watch(
    () => RECENT_SORT_FIELDS.includes(parseSortKey(options.sortKey.value)[0]),
    (on, _, onCleanup) => {
      if (!on) return
      onCleanup(visibleSubscription(attach, load))
      void load()
    },
    { immediate: true, flush: 'sync' }
  )

  function valueOf(subjectId: string, field: SortField): number | undefined {
    const entry = values.value.get(subjectId)
    if (!entry) return undefined
    return field === 'recent30' ? entry.m30 : field === 'recent60' ? entry.m60 : entry.h24
  }

  return { valueOf }
}
