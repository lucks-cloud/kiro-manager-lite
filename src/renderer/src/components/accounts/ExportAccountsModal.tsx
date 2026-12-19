import { message, Modal, Tag, Checkbox, Space, Button, Dropdown } from 'antd'
import { type ComponentType as Component } from 'react'
import { useCell, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './ExportAccountsModal.css'
import {
  CodeOutlined,
  CopyOutlined,
  DownOutlined,
  UploadOutlined,
  FileOutlined,
  FileTextOutlined,
  FileZipOutlined,
  KeyOutlined,
  SnippetsOutlined,
  TableOutlined
} from '@ant-design/icons'
import { getAccountsStore } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import {
  buildExportContent,
  buildSplitBundle,
  bundleFilename,
  exportFilename,
  type ExportFormat
} from '@/utils/transfer'
import { toPlain } from '@/utils/ipc'
import ExportFieldPicker from './ExportFieldPicker'
import {
  EXPORT_FIELD_META,
  EXPORT_FIELD_SEPARATOR,
  isFieldExportFormat,
  normalizeExportFields,
  type ExportFieldSelection,
  type FieldExportFormat
} from '@shared/exportFields'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'
import type { ExportBundle } from '@shared/types'

/**
 * selectedIds 为调用方当前勾选的账号。
 * 导出范围不给用户选：有勾选就导出勾选的，没勾选就导出全部。
 * 详情抽屉这类单账号入口只要传入该账号的 id，走的是同一条规则。
 */

type Props = {
  open: boolean
  selectedIds?: string[]

  onOpenChange: (value: boolean) => void
}

export default observer(function ExportAccountsModal(props: Props) {
  const accountsStore = getAccountsStore()
  const settingsStore = getSettingsStore()
  const format = useCell<ExportFormat>('json')

  /** 四种按字段导出的格式各自的字段配置，打开弹窗时从设置读入，改动立即写回 */
  const fieldConfig = useCell<Record<FieldExportFormat, ExportFieldSelection[]>>(readFieldConfig)
  function readFieldConfig(): Record<FieldExportFormat, ExportFieldSelection[]> {
    const saved = settingsStore.settings.accountExportFields ?? {}
    return {
      kami: normalizeExportFields('kami', saved.kami),
      txt: normalizeExportFields('txt', saved.txt),
      csv: normalizeExportFields('csv', saved.csv),
      clipboard: normalizeExportFields('clipboard', saved.clipboard)
    }
  }

  /** 当前格式的字段配置；非字段类格式为 null */
  const currentFields = useDerived<ExportFieldSelection[] | null>(() =>
    isFieldExportFormat(format.value) ? fieldConfig.value[format.value] : null
  )
  function setFields(next: ExportFieldSelection[]): void {
    if (!isFieldExportFormat(format.value)) return
    fieldConfig.value = {
      ...fieldConfig.value,
      [format.value]: next
    }
    void settingsStore.update({
      accountExportFields: {
        ...settingsStore.settings.accountExportFields,
        [format.value]: toPlain(next)
      }
    })
  }

  /** 当前已勾选的字段，按顺序 */
  const checkedFields = useDerived(() => currentFields.value?.filter((f) => f.on) ?? [])

  /** 卡片上的说明：按当前字段配置拼成的一行示例，如「邮箱----密码----RefreshToken----登录方式」 */
  function fieldDesc(target: FieldExportFormat): string {
    const parts = fieldConfig.value[target].filter((f) => f.on).map((f) => EXPORT_FIELD_META[f.key].label)
    if (!parts.length) return t('accountIo.noFieldsChecked')
    return parts.join(EXPORT_FIELD_SEPARATOR[target])
  }
  const includeCredentials = useCell(true)
  /** 打包导出进行中：账号多时生成 zip 要一会儿，按钮要有反馈 */
  const zipping = useCell(false)

  /** 勾选集合，账号上千时用 Set 过滤 */
  const selectedSet = useDerived(() => new Set(props.selectedIds ?? []), [props.selectedIds])

  /** 勾选可能包含已被删除的 id，按现有账号过滤后才是真实要导出的那批 */
  const selected = useDerived(
    () => accountsStore.accounts.filter((a) => selectedSet.value.has(a.id)),
    [props.selectedIds]
  )

  /** 有勾选导勾选的，没勾选导全部 */
  const targets = useDerived(
    () => (selected.value.length ? selected.value : accountsStore.accounts),
    [props.selectedIds]
  )

  /** 按钮上的数量：多个时显示「（x个）」，单个导出不显示 */
  const copyButtonText = useDerived(
    () =>
      targets.value.length > 1
        ? t('accountIo.copyToClipboardCount', {
            count: targets.value.length
          })
        : t('accountIo.copyToClipboard'),
    [props.selectedIds]
  )
  const exportButtonText = useDerived(
    () =>
      targets.value.length > 1
        ? t('accountIo.exportCount', {
            count: targets.value.length
          })
        : t('common.export'),
    [props.selectedIds]
  )

  /** 标题上只说明这次会导出什么，不提供切换 */
  const scopeText = useDerived(
    () =>
      t(selected.value.length ? 'accountIo.scopeSelected' : 'accountIo.scopeAll', {
        count: targets.value.length
      }),
    [props.selectedIds]
  )
  const formats = useDerived<
    {
      value: ExportFormat
      label: string
      icon: Component
      desc: string
    }[]
  >(() => [
    {
      value: 'json',
      label: 'JSON',
      icon: FileOutlined,
      desc: t('accountIo.formatJsonDesc')
    },
    {
      value: 'oidc',
      label: t('accountIo.formatOidc'),
      icon: CodeOutlined,
      desc: t('accountIo.formatOidcDesc')
    },
    {
      value: 'kami',
      label: t('accountIo.formatKami'),
      icon: KeyOutlined,
      desc: fieldDesc('kami')
    },
    {
      value: 'txt',
      label: 'TXT',
      icon: FileTextOutlined,
      desc: fieldDesc('txt')
    },
    {
      value: 'csv',
      label: 'CSV',
      icon: TableOutlined,
      desc: t('accountIo.formatCsvDesc', {
        fields: fieldDesc('csv')
      })
    },
    {
      value: 'clipboard',
      label: t('accountIo.formatClipboard'),
      icon: SnippetsOutlined,
      desc: fieldDesc('clipboard')
    }
  ])

  /** 卡密 / TXT / CSV / 剪贴板只有 JSON 才有「是否带凭证」的开关，其余按字段决定 */
  const supportsCredentialToggle = useDerived(() => format.value === 'json')
  const effectiveCredentials = useDerived(() => (supportsCredentialToggle.value ? includeCredentials.value : true))

  /** 剪贴板本身就是复制，不需要额外的复制按钮 */
  const showCopyButton = useDerived(() => format.value !== 'clipboard')

  /**
   * 打包相关的入口只在「多个账号 + 落盘格式」时出现：
   * 单个账号打包没有意义，剪贴板格式压根不产生文件。
   */
  const canBundle = useDerived(() => targets.value.length > 1 && format.value !== 'clipboard', [props.selectedIds])

  /** 记忆的导出格式不可用时选择 JSON。 */
  function initialFormat(): ExportFormat {
    const saved = settingsStore.settings.accountExportFormat
    return formats.value.some((item) => item.value === saved) ? saved : 'json'
  }
  function pickFormat(value: ExportFormat): void {
    if (value === format.value) return
    format.value = value
    void settingsStore.update({
      accountExportFormat: value
    })
  }
  useChange(
    props.open,
    (open) => {
      if (open) {
        format.value = initialFormat()
        includeCredentials.value = true
        fieldConfig.value = readFieldConfig()
      }
    },
    true
  )
  function content(): string {
    return buildExportContent(format.value, targets.value, {
      includeCredentials: effectiveCredentials.value,
      appVersion: settingsStore.appInfo?.version ?? '1.0.0',
      groups: accountsStore.groups,
      fields: currentFields.value ?? undefined
    })
  }
  function close(): void {
    props.onOpenChange(false)
  }

  /** 字段类格式至少要勾一个字段，否则导出的全是空行 */
  function ensureFields(): boolean {
    if (currentFields.value && !checkedFields.value.length) {
      message.warning(t('accountIo.checkAtLeastOneField'))
      return false
    }
    return true
  }
  function copy(): void {
    if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
    if (!ensureFields()) return
    copyText(
      content(),
      t('accountIo.copiedAccounts', {
        count: targets.value.length
      })
    )
    close()
  }
  async function saveFile(): Promise<void> {
    if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
    if (!ensureFields()) return
    const filename = exportFilename(format.value, targets.value)
    const res = await window.api.exportToFile(content(), filename)
    if (!res.success) return void message.error(res.error || t('accountIo.exportFailed'))
    if (!res.data?.saved) return
    message.success(
      t('accountIo.exportedAccounts', {
        count: targets.value.length
      })
    )
    close()
  }

  /** 多账号时才有意义：把当前格式的单个文件压成 zip */
  async function saveZip(): Promise<void> {
    if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
    if (!ensureFields()) return
    const bundle: ExportBundle = {
      files: [
        {
          name: exportFilename(format.value, targets.value),
          content: content()
        }
      ]
    }
    await sendZip(
      bundle,
      t('accountIo.zipExported', {
        count: targets.value.length
      })
    )
  }

  /** 逐个分割：每账号一个 JSON，再加 all.json / all.txt / all.xlsx，一起压成 zip */
  async function saveSplitZip(): Promise<void> {
    if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
    if (!ensureFields()) return
    const bundle = buildSplitBundle(format.value, targets.value, {
      includeCredentials: effectiveCredentials.value,
      appVersion: settingsStore.appInfo?.version ?? '1.0.0',
      groups: accountsStore.groups,
      fields: currentFields.value ?? undefined
    })
    await sendZip(
      bundle,
      t('accountIo.splitExported', {
        count: targets.value.length
      })
    )
  }
  async function sendZip(bundle: ExportBundle, successText: string): Promise<void> {
    zipping.value = true
    try {
      // 响应式代理无法结构化克隆，过 IPC 前先剥成普通对象
      const res = await window.api.exportToZip(toPlain(bundle), bundleFilename(targets.value))
      if (!res.success) return void message.error(res.error || t('accountIo.exportFailed'))
      if (!res.data?.saved) return
      message.success(
        t('accountIo.zipDoneWithFiles', {
          text: successText,
          count: res.data.count ?? 0
        })
      )
      close()
    } finally {
      zipping.value = false
    }
  }
  function submit(): void {
    if (format.value === 'clipboard') return copy()
    void saveFile()
  }
  return (
    <Modal
      className="export-accounts-modal"
      open={props.open}
      width="640px"
      footer={null}
      title={
        <span className="kal-export-title">
          <UploadOutlined /> {t('accountIo.exportTitle')} <Tag style={{ margin: '0' }}>{scopeText.value}</Tag>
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
              pickFormat(item.value)
            }}
          >
            <span className="kal-export-format-head">
              <item.icon /> {item.label}
            </span>
            <span className="kal-export-format-desc muted">{item.desc}</span>
          </button>
        ))}
      </div>
      {currentFields.value && isFieldExportFormat(format.value) ? (
        <ExportFieldPicker
          fields={currentFields.value}
          format={format.value}
          showImportHint
          onFieldsChange={setFields}
        />
      ) : supportsCredentialToggle.value ? (
        <div className="kal-export-credential">
          <Checkbox
            checked={includeCredentials.value}
            onChange={(event) => {
              includeCredentials.value = event.target.checked
            }}
          >
            <span className="credential-title">{t('accountIo.includeCredentials')}</span>
            <div className="muted" style={{ fontSize: '12px' }}>
              {t('accountIo.includeCredentialsHint')}
            </div>
          </Checkbox>
        </div>
      ) : (
        <div className="kal-export-credential muted" style={{ fontSize: '12px' }}>
          {t('accountIo.fixedCredentialsWarning')}
        </div>
      )}
      <Space style={{ width: '100%', justifyContent: 'flex-end', marginTop: '16px' }}>
        <Button onClick={() => close()}>{t('common.cancel')}</Button>
        {showCopyButton.value ? (
          <Button icon={<CopyOutlined />} onClick={() => copy()}>
            {copyButtonText.value}
          </Button>
        ) : null}
        {canBundle.value ? (
          <Space.Compact>
            <Button type="primary" loading={zipping.value} icon={<UploadOutlined />} onClick={() => submit()}>
              {exportButtonText.value}
            </Button>
            <Dropdown
              placement="topRight"
              menu={{
                items: [
                  {
                    key: 'zip',
                    onClick: () => saveZip(),
                    label: (
                      <>
                        <FileZipOutlined />
                        {t('accountIo.exportAsZip')}
                      </>
                    )
                  },
                  {
                    key: 'split',
                    onClick: () => saveSplitZip(),
                    label: (
                      <>
                        <SnippetsOutlined />
                        {t('accountIo.splitExport')}
                      </>
                    )
                  }
                ]
              }}
            >
              <Button type="primary" loading={zipping.value}>
                <DownOutlined />
              </Button>
            </Dropdown>
          </Space.Compact>
        ) : (
          <Button
            type="primary"
            icon={format.value === 'clipboard' ? <SnippetsOutlined /> : <UploadOutlined />}
            onClick={() => submit()}
          >
            {format.value === 'clipboard' ? copyButtonText.value : exportButtonText.value}
          </Button>
        )}
      </Space>
    </Modal>
  )
})
