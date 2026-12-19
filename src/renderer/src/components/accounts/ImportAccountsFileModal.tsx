import { message, Modal, Tag, Upload, Button } from 'antd'
import { useCell, useSnapshot, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './ImportAccountsFileModal.css'
import { DeleteOutlined, ImportOutlined, InboxOutlined, LoadingOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import AccountImportProgress from './AccountImportProgress'
import { formatBytes } from '@/utils/format'
import { parseImportContent, type ParsedImport } from '@/utils/transfer'
import { t } from '@/i18n'
import { DEFAULT_SETTINGS } from '@shared/types'
interface Entry {
  /** 列表内唯一 key，同名文件也能各自删除 */
  uid: string
  name: string
  size: number
  parsed?: ParsedImport
  /** 读取或解析失败的原因；有值时该文件不参与导入 */
  error?: string
}

type Props = {
  open: boolean

  onOpenChange: (value: boolean) => void
}

export default observer(function ImportAccountsFileModal(props: Props) {
  const settingsStore = getSettingsStore()
  const entries = useSnapshot<Entry[]>([])
  const importing = useCell(false)
  const batches = useSnapshot<ParsedImport[]>([])
  const importConcurrency = useDerived(
    () => settingsStore.settings.importConcurrency || DEFAULT_SETTINGS.importConcurrency
  )

  /** 可导入的文件（排除解析失败的） */
  const usable = useDerived(() => entries.value.filter((e) => !e.error && e.parsed))

  /** 还在读取中的文件：此时不能开始导入，否则它们会被漏掉 */
  const pendingCount = useDerived(() => entries.value.filter((e) => !e.error && !e.parsed).length)
  const totalCount = useDerived(() => usable.value.reduce((sum, e) => sum + entryCount(e), 0))

  /** 是否存在需要联网校验的凭证条目 */
  const hasCredentialItems = useDerived(() =>
    usable.value.some((e) => !e.parsed?.fullData && (e.parsed?.items.length ?? 0) > 0)
  )
  function entryCount(entry: Entry): number {
    const parsed = entry.parsed
    if (!parsed) return 0
    return parsed.fullData ? (parsed.fullData.accounts?.length ?? 0) : parsed.items.length
  }
  function entryKind(entry: Entry): string {
    if (entry.error) return t('accountIo.kindUnparsable')
    return entry.parsed?.fullData ? t('accountIo.kindFullBackup') : t('accountIo.kindCredentialItems')
  }
  useChange(props.open, (open) => {
    if (open) {
      entries.value = []
      batches.value = []
    }
  })

  /**
   * Upload 的 beforeUpload：必须同步返回 false 才能稳定阻止它自己发起上传
   * （返回 Promise 会被当成 transformFile 的结果处理）。读文件在后台异步进行。
   * 多选时该钩子会对每个文件各调用一次，加入顺序即为后续导入顺序。
   */
  function beforeUpload(file: File): boolean {
    void addFile(file)
    return false
  }
  async function addFile(file: File): Promise<void> {
    // 同名同大小视为重复选择，避免同一个文件被导入两次
    if (entries.value.some((e) => e.name === file.name && e.size === file.size)) {
      message.info(
        t('accountIo.fileAlreadyAdded', {
          name: file.name
        })
      )
      return
    }
    const entry: Entry = {
      uid: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      size: file.size
    }
    entries.value = [...entries.value, entry]
    try {
      // 去掉 BOM：带 BOM 的 JSON 会让 JSON.parse 直接抛错
      const text = (await file.text()).replace(/^\ufeff/, '')
      if (!text.trim()) throw new Error(t('accountIo.fileEmpty'))
      const parsed = parseImportContent(text)
      const count = parsed.fullData ? (parsed.fullData.accounts?.length ?? 0) : parsed.items.length
      if (count === 0) throw new Error(t('accountIo.noValidCredentials'))
      update(entry.uid, {
        parsed
      })
    } catch (e) {
      update(entry.uid, {
        error: e instanceof Error ? e.message : String(e)
      })
    }
  }
  function update(uid: string, patch: Partial<Entry>): void {
    entries.value = entries.value.map((e) =>
      e.uid === uid
        ? {
            ...e,
            ...patch
          }
        : e
    )
  }
  function remove(uid: string): void {
    entries.value = entries.value.filter((e) => e.uid !== uid)
  }
  function close(): void {
    if (!importing.value) props.onOpenChange(false)
  }
  function submit(): void {
    if (importing.value || batches.value.length) return
    if (pendingCount.value) return void message.warning(t('accountIo.filesStillReading'))
    if (!usable.value.length) return void message.warning(t('accountIo.addFilesFirst'))
    batches.value = usable.value.map((entry) => entry.parsed!)
    importing.value = true
  }
  return (
    <Modal
      className="import-accounts-file-modal"
      open={props.open}
      width="820px"
      centered
      footer={null}
      closable={!importing.value}
      keyboard={!importing.value}
      title={
        <span className="modal-title">
          <ImportOutlined /> {t('accountIo.importFileTitle')}{' '}
          {!batches.value.length && usable.value.length ? (
            <Tag color="blue" style={{ margin: '0' }}>
              {t('accountIo.fileCountTag', {
                files: usable.value.length,
                count: totalCount.value
              })}
            </Tag>
          ) : null}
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
          <Upload.Dragger
            multiple
            showUploadList={false}
            accept=".json,.txt,.csv"
            beforeUpload={beforeUpload}
            className="tool-dragger"
          >
            <div className="drop-inner">
              <p className="drop-icon">
                <InboxOutlined />
              </p>
              <p className="drop-title">{t('accountIo.dropTitle')}</p>
              <p className="drop-hint">{t('accountIo.dropHint')}</p>
            </div>
          </Upload.Dragger>
          {entries.value.length ? (
            <div className="file-list">
              {entries.value.map((entry, index) => (
                <div key={entry.uid} className="file-row">
                  <span className="file-index">{index + 1}</span>
                  <div className="file-body">
                    <div className="file-name">{entry.name}</div>
                    <div className="file-meta muted">
                      {entry.error ? (
                        <span className="file-error">{entry.error}</span>
                      ) : entry.parsed ? (
                        t('accountIo.fileMeta', {
                          kind: entryKind(entry),
                          count: entryCount(entry),
                          size: formatBytes(entry.size)
                        })
                      ) : (
                        <>
                          <LoadingOutlined /> {t('accountIo.reading')}
                        </>
                      )}
                    </div>
                  </div>
                  {entry.error ? (
                    <Tag color="red" style={{ margin: '0' }}>
                      {t('accountIo.skipTag')}
                    </Tag>
                  ) : null}
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => {
                      remove(entry.uid)
                    }}
                  />
                </div>
              ))}
            </div>
          ) : null}
          {hasCredentialItems.value ? (
            <div className="hint-line muted">
              {t('accountIo.fileCredentialHint', {
                concurrency: importConcurrency.value
              })}
            </div>
          ) : null}
          <div className="footer-bar">
            <Button onClick={() => close()}>{t('common.close')}</Button>
            <Button
              type="primary"
              loading={pendingCount.value > 0}
              disabled={usable.value.length === 0 || pendingCount.value > 0}
              icon={<ImportOutlined />}
              onClick={() => submit()}
            >
              {usable.value.length
                ? t('accountIo.startImportFiles', {
                    count: usable.value.length
                  })
                : t('accountIo.startImport')}
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
})
