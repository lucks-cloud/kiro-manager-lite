import { isTrashed } from './itemGroups'
import { keyIssueOf } from './refreshPolicy'
import type { Account, AccountGroup, AccountStoreData, KeyEntry, KeyGatewayData } from './types'

export interface QuotaStats {
  totalLimit: number
  totalUsed: number
  available: number
  excess: number
  percentUsed: number
  overQuotaCount: number
  validCount: number
}

interface Totals {
  count: number
  normal: number
  abnormal: number
  quota: QuotaStats
}

export interface AccountOverview extends Totals {
  kind: 'accountOverview'
  /** 包含回收站。旧版概览只对至少 128 条的表返回。 */
  size?: number
  /** 预览不能作为保存基线。 */
  activeRows?: Account[]
  groups?: AccountGroup[]
}

export interface KeyOverview extends Totals {
  kind: 'keyOverview'
  region: string
  activeKey?: KeyEntry
  groups?: AccountGroup[]
}

// 逐行限制可用量和进度，降档后的超额不能扣减另一条记录的可用量。
function totals(): Totals {
  return {
    count: 0, normal: 0, abnormal: 0,
    quota: { totalLimit: 0, totalUsed: 0, available: 0, excess: 0, percentUsed: 0, overQuotaCount: 0, validCount: 0 }
  }
}

function include(stats: QuotaStats, limit: number, used: number): number {
  if (!(limit > 0)) return 0
  stats.totalLimit += limit
  stats.totalUsed += used
  stats.available += Math.max(0, limit - used)
  if (used > limit) stats.overQuotaCount++
  stats.validCount++
  return Math.min(used, limit)
}

function finish(stats: QuotaStats, effective: number): void {
  stats.excess = stats.totalUsed - effective
  stats.percentUsed = stats.totalLimit > 0 ? effective / stats.totalLimit * 100 : 0
}

export function accountOverview(rows: readonly Account[]): Totals {
  const result = totals()
  let effective = 0
  for (const row of rows) {
    if (isTrashed(row)) continue
    result.count++
    if (row.status === 'active') {
      result.normal++
      effective += include(result.quota, row.usage.limit ?? 0, row.usage.current ?? 0)
    } else if (row.status === 'error' || row.status === 'banned') {
      result.abnormal++
    }
  }
  finish(result.quota, effective)
  return result
}

// With no current account the title bar needs no details. Keep full rows
// for legacy flags so the existing startup sync can normalize them.
export function initialAccounts(data: AccountStoreData): AccountOverview | AccountStoreData {
  if (data.accounts.length < 128 || data.activeAccountId != null ||
      data.accounts.some(row => row.isActive !== false || !!row.isActiveCli)) return data
  return { kind: 'accountOverview', size: data.accounts.length, ...accountOverview(data.accounts) }
}

export function keyOverview(data: Readonly<KeyGatewayData>): KeyOverview {
  const result = totals()
  let effective = 0
  for (const row of data.keys) {
    if (isTrashed(row)) continue
    result.count++
    if (keyIssueOf(row)) {
      result.abnormal++
      continue
    }
    if (row.lastCheckedAt) result.normal++
    effective += include(result.quota, row.totalCredits ?? 0, row.usedCredits ?? 0)
  }
  finish(result.quota, effective)
  return { kind: 'keyOverview', region: data.region, ...result }
}

/** 首页只用选中行和分组。遇到异常的旧数据时沿用整表路径。 */
export function initialKeys(data: Readonly<KeyGatewayData>): KeyOverview | Readonly<KeyGatewayData> {
  if (data.keys.length < 128) return data
  if (data.enabled === false) return keyOverview(data)
  const { activeKeyId, groups = [] } = data
  if (data.enabled !== true || typeof activeKeyId !== 'string' || !activeKeyId.trim() ||
      typeof data.region !== 'string' || !data.region.trim() || !Array.isArray(groups)) return data
  // 与 RowLookup.first 一致，不跳过同 ID 的第一条记录。
  let activeKey: KeyEntry | undefined
  for (const row of data.keys) {
    if (typeof row?.id !== 'string') return data
    if (!activeKey && row.id === activeKeyId) activeKey = row
  }
  if (!activeKey || isTrashed(activeKey) || (activeKey.trashedAt != null && !Number.isFinite(activeKey.trashedAt)) ||
      typeof activeKey.key !== 'string' || !activeKey.key.trim() ||
      typeof activeKey.region !== 'string' || !activeKey.region.trim() ||
      !Number.isSafeInteger(activeKey.createdAt)) return data
  return { ...keyOverview(data), activeKey, groups }
}
