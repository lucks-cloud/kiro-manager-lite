// 账号测活：调 Kiro 官方对话接口做一次真实的流式请求
//
// 用量接口能通只说明 token 有效，不代表这个号真能出字：额度耗尽、模型无权限、
// 被风控降级都只在真正发起对话时才暴露。所以这里走和 Kiro IDE 完全一样的
// generateAssistantResponse，把流式增量原样回传界面。
import { createHash, randomUUID } from 'crypto'
import { errorMessage } from '../shared/errors'
import { listAvailableProfiles } from './kiroApi'
import {
  KIRO_BUILDER_ID_PLACEHOLDER_ARN,
  KIRO_SOCIAL_PROFILE_ARN,
  isSocialLogin
} from './kiroAuth'
import {
  AWS_SINGLE_ATTEMPT_HEADERS,
  awsInvocationId,
  codeWhispererEndpoint,
  kiroAmzUserAgent,
  kiroUserAgent,
  qEndpoint
} from './kiroEndpoints'
import { httpRequest, httpStream } from './net'
import { pushUnique } from './utils'
import { jsonOf, takeFrames, type EventFrame } from './eventStream'
import { parseModelEffort } from '../shared/modelSchema'
import type { ChatRawAttempt, ChatRawTrace, ChatTestInput, KiroModelInfo } from '../shared/types'
import type { HttpHeaders } from './net'

/**
 * 对话端点：主用 Amazon Q，失败回退 CodeWhisperer，两者请求体一致（固定 us-east-1）。
 * 顺序与官方 IDE 一致，也和反代的自动模式一致，测活结果才能代表反代实际走的路径。
 */
const CHAT_ENDPOINTS = [
  `${qEndpoint()}/generateAssistantResponse`,
  `${codeWhispererEndpoint()}/generateAssistantResponse`
]

/** 账号身份信息：决定请求头与 profileArn 的取法 */
interface AccountIdentity {
  profileArn?: string
  region?: string
  idp?: string
  authMethod?: string
}

/**
 * 对话与模型列表接口的请求头。
 *
 * 注意不要按 idp === 'Enterprise' 附加 TokenType: EXTERNAL_IDP：实测 IdC 登录的
 * Enterprise 账号（Kiro Power 之类）带上该头后，无论 profileArn 怎么给，
 * ListAvailableModels 与 generateAssistantResponse 都回 403
 * "User is not authorized to make this call."，去掉即通。
 */
export function authHeaders(accessToken: string): Record<string, string> {
  return {
    'content-type': 'application/json',
    Authorization: `Bearer ${accessToken}`,
    'user-agent': kiroUserAgent(),
    'x-amz-user-agent': kiroAmzUserAgent(),
    'x-amzn-kiro-agent-mode': 'vibe',
    'amz-sdk-invocation-id': awsInvocationId(),
    ...AWS_SINGLE_ATTEMPT_HEADERS
  }
}

/**
 * Kiro API Key（ksk_）的请求头：在 OAuth 那套之上声明 tokentype。
 * 请求体里绝不能带 profileArn——那属于 OAuth 登录，会让 ksk_ 被 403。
 */
export function apiKeyHeaders(apiKey: string): Record<string, string> {
  return {
    ...authHeaders(apiKey),
    tokentype: 'API_KEY',
    'x-amzn-codewhisperer-optout': 'true'
  }
}

/** API Key 的对话端点：固定走 runtime.{region}.kiro.dev，不是 CodeWhisperer / Amazon Q */
export function apiKeyChatEndpoint(region: string): string {
  return `https://runtime.${region}.kiro.dev/generateAssistantResponse`
}

/** 由 Kiro 自行挑模型：这种情况不能往请求里塞 modelId */
const AUTO_MODEL_ID = 'auto'

