import { isIP } from 'node:net'
import { IP_URLS, SITE_URLS } from './networkTargets'
import { fetchViaSavedProxy, httpRequest, httpStream, networkRevision } from './net'
import { t } from './i18n'
import { errorMessage } from '../shared/errors'
import { IP_SOURCES, type IpInfo, type IpSource, type ProxyIpResult, type SiteTestId, type SiteTestResult } from '../shared/types'

const IP_TIMEOUT_MS = 6000
const PROXY_TEST_TIMEOUT_MS = 15_000
const SITE_TIMEOUT_MS = 10_000
const IP_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'
}

/** 手动测试每个来源独立计时，只有超时才重试一次。 */
async function runProxyIpTest(attempt: (timeoutMs: number) => Promise<ProxyIpResult>): Promise<ProxyIpResult> {
  const first = await attempt(PROXY_TEST_TIMEOUT_MS)
  return 'error' in first && first.error === 'timeout' ? attempt(PROXY_TEST_TIMEOUT_MS) : first
}

/** 底层连接也可能先于应用的计时器超时。不要把取消、HTTP 错误或代理认证失败视为超时。 */
function isIpTimeout(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const code = (error as NodeJS.ErrnoException).code ?? (error.cause as NodeJS.ErrnoException | undefined)?.code
  return error.name === 'TimeoutError' || /\bnet::ERR_(?:CONNECTION_)?TIMED_OUT\b/.test(error.message) ||
    ['ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].includes(code ?? '')
}

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined

/** 网络检测和代理测试共用来源、字段映射与 IP 校验。 */
function parseIpInfo(source: IpSource, data: unknown): IpInfo | undefined {
  if (!data || typeof data !== 'object') return
  const d = data as Record<string, unknown>
  const ip = str(d.ip)
  if (!ip || !isIP(ip) || d.error) return
  const info = { source, ip, region: str(d.region), city: str(d.city), timezone: str(d.timezone) }
  if (source === 'ipinfo.io') return { ...info, countryCode: str(d.country), org: str(d.org) }

  const asn = source === 'ipapi.co' ? str(d.asn) : typeof d.asn === 'number' ? 'AS' + d.asn : undefined
  const org = source === 'ipapi.co' ? str(d.org) : str(d.organization) ?? str(d.isp)
  return {
    ...info,
    country: str(source === 'ipapi.co' ? d.country_name : d.country),
    countryCode: str(d.country_code),
    org: asn && org ? asn + ' ' + org : org
  }
}

/** 常用工具按顺序尝试，拿到首个有效结果即停止。 */
export async function getIpInfo(): Promise<IpInfo> {
  const errors: string[] = []
  for (const source of IP_SOURCES) {
    try {
      const res = await httpRequest(IP_URLS[source], { timeoutMs: IP_TIMEOUT_MS, headers: IP_HEADERS })
      if (!res.ok) {
        errors.push(`${source} HTTP ${res.status}`)
        continue
      }
      const info = parseIpInfo(source, await res.json())
      if (info) return info
      errors.push(t('service.ipResponseUnrecognized', { source }))
    } catch (error) {
      errors.push(`${source} ${errorMessage(error)}`)
    }
  }
  throw new Error(t('service.ipQueryFailed', { errors: errors.join(t('service.errorSeparator')) }))
}

/** 每个来源独立检测，超时覆盖响应体。仅返回固定错误类型，避免回显代理认证信息。 */
export async function testProxyIp(source: IpSource): Promise<ProxyIpResult> {
  if (!IP_SOURCES.includes(source)) throw new Error(t('service.unknownSiteTarget'))
  const revision = networkRevision
  return runProxyIpTest(async (timeoutMs) => {
    // 途中切换代理后，不用新线路重试旧检测。
    if (revision !== networkRevision) return { error: 'failed' }
    const signal = AbortSignal.timeout(timeoutMs)
    try {
      const res = await fetchViaSavedProxy(IP_URLS[source], IP_HEADERS, signal, timeoutMs)
      if (!res.ok) {
        await res.body?.cancel().catch(() => undefined)
        return { error: 'http', status: res.status }
      }
      return parseIpInfo(source, await res.json()) ?? { error: 'failed' }
    } catch (error) {
      return { error: signal.aborted || isIpTimeout(error) ? 'timeout' : 'failed' }
    }
  })
}

/**
 * 测一个网站的连通性与延迟。
 * 只等到响应头就取消读流：YouTube、Amazon 首页动辄几百 KB，下载完整页面测的就不是延迟了。
 */
export async function testSite(id: SiteTestId): Promise<SiteTestResult> {
  const url = SITE_URLS[id]
  if (!url) throw new Error(t('service.unknownSiteTarget'))

  const started = Date.now()
  try {
    const res = await httpStream(url, {
      method: 'GET',
      connectTimeoutMs: SITE_TIMEOUT_MS,
      headers: {
        // 带上常规浏览器 UA，部分站点对无 UA 的请求直接拒绝，会被误判成不通
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
        Accept: 'text/html,*/*'
      }
    })
    const latencyMs = Date.now() - started
    await res.body?.cancel().catch(() => undefined)
    return { id, url, ok: true, status: res.status, latencyMs }
  } catch (error) {
    const message = errorMessage(error)
    // net.ts 的连接超时报错随界面语言翻译，按当前语言的那句文案比对；abort 兜住其它中止方式
    const timedOut = /abort/i.test(message) || message.includes(t('app.connectTimeout'))
    return {
      id,
      url,
      ok: false,
      latencyMs: Date.now() - started,
      error: timedOut ? t('service.siteTimeout', { seconds: SITE_TIMEOUT_MS / 1000 }) : message
    }
  }
}
