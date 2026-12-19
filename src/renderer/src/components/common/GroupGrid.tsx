import { useGridDrag } from '@/hooks/useGridDrag'
import { Dropdown, type DropdownProps, Popconfirm } from 'antd'
import { Fragment } from 'react'
import { useDerived, useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './GroupGrid.css'
import { EditOutlined, DeleteOutlined, HolderOutlined, MoreOutlined } from '@ant-design/icons'
import type { AccountGroup } from '@shared/types'

type Props = {
  groups: AccountGroup[]

  /** 已选中的分组 id 集合（多选）或单个 id（单选） */
  selected: string[]

  /** 各分组的账号数，可选；给了就在名字后面显示计数 */
  counts?: Record<string, number>
  multiple?: boolean

  /** 两个弹窗固定显示十排，筛选面板随内容收缩。 */
  fixedHeight?: boolean

  /** 可拖动排序、改名、删除 */
  editable?: boolean

  /** 删除气泡确认里的说明，按分组生成（如其下有多少条目） */
  removeText?: (group: AccountGroup) => string

  onSelect: (id: string) => void
  onRename?: (group: AccountGroup) => void
  /** 已在气泡里确认过的删除 */
  onRemove?: (group: AccountGroup) => void
  onReorder?: (orderedIds: string[]) => void
}

const POPUP_Z_INDEX = 1100

export default observer(function GroupGrid(props: Props) {
  /** 选中判断每个格子都要做一次，先转成 Set */
  const selectedSet = useDerived(() => new Set(props.selected), [props.selected])

  /** 哪个分组的菜单是打开的：右键与三点两条入口共用 */
  const menuOpenId = useCell('')

  /** 可编辑时包在格子外的下拉菜单：右键唤出，开关受 menuOpenId 控制 */
  function menuProps(group: AccountGroup): DropdownProps {
    return {
      trigger: ['contextMenu'],
      placement: 'bottomRight',
      open: menuOpenId.value === group.id,
      onOpenChange: (v: boolean) => (menuOpenId.value = v ? group.id : '')
    }
  }
  /**
   * 哪个分组的删除气泡是打开的。菜单点「删除分组」后菜单收起，再由这里弹出气泡，
   * 气泡挂在该分组的三点上：右键和三点两条入口都从同一位置弹出确认。
   */
  const confirmId = useCell('')
  function askRemove(group: AccountGroup): void {
    menuOpenId.value = ''
    confirmId.value = group.id
  }

  const { rootRef, dragId, settling, noAnim, cellStyle, press, consumeClick } = useGridDrag({
    selector: '.group-cell',
    dataKey: 'id',
    autoScroll: true,
    onReorder: props.onReorder
  })
  return (
    <div
      ref={rootRef}
      className={clsx('group-grid', {
        'no-anim': noAnim.value,
        fixed: props.fixedHeight
      })}
    >
      {props.groups.map((group) => {
        const cell = (
          <div
            data-id={group.id}
            className={clsx('group-cell', {
              on: selectedSet.value.has(group.id),
              dragging: dragId.value === group.id && !settling.value,
              settling: dragId.value === group.id && settling.value
            })}
            style={cellStyle(group.id)}
            onMouseDown={(event) => {
              if (props.editable) press(group.id, event.nativeEvent)
            }}
            onClick={() => {
              if (!consumeClick()) props.onSelect(group.id)
            }}
          >
            {props.editable ? <HolderOutlined className="grip" /> : null}
            <span title={group.name} className="group-name">
              {group.name}
            </span>
            {props.counts ? <span className="group-count muted">{props.counts[group.id] ?? 0}</span> : null}
            {props.editable ? (
              <Popconfirm
                open={confirmId.value === group.id}
                trigger={[]}
                placement="bottomRight"
                title={t('components.groupDelete')}
                description={
                  props.removeText?.(group) ??
                  t('components.groupDeleteConfirm', {
                    name: group.name
                  })
                }
                okText={t('components.confirmDelete')}
                cancelText={t('common.cancel')}
                okButtonProps={{
                  danger: true
                }}
                zIndex={POPUP_Z_INDEX}
                styles={{ root: { maxWidth: '320px' } }}
                onConfirm={() => {
                  confirmId.value = ''
                  props.onRemove?.(group)
                }}
                onCancel={() => {
                  confirmId.value = ''
                }}
                onOpenChange={(v: boolean) => !v && (confirmId.value = '')}
              >
                <span
                  title={t('common.more')}
                  className="group-more"
                  onClick={(event) => {
                    event.stopPropagation()
                    menuOpenId.value = menuOpenId.value === group.id ? '' : group.id
                  }}
                  onMouseDown={(event) => {
                    event.stopPropagation()
                  }}
                >
                  <MoreOutlined />
                </span>
              </Popconfirm>
            ) : null}
          </div>
        )
        if (!props.editable) return <Fragment key={group.id}>{cell}</Fragment>
        return (
          <Dropdown
            key={group.id}
            {...menuProps(group)}
            menu={{
              items: [
                {
                  key: 'rename',
                  icon: <EditOutlined />,
                  label: t('components.groupRename'),
                  onClick: () => props.onRename?.(group)
                },
                {
                  key: 'remove',
                  icon: <DeleteOutlined />,
                  label: t('components.groupDelete'),
                  danger: true,
                  onClick: () => askRemove(group)
                }
              ]
            }}
          >
            {cell}
          </Dropdown>
        )
      })}
    </div>
  )
})