/**
 * 归一化 Claude 版本号里的短横线：claude-sonnet-4-5 → claude-sonnet-4.5。
 * 官方模型 ID 用点号，界面兜底列表和用户手填常写成短横，直接透传会被后端
 * 截成 claude-sonnet-4（丢掉 minor）甚至直接 400。
 * 只转 1~2 位数字的 minor，避免误伤日期快照（claude-sonnet-4-20250514）。
 */
function normalizeModelId(modelId: string): string {
  return modelId.trim().replace(/^(claude-(?:sonnet|haiku|opus))-(\d+)-(\d{1,2})(?=$|[^\d])/i, '$1-$2.$3')
}

/** ListAvailableProfiles 的结果缓存，避免每次测活都多打一次接口 */
const PROFILE_ARN_TTL = 10 * 60 * 1000
const profileArnCache = new Map<string, { arn?: string; at: number }>()

function tokenKey(accessToken: string): string {
  return createHash('sha256').update(accessToken).digest('hex').slice(0, 16)
}

/** 取未过期的缓存项；已过期的顺手删掉 */
function cachedProfileArn(key: string): { arn?: string; at: number } | undefined {
  const cached = profileArnCache.get(key)
  if (!cached) return undefined
  if (Date.now() - cached.at < PROFILE_ARN_TTL) return cached
  profileArnCache.delete(key)
  return undefined
}

/** 写入缓存，同时清掉其它已过期的条目：accessToken 会轮换，旧 token 的条目不会再被命中 */
function cacheProfileArn(key: string, arn: string | undefined): void {
  const now = Date.now()
  for (const [k, entry] of profileArnCache) {
    if (now - entry.at >= PROFILE_ARN_TTL) profileArnCache.delete(k)
  }
  profileArnCache.set(key, { arn, at: now })
}

/**
 * 该账号可以依次尝试的 profileArn，按成功率排序。
 *
 * 实测结论（KiroIDE-0.12.155 / aws-sdk-js-1.0.34 的 UA，2026-08）：
 *   - profileArn 是**必填**：不带会回 400 "profileArn is required for this request."
 *     （这是当前 UA 下的实测结论，不要按「不带也能通」去掉 ARN）
 *   - Enterprise / IdC：ListAvailableProfiles 返回的真实 ARN 最可信
 *   - Builder ID：没有 profile 概念，必须用 IDE 那个硬编码占位符，实测 200
 *   - Github / Google：后端认固定的 social ARN
 * 不带 profileArn 不作为候选：必然 400，只会多打一轮请求并把前一次更有价值的错误（如 403 封禁原因）顶掉。
 */
export async function arnCandidatesFor(
  accessToken: string,
  identity: AccountIdentity
): Promise<string[]> {
  const out: string[] = []

  // 账号里存着的 ARN（切号校验时实测过）最可信
  if (identity.profileArn) pushUnique(out, identity.profileArn)

  if (isSocialLogin({ authMethod: identity.authMethod, provider: identity.idp })) {
    pushUnique(out, KIRO_SOCIAL_PROFILE_ARN)
  } else {
    // IdC / Enterprise：问后端要这个账号自己的 profile
    const key = tokenKey(accessToken)
    const cached = cachedProfileArn(key)
    if (cached) {
      if (cached.arn) pushUnique(out, cached.arn)
    } else {
      const arns = await listAvailableProfiles(accessToken, identity.region)
      cacheProfileArn(key, arns[0])
      if (arns[0]) pushUnique(out, arns[0])
    }
    /*
     * BuilderId 没有 profile 概念，listAvailableProfiles 对它返回空，必须用 IDE 的硬编码占位符。
     * 已经拿到真实 profile 的 IdC / Enterprise 账号不再追加占位符：它属于另一个组织，
     * 对这类账号只会换来 403 "bearer token invalid"，还会把前一次更有价值的错误顶掉。
     */
    if (!out.length || identity.idp === 'BuilderId') pushUnique(out, KIRO_BUILDER_ID_PLACEHOLDER_ARN)
  }
  return out
}

