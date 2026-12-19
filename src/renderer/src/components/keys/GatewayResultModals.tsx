import { Modal, Alert, Space, Button } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './GatewayResultModals.css'
import { CheckCircleFilled, ExclamationCircleFilled, PoweroffOutlined, ReloadOutlined } from '@ant-design/icons'
import type { KeyGatewayConflict, KeyGatewayData } from '@shared/types'

type Props = {
  restartPrompt: {
    reason: string
    needRestart: boolean
  } | null
  restartPromptTitle: string
  restartPromptMessage: string
  restartingIde: boolean
  conflict?: KeyGatewayConflict
  ports: KeyGatewayData['ports']
  forcingTakeover: boolean

  onDismissRestart: () => void
  onConfirmRestart: () => void
  onDismissConflict: () => void
  onForceTakeover: () => void
}

export default observer(function GatewayResultModals(props: Props) {
  return (
    <>
      {props.restartPrompt ? (
        <Modal
          className="gateway-result-modals-dialog"
          open
          width="520px"
          footer={null}
          closable={!props.restartingIde}
          title={
            <span className="restart-title">
              <CheckCircleFilled style={{ color: '#52c41a' }} /> {props.restartPromptTitle}
            </span>
          }
          mask={{ closable: false }}
          onCancel={() => {
            props.onDismissRestart()
          }}
        >
          {props.restartPrompt?.reason === 'key-selected' ? (
            <p className="restart-lead">{t('keys.restartLeadKey')}</p>
          ) : props.restartPrompt?.reason === 'gateway-disabled' ? (
            <p className="restart-lead">{t('keys.restartLeadDisabled')}</p>
          ) : (
            <p className="restart-lead">{t('keys.restartLeadEnabled')}</p>
          )}
          <Alert
            type={props.restartPrompt?.needRestart ? 'warning' : 'success'}
            showIcon
            title={props.restartPromptMessage}
            style={{ marginBottom: '14px' }}
          />
          <p className="muted restart-tip">
            {props.restartPrompt?.reason === 'key-selected'
              ? t('keys.restartTipKey')
              : t('keys.restartTipGateway')}
          </p>
          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button
              disabled={props.restartingIde}
              onClick={() => {
                props.onDismissRestart()
              }}
            >
              {t('keys.restartLater')}
            </Button>
            <Button
              type="primary"
              loading={props.restartingIde}
              icon={<ReloadOutlined />}
              onClick={() => {
                props.onConfirmRestart()
              }}
            >
              {t('keys.restartNow')}
            </Button>
          </Space>
        </Modal>
      ) : null}
      {props.conflict ? (
        <Modal
          className="gateway-result-modals-dialog"
          open
          width="560px"
          footer={null}
          closable={!props.forcingTakeover}
          title={
            <span className="restart-title">
              <ExclamationCircleFilled style={{ color: '#faad14' }} /> {t('keys.conflictTitle')}
            </span>
          }
          mask={{ closable: false }}
          onCancel={() => {
            props.onDismissConflict()
          }}
        >
          <p className="restart-lead">{t('keys.conflictLead')}</p>
          <div className="conflict-endpoints">
            {(props.conflict.endpoints || []).map((endpoint) => (
              <span key={endpoint} className="mono conflict-endpoint">
                {endpoint}
              </span>
            ))}
          </div>
          <Alert
            type="warning"
            showIcon
            title={t('keys.conflictWarning')}
            description={t('keys.conflictWarningDesc')}
            style={{ marginBottom: '14px' }}
          />
          <p className="muted restart-tip">
            {t('keys.conflictPorts', {
              ports: (props.conflict.ports || []).join(t('keys.listSeparator')) || t('keys.unrecognized')
            })}{' '}
            ·{' '}
            {t('keys.appGatewayPorts', {
              krs: props.ports.krs,
              cps: props.ports.cps
            })}
          </p>
          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button
              disabled={props.forcingTakeover}
              onClick={() => {
                props.onDismissConflict()
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="primary"
              danger
              loading={props.forcingTakeover}
              icon={<PoweroffOutlined />}
              onClick={() => {
                props.onForceTakeover()
              }}
            >
              {t('keys.forceTakeover')}
            </Button>
          </Space>
        </Modal>
      ) : null}
    </>
  )
})
