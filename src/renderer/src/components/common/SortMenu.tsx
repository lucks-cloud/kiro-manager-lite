import { Dropdown } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { CardIconView, DownOutlined, SortAscendingOutlined, SortDescendingOutlined } from './cardIcons'
import ListAction from './ListAction'
/**
 * 列表排序的下拉按钮：一级是排序字段，点字段直接按降序排；
 * 悬停展开二级可改选降序 / 升序。按钮上显示当前的「字段 + 方向」。
 */

import {
  DIR_LABELS,
  parseSortKey,
  sortLabelOf,
  type SortDir,
  type SortField,
  type SortFieldOption,
  type SortKey
} from '@/utils/listSort'

type Props = {
  fields: SortFieldOption[]
  size?: 'small' | 'middle' | 'large'
  value: SortKey
  onValueChange: (value: SortKey) => void
}

const DIRS: SortDir[] = ['desc', 'asc']

export default observer(function SortMenu(props: Props) {
  const current = useDerived(() => parseSortKey(props.value), [props.value])
  const label = useDerived(() => sortLabelOf(props.fields, props.value), [props.fields, props.value])
  /** 一级高亮当前字段，二级高亮当前方向 */
  const selectedKeys = useDerived(() => [current.value[0], props.value], [props.value])

  function pick(field: SortField, dir: SortDir = 'desc'): void {
    props.onValueChange(`${field}:${dir}`)
  }
  return (
    <Dropdown
      menu={{
        selectedKeys: selectedKeys.value,
        items: props.fields.map((item) => ({
          key: item.field,
          label: item.label,
          onTitleClick: () => {
            pick(item.field)
          },
          children: DIRS.map((dir) => ({
            key: `${item.field}:${dir}`,
            icon: <CardIconView icon={dir === 'asc' ? SortAscendingOutlined : SortDescendingOutlined} />,
            onClick: () => {
              pick(item.field, dir)
            },
            label: <>{DIR_LABELS[dir]}</>
          }))
        }))
      }}
    >
      <ListAction
        size={props.size}
        icon={<CardIconView icon={current.value[1] === 'asc' ? SortAscendingOutlined : SortDescendingOutlined} />}
        suffix={<CardIconView icon={DownOutlined} />}
      >
        {label.value}
      </ListAction>
    </Dropdown>
  )
})