/** 授权 / 参数类失败：换 profileArn 候选还有救，换端点没意义 */
function isAuthStatus(status: number): boolean {
  return status === 400 || status === 401 || status === 403
}

/** 账号级的最终结论（额度用尽 402、封禁 423）：换端点、换 profileArn 都是同样结果，直接以它为准 */
function isTerminalStatus(status: number): boolean {
  return status === 402 || status === 423
}

// ============ 模型列表 ============

interface RawModel {
  modelId?: string
  modelName?: string
  description?: string
  /** 该模型消耗额度的倍率，上游 Model schema 里的 rateMultiplier */
  rateMultiplier?: number
  /** 该模型额外可传的请求字段（JSON Schema），推理档位就藏在这里 */
  additionalModelRequestFieldsSchema?: unknown
  /** 上下文与输出上限；各模型差别很大，客户端配置要按模型取 */
  tokenLimits?: { maxInputTokens?: number; maxOutputTokens?: number }
  supportedInputTypes?: string[]
  rateUnit?: string
  promptCaching?: { supportsPromptCaching?: boolean }
}

/**
 * 拉一次原始响应（不做字段映射），只用于自检：
 * 我们映射出的 KiroModelInfo 只是上游 Model schema 的一个子集，
 * 排查「某个上限/能力从哪来」时需要看未经加工的那份。
 */
export async function listRawKiroModels(input: {
  accessToken: string
  profileArn?: string
  region?: string
  idp?: string
}): Promise<unknown> {
  const params = new URLSearchParams({ origin: 'AI_EDITOR', maxResults: '50' })
  for (const arn of await arnCandidatesFor(input.accessToken, input)) {
    params.set('profileArn', arn)
    const res = await httpRequest(`${qEndpoint(input.region)}/ListAvailableModels?${params}`, {
      method: 'GET',
      headers: { ...authHeaders(input.accessToken), accept: 'application/json' }
    })
    if (res.ok) return res.json()
  }
  throw new Error('所有 profileArn 候选都被拒')
}

/** 上游 Model schema → 我们用到的字段；OAuth 与 API Key 两条路返回的是同一份 schema */
function toModelInfo(m: RawModel & { modelId: string }): KiroModelInfo {
  return {
    modelId: m.modelId,
    modelName: m.modelName,
    description: m.description,
    rate: m.rateMultiplier,
    effort: parseModelEffort(m.additionalModelRequestFieldsSchema),
    maxInputTokens: m.tokenLimits?.maxInputTokens,
    maxOutputTokens: m.tokenLimits?.maxOutputTokens,
    // 下面三个只用来让 /v1/models 返回得完整，反代的转换逻辑不依赖它们
    inputTypes: Array.isArray(m.supportedInputTypes) ? m.supportedInputTypes : undefined,
    rateUnit: m.rateUnit,
    promptCaching: m.promptCaching?.supportsPromptCaching
  }
}

