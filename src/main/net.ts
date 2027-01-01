// 网络层：统一 fetch + 可选代理
import type { Agent, Dispatcher, RequestInit as UndiciRequestInit, fetch as undiciFetch } from 'undici'
import type { ClientRequestArgs } from 'node:http'
import { CLOUD_PRESETS, CLOUD_PROTOCOL, DIRECT_PROTOCOL, type CloudMode, cloudMode, cloudOrigin } from '../shared/cloud'
import { CloudConnectionError, type CloudInfo, cloudConnector, type CloudOperation } from './cloud'
import { DIRECT_RENEWED_HEADER, acceptDirectRenewal, directSessionHeaders } from './directRenewal'
import { parseServerKey } from './directChannel'
import { undici } from './netTransport'
import { recordOutbound } from './outboundLog'
import { t } from './i18n'

/**
 * 连接保持时间，由反代参数「上游连接保持」设置，默认 60 秒。
 *
 * undici 默认空闲 4 秒就关掉连接，而 agent 两次请求之间（用户在读回复、客户端在执行工具）
 * 通常远不止 4 秒，于是几乎每个请求都要重新走一遍 TCP + TLS（走代理时还要重建 CONNECT 隧道），
 * 实测重连一次多花约 0.6 秒，全部算进「上游接收」。服务端给了更短的 keep-alive 提示时仍以服务端为准。
 */
const DEFAULT_KEEP_ALIVE_MS = 60_000
let keepAliveMs = DEFAULT_KEEP_ALIVE_MS

function keepAliveOptions(): {
  keepAliveTimeout: number
  keepAliveMaxTimeout: number
  allowH2: false
} {
  return {
    // 上限至少 10 分钟，且不小于用户设的值，否则 undici 会把服务端提示夹到更短
    keepAliveTimeout: keepAliveMs,
    keepAliveMaxTimeout: Math.max(10 * 60_000, keepAliveMs),
    /* 固定使用 HTTP/1.1，避免部分本地代理无法处理 CONNECT 隧道内的 HTTP/2 流。 */
    allowH2: false
  }
}

/** 不走代理时用的连接池：同样按设置放宽保持时间（全局默认的那个是 4 秒） */
let directAgent: Agent | undefined

/** 丢掉现有连接池，下一次请求按当前设置重建 */
function resetAgents(): void {
  for (const agent of agentCache.values()) void agent?.close?.()
  agentCache.clear()
  const old = directAgent
  directAgent = undefined
  // 正在进行的流式请求还在用旧池，等它们自然结束再关，不能 destroy
  void old?.close().catch(() => undefined)
}

/** 设置上游连接保持时间（秒）；非法值回落默认 60 秒，值没变不重建连接池 */
export function setKeepAlive(seconds: number): void {
  const ms = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : DEFAULT_KEEP_ALIVE_MS
  if (ms === keepAliveMs) return
  keepAliveMs = ms
  resetAgents()
  console.log(`[Net] keep-alive → ${ms / 1000}s`)
}

let proxyEnabled = false
let proxyUrl = ''

/**
 * 已创建的 ProxyAgent 缓存。
 * ProxyAgent 内部维护连接池，每个请求都新建一个等于放弃 keep-alive，
 * 批量刷新几百个账号时会退化成每次请求都重新握手。按目标地址复用即可。
 */
const agentCache = new Map<string, Dispatcher | null>()

/**
 * 规范化代理 URL，容错常见的手写格式：
 *   127.0.0.1:7890        → http://127.0.0.1:7890
 *   localhost:7890        → http://localhost:7890
 *   http:127.0.0.1:7890   → http://127.0.0.1:7890
 *   http:/127.0.0.1:7890  → http://127.0.0.1:7890
 *   socks5h://host:1080   → socks5://host:1080
 */
