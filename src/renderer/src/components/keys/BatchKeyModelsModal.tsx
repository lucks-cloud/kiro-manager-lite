import { Tag } from 'antd'
import { useState } from 'react'
import { observer } from 'mobx-react-lite'
import './BatchKeyModelsModal.css'
/** API Key 模型获取适配器，向 BatchModelsModalBase 提供请求、行标题和导出字段。 */
import BatchModelsModalBase, { type BatchModelsField } from '@/components/common/BatchModelsModalBase'
import ExportApiKeysModal from '@/components/keys/ExportApiKeysModal'
import { getKeysStore } from '@/stores/keys'
import { getPrivacy } from '@/utils/privacy'
import { displayEmail, displayKey } from '@/utils/display'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'
import type { IpcResult, KeyEntry, KiroModelInfo } from '@shared/types'

/** keys 由调用方按界面顺序传入 */

type Props = {
  keys: readonly KeyEntry[]

  onClose: () => void
}

/** Key 与邮箱都写完整值，不做隐私打码：导出的清单是给人核对用的；其后是模型数量、模型列表 */
const EXPORT_FIELDS: BatchModelsField<KeyEntry>[] = [
  {
    key: 'key',
    label: 'API Key',
    text: (row) => row.item.key,
    column: {
      title: 'API Key',
      width: 48
    },
    cell: (row) => row.item.key
  },
  {
    key: 'email',
    get label() {
      return t('common.email')
    },
    text: (row) => row.item.email || '',
    column: {
      get title() {
        return t('common.email')
      },
      width: 30
    },
    cell: (row) => row.item.email || null
  }
]

export default observer(function BatchKeyModelsModal(props: Props) {
  const store = getKeysStore()
  const [updates] = useState(() => store.keyUpdates(props.keys.length))
  const { maskKey } = getPrivacy()

  /** 按 id 在主进程取 Key，明文不经渲染进程来回传 */
  function fetchModels(entry: KeyEntry): Promise<IpcResult<KiroModelInfo[]>> {
    return store.listModelDetails(entry.id, updates)
  }

  /**
   * 只交还仍然存在的 Key：导出弹窗的规则是「勾选为空就导出全部」，
   * 万一这批 Key 在获取期间被删光，传空数组会变成把整个 Key 库导出去。
   */
  function filterAlive(ids: string[]): string[] {
    const alive = new Set(store.data.keys.map((item) => item.id))
    return ids.filter((id) => alive.has(id))
  }
  const keyText = (entry: KeyEntry): string => displayKey(entry.key, maskKey('apiKey'))
  const emailText = (entry: KeyEntry): string => (entry.email ? displayEmail(entry.email, maskKey('email')) : '-')

  return (
    <BatchModelsModalBase
      items={props.keys}
      noun="Key"
      alert={t('keysUi.modelsAlert')}
      emptyText={t('keysUi.modelsEmpty')}
      exportLabel={t('common.export')}
      goneText={t('keysUi.modelsGone')}
      messageKey="batch-key-models-abort"
      filePrefix="key-models-"
      fields={EXPORT_FIELDS}
      fetchModels={fetchModels}
      flushUpdates={updates.flush}
      filterAlive={filterAlive}
      head={({ item }) => (
        <>
          <span
            title={t('keysUi.copyFullKeyTip')}
            className="row-key key-model-key mono"
            onClick={() => {
              copyText(item.key, t('keysUi.keyCopied'))
            }}
          >
            {keyText(item)}
          </span>
          <span className="row-email key-model-email muted">{emailText(item)}</span>
          {item.subscription ? (
            <Tag variant="filled" className="kal-batch-tier-tag">
              {item.subscription}
            </Tag>
          ) : null}
        </>
      )}
      renderExport={({ ids, open, update }) => (
        <ExportApiKeysModal open={open} selectedIds={ids} onOpenChange={update} />
      )}
      onClose={props.onClose}
    />
  )
})
