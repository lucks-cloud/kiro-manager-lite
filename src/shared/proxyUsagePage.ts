import type {
  ProxyKeyUsage, ProxyKeyUsageRecord, ProxyUsagePage, ProxyUsageRequest, ProxyUsageSummary
} from './types'

export const PROXY_USAGE_PAGE_SIZE = 20

function index(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

export function usageFirstAt(row?: ProxyKeyUsageRecord): number | null {
  return row && index(row.at) ? row.at : null
}

function record(value: unknown): boolean {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** 明细按最新在前保存。用打开时的长度和首条时间定位，翻页时跳过新插入的请求。 */
export function proxyUsagePage(
  data: ProxyKeyUsage, request: ProxyUsageRequest
): ProxyUsageSummary | ProxyUsagePage {
  const recent = Array.isArray(data?.recent) ? data.recent : []
  if (request.mode === 'summary') {
    return {
      ...(record(data) ? data : {}),
      keyId: typeof data?.keyId === 'string' ? data.keyId : request.id,
      total: record(data?.total) ? data.total : { requests: 0, failed: 0, credits: 0, inputTokens: 0, outputTokens: 0 },
      byDay: record(data?.byDay) ? data.byDay : {},
      byModel: record(data?.byModel) ? data.byModel : {},
      recentCount: recent.length,
      recent: recent.slice(0, PROXY_USAGE_PAGE_SIZE)
    }
  }
  if (request.mode !== 'page' || !index(request.baseCount) || !index(request.offset) ||
      (request.firstAt !== null && !index(request.firstAt))) throw Error('Invalid usage page')
  const { baseCount, firstAt, offset } = request
  const start = recent.length - baseCount
  if (start < 0 || (baseCount > 0 && usageFirstAt(recent[start]) !== firstAt)) {
    return { rows: [], stale: true }
  }
  if (offset >= baseCount) return { rows: [], stale: false }
  const from = start + offset
  return { rows: recent.slice(from, from + PROXY_USAGE_PAGE_SIZE), stale: false }
}
