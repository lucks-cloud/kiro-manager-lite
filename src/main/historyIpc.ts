import { handle, ok } from './ipcCore'
import type { AccountUsage, RefreshTaskLog, RefreshTaskScope } from '../shared/types'
import {
  appendUsagePoint,
  clearUsageHistory,
  getRecentUsage,
  getUsageHistory,
  pollRecentUsage
} from './usageHistory'
import {
  abortStaleRefreshTaskLogs,
  clearRefreshTaskLogs,
  getRefreshTaskLogs,
  upsertRefreshTaskLog
} from './refreshTaskLog'

import { getGatewayStats, pollGatewayStats, resetGatewayStats } from './gatewayCounter'
import { getPoints } from './gatewayHistory'

import { clearOutboundDomains, listOutboundDomains, listOutboundEvents } from './outboundLog'

export function registerHistoryIpc(): void {
  // 出站域名统计：去重域名列表 / 明细事件（可按域名过滤）/ 清空
  handle('tools:outbound-domains', () => ok(listOutboundDomains()))
  handle('tools:outbound-events', (_e, host?: string) =>
    ok(listOutboundEvents(typeof host === 'string' && host ? host : undefined))
  )
  handle('tools:outbound-clear', () => {
    clearOutboundDomains()
    return ok()
  })

  handle('key-gateway:stats', (_e, since?: number) => ({ success: true, ...pollGatewayStats(since) }))
  handle('key-gateway:stats-reset', (_e, keyId?: string) => {
    resetGatewayStats(keyId)
    return ok(getGatewayStats())
  })
  /** 某个 Key 的调用历史（按分钟聚合），用于画请求 / 成功率 / 积分曲线 */
  handle('key-gateway:history', (_e, keyId: string) => ok(getPoints(keyId)))

  // 积分变化日志
  handle('usage:history', (_e, accountId: string, mode?: 'columns') => ok(getUsageHistory(accountId, mode)))
  handle('usage:recent', (event, ids: string[] | null, revision?: number) => {
    if (ids !== null && (!Array.isArray(ids) || ids.some(id => typeof id !== 'string'))) {
      throw Error('Invalid usage subjects')
    }
    if (revision === undefined) return ok(getRecentUsage(ids ?? []))
    return { success: true, ...pollRecentUsage(event.sender.id, ids, revision) }
  })

  handle('usage:record', (_e, batch: string | [string, AccountUsage][], point?: AccountUsage) => {
    if (typeof batch === 'string' && point) return ok({ recorded: appendUsagePoint(batch, point) })
    if (!Array.isArray(batch) || point !== undefined || batch.some(row =>
      !Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' ||
      !row[0] || !row[1] || typeof row[1] !== 'object' || Array.isArray(row[1])
    )) throw Error('Invalid usage batch')
    let recorded = false
    for (const [id, usage] of batch) {
      if (appendUsagePoint(id, usage)) recorded = true
    }
    return ok({ recorded })
  })

  handle('usage:clear-history', (_e, accountId: string) =>
    ok({ cleared: clearUsageHistory(accountId) })
  )

  // 账号刷新任务日志
  handle('refresh-log:list', (_e, mode?: 'summary' | 'detail', id?: string) =>
    ok(getRefreshTaskLogs(mode, id))
  )
  handle('refresh-log:abort-stale', (_e, keepIds: string[], mode?: 'cleanup') =>
    ok(abortStaleRefreshTaskLogs(Array.isArray(keepIds) ? keepIds : [], mode))
  )
  handle('refresh-log:upsert', (_e, entry: RefreshTaskLog, offset?: number) =>
    ok({ savedItems: upsertRefreshTaskLog(entry, offset) })
  )
  handle('refresh-log:clear', (_e, scope?: RefreshTaskScope) =>
    ok({ cleared: clearRefreshTaskLogs(scope === 'account' || scope === 'apikey' ? scope : undefined) })
  )
}
