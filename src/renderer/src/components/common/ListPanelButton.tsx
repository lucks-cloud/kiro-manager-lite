import { Badge, Popover } from 'antd'
import { useRef, type ReactNode } from 'react'
import { observer } from 'mobx-react-lite'
import ListAction from './ListAction'
// 角标和按钮始终挂载，浮层由 Popover 在第一次打开时创建。
import { bodyPopupContainer } from '@/utils/ui'

type Props = {
  size: 'small' | 'middle'
  count: number
  label: string
  title?: string
  open: boolean
  onOpenChange: (value: boolean) => void
  icon?: ReactNode
  children?: ReactNode
}

export default observer(function ListPanelButton(props: Props) {
  const trigger = useRef<HTMLSpanElement>(null)
  return (
    <Popover
      open={props.open}
      destroyOnHidden
      trigger="click"
      placement="bottomRight"
      align={{ htmlRegion: 'visible', overflow: { adjustY: true, shiftX: true }, autoArrow: true }}
      getPopupContainer={bodyPopupContainer}
      onPopupAlign={(popup) => {
        const rect = trigger.current?.getBoundingClientRect()
        if (!rect) return
        // 工具栏可能换行，浮层可用高度取按钮上下两侧较大的一侧。
        const space = Math.max(rect.top, window.innerHeight - rect.bottom)
        popup.style.setProperty('--kal-panel-space', Math.floor(space) + 'px')
      }}
      title={props.title ? <span>{props.title}</span> : null}
      content={props.children}
      onOpenChange={(event) => {
        props.onOpenChange(event)
      }}
    >
      <Badge ref={trigger} count={props.count} offset={[-4, 4]}>
        <ListAction size={props.size} type={props.count ? 'primary' : 'default'} icon={props.icon}>
          {props.label}
        </ListAction>
      </Badge>
    </Popover>
  )
})