/** API Key 的模型列表原始响应（不做字段映射），自检用 */
export async function listRawApiKeyModels(apiKey: string, region: string): Promise<unknown> {
  const res = await httpRequest(
    `https://management.${region}.kiro.dev/List-Available-Models?origin=AI_EDITOR&maxResults=200`,
    { method: 'GET', headers: { ...apiKeyHeaders(apiKey), accept: 'application/json' } }
  )
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`)
  }
  return res.json<unknown>()
}

/**
 * 用 Kiro API Key 拉模型列表：走管理面 management.{region}.kiro.dev，
 * 与 Key 网关、API Key 页用的是同一个接口，返回的字段和 ListAvailableModels 一致。
 */
export async function listApiKeyModels(apiKey: string, region: string): Promise<KiroModelInfo[]> {
  const data = (await listRawApiKeyModels(apiKey, region)) as {
    defaultModel?: RawModel
    models?: RawModel[]
  }
  const seen = new Set<string>()
  const out: KiroModelInfo[] = []
  for (const m of [data.defaultModel, ...(data.models ?? [])]) {
    if (!m?.modelId || seen.has(m.modelId)) continue
    seen.add(m.modelId)
    out.push(toModelInfo(m as RawModel & { modelId: string }))
  }
  return out
}

/** 用一个确定的 profileArn 把分页拉完 */
async function fetchModelsWithArn(
  accessToken: string,
  identity: AccountIdentity,
  profileArn: string | undefined
): Promise<KiroModelInfo[]> {
  const models: KiroModelInfo[] = []
  const seen = new Set<string>()
  let nextToken: string | undefined

  const add = (m?: RawModel): void => {
    if (!m?.modelId || seen.has(m.modelId)) return
    seen.add(m.modelId)
    models.push(toModelInfo(m as RawModel & { modelId: string }))
  }

  do {
    const params = new URLSearchParams({ origin: 'AI_EDITOR', maxResults: '50' })
    if (profileArn) params.set('profileArn', profileArn)
    if (nextToken) params.set('nextToken', nextToken)

    const res = await httpRequest(`${qEndpoint(identity.region)}/ListAvailableModels?${params}`, {
      method: 'GET',
      headers: { ...authHeaders(accessToken), accept: 'application/json' }
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const err = new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`) as Error & { status?: number }
      err.status = res.status
      throw err
    }

    // 响应形如 { defaultModel: {...}, models: [...], nextToken }，
    // defaultModel 通常就是 auto，也已包含在 models 里，这里靠 modelId 去重
    const data = await res.json<{ defaultModel?: RawModel; models?: RawModel[]; nextToken?: string }>()
    add(data.defaultModel)
    for (const m of data.models ?? []) add(m)
    nextToken = data.nextToken
  } while (nextToken)

  return models
}

/**
 * 拉取该账号在 Kiro 官方可用的模型。
 *
 * profileArn 给错会直接 403，所以按候选逐个试（真实 ARN → 不带），
 * 全部被拒才把错误抛给界面（界面会回退到常用模型）。
 */
export async function listKiroModels(input: {
  accessToken: string
  profileArn?: string
  region?: string
  idp?: string
  authMethod?: string
}): Promise<KiroModelInfo[]> {
  // 入参已包含全部身份字段，直接当 identity 用
  const identity: AccountIdentity = input
  let lastError: Error | undefined

  for (const candidate of await arnCandidatesFor(input.accessToken, identity)) {
    try {
      const models = await fetchModelsWithArn(input.accessToken, identity, candidate)
      if (models.length) return models
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e))
      const status = (lastError as Error & { status?: number }).status
      // 非授权类错误（网络、5xx）换 ARN 也没用
      if (status !== undefined && !isAuthStatus(status)) break
    }
  }

  if (lastError) throw lastError
  return []
}

// ============ 对话测活 ============

interface ChatStreamCallbacks {
  onDelta: (text: string) => void
}

/** 原始返回最多留这么多帧 / 字节：长回答每个字都是一帧，不设上限会把内存和 IPC 撑大 */
const RAW_MAX_FRAMES = 4000
const RAW_MAX_BYTES = 3 * 1024 * 1024
/** 非 2xx 的响应体一般就是一句 JSON 报错，留 20KB 足够 */
const RAW_MAX_BODY = 20 * 1024

/**
 * 记录一次请求的原样返回（一个端点 × 一个 profileArn 算一次），测活结束后随结果或错误交给界面。
 * 只记响应，不记请求：请求头里有 token，不能下发到渲染层。
 * 尝试一开始就放进 trace，所以网络错误、超时、用户中止这些「没拿到响应」的情况也有记录。
 */
class RawRecorder {
  readonly raw: ChatRawAttempt
  private bytes = 0
  private readonly startedAt = Date.now()

  constructor(
    trace: ChatRawAttempt[],
    url: string,
    requestHeaders: Record<string, string>,
    profileArn?: string | null
  ) {
    this.raw = {
      url,
      ...(profileArn !== undefined ? { profileArn } : {}),
      requestHeaders: { ...requestHeaders },
      headers: {},
      frames: [],
      outcome: 'error',
      durationMs: 0,
      truncated: false
    }
    trace.push(this.raw)
  }

