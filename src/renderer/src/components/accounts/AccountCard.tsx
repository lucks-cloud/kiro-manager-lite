import { derive } from '@/state/cell'
import { type ChangeEvent, type PointerEventHandler, useMemo, useState, useRef, useLayoutEffect, Fragment } from 'react'
import { Dropdown, Tag } from 'antd'
import { useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import {
  CardIconView,
  CalendarOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  GlobalOutlined,
  KeyOutlined,
  LoginOutlined,
  LogoutOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  type CardIcon
} from '@/components/common/cardIcons'
import clsx from 'clsx'
import './AccountCard.css'
import { LoadingOutlined } from '@ant-design/icons'
import { usageBarStyle } from '@/components/common/usageBar'
import CardError from '@/components/common/CardError'
import CardTipButton from '@/components/common/CardTipButton'
import { getAccountsStore } from '@/stores/accounts'
import { getCardDisplay } from '@/utils/cardDisplay'
import CardGroupTags from '@/components/common/CardGroupTags'
import CardModelCountTag from '@/components/common/CardModelCountTag'
import {
  IDP_META,
  STATUS_META,
  subscriptionMeta,
  formatCheckedAt,
  formatCreditsPair,
  formatDate,
  formatDateTime,
  tokenLife,
  usageColor,
  usagePercentText
} from '@/utils/format'
import { displayEmail, displayName, displayNote } from '@/utils/display'
import { now, useExpiryClock } from '@/utils/now'
import { t } from '@/i18n'
import type { Account, AccountDisplayMode } from '@shared/types'

type ActionKey =
  | 'switch'
  | 'cli-login'
  | 'login-all'
  | 'logout'
  | 'logout-cli'
  | 'refresh-key'
  | 'refresh-usage'
  | 'copy-token'
  | 'test'
  | 'create-api-key'
  | 'portal'
  | 'edit'
  | 'remove'

interface MenuEntry {
  key: ActionKey
  label: string
  icon: CardIcon
  /** 危险项（退出登录）以红色呈现 */
  danger?: boolean
}

interface CardAction {
  /** 列表项的稳定标识；菜单型按钮自身不对应某个动作 */
  id: string
  title: string
  icon: CardIcon
  /** 普通按钮点击后派发的动作 */
  action?: ActionKey
  /** 菜单型按钮的子项，与 action 互斥 */
  menu?: MenuEntry[]
  danger?: boolean
  color?: string
}

/**
 * 登录 / 退出下拉：IDE 与 Kiro CLI 各一项，按该端当前是否使用此账号分别呈现「登录」或「退出」。
 * 两端都还不是此账号时再给一个「全部登录」一键写入两端。
 */
function loginMenu(ide: boolean, cli: boolean): MenuEntry[] {
  const entries: MenuEntry[] = [
    ide
      ? { key: 'logout', label: t('accounts.cardLogoutIde'), icon: LogoutOutlined, danger: true }
      : { key: 'switch', label: t('accounts.cardLoginIde'), icon: LoginOutlined },
    cli
      ? { key: 'logout-cli', label: t('accounts.cardLogoutCli'), icon: CodeOutlined, danger: true }
      : // 不按 kiro-cli 的安装情况置灰：点击后先在弹窗里做安装检测，没装时给出安装指引
        { key: 'cli-login', label: t('accounts.cardLoginCli'), icon: CodeOutlined }
  ]
  // 仅当两端都未登录时显示全部登录。
  if (!ide && !cli) {
    entries.push({ key: 'login-all', label: t('accounts.cardLoginAll'), icon: ThunderboltOutlined })
  }
  return entries
}

/**
 * 首个按钮始终是「登录 / 退出」下拉：使用中（任一端）标绿、图标用退出态，
 * 完全未登录时用登录图标。各端的登录 / 退出在下拉里按端切换。
 */
function actionsFor(ide: boolean, cli: boolean) {
  const inUse = ide || cli
  return derive<CardAction[]>(() => [
    {
      id: 'login',
      title: t('accounts.cardLoginMenu'),
      icon: inUse ? LogoutOutlined : LoginOutlined,
      color: inUse ? '#52c41a' : undefined,
      menu: loginMenu(ide, cli)
    },
    {
      id: 'refresh',
      title: t('common.refresh'),
      icon: SyncOutlined,
      menu: [
        { key: 'refresh-key', label: t('accounts.cardRefreshKey'), icon: KeyOutlined },
        { key: 'refresh-usage', label: t('accounts.cardRefreshUsage'), icon: SyncOutlined }
      ]
    },
    { id: 'copy-token', action: 'copy-token', title: t('accounts.cardCopyToken'), icon: CopyOutlined },
    { id: 'test', action: 'test', title: t('accounts.cardTest'), icon: ThunderboltOutlined },
    { id: 'create-api-key', action: 'create-api-key', title: t('accounts.cardApiKey'), icon: KeyOutlined },
    { id: 'portal', action: 'portal', title: t('accounts.cardPortal'), icon: GlobalOutlined },
    { id: 'edit', action: 'edit', title: t('common.edit'), icon: EditOutlined },
    { id: 'remove', action: 'remove', title: t('common.delete'), icon: DeleteOutlined, danger: true }
  ])
}

// 只按 IDE 与 CLI 的使用状态区分菜单。文案跟随语言变化，不保留账号或卡片实例。
const inactive = actionsFor(false, false)
const ideOnly = actionsFor(true, false)
const cliOnly = actionsFor(false, true)
const both = actionsFor(true, true)
const manageTip = derive(() => t('accounts.cardManageSubscription'))

type Props = {
  account: Account
  selected: boolean

  /** 右键菜单正作用于这张卡片（菜单打开期间高亮，关掉即恢复） */
  contextActive?: boolean

  /** 正在进行中的操作，只让对应按钮转圈 */
  busyAction?: string | null

  /**
   * 展示形态。三种形态共用同一份 DOM，差异全部交给 CSS：
   * 结构不分叉，改一处文案 / 加一个动作按钮不必在三处 JSX 里各改一遍。
   */
  mode?: AccountDisplayMode

  onToggleSelect: (id: string, checked: boolean) => void
  onDetailPress: PointerEventHandler
  onDetail: (account: Account) => void
  onEdit: (account: Account) => void
  onRemove: (account: Account) => void
  onSwitch: (account: Account) => void
  /** 写入命令行版 kiro-cli 的凭证库（KiroCrew 读同一套） */
  onCliLogin: (account: Account) => void
  /** 依次写入 Kiro IDE 与 kiro-cli */
  onLoginAll: (account: Account) => void
  /** 退出 Kiro IDE 登录（清理 IDE 凭证） */
  onLogout: (account: Account) => void
  /** 退出 Kiro CLI / KiroCrew 登录（清理 kiro-cli 凭证） */
  onLogoutCli: (account: Account) => void
  onRefreshKey: (account: Account) => void
  onRefreshUsage: (account: Account) => void
  onCopyToken: (account: Account) => void
  onTest: (account: Account) => void
  onModels: (account: Account) => void
  /** 用该账号凭证生成一个新的 Kiro API Key */
  onCreateApiKey: (account: Account) => void
  /** 用该账号凭证打开官网后台 */
  onPortal: (account: Account) => void
  /** 点订阅标签：管理订阅或开通订阅 */
  onSubscription: (account: Account) => void
  /** 点用量区域查看积分变化日志 */
  onUsage: (account: Account) => void
  /** 右键整卡：原生事件 + 本卡账号，菜单由父组件统一渲染 */
  onContextMenu: (event: MouseEvent, account: Account) => void
}

export default observer(function AccountCard(props: Props) {
  const mode = props.mode ?? 'card'
  const busy = !!props.busyAction
  const { isActive, isActiveCli } = props.account
  const actions = (isActive ? (isActiveCli ? both : ideOnly) : isActiveCli ? cliOnly : inactive).value
  // 原生按钮始终保留焦点和标题。悬停满 Dropdown 默认的 150ms 才挂载
  // 弹层与定位监听。移出触发区、移入菜单的延迟仍由 Dropdown 处理。
  const [openMenu, setOpenMenu] = useState('')
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; item: CardAction } | null>(null)
  function cancelHover(): void {
    if (pending.current) clearTimeout(pending.current.timer)
    pending.current = null
  }
  function queueMenu(item: CardAction): void {
    cancelHover()
    if (busy && !isLoading(item)) return
    const timer = setTimeout(() => {
      pending.current = null
      setOpenMenu(item.id)
    }, 150)
    pending.current = { timer, item }
  }
  function closeMenu(): void {
    cancelHover()
    setOpenMenu('')
  }
  // 滚动复用时同时作废尚未弹出的菜单，防止旧操作落到新账号。
  useChange(props.account.id, closeMenu)
  // 同一按钮加载期间仍可使用。刷新结束不能打断用户正在进行的悬停。
  useChange(props.busyAction, (action) => {
    if (!action) return
    if (pending.current && !isLoading(pending.current.item)) cancelHover()
    if (openMenu && !actions.some((item) => item.id === openMenu && isLoading(item))) setOpenMenu('')
  })
  useLayoutEffect(
    () => () => {
      cancelHover()
    },
    []
  )

  // 由卡片传回账号或 ID，父组件可以在所有可见卡片间复用同一组事件处理函数。
  const accountsStore = getAccountsStore()
  const { accountMask: mask, precision } = getCardDisplay()

  // 同一张卡片的身份文字一起更新。选中、悬停和时钟变化不重新打码。
  const fields = mask.value
  const precise = precision.value
  const identity = useMemo(() => {
    const account = props.account
    return {
      email: displayEmail(account.email, fields.email),
      nickname: displayName(account, fields.nickname),
      note: displayNote(account.note, fields.note)
    }
  }, [props.account, fields])

  // 账号用量条先取整到百分比，再按可见竖条数取整。列表模式保留 28 根。
  const meter = useMemo(() => {
    const usage = props.account.usage
    const ratio = usage.percentUsed || 0
    const percent = Math.min(100, Math.round(ratio * 100))
    const segments = mode === 'list' ? 28 : 40
    return {
      percent,
      text: usagePercentText(ratio),
      color: usageColor(ratio),
      segments,
      filled: Math.round((percent / 100) * segments),
      credits: formatCreditsPair(usage.current, usage.limit, precise)
    }
  }, [precise, props.account, mode])

  // 行复用只替换账号对象时，时间戳没变就沿用当前卡片的日期和提示。
  const checkedAt = props.account.lastCheckedAt

  /** 用量与积分的更新时间：当天显示时分秒，跨天补上年月日 */
  const usageUpdatedAt = useDerived(() => formatCheckedAt(checkedAt, now.value), [checkedAt])

  /** 悬停提示里的完整更新时间，用量块、标题行与底部那行共用 */
  const updatedTitle = useDerived(
    () =>
      t('accounts.cardUpdatedTitle', {
        time: formatDateTime(checkedAt)
      }),
    [checkedAt]
  )
  const usageTitle = useDerived(
    () =>
      t('accounts.cardUsageTitle', {
        updated: updatedTitle.value
      }),
    [checkedAt]
  )
  const badges = useDerived(() => {
    const account = props.account
    const subscription = subscriptionMeta(account.subscription.type)
    const title = account.subscription.title?.trim().replace(/^kiro(?:[\s_-]+|$)/i, '')
    return {
      status: STATUS_META[account.status],
      idp: IDP_META[account.idp],
      subscription,
      subscriptionText: title || subscription.text
    }
  }, [props.account])

  /** 额度明细行：基础 / 试用 / 奖励，各自带到期时间 */
  const quota = useDerived(() => {
    const { usage, subscription } = props.account
    const p = precision.value
    const rows: {
      key: string
      color: string
      label: string
      value: string
      expiry?: string
    }[] = []
    if (usage.baseLimit) {
      rows.push({
        key: 'base',
        color: '#1677ff',
        label: t('accounts.cardQuotaBase'),
        value: formatCreditsPair(usage.baseCurrent, usage.baseLimit, p),
        expiry: usage.nextResetDate ? formatDate(usage.nextResetDate) : undefined
      })
    }
    if (usage.freeTrialLimit) {
      rows.push({
        key: 'trial',
        color: '#722ed1',
        label: t('accounts.cardQuotaTrial'),
        value: formatCreditsPair(usage.freeTrialCurrent, usage.freeTrialLimit, p),
        expiry: usage.freeTrialExpiry ? formatDate(usage.freeTrialExpiry) : undefined
      })
    }
    usage.bonuses?.forEach((bonus, i) => {
      rows.push({
        key: `bonus-${i}-${bonus.code}`,
        color: '#13c2c2',
        label: bonus.name || t('accounts.cardQuotaBonus'),
        value: formatCreditsPair(bonus.current, bonus.limit, p),
        expiry: bonus.expiresAt ? formatDate(bonus.expiresAt) : undefined
      })
    })
    return {
      rows,
      daysRemaining: subscription.daysRemaining,
      expiry: formatDate(subscription.expiresAt ?? usage.nextResetDate)
    }
  }, [props.account])

  /** Access Token 剩余有效期，不足 10 分钟时标黄提醒；text 是整句（含「Token」前缀） */
  const expiresAt = props.account.credentials.expiresAt
  const expiryClock = useExpiryClock(() => expiresAt)
  const tokenState = useDerived(() => {
    const life = tokenLife(expiresAt, 'round', expiryClock.value)
    switch (life.state) {
      case 'unknown':
        return {
          text: t('accounts.cardTokenUnknown'),
          warn: true
        }
      case 'expired':
        return {
          text: t('accounts.cardTokenExpired'),
          warn: true
        }
      case 'minutes':
        return {
          text: t('accounts.cardTokenMinutes', {
            count: life.minutes
          }),
          warn: life.minutes < 10
        }
      default:
        return {
          text: t('accounts.cardTokenHours', {
            count: life.hours
          }),
          warn: false
        }
    }
  }, [expiresAt, expiryClock])
  /** 菜单型按钮的加载态取自其任一子动作 */
  function isLoading(item: CardAction): boolean {
    return (
      !!props.busyAction &&
      (item.menu ? item.menu.some((entry) => props.busyAction === entry.key) : props.busyAction === item.action)
    )
  }

  function trigger(key: ActionKey | 'detail' | 'subscription' | 'usage'): void {
    const handlers = {
      switch: props.onSwitch,
      'cli-login': props.onCliLogin,
      'login-all': props.onLoginAll,
      logout: props.onLogout,
      'logout-cli': props.onLogoutCli,
      'refresh-key': props.onRefreshKey,
      'refresh-usage': props.onRefreshUsage,
      'copy-token': props.onCopyToken,
      test: props.onTest,
      'create-api-key': props.onCreateApiKey,
      portal: props.onPortal,
      edit: props.onEdit,
      remove: props.onRemove,
      detail: props.onDetail,
      subscription: props.onSubscription,
      usage: props.onUsage
    }
    handlers[key](props.account)
  }
  function onCheckChange(e: ChangeEvent<HTMLInputElement>): void {
    props.onToggleSelect(props.account.id, (e.target as HTMLInputElement).checked)
  }
  function onContextMenu(e: React.MouseEvent): void {
    props.onContextMenu(e.nativeEvent, props.account)
  }

  /**
   * 整卡点击 = 勾选 / 取消勾选。
   *
   * 只靠那个 16px 的复选框的话，勾几十个账号很折磨。
   * 有自己语义的区域（身份区开详情、用量块开积分变化、右下角动作按钮、复选框本身）
   * 各自调用 stopPropagation 拦下事件，剩下的空白与标签、额度、报错行都落到这里。
   */
  function onCardClick(): void {
    props.onToggleSelect(props.account.id, !props.selected)
  }
  return (
    <div
      className={clsx('account-card', [
        `mode-${mode}`,
        {
          'is-selected': props.selected,
          'is-active': props.account.isActive,
          'is-active-cli': props.account.isActiveCli,
          'is-context': props.contextActive
        }
      ])}
      onClick={() => onCardClick()}
      onContextMenu={onContextMenu}
    >
      <div className="card-head">
        <label
          className="card-selection"
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          <input
            type="checkbox"
            checked={props.selected}
            aria-label={t('common.select') + ' ' + identity.email}
            onChange={onCheckChange}
          />
        </label>
        <div
          className="identity"
          onPointerDown={props.onDetailPress}
          onClick={(event) => {
            event.stopPropagation()
            trigger('detail')
          }}
        >
          <span title={fields.email ? undefined : props.account.email} className="email">
            {identity.email}
          </span>
          <span className="nickname">{identity.nickname}</span>
        </div>
        <span className="head-tags">
          {props.account.isActive ? (
            <Tag color={'green'} className="head-tag">
              {t('accounts.cardIdeInUse')}
            </Tag>
          ) : null}
          {props.account.isActiveCli ? (
            <Tag color={'blue'} className="head-tag">
              {t('accounts.cardCliInUse')}
            </Tag>
          ) : null}
          <Tag color={badges.value.status.color} className="status-tag">
            {badges.value.status.text}
          </Tag>
        </span>
        <span
          title={props.account.note && !fields.note ? props.account.note : undefined}
          className="note"
          onPointerDown={props.onDetailPress}
          onClick={(event) => {
            event.stopPropagation()
            trigger('detail')
          }}
        >
          {t('accounts.cardNote', {
            note: identity.note || '-'
          })}
        </span>
      </div>
      <div className="tag-row">
        <CardTipButton
          itemId={props.account.id}
          title={manageTip.value}
          className="subscription-tag"
          onClick={(event) => {
            event.stopPropagation()
            trigger('subscription')
          }}
        >
          <Tag color={badges.value.subscription.color} variant="filled">
            {badges.value.subscriptionText}
          </Tag>
        </CardTipButton>
        <Tag color={badges.value.idp.color} variant="filled">
          {badges.value.idp.text}
        </Tag>
        <CardModelCountTag item={props.account} onOpen={props.onModels} />
        <CardGroupTags
          source={accountsStore}
          item={props.account}
          hidden={fields.group}
          hint="accounts.cardGroupTitle"
        />
      </div>
      <div
        title={usageTitle.value}
        className="usage-block"
        onClick={(event) => {
          event.stopPropagation()
          trigger('usage')
        }}
      >
        <div className="usage-head">
          {mode === 'card' ? (
            <span className="usage-title">
              <span className="muted">{t('accounts.cardUsageLabel')}</span>
              <span title={updatedTitle.value} className="usage-updated muted">
                {usageUpdatedAt.value}
              </span>
            </span>
          ) : null}
          <strong
            className="usage-percent"
            style={{
              color: meter.color
            }}
          >
            {meter.text}
            <small>%</small>
          </strong>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={meter.percent}
          className="usage-bars segmented-usage"
          style={usageBarStyle(meter.color, meter.segments, meter.filled)}
        />
        <div className="usage-foot">
          <span className="usage-number">{meter.credits}</span>
          {mode === 'card' ? (
            <span className="muted">
              <CardIconView icon={CalendarOutlined} />{' '}
              {t('accounts.cardResetOn', {
                date: formatDate(props.account.usage.nextResetDate)
              })}
            </span>
          ) : (
            <span title={updatedTitle.value} className="muted">
              <CardIconView icon={ClockCircleOutlined} /> {usageUpdatedAt.value}
            </span>
          )}
        </div>
      </div>
      {mode === 'card' ? (
        <div className="quota-block">
          {quota.value.rows.map((row) => (
            <div key={row.key} className="quota-row">
              <span
                className="dot"
                style={{
                  background: row.color
                }}
              />
              <span className="quota-label muted">{row.label}</span>
              <span className="quota-value">{row.value}</span>
              {row.expiry ? (
                <span className="quota-expiry muted">
                  {t('accounts.cardQuotaUntil', {
                    date: row.expiry
                  })}
                </span>
              ) : null}
            </div>
          ))}
          <div className="quota-row">
            <span className="dot" style={{ background: '#fa8c16' }} />
            <span className="quota-label muted">{t('accounts.cardQuotaSubscription')}</span>
            <span className="quota-value">
              {quota.value.daysRemaining !== undefined
                ? t('accounts.cardDaysLeft', {
                    days: quota.value.daysRemaining
                  })
                : t('accounts.cardPeriodUnknown')}
            </span>
            <span className="quota-expiry muted">
              {t('accounts.cardExpiresOn', {
                date: quota.value.expiry
              })}
            </span>
          </div>
        </div>
      ) : null}
      {props.account.lastError ? <CardError key={props.account.id} text={props.account.lastError} /> : null}
      <div className="card-foot">
        <div className="meta">
          <span className={tokenState.value.warn ? 'warn' : 'muted'}>
            <CardIconView icon={ClockCircleOutlined} /> {tokenState.value.text}
          </span>
        </div>
        <div
          className="action-row"
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          {actions.map((item) => (
            <Fragment key={item.id}>
              {item.menu ? (
                <button
                  type="button"
                  title={item.title}
                  aria-label={item.title}
                  aria-haspopup="menu"
                  aria-expanded={openMenu === item.id}
                  disabled={busy && !isLoading(item)}
                  className="action-btn card-action-icon menu-button"
                  style={
                    item.color
                      ? {
                          color: item.color
                        }
                      : undefined
                  }
                  onMouseEnter={() => {
                    queueMenu(item)
                  }}
                  onMouseLeave={cancelHover}
                >
                  {isLoading(item) ? <LoadingOutlined /> : <CardIconView icon={item.icon} />}
                  {openMenu === item.id ? (
                    <Dropdown
                      open
                      menu={{
                        items: item.menu.map((entry) => ({
                          key: entry.key,
                          danger: entry.danger,
                          icon: <CardIconView icon={entry.icon} />,
                          label: entry.label,
                          onClick: () => {
                            closeMenu()
                            trigger(entry.key)
                          }
                        }))
                      }}
                      onOpenChange={(event) => {
                        if (!event) setOpenMenu((current) => (current === item.id ? '' : current))
                      }}
                    >
                      <span aria-hidden="true" className="menu-anchor" />
                    </Dropdown>
                  ) : null}
                </button>
              ) : (
                <CardTipButton
                  itemId={props.account.id}
                  aria-label={item.title}
                  title={item.title}
                  disabled={busy}
                  className={clsx('action-btn card-action-icon', {
                    danger: item.danger
                  })}
                  onClick={() => {
                    item.action && trigger(item.action)
                  }}
                >
                  {isLoading(item) ? <LoadingOutlined /> : <CardIconView icon={item.icon} />}
                </CardTipButton>
              )}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  )
})
