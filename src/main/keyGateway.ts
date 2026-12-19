// Kiro API Key 网关（ksk_ 反向代理）
//
// 本地启动两个反向代理服务器，把 Kiro IDE 发来的请求凭证换成用户的 API Key
//（ksk_），剥离 profileArn，并转发到 Kiro 官方网关：
//   - runtime.{region}.kiro.dev     生成面（KRS：generateAssistantResponse、Kiro 1.x 的 /v1/responses 等）
//   - management.{region}.kiro.dev  控制面（CPS：模型列表、用量等）
// 认证方式：Authorization: Bearer ksk_...  +  tokentype: API_KEY，且请求体
// 不能带 profileArn（那属于 IDE 的 OAuth 登录，会让 ksk_ 被 403）。
//
// 本地代理默认使用 KRS 19830 / CPS 19831。
import * as http from 'http'
import * as https from 'https'
import * as zlib from 'zlib'
import { PassThrough } from 'stream'
import { URL } from 'url'
import { log } from './logger'
import { kiroAmzUserAgent, kiroUserAgent } from './kiroEndpoints'
import {
  QUOTA_EXHAUSTED_REASONS,
  normalizeRetryStatuses,
  retryStatusLabel
} from '../shared/retryPolicy'
import { keyRequestId, sharePendingQueries } from './keyRequests'
import type { BonusUsage } from '../shared/types'
import { clearRpmWindows, createUsageCollector, recordRequest, recordResponse } from './gatewayStats'
import { recordOutbound } from './outboundLog'
import { importOperation } from './cloud'
import { gatewayConnection, httpRequest } from './net'
import { getApiKeyPortalUsage } from './kiroApi'
import { t } from './i18n'

const HEALTH_PATH = '/__kiro_key_health'
const HEALTH_MARKER = 'kiro-manager-key-ok'
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'upgrade'
])

/*
 * UA 对齐 Kiro IDE：上游只在 UA 带 KiroIDE 标记时才放行生成请求。
 * 版本号与机器码统一从 kiroEndpoints 取，保证网关、反代、测活发出的 UA 一致，
 * 升级版本号时也只需改一处。
 */

function runtimeBase(region: string): string {
  return `https://runtime.${region}.kiro.dev`
}
function managementBase(region: string): string {
  return `https://management.${region}.kiro.dev`
}

function maskKey(k: string): string {
  if (!k) return '(empty)'
  if (k.length <= 12) return k.slice(0, 4) + '***'
  return k.slice(0, 8) + '…' + k.slice(-4)
}

// ---------------------------------------------------------------------------
// 错误自动续接
//
// Kiro 服务端限流会回 429 ThrottlingException，kiro-agent 把它转成
// 「Too many requests, please wait before trying again.」并中断对话，
// 用户得手动点继续。5xx 同理。开关打开后由网关自己退避重发，IDE 完全感知不到。
//
// 拦哪些状态码由用户在常用工具页勾选，候选与说明见 shared/retryPolicy。
// 唯一的硬保护是额度耗尽：那种情况重试必然失败，无论用户怎么勾都直接透传。
// ---------------------------------------------------------------------------

/**
 * 重试用固定间隔，不做指数退避。
 *
 * Kiro 的速率限流恢复得很快，实测退避到几秒纯属白等，反而让对话明显卡顿。
 * 固定短间隔配合较大的次数上限体验更好，两者都由用户在常用工具页配置。
 */
const MIN_ATTEMPTS = 1
const MAX_ATTEMPTS_LIMIT = 100
const MIN_DELAY_MS = 0
const MAX_DELAY_MS = 60_000

let autoRetryEnabled = false
let retryStatuses = new Set<number>()
let maxAttempts = 10
let retryDelayMs = 100

/** 由设置页写入；关闭时转发行为与改造前完全一致 */
export function setGatewayRetryPolicy(
  enabled: boolean,
  statuses: number[],
  attempts: number,
  delayMs: number
): void {
  autoRetryEnabled = !!enabled
  retryStatuses = new Set(normalizeRetryStatuses(statuses))
  const n = Math.round(Number(attempts) || 0)
  maxAttempts = Math.min(MAX_ATTEMPTS_LIMIT, Math.max(MIN_ATTEMPTS, n))
  // 注意不能写成 Number(delayMs)：Number(null) 是 0，会被当成「间隔 0ms」而疯狂重试。
  // 只有真正的数字才采纳，其余（null / undefined / 空串 / NaN）一律回落默认值。
  const d = typeof delayMs === 'number' && Number.isFinite(delayMs) ? Math.round(delayMs) : 100
  retryDelayMs = Math.min(MAX_DELAY_MS, Math.max(MIN_DELAY_MS, d))
}

/**
 * 该状态码是否需要拦下来判断重试。
 * 只有用户勾选过的错误状态码才拦；其余一律保持原样流式转发。
 */
function shouldInterceptStatus(status: number): boolean {
  return autoRetryEnabled && retryStatuses.has(status)
}

/**
 * 把上游的失败响应体压成一行可读说明写进日志。
 * 旧接口是 { message, reason, __type }，/v1/responses 是 { error: { message, code, type } }，
 * 非 JSON 时截断原文兜底。
 */
