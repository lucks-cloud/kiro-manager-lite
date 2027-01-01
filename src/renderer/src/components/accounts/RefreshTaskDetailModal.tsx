import {
  type TableColumnsType,
  message,
  Modal,
  Space,
  Input,
  Radio,
  Tag,
  Tooltip,
  Button,
  Table,
  Spin
} from 'antd'
import { useLayoutEffect, useCallback } from 'react'
import { compareShallow, reaction } from 'mobx'
import { useDerived, useCell } from '@/state/hooks'
import { Observer, observer } from 'mobx-react-lite'
import './refreshTaskTable.css'
import { DownloadOutlined, ProfileOutlined } from '@ant-design/icons'
import { DETAIL_PAGE_SIZE, kindSteps, getRefreshLogStore } from '@/stores/refreshLog'
import { getPrivacy } from '@/utils/privacy'
import { formatDateTime } from '@/utils/format'
import { displayEmail, displayKey } from '@/utils/display'
import { exportStamp } from '@/utils/transfer'
import { t } from '@/i18n'
import {
  REFRESH_KIND_TEXT,
  REFRESH_STATUS_META,
  REFRESH_TABLE_BODY_STYLE
} from '@/components/accounts/refreshTaskMeta'
import type { RefreshStepResult, RefreshTaskItem, XlsxSheet } from '@shared/types'
type Row = RefreshTaskItem & {
  rowId: string
}

/**
 * 完整报错的浮层：限宽限高，内容过长时在浮层里滚动。
 * antd 的 tooltip 外层自带 max-width: 250px，只放宽内层不生效，外层要一起放开。
 */
const ERROR_TOOLTIP_OUTER_STYLE = {
  maxWidth: 'min(640px, calc(100vw - 48px))'
} as const

const ERROR_TOOLTIP_STYLE = {
  maxWidth: 'min(640px, calc(100vw - 48px))',
  maxHeight: '360px',
  overflow: 'auto'
} as const

