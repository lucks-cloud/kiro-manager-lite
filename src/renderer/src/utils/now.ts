// All mounted labels share one timer. Background jobs use their own scheduler.
import { visibleSubscription } from './visibleInterval'
import { useLayoutEffect } from 'react'
import { cell, type Cell } from '@/state/cell'
import { useCell } from '@/state/hooks'

export const now = cell(Date.now())

type Demand = 'countdown' | 'calendar' | readonly (number | undefined)[] | number
interface Consumer {
  demand: Demand
  clock: Cell<number>
  due: number
}

const consumers = new Set<Consumer>()
let detach: (() => void) | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let scheduled = Infinity
let checkedAt = 0
let zone = 0
let active = false

function roundedBoundary(at: number, expires?: number): number {
  if (!expires || !Number.isFinite(expires)) return Infinity
  const minutes = Math.round((expires - at) / 60_000)
  if (minutes <= 0) return Infinity
  const threshold = minutes < 60 ? minutes : Math.floor(minutes / 60) * 60
  // Math.round still rounds up at exactly half a minute.
  const next = Math.floor(expires - threshold * 60_000 + 30_000) + 1
  return Number.isFinite(next) && next > at ? next : Infinity
}

function nextLabel(at: number, demand: Demand): number {
  if (typeof demand === 'number') return roundedBoundary(at, demand)
  if (demand === 'countdown') return at + 5000
  const local = new Date(at)
  if (demand === 'calendar') return local.setHours(24, 0, 0, 0)
  // The home page shows hourly greetings and up to two active cards.
  let due = local.setHours(local.getHours() + 1, 0, 0, 0)
  for (const expires of demand) due = Math.min(due, roundedBoundary(at, expires))
  return due
}

function schedule(at: number, due: number): void {
  // Keep the earlier wake when scrolling replaces many slots in one frame.
  // A removed label can cause at most one harmless early check.
  const next = Math.min(at + 60_000, due)
  if (scheduled <= next) return
  clearTimeout(timer)
  scheduled = next
  timer = setTimeout(() => refresh(false), Math.max(1, next - at))
}

function update(entry: Consumer, at: number): void {
  entry.due = nextLabel(at, entry.demand)
  entry.clock.value = at
}

function refresh(force: boolean): void {
  if (!active) return
  clearTimeout(timer)
  scheduled = Infinity
  const at = Date.now()
  const offset = new Date(at).getTimezoneOffset()
  const reset = force || at < checkedAt || offset !== zone
  checkedAt = at
  zone = offset
  let due = Infinity
  for (const entry of consumers) {
    if (reset || at >= entry.due) update(entry, at)
    due = Math.min(due, entry.due)
  }
  schedule(at, due)
}

function focus(): void {
  refresh(true)
}

function attach(): () => void {
  active = true
  window.addEventListener('focus', focus)
  focus()
  return () => {
    active = false
    clearTimeout(timer)
    scheduled = Infinity
    window.removeEventListener('focus', focus)
  }
}

export function useClock(read: () => Demand | false, clock = now): void {
  const demand = read()
  useLayoutEffect(() => {
    if (demand === false) return
    const consumer = { demand, clock, due: Infinity }
    consumers.add(consumer)
    if (!detach) detach = visibleSubscription(attach, () => {})
    else if (active) {
      const at = Date.now()
      update(consumer, at)
      schedule(at, consumer.due)
    }
    return () => {
      consumers.delete(consumer)
      if (!consumers.size) {
        detach?.()
        detach = undefined
      }
    }
  }, [clock, demand])
}

// Only the slot reaching a display boundary rerenders. Store the deadline,
// never the account. React releases this slot on unmount or row reuse.
export function useExpiryClock(read: () => number | undefined): Cell<number> {
  const clock = useCell(Date.now())
  useClock(() => read() || false, clock)
  return clock
}
