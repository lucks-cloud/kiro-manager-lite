import { Button } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './RelayProviderActions.css'
import {
  DeleteOutlined,
  EditOutlined,
  PoweroffOutlined,
  SwapOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import { getRelayStore } from '@/stores/relay'
import type { RelayProvider } from '@shared/types'

type Props = {
  provider: RelayProvider
  compact?: boolean

  onSelect: (provider: RelayProvider) => void
  onTurnOff: () => void
  onEdit: (provider: RelayProvider) => void
  onRemove: (provider: RelayProvider) => void
}

export default observer(function RelayProviderActions(props: Props) {
  const relay = getRelayStore()
  const active = useDerived(
    () => props.provider.id === relay.currentId && !relay.server.disabled,
    [props.provider]
  )
  const buttonType = useDerived(() => (props.compact ? 'link' : 'default'), [props.compact])
  const size = useDerived(() => (props.compact ? 'small' : undefined), [props.compact])
  const testing = useDerived(() => relay.testing.includes(props.provider.id), [props.provider])
  return (
    <div className={props.compact ? 'pv-actions' : 'provider-footer'}>
      {active.value ? (
        <Button
          type={buttonType.value}
          size={size.value}
          danger
          disabled={!!relay.busy && relay.busy !== 'close'}
          loading={relay.busy === 'close'}
          icon={!props.compact ? <PoweroffOutlined /> : null}
          onClick={(event) => {
            event.stopPropagation()
            props.onTurnOff()
          }}
        >
          {t('relay.closeRelay')}
        </Button>
      ) : (
        <Button
          type={props.compact ? 'link' : 'primary'}
          size={size.value}
          disabled={!!relay.busy}
          loading={relay.busy === 'current:' + props.provider.id}
          icon={!props.compact ? <SwapOutlined /> : null}
          onClick={(event) => {
            event.stopPropagation()
            props.onSelect(props.provider)
          }}
        >
          {t('relay.setCurrent')}
        </Button>
      )}
      <div className="secondary-actions">
        <Button
          type={buttonType.value}
          size={size.value}
          loading={testing.value}
          disabled={!!relay.busy}
          icon={!props.compact ? <ThunderboltOutlined /> : null}
          onClick={(event) => {
            event.stopPropagation()
            relay.testProvider(props.provider)
          }}
        >
          {t('relay.testLatency')}
        </Button>
        <Button
          type={buttonType.value}
          size={size.value}
          disabled={!!relay.busy}
          icon={!props.compact ? <EditOutlined /> : null}
          onClick={(event) => {
            event.stopPropagation()
            props.onEdit(props.provider)
          }}
        >
          {t('common.edit')}
        </Button>
        <Button
          type={buttonType.value}
          size={size.value}
          danger
          disabled={!!relay.busy}
          loading={relay.busy === 'delete:' + props.provider.id}
          icon={!props.compact ? <DeleteOutlined /> : null}
          onClick={(event) => {
            event.stopPropagation()
            props.onRemove(props.provider)
          }}
        >
          {t('common.delete')}
        </Button>
      </div>
    </div>
  )
})
