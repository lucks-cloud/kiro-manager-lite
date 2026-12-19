<script setup lang="ts">
/**
 * 本地反代的多 API Key 管理。
 *
 * 一个弹窗两层：列表（新建 / 启停 / 删除）→ 点某一行进入详情（总计、每日折线、按模型、明细）。
 * 用同一个弹窗而不是再叠一层：来回看几个 Key 时不用反复开关，
 * 尺寸也固定住，不会因为列表长短忽大忽小。
 *
 * 曲线沿用 UsageHistoryModal 的手写 SVG：只有一条线，引图表库不划算。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { message } from 'ant-design-vue'
import dayjs, { type Dayjs } from 'dayjs'
import {
  ArrowLeftOutlined,
  CopyOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  KeyOutlined,
  LineChartOutlined,
  PlusOutlined,
  ReloadOutlined
} from '@ant-design/icons-vue'
import { I18nT, t } from '@/i18n'
import { compactTokens } from '@/utils/logTokens'
import { useProxyStore } from '@/stores/proxy'
import { useProxyKeyUsage } from '@/composables/useProxyKeyUsage'
import { smoothLinePath } from '@/utils/chart'
import { formatCredits, formatDateTime } from '@/utils/format'
import { confirmDanger, confirmDelete, copyText } from '@/utils/ui'
import type {
  ProxyApiKeyView,
  ProxyKeyStats,
  ProxyProtocol
} from '@shared/types'

const emit = defineEmits<{ close: [] }>()
const proxyStore = useProxyStore()

const keys = shallowRef<ProxyApiKeyView[]>([])
function replaceKeys(rows: ProxyApiKeyView[]): void {
  keys.value = rows
  proxyStore.extraKeyCount = rows.reduce((n, row) => n + Number(!row.isDefault), 0)
}

const loading = ref(false)

async function load(): Promise<void> {
  loading.value = true
  try {
    const res = await window.api.listProxyKeys()
    if (res.success && res.data) replaceKeys(res.data)
    else message.error(res.error || t('proxyUi.loadKeysFailed'))
  } finally {
    loading.value = false
  }
}

onMounted(load)

// ============ 新建 ============

const newName = ref('')
/** a-input-number 清空时给 null；null 和 0 都代表不限 */
const newLimit = ref<number | null>(null)
const creating = ref(false)

async function create(): Promise<void> {
  creating.value = true
  try {
    const res = await window.api.createProxyKey({
      name: newName.value.trim() || undefined,
      creditLimit: newLimit.value ?? 0
    })
    if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.addFailed'))
    newName.value = ''
    newLimit.value = null
    await load()
    // 新建的那条默认露出明文：用户刚建完大概率就要复制
    revealed.value = new Set([...revealed.value, res.data.id])
    message.success(t('proxyUi.keyAdded', { name: res.data.name }))
  } finally {
    creating.value = false
  }
}

// ============ 列表 ============

/** 哪些行的明文是露出来的；默认全遮，截图不会一不小心带出去 */
const revealed = ref(new Set<string>())

