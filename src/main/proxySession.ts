/**
 * 本地反代的会话识别与会话粘连。
 *
 * 为什么要做：Kiro 上游对相同的提示前缀有服务端缓存，命中部分按未缓存价格的约 10% 计费
 * （kiro.rs #203 的实测）。要命中，同一段对话的连续请求必须满足两点：
 *  1. 发给上游的前缀逐字节不变。Claude Code 每个请求的系统提示第一行都是
 *     `x-anthropic-billing-header: …; cch=<每次不同的校验值>;`，原样转发会让前缀从第一个字就不同，
 *     缓存永远命中不了。这一行只对 Anthropic 官方计费有意义，转给 Kiro 前去掉（见 dropBillingHeader）。
 *  2. 落在同一个账号上。缓存按账号（准确说是按 profile）隔离，按请求轮询会把同一段对话打散到
 *     不同账号上。这里维护「会话 → 账号」绑定表，同一会话一小时内优先用上次成功的账号。
 *
 * 会话键的来源（与 kiro.rs #204、Kiro-Go #128 同思路）：
 *  - 客户端自带的会话标识：Claude Code 的 metadata.user_id 里的 session UUID、
 *    Codex 等 OpenAI 客户端的 prompt_cache_key；
 *  - 请求头：session_id / x-session-id / x-session-affinity / conversation_id（Codex CLI 会带）；
 *  - 都没有时按「系统提示 + 第一条 user 消息」的指纹兜底：同一段对话这两样不变，不同对话几乎必不同。
 * 会话键只在本地选号和派生 conversationId，不会转发给上游。
 */
import { createHash } from 'crypto'
import type { IncomingHttpHeaders } from 'http'
import type { ProxySessionSource, ProxyStickyOutcome } from '../shared/types'

const BILLING_HEADER = 'x-anthropic-billing-header:'

/**
 * 去掉开头那行 Claude Code 计费头。
 * 只认开头：正文中间出现的同样字样（比如用户让模型原样保留的一段文字）不动。
 */
export function dropBillingHeader(text: string): string {
  const trimmed = text.replace(/^\s+/, '')
  if (!trimmed.toLowerCase().startsWith(BILLING_HEADER)) return text
  const newline = trimmed.indexOf('\n')
  return newline < 0 ? '' : trimmed.slice(newline + 1).replace(/^\s+/, '')
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SESSION_UUID_RE = /session_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i

/**
 * 从 Anthropic 的 metadata.user_id 取会话 UUID。两种写法：
 *  - 字符串 `user_<hash>_account__session_<uuid>`（Claude Code 每开一个新会话换一个 UUID）
 *  - JSON `{"device_id":"…","session_id":"<uuid>"}`（较新的 Claude Code）
 * 只认会话 UUID：别的客户端的 user_id 可能是「用户」级别的标识，拿它当会话键会把
 * 这个用户的所有对话钉在同一个账号上。
 */
export function anthropicSessionHint(metadata: unknown): string | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined
  const userId = (metadata as Record<string, unknown>).user_id
  if (typeof userId !== 'string' || !userId.trim()) return undefined
  const raw = userId.trim()
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      const sid = typeof parsed.session_id === 'string' ? parsed.session_id.trim() : ''
      return sid ? sid.toLowerCase() : undefined
    } catch {
      // 不是 JSON，按字符串格式继续认
    }
  }
  const match = SESSION_UUID_RE.exec(raw)
  return match ? match[1].toLowerCase() : undefined
}

/** OpenAI Chat / Responses：Codex 等客户端用 prompt_cache_key 标识一段对话 */
export function openAiSessionHint(body: Record<string, unknown>): string | undefined {
  const key = typeof body.prompt_cache_key === 'string' ? body.prompt_cache_key.trim() : ''
  return key || undefined
}

/** 会话请求头，按优先级。x-client-request-id 这类每请求都变的不算 */
const SESSION_HEADERS = ['x-session-affinity', 'x-session-id', 'session_id', 'session-id', 'conversation_id', 'x-conversation-id']

function headerSessionHint(headers: IncomingHttpHeaders): string | undefined {
  for (const name of SESSION_HEADERS) {
    const value = headers[name]
    const text = (Array.isArray(value) ? value[0] : value)?.trim()
    if (text) return text.replace(/^session[_-]/i, '')
  }
  return undefined
}

/** 指纹兜底要用到的请求内容：系统提示与第一条 user 消息 */
interface SessionSeed {
  system: string
  firstUserText: string
  /** 第一条 user 消息里图片的数据（只用来算指纹） */
  firstUserImages: string[]
}

interface ProxySession {
  /** 会话键：只在本地用 */
  key: string
  source: ProxySessionSource
  /** 发给上游的 conversationId：同一会话固定不变，应用重启后也不变 */
  conversationId: string
  /** 由 conversationId 确定性派生，同一会话的请求体除内容外完全一致，便于复现与排查 */
  agentContinuationId: string
}

