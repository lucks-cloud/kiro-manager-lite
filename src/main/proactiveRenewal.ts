// 仅为 IDE 当前激活账号安排一个续期定时器，提前 LEAD_MS 刷新以减少与 IDE 并发续期的冲突。
// 成功写入后依据 expiresAt 重新调度。切号、关闭功能、登出或写入失败时停止。
import type { BrowserWindow } from 'electron'
import type { Account } from '../shared/types'
import { isTrashed } from '../shared/itemGroups'
import { refreshAccountToken, syncCredentialsToIde } from './accountService'
import { onDirectRenewal, type DirectRenewal } from './directRenewal'
import { getSettings, setAccountData, viewAccountData } from './store'
import { sendToRenderer } from './utils'

/** token 剩余多久时触发续期，15 分钟 > Kiro IDE 的 ~10 分钟阈值，确保抢先 */
const LEAD_MS = 15 * 60 * 1000

// 旧的续期请求完成后，不能覆盖新的计划或注销操作。
let scheduleRevision = 0
let timer: NodeJS.Timeout | null = null
let getWindow: () => BrowserWindow | null = () => null

export function initProactiveRenewal(windowGetter: () => BrowserWindow | null): void {
  getWindow = windowGetter
  onDirectRenewal(applyDirectRenewal)
}

/**
 * 直连服务端代为刷新后回传的新凭证，与本地刷新同样处理：
 * 同步 Kiro IDE、落盘、通知渲染进程，IDE 激活账号继续安排主动续期。
 * 同一账号的多个请求可能同时由服务端刷新，各自拿到的访问令牌都有效，
 * 只保留有效期最晚的一份，避免较早签发的令牌覆盖较新的，使过期时间倒退。
 */
async function applyDirectRenewal(account: Account, previousRefreshToken: string, renewal: DirectRenewal): Promise<void> {
  const expiresAt = Date.now() + renewal.expiresIn * 1000
  // 期间账号被删除、刷新令牌已由其他途径更新，或本地已有更晚到期的令牌，都不覆盖。
  const outdated = (latest: Account): boolean =>
    latest.credentials?.refreshToken !== previousRefreshToken ||
    (!!latest.credentials.accessToken && (latest.credentials.expiresAt ?? 0) >= expiresAt)
  const current = viewAccountData().accounts.find((a) => a.id === account.id)
  if (!current || outdated(current)) return
  const { syncedToIde } = await syncCredentialsToIde(current, renewal, previousRefreshToken)
  const data = viewAccountData()
  const index = data.accounts.findIndex((a) => a.id === account.id)
  const latest = data.accounts[index]
  if (!latest || outdated(latest)) return
  const accounts = data.accounts.slice()
  accounts[index] = {
    ...latest,
    credentials: { ...latest.credentials, accessToken: renewal.accessToken, refreshToken: renewal.refreshToken, expiresAt },
    isActive: syncedToIde ? latest.isActive : false,
    status: 'active',
    lastError: undefined
  }
  await setAccountData({ ...data, accounts })
  sendToRenderer(getWindow(), 'proactive-renewal:done', {
    accountId: account.id,
    accessToken: renewal.accessToken,
    refreshToken: renewal.refreshToken,
    expiresIn: renewal.expiresIn,
    syncedToIde
  })
  if (syncedToIde) scheduleProactiveRenewal(account.id, expiresAt)
  console.log(`[DirectRenewal] Saved credentials renewed by the direct backend for ${latest.email || account.id}`)
}

export function clearProactiveRenewal(reason?: string): void {
  scheduleRevision++
  if (timer) {
    clearTimeout(timer)
    timer = null
    if (reason) console.log(`[ProactiveRenewal] Timer cleared: ${reason}`)
  }
}

/**
 * 在 token 剩余 LEAD_MS 时触发续期。
 * 调用方需传入准确的 expiresAtMs（来自 OIDC 真实 expiresIn 或账号 credentials.expiresAt）。
 */
export function scheduleProactiveRenewal(accountId: string, expiresAtMs: number): void {
  clearProactiveRenewal()
  if (!getSettings().proactiveRenewalEnabled) return
  if (!accountId || !expiresAtMs) return

  // 已进入续期窗口（含已过期）时立刻续期
  const delay = Math.max(expiresAtMs - Date.now() - LEAD_MS, 0)
  console.log(
    `[ProactiveRenewal] Scheduled in ${Math.round(delay / 1000)}s for account ${accountId} ` +
      `(token expiresAt ${new Date(expiresAtMs).toISOString()})`
  )
  timer = setTimeout(() => {
    timer = null
    void runProactiveRenewal(accountId)
  }, delay)
}