function toggleReveal(id: string): void {
  const next = new Set(revealed.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  revealed.value = next
}

function maskKey(key: string): string {
  return key.length <= 10 ? '••••••••' : `${key.slice(0, 6)}••••••••${key.slice(-4)}`
}

function limitText(key: ProxyApiKeyView): string {
  return key.creditLimit > 0 ? formatCredits(key.creditLimit, true) : t('proxyUi.unlimited')
}

/** 额度用了多少，进度条用；不限额度返回 null */
function usedPercent(key: ProxyApiKeyView): number | null {
  if (key.creditLimit <= 0) return null
  return Math.min(100, (key.total.credits / key.creditLimit) * 100)
}

const columns = computed(() => [
  { title: t('proxyUi.name'), key: 'name', width: 240, ellipsis: true },
  { title: 'API Key', key: 'key' },
  { title: t('proxyUi.quota'), key: 'limit', width: 150 },
  { title: t('proxyUi.requests'), key: 'requests', width: 72, align: 'right' as const },
  { title: t('proxyUi.enabledColumn'), key: 'enabled', width: 64, align: 'center' as const },
  { title: t('proxyUi.actions'), key: 'action', width: 230, align: 'center' as const }
])

async function toggleEnabled(key: ProxyApiKeyView, enabled: boolean): Promise<void> {
  const res = await window.api.updateProxyKey(key.id, { enabled })
  if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.operationFailed'))
  replaceKeys(res.data)
}

/**
 * 使用该 Key：把它设为默认 Key（页面上显示、一键写入客户端的就是这一个）。
 * 两个 Key 互换位置，两串密钥都继续可用（原默认 Key 转成「原默认 Key」）。
 * 已经写入过客户端的配置里是旧的默认 Key，互换后它们会显示「未配置」，需要重新一键写入，
 * 这点和「重新生成」一样要先说清楚。
 */
function makeDefault(key: ProxyApiKeyView): void {
  confirmDanger({
    title: t('proxyUi.useKeyConfirmTitle', { name: key.name }),
    content: t('proxyUi.useKeyConfirmContent'),
    okText: t('proxyUi.useThisKey'),
    zIndex: 1100,
    maskClosable: true,
    onOk: async () => {
      const res = await window.api.setDefaultProxyKey(key.id)
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.setDefaultFailed'))
      replaceKeys(res.data.keys)
      // 外面页面显示的默认 Key 与客户端接入状态都跟着变
      proxyStore.config = res.data.config
      proxyStore.status = res.data.status
      void proxyStore.loadClients()
      if (detailId.value === key.id) detailId.value = null
      message.success(t('proxyUi.switchedToKey', { name: key.name }))
    }
  })
}

function remove(key: ProxyApiKeyView): void {
  confirmDelete({
    title: t('proxyUi.deleteKeyTitle', { name: key.name }),
    content: t('proxyUi.deleteKeyContent'),
    // 从弹窗里发起，确认框得压在它上面
    zIndex: 1100,
    maskClosable: true,
    onOk: async () => {
      const res = await window.api.deleteProxyKey(key.id)
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.deleteFailed'))
      replaceKeys(res.data)
      if (detailId.value === key.id) detailId.value = null
      message.success(t('proxyUi.deleted'))
    }
  })
}

// ============ 详情 ============

const detailId = ref<string | null>(null)
const detail = computed(() => keys.value.find((k) => k.id === detailId.value) ?? null)
const { usage, usageLoading, loadUsage, recentPagination, recentRows, restart } =
  useProxyKeyUsage(detailId, error => message.error(error || t('proxyUi.operationFailed')))

function openDetail(record: ProxyApiKeyView): void {
  detailId.value = record.id
}

const total = computed<ProxyKeyStats>(
  () =>
    usage.value?.total ??
    detail.value?.total ?? { requests: 0, failed: 0, credits: 0, inputTokens: 0, outputTokens: 0 }
)

const compact = (n: number) => compactTokens(n, 'proxyUi')

// ---- 编辑名称 / 额度 ----
// 列表的「编辑」与详情页的「编辑」共用这一个弹窗

/** 正在编辑的 Key；null 表示弹窗关着 */
const editTarget = ref<ProxyApiKeyView | null>(null)
const editName = ref('')
const editLimit = ref<number | null>(null)
const saving = ref(false)

function startEdit(key: ProxyApiKeyView | null | undefined = detail.value): void {
  if (!key) return
  editName.value = key.name
  // 0 表示不限，输入框里留空更直观
  editLimit.value = key.creditLimit || null
  editTarget.value = key
}

async function saveEdit(): Promise<void> {
  const target = editTarget.value
  if (!target) return
  if (!editName.value.trim()) return void message.warning(t('proxyUi.nameRequired'))
  saving.value = true
  try {
    const res = await window.api.updateProxyKey(target.id, {
      name: editName.value,
      creditLimit: editLimit.value ?? 0
    })
    if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.saveFailed'))
    replaceKeys(res.data)
    editTarget.value = null
    message.success(t('proxyUi.saved'))
  } finally {
    saving.value = false
  }
}

function resetUsage(): void {
  const target = detail.value
  if (!target) return
  confirmDanger({
    title: t('proxyUi.resetUsageConfirmTitle', { name: target.name }),
    content: t('proxyUi.resetUsageConfirmContent'),
    okText: t('common.clear'),
    zIndex: 1100,
    maskClosable: true,
    onOk: async () => {
      const res = await window.api.resetProxyKeyUsage(target.id)
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.clearFailed'))
      replaceKeys(res.data)
      if (detailId.value === target.id) await restart()
    }
  })
}

// ---- 按模型 ----

const modelRows = computed(() =>
  Object.entries(usage.value?.byModel ?? {})
    .map(([model, stats]) => ({ model, ...stats }))
    // 按积分排：最花钱的排最上面，这通常就是用户想看的
    .sort((a, b) => b.credits - a.credits || b.requests - a.requests)
)

const modelColumns = computed(() => [
  { title: t('proxyUi.model'), dataIndex: 'model', key: 'model', ellipsis: true },
  { title: t('proxyUi.requests'), dataIndex: 'requests', key: 'requests', width: 80, align: 'right' as const },
  { title: t('common.failed'), dataIndex: 'failed', key: 'failed', width: 70, align: 'right' as const },
  { title: t('proxyUi.inputTokens'), key: 'inputTokens', width: 110, align: 'right' as const },
  { title: t('proxyUi.outputTokens'), key: 'outputTokens', width: 110, align: 'right' as const },
  { title: t('proxyUi.credits'), key: 'credits', width: 90, align: 'right' as const }
])

// ---- 明细 ----

const PROTOCOL_LABEL: Record<ProxyProtocol, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  responses: 'Responses',
  gemini: 'Gemini'
}

