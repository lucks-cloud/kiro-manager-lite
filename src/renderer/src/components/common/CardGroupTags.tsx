import { Tag } from 'antd'
import { observer } from 'mobx-react-lite'
import { derive } from '@/state/cell'
import { groupIdsOf, type Groupable } from '@shared/itemGroups'
import type { AccountGroup } from '@shared/types'
import { maskGroupName } from '@/utils/privacy'
import { t } from '@/i18n'

type GroupSource = { readonly groups: readonly AccountGroup[] }
type GroupHint = 'accounts.cardGroupTitle' | 'keysUi.cardGroupTitle'
// The store exposes the groups in display order. Track only their positions here.
// Names are read by the slots actually displaying them, never by the index.
function positionsOf(source: GroupSource) {
  return derive(() => {
    const positions = new Map<string, number>()
    const list = source.groups
    list.forEach((group, i) => positions.set(group.id, i))
    return { list, positions }
  })
}

const sources = new WeakMap<GroupSource, ReturnType<typeof positionsOf>>()

// 只有实际显示的分组才读取名字，同名标签跨行复用时无需重新翻译。
const GroupTag = observer(function GroupTag({ name, hint }: { name: string; hint?: GroupHint }) {
  return (
    <Tag title={hint ? t(hint, { name }) : undefined} className="group-tag" color="purple" variant="filled">
      {name}
    </Tag>
  )
})

interface Props {
  source: GroupSource
  item: Groupable
  hidden: boolean
  hint: GroupHint
}

export default observer(function CardGroupTags({ source, item, hidden, hint }: Props) {
  const ids = groupIdsOf(item)
  if (!ids.length) return null
  let index = sources.get(source)
  if (!index) {
    index = positionsOf(source)
    sources.set(source, index)
  }
  const { list, positions } = index.value
  const tag = (at: number) => {
    const group = list[at]
    return group ? <GroupTag key={at} name={hidden ? maskGroupName() : group.name} hint={hidden ? undefined : hint} /> : null
  }
  const first = ids[0]
  if (first !== undefined && ids.length === 1 && positions.size === list.length) {
    const at = positions.get(first)
    return at === undefined ? null : tag(at)
  }
  const selected = new Set(ids)
  // 重复的分组 ID 按分组列表顺序显示。
  if (positions.size !== list.length || selected.size * 4 >= list.length) {
    return list.map((group, i) => (selected.has(group.id) ? tag(i) : null))
  }
  const order: number[] = []
  for (const id of selected) {
    const at = positions.get(id)
    if (at !== undefined) order.push(at)
  }
  return order.sort((a, b) => a - b).map(tag)
})
