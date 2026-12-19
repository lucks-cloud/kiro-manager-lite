import { Dropdown, type MenuProps } from 'antd'
import { type ReactNode } from 'react'
import { observer } from 'mobx-react-lite'
import { CardIconView, DownOutlined } from './cardIcons'
import ListAction from './ListAction'

type Props = {
  size?: 'small' | 'middle'
  icon?: ReactNode
  menu: MenuProps
  children?: ReactNode
}

export default observer(function ToolbarMenuButton(props: Props) {
  return (
    <Dropdown menu={props.menu}>
      <ListAction size={props.size} icon={props.icon} suffix={<CardIconView icon={DownOutlined} />}>
        {props.children}
      </ListAction>
    </Dropdown>
  )
})
