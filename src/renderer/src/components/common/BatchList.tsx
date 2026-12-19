import { useImperativeHandle, useRef, type ReactNode, type Ref } from 'react'
import { observeBatchRow, type BatchRow } from '@/utils/batchRows'
import { observer } from 'mobx-react-lite'
import VirtualGrid, { type GridHandle } from './VirtualGrid'

export interface BatchListHandle {
  reveal(index: number): void
}

interface Props<T> {
  ref: Ref<BatchListHandle>
  rows: T[]
  className?: string
  estimatedHeight?: number
  /** 筛选保留来源行的递增顺序。 */
  sourceIndex?: (row: T) => number
  empty?: ReactNode
  children: (row: T, index: number) => ReactNode
}

/** 小批次按内容自然布局。长列表只挂载可见行，按任务下标定位筛选后的行。 */
function BatchList<T extends BatchRow>({
  ref, rows, className = 'kal-batch-row-list', estimatedHeight = 44, sourceIndex, empty, children
}: Props<T>) {
  const container = useRef<HTMLDivElement>(null)
  const grid = useRef<GridHandle>(null)
  useImperativeHandle(ref, () => ({
    reveal(index) {
      if (grid.current) {
        if (!sourceIndex) return grid.current.reveal(index)
        let low = 0
        let high = rows.length - 1
        while (low <= high) {
          const mid = (low + high) >>> 1
          const current = sourceIndex(rows[mid]!)
          if (current === index) return grid.current.reveal(mid)
          if (current < index) low = mid + 1
          else high = mid - 1
        }
        return
      }
      const row = container.current?.querySelector<HTMLElement>(`[data-row-index="${index}"]`)
      row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }), [rows, sourceIndex])

  if (rows.length <= 60) {
    return (
      <div ref={container} className={className}>
        {rows.length ? rows.map((row, index) => children(observeBatchRow(row), index)) : empty}
      </div>
    )
  }
  return (
    <VirtualGrid
      ref={grid}
      items={rows}
      itemKey={sourceIndex}
      singleColumn
      estimatedHeight={estimatedHeight}
      gap={8}
      bufferRows={3}
      className={`${className} kal-batch-list`}
    >
      {({ item, index }) => children(observeBatchRow(item), index)}
    </VirtualGrid>
  )
}

export default observer(BatchList) as typeof BatchList
