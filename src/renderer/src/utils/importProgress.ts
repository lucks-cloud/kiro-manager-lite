import { action } from 'mobx'
import { createBatchRows, type BatchRow, type BatchTable } from './batchRows'

/** 行号固定为源数据中的位置，不随筛选、并发完成顺序或重试改变。 */
export interface ImportRow extends BatchRow {
  index: number
  email?: string
  apiKey?: string
  provider?: string
  region?: string
  tier?: string
}

type ImportUpdate = Omit<ImportRow, 'index' | 'apiKey'>
export type ImportReporter<T = number> = (id: T, update: ImportUpdate) => void

export type ImportFilter = 'all' | 'ok' | 'skipped' | 'fail'

/** 导入顺序固定。按状态变化累计数量，只为可见行跟踪内容变化。 */
export class ImportProgress {
  private readonly batch: BatchTable<ImportRow>

  constructor(readonly rows: ImportRow[]) {
    this.batch = createBatchRows(rows)
  }

  get counts() {
    return this.batch.stat
  }

  update(row: ImportRow, patch: ImportUpdate): void {
    this.batch.setState(row, patch.state, patch)
  }

  failUnfinished = action((rows: ImportRow[], error: string): void => {
    for (const row of rows) {
      if (row.state === 'pending' || row.state === 'running') this.update(row, { state: 'fail', error })
    }
  })

  visible(filter: ImportFilter): ImportRow[] {
    if (filter === 'all' || this.counts[filter] === this.rows.length) return this.rows
    return this.counts[filter] ? this.rows.filter(row => row.state === filter) : []
  }
}
