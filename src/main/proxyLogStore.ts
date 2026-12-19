// 本地反代的请求日志与累计统计：落盘，应用重启后还在
//
// 和 gatewayHistory 同样的取舍：
//  - 单独一个 store 文件，不进主 store。日志写得很频繁，主 store 是加密的，
//    每次都整份加解密既慢又会和账号数据抢写盘；
//  - 不加密。日志里只有模型名、账号邮箱、token 数、耗时这类元信息，
//    请求和回复的内容从来不采集（见 ProxyLogEntry 的注释）；
//  - 内存里改，防抖合并成一次落盘。流式回复每 150ms 就会更新一次同一条日志，
//    逐次写盘的话一次对话就是几十次 IO。
import Store from 'electron-store'
import { bufferedWrite } from './bufferedWrite'
import { t } from './i18n'
import type { ProxyLogEntry, ProxyStatus } from '../shared/types'

/** 落盘保留的条数，和内存里的容量一致 */
export const LOG_CAPACITY = 300

type ProxyStats = Pick<
  ProxyStatus,
  'requests' | 'succeeded' | 'failed' | 'credits' | 'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'cacheCreationTokens'
>

interface Schema {
  logs: ProxyLogEntry[]
  stats: ProxyStats
}

export function emptyStats(): ProxyStats {
  return {
    requests: 0,
    succeeded: 0,
    failed: 0,
    credits: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0
  }
}

let store: Store<Schema>
let cache: (Schema & { nextId: number }) | undefined

/**
 * 读回上次的日志。
 *
 * 上次退出时还在排队或输出中的请求，连接早就没了，永远不会再有结果；
 * 原样显示成「输出中」会让人以为它还在跑，所以读回时标成失败并说明原因。
 */
export function proxyLogState(): Schema & { nextId: number } {
  if (cache) return cache
  store = new Store<Schema>({ name: 'kiro-proxy-logs', defaults: { logs: [], stats: emptyStats() } })
  // Conf reads and parses the complete JSON file on every get().
  const { logs: raw, stats: stored } = store.store
  let interrupted = false
  const logs = (Array.isArray(raw) ? raw : []).slice(0, LOG_CAPACITY).map((entry) => {
    // 已存日志可能缺这两个字段，补上免得界面取 .length 时报错
    const fixed: ProxyLogEntry = {
      ...entry,
      inputTypes: entry.inputTypes ?? [],
      outputTypes: entry.outputTypes ?? [],
      retries: entry.retries ?? []
    }
    if (fixed.state === 'pending' || fixed.state === 'streaming') {
      interrupted = true
      fixed.state = 'error'
      fixed.error = fixed.error || t('proxy.requestUnfinishedOnExit')
    }
    return fixed
  })
  const nextId = logs.reduce((max, entry) => Math.max(max, entry.id), 0) + 1
  cache = { logs, stats: { ...emptyStats(), ...stored }, nextId }
  if (interrupted) scheduleProxyLogFlush()
  return cache
}

const writer = bufferedWrite(() => {
  if (!cache) return
  const { logs, stats } = cache
  store.set({ logs, stats })
})

// 界面更新和数据写入各自合并。
const pendingPush = new Set<ProxyLogEntry>()
let pushTimer: NodeJS.Timeout | undefined

export function scheduleProxyLogFlush(
  entry?: ProxyLogEntry, immediate = false, display?: (entry: ProxyLogEntry) => void
): void {
  writer.schedule()
  if (!entry) return
  if (!display || immediate) {
    pendingPush.delete(entry)
    display?.(entry)
    return
  }
  pendingPush.add(entry)
  if (pushTimer) return
  pushTimer = setTimeout(() => {
    pushTimer = undefined
    for (const item of pendingPush) display(item)
    pendingPush.clear()
  }, 150)
}

export function flushProxyLogs(explicit = false, onClear?: () => void): void {
  if (!cache?.logs.length) {
    if (pushTimer) clearTimeout(pushTimer)
    pushTimer = undefined
    pendingPush.clear()
  }
  onClear?.()
  writer.flush(explicit)
}

/**
 * 一条请求日志换成 recentRequests 的精简形状。
 * model 是客户端请求里写的名字，kiroModel 是实际发给 Kiro 的。
 */
function recentRequest(entry: ProxyLogEntry): Record<string, unknown> {
  return {
    timestamp: entry.at,
    path: entry.path,
    model: entry.model,
    kiroModel: entry.kiroModel,
    accountId: entry.accountId ?? 'unknown',
    inputTokens: entry.inputTokens ?? 0,
    outputTokens: entry.outputTokens ?? 0,
    ...(entry.credits != null ? { credits: entry.credits } : {}),
    responseTime: entry.durationMs ?? 0,
    success: entry.state === 'success',
    ...(entry.error ? { error: entry.error } : {})
  }
}

/**
 * 最近 n 条请求，按时间正序（旧的在前）：
 * 解析脚本通常直接取最后一条当「最新」。
 * 只收已经结束的：还在输出中的请求 token 和耗时都还没定，给出去是半截数据。
 */
function recentRequests(n: number): Record<string, unknown>[] {
  return proxyLogState().logs
    .filter((entry) => entry.state === 'success' || entry.state === 'error')
    .slice(0, n)
    .reverse()
    .map(recentRequest)
}

export function readLogPage(limit: number, details: boolean): Record<string, unknown> {
  const { logs } = proxyLogState()
  const recent = recentRequests(limit)
  return details
    ? { recentRequests: recent, total: logs.length, logs: logs.slice(0, limit) }
    : { recentRequests: recent }
}
