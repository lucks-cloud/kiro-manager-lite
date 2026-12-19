// 本地反代的上游调用：选账号（或 API Key）→ 发请求 → 解析事件流 → 失败时重试 / 换号
//
// 重试的边界只有一条，但很关键：**一旦有内容写给客户端就不能再重试**。
// 否则客户端会收到两段拼在一起的回复，或者一串索引错乱的 SSE 块。
// 所以调用方传进来的 canRetry() 必须如实反映「有没有 flush 过」。
import { errorMessage } from '../shared/errors'
import { groupIdsOf, isTrashed, type Groupable, type Trashable } from '../shared/itemGroups'
import { jsonOf, takeFrames } from './eventStream'
import {
  apiKeyChatEndpoint,
  apiKeyHeaders,
  authHeaders,
  listApiKeyModels,
  listKiroModels
} from './kiroChat'
import { profileCandidates } from './kiroProfileArn'
import { codeWhispererEndpoint, qEndpoint } from './kiroEndpoints'
import { KIRO_BUILDER_ID_PLACEHOLDER_ARN, KIRO_SOCIAL_PROFILE_ARN, isSocialLogin } from './kiroAuth'
import { directRenewalActive, httpStream } from './net'
import { accountSession, inSession, withAccountSession } from './directRenewal'
import { log } from './logger'
import { t } from './i18n'
import { refreshAccountToken } from './accountService'
import { sleep } from './utils'
import {
  getAccountData,
  getProxyModelField,
  getProxyModelIds,
  setAccountData,
  setProxyModels,
  viewAccountData,
  viewKeyData
} from './store'
import type {
  Account,
  KeyEntry,
  KiroModelInfo,
  ProxyAccountMode,
  ProxyAccountSource,
  ProxyConfig,
  ProxyEndpoint,
  ProxyModelCache,
  ProxyStickyOutcome
} from '../shared/types'
import { repairPatchCall, type StreamToolCall } from './proxyConvert'
import { bindSession, orderBySession, unbindSession } from './proxySession'

/** 上游端点候选 */
interface EndpointSpec {
  name: string
  url: string
}

/**
 * 自动模式先 Amazon Q 再 CodeWhisperer，与官方 IDE 一致：
 * Kiro IDE 的对话客户端按区域取 q.<区域>.amazonaws.com（us-east-1 / eu-central-1 各一条），
 * codewhisperer.<区域> 只是 SDK 自带的默认地址。两者请求体、凭证、计费完全相同。
 */
function endpointsFor(mode: ProxyEndpoint, region?: string): EndpointSpec[] {
  const cw = { name: 'codewhisperer', url: `${codeWhispererEndpoint(region)}/generateAssistantResponse` }
  const q = { name: 'amazonq', url: `${qEndpoint(region)}/generateAssistantResponse` }
  if (mode === 'codewhisperer') return [cw]
  if (mode === 'amazonq') return [q]
  return [q, cw]
}

export interface UpstreamCallbacks {
  onText: (delta: string) => void
  onThinking: (delta: string) => void
  onToolCall: (call: StreamToolCall) => void
}

interface UpstreamResult {
  /** 最终成功的账号或 API Key */
  account: PoolIdentity
  endpoint: string
  stopReason: string
  /** 服务端计费事件累计的积分 */
  credits: number
  /** contextUsageEvent 换算出的真实输入 token；拿不到时为 0 */
  inputTokens: number
  /** 上游 metadataEvent.tokenUsage 给的精确用量；没下发时为 undefined（目前实测都是这种情况） */
  tokenUsage?: KiroTokenUsage
  toolCalls: number
  attempts: number
  /** 每次失败的说明，用于日志里展示重试过程 */
  retries: string[]
  /** 上游回报的模型 id；上游没回报为空。实测 Kiro 对 auto 不回具体模型（不回或原样回 "auto"），只有点名模型时才回那个模型 */
  reportedModel?: string
  /** 会话粘连的选号结果；没传会话键时为 off */
  sticky: ProxyStickyOutcome
}

/** 上游返回的错误，带状态码便于分类 */
class UpstreamError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message)
  }
}

/** 授权 / 参数类错误：换 profileArn 或换账号有意义，换端点没用 */
function isAuthStatus(status?: number): boolean {
  return status === 400 || status === 401 || status === 403
}

/**
 * 这个账号短期内都用不了：额度耗尽、被封、凭证失效。
 * 直接换下一个账号，不在它身上重试——重发多少次结果都一样。
 */
function isAccountUnusable(error: UpstreamError): boolean {
  if (error.status === 402 || error.status === 401 || error.status === 423) return true
  if (error.status === 403 && /suspend|banned|not authorized/i.test(error.message)) return true
  return /monthly_request_count|reached the limit|quota|suspend/i.test(error.message)
}

/** 请求上下文里可能已经被取消（客户端断开） */
function aborted(signal?: AbortSignal): boolean {
  return signal?.aborted === true
}

// ============ 账号池 ============

