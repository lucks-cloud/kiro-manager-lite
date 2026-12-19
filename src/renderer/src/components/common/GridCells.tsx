import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { observer } from 'mobx-react-lite'
import type { VisibleRow } from '@/utils/rowOffsets'

interface Props<T> {
  row: VisibleRow<T>
  style: CSSProperties
  observe: (el: HTMLElement) => () => void
  recycle: (el: HTMLElement, id: string) => void
  children: (cell: { item: T; index: number }) => ReactNode
}

// 按列复用卡片。行的成员变化时先清理上一条记录的焦点和高度，再接收新尺寸。
function GridCells<T>({ row, style, observe, recycle, children }: Props<T>) {
  const element = useRef<HTMLDivElement>(null)
  const previous = useRef(row.id)
  useLayoutEffect(() => observe(element.current!), [observe])
  useLayoutEffect(() => {
    if (previous.current === row.id) return
    previous.current = row.id
    const el = element.current!
    if (el.contains(document.activeElement)) (document.activeElement as HTMLElement)?.blur()
    recycle(el, row.id)
  }, [row.id, recycle])
  return (
    <div ref={element} className="vg-row" data-row={row.id} data-index={row.index} style={style}>
      {row.items.map((item, i) => (
        <div className="vg-cell" key={i}>
          {children({ item, index: row.start + i })}
        </div>
      ))}
    </div>
  )
}

export default observer(GridCells) as typeof GridCells
