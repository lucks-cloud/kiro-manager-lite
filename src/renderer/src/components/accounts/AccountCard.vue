<script lang="ts">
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
  /** v-for 用的稳定标识；菜单型按钮自身不对应某个动作 */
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
  // 只有两端都未登录时才提供「全部登录」；任一端已登录就不再出现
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
  return computed<CardAction[]>(() => [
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
const manageTip = computed(() => t('accounts.cardManageSubscription'))
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { LoadingOutlined } from '@ant-design/icons-vue'
import { usageBarStyle } from '@/components/common/usageBar'
import CardError from '@/components/common/CardError.vue'
import {
  CalendarOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  GlobalOutlined,
  InfoCircleOutlined,
  KeyOutlined,
  LoginOutlined,
  LogoutOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  vCardIcon,
  type CardIcon
} from '@/components/common/cardIcons'
import { useAccountsStore } from '@/stores/accounts'
import { useCardDisplay, useTagClass } from '@/composables/useCardStyles'
import {
  IDP_META,
  STATUS_META,
  subscriptionMeta,
  formatCheckedAt,
  formatCreditsPair,
  formatDate,
  formatDateTime,
  subscriptionLabel,
  tokenLife,
  usageColor,
  usagePercentText
} from '@/utils/format'
import { displayEmail, displayName, displayNote } from '@/utils/display'
import { now, useExpiryClock } from '@/utils/now'
import { locale, t } from '@/i18n'
import type { Account, AccountDisplayMode } from '@shared/types'

const props = withDefaults(
  defineProps<{
    account: Account
    selected: boolean
    /** 右键菜单正作用于这张卡片（菜单打开期间高亮，关掉即恢复） */
    contextActive?: boolean
    /** 正在进行中的操作，只让对应按钮转圈 */
    busyAction?: string | null
    /**
     * 展示形态。三种形态共用同一份 DOM，差异全部交给 CSS：
     * 结构不分叉，改一处文案 / 加一个动作按钮不必在三个模板里各改一遍。
     */
    mode?: AccountDisplayMode
  }>(),
  { busyAction: null, mode: 'card' }
)

const busy = computed(() => !!props.busyAction)
// 原生按钮始终保留焦点和标题。悬停满 Dropdown 默认的 150ms 才挂载
// 弹层与定位监听。移出触发区、移入菜单的延迟仍由 Dropdown 处理。
const openMenu = ref('')
let menuTimer: ReturnType<typeof setTimeout> | undefined
function cancelHover(): void {
  clearTimeout(menuTimer)
  menuTimer = undefined
}
function queueMenu(item: CardAction): void {
  cancelHover()
  if (busy.value && !isLoading(item)) return
  menuTimer = setTimeout(() => {
    menuTimer = undefined
    if (!busy.value || isLoading(item)) openMenu.value = item.id
  }, 150)
}
function closeMenu(): void {
  cancelHover()
  openMenu.value = ''
}
// 滚动复用时同时作废尚未弹出的菜单，防止旧操作落到新账号。
watch(() => props.account.id, closeMenu)
// 同一按钮加载期间仍可使用。刷新结束不能打断用户正在进行的悬停。
watch(() => props.busyAction, action => {
  if (action && openMenu.value && !actions.value.some(item => item.id === openMenu.value && isLoading(item))) {
    closeMenu()
  }
})
onBeforeUnmount(cancelHover)

/*
 * 所有事件都把本卡片的账号（或 id）作为参数带出去。
 * 这样父组件可以直接绑定稳定的方法引用，不必在虚拟滚动插槽里写
 * `@xxx="() => fn(item.account)"` —— 内联箭头函数每次渲染都是新对象，
 * 会让每张可见卡片在列表任何变化时都被判定 props 变了而整卡重新 patch。
 */
const emit = defineEmits<{
  'toggle-select': [id: string, checked: boolean]
  detail: [account: Account]
  edit: [account: Account]
  remove: [account: Account]
  switch: [account: Account]
  /** 写入命令行版 kiro-cli 的凭证库（KiroCrew 读同一套） */
  'cli-login': [account: Account]
  /** 依次写入 Kiro IDE 与 kiro-cli */
  'login-all': [account: Account]
  /** 退出 Kiro IDE 登录（清理 IDE 凭证） */
  logout: [account: Account]
  /** 退出 Kiro CLI / KiroCrew 登录（清理 kiro-cli 凭证） */
  'logout-cli': [account: Account]
  'refresh-key': [account: Account]
  'refresh-usage': [account: Account]
  'copy-token': [account: Account]
  test: [account: Account]
  /** 用该账号凭证生成一个新的 Kiro API Key */
  'create-api-key': [account: Account]
  /** 用该账号凭证打开官网后台 */
  portal: [account: Account]
  /** 点订阅标签：管理订阅或开通订阅 */
  subscription: [account: Account]
  /** 点用量区域查看积分变化日志 */
  usage: [account: Account]
  /** 右键整卡：原生事件 + 本卡账号，菜单由父组件统一渲染 */
  contextmenu: [event: MouseEvent, account: Account]
}>()

const accountsStore = useAccountsStore()
const { tagClass, tagTheme } = useTagClass()
const { accountMask: mask, precision, groupTags } = useCardDisplay()

// 同一张卡片的身份文字一起更新。选中、悬停和时钟变化不重新打码。
const identity = computed(() => {
  const account = props.account
  const fields = mask.value
  return {
    email: displayEmail(account.email, fields.email),
    nickname: displayName(account, fields.nickname),
    note: displayNote(account.note, fields.note)
  }
})

/** 所属分组（按分组顺序）；已被删除的分组不显示 */
const tags = groupTags(accountsStore, () => props.account, mask, 'accounts.cardGroupTitle')

// 账号用量条先取整到百分比，再按可见竖条数取整。列表模式保留 28 根。
const meter = computed(() => {
  const usage = props.account.usage
  const ratio = usage.percentUsed || 0
  const percent = Math.min(100, Math.round(ratio * 100))
  const segments = props.mode === 'list' ? 28 : 40
  return {
    percent,
    text: usagePercentText(ratio),
    color: usageColor(ratio),
    segments,
    filled: Math.round((percent / 100) * segments),
    credits: formatCreditsPair(usage.current, usage.limit, precision.value)
  }
})

// 行复用只替换账号对象时，时间戳没变就沿用当前卡片的日期和提示。
const checkedAt = computed(() => props.account.lastCheckedAt)

/** 用量与积分的更新时间：当天显示时分秒，跨天补上年月日 */
const usageUpdatedAt = computed(() => formatCheckedAt(checkedAt.value, now.value))

/** 悬停提示里的完整更新时间，用量块、标题行与底部那行共用 */
const updatedTitle = computed(() =>
  t('accounts.cardUpdatedTitle', { time: formatDateTime(checkedAt.value) })
)

const usageTitle = computed(() => t('accounts.cardUsageTitle', { updated: updatedTitle.value }))

const badges = computed(() => {
  const account = props.account
  return {
    status: STATUS_META[account.status],
    idp: IDP_META[account.idp],
    subscription: subscriptionMeta(account.subscription.type),
    subscriptionText: subscriptionLabel(account.subscription)
  }
})

/** 额度明细行：基础 / 试用 / 奖励，各自带到期时间 */
const quota = computed(() => {
  const { usage, subscription } = props.account
  const p = precision.value
  const rows: { key: string; color: string; label: string; value: string; expiry?: string }[] = []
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
})

/** Access Token 剩余有效期，不足 10 分钟时标黄提醒；text 是整句（含「Token」前缀） */
const expiresAt = computed(() => props.account.credentials.expiresAt)
const expiryClock = useExpiryClock(() => expiresAt.value)
const tokenState = computed(() => {
  const life = tokenLife(expiresAt.value, 'round', expiryClock.value)
  switch (life.state) {
    case 'unknown':
      return { text: t('accounts.cardTokenUnknown'), warn: true }
    case 'expired':
      return { text: t('accounts.cardTokenExpired'), warn: true }
    case 'minutes':
      return { text: t('accounts.cardTokenMinutes', { count: life.minutes }), warn: life.minutes < 10 }
    default:
      return { text: t('accounts.cardTokenHours', { count: life.hours }), warn: false }
  }
})

const actions = computed(() => {
  const { isActive, isActiveCli } = props.account
  if (isActive) return (isActiveCli ? both : ideOnly).value
  return (isActiveCli ? cliOnly : inactive).value
})

/** 菜单型按钮的加载态取自其任一子动作 */
function isLoading(item: CardAction): boolean {
  return !!props.busyAction && (item.menu
    ? item.menu.some(entry => props.busyAction === entry.key)
    : props.busyAction === item.action)
}

/**
 * 动作按钮统一派发。
 * emit 的重载签名不接受联合类型，这里收窄成「无参事件名」的形态再调用；
 * ActionKey 已经限定了取值范围，不会派发出未声明的事件。
 */
const emitAction = emit as (event: ActionKey | 'detail' | 'subscription' | 'usage', account: Account) => void

function trigger(key: ActionKey | 'detail' | 'subscription' | 'usage'): void {
  emitAction(key, props.account)
}

function onCheckChange(e: Event): void {
  emit('toggle-select', props.account.id, (e.target as HTMLInputElement).checked)
}

function onContextMenu(e: MouseEvent): void {
  emit('contextmenu', e, props.account)
}

/**
 * 整卡点击 = 勾选 / 取消勾选。
 *
 * 只靠那个 16px 的复选框的话，勾几十个账号很折磨。
 * 有自己语义的区域（身份区开详情、用量块开积分变化、右下角动作按钮、复选框本身）
 * 各自 @click.stop 拦下事件，剩下的空白与标签、额度、报错行都落到这里。
 */
function onCardClick(): void {
  emit('toggle-select', props.account.id, !props.selected)
}
</script>

<template>
  <div
    class="account-card"
    :class="[
      `mode-${props.mode}`,
      {
        'is-selected': props.selected,
        'is-active': props.account.isActive,
        'is-active-cli': props.account.isActiveCli,
        'is-context': props.contextActive
      }
    ]"
    @click="onCardClick"
    @contextmenu="onContextMenu"
  >
    <div class="card-head">
      <!-- 复选框自己会派发 change，再冒泡给整卡就会连着切两次，这里拦下 -->
      <label class="card-selection" @click.stop>
          <input
            type="checkbox" :checked="props.selected"
            :aria-label="$t('common.select') + ' ' + identity.email" @change="onCheckChange"
          />
        </label>
      <div class="identity" @click.stop="trigger('detail')">
        <span class="email" :title="mask.email ? undefined : props.account.email">{{ identity.email }}</span>
        <span class="nickname">{{ identity.nickname }}</span>
      </div>
      <!-- 「使用中」按端区分：Kiro IDE 绿色、Kiro CLI 蓝色，各一个标签摆右上角 -->
      <!-- 带描边：和右边的状态标签一致，无边框的实底块摆在角上显得发虚 -->
      <span
        v-memo="[locale, tagTheme, badges.status, props.account.isActive, props.account.isActiveCli]"
        class="head-tags"
      >
        <span v-if="props.account.isActive" :class="tagClass('green')" class="head-tag">{{
          $t('accounts.cardIdeInUse')
        }}</span>
        <span v-if="props.account.isActiveCli" :class="tagClass('blue')" class="head-tag">{{
          $t('accounts.cardCliInUse')
        }}</span>
        <span :class="tagClass(badges.status.color)" class="status-tag">{{ badges.status.text }}</span>
      </span>
      <!--
        备注单独占一行：左边和邮箱 / 昵称对齐（让出复选框那一列），右边一直铺到卡片边缘，
        不放进邮箱那一栏，就不会被右上角的标签挤窄。点击和邮箱 / 昵称一样打开详情。
      -->
      <span
        class="note"
        :title="props.account.note && !mask.note ? props.account.note : undefined"
        @click.stop="trigger('detail')"
      >{{ $t('accounts.cardNote', { note: identity.note || '-' }) }}</span>
    </div>

    <div
      v-memo="[tagTheme, badges.subscription, badges.subscriptionText, badges.idp, manageTip, tags]"
      class="tag-row"
    >
      <!-- 订阅操作独立于整卡勾选。 -->
      <span
        class="subscription-tag"
        :title="manageTip"
        @click.stop="trigger('subscription')"
      >
        <span :class="tagClass(badges.subscription.color, true)">
          {{ badges.subscriptionText }}
          <span v-once v-card-icon="InfoCircleOutlined" class="subscription-hint" />
        </span>
      </span>
      <span :class="tagClass(badges.idp.color, true)">{{ badges.idp.text }}</span>
      <!-- 分组标签：没分组就不显示，避免每张卡都多一个空标签；多个分组各占一个标签 -->
      <span
        v-for="(group, i) in tags"
        :key="i"
        class="group-tag"
        :class="tagClass('purple', true)"
        :title="group.title"
      >
        {{ group.name }}
      </span>
    </div>

    <!-- 更新时间在列表模式里没地方摆，挂到整块的 title 上，鼠标停一下就能看到 -->
    <div
      class="usage-block"
      :title="usageTitle"
      @click.stop="trigger('usage')"
    >
      <div class="usage-head">
        <span v-if="props.mode === 'card'" v-memo="[locale, updatedTitle, usageUpdatedAt]" class="usage-title">
          <span class="muted">{{ $t('accounts.cardUsageLabel') }}</span>
          <span class="usage-updated muted" :title="updatedTitle">
            {{ usageUpdatedAt }}
          </span>
        </span>
        <strong class="usage-percent" :style="{ color: meter.color }">
          {{ meter.text }}<small>%</small>
        </strong>
      </div>
      <div
        class="usage-bars segmented-usage"
        :style="usageBarStyle(meter.color, meter.segments, meter.filled)"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="meter.percent"
      />
      <div class="usage-foot">
        <span class="usage-number">
          {{ meter.credits }}
        </span>
        <!--
          紧凑与列表模式不显示标题那行，更新时间放在这里接在总额右侧；
          重置日期在额度明细和详情抽屉里都有，这里让位给更有时效性的更新时间。
        -->
        <span
          v-if="props.mode === 'card'"
          v-memo="[locale, props.account.usage.nextResetDate]"
          class="muted"
        >
          <span v-once v-card-icon="CalendarOutlined" />
          {{ $t('accounts.cardResetOn', { date: formatDate(props.account.usage.nextResetDate) }) }}
        </span>
        <span
          v-else
          class="muted"
          :title="updatedTitle"
        >
          <span v-once v-card-icon="ClockCircleOutlined" />
          {{ usageUpdatedAt }}
        </span>
      </div>
    </div>

    <div v-if="props.mode === 'card'" class="quota-block">
      <div v-for="row in quota.rows" :key="row.key" class="quota-row">
        <span class="dot" :style="{ background: row.color }" />
        <span class="quota-label muted">{{ row.label }}</span>
        <span class="quota-value">{{ row.value }}</span>
        <span v-if="row.expiry" class="quota-expiry muted">{{
          $t('accounts.cardQuotaUntil', { date: row.expiry })
        }}</span>
      </div>
      <div class="quota-row">
        <span class="dot" style="background: #fa8c16" />
        <span class="quota-label muted">{{ $t('accounts.cardQuotaSubscription') }}</span>
        <span class="quota-value">
          {{
            quota.daysRemaining !== undefined
              ? $t('accounts.cardDaysLeft', { days: quota.daysRemaining })
              : $t('accounts.cardPeriodUnknown')
          }}
        </span>
        <span class="quota-expiry muted">{{ $t('accounts.cardExpiresOn', { date: quota.expiry }) }}</span>
      </div>
    </div>

    <CardError v-if="props.account.lastError" :key="props.account.id" :text="props.account.lastError" />

    <div class="card-foot">
      <div v-memo="[tokenState]" class="meta">
        <span :class="tokenState.warn ? 'warn' : 'muted'">
          <span v-once v-card-icon="ClockCircleOutlined" />
          {{ tokenState.text }}
        </span>
      </div>
      <!-- 动作区整块拦下点击：按钮各有各的动作，不该顺带改勾选 -->
      <!-- 复用卡片时，事件每次从 props 取当前账号。只在操作状态或语言变化时更新按钮。 -->
      <div v-memo="[locale, openMenu, props.busyAction, props.account.isActive, props.account.isActiveCli]" class="action-row" @click.stop>
        <template v-for="item in actions" :key="item.id">
          <button
            v-if="item.menu"
            type="button"
            class="action-btn card-action-icon menu-button"
            :title="item.title"
            :aria-label="item.title"
            aria-haspopup="menu"
            :aria-expanded="openMenu === item.id"
            :style="item.color ? { color: item.color } : undefined"
            :disabled="busy && !isLoading(item)"
            @mouseenter="queueMenu(item)"
            @mouseleave="cancelHover"
          >
            <LoadingOutlined v-if="isLoading(item)" />
            <span v-else v-card-icon="item.icon" />
            <a-dropdown
              v-if="openMenu === item.id"
              open
              @open-change="!$event && openMenu === item.id && (openMenu = '')"
            >
              <span class="menu-anchor" aria-hidden="true" />
              <template #overlay>
                <a-menu>
                  <a-menu-item
                    v-for="entry in item.menu"
                    :key="entry.key"
                    :danger="entry.danger"
                    @click="closeMenu(); trigger(entry.key)"
                  >
                    <span v-card-icon="entry.icon" />
                    {{ entry.label }}
                  </a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </button>
          <button
            v-else
            type="button"
            class="action-btn card-action-icon"
            :class="{ danger: item.danger }"
            :aria-label="item.title"
            :title="item.title"
            :disabled="busy"
            @click="item.action && trigger(item.action)"
          >
            <LoadingOutlined v-if="isLoading(item)" />
            <span v-else v-card-icon="item.icon" />
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.account-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 16px 8px;
  border: 1px solid var(--kal-border);
  border-radius: 16px;
  background: var(--kal-card-bg);
  /* 整卡可点选 */
  cursor: pointer;
  /* 连着点几十张卡时不留下一片蓝色选中文字；要复制内容走详情抽屉 */
  user-select: none;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;
}

