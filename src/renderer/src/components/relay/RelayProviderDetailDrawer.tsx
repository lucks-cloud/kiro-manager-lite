import { Drawer, Tag, Descriptions, Spin } from 'antd'
import { type ReactNode } from 'react'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './RelayProviderDetailDrawer.css'
import { GlobalOutlined } from '@ant-design/icons'
import { getRelayStore } from '@/stores/relay'
import { getProxyStore } from '@/stores/proxy'
import { formatDateTime } from '@/utils/format'
import ModelCardGrid from '@/components/common/ModelCardGrid'
import ClientIcon from '@/components/proxy/ClientIcon'
import { CLIENT_META } from '@/components/proxy/clientMeta'
import { latencyDetail, latencyLevel, latencyText } from './relayFormat'
import type { RelayProvider } from '@shared/types'

type Props = {
  provider?: RelayProvider
  protocols: string[]
  note: string

  onClose: () => void
  onWebsite: (url: string) => void
  footer?: ReactNode
}

export default observer(function RelayProviderDetailDrawer(props: Props) {
  const relay = getRelayStore()
  const proxy = getProxyStore()
  const latency = useDerived(() => props.provider && relay.latency[props.provider.id], [props.provider])
  // 已写入的客户端不会随当前供应商一起切换，按各自的实际绑定分组。
  const clients = useDerived(
    () =>
      proxy.clients.filter(
        (client) => client.connectedTo?.kind === 'relay' && client.connectedTo.providerId === props.provider?.id
      ),
    [props.provider]
  )
  const provider = props.provider
  return (
    <Drawer
      className="relay-provider-detail-drawer"
      open={!!provider}
      placement="right"
      size="min(92vw, 720px)"
      destroyOnHidden
      title={<span className="provider-name">{provider?.name}</span>}
      extra={
        provider && relay.currentId === provider.id ? (
          <Tag color="success" variant="filled">
            {t('relay.currentBadge')}
          </Tag>
        ) : null
      }
      footer={provider ? props.footer : null}
      onClose={() => {
        props.onClose()
      }}
    >
      {provider ? (
        <div className="provider-detail">
          <section>
            <Descriptions bordered column={1} size="small" className="provider-info">
              <Descriptions.Item label={t('relay.fieldBaseUrl')}>
                <span className="url">{provider.baseUrl}</span>
              </Descriptions.Item>
              <Descriptions.Item label={t('relay.fieldProtocols')}>
                <div className="protocols">
                  {props.protocols.map((label) => (
                    <Tag key={label} variant="filled">
                      {label}
                    </Tag>
                  ))}
                </div>
              </Descriptions.Item>
              {provider.websiteUrl ? (
                <Descriptions.Item label={t('relay.fieldWebsite')}>
                  <a
                    href={provider.websiteUrl}
                    className="website"
                    onClick={(event) => {
                      event.preventDefault()
                      if (provider.websiteUrl) props.onWebsite(provider.websiteUrl)
                    }}
                  >
                    <GlobalOutlined /> {provider.websiteUrl}
                  </a>
                </Descriptions.Item>
              ) : null}
              <Descriptions.Item label={t('relay.latencyResult')}>
                {relay.testing.includes(provider.id) ? (
                  <Spin size="small" />
                ) : latency.value ? (
                  <span
                    title={latencyDetail(latency.value)}
                    className={clsx('latency', latencyLevel(latency.value))}
                  >
                    {latencyText(latency.value)}{' '}
                    {!latency.value.ok && latency.value.error ? <span>{latency.value.error}</span> : null}
                  </span>
                ) : (
                  <span className="muted">{t('relay.untested')}</span>
                )}
              </Descriptions.Item>
              {props.note ? <Descriptions.Item label={t('common.note')}>{props.note}</Descriptions.Item> : null}
              <Descriptions.Item label={t('relay.updatedAt')}>
                {formatDateTime(provider.updatedAt)}
              </Descriptions.Item>
            </Descriptions>
          </section>
          <section>
            <div className="section-title">
              {t('relay.connectedClients')} <span className="muted">{clients.value.length}</span>
            </div>
            {clients.value.length ? (
              <div className="clients">
                {clients.value.map(({ target }) => (
                  <span key={target} className="client">
                    <ClientIcon target={target} size={18} /> {CLIENT_META[target]?.name ?? target}
                  </span>
                ))}
              </div>
            ) : (
              <span className="muted">{t('common.none')}</span>
            )}
          </section>
          <section>
            <div className="section-title">
              {t('components.modelListTitle')} <span className="muted">{provider.models.length}</span>
            </div>
            {provider.models.length ? (
              <ModelCardGrid key={provider.id} models={provider.models} provider inDrawer />
            ) : (
              <span className="muted">{t('relay.noModels')}</span>
            )}
          </section>
        </div>
      ) : null}
    </Drawer>
  )
})
