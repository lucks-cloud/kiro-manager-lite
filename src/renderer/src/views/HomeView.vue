<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { APP_TAGLINE } from '@/utils/appInfo'
import {
  CheckCircleOutlined,
  KeyOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WarningOutlined
} from '@ant-design/icons-vue'
import kiroLogo from '@/assets/kiro-logo.png'
import { useAccountsStore } from '@/stores/accounts'
import { useSettingsStore } from '@/stores/settings'
import { useKeysStore } from '@/stores/keys'
import {
  IDP_META,
  KEY_STATUS_META,
  STATUS_META,
  formatCheckedAt,
  formatCreditsPair,
  formatDateTime,
  subscriptionLabel,
  subscriptionMeta,
  tokenLife
} from '@/utils/format'
import { groupsOfItem } from '@/utils/groups'
import { now as clock, useClock } from '@/utils/now'
import { displayEmail, displayKey, displayName as accountName, displayNote } from '@/utils/display'
import { keyDaysRemaining, keyIssue, keyTier, keyUsageRatio } from '@/utils/keyEntry'
import { maskGroupName, usePrivacy } from '@/composables/usePrivacy'
import { provideCardStyles } from '@/composables/useCardStyles'
import { regionLabel } from '@shared/regions'
import { t } from '@/i18n'
import HomeCard from '@/components/home/HomeCard.vue'
import HomeActiveCard, { type HomeCardData } from '@/components/home/HomeActiveCard.vue'
import { accountOverview, keyOverview } from '@shared/overview'
import QuotaStatsCard from '@/components/home/QuotaStatsCard.vue'
import type { AccountFilter, AccountLoginAction } from '@/stores/accounts'
import type { Account, KeyEntry } from '@shared/types'

const AccountDetailDrawer = defineAsyncComponent(() => import('@/components/accounts/AccountDetailDrawer.vue'))
const ApiKeyDetailDrawer = defineAsyncComponent(() => import('@/components/keys/ApiKeyDetailDrawer.vue'))
const ApiKeyTestModal = defineAsyncComponent(() => import('@/components/keys/ApiKeyTestModal.vue'))

const router = useRouter()
const accountsStore = useAccountsStore()
const keysStore = useKeysStore()
const settingsStore = useSettingsStore()
provideCardStyles(true)

const precision = computed(() => settingsStore.settings.usagePrecision)
const active = computed(() => accountsStore.activeAccount)

// 每张表独立更新。首页只拿到汇总时不必创建或遍历明细数组。
const accountStats = computed(() => accountsStore.overview ?? accountOverview(accountsStore.accounts))
const keyStats = computed(() => keysStore.overview ?? keyOverview(keysStore.data))

interface StatCard {
  key: string
  label: string
  value: number
  icon: Component
  color: string
  onClick?: () => void
}

const statCards = computed<StatCard[]>(() => {
  const accounts = accountStats.value
  const keys = keyStats.value
  return [
    {
      key: 'total',
      label: t('app.homeStatTotal'),
      value: accounts.count + keys.count,
      icon: SafetyCertificateOutlined,
      color: '#722ed1'
    },
    {
      key: 'accounts',
      label: t('app.homeStatAccounts'),
      value: accounts.count,
      icon: TeamOutlined,
      color: '#1677ff',
      onClick: () => jumpToAccounts({})
    },
    {
      key: 'keys',
      label: t('app.homeStatKeys'),
      value: keys.count,
      icon: KeyOutlined,
      color: '#13c2c2',
      onClick: () => void router.push({ name: 'keys' })
    },
    {
      key: 'normal',
      label: t('app.statusNormal'),
      value: accounts.normal + keys.normal,
      icon: CheckCircleOutlined,
      color: '#52c41a'
    },
    {
      key: 'abnormal',
      label: t('app.statusError'),
      value: accounts.abnormal + keys.abnormal,
      icon: WarningOutlined,
      color: '#ff4d4f'
    }
  ]
})

