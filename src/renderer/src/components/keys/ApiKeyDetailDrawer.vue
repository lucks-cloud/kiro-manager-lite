<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import {
  CheckCircleFilled,
  CopyOutlined,
  UploadOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  GlobalOutlined,
  SendOutlined,
  SwapOutlined,
  SyncOutlined
} from '@ant-design/icons-vue'
import RegionSelect from '@/components/common/RegionSelect.vue'
import { useKeysStore } from '@/stores/keys'
import { useSettingsStore } from '@/stores/settings'
import { usePrivacy } from '@/composables/usePrivacy'
import { copyText } from '@/utils/ui'
import {
  displayEmail as maskedEmail,
  displayNote as maskedNote,
  displayUserId
} from '@/utils/display'
import { formatCreditsPair, formatDate, formatDateTime, usageColor, usagePercentText } from '@/utils/format'
import { keyUsageRatio } from '@/utils/keyEntry'
import { locale, t } from '@/i18n'
import type { LanguageCode } from '@shared/i18n'
import { regionLabel } from '@shared/regions'
import type { KeyEntry } from '@shared/types'

const props = defineProps<{ keyEntry: KeyEntry | null }>()
const emit = defineEmits<{ close: []; test: [KeyEntry]; edit: [KeyEntry]; select: [KeyEntry] }>()
const keysStore = useKeysStore()
const settingsStore = useSettingsStore()
const { maskKey } = usePrivacy()
const showSecret = ref(false)
const busy = ref('')

/**
 * 抽屉宽度按界面语言取：底部一行（切换到该 Key + 四个操作按钮）在「大尺寸」控件下实测所需宽度
 * 约为 简中 639 / 繁中 703 / 韩 739 / 英 761 / 越 894 / 日 899，各自留出余量，
 * 但不小于原来的 680（完整 API Key 与 User ID 都是 40+ 字符的长串，再窄会挤成多行）。
 * Record 的键要求每种已支持语言都登记，新增语言漏了这里会报类型错误。
 */
const DRAWER_WIDTH: Record<LanguageCode, number> = {
  'zh-CN': 680,
  'zh-TW': 720,
  ko: 760,
  en: 780,
  ja: 920,
  vi: 910
}
/** 窄窗口下退回视口的 92%，避免抽屉宽过窗口本身 */
const drawerWidth = computed(() =>
  Math.min(DRAWER_WIDTH[locale.value], Math.round(window.innerWidth * 0.92))
)
/** label 列固定宽度：否则「User ID」这种两字词会被压成两行，和右侧值错位 */
const labelStyle = { width: '92px', whiteSpace: 'nowrap' } as const

const entry = computed(() =>
  props.keyEntry
    ? keysStore.data.keys.find((item) => item.id === props.keyEntry?.id) ?? props.keyEntry
    : null
)
const precision = computed(() => settingsStore.settings.usagePrecision)

/** 已用占比（0-1），用于进度条与配色；与 Key 卡片同一口径 */
const percentUsed = computed(() => (entry.value ? keyUsageRatio(entry.value) : 0))

/** 进度条长度（0-100） */
const usagePercent = computed(() => percentUsed.value * 100)
/** 进度条旁的百分比文案，与 Key 卡片共用同一函数：0 / 100 取整，其间两位小数 */
const usagePercentLabel = computed(() => usagePercentText(percentUsed.value))

/** 下次重置剩余天数；无重置时间则不显示 */
const resetDays = computed(() => {
  const at = entry.value?.nextResetAt
  if (!at) return undefined
  const days = Math.ceil((at - Date.now()) / 86_400_000)
  return days >= 0 ? days : undefined
})
/** 邮箱跟随全局隐私打码；上游未返回时占位 */
const emailText = computed(() => {
  const value = entry.value?.email
  return value ? maskedEmail(value, maskKey('email')) : '-'
})
/** 备注同样跟随隐私打码，否则卡片遮住了、点开详情又露出来 */
const noteMasked = computed(() =>
  maskedNote(entry.value?.note, maskKey('note'))
)
const noteText = computed(() => noteMasked.value || '-')
/** 标题也用打码后的备注，否则遮了正文却从标题露出去 */
const drawerTitle = computed(() => noteMasked.value || t('keysUi.detailTitle'))
const maskedKey = computed(() => {
  const key = entry.value?.key || ''
  if (!key) return '-'
  if (!maskKey('apiKey') || showSecret.value) return key
  return `${key.slice(0, 8)}${'•'.repeat(24)}${key.slice(-8)}`
})
/**
 * 账号唯一标识，来自 Get-Usage-Limits 响应的 userInfo.userId，随刷新用量一起更新。
 * 与邮箱同样跟随全局隐私打码，但不受「显示完整凭证」按钮影响：那个按钮只管 API Key 本身。
 */
