import { Tooltip } from 'antd'
import { observer } from 'mobx-react-lite'
import { CardIconView, RestOutlined } from './cardIcons'
import { t } from '@/i18n'
import ListAction from './ListAction'
/**
 * 回收站开关：放在视图模式切换的右边。
 * 打开后列表只显示回收站里的条目，再点一次回到正常列表；图标右边的数字是回收站里的数量。
 */

type Props = {
  active: boolean
  count: number
  size?: 'small' | 'middle' | 'large'

  onToggle: () => void
}

export default observer(function TrashToggle(props: Props) {
  return (
    <Tooltip title={props.active ? t('components.trashBack') : t('components.trash')}>
      <ListAction
        size={props.size}
        danger={props.active}
        type={props.active ? 'primary' : 'default'}
        aria-label={t('components.trashAria', {
          count: props.count
        })}
        icon={<CardIconView icon={RestOutlined} />}
        onClick={() => {
          props.onToggle()
        }}
      >
        {props.active
          ? t('components.trashCount', {
              count: props.count
            })
          : props.count}
      </ListAction>
    </Tooltip>
  )
})
