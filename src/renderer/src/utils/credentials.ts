// 账号凭证的公用小工具
import type { AccountCredentials } from '@shared/types'

/** 刷新 / 切号 / 续期接口带回的新凭证，expiresIn 单位为秒 */
interface RenewedToken {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

/** 合并新凭证并按刷新时间计算到期时刻，保留其余字段。 */
export function renewCredentials(
  credentials: AccountCredentials,
  renewed: RenewedToken
): AccountCredentials {
  return {
    ...credentials,
    accessToken: renewed.accessToken,
    refreshToken: renewed.refreshToken,
    expiresAt: Date.now() + renewed.expiresIn * 1000
  }
}
