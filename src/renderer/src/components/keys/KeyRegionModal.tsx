import { Modal, Form, Alert } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import RegionSelect from '@/components/common/RegionSelect'

type Props = {
  display: string
  saving: boolean

  onOk: () => void
  onCancel: () => void
  region: string
  onRegionChange: (value: string) => void
}

export default observer(function KeyRegionModal(props: Props) {
  return (
    <Modal
      open
      title={t('keys.regionTitle')}
      centered
      confirmLoading={props.saving}
      onOk={() => {
        props.onOk()
      }}
      onCancel={() => {
        props.onCancel()
      }}
    >
      <Form layout="vertical">
        <Form.Item label="API Key">
          <div className="token-box mono">{props.display}</div>
        </Form.Item>
        <Form.Item label={t('keys.region')} required>
          <RegionSelect
            value={props.region}
            onValueChange={(event) => {
              props.onRegionChange(event)
            }}
          />
        </Form.Item>
      </Form>
      <Alert type="warning" showIcon title={t('keys.regionChangeWarning')} />
    </Modal>
  )
})
