import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref
} from 'react'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import { useCell, useDerivedWithPrevious } from '@/state/hooks'
import { gridLayout, pruneMeasurements, RowOffsets, visibleRows, type VisibleRow } from '@/utils/rowOffsets'
import GridCells from './GridCells'
import './VirtualGrid.css'

const emptyIds: string[] = []

export interface GridHandle {
  scrollToTop(): void
  reveal(index: number): void
}

export type GridHeightEstimate = number | ((contentWidth: number) => number)

type Props<T> = {
  items: readonly T[]
  estimatedHeight?: GridHeightEstimate
  minColumnWidth?: number
  singleColumn?: boolean
  gap?: number
  bufferRows?: number
  itemKey?: (item: T, index: number) => string | number
  /** 未挂载行的额外高度估值。挂载后以该行实际尺寸为准。 */
  itemExtra?: (item: T) => number
  children: (row: { item: T; index: number }) => ReactNode
  className?: string
  ref?: Ref<GridHandle>
}

function VirtualGrid<T>({
  items,
  estimatedHeight: estimate = 320,
  minColumnWidth = 320,
  singleColumn,
  gap = 14,
  bufferRows = 1,
  itemKey,
  itemExtra,
  children,
  className,
  ref
}: Props<T>) {
  const viewport = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const estimatedHeight = typeof estimate === 'function' ? estimate(width) : estimate
  const top = useCell(0)
  const revision = useCell(0)
  const columns = !width ? 0 : singleColumn ? 1 : Math.max(1, Math.floor((width + gap) / (minColumnWidth + gap)))

  // 宽度变化使高度缓存失效。重排时仍保留每个成员完全相同的行的测量值。
  // 宽度的小数校正不会改变同一列数下的行成员。仅在有测量值时重置偏移树。
  const [sizes] = useState(() => new Map<string, number>())
  const [measurementReset, resetMeasurements] = useState(0)
  const priorLayout = useRef<ReturnType<typeof gridLayout>>(undefined)
  const layout = useMemo(
    () => (columns ? gridLayout(priorLayout.current, items, columns, itemKey, itemExtra, sizes) : undefined),
    [items, columns, itemKey, itemExtra, sizes]
  )
  const rowIds = layout?.ids ?? emptyIds
  const extras = layout?.extras
  useLayoutEffect(() => {
    priorLayout.current = layout
    pruneMeasurements(rowIds, sizes)
  }, [layout, rowIds, sizes])
  const offsets = useMemo(() => {
    // 列数不变时，宽度变化也会让已测量的行高失效。
    void measurementReset
    return new RowOffsets(rowIds.length, (i) => {
      const id = rowIds[i]
      const measured = id ? sizes.get(id) : undefined
      return (measured ?? estimatedHeight + (extras?.[i] ?? 0)) + gap
    })
  }, [rowIds, extras, sizes, estimatedHeight, gap, measurementReset])

  // 宽度改变时按首行及行内进度恢复阅读位置，避免重新估算行高后跳到其他条目。
  const lastSize = useRef<{ width: number; height: number; rowIds: string[]; offsets: RowOffsets }>(undefined)
  const atBottom = useRef(false)
  useLayoutEffect(() => {
    const prev = lastSize.current
    lastSize.current = typeof estimate === 'function' ? { width, height, rowIds, offsets } : undefined
    const el = viewport.current
    if (!el || !prev || prev.width === width || prev.rowIds !== rowIds) return
    const y = top.value
    if (!y) return
    // 末行距视口底部不足一个行间距时贴底，容纳可见行测量前的取整误差。
    const end = prev.offsets.offset(rowIds.length) - gap
    if (atBottom.current || end - y - prev.height <= gap) {
      el.scrollTop = el.scrollHeight
    } else {
      const row = prev.offsets.rowAt(y)
      const start = prev.offsets.offset(row)
      const progress = (y - start) / (prev.offsets.offset(row + 1) - start)
      const next = offsets.offset(row)
      el.scrollTop = next + progress * (offsets.offset(row + 1) - next)
    }
    top.value = el.scrollTop
  }, [estimate, width, height, rowIds, offsets, gap, top])

  const rowStyle = useMemo(
    () => ({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: gap }),
    [columns, gap]
  )

  // 保持视口内重叠的行及其 DOM。首尾行没变时无须重画卡片。
  const previousRows = useRef<VisibleRow<T>[]>(undefined)
  const windowRows = useDerivedWithPrevious<VisibleRow<T>[]>(
    (previous) => {
      void revision.value
      if (!height || !layout) return []
      const first = offsets.rowAt(top.value)
      const last = offsets.rowAt(top.value + height)
      const visible = Math.max(Math.ceil(height / (estimatedHeight + gap)) + 1, last - first + 1)
      const capacity = Math.min(rowIds.length, visible + 2 * bufferRows)
      const start = Math.max(0, Math.min(first - bufferRows, rowIds.length - capacity))
      // 同一布局内的像素级滚动不重新分配行或比较卡片。
      if (previous?.length === capacity && previous[0]?.index === start) return previous
      return visibleRows(previous ?? previousRows.current, layout, items, start, capacity)
    },
    [offsets, height, estimatedHeight, gap, bufferRows, layout, items]
  )
  const rendered = windowRows.value
  useLayoutEffect(() => {
    previousRows.current = rendered
  }, [rendered])
  const spacers = useDerivedWithPrevious<{ paddingTop: number; paddingBottom: number }>(
    (previous) => {
      void revision.value
      const start = windowRows.value[0]?.index ?? 0
      const end = start + windowRows.value.length
      const paddingTop = offsets.offset(start)
      const paddingBottom = offsets.offset(rowIds.length) - offsets.offset(end)
      if (previous?.paddingTop === paddingTop && previous.paddingBottom === paddingBottom) return previous
      return { paddingTop, paddingBottom }
    },
    [offsets, windowRows]
  )

  const [observed] = useState(() => new Map<HTMLElement, number>())
  const [reported] = useState(() => new Map<HTMLElement, number>())
  const frame = useRef(0)
  const adjustFrame = useRef(0)
  const follow = useRef<{ index: number; until: number } | null>(null)
  const stopFollowing = () => {
    follow.current = null
  }
  useLayoutEffect(stopFollowing, [layout])

  function reveal(index: number, smooth: boolean): void {
    const el = viewport.current
    if (!el || !columns || index < 0 || index >= items.length) return
    const row = Math.floor(index / columns)
    const first = offsets.offset(row)
    const end = offsets.offset(row + 1) - gap
    const current = el.scrollTop
    if (first >= current && end <= current + height) return
    const target = first < current ? first : end - height
    // 密集返回的结果会反复打断浏览器的平滑滚动，落后多行时直接定位。
    if (smooth && Math.abs(target - current) < 2 * estimatedHeight) {
      el.scrollTo({ top: target, behavior: 'smooth' })
    } else {
      el.scrollTop = target
      top.value = el.scrollTop
    }
  }
  // ResizeObserver 只登记尺寸，下一帧根据最近一次提交的成员和行索引修正高度。
  const measure = () => {
    frame.current = 0
    const anchor = offsets.rowAt(top.value)
    const previous = offsets.offset(anchor)
    let changed = false
    for (const [el, size] of observed) {
      const id = el.dataset.row
      if (!el.isConnected || !id || !size || sizes.get(id) === size) continue
      const index = Number(el.dataset.index)
      if (rowIds[index] !== id) continue
      const prior = sizes.get(id) ?? estimatedHeight + (extras?.[index] ?? 0)
      sizes.set(id, size)
      if (prior === size) continue
      offsets.add(index, size - prior)
      changed = true
    }
    observed.clear()
    if (!changed) return
    revision.value++
    // 批量任务展开结果时行高会增长，测量后再校正一次目标位置。
    const target = follow.current
    if (target && performance.now() < target.until) {
      cancelAnimationFrame(adjustFrame.current)
      adjustFrame.current = requestAnimationFrame(() => {
        if (follow.current === target) reveal(target.index, false)
      })
      return
    }
    const delta = offsets.offset(anchor) - previous
    if (delta && viewport.current) {
      const old = viewport.current.scrollTop
      const adjusted = Math.max(0, old + delta)
      top.value = adjusted
      cancelAnimationFrame(adjustFrame.current)
      adjustFrame.current = requestAnimationFrame(() => {
        if (viewport.current?.scrollTop === old && top.value === adjusted) viewport.current.scrollTop = adjusted
      })
    }
  }
  const nextMeasure = useRef(measure)
  useLayoutEffect(() => {
    nextMeasure.current = measure
  })
  const [rowObserver] = useState(
    () =>
      new ResizeObserver((entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement
          const size = entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height
          reported.set(el, size)
          observed.set(el, size)
        }
        if (!frame.current) frame.current = requestAnimationFrame(() => nextMeasure.current())
      })
  )
  const [settling] = useState(() => new Set<HTMLElement>())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const observe = useCallback(
    (el: HTMLElement) => {
      rowObserver.observe(el)
      return () => {
        rowObserver.unobserve(el)
        reported.delete(el)
        observed.delete(el)
        settling.delete(el)
      }
    },
    [rowObserver, reported, observed, settling]
  )

  const recycle = useCallback(
    (el: HTMLElement, id: string) => {
      el.classList.add('vg-recycled')
      settling.add(el)
      const last = reported.get(el)
      if (last === undefined) return
      observed.delete(el)
      if (last > 0 && sizes.get(id) === last) return
      // 新行即使与上一行等高也需要首次报告。
      reported.delete(el)
      rowObserver.unobserve(el)
      rowObserver.observe(el)
    },
    [sizes, observed, reported, rowObserver, settling]
  )
  useLayoutEffect(() => {
    if (!settling.size) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      for (const row of settling) row.classList.remove('vg-recycled')
      settling.clear()
    }, 100)
  }, [rendered, settling])
  useLayoutEffect(() => {
    for (const row of reported.keys()) {
      rowObserver.unobserve(row)
      rowObserver.observe(row)
    }
    reported.clear()
    observed.clear()
  }, [width, rowObserver, reported, observed])
  useLayoutEffect(() => {
    const el = viewport.current!
    const css = getComputedStyle(el)
    let lastWidth = el.clientWidth - (parseFloat(css.paddingLeft) || 0) - (parseFloat(css.paddingRight) || 0)
    const initialHeight =
      el.clientHeight - (parseFloat(css.paddingTop) || 0) - (parseFloat(css.paddingBottom) || 0)
    setSize({ width: lastWidth, height: initialHeight })
    let resizeFrame = 0
    const container = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height: h } = entry.contentRect
      const height = Math.round(h)
      // 容器变宽时浏览器可能已将滚动位置限制在新的底部。行高由新布局重新测量。
      if (lastWidth !== width && lastSize.current) {
        atBottom.current = el.scrollHeight - el.clientHeight - el.scrollTop <= 1
        cancelAnimationFrame(frame.current)
        frame.current = 0
      }
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        if (lastWidth !== width && sizes.size) {
          sizes.clear()
          resetMeasurements((n) => n + 1)
        }
        lastWidth = width
        setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
      })
    })
    container.observe(el)
    return () => {
      container.disconnect()
      rowObserver.disconnect()
      cancelAnimationFrame(resizeFrame)
      cancelAnimationFrame(frame.current)
      cancelAnimationFrame(adjustFrame.current)
      frame.current = adjustFrame.current = 0
      reported.clear()
      clearTimeout(timer.current)
    }
  }, [rowObserver, sizes, reported])
  useImperativeHandle(
    ref,
    () => ({
      scrollToTop() {
        stopFollowing()
        if (viewport.current) viewport.current.scrollTop = 0
        top.value = 0
      },
      reveal(index: number) {
        follow.current = { index, until: performance.now() + 600 }
        reveal(index, true)
      }
    }),
    [top, columns, items.length, offsets, gap, height, estimatedHeight]
  )
  return (
    <div
      ref={viewport}
      className={clsx('vg-viewport', className)}
      onWheel={stopFollowing}
      onPointerDown={stopFollowing}
      onKeyDown={stopFollowing}
      onScroll={(event) => {
        top.value = event.currentTarget.scrollTop
      }}
    >
      <div className={clsx('vg-canvas', { 'vg-list': singleColumn })} style={{ ...spacers.value, rowGap: gap }}>
        {rendered.map((row) => (
          <GridCells key={row.slot} row={row} style={rowStyle} observe={observe} recycle={recycle}>
            {children}
          </GridCells>
        ))}
      </div>
    </div>
  )
}

export default observer(VirtualGrid) as typeof VirtualGrid