const userIdText = computed(() => {
  const value = entry.value?.userId
  return value ? displayUserId(value, maskKey('email')) : '-'
})
const isCurrent = computed(() => entry.value?.id === keysStore.data.activeKeyId)
/** 与卡片一致：管理面同步错误与对话测活错误取并集 */
const issue = computed(() => entry.value?.lastError || entry.value?.lastChatError)

watch(
  () => [props.keyEntry?.id, maskKey('apiKey')],
  () => { showSecret.value = false }
)

/** 切换逻辑复用卡片：交给父级 KeysView 处理（含网关未开启时的开启+冲突+重启流程） */
function onSwitch(): void {
  const target = entry.value
  if (!target || isCurrent.value) return
  emit('select', target)
}

// ============ 换区 ============
const regionOpen = ref(false)
const regionValue = ref('')
const savingRegion = ref(false)

function openRegion(): void {
  regionValue.value = entry.value?.region || ''
  regionOpen.value = true
}

async function submitRegion(): Promise<void> {
  const target = entry.value
  if (!target) return
  const next = regionValue.value.trim()
  if (!next) return void message.warning(t('keysUi.detailRegionRequired'))
  if (next === target.region) {
    regionOpen.value = false
    return
  }
  savingRegion.value = true
  try {
    const error = await keysStore.setRegion(target.id, next)
    if (error) return void message.error(error)
    regionOpen.value = false
    message.success(t('keysUi.detailRegionChanged', { region: next }))
  } finally {
    savingRegion.value = false
  }
}

async function sync(): Promise<void> {
  const target = entry.value
  if (!target || busy.value) return
  busy.value = 'sync'
  try {
    const error = await keysStore.sync(target.id)
    if (error) return void message.error(error)
    message.success(t('keysUi.detailSynced'))
  } finally {
    busy.value = ''
  }
}

function copyKey(): void {
  const target = entry.value
  if (target) copyText(target.key, t('keysUi.detailKeyCopied'))
}

/** 复制的始终是完整原值，与界面是否打码无关 */
function copyUserId(): void {
  const value = entry.value?.userId
  if (value) copyText(value, t('common.copiedLabel', { label: 'User ID' }))
}

function copyEmail(): void {
  const value = entry.value?.email
  if (value) copyText(value, t('keysUi.detailEmailCopied'))
}

async function exportKey(): Promise<void> {
  const target = entry.value
  if (!target) return
  const result = await window.api.exportToFile(target.key + '\n', `kiro-api-key-${target.id}.txt`)
  if (!result.success) message.error(result.error || t('keysUi.exportFailed'))
  else if (result.data?.saved) message.success(t('keysUi.detailExported'))
}

function subscriptionColor(tier?: string): string {
  if (tier === 'power') return 'gold'
  if (tier === 'pro+') return 'purple'
  if (tier === 'pro') return 'blue'
  if (tier === 'free') return 'default'
  return 'cyan'
}
</script>

