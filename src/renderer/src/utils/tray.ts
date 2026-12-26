// 托盘桥接：把当前账号摘要同步给主进程菜单，并响应菜单里的动作
import { errorMessage } from '@shared/errors'
import { useEffect, useEffectEvent } from 'react'
import { compareStructural, reaction } from 'mobx'
import { useCell, useDerived, useTaskEffect } from '@/state/hooks'
import { message } from 'antd'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { getOverviewStore } from '@/stores/overview'
import { getSettingsStore } from '@/stores/settings'
import { IDP_META, STATUS_META, formatCredits, formatQuotaValues, subscriptionLabel, tokenLife } from '@/utils/format'
import { displayEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { notifyResult } from '@/utils/notify'
import { t } from '@/i18n'
import { isTrashed } from '@shared/itemGroups'
import type { QuotaStats } from '@shared/overview'
import type { Account, TrayAction, TrayPage, TraySnapshot } from '@shared/types'

/** 托盘只接收密钥摘要，浮窗和悬停提示中均不保留完整密钥。 */
function gatewayLabel(key: string, masked: boolean): string {
  if (!key?.startsWith('ksk_')) return t('app.gatewayInUse')
  if (key.length <= 12) return 'ksk_****'
  return masked ? `ksk_****${key.slice(-4)}` : `${key.slice(0, 8)}…${key.slice(-4)}`
}

function quotaGroup(stats: QuotaStats, precision: boolean, title: string, noun: string) {
  return {
    title,
    hint: t('app.quotaBasedOn', { count: stats.validCount, noun }),
    values: formatQuotaValues(stats, precision),
    exhausted: stats.validCount > 0 && stats.available <= 0
  }
}

/** 托盘菜单里的 Token 剩余时间文案 */
function tokenLifeText(account: Account): string {
  const life = tokenLife(account.credentials.expiresAt)
  if (life.state === 'unknown') return t('common.unknown')
  if (life.state === 'expired') return t('app.statusExpired')
  return life.state === 'minutes'
    ? t('app.tokenMinutesLeft', { count: life.minutes })
    : t('app.tokenHoursLeft', { count: life.hours })
}

export function useTrayBridge(openPage: (page: TrayPage) => void): void {
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()
  const { accountStats, keyStats } = getOverviewStore()
  const settingsStore = getSettingsStore()
  const { maskAccount, maskKey } = getPrivacy()

  // 面板关闭时解除对汇总的订阅，批量刷新无需为了托盘重复遍历全表。
  const panelVisible = useCell(false)
  useEffect(() => window.api.onTrayPanelVisibility(visible => {
    panelVisible.value = visible
  }), [panelVisible])
  const quotas = useDerived(() => {
    const precision = settingsStore.settings.usagePrecision
    return {
      labels: {
        total: t('app.quotaTotal'), used: t('app.quotaUsed'),
        available: t('app.quotaAvailable'), rate: t('app.quotaUsageRate')
      },
      accounts: quotaGroup(accountStats.value.quota, precision, t('app.homeAccountQuota'), t('app.quotaNounAccount')),
      keys: quotaGroup(keyStats.value.quota, precision, t('app.homeKeyQuota'), t('app.quotaNounKey'))
    }
  })

  /** 只有「正常」且不在回收站里的账号才允许切换 */
  const isUsable = (a: Account): boolean => a.status === 'active' && !isTrashed(a)

  const snapshot = useDerived<TraySnapshot | null>(() => {
    if (!settingsStore.settings.trayEnabled) return null
    const active = accountsStore.activeAccount
    const cli = accountsStore.activeAccountCli
    const crew = accountsStore.activeAccountCrew
    const gateway = keysStore.activeKey
    const masked = maskAccount('email')
    const base: TraySnapshot = {
      // 与侧栏一致，只数正常列表里的账号，不含回收站
      total: accountsStore.liveCount,
      switchable: accountsStore.switchableCount
    }
    if (panelVisible.value) base.quotas = quotas.value
    if (settingsStore.primaryColor) base.accent = settingsStore.primaryColor
    if (cli) base.cliEmail = displayEmail(cli.email, masked)
    if (crew) base.crewEmail = displayEmail(crew.email, masked)
    if (gateway && !isTrashed(gateway)) {
      base.gateway = {
        title: t('app.homeCardKeyTitle'),
        label: gatewayLabel(gateway.key, maskKey('apiKey'))
      }
    }
    if (!active) return base

    const precision = settingsStore.settings.usagePrecision
    return {
      ...base,
      email: displayEmail(active.email, masked),
      idp: IDP_META[active.idp].text,
      subscription: subscriptionLabel(active.subscription),
      status: STATUS_META[active.status].text,
      healthy: active.status === 'active',
      usageCurrent: Number(formatCredits(active.usage.current, precision)) || 0,
      usageLimit: active.usage.limit,
      daysRemaining: active.subscription.daysRemaining,
      tokenLife: tokenLifeText(active)
    }
  })

  // 批量刷新时只在面板的实际展示内容变化后推送摘要。
  useTaskEffect(
    () =>
      reaction(
        () => snapshot.value,
        (value) => {
          if (value) void window.api.syncTray(value)
        },
        { fireImmediately: true, equals: compareStructural }
      ),
    [snapshot]
  )

  async function refreshActive(): Promise<void> {
    const active = accountsStore.activeAccount
    if (!active) return void message.info(t('app.trayNoActive'))
    if (accountsStore.overview) {
      try {
        await accountsStore.ensureRows()
      } catch (error) {
        message.error(errorMessage(error))
        return
      }
      if (accountsStore.activeAccount?.id !== active.id) return
    }
    const res = await accountsStore.checkStatus(active.id)
    notifyResult(res, { success: t('app.trayRefreshed'), failPrefix: t('app.refreshFailed') })
  }

  /** 在正常账号中轮换到下一个（回收站里的不参与） */
  async function switchNext(): Promise<void> {
    try {
      await accountsStore.ensureRows()
    } catch (error) {
      message.error(errorMessage(error))
      return
    }
    // 只在真的要切换时才生成列表
    const usable = accountsStore.accounts.filter(isUsable)
    if (usable.length === 0) return void message.info(t('app.trayNoUsable'))
    const index = usable.findIndex((a) => a.isActive)
    const next = usable[(index + 1) % usable.length]
    if (!next || next.isActive) return void message.info(t('app.trayNoOther'))
    const res = await accountsStore.switchTo(next.id)
    notifyResult(res, {
      success: t('app.traySwitched', { email: displayEmail(next.email, maskAccount('email')) }),
      failPrefix: t('app.switchFailed')
    })
  }

  const onAction = useEffectEvent((action: TrayAction) => {
    if (action === 'refresh') void refreshActive()
    else if (action === 'switch-next') void switchNext()
    else if (action === 'gateway') {
      const entry = keysStore.activeKey
      if (!entry || isTrashed(entry)) return void message.info(t('app.homeKeyEmpty'))
      keysStore.requestKeyDetail(entry.id)
      openPage('keys')
    } else if (action === 'ide' || action === 'cli' || action === 'crew') {
      const account = action === 'ide' ? accountsStore.activeAccount
        : action === 'cli' ? accountsStore.activeAccountCli : accountsStore.activeAccountCrew
      if (!account) return void message.info(t('app.trayNoActive'))
      accountsStore.requestAccountDetail(account.id)
      openPage('accounts')
    } else openPage(action)
  })
  useEffect(() => window.api.onTrayAction((action) => onAction(action)), [])
}
