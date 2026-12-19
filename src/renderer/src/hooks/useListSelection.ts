import { useMemo } from 'react'
import type { Cell, Selector } from '@/state/cell'
import { useDerived } from '@/state/hooks'
import { useRangeSelect } from '@/utils/rangeSelect'
import { t } from '@/i18n'

/** 已选条目先按界面顺序排列，筛选隐藏的选中项按当前列表的存储顺序补齐。 */
export function selectedRows<T extends { id: string }>(
  visible: readonly T[], side: readonly T[], selected: ReadonlySet<string>
): T[] {
  if (!selected.size) return []
  const result = visible.filter(row => selected.has(row.id))
  if (visible.length === side.length) return result
  const shown = new Set(result.map(row => row.id))
  if (shown.size !== selected.size) {
    for (const row of side) {
      if (selected.has(row.id) && !shown.has(row.id)) result.push(row)
    }
  }
  return result
}

export function useListSelection<T extends { id: string }>(options: {
  /** 勾选的 id */
  selectedIds: Cell<string[]>
  /** 当前筛选、排序后的列表（界面上的卡片顺序） */
  items: Selector<readonly T[]>
}): {
  /** 勾选集合：条目上千时用 Set 做包含判断，别用 includes 扫数组 */
  selectedSet: Selector<ReadonlySet<string>>
  allVisibleSelected: Selector<boolean>
  someVisibleSelected: Selector<boolean>
  /** 批量操作按钮的范围后缀：有勾选时带上全部勾选数（含被筛选挡住的） */
  batchScopeSuffix: Selector<string>
  /** 单击勾选；按住 Shift 勾选一段（见 rangeSelect） */
  toggleSelect: (id: string, checked: boolean) => void
  /** 全选 / 取消全选当前筛选结果 */
  toggleSelectVisible: (checked: boolean) => void
} {
  const { selectedIds, items } = options

  // 仅复用本钩子生成的不可变选择快照。外部写入时按当前 ID 重新建集合。
  const published = useMemo(() => new WeakMap<string[], ReadonlySet<string>>(), [])
  const selectedSet = useDerived<ReadonlySet<string>>(() => {
    const ids = selectedIds.value
    return published.get(ids) ?? new Set(ids)
  }, [published, selectedIds])

  // 发现选中与未选中混合时即可返回半选。
  const visibleSelection = useDerived(() => {
    const selected = selectedSet.value
    if (!selected.size) return 'none'
    const rows = items.value
    let first: boolean | undefined
    for (const row of rows) {
      const checked = selected.has(row.id)
      if (first === undefined) first = checked
      else if (checked !== first) return 'some'
    }
    return first ? 'all' : 'none'
  }, [items, selectedSet])

  const allVisibleSelected = useDerived(() => visibleSelection.value === 'all', [visibleSelection])
  const someVisibleSelected = useDerived(() => visibleSelection.value === 'some', [visibleSelection])

  const batchScopeSuffix = useDerived(
    () => (selectedIds.value.length ? t('app.batchScopeSuffix', { count: selectedIds.value.length }) : ''),
    [selectedIds]
  )

  /** 在勾选集合上做增删：条目上千时用 Set 改再回写，避免逐条线性扫描 */
  function updateSelection(mutate: (set: Set<string>) => void): void {
    const set = new Set(selectedSet.value)
    mutate(set)
    const ids = [...set]
    published.set(ids, set)
    selectedIds.value = ids
  }

  function toggleSelectVisible(checked: boolean): void {
    // 长按 Ctrl/Cmd+A 会重复触发。已经全选时保留数组引用，避免重复刷新列表。
    if (visibleSelection.value === (checked ? 'all' : 'none') && selectedSet.value.size === selectedIds.value.length) return
    updateSelection((set) => {
      for (const item of items.value) {
        if (checked) set.add(item.id)
        else set.delete(item.id)
      }
    })
  }

  /** Ctrl / Cmd + A 勾选当前筛选结果 */
  const { toggle } = useRangeSelect({
    order: () => items.value.map((item) => item.id),
    apply: (ids, checked) =>
      updateSelection((set) => {
        for (const id of ids) checked ? set.add(id) : set.delete(id)
      }),
    selectAll: () => toggleSelectVisible(true)
  })

  return {
    selectedSet,
    allVisibleSelected,
    someVisibleSelected,
    batchScopeSuffix,
    toggleSelect: toggle,
    toggleSelectVisible
  }
}