function describeFailure(body: Buffer): string {
  if (!body.length) return ''
  const text = body.toString('utf8')
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>
    // /v1/responses（Kiro 1.x）的错误体是 OpenAI 风格：{ error: { message, type, code } }
    const nested = openAiError(parsed)
    const parts = (
      nested
        ? [nested.message, nested.code, nested.type]
        : [parsed.message, parsed.reason, parsed.__type]
    )
      .filter((v): v is string => typeof v === 'string' && !!v.trim())
      .map((v) => v.trim())
    if (parts.length) return parts.join(' / ').slice(0, 240)
  } catch {
    /* 非 JSON，走下面的原文兜底 */
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, 240)
}

/** 取 OpenAI 风格错误体里的 error 对象；不是这种形状返回 undefined */
function openAiError(parsed: Record<string, unknown>): Record<string, unknown> | undefined {
  const error = parsed.error
  return error && typeof error === 'object' && !Array.isArray(error)
    ? (error as Record<string, unknown>)
    : undefined
}

/**
 * 从失败响应体里取 reason，取不到返回 undefined。
 *
 * 旧接口（generateAssistantResponse）直接带 reason 字段，值形如 MONTHLY_REQUEST_COUNT。
 * /v1/responses 改成 { error: { code } }，code 形如 kiro:monthly_request_count / credit_balance_exhausted。
 * kiro-agent（1.2.56、1.6.8）自己就是去掉 kiro: 前缀再转大写还原成旧枚举，这里照做，
 * 让额度耗尽的硬保护（QUOTA_EXHAUSTED_REASONS）对两种接口都生效。
 */
function throttleReasonOf(body: Buffer): string | undefined {
  try {
    const parsed = JSON.parse(body.toString('utf8')) as Record<string, unknown>
    const reason = parsed.reason ?? parsed.Reason
    if (typeof reason === 'string' && reason.trim()) return reason.trim()
    // code 更具体，优先用它；没有 code 时退回 type（如 insufficient_quota）
    const nested = openAiError(parsed)
    for (const value of [nested?.code, nested?.type]) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim().replace(/^kiro:/, '').toUpperCase()
      }
    }
    return undefined
  } catch {
    return undefined
  }
}

/**
 * 状态码已经是用户勾选的了，这里只做最后一道硬保护：
 * 若响应里的 reason 表明本周期额度已用尽，重试 100% 失败，直接透传。
 * 402 不带 reason 时按额度用尽处理——这个状态码在 Kiro 语义里就是额度问题。
 */
function isRetryableResponse(status: number, reason?: string): boolean {
  if (reason && QUOTA_EXHAUSTED_REASONS.has(reason)) return false
  if (status === 402 && !reason) return false
  return true
}



/**
 * 只有对话接口的响应才带用量事件。
 * 模型列表、用量查询、/mcp 这些不会有 tokenUsage / meteringEvent，无需解析。
 *
 * Kiro 1.x 新增了对话接口 CreateResponse（POST /v1/responses），响应是 SSE 而不是 AWS event-stream，
 * 用量解析按 ChatStreamFormat 区分。两个接口并存：1.6.8 的 kiro-agent 按服务端下发的 A/B 开关
 * AB_CREATE_RESPONSE_API 决定走哪个，没命中实验的仍走 generateAssistantResponse，
 * 所以同一版本的 IDE 有的用户正常、有的用户 403，网关两种都要认。
 */
function isChatPath(cleanPath: string): boolean {
  return isResponsesPath(cleanPath) || /generateAssistantResponse|SendMessage|converse/i.test(cleanPath)
}

/**
 * Kiro 1.0.4xx 的对话改走 awsJson 1.0：路径固定是 POST /，操作名放在请求头
 * x-amz-target: KiroRuntimeService.GenerateAssistantResponse（1.0.437 抓包实测）。
 * 只看路径的话这类请求一律被当成辅助请求，自动续接和积分统计都不会生效。
 */
function isChatTarget(amzTarget: string): boolean {
  return /\.(GenerateAssistantResponse|SendMessageStreaming|SendMessage|Converse)$/i.test(amzTarget)
}

/** CreateResponse 的路径：kiro-agent 用 new URL('/v1/responses', krsEndpoint) 拼出，不带查询串 */
function isResponsesPath(cleanPath: string): boolean {
  return /^\/v1\/responses\/?$/i.test(cleanPath)
}

/** 读完一个响应流；仅用于限流这类小响应体 */
function collectBody(stream: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = []
    stream.on('data', (c) => parts.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
    stream.on('end', () => resolve(Buffer.concat(parts)))
    stream.on('error', reject)
  })
}

function stripHopByHop(headers: http.IncomingHttpHeaders): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  for (const [k, v] of Object.entries(headers || {})) {
    if (HOP_BY_HOP.has(k.toLowerCase())) continue
    if (v !== undefined) out[k] = v as string | string[]
  }
  return out
}

// ---- profileArn 剥离 ----

/**
 * 携带 profileArn 的请求头，必须与 body 里的一样剥掉：
 *   - x-amzn-kiro-profile-arn：InvokeMCP（POST /mcp）
 *   - x-amzn-kiro-profile：Kiro 1.x 新对话接口 CreateResponse（POST /v1/responses），
 *     读自 kiro-agent 的 create-response-raw：`...o?{"x-amzn-kiro-profile":o}:{}`（1.2.56、1.6.8 相同）。
 *     CreateResponse 的请求体顶层同样带 profileArn，由 stripProfileArnFromBody 剥掉
 */
