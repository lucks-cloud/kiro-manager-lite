import { Radio, Tag, Button } from 'antd'
import { type ReactNode } from 'react'
import { useCell, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './BatchImportProgress.css'
import { CheckCircleFilled, CloseCircleFilled, LoadingOutlined, MinusCircleFilled } from '@ant-design/icons'
import { getPrivacy } from '@/utils/privacy'
import { displayEmail, displayKey } from '@/utils/display'
import { observeBatchRow } from '@/utils/batchRows'
import type { ImportFilter, ImportProgress, ImportRow } from '@/utils/importProgress'
import VirtualGrid from './VirtualGrid'

type Props = {
  progress: ImportProgress
  running: boolean

  onClose: () => void
  children?: ReactNode
}

const filters = {
  all: 'common.all',
  ok: 'common.success',
  skipped: 'accountIo.skipTag',
  fail: 'common.failed'
} as const

const importRowKey = (row: ImportRow) => row.index

const ImportList = observer(function ImportList({ progress, filter }: { progress: ImportProgress; filter: ImportFilter }) {
  const { maskAccount, maskKey } = getPrivacy()
  const rows = progress.visible(filter)
  function emailText(row: ImportRow): string {
    return displayEmail(row.email || '', row.apiKey ? maskKey('email') : maskAccount('email'))
  }
  function failureText(row: ImportRow): string {
    let text = row.error || ''
    if (row.apiKey?.startsWith('ksk_') && row.apiKey.length > 4) {
      text = text.replaceAll(row.apiKey, displayKey(row.apiKey, true))
    }
    if (row.email) text = text.replaceAll(row.email, emailText(row))
    return text
  }
  if (!rows.length) return <div className="import-list empty muted">{t('accountIo.importEmpty')}</div>
  return (
    <VirtualGrid
      items={rows}
      itemKey={importRowKey}
      minColumnWidth={1500}
      estimatedHeight={58}
      gap={8}
      className="import-list"
    >
      {({ item }) => {
        const row = observeBatchRow(item)
        const failure = row.state === 'fail' ? failureText(row) : ''
        return (
          <div className={clsx('import-row', row.state)}>
            <span className="index muted">{row.index + 1}</span>
            <div className="identity">
              {row.apiKey ? (
                <>
                  <div className="ellipsis mono">{displayKey(row.apiKey, maskKey('apiKey'))}</div>
                  {row.email ? <div className="ellipsis secondary muted">{emailText(row)}</div> : null}
                </>
              ) : (
                <>
                  <div className="ellipsis">{emailText(row) || t('accountIo.noEmail')}</div>
                  <div className="ellipsis secondary muted">
                    {[row.provider, row.region].filter(Boolean).join(' · ')}
                  </div>
                </>
              )}
            </div>
            {row.tier ? <Tag className="kal-batch-tier-tag ellipsis">{row.tier}</Tag> : null}
            <div className="kal-batch-row-state">
              {row.state === 'pending' ? (
                <span className="muted">{t('accountIo.rowWaiting')}</span>
              ) : row.state === 'running' ? (
                <>
                  <LoadingOutlined /> {t('accountIo.rowImporting')}
                </>
              ) : row.state === 'ok' ? (
                <>
                  <CheckCircleFilled /> {t('accountIo.rowImported')}
                </>
              ) : row.state === 'skipped' ? (
                <>
                  <MinusCircleFilled /> {t('accountIo.rowSkipped')}
                </>
              ) : (
                <>
                  <CloseCircleFilled />
                  <span title={failure} className="kal-batch-fail-text">
                    {failure || t('common.failed')}
                  </span>
                </>
              )}
            </div>
          </div>
        )
      }}
    </VirtualGrid>
  )
})

export default observer(function BatchImportProgress(props: Props) {
  const { counts } = props.progress
  const filter = useCell<ImportFilter>('all')
  useChange(props.running, (running) => {
    if (running) filter.value = 'all'
  })
  return (
    <div
      className="import-progress"
      style={{
        '--list-height': counts.total * 68 + 4 + 'px'
      }}
    >
      <div className="summary">
        <Radio.Group
          value={filter.value}
          size="small"
          buttonStyle="solid"
          onChange={(event) => {
            filter.value = event.target.value
          }}
        >
          {(Object.keys(filters) as (ImportFilter)[]).map((value) => (
            <Radio.Button key={value} value={value}>
              {t('components.labelCount', {
                label: t(filters[value]),
                count: value === 'all' ? counts.total : counts[value]
              })}
            </Radio.Button>
          ))}
        </Radio.Group>
        <span aria-live="polite" className="count muted">
          {props.running ? t('accountIo.rowImporting') : t('accountIo.importFinished')} {counts.ok + counts.skipped + counts.fail} /{' '}
          {counts.total}
        </span>
      </div>
      <ImportList key={filter.value} progress={props.progress} filter={filter.value} />
      <div className="kal-batch-footer">
        <Button
          disabled={props.running}
          onClick={() => {
            props.onClose()
          }}
        >
          {t('common.close')}
        </Button>
        <div className="spacer" />
        {!props.running ? props.children : null}
      </div>
    </div>
  )
})
