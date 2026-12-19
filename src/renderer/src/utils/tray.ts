// 托盘桥接：把当前账号摘要同步给主进程菜单，并响应菜单里的动作
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useAccountsStore } from '@/stores/accounts'
import { useSettingsStore } from '@/stores/settings'
import { IDP_META, STATUS_META, formatCredits, subscriptionLabel, tokenLife } from '@/utils/format'
import { displayEmail } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { notifyResult } from '@/utils/notify'
import { t } from '@/i18n'
import { isTrashed } from '@shared/itemGroups'
import type { Account, TrayAction, TraySnapshot } from '@shared/types'

/** 托盘菜单里的 Token 剩余时间文案 */
function tokenLifeText(account: Account): string {
  const life = tokenLife(account.credentials.expiresAt)
  if (life.state === 'unknown') return t('common.unknown')
  if (life.state === 'expired') return t('app.statusExpired')
  return life.state === 'minutes'
    ? t('app.tokenMinutesLeft', { count: life.minutes })
    : t('app.tokenHoursLeft', { count: life.hours })
}

export function useTrayBridge(): void {
  const accountsStore = useAccountsStore()
  const settingsStore = useSettingsStore()
  const { maskAccount } = usePrivacy()

  /** 只有「正常」且不在回收站里的账号才允许切换 */
  const isUsable = (a: Account): boolean => a.status === 'active' && !isTrashed(a)

  /** 可切换的账号数（正常且不是当前账号）：只计数，不为每次账号通知分配中间数组 */
  const switchableCount = computed(() => {
    if (accountsStore.overview) {
      const active = accountsStore.activeAccount
      return accountsStore.overview.normal - (active && isUsable(active) ? 1 : 0)
    }
    let count = 0
    for (const a of accountsStore.accounts) {
      if (isUsable(a) && !a.isActive) count++
    }
    return count
  })

  const snapshot = computed<TraySnapshot | null>(() => {
    if (!settingsStore.settings.trayEnabled) return null
    const active = accountsStore.activeAccount
    const base: TraySnapshot = {
      // 与侧栏一致，只数正常列表里的账号，不含回收站
      total: accountsStore.liveCount,
      switchable: switchableCount.value
    }
    if (!active) return base

    const precision = settingsStore.settings.usagePrecision
    return {
      ...base,
      email: displayEmail(active.email, maskAccount('email')),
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

  /*
   * 账号列表任何一处变化（批量刷新时每个号一次）都会让 snapshot 重算出一个新对象，
   * 但托盘菜单只关心这几项摘要。内容没变就不发 IPC，免得主进程反复重建菜单。
   * snapshot 每次都是新的扁平对象，不需要 deep。
   */
  let lastSent = ''
  watch(
    snapshot,
    (value) => {
      if (!value) {
        lastSent = ''
        return
      }
      const text = JSON.stringify(value)
      if (text === lastSent) return
      lastSent = text
      void window.api.syncTray(value)
    },
    { immediate: true }
  )

  async function refreshActive(): Promise<void> {
    const active = accountsStore.activeAccount
    if (!active) return void message.info(t('app.trayNoActive'))
    if (accountsStore.overview) {
      try {
        await accountsStore.ensureRows()
      } catch (error) {
        message.error((error as Error).message)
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
      message.error((error as Error).message)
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
      success: t('app.traySwitched', { email: next.email }),
      failPrefix: t('app.switchFailed')
    })
  }

  let unsubscribe: (() => void) | null = null

  onMounted(() => {
    unsubscribe = window.api.onTrayAction((action: TrayAction) => {
      if (action === 'refresh') void refreshActive()
      else if (action === 'switch-next') void switchNext()
    })
  })

  onUnmounted(() => {
    unsubscribe?.()
    unsubscribe = null
  })
}
