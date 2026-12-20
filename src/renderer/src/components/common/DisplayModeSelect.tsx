import { Dropdown } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import {
  CardIconView,
  DownOutlined,
  AppstoreOutlined,
  BorderlessTableOutlined,
  UnorderedListOutlined,
  type CardIcon
} from './cardIcons'
import ListAction from './ListAction'
/**
 * 展示形态下拉：卡片 / 卡片紧凑 / 列表。
 * 账号列表与 API Key 列表共用，两边各自持久化一份取值。
 */

import { t } from '@/i18n'
import type { AccountDisplayMode } from '@shared/types'

type Props = {
  value: AccountDisplayMode
  size?: 'small' | 'middle'

  onChange: (mode: AccountDisplayMode) => void
}

export default observer(function DisplayModeSelect(input: Props) {
  const props = { size: 'small' as const, ...input }
  type Option = { value: AccountDisplayMode; label: string; icon: CardIcon }
  const options = useDerived<[Option, Option, Option]>(() => [
    {
      value: 'card',
      label: t('components.displayCard'),
      icon: AppstoreOutlined
    },
    {
      value: 'compact',
      label: t('components.displayCompact'),
      icon: BorderlessTableOutlined
    },
    {
      value: 'list',
      label: t('components.displayList'),
      icon: UnorderedListOutlined
    }
  ])
  const current = useDerived(
    () => options.value.find((item) => item.value === props.value) ?? options.value[0],
    [props.value]
  )
  function pick(mode: AccountDisplayMode): void {
    if (mode !== props.value) props.onChange(mode)
  }
  return (
    <Dropdown
      menu={{
        selectedKeys: [props.value],
        items: options.value.map((item) => ({
          key: item.value,
          onClick: () => {
            pick(item.value)
          },
          label: (
            <>
              <CardIconView icon={item.icon} />{' '}
              {item.label}
            </>
          )
        }))
      }}
    >
      <ListAction
        size={props.size}
        icon={<CardIconView icon={current.value.icon} />}
        suffix={<CardIconView icon={DownOutlined} />}
      >
        {current.value.label}
      </ListAction>
    </Dropdown>
  )
})