// ============ 当前使用：IDE 账号 / CLI 账号 / 网关 API Key ============
const activeCli = computed(() => accountsStore.activeAccountCli)
useClock(() => [active.value?.credentials.expiresAt, activeCli.value?.credentials.expiresAt])
/** 网关开启且选中的 Key；网关没开时为空 */
const gatewayKey = computed(() => keysStore.activeKey ?? null)

const { maskAccount, maskKey } = usePrivacy()

/** Token 剩余有效期，与账号卡片同一口径：不足 10 分钟标黄 */
function tokenFoot(account: Account): { text: string; warn: boolean } {
  const life = tokenLife(account.credentials.expiresAt, 'round', clock.value)
  if (life.state === 'unknown') return { text: t('app.tokenUnknown'), warn: true }
  if (life.state === 'expired') return { text: t('app.tokenExpired'), warn: true }
  if (life.state === 'minutes') return { text: t('app.tokenMinutes', { count: life.minutes }), warn: life.minutes < 10 }
  return { text: t('app.tokenHours', { count: life.hours }), warn: false }
}

/** 分组标签：跟随打码设置 */
function groupTags(names: string[], masked: boolean): HomeCardData['tags'] {
  return names.map((name) => ({
    text: masked ? maskGroupName() : name,
    color: 'purple',
    title: masked ? undefined : t('app.groupTagTitle', { name })
  }))
}

/**
 * 账号卡片的数据，字段与账户管理「卡片紧凑」一一对应。
 * 两端同号时两张卡都挂上 IDE / CLI 两个使用中标签，一眼看出是同一个号。
 */
function accountCard(account: Account | null): HomeCardData | null {
  if (!account) return null
  const usage = account.usage
  const status = STATUS_META[account.status]
  const headTags: HomeCardData['headTags'] = []
  if (account.isActive) headTags.push({ text: t('app.ideInUse'), color: 'green' })
  if (account.isActiveCli) headTags.push({ text: t('app.cliInUse'), color: 'blue' })
  headTags.push({ text: status.text, color: status.color })
  const foot = tokenFoot(account)
  const days = account.subscription.daysRemaining
  return {
    primary: displayEmail(account.email, maskAccount('email')),
    secondary: accountName(account, maskAccount('nickname')),
    note: displayNote(account.note, maskAccount('note')),
    headTags,
    tags: [
      {
        text: subscriptionLabel(account.subscription),
        color: subscriptionMeta(account.subscription.type).color
      },
      { text: IDP_META[account.idp].text, color: IDP_META[account.idp].color },
      ...groupTags(
        groupsOfItem(account, accountsStore.groups).map((g) => g.name),
        maskAccount('group')
      )
    ],
    ratio: usage.percentUsed || 0,
    usageText: formatCreditsPair(usage.current, usage.limit, precision.value),
    updatedText: formatCheckedAt(account.lastCheckedAt, clock.value),
    updatedTitle: t('app.usageUpdatedAt', { time: formatDateTime(account.lastCheckedAt) }),
    footText: foot.text,
    footWarn: foot.warn,
    footExtra: days != null ? t('app.subscriptionDaysLeft', { days }) : undefined,
    // IDE 使用中优先绿边，与账号列表里两端同号时的规则一致
    borderColor: account.isActive ? '#52c41a' : '#1677ff',
    error: account.lastError
  }
}

const ideCard = computed(() => accountCard(active.value))
const cliCard = computed(() => accountCard(activeCli.value))