export default observer(function RefreshTaskDetailModal() {
  const logStore = getRefreshLogStore()
  const { maskAccount, maskKey } = getPrivacy()

  /** 账号刷新按账号邮箱打码；API Key 刷新的标签可能是邮箱，也可能是 Key 本身 */
  function displayLabel(label: string): string {
    if (detail.value?.kind !== 'apikey') return displayEmail(label, maskAccount('email'))
    if (label.includes('@')) return displayEmail(label, maskKey('email'))
    return displayKey(label, maskKey('apiKey'))
  }

  /** 进行中的任务会实时追加结果。历史摘要不参与展示或导出。 */
  const detail = useDerived(() => logStore.detail)
  const steps = useDerived(() =>
    detail.value
      ? kindSteps(detail.value.kind)
      : {
          key: true,
          usage: true
        }
  )
  const search = useCell('')
  const resultFilter = useCell<'all' | 'ok' | 'fail'>('all')
  const keyword = useDerived(() => search.value.trim().toLowerCase())
  const localPage = useCell(1)
  const remote = useDerived(() => detail.value?.detailPage)

  // 历史分页只保留本次结果，换任务或重试时不沿用上一次的筛选。
  useLayoutEffect(
    () =>
      reaction(
        () => detail.value,
        (log) => {
          if (log) return
          search.value = ''
          resultFilter.value = 'all'
          localPage.value = 1
        }
      ),
    [detail, search, resultFilter, localPage]
  )
  const changePage = useCallback(
    (page: number): void => {
      if (remote.value) {
        void logStore.loadDetailPage({
          page,
          filter: resultFilter.value,
          keyword: keyword.value
        })
      } else {
        localPage.value = page
      }
    },
    [remote, logStore, resultFilter, keyword, localPage]
  )
  // 筛选变化要在本轮事件中使旧分页请求失效，避免晚回的结果覆盖当前筛选。
  useLayoutEffect(
    () =>
      reaction(
        () => [keyword.value, resultFilter.value],
        () => changePage(1),
        { equals: compareShallow }
      ),
    [keyword, resultFilter, changePage]
  )

  // 进行中的任务或不支持分页的主进程使用本地筛选。无筛选时按倒序下标寻址。
  const localMatches = useDerived(() => {
    const log = detail.value
    const filter = resultFilter.value
    const needle = keyword.value
    if (!log || remote.value || (filter === 'all' && !needle)) return null
    const indices: number[] = []
    for (let i = log.items.length - 1; i >= 0; i--) {
      const item = log.items[i]
      if (!item) continue
      if ((filter === 'ok' && !item.ok) || (filter === 'fail' && item.ok)) continue
      if (!needle || item.email.toLowerCase().includes(needle)) indices.push(i)
    }
    return indices
  })
  const total = useDerived(() => remote.value?.total ?? detail.value?.items.length ?? 0)
  const okCount = useDerived(() => {
    const log = detail.value
    if (!log) return 0
    if (log.detailPage) return log.detailPage.okCount
    if (log.status === 'running') return log.success
    return log.items.reduce((count, row) => count + Number(row.ok), 0)
  })
  const matched = useDerived(() => remote.value?.matched ?? localMatches.value?.length ?? total.value)
  const currentPage = useDerived(
    () => remote.value?.page ?? Math.min(localPage.value, Math.max(1, Math.ceil(matched.value / DETAIL_PAGE_SIZE)))
  )
  function localIndex(position: number): number {
    return localMatches.value?.[position] ?? total.value - 1 - position
  }
  const rows = useDerived<Row[]>(() => {
    const log = detail.value
    if (!log) return []
    if (log.detailPage) {
      const { indices } = log.detailPage
      return log.items.map((item, i) => ({
        ...item,
        rowId: String(indices[i])
      }))
    }
    const start = (currentPage.value - 1) * DETAIL_PAGE_SIZE
    const end = Math.min(matched.value, start + DETAIL_PAGE_SIZE)
    const page: Row[] = []
    for (let i = start; i < end; i++) {
      const index = localIndex(i)
      const item = log.items[index]
      if (item) page.push({ ...item, rowId: String(index) })
    }
    return page
  })
  const columns: TableColumnsType<Row> = [
    {
      title: t('accountTasks.time'),
      key: 'at',
      width: 170,
      render: (_, record) => formatDateTime(record.at)
    },
    {
      title: detail.value?.kind === 'apikey' ? t('accountTasks.colEmailOrApiKey') : t('common.email'),
      key: 'email',
      width: 260,
      ellipsis: true,
      render: (_, record) => <Observer>{() => <>{displayLabel(record.email)}</>}</Observer>
    },
    ...(steps.value.key
      ? [
          {
            title: t('accountTasks.keyStep'),
            key: 'keyStep',
            render: (_: unknown, record: Row) => renderStep(record, 'keyStep')
          }
        ]
      : []),
    ...(steps.value.usage
      ? [
          {
            title: t('accountTasks.usageStep'),
            key: 'usageStep',
            render: (_: unknown, record: Row) => renderStep(record, 'usageStep')
          }
        ]
      : [])
  ]
  const title = useDerived(() => {
    const log = detail.value
    if (!log) return ''
    const trigger = log.trigger === 'auto' ? t('accountTasks.triggerAuto') : t('accountTasks.triggerManual')
    return `${REFRESH_KIND_TEXT[log.kind]} · ${trigger} · ${formatDateTime(log.startedAt)}`
  })

  function renderStep(row: Row, columnKey: 'keyStep' | 'usageStep') {
    const step = columnKey === 'keyStep' ? row.key : row.usage
    if (!step) return <span className="muted">-</span>
    if (step.ok) return <span className="ok">{t('common.success')}</span>
    const error = step.error || t('common.failed')
    return (
      <Tooltip
        trigger="click"
        placement="topLeft"
        styles={{ root: ERROR_TOOLTIP_OUTER_STYLE, container: ERROR_TOOLTIP_STYLE }}
        title={<div className="error-full">{error}</div>}
      >
        <span title={t('accountTasks.clickToViewFull')} className="fail error-text clamp-2">
          {error}
        </span>
      </Tooltip>
    )
  }
  const exporting = useCell(false)
  function stepText(step?: RefreshStepResult): string {
    if (!step) return '-'
    return step.ok ? t('common.success') : t('common.failed')
  }

  /** 导出当前筛选结果；邮箱按原文导出，不受隐私打码影响 */
  async function exportRows(): Promise<void> {
    const log = detail.value
    const count = matched.value
    if (!log || !count || exporting.value || logStore.detailLoading) return
    const sheet: XlsxSheet = {
      name: t('accountTasks.refreshResultTitle'),
      columns: [
        {
          title: t('accountTasks.time'),
          width: 21,
          format: 'datetime'
        },
        {
          title: t('common.email'),
          width: 36
        },
        ...(steps.value.key
          ? [
              {
                title: t('accountTasks.keyStep'),
                width: 10
              },
              {
                title: t('accountTasks.keyStepFailReason'),
                width: 60
              }
            ]
          : []),
        ...(steps.value.usage
          ? [
              {
                title: t('accountTasks.usageStep'),
                width: 12
              },
              {
                title: t('accountTasks.usageStepFailReason'),
                width: 60
              }
            ]
          : [])
      ],
      rows: []
    }
    if (log.detailPage) {
      sheet.refresh = {
        id: log.id,
        version: log.detailPage.version,
        matched: count,
        filter: resultFilter.value,
        keyword: keyword.value,
        successLabel: t('common.success'),
        failedLabel: t('common.failed')
      }
    } else {
      for (let i = 0; i < count; i++) {
        const row = log.items[localIndex(i)]
        if (!row) continue
        sheet.rows.push([
          row.at,
          row.email,
          ...(steps.value.key ? [stepText(row.key), row.key?.error ?? ''] : []),
          ...(steps.value.usage ? [stepText(row.usage), row.usage?.error ?? ''] : [])
        ])
      }
    }
    exporting.value = true
    try {
      const res = await window.api.exportToXlsx(
        sheet,
        `kiro-refresh-${log.kind}-${exportStamp(new Date(log.startedAt))}.xlsx`
      )
      if (!res.success) return void message.error(res.error || t('accountTasks.exportFailed'))
      if (res.data?.saved)
        message.success(
          t('accountTasks.exportedResults', {
            count
          })
        )
    } finally {
      exporting.value = false
    }
  }
  return (
    <Modal
      className="refresh-task-detail-modal"
      open={!!logStore.detailId}
      width="min(1200px, calc(100vw - 64px))"
      footer={null}
      centered
      zIndex={1010}
      title={
        <span className="title">
          <ProfileOutlined /> {t('accountTasks.refreshResultTitle')}{' '}
          <span className="muted subtitle">{title.value}</span>
        </span>
      }
      styles={{ body: REFRESH_TABLE_BODY_STYLE }}
      onCancel={() => {
        logStore.closeDetail()
      }}
    >
      {detail.value ? (
        <>
          <div className="toolbar">
            <Space wrap>
              <Input.Search
                value={search.value}
                placeholder={t('accountTasks.searchEmail')}
                allowClear
                size="middle"
                style={{ width: '240px' }}
                onChange={(event) => {
                  search.value = event.target.value
                }}
              />
              <Radio.Group
                value={resultFilter.value}
                size="middle"
                buttonStyle="solid"
                onChange={(event) => {
                  resultFilter.value = event.target.value
                }}
              >
                <Radio.Button value="all">
                  {t('common.all')} {total.value}
                </Radio.Button>
                <Radio.Button value="ok">
                  {t('common.success')} {okCount.value}
                </Radio.Button>
                <Radio.Button value="fail">
                  {t('common.failed')} {total.value - okCount.value}
                </Radio.Button>
              </Radio.Group>
              <Tag color={REFRESH_STATUS_META[detail.value.status].color} variant="filled">
                {REFRESH_STATUS_META[detail.value.status].text}
              </Tag>
              <span className="muted">
                {t('accountTasks.plannedCount', {
                  count: detail.value.total
                })}
                {detail.value.skipped ? t('accounts.batchSkippedSuffix', { count: detail.value.skipped }) : null}
              </span>
            </Space>
            <Tooltip title={t('accountTasks.exportFilteredTooltip')}>
              <Button
                size="middle"
                loading={exporting.value}
                disabled={!matched.value || logStore.detailLoading}
                icon={<DownloadOutlined />}
                onClick={() => exportRows()}
              >
                {t('common.export')}
              </Button>
            </Tooltip>
          </div>
          <div className="table-box scroll-table">
            <Table
              columns={columns}
              dataSource={rows.value}
              loading={logStore.detailLoading}
              rowKey="rowId"
              size="middle"
              pagination={{
                current: currentPage.value,
                total: matched.value,
                pageSize: DETAIL_PAGE_SIZE,
                size: 'small',
                showSizeChanger: false,
                hideOnSinglePage: true,
                onChange: changePage
              }}
              scroll={{
                x: 900,
                y: '100%'
              }}
            />
          </div>
        </>
      ) : logStore.detailError ? (
        <div role="alert">
          {t('logs.loadFailed')}{' '}
          <Button
            type="link"
            onClick={() => {
              logStore.detailId && logStore.openDetail(logStore.detailId)
            }}
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : (
        <Space role="status">
          <Spin />
          {t('common.loading')}
        </Space>
      )}
    </Modal>
  )
})
