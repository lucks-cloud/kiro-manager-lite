import { Tooltip } from 'antd'
import { observer } from 'mobx-react-lite'
import { CardIconView, FileSearchOutlined } from './cardIcons'
import ListAction from './ListAction'

type Props = {
  count: number
  label: string

  onClick: () => void
}

export default observer(function BatchQueryButton(props: Props) {
  return (
    <Tooltip title={props.label}>
      <ListAction
        type={props.count ? 'primary' : 'default'}
        aria-label={props.label}
        icon={<CardIconView icon={FileSearchOutlined} />}
        onClick={() => {
          props.onClick()
        }}
      />
    </Tooltip>
  )
})