function normalizeProxyUrl(url: string): string {
  const trimmed = (url || '').trim()
  if (!trimmed) return ''
  let full: string
  if (/^[a-z][a-z0-9+\-.]*:\/\//i.test(trimmed)) full = trimmed
  else {
    const m = trimmed.match(/^(https?|socks5h?|socks):\/*(.+)$/i)
    full = m ? `${m[1]}://${m[2]}` : `http://${trimmed}`
  }
  /*
   * socks5h 的含义是「域名交给代理解析」。undici 的 SOCKS5 实现本来就这样做：
   * 目标是 IP 才按 IP 发，是域名就原样发给代理，本机不查 DNS，行为与 socks5h 一致。
   * 但 ProxyAgent 只认 socks5: / socks:，其余协议都当 HTTP 代理去发 CONNECT，
   * 对着 SOCKS 端口必然失败，所以这里改写成 socks5://，账号密码等其余部分原样保留。
   */
  return full.replace(/^socks5h:\/\//i, 'socks5://')
}

/** 是否已经应用过一次代理配置；首次调用不论取值都照常生效 */
let proxyConfigApplied = false
/** 网络设置变化时隔离各链路的在途请求与缓存。 */
export let networkRevision = 0

export function setProxyConfig(enabled: boolean, url: string): void {
  const normalized = normalizeProxyUrl(url)
  /*
   * settings:get / settings:save 每次都会调到这里。配置没变就不动连接池，
   * 否则每读一次设置，keep-alive 连接就被全部丢掉重建一遍。
   */
  if (proxyConfigApplied && enabled === proxyEnabled && normalized === proxyUrl) return
  networkRevision++
  proxyConfigApplied = true
  proxyEnabled = enabled
  proxyUrl = normalized
  // 配置变了就丢弃旧连接池，下一次请求按新地址重建
  for (const agent of agentCache.values()) void agent?.close?.()
  agentCache.clear()
  // URLs and parse errors can contain credentials. Logs may be exported.
  console.log(enabled ? '[Net] proxy enabled' : '[Net] proxy disabled')
}

/** 取（或按需创建）指定代理地址的 agent，地址非法时缓存 null 避免反复重试。入参需已规范化 */
function agentFor(target: string, connectTimeout?: number): Dispatcher | undefined {
  if (!target) return undefined

  // 手动检测需要更长的 SOCKS5 握手时间，单独复用连接池，不改变日常请求的连接超时。
  const key = `${connectTimeout ?? 'default'}:${target}`
  const cached = agentCache.get(key)
  if (cached !== undefined) return cached ?? undefined

  const { ProxyAgent } = undici()
  try {
    const agent = new ProxyAgent({ uri: target, connectTimeout, ...keepAliveOptions() })
    agentCache.set(key, agent)
    return agent
  } catch {
    console.warn('[Net] invalid proxy URL')
    agentCache.set(key, null)
    return undefined
  }
}

/** 设置页专用。只使用已保存的代理，不切换全局开关，也不回退到环境代理或直连。 */
export async function fetchViaSavedProxy(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  connectTimeout: number
): ReturnType<typeof undiciFetch> {
  const dispatcher = agentFor(proxyUrl, connectTimeout)
  if (!dispatcher) throw new Error('No valid saved proxy')
  recordOutbound(url)
  return undici().fetch(url, { dispatcher, headers, signal, redirect: 'error' })
}

/** 优先用设置里的代理，再尝试环境变量，仅在需要直连时创建直连池。 */
function currentAgent(): Dispatcher {
  if (proxyEnabled && proxyUrl) {
    const agent = agentFor(proxyUrl)
    if (agent) return agent
  }
  const proxy = agentFor(
    normalizeProxyUrl(
      process.env.HTTPS_PROXY ||
        process.env.https_proxy ||
        process.env.HTTP_PROXY ||
        process.env.http_proxy ||
        ''
    )
  )
  if (proxy) return proxy
  if (!directAgent) {
    const { Agent } = undici()
    directAgent = new Agent(keepAliveOptions())
  }
  return directAgent
}

let cloudUrl: string | undefined
let cloudModeHint: CloudMode | undefined

export function setCloudConfig(enabled: boolean, url: string, mode?: CloudMode): void {
  const next = enabled ? cloudOrigin(url) : undefined
  if (next === cloudUrl && mode === cloudModeHint) return
  networkRevision++
  cloudUrl = next
  cloudModeHint = next ? mode : undefined
}

// 一个云端地址只缓存公开的模式与公钥。切换网络后不加入旧出口的在途探测。
const infoCache = new Map<string, { info: CloudInfo; at: number }>()
const INFO_TTL = 3_600_000

function cachedCloudInfo(origin: string): CloudInfo | undefined {
  const entry = infoCache.get(origin)
  if (!entry) return
  if (Date.now() - entry.at < INFO_TTL) return entry.info
  infoCache.delete(origin)
  return undefined
}

interface ModeProbe {
  transport: Dispatcher
  controller: AbortController
  waiters: number
  promise: Promise<CloudInfo>
}
const modeProbes = new Map<string, ModeProbe>()

async function fetchMode(origin: string, transport: Dispatcher, signal: AbortSignal): Promise<CloudInfo> {
  const res = await undici().fetch(origin + '/v1/mode', {
    dispatcher: transport, method: 'GET', redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)])
  })
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined)
    // 不提供模式接口的 v1 中继由 101 握手继续校验。限流或故障不能缓存为中继。
    if (res.status === 404) return { mode: 'relay' }
    throw new Error('Cloud mode HTTP ' + res.status)
  }
  const data = (await res.json()) as { ok?: unknown; mode?: unknown; protocol?: unknown; key?: unknown }
  const mode = data?.mode ?? (data?.protocol === CLOUD_PROTOCOL ? 'relay' : undefined)
  if (!data || data.ok === false || (mode !== 'direct' && mode !== 'relay') ||
      (data.protocol !== undefined && data.protocol !== (mode === 'direct' ? DIRECT_PROTOCOL : CLOUD_PROTOCOL))) {
    throw new Error('Unsupported cloud protocol')
  }
  return mode === 'direct' ? { mode, key: parseServerKey(data.key) } : { mode }
}