/**
 * 池子里的一员：账号管理里的 OAuth 账号，或 API Key 管理里的 Kiro API Key。
 * 对外（日志、按账号用量）只看 id 与 email：API Key 没有登录邮箱时用备注或打码后的 Key 代替。
 */
type PoolMember =
  | { kind: 'account'; id: string; email: string; account: Account }
  | { kind: 'apiKey'; id: string; email: string; key: KeyEntry }

/** 日志与用量归属只需要这两项 */
type PoolIdentity = Pick<PoolMember, 'id' | 'email'>

interface AccountPoolOptions {
  source: ProxyAccountSource
  mode: ProxyAccountMode
  /** group 策略的分组（按来源分别取账号分组或 Key 分组） */
  groupIds: string[]
  /** selected 策略的账号 / Key id */
  ids: string[]
}

/** 从反代配置取出当前来源对应的选号参数：账号与 Key 的分组、选择是分开存的 */
export function poolOptionsFrom(config: ProxyConfig): AccountPoolOptions {
  const apiKey = config.accountSource === 'apiKey'
  return {
    source: apiKey ? 'apiKey' : 'account',
    mode: config.accountMode,
    groupIds: apiKey ? config.keyGroupIds : config.groupIds,
    ids: apiKey ? config.keyIds : config.accountIds
  }
}

/** 轮询游标；按来源分开，进程内保持，重启从头开始 */
const cursors: Record<ProxyAccountSource, number> = { account: 0, apiKey: 0 }

/** 按策略圈定范围；group / selected 没选任何东西时范围为空，由调用方报「请先选择」 */
function inScope<T extends { id: string } & Groupable & Trashable>(
  items: T[],
  options: AccountPoolOptions
): T[] {
  // 回收站里的是冷藏条目：任何策略下都不参与选号，指定了也不用
  const live = items.filter((item) => !isTrashed(item))
  if (options.mode === 'group') {
    // 多分组：属于所选任一分组即可
    const groups = new Set(options.groupIds)
    return live.filter((item) => groupIdsOf(item).some((id) => groups.has(id)))
  }
  if (options.mode === 'selected') {
    const ids = new Set(options.ids)
    return live.filter((item) => ids.has(item.id))
  }
  return live
}

/**
 * 额度已用尽的先排除：上游直接回 402，放在池子里只会让每个请求都先白试几个。
 * 用量数据来自最近一次刷新，可能偏旧，所以全都用尽时仍然把它们放回来，
 * 让用户看到真实的 402 而不是「没有可用账号」。
 */
function preferWithQuota<T>(items: T[], used: (item: T) => number, limit: (item: T) => number): T[] {
  const withQuota = items.filter((item) => {
    const max = limit(item)
    return !max || max <= 0 || used(item) < max
  })
  return withQuota.length ? withQuota : items
}

/** API Key 没有登录邮箱时的展示名：备注，其次打码的 Key */
function keyLabel(key: KeyEntry): string {
  if (key.email) return key.email
  if (key.note) return key.note
  return `${key.key.slice(0, 8)}…${key.key.slice(-4)}`
}

/**
 * 当前策略下可用的账号 / Key。
 *
 * 账号：排除封禁与凭证失效的——它们必然失败，放进池子只会让每个请求都先白试一遍。
 * 只在指定账号时例外：用户明确点了名，筛完一个不剩就原样用他选的，让他看到真实错误。
 */
export function poolMembers(options: AccountPoolOptions): PoolMember[] {
  if (options.source === 'apiKey') {
    // 只读视图：选号只筛选、不改 Key，省掉每个请求一次整表深拷贝
    const keys = inScope(viewKeyData().keys as KeyEntry[], options).filter((key) =>
      key.key.startsWith('ksk_')
    )
    return preferWithQuota(
      keys,
      (key) => key.usedCredits ?? 0,
      (key) => key.totalCredits ?? 0
    ).map((key) => ({ kind: 'apiKey', id: key.id, email: keyLabel(key), key }))
  }

  // 只读视图：选号只筛选、不改账号，省掉每个请求一次 2MB 的深拷贝
  const scoped = inScope(viewAccountData().accounts as Account[], options)
  const usable = scoped.filter(
    (account) =>
      !!account.credentials.refreshToken && account.status !== 'banned' && account.status !== 'expired'
  )
  const base = usable.length || options.mode !== 'selected' ? usable : scoped
  return preferWithQuota(
    base,
    (account) => account.usage.current ?? 0,
    (account) => account.usage.limit ?? 0
  ).map((account) => ({ kind: 'account', id: account.id, email: account.email, account }))
}

/** 选不出任何账号 / Key 时给用户看的原因 */
function emptyPoolMessage(options: AccountPoolOptions): string {
  const apiKey = options.source === 'apiKey'
  if (options.mode === 'group' && !options.groupIds.length) {
    return apiKey ? t('proxy.poolPickKeyGroup') : t('proxy.poolPickAccountGroup')
  }
  if (options.mode === 'selected' && !options.ids.length) {
    return apiKey ? t('proxy.poolPickKeys') : t('proxy.poolPickAccounts')
  }
  if (options.mode === 'group') return apiKey ? t('proxy.poolGroupNoKey') : t('proxy.poolGroupNoAccount')
  if (options.mode === 'selected') {
    return apiKey ? t('proxy.poolSelectedKeyMissing') : t('proxy.poolSelectedAccountMissing')
  }
  return apiKey ? t('proxy.poolNoKey') : t('proxy.poolNoAccount')
}

