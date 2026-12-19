import { observer } from 'mobx-react-lite'
import { getKeysStore } from '@/stores/keys'
import ChatTestModal from '@/components/common/ChatTestModal'
import { compactKey } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { t } from '@/i18n'
import type { KeyEntry } from '@shared/types'

type Props = { keyEntry: KeyEntry | null; onClose: () => void }

export default observer(function ApiKeyTestModal({ keyEntry, onClose }: Props) {
  if (!keyEntry) return null
  const { id, key } = keyEntry
  const keysStore = getKeysStore()
  const { maskKey } = getPrivacy()
  return (
    <ChatTestModal
      key={id}
      scope="keysUi"
      current={t('keysUi.testCurrentKey', { key: compactKey(key, maskKey('apiKey')) })}
      requestPrefix={`key-${id}`}
      load={async (useRecent) => {
        const response = await keysStore.listModels(id, useRecent)
        if (!response.data?.length) throw new Error(response.error || t('keysUi.testNoModels'))
        return response.data
      }}
      send={(requestId, input) => window.api.keyChatTest(requestId, { ...input, keyId: id })}
      onResult={(error) => keysStore.applyChatResult(id, error)}
      onClose={onClose}
    />
  )
})
