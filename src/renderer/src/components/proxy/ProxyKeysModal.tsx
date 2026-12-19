import {
  type TableColumnsType,
  message,
  Modal,
  Button,
  Tag,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  Table,
  Progress,
  Switch,
  Tooltip,
  Space,
  Tabs,
  Segmented,
  DatePicker
} from 'antd'
import { Fragment } from 'react'
import { useSnapshot, useCell, useDerived, useInitialLoad } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './ProxyKeysModal.css'
import dayjs, { type Dayjs } from 'dayjs'
import {
  ArrowLeftOutlined,
  CopyOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  KeyOutlined,
  LineChartOutlined,
  PlusOutlined,
  ReloadOutlined
} from '@ant-design/icons'
import { t } from '@/i18n'
import { compactTokens } from '@/utils/logTokens'
import { getProxyStore } from '@/stores/proxy'
import { useProxyKeyUsage } from '@/hooks/useProxyKeyUsage'
import { useChartFrame, useChartHover, valueTicks } from '@/hooks/useChartFrame'
import { chartPaths } from '@/utils/chart'
import { formatCredits, formatDateTime } from '@/utils/format'
import { confirmDanger, confirmDelete, copyText } from '@/utils/ui'
import type { ProxyApiKeyView, ProxyKeyStats, ProxyProtocol } from '@shared/types'
// 每日折线

type Metric = 'credits' | 'requests' | 'tokens'

type Props = {
  onClose: () => void
}

const PROTOCOL_LABEL: Record<ProxyProtocol, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  responses: 'Responses',
  gemini: 'Gemini'
}

const CHART_HEIGHT = 200

const PAD = {
  top: 14,
  right: 16,
  bottom: 26,
  left: 52
}

const LINE_COLOR = '#1677ff'