  response(status: number, headers: HttpHeaders): void {
    this.raw.status = status
    headers.forEach((value, name) => {
      if (!/^(set-cookie|authorization)$/i.test(name)) this.raw.headers[name] = value
    })
  }

  /** 非 2xx 的响应体原文 */
  body(text: string): void {
    this.raw.body = text.length > RAW_MAX_BODY ? `${text.slice(0, RAW_MAX_BODY)}…（已截断）` : text
  }

  /** 结束这次尝试：成功、失败（带原因）或用户中止 */
  finish(outcome: ChatRawAttempt['outcome'], error?: string): void {
    this.raw.outcome = outcome
    if (error) this.raw.error = error
    this.raw.durationMs = Date.now() - this.startedAt
  }

  /** data 是调用方已经解析好的负载，免得每帧解析两遍 */
  add(frame: EventFrame, data: Record<string, unknown>): void {
    if (this.raw.truncated) return
    const type =
      frame.headers[':event-type'] ??
      frame.headers[':exception-type'] ??
      frame.headers[':message-type'] ??
      '?'
    let payload: unknown = data
    /*
     * jsonOf 解析失败也返回空对象，和真正的 {} 分不开。只有拿到空对象时才再试一次：
     * 真是 {} 就保留，解析不了就改存原文，免得信息丢了。
     */
    if (frame.payload.length && !Object.keys(data).length) {
      try {
        JSON.parse(frame.payload.toString('utf8'))
      } catch {
        payload = frame.payload.toString('utf8')
      }
    }
    this.bytes += frame.payload.length
    if (this.raw.frames.length >= RAW_MAX_FRAMES || this.bytes > RAW_MAX_BYTES) {
      this.raw.truncated = true
      return
    }
    this.raw.frames.push({ type, payload })
  }
}

/** 测活失败时带着全部尝试的原始返回抛出，IPC 层取出来交给界面 */
class ChatTestError extends Error {
  constructor(
    message: string,
    readonly trace: ChatRawTrace
  ) {
    super(message)
  }
}

/** 从任意错误里取原始返回；不是测活抛出的就没有 */
export function chatTraceOf(error: unknown): ChatRawTrace | undefined {
  return error instanceof ChatTestError ? error.trace : undefined
}

interface ChatStreamResult {
  /** 官方原始返回（全部尝试） */
  raw?: ChatRawTrace
  /** 实际用上的端点名，便于界面提示走的是哪条链路 */
  endpoint: string
  /** 完整回复文本 */
  text: string
  /** 首个字符到达耗时（毫秒） */
  firstByteMs: number
  totalMs: number
  /** 后端在流里回报的模型。实测 Kiro 对 auto 不回具体模型（不回或原样回 "auto"），只有点名模型时才回那个模型 */
  modelId?: string
  /** 思考内容字数，走推理链路的模型才有 */
  thinkingChars?: number
}

/**
 * 拼一段和 Kiro IDE 同类的上下文。
 *
 * 后端只负责路由模型，不会告诉模型「你是谁、现在几点」——这些是 IDE 在系统提示里
 * 自己注入的。所以裸问「你是什么模型 / 现在几点」时模型只能回答不知道，
 * 这不代表请求没带 modelId。测活始终补上同样的上下文，行为才和 IDE 一致。
 */
function contextPrefix(modelId: string): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const now = new Date()
  const local = now.toLocaleString('zh-CN', { hour12: false })
  const name = !modelId || modelId === AUTO_MODEL_ID ? 'auto（由 Kiro 按任务选择）' : modelId
  return [
    '<model_information>',
    `Name: ${name}`,
    '</model_information>',
    '',
    '<current_date_and_time>',
    `Local: ${local} (${timeZone})`,
    `ISO: ${now.toISOString()}`,
    '</current_date_and_time>',
    '',
    ''
  ].join('\n')
}

