import { Modal, Alert, Spin, Empty, Space, Button } from 'antd'
import { useLayoutEffect, useRef } from 'react'
import BatchSummary from '@/components/common/BatchSummary'
import BatchList, { type BatchListHandle } from '@/components/common/BatchList'
import { useBatchRows } from '@/utils/batchRun'
import type { BatchRow } from '@/utils/batchRows'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { afterRender } from '@/utils/afterRender'
import clsx from 'clsx'
import './ApiKeyBatchTestModal.css'
import { CheckCircleFilled, CloseCircleFilled, StopOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { getKeysStore } from '@/stores/keys'
import { getPrivacy } from '@/utils/privacy'
import { compactKey, displayNote as maskedNote } from '@/utils/display'
import { t } from '@/i18n'
import { errorMessage } from '@shared/errors'
import type { KeyEntry } from '@shared/types'

interface Row extends BatchRow {
  id: string
  key: string
  note?: string
  detail: string
}

type Props = {
  keys: readonly KeyEntry[]
  onClose: () => void
}

/** 最小提示词：可用的 Key 会计一次请求额度，内容越短消耗越小 */
const PROBE_MESSAGE = '请回复 ok' // i18n-ignore：发给模型的探测提示词，属于请求内容而非界面文案，改了会影响测活请求

/** 交给 Kiro 自行挑模型，避免逐个 Key 拉模型列表 */
const PROBE_MODEL = 'auto'

export default observer(function ApiKeyBatchTestModal(props: Props) {
  const keysStore = getKeysStore()
  const { maskKey } = getPrivacy()

  const batch = useBatchRows<Row>(() => props.keys.map(({ id, key, note }) => ({
    id, key, note, state: 'pending', detail: ''
  })))
  const { stat, setState } = batch
  const running = useCell(false)
  const aborted = useCell(false)
  const currentRequestId = useRef('')
  const listRef = useRef<BatchListHandle>(null)
  const finished = useDerived(() => !running.value && stat.pending === 0 && stat.total > 0)
  function displayKey(key: string): string {
    return compactKey(key, maskKey('apiKey'))
  }

  /** 备注跟随隐私打码；在渲染时算而不是建行时算，中途切开关也能立即生效 */
  function displayNote(note?: string): string {
    return maskedNote(note, maskKey('note'))
  }
  useLayoutEffect(() => abort, [running, aborted])

  async function start(): Promise<void> {
    if (running.value || !batch.rows.length) return
    running.value = true
    aborted.value = false
    // 首次启动直接沿用待测列表。重测按同一范围重置结果和计数。
    if (stat.pending !== stat.total) {
      batch.reset(batch.rows.map(row => ({ ...row, state: 'pending', detail: '' })))
    }
    const updates = keysStore.keyUpdates(batch.rows.length)
    try {
      for (const [index, row] of batch.rows.entries()) {
        if (aborted.value) break
        setState(row, 'running')
        await afterRender()
        if (aborted.value) {
          setState(row, 'pending')
          break
        }
        listRef.current?.reveal(Math.min(index + 2, batch.rows.length - 1))
        const requestId = `batch-${row.id}-${Date.now()}`
        currentRequestId.current = requestId
        try {
          const response = await window.api.keyChatTest(requestId, {
            keyId: row.id,
            modelId: PROBE_MODEL,
            message: PROBE_MESSAGE
          })
          if (aborted.value) {
            // 中止时这一条不算结果，回到未测状态
            setState(row, 'pending', { detail: '' })
            break
          }
          if (response.success && response.data) {
            setState(row, 'ok', { detail: `${response.data.totalMs} ms` })
            updates.chat(row.id)
          } else {
            setState(row, 'fail', { detail: response.error || t('keysUi.batchTestFailed') })
            updates.chat(row.id, row.detail)
          }
        } catch (cause) {
          if (aborted.value) {
            setState(row, 'pending', { detail: '' })
            break
          }
          setState(row, 'fail', { detail: errorMessage(cause) })
          updates.chat(row.id, row.detail)
        } finally {
          currentRequestId.current = ''
        }
      }
    } finally {
      updates.flush()
      running.value = false
    }
  }
  function abort(): void {
    if (!running.value || aborted.value) return
    aborted.value = true
    if (currentRequestId.current) void window.api.cancelKeyChatTest(currentRequestId.current)
  }
  function close(): void {
    if (running.value) abort()
    props.onClose()
  }
  return (
    <Modal
      className="api-key-batch-test-modal kal-batch-dialog"
      open
      width="720px"
      centered
      footer={null}
      title={
        <span className="title">
          <ThunderboltOutlined />
          {t('keysUi.batchTestTitle')}
        </span>
      }
      mask={{ closable: !running.value }}
      onCancel={() => close()}
    >
      <Alert
        type="warning"
        showIcon
        title={t('keysUi.batchTestWarning')}
        description={t('keysUi.batchTestWarningDesc')}
        style={{ marginBottom: '12px' }}
      />
      <BatchSummary
        stat={stat}
        total={t('keysUi.batchTestTotal', { count: stat.total })}
        pending={t('keysUi.batchTestPendingCount', { count: stat.pending })}
        success={t('keysUi.batchTestOkCount', { count: stat.ok })}
        progress={running.value
          ? t('keysUi.batchTestProgress', { done: stat.total - stat.pending, total: stat.total })
          : finished.value ? t('keysUi.batchTestFinished') : undefined}
      />
      <BatchList
        ref={listRef}
        rows={batch.rows}
        className="row-list"
        estimatedHeight={52}
        empty={<Empty description={t('keysUi.batchTestEmpty')} />}
      >
        {(row, index) => (
          <div key={row.id} data-row-index={index} className={clsx('row', row.state)}>
            <div className="row-main">
              <div className="row-key mono">{displayKey(row.key)}</div>
              {row.note ? <div className="row-note">{displayNote(row.note)}</div> : null}
            </div>
            <div className="row-state">
              {row.state === 'pending' ? (
                <span className="muted">{t('keysUi.batchTestWaiting')}</span>
              ) : row.state === 'running' ? (
                <>
                  <Spin size="small" />
                  <span className="running-text">{t('keysUi.batchTestTesting')}</span>
                </>
              ) : row.state === 'ok' ? (
                <>
                  <CheckCircleFilled className="ok-icon" />
                  <span className="ok-text">{t('keysUi.batchTestOk')}</span>
                  <span className="muted">{row.detail}</span>
                </>
              ) : (
                <>
                  <CloseCircleFilled className="fail-icon" />
                  <span title={row.detail} className="kal-batch-fail-text">
                    {row.detail}
                  </span>
                </>
              )}
            </div>
          </div>
        )}
      </BatchList>
      <Space style={{ width: '100%', justifyContent: 'flex-end', marginTop: '16px' }}>
        <Button onClick={() => close()}>{t('common.close')}</Button>
        {running.value ? (
          <Button danger icon={<StopOutlined />} onClick={() => abort()}>
            {t('keysUi.abort')}
          </Button>
        ) : (
          <Button
            type="primary"
            disabled={!batch.rows.length}
            icon={<ThunderboltOutlined />}
            onClick={() => start()}
          >
            {finished.value ? t('keysUi.batchTestRestart') : t('keysUi.batchTestStart')}
          </Button>
        )}
      </Space>
    </Modal>
  )
})
