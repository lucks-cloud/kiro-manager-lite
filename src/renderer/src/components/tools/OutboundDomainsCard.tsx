import { message, Card, Tag, Space, Button, Modal, Spin } from 'antd'
import { useRef, useEffectEvent } from 'react'
import VirtualList from '@/components/common/VirtualList'
import { useSnapshot, useDerived, useCell, useTaskEffect, useRequestVersion } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './OutboundDomainsCard.css'
import { visibleInterval } from '@/utils/visibleInterval'
import { DeleteOutlined, DownloadOutlined, GlobalOutlined, ProfileOutlined } from '@ant-design/icons'
import { formatDateTime } from '@/utils/format'
import { copyText } from '@/utils/ui'
import type { OutboundDomainEntry, OutboundRequestEvent } from '@shared/types'
import { t } from '@/i18n'

const eventIndex = (_event: OutboundRequestEvent, index: number) => index

export default observer(function OutboundDomainsCard() {
  const list = useSnapshot<OutboundDomainEntry[]>([])
  const current = useRef<ReturnType<typeof window.api.getOutboundDomains> | undefined>(undefined)
  function invalidate(): void {
    current.current = undefined
  }
  async function load(): Promise<boolean | undefined> {
    if (current.current) return
    const request = window.api.getOutboundDomains()
    current.current = request
    try {
      const res = await request
      if (current.current !== request) return
      if (!res.success || !res.data) return false
      // 首次出现时间相同时沿用后台顺序，避免更新访问次数时条目来回跳动。
      const next = res.data.sort((a, b) => a.firstAt - b.firstAt)
      const old = list.value
      if (
        old.length !== next.length ||
        next.some((d, i) => {
          const prev = old[i]
          return (
            !prev || d.host !== prev.host ||
            d.count !== prev.count ||
            d.firstAt !== prev.firstAt ||
            d.lastAt !== prev.lastAt ||
            d.sample !== prev.sample ||
            d.apex !== prev.apex
          )
        })
      )
        list.value = next
      return true
    } catch {
      return false
    } finally {
      if (current.current === request) invalidate()
    }
  }
  async function clear(): Promise<void> {
    const res = await window.api.clearOutboundDomains()
    if (!res.success) return void message.error(res.error || t('tools.outboundClearFailed'))
    invalidate()
    list.value = []
    message.success(t('tools.outboundCleared'))
  }
  const totalHosts = useDerived(() => list.value.length)
  const totalRequests = useDerived(() => list.value.reduce((sum, h) => sum + h.count, 0))

  // 明细弹窗
  const detailOpen = useCell(false)
  const detailHost = useCell<string>('') // 空串表示查看全部域名
  const detailLoading = useCell(false)
  const events = useSnapshot<OutboundRequestEvent[]>([])
  const detailVersion = useRequestVersion()
  function closeDetail(): void {
    detailVersion.current++
    detailOpen.value = false
  }
  async function openDetail(host?: string): Promise<void> {
    const request = ++detailVersion.current
    events.value = []
    detailHost.value = host || ''
    detailOpen.value = true
    detailLoading.value = true
    try {
      const res = await window.api.getOutboundEvents(host)
      if (request === detailVersion.current) events.value = res.success && res.data ? res.data : []
    } finally {
      if (request === detailVersion.current) detailLoading.value = false
    }
  }
  const detailTitle = useDerived(() =>
    detailHost.value
      ? t('tools.outboundDetailTitleHost', {
          host: detailHost.value
        })
      : t('tools.outboundDetailTitleAll')
  )

  /** 时间戳（yyyymmdd-hhmmss），用于导出文件名 */
  function stamp(): string {
    const d = new Date()
    const p = (n: number): string => String(n).padStart(2, '0')
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  }

  /** 下载当前明细为 xlsx（时间 / 域名 / 完整地址三列） */
  async function downloadDetail(): Promise<void> {
    if (!events.value.length) return
    const sheet = {
      name: t('tools.outboundSheetName'),
      columns: [
        {
          title: t('tools.outboundColTime'),
          width: 22,
          format: 'datetime' as const
        },
        {
          title: t('tools.outboundColHost'),
          width: 34
        },
        {
          title: t('tools.outboundColUrl'),
          width: 90,
          format: 'link' as const
        }
      ],
      rows: events.value.map((e) => [e.at, e.host, e.url])
    }
    const scope = detailHost.value ? detailHost.value.replace(/[^\w.-]/g, '_') : 'all'
    const res = await window.api.exportToXlsx(sheet, `outbound-${scope}-${stamp()}.xlsx`)
    if (!res.success) message.error(res.error || t('tools.outboundExportFailed'))
    else if (res.data?.saved) message.success(t('tools.outboundExported'))
  }
  const poll = useEffectEvent(load)
  useTaskEffect(() => {
    const stop = visibleInterval(() => {
      void poll()
    }, 2000)
    return () => {
      stop()
      invalidate()
    }
  }, [])
  return (
    <Card variant="borderless" className="outbound-domains-card tool-card">
      <div className="kal-tool-row">
        <div className="kal-tool-main">
          <div className="kal-tool-title">
            <GlobalOutlined />
            <strong>{t('tools.outboundTitle')}</strong>
            <Tag color="blue">
              {t('tools.outboundHostCount', {
                count: totalHosts.value
              })}
            </Tag>
          </div>
          <div className="kal-tool-desc">{t('tools.outboundCardDesc')}</div>
          <div className="kal-tool-hint">{t('tools.outboundHint')}</div>
        </div>
        <Space>
          <Button
            size="small"
            disabled={!totalRequests.value}
            icon={<ProfileOutlined />}
            onClick={() => {
              openDetail()
            }}
          >
            {t('tools.outboundDetail')}
          </Button>
          <Button
            size="small"
            danger
            disabled={!totalHosts.value}
            icon={<DeleteOutlined />}
            onClick={() => clear()}
          >
            {t('common.clear')}
          </Button>
        </Space>
      </div>
      {totalHosts.value ? (
        <div className="summary muted">
          {t('tools.outboundSummary', {
            hosts: totalHosts.value,
            requests: totalRequests.value
          })}
        </div>
      ) : null}
      {totalHosts.value ? (
        <div className="domain-tags">
          {list.value.map((d) => (
            <span key={d.host} className="domain-tag">
              <a
                role="button"
                tabIndex={0}
                title={t('tools.outboundHostTip', {
                  sample: d.sample
                })}
                className="dt-host mono"
                onClick={() => {
                  openDetail(d.host)
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  openDetail(d.host)
                }}
              >
                {d.host}
              </a>
              <span className="dt-count">{d.count}</span>
            </span>
          ))}
        </div>
      ) : (
        <div className="empty muted">{t('tools.outboundEmpty')}</div>
      )}
      <Modal
        className="outbound-domains-card-dialog"
        open={detailOpen.value}
        title={detailTitle.value}
        width={760}
        centered
        footer={
          <>
            <Button onClick={closeDetail}>
              {t('common.close')}
            </Button>
            <Button
              type="primary"
              disabled={!events.value.length}
              icon={<DownloadOutlined />}
              onClick={() => downloadDetail()}
            >
              {t('tools.outboundDownload')}
            </Button>
          </>
        }
        destroyOnHidden
        onCancel={closeDetail}
        afterClose={() => {
          if (!detailOpen.value) events.value = []
        }}
      >
        <Spin spinning={detailLoading.value}>
          <div className="detail-body">
            <div className="detail-meta muted">
              {t('tools.outboundDetailCount', {
                count: events.value.length
              })}
            </div>
            <div className="detail-list">
              {events.value.length ? (
                <VirtualList items={events.value} itemKey={eventIndex} rowHeight={35}>
                  {({ item: ev }) => (
                    <div className="detail-row">
                      <span className="ev-time muted">{formatDateTime(ev.at)}</span>
                      <a
                        role="button"
                        tabIndex={0}
                        title={t('tools.outboundUrlTip', {
                          url: ev.url
                        })}
                        className="ev-url mono"
                        onClick={() => {
                          copyText(ev.url, t('tools.outboundUrlCopied'))
                        }}
                      >
                        {ev.url}
                      </a>
                    </div>
                  )}
                </VirtualList>
              ) : null}
              {!detailLoading.value && !events.value.length ? (
                <div className="empty muted">{t('tools.outboundNoDetail')}</div>
              ) : null}
            </div>
          </div>
        </Spin>
      </Modal>
    </Card>
  )
})