.account-card.is-selected {
  border-color: var(--kal-primary);
  box-shadow: 0 0 0 1px var(--kal-primary) inset;
}

/* 当前使用的账号：只用边框标识，背景保持和其它卡片一致 */
/* 仅 Kiro CLI 使用中用蓝边；IDE 使用中用绿边（写在后面，两端同号时取绿边优先） */
.account-card.is-active-cli {
  border-color: #1677ff;
}

.account-card.is-active {
  border-color: #52c41a;
}

/*
 * 右键菜单作用中的卡片：浅色半透明主题色边框 + 很浅的主题色底，菜单关掉即恢复。
 * 放在 is-active 之后，右键「使用中」的那张时也能看出来是它。
 * 已勾选的卡片保留实心勾选边框，只叠加底色。
 */
.account-card.is-context {
  border-color: color-mix(in srgb, var(--kal-primary) 45%, transparent);
  background-color: color-mix(in srgb, var(--kal-primary) 3%, var(--kal-card-bg));
}

.account-card.is-context.is-selected {
  border-color: var(--kal-primary);
}

/*
 * 三列网格：勾选框 | 邮箱 + 昵称 | 使用中 / 状态标签。
 * 备注在第二排，从第二列跨到最后一列：左边和邮箱对齐，右边铺到卡片边缘。
 * 用网格而不是给备注写死左外边距：复选框的尺寸随主题的控件尺寸变化，列宽自己会跟着变。
 * 两排之间不留行距，看起来和三行文字连在一起一样紧凑。
 */
