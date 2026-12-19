import clsx from 'clsx'
import { theme, Card, Button, Alert, Descriptions } from 'antd'
import { useDerived, useCell, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import '../common/requestLog.css'
import './RelayLogCard.css'
import { DeleteOutlined } from '@ant-design/icons'
import { t } from '@/i18n'
import { getRelayStore } from '@/stores/relay'
import { getSettingsStore } from '@/stores/settings'
import { confirmDanger } from '@/utils/ui'
import { formatLogTime } from '@/utils/format'
import { LogDrawer, LogStateTag, createLogTable, useNearby } from '@/components/proxy/deferredLog'
import ClientIcon from '@/components/proxy/ClientIcon'
import { CLIENT_META } from '@/components/proxy/clientMeta'
import { useLogDrawerLabelStyle, useLogDrawerWidth } from '@/components/proxy/logDrawer'
import { compactTokens, tokenCell } from '@/utils/logTokens'
import type { RelayLogEntry, RelayLogProtocol } from '@shared/types'

const LogTable = createLogTable<RelayLogEntry>()

const PROTOCOL_LABEL: Record<RelayLogProtocol, () => string> = {
  anthropic: () => 'Anthropic',
  openai: () => 'OpenAI Chat',
  responses: () => 'Responses',
  models: () => t('relay.protocolModels'),
  other: () => t('relay.protocolOther')
}

// x 等于各列宽之和：小于它时列会被挤压换行
const LOG_SCROLL = {
  x: 1530,
  y: 420
}

export default observer(function RelayLogCard() {
  const relayStore = getRelayStore()
  const settingsStore = getSettingsStore()
  const { anchor: logTableAnchor, visible: showLogTable } = useNearby(relayStore.logsLoading || relayStore.loading)
  /** 卡片标题栏的按钮组跟随设置里的控件尺寸，口径与本地反代的日志卡片一致 */
  const toolbarSize = useDerived(() => settingsStore.toolbarSize)

  // 新日志由页面（RelayView）订阅的主进程推送接上，这里只在挂载时读一次已有的
  useTaskEffect(() => {
    void relayStore.loadLogs()
  }, [relayStore])
  function clearLogs(): void {
    confirmDanger({
      title: t('relay.logsClearConfirmTitle'),
      content: t('relay.logsClearConfirmContent'),
      okText: t('common.clear'),
      onOk: () => relayStore.clearLogs()
    })
  }

  // 统计

  /** 缓存命中率 = 缓存读取 / 全部输入（未命中 + 缓存读取 + 缓存写入） */
  function hitRate(input = 0, cacheRead = 0, cacheCreation = 0): number | null {
    const total = input + cacheRead + cacheCreation
    return total ? (cacheRead / total) * 100 : null
  }
  const statHitRate = useDerived(() => {
    const s = relayStore.stats
    return hitRate(s.inputTokens, s.cacheReadTokens, s.cacheCreationTokens)
  })

  /** 成功率只看已结束的请求 */
  const successRate = useDerived(() => {
    const { succeeded, failed } = relayStore.stats
    const done = succeeded + failed
    return done ? (succeeded / done) * 100 : null
  })

  // 表格

  /*
   * 卡片的真实底色（深色下是 ant 的 colorBgContainer，和 --kal-card-bg 不是一个色）。
   * 表头与失败行叠在它上面画成不透明，横向滚动时固定在右边的列才不会透出底下的字，见样式里的说明。
   */
  const { token } = theme.useToken()
  const tableVars = { '--log-base-bg': token.colorBgContainer }

  /*
   * 详情抽屉按 id 取当前这一条：进行中的请求每次推送都会换成新对象，
   * 按 id 从列表里取，抽屉开着时耗时、用量也跟着刷新；这条被挤出列表（或日志清空）时抽屉自动关上。
   */
  const logDetailId = useCell<number | null>(null)
  const logDetail = useDerived(() =>
    logDetailId.value == null ? null : (relayStore.logs.find((item) => item.id === logDetailId.value) ?? null)
  )
  const drawerWidth = useLogDrawerWidth()
  const logDrawerLabelStyle = useLogDrawerLabelStyle()
  function logRowProps(record: RelayLogEntry): {
    onClick: () => void
  } {
    return {
      onClick: () => (logDetailId.value = record.id)
    }
  }
  function logRowClass(record: RelayLogEntry): string {
    return `log-tr ${record.state}`
  }
  const logColumns = useDerived(() => [
    // 时间是 MM-DD HH:mm:ss.SSS 共 18 个等宽字符，窄了会被截成省略号
    {
      title: t('proxy.time'),
      key: 'at',
      width: 160
    },
    {
      title: t('common.status'),
      key: 'state',
      width: 90
    },
    {
      title: t('relay.colClient'),
      key: 'client',
      width: 170
    },
    {
      title: t('relay.colProvider'),
      key: 'provider',
      width: 140,
      ellipsis: true
    },
    {
      title: t('proxy.model'),
      key: 'model',
      width: 220,
      ellipsis: true
    },
    {
      title: t('proxy.colInputTokens'),
      key: 'inputTokens',
      width: 105,
      align: 'right' as const
    },
    {
      title: t('proxy.colOutputTokens'),
      key: 'outputTokens',
      width: 105,
      align: 'right' as const
    },
    {
      title: t('relay.colCacheRead'),
      key: 'cacheReadTokens',
      width: 105,
      align: 'right' as const
    },
    {
      title: t('relay.colCacheWrite'),
      key: 'cacheCreationTokens',
      width: 105,
      align: 'right' as const
    },
    // 「7825ms（首字 5796ms）」约 20 个字符，单元格禁止换行
    {
      title: t('proxy.duration'),
      key: 'duration',
      width: 200,
      className: 'log-duration'
    },
    {
      title: 'HTTP',
      key: 'status',
      width: 70,
      align: 'right' as const,
      fixed: 'right' as const
    }
  ])
  function formatRate(rate: number | null): string {
    return rate == null ? '-' : `${rate.toFixed(1)}%`
  }
  function formatBytes(bytes: number | undefined): string {
    if (bytes == null) return '-'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  }
  return (
    <>
      <Card
        variant="borderless"
        title={
          <span className="card-title">
            {t('proxy.logTitle')}{' '}
            <span className="muted">
              {t('relay.logCount', {
                count: relayStore.logs.length
              })}
            </span>
          </span>
        }
        extra={
          <Button
            size={toolbarSize.value}
            disabled={!relayStore.logs.length}
            icon={<DeleteOutlined />}
            onClick={() => clearLogs()}
          >
            {t('proxy.clearLogs')}
          </Button>
        }
        className="relay-log-card tool-card log-card"
      >
        <div className="stat-grid">
          <div className="stat-cell">
            <span className="stat-num">{relayStore.stats.requests}</span>
            <span className="muted">{t('proxy.statRequests')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">
              {successRate.value != null ? (
                <>
                  {successRate.value.toFixed(1)}
                  <small>%</small>
                </>
              ) : (
                '-'
              )}
            </span>
            <span className="muted">{t('proxy.successRate')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{compactTokens(relayStore.stats.inputTokens)}</span>
            <span className="muted">{t('proxy.colInputTokens')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{compactTokens(relayStore.stats.outputTokens)}</span>
            <span className="muted">{t('proxy.colOutputTokens')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{compactTokens(relayStore.stats.cacheReadTokens)}</span>
            <span className="muted">{t('relay.colCacheRead')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">{compactTokens(relayStore.stats.cacheCreationTokens)}</span>
            <span className="muted">{t('relay.colCacheWrite')}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-num">
              {statHitRate.value != null ? (
                <>
                  {statHitRate.value.toFixed(1)}
                  <small>%</small>
                </>
              ) : (
                '-'
              )}
            </span>
            <span className="muted">{t('relay.cacheHitRate')}</span>
          </div>
        </div>
        {!showLogTable ? (
          <div ref={logTableAnchor} aria-hidden="true" style={{ height: '160px' }} />
        ) : (
          <LogTable
            columns={logColumns.value}
            dataSource={relayStore.logs}
            scroll={LOG_SCROLL}
            onRow={logRowProps}
            rowClassName={logRowClass}
            locale={{ emptyText: <div className="empty muted">{t('relay.noLogs')}</div> }}
            renderCell={(column, record) =>
              column.key === 'at' ? (
                <span className="mono muted">{formatLogTime(record.at)}</span>
              ) : column.key === 'state' ? (
                <LogStateTag state={record.state} />
              ) : column.key === 'client' ? (
                <span className="client-cell">
                  <ClientIcon target={record.client} size={14} />
                  <span className="client-name">{CLIENT_META[record.client]?.name ?? record.client}</span>
                </span>
              ) : column.key === 'provider' ? (
                record.providerName ? (
                  <span>{record.providerName}</span>
                ) : (
                  <span className="muted">-</span>
                )
              ) : column.key === 'model' ? (
                record.model ? (
                  <>
                    <span className="mono log-model">{record.model}</span>
                    {record.upstreamModel ? <span className="mono muted"> → {record.upstreamModel}</span> : null}
                  </>
                ) : (
                  <span className="muted">{PROTOCOL_LABEL[record.protocol]()}</span>
                )
              ) : column.key === 'inputTokens' ||
                column.key === 'outputTokens' ||
                column.key === 'cacheReadTokens' ||
                column.key === 'cacheCreationTokens' ? (
                <span className="num">{tokenCell(record, column.key)}</span>
              ) : column.key === 'duration' ? (
                <>
                  <span className="num">{record.durationMs != null ? `${record.durationMs}ms` : '…'}</span>
                  {record.firstByteMs != null && record.stream ? (
                    <span className="muted num">
                      {t('relay.firstByteInline', {
                        ms: record.firstByteMs
                      })}
                    </span>
                  ) : null}
                </>
              ) : column.key === 'status' ? (
                <span className={clsx('num', record.status && record.status >= 400 ? 'bad' : 'muted')}>
                  {record.status ?? '-'}
                </span>
              ) : null
            }
            className="log-table"
            style={tableVars}
          />
        )}
        <div className="tool-hint">{t('relay.logsHint')}</div>
      </Card>
      {logDetail.value ? (
        <LogDrawer
          className="request-log-drawer relay-request-drawer"
          open
          title={t('proxy.logDetailTitle')}
          size={drawerWidth.value}
          placement="right"
          onClose={() => {
            logDetailId.value = null
          }}
        >
          {logDetail.value ? (
            <>
              {logDetail.value.error ? (
                <Alert type="error" showIcon title={logDetail.value.error} className="detail-alert" />
              ) : null}
              <div className="section-title">{t('proxy.logSectionOverview')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.time')}>
                  <span className="num">{formatLogTime(logDetail.value.at)}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('common.status')}>
                  <LogStateTag state={logDetail.value.state} />
                  {logDetail.value.status ? (
                    <span className={clsx('num', logDetail.value.status >= 400 ? 'bad' : '')}>
                      HTTP {logDetail.value.status}
                    </span>
                  ) : null}
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.colClient')}>
                  <span className="client-cell">
                    <ClientIcon target={logDetail.value.client} size={16} />
                    <span className="client-name">
                      {CLIENT_META[logDetail.value.client]?.name ?? logDetail.value.client}
                    </span>
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.colProvider')}>
                  {logDetail.value.providerName || '-'}
                </Descriptions.Item>
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionRequest')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.protocol')}>
                  {PROTOCOL_LABEL[logDetail.value.protocol]()}{' '}
                  <span className="muted">
                    · {logDetail.value.stream ? t('relay.streamYes') : t('relay.streamNo')}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.transferSize')}>
                  <span className="num">
                    ↑ {formatBytes(logDetail.value.requestBytes)} · ↓ {formatBytes(logDetail.value.responseBytes)}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.model')} span={2}>
                  <span className="mono">{logDetail.value.model || '-'}</span>
                  {logDetail.value.upstreamModel ? (
                    <span className="mono muted"> → {logDetail.value.upstreamModel}</span>
                  ) : null}
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.colRequest')} span={2}>
                  <span className="mono">
                    {logDetail.value.method} {logDetail.value.path}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.logUpstreamUrl')} span={2}>
                  {logDetail.value.upstreamUrl ? (
                    <span className="mono">{logDetail.value.upstreamUrl}</span>
                  ) : (
                    <span className="muted">-</span>
                  )}
                </Descriptions.Item>
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionTiming')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.duration')}>
                  <span className="num">
                    {logDetail.value.durationMs != null ? `${logDetail.value.durationMs}ms` : '…'}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.firstByte')}>
                  <span className="num">
                    {logDetail.value.firstByteMs != null ? `${logDetail.value.firstByteMs}ms` : '-'}
                  </span>
                </Descriptions.Item>
              </Descriptions>
              <div className="section-title">{t('proxy.logSectionUsage')}</div>
              <Descriptions
                column={2}
                size="small"
                bordered
                styles={{ label: logDrawerLabelStyle.value }}
                className="detail-desc"
              >
                <Descriptions.Item label={t('proxy.colInputTokens')}>
                  <span className="num">{tokenCell(logDetail.value, 'inputTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('proxy.colOutputTokens')}>
                  <span className="num">{tokenCell(logDetail.value, 'outputTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.colCacheRead')}>
                  <span className="num">{tokenCell(logDetail.value, 'cacheReadTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.colCacheWrite')}>
                  <span className="num">{tokenCell(logDetail.value, 'cacheCreationTokens')}</span>
                </Descriptions.Item>
                <Descriptions.Item label={t('relay.cacheHitRate')} span={2}>
                  <span className="num">
                    {formatRate(
                      hitRate(
                        logDetail.value.inputTokens,
                        logDetail.value.cacheReadTokens,
                        logDetail.value.cacheCreationTokens
                      )
                    )}
                  </span>
                </Descriptions.Item>
                {logDetail.value.usageMissing ? (
                  <Descriptions.Item label={t('relay.usageLabel')} span={2}>
                    <span className="muted">{t('relay.usageMissing')}</span>
                  </Descriptions.Item>
                ) : null}
              </Descriptions>
            </>
          ) : null}
        </LogDrawer>
      ) : null}
    </>
  )
})