const PROFILE_ARN_HEADERS = new Set(['x-amzn-kiro-profile-arn', 'x-amzn-kiro-profile'])
function scrubProfileArn(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false
  let changed = false
  if (Array.isArray(node)) {
    for (const item of node) if (scrubProfileArn(item)) changed = true
    return changed
  }
  const obj = node as Record<string, unknown>
  if (Object.prototype.hasOwnProperty.call(obj, 'profileArn')) {
    delete obj.profileArn
    changed = true
  }
  for (const k of Object.keys(obj)) if (scrubProfileArn(obj[k])) changed = true
  return changed
}
function stripProfileArnFromBody(bodyBuf: Buffer): Buffer {
  if (!bodyBuf || !bodyBuf.length) return bodyBuf
  // 对话请求体可能有几 MB，字面上都没有这个键就不必整份解析再遍历
  if (bodyBuf.indexOf('profileArn') < 0) return bodyBuf
  let j: unknown
  try {
    j = JSON.parse(bodyBuf.toString('utf8'))
  } catch {
    return bodyBuf
  }
  if (scrubProfileArn(j)) return Buffer.from(JSON.stringify(j), 'utf8')
  return bodyBuf
}

/** 构造转发到上游的请求头：保留原头，强制换成 API Key 凭证与标记 */
function injectAuthHeaders(
  incoming: http.IncomingHttpHeaders,
  targetHost: string,
  key: string
): Record<string, string | string[]> {
  const headers: Record<string, string | string[]> = {}
  for (const [k, v] of Object.entries(incoming || {})) {
    const lk = k.toLowerCase()
    if (lk === 'host' || lk === 'authorization' || lk === 'content-length' || lk === 'tokentype') continue
    // InvokeMCP（POST /mcp）把 profileArn 放在请求头而不是请求体里：
    //   InvokeMCPRequest.profileArn → httpHeader: "x-amzn-kiro-profile-arn"
    // 它属于 IDE 的 OAuth 登录身份，和 ksk_ 一起发过去会被判定
    // 「The bearer token included in the request is invalid.」并回 403。
    // body 里的 profileArn 已由 stripProfileArnFromBody 处理，这里补上请求头这一路。
    // /v1/responses 用的是 x-amzn-kiro-profile，漏掉它同样会 403 access_denied。
    if (PROFILE_ARN_HEADERS.has(lk)) continue
    if (HOP_BY_HOP.has(lk)) continue
    if (v !== undefined) headers[k] = v as string | string[]
  }
  headers['host'] = targetHost
  headers['authorization'] = 'Bearer ' + key
  headers['tokentype'] = 'API_KEY'
  const has = (name: string): boolean => Object.keys(headers).some((h) => h.toLowerCase() === name)
  if (!has('x-amzn-kiro-agent-mode')) headers['x-amzn-kiro-agent-mode'] = 'vibe'
  const uaKey = Object.keys(headers).find((h) => h.toLowerCase() === 'user-agent')
  if (!uaKey || !/KiroIDE/i.test(String(headers[uaKey] || ''))) {
    headers[uaKey || 'user-agent'] = kiroUserAgent()
  }
  if (!has('x-amz-user-agent')) headers['x-amz-user-agent'] = kiroAmzUserAgent()
  if (!has('x-amzn-codewhisperer-optout')) headers['x-amzn-codewhisperer-optout'] = 'true'
  return headers
}

// ---------------------------------------------------------------------------
// 网关 CPS 只将模型请求送往云端，用量请求保持原有直连。
// API Key 页自己的用量同步与模型列表走 net.ts（见 fetchUsageRaw / listApiKeyModels）。
// ---------------------------------------------------------------------------
interface ApiResponse {
  statusCode: number
  body: string
}
const queryCps = sharePendingQueries<ApiResponse>()

function apiGet(base: string, urlPath: string, key: string, operation?: 'models'): Promise<ApiResponse> {
  return new Promise((resolve, reject) => {
    let target: URL
    try {
      target = new URL(base + urlPath)
    } catch (e) {
      return reject(e as Error)
    }
    recordOutbound(target.href)
    const req = https.request(
      {
        method: 'GET',
        hostname: target.hostname,
        createConnection: gatewayConnection(target.hostname, operation),
        port: 443,
        path: target.pathname + target.search,
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer ' + key,
          tokentype: 'API_KEY',
          'x-amzn-kiro-agent-mode': 'vibe',
          'user-agent': kiroUserAgent()
        },
        timeout: 30000
      },
      (res) => {
        const c: Buffer[] = []
        res.on('data', (d) => c.push(d))
        res.on('end', () => resolve({ statusCode: res.statusCode || 0, body: Buffer.concat(c).toString('utf8') }))
      }
    )
    req.on('error', reject)
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.end()
  })
}

// ---------------------------------------------------------------------------
// API Key 用量查询（API Key 页的同步、自动刷新）
//
// 日常用量查询跟随本机网络代理。添加和导入时使用对应的验证链路。
// 三个接口实测都认 ksk_，返回同一份用量（设置 → API Key 刷新 → 用量接口）：
//   management  管理面 Get-Usage-Limits，Kiro IDE 的 API Key 模式用的就是它（默认）
//   rest        Amazon Q getUsageLimits：必须带 tokentype: API_KEY，且只能打 Key 所在区域
//   cbor        网页门户 GetUserUsageAndLimits：与账号的 CBOR 用量接口同一个
// REST / CBOR 遇到 400 / 401 / 403 时回退管理面再查一次：否则换个接口就可能把正常的 Key
// 判成凭证失效，而凭证失效的 Key 在全量与自动刷新里会被跳过，不手动刷新就一直停着。
// ---------------------------------------------------------------------------