/** 按轮询游标排出本次请求的尝试顺序 */
function orderForRequest(members: PoolMember[], source: ProxyAccountSource): PoolMember[] {
  if (members.length <= 1) return members
  const start = cursors[source]++ % members.length
  return [...members.slice(start), ...members.slice(0, start)]
}

/** token 剩余不足这个时间就安排刷新 */
const REFRESH_LEAD_MS = 2 * 60 * 1000
/** 剩余不足这个时间就当已过期：请求在路上的这几秒里可能正好过期 */
const MIN_USABLE_MS = 15 * 1000

/**
 * 确保账号的 accessToken 可用。
 * 刷新结果要落盘：refreshToken 是轮换式的，只留在内存里下次就成废票。
 */
/** 确保账号的 token 可用（过期就刷新）；联网搜索也要用，所以导出 */
/**
 * 发往 Kiro 的模型、对话请求前确保令牌可用。直连模式下令牌失效由服务端代为刷新，
 * 本机网络可能根本无法访问刷新端点，这里不在本机发起刷新。
 */
export async function ensureUpstreamToken(account: Account): Promise<Account> {
  if (directRenewalActive() && account.credentials.refreshToken) return account
  return ensureToken(account)
}

export async function ensureToken(account: Account): Promise<Account> {
  const expiresAt = account.credentials.expiresAt ?? 0
  const left = expiresAt - Date.now()
  if (account.credentials.accessToken && left > REFRESH_LEAD_MS) return account
  /*
   * 快到期但还能用：这次请求直接用现有 token，刷新放到后台，不让请求干等一次刷新往返。
   * 设置里的自动刷新默认会提前半小时刷好，正常走不到这里；关掉自动刷新时才会碰上。
   * 真过期了（或剩不到几秒）才必须当场刷：拿过期 token 发出去只会白吃一个 401。
   */
  if (account.credentials.accessToken && left > MIN_USABLE_MS) {
    void refreshOnce(account).catch((e) =>
      log('warn', `[Proxy] ${account.email} 后台刷新 token 失败：${errorMessage(e)}`)
    )
    return account
  }
  return refreshOnce(account)
}

/**
 * 同一个账号同时只刷一次：refreshToken 是轮换式的，两个请求并发去刷，
 * 后到的会拿着已作废的旧 refreshToken，把账号刷成「凭证失效」。
 */
const refreshing = new Map<string, Promise<Account>>()

function refreshOnce(account: Account): Promise<Account> {
  const running = refreshing.get(account.id)
  if (running) return running
  const task = doRefresh(account).finally(() => refreshing.delete(account.id))
  refreshing.set(account.id, task)
  return task
}

async function doRefresh(account: Account): Promise<Account> {
  const result = await refreshAccountToken(account)
  const data = getAccountData()
  const index = data.accounts.findIndex((a) => a.id === account.id)
  const updated: Account = {
    ...account,
    credentials: {
      ...account.credentials,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresAt: Date.now() + result.expiresIn * 1000
    },
    status: 'active',
    lastError: undefined
  }
  if (index >= 0) {
    data.accounts[index] = { ...data.accounts[index], ...updated, isActive: data.accounts[index].isActive }
    await setAccountData(data).catch(() => undefined)
  }
  return updated
}

// ============ 模型列表 ============

/**
 * 用反代当前策略选中的账号 / Key 拉一次模型列表并缓存。
 *
 * 「当前选中」的口径与发请求时一致，依次试，第一个能拉到的为准——
 * 不同订阅档位能用的模型不一样，拿别的号拉会列出用不了的模型。
 * 最多试 5 个，池子里有几百个号时不至于把每个都试一遍。
 */
export async function fetchProxyModels(
  options: AccountPoolOptions
): Promise<ProxyModelCache> {
  const members = poolMembers(options)
  if (!members.length) throw new Error(emptyPoolMessage(options))

  let lastError: unknown
  for (const member of members.slice(0, 5)) {
    try {
      let models: KiroModelInfo[]
      let owner: PoolIdentity = member
      if (member.kind === 'apiKey') {
        models = await listApiKeyModels(member.key.key, member.key.region)
      } else {
        const ready = await ensureUpstreamToken(member.account)
        owner = { id: ready.id, email: ready.email }
        models = await withAccountSession(ready, () => listKiroModels({
          accessToken: ready.credentials.accessToken,
          profileArn: ready.profileArn || ready.credentials.profileArn,
          region: ready.credentials.region,
          idp: ready.idp,
          authMethod: ready.credentials.authMethod
        }))
      }
      if (!models.length) throw new Error(t('proxy.modelListEmpty'))

      // auto 固定放第一位：它不是具体模型，但客户端常用它表示「交给 Kiro 选」
      const sorted = [
        ...models.filter((m) => m.modelId === 'auto'),
        ...models.filter((m) => m.modelId !== 'auto')
      ]
      const cache: ProxyModelCache = {
        models: sorted,
        fetchedAt: Date.now(),
        accountId: owner.id,
        accountEmail: owner.email
      }
      setProxyModels(cache)
      return cache
    } catch (error) {
      lastError = error
    }
  }
  throw new Error(t('proxy.fetchModelsFailed', { error: errorMessage(lastError) }))
}

