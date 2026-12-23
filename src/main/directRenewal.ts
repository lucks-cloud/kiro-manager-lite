// 直连模式下由服务端代为刷新令牌。
//
// 获取模型、对话、测活等请求在账号会话作用域里发出时，经直连隧道的请求会附带该账号的
// 刷新凭据。服务端遇到上游因令牌失效拒绝，就刷新一次并重发，再把新令牌经响应头回传。
// 这里负责：附带凭据、让同一会话的后续请求改用新令牌、把新令牌交给落盘处理。
// 只在直连隧道内使用：中继模式下请求头会原样到达 Kiro，绝不能附带。
import { AsyncLocalStorage } from 'node:async_hooks'
import type { Account } from '../shared/types'
import { kiroUserAgent } from './kiroEndpoints'

export const DIRECT_REFRESH_HEADER = 'x-kiro-direct-refresh'
export const DIRECT_RENEWED_HEADER = 'x-kiro-direct-renewed'

export interface DirectRenewal {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

type RenewalHandler = (account: Account, previousRefreshToken: string, renewal: DirectRenewal) => Promise<void>

interface Session {
  account: Account
  accessToken: string
  refreshToken: string
  /** 本会话里出现过的访问令牌：只替换属于该账号的 Authorization，不碰其他请求。 */
  known: Set<string>
  /** 新凭据尚未入库：服务端回传的新令牌只记在会话里，由调用方写回，不走落盘处理。 */
  detached?: boolean
  renewal?: DirectRenewal & { expiresAt: number }
}

const scope = new AsyncLocalStorage<Session>()
let handler: RenewalHandler | undefined

/** 主进程启动时注册落盘处理，避免网络层反向依赖存储与 IDE 同步模块。 */
export function onDirectRenewal(next: RenewalHandler): void {
  handler = next
}

type AccountSession = Session | undefined

/** 为一个账号建立会话。没有刷新令牌的账号不建立，相关请求按原样发送。 */
export function accountSession(account: Account | undefined): AccountSession {
  const refreshToken = account?.credentials?.refreshToken
  if (!account || !refreshToken) return undefined
  const accessToken = account.credentials.accessToken ?? ''
  return { account, accessToken, refreshToken, known: new Set(accessToken ? [accessToken] : []) }
}

/** 在已有会话里执行。多次调用共用同一会话，服务端刷新后的令牌在之后的步骤中继续生效。 */
export function inSession<T>(session: AccountSession, task: () => T): T {
  return session ? scope.run(session, task) : task()
}

/** 在账号会话里执行一次模型或对话操作。 */
export function withAccountSession<T>(account: Account | undefined, task: () => T): T {
  return inSession(accountSession(account), task)
}

/**
 * 刚验证、可能尚未入库的新凭据：同样附带刷新凭据，服务端可在令牌失效时代为刷新。
 * 新令牌不按账号 id 落盘（批量导入时账号还没写入存储），随结果返回由调用方写回，
 * 否则轮换后的 refreshToken 会丢失。
 */
export async function withNewCredentials<T>(
  credentials: Account['credentials'] | undefined,
  task: () => Promise<T>
): Promise<{ result?: T; error?: unknown; renewal?: DirectRenewal & { expiresAt: number } }> {
  const session = credentials?.refreshToken
    ? { ...accountSession({ id: '', credentials } as Account)!, detached: true }
    : undefined
  // 查询失败也要带回新令牌：刷新可能发生在后续分页或重试失败之前。
  try {
    return { result: await inSession(session, task), renewal: session?.renewal }
  } catch (error) {
    return { error, renewal: session?.renewal }
  }
}

function refreshPayload(session: Session): string {
  const { clientId, clientSecret, region, authMethod, provider } = session.account.credentials
  const social = authMethod === 'social' || (!authMethod && (provider === 'Github' || provider === 'Google'))
  return Buffer.from(JSON.stringify({
    refreshToken: session.refreshToken,
    ...(social ? { authMethod: 'social', userAgent: kiroUserAgent() } : { clientId, clientSecret, region, authMethod })
  })).toString('base64url')
}

/**
 * 为经直连隧道的请求补上刷新凭据，并把本账号的旧令牌换成会话里最新的令牌。
 * 不在会话里、或 Authorization 不属于本账号（如 API Key）时原样返回。
 */
export function directSessionHeaders(headers: Record<string, string> | undefined): Record<string, string> | undefined {
  const session = scope.getStore()
  if (!session || !headers) return headers
  const name = Object.keys(headers).find((key) => key.toLowerCase() === 'authorization')
  const token = name ? /^Bearer\s+(.*)$/i.exec(headers[name] ?? '')?.[1] : undefined
  if (!name || token === undefined || (token && !session.known.has(token))) return headers
  return {
    ...headers,
    [name]: `Bearer ${session.accessToken}`,
    [DIRECT_REFRESH_HEADER]: refreshPayload(session)
  }
}

function parseRenewal(value: string): DirectRenewal | undefined {
  try {
    const data = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Partial<DirectRenewal>
    const { accessToken, refreshToken, expiresIn } = data
    if (typeof accessToken === 'string' && accessToken && typeof refreshToken === 'string' && refreshToken &&
        typeof expiresIn === 'number' && expiresIn > 0) {
      return { accessToken, refreshToken, expiresIn }
    }
  } catch {
    return undefined
  }
  return undefined
}

/** 服务端回传新令牌：更新本会话，后续分页、重试使用新令牌，并交给落盘处理。 */
export function acceptDirectRenewal(value: string | null): void {
  const session = scope.getStore()
  const renewal = value ? parseRenewal(value) : undefined
  if (!session || !renewal) return
  const previous = session.refreshToken
  session.accessToken = renewal.accessToken
  session.refreshToken = renewal.refreshToken
  session.known.add(renewal.accessToken)
  if (session.detached) {
    session.renewal = { ...renewal, expiresAt: Date.now() + renewal.expiresIn * 1000 }
    return
  }
  void handler?.(session.account, previous, renewal).catch((error) =>
    console.warn('[DirectRenewal] Failed to persist renewed credentials:', error)
  )
}