/** isEmailRequired=true 时上游会在 userInfo.email 里带上该 Key 绑定的注册邮箱 */
const USAGE_QUERY = 'origin=AI_EDITOR&resourceType=AGENTIC_REQUEST&isEmailRequired=true'

let keyUsageApiType: 'management' | 'rest' | 'cbor' = 'management'
export function getKeyUsageApiType(): typeof keyUsageApiType {
  return keyUsageApiType
}
export function setKeyUsageApiType(type: 'management' | 'rest' | 'cbor'): void {
  keyUsageApiType = type === 'rest' || type === 'cbor' ? type : 'management'
}

async function getUsageJson(url: string, headers: Record<string, string>): Promise<Record<string, unknown>> {
  const res = await httpRequest(url, { cloud: importOperation(), headers, timeoutMs: 30_000 })
  const body = await res.text()
  if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + body.slice(0, 200))
  return JSON.parse(body)
}

function managementUsage(region: string, key: string): Promise<Record<string, unknown>> {
  return getUsageJson(`${managementBase(region)}/Get-Usage-Limits?${USAGE_QUERY}`, {
    Accept: 'application/json',
    Authorization: 'Bearer ' + key,
    tokentype: 'API_KEY',
    'x-amzn-kiro-agent-mode': 'vibe',
    'user-agent': kiroUserAgent()
  })
}

function restUsage(region: string, key: string): Promise<Record<string, unknown>> {
  return getUsageJson(`https://q.${region}.amazonaws.com/getUsageLimits?${USAGE_QUERY}`, {
    Accept: 'application/json',
    Authorization: 'Bearer ' + key,
    tokentype: 'API_KEY',
    'User-Agent': kiroUserAgent(),
    'x-amz-user-agent': kiroAmzUserAgent()
  })
}

/** CBOR 解出来的时间是 Date 对象，转成与 JSON 接口相同的秒级时间戳，后面的解析逻辑就能共用 */
function datesToEpochSeconds(value: unknown): unknown {
  if (value instanceof Date) return value.getTime() / 1000
  if (Array.isArray(value)) return value.map(datesToEpochSeconds)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, datesToEpochSeconds(v)]))
  }
  return value
}

async function cborUsage(key: string): Promise<Record<string, unknown>> {
  const data = datesToEpochSeconds(await getApiKeyPortalUsage(key)) as Record<string, unknown>
  // 门户比 JSON 接口多一条 SANDBOX_RUNTIME（单位是秒），合计积分时会被一起累加，只留积分那条
  if (Array.isArray(data.usageBreakdownList)) {
    data.usageBreakdownList = (data.usageBreakdownList as Record<string, unknown>[]).filter(
      (b) => !b?.resourceType || b.resourceType === 'CREDIT'
    )
  }
  return data
}

async function fetchUsageRaw(region: string, key: string): Promise<Record<string, unknown>> {
  const type = keyUsageApiType
  if (type === 'management') return managementUsage(region, key)
  try {
    return type === 'rest' ? await restUsage(region, key) : await cborUsage(key)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (!/^HTTP (400|401|403)\b/.test(msg)) throw e
    log('warn', `[KeyGateway] ${type.toUpperCase()} 用量接口失败（${msg.slice(0, 120)}），改用管理接口：${maskKey(key)}`)
    return managementUsage(region, key)
  }
}

function pickNum(obj: Record<string, unknown> | null, keys: string[]): number | null {
  if (!obj || typeof obj !== 'object') return null
  for (const k of keys) {
    const v = obj[k]
    if (typeof v === 'number' && !Number.isNaN(v)) return v
    if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v)
  }
  return null
}
function collectUsagePairs(node: unknown, out: { used: number | null; limit: number | null }[]): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectUsagePairs(item, out)
    return
  }
  const obj = node as Record<string, unknown>
  const used = pickNum(obj, ['currentUsageWithPrecision', 'currentUsage', 'usedCredits', 'used'])
  const limit = pickNum(obj, ['usageLimitWithPrecision', 'usageLimit', 'totalCredits', 'limit'])
  if (used != null || limit != null) out.push({ used, limit })
  for (const k of Object.keys(obj)) collectUsagePairs(obj[k], out)
}
function tierFromTitle(title: string): string {
  const t = String(title || '').toLowerCase()
  if (!t) return ''
  if (t.includes('power')) return 'power'
  if (t.includes('pro+') || t.includes('pro plus') || t.includes('promax') || t.includes('pro max')) return 'pro+'
  if (t.includes('pro')) return 'pro'
  if (t.includes('free')) return 'free'
  return 'other'
}
interface AccountInfo {
  subscriptionTitle: string
  tier: string
  used: number | null
  total: number | null
  /** 基础额度已用 / 上限（CREDIT 明细本身，不含奖励） */
  baseUsed: number | null
  baseLimit: number | null
  /** 奖励额度已用 / 上限（有效奖励合计，含已用完但未过期的） */
  bonusUsed: number | null
  bonusLimit: number | null
  /** 各条有效奖励明细（含已用完但未过期的） */
  bonuses: BonusUsage[]
  /** 该 Key 绑定的注册邮箱，仅在上游返回时有值 */
  email: string | null
  /** 账号唯一标识，形如 d-<目录ID>.<用户UUID> */
  userId: string | null
  /** 额度下次重置时间戳（ms），上游未返回时为 null */
  nextResetAt: number | null
}

