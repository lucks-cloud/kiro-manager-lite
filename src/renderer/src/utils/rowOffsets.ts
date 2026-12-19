// Fenwick tree. Layout changes touch only the measured rows, even after a long jump.
export class RowOffsets {
  private readonly tree: Float64Array
  private readonly step: number

  constructor(readonly length: number, sizeAt: (index: number) => number) {
    // 树以 1 为起点，所有内部下标都在 [1, length] 内。
    this.tree = new Float64Array(length + 1)
    this.step = length ? 2 ** Math.floor(Math.log2(length)) : 0
    for (let i = 1; i <= length; i++) {
      const sum = this.tree[i]! + sizeAt(i - 1)
      this.tree[i] = sum
      const parent = i + (i & -i)
      if (parent <= length) this.tree[parent]! += sum
    }
  }

  add(index: number, delta: number): void {
    if (!Number.isInteger(index) || index < 0 || !delta) return
    for (let i = index + 1; i <= this.length; i += i & -i) this.tree[i]! += delta
  }

  offset(end: number): number {
    let value = 0
    for (let i = Math.min(end, this.length); i > 0; i -= i & -i) value += this.tree[i]!
    return value
  }

  rowAt(y: number): number {
    let index = 0
    for (let bit = this.step; bit > 0; bit >>= 1) {
      const next = index + bit
      if (next >= this.length) continue
      const size = this.tree[next]!
      if (size <= y) {
        y -= size
        index = next
      }
    }
    return index
  }
}

// 起点由行号和列数决定。未进入视口的行仅记录额外高度，不为每行创建对象。
type ItemKey = number | string
interface Layout {
  columns: number
  keys: ItemKey[]
  ids: string[]
  extras?: number[]
}

function signature(keys: ItemKey[], start: number, end: number, extra: number, parts: ItemKey[]): string {
  parts.length = 0
  for (let i = start; i < end; i++) parts.push(keys[i]!)
  parts.push(extra)
  return JSON.stringify(parts)
}

/** 测量值同时依赖整行成员和错误提示的预估高度。 */
export function gridRowId(layout: Layout, index: number): string {
  const { ids, keys, columns, extras } = layout
  const start = index * columns
  return ids[index] ||= signature(keys, start, Math.min(start + columns, keys.length), extras?.[index] ?? 0, [])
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
    const recycled = spare[available]
    if (recycled !== undefined) {
      slots[i] = recycled
      available++
    } else {
      while (used.has(fresh)) fresh++
      slots[i] = fresh++
    }
  }
  return slots
}

// At most one old row can still occupy a given logical index. Check
// identity as well as the height key: a note edit keeps the same ID.
export function visibleRows<T>(
  previous: VisibleRow<T>[] | undefined, grid: Layout, items: readonly T[], start: number, count: number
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
    if (index < 0 || index >= grid.ids.length) return next.slice(0, i)
    const rowStart = index * grid.columns
    const slot = resized?.[i] ?? previous?.[(base + i) % count]?.slot ?? i
    const old = previous?.[index - priorStart]
    const id = gridRowId(grid, index)
    const end = Math.min(rowStart + grid.columns, items.length)
    if (old && old.slot === slot && old.start === rowStart && old.id === id &&
        old.items.length === end - rowStart && old.items.every((item, j) => item === items[rowStart + j])) {
      next[i] = old
    } else {
      unchanged = false
      next[i] = { id, start: rowStart, items: items.slice(rowStart, end), index, slot }
    }
  }
  return unchanged && previous ? previous : next
}

// Reordering can preserve a measured height only when the first key also
// matches. Still compare full row signatures for every possible hit.
function measuredStarts(previous: Layout, measurements: ReadonlyMap<string, number>): Set<ItemKey> | undefined {
  const starts = new Set<ItemKey>()
  const remaining = new Set(measurements.keys())
  for (let i = 0; i < previous.ids.length; i++) {
    const id = previous.ids[i]
    if (!id || !remaining.delete(id)) continue
    const first = previous.keys[i * previous.columns]
    // JSON serializes all non-finite keys as null.
    if (first === undefined || (typeof first === 'number' && !Number.isFinite(first))) return undefined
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
  let ids = prior?.ids ?? new Array<string>(Math.ceil(length / columns))
  let extras = prior?.extras
  const defer = measurements?.size === 0
  // Avoid building an index when measurements are dense or only one row changes.
  let source = measurements?.size && measurements.size * 4 < ids.length ? previous : undefined
  let candidates: Set<ItemKey> | undefined
  const parts: ItemKey[] = []
  for (let start = 0, index = 0; start < length; start += columns, index++) {
    const end = Math.min(length, start + columns)
    let extra = 0
    let same = !!prior
    for (let i = start; i < end; i++) {
      const item = items[i]!
      const key = itemKey?.(item, i) ?? i
      if (!prior || keys[i] !== key) {
        if (keys === prior?.keys) keys = keys.slice()
        keys[i] = key
        same = false
      }
      if (itemExtra) extra = Math.max(extra, itemExtra(item))
    }
    if ((extras?.[index] ?? 0) !== extra) {
      if (!extras) extras = new Array<number>(ids.length).fill(0)
      else if (extras === prior?.extras) extras = extras.slice()
      extras[index] = extra
      same = false
    }
    if (same) continue
    if (ids === prior?.ids) ids = ids.slice()
    else if (source && measurements) {
      candidates = measuredStarts(source, measurements)
      source = undefined
    }
    const lazy = defer || (candidates && !candidates.has(keys[start]!))
    ids[index] = lazy ? '' : signature(keys, start, end, extra, parts)
  }
  // An immutable note/usage edit still reaches the visible slots via
  // props.items. Stable rows skip pruning sizes and rebuilding the tree.
  return prior && prior.ids === ids ? prior : { columns, keys, ids, extras }
}

// Usually only a few rows have been measured. Stop as soon as every
// measured ID has been found, including after a sort or partial edit.
export function pruneMeasurements(ids: readonly string[], sizes: Map<string, number>): void {
  if (!sizes.size) return
  if (!ids.length) {
    sizes.clear()
    return
  }
  if (sizes.size > ids.length) {
    const kept = new Set(ids)
    for (const id of sizes.keys()) if (!kept.has(id)) sizes.delete(id)
    return
  }
  const stale = new Set(sizes.keys())
  for (const id of ids) {
    if (!id) continue
    stale.delete(id)
    if (!stale.size) return
  }
  for (const id of stale) sizes.delete(id)
}