/** 当前缓存的模型 id；还没拉过时为空，调用方自行兜底 */
export function cachedModelIds(): string[] {
  return getProxyModelIds()
}

// ============ 事件流解析 ============

/** 是不是普通对象（排除 null 与数组） */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

interface PendingTool {
  toolUseId: string
  name: string
  raw: string
}

/** 上游把 toolUseEvent 的 input 分片给出来，拼完（stop=true）才算一个完整调用 */
class ToolAssembler {
  private readonly pending = new Map<string, PendingTool>()
  private lastId = ''

  constructor(
    private readonly restoreName: (name: string) => string,
    private readonly emit: (call: StreamToolCall) => void
  ) {}

  push(data: Record<string, unknown>): void {
    const id = typeof data.toolUseId === 'string' && data.toolUseId ? data.toolUseId : this.lastId
    if (!id) return
    this.lastId = id

    const entry = this.pending.get(id) ?? { toolUseId: id, name: '', raw: '' }
    if (typeof data.name === 'string' && data.name) entry.name = data.name
    if (typeof data.input === 'string') entry.raw += data.input
    else if (data.input && typeof data.input === 'object') entry.raw = JSON.stringify(data.input)
    this.pending.set(id, entry)

    if (data.stop === true) this.flush(id)
  }

  private flush(id: string): void {
    const entry = this.pending.get(id)
    if (!entry) return
    this.pending.delete(id)
    let input: Record<string, unknown> = {}
    if (entry.raw.trim()) {
      try {
        const parsed = JSON.parse(entry.raw)
        if (isPlainObject(parsed)) input = parsed
      } catch {
        // 上游偶发给出截断的 JSON；丢掉参数也比整轮失败好，客户端会收到空参数调用
        input = {}
      }
    }
    this.emit({ toolUseId: entry.toolUseId, name: this.restoreName(entry.name), input })
  }

  /** 流结束时把没收到 stop 的工具补发出去 */
  flushAll(): void {
    for (const id of [...this.pending.keys()]) this.flush(id)
  }
}

/**
 * 模型上下文窗口，用于把 contextUsagePercentage 换算成 token 数。
 * 优先用账号拉回的模型列表里的真实上限；列表里没有（还没刷新、auto）才按名字猜：
 * 4.6 / 4.7 / 4.8 以及 5、5.1、5.5、5.6 这几代都是 1M。
 */
function contextWindow(modelId: string): number {
  const known = getProxyModelField(modelId, 'maxInputTokens')
  if (known && known > 0) return known
  return /4\.[678]|-5(\.\d+)?$/.test(modelId) ? 1_000_000 : 200_000
}

/**
 * metadataEvent.tokenUsage：Kiro 协议里定义的精确用量（字段名照 kiro.rs 的 TokenUsage）。
 * kiro.rs 与本项目实测都没收到过它，先照协议解析，哪天下发了就直接用真实的缓存读写数。
 */
interface KiroTokenUsage {
  uncachedInputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  cacheWriteInputTokens: number
}

function tokenUsageOf(data: Record<string, unknown>): KiroTokenUsage | undefined {
  const usage = (data.tokenUsage ?? (isPlainObject(data.metadataEvent) ? data.metadataEvent.tokenUsage : undefined)) as
    | Record<string, unknown>
    | undefined
  if (!isPlainObject(usage)) return undefined
  const num = (key: string): number => (typeof usage[key] === 'number' && usage[key] >= 0 ? (usage[key] as number) : 0)
  const result = {
    uncachedInputTokens: num('uncachedInputTokens'),
    outputTokens: num('outputTokens'),
    cacheReadInputTokens: num('cacheReadInputTokens'),
    cacheWriteInputTokens: num('cacheWriteInputTokens')
  }
  return Object.values(result).some((v) => v > 0) ? result : undefined
}

interface ParseOutcome {
  stopReason: string
  credits: number
  inputTokens: number
  tokenUsage?: KiroTokenUsage
  toolCalls: number
  /** 收到过任何输出（正文 / 思考 / 工具） */
  sawOutput: boolean
  /** 上游在事件里回报的模型 id；上游不回这个字段时为空。实测 Kiro 对 auto 不回具体模型（不回或原样回 "auto"），只有点名模型时才回那个模型 */
  reportedModel?: string
}

/**
 * 在事件载荷里找上游回报的模型 id：顶层的 modelId，或往下一层对象里的 modelId。
 * 官方 SDK 的文本事件（AssistantResponseEvent）定义了这个字段，其余事件是否带取决于后端，所以都看一眼。
 */