.card-head {
  /* 列间距，标签之间也用它，列表模式改小 */
  --head-gap: 10px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  column-gap: var(--head-gap);
  row-gap: 0;
}

.identity {
  min-width: 0;
  cursor: pointer;
  line-height: 1.35;
}

.head-tags {
  display: flex;
  align-items: flex-start;
  gap: var(--head-gap);
}

.email,
.nickname,
.note {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.email {
  font-weight: 600;
  font-size: 13.5px;
}

.identity:hover .email {
  color: var(--kal-primary);
}

.nickname {
  font-size: 12px;
  color: var(--kal-muted);
}

/* 与昵称同为次要信息，但带「备注：」前缀区分，避免两行灰字看不出差别 */
.note {
  grid-row: 2;
  grid-column: 2 / -1;
  min-width: 0;
  font-size: 12px;
  line-height: 1.35;
  color: var(--kal-muted);
  cursor: pointer;
}

/* 右上角这几个标签：去掉 a-tag 自带的右外边距，间距交给 .head-tags 的 gap */
.status-tag,
.head-tag {
  margin: 0;
  flex: 0 0 auto;
}

/*
 * 标签排不下时自动换行：一个账号可以属于多个分组，挤在一行只能全部截成省略号。
 * 每个标签保持完整宽度，放不下就整个挪到下一行（列表模式另有单行规则，见下方）。
 */
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 0;
  min-width: 0;
}

