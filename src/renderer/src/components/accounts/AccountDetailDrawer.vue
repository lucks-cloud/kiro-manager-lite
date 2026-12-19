<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { message } from 'ant-design-vue'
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
} from '@ant-design/icons-vue'
import ExportAccountsModal from '@/components/accounts/ExportAccountsModal.vue'
import { locale, t } from '@/i18n'
import type { LanguageCode } from '@shared/i18n'
import { useAccountsStore, type AccountLoginAction } from '@/stores/accounts'
import { useSettingsStore } from '@/stores/settings'
import {
  IDP_META,
  STATUS_META,
  subscriptionMeta,
  formatCreditsPair,
  formatDate,
  formatDateTime,
  subscriptionLabel,
  usageColor,
  usagePercentText
} from '@/utils/format'
import { displayEmail, displayName, displayNote } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { toPlain } from '@/utils/ipc'
import { freshAccount } from '@/utils/freshAccount'
import { copyText } from '@/utils/ui'
import { notifyResult } from '@/utils/notify'
import { errorMessage } from '@shared/errors'
import { regionLabel } from '@shared/regions'
import type { Account } from '@shared/types'

const props = defineProps<{
  account: Account | null
  /** 列表页该账号正在进行的操作（与卡片同一份），登录按钮据此转圈 */
  busyAction?: string | null
}>()
const emit = defineEmits<{ close: []; login: [action: AccountLoginAction, account: Account] }>()

const accountsStore = useAccountsStore()
const settingsStore = useSettingsStore()

const showSecrets = ref(false)
const busy = ref(false)
const exportOpen = ref(false)
const portalOpening = ref(false)

// 列表里的行对象在 store 更新后会被替换，这里始终取最新副本
const account = computed(() =>
  props.account ? (accountsStore.get(props.account.id) ?? props.account) : null
)

const precision = computed(() => settingsStore.settings.usagePrecision)

/** 进度条长度（0-100） */
const usagePercent = computed(() =>
  Math.min(100, Math.max(0, (account.value?.usage.percentUsed || 0) * 100))
)
/** 进度条旁的百分比文案，与账号卡片共用同一函数：0 / 100 取整，其间两位小数 */
const usagePercentLabel = computed(() => usagePercentText(account.value?.usage.percentUsed || 0))
const { maskAccount } = usePrivacy()

const email = computed(() =>
  displayEmail(account.value?.email ?? '', maskAccount('email'))
)

/** 备注同样跟随隐私打码，否则卡片遮住了、点开详情又露出来 */
const note = computed(() =>
  displayNote(account.value?.note, maskAccount('note'))
)

/** 昵称跟随打码 */
const nickname = computed(() => {
  const a = account.value
  if (!a) return '-'
  if (maskAccount('nickname')) return displayName(a, true)
  return a.nickname || '-'
})

/**
 * 抽屉宽度按界面语言取：底部一行（快捷登录 + 四个操作按钮）在「大尺寸」控件下实测所需宽度
 * 约为 简中 608 / 繁中 672 / 韩 732 / 英 802 / 日 829 / 越 885，各自留出余量，
 * 但不小于原来的 720，中文下不会显得过宽，长语言下按钮也不会折到第二行。
 * Record 的键要求每种已支持语言都登记，新增语言漏了这里会报类型错误。
 */
const DRAWER_WIDTH: Record<LanguageCode, number> = {
  'zh-CN': 720,
  'zh-TW': 720,
  ko: 760,
  en: 820,
  ja: 850,
  vi: 900
}
/** 窄窗口下退回视口的 92%，避免抽屉宽过窗口本身 */
const drawerWidth = computed(() =>
  Math.min(DRAWER_WIDTH[locale.value], Math.round(window.innerWidth * 0.92))
)
/** 值右侧多了「复制」按钮，内容列更挤；label 不换行，避免「User ID」被压成两行 */
const labelStyle = { whiteSpace: 'nowrap' } as const