function findReportedModel(data: Record<string, unknown>): string | undefined {
  if (typeof data.modelId === 'string' && data.modelId) return data.modelId
  for (const value of Object.values(data)) {
    if (isPlainObject(value)) {
      const inner = value.modelId
      if (typeof inner === 'string' && inner) return inner
    }
  }
  return undefined
}

async function parseStream(
  body: ReadableStream<Uint8Array>,
  modelId: string,
  toolNameMap: Map<string, string>,
  callbacks: UpstreamCallbacks
): Promise<ParseOutcome> {
  const reader = body.getReader()
  let buffer: Buffer = Buffer.alloc(0)
  let stopReason = ''
  let credits = 0
  let contextPercent = 0
  let toolCalls = 0
  let sawOutput = false
  let reportedModel: string | undefined
  let tokenUsage: KiroTokenUsage | undefined

  const assembler = new ToolAssembler(
    (name) => toolNameMap.get(name) ?? name,
    (call) => {
      toolCalls++
      sawOutput = true
      callbacks.onToolCall(repairPatchCall(call))
    }
  )

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    // 零拷贝视图：fetch 每次读出的块都独占自己的 ArrayBuffer，之后不会被改写；缓冲为空时直接用它，免去两次复制
    const chunk = Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk
    const { frames, rest } = takeFrames(buffer)
    buffer = rest

    for (const frame of frames) {
      const data = jsonOf(frame.payload)
      const messageType = frame.headers[':message-type']
      const eventType = frame.headers[':event-type']

      if (messageType === 'exception' || frame.headers[':exception-type']) {
        const kind = frame.headers[':exception-type'] || 'Exception'
        const detail = typeof data.message === 'string' ? data.message : ''
        await reader.cancel().catch(() => undefined)
        throw new UpstreamError(`${kind}${detail ? `: ${detail}` : ''}`)
      }

      // 以最后一次回报为准：同一个请求里各事件报的应当一致，这样即使只有个别事件带它也能拿到
      reportedModel = findReportedModel(data) ?? reportedModel

      switch (eventType) {
        case 'assistantResponseEvent':
          if (typeof data.content === 'string' && data.content) {
            sawOutput = true
            callbacks.onText(data.content)
          }
          break
        case 'reasoningContentEvent': {
          const holder = (data.reasoningContentEvent ?? data) as { text?: unknown }
          if (typeof holder.text === 'string' && holder.text) {
            sawOutput = true
            callbacks.onThinking(holder.text)
          }
          break
        }
        case 'toolUseEvent':
          assembler.push(data)
          break
        case 'meteringEvent':
          if (typeof data.usage === 'number') credits += data.usage
          break
        case 'contextUsageEvent':
          if (typeof data.contextUsagePercentage === 'number') {
            contextPercent = data.contextUsagePercentage
          }
          break
        case 'metadataEvent':
        case 'messageMetadataEvent':
          // stopReason 藏在 metadataEvent 里，没有独立的事件类型
          if (typeof data.stopReason === 'string' && data.stopReason) stopReason = data.stopReason
          // 有的 metadataEvent 只带 stopReason；带了 tokenUsage 的以最后一次为准
          tokenUsage = tokenUsageOf(data) ?? tokenUsage
          break
        default:
          break
      }
    }
  }

  assembler.flushAll()
  return {
    stopReason,
    credits,
    /*
     * contextUsagePercentage 是相对实际模型的窗口算的，所以要按实际模型换算。
     * 上游回报了具体模型就用它（以后官方若对 auto 回报，换算也跟着对）；
     * 否则用请求的模型，auto 拿不到实际模型只能按 200K 保守估。
     */
    inputTokens: contextPercent
      ? Math.round(
          (contextPercent *
            contextWindow(reportedModel && reportedModel !== 'auto' ? reportedModel : modelId)) /
            100
        )
      : 0,
    tokenUsage,
    toolCalls,
    sawOutput,
    reportedModel
  }
}

// ============ 主流程 ============

export interface CallOptions {
  payload: Record<string, unknown>
  modelId: string
  toolNameMap: Map<string, string>
  endpoint: ProxyEndpoint
  pool: AccountPoolOptions
  /**
   * 会话键（proxySession.resolveSession）：传了就按会话粘连选号，同一段对话固定在同一个账号，
   * 上游按账号隔离的提示缓存才可能命中。不传（粘连已关闭、内部子请求）则完全按轮询。
   */
  sessionKey?: string
  /** 自动重试总开关，见 ProxyConfig.retryEnabled */
  retryEnabled: boolean
  /** 每个账号上的重试次数，见 ProxyConfig.maxRetries */
  maxRetries: number
  retryDelayMs: number
  signal?: AbortSignal
  /** 有内容写给客户端后返回 false，届时不再重试 */
  canRetry: () => boolean
  /** 每次准备用某个账号 / Key 发请求时通知调用方，用于日志展示 */
  onAttempt?: (member: PoolIdentity, attempt: number) => void
  /**
   * 耗时分解，用于排查首字慢在哪一段：
   *  - prepared：账号 token 与 profileArn 已就绪（可能刚刷新过 token）
   *  - headers：上游返回了响应头，之后等的就是模型本身
   */
  onTiming?: (phase: 'prepared' | 'headers') => void
  /** 本次发给上游的请求体字节数（序列化时顺手量，不再额外 stringify 一遍） */
  onRequestBytes?: (bytes: number) => void
  /** 上游接受了请求（返回 2xx）的端点主机名，换端点 / 换号时以最后一次为准 */
  onEndpoint?: (host: string) => void
}