function buildPayload(input: ChatTestInput, profileArn: string | undefined): Record<string, unknown> {
  const userInputMessage: Record<string, unknown> = {
    content: contextPrefix(input.modelId) + input.message,
    origin: 'AI_EDITOR',
    userInputMessageContext: {}
  }
  // auto 表示交给 Kiro 选模型，带上字面量 "auto" 后端会 400
  if (input.modelId && input.modelId !== AUTO_MODEL_ID) {
    userInputMessage.modelId = normalizeModelId(input.modelId)
  }

  const payload: Record<string, unknown> = {
    conversationState: {
      agentContinuationId: randomUUID(),
      agentTaskType: 'vibe',
      chatTriggerType: 'MANUAL',
      conversationId: randomUUID(),
      currentMessage: { userInputMessage }
    }
  }
  /*
   * additionalModelRequestFields 放在请求体**根级**（与 conversationState 同层）。
   * 实测出来的：放在 userInputMessage / userInputMessageContext / conversationState 里
   * 一律 200 但被静默忽略；只有根级会校验内容 —— 给非法档位时才回
   * 400 "Invalid additionalModelRequestFields: does not have a value in the enumeration [...]"。
   * 字段名也按模型校验：Claude 系只认 output_config、GPT 系只认 reasoning，
   * 而本来没有这一层的模型（如 claude-sonnet-4.5）带上就回
   * 400 "additionalModelRequestFields is not supported for this model"。
   * 所以档位只能来自该模型自己的 schema，不能跨模型套用。
   */
  if (input.additionalModelRequestFields) {
    payload.additionalModelRequestFields = input.additionalModelRequestFields
  }
  if (profileArn) payload.profileArn = profileArn
  return payload
}

/** 读完一次对话的事件流得到的结果 */
interface ChatStreamRead {
  text: string
  firstByteMs: number
  modelId?: string
  thinkingChars: number
}

/**
 * 读完 generateAssistantResponse 的事件流：正文增量实时回调给界面，思考内容只计数，
 * 每一帧都记进 recorder。流里出现异常帧就取消读取并抛出上游给的原因。
 * 账号测活与 API Key 测活的响应格式完全一致，共用这一份。
 */
async function readChatStream(
  body: ReadableStream<Uint8Array>,
  recorder: RawRecorder,
  startedAt: number,
  onDelta: (text: string) => void
): Promise<ChatStreamRead> {
  const reader = body.getReader()
  const out: ChatStreamRead = { text: '', firstByteMs: 0, thinkingChars: 0 }
  let buffer: Buffer = Buffer.alloc(0)

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer = Buffer.concat([buffer, Buffer.from(value)])
    const { frames, rest } = takeFrames(buffer)
    buffer = rest

    for (const frame of frames) {
      const eventType = frame.headers[':event-type']
      const data = jsonOf(frame.payload)
      recorder.add(frame, data)

      if (frame.headers[':message-type'] === 'exception' || frame.headers[':exception-type']) {
        const kind = frame.headers[':exception-type'] || 'Exception'
        const msg = typeof data.message === 'string' ? data.message : ''
        await reader.cancel().catch(() => undefined)
        throw new Error(`${kind}${msg ? `: ${msg}` : ''}`)
      }

      // 后端只在点名模型时回 modelId，抓到就用于界面回显
      if (typeof data.modelId === 'string' && data.modelId) out.modelId = data.modelId

      if (eventType === 'assistantResponseEvent' && typeof data.content === 'string') {
        if (!out.firstByteMs) out.firstByteMs = Date.now() - startedAt
        out.text += data.content
        onDelta(data.content)
      }

      // 推理型模型（opus-5 等）会先推一段 thinking，只计数不混进正文
      if (eventType === 'reasoningContentEvent') {
        const reasoning = (data.reasoningContentEvent ?? data) as { text?: unknown }
        if (typeof reasoning.text === 'string') out.thinkingChars += reasoning.text.length
      }
    }
  }
  return out
}

