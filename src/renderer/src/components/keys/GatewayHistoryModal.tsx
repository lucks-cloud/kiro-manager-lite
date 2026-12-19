import { type TableColumnsType, message, Modal, Radio, Button, Table } from 'antd'
import { useCell, useDerived, useSnapshot, useTaskEffect, useRequestVersion } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './GatewayHistoryModal.css'
import { ReloadOutlined } from '@ant-design/icons'
import { CHART_HEIGHT, timeTicks, useChartFrame, useChartHover, valueTicks } from '@/hooks/useChartFrame'
import { getKeysStore } from '@/stores/keys'
import { getPrivacy } from '@/utils/privacy'
import { confirmDanger } from '@/utils/ui'
import { chartPaths } from '@/utils/chart'
import { displayNote } from '@/utils/display'
import { formatDateTime } from '@/utils/format'
import { t } from '@/i18n'
import type { GatewayCallPoint, KeyEntry } from '@shared/types'
interface Plotted {
  x: number
  y: number
  point: GatewayCallPoint
}

type Props = {
  keyEntry: KeyEntry | null

  /** 打开时聚焦哪个指标：请求量或积分 */
  metric: 'requests' | 'credits'

  onClose: () => void
}

// y 轴标签仍在绘图区外，但比通用用量图更紧凑，给曲线留出更多横向空间。
const PAD = {
  top: 14,
  right: 16,
  bottom: 26,
  left: 44
}

