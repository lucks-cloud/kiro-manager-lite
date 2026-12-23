import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { displayEmail, displayKey } from '@/utils/display'
import { freshAccount } from '@/utils/freshAccount'
import { getPrivacy } from '@/utils/privacy'
import type { Account, KeyEntry, KiroModelInfo } from '@shared/types'
import ModelListModal from './ModelListModal'

type Props = {
  target: Account | KeyEntry
  onClose: () => void
}

/** 首页和管理页共用模型查询、数量回填和标题打码规则。 */
export default observer(function CardModelsModal({ target, onClose }: Props) {
  const { maskAccount, maskKey } = getPrivacy()
  const isAccount = 'credentials' in target
  const subject = isAccount
    ? displayEmail(target.email, maskAccount('email'))
    : displayKey(target.key, maskKey('apiKey'))

  async function load(): Promise<KiroModelInfo[]> {
    const res = isAccount
      ? await getAccountsStore().listModels(await freshAccount(target, undefined, { upstream: true }))
      : await getKeysStore().listModelDetails(target.id)
    if (!res.success) throw new Error(res.error || t(isAccount ? 'accounts.listModelsFailed' : 'keys.listModelsQueryFailed'))
    return res.data ?? []
  }

  return <ModelListModal subject={subject} load={load} onClose={onClose} />
})
