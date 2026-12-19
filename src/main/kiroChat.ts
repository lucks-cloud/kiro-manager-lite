// 账号测活：调 Kiro 官方对话接口做一次真实的流式请求
//
// 用量接口能通只说明 token 有效，不代表这个号真能出字：额度耗尽、模型无权限、
// 被风控降级都只在真正发起对话时才暴露。所以这里走和 Kiro IDE 完全一样的
// generateAssistantResponse，把流式增量原样回传界面。
import { randomUUID } from 'crypto'
import { errorMessage } from '../shared/errors'
import { keyRequestId, sharePendingQueries } from './keyRequests'
import { mayRetryProfile, profileCandidates, profileKey, type AccountIdentity } from './kiroProfileArn'
import {
  AWS_SINGLE_ATTEMPT_HEADERS,
  awsInvocationId,
  codeWhispererEndpoint,
  kiroAmzUserAgent,
  kiroUserAgent,
  qEndpoint
} from './kiroEndpoints'
import { httpRequest, httpStream } from './net'
import { t } from './i18n'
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

/** 授权 / 参数类失败换端点没有意义。 */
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

type ModelInput = AccountIdentity & { accessToken: string }
type ModelPage = { defaultModel?: RawModel; models?: RawModel[]; nextToken?: string }

async function fetchModelPage(input: ModelInput, profileArn: string, nextToken?: string): Promise<ModelPage> {
  const params = new URLSearchParams({ origin: 'AI_EDITOR', maxResults: '50', profileArn })
  if (nextToken) params.set('nextToken', nextToken)
  const res = await httpRequest(`${qEndpoint(input.region)}/ListAvailableModels?${params}`, {
    cloud: 'models',
    method: 'GET',
    headers: { ...authHeaders(input.accessToken), accept: 'application/json' }
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw Object.assign(new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`), { status: res.status })
  }
  return res.json<ModelPage>()
}

/** 只在首个页面明确拒绝 ARN 时更换候选。分页失败不能重新请求前面的页。 */
async function firstModelPage(input: ModelInput): Promise<{ page: ModelPage; profileArn: string }> {
  let lastError: unknown
  for await (const profileArn of profileCandidates(input.accessToken, input, 'models')) {
    try {
      return { page: await fetchModelPage(input, profileArn), profileArn }
    } catch (e) {
      if (!mayRetryProfile(e)) throw e
      lastError = e
    }
  }
  throw lastError ?? new Error(t('kiro.chatAllArnRejected'))
}

/** 自检返回首个页面的原始响应。 */
export async function listRawKiroModels(input: ModelInput): Promise<unknown> {
  return (await firstModelPage(input)).page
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

const queryKeyModels = sharePendingQueries<ModelPage>()
// 只有测活弹窗自动加载时读取。手动刷新、模型详情、反代和自检始终发起实时查询。
const recentKeyModels = new Map<string, { until: number; models: KiroModelInfo[] }>()
const KEY_MODELS_TTL = 60_000
const KEY_MODELS_LIMIT = 64

/** 自检和模型列表共用已经解析的响应，避免多个调用方重复读取响应体。 */
export function listRawApiKeyModels(apiKey: string, region: string): Promise<ModelPage> {
  const id = keyRequestId(apiKey, region)
  return queryKeyModels(id, async () => {
    recentKeyModels.delete(id)
    const res = await httpRequest(
      `https://management.${region}.kiro.dev/List-Available-Models?origin=AI_EDITOR&maxResults=200`,
      { cloud: 'models', method: 'GET', headers: { ...apiKeyHeaders(apiKey), accept: 'application/json' } }
    )
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`)
    }
    return res.json<ModelPage>()
  })
}

/**
 * 用 Kiro API Key 拉模型列表：走管理面 management.{region}.kiro.dev，
 * 与 Key 网关、API Key 页用的是同一个接口，返回的字段和 ListAvailableModels 一致。
 */
export async function listApiKeyModels(apiKey: string, region: string, useRecent = false): Promise<KiroModelInfo[]> {
  const id = keyRequestId(apiKey, region)
  if (useRecent) {
    const cached = recentKeyModels.get(id)
    if (cached && cached.until > Date.now()) return cached.models
  }
  const data = await listRawApiKeyModels(apiKey, region)
  const seen = new Set<string>()
  const out: KiroModelInfo[] = []
  for (const m of [data.defaultModel, ...(data.models ?? [])]) {
    if (!m?.modelId || seen.has(m.modelId)) continue
    seen.add(m.modelId)
    out.push(toModelInfo(m as RawModel & { modelId: string }))
  }
  if (out.length) {
    recentKeyModels.set(id, { until: Date.now() + KEY_MODELS_TTL, models: out })
    if (recentKeyModels.size > KEY_MODELS_LIMIT) recentKeyModels.delete(recentKeyModels.keys().next().value!)
  }
  return out
}

interface ModelResult {
  models: KiroModelInfo[]
  profileArn: string
}

/** 模型目录按页读取。原版与轻量查询共用认证、区域选择和翻页规则。 */
async function* accountModelPages(input: ModelInput) {
  const { page, profileArn } = await firstModelPage(input)
  let data = page
  while (true) {
    yield { page: data, profileArn }
    if (!data.nextToken) return
    data = await fetchModelPage(input, profileArn, data.nextToken)
  }
}

async function fetchAccountModels(input: ModelInput): Promise<ModelResult> {
  const models: KiroModelInfo[] = []
  const seen = new Set<string>()
  let profileArn = ''
  for await (const item of accountModelPages(input)) {
    profileArn = item.profileArn
    const data = item.page
    for (const model of [data.defaultModel, ...(data.models ?? [])]) {
      if (!model?.modelId || seen.has(model.modelId)) continue
      seen.add(model.modelId)
      models.push(toModelInfo(model as RawModel & { modelId: string }))
    }
  }
  return { models, profileArn }
}

// 只合并同时发起的相同查询。手动再次刷新仍实时请求模型列表。
const pendingModels = new Map<string, Promise<ModelResult>>()
export function listKiroModelsWithProfile(input: ModelInput): Promise<ModelResult> {
  const key = JSON.stringify([profileKey(input.accessToken, input), input.profileArn])
  const running = pendingModels.get(key)
  if (running) return running
  const task = fetchAccountModels(input).finally(() => pendingModels.delete(key))
  pendingModels.set(key, task)
  return task
}

export async function listKiroModels(input: ModelInput): Promise<KiroModelInfo[]> {
  return (await listKiroModelsWithProfile(input)).models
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
    this.raw.body =
      text.length > RAW_MAX_BODY ? t('kiro.rawBodyTruncated', { body: text.slice(0, RAW_MAX_BODY) }) : text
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
  const name = !modelId || modelId === AUTO_MODEL_ID ? 'auto（由 Kiro 按任务选择）' : modelId // i18n-ignore：拼进发给 Kiro 的提示词上下文，不随界面语言变化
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
      const res = await httpStream(url, { cloud: 'chat', method: 'POST', headers, body, signal })
      recorder.response(res.status, res.headers)

      if (!res.ok || !res.body) {
        const raw = await res.text().catch(() => '')
        recorder.body(raw)
        lastError = `HTTP ${res.status}: ${raw.slice(0, 300) || t('kiro.noResponseBody')}`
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
          ? t('kiro.chatThinkingOnly', { count: read.thinkingChars })
          : t('kiro.chatEmptyResponse')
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
        recorder.finish('cancelled', t('kiro.cancelled'))
        throw new Error(t('kiro.cancelled'))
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

  throw new Error(lastError || t('kiro.chatTestFailed'))
}

/**
 * 发起一次流式对话。
 *
 * 优先使用已知 profileArn，首次尝试被拒后才查找其他候选。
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

  let lastError: unknown
  for await (const candidate of profileCandidates(input.accessToken, input, 'chat')) {
    if (signal?.aborted) throw fail(new Error(t('kiro.cancelled')))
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
      if (signal?.aborted) throw fail(new Error(t('kiro.cancelled')))
      if (started || !mayRetryProfile(e)) throw fail(e)
    }
  }

  throw fail(lastError instanceof Error ? lastError : new Error(t('kiro.chatTestFailed')))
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
  if (!apiKey.startsWith('ksk_')) throw new Error(t('kiro.chatApiKeyInvalid'))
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
      cloud: 'chat',
      method: 'POST',
      headers,
      body,
      signal
    })
    recorder.response(res.status, res.headers)

    if (!res.ok || !res.body) {
      const raw = await res.text().catch(() => '')
      recorder.body(raw)
      throw new Error(`HTTP ${res.status}: ${raw.slice(0, 300) || t('kiro.noResponseBody')}`)
    }

    const read = await readChatStream(res.body, recorder, startedAt, callbacks.onDelta)

    if (!read.text) {
      throw new Error(
        read.thinkingChars
          ? t('kiro.chatThinkingOnly', { count: read.thinkingChars })
          : t('kiro.chatKeyEmptyResponse')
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
      recorder.finish('cancelled', t('kiro.cancelled'))
      throw new ChatTestError(t('kiro.cancelled'), { attempts: trace })
    }
    recorder.finish('error', errorMessage(error))
    throw new ChatTestError(errorMessage(error), { attempts: trace })
  }
}
