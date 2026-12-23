import { Modal, Alert, Spin, Result, Space, Button, Form, Tooltip, Input } from 'antd'
import { CloseCircleFilled, SendOutlined, StopOutlined, SyncOutlined } from '@ant-design/icons'
import { observer } from 'mobx-react-lite'
import { useChatTest } from '@/hooks/useChatTest'
import { useInitialLoad, useRequestVersion } from '@/state/hooks'
import { t } from '@/i18n'
import type { CascaderModel } from '@/utils/models'
import { errorMessage } from '@shared/errors'
import type { ChatTestMessage, ChatTestResponse } from '@shared/types'
import ModelCascader from './ModelCascader'
import TestOutputPanel from './TestOutputPanel'
import './ChatTestModal.css'

interface Props {
  scope: 'accountTasks' | 'keysUi'
  current: string
  requestPrefix: string
  refreshingToken?: boolean
  load: (useRecent: boolean, active: () => boolean) => Promise<CascaderModel[]>
  send: (id: string, input: ChatTestMessage, cancelled: () => boolean) => Promise<ChatTestResponse>
  onResult?: (error?: string) => void
  onClose: () => void
}

/** 每个测活对象独立挂载，模型、流式输出和请求编号随弹窗一起释放。 */
export default observer(function ChatTestModal(props: Props) {
  const { scope } = props
  const account = scope === 'accountTasks'
  const {
    models, modelsLoading, modelsError, input, running, output, thinking, thinkingDone, result, rawTrace, error, requestId,
    selection, modelId, selectedModel, requestFields, ready, resultSummary, applyModels, beginRun, cancel, isCancelled
  } = useChatTest({
    onChunk: account ? window.api.onChatChunk : window.api.onKeyChatChunk,
    cancelRequest: account ? window.api.cancelChatTest : window.api.cancelKeyChatTest,
    get okLabel() {
      return t(`${scope}.testOkLabel`)
    }
  })

  const generation = useRequestVersion(props.requestPrefix)
  async function loadModels(useRecent: boolean): Promise<void> {
    const current = ++generation.current
    const active = () => generation.current === current
    modelsLoading.value = true
    modelsError.value = ''
    models.value = []
    try {
      const list = await props.load(useRecent, active)
      if (!active()) return
      if (list.length) applyModels(list)
      else modelsError.value = t(`${scope}.testNoModels`)
    } catch (cause) {
      if (active()) modelsError.value = errorMessage(cause)
    } finally {
      if (active()) modelsLoading.value = false
    }
  }
  useInitialLoad(() => loadModels(true))
  const reload = () => void loadModels(false)

  async function start(): Promise<void> {
    const text = beginRun(props.requestPrefix)
    if (text === null) return
    const id = requestId.value
    try {
      const response = await props.send(id, {
        modelId: modelId.value,
        modelName: selectedModel.value?.name,
        message: text,
        additionalModelRequestFields: requestFields.value
      }, () => requestId.value !== id || isCancelled(id))
      if (requestId.value !== id) return
      rawTrace.value = response.data?.raw ?? response.raw ?? null
      if (response.success && response.data) {
        result.value = response.data
        props.onResult?.()
      } else {
        error.value = response.error || t(`${scope}.testFailed`)
        if (rawTrace.value?.attempts.at(-1)?.outcome !== 'cancelled') props.onResult?.(error.value)
      }
    } catch (cause) {
      if (requestId.value !== id) return
      error.value = errorMessage(cause)
      props.onResult?.(error.value)
    } finally {
      if (requestId.value === id) running.value = false
    }
  }

  function close(): void {
    if (running.value) cancel()
    props.onClose()
  }

  return (
    <Modal
      className={account ? 'account-test-modal' : 'api-key-test-modal'}
      open
      width="640px"
      footer={null}
      title={
        <span className="title">
          <SendOutlined /> {t(`${scope}.testTitle`)}
        </span>
      }
      onCancel={close}
    >
      <Alert
        type="info"
        showIcon
        title={props.current}
        style={{ marginBottom: '16px' }}
      />
      {modelsLoading.value ? (
        <div className="stage">
          <Spin size="large" />
          <span className={account ? 'stage-text muted' : 'muted'}>
            {props.refreshingToken ? t('accountTasks.testRenewingToken') : t(`${scope}.testLoadingModels`)}
          </span>
        </div>
      ) : modelsError.value ? (
        <div className="stage">
          <Result
            status="error"
            title={t(`${scope}.testModelsFailed`)}
            subTitle={modelsError.value}
            extra={
              <Space>
                <Button onClick={close}>{t('common.close')}</Button>
                <Button type="primary" icon={<SyncOutlined />} onClick={reload}>
                  {t('common.retry')}
                </Button>
              </Space>
            }
          />
        </div>
      ) : (
        <>
          <Form layout="vertical">
            <Form.Item
              label={t(`${scope}.testModelLabel`, {
                count: models.value.length
              })}
            >
              <div className="model-row">
                <ModelCascader
                  models={models.value}
                  value={selection.value}
                  disabled={running.value}
                  onChange={(event) => {
                    selection.value = event
                  }}
                />
                <Tooltip title={t(`${scope}.testReloadModels`)}>
                  <Button disabled={running.value} icon={<SyncOutlined />} onClick={reload} />
                </Tooltip>
              </div>
            </Form.Item>
            <Form.Item label={t(`${scope}.testInputLabel`)}>
              <Input.TextArea
                value={input.value}
                rows={3}
                disabled={running.value}
                onChange={(event) => {
                  input.value = event.target.value
                }}
              />
            </Form.Item>
          </Form>
          <TestOutputPanel
            output={output}
            thinking={thinking}
            thinkingDone={thinkingDone.value}
            running={running.value && !isCancelled(requestId.value)}
            raw={rawTrace.value}
            hint={
              props.refreshingToken
                ? t('accountTasks.testRenewingToken')
                : running.value
                  ? t(`${scope}.testWaiting`)
                  : t(`${scope}.testOutputHint`)
            }
          />
          {result.value ? (
            <Alert type="success" title={resultSummary.value} style={{ marginTop: '12px' }} />
          ) : error.value && !rawTrace.value?.attempts.length ? (
            <Alert
              type="error"
              showIcon
              title={error.value}
              icon={<CloseCircleFilled />}
              style={{ marginTop: '12px' }}
            />
          ) : null}
          <Space style={{ width: '100%', justifyContent: 'flex-end', marginTop: '16px' }}>
            <Button onClick={close}>{t('common.close')}</Button>
            {running.value ? (
              <Button danger icon={<StopOutlined />} onClick={cancel}>
                {t(`${scope}.abort`)}
              </Button>
            ) : (
              <Button type="primary" disabled={!ready.value} icon={<SendOutlined />} onClick={start}>
                {t(`${scope}.testStart`)}
              </Button>
            )}
          </Space>
        </>
      )}
    </Modal>
  )
})
