<script lang="ts">
// All cards use the same translated labels until the locale changes.
const actions = computed(() => ([
  ['sync', 'keysUi.cardSyncTip', SyncOutlined],
  ['test', 'keysUi.cardTestTip', ThunderboltOutlined],
  ['copy', 'keysUi.cardCopyTip', CopyOutlined],
  ['cli', 'keysUi.cardCliTip', ApiOutlined],
  ['edit', 'keysUi.editNote', EditOutlined],
  ['remove', 'common.delete', DeleteOutlined]
] as const).map(([event, label, icon]) => [event, t(label), icon] as const))

const statLabels = computed(() => ({
  requests: t('keysUi.requests'),
  successRate: t('keysUi.successRate'),
  successTip: t('keysUi.cardSuccessRateTip'),
  rpmTip: t('keysUi.cardRpmTip'),
  credits: t('keysUi.credits')
}))

const emptyStats = computed(() => {
  const none = t('keysUi.cardNoGatewayRequests')
  return {
    hasRequests: false,
    requests: '-',
    rpm: '-',
    successRate: '-',
    successColor: 'inherit',
    credit: '-',
    requestTip: none,
    creditTip: none
  }
})
</script>

<script setup lang="ts">
/**
 * API Key 卡片。原先整段模板内联在 KeysView 的虚拟滚动插槽里：
 * 插槽里任何依赖变了（例如网关统计每轮轮询），所有可见卡片都要整段重算 ——
 * keyStatus / keyIssue / statsOf 之类在一张卡里各被调用好几次，
 * 每个按钮的内联箭头函数也让子组件每次都被判定 props 变了。
 *
 * 抽成组件后派生值都是 computed，只算一次；props 没变的卡片直接跳过渲染。
 * 所有事件都把本卡的 entry 带出去，父组件绑定稳定的方法引用即可。
 */
import { computed } from 'vue'
import { LoadingOutlined } from '@ant-design/icons-vue'
import { usageBarStyle } from '@/components/common/usageBar'
import CardError from '@/components/common/CardError.vue'
import {
  ApiOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  GlobalOutlined,
  SwapOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  vCardIcon
} from '@/components/common/cardIcons'
import { vStableText } from '@/components/common/stableText'
import { useKeysStore } from '@/stores/keys'
import { useCardDisplay, useTagClass, useCardTheme } from '@/composables/useCardStyles'
import { displayEmail, displayKey, displayNote } from '@/utils/display'
import {
  KEY_STATUS_META,
  formatCreditsPair,
  formatDate,
  formatDateTime,
  subscriptionMeta,
  usageColor,
  usagePercentText
} from '@/utils/format'
import { keyDaysRemaining, keyIssue, keyTier, keyUsageRatio } from '@/utils/keyEntry'
import { locale, t } from '@/i18n'
import { regionLabel } from '@shared/regions'
import type { AccountDisplayMode, KeyEntry, KeyGatewayUsageStats } from '@shared/types'

const props = defineProps<{
  entry: KeyEntry
  /** 该 Key 的网关统计（原样传入，没有就是 undefined） */
  stats?: KeyGatewayUsageStats
  /** 是否为当前使用的 Key */
  active: boolean
  selected: boolean
  /** 右键菜单正作用于这张卡片 */
  contextActive: boolean
  mode: AccountDisplayMode
  /** 「切换到该 Key」进行中 */
  selecting: boolean
  /** 「刷新用量与积分」进行中 */
  syncing: boolean
}>()

const emit = defineEmits<{
  'toggle-select': [id: string, checked: boolean]
  detail: [entry: KeyEntry]
  usage: [entry: KeyEntry]
  region: [entry: KeyEntry]
  history: [entry: KeyEntry, metric: 'requests' | 'credits']
  select: [entry: KeyEntry]
  sync: [entry: KeyEntry]
  test: [entry: KeyEntry]
  copy: [entry: KeyEntry]
  cli: [entry: KeyEntry]
  edit: [entry: KeyEntry]
  remove: [entry: KeyEntry]
  contextmenu: [event: MouseEvent, entry: KeyEntry]
}>()

