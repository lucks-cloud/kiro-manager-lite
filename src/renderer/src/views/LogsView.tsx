import { message, Input, Select, Tooltip, Button } from 'antd'
import { useRef, useCallback, useEffectEvent } from 'react'
import { useDerived, useCell, useSnapshot, useChanges, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './LogsView.css'
import { uiVisible, visibleSubscription } from '@/utils/visibleInterval'
import {
  ClearOutlined,
  DownloadOutlined,
  FolderOpenOutlined,
  SearchOutlined,
  SyncOutlined,
  VerticalAlignBottomOutlined
} from '@ant-design/icons'
import VirtualList from '@/components/common/VirtualList'
import { formatLogTime } from '@/utils/format'
import { exportStamp } from '@/utils/transfer'
import { toPlain } from '@/utils/ipc'
import { bodyPopupContainer, confirmDanger } from '@/utils/ui'
import { LOG_LEVELS, type LogEntry, type LogLevel, type LogQuery, type LogQueryResult } from '@shared/types'
import { t } from '@/i18n'

const logId = (entry: LogEntry): number => entry.id

function renderLog({ item }: { item: LogEntry }) {
  const { color } = LEVEL_META[item.level]
  return (
    <>
      <span className="log-dot" style={{ background: color }} />
      <span className="log-time mono">{formatLogTime(item.at)}</span>
      <span title={item.category} className="log-category">{item.category}</span>
      <span className="log-message mono" style={{ color }}>{item.message}</span>
    </>
  )
}

/**
 * 单行日志的高度估算值（padding 3 + line-height 16 + padding 3）。
 * 虚拟列表开了动态行高，实际高度会在渲染后实测校正，这里只影响首帧与未测量行。
 */
const ROW_HEIGHT = 22

/** 新日志到达后的重查节流：高频写入时不必每条都刷界面 */
const REFRESH_THROTTLE_MS = 700

const LIMITS = [500, 1000, 5000, 20000]

const LEVEL_META: Record<
  LogLevel,
  {
    text: string
    color: string
  }
> = {
  debug: {
    text: 'DEBUG',
    color: '#8c8c8c'
  },
  info: {
    text: 'INFO',
    color: '#1677ff'
  },
  warn: {
    text: 'WARN',
    color: '#faad14'
  },
  error: {
    text: 'ERROR',
    color: '#ff4d4f'
  }
}

/**
 * 用户是否已经向上翻离了底部。
 *
 * 阈值取一屏的一小段（80px，约 3~4 行）：手指轻微抖动或行高实测导致的
 * 几像素误差不该被判成「离开底部」，否则跟随会时开时关。
 */
const AWAY_THRESHOLD_PX = 80

export default observer(function LogsView() {
  const timeRanges = useDerived(() => [
    {
      value: 0,
      label: t('logs.rangeAll')
    },
    {
      value: 5 * 60_000,
      label: t('logs.rangeLast5Minutes')
    },
    {
      value: 60 * 60_000,
      label: t('logs.rangeLastHour')
    },
    {
      value: 6 * 60 * 60_000,
      label: t('logs.rangeLast6Hours')
    },
    {
      value: 24 * 60 * 60_000,
      label: t('logs.rangeLast24Hours')
    }
  ])

  const keyword = useCell('')
  const levels = useSnapshot<LogLevel[]>([])
  const category = useCell<string | undefined>(undefined)
  const range = useCell(0)
  const limit = useCell(1000)
  const autoFollow = useCell(true)

  // 每次查询整体替换、从不就地修改；上千条日志不必逐条建响应式代理
  const entries = useSnapshot<LogEntry[]>([])
  const matched = useCell(0)
  const total = useCell(0)
  const counts = useCell<Record<LogLevel, number>>({
    debug: 0,
    info: 0,
    warn: 0,
    error: 0
  })
  const categories = useSnapshot<string[]>([])
  const loading = useCell(false)
  const listRef = useRef<{
    scrollToBottom: (smooth?: boolean) => void
  } | null>(null)

  const distanceToBottom = useCell(0)
  const awayFromBottom = useDerived(() => distanceToBottom.value > AWAY_THRESHOLD_PX)
  const onScrollState = useCallback(
    (state: { distanceToBottom: number }) => {
      distanceToBottom.value = state.distanceToBottom
    },
    [distanceToBottom]
  )

  /** 回到底部：平滑滚动，滚完自然重新进入跟随状态 */
  function backToBottom(): void {
    listRef.current?.scrollToBottom(true)
  }
  const followTip = useDerived(() => {
    if (!autoFollow.value) return t('logs.followOff')
    return awayFromBottom.value ? t('logs.followPaused') : t('logs.followOn')
  })

  /** 手动开启跟随时顺带回到底部，否则开了却还停在上面会让人困惑 */
  function toggleFollow(): void {
    autoFollow.value = !autoFollow.value
    if (autoFollow.value) backToBottom()
  }
  const categoryOptions = useDerived(() => [
    {
      value: '',
      label: t('logs.allCategories')
    },
    ...categories.value.map((c) => ({
      value: c,
      label: c
    }))
  ])

  /**
   * 当前筛选条件，查询与导出共用。
   * 必须经 toPlain 剥掉响应式代理：levels 是可观察数组，直接经 IPC 传会报
   * "An object could not be cloned"。
   */
  function buildQuery(overrides: Partial<LogQuery> = {}): LogQuery {
    return toPlain({
      keyword: keyword.value.trim() || undefined,
      levels: levels.value.length ? levels.value : undefined,
      category: category.value || undefined,
      since: range.value ? Date.now() - range.value : undefined,
      limit: limit.value,
      ...overrides
    })
  }

  /** 先丢弃缓冲区已移除的行和超过显示上限的行，保留未变化的记录。 */
  function mergeEntries(previous: LogEntry[], data: LogQueryResult, max: number, since?: number): LogEntry[] {
    const added = data.entries
    if (data.afterId === undefined) return added
    if (added.length >= max) return added.length === max ? added : added.slice(-max)
    let start = Math.max(0, previous.length + added.length - max)
    // 非顺序数据由主进程返回完整快照，增量响应只需裁剪过期前缀。
    while (start < previous.length) {
      const row = previous[start]
      if (row && (data.firstId === undefined || row.id >= data.firstId) &&
          (since === undefined || row.at >= since)) break
      start++
    }
    if (!start) return added.length ? previous.concat(added) : previous
    if (start === previous.length) return added
    if (!added.length) return previous.slice(start)
    const next = new Array<LogEntry>(previous.length - start + added.length)
    let index = 0
    for (let i = start; i < previous.length; i++) next[index++] = previous[i]!
    for (const row of added) next[index++] = row
    return next
  }
  const revision = useRef(0)
  const cursor = useRef<
    | {
        filter: string
        id: number
        since?: number
      }
    | undefined
  >(undefined)
  async function refresh(keepPosition = false): Promise<void> {
    const current = ++revision.current
    const query = buildQuery()
    // 比较用户选择的时长。窗口向前移动时附上上次成功的时间下界，时钟回拨则重取。
    const { since, ...criteria } = query
    const filter = JSON.stringify([range.value, criteria])
    if (
      keepPosition &&
      cursor.current &&
      filter === cursor.current.filter &&
      (since === undefined || (cursor.current.since !== undefined && since >= cursor.current.since))
    ) {
      query.afterId = cursor.current.id
      if (since !== undefined) query.previousSince = cursor.current.since
    } else cursor.current = undefined
    loading.value = true
    try {
      const res = await window.api.queryLogs(query)
      if (current !== revision.current) return
      const data = res.data
      if (!res.success || !data) return void message.error(res.error || t('logs.loadFailed'))
      if (data.afterId !== undefined && data.afterId !== query.afterId) {
        cursor.current = undefined
        if (query.afterId !== undefined) return await refresh(keepPosition)
        return void message.error(t('logs.loadFailed'))
      }
      entries.value = mergeEntries(entries.value, data, limit.value, since)
      const id = data.cursor
      cursor.current =
        id !== undefined && Number.isSafeInteger(id) && id > 0
          ? {
              filter,
              id,
              since
            }
          : undefined
      matched.value = data.matched
      total.value = data.total
      counts.value = data.counts
      categories.value = data.categories
      /* 仅在视图贴底时跟随新增日志，避免打断向上查阅。 */
      if (!keepPosition || (autoFollow.value && !awayFromBottom.value)) {
        await Promise.resolve()
        if (current === revision.current) listRef.current?.scrollToBottom()
      }
    } finally {
      if (current === revision.current) loading.value = false
    }
  }

  /** 切换级别徽章：点中的再点一次取消 */
  function toggleLevel(level: LogLevel): void {
    levels.value = levels.value.includes(level)
      ? levels.value.filter((l) => l !== level)
      : [...levels.value, level]
  }
  function clearLevels(): void {
    levels.value = []
  }
  async function download(): Promise<void> {
    const filename = `kiro-logs-${exportStamp()}.log`
    const res = await window.api.exportLogs(
      buildQuery({
        limit: undefined
      }),
      filename
    )
    if (!res.success || !res.data) return void message.error(res.error || t('logs.exportFailed'))
    if (res.data.saved !== undefined) {
      if (res.data.empty) message.info(t('logs.exportEmpty'))
      else if (res.data.saved) message.success(t('logs.exported'))
      return
    }
    if (!res.data.content) return void message.info(t('logs.exportEmpty'))
    const saved = await window.api.exportToFile(res.data.content, filename)
    if (!saved.success) return void message.error(saved.error || t('logs.saveFailed'))
    if (saved.data?.saved) message.success(t('logs.exported'))
  }

  function openLogDir(): void {
    void window.api.showPath('logs')
  }
  function clearAll(): void {
    confirmDanger({
      title: t('logs.clearTitle'),
      content: t('logs.clearContent'),
      okText: t('common.clear'),
      onOk: async () => {
        const res = await window.api.clearLogs()
        if (!res.success) return void message.error(res.error || t('logs.clearFailed'))
        await refresh()
        message.success(t('logs.cleared'))
      }
    })
  }

  // 筛选条件变化即重查；输入框改动也走这里，antd 的 allow-clear 同样能触发
  useChanges(
    [keyword.value, levels.value, category.value, range.value, limit.value] as const,
    () => void refresh()
  )
  const refreshLogView = useEffectEvent((resume = false) => {
    if (!resume || uiVisible()) void refresh(resume)
  })
  useTaskEffect(() => {
    const resume = () => refreshLogView(true)
    const unsubscribe = visibleSubscription(() => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const off = window.api.onLogAppended(() => {
        if (timer) return
        timer = setTimeout(() => {
          timer = undefined
          resume()
        }, REFRESH_THROTTLE_MS)
      })
      return () => {
        off()
        clearTimeout(timer)
      }
    }, resume)
    refreshLogView()
    return () => {
      unsubscribe()
      ++revision.current
    }
  }, [])
  return (
    <div className="logs-page">
      <div className="logs-toolbar">
        <Input
          value={keyword.value}
          allowClear
          placeholder={t('logs.searchPlaceholder')}
          prefix={<SearchOutlined />}
          className="search-input"
          onChange={(event) => {
            keyword.value = event.target.value
          }}
        />
        <Select
          value={range.value}
          options={timeRanges.value}
          getPopupContainer={bodyPopupContainer}
          style={{ width: '160px' }}
          onChange={(event) => {
            range.value = event
          }}
        />
        <Select
          value={category.value ?? ''}
          options={categoryOptions.value}
          getPopupContainer={bodyPopupContainer}
          style={{ width: '180px' }}
          onChange={(v) => (category.value = v || undefined)}
        />
        <Select
          value={limit.value}
          getPopupContainer={bodyPopupContainer}
          options={LIMITS.map((n) => ({
            value: n,
            label:
              n >= 1000
                ? t('logs.limitRowsK', {
                    n: n / 1000
                  })
                : t('logs.limitRows', {
                    n
                  })
          }))}
          style={{ width: '110px' }}
          onChange={(event) => {
            limit.value = event
          }}
        />
        <div className="level-chips">
          <button
            className={clsx('chip', {
              on: levels.value.length === 0
            })}
            onClick={() => clearLevels()}
          >
            {t('logs.allLevels', {
              count: total.value
            })}
          </button>
          {LOG_LEVELS.map((level) => (
            <button
              key={level}
              className={clsx('chip', {
                on: levels.value.includes(level)
              })}
              style={
                levels.value.includes(level)
                  ? {
                      borderColor: LEVEL_META[level].color,
                      color: LEVEL_META[level].color
                    }
                  : undefined
              }
              onClick={() => {
                toggleLevel(level)
              }}
            >
              {LEVEL_META[level].text} {counts.value[level]}
            </button>
          ))}
        </div>
        <div className="toolbar-actions">
          <Tooltip title={followTip.value}>
            <Button
              type={autoFollow.value ? 'primary' : 'default'}
              icon={<VerticalAlignBottomOutlined />}
              onClick={() => toggleFollow()}
            />
          </Tooltip>
          <Tooltip title={t('common.refresh')}>
            <Button
              loading={loading.value}
              icon={<SyncOutlined />}
              onClick={() => {
                refresh()
              }}
            />
          </Tooltip>
          <Tooltip title={t('logs.downloadFiltered')}>
            <Button icon={<DownloadOutlined />} onClick={() => download()} />
          </Tooltip>
          <Tooltip title={t('logs.openLogDir')}>
            <Button icon={<FolderOpenOutlined />} onClick={() => openLogDir()} />
          </Tooltip>
          <Tooltip title={t('logs.clearLogs')}>
            <Button danger icon={<ClearOutlined />} onClick={() => clearAll()} />
          </Tooltip>
        </div>
      </div>
      <div className="logs-meta muted">
        {t('logs.meta', {
          matched: matched.value,
          shown: entries.value.length
        })}{' '}
        {matched.value > entries.value.length ? t('logs.metaLimitHint') : null}
      </div>
      <div className="logs-body">
        <VirtualList
          ref={listRef}
          items={entries.value}
          rowHeight={ROW_HEIGHT}
          itemKey={logId}
          onScrollState={onScrollState}
        >
          {renderLog}
        </VirtualList>
        {!entries.value.length ? (
          <div className="logs-empty muted">{total.value ? t('logs.noMatch') : t('logs.empty')}</div>
        ) : null}
        {awayFromBottom.value && entries.value.length ? (
          <button type="button" className="back-bottom" onClick={() => backToBottom()}>
            <VerticalAlignBottomOutlined className="bb-icon" />
            <span className="bb-text">{t('logs.backToLatest')}</span>
          </button>
        ) : null}
      </div>
    </div>
  )
})
