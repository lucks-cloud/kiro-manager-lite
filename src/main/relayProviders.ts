// API反代：第三方模型供应商（中转站）的管理
//
// 本机转发由 relayServer 负责。这里管理：
//  - 供应商的增删改与选中（存在加密的主库里，见 store 的 relayProviders）；
//  - 按填写中的地址与 Key 获取模型列表（做法照 cc-switch 的 model_fetch.rs）；
//  - 请求地址测速。
// 出站请求一律走 net.ts 的 httpRequest，用户在设置里配的网络代理同样生效。
import { randomUUID } from 'crypto'
import { httpRequest } from './net'
import { log } from './logger'
import { t } from './i18n'
import { getRelayRoute, getRelayServerConfig, getRelayProviders, getRelayState, setRelayCurrentId, setRelayProviders } from './store'
import { errorMessage } from '../shared/errors'
import { cleanRelayModels, RELAY_PROTOCOLS, KNOWN_COMPAT_SUFFIXES, NON_CHAT_ENDPOINT_TYPES } from '../shared/relayModels'
import type {
  RelayLatencyResult,
  RelayFetchedModel,
  RelayModelFetchInput,
  RelayModelFetchResult,
  RelayProtocol,
  RelayProvider,
  RelayProviderInput,
  RelayState
} from '../shared/types'

/** 协议在提示文案里的叫法：协议名属于技术标识，不翻译 */
export const RELAY_PROTOCOL_LABELS: Record<RelayProtocol, string> = {
  anthropic: 'Anthropic Messages',
  openai: 'OpenAI Chat Completions',
  responses: 'OpenAI Responses'
}

/**
 * 请求带的 User-Agent。不能不带：前面挡着 Cloudflare / WAF 的中转站对没有 UA 的请求一律 403，
 * 界面上会被误读成「API Key 不对」（cc-switch #7427 踩过）。
 */
const RELAY_USER_AGENT = 'Kiro-Manager-Lite'

const FETCH_TIMEOUT_MS = 15_000
const LATENCY_TIMEOUT_MS = 8_000

/** 控制字符：换行会把写进 TOML / YAML / 请求头的值截断或拆行，一律拒绝 */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isHttpUrlText(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && !!url.hostname
  } catch {
    return false
  }
}

/**
 * 用户贴进来的往往是完整接口地址（…/v1/chat/completions、…/v1/messages），
 * 客户端写入时要的是前面那段，所以把这些接口后缀摘掉。
 */
const ENDPOINT_SUFFIXES = ['/chat/completions', '/responses', '/messages', '/models']

/**
 * 规范化请求地址：必须是 http(s)；去掉查询串、锚点、末尾斜杠与接口后缀。
 * 保留 /v1、/api/anthropic 这类路径：不同协议从它换算各自的地址（见 relayEndpoints）。
 */
function normalizeBaseUrl(raw: unknown): string {
  const value = text(raw)
  if (!value) throw new Error(t('relay.baseUrlRequired'))
  if (!isHttpUrlText(value)) throw new Error(t('relay.baseUrlInvalid'))
  const url = new URL(value)
  // 查询串夹在中间的话，客户端在后面拼 /v1/messages 时会拼进参数里
  url.search = ''
  url.hash = ''
  let pathname = url.pathname.replace(/\/+$/, '')
  const lower = pathname.toLowerCase()
  const suffix = ENDPOINT_SUFFIXES.find((s) => lower.endsWith(s))
  if (suffix) pathname = pathname.slice(0, -suffix.length).replace(/\/+$/, '')
  url.pathname = pathname || '/'
  return url.toString().replace(/\/+$/, '')
}

/** 路径最后一段是不是 /v{N}（/v1、智谱的 …/paas/v4）：版本号已在路径里，OpenAI 系接口直接接在后面 */
function endsWithVersionSegment(url: string): boolean {
  return /\/v\d+$/i.test(url)
}

