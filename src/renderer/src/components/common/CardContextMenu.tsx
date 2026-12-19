import type { ItemType } from 'antd/es/menu/interface'
import { Dropdown } from 'antd'
import { type ComponentType as Component } from 'react'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './CardContextMenu.css'

export interface ContextMenuItem {
  key: string
  label: string
  icon?: Component
  danger?: boolean
  disabled?: boolean
  /** 在这一项上方画分隔线 */
  divided?: boolean
}

type Props = {
  open: boolean

  /** 鼠标落点（视口坐标） */
  x: number
  y: number
  items: ContextMenuItem[]

  onSelect: (key: string) => void
  onClose: () => void
}

export default observer(function CardContextMenu(props: Props) {
  /** 转成 Menu 的 items 配置，分隔线是独立的一项 */
  const menuItems = useDerived<ItemType[]>(
    () =>
      props.items.flatMap((item): ItemType[] => [
        ...(item.divided
          ? [
              {
                type: 'divider' as const,
                key: `divider-${item.key}`
              }
            ]
          : []),
        {
          key: item.key,
          label: item.label,
          danger: item.danger,
          disabled: item.disabled,
          icon: item.icon ? <item.icon /> : undefined
        }
      ]),
    [props.items]
  )

  /** 受控模式下点菜单项不会自动关闭，要自己关；先关再派发，弹出的确认框不会和菜单叠在一起 */
  function onClick(info: { key: string | number }): void {
    props.onClose()
    props.onSelect(String(info.key))
  }
  function onOpenChange(open: boolean): void {
    if (!open) props.onClose()
  }
  return (
    <Dropdown
      open={props.open}
      trigger={['contextMenu']}
      placement="bottomLeft"
      destroyOnHidden
      menu={{ items: menuItems.value, className: 'card-context-menu', onClick: onClick }}
      onOpenChange={onOpenChange}
    >
      <span
        className="context-anchor"
        style={{
          left: `${props.x}px`,
          top: `${props.y}px`
        }}
      />
    </Dropdown>
  )
})
