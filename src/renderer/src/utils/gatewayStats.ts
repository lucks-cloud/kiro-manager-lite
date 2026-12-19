import type { KeyGatewayUsageStats as Stats } from '@shared/types'

function unchanged(a: Stats, b: Stats): boolean {
  return a.requests === b.requests && a.succeeded === b.succeeded && a.failed === b.failed &&
    a.auxRequests === b.auxRequests && a.auxFailed === b.auxFailed && a.rpm === b.rpm &&
    a.metered === b.metered && a.meteredUnit === b.meteredUnit && a.lastRequestAt === b.lastRequestAt
}

// Electron can freeze bridge values. Copy only on change and keep unchanged
// object identities, avoiding JSON copies and rerenders on idle polls.
export function mergeGatewayStats(
  previous: Record<string, Stats>,
  incoming: Record<string, Stats>,
  partial = false
): Record<string, Stats> {
  let result: Record<string, Stats> | undefined
  for (const id in incoming) {
    const next = incoming[id]
    const old = previous[id]
    if (!next || next === old || (old && unchanged(old, next))) continue
    result ??= { ...previous }
    result[id] = next
  }
  // Omitted rows in an incremental reply are unchanged, not deleted.
  if (partial) return result ?? previous
  for (const id in previous) {
    if (Object.hasOwn(incoming, id)) continue
    result ??= { ...previous }
    delete result[id]
  }
  return result ?? previous
}
