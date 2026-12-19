import { ref, watch, type Ref } from 'vue'
import { t } from '@/i18n'

/**
 * 账号与 API Key 列表共用的排序。
 *
 * 排序项是「字段 + 方向」。菜单按字段分二级：一级是字段，点它直接按降序排；
 * 展开后的二级里可改选降序或升序（见 SortMenu）。
 * 缺值（没同步过的用量、没有重置时间的免费档等）不论升降序都排在最后，
 * 否则升序时一排空值顶在最前面，真正想看的反而被挤到下面。
 */
export type SortField =
  | 'createdAt'
  | 'email'
  | 'usage'
  | 'usedCredits'
  | 'remainingCredits'
  | 'reset'
  | 'token'
  | 'recent30'
  | 'recent60'
  | 'recentDay'
export type SortDir = 'asc' | 'desc'

/** 按最近一段时间实际消耗排序的字段，值要另外向主进程批量取 */
export const RECENT_SORT_FIELDS: readonly SortField[] = ['recent30', 'recent60', 'recentDay']
export type SortKey = `${SortField}:${SortDir}`

export interface SortFieldOption {
  field: SortField
  label: string
}

/** 菜单里的字段顺序 */
export const SORT_FIELDS: SortFieldOption[] = [
  { field: 'createdAt', get label() { return t('app.sortCreatedAt') } },
  { field: 'email', get label() { return t('app.sortEmail') } },
  { field: 'usage', get label() { return t('app.sortUsage') } },
  { field: 'usedCredits', get label() { return t('app.sortUsedCredits') } },
  { field: 'remainingCredits', get label() { return t('app.sortRemainingCredits') } },
  { field: 'recent30', get label() { return t('app.sortRecent30') } },
  { field: 'recent60', get label() { return t('app.sortRecent60') } },
  { field: 'recentDay', get label() { return t('app.sortRecentDay') } },
  { field: 'reset', get label() { return t('app.sortReset') } },
  { field: 'token', get label() { return t('app.sortToken') } }
]

export const DIR_LABELS: Record<SortDir, string> = {
  get desc() { return t('app.sortDesc') },
  get asc() { return t('app.sortAsc') }
}

const DEFAULT_SORT: SortKey = 'createdAt:desc'

export function parseSortKey(key: SortKey): [SortField, SortDir] {
  return key.split(':') as [SortField, SortDir]
}

/** 按钮上显示的文字，如「用量占比降序」 */
export function sortLabelOf(fields: SortFieldOption[], key: SortKey): string {
  const [field, dir] = parseSortKey(key)
  const label = fields.find((f) => f.field === field)?.label ?? fields[0].label
  return t('app.sortLabel', { field: label, dir: DIR_LABELS[dir] })
}

type SortValue = number | string | undefined
let emailOrder: Intl.Collator | undefined

/** 缺值永远排在末尾。只在第一次比较邮箱时创建本地化排序器。 */
function compareValues(a: SortValue, b: SortValue, sign: number): number {
  if (a === b) return 0
  if (a === undefined || a === '') return b === undefined || b === '' ? 0 : 1
  if (b === undefined || b === '') return -1
  if (typeof a === 'string' && typeof b === 'string') {
    emailOrder ??= new Intl.Collator(undefined, { sensitivity: 'base' })
    return emailOrder.compare(a, b) * sign
  }
  return (Number(a) - Number(b)) * sign
}

/**
 * 按置顶等级、用户选定字段、添加时间降序排列。同一时间仍相等时保留输入顺序。
 * 排序期间只读取一次每条记录的派生值，不把历史用量或剩余天数缓存到下一次排序。
 */
export function sortList<T>(
  items: readonly T[],
  key: SortKey,
  get: (item: T, field: SortField) => SortValue,
  createdAt: (item: T) => number,
  pinRank: (item: T) => number
): T[] {
  const [field, dir] = parseSortKey(key)
  const sign = dir === 'asc' ? 1 : -1
  // 默认按时间排，避免为整表分配临时对象。两条路径都不能原地改动筛选结果。
  if (field === 'createdAt') {
    return items.slice().sort((a, b) =>
      pinRank(b) - pinRank(a) || compareValues(createdAt(a), createdAt(b), sign)
    )
  }
  const rows = items.map(item => ({ item, rank: pinRank(item), value: get(item, field) }))
  rows.sort((a, b) =>
    b.rank - a.rank || compareValues(a.value, b.value, sign) || createdAt(b.item) - createdAt(a.item)
  )
  return rows.map(row => row.item)
}

/**
 * 记在 localStorage 里的排序项：切换页面、重启应用后仍沿用。
 * 读到不在 fields 里的字段（存档损坏、字段已移除）时回到默认排序。
 */
export function persistentSortKey(storageKey: string, fields: SortFieldOption[]): Ref<SortKey> {
  const valid = (key: string | null): key is SortKey => {
    if (!key) return false
    const [field, dir] = key.split(':')
    return fields.some((f) => f.field === field) && (dir === 'asc' || dir === 'desc')
  }
  const stored = localStorage.getItem(storageKey)
  const sortKey = ref<SortKey>(valid(stored) ? stored : DEFAULT_SORT)
  watch(sortKey, (key) => {
    try {
      localStorage.setItem(storageKey, key)
    } catch {
      // localStorage 不可写时只在本次会话内生效
    }
  })
  return sortKey
}