/** 同一地址的并发请求共享探测。取消只退出当前调用，最后一个等待者离开时终止探测。 */
async function probeCloudMode(origin: string, transport: Dispatcher, signal?: AbortSignal, refresh = false): Promise<CloudInfo> {
  signal?.throwIfAborted()
  const cached = cachedCloudInfo(origin)
  if (cached && !refresh) return cached
  if (refresh) infoCache.delete(origin)
  let probe = modeProbes.get(origin)
  if (!probe || probe.transport !== transport || probe.controller.signal.aborted) {
    const controller = new AbortController()
    const promise = fetchMode(origin, transport, controller.signal).then(info => {
      if (!controller.signal.aborted && modeProbes.get(origin)?.controller === controller) {
        if (infoCache.size >= 24) infoCache.delete(infoCache.keys().next().value!)
        infoCache.set(origin, { info, at: Date.now() })
      }
      return info
    }).finally(() => {
      if (modeProbes.get(origin)?.controller === controller) modeProbes.delete(origin)
    })
    probe = { transport, controller, promise, waiters: 0 }
    modeProbes.set(origin, probe)
  }
  const { promise } = probe
  probe.waiters++
  let abort: (() => void) | undefined
  try {
    if (!signal) return await promise
    return await new Promise<CloudInfo>((resolve, reject) => {
      abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      promise.then(resolve, reject)
    })
  } finally {
    if (abort) signal?.removeEventListener('abort', abort)
    if (--probe.waiters === 0 && signal?.aborted) probe.controller.abort()
  }
}

/** 供设置层在新增 / 启用自定义地址时探测并记录模式，用于界面标注与风险提示。 */
export async function cloudModeOf(url: string): Promise<CloudMode> {
  const origin = cloudOrigin(url)
  if (!origin) throw new Error('Invalid HTTPS origin')
  return (await probeCloudMode(origin, currentAgent())).mode
}

function hintedMode(origin: string): CloudMode | undefined {
  const preset = cloudMode(origin)
  if (preset !== 'custom') return preset
  return origin === cloudUrl ? cloudModeHint : undefined
}

/** 直连云端可为模型查询和应用内测活代为刷新令牌。 */
export function directRenewalActive(): boolean {
  return !!cloudUrl && hintedMode(cloudUrl) === 'direct'
}

async function resolveCloudInfo(origin: string, transport: Dispatcher, signal?: AbortSignal): Promise<CloudInfo> {
  const expected = hintedMode(origin)
  if (expected === 'relay') return { mode: 'relay' }
  if (!expected) return cachedCloudInfo(origin) ?? { mode: 'relay' }
  const info = await probeCloudMode(origin, transport, signal)
  if (info.mode !== expected) {
    // 直连地址暂时返回 404 时，不让旧中继的兼容判定占用一小时缓存。
    if (infoCache.get(origin)?.info === info) infoCache.delete(origin)
    throw new Error('Unexpected cloud mode')
  }
  return info
}

/** 测试整个链路：先探测模式，再按模式完成握手（中继做内层证书校验，直连完成密钥协商）后断开，不发送业务请求。 */
export async function testCloud(url: string): Promise<number> {
  const origin = cloudOrigin(url)
  if (!origin) throw new Error('Invalid HTTPS origin')
  const transport = currentAgent()
  const info = await probeCloudMode(origin, transport, undefined, true)
  const connect = cloudConnector(origin, transport, 'test', info)
  const start = Date.now()
  return new Promise((resolve, reject) => {
    connect({ hostname: 'management.us-east-1.kiro.dev', port: '443', protocol: 'https:' }, (err, socket) => {
      if (err) return reject(err)
      socket.destroy()
      resolve(Date.now() - start)
    })
  })
}

