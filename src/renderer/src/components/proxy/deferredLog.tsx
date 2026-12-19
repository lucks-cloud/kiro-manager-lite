import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Observer, observer } from 'mobx-react-lite'
import { Tag } from 'antd'
import { t } from '@/i18n'
import type { ProxyLogEntry, RelayLogEntry } from '@shared/types'
import type { DrawerProps, TableColumnType, TableProps } from 'antd'
import { lazyComponent } from '@/utils/lazyComponent'

export const LogDrawer = lazyComponent<DrawerProps>(() => import('antd/es/drawer'))

type LogState = ProxyLogEntry['state'] | RelayLogEntry['state']

const STATUS = {
  pending: { color: 'default', label: 'proxy.stateQueued' },
  streaming: { color: 'processing', label: 'proxy.stateStreaming' },
  success: { color: 'success', label: 'common.success' },
  error: { color: 'error', label: 'common.failed' }
} as const

export const LogStateTag = observer(function LogStateTag({ state }: { state: LogState }) {
  const { color, label } = STATUS[state]
  return (
    <Tag color={color} variant="filled">
      {t(label)}
    </Tag>
  )
})

// 两种网关共用固定分页设置，流式日志更新时无需重建配置。
const pagination = {
  pageSize: 20,
  size: 'small',
  showSizeChanger: false,
  hideOnSinglePage: true
} as const

type LogColumn<Row> = TableColumnType<Row> & { key: string; title: string }
type LogTableProps<Row> = Omit<TableProps<Row>, 'columns'> & {
  columns: LogColumn<Row>[]
  renderHeader?: (column: LogColumn<Row>) => ReactNode
  renderCell: (column: LogColumn<Row>, row: Row) => ReactNode
}

/** 两种网关共享按需加载的表格，单元格独立响应隐私设置和语言变化。 */
export function createLogTable<Row extends object>() {
  const Table = lazyComponent<TableProps<Row>>(() => import('antd/es/table'))
  return function LogTable({ columns, renderHeader, renderCell, ...props }: LogTableProps<Row>) {
    return (
      <Table
        rowKey="id"
        size="small"
        pagination={pagination}
        {...props}
        columns={columns.map((column) => ({
          ...column,
          title: renderHeader ? renderHeader(column) : column.title,
          render: (_, row) => <Observer>{() => <>{renderCell(column, row)}</>}</Observer>
        }))}
      />
    )
  }
}

/** 第一次靠近视口时再挂载。此后保留控件的焦点、已输入内容和分页。 */
export function useNearby(loading: boolean) {
  const anchor = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useLayoutEffect(() => {
    if (visible) return
    const target = anchor.current
    if (!target || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }

    // Tab 和页内查找也能到达屏幕外的面板。
    function reveal(event: KeyboardEvent) {
      if (event.key === 'Tab' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f')) {
        setVisible(true)
      }
    }
    let frame = 0
    const margin = 260
    const viewport = new IntersectionObserver(
      (entries) => {
        cancelAnimationFrame(frame)
        if (loading || !entries.at(-1)?.isIntersecting) return
        frame = requestAnimationFrame(() => {
          if (!target.isConnected) return
          // 异步填充列表后重新定位占位元素。
          const rect = target.getBoundingClientRect()
          if (rect.top <= window.innerHeight + margin && rect.bottom >= -margin) setVisible(true)
        })
      },
      { rootMargin: margin + 'px 0px' }
    )
    document.addEventListener('keydown', reveal, true)
    viewport.observe(target)
    return () => {
      cancelAnimationFrame(frame)
      viewport.disconnect()
      document.removeEventListener('keydown', reveal, true)
    }
  }, [visible, loading])
  return { anchor, visible }
}
