import { message, Modal, Tag, Space, Button } from 'antd'
import { type ComponentType as Component } from 'react'
import { useCell, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './ExportApiKeysModal.css'
import { CopyOutlined, UploadOutlined, GlobalOutlined, KeyOutlined } from '@ant-design/icons'
import { getKeysStore } from '@/stores/keys'
import { apiKeyExportFilename, buildApiKeyExportContent, type ApiKeyExportFormat } from '@/utils/transfer'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'

/**
 * selectedIds 为列表当前勾选的 Key。
 * 与账号导出同一条规则：有勾选就导出勾选的，没勾选就导出全部，不给用户选范围。
 */

type Props = {
  open: boolean
  selectedIds?: string[]

  onOpenChange: (value: boolean) => void
}

export default observer(function ExportApiKeysModal(props: Props) {
  const keysStore = getKeysStore()
  const format = useCell<ApiKeyExportFormat>('keyRegion')
  const allKeys = useDerived(() => keysStore.data.keys)

  /** 勾选集合，Key 多时用 Set 过滤 */
  const selectedSet = useDerived(() => new Set(props.selectedIds ?? []), [props.selectedIds])

  /** 勾选可能包含已被删除的 id，按现有 Key 过滤后才是真实要导出的那批 */
  const selected = useDerived(
    () => allKeys.value.filter((entry) => selectedSet.value.has(entry.id)),
    [props.selectedIds]
  )
  const targets = useDerived(() => (selected.value.length ? selected.value : allKeys.value), [props.selectedIds])
  const scopeText = useDerived(
    () =>
      t(selected.value.length ? 'keysUi.exportScopeSelected' : 'keysUi.exportScopeAll', {
        count: targets.value.length
      }),
    [props.selectedIds]
  )

  /** 按钮上的数量：多个时显示「（x个）」，单个导出不显示 */
  const copyButtonText = useDerived(
    () =>
      targets.value.length > 1
        ? t('keysUi.exportCopyCount', {
            count: targets.value.length
          })
        : t('keysUi.exportCopy'),
    [props.selectedIds]
  )
  const exportButtonText = useDerived(
    () =>
      targets.value.length > 1
        ? t('keysUi.exportSaveCount', {
            count: targets.value.length
          })
        : t('common.export'),
    [props.selectedIds]
  )
  const formats = useDerived<
    {
      value: ApiKeyExportFormat
      label: string
      icon: Component
      desc: string
    }[]
  >(() => [
    {
      value: 'keyRegion',
      label: t('keysUi.exportFormatKeyRegion'),
      icon: GlobalOutlined,
      desc: t('keysUi.exportFormatKeyRegionDesc')
    },
    {
      value: 'key',
      label: 'APIKey',
      icon: KeyOutlined,
      desc: t('keysUi.exportFormatKeyDesc')
    }
  ])
  useChange(props.open, (open) => {
    if (open) format.value = 'keyRegion'
  })
  function content(): string {
    return buildApiKeyExportContent(format.value, targets.value)
  }
  function close(): void {
    props.onOpenChange(false)
  }
  function copy(): void {
    if (!targets.value.length) return void message.warning(t('keysUi.exportEmpty'))
    copyText(
      content(),
      t('keysUi.exportCopied', {
        count: targets.value.length
      })
    )
    close()
  }
  async function saveFile(): Promise<void> {
    if (!targets.value.length) return void message.warning(t('keysUi.exportEmpty'))
    const res = await window.api.exportToFile(content(), apiKeyExportFilename())
    if (!res.success) return void message.error(res.error || t('keysUi.exportFailed'))
    if (!res.data?.saved) return
    message.success(
      t('keysUi.exportDone', {
        count: targets.value.length
      })
    )
    close()
  }
  return (
    <Modal
      className="export-api-keys-modal"
      open={props.open}
      width="560px"
      footer={null}
      title={
        <span className="kal-export-title">
          <UploadOutlined /> {t('keysUi.exportTitle')} <Tag style={{ margin: '0' }}>{scopeText.value}</Tag>
        </span>
      }
      onCancel={() => close()}
    >
      <div className="kal-export-formats">
        {formats.value.map((item) => (
          <button
            key={item.value}
            className={clsx('kal-export-format', {
              selected: format.value === item.value
            })}
            onClick={() => {
              format.value = item.value
            }}
          >
            <span className="kal-export-format-head">
              <item.icon /> {item.label}
            </span>
            <span className="kal-export-format-desc muted">{item.desc}</span>
          </button>
        ))}
      </div>
      <div className="kal-export-credential muted" style={{ fontSize: '12px' }}>
        {t('keysUi.exportCredentialWarning')}
      </div>
      <Space style={{ width: '100%', justifyContent: 'flex-end', marginTop: '16px' }}>
        <Button onClick={() => close()}>{t('common.cancel')}</Button>
        <Button icon={<CopyOutlined />} onClick={() => copy()}>
          {copyButtonText.value}
        </Button>
        <Button type="primary" icon={<UploadOutlined />} onClick={() => saveFile()}>
          {exportButtonText.value}
        </Button>
      </Space>
    </Modal>
  )
})