.tag-row > * {
  flex: 0 0 auto;
}

/*
 * 分组名是用户自己填的，长度不可控：一般完整显示，
 * 只有单个名字长过整行时才截断成省略号，全名看悬停提示。
 */
.tag-row .group-tag {
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 订阅标签是个入口，给出可点的手感；其余标签保持纯展示 */
.subscription-tag {
  display: inline-flex;
  cursor: pointer;
  transition: filter 0.15s;
}

.subscription-hint {
  margin-left: 2px;
  font-size: 12px;
}

.subscription-tag:hover {
  filter: brightness(0.94);
}

.usage-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-radius: 12px;
  background: var(--kal-block-bg);
  cursor: pointer;
  transition: background 0.16s ease;
}

.usage-block:hover {
  background: var(--kal-code-bg);
}

.usage-head,
.usage-foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: 12.5px;
  gap: 8px;
}

/* 底部那行（总额 + 奖励标签 + 重置时间）统一垂直居中，三者落在同一条水平轴上 */
.usage-foot {
  align-items: center;
}

.usage-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

/* 更新时间是次要信息，字号更小，空间不足时省略 */
.usage-updated {
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usage-percent {
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  flex: 0 0 auto;
}

.usage-percent small {
  font-size: 12px;
  font-weight: 700;
  margin-left: 1px;
}

/* 分段用量条 */
.usage-bars { height: 14px; margin: 8px 0 10px; }
.usage-number {
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  line-height: 18px;
}

.usage-foot span:last-child {
  white-space: nowrap;
}

/* 额度明细 */
.quota-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--kal-block-bg);
}