const recentColumns = computed(() => [
  { title: t('proxyUi.time'), key: 'at', width: 150 },
  { title: t('proxyUi.model'), dataIndex: 'model', key: 'model', ellipsis: true },
  { title: t('proxyUi.protocol'), key: 'protocol', width: 96 },
  { title: t('common.status'), key: 'ok', width: 64 },
  { title: t('proxyUi.input'), key: 'inputTokens', width: 84, align: 'right' as const },
  { title: t('proxyUi.output'), key: 'outputTokens', width: 84, align: 'right' as const },
  { title: t('proxyUi.credits'), key: 'credits', width: 80, align: 'right' as const },
  { title: t('proxyUi.duration'), key: 'durationMs', width: 80, align: 'right' as const }
])

// ============ 每日折线 ============

type Metric = 'credits' | 'requests' | 'tokens'
const metric = ref<Metric>('credits')
const metricOptions = computed(() => [
  { label: t('proxyUi.credits'), value: 'credits' },
  { label: t('proxyUi.requests'), value: 'requests' },
  { label: 'Tokens', value: 'tokens' }
])

/** 最近 n 天（含今天） */
function lastDays(n: number): [Dayjs, Dayjs] {
  const today = dayjs().startOf('day')
  return [today.subtract(n - 1, 'day'), today]
}

/** 默认看最近 7 天 */
function defaultRange(): [Dayjs, Dayjs] {
  return lastDays(7)
}

/** 每日统计的日期范围，两端都含；清空后回到默认的最近 7 天 */
const dayRange = ref<[Dayjs, Dayjs]>(defaultRange())

function onRangeChange(value: [Dayjs, Dayjs] | null): void {
  dayRange.value = value ?? defaultRange()
}

/** 不能选今天以后：未来没有用量，选了只会画出一截 0 */
function disabledFuture(current: Dayjs): boolean {
  return current.isAfter(dayjs(), 'day')
}

const rangePresets = computed(() =>
  [7, 30, 90].map((n) => ({ label: t('proxyUi.lastDays', { count: n }), value: lastDays(n) }))
)

