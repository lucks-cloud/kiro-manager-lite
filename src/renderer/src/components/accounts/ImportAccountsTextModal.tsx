import { message, Modal, Input, Tag, Button } from 'antd'
import { useCell, useSnapshot, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './ImportAccountsTextModal.css'
import { CodeOutlined, ImportOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import AccountImportProgress from './AccountImportProgress'
import { parseImportContent, type ParsedImport } from '@/utils/transfer'
import { t } from '@/i18n'
import { DEFAULT_SETTINGS } from '@shared/types'

type Props = {
  open: boolean

  onOpenChange: (value: boolean) => void
}

export default observer(function ImportAccountsTextModal(props: Props) {
  const settingsStore = getSettingsStore()
  const text = useCell('')
  const importing = useCell(false)
  const batches = useSnapshot<ParsedImport[]>([])

  /**
   * 解析结果只算一次：预览与提交共用同一个 computed 缓存。
   * 粘贴几千行时，每次按键重新全量解析两遍的开销很可观。
   */
  const parsed = useDerived(() => (text.value.trim() ? parseImportContent(text.value) : null))
  const preview = useDerived(() => {
    const data = parsed.value
    if (!data) return null
    if (data.fullData) {
      return {
        full: true,
        kind: t('accountIo.kindFullBackup'),
        count: data.fullData.accounts?.length ?? 0
      }
    }
    return {
      full: false,
      kind: t('accountIo.kindCredentialItems'),
      count: data.items.length
    }
  })
  const importConcurrency = useDerived(
    () => settingsStore.settings.importConcurrency || DEFAULT_SETTINGS.importConcurrency
  )
  useChange(props.open, (open) => {
    if (open) {
      text.value = ''
      batches.value = []
    }
  })
  function close(): void {
    if (!importing.value) props.onOpenChange(false)
  }
  function submit(): void {
    if (importing.value || batches.value.length) return
    if (!parsed.value) return void message.warning(t('accountIo.pasteFirst'))
    if (!preview.value?.count) return void message.warning(t('accountIo.noValidCredentials'))
    batches.value = [parsed.value]
    importing.value = true
  }
  return (
    <Modal
      className="import-accounts-text-modal"
      open={props.open}
      width={batches.value.length ? 820 : 700}
      centered
      footer={null}
      closable={!importing.value}
      keyboard={!importing.value}
      title={
        <span className="modal-title">
          <CodeOutlined /> {t('accountIo.importTextTitle')}
        </span>
      }
      mask={{ closable: !importing.value }}
      onCancel={() => close()}
    >
      {batches.value.length ? (
        <AccountImportProgress
          running={importing.value}
          batches={batches.value}
          onClose={() => close()}
          onRunningChange={(event) => {
            importing.value = event
          }}
        />
      ) : (
        <>
          <Input.TextArea
            value={text.value}
            rows={12}
            placeholder={t('accountIo.textPlaceholder')}
            onChange={(event) => {
              text.value = event.target.value
            }}
          />
          {preview.value ? (
            <div style={{ marginTop: '10px' }}>
              <Tag color="blue">
                {t('accountIo.detectedAs', {
                  kind: preview.value.kind
                })}
              </Tag>
              <span className="muted">
                {t('accountIo.itemCount', {
                  count: preview.value.count
                })}
              </span>
              {!preview.value.full ? (
                <span className="muted">
                  {t('accountIo.textCredentialHint', {
                    concurrency: importConcurrency.value
                  })}
                </span>
              ) : null}
            </div>
          ) : null}
          <div className="footer-bar">
            <Button onClick={() => close()}>{t('common.close')}</Button>
            <Button type="primary" disabled={!parsed.value} icon={<ImportOutlined />} onClick={() => submit()}>
              {t('accountIo.startImport')}
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
})