const tokenExpiry = computed(() => {
  const expiresAt = account.value?.credentials.expiresAt
  if (!expiresAt) return { text: '-', expired: false }
  const expired = expiresAt <= Date.now()
  const minutes = Math.round((expiresAt - Date.now()) / 60_000)
  return {
    text: expired
      ? t('accountForms.detailTokenExpired', { time: formatDateTime(expiresAt) })
      : t('accountForms.detailTokenExpiresIn', { time: formatDateTime(expiresAt), minutes }),
    expired
  }
})

function mask(value?: string): string {
  if (!value) return '-'
  if (showSecrets.value) return value
  return `${value.slice(0, 8)}${'•'.repeat(24)}${value.slice(-6)}`
}

/** 注册密码单独的显隐开关，与凭证区互不影响 */
const showPassword = ref(false)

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
  if (!value) return void message.warning(t('common.emptyValue', { label }))
  copyText(value, t('common.copiedLabel', { label }))
}

/** 凭证区展示的字段，顺序即界面顺序 */
const credentialFields = computed(() => {
  const target = account.value
  if (!target) return []
  return [
    { label: 'Access Token', value: target.credentials.accessToken },
    { label: 'Refresh Token', value: target.credentials.refreshToken },
    { label: 'Client ID', value: target.credentials.clientId },
    { label: 'Client Secret', value: target.credentials.clientSecret },
    { label: 'Profile ARN', value: target.profileArn || target.credentials.profileArn }
  ]
})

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

// ============ 登录按钮组 ============
interface LoginButton {
  action: AccountLoginAction
  label: string
  icon: Component
  primary?: boolean
  danger?: boolean
}