function dayKey(at: number): string {
  const d = new Date(at)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * 按天连续补齐：没用的那天也要有一个 0 点，否则折线会把两次使用之间的空档连成一条斜线，
 * 看起来像那几天也在持续消耗。范围由日期选择器决定，两端都含。
 */
const days = computed(() => {
  const byDay = usage.value?.byDay ?? {}
  if (!Object.keys(byDay).length) return []
  const [start, end] = dayRange.value
  const last = end.startOf('day').toDate()
  const out: { day: string; stats: ProxyKeyStats }[] = []
  // 按日期对象步进而不是加 86400000：跨夏令时那天不是 24 小时
  for (const cursor = start.startOf('day').toDate(); cursor <= last; cursor.setDate(cursor.getDate() + 1)) {
    const key = dayKey(cursor.getTime())
    out.push({
      day: key,
      stats: byDay[key] ?? { requests: 0, failed: 0, credits: 0, inputTokens: 0, outputTokens: 0 }
    })
  }
  return out
})

function metricValue(stats: ProxyKeyStats): number {
  if (metric.value === 'requests') return stats.requests
  if (metric.value === 'tokens') return stats.inputTokens + stats.outputTokens
  return stats.credits
}

function metricText(value: number): string {
  if (metric.value === 'credits') return formatCredits(value, true)
  if (metric.value === 'tokens') return compact(value)
  return String(Math.round(value))
}

const chartBox = ref<HTMLElement | null>(null)
const chartWidth = ref(820)
const CHART_HEIGHT = 200
const PAD = { top: 14, right: 16, bottom: 26, left: 52 }

const observer = new ResizeObserver((records) => {
  const width = records[0]?.contentRect.width
  if (width) chartWidth.value = width
})
/**
 * 「按模型」「用量历史」两张表撑满弹窗剩余高度：量出各自容器的高度，
 * 减去表头（与分页）后作为 scroll.y，表体在里面滚动，表头与分页始终可见。
 */
const TABLE_HEAD = 39
const PAGINATION = 40
const modelBox = ref<HTMLElement | null>(null)
const recentBox = ref<HTMLElement | null>(null)
const boxHeights = ref<Record<string, number>>({})
const boxObserver = new ResizeObserver((records) => {
  const next = { ...boxHeights.value }
  for (const r of records) {
    const id = (r.target as HTMLElement).dataset.box
    if (id && r.contentRect.height) next[id] = r.contentRect.height
  }
  boxHeights.value = next
})
for (const box of [modelBox, recentBox]) {
  watch(box, (el, prev) => {
    if (prev) boxObserver.unobserve(prev)
    if (el) boxObserver.observe(el)
  })
}
const modelTableY = computed(() => Math.max(120, (boxHeights.value.model ?? 300) - TABLE_HEAD))
const recentTableY = computed(() =>
  Math.max(120, (boxHeights.value.recent ?? 300) - TABLE_HEAD - PAGINATION)
)

watch(chartBox, (el, prev) => {
  if (prev) observer.unobserve(prev)
  if (el) observer.observe(el)
})
onBeforeUnmount(() => {
  observer.disconnect()
  boxObserver.disconnect()
})

const plot = computed(() => {
  const list = days.value
  const innerW = Math.max(80, chartWidth.value - PAD.left - PAD.right)
  const innerH = CHART_HEIGHT - PAD.top - PAD.bottom
  if (!list.length) return { points: [], line: '', area: '', yTicks: [], xTicks: [], innerW, innerH }

  const values = list.map((item) => metricValue(item.stats))
  const max = Math.max(...values, 0)
  const top = max > 0 ? max * 1.15 : 1
  const step = list.length > 1 ? innerW / (list.length - 1) : 0

  const points = list.map((item, i) => ({
    x: list.length > 1 ? PAD.left + i * step : PAD.left + innerW / 2,
    y: PAD.top + innerH - (values[i] / top) * innerH,
    day: item.day,
    stats: item.stats,
    value: values[i]
  }))
  const line = smoothLinePath(points)
  const baseY = PAD.top + innerH
  const area = `${line} L${points.at(-1)!.x.toFixed(2)},${baseY} L${points[0].x.toFixed(2)},${baseY} Z`

  const yTicks = Array.from({ length: 5 }, (_, i) => ({
    y: PAD.top + innerH - (i / 4) * innerH,
    label: metricText((top * i) / 4)
  }))
  // 横轴最多 6 个日期，其余靠悬停看
  const every = Math.max(1, Math.ceil(list.length / 6))
  const xTicks = points
    .map((p, i) => ({ ...p, i }))
    .filter((p) => p.i % every === 0 || p.i === points.length - 1)
    .map((p) => ({
      x: p.x,
      label: p.day.slice(5),
      anchor: points.length === 1 ? 'middle' : p.i === 0 ? 'start' : p.i === points.length - 1 ? 'end' : 'middle'
    }))

  return { points, line, area, yTicks, xTicks, innerW, innerH }
})

const hoverIndex = ref<number | null>(null)
const hoverPoint = computed(() =>
  hoverIndex.value === null ? null : (plot.value.points[hoverIndex.value] ?? null)
)

function onMove(event: MouseEvent): void {
  const points = plot.value.points
  if (!points.length) return
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * chartWidth.value
  let best = 0
  for (let i = 1; i < points.length; i++) {
    if (Math.abs(points[i].x - x) < Math.abs(points[best].x - x)) best = i
  }
  hoverIndex.value = best
}

const tooltipStyle = computed(() => {
  const point = hoverPoint.value
  if (!point) return {}
  const flip = point.x > chartWidth.value * 0.6
  return {
    left: `${point.x}px`,
    top: `${Math.max(0, point.y - 12)}px`,
    transform: flip ? 'translate(calc(-100% - 10px), -100%)' : 'translate(10px, -100%)'
  }
})

const LINE_COLOR = '#1677ff'
const tab = ref<'daily' | 'model' | 'recent'>('daily')
</script>

<template>
  <a-modal
    :open="true"
    centered
    width="min(1160px, 94vw)"
    :footer="null"
    :mask-closable="true"
    wrap-class-name="proxy-keys-modal"
    @cancel="emit('close')"
  >
    <template #title>
      <span class="title">
        <template v-if="detail">
          <a-button type="text" size="small" @click="detailId = null">
            <template #icon><ArrowLeftOutlined /></template>
          </a-button>
          <KeyOutlined />
          {{ detail.name }}
          <a-tag v-if="detail.isDefault" :bordered="false" color="success">{{ $t('proxyUi.inUse') }}</a-tag>
          <a-tag v-else-if="!detail.enabled" :bordered="false">{{ $t('proxyUi.disabledTag') }}</a-tag>
        </template>
        <template v-else>
          <KeyOutlined />
          {{ $t('proxyUi.keysTitle') }}
        </template>
      </span>
    </template>

    <div class="modal-body">
      <!-- ================= 列表 ================= -->
      <template v-if="!detail">
        <a-form layout="vertical" class="create-form">
          <a-row :gutter="12" align="bottom">
            <a-col :span="11">
              <a-form-item :label="$t('proxyUi.name')">
                <a-input
                  v-model:value="newName"
                  :placeholder="$t('proxyUi.newNamePlaceholder')"
                  :maxlength="40"
                  allow-clear
                  @press-enter="create"
                />
              </a-form-item>
            </a-col>
            <a-col :span="7">
              <a-form-item :label="$t('proxyUi.creditLimit')">
                <a-input-number
                  v-model:value="newLimit"
                  :min="0"
                  :step="10"
                  :precision="2"
                  :placeholder="$t('proxyUi.creditLimitPlaceholder')"
                  style="width: 100%"
                />
              </a-form-item>
            </a-col>
            <a-col :span="6">
              <a-form-item label=" ">
                <a-button type="primary" block :loading="creating" @click="create">
                  <template #icon><PlusOutlined /></template>
                  {{ $t('proxyUi.addKey') }}
                </a-button>
              </a-form-item>
            </a-col>
          </a-row>
        </a-form>

        <div class="list-head">
          <span class="list-title">{{ $t('proxyUi.allKeys', { count: keys.length }) }}</span>
          <a-button type="text" size="small" :loading="loading" @click="load">
            <template #icon><ReloadOutlined /></template>
            {{ $t('common.refresh') }}
          </a-button>
        </div>

        <div class="table-area">
          <a-table
            :columns="columns"
            :data-source="keys"
            row-key="id"
            size="small"
            :loading="loading"
            :pagination="false"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'name'">
                <span class="name-cell">
                  <span class="key-name" :title="record.name">{{ record.name }}</span>
                  <!-- 默认 Key 就是当前在用的那个：页面上显示、一键写入客户端的都是它 -->
                  <a-tag v-if="record.isDefault" :bordered="false" color="success" class="mini-tag">
                    {{ $t('proxyUi.inUse') }}
                  </a-tag>
                </span>
              </template>
              <template v-else-if="column.key === 'key'">
                <span class="key-cell" @click.stop>
                  <span class="mono key-text">
                    {{ revealed.has(record.id) ? record.key : maskKey(record.key) }}
                  </span>
                  <a-button type="text" size="small" @click="toggleReveal(record.id)">
                    <template #icon>
                      <EyeInvisibleOutlined v-if="revealed.has(record.id)" />
                      <EyeOutlined v-else />
                    </template>
                  </a-button>
                  <a-button type="text" size="small" @click="copyText(record.key, $t('common.copiedLabel', { label: 'API Key' }))">
                    <template #icon><CopyOutlined /></template>
                  </a-button>
                </span>
              </template>
              <template v-else-if="column.key === 'limit'">
                <div class="limit-cell">
                  <span class="num">
                    {{ formatCredits(record.total.credits, true) }}
                    <span class="muted">/ {{ limitText(record) }}</span>
                  </span>
                  <a-progress
                    v-if="usedPercent(record) !== null"
                    :percent="usedPercent(record)!"
                    :show-info="false"
                    size="small"
                    :status="usedPercent(record)! >= 100 ? 'exception' : 'normal'"
                  />
                </div>
              </template>
              <template v-else-if="column.key === 'requests'">
                <span class="num">{{ record.total.requests }}</span>
              </template>
              <template v-else-if="column.key === 'enabled'">
                <span @click.stop>
                  <a-switch
                    size="small"
                    :checked="record.enabled"
                    :disabled="record.isDefault"
                    @change="(v: any) => toggleEnabled(record, !!v)"
                  />
                </span>
              </template>
              <template v-else-if="column.key === 'action'">
                <!-- 纯文字按钮：几个动作并排时比一排图标更好认 -->
                <span class="row-actions">
                  <a-button type="link" size="small" @click.stop="openDetail(record)">{{ $t('proxyUi.stats') }}</a-button>
                  <a-button type="link" size="small" @click.stop="startEdit(record)">{{ $t('common.edit') }}</a-button>
                  <a-tooltip
                    :title="
                      record.isDefault
                        ? $t('proxyUi.keyInUseTip')
                        : record.enabled
                          ? ''
                          : $t('proxyUi.keyDisabledTip')
                    "
                  >
                    <a-button
                      type="link"
                      size="small"
                      :disabled="record.isDefault || !record.enabled"
                      @click.stop="makeDefault(record)"
                    >
                      {{ $t('proxyUi.useThisKey') }}
                    </a-button>
                  </a-tooltip>
                  <a-tooltip :title="record.isDefault ? $t('proxyUi.defaultKeyUndeletable') : ''">
                    <a-button
                      type="link"
                      size="small"
                      danger
                      :disabled="record.isDefault"
                      @click.stop="remove(record)"
                    >
                      {{ $t('common.delete') }}
                    </a-button>
                  </a-tooltip>
                </span>
              </template>
            </template>
            <template #emptyText>
              <span class="muted">{{ $t('proxyUi.noKeys') }}</span>
            </template>
          </a-table>
        </div>
      </template>

      <!-- ================= 详情 ================= -->
      <template v-else>
        <div class="detail-top">
          <div class="key-cell">
            <span class="mono key-text">
              {{ revealed.has(detail.id) ? detail.key : maskKey(detail.key) }}
            </span>
            <a-button type="text" size="small" @click="toggleReveal(detail.id)">
              <template #icon>
                <EyeInvisibleOutlined v-if="revealed.has(detail.id)" />
                <EyeOutlined v-else />
              </template>
            </a-button>
            <a-button type="text" size="small" @click="copyText(detail.key, $t('common.copiedLabel', { label: 'API Key' }))">
              <template #icon><CopyOutlined /></template>
            </a-button>
          </div>
          <a-space>
            <a-button size="small" @click="startEdit(detail)">
              <template #icon><EditOutlined /></template>
              {{ $t('common.edit') }}
            </a-button>
            <a-button size="small" :loading="usageLoading" @click="loadUsage">
              <template #icon><ReloadOutlined /></template>
            </a-button>
            <a-button size="small" danger :disabled="!total.requests" @click="resetUsage">
              {{ $t('proxyUi.resetUsage') }}
            </a-button>
          </a-space>
        </div>

        <div class="stat-cards">
          <div class="stat-card">
            <span class="muted">{{ $t('proxyUi.totalRequests') }}</span>
            <strong class="num">{{ total.requests }}</strong>
            <span v-if="total.failed" class="muted sub bad">{{ $t('proxyUi.failedCount', { count: total.failed }) }}</span>
          </div>
          <div class="stat-card">
            <span class="muted">{{ $t('proxyUi.totalCredits') }}</span>
            <strong class="num">{{ formatCredits(total.credits, true) }}</strong>
            <span class="muted sub">{{ $t('proxyUi.quotaValue', { value: limitText(detail) }) }}</span>
          </div>
          <div class="stat-card">
            <span class="muted">{{ $t('proxyUi.inputTokens') }}</span>
            <strong class="num">{{ compact(total.inputTokens) }}</strong>
          </div>
          <div class="stat-card">
            <span class="muted">{{ $t('proxyUi.outputTokens') }}</span>
            <strong class="num">{{ compact(total.outputTokens) }}</strong>
          </div>
        </div>

        <a-tabs v-model:active-key="tab" size="small" class="detail-tabs">
          <a-tab-pane key="daily" :tab="$t('proxyUi.dailyStats')">
            <div class="chart-head">
              <!-- 不写 size，跟随设置里的控件尺寸（默认 / 大尺寸） -->
              <a-segmented v-model:value="metric" :options="metricOptions" />
              <a-range-picker
                :value="dayRange"
                :allow-clear="false"
                :disabled-date="disabledFuture"
                :presets="rangePresets"
                class="range-picker"
                @change="(v: any) => onRangeChange(v)"
              />
            </div>
            <div ref="chartBox" class="chart-box">
              <svg
                v-if="days.length"
                class="chart"
                :viewBox="`0 0 ${chartWidth} ${CHART_HEIGHT}`"
                :style="{ height: `${CHART_HEIGHT}px` }"
                @mousemove="onMove"
                @mouseleave="hoverIndex = null"
              >
                <defs>
                  <linearGradient id="key-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" :stop-color="LINE_COLOR" stop-opacity="0.26" />
                    <stop offset="100%" :stop-color="LINE_COLOR" stop-opacity="0.02" />
                  </linearGradient>
                </defs>
                <g class="grid">
                  <template v-for="(tick, i) in plot.yTicks" :key="`y${i}`">
                    <line :x1="PAD.left" :y1="tick.y" :x2="PAD.left + plot.innerW" :y2="tick.y" />
                    <text :x="PAD.left - 8" :y="tick.y + 3.5" text-anchor="end">{{ tick.label }}</text>
                  </template>
                  <text
                    v-for="tick in plot.xTicks"
                    :key="`x${tick.label}`"
                    :x="tick.x"
                    :y="CHART_HEIGHT - 8"
                    :text-anchor="tick.anchor"
                  >
                    {{ tick.label }}
                  </text>
                </g>
                <path :d="plot.area" fill="url(#key-area)" />
                <path :d="plot.line" fill="none" :stroke="LINE_COLOR" stroke-width="1.8" />
                <circle
                  v-for="(p, i) in plot.points"
                  :key="i"
                  :cx="p.x"
                  :cy="p.y"
                  r="2.4"
                  :fill="LINE_COLOR"
                />
                <g v-if="hoverPoint">
                  <line
                    class="hover-line"
                    :x1="hoverPoint.x"
                    :y1="PAD.top"
                    :x2="hoverPoint.x"
                    :y2="PAD.top + plot.innerH"
                  />
                  <circle :cx="hoverPoint.x" :cy="hoverPoint.y" r="4" fill="#fff" :stroke="LINE_COLOR" stroke-width="2" />
                </g>
              </svg>
              <div v-else class="chart-empty muted">
                <LineChartOutlined />
                {{ $t('proxyUi.noUsage') }}
              </div>
              <div v-if="hoverPoint" class="tooltip" :style="tooltipStyle">
                <div class="tooltip-time">{{ hoverPoint.day }}</div>
                <I18nT keypath="proxyUi.tooltipRequests" tag="div">
                  <template #value><strong>{{ hoverPoint.stats.requests }}</strong></template>
                </I18nT>
                <I18nT keypath="proxyUi.tooltipCredits" tag="div">
                  <template #value><strong>{{ formatCredits(hoverPoint.stats.credits, true) }}</strong></template>
                </I18nT>
                <div>
                  {{
                    $t('proxyUi.tooltipTokens', {
                      input: compact(hoverPoint.stats.inputTokens),
                      output: compact(hoverPoint.stats.outputTokens)
                    })
                  }}
                </div>
              </div>
            </div>
          </a-tab-pane>

          <a-tab-pane key="model" :tab="$t('proxyUi.byModel')">
            <div ref="modelBox" data-box="model" class="fill-box">
            <a-table
              :columns="modelColumns"
              :data-source="modelRows"
              row-key="model"
              size="small"
              :pagination="false"
              :scroll="{ y: modelTableY }"
              :loading="usageLoading"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'model'">
                  <span class="mono">{{ record.model }}</span>
                </template>
                <template v-else-if="column.key === 'inputTokens'">
                  <span class="num">{{ compact(record.inputTokens) }}</span>
                </template>
                <template v-else-if="column.key === 'outputTokens'">
                  <span class="num">{{ compact(record.outputTokens) }}</span>
                </template>
                <template v-else-if="column.key === 'credits'">
                  <span class="num">{{ formatCredits(record.credits, true) }}</span>
                </template>
              </template>
              <template #emptyText><span class="muted">{{ $t('proxyUi.noUsage') }}</span></template>
            </a-table>
            </div>
          </a-tab-pane>

          <a-tab-pane key="recent" :tab="$t('proxyUi.usageHistory', { count: recentPagination.total })">
            <div ref="recentBox" data-box="recent" class="fill-box">
            <a-table
              :columns="recentColumns"
              :data-source="recentRows"
              row-key="rowKey"
              size="small"
              :pagination="recentPagination"
              :scroll="{ y: recentTableY }"
              :loading="usageLoading"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'at'">
                  <span class="mono muted">{{ formatDateTime(record.at) }}</span>
                </template>
                <template v-else-if="column.key === 'model'">
                  <span class="mono">{{ record.model }}</span>
                </template>
                <template v-else-if="column.key === 'protocol'">
                  <span class="muted">{{ PROTOCOL_LABEL[record.protocol as ProxyProtocol] }}</span>
                </template>
                <template v-else-if="column.key === 'ok'">
                  <a-tag :bordered="false" :color="record.ok ? 'success' : 'error'">
                    {{ record.ok ? $t('common.success') : $t('common.failed') }}
                  </a-tag>
                </template>
                <template v-else-if="column.key === 'inputTokens'">
                  <span class="num">{{ compact(record.inputTokens) }}</span>
                </template>
                <template v-else-if="column.key === 'outputTokens'">
                  <span class="num">{{ compact(record.outputTokens) }}</span>
                </template>
                <template v-else-if="column.key === 'credits'">
                  <span class="num">{{ formatCredits(record.credits, true) }}</span>
                </template>
                <template v-else-if="column.key === 'durationMs'">
                  <span class="num muted">{{ (record.durationMs / 1000).toFixed(1) }}s</span>
                </template>
              </template>
              <template #emptyText><span class="muted">{{ $t('proxyUi.noUsage') }}</span></template>
            </a-table>
            </div>
          </a-tab-pane>
        </a-tabs>
      </template>
    </div>
  </a-modal>

  <!-- 编辑名称与积分额度：叠在管理弹窗上面，zIndex 要比它高 -->
  <a-modal
    :open="!!editTarget"
    centered
    :width="420"
    :z-index="1100"
    :title="editTarget ? $t('proxyUi.editKeyTitle', { name: editTarget.name }) : ''"
    :ok-text="$t('common.save')"
    :confirm-loading="saving"
    :mask-closable="true"
    @ok="saveEdit"
    @cancel="editTarget = null"
  >
    <a-form layout="vertical">
      <a-form-item :label="$t('proxyUi.name')" required>
        <a-input v-model:value="editName" :maxlength="40" :placeholder="$t('proxyUi.editNamePlaceholder')" @press-enter="saveEdit" />
      </a-form-item>
      <a-form-item :label="$t('proxyUi.creditLimit')" :extra="$t('proxyUi.creditLimitExtra')">
        <a-input-number
          v-model:value="editLimit"
          :min="0"
          :step="10"
          :precision="2"
          :placeholder="$t('proxyUi.creditLimitPlaceholder')"
          style="width: 100%"
        />
      </a-form-item>
    </a-form>
  </a-modal>

</template>

<style scoped>
/* 名称与「当前使用」标签同一行：名称过长时省略，标签不被挤掉 */
.name-cell { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; }
.name-cell .key-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name-cell .mini-tag { flex: 0 0 auto; }

/* 操作列的文字按钮紧挨着排，去掉 link 按钮自带的左右内边距 */
.row-actions { display: inline-flex; align-items: center; gap: 10px; }
.row-actions :deep(.ant-btn) { padding: 0; height: auto; }

.title { display: inline-flex; align-items: center; gap: 8px; }

/* 固定高度：列表 0 行到几十行、列表与详情之间切换，弹窗都不跳 */
.modal-body {
  display: flex;
  flex-direction: column;
  height: clamp(520px, calc(80vh - 108px), 720px);
}

.create-form :deep(.ant-form-item) { margin-bottom: 0; }

.list-head {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 8px;
}
.list-title { font-weight: 500; }

.table-area {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
}

.key-name { font-weight: 600; }
.mini-tag { margin-left: 6px; font-size: 11px; line-height: 17px; }

.key-cell { display: inline-flex; align-items: center; gap: 2px; min-width: 0; }
.key-cell :deep(.ant-btn) { width: 22px; height: 22px; min-width: 22px; padding: 0; }
.key-text { font-size: 12px; word-break: break-all; }

.limit-cell { display: flex; flex-direction: column; gap: 2px; font-size: 12px; }
.limit-cell :deep(.ant-progress) { margin: 0; line-height: 1; }


.detail-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--kal-block-bg);
}


