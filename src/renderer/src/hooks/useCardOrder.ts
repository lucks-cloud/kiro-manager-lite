import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from 'react'
import { useCell } from '@/state/hooks'

/** Long press a card, then drag to the nearest slot. Keep the DOM order frozen until release. */
export function useCardOrder(save: (ids: string[]) => Promise<void>) {
  const dragging = useCell('')
  // pointerup 会先结束拖拽，再由浏览器派发 click。只拦截同一次手势的点击。
  const suppressClick = useRef(false)
  function guardClick(event: MouseEvent): void {
    if (!suppressClick.current || !event.detail) return
    event.stopPropagation()
    event.preventDefault()
  }

  const cleanup = useRef<(() => void) | undefined>(undefined)

  function press(event: PointerEvent, id: string): void {
    if (!event.isPrimary || event.button) return
    suppressClick.current = false
    if ((event.target as HTMLElement).closest('button,a,input')) return
    cleanup.current?.()
    const card = event.currentTarget as HTMLElement
    const parent = card.parentElement
    if (!parent) return
    const grid = parent
    const scroller = grid.closest<HTMLElement>('.app-content')
    const origin = grid.getBoundingClientRect()
    const cards = Array.from(grid.children) as HTMLElement[]
    const slots = cards.map((el) => el.getBoundingClientRect())
    const start = cards.indexOf(card)
    const source = slots[start]
    if (!source || cards.length < 2) return
    const { x: startX, y: startY } = source
    let end = start
    let x = event.clientX
    let y = event.clientY
    let frame = 0
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    function update(): void {
      const rect = grid.getBoundingClientRect()
      const dx = x - event.clientX + origin.x - rect.x
      const dy = y - event.clientY + origin.y - rect.y
      card.style.transform = `translate3d(${dx}px,${dy}px,0)`
      // 比较距离平方，避免在每个指针事件中反复计算同一候选的距离。
      let nearest = dx * dx + dy * dy
      let next = start
      slots.forEach((slot, index) => {
        const x = slot.x - startX - dx
        const y = slot.y - startY - dy
        const distance = x * x + y * y
        if (distance < nearest) {
          nearest = distance
          next = index
        }
      })
      if (next === end) return
      end = next
      cards.forEach((el, i) => {
        if (i === start) return
        const at = i > start && i <= end ? i - 1 : i < start && i >= end ? i + 1 : i
        const from = slots[i]
        const to = slots[at]
        if (from && to) el.style.transform = `translate(${to.x - from.x}px,${to.y - from.y}px)`
      })
    }
    function autoScroll(): void {
      if (!scroller) return
      const r = scroller.getBoundingClientRect()
      const step = y < r.top + 40 ? -12 : y > r.bottom - 40 ? 12 : 0
      if (step) {
        scroller.scrollTop += step
        update()
      }
      frame = requestAnimationFrame(autoScroll)
    }
    const timer = setTimeout(() => {
      suppressClick.current = true
      dragging.value = id
      update()
      autoScroll()
    }, 240)
    function cancel(): void {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      listeners.abort()
      dragging.value = ''
      for (const el of cards) el.style.removeProperty('transform')
      cleanup.current = undefined
    }
    cleanup.current = cancel
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== event.pointerId) return
        x = e.clientX
        y = e.clientY
        if (dragging.value) update()
        else if (Math.hypot(x - event.clientX, y - event.clientY) > 6) {
          suppressClick.current = true
          cancel()
        }
      },
      options
    )
    window.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerId !== event.pointerId) return
        const commit = dragging.value && start !== end
        cancel()
        if (!commit) return
        const ids = cards.map((el) => el.dataset.id!)
        ids.splice(end, 0, ...ids.splice(start, 1))
        void save(ids)
      },
      options
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') cancel()
      },
      options
    )
    for (const name of ['pointercancel', 'blur', 'resize']) window.addEventListener(name, cancel, options)
  }
  useLayoutEffect(() => () => cleanup.current?.(), [])
  return { press, dragging, guardClick }
}
