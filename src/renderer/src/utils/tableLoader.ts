import type { AccountOverview, KeyOverview } from '@shared/overview'
import type { AccountStoreData, IpcResult, KeyGatewayData } from '@shared/types'

type Mode = 'overview' | 'rows' | undefined
type Table = 'accounts' | 'keys'
type Rows<T> = T extends 'accounts' ? AccountStoreData : KeyGatewayData
type Preview<T> = T extends 'accounts' ? AccountOverview : KeyOverview
type Data<T> = Rows<T> | Preview<T>

/** 首页、路由和自动任务共用一次明细读取。导入等操作先返回新整表时，忽略迟到的旧快照。 */
export class TableLoader<T extends Table> {
  private pending?: Promise<void>
  private state: 'initial' | 'overview' | 'rows' = 'initial'

  constructor(
    private readonly table: T,
    private readonly read: (mode: Mode) => Promise<IpcResult<Data<T>>>,
    private readonly display: (data: Data<T>) => void,
    private readonly failure: () => string
  ) {}

  get loaded(): boolean {
    return this.state === 'rows'
  }

  private isFull(data: Data<T>): data is Rows<T> {
    return this.table in data && Array.isArray(Reflect.get(data, this.table))
  }

  replace(data: Rows<T>): void {
    this.state = 'rows'
    this.display(data)
  }

  start(overview: boolean): Promise<void> {
    if (this.pending) return this.pending
    if (this.state !== 'initial') return Promise.resolve()
    return this.request(overview ? 'overview' : undefined)
  }

  async ensureRows(): Promise<void> {
    if (this.pending) await this.pending
    if (this.state === 'rows') return
    // 没有成功读取过首页时仍用完整启动请求，正常补齐历史。
    await this.request(this.state === 'overview' ? 'rows' : undefined)
  }

  private request(mode: Mode): Promise<void> {
    return this.pending ??= this.read(mode).then(result => {
      if (this.state === 'rows') return
      const data = result.data
      if (!result.success || !data) throw Error(result.error || this.failure())
      if (this.isFull(data)) this.replace(data)
      else if (mode === 'overview' && 'kind' in data &&
               data.kind === (this.table === 'accounts' ? 'accountOverview' : 'keyOverview')) {
        this.state = 'overview'
        this.display(data)
      } else throw Error(this.failure())
    }).finally(() => { this.pending = undefined })
  }
}