export default observer(function ProxyKeysModal(props: Props) {
  const proxyStore = getProxyStore()
  const keys = useSnapshot<ProxyApiKeyView[]>([])
  function replaceKeys(rows: ProxyApiKeyView[]): void {
    keys.value = rows
    proxyStore.extraKeyCount = rows.reduce((n, row) => n + Number(!row.isDefault), 0)
  }
  const loading = useCell(false)
  async function load(): Promise<void> {
    loading.value = true
    try {
      const res = await window.api.listProxyKeys()
      if (res.success && res.data) replaceKeys(res.data)
      else message.error(res.error || t('proxyUi.loadKeysFailed'))
    } finally {
      loading.value = false
    }
  }
  useInitialLoad(load)

  // 新建

  const newName = useCell('')
  /** InputNumber 清空时给 null；null 和 0 都代表不限 */
  const newLimit = useCell<number | null>(null)
  const creating = useCell(false)
  async function create(): Promise<void> {
    creating.value = true
    try {
      const res = await window.api.createProxyKey({
        name: newName.value.trim() || undefined,
        creditLimit: newLimit.value ?? 0
      })
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.addFailed'))
      newName.value = ''
      newLimit.value = null
      await load()
      // 新建的那条默认露出明文：用户刚建完大概率就要复制
      revealed.value = new Set([...revealed.value, res.data.id])
      message.success(
        t('proxyUi.keyAdded', {
          name: res.data.name
        })
      )
    } finally {
      creating.value = false
    }
  }

  // 列表

  /** 哪些行的明文是露出来的；默认全遮，截图不会一不小心带出去 */
  const revealed = useCell(new Set<string>())
  function toggleReveal(id: string): void {
    const next = new Set(revealed.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    revealed.value = next
  }
  function maskKey(key: string): string {
    return key.length <= 10 ? '••••••••' : `${key.slice(0, 6)}••••••••${key.slice(-4)}`
  }
  function limitText(key: ProxyApiKeyView): string {
    return key.creditLimit > 0 ? formatCredits(key.creditLimit, true) : t('proxyUi.unlimited')
  }

  /** 额度用了多少，进度条用；不限额度返回 null */
  function usedPercent(key: ProxyApiKeyView): number | null {
    if (key.creditLimit <= 0) return null
    return Math.min(100, (key.total.credits / key.creditLimit) * 100)
  }
  const columns: TableColumnsType<ProxyApiKeyView> = [
    {
      title: t('proxyUi.name'),
      key: 'name',
      width: 240,
      ellipsis: true,
      render: (_, record) => (
        <span className="name-cell">
          <span title={record.name} className="key-name">
            {record.name}
          </span>
          {record.isDefault ? (
            <Tag variant="filled" color="success" className="mini-tag">
              {t('proxyUi.inUse')}
            </Tag>
          ) : null}
        </span>
      )
    },
    {
      title: 'API Key',
      key: 'key',
      render: (_, record) => (
        <span
          className="key-cell"
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          <span className="mono key-text">{revealedIds.has(record.id) ? record.key : maskKey(record.key)}</span>
          <Button
            type="text"
            size="small"
            icon={revealedIds.has(record.id) ? <EyeInvisibleOutlined /> : <EyeOutlined />}
            onClick={() => {
              toggleReveal(record.id)
            }}
          />
          <Button
            type="text"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => {
              copyText(
                record.key,
                t('common.copiedLabel', {
                  label: 'API Key'
                })
              )
            }}
          />
        </span>
      )
    },
    {
      title: t('proxyUi.quota'),
      key: 'limit',
      width: 150,
      render: (_, record) => (
        <div className="limit-cell">
          <span className="num">
            {formatCredits(record.total.credits, true)} <span className="muted">/ {limitText(record)}</span>
          </span>
          {usedPercent(record) !== null ? (
            <Progress
              percent={usedPercent(record)!}
              showInfo={false}
              size="small"
              status={usedPercent(record)! >= 100 ? 'exception' : 'normal'}
            />
          ) : null}
        </div>
      )
    },
    {
      title: t('proxyUi.requests'),
      key: 'requests',
      width: 72,
      align: 'right',
      render: (_, record) => <span className="num">{record.total.requests}</span>
    },
    {
      title: t('proxyUi.enabledColumn'),
      key: 'enabled',
      width: 64,
      align: 'center',
      render: (_, record) => (
        <span
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          <Switch
            size="small"
            checked={record.enabled}
            disabled={record.isDefault}
            onChange={(enabled) => toggleEnabled(record, enabled)}
          />
        </span>
      )
    },
    {
      title: t('proxyUi.actions'),
      key: 'action',
      width: 230,
      align: 'center',
      render: (_, record) => (
        <span className="row-actions">
          <Button
            type="link"
            size="small"
            onClick={(event) => {
              event.stopPropagation()
              openDetail(record)
            }}
          >
            {t('proxyUi.stats')}
          </Button>
          <Button
            type="link"
            size="small"
            onClick={(event) => {
              event.stopPropagation()
              startEdit(record)
            }}
          >
            {t('common.edit')}
          </Button>
          <Tooltip
            title={record.isDefault ? t('proxyUi.keyInUseTip') : record.enabled ? '' : t('proxyUi.keyDisabledTip')}
          >
            <Button
              type="link"
              size="small"
              disabled={record.isDefault || !record.enabled}
              onClick={(event) => {
                event.stopPropagation()
                makeDefault(record)
              }}
            >
              {t('proxyUi.useThisKey')}
            </Button>
          </Tooltip>
          <Tooltip title={record.isDefault ? t('proxyUi.defaultKeyUndeletable') : ''}>
            <Button
              type="link"
              size="small"
              danger
              disabled={record.isDefault}
              onClick={(event) => {
                event.stopPropagation()
                remove(record)
              }}
            >
              {t('common.delete')}
            </Button>
          </Tooltip>
        </span>
      )
    }
  ]
  async function toggleEnabled(key: ProxyApiKeyView, enabled: boolean): Promise<void> {
    const res = await window.api.updateProxyKey(key.id, {
      enabled
    })
    if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.operationFailed'))
    replaceKeys(res.data)
  }

  /**
   * 使用该 Key：把它设为默认 Key（页面上显示、一键写入客户端的就是这一个）。
   * 两个 Key 互换位置，两串密钥都继续可用（原默认 Key 转成「原默认 Key」）。
   * 已经写入过客户端的配置里是旧的默认 Key，互换后它们会显示「未配置」，需要重新一键写入，
   * 这点和「重新生成」一样要先说清楚。
   */
  function makeDefault(key: ProxyApiKeyView): void {
    confirmDanger({
      title: t('proxyUi.useKeyConfirmTitle', {
        name: key.name
      }),
      content: t('proxyUi.useKeyConfirmContent'),
      okText: t('proxyUi.useThisKey'),
      zIndex: 1100,
      maskClosable: true,
      onOk: async () => {
        const res = await window.api.setDefaultProxyKey(key.id)
        if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.setDefaultFailed'))
        replaceKeys(res.data.keys)
        // 外面页面显示的默认 Key 与客户端接入状态都跟着变
        proxyStore.config = res.data.config
        proxyStore.status = res.data.status
        void proxyStore.loadClients()
        if (detailId.value === key.id) detailId.value = null
        message.success(
          t('proxyUi.switchedToKey', {
            name: key.name
          })
        )
      }
    })
  }
  function remove(key: ProxyApiKeyView): void {
    confirmDelete({
      title: t('proxyUi.deleteKeyTitle', {
        name: key.name
      }),
      content: t('proxyUi.deleteKeyContent'),
      // 从弹窗里发起，确认框得压在它上面
      zIndex: 1100,
      maskClosable: true,
      onOk: async () => {
        const res = await window.api.deleteProxyKey(key.id)
        if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.deleteFailed'))
        replaceKeys(res.data)
        if (detailId.value === key.id) detailId.value = null
        message.success(t('proxyUi.deleted'))
      }
    })
  }

  // 详情

  const detailId = useCell<string | null>(null)
  const detail = useDerived(() => keys.value.find((k) => k.id === detailId.value) ?? null)
  const { usage, usageLoading, loadUsage, recentPagination, recentRows, restart } = useProxyKeyUsage(
    detailId,
    (error) => message.error(error || t('proxyUi.operationFailed'))
  )
  function openDetail(record: ProxyApiKeyView): void {
    detailId.value = record.id
  }
  const total = useDerived<ProxyKeyStats>(
    () =>
      usage.value?.total ??
      detail.value?.total ?? {
        requests: 0,
        failed: 0,
        credits: 0,
        inputTokens: 0,
        outputTokens: 0
      }
  )
  const compact = (n: number) => compactTokens(n, 'proxyUi')

  // 编辑名称 / 额度
  // 列表的「编辑」与详情页的「编辑」共用这一个弹窗

  /** 正在编辑的 Key；null 表示弹窗关着 */
  const editTarget = useCell<ProxyApiKeyView | null>(null)
  const editName = useCell('')
  const editLimit = useCell<number | null>(null)
  const saving = useCell(false)
  function startEdit(key: ProxyApiKeyView | null | undefined = detail.value): void {
    if (!key) return
    editName.value = key.name
    // 0 表示不限，输入框里留空更直观
    editLimit.value = key.creditLimit || null
    editTarget.value = key
  }
  async function saveEdit(): Promise<void> {
    const target = editTarget.value
    if (!target) return
    if (!editName.value.trim()) return void message.warning(t('proxyUi.nameRequired'))
    saving.value = true
    try {
      const res = await window.api.updateProxyKey(target.id, {
        name: editName.value,
        creditLimit: editLimit.value ?? 0
      })
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.saveFailed'))
      replaceKeys(res.data)
      editTarget.value = null
      message.success(t('proxyUi.saved'))
    } finally {
      saving.value = false
    }
  }
  function resetUsage(): void {
    const target = detail.value
    if (!target) return
    confirmDanger({
      title: t('proxyUi.resetUsageConfirmTitle', {
        name: target.name
      }),
      content: t('proxyUi.resetUsageConfirmContent'),
      okText: t('common.clear'),
      zIndex: 1100,
      maskClosable: true,
      onOk: async () => {
        const res = await window.api.resetProxyKeyUsage(target.id)
        if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.clearFailed'))
        replaceKeys(res.data)
        if (detailId.value === target.id) await restart()
      }
    })
  }

  // 按模型

  const modelRows = useDerived(() =>
    Object.entries(usage.value?.byModel ?? {})
      .map(([model, stats]) => ({
        model,
        ...stats
      }))
      // 按积分排：最花钱的排最上面，这通常就是用户想看的
      .sort((a, b) => b.credits - a.credits || b.requests - a.requests)
  )
  const modelColumns: TableColumnsType<(typeof modelRows.value)[number]> = [
    {
      title: t('proxyUi.model'),
      dataIndex: 'model',
      key: 'model',
      ellipsis: true,
      render: (_, record) => <span className="mono">{record.model}</span>
    },
    {
      title: t('proxyUi.requests'),
      dataIndex: 'requests',
      key: 'requests',
      width: 80,
      align: 'right'
    },
    {
      title: t('common.failed'),
      dataIndex: 'failed',
      key: 'failed',
      width: 70,
      align: 'right'
    },
    {
      title: t('proxyUi.inputTokens'),
      key: 'inputTokens',
      width: 110,
      align: 'right',
      render: (_, record) => <span className="num">{compact(record.inputTokens)}</span>
    },
    {
      title: t('proxyUi.outputTokens'),
      key: 'outputTokens',
      width: 110,
      align: 'right',
      render: (_, record) => <span className="num">{compact(record.outputTokens)}</span>
    },
    {
      title: t('proxyUi.credits'),
      key: 'credits',
      width: 90,
      align: 'right',
      render: (_, record) => <span className="num">{formatCredits(record.credits, true)}</span>
    }
  ]

  // 明细

  const recentColumns: TableColumnsType<(typeof recentRows.value)[number]> = [
    {
      title: t('proxyUi.time'),
      key: 'at',
      width: 150,
      render: (_, record) => <span className="mono muted">{formatDateTime(record.at)}</span>
    },
    {
      title: t('proxyUi.model'),
      dataIndex: 'model',
      key: 'model',
      ellipsis: true,
      render: (_, record) => <span className="mono">{record.model}</span>
    },
    {
      title: t('proxyUi.protocol'),
      key: 'protocol',
      width: 96,
      render: (_, record) => <span className="muted">{PROTOCOL_LABEL[record.protocol as ProxyProtocol]}</span>
    },
    {
      title: t('common.status'),
      key: 'ok',
      width: 64,
      render: (_, record) => (
        <Tag variant="filled" color={record.ok ? 'success' : 'error'}>
          {record.ok ? t('common.success') : t('common.failed')}
        </Tag>
      )
    },
    {
      title: t('proxyUi.input'),
      key: 'inputTokens',
      width: 84,
      align: 'right',
      render: (_, record) => <span className="num">{compact(record.inputTokens)}</span>
    },
    {
      title: t('proxyUi.output'),
      key: 'outputTokens',
      width: 84,
      align: 'right',
      render: (_, record) => <span className="num">{compact(record.outputTokens)}</span>
    },
    {
      title: t('proxyUi.credits'),
      key: 'credits',
      width: 80,
      align: 'right',
      render: (_, record) => <span className="num">{formatCredits(record.credits, true)}</span>
    },
    {
      title: t('proxyUi.duration'),
      key: 'durationMs',
      width: 80,
      align: 'right',
      render: (_, record) => <span className="num muted">{(record.durationMs / 1000).toFixed(1)}s</span>
    }
  ]

  const metric = useCell<Metric>('credits')
  const metricOptions = useDerived<{ label: string; value: Metric }[]>(() => [
    {
      label: t('proxyUi.credits'),
      value: 'credits'
    },
    {
      label: t('proxyUi.requests'),
      value: 'requests'
    },
    {
      label: 'Tokens',
      value: 'tokens'
    }
  ])

  /** 最近 n 天（含今天） */
  function lastDays(n: number): [Dayjs, Dayjs] {
    const today = dayjs().startOf('day')
    return [today.subtract(n - 1, 'day'), today]
  }

  /** 默认看最近 7 天 */
  function defaultRange(): [Dayjs, Dayjs] {
    return lastDays(7)
  }

  /** 每日统计的日期范围，两端都含；清空后回到默认的最近 7 天 */
  const dayRange = useCell<[Dayjs, Dayjs]>(defaultRange)
  function onRangeChange(value: [Dayjs | null, Dayjs | null] | null): void {
    dayRange.value = value?.[0] && value[1] ? [value[0], value[1]] : defaultRange()
  }

  /** 不能选今天以后：未来没有用量，选了只会画出一截 0 */
  function disabledFuture(current: Dayjs): boolean {
    return current.isAfter(dayjs(), 'day')
  }
  const rangePresets = useDerived(() =>
    [7, 30, 90].map((n) => ({
      label: t('proxyUi.lastDays', {
        count: n
      }),
      value: lastDays(n)
    }))
  )
  function dayKey(at: number): string {
    const d = new Date(at)
    const pad = (n: number): string => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }

  /**
   * 按天连续补齐：没用的那天也要有一个 0 点，否则折线会把两次使用之间的空档连成一条斜线，
   * 看起来像那几天也在持续消耗。范围由日期选择器决定，两端都含。
   */
  const days = useDerived(() => {
    const byDay = usage.value?.byDay ?? {}
    if (!Object.keys(byDay).length) return []
    const [start, end] = dayRange.value
    const last = end.startOf('day').toDate()
    const out: {
      day: string
      stats: ProxyKeyStats
    }[] = []
    // 按日期对象步进而不是加 86400000：跨夏令时那天不是 24 小时
    for (const cursor = start.startOf('day').toDate(); cursor <= last; cursor.setDate(cursor.getDate() + 1)) {
      const key = dayKey(cursor.getTime())
      out.push({
        day: key,
        stats: byDay[key] ?? {
          requests: 0,
          failed: 0,
          credits: 0,
          inputTokens: 0,
          outputTokens: 0
        }
      })
    }
    return out
  })
  function metricValue(stats: ProxyKeyStats): number {
    if (metric.value === 'requests') return stats.requests
    if (metric.value === 'tokens') return stats.inputTokens + stats.outputTokens
    return stats.credits
  }
  function metricText(value: number): string {
    if (metric.value === 'credits') return formatCredits(value, true)
    if (metric.value === 'tokens') return compact(value)
    return String(Math.round(value))
  }
  const { chartBox, chartWidth } = useChartFrame(820)
  const plot = useDerived(() => {
    const list = days.value
    const innerW = Math.max(80, chartWidth.value - PAD.left - PAD.right)
    const innerH = CHART_HEIGHT - PAD.top - PAD.bottom
    if (!list.length)
      return {
        points: [],
        line: '',
        area: '',
        yTicks: [],
        xTicks: [],
        innerW,
        innerH
      }
    let max = 0
    for (const item of list) max = Math.max(max, metricValue(item.stats))
    const top = max > 0 ? max * 1.15 : 1
    const step = list.length > 1 ? innerW / (list.length - 1) : 0
    const every = Math.max(1, Math.ceil(list.length / 6))
    const xTicks: { x: number; label: string; anchor: 'start' | 'end' | 'middle' }[] = []
    const points = list.map(({ day, stats }, i) => {
      const value = metricValue(stats)
      const x = PAD.left + (list.length === 1 ? innerW / 2 : i * step)
      if (i % every === 0 || i === list.length - 1) {
        const anchor = list.length === 1 ? 'middle' : i === 0 ? 'start' : i === list.length - 1 ? 'end' : 'middle'
        xTicks.push({ x, label: day.slice(5), anchor })
      }
      return { x, y: PAD.top + innerH - (value / top) * innerH, day, stats, value }
    })
    const { line, area } = chartPaths(points, PAD.top + innerH)
    const yTicks = valueTicks(top, PAD, innerH, metricText)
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

  const tab = useCell<'daily' | 'model' | 'recent'>('daily')
  const selectedKey = detail.value
  const revealedIds = revealed.value
  return (
    <>
      <Modal
        className="proxy-keys-modal-content"
        open
        centered
        width="min(1160px, 94vw)"
        footer={null}
        wrapClassName="proxy-keys-modal"
        title={
          <span className="title">
            {selectedKey ? (
              <>
                <Button
                  type="text"
                  size="small"
                  icon={<ArrowLeftOutlined />}
                  onClick={() => {
                    detailId.value = null
                  }}
                />
                <KeyOutlined /> {selectedKey.name}{' '}
                {selectedKey.isDefault ? (
                  <Tag variant="filled" color="success">
                    {t('proxyUi.inUse')}
                  </Tag>
                ) : !selectedKey.enabled ? (
                  <Tag variant="filled">{t('proxyUi.disabledTag')}</Tag>
                ) : null}
              </>
            ) : (
              <>
                <KeyOutlined /> {t('proxyUi.keysTitle')}
              </>
            )}
          </span>
        }
        mask={{ closable: true }}
        onCancel={() => {
          props.onClose()
        }}
      >
        <div className="modal-body">
          {!selectedKey ? (
            <>
              <Form layout="vertical" className="create-form">
                <Row gutter={12} align="bottom">
                  <Col span={11}>
                    <Form.Item label={t('proxyUi.name')}>
                      <Input
                        value={newName.value}
                        placeholder={t('proxyUi.newNamePlaceholder')}
                        maxLength={40}
                        allowClear
                        onPressEnter={create}
                        onChange={(event) => {
                          newName.value = event.target.value
                        }}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={7}>
                    <Form.Item label={t('proxyUi.creditLimit')}>
                      <InputNumber
                        value={newLimit.value}
                        min={0}
                        step={10}
                        precision={2}
                        placeholder={t('proxyUi.creditLimitPlaceholder')}
                        style={{ width: '100%' }}
                        onChange={(event) => {
                          newLimit.value = event
                        }}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label=" ">
                      <Button
                        type="primary"
                        block
                        loading={creating.value}
                        icon={<PlusOutlined />}
                        onClick={() => create()}
                      >
                        {t('proxyUi.addKey')}
                      </Button>
                    </Form.Item>
                  </Col>
                </Row>
              </Form>
              <div className="list-head">
                <span className="list-title">
                  {t('proxyUi.allKeys', {
                    count: keys.value.length
                  })}
                </span>
                <Button
                  type="text"
                  size="small"
                  loading={loading.value}
                  icon={<ReloadOutlined />}
                  onClick={() => load()}
                >
                  {t('common.refresh')}
                </Button>
              </div>
              <div className="table-area">
                <Table<ProxyApiKeyView>
                  columns={columns}
                  dataSource={keys.value}
                  rowKey="id"
                  size="small"
                  loading={loading.value}
                  pagination={false}
                  locale={{ emptyText: <span className="muted">{t('proxyUi.noKeys')}</span> }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="detail-top">
                <div className="key-cell">
                  <span className="mono key-text">
                    {revealedIds.has(selectedKey.id) ? selectedKey.key : maskKey(selectedKey.key)}
                  </span>
                  <Button
                    type="text"
                    size="small"
                    icon={revealedIds.has(selectedKey.id) ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    onClick={() => {
                      toggleReveal(selectedKey.id)
                    }}
                  />
                  <Button
                    type="text"
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={() => {
                      copyText(
                        selectedKey.key,
                        t('common.copiedLabel', {
                          label: 'API Key'
                        })
                      )
                    }}
                  />
                </div>
                <Space>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      startEdit(selectedKey)
                    }}
                  >
                    {t('common.edit')}
                  </Button>
                  <Button
                    size="small"
                    loading={usageLoading.value}
                    icon={<ReloadOutlined />}
                    onClick={() => loadUsage()}
                  />
                  <Button size="small" danger disabled={!total.value.requests} onClick={() => resetUsage()}>
                    {t('proxyUi.resetUsage')}
                  </Button>
                </Space>
              </div>
              <div className="stat-cards">
                <div className="stat-card">
                  <span className="muted">{t('proxyUi.totalRequests')}</span>
                  <strong className="num">{total.value.requests}</strong>
                  {total.value.failed ? (
                    <span className="muted sub bad">
                      {t('proxyUi.failedCount', {
                        count: total.value.failed
                      })}
                    </span>
                  ) : null}
                </div>
                <div className="stat-card">
                  <span className="muted">{t('proxyUi.totalCredits')}</span>
                  <strong className="num">{formatCredits(total.value.credits, true)}</strong>
                  <span className="muted sub">
                    {t('proxyUi.quotaValue', {
                      value: limitText(selectedKey)
                    })}
                  </span>
                </div>
                <div className="stat-card">
                  <span className="muted">{t('proxyUi.inputTokens')}</span>
                  <strong className="num">{compact(total.value.inputTokens)}</strong>
                </div>
                <div className="stat-card">
                  <span className="muted">{t('proxyUi.outputTokens')}</span>
                  <strong className="num">{compact(total.value.outputTokens)}</strong>
                </div>
              </div>
              <Tabs
                activeKey={tab.value}
                size="small"
                className="detail-tabs"
                onChange={(event) => {
                  if (event === 'daily' || event === 'model' || event === 'recent') tab.value = event
                }}
                items={[
                  {
                    key: 'daily',
                    label: t('proxyUi.dailyStats'),
                    children: (
                      <>
                        <div className="chart-head">
                          <Segmented
                            value={metric.value}
                            options={metricOptions.value}
                            onChange={(event) => {
                              metric.value = event
                            }}
                          />
                          <DatePicker.RangePicker
                            value={dayRange.value}
                            allowClear={false}
                            disabledDate={disabledFuture}
                            presets={rangePresets.value}
                            className="range-picker"
                            onChange={onRangeChange}
                          />
                        </div>
                        <div ref={chartBox} className="chart-box">
                          {days.value.length ? (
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
                                <linearGradient id="key-area" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={LINE_COLOR} stopOpacity="0.26" />
                                  <stop offset="100%" stopColor={LINE_COLOR} stopOpacity="0.02" />
                                </linearGradient>
                              </defs>
                              <g className="grid">
                                {plot.value.yTicks.map((tick, i) => (
                                  <Fragment key={`y${i}`}>
                                    <line
                                      x1={PAD.left}
                                      y1={tick.y}
                                      x2={PAD.left + plot.value.innerW}
                                      y2={tick.y}
                                    />
                                    <text x={PAD.left - 8} y={tick.y + 3.5} textAnchor="end">
                                      {tick.label}
                                    </text>
                                  </Fragment>
                                ))}
                                {plot.value.xTicks.map((tick) => (
                                  <text
                                    key={`x${tick.x}`}
                                    x={tick.x}
                                    y={CHART_HEIGHT - 8}
                                    textAnchor={tick.anchor}
                                  >
                                    {tick.label}
                                  </text>
                                ))}
                              </g>
                              <path d={plot.value.area} fill="url(#key-area)" />
                              <path d={plot.value.line} fill="none" stroke={LINE_COLOR} strokeWidth="1.8" />
                              {plot.value.points.map((p, i) => (
                                <circle key={i} cx={p.x} cy={p.y} r="2.4" fill={LINE_COLOR} />
                              ))}
                              {hoverPoint ? (
                                <g>
                                  <line
                                    x1={hoverPoint.x}
                                    y1={PAD.top}
                                    x2={hoverPoint.x}
                                    y2={PAD.top + plot.value.innerH}
                                    className="hover-line"
                                  />
                                  <circle
                                    cx={hoverPoint.x}
                                    cy={hoverPoint.y}
                                    r="4"
                                    fill="#fff"
                                    stroke={LINE_COLOR}
                                    strokeWidth="2"
                                  />
                                </g>
                              ) : null}
                            </svg>
                          ) : (
                            <div className="chart-empty muted">
                              <LineChartOutlined /> {t('proxyUi.noUsage')}
                            </div>
                          )}
                          {hoverPoint ? (
                            <div className="tooltip" style={tooltipStyle}>
                              <div className="tooltip-time">{hoverPoint.day}</div>
                              <I18nT
                                keypath="proxyUi.tooltipRequests"
                                tag="div"
                                components={{ value: <strong>{hoverPoint.stats.requests}</strong> }}
                              />
                              <I18nT
                                keypath="proxyUi.tooltipCredits"
                                tag="div"
                                components={{
                                  value: <strong>{formatCredits(hoverPoint.stats.credits, true)}</strong>
                                }}
                              />
                              <div>
                                {t('proxyUi.tooltipTokens', {
                                  input: compact(hoverPoint.stats.inputTokens),
                                  output: compact(hoverPoint.stats.outputTokens)
                                })}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </>
                    )
                  },
                  {
                    key: 'model',
                    label: t('proxyUi.byModel'),
                    children: (
                      <>
                        <div data-box="model" className="fill-box scroll-table">
                          <Table
                            columns={modelColumns}
                            dataSource={modelRows.value}
                            rowKey="model"
                            size="small"
                            pagination={false}
                            scroll={{
                              y: '100%'
                            }}
                            loading={usageLoading.value}
                            locale={{ emptyText: <span className="muted">{t('proxyUi.noUsage')}</span> }}
                          />
                        </div>
                      </>
                    )
                  },
                  {
                    key: 'recent',
                    label: t('proxyUi.usageHistory', {
                      count: recentPagination.value.total
                    }),
                    children: (
                      <>
                        <div data-box="recent" className="fill-box scroll-table">
                          <Table
                            columns={recentColumns}
                            dataSource={recentRows.value}
                            rowKey="rowKey"
                            size="small"
                            pagination={recentPagination.value}
                            scroll={{
                              y: '100%'
                            }}
                            loading={usageLoading.value}
                            locale={{ emptyText: <span className="muted">{t('proxyUi.noUsage')}</span> }}
                          />
                        </div>
                      </>
                    )
                  }
                ]}
              />
            </>
          )}
        </div>
      </Modal>
      <Modal
        className="proxy-keys-modal-content"
        open={!!editTarget.value}
        centered
        width={420}
        zIndex={1100}
        title={
          editTarget.value
            ? t('proxyUi.editKeyTitle', {
                name: editTarget.value.name
              })
            : ''
        }
        okText={t('common.save')}
        confirmLoading={saving.value}
        mask={{ closable: true }}
        onOk={() => saveEdit()}
        onCancel={() => {
          editTarget.value = null
        }}
      >
        <Form layout="vertical">
          <Form.Item label={t('proxyUi.name')} required>
            <Input
              value={editName.value}
              maxLength={40}
              placeholder={t('proxyUi.editNamePlaceholder')}
              onPressEnter={saveEdit}
              onChange={(event) => {
                editName.value = event.target.value
              }}
            />
          </Form.Item>
          <Form.Item label={t('proxyUi.creditLimit')} extra={t('proxyUi.creditLimitExtra')}>
            <InputNumber
              value={editLimit.value}
              min={0}
              step={10}
              precision={2}
              placeholder={t('proxyUi.creditLimitPlaceholder')}
              style={{ width: '100%' }}
              onChange={(event) => {
                editLimit.value = event
              }}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
})