/** 用一个确定的 profileArn 跑一遍端点列表；每个端点的请求都记进 trace */
async function streamWithArn(
  input: ChatTestInput,
  profileArn: string | undefined,
  callbacks: ChatStreamCallbacks,
  trace: ChatRawAttempt[],
  signal?: AbortSignal
): Promise<ChatStreamResult> {
  const body = JSON.stringify(buildPayload(input, profileArn))
  const headers = authHeaders(input.accessToken)

  let lastError = ''
  for (const [index, url] of CHAT_ENDPOINTS.entries()) {
    const startedAt = Date.now()
    const recorder = new RawRecorder(trace, url, headers, profileArn ?? null)
    // 这个端点上是否已经往界面推过字：推过之后再失败不能换端点重发，否则回复会拼成两段
    let emitted = false
    try {
      const res = await httpStream(url, { method: 'POST', headers, body, signal })
      recorder.response(res.status, res.headers)

      if (!res.ok || !res.body) {
        const raw = await res.text().catch(() => '')
        recorder.body(raw)
        lastError = `HTTP ${res.status}: ${raw.slice(0, 300) || '没有响应体'}`
        recorder.finish('error', lastError)
        // 凭证 / 权限问题换端点没有意义，交给上层换 profileArn 候选；账号级结论直接向上抛
        if (isAuthStatus(res.status) || isTerminalStatus(res.status)) {
          const err = new Error(lastError) as Error & { status?: number }
          err.status = res.status
          throw err
        }
        continue
      }

      const read = await readChatStream(res.body, recorder, startedAt, (delta) => {
        emitted = true
        callbacks.onDelta(delta)
      })

      if (!read.text) {
        lastError = read.thinkingChars
          ? `只返回了 ${read.thinkingChars} 字思考内容，没有正文`
          : '接口返回了空响应，账号可能没有该模型的调用权限'
        recorder.finish('error', lastError)
        if (index < CHAT_ENDPOINTS.length - 1) continue
        throw new Error(lastError)
      }

      recorder.finish('success')
      return {
        endpoint: new URL(url).host,
        text: read.text,
        firstByteMs: read.firstByteMs,
        totalMs: Date.now() - startedAt,
        modelId: read.modelId,
        thinkingChars: read.thinkingChars || undefined
      }
    } catch (e) {
      lastError = errorMessage(e)
      if (signal?.aborted) {
        recorder.finish('cancelled', '已取消')
        throw new Error('已取消')
      }
      // 网络错误、超时、异常帧：前面没 finish 过的在这里补上原因
      if (!recorder.raw.error) recorder.finish('error', lastError)
      // 已经出过字：只能就此报错，换端点重发会让界面出现两段拼起来的回复
      if (emitted) throw e
      // 授权类错误不再试下一个端点，直接冒泡让上层换 profileArn
      const status = (e as { status?: number }).status
      if (status !== undefined && (isAuthStatus(status) || isTerminalStatus(status))) throw e
      // 最后一个端点也失败才向上抛
      if (index === CHAT_ENDPOINTS.length - 1) throw new Error(lastError)
    }
  }

  throw new Error(lastError || '对话测试失败')
}

/**
 * 发起一次流式对话。
 *
 * profileArn 按候选逐个实测（账号自己的真实 ARN → 不带），只要有一个能出字就算通。
 * 已经开始出字之后不再重试，避免界面上出现两段拼在一起的回复。
 *
 * 每一次尝试（profileArn × 端点）都留下原始返回：成功时放进结果的 raw，
 * 失败时随 ChatTestError 抛出，界面两种情况都能查看。
 */
