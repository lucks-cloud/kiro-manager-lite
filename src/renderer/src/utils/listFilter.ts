/**
 * 账号列表与 API Key 列表共用的筛选判断。
 *
 * 范围条件一律用 != null 判断「是否已设置」：输入框清空后给过来的是 null，
 * 若按 !== undefined 判断，null 会被当成已设置，比较时又被转成 0，
 * 于是 days > 0 / used > 0 把几乎所有条目都滤掉，列表看起来是空的。
 */
import type { SubscriptionType } from '@shared/types'

/** 仅用于筛选，排在所有实际数量之前。成功查询到空列表时数量为 0。 */
export const UNFETCHED_MODEL_COUNT = -1

export function hasModelCount(count: number | undefined): count is number {
  return count != null && Number.isSafeInteger(count) && count > 0
}

export function modelCountFilterKey(count: number | undefined): number {
  return count === 0 || hasModelCount(count) ? count : UNFETCHED_MODEL_COUNT
}

/** 按当前列表统计订阅和可用模型数，不受搜索或其他筛选条件影响。 */
export class FilterCounts {
  readonly bySubscription: Record<SubscriptionType, number> = {
    Free: 0, Pro: 0, Pro_Plus: 0, Pro_Max: 0, Power: 0, Teams: 0, Student: 0
  }
  readonly byModelCount = new Map<number, number>([[UNFETCHED_MODEL_COUNT, 0]])

  add(type: SubscriptionType, count: number | undefined): void {
    this.bySubscription[type] = (this.bySubscription[type] ?? 0) + 1
    const key = modelCountFilterKey(count)
    this.byModelCount.set(key, (this.byModelCount.get(key) ?? 0) + 1)
  }
}

/** 数值是否落在 [min, max] 内，两端都含；没设置的一端不限 */
export function inRange(value: number, min?: number | null, max?: number | null): boolean {
  if (min != null && value < min) return false
  if (max != null && value > max) return false
  return true
}

/**
 * 剩余天数是否落在 [min, max] 内，两端都含。
 * 缺值（没有重置时间等）判上限时按 +∞、判下限时按 -∞，即只要设置了任一端就被排除。
 */
export function daysInRange(
  days: number | null | undefined,
  min?: number | null,
  max?: number | null
): boolean {
  if (max != null && (days ?? Number.POSITIVE_INFINITY) > max) return false
  if (min != null && (days ?? Number.NEGATIVE_INFINITY) < min) return false
  return true
}

/** 筛选条件来自响应式多选框，每次变更只读取一次选项。 */
export function selectionSet<T>(items: readonly T[]): Set<T> | null {
  return items.length ? new Set(items) : null
}

/** 全部命中时沿用原列表，避免宽泛的搜索触发排序和虚拟网格重建。 */
export function filterList<T>(items: T[], matches: (item: T) => boolean): T[] {
  let result: T[] | undefined
  let i = 0
  for (const item of items) {
    if (matches(item)) {
      result?.push(item)
    } else {
      result ??= items.slice(0, i)
    }
    i++
  }
  return result ?? items
}
