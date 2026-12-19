interface Positions {
  last: Map<string, number>
  firstDuplicate?: Map<string, number>
}

/** 同一位置的字段更新复用索引，按位置读取当前快照的行对象。 */
export class RowLookup<T extends { id: string }> {
  private readonly indexes = new WeakMap<readonly T[], Positions>()

  private positions(rows: readonly T[]): Positions {
    const cached = this.indexes.get(rows)
    if (cached) return cached
    const last = new Map<string, number>()
    rows.forEach((row, index) => last.set(row.id, index))
    const positions: Positions = { last }
    // 仅重复 ID 需要记录首个位置。展示取最后一条，编辑与 Key 查询取第一条。
    if (last.size !== rows.length) {
      const first = new Map<string, number>()
      rows.forEach(({ id }, index) => {
        if (last.get(id) !== index && !first.has(id)) first.set(id, index)
      })
      positions.firstDuplicate = first
    }
    this.indexes.set(rows, positions)
    return positions
  }

  get(rows: readonly T[], id: string): T | undefined {
    const index = this.positions(rows).last.get(id)
    return index === undefined ? undefined : rows[index]
  }

  first(rows: readonly T[], id: string | null | undefined): T | undefined {
    if (id == null) return undefined
    const index = this.firstPosition(rows, id)
    return index === undefined ? undefined : rows[index]
  }

  firstPosition(rows: readonly T[], id: string): number | undefined {
    const { firstDuplicate, last } = this.positions(rows)
    return firstDuplicate?.get(id) ?? last.get(id)
  }

  /** 分组或字段更新不改变 ID 和位置时，沿用同一份索引。 */
  reusePositions(rows: readonly T[], next: readonly T[]): void {
    const positions = this.indexes.get(rows)
    if (positions && next.length === rows.length) this.indexes.set(next, positions)
  }

  /** 共享快照只读。首次写入复制数组，连续回填只替换变动行，读出快照后再次写入时重新复制。 */
  edit(rows: T[]) {
    let shared = true
    return {
      get: (id: string) => this.get(rows, id),
      update: (id: string, change: (row: T) => T): boolean => {
        const index = this.firstPosition(rows, id)
        if (index === undefined) return false
        const row = rows[index]!
        const entry = change(row)
        if (entry === row) return false
        if (shared || entry.id !== id) {
          const copy = rows.slice()
          if (entry.id === id) this.reusePositions(rows, copy)
          rows = copy
          shared = false
        }
        rows[index] = entry
        return true
      },
      snapshot(): T[] {
        shared = true
        return rows
      }
    }
  }
}
