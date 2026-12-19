import { log } from './logger'
import {
  addPoint,
  clearGatewayHistories,
  clearGatewayHistory,
  markStatsChanged,
  readGatewayTotals,
  getTotals,
  setTotals
} from './gatewayHistory'
import type { KeyGatewayUsageStats } from '../shared/types'

/** RPM 统计窗口 */
const RPM_WINDOW_MS = 60_000

/** 只有 RPM 需要进程内状态：keyId -> 最近一分钟内的对话请求时间戳 */
const recentByKey = new Map<string, number[]>()
/** 已删除的 Key：阻止删除前尚未结束的流式响应把统计重新写回磁盘。 */
export const discardedKeys = new Set<string>()

function recentFor(keyId: string): number[] {
  let list = recentByKey.get(keyId)
  if (!list) {
    list = []
    recentByKey.set(keyId, list)
  }
  return list
}

/** 读改写一次累计值 */
function mutate(keyId: string, fn: (s: KeyGatewayUsageStats) => void): KeyGatewayUsageStats {
  const s = getTotals(keyId)
  fn(s)
  setTotals(keyId, s)
  return s
}

/**
 * 记一次请求发出。
 *
 * 对话请求与辅助请求分开计数：一次 Kiro 对话除了 generateAssistantResponse，
 * 还会顺带打 /mcp 等辅助接口，而 /mcp 在 API Key 鉴权下会稳定回 403。
 * 若混在一起，用户发一次对话会看到「请求 5、成功率 40%」这种既看不懂
 * 又不反映对话质量的数字，所以成功率只按对话请求算。
 */
export function recordRequest(keyId: string, isChat: boolean): void {
  if (discardedKeys.has(keyId)) return
  if (!isChat) {
    mutate(keyId, (s) => void s.auxRequests++)
    return
  }
  const now = Date.now()
  mutate(keyId, (s) => {
    s.requests++
    s.lastRequestAt = now
  })
  const recent = recentFor(keyId)
  recent.push(now)
  trimRecent(recent, now)
  // 时间序列不在这里写：请求与结果必须落在同一个分钟桶，否则会出现
  // 「成功数 > 请求数」。统一等响应回来后按请求发起时间一次写入（见 recordResponse）。
}

/**
 * 记一次响应结果；重试产生的每一次尝试都会各记一次，如实反映真实调用量。
 *
 * @param startedAt 该次尝试发起的时间戳，用于把请求与结果归到同一个分钟桶。
 *   缺省则退回当前时间——只会让归桶偏晚，不会造成计数矛盾。
 */
export function recordResponse(
  keyId: string,
  status: number,
  isChat: boolean,
  startedAt?: number
): void {
  if (discardedKeys.has(keyId)) return
  const ok = status >= 200 && status < 300
  if (!isChat) {
    if (!ok) mutate(keyId, (s) => void s.auxFailed++)
    return
  }
  mutate(keyId, (s) => {
    if (ok) s.succeeded++
    else s.failed++
  })
  // 请求数与成功数一起写，天然保证同桶内 requests >= succeeded
  addPoint(keyId, { requests: 1, succeeded: ok ? 1 : 0 }, startedAt)
}

function trimRecent(recent: number[], now: number): void {
  const cutoff = now - RPM_WINDOW_MS
  // 时间戳天然递增，从头裁到第一个还在窗口内的即可
  let i = 0
  for (const time of recent) {
    if (time >= cutoff) break
    i++
  }
  if (i > 0) recent.splice(0, i)
}

/** 一次积分计费读数 */
export interface MeteringReading {
  usage: number
  unit?: string
}

/** 把一批计费读数合并成一次读改写，并写入积分时间序列 */
export function applyMetering(keyId: string, readings: MeteringReading[], startedAt?: number): void {
  mutate(keyId, (s) => {
    let gained = 0
    for (const r of readings) {
      s.metered += r.usage
      gained += r.usage
      if (r.unit) s.meteredUnit = r.unit
    }
    // 积分增量单独进时间序列，用于画积分曲线；与请求同桶便于对照
    if (gained > 0) addPoint(keyId, { credits: gained }, startedAt)
  })
}

export function logCollected(keyId: string, label: string): void {
  const s = getTotals(keyId)
  log(
    'info',
    `[GatewayStats] [${label}] 累计积分 ${s.metered.toFixed(4)}${s.meteredUnit ? ' ' + s.meteredUnit : ''}` // i18n-ignore：日志续行
  )
}

/**
 * 全部 Key 的统计快照，按 keyId 索引。
 * 累计值来自持久化存储，RPM 由内存里的时间戳窗口现算。
 */
export function pollGatewayStats(since?: number) {
  const now = Date.now()
  // Expiry is a visible change even if no new request arrived this minute.
  for (const [id, recent] of recentByKey) {
    const before = recent.length
    trimRecent(recent, now)
    if (before !== recent.length) markStatsChanged(id)
    if (!recent.length) recentByKey.delete(id)
  }
  const result = readGatewayTotals(since)
  for (const id in result.data) {
    const value = result.data[id]
    if (value) value.rpm = recentByKey.get(id)?.length ?? 0
  }
  return result
}

export function getGatewayStats(): Record<string, KeyGatewayUsageStats> {
  return pollGatewayStats().data
}

/**
 * 删除 Key 时彻底丢弃统计，并把 ID 加入墓碑集合。
 * 墓碑只活到进程退出，用于拦住删除前已经发出的流式响应和延迟重试回写孤儿历史。
 */
export function discardGatewayStats(keyId: string): void {
  if (keyId) discardGatewayStatsBatch([keyId])
}

export function discardGatewayStatsBatch(ids: readonly string[]): void {
  for (const id of ids) {
    discardedKeys.add(id)
    recentByKey.delete(id)
  }
  clearGatewayHistories(ids)
}

/** 清空统计与历史：仅在用户手动重置时调用。关闭网关不清空，累计值要长期保留 */
export function resetGatewayStats(keyId?: string): void {
  if (keyId) recentByKey.delete(keyId)
  else recentByKey.clear()
  clearGatewayHistory(keyId)
}

/** 清掉 RPM 的内存窗口，累计值不动。网关停止时调用 */
export function clearRpmWindows(): void {
  if (recentByKey.size) markStatsChanged()
  recentByKey.clear()
}
