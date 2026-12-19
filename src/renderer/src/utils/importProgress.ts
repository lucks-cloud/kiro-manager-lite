/** 行号固定为源数据中的位置，不随筛选、并发完成顺序或重试改变。 */
export interface ImportRow {
  index: number
  state: 'pending' | 'running' | 'ok' | 'skipped' | 'fail'
  email?: string
  apiKey?: string
  provider?: string
  region?: string
  tier?: string
  error?: string
}

type ImportUpdate = Omit<ImportRow, 'index' | 'apiKey'>
export type ImportReporter<T = number> = (id: T, update: ImportUpdate) => void

export function failUnfinished(rows: ImportRow[], error: string): void {
  for (const row of rows) {
    if (row.state !== 'pending' && row.state !== 'running') continue
    row.state = 'fail'
    row.error = error
  }
}