/**
 * 按协议换算写进客户端的地址：
 *  - Anthropic：不带 /v1 的根地址，客户端（官方 SDK）自己拼 /v1/messages；
 *  - OpenAI / Responses：带版本段的地址，客户端在后面拼 /chat/completions、/responses。
 * 填的是 …/v1 就各取所需；没有版本段的补 /v1；/v4 这类非 v1 的版本段两边都原样用。
 */
export function relayEndpoints(baseUrl: string): { anthropicBaseUrl: string; openaiBaseUrl: string } {
  const base = baseUrl.trim().replace(/\/+$/, '')
  if (/\/v1$/i.test(base)) return { anthropicBaseUrl: base.slice(0, -3), openaiBaseUrl: base }
  if (endsWithVersionSegment(base)) return { anthropicBaseUrl: base, openaiBaseUrl: base }
  return { anthropicBaseUrl: base, openaiBaseUrl: `${base}/v1` }
}

/** 勾选的协议：只留认识的、去重、按固定顺序；一个都没有时三种全给 */
function cleanProtocols(value: unknown): RelayProtocol[] {
  const picked = Array.isArray(value) ? value : []
  const list = RELAY_PROTOCOLS.filter((p) => picked.includes(p))
  return list.length ? list : [...RELAY_PROTOCOLS]
}

/** 校验并整理提交的内容；不合法时抛出给用户看的错误。模型列表的清洗规则见 cleanRelayModels */
function cleanProviderInput(
  input: RelayProviderInput
): Omit<RelayProvider, 'id' | 'createdAt' | 'updatedAt'> {
  // 名字会写进客户端配置里的注释与显示名，压成一行
  const name = text(input?.name).replace(/\s+/g, ' ')
  if (!name) throw new Error(t('relay.nameRequired'))
  const apiKey = text(input?.apiKey)
  if (!apiKey) throw new Error(t('relay.apiKeyRequired'))
  if (CONTROL_CHARS.test(apiKey)) throw new Error(t('relay.apiKeyInvalid'))
  const baseUrl = normalizeBaseUrl(input?.baseUrl)
  const websiteUrl = text(input?.websiteUrl)
  if (websiteUrl && !isHttpUrlText(websiteUrl)) throw new Error(t('relay.websiteUrlInvalid'))
  const models = cleanRelayModels(input?.models)
  const defaultModel = text(input?.defaultModel)
  if (defaultModel && !models.some((m) => m.id === defaultModel)) {
    throw new Error(t('relay.defaultModelNotInList', { model: defaultModel }))
  }
  const note = text(input?.note)
  return {
    name,
    ...(note ? { note } : {}),
    ...(websiteUrl ? { websiteUrl } : {}),
    apiKey,
    baseUrl,
    protocols: cleanProtocols(input?.protocols),
    models,
    ...(defaultModel ? { defaultModel } : {})
  }
}

/** 新建或编辑（带 id）；返回更新后的整份状态 */
export function saveRelayProvider(input: RelayProviderInput): RelayState {
  const cleaned = cleanProviderInput(input)
  const providers = getRelayProviders()
  const now = Date.now()
  const id = text(input?.id)
  if (id) {
    const index = providers.findIndex((p) => p.id === id)
    if (index < 0) throw new Error(t('relay.providerNotFound'))
    providers[index] = { ...cleaned, id, createdAt: providers[index].createdAt, updatedAt: now }
    setRelayProviders(providers)
    log('info', `[Relay] 已更新供应商 ${cleaned.name}（${cleaned.baseUrl}）`)
    return getRelayState()
  }
  const created: RelayProvider = { ...cleaned, id: randomUUID(), createdAt: now, updatedAt: now }
  providers.push(created)
  setRelayProviders(providers)
  // 还没有选中的供应商时直接选中新建的这个：一键写入写的是选中的那个，省得用户再点一次
  if (!getRelayState().currentId && !getRelayServerConfig().disabled) setRelayCurrentId(created.id)
  log('info', `[Relay] 已添加供应商 ${created.name}（${created.baseUrl}）`)
  return getRelayState()
}

