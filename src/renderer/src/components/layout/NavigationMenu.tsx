import { Menu, type MenuProps } from 'antd'
import type { PointerEvent } from 'react'
import type { NavItem } from './useAppNav'

interface Props {
  items: NavItem[]
  selectedKey: string
  mode: 'horizontal' | 'collapsed' | 'inline'
  openKeys?: string[]
  onOpenChange?: (keys: string[]) => void
  onNavigate: (item: { key: string }) => void
  onPrepare: (key: string) => void
}

/** 主键按下只预读，不切页。实际导航保留 Menu 的点击与键盘处理。 */
export default function NavigationMenu({
  items,
  selectedKey,
  mode,
  openKeys,
  onOpenChange,
  onNavigate,
  onPrepare
}: Props) {
  const horizontal = mode === 'horizontal'
  function leaf({ key, label, children }: Omit<NavItem, 'icon'>) {
    return {
      key,
      label,
      title: horizontal ? undefined : label,
      'data-nav-key': key,
      'aria-current': selectedKey === key ? ('page' as const) : undefined,
      onPointerDown: children
        ? undefined
        : (event: PointerEvent) => {
            if (event.button === 0) onPrepare(key)
          }
    }
  }
  const entries: MenuProps['items'] = items.map((item) => ({
    ...leaf(item),
    icon: horizontal ? undefined : <item.icon />,
    children: item.children?.map(leaf)
  }))
  return (
    <Menu
      className={horizontal ? 'topnav-menu' : undefined}
      style={horizontal ? undefined : { borderInlineEnd: 'none', flex: '1 1 auto' }}
      mode={horizontal ? 'horizontal' : 'inline'}
      {...(!horizontal && { inlineCollapsed: mode === 'collapsed' })}
      selectedKeys={[selectedKey]}
      openKeys={openKeys}
      onOpenChange={onOpenChange}
      onClick={onNavigate}
      items={entries}
    />
  )
}
