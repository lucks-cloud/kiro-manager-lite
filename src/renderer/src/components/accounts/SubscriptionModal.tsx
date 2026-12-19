import { message, Modal, Spin, Result, Space, Button, Tag } from 'antd'
import { useCell, useDerived, useInitialLoad, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './SubscriptionModal.css'
import { CopyOutlined, CreditCardOutlined, ShoppingCartOutlined, SyncOutlined } from '@ant-design/icons'
import { t } from '@/i18n'
import { freshAccount as ensureFreshAccount } from '@/utils/freshAccount'
import { copyText } from '@/utils/ui'
import { toPlain } from '@/utils/ipc'
import { errorMessage } from '@shared/errors'
import type { Account, SubscriptionPlan } from '@shared/types'

type Props = {
  account: Account

  onClose: () => void
}

export default observer(function SubscriptionModal(props: Props) {
  const loading = useCell(true)
  const refreshingToken = useCell(false)
  const error = useCell('')
  const plans = useSnapshot<SubscriptionPlan[]>([])
  const disclaimer = useCell<string[]>([])

  /** 正在请求链接的 `档位:动作`，同一时刻只让被点的那个按钮转圈 */
  const busy = useCell('')

  /** 当前套餐：接口回的原始订阅类型能直接对上档位的 subscriptionType */
  const currentType = useDerived(() => props.account.subscription.rawType || '', [props.account])

  /** 门户接口要未过期的 token，按需续期（见 utils/freshAccount） */
  function freshAccount(): Promise<Account> {
    return ensureFreshAccount(props.account, (v) => (refreshingToken.value = v))
  }

  /**
   * 查订阅入口。已订阅的账号直接开账单页并关掉弹窗，
   * 未订阅的账号留下档位列表。
   */
  async function load(): Promise<void> {
    loading.value = true
    error.value = ''
    try {
      const res = await window.api.getSubscriptionEntry(toPlain(await freshAccount()))
      if (!res.success || !res.data) {
        error.value = res.error || t('accountForms.subQueryFailed')
        return
      }
      const entry = res.data
      if (entry.manageUrl) {
        const opened = await window.api.openInAppBrowser(
          entry.manageUrl,
          t('accountForms.subManageWindowTitle', {
            email: props.account.email
          })
        )
        if (!opened.success) {
          error.value = opened.error || t('accountForms.subOpenBillingFailed')
          return
        }
        message.success(t('accountForms.subBillingOpened'))
        props.onClose()
        return
      }
      plans.value = entry.plans
      disclaimer.value = entry.disclaimer
      if (!entry.plans.length) error.value = t('accountForms.noPlansReturned')
    } catch (e) {
      // 续期失败也走同一个失败态，用户点重试即可重来
      error.value = errorMessage(e)
    } finally {
      loading.value = false
    }
  }
  useInitialLoad(load)
  function priceText(plan: SubscriptionPlan): string {
    if (plan.amount <= 0) return t('accountForms.free')
    // 接口给的是 USD / per month 这种拆开的字段，这里拼成一句
    return `${plan.currency === 'USD' ? '$' : ''}${plan.amount}${plan.currency === 'USD' ? '' : ` ${plan.currency}`}`
  }

  /** 生成结算链接；失败统一提示，成功后交给调用方决定打开还是复制 */
  async function checkoutUrl(plan: SubscriptionPlan, action: string): Promise<string> {
    if (busy.value) return ''
    busy.value = `${plan.subscriptionType}:${action}`
    try {
      const res = await window.api.createSubscriptionCheckout(toPlain(await freshAccount()), plan.subscriptionType)
      if (!res.success || !res.data?.url) {
        message.error(res.error || t('accountForms.subCheckoutFailed'))
        return ''
      }
      return res.data.url
    } catch (e) {
      message.error(errorMessage(e))
      return ''
    } finally {
      busy.value = ''
    }
  }
  async function openCheckout(plan: SubscriptionPlan): Promise<void> {
    const url = await checkoutUrl(plan, 'open')
    if (!url) return
    const res = await window.api.openInAppBrowser(
      url,
      t('accountForms.subCheckoutWindowTitle', {
        plan: plan.title,
        email: props.account.email
      })
    )
    if (!res.success) return void message.error(res.error || t('accountForms.subOpenCheckoutFailed'))
    message.success(t('accountForms.subCheckoutOpened'))
  }
  async function copyCheckout(plan: SubscriptionPlan): Promise<void> {
    const url = await checkoutUrl(plan, 'copy')
    if (!url) return
    copyText(url, t('accountForms.subCheckoutCopied'))
  }
  return (
    <Modal
      className="subscription-modal"
      open
      centered
      width="820px"
      footer={null}
      title={
        <span className="modal-title">
          <CreditCardOutlined /> {t('accountForms.subTitle')}
        </span>
      }
      onCancel={() => {
        props.onClose()
      }}
    >
      <div className="modal-body">
        {loading.value ? (
          <div className="stage">
            <Spin size="large" />
            <span className="stage-text muted">
              {refreshingToken.value ? t('accountForms.renewingToken') : t('accountForms.subLoading')}
            </span>
          </div>
        ) : error.value ? (
          <div className="stage">
            <Result
              status="error"
              title={t('accountForms.subQueryFailedTitle')}
              subTitle={error.value}
              extra={
                <Space>
                  <Button
                    onClick={() => {
                      props.onClose()
                    }}
                  >
                    {t('common.close')}
                  </Button>
                  <Button type="primary" icon={<SyncOutlined />} onClick={() => load()}>
                    {t('common.retry')}
                  </Button>
                </Space>
              }
            />
          </div>
        ) : (
          <>
            <p className="tip muted">
              {t('accountForms.subNoSubscriptionTip', {
                email: props.account.email
              })}
            </p>
            <div className="plan-grid">
              {plans.value.map((plan) => (
                <div
                  key={plan.subscriptionType}
                  className={clsx('plan-card', {
                    'is-current': plan.subscriptionType === currentType.value
                  })}
                >
                  <div className="plan-head">
                    <span className="plan-title">{plan.title}</span>
                    {plan.subscriptionType === currentType.value ? (
                      <Tag color="green" variant="filled">
                        {t('accountForms.subCurrentPlan')}
                      </Tag>
                    ) : null}
                  </div>
                  <div className="plan-price">
                    <strong>{priceText(plan)}</strong>
                    {plan.billingInterval ? <span className="muted">{plan.billingInterval}</span> : null}
                  </div>
                  {plan.featureHeader ? <div className="plan-feature-head muted">{plan.featureHeader}</div> : null}
                  <ul className="plan-features">
                    {plan.features.map((feature, index) => (
                      <li key={index}>{feature}</li>
                    ))}
                  </ul>
                  <Space.Compact block className="plan-actions">
                    <Button
                      type="primary"
                      block
                      disabled={plan.amount <= 0 || !!busy.value}
                      loading={busy.value === `${plan.subscriptionType}:open`}
                      icon={<ShoppingCartOutlined />}
                      onClick={() => {
                        openCheckout(plan)
                      }}
                    >
                      {plan.amount <= 0 ? t('accountForms.subNoPayment') : t('accountForms.subCheckout')}
                    </Button>
                    <Button
                      disabled={plan.amount <= 0 || !!busy.value}
                      loading={busy.value === `${plan.subscriptionType}:copy`}
                      title={t('accountForms.subCopyOnlyTip')}
                      icon={<CopyOutlined />}
                      onClick={() => {
                        copyCheckout(plan)
                      }}
                    />
                  </Space.Compact>
                </div>
              ))}
            </div>
            {disclaimer.value.length ? (
              <ul className="plan-disclaimer muted">
                {disclaimer.value.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  )
})
