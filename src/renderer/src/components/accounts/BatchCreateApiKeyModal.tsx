import { Modal, Alert, Input, Spin, Tooltip, Button } from 'antd'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './BatchCreateApiKeyModal.css'
import { CheckCircleFilled, CloseCircleFilled, CopyOutlined, KeyOutlined, StopOutlined } from '@ant-design/icons'
import ImportApiKeysModal from '@/components/keys/ImportApiKeysModal'
import BatchConcurrencyInput from '@/components/common/BatchConcurrencyInput'
import { getSettingsStore } from '@/stores/settings'
import BatchSummary from '@/components/common/BatchSummary'
import BatchList from '@/components/common/BatchList'
import BatchSubscriptionTag from '@/components/common/BatchSubscriptionTag'
import { useBatchRows, useBatchRun } from '@/utils/batchRun'
import type { BatchRow } from '@/utils/batchRows'
import { displayEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { toPlain } from '@/utils/ipc'
import { confirmDanger, copyText } from '@/utils/ui'
import { applyControlResult, randomKeyName } from '@/utils/accountApiKey'
import { freshAccount } from '@/utils/freshAccount'
import { t } from '@/i18n'
import { DEFAULT_SETTINGS, type Account } from '@shared/types'

/** accounts 由调用方按界面顺序传入 */

interface Row extends BatchRow {
  account: Account
  apiKey?: string
  region?: string
}

type Props = {
  accounts: Account[]

  onClose: () => void
}

export default observer(function BatchCreateApiKeyModal(props: Props) {
  const settingsStore = getSettingsStore()
  const { maskAccount, maskKey } = getPrivacy()
  const batch = useBatchRows<Row>(() =>
    props.accounts.map((account) => ({
      account,
      state: 'pending'
    }))
  )
  const label = useCell('')
  /** 批量导入弹窗 */
  const importOpen = useCell(false)
  /** 已复制或已添加生成的 Key 时，关闭弹窗可跳过提醒。 */
  const saved = useCell(false)
  const { stat, setState } = batch
  const { listRef, running, aborted, started, start, abort, stopSilently } = useBatchRun({
    batch,
    messageKey: 'batch-apikey-abort',
    concurrency: () => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency,
    async runOne(row) {
      const name = label.value.trim() || randomKeyName()
      // 控制面要未过期的 accessToken，非 IDE 当前账号的 token 多半已过期，按需续一次；续期失败按该行失败处理
      const account = await freshAccount(row.account)
      const res = await window.api.createAccountApiKey(toPlain(account), name)
      if (res.success && res.data) {
        applyControlResult(account, res.data)
        setState(row, 'ok', { apiKey: res.data.apiKey, region: res.data.region })
        saved.value = false
      } else {
        setState(row, 'fail', { error: res.error || t('accountIo.apiKeyCreateFailed') })
      }
    }
  })
  const created = useDerived(() => stat.ok ? batch.rows.filter(row => row.state === 'ok' && row.apiKey) : [])
  /** 一行一个，复制全部与批量导入共用 */
  const importText = useDerived(() => created.value.map((row) => row.apiKey).join('\n'), [props.accounts])
  /** 导入弹窗一批共用一个区域，取第一个生成结果的区域；导入后可在卡片上逐个调整 */
  const importRegion = useDerived(() => created.value[0]?.region, [props.accounts])
  function email(row: Row): string {
    return displayEmail(row.account.email, maskAccount('email'))
  }
  function displayKey(key: string): string {
    if (!maskKey('apiKey')) return key
    return `${key.slice(0, 8)}…${key.slice(-6)}`
  }
  function copyOne(row: Row): void {
    if (row.apiKey) copyText(row.apiKey, t('accountIo.apiKeyCopied'))
  }

  /** 复制全部：一行一个，可直接粘到 API Key 管理的批量导入里 */
  function copyAll(): void {
    if (!stat.ok) return
    copyText(
      importText.value,
      t('accountIo.apiKeysCopied', {
        count: stat.ok
      })
    )
    saved.value = true
  }

  /** 添加到 API Key 管理：打开批量导入弹窗，预填生成出的 Key */
  function openImport(): void {
    if (stat.ok) importOpen.value = true
  }

  /** 生成出的 Key 只显示这一次：既没复制也没添加过就先确认 */
  function close(): void {
    stopSilently()
    if (!stat.ok || saved.value) return void props.onClose()
    confirmDanger({
      title: t('accountIo.unsavedCloseTitle'),
      content: t('accountIo.unsavedCloseContent'),
      okText: t('accountIo.closeAnyway'),
      onOk: () => props.onClose()
    })
  }
  return (
    <>
      <Modal
        className="batch-create-api-key-modal kal-batch-dialog"
        open
        width="900px"
        centered
        footer={null}
        title={
          <span className="title">
            <KeyOutlined />
            {t('accountIo.batchApiKeyTitle')}
          </span>
        }
        mask={{ closable: false }}
        onCancel={() => close()}
      >
        <Alert type="info" showIcon title={t('accountIo.batchApiKeyAlert')} style={{ marginBottom: '12px' }} />
        <Input
          value={label.value}
          placeholder={t('accountIo.apiKeyNamePlaceholder')}
          maxLength={64}
          disabled={running.value}
          allowClear
          style={{ marginBottom: '12px' }}
          onChange={(event) => {
            label.value = event.target.value
          }}
        />
        <BatchSummary
          stat={stat}
          total={t('accountIo.totalAccounts', { count: stat.total })}
          pending={t('accountIo.statPending', { count: stat.pending })}
          progress={running.value
            ? t('accountIo.generatingProgress', { current: stat.ok + stat.fail + 1, total: stat.total })
            : undefined}
        />
        <BatchList ref={listRef} rows={batch.rows}>
          {(row, index) => (
            <div key={row.account.id} data-row-index={index} className={clsx('row', row.state)}>
              <div className="row-main">
                <div className="row-identity">
                  <span className="row-email">{email(row)}</span>
                  <BatchSubscriptionTag subscription={row.account.subscription} />
                </div>
                {row.apiKey ? <div className="row-key mono">{displayKey(row.apiKey)}</div> : null}
              </div>
              <div className="row-state">
                {row.state === 'pending' ? (
                  <span className="muted">{t('accountIo.rowPending')}</span>
                ) : row.state === 'running' ? (
                  <>
                    <Spin size="small" />
                    <span className="running-text">{t('accountIo.rowRunning')}</span>
                  </>
                ) : row.state === 'ok' ? (
                  <>
                    <CheckCircleFilled className="ok-icon" />
                    <span className="ok-text">{t('accountIo.rowDone')}</span>
                    <Tooltip title={t('accountIo.copyApiKey')}>
                      <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => {
                          copyOne(row)
                        }}
                      />
                    </Tooltip>
                  </>
                ) : (
                  <>
                    <CloseCircleFilled className="fail-icon" />
                    <span title={row.error} className="kal-batch-fail-text">
                      {row.error}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </BatchList>
        <div className="kal-batch-footer">
          <Button
            disabled={!stat.ok || running.value}
            icon={<CopyOutlined />}
            onClick={() => copyAll()}
          >
            {t('accountIo.copyAllCount', {
              count: stat.ok
            })}
          </Button>
          <Button
            disabled={!stat.ok || running.value}
            icon={<KeyOutlined />}
            onClick={() => openImport()}
          >
            {t('accountIo.addToApiKeys')}
          </Button>
          <span className="spacer" />
          <BatchConcurrencyInput disabled={running.value} />
          <Button onClick={() => close()}>{t('common.close')}</Button>
          {running.value ? (
            <Button
              danger
              loading={aborted.value}
              icon={!aborted.value ? <StopOutlined /> : null}
              onClick={() => abort()}
            >
              {aborted.value ? t('accountIo.aborting') : t('accountIo.abort')}
            </Button>
          ) : (
            <Button
              type="primary"
              disabled={!stat.pending && !stat.fail}
              icon={<KeyOutlined />}
              onClick={() => start()}
            >
              {started.value && stat.fail ? t('accountIo.retryFailedItems') : t('accountIo.startGenerate')}
            </Button>
          )}
        </div>
      </Modal>
      {importOpen.value ? (
        <ImportApiKeysModal
          initialText={importText.value}
          initialRegion={importRegion.value}
          zIndex={1100}
          onImported={(added) => added && (saved.value = true)}
          onClose={() => {
            importOpen.value = false
          }}
        />
      ) : null}
    </>
  )
})
