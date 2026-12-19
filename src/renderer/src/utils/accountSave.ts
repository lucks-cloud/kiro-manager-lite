import { toRaw } from 'vue'
import {
  accountAppend, accountChanges, canAppendAccounts, type AccountAppend, type AccountSave
} from '../../../shared/rowChanges'
import type { AccountStoreData, IpcResult } from '../../../shared/types'
import { isPlainData, toPlain } from './ipc'

function fullSnapshot(snapshot: AccountStoreData): AccountStoreData {
  const list = toRaw(snapshot.accounts)
  if (Object.getPrototypeOf(list) !== Array.prototype || !list.every((row) => isPlainData(row))) {
    return toPlain(snapshot)
  }
  return { ...snapshot, accounts: list, groups: toPlain(snapshot.groups ?? []) }
}

/** 两端序列化对象时键顺序可能不同。数组仍逐项按顺序比较。 */
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameJson(v, b[i]))
  }
  if (Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length &&
    keys.every(k => Object.hasOwn(b, k) && sameJson(Reflect.get(a, k), Reflect.get(b, k)))
}

/** 只和已确认的快照比较，写入失败后的下一次保存仍包含未确认的修改。 */
export class AccountWriter {
  private confirmed?: AccountStoreData
  private allowAppend = false
  private unconfirmed?: { snapshot: AccountStoreData; absent: boolean }
  private pending?: Promise<boolean>
  private generation = 0

  constructor(
    private send: (payload: AccountSave) => Promise<IpcResult>,
    private read?: () => Promise<IpcResult<AccountStoreData>>
  ) {}

  reset(snapshot: AccountStoreData, source = snapshot): void {
    this.generation++
    this.confirmed = snapshot
    this.unconfirmed = undefined
    // 加载器会统一版本、补默认值和排序分组。旧表需要下一次整表保存来完成归一化。
    const groups = toRaw(snapshot.groups ?? [])
    this.allowAppend = canAppendAccounts(source) &&
      (source.activeAccountId ?? null) === (snapshot.activeAccountId ?? null) &&
      (source.groups?.length ?? 0) === groups.length && groups.every((g, i) => toRaw(g) === source.groups?.[i])
  }

  private async writeAppend(append: AccountAppend, snapshot: AccountStoreData, generation: number): Promise<boolean> {
    const pending = { snapshot, absent: false }
    this.unconfirmed = pending
    const payload = toPlain(append)
    let saved = false
    try {
      saved = (await this.send(payload)).success
    } catch {
      // 可能已提交但回执丢失，和失败回执一样只读核对一次。
    }
    if (generation !== this.generation) return false
    if (!saved) {
      const result = await this.read?.()
      if (generation !== this.generation || !result?.success) return false
      const rows = result.data?.accounts
      if (!Array.isArray(rows) || !payload.ids.every((id, i) => rows[i]?.id === id)) return false
      pending.absent = rows.length === payload.size
      if (rows.length !== payload.size + payload.rows.length ||
        !payload.rows.every((row, i) => sameJson(row, rows[payload.size + i]))) return false
    }
    // 只确认本次提交，保留本地基线，不以回读结果替换旧行或表头。
    this.confirmed = snapshot
    this.unconfirmed = undefined
    return true
  }

  save(snapshot: AccountStoreData): Promise<boolean> {
    const generation = this.generation
    const write = async (): Promise<boolean> => {
      if (generation !== this.generation) return false
      try {
        const append = this.allowAppend && this.confirmed && accountAppend(this.confirmed, snapshot)
        if (append) return await this.writeAppend(append, snapshot, generation)
        if (this.unconfirmed) {
          // 只有读回证明原表仍在时，下一次显式保存才能先追加最新的新行，再保存混合编辑。
          const before = this.confirmed
          if (!before || !this.unconfirmed.absent ||
            !this.unconfirmed.snapshot.accounts.every((row, i) => row.id === snapshot.accounts[i]?.id)) return false
          const added = { ...before, accounts: before.accounts.concat(snapshot.accounts.slice(before.accounts.length)) }
          const retry = accountAppend(before, added)
          if (!retry || !(await this.writeAppend(retry, added, generation)) || generation !== this.generation) return false
        }
        const changes = this.confirmed && accountChanges(this.confirmed, snapshot)
        if (!changes || changes.rows.length || Object.keys(changes.fields).length) {
          const result = await this.send(changes ? toPlain(changes) : fullSnapshot(snapshot))
          if (!result.success || generation !== this.generation) return false
          if (!changes) this.allowAppend = true
        }
        if (generation !== this.generation) return false
        this.confirmed = snapshot
        return true
      } catch {
        return false
      }
    }
    const operation = this.pending ? this.pending.then(write) : write()
    this.pending = operation
    void operation.then(() => {
      if (this.pending === operation) this.pending = undefined
    })
    return operation
  }
}
