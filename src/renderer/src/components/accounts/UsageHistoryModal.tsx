import { type TableColumnsType, message, Modal, Tag, Space, Tooltip, Button, Popconfirm, Table } from 'antd'
import { Fragment } from 'react'
import { useDerived, useSnapshot, useCell, useChange, useTaskEffect, useRequestVersion } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './UsageHistoryModal.css'
import { DeleteOutlined, UploadOutlined, LineChartOutlined, SyncOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import { CHART_HEIGHT, timeTicks, useChartFrame, useChartHover, valueTicks } from '@/hooks/useChartFrame'
import { formatCredits, formatCreditsPair, formatDateTime, usageColor } from '@/utils/format'
import { displayEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { usageSeries } from '@/utils/usageSeries'
import { chartPaths } from '@/utils/chart'
import { exportStamp, safeNamePart } from '@/utils/transfer'
import { t } from '@/i18n'
import type { Account, UsageHistoryEntry, XlsxSheet } from '@shared/types'
interface UsageHistorySubject {
  /** 历史存储主体 ID；API Key 使用 key:<id> 命名空间。 */
  id: string
  label: string
  percentUsed: number
  noun?: string
}
interface Point {
  x: number
  y: number
}

type Props = {
  account?: Account | null
  subject?: UsageHistorySubject | null

  onClose: () => void
}

const PAD = {
  top: 14,
  right: 16,
  bottom: 26,
  left: 56
}

export default observer(function UsageHistoryModal(props: Props) {
  const settingsStore = getSettingsStore()
  const { maskAccount } = getPrivacy()
  const precision = useDerived(() => settingsStore.settings.usagePrecision)
  const entries = useSnapshot(() => usageSeries([]))
  const pageSize = 20
  const page = useCell(1)
  const loading = useCell(false)
  const subjectInfo = useDerived<UsageHistorySubject | null>(() => {
    if (props.subject) return props.subject
    if (!props.account) return null
    return {
      id: props.account.id,
      label: displayEmail(props.account.email, maskAccount('email')),
      percentUsed: props.account.usage.percentUsed ?? 0,
      noun: t('accountTasks.nounAccount')
    }
  }, [props.subject, props.account])
  const open = useDerived(() => !!subjectInfo.value, [props.subject, props.account])
  const subjectId = subjectInfo.value?.id
  const revision = useRequestVersion(subjectId)
  function reset(): void {
    revision.current++
    loading.value = false
    entries.value = usageSeries([])
    page.value = 1
  }
  async function load(): Promise<void> {
    const subject = subjectInfo.value
    if (!subject) return
    const request = ++revision.current
    loading.value = true
    try {
      const res = await window.api.getUsageHistory(subject.id, 'columns')
      if (request !== revision.current) return
      hoverIndex.value = null
      entries.value = usageSeries(res.success && res.data ? res.data : [])
      page.value = Math.min(page.value, Math.max(1, Math.ceil(entries.value.length / pageSize)))
    } finally {
      if (request === revision.current) loading.value = false
    }
  }
  useTaskEffect(() => {
    reset()
    if (subjectId) void load()
  }, [subjectId])
  async function clearHistory(): Promise<void> {
    const subject = subjectInfo.value
    if (!subject) return
    const request = revision.current
    const res = await window.api.clearUsageHistory(subject.id)
    if (!res.success) return void message.error(res.error || t('accountTasks.clearFailed'))
    if (revision.current === request) reset()
    message.success(
      t('accountTasks.clearedRecords', {
        count: res.data?.cleared ?? 0
      })
    )
  }
  const summary = useDerived(() => entries.value.summary)

  // 曲线

  // 容器测量、悬停命中与浮层定位见 useChartFrame
  const { chartBox, chartWidth } = useChartFrame()
  const plot = useDerived(() => {
    const list = entries.value
    const innerW = Math.max(80, chartWidth.value - PAD.left - PAD.right)
    const innerH = CHART_HEIGHT - PAD.top - PAD.bottom
    if (list.length === 0)
      return {
        points: [] as Point[],
        line: '',
        area: '',
        yTicks: [],
        xTicks: [],
        innerW,
        innerH
      }
    const { maxCurrent, minTime, maxTime } = list
    const top = maxCurrent > 0 ? maxCurrent * 1.15 : 1
    const span = maxTime - minTime || 1
    const points: Point[] = Array.from(
      {
        length: list.length
      },
      (_, i) => ({
        x: PAD.left + (list.length === 1 ? 0.5 : (list.at(i) - minTime) / span) * innerW,
        y: PAD.top + innerH - (list.current(i) / top) * innerH
      })
    )
    const { line, area } = chartPaths(points, PAD.top + innerH)
    const yTicks = valueTicks(top, PAD, innerH, (value) => formatCredits(value, precision.value))
    const xTicks = timeTicks(minTime, span, list.length, PAD, innerW)
    return {
      points,
      line,
      area,
      yTicks,
      xTicks,
      innerW,
      innerH
    }
  })
  const { hoverIndex, hoverPoint, onMove, tooltipStyle } = useChartHover(plot.value.points, chartWidth.value)
  const lineColor = useDerived(
    () => usageColor(subjectInfo.value?.percentUsed ?? 0),
    [props.subject, props.account]
  )

  // 列表

  const hoverEntry = useDerived(() => {
    const i = hoverIndex.value
    return i != null && i >= 0 && i < entries.value.length ? entries.value.entry(i) : null
  })
  useChange(entries.value, () => {
    hoverIndex.value = null
  })
  const rows = useDerived(() => entries.value.page(page.value, pageSize))
  function changePage(value: number): void {
    page.value = value
  }
  const columns: TableColumnsType<UsageHistoryEntry> = [
    {
      title: t('accountTasks.time'),
      key: 'at',
      dataIndex: 'at',
      width: 170,
      render: (_, record) => formatDateTime(record.at)
    },
    {
      title: t('accountTasks.colUsedCredits'),
      key: 'current',
      dataIndex: 'current',
      width: 110,
      align: 'right',
      render: (_, record) => formatCredits(record.current, precision.value)
    },
    {
      title: t('accountTasks.colDelta'),
      key: 'delta',
      dataIndex: 'delta',
      width: 100,
      align: 'right',
      render: (_, record) => (
        <span className={record.delta > 0 ? 'up' : record.delta < 0 ? 'down' : 'muted'}>
          {deltaText(record.delta)}
        </span>
      )
    },
    {
      title: t('accountTasks.colPercent'),
      key: 'percentUsed',
      dataIndex: 'percentUsed',
      width: 90,
      align: 'right',
      render: (_, record) => <>{((record.percentUsed || 0) * 100).toFixed(2)}% </>
    },
    {
      title: t('accountTasks.colBreakdown'),
      key: 'breakdown',
      dataIndex: 'breakdown',
      render: (_, record) => <span className="muted">{breakdownText(record)}</span>
    }
  ]
  function deltaText(value: number): string {
    if (!value) return '—'
    return `${value > 0 ? '+' : ''}${formatCredits(value, precision.value)}`
  }

  /** 额度构成列一行要塞下三段，用紧凑写法（不带空格） */
  function breakdownText(entry: UsageHistoryEntry): string {
    const parts: string[] = []
    const p = precision.value
    const pair = (current?: number, limit?: number): string => formatCreditsPair(current, limit, p, true)
    if (entry.baseLimit)
      parts.push(
        t('accountTasks.breakdownBase', {
          value: pair(entry.baseCurrent, entry.baseLimit)
        })
      )
    if (entry.freeTrialLimit) {
      parts.push(
        t('accountTasks.breakdownTrial', {
          value: pair(entry.freeTrialCurrent, entry.freeTrialLimit)
        })
      )
    }
    if (entry.bonusLimit)
      parts.push(
        t('accountTasks.breakdownBonus', {
          value: pair(entry.bonusCurrent, entry.bonusLimit)
        })
      )
    return parts.join(' · ') || '—'
  }

  // 导出

  const exporting = useCell(false)

  /** 文件名：带上主体名便于辨认，认不出的名字（纯中文、打码串）就只留时间戳 */
  function exportFilename(): string {
    const name = safeNamePart(subjectInfo.value?.label || '')
    return `kiro-usage-${name ? `${name}-` : ''}${exportStamp()}.xlsx`
  }

  /**
   * 导出为 xlsx：列与界面表格保持一致，但写入原始数值而非格式化字符串，
   * 这样在 Excel 里还能直接排序、求和、画图。
   */
  async function exportXlsx(): Promise<void> {
    const all = entries.value
    if (!all.length || exporting.value) return
    const decimals = precision.value ? 2 : 0
    const sheet: XlsxSheet = {
      name: t('accountTasks.usageHistoryTitle'),
      columns: [
        {
          title: t('accountTasks.time'),
          width: 21,
          format: 'datetime'
        },
        {
          title: t('accountTasks.colUsedCredits'),
          width: 13,
          format: 'number',
          decimals
        },
        {
          title: t('accountTasks.colTotalQuota'),
          width: 13,
          format: 'number',
          decimals
        },
        {
          title: t('accountTasks.colDelta'),
          width: 11,
          format: 'number',
          decimals
        },
        {
          title: t('accountTasks.colPercent'),
          width: 10,
          format: 'percent',
          decimals: 2
        },
        {
          title: t('accountTasks.colBreakdown'),
          width: 46
        }
      ],
      rows: Array.from(
        {
          length: all.length
        },
        (_, i) => {
          const entry = all.entry(all.length - 1 - i)
          return [entry.at, entry.current, entry.limit, entry.delta, entry.percentUsed || 0, breakdownText(entry)]
        }
      )
    }
    exporting.value = true
    try {
      const res = await window.api.exportToXlsx(sheet, exportFilename())
      if (!res.success) return void message.error(res.error || t('accountTasks.exportFailed'))
      if (res.data?.saved)
        message.success(
          t('accountTasks.exportedRecords', {
            count: sheet.rows.length
          })
        )
    } finally {
      exporting.value = false
    }
  }
  return (
    <Modal
      className="usage-history-modal"
      open={open.value}
      width="900px"
      footer={null}
      centered
      title={
        <span className="title">
          <LineChartOutlined /> {t('accountTasks.usageHistoryTitle')}{' '}
          <Tag style={{ margin: '0' }}>{subjectInfo.value?.label}</Tag>
        </span>
      }
      styles={{
        body: {
          height: 'clamp(560px, calc(100dvh - 72px), 900px)',
          minHeight: '560px',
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
      <div className="toolbar">
        <div className="summary">
          {summary.value ? (
            <>
              <I18nT
                keypath="accountTasks.summaryCount"
                components={{ count: <strong>{summary.value.count}</strong> }}
              />
              <span className="muted">
                {t('accountTasks.summarySince', {
                  time: formatDateTime(summary.value.from)
                })}
              </span>
              <I18nT
                keypath="accountTasks.summaryConsumed"
                components={{
                  value: (
                    <strong
                      style={{
                        color: lineColor.value
                      }}
                    >
                      {formatCredits(summary.value.consumed, precision.value)}
                    </strong>
                  )
                }}
              />
              <span className="muted">
                {t('accountTasks.summaryLatest', {
                  value: formatCreditsPair(summary.value.current, summary.value.limit, precision.value)
                })}
              </span>
            </>
          ) : (
            <span className="muted">{t('accountTasks.historyEmptyHint')}</span>
          )}
        </div>
        <Space>
          <Tooltip title={t('accountTasks.exportExcelTooltip')}>
            <Button
              size="small"
              loading={exporting.value}
              disabled={!entries.value.length}
              icon={<UploadOutlined />}
              onClick={() => exportXlsx()}
            />
          </Tooltip>
          <Tooltip title={t('accountTasks.reloadLogs')}>
            <Button size="small" loading={loading.value} icon={<SyncOutlined />} onClick={() => load()} />
          </Tooltip>
          <Popconfirm
            title={t('accountTasks.clearHistoryConfirm', {
              noun: subjectInfo.value?.noun || t('accountTasks.nounSubject')
            })}
            okText={t('common.clear')}
            cancelText={t('common.cancel')}
            onConfirm={() => clearHistory()}
          >
            <Button size="small" danger disabled={!entries.value.length} icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      </div>
      <div ref={chartBox} className="chart-box">
        {entries.value.length ? (
          <svg
            viewBox={`0 0 ${chartWidth.value} ${CHART_HEIGHT}`}
            className="chart"
            style={{
              height: `${CHART_HEIGHT}px`
            }}
            onMouseMove={onMove}
            onMouseLeave={() => {
              hoverIndex.value = null
            }}
          >
            <defs>
              <linearGradient id="usage-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={lineColor.value} stopOpacity="0.28" />
                <stop offset="100%" stopColor={lineColor.value} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <g className="grid">
              {plot.value.yTicks.map((tick) => (
                <Fragment key={tick.y}>
                  <line x1={PAD.left} y1={tick.y} x2={PAD.left + plot.value.innerW} y2={tick.y} />
                  <text x={PAD.left - 8} y={tick.y + 3.5} textAnchor="end">
                    {tick.label}
                  </text>
                </Fragment>
              ))}
            </g>
            <g className="grid">
              {plot.value.xTicks.map((tick) => (
                <text key={tick.x} x={tick.x} y={CHART_HEIGHT - 8} textAnchor={tick.anchor}>
                  {tick.label}
                </text>
              ))}
            </g>
            <path d={plot.value.area} fill="url(#usage-area)" />
            <path
              d={plot.value.line}
              fill="none"
              stroke={lineColor.value}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {plot.value.points.length <= 60
              ? plot.value.points.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r="2.4" fill={lineColor.value} />
                ))
              : null}
            {hoverPoint ? (
              <g>
                <line
                  x1={hoverPoint.x}
                  y1={PAD.top}
                  x2={hoverPoint.x}
                  y2={PAD.top + plot.value.innerH}
                  className="kal-chart-cursor"
                />
                <circle
                  cx={hoverPoint.x}
                  cy={hoverPoint.y}
                  r="4"
                  fill="#fff"
                  stroke={lineColor.value}
                  strokeWidth="2"
                />
              </g>
            ) : null}
          </svg>
        ) : (
          <div className="chart-empty muted">
            <LineChartOutlined /> {t('accountTasks.chartEmpty')}
          </div>
        )}
        {hoverEntry.value ? (
          <div className="tooltip" style={tooltipStyle}>
            <div className="tooltip-time">{formatDateTime(hoverEntry.value.at)}</div>
            <I18nT
              keypath="accountTasks.tooltipUsed"
              tag="div"
              params={{
                limit: formatCredits(hoverEntry.value.limit, precision.value)
              }}
              components={{ current: <strong>{formatCredits(hoverEntry.value.current, precision.value)}</strong> }}
            />
            <I18nT
              keypath="accountTasks.tooltipDelta"
              tag="div"
              components={{
                value: (
                  <strong className={hoverEntry.value.delta > 0 ? 'up' : hoverEntry.value.delta < 0 ? 'down' : ''}>
                    {deltaText(hoverEntry.value.delta)}
                  </strong>
                )
              }}
            />
          </div>
        ) : null}
      </div>
      <div className="table-box scroll-table">
        <Table<UsageHistoryEntry>
          columns={columns}
          dataSource={rows.value}
          loading={loading.value}
          size="small"
          pagination={{
            pageSize,
            total: entries.value.length,
            current: page.value,
            onChange: changePage,
            size: 'small',
            showSizeChanger: false,
            hideOnSinglePage: true
          }}
          scroll={{
            x: 760,
            y: '100%'
          }}
        />
      </div>
    </Modal>
  )
})