/** API Key 网关仅为模型查询建立云端连接，其余请求使用本机 HTTPS。 */
export function gatewayConnection(hostname: string, operation?: 'models'): ClientRequestArgs['createConnection'] {
  const origin = cloudUrl
  if (!origin || operation !== 'models') return undefined
  return (_options, done) => {
    const transport = currentAgent()
    resolveCloudInfo(origin, transport)
      .then(info => cloudConnector(origin, transport, operation, info)(
        { hostname, port: '443', protocol: 'https:' }, (err, socket) => done(err, socket!)
      ))
      .catch(error => done(error as Error, null as never))
    return undefined
  }
}

/**
 * 云端容灾：仅官方三条地址参与。按用户所选位置的环形顺序尝试（如选中第二条，顺序为
 * 2→3→1），最多 3 次。只在「连不上服务器」（连接 / 握手 / 模式校验 / 公钥获取失败）时
 * 切换下一条，Kiro 返回的业务错误不切换。切换是临时的，不修改用户在设置里保存的云端地址。
 * 自定义地址不参与，连不上就直接失败。
 *
 * 连接失败的地址记入全局冷却 60 秒：期间所有账号、所有云端请求都把它排到最后，
 * 不必每次先撞一次故障地址；冷却结束或它重新连通后恢复原顺序。
 */
const DOWN_COOLDOWN_MS = 60_000
const cloudDownUntil = new Map<string, number>()

function cloudCandidates(origin: string): string[] {
  const index = CLOUD_PRESETS.indexOf(origin)
  if (index < 0) return [origin]
  const ordered = CLOUD_PRESETS.slice(index).concat(CLOUD_PRESETS.slice(0, index))
  // 冷却期内的故障地址排到最后，其他地址也都连不上时仍会最后试它一次。
  const now = Date.now()
  const down = (url: string): number => Number((cloudDownUntil.get(url) ?? 0) > now)
  return ordered.sort((a, b) => down(a) - down(b))
}

/** 从 fetch 失败里取出连接层错误；只有这类错误才触发容灾切换。 */
function connectionError(error: unknown): CloudConnectionError | undefined {
  if (error instanceof CloudConnectionError) return error
  if (error instanceof Error && error.cause instanceof CloudConnectionError) return error.cause
  return undefined
}

/** 按业务操作显式选择云端。未标注的请求（含常规刷新）始终使用本机网络配置。 */
async function sendRequest(
  url: string,
  method: string,
  headers: Record<string, string> | undefined,
  body: string | Buffer | undefined,
  signal: AbortSignal,
  cloud?: CloudOperation
): ReturnType<typeof undiciFetch> {
  const init: UndiciRequestInit = {
    method,
    headers,
    body: body as UndiciRequestInit['body'],
    signal
  }
  const { Agent, fetch } = undici()
  const transport = currentAgent()
  if (!cloudUrl || (cloud !== 'models' && cloud !== 'chat')) {
    init.dispatcher = transport
    return fetch(url, init)
  }

  // 首次模型查询与卡片查询、批量查询、测活一样按官方地址容灾切换。
  const candidates = cloudCandidates(cloudUrl)
  let lastError: unknown
  for (const origin of candidates) {
    // 公钥获取或模式解析失败同样视为「连不上」，统一走容灾切换。
    signal.throwIfAborted()
    let info: CloudInfo
    try {
      info = await resolveCloudInfo(origin, transport, signal)
    } catch (cause) {
      signal.throwIfAborted()
      lastError = new CloudConnectionError(t('app.cloudUnavailable', { origin }), { cause })
      if (CLOUD_PRESETS.includes(origin)) cloudDownUntil.set(origin, Date.now() + DOWN_COOLDOWN_MS)
      continue
    }
    signal.throwIfAborted()
    // 一个请求对应一条加密隧道，避免连接池保活或复用导致记录跨越多次操作。
    const cloudAgent = new Agent({
      allowH2: false, pipelining: 0, connect: cloudConnector(origin, transport, cloud, info, signal)
    })
    // 只有直连后端能读取并摘除刷新凭据；中继会把请求头原样交给 Kiro，不能附带。
    const direct = info.mode === 'direct'
    try {
      const res = await fetch(url, {
        ...init, dispatcher: cloudAgent, redirect: 'error', headers: direct ? directSessionHeaders(headers) : headers
      })
      if (direct) acceptDirectRenewal(res.headers.get(DIRECT_RENEWED_HEADER))
      cloudDownUntil.delete(origin)
      // close 等待响应体读完或取消。不能 await，否则会阻塞调用方读取流。
      void cloudAgent.close().catch(() => undefined)
      return res
    } catch (error) {
      void cloudAgent.close().catch(() => undefined)
      signal.throwIfAborted()
      const conn = connectionError(error)
      // 业务错误或已开始读流的失败不切换，直接抛出。
      if (!conn) throw error
      lastError = conn
      if (CLOUD_PRESETS.includes(origin)) cloudDownUntil.set(origin, Date.now() + DOWN_COOLDOWN_MS)
    }
  }
  // 候选全部连接失败：保留可操作的云端地址提示。
  throw lastError
}