/** 网关 Key 卡片：对应 API Key 管理「卡片紧凑」，第一行 Key、第二行邮箱、第三行备注 */
const keyCard = computed<HomeCardData | null>(() => {
  const entry = gatewayKey.value
  if (!entry) return null
  const issue = keyIssue(entry)
  const status = KEY_STATUS_META[issue ? 'error' : entry.lastCheckedAt ? 'normal' : 'unchecked']
  const days = keyDaysRemaining(entry)
  return {
    primary: displayKey(entry.key, maskKey('apiKey')),
    secondary: entry.email ? displayEmail(entry.email, maskKey('email')) : undefined,
    note: displayNote(entry.note, maskKey('note')),
    headTags: [
      { text: t('app.gatewayInUse'), color: 'purple' },
      { text: status.text, color: status.color }
    ],
    tags: [
      { text: entry.subscription || t('app.tierUnknown'), color: subscriptionMeta(keyTier(entry)).color },
      { text: regionLabel(entry.region), color: 'default' },
      ...groupTags(
        groupsOfItem(entry, keysStore.groups).map((g) => g.name),
        maskKey('group')
      )
    ],
    ratio: keyUsageRatio(entry),
    usageText: formatCreditsPair(entry.usedCredits, entry.totalCredits, precision.value),
    updatedText: entry.lastCheckedAt ? formatCheckedAt(entry.lastCheckedAt, clock.value) : t('app.notSynced'),
    updatedTitle: entry.lastCheckedAt
      ? t('app.usageUpdatedAt', { time: formatDateTime(entry.lastCheckedAt) })
      : undefined,
    footText: days != null ? t('app.quotaResetInDays', { days }) : t('app.quotaResetUnknown'),
    borderColor: '#722ed1',
    error: issue || undefined
  }
})

// ============ 详情抽屉 ============
const accountDetail = ref<Account | null>(null)
const keyDetail = ref<KeyEntry | null>(null)
/** 抽屉里点在线测活：弹窗叠在抽屉上，抽屉保持打开 */
const keyTestTarget = ref<KeyEntry | null>(null)

// 抽屉的同步、换区和测活会更新列表与首页统计，先和路由、自动任务共用明细读取。
let openRequest = 0
function cancelOpen(): void { openRequest++ }
watch([accountDetail, keyDetail], cancelOpen, { flush: 'sync' })
watch(() => keysStore.data.activeKeyId, cancelOpen, { flush: 'sync' })
onBeforeUnmount(cancelOpen)

async function openAccountDetail(source: 'ide' | 'cli'): Promise<void> {
  const current = source === 'ide' ? active : activeCli
  const id = current.value?.id
  if (!id) return
  const request = ++openRequest
  if (accountsStore.overview) {
    try {
      await accountsStore.ensureRows()
    } catch (error) {
      if (request === openRequest) message.error(error instanceof Error ? error.message : t('accounts.loadFailed'))
      return
    }
  }
  if (request === openRequest && current.value?.id === id) accountDetail.value = current.value
}

async function openKeyDetail(): Promise<void> {
  const id = gatewayKey.value?.id
  if (!id) return
  const request = ++openRequest
  if (keysStore.overview) {
    try {
      await keysStore.ensureRows()
    } catch (error) {
      if (request === openRequest) message.error(error instanceof Error ? error.message : t('proxyUi.loadKeysFailed'))
      return
    }
  }
  if (request === openRequest && gatewayKey.value?.id === id) keyDetail.value = gatewayKey.value
}

/**
 * 首页抽屉里的登录 / 退出：交给账户管理页执行（那里有安装检测、切号结果弹窗与卡片加载态），
 * 两处行为与状态完全一致。
 */
function loginFromHome(action: AccountLoginAction, account: Account): void {
  accountDetail.value = null
  accountsStore.requestAccountLogin(account.id, action)
  void router.push({ name: 'accounts' })
}

/** 抽屉里的「修改备注」在首页没有对应弹窗，跳到 API Key 管理页处理 */
function goKeys(): void {
  keyDetail.value = null
  void router.push({ name: 'keys' })
}

/** 两端一起重新检测；CLI 要跑一次 kiro-cli whoami，较慢，所以显示加载态 */
const detecting = ref(false)
async function redetect(): Promise<void> {
  if (detecting.value) return
  detecting.value = true
  try {
    await Promise.all([accountsStore.syncActiveFromIde(), accountsStore.syncActiveFromCli()])
  } finally {
    detecting.value = false
  }
}