/**
 * 解析上游的额度重置时间。
 * 与账号侧同一个 Get-Usage-Limits 字段：数字按秒级 Unix 时间戳，字符串按日期串。
 */
function parseResetAt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value * 1000
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value).getTime()
    return Number.isNaN(parsed) ? null : parsed
  }
  return null
}
/**
 * 从 CREDIT 明细拆出基础额度与奖励额度（含已用完但未过期的奖励，仅排除过期 / 撤销）。
 * 与账号侧 parseUsageResponse 口径一致：基础取该明细本身，奖励是它 bonuses 的合计。
 */
function extractBreakdown(data: Record<string, unknown> | null): {
  baseUsed: number | null
  baseLimit: number | null
  bonusUsed: number | null
  bonusLimit: number | null
  bonuses: BonusUsage[]
} {
  const list = Array.isArray((data as { usageBreakdownList?: unknown })?.usageBreakdownList)
    ? ((data as { usageBreakdownList: Record<string, unknown>[] }).usageBreakdownList)
    : []
  const credit =
    list.find(
      (b) =>
        (b.resourceType || b.type) === 'CREDIT' || b.displayName === 'Credits'
    ) ?? list[0]
  const baseLimit = pickNum(credit ?? null, ['usageLimitWithPrecision', 'usageLimit'])
  const baseUsed = pickNum(credit ?? null, ['currentUsageWithPrecision', 'currentUsage'])

  let bonusUsed: number | null = null
  let bonusLimit: number | null = null
  const bonuses: BonusUsage[] = []
  const rawBonuses = Array.isArray(credit?.bonuses) ? (credit.bonuses as Record<string, unknown>[]) : []
  for (const b of rawBonuses) {
    // 只排除已过期 / 已撤销的奖励；用完的奖励上游常把 status 从 ACTIVE 改成 INACTIVE 等，
    // 若按「非 ACTIVE 就跳过」会让额度用光后奖励凭空消失、总积分缩回基础额度，这里保留它。
    const bonusStatus = typeof b.status === 'string' ? b.status.toUpperCase() : ''
    if (['EXPIRED', 'REVOKED', 'CANCELLED', 'CANCELED'].includes(bonusStatus)) continue
    const u = pickNum(b, ['currentUsageWithPrecision', 'currentUsage'])
    const l = pickNum(b, ['usageLimitWithPrecision', 'usageLimit'])
    if (u != null) bonusUsed = (bonusUsed || 0) + u
    if (l != null) bonusLimit = (bonusLimit || 0) + l
    bonuses.push({
      code: String(b.bonusCode || ''),
      name: String(b.displayName || ''),
      bonusType: b.bonusType ? String(b.bonusType) : undefined,
      description: b.description ? String(b.description) : undefined,
      current: u || 0,
      limit: l || 0,
      expiresAt: parseExpiry(b.expiresAt)
    })
  }
  return { baseUsed, baseLimit, bonusUsed, bonusLimit, bonuses }
}

/** 奖励到期时间：秒级时间戳转 ISO 字符串，字符串原样保留，无则 undefined */
function parseExpiry(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value * 1000).toISOString()
  }
  if (typeof value === 'string' && value.trim()) return value
  return undefined
}

export async function fetchAccountInfo(region: string, key: string): Promise<AccountInfo> {
  const data = await fetchUsageRaw(region, key)
  const sub = data?.subscriptionInfo as Record<string, unknown> | undefined
  const title = String(sub?.subscriptionTitle || sub?.subscriptionType || '')
  const user = data?.userInfo as Record<string, unknown> | undefined
  const email = typeof user?.email === 'string' && user.email.trim() ? user.email.trim() : null
  const userId = typeof user?.userId === 'string' && user.userId.trim() ? user.userId.trim() : null
  const pairs: { used: number | null; limit: number | null }[] = []
  collectUsagePairs(data, pairs)
  let used: number | null = null
  let total: number | null = null
  for (const p of pairs) {
    if (p.used != null) used = (used || 0) + p.used
    if (p.limit != null) total = (total || 0) + p.limit
  }
  const breakdown = extractBreakdown((data as Record<string, unknown>) ?? null)
  return {
    subscriptionTitle: title,
    tier: tierFromTitle(title),
    used,
    total,
    ...breakdown,
    email,
    userId,
    nextResetAt: parseResetAt(data?.nextDateReset)
  }
}

// ---------------------------------------------------------------------------
// 本地代理服务器
// ---------------------------------------------------------------------------
interface KeyCredential {
  id: string
  key: string
}
type KeyProvider = () => KeyCredential | null
type RegionProvider = () => string

interface KeyGatewayObservation {
  lastForwardedKeyId: string | null
  lastForwardedAt?: number
}
type ObservationChanged = (observation: KeyGatewayObservation) => void | Promise<void>

let observation: KeyGatewayObservation = { lastForwardedKeyId: null }
let observationChanged: ObservationChanged | null = null

function clearObservation(): void {
  observation = { lastForwardedKeyId: null }
}

