<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import {
  CloudUploadOutlined,
  UploadOutlined,
  FolderOpenOutlined,
  ProfileOutlined,
  ReloadOutlined,
  DownloadOutlined
} from '@ant-design/icons-vue'
import RefreshTaskLogModal from '@/components/accounts/RefreshTaskLogModal.vue'
import {
  BACKUP_CYCLE_OPTIONS,
  BACKUP_KEEP_MAX,
  BACKUP_KEEP_MIN,
  BACKUP_MIN_INTERVAL_MINUTES,
  WEEKDAY_LABELS,
  describeBackupCycle,
  normalizeBackupCycle,
  normalizeBackupKeep,
  type BackupCycle
} from '@shared/backupSchedule'
import { DEFAULT_SETTINGS } from '@shared/types'
import CloudSettings from '@/components/common/CloudSettings.vue'
import type {
  AppSettings,
  BackupScheduleStatus,
  DataBackupSummary,
  LayoutMode,
  ThemeMode
} from '@shared/types'
import ThemeModeIcon from '@/components/common/ThemeModeIcon.vue'
import LayoutModeIcon from '@/components/common/LayoutModeIcon.vue'
import {
  PORTAL_LOCALE_CUSTOM,
  PORTAL_LOCALE_PRESETS,
  isPresetPortalLocale,
  normalizePortalLocale
} from '@shared/portalLocale'
import {
  LANGUAGES,
  SYSTEM_FALLBACK_LANGUAGE,
  languageMeta,
  type LanguageSetting
} from '@shared/i18n'
import { I18nT, locale, t } from '@/i18n'
import { useSettingsStore } from '@/stores/settings'
import SettingSwitch from '@/components/common/SettingSwitch.vue'
import PathMenu from '@/components/common/PathMenu.vue'
import { useAccountsStore } from '@/stores/accounts'
import { useKeysStore } from '@/stores/keys'
import { formatCheckedAt } from '@/utils/format'
import { now, useClock } from '@/utils/now'
import { bodyPopupContainer, confirmDanger } from '@/utils/ui'

const settingsStore = useSettingsStore()
const accountsStore = useAccountsStore()
const keysStore = useKeysStore()
useClock(() => accountsStore.nextKeyRefreshAt || accountsStore.nextUsageRefreshAt || keysStore.nextUsageRefreshAt
  ? 'countdown' : 'calendar')

const settings = computed(() => settingsStore.settings)
const proxyDraft = ref(settingsStore.settings.proxyUrl)

/**
 * 各设置卡片共用的表单栅格：左侧固定标签宽度，右侧自适应。
 * 中日文标签短，130px 够用；英文、韩文、越南文的标签长得多，放宽到 200px，再长的允许折行，
 * 不会盖到右侧的开关上。
 */
const FORM_LAYOUT = computed(() => ({
  layout: 'horizontal' as const,
  labelWrap: true,
  labelCol: { flex: `0 0 ${['zh-CN', 'zh-TW', 'ja'].includes(locale.value) ? 130 : 200}px` },
  wrapperCol: { flex: '1 1 auto' }
}))


/** 下次刷新的时间与倒计时，跟着共享时钟每 5 秒重算 */
function nextRefreshText(at: number | null): string {
  if (!at) return t('settings.nextRefreshOff')
  const remain = at - now.value
  // 到期后到期时间会被立刻往后推，这里还没推说明本轮正在执行或在等手动任务让路
  if (remain <= 0) return t('settings.nextRefreshRunning')
  const minutes = Math.floor(remain / 60_000)
  const seconds = Math.floor((remain % 60_000) / 1000)
  const countdown = minutes
    ? t('settings.countdownMinutes', { minutes, seconds })
    : t('settings.countdownSeconds', { seconds })
  return t('settings.nextRefreshAt', { time: formatCheckedAt(at, now.value), countdown })
}

const nextKeyRefreshText = computed(() => nextRefreshText(accountsStore.nextKeyRefreshAt))
const nextUsageRefreshText = computed(() => nextRefreshText(accountsStore.nextUsageRefreshAt))
const nextApiKeyUsageRefreshText = computed(() => nextRefreshText(keysStore.nextUsageRefreshAt))

watch(
  () => settingsStore.settings.proxyUrl,
  (value) => {
    if (value !== proxyDraft.value) proxyDraft.value = value
  }
)

/**
 * 界面语言选项：语言名一律用该语言自己的写法（English、日本語……），切错了也认得出来；
 * 「跟随系统」后面带上系统语言实际对应的那一种。
 */
const languageOptions = computed<{ value: LanguageSetting; label: string }[]>(() => {
  const system = languageMeta(settingsStore.appInfo?.systemLanguage ?? SYSTEM_FALLBACK_LANGUAGE)
  return [
    { value: 'system', label: t('settings.languageSystem', { name: system.nativeName }) },
    ...LANGUAGES.map((item) => ({ value: item.code, label: item.nativeName }))
  ]
})

const themeModeOptions = computed<{ value: ThemeMode; label: string }[]>(() => [
  { value: 'auto', label: t('settings.themeAuto') },
  { value: 'light', label: t('settings.themeLight') },
  { value: 'dark', label: t('settings.themeDark') }
])

const layoutModeOptions = computed<{ value: LayoutMode; label: string }[]>(() => [
  { value: 'side', label: t('settings.layoutSide') },
  { value: 'top', label: t('settings.layoutTop') }
])

