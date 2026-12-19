// API反代：本机转发服务
//
// 客户端里写的是 http://127.0.0.1:<端口>（OpenAI 系加 /v1）和这个客户端专用的本机 Key。收到请求后：
//  1. 按 Key 认出是哪个客户端（store.relayTargetOfKey），再按它的接入记录找到它接的供应商；
//  2. 按请求路径换算出供应商的地址：Anthropic 的 /v1/messages 接在不带 /v1 的根地址后面，
//     OpenAI 系的 /v1/xxx 接在带版本段的地址后面（与客户端直接接供应商时自己拼出的地址一样，见 relayEndpoints）；
//  3. 换上供应商的真实 Key（沿用客户端用的鉴权头：Bearer 还是 x-api-key），请求体与其余请求头原样转发，
//     不做协议转换；流式响应边收边回，不缓冲；
//  4. 从响应里读出用量（Anthropic 的 message_start / message_delta、OpenAI Chat 的 usage、
//     Responses 的 response.completed），连同状态码、耗时记一条日志，实时推给界面。
//
// OpenAI Chat 的流式响应默认不带用量，要请求里有 stream_options.include_usage 才会在最后多发一个只有 usage 的块。
// 客户端没要的话这里替它补上，再把那个多出来的块滤掉，客户端收到的流和它要的一模一样。
//
// 只监听 127.0.0.1，别的机器连不进来；本机的其他程序没有本应用生成的 Key，请求一律回 401。
import { ideListening, pauseIde, routeIde } from './kiroIde'
import * as http from 'http'
import { httpStream, type HttpStreamResponse } from './net'
import { log } from './logger'
import { t } from './i18n'
import { errorMessage } from '../shared/errors'
import { getProxyClientConnection, getRelayRoute, hasRelayProviders, getRelayServerConfig, relayTargetOfKey, saveRelayServerConfig } from './store'
import { relayEndpoints } from './relayProviders'
import { flushRelayLogs, localRelayLogs, nextRelayLogId, recordRelayLog } from './relayLogStore'
import type {
  RelayLogEntry,
  RelayLogProtocol,
  RelayServerStatus
} from '../shared/types'

type Notifier = (event: 'status' | 'log', payload: unknown) => void

/** 请求体上限：长对话带几张图也就十来 MB，留足余量 */
const MAX_BODY_BYTES = 64 * 1024 * 1024
/** 解析非流式响应用量时最多看多少字节：再大的 JSON 不读用量，照样原样转发 */
const MAX_PARSE_BYTES = 8 * 1024 * 1024
/**
 * 等供应商响应头的时限。非流式请求要等模型写完才回头，长回答几分钟很正常，
 * 所以给得很宽；连不上的主机由底层的 TCP 连接超时（十来秒）先报错，不用等满。
 */
const HEADERS_TIMEOUT_MS = 10 * 60 * 1000
/** 错误响应体最多记多少字符进日志 */
const ERROR_SNIPPET = 300

let notify: Notifier = () => undefined
let server: http.Server | null = null
let listeningPort = getRelayServerConfig().port
let lastError = ''
let nextId = 0
let logGeneration = 0
let prepareLogs: (() => Promise<void>) | undefined
let closing = false

/** 所有打开着的连接：停服务、换端口时一起断开，不然 server.close() 要等长连接自己结束 */
const sockets = new Set<import('net').Socket>()

export function relayServerStatus(): RelayServerStatus {
  const port = server?.listening ? listeningPort : getRelayServerConfig().port
  return {
    running: !!server?.listening,
    disabled: getRelayServerConfig().disabled,
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    ...(lastError ? { error: lastError } : {})
  }
}

function pushStatus(): void {
  notify('status', relayServerStatus())
}

export const relayLogsResult = localRelayLogs?.snapshot

export function clearRelayRequestLogs(): void {
  logGeneration++
  localRelayLogs?.clear()
}

// ============ 请求解析 ============

interface ClientAuth {
  key: string
  /** 客户端用的是哪种鉴权，转给供应商时照着用 */
  style: 'bearer' | 'x-api-key' | 'api-key' | 'x-goog-api-key' | 'query'
}

function headerText(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value.join(', ') : (value ?? '')
}

