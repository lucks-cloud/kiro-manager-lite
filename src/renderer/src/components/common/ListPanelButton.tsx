import { Badge, Popover } from 'antd'
import { type ReactNode } from 'react'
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
  return (
    <Popover
      open={props.open}
      destroyOnHidden
      trigger="click"
      placement="bottomRight"
      getPopupContainer={bodyPopupContainer}
      title={props.title ? <span>{props.title}</span> : null}
      content={props.children}
      onOpenChange={(event) => {
        props.onOpenChange(event)
      }}
    >
      <Badge count={props.count} offset={[-4, 4]}>
        <ListAction size={props.size} type={props.count ? 'primary' : 'default'} icon={props.icon}>
          {props.label}
        </ListAction>
      </Badge>
    </Popover>
  )
})