/** 主题色预设 */
const colorOptions = computed<{ value: string; label: string }[]>(() => [
  { value: '#7c3aed', label: t('settings.colorViolet') },
  { value: '#1677ff', label: t('settings.colorSkyBlue') },
  { value: '#13c2c2', label: t('settings.colorCyan') },
  { value: '#52c41a', label: t('settings.colorEmerald') },
  { value: '#fa8c16', label: t('settings.colorAmber') },
  { value: '#eb2f96', label: t('settings.colorSakura') },
  { value: '#f5222d', label: t('settings.colorVermilion') }
])


const closeActionOptions = computed<{ value: AppSettings['closeAction']; label: string }[]>(() => [
  { value: 'ask', label: t('settings.closeAsk') },
  { value: 'minimize', label: t('settings.closeMinimize') },
  { value: 'quit', label: t('settings.closeQuit') }
])

const portalLocale = computed(
  () => settings.value.portalLocale ?? DEFAULT_SETTINGS.portalLocale
)

/** 预设与主进程共用同一份，末尾追加「自定义」入口 */
const localeSelectOptions = computed(() => [
  ...PORTAL_LOCALE_PRESETS.map((item) => ({ value: item.value, label: item.label })),
  { value: PORTAL_LOCALE_CUSTOM, label: t('settings.browserLocaleCustom') }
])

/**
 * 是否处于自定义模式。
 * 初值看当前取值是否落在预设里：手输过 zh-Hant-HK 这类值时，重新进设置页要保持自定义态。
 */
const localeCustomMode = ref(!isPresetPortalLocale(portalLocale.value))

/** 自定义输入走本地草稿，回车或点保存才提交，避免每敲一个字母写一次设置 */
const localeDraft = ref(portalLocale.value)

watch(
  () => settingsStore.settings.portalLocale,
  (value) => {
    if (value !== localeDraft.value) localeDraft.value = value
    // 设置被外部改成非预设值（如恢复默认后再手改）时同步切换模式
    if (!isPresetPortalLocale(value)) localeCustomMode.value = true
  }
)

/** 自定义模式下下拉固定停在「自定义」，否则跟随当前预设 */
const localeSelectValue = computed(() =>
  localeCustomMode.value ? PORTAL_LOCALE_CUSTOM : portalLocale.value
)

/** 支持按地区名或语言标签搜索，输入 ru 或「俄」都能筛到 */
function filterLocaleOption(input: string, option: { value: string; label: string }): boolean {
  const keyword = input.trim().toLowerCase()
  if (!keyword) return true
  return (
    option.value.toLowerCase().includes(keyword) || option.label.toLowerCase().includes(keyword)
  )
}

function onLocaleSelect(value: string): void {
  if (value === PORTAL_LOCALE_CUSTOM) {
    // 只切模式、不动已生效的值：等用户填完再提交，避免中途把地区改成空
    localeCustomMode.value = true
    localeDraft.value = portalLocale.value
    return
  }
  localeCustomMode.value = false
  update({ portalLocale: value })
}

/** 提交前规范化：与主进程同一套实现，避免界面显示的和实际生效的不一致 */
function savePortalLocale(): void {
  const normalized = normalizePortalLocale(localeDraft.value)
  localeDraft.value = normalized
  // 填的正好是预设值时收起输入框，回到下拉直选的状态
  if (isPresetPortalLocale(normalized)) localeCustomMode.value = false
  if (normalized !== portalLocale.value) update({ portalLocale: normalized })
}

/** 设置缺失时回落到默认的「最小化到托盘」，避免下拉显示空白 */
const closeAction = computed(
  () => settings.value.closeAction ?? DEFAULT_SETTINGS.closeAction
)

function update(patch: Parameters<typeof settingsStore.update>[0]): void {
  void settingsStore.update(patch)
}

/*
 * 整数类设置（刷新间隔、并发、频率限制、导入并发）统一走草稿：
 * 输入框绑定草稿而不是设置值，输入过程中只改草稿，失焦时才取整、夹到范围内并写入设置。
 * 若在 change 时直接回写默认值，删到最后一位就会被改回默认值，用户打不出 2 这样的个位数。
 * 失焦时若为空，补该项的最小值（等待秒数为 0，其余为 1）。
 */
type IntSettingKey =
  | 'keyRefreshInterval'
  | 'usageRefreshInterval'
  | 'concurrency'
  | 'refreshThrottleEvery'
  | 'refreshThrottleWaitSeconds'
  | 'apiKeyUsageRefreshInterval'
  | 'apiKeyRefreshConcurrency'
  | 'apiKeyThrottleEvery'
  | 'apiKeyThrottleWaitSeconds'
  | 'importConcurrency'

/** 各项的取值范围，与输入框上的 min / max 一致 */
const INT_RANGE: Record<IntSettingKey, { min: number; max: number }> = {
  keyRefreshInterval: { min: 1, max: 600 },
  usageRefreshInterval: { min: 1, max: 600 },
  concurrency: { min: 1, max: 20 },
  refreshThrottleEvery: { min: 1, max: 10000 },
  refreshThrottleWaitSeconds: { min: 0, max: 3600 },
  apiKeyUsageRefreshInterval: { min: 1, max: 600 },
  apiKeyRefreshConcurrency: { min: 1, max: 20 },
  apiKeyThrottleEvery: { min: 1, max: 10000 },
  apiKeyThrottleWaitSeconds: { min: 0, max: 3600 },
  importConcurrency: { min: 1, max: 100 }
}

const INT_KEYS = Object.keys(INT_RANGE) as IntSettingKey[]

function readIntDrafts(): Record<IntSettingKey, number | null> {
  const draft = {} as Record<IntSettingKey, number | null>
  for (const key of INT_KEYS) {
    const value = settings.value[key]
    draft[key] = typeof value === 'number' && Number.isFinite(value) ? value : DEFAULT_SETTINGS[key]
  }
  return draft
}