function clientAuth(req: http.IncomingMessage, url: URL): ClientAuth | null {
  const auth = headerText(req.headers.authorization)
  if (/^bearer\s+/i.test(auth)) return { key: auth.replace(/^bearer\s+/i, '').trim(), style: 'bearer' }
  for (const style of ['x-api-key', 'api-key', 'x-goog-api-key'] as const) {
    const value = headerText(req.headers[style]).trim()
    if (value) return { key: value, style }
  }
  const query = url.searchParams.get('key')
  return query ? { key: query, style: 'query' } : null
}

/**
 * 客户端请求的路径 → 供应商的地址与接口类型。
 * Anthropic 的接口接在不带 /v1 的根地址上（客户端拼的是 /v1/messages）；
 * Claude 系客户端取模型列表时也走 Anthropic 的 /v1/models（带 anthropic-version 头）；
 * 其余都按 OpenAI 系处理：去掉 /v1 前缀，接在带版本段的地址上（智谱的 /v4 这类也对）。
 */
function upstreamTarget(
  baseUrl: string,
  pathname: string,
  search: string,
  anthropicHint: boolean
): { url: string; protocol: RelayLogProtocol } {
  const { anthropicBaseUrl, openaiBaseUrl } = relayEndpoints(baseUrl)
  const path = pathname.replace(/\/+$/, '') || '/'
  if (/^\/v1\/messages(\/count_tokens)?$/.test(path)) {
    return { url: `${anthropicBaseUrl}${path}${search}`, protocol: 'anthropic' }
  }
  if (anthropicHint && /^\/v1\/models(\/.*)?$/.test(path)) {
    return { url: `${anthropicBaseUrl}${path}${search}`, protocol: 'models' }
  }
  const rest = path.startsWith('/v1/') ? path.slice(3) : path === '/v1' ? '' : path
  const protocol: RelayLogProtocol =
    rest === '/chat/completions'
      ? 'openai'
      : rest === '/responses' || rest.startsWith('/responses/')
        ? 'responses'
        : rest === '/models' || rest.startsWith('/models/')
          ? 'models'
          : 'other'
  return { url: `${openaiBaseUrl}${rest}${search}`, protocol }
}

/** 不往供应商转发的请求头：逐跳的、长度与压缩（由底层重新协商）、客户端的本机 Key */
const DROP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-connection',
  'proxy-authorization',
  'transfer-encoding',
  'upgrade',
  'te',
  'trailer',
  'content-length',
  'accept-encoding',
  'authorization',
  'x-kml-provider-id',
  'x-api-key',
  'api-key',
  'x-goog-api-key'
])

/** 不回给客户端的响应头：逐跳的，以及压缩与长度（响应体已被底层解压，长度也变了） */
const DROP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-encoding',
  'content-length',
  'set-cookie',
  'alt-svc'
])

function upstreamHeaders(req: http.IncomingMessage, auth: ClientAuth, providerKey: string): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || DROP_REQUEST_HEADERS.has(name)) continue
    headers[name] = headerText(value)
  }
  if (auth.style === 'bearer') headers.authorization = `Bearer ${providerKey}`
  else headers[auth.style === 'query' ? 'x-goog-api-key' : auth.style] = providerKey
  return headers
}

function readBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error(t('relay.forwardBodyTooLarge', { mb: MAX_BODY_BYTES / 1024 / 1024 })))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text) as unknown
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// ============ 用量 ============

/** 从响应里攒出来的用量；字段都是可选的，供应商不给就留空 */
interface UsageTally {
  input?: number
  output?: number
  cacheRead?: number
  cacheWrite?: number
  model?: string
  error?: string
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined
}

function errorOf(data: Record<string, unknown>): string | undefined {
  const error = data.error
  if (typeof error === 'string') return error
  const message = obj(error)?.message
  return typeof message === 'string' ? message : undefined
}

/** Anthropic 口径：input_tokens 已经是未命中缓存的部分；message_delta 里有的中转站也会补齐输入与缓存 */
function absorbAnthropicUsage(tally: UsageTally, usage: Record<string, unknown> | undefined): void {
  if (!usage) return
  tally.input = num(usage.input_tokens) ?? tally.input
  tally.output = num(usage.output_tokens) ?? tally.output
  tally.cacheRead = num(usage.cache_read_input_tokens) ?? tally.cacheRead
  tally.cacheWrite = num(usage.cache_creation_input_tokens) ?? tally.cacheWrite
}

