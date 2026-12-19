import { Modal, Button, Form, Input } from 'antd'
import { useState } from 'react'
import { useCell, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './ImportApiKeysModal.css'
import { ImportOutlined, RedoOutlined } from '@ant-design/icons'
import { DEFAULT_REGION } from '@shared/regions'
import { errorMessage } from '@shared/errors'
import type { KeyEntry } from '@shared/types'
import BatchImportProgress from '@/components/common/BatchImportProgress'
import RegionSelect from '@/components/common/RegionSelect'
import { getKeysStore } from '@/stores/keys'
import { ImportProgress, type ImportRow } from '@/utils/importProgress'
import { t } from '@/i18n'

type Props = {
  initialText?: string
  initialRegion?: string

  /** 从别的弹窗里打开时要压在它上面 */
  zIndex?: number

  onClose: () => void
  onImported?: (added: number) => void
}

export default observer(function ImportApiKeysModal(props: Props) {
  const store = getKeysStore()
  const text = useCell(props.initialText ?? '')
  const region = useCell(props.initialRegion || store.data.region || DEFAULT_REGION)
  const importing = useCell(false)
  const progress = useSnapshot<ImportProgress | null>(null)
  // 只校验本次新增的 ID。重试时按 ID 重新校验，避免再次写入被当成重复项。
  const [added] = useState(() => new Map<string, ImportRow>())
  const failedIds: string[] = []
  if (!importing.value && progress.value?.counts.fail) {
    for (const [id, row] of added) if (row.state === 'fail') failedIds.push(id)
  }
  function close(): void {
    if (!importing.value) props.onClose()
  }
  async function verify(batch: ImportProgress, ids: string[]): Promise<void> {
    if (!ids.length) return
    for (const id of ids) {
      const row = added.get(id)
      if (row?.state === 'fail') batch.update(row, { state: 'pending', error: undefined })
    }
    const savedError = (error: string): string =>
      t('keysUi.addVerifyFailed', {
        error
      })
    try {
      const result = await store.syncMany(ids, (id, update) => {
        if (update.state === 'fail') update.error = savedError(update.error || t('keys.syncFailed'))
        batch.update(added.get(id)!, update)
      })
      if (result.error || result.aborted) {
        batch.failUnfinished(batch.rows, savedError(result.error || t('keys.syncFailed')))
      }
    } catch (e) {
      batch.failUnfinished(batch.rows, savedError(errorMessage(e)))
    }
  }
  async function retryFailed(): Promise<void> {
    if (importing.value || !progress.value) return
    importing.value = true
    try {
      await verify(progress.value, failedIds)
    } finally {
      importing.value = false
    }
  }
  async function submit(): Promise<void> {
    if (importing.value || progress.value || !text.value.trim()) return
    importing.value = true
    const rows: ImportRow[] = text.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((apiKey, index) => ({
        apiKey,
        index,
        state: 'pending'
      }))
    const batch = new ImportProgress(rows)
    progress.value = batch
    try {
      const result = await store.importText(text.value, region.value)
      if ('error' in result) return batch.failUnfinished(batch.rows, result.error)
      const entries = new Map<string, KeyEntry | undefined>()
      for (const outcome of result.outcomes) {
        if (outcome.status === 'skipped') entries.set(outcome.id, undefined)
      }
      if (entries.size) {
        for (const entry of result.data.keys) if (entries.has(entry.id)) entries.set(entry.id, entry)
      }
      result.outcomes.forEach((outcome, index) => {
        const row = rows[index]
        if (!row) return
        if (outcome.status === 'invalid') {
          batch.update(row, { state: 'fail', error: outcome.error })
        } else if (outcome.status === 'skipped') {
          const entry = entries.get(outcome.id)
          batch.update(row, { state: 'skipped', email: entry?.email, tier: entry?.subscription })
        } else {
          added.set(outcome.id, row)
        }
      })
      await verify(batch, [...added.keys()])
      props.onImported?.(result.added)
    } catch (e) {
      batch.failUnfinished(batch.rows, errorMessage(e))
    } finally {
      importing.value = false
    }
  }
  return (
    <Modal
      className="import-api-keys-modal"
      open
      title={t('keysUi.importTitle')}
      centered
      zIndex={props.zIndex}
      width={progress.value ? 820 : 520}
      footer={null}
      closable={!importing.value}
      keyboard={!importing.value}
      mask={{ closable: !importing.value }}
      onCancel={() => close()}
    >
      {progress.value ? (
        <BatchImportProgress progress={progress.value} running={importing.value} onClose={() => close()}>
          {failedIds.length ? (
            <Button type="primary" icon={<RedoOutlined />} onClick={() => retryFailed()}>
              {t('components.labelCount', {
                label: t('accountIo.retryFailed'),
                count: failedIds.length
              })}
            </Button>
          ) : null}
        </BatchImportProgress>
      ) : (
        <>
          <Form layout="vertical">
            <Form.Item label={t('keysUi.region')} required>
              <RegionSelect
                value={region.value}
                onValueChange={(event) => {
                  region.value = event
                }}
              />
              <div className="field-hint">{t('keysUi.importRegionHint')}</div>
            </Form.Item>
            <Form.Item label="API Key" required>
              <Input.TextArea
                value={text.value}
                rows={9}
                placeholder={t('keysUi.importPlaceholder')}
                onChange={(event) => {
                  text.value = event.target.value
                }}
              />
            </Form.Item>
          </Form>
          <div className="kal-batch-footer" style={{ justifyContent: 'space-between' }}>
            <Button onClick={() => close()}>{t('common.close')}</Button>
            <Button
              type="primary"
              disabled={!text.value.trim()}
              icon={<ImportOutlined />}
              onClick={() => submit()}
            >
              {t('accountIo.startImport')}
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
})