.quota-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  line-height: 1.4;
}

.quota-label {
  flex: 0 0 auto;
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quota-value {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quota-expiry {
  flex: 0 0 auto;
  white-space: nowrap;
}

.dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

/*
 * 报错行。高度被钉死成确定值：18（行高）+ 5 + 5（上下 padding）= 28px，
 * 再加上卡片的竖向间距，就是一张带报错的卡比同类卡高出的部分。
 * AccountsView 的 ERROR_LINE_HEIGHT 用的就是这个 28，改这里务必同步改那边，
 * 否则虚拟滚动算出的行高会和实际差一截。
 */
.error-line {
  font-size: 11.5px;
  line-height: 18px;
  color: #ff4d4f;
  background: rgba(255, 77, 79, 0.08);
  border-radius: 8px;
  padding: 5px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: help;
}

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-top: 1px solid var(--kal-border);
  padding: 6px 0;
  margin-top: auto;
}

.meta {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  font-size: 11.5px;
  line-height: 1.4;
}

.meta > span {
  white-space: nowrap;
}

.warn {
  color: #fa8c16;
}

.action-row {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 0;
}

.action-btn {
  width: 24px;
  min-width: 24px;
  height: 24px;
  padding: 0;
}

.menu-button { position: relative; }
.menu-anchor { position: absolute; inset: 0; }

.action-btn :deep(.anticon) {
  font-size: 13px;
}

/* ============ 紧凑卡片 ============ */
/*
 * 紧凑模式整体收紧竖向间距：12px → 8px。
 *
 * 这么做而不是给底部那排加负 margin：负 margin 会顶掉基类的
 * margin-top: auto，按钮就不再钉在卡片底边，富余高度会掉到按钮下面去。
 * 而 auto 会把新腾出来的空间照单全收，所以「加空间再抵掉」也没用 ——
 * 想缩小按钮上方的间距，只能真的把 gap 调小。
 *
 * AccountsView 的行高计算按形态取这个 gap，改这里要同步改那边。
 */
.account-card.mode-compact {
  gap: 8px;
}

/* 内容本就压得紧，底部那条分隔线是多余的一道横线；自身上内边距也去掉 */
.account-card.mode-compact .card-foot {
  border-top: none;
  padding-top: 0;
}

/*
 * 用量块压成两行：百分比和柱状条同排，下面一行是总额 + 更新时间。
 * 「使用量」那行标题整行去掉。
 *
 * display: contents 把 .usage-head 这层容器从布局里摘掉，它的两个子元素
 * 直接变成 .usage-block 的 flex 项，再用 order 排位 —— 三种形态因此还是
 * 共用一份 DOM，不必为紧凑模式单写一套结构。
 */
.account-card.mode-compact .usage-block,
.account-card.mode-list .usage-block {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 8px;
  /* 柱状条那排和下面的总额之间留口气，贴太近显挤 */
  row-gap: 8px;
}

.account-card.mode-compact .usage-head,
.account-card.mode-list .usage-head {
  display: contents;
}

.account-card.mode-compact .usage-bars,
.account-card.mode-list .usage-bars {
  order: 1;
  flex: 1 1 auto;
  min-width: 60px;
  /* 竖排时靠外边距和上下拉开距离，横过来后由 column-gap 负责 */
  margin: 0;
}

.account-card.mode-compact .usage-percent,
.account-card.mode-list .usage-percent {
  order: 2;
  font-size: 16px;
}

/* 独占第二行，靠 space-between 让更新时间右对齐 */
.account-card.mode-compact .usage-foot,
.account-card.mode-list .usage-foot {
  order: 3;
  flex: 1 0 100%;
}

/* ============ 列表模式 ============ */
/*
 * 一条 = 四块：邮箱 | 标签 | 用量 | 功能区，标签那块顺带吃掉全部富余宽度。
 *
 * 用网格 + 容器查询，而不是 flex-wrap：
 * flex-wrap 只能从最后一个开始折行（功能区先掉下去），而我们要的顺序是
 * 「先掉标签，再掉用量，最后才掉功能区」—— 折行优先级和 DOM 顺序相反，
 * flex 表达不了。容器查询按卡片实际可用宽度分档，每档给一套网格摆位，
 * 于是各档之间只是重排，不会出现挤压变形或横向溢出。
 *
 * 查询的容器是 VirtualGrid 的单列画布，
 * 不用媒体查询是因为侧栏能折叠 —— 窗口宽度并不等于列表可用宽度。
 *
 * 各块宽度都用与内容无关的定值，只有标签那列是 1fr：
 * 每张卡片各自布局，只有确定值才能让各行的列位对齐，看起来像一张表。
 */
.account-card.mode-list {
  display: grid;
  /*
   * 邮箱 | 标签(吃掉富余) | 用量 | 功能区
   * 邮箱列定死 400px：富余宽度没用完时它不该跟着缩，否则窗口一变窄邮箱先被截。
   * 富余全部落在标签那一列（1fr），标签本身左对齐，多出来的宽度就是留白。
   */
  grid-template-columns: 400px minmax(190px, 1fr) 350px 320px;
  align-items: center;
  /* 块间留白靠列间距，不画分隔线 */
  column-gap: 18px;
  row-gap: 8px;
  padding: 8px 14px;
  border-radius: 12px;
}

/*
 * 每块都写死落位，不靠自动摆放。
 *
 * 这是「窄窗口下出现空白块」的根因：报错行在 DOM 里排在功能区前面，
 * 而它跨满整行、只能落到第二行；自动摆放的游标不允许回退，
 * 于是紧跟其后的功能区被推到了第三行，第一行那格就空成一块底色。
 * 写死落位后只有报错行是自动摆放，落在最后一行，谁都不受它影响。
 */
/* 第一块：勾选框 + 邮箱 / 昵称 + 使用中 / 状态标签，备注在下面单独一行 */
.account-card.mode-list .card-head {
  --head-gap: 8px;
  grid-area: 1 / 1 / 2 / 2;
  min-width: 0;
  align-items: center;
}

/*
 * 标签段：一行放不下就截断，不换行撑高整条。
 * 左右各留一点边距，把「身份 + 状态」和「订阅 / 登录方式 / 分组」两组分开，
 * 否则状态标签和订阅标签紧挨着，看起来像同一组。
 */
.account-card.mode-list .tag-row {
  grid-area: 1 / 2 / 2 / 3;
  flex-wrap: nowrap;
  min-width: 0;
  margin-left: 6px;
  overflow: hidden;
}

.account-card.mode-list .usage-block {
  grid-area: 1 / 3 / 2 / 4;
}

.account-card.mode-list .card-foot {
  grid-area: 1 / 4 / 2 / 5;
}

/*
 * 报错行铺满整宽、自己占一行。
 * 不写 grid-row，交给自动摆放：它横跨所有列，挤不进任何已排满的行，
 * 于是总落在最后一行 —— 这样每档布局都不必单独指定它的行号。
 */
.account-card.mode-list .error-line {
  grid-column: 1 / -1;
  min-width: 0;
  padding: 3px 8px;
}

/*
 * 分档阈值按「单元格宽度」算，卡片内容宽度还要再减去 28px 内边距和 2px 边框。
 * 1344 = 内容 1314（400 + 190 + 350 + 320 + 三道间距 54）+ 30，
 * 再窄第一行就装不下四块，或者标签会被 overflow 裁掉半个。
 */
/* 窄一档：标签掉到第二行铺满整宽，第一行留「邮箱 | 富余 | 用量 | 功能区」 */
@container (max-width: 1343px) {
  .account-card.mode-list {
    grid-template-columns: 400px minmax(0, 1fr) 350px 320px;
  }

  .account-card.mode-list .tag-row {
    grid-area: 2 / 1 / 3 / -1;
  }
}

/*
 * 再窄一档（内容 1124 = 400 + 350 + 320 + 三道间距 54）：功能区掉到第二行。
 * 右侧那一列变成「用量在上、按钮在下」—— 用量是要读的数据，
 * 按钮是操作，读的东西放上面更顺；标签铺在邮箱 + 富余那两列下面。
 *
 * 邮箱列写成 minmax(0, 400px) 而不是硬 400：宽度够时和上面两档一样是 400，
 * 不够时才让它让步。写死 400 的话，这一档的下限会顶到单元格 786px，
 * 而最窄窗口（940，单元格约 734px）就会掉进最后那个竖排兜底档。
 * 右列仍是 320（够放 Token 文案 + 9 个按钮），不跟着上面的 350 走。
 */
@container (max-width: 1153px) {
  .account-card.mode-list {
    grid-template-columns: minmax(0, 400px) minmax(0, 1fr) 320px;
  }

  /* 用量留在第一行第三列（列宽变成 320，块跟着铺满） */
  .account-card.mode-list .card-foot {
    grid-area: 2 / 3 / 3 / 4;
  }

  .account-card.mode-list .tag-row {
    grid-area: 2 / 1 / 3 / 3;
  }
}

/* 兜底档：窗口 940（主进程 minWidth）时单元格约 734px，正常到不了这里，逐块竖排以防万一 */
@container (max-width: 705px) {
  .account-card.mode-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .account-card.mode-list .card-head,
  .account-card.mode-list .tag-row,
  .account-card.mode-list .usage-block,
  .account-card.mode-list .card-foot {
    grid-area: auto / 1 / auto / -1;
  }
}

/* 用量段：宽度由所在列决定，内部排布与紧凑模式共用 */
.account-card.mode-list .usage-block {
  min-width: 0;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 10px;
}

/*
 * 柱状条比紧凑模式再矮一点，整条看着更扁。
 * 其余排布（两行、order、display: contents）都走上面和紧凑模式共用的那几条 ——
 * 不用「百分比 + 柱状条 + 总额」一行三段定宽，数值一长就会顶到隔壁；
 * 分成两行后宽度自适应，不会错位。
 */
.account-card.mode-list .usage-bars {
  height: 10px;
}

/*
 * 第四块：Token 剩余时间 + 动作按钮。列宽定死 320px（Token 文案约 95 + 按钮 216 + 间距），
 * 靠 space-between 把按钮钉在右缘 —— 定宽是为了让每一行的按钮竖着成列，
 * 用内容宽度的话「Token 49 分钟」和「Token 已过期」会让按钮左右错开几像素。
 */
.account-card.mode-list .card-foot {
  border-top: none;
  padding: 0;
  margin-top: 0;
  gap: 10px;
}

.account-card.mode-list .meta {
  flex: 0 0 auto;
}
</style>