/**
 * OpenAI 口径：输入总数含缓存部分，缓存读取在 *_tokens_details.cached_tokens；
 * 由 Anthropic 转过来的中转站常把缓存写入放在 cache_creation_input_tokens。记的时候减掉缓存，换成 Anthropic 口径。
 *
 * Chat 的标准字段是 prompt_tokens / completion_tokens / prompt_tokens_details，
 * Responses 是 input_tokens / output_tokens / input_tokens_details。有的中转站两套都给，另一套的缓存填 0
 * （实测 fxoai 的 Responses：prompt_tokens_details.cached_tokens 为 0，input_tokens_details 里才是真值），
 * 所以总数先取本协议的那套，缓存读取在各处里取最大的。
 */
function absorbOpenAiUsage(tally: UsageTally, usage: Record<string, unknown> | undefined, responses: boolean): void {
  if (!usage) return
  const chat = {
    input: num(usage.prompt_tokens),
    output: num(usage.completion_tokens),
    details: obj(usage.prompt_tokens_details)
  }
  const resp = {
    input: num(usage.input_tokens),
    output: num(usage.output_tokens),
    details: obj(usage.input_tokens_details)
  }
  const [primary, secondary] = responses ? [resp, chat] : [chat, resp]
  const prompt = primary.input ?? secondary.input
  const cacheRead = Math.max(
    num(primary.details?.cached_tokens) ?? 0,
    num(secondary.details?.cached_tokens) ?? 0,
    num(usage.cache_read_input_tokens) ?? 0
  )
  const cacheWrite =
    num(usage.cache_creation_input_tokens) ??
    num(primary.details?.cache_creation_tokens) ??
    num(secondary.details?.cache_creation_tokens) ??
    0
  if (prompt !== undefined) tally.input = Math.max(0, prompt - cacheRead - cacheWrite)
  tally.output = primary.output ?? secondary.output ?? tally.output
  tally.cacheRead = cacheRead
  tally.cacheWrite = cacheWrite
}

/** 一条事件（或整个非流式响应体）的数据，按接口类型取用量与模型 */
function absorbEvent(protocol: RelayLogProtocol, tally: UsageTally, data: Record<string, unknown>): void {
  const error = errorOf(data)
  if (error) tally.error = error
  if (protocol === 'anthropic') {
    const message = obj(data.message)
    if (data.type === 'message_start' && message) {
      if (typeof message.model === 'string') tally.model = message.model
      absorbAnthropicUsage(tally, obj(message.usage))
    } else {
      if (typeof data.model === 'string') tally.model = data.model
      absorbAnthropicUsage(tally, obj(data.usage))
    }
    return
  }
  if (protocol === 'responses') {
    // 流式：response.created / completed 等事件把完整的 response 包在 response 字段里；非流式就是 response 本身
    const response = obj(data.response) ?? data
    if (typeof response.model === 'string') tally.model = response.model
    const failure = obj(response.error)
    if (failure && typeof failure.message === 'string') tally.error = failure.message
    absorbOpenAiUsage(tally, obj(response.usage), true)
    return
  }
  if (protocol === 'openai') {
    if (typeof data.model === 'string') tally.model = data.model
    absorbOpenAiUsage(tally, obj(data.usage), false)
  }
}

/** SSE 的一个事件：返回 data 拼起来的文本（多行 data 按规范用换行连接） */
function eventData(raw: string): string {
  const lines: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith('data:')) lines.push(line.slice(5).replace(/^ /, ''))
  }
  return lines.join('\n')
}

/** 按空行切 SSE 事件，返回切出的完整事件（含结尾的空行）与剩下的半截 */
function splitEvents(buffer: string): { events: string[]; rest: string } {
  const events: string[] = []
  const boundary = /\r?\n\r?\n/g
  let start = 0
  let match: RegExpExecArray | null
  while ((match = boundary.exec(buffer))) {
    events.push(buffer.slice(start, match.index + match[0].length))
    start = match.index + match[0].length
  }
  return { events, rest: buffer.slice(start) }
}

/** 我们替客户端补的 include_usage 多出来的那个块：choices 为空、只带 usage */
function isInjectedUsageChunk(data: Record<string, unknown> | null): boolean {
  return !!data && !!obj(data.usage) && Array.isArray(data.choices) && data.choices.length === 0
}