const intDraft = ref<Record<IntSettingKey, number | null>>(readIntDrafts())

// 设置在别处变了（恢复默认、导入配置）时同步草稿；正在编辑中清空的输入框（草稿为 null）不动
watch(
  () => INT_KEYS.map((key) => settings.value[key]),
  () => {
    const latest = readIntDrafts()
    for (const key of INT_KEYS) {
      if (intDraft.value[key] !== null) intDraft.value[key] = latest[key]
    }
  }
)

/** 输入过程中只记草稿，不写设置 */
function onIntChange(key: IntSettingKey, value: unknown): void {
  const num = Number(value)
  intDraft.value[key] = value === null || value === '' || !Number.isFinite(num) ? null : num
}

/** 失焦时取整、夹到范围内再写入；为空补最小值 */
function onIntBlur(key: IntSettingKey): void {
  const { min, max } = INT_RANGE[key]
  const raw = intDraft.value[key]
  const next = raw === null ? min : Math.max(min, Math.min(max, Math.round(raw)))
  intDraft.value[key] = next
  if (settings.value[key] !== next) update({ [key]: next })
}

const taskLogOpen = ref(false)
const keyTaskLogOpen = ref(false)

async function saveProxy(): Promise<void> {
  await settingsStore.update({ proxyUrl: proxyDraft.value.trim() })
  message.success(t('settings.proxySaved'))
}

function openPath(target: 'store' | 'backup'): void {
  void window.api.showPath(target)
}

/** 备份范围说明，和主进程 dataBackup 里实际打包的内容一致 */
const backupScope = computed(() => t('settings.backupScope'))

// ============ 备份计划 ============

const cycle = computed(() => normalizeBackupCycle(settings.value.backupCycle))
const cycleOptions = computed(() =>
  BACKUP_CYCLE_OPTIONS.map((item) => ({ value: item.value, label: item.label }))
)
const weekdayOptions = computed(() => WEEKDAY_LABELS.map((label, value) => ({ value, label })))
const monthDayOptions = computed(() =>
  Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: t('settings.monthDay', { day: i + 1 }) }))
)

/** 每种周期需要填哪几项，和图示一致：选了类型后右侧只出现相关的输入框 */
const cycleFields = computed(() => {
  const t = cycle.value.type
  return {
    n: t === 'nDays' || t === 'nHours' || t === 'nMinutes',
    weekday: t === 'week',
    day: t === 'month',
    hour: t === 'day' || t === 'nDays' || t === 'week' || t === 'month',
    minute: t !== 'nMinutes'
  }
})

const nUnit = computed(
  () =>
    ({ nDays: t('common.days'), nHours: t('common.hours'), nMinutes: t('common.minutes') })[
      cycle.value.type as 'nDays'
    ] ?? ''
)
const nMin = computed(() => (cycle.value.type === 'nMinutes' ? BACKUP_MIN_INTERVAL_MINUTES : 1))

function updateCycle(patch: Partial<BackupCycle>): void {
  update({ backupCycle: normalizeBackupCycle({ ...cycle.value, ...patch }) })
}

/** 换周期类型时把 N 夹进新类型的范围：从 N 小时的 2 换到 N 分钟，2 分钟低于下限 */
function changeCycleType(type: BackupCycle['type']): void {
  updateCycle({ type, n: type === 'nMinutes' ? Math.max(cycle.value.n, 30) : cycle.value.n })
}

const backupState = ref<BackupScheduleStatus | null>(null)
const backingUp = ref(false)
let offBackupStatus: (() => void) | null = null

onMounted(async () => {
  offBackupStatus = window.api.onBackupStatus((status) => (backupState.value = status))
  const res = await window.api.getBackupStatus()
  if (res.success && res.data) backupState.value = res.data
})
onUnmounted(() => offBackupStatus?.())

// 开关、周期一改，主进程会重排并推送新状态；这里再主动拉一次，避免推送比保存先到
watch(
  () => [settings.value.backupEnabled, JSON.stringify(settings.value.backupCycle)],
  async () => {
    const res = await window.api.getBackupStatus()
    if (res.success && res.data) backupState.value = res.data
  }
)

const backupNextText = computed(() => {
  const next = backupState.value?.nextAt
  if (!settings.value.backupEnabled || !next) return t('common.disabled')
  return formatCheckedAt(next, now.value)
})

const backupLastText = computed(() => {
  const s = backupState.value
  if (!s?.lastAt) return t('settings.backupNever')
  const time = formatCheckedAt(s.lastAt, now.value)
  return s.lastError ? t('settings.backupLastFailed', { time }) : time
})

async function backupNow(): Promise<void> {
  backingUp.value = true
  try {
    const res = await window.api.runBackupNow()
    if (!res.success) return void message.error(res.error || t('settings.backupFailed'))
    backupState.value = res.data ?? backupState.value
    if (res.data?.lastError) message.error(t('settings.backupFailedReason', { error: res.data.lastError }))
    else message.success(t('settings.backupDone'))
  } finally {
    backingUp.value = false
  }
}

const exporting = ref(false)
const importing = ref(false)
const resetting = ref(false)

/** 导出数据：保存后主进程会在文件管理器里选中该文件 */
async function exportAll(): Promise<void> {
  exporting.value = true
  try {
    const res = await window.api.exportAllData()
    if (!res.success) return void message.error(res.error || t('settings.exportFailed'))
    if (res.data?.saved) message.success(t('settings.exported'))
  } finally {
    exporting.value = false
  }
}

