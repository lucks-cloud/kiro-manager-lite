/**
 * 账号生成 API Key 时单个弹窗与批量弹窗共用的两件事：默认密钥名、凭证回写。
 */
import { getAccountsStore } from '@/stores/accounts'
import { renewCredentials } from '@/utils/credentials'
import type { Account, CreateApiKeyResult } from '@shared/types'

/**
 * 名称留空时按时间戳生成一个 8 位随机名（字母数字）。
 * 以毫秒时间戳的 base36 打底，天然递增、不易撞名；不足 8 位时用随机字符补齐。
 */
export function randomKeyName(): string {
  let s = Date.now().toString(36)
  while (s.length < 8) s += Math.random().toString(36).slice(2)
  return s.slice(-8)
}

// 只写回已验证的企业 ARN 和续期结果。生成出的完整 Key 不放入账号资料。
export function applyControlResult(
  source: Account,
  { refreshed, profileArn }: Pick<CreateApiKeyResult, 'refreshed' | 'profileArn'>
): void {
  const store = getAccountsStore()
  const latest = store.get(source.id)
  if (!latest || latest.idp !== source.idp || latest.credentials.region !== source.credentials.region ||
      latest.credentials.accessToken !== source.credentials.accessToken) return
  const previous = source.profileArn || source.credentials.profileArn
  const changed = latest.idp === 'Enterprise' && profileArn && previous !== profileArn &&
    (latest.profileArn || latest.credentials.profileArn) === previous
  if (!refreshed && !changed) return
  const credentials = refreshed ? renewCredentials(latest.credentials, refreshed) : latest.credentials
  store.updateAccount(source.id, changed
    ? { profileArn, credentials: { ...credentials, profileArn } }
    : { credentials })
}
