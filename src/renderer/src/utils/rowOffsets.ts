// Fenwick tree. Layout changes touch only the measured rows, even after a long jump.
export class RowOffsets {
  private readonly tree: Float64Array
  private readonly step: number

  constructor(readonly length: number, sizeAt: (index: number) => number) {
    this.tree = new Float64Array(length + 1)
    this.step = length ? 2 ** Math.floor(Math.log2(length)) : 0
    for (let i = 1; i <= length; i++) {
      this.tree[i] += sizeAt(i - 1)
      const parent = i + (i & -i)
      if (parent <= length) this.tree[parent] += this.tree[i]
    }
  }

  add(index: number, delta: number): void {
    for (let i = index + 1; i <= this.length; i += i & -i) this.tree[i] += delta
  }

  offset(end: number): number {
    let value = 0
    for (let i = end; i > 0; i -= i & -i) value += this.tree[i]
    return value
  }

  rowAt(y: number): number {
    let index = 0
    for (let bit = this.step; bit > 0; bit >>= 1) {
      const next = index + bit
      if (next < this.length && this.tree[next] <= y) {
        y -= this.tree[next]
        index = next
      }
    }
    return index
  }
}

// Include row membership and the estimated error-line height in measurement
// identities. Keep just primitive keys, never a previous account or key table.
type ItemKey = number | string
interface GridRow { start: number; extra: number; id: string }
interface Layout { columns: number; keys: ItemKey[]; rows: GridRow[] }

function signature(keys: ItemKey[], start: number, end: number, extra: number, parts: ItemKey[]): string {
  parts.length = 0
  for (let i = start; i < end; i++) parts.push(keys[i])
  parts.push(extra)
  return JSON.stringify(parts)
}

// A row must be materialized before it can be measured. Offscreen rows
// without measurements need only their numeric height and start index.
export function gridRowId(layout: Layout, row: GridRow): string {
  if (!row.id) {
    const end = Math.min(row.start + layout.columns, layout.keys.length)
    row.id = signature(layout.keys, row.start, end, row.extra, [])
  }
  return row.id
}

export interface VisibleRow<T> {
  id: string
  start: number
  items: T[]
  index: number
  slot: number
}

// A measurement or resize can change capacity in the middle of a scroll.
// Keep every overlapping slot, reuse outgoing slots in DOM order, and
// allocate only the difference. IDs stay bounded by peak capacity.
function resizedSlots(previous: readonly VisibleRow<unknown>[], start: number, count: number): number[] {
  const slots = new Array<number>(count)
  const used = new Set<number>()
  const spare: number[] = []
  for (const row of previous) {
    used.add(row.slot)
    const position = row.index - start
    if (position >= 0 && position < count) slots[position] = row.slot
    else spare.push(row.slot)
  }
  let available = 0
  let fresh = 0
  for (let i = 0; i < count; i++) {
    if (slots[i] !== undefined) continue
    if (available < spare.length) slots[i] = spare[available++]
    else {
      while (used.has(fresh)) fresh++
      slots[i] = fresh++
    }
  }
  return slots
}

// At most one old row can still occupy a given logical index. Check
// identity as well as the height key: a note edit keeps the same ID.
export function visibleRows<T>(
  previous: VisibleRow<T>[] | undefined, grid: Layout, items: T[], start: number, count: number
): VisibleRow<T>[] {
  const priorStart = previous?.[0]?.index ?? 0
  const resized = previous?.length && count && previous.length !== count
    ? resizedSlots(previous, start, count) : undefined
  // Rotate positions, not slot IDs: after a resize the active IDs can be
  // sparse. On a full jump keep the existing DOM order without rotation.
  const distance = start - priorStart
  const base = Math.abs(distance) < count ? (distance + count) % count : 0
  const next = new Array<VisibleRow<T>>(count)
  let unchanged = previous?.length === count && priorStart === start
  for (let i = 0; i < count; i++) {
    const index = start + i
    const row = grid.rows[index]
    const slot = resized ? resized[i] : previous?.[(base + i) % count]?.slot ?? i
    const old = previous?.[index - priorStart]
    const id = gridRowId(grid, row)
    const end = Math.min(row.start + grid.columns, items.length)
    if (old && old.slot === slot && old.start === row.start && old.id === id &&
        old.items.length === end - row.start && old.items.every((item, j) => item === items[row.start + j])) {
      next[i] = old
    } else {
      unchanged = false
      next[i] = { id, start: row.start, items: items.slice(row.start, end), index, slot }
    }
  }
  return unchanged ? previous! : next
}

