import { observer } from 'mobx-react-lite'
import { useCell } from '@/state/hooks'
import { getAccountsStore } from '@/stores/accounts'
import ChatTestModal from '@/components/common/ChatTestModal'
import { displayEmail } from '@/utils/display'
import { toCascaderModel } from '@/utils/models'
import { serverRenewsTokens } from '@/utils/freshAccount'
import { getPrivacy } from '@/utils/privacy'
import { t } from '@/i18n'
import type { Account } from '@shared/types'

type Props = { account: Account | null; onClose: () => void }

export default observer(function AccountTestModal({ account, onClose }: Props) {
  const renewing = useCell('')
  if (!account) return null
  const { maskAccount } = getPrivacy()
  const accountsStore = getAccountsStore()

  async function ensureAccessToken(accountId: string): Promise<string> {
    const current = accountsStore.get(accountId)
    const token = current?.credentials.accessToken
    const expiresAt = current?.credentials.expiresAt ?? 0
    // 留 1 分钟余量，避免请求发出途中过期
    if (token && expiresAt - Date.now() > 60_000) return token
    // 直连：令牌失效由服务端刷新并回传，本机不先行刷新。
    if (token && current?.credentials.refreshToken && serverRenewsTokens()) return token
    renewing.value = accountId
    try {
      const res = await accountsStore.refreshToken(accountId)
      if (!res.ok)
        throw new Error(
          t('accountTasks.refreshKeyFailed', {
            error: res.error
          })
        )
      const fresh = accountsStore.get(accountId)?.credentials.accessToken
      if (!fresh) throw new Error(t('accountTasks.testNoTokenAfterRefresh'))
      return fresh
    } finally {
      if (renewing.value === accountId) renewing.value = ''
    }
  }

  return (
    <ChatTestModal
      key={account.id}
      scope="accountTasks"
      current={t('accountTasks.testCurrentAccount', { account: displayEmail(account.email, maskAccount('email')) })}
      requestPrefix={account.id}
      refreshingToken={renewing.value === account.id}
      load={async (_, active) => {
        await ensureAccessToken(account.id)
        if (!active()) return []
        const response = await accountsStore.listModels(account)
        if (!response.success || !response.data?.length) {
          throw new Error(response.error || t('accountTasks.testNoModels'))
        }
        return response.data.map(toCascaderModel)
      }}
      send={async (id, input, cancelled) => {
        const accessToken = await ensureAccessToken(account.id)
        if (cancelled()) return { success: false, error: t('accountTasks.testCancelled') }
        // 获取模型可能更新企业账号的 profileArn。
        const current = accountsStore.get(account.id) ?? account
        return window.api.chatTest(id, {
          ...input,
          accountId: account.id,
          accessToken,
          profileArn: current.profileArn || current.credentials.profileArn,
          region: current.credentials.region,
          idp: current.idp,
          authMethod: current.credentials.authMethod
        })
      }}
      onClose={onClose}
    />
  )
})
