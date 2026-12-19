import { message, Modal, Alert, Descriptions, Tooltip, Space, Button } from 'antd'
import { useCell, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './SwitchResultModal.css'
import { CheckCircleFilled, ExclamationCircleFilled, ReloadOutlined } from '@ant-design/icons'
import PathMenu from '@/components/common/PathMenu'
import { getAccountsStore } from '@/stores/accounts'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'
import type { SwitchAccountResult } from '@shared/types'

type Props = {
  open: boolean

  /** 已打码处理过的账号显示名 */
  accountLabel: string
  result: SwitchAccountResult | null

  onOpenChange: (value: boolean) => void
}

export default observer(function SwitchResultModal(props: Props) {
  const accountsStore = getAccountsStore()
  const restarting = useCell(false)

  /** 校验结果分为通过、失败和缺失。缺少 verified 时提示重启应用。 */
  const verifyState = useDerived<'ok' | 'failed' | 'unknown'>(() => {
    if (props.result?.verified === true) return 'ok'
    if (props.result?.verified === false) return 'failed'
    return 'unknown'
  }, [props.result])
  useChange(props.open, (open) => {
    if (open) restarting.value = false
  })
  async function reveal(path: string): Promise<void> {
    const res = await window.api.revealSsoCacheFile(path)
    if (!res.success) message.error(res.error || t('accountTasks.openDirFailed'))
  }
  function close(): void {
    props.onOpenChange(false)
  }
  async function restart(): Promise<void> {
    restarting.value = true
    try {
      const res = await accountsStore.restartKiroIde()
      if (res.ok) {
        message.success(res.message)
        close()
      } else {
        message.warning(res.message)
      }
    } finally {
      restarting.value = false
    }
  }
  const result = props.result
  return (
    <Modal
      className="switch-result-modal"
      open={props.open}
      width="760px"
      centered
      footer={null}
      title={
        <span className="title">
          {verifyState.value === 'ok' ? (
            <CheckCircleFilled style={{ color: '#52c41a' }} />
          ) : (
            <ExclamationCircleFilled style={{ color: '#faad14' }} />
          )}{' '}
          {verifyState.value === 'ok'
            ? t('accountTasks.switchOk')
            : verifyState.value === 'failed'
              ? t('accountTasks.switchVerifyFailed')
              : t('accountTasks.switchVerifyUnknown')}
        </span>
      }
      onCancel={() => close()}
    >
      <p className="lead">
        <I18nT keypath="accountTasks.switchLead" components={{ account: <strong>{props.accountLabel}</strong> }} />
      </p>
      {verifyState.value === 'ok' ? (
        <Alert
          type="success"
          showIcon
          title={t('accountTasks.switchVerifyOkMessage')}
          style={{ marginBottom: '12px' }}
        />
      ) : verifyState.value === 'failed' ? (
        <Alert
          type="warning"
          showIcon
          title={t('accountTasks.switchVerifyFailedMessage', {
            error: result?.verifyError || t('accountTasks.switchVerifyNoResult')
          })}
          description={t('accountTasks.switchVerifyFailedDesc')}
          style={{ marginBottom: '12px' }}
        />
      ) : (
        <Alert
          type="warning"
          showIcon
          title={t('accountTasks.switchVerifyUnknownMessage')}
          description={t('accountTasks.switchVerifyUnknownDesc')}
          style={{ marginBottom: '12px' }}
        />
      )}
      <Descriptions column={1} size="small" className="detail">
        <Descriptions.Item label={t('accountTasks.switchTokenFile')}>
          {result?.tokenPath ? (
            <PathMenu
              path={result.tokenPath}
              onReveal={() => {
                reveal(result.tokenPath)
              }}
            />
          ) : (
            <span className="mono">-</span>
          )}
        </Descriptions.Item>
        {result?.clientRegPath ? (
          <Descriptions.Item label={t('accountTasks.switchClientRegistration')}>
            <PathMenu
              path={result.clientRegPath}
              onReveal={() => {
                reveal(result.clientRegPath!)
              }}
            />
          </Descriptions.Item>
        ) : null}
        <Descriptions.Item label="profileArn">
          {result?.profileArn ? (
            <Tooltip title={t('accountTasks.clickToCopy')}>
              <a
                role="button"
                tabIndex={0}
                className="copy-value mono"
                onClick={() => {
                  if (result.profileArn)
                    copyText(
                      result.profileArn,
                      t('common.copiedLabel', {
                        label: 'profileArn'
                      })
                    )
                }}
              >
                {result.profileArn}
              </a>
            </Tooltip>
          ) : (
            <span className="mono">{t('accountTasks.switchNotWritten')}</span>
          )}
        </Descriptions.Item>
      </Descriptions>
      {result?.notes?.length ? (
        <ul className="notes">
          {result.notes.map((note, i) => (
            <li key={i}>{note}</li>
          ))}
        </ul>
      ) : null}
      <p className="muted tip">{t('accountTasks.switchRestartTip')}</p>
      <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
        <Button onClick={() => close()}>{t('accountTasks.switchRestartLater')}</Button>
        <Button type="primary" loading={restarting.value} icon={<ReloadOutlined />} onClick={() => restart()}>
          {t('accountTasks.switchRestartIde')}
        </Button>
      </Space>
    </Modal>
  )
})