/** payload 里的 profileArn 每个账号不同，发请求前按账号覆盖；API Key 一律不带 */
function withProfileArn(payload: Record<string, unknown>, arn?: string): Record<string, unknown> {
  const next = { ...payload }
  if (arn) next.profileArn = arn
  else delete next.profileArn
  return next
}

/**
 * 生成「按 profileArn 序列化请求体」的函数，一次上游调用内的各账号、各候选、各次重试共用。
 *
 * 载荷可能有几 MB，不带 profileArn 的部分只序列化一次（首次用到时）。withProfileArn 把
 * profileArn 追加成最后一个键，所以直接拼在结尾的 } 前面，结果与整份重新序列化逐字节相同。
 * payload 自带 profileArn 键（位置不在末尾）、或序列化结果是空对象时，退回整份序列化。
 */
function profileArnBodies(payload: Record<string, unknown>): (arn?: string) => string {
  if ('profileArn' in payload) return (arn) => JSON.stringify(withProfileArn(payload, arn))
  let base: string | undefined
  return (arn) => {
    base ??= JSON.stringify(withProfileArn(payload))
    if (!arn) return base
    if (base === '{}' || !base.startsWith('{') || !base.endsWith('}')) {
      return JSON.stringify(withProfileArn(payload, arn))
    }
    return base.slice(0, -1) + ',"profileArn":' + JSON.stringify(arn) + '}'
  }
}

/**
 * 每个账号的 profileArn 候选缓存，避免每次请求都问一遍上游。
 *
 * 按账号而不是按 accessToken 存：profileArn 属于账号，不随 token 轮换而变。
 * 尚未保存 ARN 的企业账号也能在 token 刷新后复用已查到的值。
 * sig 记下会影响候选的字段，账号重新登录、换了 profile 时自动失效；
 * 用这份候选全部被拒（授权类错误）时由 dropArnCache 清掉，下次重新问。
 */
const arnCache = new Map<string, { sig: string; list: (string | undefined)[]; at: number }>()
const ARN_TTL = 6 * 60 * 60 * 1000

function arnSig(account: Account): string {
  return [
    account.profileArn || account.credentials.profileArn || '',
    account.credentials.region || '',
    account.idp || '',
    account.credentials.authMethod || ''
  ].join('|')
}

function dropArnCache(accountId: string): void {
  arnCache.delete(accountId)
  needsLookup.add(accountId)
}

/**
 * 不联网就能确定的候选，用于跳过 ListAvailableProfiles。
 *
 * 这个接口对 Builder ID 和社交账号永远返回 403（它们没有 profile），问了也白问，
 * 却要多等一个往返（实测约 0.7 秒，正是「账号就绪」慢的来源）。
 * 企业账号存过 profileArn（切号校验时实测过）也直接用。
 * 只有企业账号没存过 ARN、或者本地候选被拒过时，才去问后端。
 */
function localArnList(account: Account): (string | undefined)[] | null {
  const stored = account.profileArn || account.credentials.profileArn
  const social = isSocialLogin({ authMethod: account.credentials.authMethod, provider: account.idp })
  if (social) return uniqueArns([stored, KIRO_SOCIAL_PROFILE_ARN, undefined])
  if (account.idp === 'BuilderId') return uniqueArns([stored, KIRO_BUILDER_ID_PLACEHOLDER_ARN, undefined])
  if (stored && stored !== KIRO_BUILDER_ID_PLACEHOLDER_ARN) return uniqueArns([stored, undefined])
  return null
}

function uniqueArns(list: (string | undefined)[]): (string | undefined)[] {
  const out: (string | undefined)[] = []
  for (const arn of list) if (!out.includes(arn)) out.push(arn)
  return out
}

/** 本地候选被拒过的账号：下次老老实实问后端 */
const needsLookup = new Set<string>()

async function arnListFor(account: Account): Promise<(string | undefined)[]> {
  const sig = arnSig(account)
  const cached = arnCache.get(account.id)
  if (cached && cached.sig === sig && Date.now() - cached.at < ARN_TTL) return cached.list
  const retry = needsLookup.has(account.id)
  const local = retry ? null : localArnList(account)
  if (local) {
    arnCache.set(account.id, { sig, list: local, at: Date.now() })
    return local
  }
  needsLookup.delete(account.id)
  const list: string[] = []
  for await (const arn of profileCandidates(account.credentials.accessToken, {
    profileArn: account.profileArn || account.credentials.profileArn,
    region: account.credentials.region,
    idp: account.idp,
    authMethod: account.credentials.authMethod
  }, 'chat')) {
    // 上一次本地候选已经被拒，优先使用此次查到的新 ARN。
    if (retry && account.idp === 'Enterprise') list.unshift(arn)
    else list.push(arn)
    if (!retry) break
  }
  if (!list.length) throw new UpstreamError(t('kiro.chatAllArnRejected'))
  // 账号被删掉后条目不会再命中，顺手清掉过期的，免得 Map 越积越多
  const now = Date.now()
  for (const [k, v] of arnCache) if (now - v.at >= ARN_TTL) arnCache.delete(k)
  arnCache.set(account.id, { sig, list, at: now })
  return list
}