/**
 * 响应头的最小可用形态。
 * 不直接暴露 undici 的 Headers 类型：主进程的 tsconfig 不含 DOM lib，
 * 这里只声明用得到的两个方法，undici 的实现天然满足。
 */
export interface HttpHeaders {
  get: (name: string) => string | null
  forEach: (callback: (value: string, name: string) => void) => void
  /** 多条 set-cookie 必须分开取，get('set-cookie') 会拼成一串没法可靠切分 */
  getSetCookie: () => string[]
}

/** 服务端返回的令牌仅用于持久化，避免在原始响应视图中展示。 */
function visibleHeaders(headers: Awaited<ReturnType<typeof undiciFetch>>['headers']): HttpHeaders {
  if (!headers.has(DIRECT_RENEWED_HEADER)) return headers
  const { Headers } = undici()
  const copy = new Headers(headers)
  copy.delete(DIRECT_RENEWED_HEADER)
  return copy
}

export interface HttpResponse {
  ok: boolean
  status: number
  /** 跟随重定向后的最终地址，更新检查可据此解析最新 Release tag。 */
  url: string
  headers: HttpHeaders
  text: () => Promise<string>
  json: <T = unknown>() => Promise<T>
  arrayBuffer: () => Promise<ArrayBuffer>
}

export interface HttpStreamResponse {
  ok: boolean
  status: number
  headers: HttpHeaders
  /** 响应体的字节流，调用方自己按协议解析（如 AWS event-stream） */
  body: ReadableStream<Uint8Array> | null
  text: () => Promise<string>
}

/**
 * 流式请求：不缓冲响应体，直接把字节流交给调用方。
 * 超时只约束「建立连接 + 首个响应头」，长连接读流阶段不设总时限，
 * 由调用方通过 signal 主动取消。
 */
export async function httpStream(
  url: string,
  options: {
    cloud?: CloudOperation
    method?: string
    headers?: Record<string, string>
    body?: string | Buffer
    signal?: AbortSignal
    connectTimeoutMs?: number
  } = {}
): Promise<HttpStreamResponse> {
  const { method = 'POST', headers, body, signal, connectTimeoutMs = 30_000 } = options
  recordOutbound(url)
  const controller = new AbortController()
  // 收到响应头后仍保留调用方的取消信号，让中途停止对话也能断开上游流。
  const requestSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
  const timer = setTimeout(() => controller.abort(new Error(t('app.connectTimeout'))), connectTimeoutMs)

  try {
    const res = await sendRequest(url, method, headers, body, requestSignal, options.cloud)
    return {
      ok: res.ok,
      status: res.status,
      headers: visibleHeaders(res.headers),
      body: res.body as ReadableStream<Uint8Array> | null,
      text: () => res.text()
    }
  } finally {
    clearTimeout(timer)
  }
}

/** 带超时和代理的通用请求 */
export async function httpRequest(
  url: string,
  options: {
    cloud?: CloudOperation
    method?: string
    headers?: Record<string, string>
    body?: string | Buffer
    timeoutMs?: number
  } = {}
): Promise<HttpResponse> {
  const { method = 'GET', headers, body, timeoutMs = 30_000 } = options
  recordOutbound(url)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await sendRequest(url, method, headers, body, controller.signal, options.cloud)
    return {
      ok: res.ok,
      status: res.status,
      url: res.url,
      headers: visibleHeaders(res.headers),
      text: () => res.text(),
      json: <T>() => res.json() as Promise<T>,
      arrayBuffer: () => res.arrayBuffer()
    }
  } finally {
    clearTimeout(timer)
  }
}