/** 启动时或开启功能时，按当前激活账号自动调度 */
export function scheduleForActiveAccount(): void {
  clearProactiveRenewal()
  const settings = getSettings()
  if (!settings.proactiveRenewalEnabled) return
  const data = viewAccountData()
  const activeId = data.activeAccountId
  if (!activeId) {
    console.log('[ProactiveRenewal] No active account recorded, will schedule after next switch')
    return
  }
  const account = data.accounts.find((a) => a.id === activeId)
  if (!settings.autoRefreshTrashedAccountKey && account && isTrashed(account)) return
  /*
   * credentials 也要可选链：只带邮箱与 refreshToken 导入的账号（最短可回导格式）
   * 这一层可能就是空的，少了问号这里会抛 TypeError。
   * 它跑在 app ready 的启动链里，一抛后面的自动备份与托盘初始化就全被跳过了。
   */
  const expiresAt = account?.credentials?.expiresAt
  if (typeof expiresAt === 'number' && expiresAt > 0) {
    scheduleProactiveRenewal(activeId, expiresAt)
  } else {
    console.log('[ProactiveRenewal] Active account has no valid expiresAt, skip until next refresh')
  }
}

async function runProactiveRenewal(accountId: string): Promise<void> {
  const settings = getSettings()
  if (!settings.proactiveRenewalEnabled) return

  const revision = scheduleRevision
  const account = viewAccountData().accounts.find((a) => a.id === accountId)
  // 定时器可能先于回收站操作创建，发请求前以最新记录为准。
  if (!account || (!settings.autoRefreshTrashedAccountKey && isTrashed(account))) {
    console.log(`[ProactiveRenewal] Account ${accountId} removed or trashed, stop`)
    return
  }
  if (!account.credentials?.refreshToken) {
    console.log(`[ProactiveRenewal] Account ${accountId} has no refreshToken, stop`)
    return
  }

  console.log(`[ProactiveRenewal] Renewing token for IDE active account ${account.email || accountId}...`)

  let result
  try {
    result = await refreshAccountToken(account)
  } catch (e) {
    console.warn('[ProactiveRenewal] refresh threw, stop scheduling; IDE will fall back:', e)
    return
  }

  const newExpiresAt = Date.now() + result.expiresIn * 1000

  /*
   * 刷新一旦成功，服务端就已经轮换掉旧 refreshToken，所以无论有没有同步进 IDE，
   * 新凭证都必须先落盘并下发给渲染进程。不能在「未同步 IDE」时直接 return：
   * 那样新凭证会被丢掉，内存与磁盘留着的旧值已经作废，下一次刷新必然
   * invalid_grant / Bad credentials。
   *
   * isActive 一并据实修正：同步失败就说明它已不是 IDE 当前激活账号，
   * 交回给渲染进程的自动刷新覆盖，避免出现「主动续期已停、自动刷新又排除它」
   * 两头都不管的空档。
   */
  // Other edits can land during the request. Never write an old snapshot
  // over a deletion, another refresh, the current selection or a new note.
  const data = viewAccountData()
  const index = data.accounts.findIndex((a) => a.id === accountId)
  const latest = data.accounts[index]
  if (!latest || latest.credentials?.refreshToken !== account.credentials.refreshToken) return
  const accounts = data.accounts.slice()
  accounts[index] = {
    ...latest,
    credentials: {
      ...latest.credentials,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresAt: newExpiresAt
    },
    isActive: result.syncedToIde ? latest.isActive : false,
    status: 'active',
    lastError: undefined
  }
  try {
    await setAccountData({ ...data, accounts })
  } catch (e) {
    console.warn('[ProactiveRenewal] Failed to persist renewed credentials:', e)
  }

  // 通知渲染进程同步内存 store，UI 立即刷新
  sendToRenderer(getWindow(), 'proactive-renewal:done', {
    accountId,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresIn: result.expiresIn,
    syncedToIde: result.syncedToIde
  })

  // 未能写入 IDE：该账号已不是 IDE 当前激活账号，停止续期，交给 IDE 自身兜底
  if (!result.syncedToIde) {
    console.log(
      `[ProactiveRenewal] Skipped disk sync (${result.syncSkipReason || 'not active'}), stop scheduling`
    )
    return
  }

  console.log(
    `[ProactiveRenewal] Renewed OK for ${account.email || accountId}, ` +
      `next in ${Math.round((result.expiresIn - LEAD_MS / 1000) / 60)}min`
  )

  if (revision === scheduleRevision) scheduleProactiveRenewal(accountId, newExpiresAt)
}
