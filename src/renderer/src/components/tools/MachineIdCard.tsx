import { message, Card, Tag, Space, Button, Alert, Tooltip } from 'antd'
import { useCell, useDerived, useInitialLoad } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import clsx from 'clsx'
import './MachineIdCard.css'
import {
  CopyOutlined,
  FolderOpenOutlined,
  IdcardOutlined,
  ReloadOutlined,
  RollbackOutlined,
  SyncOutlined
} from '@ant-design/icons'
import { copyText, confirmDanger } from '@/utils/ui'
import { formatDateTime } from '@/utils/format'
import type { MachineIdActionResult, MachineIdField, MachineIdStatus } from '@shared/types'
import { t } from '@/i18n'

export default observer(function MachineIdCard() {
  const status = useCell<MachineIdStatus | null>(null)
  const loading = useCell(false)
  /** 当前正在执行的动作，用于给对应按钮上 loading、同时禁用其它按钮 */
  const busy = useCell<'' | 'reset' | 'restore'>('')
  const backup = useDerived(() => status.value?.backup ?? null)

  /** 顶部状态标签：没备份 / 与原始一致 / 已被改动 */
  const stateTag = useDerived(() => {
    if (!status.value)
      return {
        color: 'default',
        text: t('tools.machineIdStateLoading')
      }
    if (!backup.value)
      return {
        color: 'default',
        text: t('tools.machineIdStateNoBackup')
      }
    if (status.value.matchesBackup)
      return {
        color: 'success',
        text: t('tools.machineIdStateOriginal')
      }
    return {
      color: 'processing',
      text: t('tools.machineIdStateReset')
    }
  })
  const rows = useDerived(() =>
    (status.value?.locations ?? []).map((loc) => {
      const value = status.value?.current[loc.field]
      const original = backup.value?.ids[loc.field]
      return {
        ...loc,
        value,
        // 有备份时标出和原始值不同的项，一眼看出这次重置改了哪些
        changed: !!backup.value && (value ?? '') !== (original ?? ''),
        // Windows 的共享 deviceid 在注册表里，没有文件可定位
        revealable: !loc.path.startsWith('HKCU\\')
      }
    })
  )
  async function refresh(): Promise<void> {
    loading.value = true
    try {
      const res = await window.api.getMachineIdStatus()
      if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdReadFailed'))
      status.value = res.data
    } finally {
      loading.value = false
    }
  }

  /**
   * 点「重新读取」按钮：读取本就很快，这里至少转 1 秒并在完成后给成功提示，
   * 让用户能感知到这次重新读取确实执行了（挂载时的首次加载走 refresh，不提示）。
   */
  async function reread(): Promise<void> {
    if (loading.value || busy.value) return
    loading.value = true
    try {
      const started = Date.now()
      const res = await window.api.getMachineIdStatus()
      const wait = 1000 - (Date.now() - started)
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
      if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdReadFailed'))
      status.value = res.data
      message.success(t('tools.machineIdReread'))
    } finally {
      loading.value = false
    }
  }
  async function reveal(field: MachineIdField): Promise<void> {
    const res = await window.api.revealMachineIdLocation(field)
    if (!res.success) message.error(res.error || t('tools.openDirFailed'))
  }

  /** 重置 / 恢复共用的结果提示：说明 IDE 被关闭、重启的情况，并逐条列出失败项 */
  function reportAction(result: MachineIdActionResult, done: string): void {
    status.value = result.status
    const ideKey = result.ideClosed
      ? result.ideRestarted
        ? 'tools.machineIdIdeRestarted'
        : 'tools.machineIdIdeClosed'
      : 'tools.machineIdIdeNextStart'
    const text = t(ideKey, {
      done
    })
    if (result.warnings.length) {
      message.warning(
        t('tools.machineIdPartialWritten', {
          result: text,
          warnings: result.warnings.join(t('tools.machineIdWarningSep'))
        }),
        6
      )
    } else {
      message.success(text)
    }
  }
  function onReset(): void {
    confirmDanger({
      title: t('tools.machineIdResetConfirmTitle'),
      content: backup.value ? t('tools.machineIdResetConfirmBackedUp') : t('tools.machineIdResetConfirmFirst'),
      okText: t('tools.machineIdResetOk'),
      okButtonProps: {
        type: 'primary',
        danger: true
      },
      onOk: async () => {
        busy.value = 'reset'
        try {
          const res = await window.api.resetMachineId()
          if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdResetFailed'))
          reportAction(res.data, t('tools.machineIdResetDone'))
        } finally {
          busy.value = ''
        }
      }
    })
  }
  function onRestore(): void {
    if (!backup.value) return
    confirmDanger({
      title: t('tools.machineIdRestoreConfirmTitle'),
      content: t('tools.machineIdRestoreConfirmContent', {
        time: formatDateTime(backup.value.savedAt)
      }),
      okText: t('tools.machineIdRestoreOk'),
      okButtonProps: {
        type: 'primary'
      },
      onOk: async () => {
        busy.value = 'restore'
        try {
          const res = await window.api.restoreMachineId()
          if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdRestoreFailed'))
          reportAction(res.data, t('tools.machineIdRestoreDone'))
        } finally {
          busy.value = ''
        }
      }
    })
  }
  useInitialLoad(refresh)
  return (
    <Card variant="borderless" className="machine-id-card tool-card">
      <div className="tool-title">
        <IdcardOutlined />
        <strong>{t('tools.machineIdTitle')}</strong>
        <Tag color={stateTag.value.color}>{stateTag.value.text}</Tag>
        <span className="spacer" />
        <Space size={8} wrap>
          <Button
            size="small"
            loading={loading.value}
            disabled={!!busy.value}
            icon={<ReloadOutlined />}
            onClick={() => reread()}
          >
            {t('tools.machineIdRereadBtn')}
          </Button>
          <Button
            size="small"
            loading={busy.value === 'restore'}
            disabled={!!busy.value || !backup.value || status.value?.matchesBackup}
            icon={<RollbackOutlined />}
            onClick={() => onRestore()}
          >
            {t('tools.machineIdRestoreBtn')}
          </Button>
          <Button
            size="small"
            type="primary"
            danger
            loading={busy.value === 'reset'}
            disabled={!!busy.value || status.value?.kiroMissing}
            icon={<SyncOutlined />}
            onClick={() => onReset()}
          >
            {t('tools.machineIdResetBtn')}
          </Button>
        </Space>
      </div>
      <div className="kal-tool-desc">
        {t('tools.machineIdCardDesc')}{' '}
        <span className="muted backup-note">
          {backup.value
            ? t('tools.machineIdBackupAt', {
                time: formatDateTime(backup.value.savedAt)
              })
            : t('tools.machineIdNoBackup')}
        </span>
      </div>
      <div className="kal-tool-hint">
        <I18nT
          keypath="tools.machineIdHint"
          components={{
            storage: <span className="mono">storage.json</span>,
            machineid: <span className="mono">machineid</span>,
            state: <span className="mono">state.vscdb</span>,
            deviceid: <span className="mono">deviceid</span>
          }}
        />
      </div>
      {status.value?.kiroMissing ? (
        <Alert type="warning" showIcon title={t('tools.machineIdKiroMissing')} className="tool-alert" />
      ) : null}
      <div className="id-list">
        {rows.value.map((row) => (
          <div
            key={row.field}
            className={clsx('id-chip', {
              changed: row.changed
            })}
          >
            <span className="id-label mono">{row.label}</span>
            {row.value ? (
              <span className="mono value-text">{row.value}</span>
            ) : (
              <span className="muted value-text">
                {row.value === '' ? t('tools.machineIdValueEmpty') : t('tools.machineIdValueMissing')}
              </span>
            )}
            {row.changed ? (
              <Tooltip title={t('tools.machineIdChanged')}>
                <span className="changed-dot" />
              </Tooltip>
            ) : null}
            {row.value ? (
              <Tooltip title={t('common.copy')}>
                <Button
                  type="text"
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={() => {
                    if (row.value) copyText(row.value, t('common.copied'))
                  }}
                />
              </Tooltip>
            ) : null}
            {row.revealable ? (
              <Tooltip title={row.path}>
                <Button
                  type="text"
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={() => {
                    reveal(row.field)
                  }}
                />
              </Tooltip>
            ) : (
              <Tooltip title={row.path}>
                <span className="muted reg-hint">{t('tools.machineIdRegistry')}</span>
              </Tooltip>
            )}
          </div>
        ))}
      </div>
    </Card>
  )
})