// ============ 转发 ============

function sendError(
  res: http.ServerResponse,
  status: number,
  message: string,
  protocol: RelayLogProtocol
): void {
  if (res.headersSent) {
    res.end()
    return
  }
  const body =
    protocol === 'anthropic'
      ? { type: 'error', error: { type: status === 401 ? 'authentication_error' : 'api_error', message } }
      : { error: { message, type: status === 401 ? 'invalid_request_error' : 'upstream_error', code: status } }
  const text = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text) })
  res.end(text)
}

/**
 * undici 只报一句 fetch failed，真正的原因（ECONNREFUSED、ENOTFOUND、证书错误……）在 cause 里，
 * 连 localhost 这类会同时试 IPv4 / IPv6 的还可能包成 AggregateError。带上它用户才分得清是什么问题。
 */
function causeOf(error: unknown): string {
  const cause = (error as { cause?: unknown } | null)?.cause as
    | { code?: unknown; message?: unknown; errors?: { code?: unknown; message?: unknown }[] }
    | undefined
  if (!cause) return ''
  if (typeof cause.code === 'string') return cause.code
  const inner = Array.isArray(cause.errors) ? cause.errors[0] : undefined
  if (typeof inner?.code === 'string') return inner.code
  if (typeof cause.message === 'string' && cause.message) return cause.message
  return typeof inner?.message === 'string' ? inner.message : ''
}

function mask(text: string, secrets: string[]): string {
  let out = text
  for (const secret of secrets) if (secret) out = out.split(secret).join('***')
  return out
}

/** 写一块给客户端；客户端读得慢时等它腾出缓冲再继续，免得在内存里越积越多 */
function writeChunk(res: http.ServerResponse, chunk: Uint8Array | string): Promise<void> {
  if (res.destroyed || res.writableEnded) return Promise.resolve()
  if (res.write(chunk)) return Promise.resolve()
  return new Promise((resolve) => {
    const done = (): void => {
      res.off('drain', done)
      res.off('close', done)
      resolve()
    }
    res.on('drain', done)
    res.on('close', done)
  })
}

interface ForwardContext {
  generation: number
  entry: RelayLogEntry
  startedAt: number
}

function finishEntry(ctx: ForwardContext, ok: boolean, tally: UsageTally | null, error?: string): void {
  if (ctx.generation !== logGeneration) return
  const { entry } = ctx
  entry.durationMs = Date.now() - ctx.startedAt
  entry.state = ok ? 'success' : 'error'
  if (error) entry.error = error
  if (tally) {
    if (tally.model && tally.model !== entry.model) entry.upstreamModel = tally.model
    const reported = tally.input !== undefined || tally.output !== undefined
    if (reported) {
      entry.inputTokens = tally.input ?? 0
      entry.outputTokens = tally.output ?? 0
      entry.cacheReadTokens = tally.cacheRead ?? 0
      entry.cacheCreationTokens = tally.cacheWrite ?? 0
    } else if (ok && (entry.protocol === 'anthropic' || entry.protocol === 'openai' || entry.protocol === 'responses')) {
      entry.usageMissing = true
    }
  }
  recordRelayLog('finish', entry)
  log(
    ok ? 'info' : 'warn',
    `[Relay] ${entry.client} → ${entry.providerName} ${entry.method} ${entry.path} ${entry.status ?? '-'} ` +
      `${entry.durationMs}ms${entry.error ? ` ${entry.error.slice(0, 120)}` : ''}`
  )
}