/** 规则与账号卡片的「登录 / 退出」下拉一致；状态直接读 store 里的最新账号，登录 / 退出后立即跟着变 */
const loginButtons = computed<LoginButton[]>(() => {
  const a = account.value
  if (!a) return []
  const buttons: LoginButton[] = [
    a.isActive
      ? { action: 'logout', label: t('accountForms.detailLogoutIde'), icon: LogoutOutlined, danger: true }
      : { action: 'switch', label: t('accountForms.detailLoginIde'), icon: LoginOutlined, primary: true },
    a.isActiveCli
      ? { action: 'logout-cli', label: t('accountForms.detailLogoutCli'), icon: CodeOutlined, danger: true }
      : { action: 'cli-login', label: t('accountForms.detailLoginCli'), icon: CodeOutlined, primary: true }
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
})

function onLoginMenu({ key }: { key: string | number }): void {
  if (account.value) emit('login', String(key) as AccountLoginAction, account.value)
}

/** 任一登录动作进行中时，「快捷登录」转圈并禁用，避免两端同时写 */
const loginBusy = computed(() =>
  ['switch', 'cli-login', 'login-all', 'logout', 'logout-cli'].includes(props.busyAction ?? '')
)
</script>

<template>
  <a-drawer
    :open="!!account"
    :title="email || $t('accountForms.detailTitle')"
    :width="drawerWidth"
    placement="right"
    @close="emit('close')"
  >
    <template v-if="account">
      <a-alert
        v-if="account.lastError"
        type="error"
        show-icon
        :message="account.lastError"
        style="margin-bottom: 16px"
      />

      <div class="section-title">{{ $t('accountForms.detailBasicInfo') }}</div>
      <a-descriptions
        :column="1"
        size="small"
        bordered
        :label-style="labelStyle"
        style="margin-bottom: 18px"
      >
        <a-descriptions-item :label="$t('common.status')">
          <a-tag :color="STATUS_META[account.status].color">{{ STATUS_META[account.status].text }}</a-tag>
          <a-tag v-if="account.isActive" color="green">{{ $t('accountForms.detailIdeInUse') }}</a-tag>
          <a-tag v-if="account.isActiveCli" color="blue">{{ $t('accountForms.detailCliInUse') }}</a-tag>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.signInMethod')">
          <a-tag :color="IDP_META[account.idp].color">{{ IDP_META[account.idp].text }}</a-tag>
          <span class="muted">{{ account.credentials.authMethod }}</span>
        </a-descriptions-item>
        <!-- 展示跟随隐私打码，点击文字或右侧「复制」复制的始终是完整原值 -->
        <a-descriptions-item :label="$t('common.email')">
          <div v-if="account.email" class="cell-row">
            <span
              class="cell-value copy-text"
              :title="$t('accountForms.detailClickToCopy')"
              @click="copy($t('common.email'), account.email)"
            >{{ email }}</span>
            <a-button
              type="link"
              size="small"
              class="cell-action"
              @click="copy($t('common.email'), account.email)"
            >
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <span v-else>-</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.nickname')">{{ nickname }}</a-descriptions-item>
        <a-descriptions-item :label="$t('common.note')">{{ note || '-' }}</a-descriptions-item>
        <a-descriptions-item label="User ID">
          <div v-if="account.userId" class="cell-row">
            <span
              class="cell-value mono copy-text"
              :title="$t('accountForms.detailClickToCopy')"
              @click="copy('User ID', account.userId)"
            >{{ account.userId }}</span>
            <a-button type="link" size="small" class="cell-action" @click="copy('User ID', account.userId)">
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <span v-else class="mono">-</span>
        </a-descriptions-item>
        <!-- 展示带地名，复制的是原始区域代码（如 us-east-1） -->
        <a-descriptions-item :label="$t('accountForms.region')">
          <div v-if="account.credentials.region" class="cell-row">
            <span class="cell-value">{{ regionLabel(account.credentials.region) }}</span>
            <a-button
              type="link"
              size="small"
              class="cell-action"
              @click="copy($t('accountForms.region'), account.credentials.region)"
            >
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <span v-else>-</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.registerPassword')">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px">
            <span class="mono">{{ maskPassword(account.password) }}</span>
            <a-space v-if="account.password" :size="0">
              <a-button type="link" size="small" @click="showPassword = !showPassword">
                <template #icon>
                  <EyeInvisibleOutlined v-if="showPassword" />
                  <EyeOutlined v-else />
                </template>
                {{ showPassword ? $t('common.hide') : $t('common.show') }}
              </a-button>
              <a-button
                type="link"
                size="small"
                @click="copy($t('accountForms.registerPassword'), account.password)"
              >
                <template #icon><CopyOutlined /></template>
                {{ $t('common.copy') }}
              </a-button>
            </a-space>
          </div>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.detailCreatedAt')">{{ formatDateTime(account.createdAt) }}</a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.detailLastChecked')">{{ formatDateTime(account.lastCheckedAt) }}</a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('accountForms.detailSubscription') }}</div>
      <a-descriptions :column="1" size="small" bordered style="margin-bottom: 18px">
        <a-descriptions-item :label="$t('accountForms.detailPlan')">
          <a-tag :color="subscriptionMeta(account.subscription.type).color">
            {{ subscriptionLabel(account.subscription) }}
          </a-tag>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.detailRawType')">
          <span class="mono">{{ account.subscription.rawType || '-' }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('accountForms.detailNextReset')">
          {{ formatDate(account.usage.nextResetDate) }}
          <span v-if="account.subscription.daysRemaining !== undefined" class="muted">
            {{ $t('accountForms.detailDaysLater', { days: account.subscription.daysRemaining }) }}
          </span>
        </a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('accountForms.detailCreditsUsage') }}</div>
      <!--
        百分比自己画：a-progress 自带的文字区只预留 2em，「58.8%」这类宽一点的值会溢出到表格右边缘之外。
        改成 flex 一行，进度条占满剩余宽度，百分比右边缘与下方表格对齐。
      -->
      <div class="usage-bar">
        <a-progress
          class="usage-progress"
          :percent="usagePercent"
          :stroke-color="usageColor(account.usage.percentUsed || 0)"
          :show-info="false"
        />
        <span class="usage-percent">{{ usagePercentLabel }}%</span>
      </div>
      <p class="muted" style="margin: 4px 0 12px">
        {{
          $t('accountForms.detailCreditsTotal', {
            amount: formatCreditsPair(account.usage.current, account.usage.limit, precision),
            unit: account.usage.resourceDetail?.displayNamePlural || 'Credits'
          })
        }}
      </p>

      <a-descriptions :column="1" size="small" bordered style="margin-bottom: 18px">
        <a-descriptions-item :label="$t('accountForms.detailBaseQuota')">
          {{ formatCreditsPair(account.usage.baseCurrent, account.usage.baseLimit, precision) }}
        </a-descriptions-item>
        <a-descriptions-item v-if="account.usage.freeTrialLimit" :label="$t('accountForms.detailTrialQuota')">
          {{ formatCreditsPair(account.usage.freeTrialCurrent, account.usage.freeTrialLimit, precision) }}
          <span v-if="account.usage.freeTrialExpiry" class="muted">
            {{ $t('accountForms.detailExpiresOn', { date: formatDate(account.usage.freeTrialExpiry) }) }}
          </span>
        </a-descriptions-item>
        <!-- 奖励额度（试用赠送、首充赠送等）：紧跟在基础 / 试用额度下面，各占一行 -->
        <a-descriptions-item
          v-for="bonus in account.usage.bonuses || []"
          :key="bonus.code || bonus.name"
          :label="bonus.name || $t('accountForms.detailBonusQuota')"
        >
          <div>
            {{ formatCreditsPair(bonus.current, bonus.limit, precision) }}
            <span v-if="bonus.expiresAt" class="muted">
              {{ $t('accountForms.detailExpiresOn', { date: formatDate(bonus.expiresAt) }) }}
            </span>
          </div>
          <div
            v-if="bonus.bonusType || bonus.description"
            class="muted"
            style="font-size: 12px; margin-top: 2px"
          >
            {{ [bonus.bonusType, bonus.description].filter(Boolean).join(' • ') }}
          </div>
        </a-descriptions-item>
        <a-descriptions-item
          v-if="account.usage.resourceDetail?.overageRate"
          :label="$t('accountForms.detailOverageRate')"
        >
          {{ account.usage.resourceDetail.currency }} {{ account.usage.resourceDetail.overageRate }} /
          {{ account.usage.resourceDetail.unit }}
          <a-tag :color="account.usage.resourceDetail.overageEnabled ? 'orange' : 'default'">
            {{ account.usage.resourceDetail.overageEnabled ? $t('common.enabled') : $t('common.disabled') }}
          </a-tag>
        </a-descriptions-item>
      </a-descriptions>

      <div class="section-title" style="margin-top: 6px">
        {{ $t('accountForms.detailCredentials') }}
        <a-button type="link" size="small" @click="showSecrets = !showSecrets">
          <template #icon>
            <EyeInvisibleOutlined v-if="showSecrets" />
            <EyeOutlined v-else />
          </template>
          {{ showSecrets ? $t('common.hide') : $t('common.show') }}
        </a-button>
      </div>

      <a-alert
        :type="tokenExpiry.expired ? 'warning' : 'info'"
        show-icon
        style="margin-bottom: 10px"
        :message="$t('accountForms.detailTokenValidUntil', { time: tokenExpiry.text })"
      />

      <a-space direction="vertical" style="width: 100%" :size="10">
        <div v-for="field in credentialFields" :key="field.label">
          <div style="display: flex; align-items: center; justify-content: space-between">
            <span class="muted" style="font-size: 12px">{{ field.label }}</span>
            <a-button type="link" size="small" @click="copy(field.label, field.value)">
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <!-- 整块可点复制：不论凭证当前是显示还是打码，复制的都是完整原值 -->
          <div
            class="token-box mono copy-box"
            :title="$t('accountForms.detailClickToCopy')"
            @click="copy(field.label, field.value)"
          >{{ mask(field.value) }}</div>
        </div>
      </a-space>

      <!-- 只传当前账号，导出范围即当前账号，不受列表勾选影响 -->
      <ExportAccountsModal
        v-if="exportOpen"
        v-model:open="exportOpen"
        :selected-ids="[account.id]"
      />
    </template>

    <template v-if="account" #footer>
      <div class="drawer-footer">
        <!--
          「快捷登录」下拉：Kiro IDE、Kiro CLI 各一项，按该端当前是否在用此账号显示「登录」或「退出」；
          两端都没登录此账号时再给「全部登录」。和账号卡片的「登录 / 退出」下拉完全同一套规则，
          执行也交给列表页的同一套处理（安装检测、切号结果弹窗、卡片加载态），两边状态同步。
        -->
        <a-dropdown :trigger="['click']" placement="topLeft" :disabled="loginBusy">
            <a-button type="primary" :loading="loginBusy">
              <template #icon><LoginOutlined /></template>
              {{ $t('accountForms.detailQuickLogin') }}
              <DownOutlined />
            </a-button>
            <template #overlay>
              <a-menu @click="onLoginMenu">
                <a-menu-item v-for="item in loginButtons" :key="item.action" :danger="item.danger">
                  <component :is="item.icon" />
                  {{ item.label }}
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>

        <div class="footer-actions">
          <a-button :loading="busy" @click="act('refresh')">{{ $t('accountForms.detailRefreshToken') }}</a-button>
          <a-button :loading="busy" @click="act('check')">{{ $t('accountForms.detailRefreshUsage') }}</a-button>
          <a-tooltip :title="$t('accountForms.detailOpenPortalTip')">
            <a-button :loading="portalOpening" @click="openPortal">
              <template #icon><GlobalOutlined /></template>
              {{ $t('accountForms.detailOpenPortal') }}
            </a-button>
          </a-tooltip>
          <a-button @click="exportOpen = true">
            <template #icon><UploadOutlined /></template>
            {{ $t('common.export') }}
          </a-button>
        </div>
      </div>
    </template>
  </a-drawer>