export default observer(function GatewayHistoryModal(props: Props) {
  const keysStore = getKeysStore()
  const { maskKey } = getPrivacy()
  const points = useSnapshot<GatewayCallPoint[]>([])
  const loading = useCell(false)
  /** 当前展示哪条曲线，打开时取 props.metric，之后可在弹窗内切换 */
  const view = useCell<'requests' | 'successRate' | 'credits'>('requests')
  const title = useDerived(() => {
    if (!props.keyEntry) return t('keysUi.historyTitle')
    // 备注同样受隐私打码约束，否则这里会把卡片上遮住的备注原样显示出来
    const label = displayNote(props.keyEntry.note, maskKey('note')) || maskedKey.value
    return t('keysUi.historyTitleWithLabel', {
      label
    })
  }, [props.keyEntry])
  const maskedKey = useDerived(() => {
    const key = props.keyEntry?.key || ''
    if (!key) return ''
    return maskKey('apiKey') ? `${key.slice(0, 8)}…${key.slice(-4)}` : key
  }, [props.keyEntry])
  const targetId = props.keyEntry?.id
  const revision = useRequestVersion(targetId)
  async function load(): Promise<void> {
    const entry = props.keyEntry
    if (!entry) return
    const request = ++revision.current
    loading.value = true
    try {
      const res = await window.api.getKeyGatewayHistory(entry.id)
      if (revision.current === request) points.value = res.success && res.data ? res.data : []
    } finally {
      if (revision.current === request) loading.value = false
    }
  }
  useTaskEffect(() => {
    points.value = []
    if (!targetId) return
    view.value = props.metric === 'credits' ? 'credits' : 'requests'
    void load()
  }, [targetId])

  const summary = useDerived(() => {
    const list = points.value
    let requests = 0
    let succeeded = 0
    let credits = 0
    for (const p of list) {
      // 与表格同样的钳制，避免旧数据把汇总也算成负失败数
      requests += Math.max(p.requests, p.succeeded)
      succeeded += Math.min(p.succeeded, Math.max(p.requests, p.succeeded))
      credits += p.credits
    }
    return {
      requests,
      succeeded,
      failed: requests - succeeded,
      credits,
      rate: requests ? (succeeded / requests) * 100 : 0,
      /** 有请求的分钟数，用于算平均速率 */
      activeMinutes: list.filter((p) => p.requests > 0).length
    }
  })
  const avgRpm = useDerived(() =>
    summary.value.activeMinutes ? summary.value.requests / summary.value.activeMinutes : 0
  )

  // 曲线

  // 容器测量、悬停命中与浮层定位见 useChartFrame
  const { chartBox, chartWidth } = useChartFrame()

  /** 当前视图下每个点的取值与格式化方式 */
  const viewMeta = useDerived(() => {
    if (view.value === 'credits') {
      return {
        value: (p: GatewayCallPoint) => p.credits,
        format: (v: number) => v.toFixed(2),
        color: '#722ed1',
        label: t('keysUi.creditsConsumed')
      }
    }
    if (view.value === 'successRate') {
      return {
        // 该分钟没有请求时按 100% 处理，避免曲线掉到 0 造成误读；
        // 同时钳制到 100 以内，旧数据里可能有成功数超过请求数的脏点
        value: (p: GatewayCallPoint) => {
          const total = Math.max(p.requests, p.succeeded)
          return total ? Math.min(100, (p.succeeded / total) * 100) : 100
        },
        format: (v: number) => `${v.toFixed(2)}%`,
        color: '#52c41a',
        label: t('keysUi.successRate')
      }
    }
    return {
      value: (p: GatewayCallPoint) => p.requests,
      format: (v: number) => String(Math.round(v)),
      color: '#1677ff',
      label: t('keysUi.requestCount')
    }
  })
  const plot = useDerived(() => {
    const list = points.value
    const innerW = Math.max(80, chartWidth.value - PAD.left - PAD.right)
    const innerH = CHART_HEIGHT - PAD.top - PAD.bottom
    const empty = {
      points: [] as Plotted[],
      line: '',
      area: '',
      yTicks: [],
      xTicks: [],
      innerW,
      innerH
    }
    if (!list.length) return empty
    const meta = viewMeta.value
    let minTime = Infinity
    let maxTime = -Infinity
    let maxValue = 0
    for (const point of list) {
      minTime = Math.min(minTime, point.at)
      maxTime = Math.max(maxTime, point.at)
      maxValue = Math.max(maxValue, meta.value(point))
    }
    const top = view.value === 'successRate' ? 100 : maxValue > 0 ? maxValue * 1.15 : 1
    const span = maxTime - minTime || 1
    const plotted: Plotted[] = list.map((point) => ({
      x: PAD.left + (list.length === 1 ? 0.5 : (point.at - minTime) / span) * innerW,
      y: PAD.top + innerH - (meta.value(point) / top) * innerH,
      point
    }))
    const { line, area } = chartPaths(plotted, PAD.top + innerH)
    const yTicks = valueTicks(top, PAD, innerH, meta.format)
    const xTicks = timeTicks(minTime, span, list.length, PAD, innerW)
    return {
      points: plotted,
      line,
      area,
      yTicks,
      xTicks,
      innerW,
      innerH
    }
  })

  const { hoverIndex, hoverPoint, onMove, tooltipStyle } = useChartHover(plot.value.points, chartWidth.value)
  // 明细表

  /** 请求与结果可能落在不同分钟。展示时校正请求数，避免负失败数和超过 100% 的成功率。 */
  const rows = useDerived(() =>
    points.value
      .map((p, index) => {
        const requests = Math.max(p.requests, p.succeeded)
        const succeeded = Math.min(p.succeeded, requests)
        return {
          key: `${p.at}-${index}`,
          at: p.at,
          credits: p.credits,
          requests,
          succeeded,
          failed: requests - succeeded,
          rate: requests ? (succeeded / requests) * 100 : null
        }
      })
      .reverse()
  )
  const columns: TableColumnsType<(typeof rows.value)[number]> = [
    {
      title: t('keysUi.historyColTime'),
      key: 'at',
      dataIndex: 'at',
      width: 170,
      render: (_, record) => formatDateTime(record.at)
    },
    {
      title: t('keysUi.requests'),
      key: 'requests',
      dataIndex: 'requests',
      width: 80,
      align: 'right'
    },
    {
      title: t('keysUi.historySucceeded'),
      key: 'succeeded',
      dataIndex: 'succeeded',
      width: 80,
      align: 'right'
    },
    {
      title: t('keysUi.historyFailed'),
      key: 'failed',
      dataIndex: 'failed',
      width: 80,
      align: 'right',
      render: (_, record) => (
        <span
          style={{
            color: record.failed ? '#ff4d4f' : 'inherit'
          }}
        >
          {record.failed}
        </span>
      )
    },
    {
      title: t('keysUi.successRate'),
      key: 'rate',
      dataIndex: 'rate',
      width: 100,
      align: 'right',
      render: (_, record) =>
        record.rate === null ? (
          <span className="muted">-</span>
        ) : (
          <span
            style={{
              color: record.rate >= 95 ? '#52c41a' : record.rate >= 80 ? '#faad14' : '#ff4d4f'
            }}
          >
            {record.rate.toFixed(2)}%
          </span>
        )
    },
    {
      title: t('keysUi.credits'),
      key: 'credits',
      dataIndex: 'credits',
      width: 100,
      align: 'right',
      render: (_, record) => record.credits.toFixed(2)
    }
  ]
  function reset(): void {
    const entry = props.keyEntry
    if (!entry) return
    confirmDanger({
      title: t('keysUi.historyResetTitle'),
      content: t('keysUi.historyResetContent'),
      okText: t('common.clear'),
      onOk: async () => {
        const request = revision.current
        await keysStore.resetStats(entry.id)
        if (revision.current !== request) return
        revision.current++
        points.value = []
        loading.value = false
        message.success(t('keysUi.historyResetDone'))
      }
    })
  }
  return (
    <Modal
      className="gateway-history-modal"
      open={!!props.keyEntry}
      title={title.value}
      width={920}
      centered
      footer={null}
      styles={{
        body: {
          height: 'clamp(520px, calc(100dvh - 104px), 760px)',
          minHeight: '520px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          paddingTop: '8px',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }
      }}
      onCancel={() => {
        props.onClose()
      }}
    >
      <div className="gw-body">
        <div className="summary">
          <div className="sum-cell">
            <span className="muted">{t('keysUi.historyChatRequests')}</span>
            <strong>{summary.value.requests}</strong>
          </div>
          <div className="sum-cell">
            <span className="muted">{t('keysUi.historySucceededFailed')}</span>
            <strong>
              <span style={{ color: '#52c41a' }}>{summary.value.succeeded}</span> /{' '}
              <span
                style={{
                  color: summary.value.failed ? '#ff4d4f' : 'inherit'
                }}
              >
                {summary.value.failed}
              </span>
            </strong>
          </div>
          <div className="sum-cell">
            <span className="muted">{t('keysUi.successRate')}</span>
            <strong>{summary.value.requests ? summary.value.rate.toFixed(2) + '%' : '-'}</strong>
          </div>
          <div className="sum-cell">
            <span className="muted">{t('keysUi.historyTotalCredits')}</span>
            <strong>{summary.value.credits.toFixed(2)}</strong>
          </div>
          <div className="sum-cell">
            <span className="muted">{t('keysUi.historyAvgActive')}</span>
            <strong>
              {avgRpm.value ? avgRpm.value.toFixed(1) : '-'}
              <small>{t('keysUi.historyPerMinute')}</small>
            </strong>
          </div>
        </div>
        <div className="toolbar">
          <Radio.Group
            value={view.value}
            size="small"
            buttonStyle="solid"
            onChange={(event) => {
              view.value = event.target.value
            }}
          >
            <Radio.Button value="requests">{t('keysUi.requestCount')}</Radio.Button>
            <Radio.Button value="successRate">{t('keysUi.successRate')}</Radio.Button>
            <Radio.Button value="credits">{t('keysUi.creditsConsumed')}</Radio.Button>
          </Radio.Group>
          <span className="spacer" />
          <Button size="small" loading={loading.value} icon={<ReloadOutlined />} onClick={() => load()}>
            {t('common.refresh')}
          </Button>
          <Button size="small" danger disabled={!points.value.length} onClick={() => reset()}>
            {t('common.clear')}
          </Button>
        </div>
        <div ref={chartBox} className="chart-box">
          {plot.value.points.length ? (
            <svg
              viewBox={`0 0 ${chartWidth.value} ${CHART_HEIGHT}`}
              height={CHART_HEIGHT}
              preserveAspectRatio="none"
              className="chart"
              onMouseMove={onMove}
              onMouseLeave={() => {
                hoverIndex.value = null
              }}
            >
              <defs>
                <linearGradient id="gw-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={viewMeta.value.color} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={viewMeta.value.color} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {plot.value.yTicks.map((tick) => (
                <line
                  key={`g${tick.y}`}
                  x1={PAD.left}
                  x2={chartWidth.value - PAD.right}
                  y1={tick.y}
                  y2={tick.y}
                  className="grid"
                />
              ))}
              {plot.value.yTicks.map((tick) => (
                <text key={`yt${tick.y}`} x={PAD.left - 4} y={tick.y + 3} textAnchor="end" className="axis">
                  {tick.label}
                </text>
              ))}
              {plot.value.xTicks.map((tick) => (
                <text
                  key={`xt${tick.x}`}
                  x={tick.x}
                  y={CHART_HEIGHT - 8}
                  textAnchor={tick.anchor}
                  className="axis"
                >
                  {tick.label}
                </text>
              ))}
              <path d={plot.value.area} fill="url(#gw-area)" />
              <path
                d={plot.value.line}
                fill="none"
                stroke={viewMeta.value.color}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              {hoverPoint ? (
                <>
                  <line
                    x1={hoverPoint.x}
                    x2={hoverPoint.x}
                    y1={PAD.top}
                    y2={PAD.top + plot.value.innerH}
                    className="kal-chart-cursor"
                  />
                  <circle cx={hoverPoint.x} cy={hoverPoint.y} r="3.5" fill={viewMeta.value.color} />
                </>
              ) : null}
            </svg>
          ) : (
            <div className="chart-empty muted">
              {loading.value ? t('keysUi.historyLoading') : t('keysUi.historyEmpty')}
            </div>
          )}
          {hoverPoint ? (
            <div className="chart-tip" style={tooltipStyle}>
              <div className="tip-time">{formatDateTime(hoverPoint.point.at)}</div>
              <div>
                {t('keysUi.historyTipRequests', {
                  requests: hoverPoint.point.requests,
                  succeeded: hoverPoint.point.succeeded
                })}
              </div>
              <div>
                {t('keysUi.historyTipCredits', {
                  credits: hoverPoint.point.credits.toFixed(2)
                })}
              </div>
            </div>
          ) : null}
        </div>
        <div className="table-wrap scroll-table">
          <Table
            columns={columns}
            dataSource={rows.value}
            size="small"
            pagination={{
              pageSize: 20,
              size: 'small',
              showSizeChanger: false,
              hideOnSinglePage: true
            }}
            scroll={{
              y: '100%'
            }}
          />
        </div>
      </div>
    </Modal>
  )
})