/**
 * 删除供应商。已经写进客户端的配置不动：客户端照样连本机转发服务，但转发服务找不到这个供应商，
 * 请求一律回 503（relay.forwardProviderGone）；界面上显示为未接入，需要的话用户自己去还原或改接别的供应商。
 */
export function deleteRelayProvider(id: string): RelayState {
  const state = getRelayState()
  const target = state.providers.find((p) => p.id === id)
  if (!target) return state
  setRelayProviders(state.providers.filter((p) => p.id !== id))
  if (state.currentId === id) setRelayCurrentId(null)
  log('info', `[Relay] 已删除供应商 ${target.name}`)
  return getRelayState()
}

export function reorderRelayProviders(ids: string[]): RelayState {
  const providers = getRelayProviders()
  const byId = new Map(providers.map(p => [p.id, p]))
  if (!Array.isArray(ids) || ids.length !== providers.length || new Set(ids).size !== ids.length ||
      ids.some(id => !byId.has(id))) throw new Error(t('relay.providerNotFound'))
  setRelayProviders(ids.map(id => byId.get(id)!))
  return getRelayState()
}

/** 只改选中，不改任何客户端配置；null 表示不选 */
export function setCurrentRelayProvider(id: string | null): RelayState {
  if (id && !getRelayRoute(id)) throw new Error(t('relay.providerNotFound'))
  setRelayCurrentId(id || null)
  return getRelayState()
}

// ============ 获取模型列表 ============

/**
 * 模型列表接口的候选地址，按顺序尝试，404 / 405 就换下一个：
 *  1. 地址以版本段 /v{N} 结尾时拼 /models（不能再补 /v1，否则 …/paas/v4/v1/models 必然 404），
 *     版本段不是 v1 时再兜底试一次 /v1/models；否则拼 /v1/models；
 *  2. 命中兼容子路径后缀时，剥掉后缀再试 /v1/models 与 /models
 *     （阿里云百炼的 /apps/anthropic 另有一个 /compatible-mode/v1/models）。
 */
function modelListCandidates(baseUrl: string): string[] {
  const base = baseUrl.trim().replace(/\/+$/, '')
  const out: string[] = []
  if (endsWithVersionSegment(base)) {
    out.push(`${base}/models`)
    if (!/\/v1$/i.test(base)) out.push(`${base}/v1/models`)
  } else {
    out.push(`${base}/v1/models`)
  }
  const suffix = KNOWN_COMPAT_SUFFIXES.find((s) => base.endsWith(s))
  if (suffix) {
    const root = base.slice(0, -suffix.length).replace(/\/+$/, '')
    if (/^https?:\/\/[^/]+/i.test(root)) {
      out.push(`${root}/v1/models`, `${root}/models`)
      if (suffix === '/apps/anthropic') out.push(`${root}/compatible-mode/v1/models`)
    }
  }
  return [...new Set(out)]
}

/**
 * 取模型列表的请求头，按顺序试，前一组被拒（401 / 403）才试下一组：
 *  - 勾了 OpenAI / Responses：先只带 Bearer。new-api 系中转站看到 anthropic-version 头会按 Anthropic 的格式回列表，
 *    那种格式没有 owned_by，选择模型时就看不到每个模型属于哪个分组；
 *  - 同时勾了 Anthropic：Bearer 被拒再带上 x-api-key 与版本头重试一次（只认 x-api-key 的中转站）；
 *  - 只勾了 Anthropic：按官方接口的规矩只带 x-api-key 与版本头——官方 /v1/models 缺版本头会直接 400。
 */