<template>
  <a-drawer
    :open="!!entry"
    :title="drawerTitle"
    :width="drawerWidth"
    placement="right"
    @close="emit('close')"
  >
    <!-- 底部：切换到该 Key 靠左，其余操作靠右；抽屉太窄时右侧一组整体换到下一行并仍靠右 -->
    <template v-if="entry" #footer>
      <div class="drawer-footer">
        <a-button
          :type="isCurrent ? 'default' : 'primary'"
          :style="isCurrent ? { color: '#52c41a', borderColor: '#52c41a' } : undefined"
          :disabled="isCurrent || !!busy"
          @click="onSwitch"
        >
          <template #icon>
            <CheckCircleFilled v-if="isCurrent" />
            <SwapOutlined v-else />
          </template>
          {{ isCurrent ? $t('keysUi.currentInUse') : $t('keysUi.switchToKey') }}
        </a-button>

        <div class="footer-actions">
          <a-button
            :loading="busy === 'sync'"
            :disabled="!!busy && busy !== 'sync'"
            @click="sync"
          >
            <template #icon><SyncOutlined /></template>{{ $t('keysUi.detailRefreshUsage') }}
          </a-button>
          <a-button @click="emit('test', entry)">
            <template #icon><SendOutlined /></template>{{ $t('keysUi.detailTest') }}
          </a-button>
          <a-button @click="emit('edit', entry)">{{ $t('keysUi.editNote') }}</a-button>
          <a-button @click="exportKey">
            <template #icon><UploadOutlined /></template>{{ $t('common.export') }}
          </a-button>
        </div>
      </div>
    </template>

    <template v-if="entry">
      <a-alert
        v-if="issue"
        class="issue-alert"
        type="error"
        show-icon
        :message="issue"
        style="margin-bottom: 16px"
      />

      <a-alert
        :message="$t('keysUi.detailWarning')"
        type="warning"
        show-icon
        style="margin-bottom: 16px"
      />

      <div class="section-title">
        API Key
        <a-button
          v-if="maskKey('apiKey')"
          type="link"
          size="small"
          @click="showSecret = !showSecret"
        >
          <template #icon>
            <EyeInvisibleOutlined v-if="showSecret" />
            <EyeOutlined v-else />
          </template>
          {{ showSecret ? $t('common.hide') : $t('common.show') }}
        </a-button>
      </div>
      <a-descriptions
        :column="1"
        size="small"
        bordered
        :label-style="labelStyle"
        style="margin-bottom: 18px"
      >
        <a-descriptions-item :label="$t('keysUi.detailFullCredential')">
          <div class="cell-row">
            <span class="mono cell-key" :title="showSecret || !maskKey('apiKey') ? entry.key : undefined">
              {{ maskedKey }}
            </span>
            <a-button type="link" size="small" class="cell-action" @click="copyKey">
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('common.email')">
          <div v-if="entry.email" class="cell-row">
            <span
              class="cell-key"
              :title="maskKey('email') ? undefined : entry.email"
            >{{ emailText }}</span>
            <a-button type="link" size="small" class="cell-action" @click="copyEmail">
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <span v-else class="muted">-</span>
        </a-descriptions-item>
        <a-descriptions-item label="User ID">
          <div v-if="entry.userId" class="cell-row">
            <span
              class="mono cell-key"
              :title="maskKey('email') ? undefined : entry.userId"
            >{{ userIdText }}</span>
            <a-button type="link" size="small" class="cell-action" @click="copyUserId">
              <template #icon><CopyOutlined /></template>
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <span v-else class="muted">-</span>
        </a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('keysUi.detailBasicInfo') }}</div>
      <a-descriptions
        :column="1"
        size="small"
        bordered
        :label-style="labelStyle"
        style="margin-bottom: 18px"
      >
        <a-descriptions-item :label="$t('common.status')">
          <a-tag :color="issue ? 'red' : entry.lastCheckedAt ? 'green' : 'default'">
            {{
              issue
                ? $t('keysUi.detailStatusError')
                : entry.lastCheckedAt
                  ? $t('keysUi.detailStatusNormal')
                  : $t('keysUi.detailStatusUnchecked')
            }}
          </a-tag>
          <a-tag v-if="entry.id === keysStore.data.activeKeyId" color="green">{{ $t('keysUi.currentInUse') }}</a-tag>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('common.note')">{{ noteText }}</a-descriptions-item>
        <a-descriptions-item :label="$t('keysUi.region')">
          <div class="cell-row">
            <span>{{ regionLabel(entry.region) }}</span>
            <a-button type="link" size="small" class="cell-action" @click="openRegion">
              <template #icon><GlobalOutlined /></template>
              {{ $t('keysUi.detailEdit') }}
            </a-button>
          </div>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('keysUi.detailCreatedAt')">{{ formatDateTime(entry.createdAt) }}</a-descriptions-item>
        <a-descriptions-item :label="$t('keysUi.detailLastSynced')">{{ formatDateTime(entry.lastCheckedAt) }}</a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('keysUi.detailSubscription') }}</div>
      <a-descriptions
        :column="1"
        size="small"
        bordered
        :label-style="labelStyle"
        style="margin-bottom: 18px"
      >
        <a-descriptions-item :label="$t('keysUi.detailPlan')">
          <a-tag :color="subscriptionColor(entry.tier)">{{ entry.subscription || $t('common.unknown') }}</a-tag>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('keysUi.detailNextReset')">
          {{ entry.nextResetAt ? formatDate(entry.nextResetAt) : '-' }}
          <span v-if="resetDays !== undefined" class="muted">{{ $t('keysUi.detailResetInDays', { days: resetDays }) }}</span>
        </a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('keysUi.detailCreditsUsage') }}</div>
      <!--
        百分比自己画：a-progress 自带的文字区只预留 2em，「58.8%」这类宽一点的值会溢出到表格右边缘之外。
        改成 flex 一行，进度条占满剩余宽度，百分比右边缘与下方表格对齐（与账号详情抽屉同一做法）。
      -->
      <div class="usage-bar">
        <a-progress
          class="usage-progress"
          :percent="usagePercent"
          :stroke-color="usageColor(percentUsed)"
          :show-info="false"
        />
        <span class="usage-percent">{{ usagePercentLabel }}%</span>
      </div>
      <p class="muted" style="margin: 4px 0 12px">
        {{ $t('keysUi.detailTotalCredits', { credits: formatCreditsPair(entry.usedCredits, entry.totalCredits, precision) }) }}
      </p>

      <a-descriptions
        :column="1"
        size="small"
        bordered
        :label-style="labelStyle"
        style="margin-bottom: 12px"
      >
        <a-descriptions-item
          v-if="entry.baseTotalCredits !== undefined"
          :label="$t('keysUi.detailBaseQuota')"
        >
          {{ formatCreditsPair(entry.baseUsedCredits, entry.baseTotalCredits, precision) }}
        </a-descriptions-item>
        <!-- 旧数据没有基础 / 奖励拆分时，退回只显示总额度 -->
        <a-descriptions-item
          v-else-if="!entry.bonuses?.length"
          :label="$t('keysUi.detailQuota')"
        >
          {{ formatCreditsPair(entry.usedCredits, entry.totalCredits, precision) }}
        </a-descriptions-item>
        <!-- 奖励额度：各条奖励一行，第二行显示「bonusType • description」 -->
        <a-descriptions-item
          v-for="bonus in entry.bonuses || []"
          :key="bonus.code || bonus.name"
          :label="bonus.name || $t('keysUi.detailBonusQuota')"
        >
          <div>
            {{ formatCreditsPair(bonus.current, bonus.limit, precision) }}
            <span v-if="bonus.expiresAt" class="muted">
              {{ $t('keysUi.detailBonusExpires', { date: formatDate(bonus.expiresAt) }) }}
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
      </a-descriptions>

      <a-modal
        v-if="regionOpen"
        v-model:open="regionOpen"
        :title="$t('keysUi.detailRegionTitle')"
        centered
        :confirm-loading="savingRegion"
        @ok="submitRegion"
      >
        <a-form layout="vertical">
          <a-form-item :label="$t('keysUi.region')" required>
            <RegionSelect v-model:value="regionValue" />
          </a-form-item>
        </a-form>
        <a-alert
          type="warning"
          show-icon
          :message="$t('keysUi.detailRegionWarning')"
        />
      </a-modal>
    </template>
  </a-drawer>
