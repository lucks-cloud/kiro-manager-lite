import type { Account, AccountStoreData, KeyEntry, KeyGatewayData } from './types'

/** 行数和顺序不变时只传变动字段。行号与 id 同时验证，兼容历史数据中的重复 id。 */
interface RowChanges {
  size: number
  rows: {
    index: number
    id: string
    set: Record<string, unknown>
    remove: string[]
  }[]
}

export interface AccountChanges extends RowChanges {
  kind: 'accountFields'
  fields: Pick<AccountStoreData, 'groups' | 'activeAccountId'>
}

export interface AccountAppend {
  kind: 'accountAppend'
  size: number
  ids: string[]
  rows: Account[]
}

export interface KeyChanges extends RowChanges {
  kind: 'keyFields'
  fields: Pick<KeyGatewayData, 'groups'>
}

export type KeyEditResult = KeyGatewayData | KeyChanges
export type AccountSave = AccountStoreData | AccountChanges | AccountAppend

const editable = ['note', 'groupId', 'groupIds', 'trashedAt'] as const
const allowedKeyField = (key: string) => editable.some(name => name === key)

function allowed(key: string): boolean {
  return !!key && !['id', '__proto__', 'constructor', 'prototype'].includes(key)
}

/** 调用方只替换数组和变动的行，不就地改写。这里只处理行数和顺序不变的修改。 */
export function accountChanges(before: AccountStoreData, next: AccountStoreData): AccountChanges | undefined {
  const size = next.accounts.length
  if (before.version !== next.version || before.accounts.length !== size) return
  const rows: AccountChanges['rows'] = []
  const fields: AccountChanges['fields'] = {}
  if (before.groups !== next.groups) fields.groups = next.groups ?? []
  if (before.activeAccountId !== next.activeAccountId) fields.activeAccountId = next.activeAccountId ?? null
  if (before.accounts !== next.accounts) {
    for (let index = 0; index < size; index++) {
      const prev = before.accounts[index]
      const item = next.accounts[index]
      if (prev === item) continue
      if (!item?.id || item.id !== prev?.id) return
      const set: Record<string, unknown> = {}
      const remove: string[] = []
      const keys = Object.keys(prev)
      for (const key of Object.keys(item)) if (!Object.hasOwn(prev, key)) keys.push(key)
      for (const key of keys) {
        const old = Object.hasOwn(prev, key) ? prev[key as keyof typeof prev] : undefined
        const value = Object.hasOwn(item, key) ? item[key as keyof typeof item] : undefined
        if (Object.is(old, value)) continue
        if (!allowed(key)) return
        if (value === undefined) remove.push(key)
        else set[key] = value
      }
      if (remove.length || Object.keys(set).length) rows.push({ index, id: item.id, set, remove })
    }
  }
  return { kind: 'accountFields', size, rows, fields }
}

function check(valid: boolean, error = 'Invalid row changes'): asserts valid {
  if (!valid) throw new Error(error)
}

function record(value: unknown): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function addId(seen: Set<string>, id: unknown): boolean {
  if (typeof id !== 'string' || !id.trim() || seen.has(id)) return false
  seen.add(id)
  return true
}

function regularAccountTable(data: AccountStoreData): boolean {
  return data.version === 1 && Array.isArray(data.accounts) &&
    (data.groups === undefined || Array.isArray(data.groups)) &&
    (data.activeAccountId == null || typeof data.activeAccountId === 'string')
}

export function canAppendAccounts(data: AccountStoreData): boolean {
  return regularAccountTable(data) &&
    Object.keys(data).every(k => ['version', 'accounts', 'activeAccountId', 'groups'].includes(k))
}

/** 只有原表和表头均未编辑的纯追加才省略旧行。小表仍走完整快照。 */
export function accountAppend(before: AccountStoreData, next: AccountStoreData): AccountAppend | undefined {
  const size = before.accounts.length
  if (size < 128 || next.accounts.length <= size || before.activeAccountId !== next.activeAccountId ||
    before.groups !== next.groups || !canAppendAccounts(before) || !canAppendAccounts(next)) return
  const ids: string[] = []
  const seen = new Set<string>()
  for (let i = 0; i < next.accounts.length; i++) {
    const row = next.accounts[i]
    if (!row || !addId(seen, row.id)) return
    if (i < size) {
      if (row !== before.accounts[i]) return
      ids.push(row.id)
    }
  }
  return { kind: 'accountAppend', size, ids, rows: next.accounts.slice(size) }
}

