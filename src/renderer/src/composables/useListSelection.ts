// 列表勾选：账号列表与 API Key 列表共用的全选 / 半选 / 范围勾选接线。
//
// 勾选的 id 由调用方持有（账号的在 store 里，Key 的在视图里），这里只读写它；
// 「批量操作的目标」两边口径不同，留在各自的视图里算。
import { computed, type ComputedRef, type Ref } from 'vue'
import { useRangeSelect } from '@/utils/rangeSelect'
import { t } from '@/i18n'

export function useListSelection<T extends { id: string }>(options: {
  /** 勾选的 id */
  selectedIds: Ref<string[]>
  /** 当前筛选、排序后的列表（界面上的卡片顺序） */
  items: () => readonly T[]
}): {
  /** 勾选集合：条目上千时用 Set 做包含判断，别用 includes 扫数组 */
  selectedSet: ComputedRef<ReadonlySet<string>>
  allVisibleSelected: ComputedRef<boolean>
  someVisibleSelected: ComputedRef<boolean>
  /** 批量操作按钮的范围后缀：有勾选时带上全部勾选数（含被筛选挡住的） */
  batchScopeSuffix: ComputedRef<string>
  /** 单击勾选；按住 Shift 勾选一段（见 rangeSelect） */
  toggleSelect: (id: string, checked: boolean) => void
  /** 全选 / 取消全选当前筛选结果 */
  toggleSelectVisible: (checked: boolean) => void
} {
  const { selectedIds, items } = options

  const selectedSet = computed<ReadonlySet<string>>(() => new Set(selectedIds.value))

  // 工具栏只关心全选、半选或未选。遇到不同状态就能确定半选，不再遍历其余行。
  const visibleSelection = computed(() => {
    const selected = selectedSet.value
    if (!selected.size) return 'none'
    const rows = items()
    const length = rows.length
    if (!length) return 'none'
    const first = selected.has(rows[0].id)
    for (let i = 1; i < length; i++) {
      if (selected.has(rows[i].id) !== first) return 'some'
    }
    return first ? 'all' : 'none'
  })

  const allVisibleSelected = computed(() => visibleSelection.value === 'all')
  const someVisibleSelected = computed(() => visibleSelection.value === 'some')

  const batchScopeSuffix = computed(() =>
    selectedIds.value.length ? t('app.batchScopeSuffix', { count: selectedIds.value.length }) : ''
  )

  /** 在勾选集合上做增删：条目上千时用 Set 改再回写，避免逐条线性扫描 */
  function updateSelection(mutate: (set: Set<string>) => void): void {
    const set = new Set(selectedSet.value)
    mutate(set)
    selectedIds.value = [...set]
  }

  function toggleSelectVisible(checked: boolean): void {
    // 长按 Ctrl/Cmd+A 会重复触发。已经全选时保留数组引用，避免重复刷新列表。
    if (checked && allVisibleSelected.value && selectedSet.value.size === selectedIds.value.length) return
    updateSelection((set) => {
      for (const item of items()) {
        if (checked) set.add(item.id)
        else set.delete(item.id)
      }
    })
  }

  /** Ctrl / Cmd + A 勾选当前筛选结果 */
  const { toggle } = useRangeSelect({
    order: () => items().map((item) => item.id),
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
