import { useChanges } from '@/state/hooks'

/** 刷新模型或切换回收站后，移除当前列表里已不存在的模型数选项。 */
export function useModelCountFilter(
  filter: { modelCounts: number[] },
  readCounts: () => ReadonlyMap<number, number>
): void {
  const selected = filter.modelCounts
  const counts = selected.length ? readCounts() : null
  useChanges([selected, counts], () => {
    if (counts && selected.some(n => !counts.has(n))) {
      filter.modelCounts = selected.filter(n => counts.has(n))
    }
  }, true)
}