// ============ 问候语 ============
/** 按本地时间分段问候；复用界面时钟，窗口挂着跨过时段也会跟着变 */
const greeting = computed(() => {
  const h = new Date(clock.value).getHours()
  if (h < 5) return t('app.greetNight')
  if (h < 9) return t('app.greetMorning')
  if (h < 12) return t('app.greetForenoon')
  if (h < 14) return t('app.greetNoon')
  if (h < 18) return t('app.greetAfternoon')
  return t('app.greetEvening')
})

function jumpToAccounts(patch: Partial<AccountFilter>): void {
  // 从首页点过去是「给我看这批账号」，遗留的分组筛选与批量查询会把结果挡掉，一并清空
  accountsStore.applyFilter({ groupIds: [], queries: [], ...patch })
  void router.push({ name: 'accounts' })
}

</script>

<template>
  <div class="home">
    <!-- 欢迎横幅 -->
    <section class="hero">
      <span class="hero-blob hero-blob-a" />
      <span class="hero-blob hero-blob-b" />
      <div class="hero-main">
        <img class="hero-logo" :src="kiroLogo" alt="Kiro Manager Lite" />
        <div>
          <h1 class="hero-title">{{ $t('app.homeWelcome', { greeting }) }}</h1>
          <p class="hero-sub muted">{{ APP_TAGLINE }}</p>
        </div>
      </div>
    </section>

    <!-- 统计卡片 -->
    <div class="stat-grid">
      <HomeCard
        v-for="card in statCards"
        :key="card.key"
        :hoverable="!!card.onClick"
        class="stat-card"
        :class="{ 'is-static': !card.onClick }"
        :body-style="{ padding: '16px' }"
        @click="card.onClick?.()"
      >
        <div class="stat-row">
          <span class="icon-box" :style="{ background: `${card.color}1a`, color: card.color }">
            <component :is="card.icon" />
          </span>
          <div class="stat-text">
            <div class="stat-label muted">{{ card.label }}</div>
            <div class="stat-value">{{ card.value }}</div>
          </div>
        </div>
      </HomeCard>
    </div>

    <!-- 额度统计：账户与 API Key 左右排列，两边都没有数据时整行不显示 -->
    <div v-if="accountStats.quota.validCount || keyStats.quota.validCount" class="quota-grid">
      <QuotaStatsCard
        :title="$t('app.homeAccountQuota')"
        :icon="TeamOutlined"
        color="#1677ff"
        :noun="$t('app.quotaNounAccount')"
        :stats="accountStats.quota"
        :precision="precision"
      />
      <QuotaStatsCard
        :title="$t('app.homeKeyQuota')"
        :icon="KeyOutlined"
        color="#13c2c2"
        :noun="$t('app.quotaNounKey')"
        :stats="keyStats.quota"
        :precision="precision"
      />
    </div>

    <!-- 当前使用账号 -->
    <HomeCard class="section-card">
      <template #title>
        <span class="card-title">
          <span class="icon-box sm" style="background: rgba(124, 58, 237, 0.12); color: #7c3aed">
            <ThunderboltOutlined />
          </span>
          {{ $t('app.homeInUse') }}
        </span>
      </template>

      <template #extra>
        <a-button size="small" :loading="detecting" @click="redetect">
          <template #icon><ReloadOutlined /></template>
          {{ $t('app.redetect') }}
        </a-button>
      </template>

      <!-- IDE 与 CLI 各占一栏；同一个号两边都在用时合成一栏，顶部同时显示两个使用中标签 -->
      <!-- 一排固定三张：IDE 账号、CLI 账号、网关 API Key；点卡片打开对应详情抽屉 -->
      <div class="active-grid">
        <HomeActiveCard
          title="Kiro IDE"
          :data="ideCard"
          :empty="$t('app.homeIdeEmpty')"
          :empty-action="$t('app.goAccounts')"
          @open="openAccountDetail('ide')"
          @empty="router.push({ name: 'accounts' })"
        />
        <HomeActiveCard
          title="Kiro CLI · Crew"
          :data="cliCard"
          :empty="$t('app.homeCliEmpty')"
          :empty-action="$t('app.goAccounts')"
          @open="openAccountDetail('cli')"
          @empty="router.push({ name: 'accounts' })"
        />
        <HomeActiveCard
          :title="$t('app.homeCardKeyTitle')"
          :data="keyCard"
          :empty="$t('app.homeKeyEmpty')"
          :empty-action="$t('app.goKeys')"
          @open="openKeyDetail"
          @empty="router.push({ name: 'keys' })"
        />
      </div>
    </HomeCard>

    <AccountDetailDrawer
      v-if="accountDetail"
      :account="accountDetail"
      @close="accountDetail = null"
      @login="loginFromHome"
    />
    <ApiKeyDetailDrawer
      v-if="keyDetail"
      :key-entry="keyDetail"
      @close="keyDetail = null"
      @test="(entry) => (keyTestTarget = entry)"
      @edit="goKeys"
      @select="keyDetail = null"
    />
    <ApiKeyTestModal v-if="keyTestTarget" :key-entry="keyTestTarget" @close="keyTestTarget = null" />
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 横幅 */
.hero {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border: 1px solid var(--kal-border);
  border-radius: 12px;
  background: var(--kal-card-bg);
}

