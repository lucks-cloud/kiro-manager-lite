import { PROXY_DEFAULT_KEY_ID, type ProxyAccountUsage, type ProxyKeyStats, type ProxyKeyUsageRecord } from '../shared/types'

export interface AccountDelta {
  accountId: string
  email: string
  credits: number
  failed: boolean
  inputTokens: number
  outputTokens: number
  durationMs: number
  at: number
}

export type UsageLookup = (id: string) =>
  Pick<ProxyAccountUsage, 'lastUsedAt' | 'requests' | 'failed' | 'credits'> | undefined

type UsageEvent<T> =
  | { op: 'record'; usage: T; day: string; record: ProxyKeyUsageRecord }
  | { op: 'reset'; id: string }
  | { op: 'promote'; id: string; demotedId: string | null }

interface KeyTotals {
  total: ProxyKeyStats
  lastUsedAt?: number
}

export function emptyStats(): ProxyKeyStats {
  return { requests: 0, failed: 0, credits: 0, inputTokens: 0, outputTokens: 0 }
}

export function addStats(stats: ProxyKeyStats, record: ProxyKeyUsageRecord): void {
  stats.requests += 1
  if (!record.ok) stats.failed += 1
  stats.credits += record.credits
  stats.inputTokens += record.inputTokens
  stats.outputTokens += record.outputTokens
}

// 用量按本地日期归档。
function dayKey(at: number): string {
  const d = new Date(at)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function keyUsageRows<T extends KeyTotals>(
  data: () => { keys: Record<string, T> },
  create: (id: string) => T,
  rename: (entry: T, id: string) => T,
  changed: (event: UsageEvent<T>) => void
) {
  function recordKeyUsage(id: string, record: ProxyKeyUsageRecord): void {
    const { keys } = data()
    const usage = keys[id] ??= create(id)
    addStats(usage.total, record)
    usage.lastUsedAt = record.at
    changed({ op: 'record', usage, day: dayKey(record.at), record })
  }

  function resetProxyKeyUsage(id: string): void {
    delete data().keys[id]
    changed({ op: 'reset', id })
  }

  // Update the synchronous view before saving the selection. Publish its
  // corresponding history change after both profile writes, in the same turn.
  function stagePromotion(id: string, demotedId: string | null): () => void {
    const { keys } = data()
    const old = keys[PROXY_DEFAULT_KEY_ID]
    const selected = keys[id]
    delete keys[PROXY_DEFAULT_KEY_ID]
    delete keys[id]
    if (selected) keys[PROXY_DEFAULT_KEY_ID] = rename(selected, PROXY_DEFAULT_KEY_ID)
    if (old && demotedId) keys[demotedId] = rename(old, demotedId)
    return () => changed({ op: 'promote', id, demotedId })
  }

  return {
    keyUsage: () => data().keys,
    recordKeyUsage, resetProxyKeyUsage, stagePromotion
  }
}