const store = useKeysStore()
const cardTheme = useCardTheme()
const { tagClass, tagTheme } = useTagClass()
const { keyMask: mask, precision, groupTags } = useCardDisplay()

const BAR_COUNT = 40

// 同一档位的下一张卡片不必再次规范化标题。未知档位文案仍跟随界面语言。
const tier = computed<{ title: KeyEntry['subscription']; color: string }>(previous => {
  const entry = props.entry
  const title = entry.subscription
  if (previous && previous.title === title) return previous
  return { title, color: subscriptionMeta(keyTier(entry)).color }
})
const tierLabel = computed(() => tier.value.title || t('keysUi.cardTierUnknown'))

const identity = computed(() => {
  const entry = props.entry
  const fields = mask.value
  return {
    key: displayKey(entry.key, fields.apiKey),
    email: entry.email ? displayEmail(entry.email, fields.email) : '-',
    note: displayNote(entry.note, fields.note) || '-'
  }
})

const badges = computed(() => {
  const entry = props.entry
  const issue = keyIssue(entry)
  return {
    issue,
    status: KEY_STATUS_META[issue ? 'error' : entry.lastCheckedAt ? 'normal' : 'unchecked']
  }
})

/** 所属分组（可多个，按分组顺序）；已被删除的分组不显示 */
const tags = groupTags(store, () => props.entry, mask, 'keysUi.cardGroupTitle')

// Key 用量条直接按原始比例决定亮起的根数，避免先取整到百分比的误差。
const meter = computed(() => {
  const entry = props.entry
  const ratio = keyUsageRatio(entry)
  return {
    percent: Math.round(ratio * 100),
    text: usagePercentText(ratio),
    color: usageColor(ratio),
    filled: Math.round(ratio * BAR_COUNT),
    credits: formatCreditsPair(entry.usedCredits ?? 0, entry.totalCredits ?? 0, precision.value)
  }
})

// 只有完整卡片展示更新时间，紧凑和列表不需要格式化时间。
const updated = computed(() => {
  const at = props.entry.lastCheckedAt
  const text = at ? formatDateTime(at) : t('keysUi.cardNotSynced')
  return { text, title: at ? t('keysUi.cardUpdatedAt', { time: text }) : undefined }
})

// ============ 网关调用统计 ============

