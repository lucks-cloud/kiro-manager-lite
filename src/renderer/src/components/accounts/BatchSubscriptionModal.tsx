import { message, Modal, Spin, Result, Space, Button, Alert, Radio, Tag, Dropdown, Checkbox } from 'antd'
import { useCell, useDerived, useInitialLoad, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './BatchSubscriptionModal.css'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  CrownOutlined,
  DownOutlined,
  DownloadOutlined,
  ExportOutlined,
  FileExcelOutlined,
  GlobalOutlined,
  ReloadOutlined,
  StopOutlined
} from '@ant-design/icons'
import { t } from '@/i18n'
import { getSettingsStore } from '@/stores/settings'
import BatchSummary from '@/components/common/BatchSummary'
import BatchList from '@/components/common/BatchList'
import { useBatchRows, useBatchRun } from '@/utils/batchRun'
import type { BatchRow } from '@/utils/batchRows'
import BatchConcurrencyInput from '@/components/common/BatchConcurrencyInput'
import { displayEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { subscriptionLabel } from '@/utils/format'
import { freshAccount } from '@/utils/freshAccount'
import { toPlain } from '@/utils/ipc'
import { copyText } from '@/utils/ui'
import { errorMessage } from '@shared/errors'
import { DEFAULT_SETTINGS, type Account, type SubscriptionPlan } from '@shared/types'

/** 一个档位上的生成结果：成功有 url，失败有 error */
interface PlanResult {
  url?: string
  error?: string
}
interface Row extends BatchRow {
  account: Account
  /** 当前档位的链接 */
  url?: string
  /** 各档位生成过的结果，按 subscriptionType 存；换档位时从这里还原 */
  results: Record<string, PlanResult>
}

type Props = {
  accounts: Account[]

  onClose: () => void
}

/** 可复制的字段，顺序即复制时的顺序；邮箱写完整值，不做隐私打码，与 txt 下载一致 */
const COPY_FIELDS: {
  key: string
  label: string
  text: (row: Row) => string
}[] = [
  {
    key: 'email',
    get label() {
      return t('common.email')
    },
    text: (row) => row.account.email
  },
  {
    key: 'url',
    get label() {
      return t('accountForms.subscriptionLink')
    },
    text: (row) => row.url ?? ''
  }
]

export default observer(function BatchSubscriptionModal(props: Props) {
  const settingsStore = getSettingsStore()
  const { maskAccount } = getPrivacy()

  const batch = useBatchRows<Row>(() =>
    props.accounts.map((account) => ({
      account,
      state: 'pending',
      results: {}
    }))
  )
  const plans = useSnapshot<SubscriptionPlan[]>([])
  const planType = useCell('')
  const plansLoading = useCell(true)
  const plansError = useCell('')
  /** 查档位时正在为第一个账号续期 Token，加载文案据此切换 */
  const refreshingToken = useCell(false)
  const { stat, setState } = batch
  const { listRef, running, aborted, started, start, abort, stopSilently } = useBatchRun({
    batch,
    messageKey: 'batch-subscription-abort',
    concurrency: () => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency,
    async runOne(row) {
      // 结果记在开始生成时的档位名下（生成期间档位不能切换，这里也不依赖这一点）
      const type = planType.value
      try {
        const res = await window.api.createSubscriptionCheckout(
          toPlain(await freshAccount(row.account)),
          type,
          true
        )
        if (res.success && res.data?.url) {
          setState(row, 'ok', { url: res.data.url })
        } else {
          setState(row, 'fail', { error: res.error || t('accountForms.batchSubGenerateFailed') })
        }
      } catch (cause) {
        // 自己接住异常，失败原因才能一并记进这个档位的结果
        setState(row, 'fail', { error: errorMessage(cause) })
      }
      row.results[type] =
        row.state === 'ok'
          ? {
              url: row.url
            }
          : {
              error: row.error
            }
    }
  })
  const generatedRows = () => batch.rows.filter((row) => row.state === 'ok' && row.url)
  /** 没有已生成的链接、或正在生成时不给下载 */
  const noDownload = useDerived(() => !stat.ok || running.value, [props.accounts])

  /** 「更多」下拉的开合由本组件管 */
  const moreOpen = useCell(false)
  function onMorePick({ key }: { key: string | number }): void {
    moreOpen.value = false
    if (key === 'copy') copyPickerOpen.value = true
    else void download('xlsx')
  }

  // 复制到剪贴板：先选字段

  const copyPickerOpen = useCell(false)
  /** 勾选的字段，默认全选；弹窗开着期间保留上次的选择 */
  const copyKeys = useCell<string[]>(() => COPY_FIELDS.map((field) => field.key))
  const copyOptions = useDerived(() =>
    COPY_FIELDS.map((field) => ({
      label: field.label,
      value: field.key
    }))
  )
  const copyTip = useDerived(() =>
    t('accountForms.batchSubCopyTip', {
      fields: COPY_FIELDS.map((field) => field.label).join(' → ')
    })
  )

  /** 一行一个账号，字段之间用 ---- 连接，与 txt 下载同一种写法；末尾不带换行，粘贴时不会多出空行 */
  function copyLinks(): void {
    const list = generatedRows()
    const fields = COPY_FIELDS.filter((field) => copyKeys.value.includes(field.key))
    if (!list.length || !fields.length) return
    copyText(
      list.map((row) => fields.map((field) => field.text(row)).join('----')).join('\n'),
      t('accountForms.batchSubCopied', {
        count: list.length
      })
    )
    copyPickerOpen.value = false
  }
  const planTitle = useDerived(() => plans.value.find((p) => p.subscriptionType === planType.value)?.title ?? '')
  function email(account: Account): string {
    return displayEmail(account.email, maskAccount('email'))
  }
  function priceText(plan: SubscriptionPlan): string {
    if (plan.amount <= 0) return t('accountForms.free')
    return `${plan.currency === 'USD' ? '$' : ''}${plan.amount}${plan.currency === 'USD' ? '' : ` ${plan.currency}`}`
  }

  /** 用勾选的第一个账号查一次可开通档位 */
  async function loadPlans(): Promise<void> {
    const first = batch.rows[0]?.account
    plansError.value = ''
    if (!first) {
      plansLoading.value = false
      plansError.value = t('accountForms.batchSubNoAccount')
      return
    }
    plansLoading.value = true
    try {
      const account = await freshAccount(first, (v) => (refreshingToken.value = v))
      const res = await window.api.listSubscriptionPlans(toPlain(account))
      if (!res.success || !res.data) {
        plansError.value = res.error || t('accountForms.batchSubPlansFailed')
        return
      }
      // 免费档没有结算链接，不列出来
      plans.value = res.data.filter((plan) => plan.amount > 0)
      planType.value = plans.value[0]?.subscriptionType ?? ''
      if (!plans.value.length) plansError.value = t('accountForms.noPlansReturned')
    } catch (cause) {
      plansError.value = errorMessage(cause)
    } finally {
      plansLoading.value = false
    }
  }
  useInitialLoad(loadPlans)

  /**
   * 换档位：按新档位还原每个账号上次的结果，没生成过的回到待生成。
   * 切回生成过的档位，链接和失败原因都还在，「重试失败项」也只跑那个档位上失败的账号。
   */
  function onPlanChange(): void {
    const type = planType.value
    batch.reset(batch.rows.map(({ account, results }) => {
      const result = results[type]
      return {
        account, results, url: result?.url, error: result?.error,
        state: result?.url ? 'ok' : result?.error ? 'fail' : 'pending'
      }
    }))
  }

  /**
   * 点链接弹出的菜单：
   * - copy：复制链接
   * - app：用内置浏览器打开，窗口标题带上档位与账号，几个账号同时开也分得清
   * - system：用系统默认浏览器打开
   */
  async function onLinkAction(row: Row, key: string | number): Promise<void> {
    const url = row.url
    if (!url) return
    if (key === 'copy') {
      copyText(url, t('accountForms.batchSubLinkCopied'))
      return
    }
    const res =
      key === 'app'
        ? await window.api.openInAppBrowser(
            url,
            t('accountForms.batchSubWindowTitle', {
              plan: planTitle.value,
              email: row.account.email
            })
          )
        : await window.api.openExternal(url)
    if (!res.success) message.error(res.error || t('accountForms.batchSubOpenLinkFailed'))
  }

  /**
   * 下载已生成的链接。
   * - txt：一行一个 `邮箱----链接`，可以直接粘到别处
   * - xlsx：两列「邮箱 / 订阅链接」，链接列是可点击的超链接
   */
  async function download(kind: 'txt' | 'xlsx'): Promise<void> {
    const rows = generatedRows()
    if (!rows.length) return
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
    const plan = planTitle.value.replace(/[^\w+]+/g, '_') || 'plan'
    const filename = `${t('accountForms.batchSubFilename', {
      plan,
      count: rows.length,
      stamp
    })}.${kind}`
    const res =
      kind === 'txt'
        ? await window.api.exportToFile(
            `${rows.map((row) => `${row.account.email}----${row.url}`).join('\n')}\n`,
            filename
          )
        : await window.api.exportToXlsx(
            {
              name: t('accountForms.subscriptionLink'),
              columns: [
                {
                  title: t('common.email'),
                  width: 36
                },
                // Stripe 结算链接很长，列宽给大些，打开就能看到一长段
                {
                  title: t('accountForms.subscriptionLink'),
                  width: 180,
                  format: 'link'
                }
              ],
              rows: rows.map((row) => [row.account.email, row.url ?? null])
            },
            filename
          )
    if (!res.success) return void message.error(res.error || t('accountForms.batchSubDownloadFailed'))
    if (res.data?.saved)
      message.success(
        t('accountForms.batchSubExported', {
          count: rows.length
        })
      )
  }
  function close(): void {
    stopSilently()
    props.onClose()
  }
  return (
    <Modal
      className="batch-subscription-modal kal-batch-dialog"
      open
      width="760px"
      centered
      footer={null}
      title={
        <span className="title">
          <CrownOutlined />
          {t('accountForms.batchSubTitle')}
        </span>
      }
      mask={{ closable: !running.value }}
      onCancel={() => close()}
    >
      {plansLoading.value ? (
        <div className="stage">
          <Spin size="large" />
          <span className="stage-text muted">
            {refreshingToken.value
              ? t('accountForms.batchSubRenewingFirst')
              : t('accountForms.batchSubLoadingPlans')}
          </span>
        </div>
      ) : plansError.value ? (
        <div className="stage">
          <Result
            status="error"
            title={t('accountForms.batchSubPlansQueryFailed')}
            subTitle={plansError.value}
            extra={
              <Space>
                <Button onClick={() => close()}>{t('common.close')}</Button>
                <Button type="primary" icon={<ReloadOutlined />} onClick={() => loadPlans()}>
                  {t('common.retry')}
                </Button>
              </Space>
            }
          />
        </div>
      ) : (
        <>
          <Alert type="info" showIcon title={t('accountForms.batchSubAlert')} style={{ marginBottom: '12px' }} />
          <div className="plan-bar">
            <div className="plan-label">{t('accountForms.batchSubPlanType')}</div>
            <Radio.Group
              value={planType.value}
              disabled={running.value}
              className="plan-options"
              onChange={(event) => {
                planType.value = event.target.value
                onPlanChange()
              }}
            >
              {plans.value.map((plan) => (
                <Radio key={plan.subscriptionType} value={plan.subscriptionType}>
                  <span className="plan-option">
                    <span className="plan-title">{plan.title}</span>
                    <span className="plan-price muted">
                      {priceText(plan)} / {plan.billingInterval}
                    </span>
                  </span>
                </Radio>
              ))}
            </Radio.Group>
          </div>
          <BatchSummary
            stat={stat}
            total={t('accountForms.batchSubTotal', { count: stat.total })}
            pending={t('accountForms.batchSubStatPending', { count: stat.pending })}
            progress={running.value
              ? t('accountForms.batchSubProgress', { current: stat.ok + stat.fail + 1, total: stat.total })
              : undefined}
          />
          <BatchList ref={listRef} rows={batch.rows}>
            {(row, index) => (
              <div key={row.account.id} data-row-index={index} className={clsx('row', row.state)}>
                <div className="row-main">
                  <div className="row-email">
                    {email(row.account)}{' '}
                    <Tag variant="filled" className="kal-batch-tier-tag">
                      {subscriptionLabel(row.account.subscription)}
                    </Tag>
                  </div>
                  {row.url ? (
                    <Dropdown
                      trigger={['click']}
                      placement="bottomLeft"
                      menu={{
                        onClick: (info: { key: string | number }) => onLinkAction(row, info.key),
                        items: [
                          {
                            key: 'copy',
                            label: (
                              <>
                                <CopyOutlined />
                                {t('accountForms.batchSubCopyLink')}
                              </>
                            )
                          },
                          {
                            key: 'app',
                            label: (
                              <>
                                <GlobalOutlined />
                                {t('accountForms.openInAppBrowser')}
                              </>
                            )
                          },
                          {
                            key: 'system',
                            label: (
                              <>
                                <ExportOutlined />
                                {t('accountForms.openInSystemBrowser')}
                              </>
                            )
                          }
                        ]
                      }}
                    >
                      <a
                        href={row.url}
                        title={row.url}
                        className="row-url mono"
                        onClick={(event) => {
                          event.preventDefault()
                        }}
                      >
                        {row.url}
                      </a>
                    </Dropdown>
                  ) : null}
                </div>
                <div className="kal-batch-row-state">
                  {row.state === 'pending' ? (
                    <span className="muted">{t('accountForms.batchSubPending')}</span>
                  ) : row.state === 'running' ? (
                    <>
                      <Spin size="small" />
                      <span className="running-text">{t('accountForms.batchSubRunning')}</span>
                    </>
                  ) : row.state === 'ok' ? (
                    <>
                      <CheckCircleFilled className="ok-icon" />
                      <span className="ok-text">{t('accountForms.batchSubDone')}</span>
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
            <Space.Compact size={settingsStore.compactSize}>
              <Button
                disabled={noDownload.value}
                icon={<DownloadOutlined />}
                onClick={() => {
                  download('txt')
                }}
              >
                {t('accountForms.batchSubDownloadTxt', {
                  count: stat.ok
                })}
              </Button>
              <Dropdown
                open={moreOpen.value}
                disabled={noDownload.value}
                placement="topRight"
                trigger={['click']}
                menu={{
                  onClick: onMorePick,
                  items: [
                    {
                      key: 'xlsx',
                      label: (
                        <>
                          <FileExcelOutlined />{' '}
                          {t('accountForms.batchSubDownloadXlsx', {
                            count: stat.ok
                          })}
                        </>
                      )
                    },
                    {
                      key: 'copy',
                      label: (
                        <>
                          <CopyOutlined />{' '}
                          {t('accountForms.batchSubCopyToClipboard', {
                            count: stat.ok
                          })}
                        </>
                      )
                    }
                  ]
                }}
                onOpenChange={(event) => {
                  moreOpen.value = event
                }}
              >
                <Button
                  disabled={noDownload.value}
                  aria-label={t('accountForms.batchSubPickFormat')}
                  icon={<DownOutlined />}
                />
              </Dropdown>
            </Space.Compact>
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
                {aborted.value ? t('accountForms.batchSubAborting') : t('accountForms.batchSubAbort')}
              </Button>
            ) : (
              <Button
                type="primary"
                disabled={!planType.value || (!stat.pending && !stat.fail)}
                icon={<CrownOutlined />}
                onClick={() => start()}
              >
                {started.value && stat.fail
                  ? t('accountForms.batchSubRetryFailed')
                  : t('accountForms.batchSubStart')}
              </Button>
            )}
          </div>
        </>
      )}
      <Modal
        className="batch-subscription-modal kal-batch-dialog"
        open={copyPickerOpen.value}
        title={t('accountForms.batchSubCopyPickerTitle', {
          count: stat.ok
        })}
        centered
        width="420px"
        okText={t('common.copy')}
        okButtonProps={{
          disabled: !copyKeys.value.length
        }}
        onOk={() => copyLinks()}
        onCancel={() => {
          copyPickerOpen.value = false
        }}
      >
        <p className="muted copy-tip">{copyTip.value}</p>
        <Checkbox.Group
          value={copyKeys.value}
          options={copyOptions.value}
          className="copy-fields"
          onChange={(event) => {
            copyKeys.value = event
          }}
        />
      </Modal>
    </Modal>
  )
})