/** Modal.confirm 渲染在 body 下，组件的 scoped 样式管不到，段落间距只能内联 */
const CONFIRM_LINE = 'margin: 0 0 6px'

function formatBackupTime(at: number): string {
  return new Date(at).toLocaleString('zh-CN', { hour12: false })
}

/** 先选文件、看摘要，确认后再整体替换；替换完成后应用会自行重启 */
async function importAll(): Promise<void> {
  importing.value = true
  let summary: DataBackupSummary | null | undefined
  try {
    const res = await window.api.pickImportData()
    if (!res.success) return void message.error(res.error || t('settings.readBackupFailed'))
    summary = res.data
  } finally {
    importing.value = false
  }
  if (!summary) return
  const parts: string[] = []
  if (summary.accounts !== null) parts.push(t('settings.importAccounts', { count: summary.accounts }))
  if (summary.apiKeys !== null) parts.push(t('settings.importApiKeys', { count: summary.apiKeys }))
  if (summary.proxyKeys !== null) parts.push(t('settings.importProxyKeys', { count: summary.proxyKeys }))
  if (summary.usageHistory) parts.push(t('settings.importUsageHistory'))
  const exportedAt = summary.exportedAt ? formatBackupTime(summary.exportedAt) : t('common.unknown')
  const lines = [
    summary.appVersion
      ? t('settings.importExportedAtVersion', { time: exportedAt, version: summary.appVersion })
      : t('settings.importExportedAt', { time: exportedAt }),
    t('settings.importIncludes', {
      items: parts.join(t('settings.listSeparator')) || t('settings.importNothing')
    }),
    t('settings.importReplaceNote')
  ]
  if (summary.newerSchema) {
    lines.push(t('settings.importNewerSchema'))
  }
  confirmDanger({
    title: t('settings.importData'),
    content: h('div', lines.map((line) => h('p', { style: CONFIRM_LINE }, line))),
    okText: t('settings.importOk'),
    okButtonProps: { type: 'primary', danger: true },
    onOk: async () => {
      const res = await window.api.applyImportData()
      // 成功时应用已经重启，走不到这里；能拿到结果就是失败了
      if (!res.success) message.error(res.error || t('settings.importFailed'))
    }
  })
}

/*
 * 外部配置（机器码、Kiro IDE 端点、自动同意 AI 操作、桌面 agent）由主进程在初始化时自动还原，
 * 确认框里不逐条列出，只说清楚会删掉什么。
 */
function resetAll(): void {
  confirmDanger({
    title: t('settings.resetData'),
    content: h('div', [
      h('p', { style: CONFIRM_LINE }, t('settings.resetContent')),
      h('p', { style: CONFIRM_LINE }, t('settings.resetIrreversible'))
    ]),
    okText: t('settings.resetOk'),
    okButtonProps: { type: 'primary', danger: true },
    onOk: async () => {
      resetting.value = true
      const res = await window.api.resetAllData()
      resetting.value = false
      if (!res.success) message.error(res.error || t('settings.resetFailed'))
    }
  })
}
</script>

