import { message, Modal, Input } from 'antd'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './BatchNoteModal.css'
import { t } from '@/i18n'

type Props = {
  ids: string[]

  /** 条目名称，用于文案：账号 / Key */
  entity: string

  /** 输入框占位示例 */
  placeholder?: string

  /** 调用方正在保存 */
  saving?: boolean

  /** 预填的备注：只改一个条目（右键「设置备注」）时带上它当前的备注 */
  initial?: string

  onSubmit: (note: string) => void
  onClose: () => void
}

export default observer(function BatchNoteModal(props: Props) {
  const note = useCell(props.initial ?? '')
  const single = useDerived(() => props.ids.length === 1, [props.ids])
  function submit(): void {
    if (!props.ids.length)
      return void message.info(
        t('components.noSelection', {
          entity: props.entity
        })
      )
    props.onSubmit(note.value)
  }
  return (
    <Modal
      className="batch-note-modal"
      open
      title={single.value ? t('components.noteSet') : t('components.noteBatchSet')}
      centered
      width="520px"
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={props.saving}
      onOk={() => submit()}
      onCancel={() => {
        props.onClose()
      }}
    >
      <p className="muted tip">
        {single.value
          ? t('components.noteSingleTip', {
              entity: props.entity
            })
          : t('components.noteBatchTip', {
              count: props.ids.length,
              entity: props.entity
            })}
      </p>
      <Input.TextArea
        value={note.value}
        rows={3}
        placeholder={props.placeholder ?? t('components.notePlaceholder')}
        allowClear
        onPressEnter={submit}
        onChange={(event) => {
          note.value = event.target.value
        }}
      />
    </Modal>
  )
})
