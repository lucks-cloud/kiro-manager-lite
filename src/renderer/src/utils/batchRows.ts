import { action, createAtom, observable, type IAtom } from 'mobx'

type RowState = 'pending' | 'running' | 'ok' | 'fail' | 'skipped'

export interface BatchRow {
  state: RowState
  error?: string
}

export type BatchStats = Record<'total' | RowState, number>

export interface BatchTable<T extends BatchRow> {
  readonly rows: T[]
  readonly stat: Readonly<BatchStats>
  reset: (items: T[]) => void
  setState: (row: T, next: T['state'], fields?: Partial<Omit<T, 'state'>>) => void
}

const observers = new WeakMap<BatchRow, IAtom>()

/** 只为正在渲染的行创建订阅。行移出视口时释放，滚回时读取最新字段。 */
export function observeBatchRow<T extends BatchRow>(row: T): T {
  let signal = observers.get(row)
  if (!signal) {
    signal = createAtom('batch row', undefined, () => observers.delete(row))
    observers.set(row, signal)
  }
  signal.reportObserved()
  return row
}

/** 接管弹窗生成的任务行。状态、结果和统计在同一事务中更新。 */
export function createBatchRows<T extends BatchRow>(initial: T[]): BatchTable<T> {
  const stat = observable({ total: 0, pending: 0, running: 0, ok: 0, fail: 0, skipped: 0 })
  const rows = observable.box<T[]>([], { deep: false })
  const reset = action((items: T[]) => {
    const counts: BatchStats = { total: items.length, pending: 0, running: 0, ok: 0, fail: 0, skipped: 0 }
    for (const item of items) counts[item.state]++
    rows.set(items)
    Object.assign(stat, counts)
  })
  const setState = action((row: T, next: T['state'], fields?: Partial<Omit<T, 'state'>>) => {
    if (row.state === next && !fields) return
    if (row.state !== next) {
      stat[row.state]--
      stat[next]++
    }
    if (fields) Object.assign(row, fields)
    row.state = next
    observers.get(row)?.reportChanged()
  })
  reset(initial)
  return {
    get rows() {
      return rows.get()
    },
    stat,
    reset,
    setState
  }
}