async function forward(req: http.IncomingMessage, res: http.ServerResponse, url: URL, auth: ClientAuth): Promise<void> {
  const target = relayTargetOfKey(auth.key)
  const anthropicHint = !!req.headers['anthropic-version']
  const guessProtocol: RelayLogProtocol = /\/messages/.test(url.pathname) ? 'anthropic' : 'openai'
  if (!target) {
    sendError(res, 401, t('relay.forwardBadKey'), guessProtocol)
    return
  }
  const connection = getProxyClientConnection(target)
  const provider =
    connection?.kind === 'relay' ? getRelayRoute(connection.providerId) : undefined
  if (!provider) {
    // 不记日志：这个客户端已经还原或改接本地反代，残留的请求不归任何供应商
    sendError(
      res,
      connection?.kind === 'relay' ? 503 : 401,
      connection?.kind === 'relay' ? t('relay.forwardProviderGone') : t('relay.forwardNotConnected', { client: target }),
      guessProtocol
    )
    return
  }
  // Cursor 的本机 Key 按客户端分配，切换供应商时仍然有效。旧目录发出的请求不能跟着换上游。
  const expected = req.headers['x-kml-provider-id']
  if (target === 'cursor' && expected !== undefined && expected !== Buffer.from(provider.id).toString('base64url')) {
    sendError(res, 409, t('relay.forwardProviderChanged', { client: target }), guessProtocol)
    return
  }

  const method = (req.method ?? 'GET').toUpperCase()
  const { url: upstreamUrl, protocol } = upstreamTarget(provider.baseUrl, url.pathname, '', anthropicHint)
  // 查询串原样带上，客户端用 ?key= 鉴权时去掉它，供应商的 Key 走请求头
  const search = new URLSearchParams(url.search)
  search.delete('key')
  const query = search.toString()
  const finalUrl = query ? `${upstreamUrl}?${query}` : upstreamUrl

  const startedAt = Date.now()
  const entry: RelayLogEntry = {
    id: ++nextId,
    at: startedAt,
    client: target,
    providerId: provider.id,
    providerName: provider.name,
    protocol,
    method,
    path: url.pathname,
    stream: false,
    model: '',
    state: 'pending',
    upstreamUrl: (() => {
      try {
        const u = new URL(finalUrl)
        return `${u.host}${u.pathname}`
      } catch {
        return finalUrl
      }
    })()
  }
  const ctx: ForwardContext = { entry, startedAt, generation: logGeneration }
  const secrets = [provider.apiKey, auth.key]
  recordRelayLog('begin', entry)

  /*
   * 客户端断开就别让供应商继续生成了：还没收到响应头时中止请求；已经在读响应体时取消读取，
   * 底层随之断开到供应商的连接。
   */
  const controller = new AbortController()
  let clientGone = false
  let bodyReader: ReadableStreamDefaultReader<Uint8Array> | null = null
  res.on('close', () => {
    if (!res.writableEnded) {
      clientGone = true
      controller.abort()
      void bodyReader?.cancel().catch(() => undefined)
    }
  })

  let body: Buffer | undefined
  let filterUsageChunk = false
  try {
    if (method !== 'GET' && method !== 'HEAD') {
      body = await readBody(req)
      entry.requestBytes = body.length
      const parsed = body.length ? parseJson(body.toString('utf8')) : null
      if (parsed) {
        if (typeof parsed.model === 'string') entry.model = parsed.model
        entry.stream = parsed.stream === true
        // OpenAI Chat 流式：补上 include_usage 才拿得到用量，多出来的用量块回给客户端之前滤掉
        if (protocol === 'openai' && entry.stream) {
          const options = obj(parsed.stream_options) ?? {}
          if (options.include_usage !== true) {
            parsed.stream_options = { ...options, include_usage: true }
            body = Buffer.from(JSON.stringify(parsed), 'utf8')
            filterUsageChunk = true
          }
        }
      }
    }
  } catch (error) {
    entry.status = 413
    sendError(res, 413, errorMessage(error), protocol)
    finishEntry(ctx, false, null, errorMessage(error))
    return
  }

  if (body !== undefined && ctx.generation === logGeneration) recordRelayLog('body', entry)
  let upstream: HttpStreamResponse
  try {
    upstream = await httpStream(finalUrl, {
      method,
      headers: upstreamHeaders(req, auth, provider.apiKey),
      body,
      signal: controller.signal,
      connectTimeoutMs: HEADERS_TIMEOUT_MS
    })
  } catch (error) {
    if (clientGone) {
      entry.status = 499
      finishEntry(ctx, false, null, t('relay.forwardClientClosed'))
      return
    }
    const message = mask(errorMessage(error), secrets)
    const cause = causeOf(error)
    const detail = cause && !message.includes(cause) ? `${message} (${mask(cause, secrets)})` : message
    entry.status = 502
    sendError(res, 502, t('relay.forwardUpstreamFailed', { name: provider.name, error: detail }), protocol)
    finishEntry(ctx, false, null, detail)
    return
  }

  entry.status = upstream.status
  entry.firstByteMs = Date.now() - startedAt
  const contentType = upstream.headers.get('content-type') ?? ''
  const isSse = /text\/event-stream/i.test(contentType)
  if (isSse) entry.state = 'streaming'
  if (ctx.generation === logGeneration) recordRelayLog('headers', entry)

  const headers: Record<string, string> = {}
  upstream.headers.forEach((value, name) => {
    if (!DROP_RESPONSE_HEADERS.has(name.toLowerCase())) headers[name] = value
  })
  if (isSse) headers['x-accel-buffering'] = 'no'
  res.writeHead(upstream.status, headers)

  const tally: UsageTally = {}
  const decoder = new TextDecoder()
  let sseBuffer = ''
  let parseBuffer = ''
  let parseOverflow = false
  let responseBytes = 0
  const failed = upstream.status >= 400

  try {
    if (upstream.body) {
      const reader = upstream.body.getReader()
      bodyReader = reader
      // 响应头到达前客户端就走了：这时 close 已经触发过，取消不到读取，这里补一次
      if (clientGone) void reader.cancel().catch(() => undefined)
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        responseBytes += value.byteLength
        if (isSse) {
          sseBuffer += decoder.decode(value, { stream: true })
          const { events, rest } = splitEvents(sseBuffer)
          sseBuffer = rest
          if (!filterUsageChunk) await writeChunk(res, value)
          for (const raw of events) {
            const text = eventData(raw)
            const data = text && text !== '[DONE]' ? parseJson(text) : null
            if (data) absorbEvent(protocol, tally, data)
            // 补出来的用量块不回给客户端，其余事件原样回
            if (filterUsageChunk && !isInjectedUsageChunk(data)) await writeChunk(res, raw)
          }
        } else {
          await writeChunk(res, value)
          if (!parseOverflow) {
            parseBuffer += decoder.decode(value, { stream: true })
            if (parseBuffer.length > MAX_PARSE_BYTES) {
              parseOverflow = true
              parseBuffer = ''
            }
          }
        }
      }
    }
    if (isSse) {
      sseBuffer += decoder.decode()
      if (filterUsageChunk && sseBuffer) await writeChunk(res, sseBuffer)
      const tail = eventData(sseBuffer)
      const data = tail && tail !== '[DONE]' ? parseJson(tail) : null
      if (data) absorbEvent(protocol, tally, data)
    } else if (!parseOverflow) {
      parseBuffer += decoder.decode()
      const data = parseJson(parseBuffer)
      if (data) absorbEvent(protocol, tally, data)
      else if (failed && parseBuffer.trim()) tally.error = parseBuffer.trim()
    }
    res.end()
  } catch (error) {
    entry.responseBytes = responseBytes
    if (clientGone) {
      entry.status = 499
      finishEntry(ctx, false, tally, t('relay.forwardClientClosed'))
    } else {
      res.destroy()
      finishEntry(ctx, false, tally, mask(errorMessage(error), secrets))
    }
    return
  }

  entry.responseBytes = responseBytes
  if (clientGone) {
    entry.status = 499
    finishEntry(ctx, false, tally, t('relay.forwardClientClosed'))
    return
  }
  const errorText = tally.error ? mask(tally.error, secrets).replace(/\s+/g, ' ').slice(0, ERROR_SNIPPET) : undefined
  // 状态码 200 但流里报了错误事件（Anthropic 的 event: error）也算失败
  const ok = !failed && !(isSse && tally.error)
  finishEntry(ctx, ok, tally, ok ? undefined : errorText || `HTTP ${upstream.status}`)
}