/** 只按顺序校验旧行 ID。已有行、表头和扩展字段一律取当前快照，避免覆盖并发修改。 */
export function applyAccountAppend(current: AccountStoreData, input: AccountAppend): AccountStoreData {
  check(input?.kind === 'accountAppend' && Object.keys(input).length === 4)
  const { size, ids, rows } = input
  check(Number.isSafeInteger(size) && size > 0 && Array.isArray(ids) && ids.length === size)
  check(Array.isArray(rows) && rows.length > 0)
  check(regularAccountTable(current) && current.accounts.length === size, 'Account table changed')
  const seen = new Set<string>()
  for (let i = 0; i < size; i++) {
    check(addId(seen, ids[i]))
    check(current.accounts[i]?.id === ids[i], 'Account table changed')
  }
  for (const row of rows) check(record(row) && addId(seen, row.id))
  return { ...current, accounts: current.accounts.concat(rows) }
}

/** 对最新快照应用整批修改。校验失败时不触碰原表，也不以旧整表重试。 */
function applyRows<T extends { id: string }>(
  current: T[],
  changes: AccountChanges | KeyChanges
): T[] {
  const keys = changes.kind === 'keyFields'
  const permitted = keys ? allowedKeyField : allowed
  const stale = keys ? 'Key table changed' : 'Account table changed'
  check(Object.keys(changes).length === 4)
  const { size, rows, fields } = changes
  check(Number.isSafeInteger(size) && size >= 0 && Array.isArray(rows) && record(fields))
  check(size === current.length, stale)
  for (const [key, value] of Object.entries(fields)) {
    check((key === 'groups' && Array.isArray(value)) ||
      (!keys && key === 'activeAccountId' && (value === null || typeof value === 'string')))
  }
  const nextRows = rows.length ? current.slice() : current
  let previous = -1
  for (const edit of rows) {
    check(record(edit) && Object.keys(edit).length === 4)
    const { index, id, set, remove } = edit
    check(Number.isSafeInteger(index) && index > previous && typeof id === 'string' && !!id)
    previous = index
    check(index < size && nextRows[index]?.id === id, stale)
    check(record(set) && Object.keys(set).every(permitted) && Array.isArray(remove))
    const next = { ...nextRows[index], ...set }
    for (const key of remove) {
      check(typeof key === 'string' && permitted(key) && !Object.hasOwn(set, key))
      Reflect.deleteProperty(next, key)
    }
    nextRows[index] = next
  }
  return nextRows
}

export function applyAccountChanges(current: AccountStoreData, changes: AccountChanges): AccountStoreData {
  check(changes?.kind === 'accountFields')
  const accounts = applyRows(current.accounts, changes)
  return { ...current, accounts, ...changes.fields }
}

export function applyKeyChanges(current: KeyGatewayData, changes: KeyChanges): KeyGatewayData {
  check(changes?.kind === 'keyFields')
  const keys = applyRows(current.keys, changes)
  return { ...current, keys, ...changes.fields }
}

const localKeyFields = [...editable, 'lastChatError', 'lastChatCheckedAt', 'modelCount'] as const

/** 刷新回复可能比备注、分组或测活回复晚到。只接收同一条记录的新用量。 */
export function mergeKeyUsage(current: KeyEntry, entry: KeyEntry, importing = false): KeyEntry {
  if (current.id !== entry.id || current.key !== entry.key || current.region !== entry.region) return current
  // 导入查模型期间可能已完成下一轮用量刷新，两个结果独立合并。
  const initialCount = importing && current.modelCount === undefined && entry.modelCount !== undefined
  if ((current.lastCheckedAt ?? 0) > (entry.lastCheckedAt ?? 0)) {
    return initialCount ? { ...current, modelCount: entry.modelCount } : current
  }
  let next = entry
  for (const field of localKeyFields) {
    // 只有首次校验会随用量返回模型数，之后的用量响应不能覆盖独立查询的结果。
    if (field === 'modelCount' && initialCount) continue
    if (current[field] === entry[field]) continue
    if (next === entry) next = { ...entry }
    if (current[field] === undefined) Reflect.deleteProperty(next, field)
    else Reflect.set(next, field, current[field])
  }
  return next
}
