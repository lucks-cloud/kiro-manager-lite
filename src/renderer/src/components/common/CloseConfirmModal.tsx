import { errorMessage } from '@shared/errors'
import { message, Button } from 'antd'
import { useLayoutEffect } from 'react'
import { useSnapshot, useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './CloseConfirmModal.css'

export default observer(function CloseConfirmModal() {
  const dialog = useSnapshot<typeof import('antd/es/modal').default>()
  const open = useCell(false)

  // 先订阅窗口事件。首次关闭才加载弹窗，保留组件以便执行关闭动画。
  useLayoutEffect(() => {
    let current = true
    const off = window.api.onConfirmClose(async () => {
      if (open.value) return
      open.value = true
      try {
        dialog.value ??= (await import('antd/es/modal')).default
      } catch (error) {
        if (!current) return
        open.value = false
        void window.api.closeWindowChoice('cancel')
        message.error(errorMessage(error))
      }
    })
    return () => {
      current = false
      off()
    }
  }, [open, dialog])
  function choose(choice: 'minimize' | 'quit' | 'cancel'): void {
    open.value = false
    void window.api.closeWindowChoice(choice)
  }
  const Dialog = dialog.value
  return Dialog ? (
    <Dialog
      className="close-confirm-modal"
      open={open.value}
      title={t('components.closeTitle')}
      centered
      width={420}
      footer={
        <>
          <Button
            onClick={() => {
              choose('cancel')
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="primary"
            danger
            onClick={() => {
              choose('quit')
            }}
          >
            {t('components.closeQuit')}
          </Button>
          <Button
            type="primary"
            onClick={() => {
              choose('minimize')
            }}
          >
            {t('components.closeMinimize')}
          </Button>
        </>
      }
      onCancel={() => {
        choose('cancel')
      }}
    >
      <p className="close-question">{t('components.closeQuestion')}</p>
      <p className="close-hint">{t('components.closeHint')}</p>
    </Dialog>
  ) : null
})
