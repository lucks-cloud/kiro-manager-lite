import { message, Card, Tag, Switch, Alert, Button, Modal } from 'antd'
import { useCell, useDerived, useInitialLoad } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './ShellAutoApproveCard.css'
import {
  CheckCircleFilled,
  ExclamationCircleFilled,
  MinusCircleOutlined,
  ReloadOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import PathMenu from '@/components/common/PathMenu'
import type { ShellAutoApproveStatus, ShellAutoApproveTarget } from '@shared/types'
import { t } from '@/i18n'

export default observer(function ShellAutoApproveCard() {
  const status = useCell<ShellAutoApproveStatus | null>(null)
  const loading = useCell(false)
  const busy = useCell(false)
  const confirmOpen = useCell(false)
  const enabled = useDerived(() => status.value?.enabled === true)
  const partial = useDerived(() => status.value?.partial === true)
  /** 已写入放行，但存在优先级更高的拦截规则，命令仍会被拦下 */
  const denyConflict = useDerived(() => status.value?.denyConflict === true)
  /** 开关关闭，但用户自己配了放行规则，命令依然不会弹窗 */
  const externalAllow = useDerived(() => status.value?.externalAllow === true)
  const blockedReason = useDerived(() => status.value?.blockedReason)
  const targets = useDerived(() => status.value?.targets ?? [])
  async function refresh(): Promise<void> {
    loading.value = true
    try {
      const res = await window.api.getShellAutoApproveStatus()
      if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveReadFailed'))
      status.value = res.data
    } finally {
      loading.value = false
    }
  }

  /**
   * 点「重新检测」按钮：读取本就很快，这里至少转 1 秒并在完成后给成功提示，
   * 让用户能感知到这次重新检测确实执行了（挂载时的首次加载走 refresh，不提示）。
   */
  async function recheck(): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      const started = Date.now()
      const res = await window.api.getShellAutoApproveStatus()
      const wait = 1000 - (Date.now() - started)
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
      if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveReadFailed'))
      status.value = res.data
      message.success(t('tools.autoApproveRechecked'))
    } finally {
      loading.value = false
    }
  }
  async function reveal(target: ShellAutoApproveTarget): Promise<void> {
    const res = await window.api.revealShellApproveTarget(target.kind)
    if (!res.success) return void message.error(res.error || t('tools.openDirFailed'))
    if (!target.fileExists) message.info(t('tools.autoApproveFileMissing'))
  }
  function onSwitch(next: boolean): void {
    if (busy.value) return
    if (next) {
      if (blockedReason.value) return void message.warning(blockedReason.value)
      confirmOpen.value = true
      return
    }
    void disable()
  }
  async function enable(): Promise<void> {
    busy.value = true
    try {
      const res = await window.api.enableShellAutoApprove()
      if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveEnableFailed'))
      status.value = res.data
      confirmOpen.value = false
      // Kiro 实时读取设置并监听权限文件，两套机制都是热加载
      message.success(t('tools.autoApproveEnabled'))
    } finally {
      busy.value = false
    }
  }
  async function disable(): Promise<void> {
    busy.value = true
    try {
      const restored = status.value?.hasBackup === true
      const res = await window.api.disableShellAutoApprove()
      if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveDisableFailed'))
      status.value = res.data
      message.success(restored ? t('tools.autoApproveDisabledRestored') : t('tools.autoApproveDisabledRemoved'))
    } finally {
      busy.value = false
    }
  }
  useInitialLoad(refresh)
  return (
    <Card variant="borderless" className="shell-auto-approve-card tool-card">
      <div className="kal-tool-row">
        <div className="kal-tool-main">
          <div className="kal-tool-title">
            <ThunderboltOutlined />
            <strong>{t('tools.autoApproveCardTitle')}</strong>
            <Tag color={enabled.value ? 'success' : partial.value ? 'warning' : 'default'}>
              {enabled.value
                ? t('common.enabled')
                : partial.value
                  ? t('tools.autoApprovePartial')
                  : t('common.disabled')}
            </Tag>
          </div>
          <div className="kal-tool-desc">{t('tools.autoApproveCardDesc')}</div>
          <div className="kal-tool-hint">
            <I18nT
              keypath="tools.autoApproveHint"
              components={{
                trusted: <span className="mono">kiroAgent.trustedCommands</span>,
                wildcard: <span className="mono">*</span>,
                denylist: <span className="mono">commandDenylist</span>,
                permissions: <span className="mono">permissions.yaml</span>,
                tools: <span className="mono">shell / fs_read / fs_write / web_fetch / web_search</span>
              }}
            />
          </div>
        </div>
        <Switch
          checked={enabled.value || partial.value}
          loading={busy.value || loading.value}
          disabled={!!blockedReason.value && !enabled.value && !partial.value}
          onChange={(next) => onSwitch(!!next)}
        />
      </div>
      {blockedReason.value ? (
        <Alert type="warning" showIcon title={blockedReason.value} className="tool-alert" />
      ) : denyConflict.value ? (
        <Alert
          type="warning"
          showIcon
          title={t('tools.autoApproveDenyConflict')}
          description={status.value?.denyConflictReason}
          className="tool-alert"
        />
      ) : externalAllow.value ? (
        <Alert type="info" showIcon title={t('tools.autoApproveExternalAllow')} className="tool-alert" />
      ) : null}
      <div className="target-list">
        {targets.value.map((item) => (
          <div key={item.kind} className="target-row">
            {item.applied ? (
              <CheckCircleFilled className="ok-icon" />
            ) : (
              <MinusCircleOutlined className="idle-icon" />
            )}
            <div className="target-body">
              <div className="target-label">
                {item.label}{' '}
                {!item.writable ? (
                  <Tag color="default">{t('tools.autoApproveUnavailable')}</Tag>
                ) : item.applied ? (
                  <Tag color="success">{t('tools.autoApproveApplied')}</Tag>
                ) : (
                  <Tag color="default">{t('tools.autoApproveNotWritten')}</Tag>
                )}
              </div>
              <div className="target-path">
                <PathMenu
                  path={item.path}
                  onReveal={() => {
                    reveal(item)
                  }}
                />
              </div>
              {item.note ? <div className="target-note">{item.note}</div> : null}
            </div>
          </div>
        ))}
      </div>
      <div className="tool-meta">
        <span className="muted">{t('tools.autoApproveNoRestartTip')}</span>
        <span className="spacer" />
        <Button size="small" loading={loading.value} icon={<ReloadOutlined />} onClick={() => recheck()}>
          {t('tools.autoApproveRecheck')}
        </Button>
      </div>
      <Modal
        className="shell-auto-approve-card-dialog"
        open={confirmOpen.value}
        width={560}
        centered
        closable={!busy.value}
        title={
          <span className="modal-title">
            <ExclamationCircleFilled style={{ color: '#faad14' }} /> {t('tools.autoApproveConfirmTitle')}
          </span>
        }
        footer={
          <>
            <Button
              disabled={busy.value}
              onClick={() => {
                confirmOpen.value = false
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              danger
              loading={busy.value}
              icon={<CheckCircleFilled />}
              onClick={() => enable()}
            >
              {t('tools.autoApproveConfirmOk')}
            </Button>
          </>
        }
        mask={{ closable: false }}
        onCancel={() => {
          confirmOpen.value = false
        }}
      >
        <p className="modal-lead">{t('tools.autoApproveConfirmLead')}</p>
        <Alert
          type="error"
          showIcon
          title={t('tools.autoApproveRiskTitle')}
          description={t('tools.autoApproveRiskDesc')}
          style={{ marginBottom: '14px' }}
        />
        <ul className="modal-points">
          <li>
            <I18nT
              keypath="tools.autoApprovePointWrite"
              components={{
                trusted: <span className="mono">kiroAgent.trustedCommands</span>,
                permissions: <span className="mono">~/.kiro/settings/permissions.yaml</span>
              }}
            />
          </li>
          <li>{t('tools.autoApprovePointBackup')}</li>
          <li>
            <I18nT
              keypath="tools.autoApprovePointHotReload"
              components={{ noRestart: <strong>{t('tools.autoApproveNoRestart')}</strong> }}
            />
          </li>
          <li>{t('tools.autoApprovePointTrust')}</li>
        </ul>
      </Modal>
    </Card>
  )
})
