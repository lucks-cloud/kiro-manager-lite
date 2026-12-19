import { Modal, Form, InputNumber, Alert } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './GatewayPortsModal.css'

type Props = {
  saving: boolean

  onOk: () => void
  onCancel: () => void
  krs: number
  onKrsChange: (value: number) => void
  cps: number
  onCpsChange: (value: number) => void
}

export default observer(function GatewayPortsModal(props: Props) {
  return (
    <Modal
      className="gateway-ports-modal"
      open
      title={t('keys.configTitle')}
      centered
      confirmLoading={props.saving}
      onCancel={() => {
        props.onCancel()
      }}
      onOk={() => {
        props.onOk()
      }}
    >
      <Form layout="vertical">
        <div className="port-row">
          <Form.Item label={t('keys.krsPort')} required>
            <InputNumber
              value={props.krs}
              min={1024}
              max={65535}
              onChange={(event) => {
                if (event != null) props.onKrsChange(event)
              }}
            />
          </Form.Item>
          <Form.Item label={t('keys.cpsPort')} required>
            <InputNumber
              value={props.cps}
              min={1024}
              max={65535}
              onChange={(event) => {
                if (event != null) props.onCpsChange(event)
              }}
            />
          </Form.Item>
        </div>
      </Form>
      <Alert title={t('keys.portHint')} type="info" showIcon />
    </Modal>
  )
})
