import { message, Drawer, Dropdown, Button, Tooltip, Alert, Descriptions, Tag, Space } from 'antd'
import { type ComponentType as Component } from 'react'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { BonusDetails, UsageBar } from '@/components/common/DetailUsage'
import './AccountDetailDrawer.css'
import {
  CodeOutlined,
  CopyOutlined,
  DownOutlined,
  UploadOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  GlobalOutlined,
  LoginOutlined,
  LogoutOutlined,
  ThunderboltOutlined
} from '@ant-design/icons'
import ExportAccountsModal from '@/components/accounts/ExportAccountsModal'
import { locale, t } from '@/i18n'
import type { LanguageCode } from '@shared/i18n'
import { getAccountsStore, type AccountLoginAction } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import {
  IDP_META,
  STATUS_META,
  subscriptionMeta,
  formatCreditsPair,
  formatDate,
  formatDateTime,
  subscriptionLabel
} from '@/utils/format'
import { displayEmail, displayName, displayNote } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { toPlain } from '@/utils/ipc'
import { freshAccount } from '@/utils/freshAccount'
import { copyText } from '@/utils/ui'
import { notifyResult } from '@/utils/notify'
import { errorMessage } from '@shared/errors'
import { regionLabel } from '@shared/regions'
import type { Account } from '@shared/types'
// 登录按钮组
interface LoginButton {
  action: AccountLoginAction
  label: string
  icon: Component
  primary?: boolean
  danger?: boolean
}

/** 规则与账号卡片的「登录 / 退出」下拉一致；状态直接读 store 里的最新账号，登录 / 退出后立即跟着变 */

type Props = {
  account: Account | null

  /** 列表页该账号正在进行的操作（与卡片同一份），登录按钮据此转圈 */
  busyAction?: string | null

  onClose: () => void
  onLogin: (action: AccountLoginAction, account: Account) => void
}

/** 按各语言按钮宽度设置抽屉最小宽度，避免操作区换行。 */
const DRAWER_WIDTH: Record<LanguageCode, number> = {
  'zh-CN': 720,
  'zh-TW': 720,
  ko: 760,
  en: 820,
  ja: 850,
  vi: 900
}