/** 一个账号 / Key 发请求所需的全部东西：请求头、profileArn 候选、端点候选 */
interface PreparedMember {
  identity: PoolIdentity
  headers: () => Record<string, string>
  arnList: (string | undefined)[]
  endpoints: EndpointSpec[]
}

/** 账号要先确保 token 可用（可能触发刷新）；API Key 直接可用，端点固定为 runtime.{region}.kiro.dev */
async function prepareMember(member: PoolMember, endpoint: ProxyEndpoint): Promise<PreparedMember> {
  if (member.kind === 'apiKey') {
    const { key, region } = member.key
    return {
      identity: { id: member.id, email: member.email },
      headers: () => apiKeyHeaders(key),
      arnList: [undefined],
      endpoints: [{ name: 'kiro-runtime', url: apiKeyChatEndpoint(region) }]
    }
  }
  const ready = await ensureUpstreamToken(member.account)
  return {
    identity: { id: ready.id, email: ready.email },
    headers: () => authHeaders(ready.credentials.accessToken),
    arnList: await arnListFor(ready).catch(() => [undefined]),
    endpoints: endpointsFor(endpoint, ready.credentials.region)
  }
}

type AttemptOutcome =
  | { ok: true; endpoint: string; outcome: ParseOutcome }
  | { ok: false; error: UpstreamError }

/**
 * 在一个账号上发一次请求。内部会依次换 profileArn、换端点——那是同一次尝试的不同入口，
 * 不算重试：profileArn 给错只会 400/403，换一次就好；两个端点是同一份请求体的入口，
 * 某一个 5xx 时另一个往往正常。
 */
async function attemptOnce(
  prepared: PreparedMember,
  options: CallOptions,
  callbacks: UpstreamCallbacks,
  bodyFor: (arn?: string) => string
): Promise<AttemptOutcome> {
  let lastError = new UpstreamError(t('proxy.noAvailableEndpoint'))
  for (const arn of prepared.arnList) {
    // 同一个 arn 换端点重试时请求体不变，取一次复用（载荷可能有几 MB）
    const body = bodyFor(arn)
    options.onRequestBytes?.(Buffer.byteLength(body))
    for (const endpoint of prepared.endpoints) {
      if (aborted(options.signal)) throw new UpstreamError(t('proxy.clientDisconnected'), 499)
      try {
        const res = await httpStream(endpoint.url, {
          cloud: 'chat',
          method: 'POST',
          headers: prepared.headers(),
          body,
          signal: options.signal
        })
        if (!res.ok || !res.body) {
          const raw = await res.text().catch(() => '')
          throw new UpstreamError(`HTTP ${res.status}: ${raw.slice(0, 300) || t('proxy.noResponseBody')}`, res.status)
        }
        options.onTiming?.('headers')
        options.onEndpoint?.(new URL(endpoint.url).host)
        const outcome = await parseStream(res.body, options.modelId, options.toolNameMap, callbacks)
        if (!outcome.sawOutput) {
          throw new UpstreamError(t('proxy.upstreamEmptyResponse'))
        }
        return { ok: true, endpoint: endpoint.name, outcome }
      } catch (error) {
        if (aborted(options.signal)) throw new UpstreamError(t('proxy.clientDisconnected'), 499)
        const err = error instanceof UpstreamError ? error : new UpstreamError(errorMessage(error))
        // 已经写给客户端了，任何重试都会让回复错乱
        if (!options.canRetry()) throw err
        lastError = err
        // 授权类错误换端点没意义，换下一个 profileArn 候选
        if (isAuthStatus(err.status)) break
      }
    }
    // 授权类错误：继续试下一个 profileArn；其余错误这一次尝试就算失败了
    if (!isAuthStatus(lastError.status)) break
  }
  return { ok: false, error: lastError }
}

/** 一个请求最多轮到这么多个账号：池子有几百个号时，不至于一个请求把每个都试一遍 */
const MEMBER_CAP = 20

/**
 * 发起一次上游对话。
 *
 * 失败时的处理分三类：
 *  - 请求本身不合法（非 profileArn 引起的 400）：换谁都一样，直接报错。
 *  - 这个号用不了（额度耗尽 / 被封 / 凭证失效 / 授权被拒）：静默换下一个号。
 *    这是选号而不是重试，关掉自动重试时也照样跳过，否则池子里一个废号就能让请求失败。
 *  - 其余（限流、5xx、网络、空响应）是临时故障：
 *    开了自动重试 → 在同一个号上每隔 retryDelayMs 重发，最多 maxRetries 次；
 *    仍失败就静默换下一个号，同样最多重发 maxRetries 次，直到池子里的号都试过。
 *    没开 → 直接把错误报给客户端。
 * 任何时候只要已经有内容写给客户端，就不再重试（canRetry 由调用方如实反映）。
 */
