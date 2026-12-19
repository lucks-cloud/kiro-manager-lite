// Both request logs use monotonic numeric IDs. New rows go at the front,
// later stages replace the same ID. Keep one change per row until repaint.
// A hidden tab can stop painting, so cap the queue as well as the result.
export function liveLog<T extends { id: number }, S = undefined>(
  limit: number,
  render: (rows: T[], stats?: S) => void
) {
  let rows: T[] = []
  let stats: S | undefined
  let frame: number | undefined
  let generation = 0
  let reading = false
  const pending = new Map<number, T>()

  function drain() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    if (!pending.size || reading) return
    const first = rows[0]?.id ?? 0
    const fresh: T[] = []
    for (const item of pending.values()) {
      if (item.id > first) fresh.push(item)
    }
    fresh.sort((a,b) => b.id - a.id)
    // Retain object identity for unchanged rows and ignore late completions
    // of rows already evicted from the bounded history.
    for (const row of rows) {
      if (fresh.length === limit) break
      fresh.push(pending.get(row.id) ?? row)
    }
    rows = fresh
    pending.clear()
    render(rows, stats)
    stats = undefined
  }

  function cancel() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    pending.clear()
    stats = undefined
    reading = false
    generation++
  }

  return {
    begin() {
      reading = true
      return ++generation
    },
    // The first query can overlap pushed events. Replay them once, and
    // discard stale query results after clear, refresh, or unmount.
    finish(version: number, initial?: T[], totals?: S) {
      if (version !== generation || !reading) return
      reading = false
      if (initial) rows = initial.length > limit ? initial.slice(0,limit) : initial
      if (pending.size) {
        stats ??= totals
        drain()
      } else if (initial) render(rows, totals)
    },
    push(item: T, totals?: S) {
      pending.set(item.id, item)
      if (pending.size > limit) pending.delete(pending.keys().next().value!)
      stats = totals
      if (!reading && frame === undefined) frame = requestAnimationFrame(drain)
    },
    clear(totals?: S) {
      cancel()
      rows = []
      render(rows, totals)
    },
    cancel
  }
}
