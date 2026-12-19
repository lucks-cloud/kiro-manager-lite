import { message, Card, Tag, Badge, Button, Spin, Empty, Tooltip, Modal, Form, InputNumber, Alert } from 'antd'
import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import { useDerived, useCell, useChange, useTaskEffect, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { lazyComponent } from '@/utils/lazyComponent'
import clsx from 'clsx'
import './RelayView.css'
import { HolderOutlined, PoweroffOutlined, ApiOutlined, GlobalOutlined, PlusOutlined } from '@ant-design/icons'
import { t } from '@/i18n'
import { getRelayStore } from '@/stores/relay'
import { getProxyStore } from '@/stores/proxy'
import { getPrivacy } from '@/utils/privacy'
import { displayNote } from '@/utils/display'
import { useCardOrder } from '@/hooks/useCardOrder'
import { confirmDanger, confirmDelete } from '@/utils/ui'
import { useNearby } from '@/components/proxy/deferredLog'
import RelayProviderActions from '@/components/relay/RelayProviderActions'
import RelayLogCard from '@/components/relay/RelayLogCard'
import { RELAY_PROTOCOLS } from '@shared/relayModels'
import { RELAY_PROTOCOL_LABEL } from '@/components/proxy/clientMeta'
import { latencyDetail, latencyLevel, latencyText, siteLabel } from '@/components/relay/relayFormat'
import type { RelayProvider } from '@shared/types'
const ProviderLatency = observer(function ProviderLatency({ id }: { id: string }) {
  const latency = getRelayStore().latency[id]
  if (!latency) return null
  return (
    <Tooltip title={latencyDetail(latency)}>
      <span className={clsx('pv-latency', latencyLevel(latency))}>{latencyText(latency)}</span>
    </Tooltip>
  )
})

const ClientSetupPanel = lazyComponent(() => import('@/components/proxy/ClientSetupPanel'))
const RelayProviderDetailDrawer = lazyComponent(() => import('@/components/relay/RelayProviderDetailDrawer'))
const ModelListModal = lazyComponent(() => import('@/components/common/ModelListModal'))
const RelayProviderModal = lazyComponent(() => import('@/components/relay/RelayProviderModal'))

export default observer(function RelayView() {
  const relayStore = getRelayStore()
  const proxyStore = getProxyStore()
  // Wait for the provider list to determine the panel's position first.
  const { anchor: clientAnchor, visible: showClients } = useNearby(relayStore.loading)
  /** 备注里常写用途、购买渠道，与 API Key 的备注同一套打码范围 */
  const { maskKey } = getPrivacy()
  const { press, dragging, guardClick } = useCardOrder((ids) => relayStore.reorder(ids))
  function confirmClose(): void {
    confirmDanger({
      title: t('relay.closeRelay'),
      content: t('relay.closeConfirm'),
      okText: t('relay.closeRelay'),
      onOk: relayStore.closeRelay,
      okButtonProps: {
        type: 'primary',
        danger: true
      }
    })
  }
  const providers = useDerived(() => relayStore.providers)
  // 只保存 ID，编辑、切换和删除后始终读取最新状态。
  const detailProviderId = useCell<string | null>(null)
  // Provider details also show the connected-client list. Opening a drawer
  // must work before the user has reached the client panel.
  useChange(detailProviderId.value, (id) => {
    if (id && !showClients) void proxyStore.ensureClients()
  })
  const detailProvider = useDerived(() => providers.value.find((p) => p.id === detailProviderId.value))
  const providerActions = {
    onSelect: makeCurrent,
    onTurnOff: confirmClose,
    onEdit: openEdit,
    onRemove: removeProvider
  }
  const modelProviderId = useCell<string | null>(null)
  const modelProvider = useDerived(() => providers.value.find((p) => p.id === modelProviderId.value))
  const disposed = useRef(false)
  useLayoutEffect(() => {
    disposed.current = false
    const unsubscribe = relayStore.subscribe()
    return () => {
      disposed.current = true
      unsubscribe()
    }
  }, [relayStore])
  // 未选择供应商时，「关闭」按钮也需要知道本机客户端是否已接入。
  const checkClients = useEffectEvent(() => {
    if (
      !showClients &&
      providers.value.length &&
      !relayStore.current &&
      !relayStore.server.disabled &&
      !relayStore.server.running
    ) {
      void proxyStore.ensureClients()
    }
  })
  useTaskEffect(() => {
    let current = true
    void Promise.all([relayStore.load(), relayStore.loadServer()]).then(() => {
      if (current) checkClients()
    })
    return () => {
      current = false
    }
  }, [relayStore])

  // 本机转发服务

  /** 还没有供应商时服务不起（不白占端口），这时不算出错 */
  const serverBadge = useDerived(() => {
    const server = relayStore.server
    if (server.running)
      return {
        status: 'success' as const,
        text: t('relay.serverRunning')
      }
    if (server.disabled)
      return {
        status: 'default' as const,
        text: t('relay.serverStopped')
      }
    if (server.error)
      return {
        status: 'error' as const,
        text: t('relay.serverStopped')
      }
    return {
      status: 'default' as const,
      text: t('relay.serverIdle')
    }
  })

  /** 接着 API反代的客户端：改端口后它们要重新写入 */
  const relayClientCount = useDerived(
    () => proxyStore.clients.filter((c) => c.connectedTo?.kind === 'relay').length
  )
  const portOpen = useCell(false)
  const portValue = useCell<number | null>(null)
  const checkingPort = useCell(false)
  async function openPort(): Promise<void> {
    if (checkingPort.value) return
    // Changing the port may invalidate clients even before the panel appears.
    checkingPort.value = true
    try {
      await proxyStore.ensureClients()
    } finally {
      checkingPort.value = false
    }
    if (disposed.current) return
    portValue.value = relayStore.server.port
    portOpen.value = true
  }
  async function savePort(): Promise<void> {
    const port = portValue.value
    if (!port) return
    if (port === relayStore.server.port && relayStore.server.running) {
      portOpen.value = false
      return
    }
    if (!(await relayStore.setPort(port))) return
    portOpen.value = false
    if (relayClientCount.value)
      message.warning(
        t('relay.portSavedReapply', {
          port,
          count: relayClientCount.value
        })
      )
    else
      message.success(
        t('relay.portSaved', {
          port
        })
      )
  }

  /** 协议标签按固定顺序排，和表单里的勾选框一致 */
  function protocolsOf(provider: RelayProvider): string[] {
    return RELAY_PROTOCOLS.filter((p) => provider.protocols.includes(p)).map((p) => RELAY_PROTOCOL_LABEL[p])
  }
  function noteOf(provider: RelayProvider): string {
    return displayNote(provider.note, maskKey('note'))
  }
  function openSite(url: string): void {
    void window.api.openExternal(url)
  }

  // 新建 / 编辑
  const formOpen = useCell(false)
  const editing = useSnapshot<RelayProvider | null>(null)
  function openCreate(): void {
    editing.value = null
    formOpen.value = true
  }
  function openEdit(provider: RelayProvider): void {
    editing.value = provider
    formOpen.value = true
  }

  // 设为当前 / 删除

  /** 切换供应商时提示用户核对客户端的实际接入目标。 */
  async function makeCurrent(provider: RelayProvider): Promise<void> {
    if (relayStore.server.disabled && !(await relayStore.startServer())) return
    if (!(await relayStore.setCurrent(provider.id))) return
    const stale = proxyStore.clients.some(
      (c) => c.connectedTo?.kind === 'relay' && c.connectedTo.providerId !== provider.id
    )
    if (stale)
      message.info(
        t('relay.currentSetReapply', {
          name: provider.name
        })
      )
    else
      message.success(
        t('relay.currentSet', {
          name: provider.name
        })
      )
  }
  function removeProvider(provider: RelayProvider): void {
    confirmDelete({
      title: t('relay.deleteConfirmTitle', {
        name: provider.name
      }),
      content: t('relay.deleteConfirmContent'),
      onOk: async () => {
        if (!(await relayStore.deleteProvider(provider.id))) return
        if (detailProviderId.value === provider.id) detailProviderId.value = null
        message.success(
          t('relay.providerDeleted', {
            name: provider.name
          })
        )
      }
    })
  }
  return (
    <div className="relay-page">
      <Card variant="borderless" className="tool-card">
        <div className="tool-row">
          <div className="tool-main">
            <div className="tool-title">
              <ApiOutlined />
              <strong>{t('relay.title')}</strong>
              {relayStore.current ? (
                <Tag variant="filled" color="processing">
                  {t('relay.currentProviderTag', {
                    name: relayStore.current.name
                  })}
                </Tag>
              ) : null}
            </div>
            <div className="tool-desc">{t('relay.intro')}</div>
            <div className="server-row">
              <span className="muted">{t('relay.serverLabel')}</span>
              <Badge status={serverBadge.value.status} text={serverBadge.value.text} />
              <span className="mono server-url">{relayStore.server.baseUrl}</span>
              <span className="text-actions">
                <Button type="link" size="small" loading={checkingPort.value} onClick={() => openPort()}>
                  {t('relay.changePort')}
                </Button>
                {!relayStore.server.running && providers.value.length ? (
                  <Button
                    type="link"
                    size="small"
                    loading={relayStore.busy === 'server'}
                    onClick={() => {
                      relayStore.startServer()
                    }}
                  >
                    {t('relay.serverStart')}
                  </Button>
                ) : null}
              </span>
            </div>
            {relayStore.server.error ? <div className="server-error">{relayStore.server.error}</div> : null}
          </div>
          {!relayStore.server.disabled &&
          (relayStore.server.running || relayStore.current || relayClientCount.value) ? (
            <Button
              danger
              loading={relayStore.busy === 'close'}
              icon={<PoweroffOutlined />}
              onClick={() => confirmClose()}
            >
              {t('relay.closeRelay')}
            </Button>
          ) : null}
          {providers.value.length ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreate()}>
              {t('relay.addProvider')}
            </Button>
          ) : null}
        </div>
        <Spin spinning={relayStore.loading && !relayStore.loaded}>
          {!providers.value.length ? (
            <div className="provider-empty">
              {relayStore.loaded ? (
                <Empty description={t('relay.emptyProviders')}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreate()}>
                    {t('relay.addProvider')}
                  </Button>
                </Empty>
              ) : null}
            </div>
          ) : (
            <div
              className={clsx('provider-list', {
                ordering: dragging.value
              })}
            >
              {providers.value.map((provider) => (
                <div
                  key={provider.id}
                  data-id={provider.id}
                  className={clsx('provider-item', {
                    current: provider.id === relayStore.currentId,
                    dragging: dragging.value === provider.id
                  })}
                  onPointerDown={(event) => {
                    !relayStore.busy && press(event, provider.id)
                  }}
                  onClickCapture={guardClick}
                  onClick={() => {
                    detailProviderId.value = provider.id
                  }}
                >
                  <div className="pv-main">
                    <div className="pv-head">
                      {providers.value.length > 1 ? <HolderOutlined className="muted" /> : null}
                      <strong
                        title={provider.name}
                        role="button"
                        aria-haspopup="dialog"
                        tabIndex={0}
                        className="pv-name"
                        onKeyDown={(event) => {
                          if (event.key !== ' ') return
                          event.preventDefault()
                          detailProviderId.value = provider.id
                        }}
                      >
                        {provider.name}
                      </strong>
                      {provider.id === relayStore.currentId ? (
                        <Tag variant="filled" color="success" className="mini-tag">
                          {t('relay.currentBadge')}
                        </Tag>
                      ) : null}
                    </div>
                    <div className="pv-head">
                      {protocolsOf(provider).map((label) => (
                        <Tag key={label} variant="filled" className="mini-tag">
                          {label}
                        </Tag>
                      ))}
                      {noteOf(provider) ? <span className="muted pv-note">{noteOf(provider)}</span> : null}
                    </div>
                    <span title={provider.baseUrl} className="mono pv-url">
                      {provider.baseUrl}
                    </span>
                    <div className="pv-meta">
                      {provider.models.length ? (
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          className="pv-model-count"
                          onClick={(event) => {
                            event.stopPropagation()
                            modelProviderId.value = provider.id
                          }}
                        >
                          {t('relay.modelCount', {
                            count: provider.models.length
                          })}
                        </button>
                      ) : (
                        <span className="muted">{t('relay.noModels')}</span>
                      )}
                      {provider.websiteUrl ? (
                        <a
                          title={provider.websiteUrl}
                          href={provider.websiteUrl}
                          className="pv-site"
                          onClick={(event) => {
                            event.stopPropagation()
                            event.preventDefault()
                            if (provider.websiteUrl) openSite(provider.websiteUrl)
                          }}
                        >
                          <GlobalOutlined /> {siteLabel(provider.websiteUrl)}
                        </a>
                      ) : null}
                      <ProviderLatency id={provider.id} />
                    </div>
                  </div>
                  <RelayProviderActions {...providerActions} provider={provider} compact />
                </div>
              ))}
            </div>
          )}
        </Spin>
      </Card>
      {showClients ? (
        <ClientSetupPanel gateway="relay" />
      ) : (
        <div ref={clientAnchor} aria-hidden="true" className="client-placeholder" />
      )}
      <RelayLogCard />
      {detailProvider.value ? (
        <RelayProviderDetailDrawer
          provider={detailProvider.value}
          protocols={detailProvider.value ? protocolsOf(detailProvider.value) : []}
          note={detailProvider.value ? noteOf(detailProvider.value) : ''}
          footer={
            detailProvider.value ? (
              <RelayProviderActions {...providerActions} provider={detailProvider.value} />
            ) : null
          }
          onWebsite={openSite}
          onClose={() => {
            detailProviderId.value = null
          }}
        />
      ) : null}
      {formOpen.value ? (
        <RelayProviderModal
          provider={editing.value}
          onClose={() => {
            formOpen.value = false
          }}
        />
      ) : null}
      {modelProvider.value ? (
        <ModelListModal
          key={modelProvider.value.id}
          subject={modelProvider.value.name}
          relayModels={modelProvider.value.models}
          onClose={() => {
            modelProviderId.value = null
          }}
        />
      ) : null}
      {portOpen.value ? (
        <Modal
          className="relay-view-dialog"
          open={portOpen.value}
          title={t('relay.changePortTitle')}
          width={440}
          okText={t('common.save')}
          cancelText={t('common.cancel')}
          confirmLoading={relayStore.busy === 'port'}
          onOk={() => savePort()}
          onCancel={() => {
            portOpen.value = false
          }}
        >
          <Form layout="vertical" className="port-form">
            <Form.Item label={t('relay.portLabel')} extra={t('relay.portHint')}>
              <InputNumber
                value={portValue.value}
                min={1024}
                max={65535}
                precision={0}
                className="port-input"
                onChange={(event) => {
                  portValue.value = event
                }}
              />
            </Form.Item>
          </Form>
          {relayClientCount.value && portValue.value !== relayStore.server.port ? (
            <Alert
              type="warning"
              showIcon
              title={t('relay.portChangedWarn', {
                count: relayClientCount.value
              })}
            />
          ) : null}
        </Modal>
      ) : null}
    </div>
  )
})
