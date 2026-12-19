import { onBeforeUnmount, ref } from 'vue'

/** Long press a card, then drag to the nearest slot. Keep the DOM order frozen until release. */
export function useCardOrder(save: (ids: string[]) => Promise<void>) {
  const dragging = ref('')
  // pointerup 会先结束拖拽，再由浏览器派发 click。只拦截同一次手势的点击。
  let suppressClick = false
  function guardClick(event: MouseEvent): void {
    if (!suppressClick || !event.detail) return
    event.stopPropagation()
    event.preventDefault()
  }

  let cleanup: (() => void) | undefined

  function press(event: PointerEvent, id: string): void {
    if (!event.isPrimary || event.button) return
    suppressClick = false
    if ((event.target as HTMLElement).closest('button,a,input')) return
    cleanup?.()
    const card = event.currentTarget as HTMLElement
    const grid = card.parentElement!
    const scroller = grid.closest<HTMLElement>('.app-content')
    const origin = grid.getBoundingClientRect()
    const cards = Array.from(grid.children) as HTMLElement[]
    const slots = cards.map(el => el.getBoundingClientRect())
    const start = cards.indexOf(card)
    if (cards.length < 2 || start < 0) return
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
      const distance = (s: DOMRect) => Math.hypot(s.x - slots[start].x - dx, s.y - slots[start].y - dy)
      const next = slots.reduce((best, s, i) => distance(s) < distance(slots[best]) ? i : best, start)
      if (next === end) return
      end = next
      cards.forEach((el, i) => {
        if (i === start) return
        const at = i > start && i <= end ? i - 1 : i < start && i >= end ? i + 1 : i
        el.style.transform = `translate(${slots[at].x - slots[i].x}px,${slots[at].y - slots[i].y}px)`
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
      suppressClick = true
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
      cleanup = undefined
    }
    cleanup = cancel
    window.addEventListener('pointermove', e => {
      if (e.pointerId !== event.pointerId) return
      x = e.clientX
      y = e.clientY
      if (dragging.value) update()
      else if (Math.hypot(x - event.clientX, y - event.clientY) > 6) {
        suppressClick = true
        cancel()
      }
    }, options)
    window.addEventListener('pointerup', e => {
      if (e.pointerId !== event.pointerId) return
      const commit = dragging.value && start !== end
      cancel()
      if (!commit) return
      const ids = cards.map(el => el.dataset.id!)
      ids.splice(end, 0, ...ids.splice(start, 1))
      void save(ids)
    }, options)
    window.addEventListener('keydown', e => { if (e.key === 'Escape') cancel() }, options)
    for (const name of ['pointercancel', 'blur', 'resize']) window.addEventListener(name, cancel, options)
  }
  onBeforeUnmount(() => cleanup?.())
  return { press, dragging, guardClick }
}