</template>

<style scoped>
/* 底部：快捷登录靠左，其余操作靠右；抽屉太窄时右侧一组整体换到下一行并仍靠右 */
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
/* 不用 a-space：它的 wrap 模式会给每项加底部间距，和左侧按钮对不齐 */
.footer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
}

/* 用量进度条 + 百分比：一行排开，整体宽度等于表格宽度 */
.usage-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
/* 清掉 a-progress 自带的右 / 下外边距，否则会把整行撑得比表格宽 */
.usage-progress {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
}
/* 等宽数字：不同账号的百分比位数变化时，进度条长度不跟着抖 */
.usage-percent {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

/* 值靠左、「复制」按钮靠右，与 API Key 详情抽屉同一排法 */
.cell-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
/*
 * 只占文字本身的宽度（不 grow），点击复制的热区不会延伸到右侧空白；
 * 长串（User ID）按字符换行，min-width:0 才能收缩，不把按钮挤出去
 */
.cell-value {
  flex: 0 1 auto;
  min-width: 0;
  word-break: break-all;
}
.cell-action {
  flex: 0 0 auto;
}

/* 邮箱、User ID 可点复制：悬停变主题色 */
.copy-text {
  cursor: pointer;
  transition: color 0.15s;
}
.copy-text:hover {
  color: var(--kal-primary);
}

/* 凭证框可点复制：常态留透明描边占位，悬停时描边与文字一起变主题色，尺寸不跳 */
.copy-box {
  cursor: pointer;
  border: 1px solid transparent;
  transition: color 0.15s, border-color 0.15s;
}
.copy-box:hover {
  color: var(--kal-primary);
  border-color: var(--kal-primary);
}
</style>
