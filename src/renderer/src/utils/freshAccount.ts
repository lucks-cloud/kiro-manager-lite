/**
 * 取一份 token 还没过期的账号副本。
 *
 * 门户接口（订阅等）靠 cookie 里的 AccessToken 认身份，过期就是
 * 401 UnauthorizedException: Authentication required or access denied。
 * 非 IDE 当前登录的账号缓存里那份基本都过期了（IDE 只续自己在用的那个），所以按需续一次；
 * 留 1 分钟余量，避免请求发出途中过期。onRefreshing 在真正续期的前后各调一次，用于切换加载文案。
 */
import { getAccountsStore } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'
import { activeCloudMode } from '@shared/cloud'
import type { Account } from '@shared/types'

/**
 * 云端为直连时，获取模型、对话等请求的令牌失效由服务端刷新并回传新令牌，
 * 本机不必（也可能无法）先行刷新。门户、订阅、生成 API Key 等其他用途不适用。
 */
export function serverRenewsTokens(): boolean {
  const { cloudEnabled, cloudUrl, cloudCustomModes } = getSettingsStore().settings
  return cloudEnabled && activeCloudMode(cloudUrl, cloudCustomModes) === 'direct'
}

export async function freshAccount(
  account: Account,
  onRefreshing?: (refreshing: boolean) => void,
  options: { upstream?: boolean } = {}
): Promise<Account> {
  const store = getAccountsStore()
  const current = store.get(account.id) ?? account
  if (current.credentials.accessToken && (current.credentials.expiresAt ?? 0) - Date.now() > 60_000) {
    return current
  }
  if (options.upstream && current.credentials.refreshToken && serverRenewsTokens()) return current
  onRefreshing?.(true)
  try {
    const res = await store.refreshToken(account.id)
    if (!res.ok) throw new Error(t('app.refreshTokenFailed', { error: String(res.error) }))
    return store.get(account.id) ?? current
  } finally {
    onRefreshing?.(false)
  }
}