function modelFetchHeaderSets(apiKey: string, protocols: RelayProtocol[]): Record<string, string>[] {
  const base = { 'User-Agent': RELAY_USER_AGENT, Accept: 'application/json' }
  const anthropicHeaders = { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
  const anthropic = protocols.includes('anthropic')
  const openaiStyle = protocols.includes('openai') || protocols.includes('responses')
  if (!openaiStyle && anthropic) return [{ ...base, ...anthropicHeaders }]
  const bearer = { ...base, Authorization: `Bearer ${apiKey}` }
  return anthropic ? [bearer, { ...bearer, ...anthropicHeaders }] : [bearer]
}

function isNonChatModel(entry: Record<string, unknown>): boolean {
  const types = entry.supported_endpoint_types
  return Array.isArray(types) && typeof types[0] === 'string' && NON_CHAT_ENDPOINT_TYPES.includes(types[0])
}

function nonEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * 解析模型列表响应：OpenAI / Anthropic 风格用 data[].id，带上 owned_by（new-api 系会给）；
 * 没有 data 时看 models[]（Codex 远端目录风格，智谱 /api/v1 就是这样），取 slug，回退 id，
 * 再回退 Google 风格的 name（models/<id>，去掉前缀）。结果按 id 去重并排序。
 */
export function parseModelList(body: unknown): RelayFetchedModel[] {
  const doc = (body && typeof body === 'object' ? body : {}) as { data?: unknown; models?: unknown }
  const objects = (list: unknown[]): Record<string, unknown>[] =>
    list.filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && !Array.isArray(m))
  function model(entry: Record<string, unknown>, id: string): RelayFetchedModel {
    const raw = nonEmpty(entry.name)
    const name = nonEmpty(entry.display_name) || nonEmpty(entry.displayName) ||
      nonEmpty(entry.modelName) || (raw.startsWith('models/') ? '' : raw)
    const ownedBy = nonEmpty(entry.owned_by)
    return { id, ...(name ? { name } : {}), ...(ownedBy ? { ownedBy } : {}) }
  }
  let entries: RelayFetchedModel[] = []
  const data = Array.isArray(body) ? body : doc.data
  if (Array.isArray(data)) {
    entries = objects(data)
      .filter((m) => !isNonChatModel(m))
      .map(m => model(m, nonEmpty(m.id)))
  } else if (Array.isArray(doc.models)) {
    entries = doc.models.map((m) => {
      if (typeof m === 'string') return { id: m.trim() }
      if (!m || typeof m !== 'object') return { id: '' }
      const entry = m as Record<string, unknown>
      const name = nonEmpty(entry.name)
      return model(entry, nonEmpty(entry.slug) || nonEmpty(entry.id) || (name.startsWith('models/') ? name.slice(7) : ''))
    })
  }
  const byId = new Map<string, RelayFetchedModel>()
  for (const entry of entries) if (entry.id && !byId.has(entry.id)) byId.set(entry.id, entry)
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

function isAbortError(error: unknown): boolean {
  const e = error as { name?: string; message?: string } | null
  return e?.name === 'AbortError' || /aborted/i.test(e?.message ?? '')
}

/**
 * 网络错误的说明。undici 只给一句 fetch failed，真正的原因（ENOTFOUND、ECONNREFUSED、证书错误……）
 * 在 cause 里，带上它用户才分得清是地址写错了、没开代理还是对方没在跑。
 */
function networkError(error: unknown): string {
  const message = errorMessage(error)
  const cause = (error as { cause?: { code?: unknown; message?: unknown } } | null)?.cause
  const detail = typeof cause?.code === 'string' ? cause.code : typeof cause?.message === 'string' ? cause.message : ''
  return detail && !message.includes(detail) ? `${message} (${detail})` : message
}

/** 报错里带回供应商的原话方便排查，但截短、并把 Key 打码（有的中转站会把收到的 Key 原样回显） */
function errorBody(body: string, apiKey: string): string {
  const masked = apiKey ? body.split(apiKey).join('***') : body
  const flat = masked.replace(/\s+/g, ' ').trim()
  return flat.length > 300 ? `${flat.slice(0, 300)}…` : flat
}

/** 用填写中的地址与 Key 取模型列表（表单里还没保存也能取） */
export async function fetchRelayModels(input: RelayModelFetchInput): Promise<RelayModelFetchResult> {
  const baseUrl = normalizeBaseUrl(input?.baseUrl)
  const apiKey = text(input?.apiKey)
  if (!apiKey) throw new Error(t('relay.apiKeyRequired'))
  if (CONTROL_CHARS.test(apiKey)) throw new Error(t('relay.apiKeyInvalid'))
  const candidates = modelListCandidates(baseUrl)
  const headerSets = modelFetchHeaderSets(apiKey, cleanProtocols(input?.protocols))

  for (const url of candidates) {
    for (const [attempt, headers] of headerSets.entries()) {
      let res: Awaited<ReturnType<typeof httpRequest>>
      try {
        res = await httpRequest(url, { headers, timeoutMs: FETCH_TIMEOUT_MS })
      } catch (error) {
        // 连不上就不用试下一个地址了：同一台主机，换路径也一样连不上
        throw new Error(
          isAbortError(error)
            ? t('relay.requestTimeout', { seconds: FETCH_TIMEOUT_MS / 1000 })
            : t('relay.fetchModelsFailed', { error: networkError(error) })
        )
      }
      const body = await res.text().catch(() => '')
      // 这个地址没有模型列表接口：换下一个地址，换请求头没用
      if (res.status === 404 || res.status === 405) break
      // 鉴权方式不对：还有别的请求头可试就换一组再来
      if ((res.status === 401 || res.status === 403) && attempt < headerSets.length - 1) continue
      if (!res.ok) {
        throw new Error(t('relay.fetchModelsHttp', { status: res.status, body: errorBody(body, apiKey) }))
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(body)
      } catch {
        throw new Error(t('relay.fetchModelsBadJson'))
      }
      const models = parseModelList(parsed)
      log('info', `[Relay] 从 ${url} 取到 ${models.length} 个模型`)
      return { models, url }
    }
  }
  throw new Error(t('relay.fetchModelsNotFound', { urls: candidates.join(', ') }))
}

// ============ 测速 ============

/** 读完响应体（连接才能回到连接池给下一次复用），最多等 3 秒，读不完也不影响结果 */
async function drain(res: Awaited<ReturnType<typeof httpRequest>>): Promise<void> {
  await Promise.race([res.arrayBuffer().catch(() => undefined), new Promise((r) => setTimeout(r, 3_000))])
}

/**
 * 请求地址测速：GET 一次地址本身，收到任何 HTTP 响应（哪怕 404 / 401）都算连通，
 * 量的是到响应头的时间。先预热一次再计时：第一次要做 DNS、TCP、TLS（走代理时还要建隧道），
 * 量出来的主要是建连开销，第二次复用连接，才接近客户端连续使用时的延迟。
 */
export async function testRelayLatency(raw: string): Promise<RelayLatencyResult> {
  let url: string
  try {
    url = normalizeBaseUrl(raw)
  } catch (error) {
    return { url: text(raw), ok: false, error: errorMessage(error) }
  }
  const headers = { 'User-Agent': RELAY_USER_AGENT }
  const timeout = t('relay.requestTimeout', { seconds: LATENCY_TIMEOUT_MS / 1000 })
  try {
    const warm = await httpRequest(url, { headers, timeoutMs: LATENCY_TIMEOUT_MS })
    await drain(warm)
  } catch (error) {
    // 预热就超时了，再等一轮也是超时，直接报；别的错误（比如连接被重置）再正式试一次
    if (isAbortError(error)) return { url, ok: false, error: timeout }
  }
  try {
    const started = performance.now()
    const res = await httpRequest(url, { headers, timeoutMs: LATENCY_TIMEOUT_MS })
    const latencyMs = Math.round(performance.now() - started)
    await drain(res)
    return { url, ok: true, status: res.status, latencyMs }
  } catch (error) {
    return { url, ok: false, error: isAbortError(error) ? timeout : networkError(error) }
  }
}
