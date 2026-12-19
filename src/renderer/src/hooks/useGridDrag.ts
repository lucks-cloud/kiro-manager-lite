import { useRef, type CSSProperties } from 'react'
import { useCell, useSnapshot } from '@/state/hooks'
import { useReorderCommit } from '@/hooks/useReorderCommit'
import { useLongPressDrag } from './useLongPressDrag'

interface Cell {
  id: string
  left: number
  top: number
  width: number
}

interface WrapLayout {
  gap: number
  dividerAt: number
  dividerHeight: number
}

interface Options {
  selector: string
  dataKey: string
  wrap?: WrapLayout
  autoScroll?: boolean
  onReorder?: (ids: string[]) => void
}

interface Drag {
  element: HTMLElement
  dragged: Cell
  slots: Cell[]
  others: Cell[]
  rowHeight: number
  startX: number
  startY: number
  scrollTop: number
  index: number
  order: Cell[]
  timer?: ReturnType<typeof setTimeout>
}

const SETTLE_MS = 180
const moving: CSSProperties = { transform: 'var(--grid-translate, none)', transition: 'none' }

function translate(x: number, y: number): string {
  return `translate(${x}px, ${y}px)`
}

/** 等宽网格复用格位，可换行的字段按宽度和分隔线重新排布。 */
function layout(drag: Drag, width: number, wrap?: WrapLayout): Map<string, CSSProperties> {
  const styles = new Map<string, CSSProperties>()
  let x = 0
  let y = 0
  drag.order.forEach((cell, index) => {
    if (wrap) {
      if (index === wrap.dividerAt && index > 0) {
        x = 0
        y += drag.rowHeight + wrap.gap + wrap.dividerHeight
      } else if (x > 0 && x + cell.width > width) {
        x = 0
        y += drag.rowHeight + wrap.gap
      }
    } else {
      const slot = drag.slots[index]
      if (!slot) return
      x = slot.left
      y = slot.top
    }
    if (x !== cell.left || y !== cell.top) {
      styles.set(cell.id, { transform: translate(x - cell.left, y - cell.top) })
    }
    if (wrap) x += cell.width + wrap.gap
  })
  return styles
}

function scrollAtEdge(root: HTMLElement, clientY: number): void {
  if (root.scrollHeight <= root.clientHeight) return
  const rect = root.getBoundingClientRect()
  if (clientY < rect.top + 28) root.scrollTop -= 10
  else if (clientY > rect.bottom - 28) root.scrollTop += 10
}

/** 拖动只更新当前元素的 CSS 变量。跨格时才计算让位，归位动画结束后提交顺序。 */
export function useGridDrag({ selector, dataKey, wrap, autoScroll, onReorder }: Options) {
  const rootRef = useRef<HTMLDivElement>(null)
  const active = useRef<Drag | null>(null)
  const dragId = useCell('')
  const settling = useCell(false)
  const noAnim = useReorderCommit()
  const styles = useSnapshot<Map<string, CSSProperties>>()

  function update(drag: Drag, root: HTMLElement, event: MouseEvent): void {
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY + (autoScroll ? root.scrollTop - drag.scrollTop : 0)
    const x = drag.dragged.left + drag.dragged.width / 2 + dx
    const y = drag.dragged.top + dy
    const tolerance = drag.rowHeight / 2
    let index = 0
    for (const cell of drag.others) {
      if (cell.top > y + tolerance || (cell.top >= y - tolerance && cell.left + cell.width / 2 >= x)) break
      index++
    }
    if (index !== drag.index) {
      drag.index = index
      drag.order = drag.others.slice()
      drag.order.splice(index, 0, drag.dragged)
      styles.value = layout(drag, wrap ? root.clientWidth : 0, wrap)
    }
    drag.element.style.setProperty('--grid-translate', translate(dx, dy))
  }

  function reset(): void {
    const drag = active.current
    if (!drag) return
    active.current = null
    drag.element.style.removeProperty('--grid-translate')
    dragId.value = ''
    settling.value = false
    styles.value = undefined
    if (drag.timer === undefined) return
    clearTimeout(drag.timer)
    noAnim.value = true
    onReorder?.(drag.order.map((cell) => cell.id))
  }

  const gesture = useLongPressDrag({
    start(id, event) {
      const root = rootRef.current
      if (!root) return
      const elements = root.querySelectorAll<HTMLElement>(selector)
      const slots = Array.from(elements, (el) => ({
        id: el.dataset[dataKey] ?? '',
        left: el.offsetLeft,
        top: el.offsetTop,
        width: wrap ? el.offsetWidth : 0
      }))
      const index = slots.findIndex((cell) => cell.id === id)
      const dragged = slots[index]
      const element = elements[index]
      if (!dragged || !element) return
      active.current = {
        element, dragged, slots,
        others: slots.filter((cell) => cell !== dragged),
        rowHeight: elements[0]?.offsetHeight ?? element.offsetHeight,
        startX: event.clientX,
        startY: event.clientY,
        scrollTop: root.scrollTop,
        index: -1,
        order: []
      }
      dragId.value = id
      update(active.current, root, event)
    },
    move(event) {
      const root = rootRef.current
      const drag = active.current
      if (!drag || !root) return
      if (autoScroll) scrollAtEdge(root, event.clientY)
      update(drag, root, event)
    },
    finish() {
      const drag = active.current
      if (!drag) return
      settling.value = true
      drag.timer = setTimeout(reset, SETTLE_MS)
    },
    reset
  })

  function cellStyle(id: string): CSSProperties | undefined {
    if (!dragId.value) return
    if (dragId.value === id && !settling.value) return moving
    return styles.value?.get(id)
  }
  return { ...gesture, rootRef, dragId, noAnim, settling, cellStyle }
}
