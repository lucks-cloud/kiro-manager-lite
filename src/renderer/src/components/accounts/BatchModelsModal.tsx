import { Tag } from 'antd'
import { observer } from 'mobx-react-lite'
import './BatchModelsModal.css'
/** 账号模型获取适配器，向 BatchModelsModalBase 提供请求、行标题和导出字段。 */
import BatchModelsModalBase, { type BatchModelsField } from '@/components/common/BatchModelsModalBase'
import ExportAccountsModal from '@/components/accounts/ExportAccountsModal'
import { getAccountsStore } from '@/stores/accounts'
import { displayEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { subscriptionLabel } from '@/utils/format'
import { freshAccount } from '@/utils/freshAccount'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'
import type { Account, IpcResult, KiroModelInfo } from '@shared/types'

/** accounts 由调用方按界面顺序传入 */

type Props = {
  accounts: Account[]

  onClose: () => void
}

/** 邮箱写完整值，不做隐私打码：导出的清单是给人核对用的；其后是模型数量、模型列表 */
const EXPORT_FIELDS: BatchModelsField<Account>[] = [
  {
    key: 'email',
    get label() {
      return t('common.email')
    },
    text: (row) => row.item.email,
    get column() {
      return {
        title: t('common.email'),
        width: 36
      }
    },
    cell: (row) => row.item.email
  }
]

export default observer(function BatchModelsModal(props: Props) {
  const { maskAccount } = getPrivacy()
  const accountsStore = getAccountsStore()
  async function fetchModels(row: Account): Promise<IpcResult<KiroModelInfo[]>> {
    // 非 IDE 当前登录的账号 Token 多半已过期，按需续一次再拉
    const account = await freshAccount(row, undefined, {
      upstream: true
    })
    return accountsStore.listModels(account)
  }

  /**
   * 只交还仍然存在的账号：导出弹窗的规则是「勾选为空就导出全部」，
   * 万一这批账号在获取期间被删光，传空数组会变成把整个账号库导出去。
   */
  function filterAlive(ids: string[]): string[] {
    return ids.filter((id) => accountsStore.get(id))
  }
  function email(account: Account): string {
    return displayEmail(account.email, maskAccount('email'))
  }

  return (
    <BatchModelsModalBase
      items={props.accounts}
      noun={t('accountTasks.nounAccount')}
      alert={t('accountTasks.modelsAlert')}
      emptyText={t('accountTasks.modelsEmpty')}
      exportLabel={t('accountTasks.modelsExportLabel')}
      goneText={t('accountTasks.modelsGone')}
      messageKey="batch-models-abort"
      filePrefix="models-"
      fields={EXPORT_FIELDS}
      fetchModels={fetchModels}
      filterAlive={filterAlive}
      head={({ item }) => (
        <>
          <span
            title={t('accountTasks.clickToCopyEmail')}
            className="row-email account-model-email"
            onClick={() => {
              copyText(item.email, t('accountTasks.emailCopied'))
            }}
          >
            {email(item)}
          </span>
          <Tag variant="filled" className="kal-batch-tier-tag">
            {subscriptionLabel(item.subscription)}
          </Tag>
        </>
      )}
      renderExport={({ ids, open, update }) => (
        <ExportAccountsModal open={open} selectedIds={ids} onOpenChange={update} />
      )}
      onClose={() => {
        props.onClose()
      }}
    />
  )
})
