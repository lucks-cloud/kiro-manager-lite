// Lists are immutable. A field edit can reuse all positions as long as the
// id stays put. Store positions only, so a replaced row is never read back.
export class RowLookup<T extends { id: string }> {
  private readonly indexes = new WeakMap<readonly T[], Map<string, number>>()

  private positions(rows: readonly T[]): Map<string, number> {
    let positions = this.indexes.get(rows)
    if (!positions) {
      positions = new Map()
      for (let i = 0; i < rows.length; i++) positions.set(rows[i].id, i)
      this.indexes.set(rows, positions)
    }
    return positions
  }

  get(rows: readonly T[], id: string): T | undefined {
    const index = this.positions(rows).get(id)
    return index === undefined ? undefined : rows[index]
  }

  // Key entries use find() semantics. Accounts use the last duplicate
  // for display, but both stores historically edited the first match.
  first(rows: readonly T[], id: string | null | undefined): T | undefined {
    if (id == null) return undefined
    const index = this.firstPosition(rows, id)
    return index === undefined ? undefined : rows[index]
  }

  firstPosition(rows: readonly T[], id: string): number | undefined {
    const positions = this.positions(rows)
    if (positions.size === rows.length) return positions.get(id)
    const first = rows.findIndex(row => row.id === id)
    return first === -1 ? undefined : first
  }

  patch(rows: readonly T[], id: string, changes: Partial<T>): T[] | undefined {
    return this.update(rows, id, current => ({ ...current, ...changes }))
  }

  replace(rows: readonly T[], id: string, entry: T): T[] | undefined {
    return this.update(rows, id, () => entry)
  }

  /** Only after applying a validated field batch with identical IDs at every position. */
  reusePositions(rows: readonly T[], next: readonly T[]): void {
    const positions = this.indexes.get(rows)
    if (positions && next.length === rows.length) this.indexes.set(next, positions)
  }

  private update(rows: readonly T[], id: string, change: (row: T) => T): T[] | undefined {
    const index = this.firstPosition(rows, id)
    if (index === undefined) return undefined
    const entry = change(rows[index])
    const next = rows.slice()
    next[index] = entry
    if (entry.id === id) this.indexes.set(next, this.positions(rows))
    return next
  }
}