</template>

<style scoped>
.section-title { display: flex; align-items: center; margin: 4px 0 8px; font-weight: 600; }
/*
 * 表格单元格里值占满、右侧操作按钮对齐（区域与凭证复用同一布局）。
 * 值与右侧「复制/修改」按钮垂直居中，和左侧 label 落在同一条水平轴上。
 */
.cell-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
/* label 与 content 同为垂直居中，避免 label 顶对齐、值居中造成的错位 */
:deep(.ant-descriptions-item-label),
:deep(.ant-descriptions-item-content) { vertical-align: middle; }
/* 完整展示不截断：长串按字符换行，min-width:0 让它能在 flex 里正常收缩 */
.cell-key { flex: 1 1 auto; min-width: 0; word-break: break-all; white-space: normal; line-height: 1.7; }
.cell-action { flex: 0 0 auto; padding: 0; height: auto; line-height: 1.7; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; }
.muted { color: var(--kal-muted); }
/* 用量进度条 + 百分比：一行排开，整体宽度等于表格宽度 */
.usage-bar { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
/* 清掉 a-progress 自带的右 / 下外边距，否则会把整行撑得比表格宽 */
.usage-progress { flex: 1 1 auto; min-width: 0; margin: 0; }
/* 等宽数字：不同 Key 的百分比位数变化时，进度条长度不跟着抖 */
.usage-percent { flex: 0 0 auto; font-variant-numeric: tabular-nums; line-height: 1; }
/* 上游错误是整段 JSON，里面的长 URL 没有可断行的空格，需要按字符断开才不会溢出容器 */
.issue-alert :deep(.ant-alert-message) { word-break: break-word; overflow-wrap: anywhere; }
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
</style>