function recordForwarded(credential: KeyCredential): void {
  const keyChanged = observation.lastForwardedKeyId !== credential.id
  observation = {
    lastForwardedKeyId: credential.id,
    lastForwardedAt: Date.now()
  }
  if (!keyChanged || !observationChanged) return
  try {
    void Promise.resolve(observationChanged(getGatewayObservation())).catch((error) => {
      log('warn', `[KeyGateway] observation callback failed: ${error instanceof Error ? error.message : String(error)}`)
    })
  } catch (error) {
    log('warn', `[KeyGateway] observation callback failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

export function getGatewayObservation(): KeyGatewayObservation {
  return { ...observation }
}

function forwardGeneric(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  label: string,
  baseFn: (region: string) => string,
  credential: KeyCredential,
  getRegion: RegionProvider
): void {
  const chunks: Buffer[] = []
  req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)))
  req.on('error', () => undefined)
  req.on('end', () => {
    const bodyBuf = stripProfileArnFromBody(Buffer.concat(chunks))
    const region = getRegion()
    let target: URL
    try {
      target = new URL(baseFn(region) + req.url)
    } catch (e) {
      sendMessage(res, 500, 'bad target url: ' + (e as Error).message)
      return
    }
    const headers = injectAuthHeaders(req.headers, target.host, credential.key)
    if (bodyBuf.length) headers['content-length'] = String(Buffer.byteLength(bodyBuf))
    const keyTag = 'key (' + maskKey(credential.key) + ')'
    const cleanPath = (req.url || '').split('?')[0]
    const amzTarget = String(req.headers['x-amz-target'] || '')
    const chat = isChatPath(cleanPath) || isChatTarget(amzTarget)
    const models = /\/list-?available-?models\/?$/i.test(cleanPath) || /\.ListAvailableModels$/i.test(amzTarget)
    // awsJson 请求的路径都是 /，日志里换成操作名才看得出是哪个接口
    const opLabel = cleanPath === '/' && amzTarget ? `${cleanPath} ${amzTarget}` : cleanPath

    /*
     * IDE 中途取消（关掉对话、切走）时要把上游请求一起断掉：
     * 否则上游流会一直读到 300 秒超时，排队中的重试也照样发出去，白占连接和额度。
     * 用 writableEnded 区分：正常转发完 res 也会 close，那时不能再动上游。
     */
    let current: http.ClientRequest | null = null
    let clientGone = false
    res.on('close', () => {
      if (res.writableEnded) return
      clientGone = true
      current?.destroy()
    })

    /**
     * 发起一次上游请求。attempt 从 1 开始，仅在命中可重试的限流时递增。
     *
     * 重试是安全的：限流响应表示请求被拒、上游没有产生副作用也没有计费，
     * 而且此时一个字节都还没写给 Kiro（res.writeHead 尚未调用），
     * 对 IDE 来说这次请求只是"慢了几秒"，不会中断对话。
     */
    const attempt = (n: number): void => {
      if (clientGone) return
      // 本次尝试的发起时间：统计按它归入分钟桶，保证请求与结果落在同一桶
      const startedAt = Date.now()
      log(
        'info',
        `[KeyGateway] -> [${label}] ${keyTag} ${req.method} ${opLabel} region=${region}` +
          (n > 1 ? ` (第 ${n} 次尝试)` : '') // i18n-ignore：日志续行
      )

      // 到这里凭证已经注入即将发往上游，记录本次真实转发使用的不可变快照。
      recordForwarded(credential)
      recordRequest(credential.id, chat)
      recordOutbound(target.href)
      const upReq = https.request(
        {
          method: req.method,
          hostname: target.hostname,
          createConnection: gatewayConnection(target.hostname, chat ? 'chat' : models ? 'models' : undefined),
          port: 443,
          path: target.pathname + target.search,
          headers,
          timeout: 300000
        },
        (upRes) => {
          const status = upRes.statusCode || 0
          const okStatus = status >= 200 && status < 300

          // 限流响应体很小且不是流，可以整体读出来判断 reason 再决定重试或透传。
          // 其余状态一律保持原样流式转发，绝不缓冲，避免影响对话的流式输出。
          // 失败响应一律先缓冲：错误体都是很小的 JSON，缓冲代价可以忽略，
          // 换来的是日志里能看到失败的真实原因（上游的 message / reason），
          // 而不是只有一个状态码全靠猜。缓冲后再决定重试或透传。
          if (!okStatus) {
            collectBody(upRes)
              .then((body) => {
                const reason = throttleReasonOf(body)
                const detail = describeFailure(body)
                const tag = `${retryStatusLabel(status)}${reason ? `（${reason}）` : ''}`

                // 自动续接只服务于「别让对话中断」。辅助接口（/mcp 等）失败不影响对话，
                // 对它们重试只会让每次对话白等十几秒。
                const mayRetry = chat && shouldInterceptStatus(status)
                if (mayRetry && isRetryableResponse(status, reason) && n < maxAttempts) {
                  log(
                    'warn',
                    `[KeyGateway] <- [${label}] ${keyTag} ${opLabel} ${tag}，` +
                      `${retryDelayMs}ms 后重试（${n}/${maxAttempts}）` + // i18n-ignore：日志续行
                      (detail ? ` — ${detail}` : '')
                  )
                  // 这次尝试确实失败了，要计入统计：否则 recordRequest 已经把
                  // 每次尝试都算进 requests，而失败数只在最后一次才记，
                  // 累计值就会出现 requests > succeeded + failed 的缺口。
                  recordResponse(credential.id, status, chat, startedAt)
                  setTimeout(() => attempt(n + 1), retryDelayMs)
                  return
                }

                log(
                  'warn',
                  `[KeyGateway] <- [${label}] ${keyTag} ${opLabel} ${tag}` +
                    (mayRetry && n > 1 ? `，已重试 ${n - 1} 次仍失败` : '') + // i18n-ignore：日志续行
                    (detail ? ` — ${detail}` : '')
                )
                // 透传缓冲下来的响应体：content-length 需与实际长度一致
                recordResponse(credential.id, status, chat, startedAt)
                const passHeaders = stripHopByHop(upRes.headers)
                delete passHeaders['content-length']
                if (body.length) passHeaders['content-length'] = String(body.length)
                res.writeHead(status || 502, passHeaders)
                res.end(body)
              })
              .catch(() => {
                recordResponse(credential.id, status, chat, startedAt)
                if (!res.headersSent) res.writeHead(status || 502, stripHopByHop(upRes.headers))
                try {
                  res.end()
                } catch {
                  /* ignore */
                }
              })
            return
          }

          log(okStatus ? 'info' : 'warn', `[KeyGateway] <- [${label}] ${keyTag} HTTP ${status}`)
          recordResponse(credential.id, status, chat, startedAt)
          res.writeHead(status || 502, stripHopByHop(upRes.headers))

          // 成功的对话响应里带着服务端回传的 token 与计费用量，顺路统计。
          // 只旁听不拦截：给 IDE 的数据照常原样 pipe，流式输出的实时性不受影响。
          const collector = okStatus && chat
            ? createUsageCollector(
                credential.id,
                label,
                startedAt,
                isResponsesPath(cleanPath) ? 'sse' : 'event-stream'
              )
            : null
          if (collector) {
            // 用独立的 PassThrough 分流，而不是在 upRes 上挂 data 监听：
            // 后者会让流立刻进入 flowing 模式，在 pipe(res) 注册前就可能吃掉开头的数据块。
            const tap = new PassThrough()
            upRes.pipe(tap)

            // 关键：accept-encoding 是透传给上游的，响应可能是压缩的。
            // 压缩字节喂给帧解析器只会一无所获（曾导致统计恒为 0），必须先解压。
            // 给 IDE 的那一路不受影响——它拿到的仍是原始压缩流，由 IDE 自己解压。
            const encoding = String(upRes.headers['content-encoding'] || '').toLowerCase()
            let source: NodeJS.ReadableStream = tap
            if (encoding.includes('br')) source = tap.pipe(zlib.createBrotliDecompress())
            else if (encoding.includes('gzip')) source = tap.pipe(zlib.createGunzip())
            else if (encoding.includes('deflate')) source = tap.pipe(zlib.createInflate())
            collector.noteEncoding(encoding)

            source.on('data', (c: Buffer) => collector.feed(Buffer.isBuffer(c) ? c : Buffer.from(c)))
            source.on('end', () => collector.finish())
            // 解压失败不能影响转发，也不能让 finish 丢掉已累计的数据
            source.on('error', () => collector.finish())
          }

          upRes.pipe(res)
          upRes.on('error', () => {
            try {
              res.end()
            } catch {
              /* ignore */
            }
          })
        }
      )
      current = upReq
      upReq.on('error', (e) => {
        // 是我们因为 IDE 断开而主动销毁的，不算上游失败，也没人可回复了
        if (clientGone) return
        log('error', `[KeyGateway] !! [${label}] upstream error: ${e.message}`)
        recordResponse(credential.id, 0, chat, startedAt)
        if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' })
        try {
          res.end(JSON.stringify({ message: 'upstream error: ' + e.message }))
        } catch {
          /* ignore */
        }
      })
      upReq.on('timeout', () => upReq.destroy(new Error('upstream timeout')))
      if (bodyBuf.length) upReq.write(bodyBuf)
      upReq.end()
    }

    attempt(1)
  })
}

/** 回一个 { message } 形状的 JSON 响应 */
function sendMessage(res: http.ServerResponse, status: number, message: string): void {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ message }))
}

/**
 * 两个代理共用的开头：健康检查直接应答，没配置 API Key 回 401。
 * 返回本次请求的凭证快照；已经应答过（不必再往下走）时返回 null。
 */
function preflight(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  getCredential: KeyProvider
): KeyCredential | null {
  if (req.url === HEALTH_PATH) {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end(HEALTH_MARKER)
    return null
  }
  const credential = getCredential()
  if (!credential) sendMessage(res, 401, t('kiro.gatewayNoApiKey'))
  return credential
}

function makeGenericHandler(
  label: string,
  baseFn: (region: string) => string,
  getCredential: KeyProvider,
  getRegion: RegionProvider
): http.RequestListener {
  return function handle(req, res) {
    const credential = preflight(req, res, getCredential)
    if (!credential) return
    forwardGeneric(req, res, label, baseFn, credential, getRegion)
  }
}

/** CPS 控制面：模型列表 / 用量可能以 awsJson（POST / + x-amz-target）方式请求，
 *  直接透传会 UnknownOperation 导致模型列表为空，这里显式识别并用 GET 应答。 */
function makeCpsHandler(getCredential: KeyProvider, getRegion: RegionProvider): http.RequestListener {
  return function handle(req, res) {
    // CPS 特例和普通透传共享同一份请求级凭证快照，不能在分支内二次读取。
    const credential = preflight(req, res, getCredential)
    if (!credential) return
    const region = getRegion()
    const clean = (req.url || '/').split('?')[0]
    const amzTarget = String(req.headers['x-amz-target'] || req.headers['x-amzn-target'] || '')
    const norm = (s: string): string => String(s).replace(/[^a-z0-9]/gi, '').toLowerCase()
    const key = norm(clean) + '|' + norm(amzTarget)
    const isModels = key.includes('availablemodels')
    const isUsage = key.includes('usagelimit')
    const contentType = amzTarget ? 'application/x-amz-json-1.0' : 'application/json'

    if (isModels || isUsage) {
      req.resume()
      const upPath = isModels
        ? '/List-Available-Models?origin=AI_EDITOR&maxResults=200'
        : '/Get-Usage-Limits?origin=AI_EDITOR&resourceType=AGENTIC_REQUEST'
      const label = isModels ? 'ListAvailableModels' : 'GetUsageLimits'
      recordForwarded(credential)
      // IDE 短时间内可能从多个入口并发读取同一列表。CPS 与应用内查询的参数、网络路径不同，单独合并。
      queryCps(keyRequestId(credential.key, region, upPath), () =>
        apiGet(managementBase(region), upPath, credential.key, isModels ? 'models' : undefined)
      )
        .then((r) => {
          const okStatus = r.statusCode >= 200 && r.statusCode < 300
          log('info', `[KeyGateway] <- [CPS] ${label} HTTP ${r.statusCode}`)
          res.writeHead(okStatus ? 200 : r.statusCode, { 'Content-Type': contentType })
          res.end(r.body)
        })
        .catch((e) => {
          log('warn', `[KeyGateway] !! [CPS] ${label} failed: ${e.message}`)
          res.writeHead(200, { 'Content-Type': contentType })
          res.end(JSON.stringify(isModels ? { models: [] } : {}))
        })
      return
    }
    forwardGeneric(req, res, 'CPS', managementBase, credential, getRegion)
  }
}

/** 本地端口绑定器：首次绑定失败立即报错，绝不在端点已经改写后悄悄重试。 */
class ProxyServer {
  private server: http.Server | null = null

  constructor(
    public port: number,
    private handler: http.RequestListener,
    private label: string
  ) {}

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      const srv = http.createServer(this.handler)
      const onError = (error: NodeJS.ErrnoException): void => {
        srv.removeListener('listening', onListening)
        try {
          srv.close()
        } catch {
          /* ignore */
        }
        const detail = error.code === 'EADDRINUSE'
          ? t('kiro.gatewayPortInUse', { port: this.port })
          : t('kiro.gatewayListenFailed', { label: this.label, error: error.message })
        log('error', `[KeyGateway] ${detail}`)
        reject(new Error(detail))
      }
      const onListening = (): void => {
        srv.removeListener('error', onError)
        // 绑定成功后仍保留运行期错误监听，避免未处理异常导致主进程退出
        srv.on('error', (error) => log('error', `[KeyGateway] [${this.label}] ${error.message}`))
        this.server = srv
        log('info', `[KeyGateway] [${this.label}] listening on 127.0.0.1:${this.port}`)
        resolve()
      }
      srv.once('error', onError)
      srv.once('listening', onListening)
      srv.listen(this.port, '127.0.0.1')
    })
  }

  isListening(): boolean {
    return !!this.server?.listening
  }

  stop(): void {
    const server = this.server
    if (!server) return
    this.server = null
    // 停止接收新连接，让已发送的请求正常完成。
    try {
      server.close()
    } catch {
      log('warn', '[KeyGateway] Server close failed')
    }
  }
}

// ---------------------------------------------------------------------------
// 网关生命周期：由 keyService 驱动
// ---------------------------------------------------------------------------
let krsServer: ProxyServer | null = null
let cpsServer: ProxyServer | null = null

/**
 * 先把两个端口都绑定成功，调用方才允许改写 settings.json。
 * 任意一个失败都会关闭另一个，保证不会留下半启动状态。
 */
export async function startGateway(
  krsPort: number,
  cpsPort: number,
  getCredential: KeyProvider,
  getRegion: RegionProvider,
  onObservationChanged?: ObservationChanged
): Promise<void> {
  if (krsPort === cpsPort) throw new Error(t('kiro.portsMustDiffer'))
  if (gatewayRunning() && krsServer?.port === krsPort && cpsServer?.port === cpsPort) return
  stopGateway()
  clearObservation()
  observationChanged = onObservationChanged ?? null

  krsServer = new ProxyServer(
    krsPort,
    makeGenericHandler('KRS', runtimeBase, getCredential, getRegion),
    'KRS'
  )
  cpsServer = new ProxyServer(cpsPort, makeCpsHandler(getCredential, getRegion), 'CPS')
  try {
    // 顺序绑定可保证失败时没有仍在异步 listen 的“游离”服务器。
    await krsServer.start()
    await cpsServer.start()
  } catch (error) {
    stopGateway()
    throw error
  }
}

export function stopGateway(): void {
  if (krsServer) {
    krsServer.stop()
    krsServer = null
    log('info', '[KeyGateway] [KRS] stopped')
  }
  if (cpsServer) {
    cpsServer.stop()
    cpsServer = null
    log('info', '[KeyGateway] [CPS] stopped')
  }
  clearObservation()
  observationChanged = null
  // 累计统计与历史要长期保留，这里只清 RPM 的内存窗口
  clearRpmWindows()
}

export function gatewayRunning(): boolean {
  return !!krsServer?.isListening() && !!cpsServer?.isListening()
}
