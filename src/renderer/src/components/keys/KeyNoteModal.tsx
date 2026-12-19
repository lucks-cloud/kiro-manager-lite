import { Modal, Input } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'

type Props = {
  open: boolean
  onOpenChange: (value: boolean) => void
  note: string
  onNoteChange: (value: string) => void
  onOk: () => void
}

export default observer(function KeyNoteModal(props: Props) {
  return (
    <Modal
      open={props.open}
      title={t('keys.editNoteTitle')}
      onOk={() => {
        props.onOk()
      }}
      onCancel={() => {
        props.onOpenChange(false)
      }}
    >
      <Input.TextArea
        value={props.note}
        rows={3}
        placeholder={t('keys.notePlaceholder')}
        allowClear
        onChange={(event) => {
          props.onNoteChange(event.target.value)
        }}
      />
    </Modal>
  )
})