function listener(req: http.IncomingMessage, res: http.ServerResponse): void {
  if (routeIde('relay', req, res)) return
  let url: URL
  try {
    url = new URL(req.url ?? '/', 'http://127.0.0.1')
  } catch {
    res.writeHead(400).end()
    return
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': '*'
    })
    res.end()
    return
  }
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    const text = JSON.stringify({ ok: true, service: 'kiro-manager-lite-relay' })
    res.writeHead(200, { 'content-type': 'application/json' }).end(text)
    return
  }
  const auth = clientAuth(req, url)
  if (!auth) {
    sendError(res, 401, t('relay.forwardBadKey'), /\/messages/.test(url.pathname) ? 'anthropic' : 'openai')
    return
  }
  forward(req, res, url, auth).catch((error) => {
    log('error', `[Relay] 转发出错：${errorMessage(error)}`)
    sendError(res, 500, errorMessage(error), 'openai')
  })
}

// ============ 启停 ============

export function initRelayServer(notifier: Notifier, ready?: () => Promise<void>): void {
  notify = notifier
  prepareLogs = ready
  localRelayLogs?.bind(notifier)
  nextId = nextRelayLogId() - 1
  // 有供应商才起：从没用过 API反代的人不必多占一个端口
  if (!getRelayServerConfig().disabled && hasRelayProviders()) void startRelayServer().catch(() => undefined)
}