export default observer(function AccountDetailDrawer(props: Props) {
  const accountsStore = getAccountsStore()
  const settingsStore = getSettingsStore()
  const showSecrets = useCell(false)
  const busy = useCell(false)
  const exportOpen = useCell(false)
  const portalOpening = useCell(false)

  // 列表里的行对象在 store 更新后会被替换，这里始终取最新副本
  const account = useDerived(
    () => (props.account ? (accountsStore.get(props.account.id) ?? props.account) : null),
    [props.account]
  )
  const precision = useDerived(() => settingsStore.settings.usagePrecision)

  const { maskAccount } = getPrivacy()
  const email = useDerived(() => displayEmail(account.value?.email ?? '', maskAccount('email')), [props.account])

  /** 备注同样跟随隐私打码，否则卡片遮住了、点开详情又露出来 */
  const note = useDerived(() => displayNote(account.value?.note, maskAccount('note')), [props.account])

  /** 昵称跟随打码 */
  const nickname = useDerived(() => {
    const a = account.value
    if (!a) return '-'
    if (maskAccount('nickname')) return displayName(a, true)
    return a.nickname || '-'
  }, [props.account])

  /** 窄窗口下退回视口的 92%，避免抽屉宽过窗口本身 */
  const drawerWidth = useDerived(() => Math.min(DRAWER_WIDTH[locale.value], Math.round(window.innerWidth * 0.92)))
  /** 值右侧多了「复制」按钮，内容列更挤；label 不换行，避免「User ID」被压成两行 */
  const labelStyle = {
    whiteSpace: 'nowrap'
  } as const
  const tokenExpiry = useDerived(() => {
    const expiresAt = account.value?.credentials.expiresAt
    if (!expiresAt)
      return {
        text: '-',
        expired: false
      }
    const expired = expiresAt <= Date.now()
    const minutes = Math.round((expiresAt - Date.now()) / 60_000)
    return {
      text: expired
        ? t('accountForms.detailTokenExpired', {
            time: formatDateTime(expiresAt)
          })
        : t('accountForms.detailTokenExpiresIn', {
            time: formatDateTime(expiresAt),
            minutes
          }),
      expired
    }
  }, [props.account])
  function mask(value?: string): string {
    if (!value) return '-'
    if (showSecrets.value) return value
    return `${value.slice(0, 8)}${'•'.repeat(24)}${value.slice(-6)}`
  }

  /** 注册密码单独的显隐开关，与凭证区互不影响 */
  const showPassword = useCell(false)

  /**
   * 遮挡注册密码：只露首尾各一位，中间固定 8 个星号。
   * 中间位数与真实长度无关，避免从展示长度反推出密码位数。
   */
  function maskPassword(value?: string): string {
    if (!value) return '-'
    if (showPassword.value) return value
    const first = value.slice(0, 1)
    const last = value.length > 1 ? value.slice(-1) : ''
    return `${first}${'*'.repeat(8)}${last}`
  }
  function copy(label: string, value?: string): void {
    if (!value)
      return void message.warning(
        t('common.emptyValue', {
          label
        })
      )
    copyText(
      value,
      t('common.copiedLabel', {
        label
      })
    )
  }

  /** 凭证区展示的字段，顺序即界面顺序 */
  const credentialFields = useDerived(() => {
    const target = account.value
    if (!target) return []
    return [
      {
        label: 'Access Token',
        value: target.credentials.accessToken
      },
      {
        label: 'Refresh Token',
        value: target.credentials.refreshToken
      },
      {
        label: 'Client ID',
        value: target.credentials.clientId
      },
      {
        label: 'Client Secret',
        value: target.credentials.clientSecret
      },
      {
        label: 'Profile ARN',
        value: target.profileArn || target.credentials.profileArn
      }
    ]
  }, [props.account])

  /**
   * 用该账号凭证在私密窗口打开官网后台。
   * 官网靠注入的 AccessToken cookie 认身份，token 过期打开就是未登录，所以先按需续期一次。
   */
  async function openPortal(): Promise<void> {
    const target = account.value
    if (!target) return
    portalOpening.value = true
    try {
      // 响应式代理无法结构化克隆，过 IPC 前先剥成普通对象
      const res = await window.api.openAccountPortal(toPlain(await freshAccount(target)))
      if (!res.success) return void message.error(res.error || t('accountForms.detailOpenPortalFailed'))
    } catch (cause) {
      message.error(errorMessage(cause))
    } finally {
      portalOpening.value = false
    }
  }
  async function act(kind: 'refresh' | 'check'): Promise<void> {
    const target = account.value
    if (!target) return
    busy.value = true
    try {
      if (kind === 'refresh') {
        notifyResult(await accountsStore.refreshToken(target.id), {
          success: t('accountForms.detailTokenRefreshed')
        })
      } else {
        notifyResult(await accountsStore.checkStatus(target.id), {
          success: t('accountForms.detailUsageUpdated')
        })
      }
    } finally {
      busy.value = false
    }
  }

  const loginButtons = useDerived<LoginButton[]>(() => {
    const a = account.value
    if (!a) return []
    const buttons: LoginButton[] = [
      a.isActive
        ? {
            action: 'logout',
            label: t('accountForms.detailLogoutIde'),
            icon: LogoutOutlined,
            danger: true
          }
        : {
            action: 'switch',
            label: t('accountForms.detailLoginIde'),
            icon: LoginOutlined,
            primary: true
          },
      a.isActiveCli
        ? {
            action: 'logout-cli',
            label: t('accountForms.detailLogoutCli'),
            icon: CodeOutlined,
            danger: true
          }
        : {
            action: 'cli-login',
            label: t('accountForms.detailLoginCli'),
            icon: CodeOutlined,
            primary: true
          }
    ]
    if (!a.isActive && !a.isActiveCli) {
      buttons.push({
        action: 'login-all',
        label: t('accountForms.detailLoginAll'),
        icon: ThunderboltOutlined,
        primary: true
      })
    }
    return buttons
  }, [props.account])
  function onLoginMenu({ key }: { key: string | number }): void {
    if (account.value) props.onLogin(String(key) as AccountLoginAction, account.value)
  }

  /** 任一登录动作进行中时，「快捷登录」转圈并禁用，避免两端同时写 */
  const loginBusy = useDerived(
    () => ['switch', 'cli-login', 'login-all', 'logout', 'logout-cli'].includes(props.busyAction ?? ''),
    [props.busyAction]
  )
  const currentAccount = account.value
  return (
    <Drawer
      className="account-detail-drawer"
      open={!!currentAccount}
      title={email.value || t('accountForms.detailTitle')}
      size={drawerWidth.value}
      placement="right"
      footer={
        currentAccount ? (
          <div className="drawer-footer">
            <Dropdown
              trigger={['click']}
              placement="topLeft"
              disabled={loginBusy.value}
              menu={{
                onClick: onLoginMenu,
                items: loginButtons.value.map((item) => ({
                  key: item.action,
                  danger: item.danger,
                  icon: <item.icon />,
                  label: item.label
                }))
              }}
            >
              <Button type="primary" loading={loginBusy.value} icon={<LoginOutlined />}>
                {t('accountForms.detailQuickLogin')} <DownOutlined />
              </Button>
            </Dropdown>
            <div className="footer-actions">
              <Button
                loading={busy.value}
                onClick={() => {
                  act('refresh')
                }}
              >
                {t('accountForms.detailRefreshToken')}
              </Button>
              <Button
                loading={busy.value}
                onClick={() => {
                  act('check')
                }}
              >
                {t('accountForms.detailRefreshUsage')}
              </Button>
              <Tooltip title={t('accountForms.detailOpenPortalTip')}>
                <Button loading={portalOpening.value} icon={<GlobalOutlined />} onClick={() => openPortal()}>
                  {t('accountForms.detailOpenPortal')}
                </Button>
              </Tooltip>
              <Button
                icon={<UploadOutlined />}
                onClick={() => {
                  exportOpen.value = true
                }}
              >
                {t('common.export')}
              </Button>
            </div>
          </div>
        ) : null
      }
      onClose={() => {
        props.onClose()
      }}
    >
      {currentAccount ? (
        <>
          {currentAccount.lastError ? (
            <Alert type="error" showIcon title={currentAccount.lastError} style={{ marginBottom: '16px' }} />
          ) : null}
          <div className="section-title">{t('accountForms.detailBasicInfo')}</div>
          <Descriptions
            column={1}
            size="small"
            bordered
            styles={{ label: labelStyle }}
            style={{ marginBottom: '18px' }}
          >
            <Descriptions.Item label={t('common.status')}>
              <Tag color={STATUS_META[currentAccount.status].color}>{STATUS_META[currentAccount.status].text}</Tag>
              {currentAccount.isActive ? <Tag color="green">{t('accountForms.detailIdeInUse')}</Tag> : null}
              {currentAccount.isActiveCli ? <Tag color="blue">{t('accountForms.detailCliInUse')}</Tag> : null}
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.signInMethod')}>
              <Space size={6} align="center" wrap>
                <Tag color={IDP_META[currentAccount.idp].color}>{IDP_META[currentAccount.idp].text}</Tag>
                {currentAccount.credentials.authMethod ? (
                  <span className="muted">{currentAccount.credentials.authMethod}</span>
                ) : null}
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label={t('common.email')}>
              {currentAccount.email ? (
                <div className="cell-row">
                  <span
                    title={t('accountForms.detailClickToCopy')}
                    className="cell-value copy-text"
                    onClick={() => {
                      copy(t('common.email'), currentAccount.email)
                    }}
                  >
                    {email.value}
                  </span>
                  <Button
                    type="link"
                    size="small"
                    icon={<CopyOutlined />}
                    className="cell-action"
                    onClick={() => {
                      copy(t('common.email'), currentAccount.email)
                    }}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
              ) : (
                <span>-</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.nickname')}>{nickname.value}</Descriptions.Item>
            <Descriptions.Item label={t('common.note')}>{note.value || '-'}</Descriptions.Item>
            <Descriptions.Item label="User ID">
              {currentAccount.userId ? (
                <div className="cell-row">
                  <span
                    title={t('accountForms.detailClickToCopy')}
                    className="cell-value mono copy-text"
                    onClick={() => {
                      copy('User ID', currentAccount.userId)
                    }}
                  >
                    {currentAccount.userId}
                  </span>
                  <Button
                    type="link"
                    size="small"
                    icon={<CopyOutlined />}
                    className="cell-action"
                    onClick={() => {
                      copy('User ID', currentAccount.userId)
                    }}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
              ) : (
                <span className="mono">-</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.region')}>
              {currentAccount.credentials.region ? (
                <div className="cell-row">
                  <span className="cell-value">{regionLabel(currentAccount.credentials.region)}</span>
                  <Button
                    type="link"
                    size="small"
                    icon={<CopyOutlined />}
                    className="cell-action"
                    onClick={() => {
                      copy(t('accountForms.region'), currentAccount.credentials.region)
                    }}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
              ) : (
                <span>-</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.registerPassword')}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span className="mono">{maskPassword(currentAccount.password)}</span>
                {currentAccount.password ? (
                  <Space size={0}>
                    <Button
                      type="link"
                      size="small"
                      icon={showPassword.value ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                      onClick={() => {
                        showPassword.value = !showPassword.value
                      }}
                    >
                      {showPassword.value ? t('common.hide') : t('common.show')}
                    </Button>
                    <Button
                      type="link"
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() => {
                        copy(t('accountForms.registerPassword'), currentAccount.password)
                      }}
                    >
                      {t('common.copy')}
                    </Button>
                  </Space>
                ) : null}
              </div>
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.detailCreatedAt')}>
              {formatDateTime(currentAccount.createdAt)}
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.detailLastChecked')}>
              {formatDateTime(currentAccount.lastCheckedAt)}
            </Descriptions.Item>
          </Descriptions>
          <div className="section-title">{t('accountForms.detailSubscription')}</div>
          <Descriptions column={1} size="small" bordered style={{ marginBottom: '18px' }}>
            <Descriptions.Item label={t('accountForms.detailPlan')}>
              <Tag color={subscriptionMeta(currentAccount.subscription.type).color}>
                {subscriptionLabel(currentAccount.subscription)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.detailRawType')}>
              <span className="mono">{currentAccount.subscription.rawType || '-'}</span>
            </Descriptions.Item>
            <Descriptions.Item label={t('accountForms.detailNextReset')}>
              {formatDate(currentAccount.usage.nextResetDate)}{' '}
              {currentAccount.subscription.daysRemaining !== undefined ? (
                <span className="muted">
                  {t('accountForms.detailDaysLater', {
                    days: currentAccount.subscription.daysRemaining
                  })}
                </span>
              ) : null}
            </Descriptions.Item>
          </Descriptions>
          <div className="section-title">{t('accountForms.detailCreditsUsage')}</div>
          <UsageBar ratio={currentAccount.usage.percentUsed || 0} />
          <p className="muted" style={{ margin: '4px 0 12px' }}>
            {t('accountForms.detailCreditsTotal', {
              amount: formatCreditsPair(currentAccount.usage.current, currentAccount.usage.limit, precision.value),
              unit: currentAccount.usage.resourceDetail?.displayNamePlural || 'Credits'
            })}
          </p>
          <Descriptions column={1} size="small" bordered style={{ marginBottom: '18px' }}>
            <Descriptions.Item label={t('accountForms.detailBaseQuota')}>
              {formatCreditsPair(
                currentAccount.usage.baseCurrent,
                currentAccount.usage.baseLimit,
                precision.value
              )}
            </Descriptions.Item>
            {currentAccount.usage.freeTrialLimit ? (
              <Descriptions.Item label={t('accountForms.detailTrialQuota')}>
                {formatCreditsPair(
                  currentAccount.usage.freeTrialCurrent,
                  currentAccount.usage.freeTrialLimit,
                  precision.value
                )}{' '}
                {currentAccount.usage.freeTrialExpiry ? (
                  <span className="muted">
                    {t('accountForms.detailExpiresOn', {
                      date: formatDate(currentAccount.usage.freeTrialExpiry)
                    })}
                  </span>
                ) : null}
              </Descriptions.Item>
            ) : null}
            {(currentAccount.usage.bonuses || []).map((bonus) => (
              <Descriptions.Item
                key={bonus.code || bonus.name}
                label={bonus.name || t('accountForms.detailBonusQuota')}
              >
                <BonusDetails bonus={bonus} precision={precision.value} expiresKey="accountForms.detailExpiresOn" />
              </Descriptions.Item>
            ))}
            {currentAccount.usage.resourceDetail?.overageRate ? (
              <Descriptions.Item label={t('accountForms.detailOverageRate')}>
                {currentAccount.usage.resourceDetail.currency} {currentAccount.usage.resourceDetail.overageRate} /{' '}
                {currentAccount.usage.resourceDetail.unit}{' '}
                <Tag color={currentAccount.usage.resourceDetail.overageEnabled ? 'orange' : 'default'}>
                  {currentAccount.usage.resourceDetail.overageEnabled ? t('common.enabled') : t('common.disabled')}
                </Tag>
              </Descriptions.Item>
            ) : null}
          </Descriptions>
          <div className="section-title" style={{ marginTop: '6px' }}>
            {t('accountForms.detailCredentials')}{' '}
            <Button
              type="link"
              size="small"
              icon={showSecrets.value ? <EyeInvisibleOutlined /> : <EyeOutlined />}
              onClick={() => {
                showSecrets.value = !showSecrets.value
              }}
            >
              {showSecrets.value ? t('common.hide') : t('common.show')}
            </Button>
          </div>
          <Alert
            type={tokenExpiry.value.expired ? 'warning' : 'info'}
            showIcon
            title={t('accountForms.detailTokenValidUntil', {
              time: tokenExpiry.value.text
            })}
            style={{ marginBottom: '10px' }}
          />
          <Space size={10} style={{ width: '100%' }} orientation="vertical">
            {credentialFields.value.map((field) => (
              <div key={field.label}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="muted" style={{ fontSize: '12px' }}>
                    {field.label}
                  </span>
                  <Button
                    type="link"
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={() => {
                      copy(field.label, field.value)
                    }}
                  >
                    {t('common.copy')}
                  </Button>
                </div>
                <div
                  title={t('accountForms.detailClickToCopy')}
                  className="token-box mono copy-box"
                  onClick={() => {
                    copy(field.label, field.value)
                  }}
                >
                  {mask(field.value)}
                </div>
              </div>
            ))}
          </Space>
          {exportOpen.value ? (
            <ExportAccountsModal
              open={exportOpen.value}
              selectedIds={[currentAccount.id]}
              onOpenChange={(event) => {
                exportOpen.value = event
              }}
            />
          ) : null}
        </>
      ) : null}
    </Drawer>
  )
})
