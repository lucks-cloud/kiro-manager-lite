import type { UsageHistoryColumns, UsageHistoryEntry } from '@shared/types'

type History = UsageHistoryColumns | UsageHistoryEntry[]

// 对象列表和按列返回的快照共用视图，重排图表时不复制明细。
export function usageSeries(input: History) {
  const length = Array.isArray(input)
    ? input.length
    : Math.min(input.at.length, input.current.length, input.limit.length, input.delta.length, input.percentUsed.length)
  // 所有采样、分页和悬停索引均限定在完整行的范围内。
  const at = Array.isArray(input) ? (i: number) => input[i]!.at : (i: number) => input.at[i]!
  const current = Array.isArray(input) ? (i: number) => input[i]!.current : (i: number) => input.current[i]!

  function entry(i: number): UsageHistoryEntry {
    if (Array.isArray(input)) return input[i]!
    const extra = input.extra
    return {
      at: at(i), current: current(i), limit: input.limit[i]!,
      delta: input.delta[i]!, percentUsed: input.percentUsed[i]!,
      baseCurrent: extra.baseCurrent?.[i] ?? undefined,
      baseLimit: extra.baseLimit?.[i] ?? undefined,
      freeTrialCurrent: extra.freeTrialCurrent?.[i] ?? undefined,
      freeTrialLimit: extra.freeTrialLimit?.[i] ?? undefined,
      bonusCurrent: extra.bonusCurrent?.[i] ?? undefined,
      bonusLimit: extra.bonusLimit?.[i] ?? undefined
    }
  }

  let minTime = 0, maxTime = 0, maxCurrent = 0, consumed = 0
  if (Array.isArray(input)) {
    // 一次遍历计算统计量，按顺序保留重复采样。
    minTime = maxTime = input[0]?.at ?? 0
    for (const sample of input) {
      minTime = Math.min(minTime, sample.at)
      maxTime = Math.max(maxTime, sample.at)
      maxCurrent = Math.max(maxCurrent, sample.current)
      consumed += Math.max(0, sample.delta)
    }
  } else {
    ;({ minTime, maxTime, maxCurrent, consumed } = input)
  }
  const latest = length ? entry(length - 1) : null
  const summary = latest && {
    count: length, from: at(0), current: latest.current, limit: latest.limit, consumed
  }

  function page(number: number, size: number) {
    const end = Math.max(0, length - Math.max(0, number - 1) * size)
    return Array.from({ length: Math.min(end, size) }, (_, offset) => {
      const index = end - offset - 1
      const row = entry(index)
      return { key: `${row.at}-${index}`, ...row }
    })
  }
  return { length, summary, at, current, entry, minTime, maxTime, maxCurrent, page }
}