/** 大数字压成 12.3k / 1.2M，避免撑破卡片上的窄格子 */
function compactNumber(n: number): string {
  if (!n) return '0'
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`
  return `${(n / 1_000_000).toFixed(1)}M`
}

const statView = computed(() => {
  const s = props.stats
  if (!s || !(s.requests > 0)) return emptyStats.value
  const rate = s.succeeded / s.requests
  const unit = s.meteredUnit ? ` ${s.meteredUnit}` : ''
  return {
    hasRequests: true,
    requests: String(s.requests),
    rpm: String(s.rpm),
    successRate: (rate * 100).toFixed(2),
    successColor: rate >= 0.95 ? '#52c41a' : rate >= 0.8 ? '#faad14' : '#ff4d4f',
    /*
     * 积分消耗：取响应流里 MeteringEvent 的累计值，这是 Kiro 的计费口径。
     * 上游给的是长浮点，固定两位小数即可；上万后压成 k。
     * 请求跑过但没有计费事件时显示 0，与"从没跑过"的 - 区分。
     */
    credit: s.metered >= 10000 ? compactNumber(s.metered) : s.metered.toFixed(2),
    requestTip:
      t('keysUi.cardRequestTip', { requests: s.requests, succeeded: s.succeeded, failed: s.failed }) +
      (s.auxRequests
        ? `\n${t('keysUi.cardAuxRequestTip', { aux: s.auxRequests, auxFailed: s.auxFailed })}`
        : ''),
    creditTip: t('keysUi.cardCreditTip', { amount: s.metered.toFixed(4), unit })
  }
})

// ============ 事件 ============

type EntryEvent =
  | 'detail'
  | 'usage'
  | 'region'
  | 'select'
  | 'sync'
  | 'test'
  | 'copy'
  | 'cli'
  | 'edit'
  | 'remove'

/** emit 的重载签名不接受联合类型，这里收窄成统一形态再调用 */
const emitEntry = emit as (event: EntryEvent, entry: KeyEntry) => void

function fire(event: EntryEvent): void {
  emitEntry(event, props.entry)
}

function openHistory(metric: 'requests' | 'credits'): void {
  emit('history', props.entry, metric)
}

/** 整卡点击 = 勾选 / 取消勾选；有自己语义的区域各自 stop */
function onCardClick(): void {
  emit('toggle-select', props.entry.id, !props.selected)
}

function onCheckChange(e: Event): void {
  emit('toggle-select', props.entry.id, (e.target as HTMLInputElement).checked)
}

function onContextMenu(e: MouseEvent): void {
  emit('contextmenu', e, props.entry)
}
</script>

<template>
  <div
    class="key-card ant-card ant-card-bordered"
    :class="[
      cardTheme, `mode-${props.mode}`,
      {
        active: props.active,
        selected: props.selected,
        'context-active': props.contextActive
      }
    ]"
    @click="onCardClick"
    @contextmenu="onContextMenu"
  >
    <div class="ant-card-body">
      <div class="key-head">
        <label class="card-selection" @click.stop>
          <input
            type="checkbox" :checked="props.selected"
            :aria-label="$t('common.select') + ' ' + identity.key" @change="onCheckChange"
          />
        </label>
        <!--
          整卡点击 = 勾选 / 取消勾选，有自己语义的区域各自 stop：
          这块开详情，用量块开积分变化，统计格开曲线，右下动作区各干各的。
        -->
        <div class="key-identity" @click.stop="fire('detail')">
          <span v-stable-text="identity.key" class="key-value mono" :title="mask.apiKey ? undefined : props.entry.key" />
          <span
            v-stable-text="$t('keysUi.cardEmail', { email: identity.email })"
            class="key-email muted"
            :title="props.entry.email && !mask.email ? props.entry.email : undefined"
          />
          <span
            v-stable-text="$t('keysUi.cardNote', { note: identity.note })"
            class="key-note muted"
            :title="props.entry.note && !mask.note ? props.entry.note : undefined"
          />
        </div>
      </div>

      <div
        v-memo="[locale, tagTheme, badges.status, tier, tierLabel, tags, props.entry.region]"
        class="tag-row"
      >
        <span v-memo="[locale, tagTheme, badges.status]" :class="tagClass(badges.status.color)" class="status-tag">
          {{ badges.status.text }}
        </span>
        <span
          v-stable-text="tierLabel"
          :class="tagClass(tier.color, true)"
        />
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
        <button
          v-memo="[locale, props.entry.region]"
          class="region-chip mono" type="button"
          :title="$t('keysUi.cardRegionTip', { region: regionLabel(props.entry.region) })"
          @click.stop="fire('region')"
        >
          <span v-once v-card-icon="GlobalOutlined" />
          {{ props.entry.region }}
        </button>
      </div>

      <div class="usage-block" :title="$t('keysUi.cardUsageTip')" @click.stop="fire('usage')">
        <div class="usage-head">
          <span v-if="props.mode === 'card'" v-memo="[locale, props.entry.lastCheckedAt]" class="usage-title">
            <span class="muted">{{ $t('keysUi.cardUsage') }}</span>
            <span v-stable-text="updated.text" class="usage-updated muted" :title="updated.title" />
          </span>
          <strong class="usage-percent" :style="{ color: meter.color }">
            {{ meter.text }}<small>%</small>
          </strong>
        </div>
        <div
          class="usage-bars segmented-usage"
          :style="usageBarStyle(meter.color, BAR_COUNT, meter.filled)"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="meter.percent"
        />
        <div class="usage-foot">
          <span
            v-stable-text="meter.credits"
            class="usage-number"
          />
          <!-- 与账号卡片同一位置的口径：有重置时间就显示它，否则退回额度说明 -->
          <span
            v-if="props.entry.nextResetAt"
            class="muted"
            :title="$t('keysUi.cardResetRemaining', { days: keyDaysRemaining(props.entry) })"
          >
            <span v-once v-card-icon="CalendarOutlined" />
            {{ $t('keysUi.cardResetOn', { date: formatDate(props.entry.nextResetAt) }) }}
          </span>
          <span v-else class="muted">{{ $t('keysUi.cardUsedTotal') }}</span>
        </div>
      </div>

      <!-- 网关实际调用统计：始终占位，没有数据显示 -，保证所有卡片高度一致 -->
      <div v-if="props.mode === 'card'" v-memo="[locale, props.stats]" class="stat-grid">
        <div class="stat-cell clickable" :title="statView.requestTip" @click.stop="openHistory('requests')">
          <span class="stat-label">{{ statLabels.requests }}</span>
          <strong class="stat-value">{{ statView.requests }}</strong>
        </div>
        <div
          class="stat-cell clickable"
          :title="statLabels.successTip"
          @click.stop="openHistory('requests')"
        >
          <span class="stat-label">{{ statLabels.successRate }}</span>
          <strong class="stat-value" :style="{ color: statView.successColor }">
            {{ statView.successRate }}<small v-if="statView.hasRequests">%</small>
          </strong>
        </div>
        <div
          class="stat-cell clickable"
          :title="statLabels.rpmTip"
          @click.stop="openHistory('requests')"
        >
          <span class="stat-label">RPM</span>
          <strong class="stat-value">{{ statView.rpm }}</strong>
        </div>
        <div class="stat-cell clickable" :title="statView.creditTip" @click.stop="openHistory('credits')">
          <span class="stat-label">{{ statLabels.credits }}</span>
          <strong class="stat-value">{{ statView.credit }}</strong>
        </div>
      </div>

      <!--
        报错行只在真有问题时渲染。卡片等高由虚拟滚动的 itemExtra 保证：
        只给「同一行里真有报错」的那一行加高，没报错的行不留空白。
      -->
      <CardError v-if="badges.issue" :key="props.entry.id" :text="badges.issue" />

      <!--
        底部动作区的空白（切换按钮与右侧图标之间）照样落到整卡点击、切换勾选；
        只拦按钮本身：切换按钮自带 .stop，右侧图标整排在 action-row 上拦
      -->
      <div v-memo="[locale, props.active, props.selecting, props.syncing]" class="key-actions">
        <div class="key-switch-action">
          <span v-if="props.active" class="current-key-label">
            <span v-card-icon="CheckCircleFilled" />
            {{ $t('keysUi.currentInUse') }}
          </span>
          <button
            v-else
            type="button"
            class="switch-key-btn"
            :disabled="props.selecting"
            @click.stop="fire('select')"
          >
            <LoadingOutlined v-if="props.selecting" />
            <span v-card-icon="SwapOutlined" v-else />
            {{ $t('keysUi.switchToKey') }}
          </button>
        </div>
        <div class="action-row" @click.stop>
          <button
            v-for="[event, label, icon] in actions"
            :key="event"
            type="button"
            class="action-btn card-action-icon"
            :class="{ danger: event === 'remove' }"
            :aria-label="label"
            :title="label"
            :disabled="event === 'sync' && props.syncing"
            @click.stop="fire(event)"
          >
            <LoadingOutlined v-if="event === 'sync' && props.syncing" />
            <span v-else v-card-icon="icon" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
/* 整卡可点选；连着点几十张卡时不留下一片蓝色选中文字，要复制走详情抽屉或复制按钮 */
.key-card {
  width: 100%;
  border: 1px solid var(--kal-border);
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}
/*
 * 卡片 / 紧凑形态共用一层纵向 flex，动作区用 margin-top: auto
 * 钉在底边，富余高度（虚拟滚动的统一行高减去本卡内容）落在它上方 —— 与账号卡片一致。
 *
 * 块间距随之改由 row-gap 统一给：auto 外边距会把「上一块的 margin-bottom」之外的
 * 空间全吃掉，靠各块自带的 margin-top 撑不出最小间距，而 gap 不受 auto 影响。
 * 所以子块不要再设 margin-top，否则会和 gap 叠加。
 */
.key-card:not(.mode-list) :deep(.ant-card-body) { display: contents; }
.key-card:not(.mode-list) {
  padding: 6px 14px;
  display: flex;
  flex-direction: column;
  row-gap: 8px;
}
.key-card:not(.mode-list) .key-actions { margin-top: auto; }
.key-card.selected { border-color: var(--kal-primary); box-shadow: 0 0 0 1px var(--kal-primary) inset; }
.key-card.active { border-color: #52c41a; box-shadow: none; }
/*
 * 右键菜单作用中的卡片：浅色半透明主题色边框 + 很浅的主题色底，菜单关掉即恢复。
 * 已勾选的卡片保留实心勾选边框，只叠加底色。
 */
.key-card.context-active { border-color: color-mix(in srgb, var(--kal-primary) 45%, transparent); background-color: color-mix(in srgb, var(--kal-primary) 3%, var(--kal-card-bg)); }
.key-card.context-active.selected { border-color: var(--kal-primary); }
.key-head { display: flex; align-items: flex-start; gap: 7px; min-width: 0; }
.key-identity { flex: 1 1 auto; min-width: 0; line-height: 1.4; cursor: pointer; }
.key-switch-action { display: flex; flex: 1 1 auto; align-items: center; min-width: 0; min-height: 24px; }
.current-key-label { display: inline-flex; align-items: center; gap: 5px; color: #52c41a; font-size: 12px; font-weight: 600; }
.switch-key-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 24px;
  padding: 0;
  font-size: 12px;
  white-space: nowrap;
  background: transparent;
  border: 0;
  cursor: pointer;
  color: var(--kal-primary);
}
.switch-key-btn:enabled:hover { opacity: .8; }
.switch-key-btn:disabled { cursor: wait; opacity: .65; }
.switch-key-btn:focus-visible { outline: 2px solid var(--kal-primary); }
.key-value, .key-email, .key-note { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.key-value { font-size: 13px; font-weight: 600; transition: color 0.15s ease; }
/* 悬停 key 区域时高亮 key 值，与账户卡片悬停邮箱一致 */
.key-identity:hover .key-value { color: var(--kal-primary); }
.key-email, .key-note { margin-top: 2px; font-size: 12px; }
.status-tag { flex: 0 0 auto; margin: 0; }
/*
 * 标签排不下时自动换行：一个 Key 可以属于多个分组，挤在一行只能全部截成省略号。
 * 每个标签保持完整宽度，放不下就整个挪到下一行（列表模式另有单行规则，见下方）。
 */
.tag-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-height: 22px; min-width: 0; }
.tag-row :deep(.ant-tag) { margin: 0; flex: 0 0 auto; }
/*
 * 分组名是用户自己填的，长度不可控：一般完整显示，
 * 只有单个名字长过整行时才截断成省略号，全名看悬停提示。
 */
.tag-row .group-tag { max-width: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 区域靠右对齐，与左侧的状态、等级标签同一行 */
.region-chip { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 4px; margin-left: auto; padding: 1px 8px; border: 1px solid var(--kal-border); border-radius: 10px; background: transparent; color: var(--kal-muted); font-size: 11.5px; line-height: 18px; cursor: pointer; transition: border-color 0.15s ease, color 0.15s ease; }
.region-chip:hover { border-color: var(--kal-primary); color: var(--kal-primary); }
/* 高度按内容自然撑开：各卡结构相同、高度本来就一致，写死 105px 只会多留几像素空白 */
.usage-block { padding: 10px 12px; box-sizing: border-box; border-radius: 12px; background: var(--kal-block-bg); cursor: pointer; transition: background 0.16s ease; }
.usage-block:hover { background: var(--kal-code-bg); }
.usage-head, .usage-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 12.5px; }
/* 底部那行（总额 + 奖励标签 + 重置时间）统一垂直居中，三者落在同一条水平轴上 */
.usage-foot { align-items: center; }
.usage-title { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.usage-updated { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.usage-percent { flex: 0 0 auto; font-size: 20px; font-weight: 700; line-height: 1; }
.usage-percent small { margin-left: 1px; font-size: 12px; }
/* 卡片直接纵向排列，上下各保留原有的 4px 间距。紧凑和列表仍用横向 flex。 */
.usage-bars { height: 14px; margin: 12px 0 14px; }
.usage-number { font-weight: 600; display: inline-flex; align-items: center; gap: 6px; line-height: 18px; }
/* 右侧的重置日期不允许折行，与账号卡片一致 */
.usage-foot span:last-child { white-space: nowrap; }
/* 网关调用统计：四个等宽圆角小块，无边框，背景与上方使用量区块统一 */
.stat-grid { display: flex; gap: 6px; }
.stat-cell {
  flex: 1 1 0;
  padding: 7px 2px 6px;
  border-radius: 10px;
  background: var(--kal-block-bg);
}
.stat-cell.clickable { cursor: pointer; transition: background 0.16s ease; }
.stat-cell.clickable:hover { background: var(--kal-code-bg); }
/* 标签和数值只有两行，保留按内容居中的宽度，避免每格再做一次 flex 布局。 */
.stat-label, .stat-value { display: block; width: fit-content; margin-inline: auto; }
.stat-label { color: var(--kal-muted); font-size: 11px; line-height: 1.2; }
/* 成功率带两位小数后字符变长，格子窄时靠 clamp 缩字号，且禁止折行 */
.stat-value { margin-top: 1px; font-size: clamp(11px, 1.1vw, 14px); line-height: 1.25; white-space: nowrap; font-variant-numeric: tabular-nums; }
.stat-value small { margin-left: 1px; font-size: 10px; font-weight: 400; }
/*
 * 报错行。高度钉成确定值：18（行高）+ 3 + 3（上下 padding）= 24px。
 * 加上所在形态的块间距，就是带报错的卡比同类卡高出的部分 ——
 * 与上面 ERROR_ROW_EXTRA 的取值绑定，改这里要同步改那边。
 */
.error-line { padding: 3px 8px; overflow: hidden; color: #ff4d4f; border-radius: 8px; background: rgba(255, 77, 79, 0.08); font-size: 11.5px; line-height: 18px; text-overflow: ellipsis; white-space: nowrap; cursor: help; }
.key-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0 0; border-top: 1px solid var(--kal-border); }
.action-row { display: flex; flex: 0 0 auto; align-items: center; gap: 0; }
.action-btn { width: 24px; min-width: 24px; height: 24px; padding: 0; }
/* 按钮已经负责居中，单个静态 SVG 无需再套一层 flex 布局。 */
.key-card.mode-card .action-btn > .anticon:not(.anticon-loading) { display: block; }
/* ============ 紧凑卡片 ============ */
/*
 * 去掉网关统计那四个小格；用量块压成两行（柱状条与百分比同排，下面是总额 + 更新时间），
 * 与账号卡片的紧凑模式同一套做法：display: contents 把 .usage-head 从布局里摘掉，
 * 让它的两个子元素直接成为用量块的 flex 项，再用 order 排位。
 */
.key-card.mode-compact .usage-block,
.key-card.mode-list .usage-block {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 8px;
  row-gap: 8px;
}
.key-card.mode-compact .usage-head,
.key-card.mode-list .usage-head { display: contents; }
.key-card.mode-compact .usage-bars,
.key-card.mode-list .usage-bars { order: 1; flex: 1 1 auto; min-width: 60px; margin: 0; }
.key-card.mode-compact .usage-percent,
.key-card.mode-list .usage-percent { order: 2; font-size: 16px; }
.key-card.mode-compact .usage-foot,
.key-card.mode-list .usage-foot { order: 3; flex: 1 0 100%; }
/* 内容压得紧，底部那条分隔线与它自身的上内边距都去掉（块间距与卡片模式同为 8px） */
.key-card.mode-compact .key-actions { border-top: none; padding-top: 0; }

/* ============ 列表模式 ============ */
/*
 * 一条 = 四块：Key 信息 | 标签 | 用量 | 操作区，标签那块顺带吃掉全部富余宽度。
 * 与账号列表同一套：网格 + 容器查询按「卡片实际可用宽度」分档，
 * 窄了依次把标签、用量、操作区挪到下一行，不挤压也不横向溢出。
 *
 * 真正的布局容器是 a-card 的 body（卡片自己只是外壳），所以规则打在 :deep 上。
 */
.key-card.mode-list :deep(.ant-card-body) {
  display: grid;
  grid-template-columns: 400px minmax(190px, 1fr) 350px 320px;
  align-items: center;
  align-content: center;
  column-gap: 18px;
  row-gap: 8px;
  padding: 8px 14px;
}
/* 每块写死落位：报错行跨整行、自动摆放的游标不能回退，不写死会把操作区顶到下一行 */
.key-card.mode-list .key-head { grid-area: 1 / 1 / 2 / 2; }
.key-card.mode-list .tag-row { grid-area: 1 / 2 / 2 / 3; }
.key-card.mode-list .usage-block { grid-area: 1 / 3 / 2 / 4; }
.key-card.mode-list .key-actions { grid-area: 1 / 4 / 2 / 5; padding-top: 0; border-top: none; }
.key-card.mode-list .error-line { grid-column: 1 / -1; }
/* 区域标签在窄列里不必再靠右顶开 */
.key-card.mode-list .region-chip { margin-left: 0; }
.key-card.mode-list .tag-row { flex-wrap: nowrap; min-width: 0; margin-left: 6px; overflow: hidden; }
.key-card.mode-list .usage-bars { height: 10px; }
/* 「切换到该 Key」在一行里太长，收成图标按钮那一排的同级元素 */
.key-card.mode-list .key-switch-action { flex: 0 0 auto; }

/* 窄一档：标签掉到第二行铺满整宽 */
@container (max-width: 1343px) {
  .key-card.mode-list :deep(.ant-card-body) {
    grid-template-columns: 400px minmax(0, 1fr) 350px 320px;
  }
  .key-card.mode-list .tag-row { grid-area: 2 / 1 / 3 / -1; margin-left: 0; }
}

/* 再窄一档：操作区掉到用量下面，第一行只剩「Key | 富余 | 用量」 */
@container (max-width: 1153px) {
  .key-card.mode-list :deep(.ant-card-body) {
    grid-template-columns: minmax(0, 400px) minmax(0, 1fr) 350px;
  }
  .key-card.mode-list .tag-row { grid-area: 2 / 1 / 3 / 3; }
  .key-card.mode-list .key-actions { grid-area: 2 / 3 / 3 / 4; }
}

/* 兜底档：逐块竖排，正常窗口到不了这里 */
@container (max-width: 745px) {
  .key-card.mode-list :deep(.ant-card-body) { grid-template-columns: minmax(0, 1fr); }
  .key-card.mode-list .key-head,
  .key-card.mode-list .tag-row,
  .key-card.mode-list .usage-block,
  .key-card.mode-list .key-actions { grid-area: auto / 1 / auto / -1; }
}

</style>