// Reordering can preserve a measured height only when the first key also
// matches. Still compare full row signatures for every possible hit.
function measuredStarts(previous: Layout, measurements: ReadonlyMap<string, number>): Set<ItemKey> | undefined {
  const starts = new Set<ItemKey>()
  const remaining = new Set(measurements.keys())
  for (const row of previous.rows) {
    if (!row.id || !remaining.delete(row.id)) continue
    const first = previous.keys[row.start]
    // JSON serializes all non-finite keys as null.
    if (typeof first === 'number' && !Number.isFinite(first)) return undefined
    starts.add(first)
    if (!remaining.size) return starts
  }
  // A queued measurement can belong to an older layout. Resolve all IDs then.
  return undefined
}

export function gridLayout<T>(
  previous: Layout | undefined,
  items: readonly T[],
  columns: number,
  itemKey?: (item: T, index: number) => ItemKey,
  itemExtra?: (item: T) => number,
  measurements?: ReadonlyMap<string, number>
): Layout {
  const length = items.length
  const prior = previous?.columns === columns && previous.keys.length === length ? previous : undefined
  let keys = prior?.keys ?? new Array<ItemKey>(length)
  let rows = prior?.rows ?? new Array<GridRow>(Math.ceil(length / columns))
  const defer = measurements?.size === 0
  // Avoid building an index when measurements are dense or only one row changes.
  let source = measurements?.size && measurements.size * 4 < rows.length ? previous : undefined
  let candidates: Set<ItemKey> | undefined
  const parts: ItemKey[] = []
  for (let start = 0, index = 0; start < length; start += columns, index++) {
    const end = Math.min(length, start + columns)
    let extra = 0
    let same = !!prior
    for (let i = start; i < end; i++) {
      const item = items[i]
      const key = itemKey?.(item, i) ?? i
      if (!prior || keys[i] !== key) {
        if (keys === prior?.keys) keys = keys.slice()
        keys[i] = key
        same = false
      }
      if (itemExtra) extra = Math.max(extra, itemExtra(item))
    }
    if (same && rows[index].extra === extra) continue
    if (rows === prior?.rows) rows = rows.slice()
    else if (source && measurements) {
      candidates = measuredStarts(source, measurements)
      source = undefined
    }
    const lazy = defer || (candidates && !candidates.has(keys[start]))
    rows[index] = { start, extra, id: lazy ? '' : signature(keys, start, end, extra, parts) }
  }
  // An immutable note/usage edit still reaches the visible slots via
  // props.items. Stable rows skip pruning sizes and rebuilding the tree.
  return prior && prior.rows === rows ? prior : { columns, keys, rows }
}

// Usually only a few rows have been measured. Stop as soon as every
// measured ID has been found, including after a sort or partial edit.
export function pruneMeasurements(rows: readonly GridRow[], sizes: Map<string, number>): void {
  if (!sizes.size) return
  if (!rows.length) {
    sizes.clear()
    return
  }
  if (sizes.size > rows.length) {
    const kept = new Set(rows.map(row => row.id))
    for (const id of sizes.keys()) if (!kept.has(id)) sizes.delete(id)
    return
  }
  const stale = new Set(sizes.keys())
  for (const row of rows) {
    if (!row.id) continue
    stale.delete(row.id)
    if (!stale.size) return
  }
  for (const id of stale) sizes.delete(id)
}
