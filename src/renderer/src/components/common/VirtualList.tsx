import {
  useCallback,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefCallback
} from 'react'
import { observer } from 'mobx-react-lite'
import { useCell, useDerivedWithPrevious } from '@/state/hooks'
import { RowOffsets } from '@/utils/rowOffsets'
import './VirtualList.css'

type Props<T> = {
  items: T[]
  rowHeight: number
  itemKey: (item: T, index: number) => string | number
  /** 日志页据此判断是否跟随新内容、是否显示回底按钮。 */
  onScrollState?: (state: { distanceToBottom: number }) => void
  children: (row: { item: T; index: number }) => ReactNode
  ref?: Ref<{ scrollToBottom(smooth?: boolean): void }>
}

const BUFFER_ROWS = 8

interface RowProps<T> {
  item: T
  index: number
  id: string | number
  observe: RefCallback<HTMLDivElement>
  children: Props<T>['children']
}

function VirtualRow<T>({ item, index, id, observe, children }: RowProps<T>) {
  return (
    <div ref={observe} data-index={index} data-vl-key={id} className="vl-row">
      {children({ item, index })}
    </div>
  )
}

const Row = observer(VirtualRow) as typeof VirtualRow

function VirtualList<T>({ items, rowHeight, itemKey, onScrollState, children, ref }: Props<T>) {
  const viewport = useRef<HTMLDivElement>(null)
  const [viewportHeight, setHeight] = useState(0)
  const scrollTop = useCell(0)
  const [measured] = useState(() => new Map<string | number, number>())
  // 高度变化交给 React 合并提交，避免在 ResizeObserver 回调中同步增删受观察的行。
  const [revision, setRevision] = useState(0)

  // 按日志 ID 复用换行后的实测高度。整体换表才重建索引，测量时只更新受影响的祖先。
  const offsets = useMemo(
    () => new RowOffsets(items.length, (i) => measured.get(itemKey(items[i]!, i)) ?? rowHeight),
    [items, itemKey, measured, rowHeight]
  )
  useLayoutEffect(() => {
    if (measured.size <= items.length) return
    const alive = new Set(items.map(itemKey))
    for (const key of measured.keys()) if (!alive.has(key)) measured.delete(key)
  }, [items, itemKey, measured])

  // 只有可见范围或实际高度变化时才重绘。行内滚动仍上报距底部的距离。
  const range = useDerivedWithPrevious<{ start: number; end: number; top: number; totalHeight: number }>(
    (previous) => {
      const start = Math.max(0, offsets.rowAt(scrollTop.value) - BUFFER_ROWS)
      const bottom = scrollTop.value + viewportHeight
      const last = offsets.rowAt(bottom)
      const end = Math.min(items.length, last + Number(offsets.offset(last) < bottom) + BUFFER_ROWS)
      const top = offsets.offset(start)
      const totalHeight = offsets.offset(items.length)
      if (previous && previous.start === start && previous.end === end &&
          previous.top === top && previous.totalHeight === totalHeight) return previous
      return { start, end, top, totalHeight }
    },
    [offsets, items, viewportHeight, revision]
  )
  const { start, end, top, totalHeight } = range.value

  // 观察器的回调总是使用最近提交的列表，忽略已被替换或已卸载的行。
  const measureRows = useEffectEvent((entries: ResizeObserverEntry[]) => {
    let changed = false
    for (const entry of entries) {
      const el = entry.target as HTMLElement
      const index = Number(el.dataset.index)
      if (!el.isConnected || !Number.isInteger(index) || index < 0 || index >= items.length) continue
      const key = itemKey(items[index]!, index)
      if (el.dataset.vlKey !== String(key)) continue
      const height = Math.ceil(entry.contentRect.height)
      const previous = measured.get(key) ?? rowHeight
      if (!height || previous === height) continue
      if (height === rowHeight) measured.delete(key)
      else measured.set(key, height)
      offsets.add(index, height - previous)
      changed = true
    }
    if (changed) setRevision((value) => value + 1)
  })
  const rows = useRef<ResizeObserver | null>(null)
  const observeRow = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    rows.current?.observe(el)
    return () => rows.current?.unobserve(el)
  }, [])
  const scrollFrame = useRef(0)
  const scrollEnd = useRef<ReturnType<typeof setTimeout>>(undefined)
  useLayoutEffect(() => {
    const el = viewport.current!
    const resize = new ResizeObserver(() => setHeight(el.clientHeight))
    resize.observe(el)
    setHeight(el.clientHeight)
    rows.current = new ResizeObserver(measureRows)
    el.querySelectorAll('.vl-row').forEach((row) => rows.current?.observe(row))
    return () => {
      resize.disconnect()
      rows.current?.disconnect()
      rows.current = null
      cancelAnimationFrame(scrollFrame.current)
      scrollFrame.current = 0
      clearTimeout(scrollEnd.current)
    }
  }, [])

  const report = useCallback(() => {
    const el = viewport.current
    if (el) onScrollState?.({ distanceToBottom: Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight) })
  }, [onScrollState])
  function onScroll() {
    if (scrollFrame.current) return
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0
      scrollTop.value = viewport.current?.scrollTop ?? 0
      report()
    })
  }
  // 追加日志或调整高度时，即使没有发生滚动，离底距离也可能改变。
  useLayoutEffect(() => {
    if (!onScrollState) return
    const frame = requestAnimationFrame(report)
    return () => cancelAnimationFrame(frame)
  }, [items.length, totalHeight, viewportHeight, report, onScrollState])

  useImperativeHandle(
    ref,
    () => ({
      scrollToBottom(smooth = false) {
        const el = viewport.current
        if (!el) return
        clearTimeout(scrollEnd.current)
        if (smooth) {
          el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
          scrollEnd.current = setTimeout(report, 320)
        } else {
          el.scrollTop = el.scrollHeight
          report()
        }
        scrollTop.value = el.scrollTop
      }
    }),
    [report, scrollTop]
  )

  const rendered: ReactNode[] = []
  for (let index = start; index < end; index++) {
    const item = items[index]!
    const id = itemKey(item, index)
    rendered.push(
      <Row key={id} id={id} item={item} index={index} observe={observeRow}>
        {children}
      </Row>
    )
  }
  return (
    <div ref={viewport} className="vl-viewport" onScroll={onScroll}>
      <div className="vl-canvas" style={{ height: totalHeight }}>
        <div className="vl-window" style={{ transform: `translateY(${top}px)` }}>{rendered}</div>
      </div>
    </div>
  )
}

export default observer(VirtualList) as typeof VirtualList