/** 任意字符串 → 形如 UUID 的 36 位 id（取 SHA-256 前 16 字节，按 v4 / RFC 4122 置位） */
function uuidFrom(seed: string): string {
  const digest = createHash('sha256').update(seed).digest()
  digest[6] = (digest[6] & 0x0f) | 0x40
  digest[8] = (digest[8] & 0x3f) | 0x80
  const hex = digest.subarray(0, 16).toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function fingerprint(seed: SessionSeed): string {
  const hash = createHash('sha256')
  hash.update('kml.session.v1\0')
  hash.update(dropBillingHeader(seed.system))
  hash.update('\0\x01')
  hash.update(seed.firstUserText)
  for (const image of seed.firstUserImages) {
    hash.update('\0')
    hash.update(image)
  }
  return hash.digest('hex')
}

/**
 * 解析一次请求所属的会话：客户端标识 → 请求头 → 内容指纹。
 * 客户端给的本来就是 UUID 时直接当 conversationId 用，与官方 IDE 一样同一会话复用同一个 id。
 */
export function resolveSession(hint: string | undefined, headers: IncomingHttpHeaders, seed: SessionSeed): ProxySession {
  let key: string
  let source: ProxySessionSource
  let raw = hint
  if (raw) {
    key = `c:${raw}`
    source = 'client'
  } else if ((raw = headerSessionHint(headers))) {
    key = `h:${raw}`
    source = 'header'
  } else {
    key = `f:${fingerprint(seed)}`
    source = 'fingerprint'
  }
  const conversationId = raw && UUID_RE.test(raw) ? raw.toLowerCase() : uuidFrom(`conversation:${key}`)
  return { key, source, conversationId, agentContinuationId: uuidFrom(`agent-continuation:${conversationId}`) }
}

// ============ 会话粘连 ============

/** 与 kiro.rs 默认值一致：一小时内的对话固定在同一账号 */
const AFFINITY_TTL_MS = 60 * 60 * 1000
/** 容量上限：超出时先清过期，再淘汰最早到期的 */
const AFFINITY_CAPACITY = 8192

interface Binding {
  memberId: string
  expiresAt: number
}

const bindings = new Map<string, Binding>()
/** 每个账号当前绑着多少个会话；新会话优先分给绑得最少的账号，避免并发的几段对话扎堆在同一个号上 */
const boundCounts = new Map<string, number>()

function adjustCount(memberId: string, delta: number): void {
  const next = (boundCounts.get(memberId) ?? 0) + delta
  if (next > 0) boundCounts.set(memberId, next)
  else boundCounts.delete(memberId)
}

function removeBinding(sessionKey: string): void {
  const binding = bindings.get(sessionKey)
  if (!binding) return
  bindings.delete(sessionKey)
  adjustCount(binding.memberId, -1)
}

function sweepExpired(now: number): void {
  for (const [key, binding] of bindings) {
    if (binding.expiresAt <= now) removeBinding(key)
  }
}

/** 会话当前绑定的账号；过期视为没有并顺手清掉。只读不续期，续期在成功后的 bindSession */
function boundMember(sessionKey: string): string | undefined {
  const binding = bindings.get(sessionKey)
  if (!binding) return undefined
  if (binding.expiresAt <= Date.now()) {
    removeBinding(sessionKey)
    return undefined
  }
  return binding.memberId
}

/** 记下「这个账号成功服务了这个会话」，写入或续期 */
export function bindSession(sessionKey: string, memberId: string): void {
  const now = Date.now()
  const existing = bindings.get(sessionKey)
  if (existing) {
    if (existing.memberId !== memberId) {
      adjustCount(existing.memberId, -1)
      adjustCount(memberId, 1)
      existing.memberId = memberId
    }
    existing.expiresAt = now + AFFINITY_TTL_MS
    return
  }
  if (bindings.size >= AFFINITY_CAPACITY) sweepExpired(now)
  if (bindings.size >= AFFINITY_CAPACITY) {
    let victim = ''
    let earliest = Infinity
    for (const [key, binding] of bindings) {
      if (binding.expiresAt < earliest) {
        earliest = binding.expiresAt
        victim = key
      }
    }
    if (victim) removeBinding(victim)
  }
  bindings.set(sessionKey, { memberId, expiresAt: now + AFFINITY_TTL_MS })
  adjustCount(memberId, 1)
}

/** 绑定的账号确定用不了（额度耗尽、被封、凭证失效）时解绑，下次成功后再绑到别的号 */
export function unbindSession(sessionKey: string): void {
  removeBinding(sessionKey)
}

/** 账号当前绑着的会话数（只数未过期的；过期条目在查询与扩容时清理，计数可能略偏高，只用于排序） */
function boundCount(memberId: string): number {
  return boundCounts.get(memberId) ?? 0
}

/**
 * 按会话粘连排出尝试顺序：
 *  - 绑定的账号还在池子里 → 放到最前（hit）；
 *  - 没绑定 → 在轮询顺序的基础上，按各账号已绑会话数从少到多稳定排序（new）；
 *  - 绑定的账号已不在池子里（被删、换了策略、被筛掉）→ 解绑后同上（rebound）。
 * members 传入时已按轮询游标旋转过，稳定排序保证会话数相同的账号之间仍然轮询。
 */
export function orderBySession<T extends { id: string }>(
  members: T[],
  sessionKey: string
): { ordered: T[]; outcome: ProxyStickyOutcome; boundId?: string } {
  const boundId = boundMember(sessionKey)
  if (boundId) {
    const index = members.findIndex((member) => member.id === boundId)
    if (index >= 0) {
      const ordered = [...members]
      ordered.unshift(...ordered.splice(index, 1))
      return { ordered, outcome: 'hit', boundId }
    }
    unbindSession(sessionKey)
  }
  const ordered = [...members].sort((a, b) => boundCount(a.id) - boundCount(b.id))
  return { ordered, outcome: boundId ? 'rebound' : 'new' }
}

/** 定期清理过期绑定：查询时只顺手清命中的那一条 */
setInterval(() => sweepExpired(Date.now()), 5 * 60 * 1000).unref()