<template>
  <div>
    <a-card size="small" :title="$t('settings.appearanceTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.language')">
          <a-select
            :value="settings.language"
            :options="languageOptions"
            style="width: 240px"
            @change="(value: unknown) => update({ language: value as LanguageSetting })"
          />
          <div class="choice-hint">{{ $t('settings.languageHint') }}</div>
        </a-form-item>
        <a-form-item :label="$t('settings.themeMode')">
          <div class="choice-group" role="radiogroup" :aria-label="$t('settings.themeMode')">
            <button
              v-for="opt in themeModeOptions"
              :key="opt.value"
              type="button"
              role="radio"
              class="choice-card"
              :class="{ selected: settings.themeMode === opt.value }"
              :aria-checked="settings.themeMode === opt.value"
              @click="update({ themeMode: opt.value })"
            >
              <ThemeModeIcon :mode="opt.value" />
              <span class="choice-label">{{ opt.label }}</span>
            </button>
          </div>
          <div class="choice-hint">{{ $t('settings.themeModeHint') }}</div>
        </a-form-item>
        <a-form-item :label="$t('settings.primaryColor')">
          <div class="choice-group" role="radiogroup" :aria-label="$t('settings.primaryColor')">
            <button
              v-for="opt in colorOptions"
              :key="opt.value"
              type="button"
              role="radio"
              class="choice-card"
              :class="{ selected: settings.primaryColor === opt.value }"
              :aria-checked="settings.primaryColor === opt.value"
              @click="update({ primaryColor: opt.value })"
            >
              <span class="swatch" :style="{ background: opt.value }" />
              <span class="choice-label">{{ opt.label }}</span>
            </button>
          </div>
          <div class="choice-hint">{{ $t('settings.primaryColorHint') }}</div>
        </a-form-item>
        <a-form-item :label="$t('settings.layoutMode')">
          <div class="choice-group" role="radiogroup" :aria-label="$t('settings.layoutMode')">
            <button
              v-for="opt in layoutModeOptions"
              :key="opt.value"
              type="button"
              role="radio"
              class="choice-card"
              :class="{ selected: settings.layoutMode === opt.value }"
              :aria-checked="settings.layoutMode === opt.value"
              @click="update({ layoutMode: opt.value })"
            >
              <LayoutModeIcon :mode="opt.value" />
              <span class="choice-label">{{ opt.label }}</span>
            </button>
          </div>
          <div class="choice-hint">{{ $t('settings.layoutModeHint') }}</div>
        </a-form-item>
        <a-form-item :label="$t('settings.componentSize')">
          <a-radio-group
            :value="settings.componentSize"
            @change="(e: any) => update({ componentSize: e.target.value })"
          >
            <a-radio value="default">{{ $t('settings.sizeDefault') }}</a-radio>
            <a-radio value="large">{{ $t('settings.sizeLarge') }}</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item :label="$t('settings.privacyMode')" class="field-inline">
          <SettingSwitch field="privacyMode" />
          <span class="muted">{{ $t('settings.privacyModeHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.usagePrecision')">
          <SettingSwitch field="usagePrecision" />
        </a-form-item>
      </a-form>
    </a-card>

    <a-card size="small" :title="$t('settings.accountRefreshTitle')" style="margin-bottom: 16px">
      <template #extra>
        <a-button type="link" size="small" @click="taskLogOpen = true">
          <template #icon><ProfileOutlined /></template>
          {{ $t('settings.taskManager') }}
        </a-button>
      </template>
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.autoRefreshKey')" class="field-inline">
          <SettingSwitch field="autoRefresh" />
          <span class="muted">
            {{ $t('settings.autoRefreshKeyHint') }}
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.proactiveRenewal')" class="field-inline">
          <SettingSwitch field="proactiveRenewalEnabled" />
          <span class="muted">
            {{ $t('settings.proactiveRenewalHint') }}
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.autoRefreshUsage')" class="field-inline">
          <SettingSwitch field="autoRefreshUsage" />
          <span class="muted">
            {{ $t('settings.autoRefreshUsageHint') }}
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.skipExhausted')" class="field-inline">
          <!-- 两个开关放在同一行，各自带名字；点名字也能切换 -->
          <span class="switch-pair">
            <label class="switch-item">
              <SettingSwitch field="skipExhaustedAccountKey" />
              {{ $t('settings.skipExhaustedKey') }}
            </label>
            <label class="switch-item">
              <SettingSwitch field="skipExhaustedAccountUsage" />
              {{ $t('settings.skipExhaustedCredits') }}
            </label>
          </span>
          <span class="muted">
            {{ $t('settings.skipExhaustedHint') }}
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.usageApi')">
          <a-radio-group
            :value="settings.usageApiType"
            @change="(e: any) => update({ usageApiType: e.target.value })"
          >
            <a-radio value="rest">{{ $t('settings.usageApiRestRecommended') }}</a-radio>
            <a-radio value="cbor">{{ $t('settings.usageApiCbor') }}</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item :label="$t('settings.keyRefreshInterval')" class="field-inline">
          <a-input-number
            :value="intDraft.keyRefreshInterval"
            :min="1"
            :max="600"
            :step="5"
            :addon-after="$t('common.minutes')"
            style="width: 180px"
            :disabled="!settings.autoRefresh"
            :precision="0"
            @change="(v: unknown) => onIntChange('keyRefreshInterval', v)"
            @blur="onIntBlur('keyRefreshInterval')"
          />
          <span class="muted">
            {{ $t('settings.keyRefreshIntervalHint') }}
            <span class="next-refresh">{{ nextKeyRefreshText }}</span>
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.usageRefreshInterval')" class="field-inline">
          <a-input-number
            :value="intDraft.usageRefreshInterval"
            :min="1"
            :max="600"
            :step="5"
            :addon-after="$t('common.minutes')"
            style="width: 180px"
            :disabled="!settings.autoRefreshUsage"
            :precision="0"
            @change="(v: unknown) => onIntChange('usageRefreshInterval', v)"
            @blur="onIntBlur('usageRefreshInterval')"
          />
          <span class="muted">
            {{ $t('settings.usageRefreshIntervalHint') }}
            <span class="next-refresh">{{ nextUsageRefreshText }}</span>
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.concurrency')" class="field-inline">
          <a-input-number
            :value="intDraft.concurrency"
            :min="1"
            :max="20"
            style="width: 180px"
            :precision="0"
            @change="(v: unknown) => onIntChange('concurrency', v)"
            @blur="onIntBlur('concurrency')"
          />
          <span class="muted">{{ $t('settings.concurrencyHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.throttle')" class="field-inline">
          <I18nT keypath="settings.throttleRule" class="throttle-fields">
            <template #count>
              <a-input-number
                :value="intDraft.refreshThrottleEvery"
                :min="1"
                :max="10000"
                :precision="0"
                :addon-after="$t('settings.throttleCountUnit')"
                style="width: 130px"
                @change="(v: unknown) => onIntChange('refreshThrottleEvery', v)"
                @blur="onIntBlur('refreshThrottleEvery')"
              />
            </template>
            <template #wait>
              <a-input-number
                :value="intDraft.refreshThrottleWaitSeconds"
                :min="0"
                :max="3600"
                :precision="0"
                :addon-after="$t('common.seconds')"
                style="width: 130px"
                @change="(v: unknown) => onIntChange('refreshThrottleWaitSeconds', v)"
                @blur="onIntBlur('refreshThrottleWaitSeconds')"
              />
            </template>
          </I18nT>
          <span class="muted">{{ $t('settings.throttleHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.confirmBeforeDelete')">
          <SettingSwitch field="confirmBeforeDelete" />
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.accountTipScope') }}</li>
        <li>{{ $t('settings.accountTipSkipExhausted') }}</li>
        <li>{{ $t('settings.accountTipIdeAccount') }}</li>
        <li>{{ $t('settings.accountTipLanes') }}</li>
        <li>{{ $t('settings.accountTipManyAccounts') }}</li>
        <li>{{ $t('settings.accountTipStartup') }}</li>
        <li>{{ $t('settings.accountTipOverlap') }}</li>
        <li>{{ $t('settings.accountTipThrottle') }}</li>
        <li>{{ $t('settings.accountTipMissedRounds') }}</li>
        <li>{{ $t('settings.accountTipProactiveRenewal') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.apiKeyRefreshTitle')" style="margin-bottom: 16px">
      <template #extra>
        <a-button type="link" size="small" @click="keyTaskLogOpen = true">
          <template #icon><ProfileOutlined /></template>
          {{ $t('settings.taskManager') }}
        </a-button>
      </template>
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.autoRefreshUsage')" class="field-inline">
          <SettingSwitch field="autoRefreshApiKeyUsage" />
          <span class="muted">
            {{ $t('settings.apiKeyAutoRefreshUsageHint') }}
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.skipExhausted')" class="field-inline">
          <SettingSwitch field="skipExhaustedKeyUsage" />
          <span class="muted">
            {{ $t('settings.apiKeySkipExhaustedHint') }}
          </span>
        </a-form-item>
        <!-- 与账号的用量接口互相独立；三个接口实测都认 ksk_，REST / CBOR 失败时主进程回退管理接口 -->
        <a-form-item :label="$t('settings.usageApi')">
          <a-radio-group
            :value="settings.keyUsageApiType"
            @change="(e: any) => update({ keyUsageApiType: e.target.value })"
          >
            <a-radio value="management">{{ $t('settings.usageApiManagementRecommended') }}</a-radio>
            <a-radio value="rest">{{ $t('settings.usageApiRest') }}</a-radio>
            <a-radio value="cbor">{{ $t('settings.usageApiCbor') }}</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item :label="$t('settings.usageRefreshInterval')" class="field-inline">
          <a-input-number
            :value="intDraft.apiKeyUsageRefreshInterval"
            :min="1"
            :max="600"
            :step="5"
            :addon-after="$t('common.minutes')"
            style="width: 180px"
            :disabled="!settings.autoRefreshApiKeyUsage"
            :precision="0"
            @change="(v: unknown) => onIntChange('apiKeyUsageRefreshInterval', v)"
            @blur="onIntBlur('apiKeyUsageRefreshInterval')"
          />
          <span class="muted">
            {{ $t('settings.apiKeyUsageRefreshIntervalHint') }}
            <span class="next-refresh">{{ nextApiKeyUsageRefreshText }}</span>
          </span>
        </a-form-item>
        <a-form-item :label="$t('settings.concurrency')" class="field-inline">
          <a-input-number
            :value="intDraft.apiKeyRefreshConcurrency"
            :min="1"
            :max="20"
            style="width: 180px"
            :precision="0"
            @change="(v: unknown) => onIntChange('apiKeyRefreshConcurrency', v)"
            @blur="onIntBlur('apiKeyRefreshConcurrency')"
          />
          <span class="muted">{{ $t('settings.apiKeyConcurrencyHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.throttle')" class="field-inline">
          <I18nT keypath="settings.throttleRule" class="throttle-fields">
            <template #count>
              <a-input-number
                :value="intDraft.apiKeyThrottleEvery"
                :min="1"
                :max="10000"
                :precision="0"
                :addon-after="$t('settings.throttleCountUnit')"
                style="width: 130px"
                @change="(v: unknown) => onIntChange('apiKeyThrottleEvery', v)"
                @blur="onIntBlur('apiKeyThrottleEvery')"
              />
            </template>
            <template #wait>
              <a-input-number
                :value="intDraft.apiKeyThrottleWaitSeconds"
                :min="0"
                :max="3600"
                :precision="0"
                :addon-after="$t('common.seconds')"
                style="width: 130px"
                @change="(v: unknown) => onIntChange('apiKeyThrottleWaitSeconds', v)"
                @blur="onIntBlur('apiKeyThrottleWaitSeconds')"
              />
            </template>
          </I18nT>
          <span class="muted">{{ $t('settings.throttleHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.confirmBeforeDelete')" class="field-inline">
          <SettingSwitch field="confirmBeforeDeleteApiKey" />
          <span class="muted">{{ $t('settings.apiKeyConfirmBeforeDeleteHint') }}</span>
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.apiKeyTipStartup') }}</li>
        <li>{{ $t('settings.apiKeyTipOrder') }}</li>
        <li>{{ $t('settings.apiKeyTipUsageApi') }}</li>
        <li>{{ $t('settings.apiKeyTipSkipExhausted') }}</li>
        <li>{{ $t('settings.apiKeyTipThrottle') }}</li>
        <li>{{ $t('settings.apiKeyTipMissedRounds') }}</li>
        <li>{{ $t('settings.apiKeyTipFailure') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.proxyTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.proxyEnabled')">
          <SettingSwitch field="proxyEnabled" />
        </a-form-item>
        <a-form-item :label="$t('settings.proxyUrl')">
          <a-input-group compact>
            <a-input
              v-model:value="proxyDraft"
              placeholder="http://127.0.0.1:7890"
              style="width: 300px"
            />
            <a-button type="primary" @click="saveProxy">{{ $t('common.save') }}</a-button>
          </a-input-group>
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.proxyTipFormat') }}</li>
        <li>{{ $t('settings.proxyTipProxied') }}</li>
        <li>{{ $t('settings.proxyTipDirect') }}</li>
        <li>{{ $t('settings.proxyTipFallback') }}</li>
        <li>{{ $t('settings.proxyTipSocks') }}</li>
        <li>{{ $t('settings.proxyTipApply') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.cloudTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <CloudSettings />
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.cloudHint') }}</li>
        <li>{{ $t('settings.cloudReconfirm') }}</li>
        <li>{{ $t('settings.cloudPrivacy') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.browserTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.browserLocale')" class="field-inline">
          <a-select
            :value="localeSelectValue"
            :options="localeSelectOptions"
            show-search
            :filter-option="filterLocaleOption"
            :get-popup-container="bodyPopupContainer"
            style="width: 260px"
            @change="(v: unknown) => onLocaleSelect(String(v))"
          />
          <span class="restart-hint">{{ $t('settings.browserLocaleRestartHint') }}</span>
        </a-form-item>
        <a-form-item v-if="localeCustomMode" :label="$t('settings.customLocaleTag')" class="field-inline">
          <a-input-group compact>
            <a-input
              v-model:value="localeDraft"
              :placeholder="$t('settings.customLocalePlaceholder')"
              style="width: 180px"
              @press-enter="savePortalLocale"
            />
            <a-button type="primary" @click="savePortalLocale">{{ $t('common.save') }}</a-button>
          </a-input-group>
          <span class="muted">{{ $t('settings.customLocaleCurrent', { locale: portalLocale }) }}</span>
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.browserTipScope') }}</li>
        <li>{{ $t('settings.browserTipSearch') }}</li>
        <li>{{ $t('settings.browserTipApply') }}</li>
        <li>{{ $t('settings.browserTipIndependent') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.importTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.importConcurrency')" class="field-inline">
          <a-input-number
            :value="intDraft.importConcurrency"
            :min="1"
            :max="100"
            :step="5"
            style="width: 180px"
            :precision="0"
            @change="(v: unknown) => onIntChange('importConcurrency', v)"
            @blur="onIntBlur('importConcurrency')"
          />
          <span class="muted">
            {{ $t('settings.importConcurrencyHint') }}
          </span>
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.importTipRange') }}</li>
        <li>{{ $t('settings.importTipBatches') }}</li>
        <li>{{ $t('settings.importTipIndependent') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.trayTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.trayEnabled')" class="field-inline">
          <SettingSwitch field="trayEnabled" />
          <span class="muted">{{ $t('settings.trayEnabledHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.closeAction')" class="field-inline">
          <a-select
            :value="closeAction"
            :options="closeActionOptions"
            :disabled="settings.trayEnabled === false"
            :get-popup-container="bodyPopupContainer"
            style="width: 180px"
            @change="(v: unknown) => update({ closeAction: v as AppSettings['closeAction'] })"
          />
          <span class="muted">{{ $t('settings.closeActionHint') }}</span>
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.trayTipDoubleClick') }}</li>
        <li>{{ $t('settings.trayTipRightClick') }}</li>
        <li>{{ $t('settings.trayTipMenu') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.dataTitle')" style="margin-bottom: 16px">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.dataDir')">
          <PathMenu
            v-if="settingsStore.appInfo?.dataDir"
            :path="settingsStore.appInfo.dataDir"
            @reveal="openPath('store')"
          />
          <span v-else class="muted">-</span>
        </a-form-item>
        <a-form-item :label="$t('settings.importExport')">
          <a-space wrap>
            <a-button :loading="exporting" @click="exportAll">
              <template #icon><UploadOutlined /></template>
              {{ $t('settings.exportData') }}
            </a-button>
            <a-button :loading="importing" @click="importAll">
              <template #icon><DownloadOutlined /></template>
              {{ $t('settings.importData') }}
            </a-button>
            <a-button danger :loading="resetting" @click="resetAll">
              <template #icon><ReloadOutlined /></template>
              {{ $t('settings.resetData') }}
            </a-button>
          </a-space>
        </a-form-item>

      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.dataTipExportScope', { scope: backupScope }) }}</li>
        <li>{{ $t('settings.dataTipPlaintext') }}</li>
        <li>{{ $t('settings.dataTipImport') }}</li>
        <li>{{ $t('settings.dataTipReset') }}</li>
      </ul>
    </a-card>

    <a-card size="small" :title="$t('settings.backupTitle')">
      <a-form v-bind="FORM_LAYOUT">
        <a-form-item :label="$t('settings.backupTitle')" class="field-inline">
          <SettingSwitch field="backupEnabled" />
          <span class="muted">{{ $t('settings.backupEnabledHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.backupCycle')">
          <div class="cycle-row">
            <a-select
              :value="cycle.type"
              :options="cycleOptions"
              :disabled="!settings.backupEnabled"
              :get-popup-container="bodyPopupContainer"
              style="width: 120px"
              @change="(v: unknown) => changeCycleType(v as BackupCycle['type'])"
            />
            <a-input-number
              v-if="cycleFields.n"
              :value="cycle.n"
              :min="nMin"
              :precision="0"
              :addon-after="nUnit"
              :disabled="!settings.backupEnabled"
              style="width: 150px"
              @change="(v: unknown) => updateCycle({ n: Number(v) || nMin })"
            />
            <a-select
              v-if="cycleFields.weekday"
              :value="cycle.weekday"
              :options="weekdayOptions"
              :disabled="!settings.backupEnabled"
              :get-popup-container="bodyPopupContainer"
              style="width: 100px"
              @change="(v: unknown) => updateCycle({ weekday: Number(v) })"
            />
            <a-select
              v-if="cycleFields.day"
              :value="cycle.day"
              :options="monthDayOptions"
              :disabled="!settings.backupEnabled"
              :get-popup-container="bodyPopupContainer"
              style="width: 100px"
              @change="(v: unknown) => updateCycle({ day: Number(v) })"
            />
            <a-input-number
              v-if="cycleFields.hour"
              :value="cycle.hour"
              :min="0"
              :max="23"
              :precision="0"
              :addon-after="$t('settings.backupHourUnit')"
              :disabled="!settings.backupEnabled"
              style="width: 130px"
              @change="(v: unknown) => updateCycle({ hour: Number(v) || 0 })"
            />
            <a-input-number
              v-if="cycleFields.minute"
              :value="cycle.minute"
              :min="0"
              :max="59"
              :precision="0"
              :addon-after="$t('settings.backupMinuteUnit')"
              :disabled="!settings.backupEnabled"
              style="width: 130px"
              @change="(v: unknown) => updateCycle({ minute: Number(v) || 0 })"
            />
          </div>
          <div class="choice-hint">
            {{ describeBackupCycle(cycle) }}
            <template v-if="settings.backupEnabled">{{ $t('settings.backupNextRun', { time: backupNextText }) }}</template>
          </div>
        </a-form-item>
        <a-form-item :label="$t('settings.backupKeep')" class="field-inline">
          <a-input-number
            :value="settings.backupKeep"
            :min="BACKUP_KEEP_MIN"
            :max="BACKUP_KEEP_MAX"
            :precision="0"
            :addon-before="$t('settings.backupKeepPrefix')"
            :addon-after="$t('settings.backupKeepSuffix')"
            :disabled="!settings.backupEnabled"
            style="width: 180px"
            @change="(v: unknown) => update({ backupKeep: normalizeBackupKeep(v) })"
          />
          <span class="muted">{{ $t('settings.backupKeepHint') }}</span>
        </a-form-item>
        <a-form-item :label="$t('settings.backupDir')">
          <PathMenu
            v-if="settingsStore.appInfo?.backupDir"
            :path="settingsStore.appInfo.backupDir"
            @reveal="openPath('backup')"
          />
          <div class="choice-hint">
            {{ $t('settings.backupStatus', { last: backupLastText, count: backupState?.count ?? 0 }) }}
            <span v-if="backupState?.lastError" class="restart-hint">{{
              $t('settings.backupLastError', { error: backupState.lastError })
            }}</span>
          </div>
        </a-form-item>
        <a-form-item label=" " :colon="false">
          <a-space wrap>
            <a-button :loading="backingUp" @click="backupNow">
              <template #icon><CloudUploadOutlined /></template>
              {{ $t('settings.backupNow') }}
            </a-button>
            <a-button @click="openPath('backup')">
              <template #icon><FolderOpenOutlined /></template>
              {{ $t('settings.openBackupDir') }}
            </a-button>
          </a-space>
        </a-form-item>
      </a-form>
      <ul class="tips">
        <li>{{ $t('settings.backupTipContent') }}</li>
        <li>{{ $t('settings.backupTipMissed') }}</li>
      </ul>
    </a-card>

    <RefreshTaskLogModal v-model:open="taskLogOpen" scope="account" />
    <RefreshTaskLogModal v-model:open="keyTaskLogOpen" scope="apikey" />
  </div>
</template>

<style scoped>
.throttle-fields {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/*
 * 主题风格 / 主题色的选项卡：图标或色块在上、名称在下。
 * 选中项描边与文字换成主题色，右上角一个实心圆点；未选中的悬停时描边提亮。
 */
.choice-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.choice-card {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 76px;
  height: 72px;
  padding: 0;
  /* --kal-border 只有 8% 不透明度，做卡片轮廓太淡，按正文色调一档 */
  border: 1.5px solid color-mix(in srgb, currentColor 16%, transparent);
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}

.choice-card:hover {
  border-color: color-mix(in srgb, var(--kal-primary) 50%, transparent);
}

.choice-card:focus-visible {
  outline: 2px solid var(--kal-primary);
  outline-offset: 2px;
}

.choice-card.selected {
  border-color: var(--kal-primary);
  color: var(--kal-primary);
}

.choice-card.selected::after {
  content: '';
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--kal-primary);
}

.choice-label {
  font-size: 13px;
  line-height: 1;
}

.choice-card.selected .choice-label {
  font-weight: 600;
}

.swatch {
  width: 30px;
  height: 18px;
  border-radius: 5px;
}

/* 执行周期：类型下拉 + 按类型出现的几个输入框，一行排开、放不下再换行 */
.cycle-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}


.choice-hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--kal-muted);
}

/*
 * 控件与右侧说明文字默认按基线对齐，说明文字会偏下。
 * 用 flex 居中，让两者垂直对齐。
 */
.field-inline :deep(.ant-form-item-control-input-content) {
  display: flex;
  align-items: center;
}

/* 说明文字与控件间距统一，且可换行、不挤压前面的控件 */
.field-inline :deep(.ant-form-item-control-input-content) > .muted,
.field-inline :deep(.ant-form-item-control-input-content) > .restart-hint {
  min-width: 0;
  margin-left: 10px;
}

/* 一个设置项里并排的几个开关：每个开关后面跟它的名字 */
.switch-pair {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 16px;
}
.switch-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
}

/* 需要重启才完全生效的设置，用红色把代价说在前面 */
.restart-hint {
  color: #ff4d4f;
  font-size: 12px;
  line-height: 1.6;
}

/* 下次刷新时间单独占一行，跟在说明文字下方 */
.next-refresh {
  display: block;
  margin-top: 2px;
  font-size: 12px;
}

/* 卡片底部的补充说明 */
.tips {
  margin: 0;
  padding: 10px 12px 10px 26px;
  border-radius: 8px;
  background: var(--kal-block-bg);
  color: var(--kal-muted);
  font-size: 12px;
  line-height: 1.9;
}
</style>
