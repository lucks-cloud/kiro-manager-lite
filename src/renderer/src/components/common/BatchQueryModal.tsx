import { message, Modal, Button, Input } from 'antd'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import I18nT from '@/i18n/I18nT'
import './BatchQueryModal.css'
import { SnippetsOutlined } from '@ant-design/icons'
import { BATCH_QUERY_LIMIT, parseBatchQuery } from '@/utils/batchQuery'
import { t } from '@/i18n'

type Props = {
  /** 参与匹配的字段，写进说明里，如「邮箱、昵称、备注」 */
  fields: string

  /** 再次打开时带上当前正在查的值，方便在原基础上增删 */
  initial: string[]
  placeholder?: string

  onSubmit: (values: string[]) => void
  onClose: () => void
}

export default observer(function BatchQueryModal(props: Props) {
  const text = useCell(() => props.initial.join('\n'))
  const parsed = useDerived(() => parseBatchQuery(text.value), [props.initial])
  async function paste(): Promise<void> {
    const res = await window.api.readClipboard()
    if (!res.success) return void message.error(res.error || t('components.batchQueryReadClipboardFailed'))
    const content = (res.data ?? '').trim()
    if (!content) return void message.info(t('components.batchQueryClipboardEmpty'))
    // 已有内容时追加到末尾，不覆盖用户已经填好的
    text.value = text.value.trim() ? `${text.value.trimEnd()}\n${content}` : content
  }

  /** 没有关键字时也能提交：等于清空批量查询 */
  function submit(): void {
    if (parsed.value.overflow) {
      message.warning(
        t('components.batchQueryOverflowWarning', {
          limit: BATCH_QUERY_LIMIT,
          count: parsed.value.overflow
        })
      )
    }
    props.onSubmit(parsed.value.values)
  }
  return (
    <Modal
      className="batch-query-modal"
      open
      title={t('components.batchQueryTitle')}
      centered
      width="560px"
      footer={
        <div className="query-footer">
          <Button icon={<SnippetsOutlined />} onClick={() => paste()}>
            {t('components.batchQueryPaste')}
          </Button>
          <span className="spacer" />
          <Button
            onClick={() => {
              props.onClose()
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button type="primary" onClick={() => submit()}>
            {parsed.value.values.length
              ? t('components.batchQuerySubmitCount', {
                  count: parsed.value.values.length
                })
              : t('components.batchQuerySubmit')}
          </Button>
        </div>
      }
      onCancel={() => {
        props.onClose()
      }}
    >
      <p className="muted tip">
        {t('components.batchQueryTip', {
          fields: props.fields,
          limit: BATCH_QUERY_LIMIT
        })}
      </p>
      <Input.TextArea
        value={text.value}
        rows={10}
        placeholder={props.placeholder ?? t('components.batchQueryPlaceholder')}
        className="query-input"
        onChange={(event) => {
          text.value = event.target.value
        }}
      />
      <p className="muted count">
        <I18nT
          keypath="components.batchQueryRecognized"
          components={{ count: <b>{parsed.value.values.length}</b> }}
        />{' '}
        {parsed.value.overflow ? (
          <span className="overflow">
            {t('components.batchQueryOverflow', {
              count: parsed.value.overflow
            })}
          </span>
        ) : null}
      </p>
    </Modal>
  )
})