.hero-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(36px);
  background: radial-gradient(circle, var(--kal-primary), transparent 70%);
  opacity: 0.18;
  pointer-events: none;
}

.hero-blob-a {
  top: -40px;
  right: -20px;
  width: 140px;
  height: 140px;
}

.hero-blob-b {
  bottom: -50px;
  left: -10px;
  width: 120px;
  height: 120px;
}

.hero-main {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.hero-logo {
  height: 48px;
  width: 48px;
  flex: 0 0 auto;
  border-radius: 12px;
  object-fit: cover;
}

.hero-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--kal-primary);
}

.hero-sub {
  margin: 3px 0 0;
  line-height: 1.7;
  font-size: 13px;
}

/* 统计卡 */
.stat-card {
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;
}

/*
 * hoverable 默认阴影偏重，压淡一档，改用一层很浅的主题色底做可点击反馈。
 * color-mix 让底色随主题色变化，不写死某个具体颜色。
 */
/* 合计类的卡片不跳转，不给可点的手势和悬停反馈 */
.stat-card.is-static {
  cursor: default;
}

.stat-card:not(.is-static):hover {
  box-shadow: var(--kal-hover-shadow);
  border-color: color-mix(in srgb, var(--kal-primary) 32%, var(--kal-border));
  background: color-mix(in srgb, var(--kal-primary) 8%, var(--kal-card-bg));
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.icon-box {
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 18px;
}

.icon-box.sm {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  font-size: 14px;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

/* 标题在上、数字在下：标题字号放大一档，数字仍是视觉重点 */
.stat-label {
  font-size: 14px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

/* 一排五张：首页统计卡固定五列，窗口窄时再退 */
.home .stat-grid {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
@media (max-width: 900px) {
  .home .stat-grid { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); }
}

/* 卡片标题 */
.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

/* 额度统计 / 当前使用账号：small 卡片的标题栏默认只有 38px 高、上下几乎贴边，这里放松一点 */
.section-card :deep(.ant-card-head) {
  min-height: 52px;
  padding-top: 10px;
  padding-bottom: 10px;
}
.section-card :deep(.ant-card-body) {
  padding-top: 16px;
}

/* 额度统计：左右两张等宽，窗口窄时上下排列 */
.quota-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 900px) {
  .quota-grid { grid-template-columns: 1fr; }
}

/* 当前使用：一排固定三张，窗口很窄时才退成一列 */
.active-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
@media (max-width: 760px) {
  .active-grid { grid-template-columns: 1fr; }
}
</style>
