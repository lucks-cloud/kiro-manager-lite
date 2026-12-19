// 用量 / 积分刷新的跳过策略：主进程与渲染进程共用的单一真源
//
// 手动全量刷新、自动定时刷新分散在四个调用点（主进程 keyService、
// 渲染层 KeysView / AccountsView / accounts store），如果各写一遍判定，
// 迟早会漂移成「手动跳过了、自动还在刷」这类不一致。这里统一收口。
//
// 判定原则：只跳过「重试也不会变好」的确定性失败，临时故障一律继续刷。
// 详见 isPermanentFailure 的说明。
import { isPermanentFailure } from './errors'
import type { Account, KeyEntry } from './types'

/**
 * 自动刷新的排队顺序：从没查过的最先，其余按上次检查时间升序。
 * 被终止的一轮，刷过的条目 lastCheckedAt 变成当下，下一轮自动排到后面。
 */
export function oldestCheckedFirst<T extends { id: string; lastCheckedAt?: number }>(
  items: readonly T[]
): string[] {
  return [...items]
    .sort((a, b) => (a.lastCheckedAt ?? 0) - (b.lastCheckedAt ?? 0))
    .map((item) => item.id)
}

/** API Key 的异常原因：管理面同步错误与对话测活错误取并集 */
export function keyIssueOf(entry: Pick<KeyEntry, 'lastError' | 'lastChatError'>): string | undefined {
  return entry.lastError || entry.lastChatError
}

/**
 * 该 API Key 是否应跳过用量 / 积分刷新。
 *
 * 只跳确定性失败（凭证被拒、403、账号封禁），这些要换 Key 才能解决。
 * 从没查过的 Key 没有 issue，自然不会被跳过。
 */
function shouldSkipKeyUsageRefresh(
  entry: Pick<KeyEntry, 'lastError' | 'lastChatError'>
): boolean {
  const issue = keyIssueOf(entry)
  return !!issue && isPermanentFailure(issue)
}

/**
 * 该账号是否应跳过用量 / 积分刷新。
 *
 * banned 是服务端明确的封禁，expired 表示 refreshToken 已被拒，
 * 两者都要重新登录才能恢复。status 为 error 时再看错误内容：
 * 网络、限流、5xx 这类临时故障必须继续刷，否则一次抖动就永久停刷。
 */
function shouldSkipAccountUsageRefresh(
  account: Pick<Account, 'status' | 'lastError'>
): boolean {
  if (account.status === 'banned' || account.status === 'expired') return true
  return account.status === 'error' && isPermanentFailure(account.lastError || '')
}

// 额度耗尽时，密钥、账号用量与 API Key 用量分别按设置跳过刷新。额度重置后恢复。

/** 还没到额度重置时间（没有重置时间也算没到） */
function beforeReset(resetAt: number | undefined, now: number): boolean {
  return !(resetAt && Number.isFinite(resetAt) && now >= resetAt)
}

/**
 * 账号额度已用完、且还没到重置时间。
 *
 * 开了超额付费（overage）的账号用完基础额度后仍在按量计费使用，用量还会继续涨，不算用完。
 */
function isAccountUsageExhausted(
  account: Pick<Account, 'usage' | 'subscription'>,
  now = Date.now()
): boolean {
  const usage = account.usage
  if (!usage || !(usage.limit > 0) || usage.current < usage.limit) return false
  if (usage.resourceDetail?.overageEnabled) return false
  const parsed = usage.nextResetDate ? Date.parse(usage.nextResetDate) : NaN
  const resetAt = Number.isFinite(parsed) ? parsed : account.subscription?.expiresAt
  return beforeReset(resetAt, now)
}

/** API Key 额度已用完、且还没到重置时间 */
function isKeyUsageExhausted(
  entry: Pick<KeyEntry, 'usedCredits' | 'totalCredits' | 'nextResetAt'>,
  now = Date.now()
): boolean {
  const total = entry.totalCredits ?? 0
  if (!(total > 0) || (entry.usedCredits ?? 0) < total) return false
  return beforeReset(entry.nextResetAt, now)
}

/** 全量 / 自动刷新用量时跳过的原因：invalid 封禁或凭证失效，exhausted 额度已用完 */
type UsageSkipReason = 'invalid' | 'exhausted'

/** 账号刷新的两步：密钥（轮换 token）、积分余量（用量与订阅） */
interface AccountRefreshSteps {
  key: boolean
  usage: boolean
}

type ExhaustedCheckAccount = Pick<Account, 'usage' | 'subscription' | 'isActive'>

/** IDE 当前账号须保持密钥刷新，避免影响正在使用的会话。 */
export function skipsExhaustedKey(account: ExhaustedCheckAccount, skipKey: boolean, now = Date.now()): boolean {
  return skipKey && !account.isActive && isAccountUsageExhausted(account, now)
}

/** 全量与自动刷新按可用性和额度策略筛选密钥、积分步骤。凭证失效或封禁时跳过整个账号。 */
export function accountRefreshPlan(
  account: Pick<Account, 'status' | 'lastError'> & ExhaustedCheckAccount,
  want: AccountRefreshSteps,
  skip: AccountRefreshSteps,
  now = Date.now()
): AccountRefreshSteps & { reason: UsageSkipReason | null } {
  if (shouldSkipAccountUsageRefresh(account)) return { key: false, usage: false, reason: 'invalid' }
  const key = want.key && !skipsExhaustedKey(account, skip.key, now)
  const usage = want.usage && !(skip.usage && isAccountUsageExhausted(account, now))
  const dropped = (want.key && !key) || (want.usage && !usage)
  return { key, usage, reason: dropped ? 'exhausted' : null }
}

export function keyUsageSkipReason(
  entry: Pick<KeyEntry, 'lastError' | 'lastChatError' | 'usedCredits' | 'totalCredits' | 'nextResetAt'>,
  skipExhausted: boolean,
  now = Date.now()
): UsageSkipReason | null {
  if (shouldSkipKeyUsageRefresh(entry)) return 'invalid'
  if (skipExhausted && isKeyUsageExhausted(entry, now)) return 'exhausted'
  return null
}