/** 确保在跑（写入客户端、添加供应商前调用）；已在跑就直接返回 */
export async function ensureRelayServer(): Promise<RelayServerStatus> {
  if (server?.listening) return relayServerStatus()
  return startRelayServer()
}

/** 正在启动的那一次：启动时自动起、添加供应商、写入客户端可能同时要求启动，共用同一次 */
let starting: Promise<RelayServerStatus> | null = null

export function startRelayServer(): Promise<RelayServerStatus> {
  if (closing) return Promise.reject(Error('Application is shutting down'))
  const config = getRelayServerConfig()
  if (config.disabled) saveRelayServerConfig({ port: config.port, disabled: false })
  if (server?.listening) return Promise.resolve(relayServerStatus())
  starting ??= listen().finally(() => {
    starting = null
  })
  return starting
}

async function listen(): Promise<RelayServerStatus> {
  // One acknowledged open per delegated listener generation. Leave the
  // callback installed on failure so the next explicit start can retry.
  if (prepareLogs) {
    try {
      await prepareLogs()
      prepareLogs = undefined
    } catch (error) {
      if (!closing) {
        lastError = errorMessage(error)
        log('warn', `[Relay] 本机转发服务启动失败：${lastError}`)
        pushStatus()
      }
      throw error
    }
    if (closing) throw Error('Application is shutting down')
  }
  const port = getRelayServerConfig().port
  return new Promise((resolve, reject) => {
    const next = http.createServer(listener)
    // 长时间的流式响应不能被服务端的各种超时掐断
    next.keepAliveTimeout = 0
    next.headersTimeout = 0
    next.requestTimeout = 0
    next.on('connection', (socket) => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
    })
    const onError = (error: NodeJS.ErrnoException): void => {
      next.removeAllListeners()
      if (closing) return reject(error)
      lastError = error.code === 'EADDRINUSE' ? t('relay.forwardPortInUse', { port }) : errorMessage(error)
      log('warn', `[Relay] 本机转发服务启动失败：${lastError}`)
      pushStatus()
      reject(new Error(lastError))
    }
    next.once('error', onError)
    next.listen(port, '127.0.0.1', () => {
      next.removeListener('error', onError)
      if (closing) {
        next.close()
        return reject(Error('Application is shutting down'))
      }
      next.on('error', (error) => {
        lastError = errorMessage(error)
        pushStatus()
      })
      server = next
      ideListening('relay', port)
      listeningPort = port
      lastError = ''
      log('info', `[Relay] 本机转发服务已在 127.0.0.1:${port} 启动`)
      pushStatus()
      resolve(relayServerStatus())
    })
  })
}

export async function disableRelayServer(): Promise<void> {
  if (starting) await starting.catch(() => undefined)
  saveRelayServerConfig({ ...getRelayServerConfig(), disabled: true })
  lastError = ''
  stopRelayServer()
  pushStatus()
}

export function stopRelayServer(): void {
  pauseIde('relay')
  flushRelayLogs()
  if (!server) return
  server.close()
  for (const socket of sockets) socket.destroy()
  sockets.clear()
  server = null
  pushStatus()
}

/** 改端口：存下来并按新端口重启。已接入的客户端里写着旧端口，调用方负责重写 */
export async function setRelayServerPort(port: number): Promise<RelayServerStatus> {
  const config = getRelayServerConfig()
  saveRelayServerConfig({ ...config, port })
  if (config.disabled) return relayServerStatus()
  stopRelayServer()
  lastError = ''
  return startRelayServer().catch(() => relayServerStatus())
}

export function shutdownRelaySync(): void {
  closing = true
  flushRelayLogs()
  server?.close()
  for (const socket of sockets) socket.destroy()
  sockets.clear()
  server = null
}
