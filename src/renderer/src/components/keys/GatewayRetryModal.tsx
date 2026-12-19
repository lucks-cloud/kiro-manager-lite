import { message, Modal, Tag, Switch, InputNumber, Divider, Button } from 'antd'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import clsx from 'clsx'
import './GatewayRetryModal.css'
import { CheckCircleFilled, RetweetOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'
import { RETRYABLE_STATUS_OPTIONS, normalizeRetryStatuses } from '@shared/retryPolicy'

type Props = {
  open: boolean
  onOpenChange: (value: boolean) => void
}

export default observer(function GatewayRetryModal(props: Props) {
  const settingsStore = getSettingsStore()
  const savingRetry = useCell(false)
  const savingStatuses = useCell(false)
  /** 可勾选的状态码，与主进程判定共用 shared/retryPolicy 的同一份定义 */
  const statusOptions = RETRYABLE_STATUS_OPTIONS
  const maxAttempts = useDerived(() => settingsStore.settings.gatewayRetryMaxAttempts)
  const retryDelay = useDerived(() => settingsStore.settings.gatewayRetryDelayMs)
  const autoRetry = useDerived(() => settingsStore.settings.gatewayAutoRetryThrottle)
  const selectedStatuses = useDerived(() => normalizeRetryStatuses(settingsStore.settings.gatewayRetryStatuses))
  /** 推荐项：重试通常有效的那些 */
  const recommendedStatuses = statusOptions.filter((o) => o.recommended).map((o) => o.status)
  async function onAutoRetry(next: boolean): Promise<void> {
    if (savingRetry.value) return
    savingRetry.value = true
    try {
      // 开启时如果一项都没勾，直接补上推荐项，避免"开了但什么都不重试"
      const patch: Record<string, unknown> = {
        gatewayAutoRetryThrottle: next
      }
      if (next && !selectedStatuses.value.length) patch.gatewayRetryStatuses = recommendedStatuses
      await settingsStore.update(patch)
      message.success(next ? t('keysUi.retryEnabled') : t('keysUi.retryDisabled'))
    } finally {
      savingRetry.value = false
    }
  }

  /** 点一下切换某个状态码的勾选状态 */
  async function toggleStatus(status: number): Promise<void> {
    if (savingStatuses.value) return
    const current = selectedStatuses.value
    const next = current.includes(status) ? current.filter((s) => s !== status) : [...current, status]
    savingStatuses.value = true
    try {
      await settingsStore.update({
        gatewayRetryStatuses: normalizeRetryStatuses(next)
      })
    } finally {
      savingStatuses.value = false
    }
  }
  async function onMaxAttempts(value: unknown): Promise<void> {
    // 同下：只接受真正的数字，清空输入框不写入
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) return
    await settingsStore.update({
      gatewayRetryMaxAttempts: Math.min(100, Math.round(value))
    })
  }
  async function onRetryDelay(value: unknown): Promise<void> {
    // 清空输入框时 InputNumber 会传 null，而 Number(null) 是 0——
    // 若照单全收就会静默变成「0ms 间隔」疯狂重试，所以只接受真正的数字。
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return
    await settingsStore.update({
      gatewayRetryDelayMs: Math.min(60_000, Math.round(value))
    })
  }
  async function resetStatuses(): Promise<void> {
    await settingsStore.update({
      gatewayRetryStatuses: recommendedStatuses
    })
    message.success(t('keysUi.retryResetDone'))
  }
  return (
    <Modal
      className="gateway-retry-modal"
      open={props.open}
      centered
      width={1100}
      footer={null}
      title={
        <span className="modal-title">
          <RetweetOutlined /> {t('keysUi.retryTitle')}{' '}
          <Tag color={autoRetry.value ? 'success' : 'default'}>
            {autoRetry.value ? t('common.enabled') : t('common.disabled')}
          </Tag>
        </span>
      }
      onCancel={() => {
        props.onOpenChange(false)
      }}
    >
      <div className="kal-tool-row">
        <div className="kal-tool-main">
          <div className="kal-tool-desc">{t('keysUi.retryDesc')}</div>
          <div className="kal-tool-hint">
            <I18nT
              keypath="keysUi.retryHint"
              components={{
                error: <span className="mono">Too many requests, please wait before trying again</span>,
                sameKey: <strong>{t('keysUi.retryHintSameKey')}</strong>,
                noSwap: <strong>{t('keysUi.retryHintNoSwap')}</strong>
              }}
            />
          </div>
        </div>
        <Switch checked={autoRetry.value} loading={savingRetry.value} onChange={(v) => onAutoRetry(!!v)} />
      </div>
      <div
        className={clsx('retry-picker', {
          disabled: !autoRetry.value
        })}
      >
        <div className="picker-title">
          <span>{t('keysUi.retryMaxAttempts')}</span>
          <InputNumber
            value={maxAttempts.value}
            min={1}
            max={100}
            step={1}
            size="small"
            disabled={!autoRetry.value}
            style={{ width: '82px' }}
            onChange={(v) => onMaxAttempts(v)}
          />
          <span className="muted">{t('keysUi.retryTimesUnit')}</span>
          <Divider orientation="vertical" style={{ margin: '0 4px' }} />
          <span>{t('keysUi.retryInterval')}</span>
          <InputNumber
            value={retryDelay.value}
            min={0}
            max={60000}
            step={50}
            size="small"
            disabled={!autoRetry.value}
            style={{ width: '96px' }}
            onChange={(v) => onRetryDelay(v)}
          />
          <span className="muted">ms</span>
          <span className="spacer" />
          <Button type="link" size="small" disabled={!autoRetry.value} onClick={() => resetStatuses()}>
            {t('keysUi.retryResetRecommended')}
          </Button>
        </div>
        <div className="picker-title">
          <span>{t('keysUi.retryStatusesTitle')}</span>
          <span className="muted">
            {t('keysUi.retrySelectedCount', {
              count: selectedStatuses.value.length
            })}
          </span>
        </div>
        <div className="chips">
          {statusOptions.map((opt) => (
            <button
              key={opt.status}
              type="button"
              disabled={!autoRetry.value || savingStatuses.value}
              title={opt.desc}
              className={clsx('chip', {
                on: selectedStatuses.value.includes(opt.status)
              })}
              onClick={() => {
                toggleStatus(opt.status)
              }}
            >
              <span className="chip-text">
                <span className="chip-code mono">{opt.status}</span>
                <span className="chip-label">{opt.label}</span>
              </span>
              <CheckCircleFilled
                className={clsx('chip-check', {
                  hidden: !selectedStatuses.value.includes(opt.status)
                })}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="retry-meta muted">{t('keysUi.retryMeta')}</div>
    </Modal>
  )
})