export async function callUpstream(
  options: CallOptions,
  callbacks: UpstreamCallbacks
): Promise<UpstreamResult> {
  const rotated = orderForRequest(poolMembers(options.pool), options.pool.source)
  if (!rotated.length) throw new UpstreamError(emptyPoolMessage(options.pool), 503)

  /*
   * 会话粘连：绑定的账号在池子里就排到最前；没绑定（新会话）按各账号已绑会话数从少到多排，
   * 并发的几段对话不会扎堆到同一个号。绑定只在成功后落定，失败的号不会被钉给会话。
   */
  const { sessionKey } = options
  const affinity = sessionKey ? orderBySession(rotated, sessionKey) : undefined
  const members = affinity?.ordered ?? rotated
  const boundId = affinity?.boundId
  /** 粘住的号这次确定用不了：解绑，后续请求别再先试它 */
  const dropBinding = (member: PoolMember): void => {
    if (sessionKey && member.id === boundId) unbindSession(sessionKey)
  }

  const perMember = options.retryEnabled ? Math.max(0, options.maxRetries) : 0
  const delay = Math.max(0, options.retryDelayMs)
  const retries: string[] = []
  let attempts = 0
  let lastError: UpstreamError = new UpstreamError(t('proxy.noAvailableAccount'), 503)
  // 请求体只序列化一次，各账号、各 profileArn 候选、各次重试共用
  const bodyFor = profileArnBodies(options.payload)

  for (const [index, member] of members.slice(0, MEMBER_CAP).entries()) {
    if (aborted(options.signal)) throw new UpstreamError(t('proxy.clientDisconnected'), 499)
    const isLast = index === Math.min(members.length, MEMBER_CAP) - 1

    // 同一个账号的准备与各次尝试共用一个会话：直连服务端刷新后，后续请求改用新令牌。
    const session = member.kind === 'account' ? accountSession(member.account) : undefined
    let prepared: PreparedMember
    try {
      prepared = await inSession(session, () => prepareMember(member, options.endpoint))
    } catch (error) {
      // 凭证刷不出来属于「这个号用不了」，跳过；粘在它上面的会话一并解绑
      dropBinding(member)
      lastError = new UpstreamError(t('proxy.refreshCredentialsFailed', { error: errorMessage(error) }), 401)
      retries.push(t('proxy.retryRefreshFailed', { email: member.email }))
      continue
    }

    options.onTiming?.('prepared')

    for (let round = 0; ; round++) {
      attempts++
      options.onAttempt?.(prepared.identity, attempts)

      const result = await inSession(session, () => attemptOnce(prepared, options, callbacks, bodyFor))
      if (result.ok) {
        const { outcome } = result
        // 失败轮换下来最终成功的号，才是这个会话接下来该用的
        if (sessionKey) bindSession(sessionKey, member.id)
        let sticky: ProxyStickyOutcome = affinity?.outcome ?? 'off'
        if (sticky === 'hit' && member.id !== boundId) sticky = 'rebound'
        return {
          sticky,
          account: prepared.identity,
          endpoint: result.endpoint,
          stopReason: outcome.stopReason || (outcome.toolCalls ? 'tool_use' : 'end_turn'),
          credits: outcome.credits,
          reportedModel: outcome.reportedModel,
          inputTokens: outcome.inputTokens,
          tokenUsage: outcome.tokenUsage,
          toolCalls: outcome.toolCalls,
          attempts,
          retries
        }
      }

      const err = result.error
      lastError = err
      const brief = err.message.slice(0, 120)

      // 请求本身不合法，换账号也是同样结果
      if (err.status === 400 && !/profilearn/i.test(err.message)) throw err

      if (isAccountUnusable(err) || isAuthStatus(err.status)) {
        // 缓存的 profileArn 候选可能已经不对了，下次用这个号时重新问
        if (isAuthStatus(err.status) && member.kind === 'account') dropArnCache(member.id)
        dropBinding(member)
        retries.push(t('proxy.retryNextMember', { email: member.email, reason: brief }))
        break
      }

      // 临时故障：没开自动重试就不重发
      if (!options.retryEnabled) throw err

      if (round < perMember) {
        retries.push(
          t('proxy.retryRound', { email: member.email, reason: brief, round: round + 1, total: perMember })
        )
        if (delay > 0) await sleep(delay)
        if (aborted(options.signal)) throw new UpstreamError(t('proxy.clientDisconnected'), 499)
        continue
      }

      retries.push(
        perMember
          ? t('proxy.retryExhausted', { email: member.email, count: perMember })
          : t('proxy.retryNextMember', { email: member.email, reason: brief })
      )
      // 换号前同样等一下：限流通常是一阵一阵的，紧接着打下一个号多半也撞上
      if (!isLast && delay > 0) await sleep(delay)
      break
    }
  }

  throw lastError
}

export { UpstreamError }