export async function streamKiroChat(
  input: ChatTestInput,
  callbacks: ChatStreamCallbacks,
  signal?: AbortSignal
): Promise<ChatStreamResult> {
  const trace: ChatRawAttempt[] = []
  const fail = (e: unknown): ChatTestError => new ChatTestError(errorMessage(e), { attempts: trace })

  let candidates: string[]
  try {
    candidates = await arnCandidatesFor(input.accessToken, input)
  } catch (e) {
    // 还没向对话接口发请求（查 profile 失败）：trace 为空，界面不显示查看按钮
    throw fail(e)
  }
  let lastError: unknown

  for (const [index, candidate] of candidates.entries()) {
    let started = false
    try {
      const result = await streamWithArn(
        input,
        candidate,
        {
          onDelta: (delta) => {
            started = true
            callbacks.onDelta(delta)
          }
        },
        trace,
        signal
      )
      return { ...result, raw: { attempts: trace } }
    } catch (e) {
      lastError = e
      if (signal?.aborted) throw fail(new Error('已取消'))
      // 额度用尽、封禁是账号本身的结论，换 profileArn 也一样，不再多试
      const status = (e as { status?: number }).status
      if (started || index === candidates.length - 1 || (status !== undefined && isTerminalStatus(status))) {
        throw fail(e)
      }
    }
  }

  throw fail(lastError instanceof Error ? lastError : new Error('对话测试失败'))
}

// ============ API Key（ksk_）真实对话测活 ============

/**
 * 使用 Kiro 官方 API Key 发起一次真实流式对话。
 * 与 OAuth 账号的 conversationState / event-stream 完全一致，但：
 * - 端点固定为 runtime.{region}.kiro.dev
 * - 认证增加 tokentype: API_KEY
 * - 请求体绝不携带 profileArn
 */
export async function streamApiKeyChat(
  apiKey: string,
  region: string,
  input: {
    modelId: string
    message: string
    additionalModelRequestFields?: Record<string, unknown>
  },
  callbacks: ChatStreamCallbacks,
  signal?: AbortSignal
): Promise<ChatStreamResult> {
  if (!apiKey.startsWith('ksk_')) throw new Error('API Key 格式无效')
  const chatInput: ChatTestInput = {
    accountId: 'api-key',
    accessToken: '',
    modelId: input.modelId,
    message: input.message,
    region,
    additionalModelRequestFields: input.additionalModelRequestFields
  }
  const body = JSON.stringify(buildPayload(chatInput, undefined))
  const url = apiKeyChatEndpoint(region)
  const startedAt = Date.now()
  // API Key 只有一个端点、不带 profileArn，trace 里就这一次
  const trace: ChatRawAttempt[] = []
  const headers = apiKeyHeaders(apiKey)
  const recorder = new RawRecorder(trace, url, headers)

  try {
    const res = await httpStream(url, {
      method: 'POST',
      headers,
      body,
      signal
    })
    recorder.response(res.status, res.headers)

    if (!res.ok || !res.body) {
      const raw = await res.text().catch(() => '')
      recorder.body(raw)
      throw new Error(`HTTP ${res.status}: ${raw.slice(0, 300) || '没有响应体'}`)
    }

    const read = await readChatStream(res.body, recorder, startedAt, callbacks.onDelta)

    if (!read.text) {
      throw new Error(
        read.thinkingChars
          ? `只返回了 ${read.thinkingChars} 字思考内容，没有正文`
          : '接口返回了空响应，Key 可能没有该模型的调用权限或额度已用尽'
      )
    }

    recorder.finish('success')
    return {
      endpoint: new URL(url).host,
      text: read.text,
      firstByteMs: read.firstByteMs,
      totalMs: Date.now() - startedAt,
      modelId: read.modelId,
      thinkingChars: read.thinkingChars || undefined,
      raw: { attempts: trace }
    }
  } catch (error) {
    if (signal?.aborted) {
      recorder.finish('cancelled', '已取消')
      throw new ChatTestError('已取消', { attempts: trace })
    }
    recorder.finish('error', errorMessage(error))
    throw new ChatTestError(errorMessage(error), { attempts: trace })
  }
}
