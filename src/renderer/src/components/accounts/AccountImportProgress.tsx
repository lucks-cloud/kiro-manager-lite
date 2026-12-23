import { message, Button } from 'antd'
import { useState } from 'react'
import { useCell, useDerived, useInitialLoad } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { ExportOutlined, RedoOutlined } from '@ant-design/icons'
import { DEFAULT_REGION } from '@shared/regions'
import { errorMessage } from '@shared/errors'
import type { AccountImportItem } from '@shared/types'
import BatchImportProgress from '@/components/common/BatchImportProgress'
import { getAccountsStore } from '@/stores/accounts'
import { ImportProgress, type ImportReporter, type ImportRow } from '@/utils/importProgress'
import { buildImportItemsJson, failedItemsFilename, type ParsedImport } from '@/utils/transfer'
import { t } from '@/i18n'

type Props = {
  batches: ParsedImport[]
  running: boolean
  onRunningChange: (value: boolean) => void
  onClose: () => void
}

function prepareBatches(batches: ParsedImport[]) {
  const list: ImportRow[] = []
  const credentials = new Map<number, AccountImportItem>()
  const jobs = batches.map((batch) => {
    const start = list.length
    if (batch.fullData) {
      for (const account of batch.fullData.accounts) {
        list.push({
          index: list.length,
          state: 'pending',
          email: typeof account?.email === 'string' ? account.email : '',
          provider: typeof account?.idp === 'string' ? account.idp : undefined,
          region: typeof account?.credentials?.region === 'string' ? account.credentials.region : DEFAULT_REGION,
          tier: typeof account?.subscription?.title === 'string' ? account.subscription.title : undefined
        })
      }
    } else {
      for (const item of batch.items) {
        const index = list.length
        if (item.refreshToken) credentials.set(index, item)
        list.push({
          index,
          state: 'pending',
          email: item.email,
          provider: item.provider,
          region: item.region || DEFAULT_REGION
        })
      }
    }
    return {
      batch,
      start,
      end: list.length
    }
  })
  return { jobs, credentials, progress: new ImportProgress(list) }
}

export default observer(function AccountImportProgress(props: Props) {
  const store = getAccountsStore()
  const exporting = useCell(false)

  // 每个文件占据一段固定行号。凭证只留给导入、重试、导出，不传给列表。
  const [{ progress, credentials, jobs }] = useState(() => prepareBatches(props.batches))
  const failed = useDerived(() => {
    const retry: { row: ImportRow; item: AccountImportItem }[] = []
    if (!progress.counts.fail) return retry
    for (const [index, item] of credentials) {
      const row = progress.rows[index]
      if (row?.state === 'fail') retry.push({ row, item })
    }
    return retry
  })
  async function importBatch(batch: ParsedImport, targets: ImportRow[]): Promise<void> {
    const report: ImportReporter = (index, update) => {
      const target = targets[index]
      if (target) progress.update(target, update)
    }
    try {
      if (batch.fullData) await store.importFullData(batch.fullData, report)
      else await store.importItems(batch.items, report)
    } catch (e) {
      progress.failUnfinished(targets, errorMessage(e))
    }
  }
  useInitialLoad(async () => {
    try {
      for (const { batch, start, end } of jobs) {
        await importBatch(batch, progress.rows.slice(start, end))
      }
    } finally {
      props.onRunningChange(false)
    }
  })
  async function retryFailed(): Promise<void> {
    const retry = failed.value
    if (props.running || exporting.value || !retry.length) return
    props.onRunningChange(true)
    try {
      for (const { row } of retry) {
        progress.update(row, { state: 'pending', error: undefined })
      }
      await importBatch(
        {
          items: retry.map(({ item }) => item)
        },
        retry.map(({ row }) => row)
      )
    } finally {
      props.onRunningChange(false)
    }
  }
  async function exportFailed(): Promise<void> {
    const items = failed.value.map(({ item }) => item)
    if (!items.length || exporting.value || props.running) return
    exporting.value = true
    try {
      const res = await window.api.exportToFile(buildImportItemsJson(items), failedItemsFilename(items.length))
      if (!res.success) return void message.error(res.error || t('accountIo.exportFailed'))
      if (res.data?.saved)
        message.success(
          t('accountIo.failedExported', {
            count: items.length
          })
        )
    } catch (e) {
      message.error(errorMessage(e))
    } finally {
      exporting.value = false
    }
  }
  return (
    <BatchImportProgress
      progress={progress}
      running={props.running}
      onClose={() => {
        props.onClose()
      }}
    >
      {!props.running && failed.value.length ? (
        <>
          <Button loading={exporting.value} icon={<ExportOutlined />} onClick={() => exportFailed()}>
            {t('accountIo.exportFailedJson')}
          </Button>
          <Button type="primary" disabled={exporting.value} icon={<RedoOutlined />} onClick={() => retryFailed()}>
            {t('components.labelCount', {
              label: t('accountIo.retryFailed'),
              count: failed.value.length
            })}
          </Button>
        </>
      ) : null}
    </BatchImportProgress>
  )
})