.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-top: 12px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--kal-border);
  border-radius: 10px;
  font-size: 12px;
}
.stat-card strong { font-size: 20px; line-height: 1.3; }
.stat-card .sub { font-size: 11px; }

/* 标签页撑满详情剩余高度，内容区一路传下去，表格容器才能量到真实可用高度 */
.detail-tabs { flex: 1; min-height: 0; margin-top: 8px; }
.detail-tabs :deep(.ant-tabs-content-holder) { flex: 1; min-height: 0; }
.detail-tabs :deep(.ant-tabs-content),
.detail-tabs :deep(.ant-tabs-tabpane-active) { height: 100%; }
.fill-box { height: 100%; overflow: hidden; }

/*
 * 日期范围不写死宽度：大尺寸下字号更大，两个 YYYY-MM-DD 会被截断。
 * 留足最小宽度，日期按字符宽度自然撑开
 */
.range-picker { flex: 0 0 auto; min-width: 280px; }
.range-picker :deep(.ant-picker-input > input) { min-width: 10ch; }

.chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
}
.chart-box {
  position: relative;
  padding: 4px 0;
  border-radius: 12px;
  background: var(--kal-block-bg);
}
.chart { display: block; width: 100%; }
.chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 200px;
  font-size: 13px;
}
.grid line { stroke: var(--kal-border); stroke-width: 1; }
.grid text { fill: var(--kal-muted); font-size: 10.5px; }
.hover-line { stroke: var(--kal-muted); stroke-width: 1; stroke-dasharray: 3 3; }
.tooltip {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  padding: 6px 10px;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
  background: var(--kal-card-bg);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
  font-size: 12px;
  line-height: 1.6;
  white-space: nowrap;
}
.tooltip-time { color: var(--kal-muted); font-size: 11px; }

.num { font-variant-numeric: tabular-nums; }
.bad { color: #ff4d4f; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>

<style>
.proxy-keys-modal .table-area .ant-table-thead > tr > th {
  position: sticky;
  top: 0;
  z-index: 1;
}
</style>
