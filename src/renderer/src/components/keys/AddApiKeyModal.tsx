import { message, Modal, Form, Input } from 'antd'
import { useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './AddApiKeyModal.css'
import RegionSelect from '@/components/common/RegionSelect'
import { getKeysStore } from '@/stores/keys'
import { t } from '@/i18n'
import { DEFAULT_REGION } from '@shared/regions'

type Props = {
  initialKey?: string
  initialRegion?: string
  initialNote?: string

  /** 从别的弹窗里打开时要压在它上面 */
  zIndex?: number

  onClose: () => void
  onAdded?: () => void
}

export default observer(function AddApiKeyModal(props: Props) {
  const store = getKeysStore()
  const key = useCell(props.initialKey ?? '')
  const note = useCell(props.initialNote ?? '')
  // 没指定区域时预填上次用过的区域，连续添加同区域的 Key 不用反复选
  const region = useCell(props.initialRegion || store.data.region || DEFAULT_REGION)
  const adding = useCell(false)
  async function submit(): Promise<void> {
    adding.value = true
    try {
      const rawKey = key.value.trim()
      const error = await store.add(rawKey, note.value, region.value)
      if (error) return void message.error(error)
      const added = store.data.keys.find((entry) => entry.key === rawKey)
      const verifyError = added ? await store.sync(added.id, true) : null
      if (verifyError)
        message.warning(
          t('keysUi.addVerifyFailed', {
            error: verifyError
          })
        )
      else message.success(t('keysUi.addSuccess'))
      props.onAdded?.()
      props.onClose()
    } finally {
      adding.value = false
    }
  }
  return (
    <Modal
      className="add-api-key-modal"
      open
      title={t('keysUi.addTitle')}
      centered
      zIndex={props.zIndex}
      confirmLoading={adding.value}
      onOk={() => submit()}
      onCancel={() => {
        props.onClose()
      }}
    >
      <Form layout="vertical">
        <Form.Item label="API Key" required>
          <Input
            value={key.value}
            placeholder="ksk_..."
            allowClear
            className="key-input"
            onChange={(event) => {
              key.value = event.target.value
            }}
          />
        </Form.Item>
        <Form.Item label={t('keysUi.region')} required>
          <RegionSelect
            value={region.value}
            onValueChange={(event) => {
              region.value = event
            }}
          />
          <div className="field-hint muted">{t('keysUi.addRegionHint')}</div>
        </Form.Item>
        <Form.Item label={t('common.note')}>
          <Input
            value={note.value}
            placeholder={t('keysUi.addNotePlaceholder')}
            onPressEnter={submit}
            onChange={(event) => {
              note.value = event.target.value
            }}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
})
