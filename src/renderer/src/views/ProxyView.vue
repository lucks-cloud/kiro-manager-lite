<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { message, theme } from 'ant-design-vue'
import {
  ClearOutlined,
  CloudServerOutlined,
  DeleteOutlined,
  DownOutlined,
  ExclamationCircleFilled,
  PlayCircleOutlined,
  PoweroffOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  UpOutlined
} from '@ant-design/icons-vue'
import { I18nT, t } from '@/i18n'
import { compactTokens, tokenCell } from '@/utils/logTokens'
import { useProxyStore } from '@/stores/proxy'
import { useAccountsStore } from '@/stores/accounts'
import { useSettingsStore } from '@/stores/settings'
import { useKeysStore } from '@/stores/keys'
import { confirmDanger, copyText } from '@/utils/ui'
import { displayEmail, displayKey, displayNote, endpointName, maskKey } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { formatCheckedAt, formatCredits, formatLogTime, maskEmail } from '@/utils/format'
import { withDefaultEffort, type CascaderModel } from '@/utils/models'
import { LogDrawer, typedLogTable, useLogTable, useNearby } from '@/components/proxy/deferredLog'
import { CLIENT_META } from '@/components/proxy/clientMeta'
import { useLogDrawerLabelStyle, useLogDrawerWidth } from '@/components/proxy/logDrawer'
import {
  DEFAULT_PROXY_CONFIG,
  HEARTBEAT_MAX_SEC,
  HEARTBEAT_MIN_SEC,
  KEEP_ALIVE_MAX_SEC,
  KEEP_ALIVE_MIN_SEC,
  PAYLOAD_LIMIT_MAX_KB,
  PAYLOAD_LIMIT_MIN_KB
} from '@shared/types'
import { FALLBACK_MODEL_IDS } from '@shared/proxyModels'
import { groupIdsOf, type Groupable } from '@shared/itemGroups'
import type {
  ProxyConfig,
  ProxyInputType,
  ProxyLogEntry,
  ProxyOutputType
} from '@shared/types'

// Client setup appears below the settings. Load its UI independently so
// resolving the route never waits for its dialogs and client artwork.
const AccountUsageList = defineAsyncComponent(() => import('@/components/proxy/AccountUsageList.vue'))
const ModelCascader = defineAsyncComponent(() => import('@/components/common/ModelCascader.vue'))
const ClientSetupPanel = defineAsyncComponent(() => import('@/components/proxy/ClientSetupPanel.vue'))
const ClientIcon = defineAsyncComponent(() => import('@/components/proxy/ClientIcon.vue'))
const ProxyKeysModal = defineAsyncComponent(() => import('@/components/proxy/ProxyKeysModal.vue'))
const ProxyEndpointsModal = defineAsyncComponent(() => import('@/components/proxy/ProxyEndpointsModal.vue'))

const store = useProxyStore()
const accountsStore = useAccountsStore()
const settingsStore = useSettingsStore()
const LogTable = typedLogTable<ProxyLogEntry>()
const showClients = useNearby('clientAnchor', () => store.loading)
const showLogTable = useLogTable(() => store.loading && !store.logs.length)
const showNetwork = useNearby('networkAnchor', () => store.loading)
// Preserve native Find and Select All across offscreen blocks.
const showAllUsage = ref(false)
function revealUsage(event: KeyboardEvent): void {
  if (!event.ctrlKey && !event.metaKey) return
  const key = event.key.toLowerCase()
  if (key === 'a' && event.target instanceof Element && event.target.closest('input,textarea,[contenteditable]')) return
  if (key === 'a' || key === 'f') showAllUsage.value = true
}
const showUsage = useNearby('usageAnchor', () => store.loading)
watch(() => showUsage.value || showAllUsage.value, visible => { if (visible) void store.loadUsage() })
const keysStore = useKeysStore()

/** 隐私打码按字段生效：账号与 API Key 各自的打码范围 */
const { maskAccount, maskKey: maskKeyField } = usePrivacy()
/**
 * 卡片标题栏的按钮组跟随设置里的控件尺寸，口径与两个列表页的工具栏一致
 * （默认尺寸用 small，大尺寸用 middle）；参数里的选择器不写 size，直接跟随全局尺寸。
 */
const toolbarSize = computed(() => settingsStore.toolbarSize)
const config = computed(() => store.config)

/*
 * 风险细则的展开 / 收起。
 * 记在 localStorage：只是一个界面偏好，不值得进主进程的配置；
 * 不记的话每次进页面都得再点一次收起。首次默认展开——没看过的人必须先看到。
 */
const RISK_OPEN_KEY = 'proxy.riskOpen'
const riskOpen = ref(localStorage.getItem(RISK_OPEN_KEY) !== '0')

function toggleRisk(): void {
  riskOpen.value = !riskOpen.value
  localStorage.setItem(RISK_OPEN_KEY, riskOpen.value ? '1' : '0')
}

/** 账号下拉：打码跟随全局隐私开关 */
const accountOptions = computed(() =>
  // 回收站里的账号不会被选用，下拉里也不列
  accountsStore.liveAccounts.map((account) => ({
    value: account.id,
    label: `${displayEmail(account.email, maskAccount('email'))}${account.nickname && !maskAccount('nickname') ? ` · ${account.nickname}` : ''}`,
    disabled: account.status === 'banned'
  }))
)

/**
 * 模型选择：与账号测活同一个级联选择器，一级模型、二级推理档位。
 * 模型与档位都来自「刷新模型」拉回的真实列表（档位是每个模型自己的 schema），
 * 还没拉过时用兜底表，那时没有档位这一层。
 */
const cascaderModels = computed<CascaderModel[]>(() => {
  const list = store.models?.models ?? FALLBACK_MODEL_IDS.map((modelId) => ({ modelId }))
  const models: CascaderModel[] = list.map((model) => ({
    id: model.modelId,
    name: 'modelName' in model ? model.modelName : undefined,
    rate: 'rate' in model ? model.rate : undefined,
    effort: 'effort' in model ? model.effort : undefined
  }))
  // 当前选中的模型不在新列表里（换了账号或上游下架）：保留一项，免得选择器显示成空白
  if (!models.some((m) => m.id === config.value.defaultModel)) {
    models.push({
      id: config.value.defaultModel,
      name: t('proxy.modelUnavailable', { model: config.value.defaultModel })
    })
  }
  return models
})

const modelSelection = computed(() =>
  config.value.defaultEffort
    ? [config.value.defaultModel, config.value.defaultEffort]
    : [config.value.defaultModel]
)

/** 选中模型的档位 schema，用于说明文字 */
const selectedEffort = computed(
  () => cascaderModels.value.find((m) => m.id === config.value.defaultModel)?.effort
)

function onModelChange(path: string[]): void {
  const [defaultModel, defaultEffort = ''] = path
  if (!defaultModel) return
  void store.save({ defaultModel, defaultEffort })
}

/**
 * 刷新模型后校正档位：新 schema 里不再有这个档位时回落到默认档位，
 * 否则界面显示的档位与实际发出去的对不上（反代会就近取值，但用户看不出来）。
 */
watch(
  () => store.models?.fetchedAt,
  () => {
    const effort = selectedEffort.value
    const current = config.value.defaultEffort
    if (!effort?.options.length) {
      if (current) void store.save({ defaultEffort: '' })
      return
    }
    if (current && effort.options.includes(current)) return
    const next = withDefaultEffort(cascaderModels.value, [config.value.defaultModel])
    if ((next[1] ?? '') !== current) void store.save({ defaultEffort: next[1] ?? '' })
  },
  // 路由确认前已读取一次配置，仍按原来的 fetchedAt 变化条件校正。
  { immediate: store.modelsChangedOnEntry }
)

/**
 * 模型列表来自哪个账号、什么时候拉的。
 * 来源邮箱一律打码（不看隐私开关）：这行说明文字常被截图，点一下即可复制明文。
 * 来源是 API Key 时这里可能是备注或已打码的 Key，不是邮箱就原样显示。
 */
const modelSource = computed(() => {
  const cache = store.models
  if (!cache) return null
  const owner = cache.accountEmail
  return {
    count: cache.models.length,
    owner,
    isEmail: owner.includes('@'),
    ownerText: owner.includes('@') ? maskEmail(owner) : owner,
    at: formatCheckedAt(cache.fetchedAt, Date.now())
  }
})

/** 当前来源的叫法，界面文案统一用它 */
const sourceNoun = computed(() =>
  config.value.accountSource === 'apiKey' ? t('proxy.nounApiKey') : t('proxy.nounAccount')
)
/** 复数形式，给区分单复数的语言用（中文与 sourceNoun 相同） */
const sourceNouns = computed(() =>
  config.value.accountSource === 'apiKey' ? t('proxy.nounApiKeys') : t('proxy.nounAccounts')
)

/** Key 下拉的展示名：绑定邮箱 > 备注 > Key 本身，打码都跟随隐私开关 */
function keyOptionLabel(entry: { key: string; note?: string; email?: string }): string {
  const key = displayKey(entry.key, maskKeyField('apiKey'))
  if (entry.email) return `${displayEmail(entry.email, maskKeyField('email'))} · ${key}`
  const note = displayNote(entry.note, maskKeyField('note'))
  return note ? `${note} · ${key}` : key
}

/** 指定账号 / 指定 Key 的候选 */
const memberOptions = computed(() =>
  config.value.accountSource === 'apiKey'
    ? keysStore.liveKeys.map((entry) => ({ value: entry.id, label: keyOptionLabel(entry) }))
    : accountOptions.value
)

/**
 * 指定分组的候选：账号与 Key 各有一套分组，名字后面带上成员数。
 * 分组数量与成员都直接取自两个 store，在账号管理 / API Key 页增删成员、改分组时这里跟着变；
 * 反代每个请求都现读主进程里的分组成员，所以选中的分组不用重新保存就会按新成员轮询。
 */
const groupOptions = computed(() => {
  const apiKey = config.value.accountSource === 'apiKey'
  const groups = apiKey ? keysStore.groups : accountsStore.groups
  const counts = apiKey ? keysStore.groupCounts : accountsStore.groupCounts
  return groups.map((group) => ({
    value: group.id,
    label: t('proxy.groupOptionLabel', { name: group.name, count: counts[group.id] ?? 0 })
  }))
})

/** 当前来源下还存在的分组 / 成员 id，用来滤掉已被删除的 */
const liveGroupIds = computed(
  () => new Set((config.value.accountSource === 'apiKey' ? keysStore.groups : accountsStore.groups).map((g) => g.id))
)
const liveMemberIds = computed(
  () =>
    new Set(
      (config.value.accountSource === 'apiKey' ? keysStore.data.keys : accountsStore.accounts).map((m) => m.id)
    )
)

/**
 * 两个来源的选择分开存，切换来源时互不覆盖。
 * 已被删除的分组 / 账号不显示：否则下拉框里会出现一串认不出的 id。
 */
const selectedGroupIds = computed(() =>
  (config.value.accountSource === 'apiKey' ? config.value.keyGroupIds : config.value.groupIds).filter((id) =>
    liveGroupIds.value.has(id)
  )
)
const selectedMemberIds = computed(() =>
  (config.value.accountSource === 'apiKey' ? config.value.keyIds : config.value.accountIds).filter((id) =>
    liveMemberIds.value.has(id)
  )
)

/*
 * 分组或账号在别的页面被删了，就把它从反代配置里摘掉，配置与界面保持一致。
 * 只在当前来源已读明细且原表非空时做。另一张表可以一直停留在摘要。
 */
watch(
  [selectedGroupIds, selectedMemberIds],
  () => {
    const apiKey = config.value.accountSource === 'apiKey'
    const loaded = apiKey
      ? !keysStore.overview && keysStore.data.keys.length > 0
      : !accountsStore.overview && accountsStore.accounts.length > 0
    if (!loaded) return
    const rawGroups = apiKey ? config.value.keyGroupIds : config.value.groupIds
    const rawMembers = apiKey ? config.value.keyIds : config.value.accountIds
    const next: Partial<ProxyConfig> = {}
    if (rawGroups.length !== selectedGroupIds.value.length) Object.assign(next, groupPatch(selectedGroupIds.value))
    if (rawMembers.length !== selectedMemberIds.value.length) Object.assign(next, memberPatch(selectedMemberIds.value))
    if (Object.keys(next).length) void store.save(next)
  },
  // 进页面时也检查一次：上次关应用前删掉的分组，这里要一并清理
  { immediate: true }
)

function groupPatch(ids: string[]): Partial<ProxyConfig> {
  return config.value.accountSource === 'apiKey' ? { keyGroupIds: ids } : { groupIds: ids }
}

function memberPatch(ids: string[]): Partial<ProxyConfig> {
  return config.value.accountSource === 'apiKey' ? { keyIds: ids } : { accountIds: ids }
}

/**
 * 当前策略圈定的账号 / Key，与主进程 poolMembers 的范围口径一致
 * （状态过滤只在主进程做，这里只用来显示数量、判断模型列表是否要重拉）。
 */
const scopeMembers = computed(() => {
  const apiKey = config.value.accountSource === 'apiKey'
  // 回收站里的账号 / Key 反代不会选用，这里同样排除，数字才和实际可用范围一致
  const items = (apiKey ? keysStore.liveKeys : accountsStore.liveAccounts) as ({ id: string } & Groupable)[]
  if (config.value.accountMode === 'group') {
    const groups = new Set(selectedGroupIds.value)
    return items.filter((item) => groupIdsOf(item).some((id) => groups.has(id)))
  }
  if (config.value.accountMode === 'selected') {
    const ids = new Set(selectedMemberIds.value)
    return items.filter((item) => ids.has(item.id))
  }
  return items
})

const scopeCount = computed(() => scopeMembers.value.length)

/**
 * 改了来源 / 策略 / 选择后，模型列表不是来自当前范围里的号就自动重拉：
 * 不同订阅档位能用的模型不一样，继续用旧列表会让下拉里出现当前号根本调不了的模型。
 */
const switchingSource = ref(false)
async function changePool(next: Partial<ProxyConfig>): Promise<void> {
  if (switchingSource.value) return
  const source = next.accountSource
  if (source) switchingSource.value = true
  try {
    if (source) {
      await store.ensureSource(source)
      if (disposed) return
    }
    await store.save(next)
  } catch (error) {
    if (!disposed) message.error((error as Error).message)
    return
  } finally {
    if (source) switchingSource.value = false
  }
  const cache = store.models
  if (disposed || !scopeMembers.value.length) return
  if (!cache || !scopeMembers.value.some(item => item.id === cache.accountId)) await store.refreshModels(true)
}

// ============ 监听地址与端口 ============
//
// 监听地址只有两种有意义的取值：127.0.0.1（只有本机能连）和 0.0.0.0（局域网也能连），
// 对应配置里的 allowLan。给个自由输入框反而容易填出一个本机根本没有的网卡地址，
// 服务起不来还不好查，所以用单选。

const listenOpen = ref(false)
const listenHost = ref<'127.0.0.1' | '0.0.0.0'>('127.0.0.1')
const listenPort = ref<number | null>(null)
const listenSaving = ref(false)

const inspectingAddress = ref(false)
async function openListen(): Promise<void> {
  if (inspectingAddress.value) return
  // The warning needs client state even when its panel is offscreen.
  inspectingAddress.value = true
  try {
    await store.ensureClients()
  } finally {
    inspectingAddress.value = false
  }
  if (disposed) return
  listenHost.value = config.value.allowLan ? '0.0.0.0' : '127.0.0.1'
  listenPort.value = config.value.port
  listenOpen.value = true
}

/** 改端口后已写入各客户端的地址会失效，界面要提醒重新写入 */
const listenPortChanged = computed(
  () => listenPort.value !== null && listenPort.value !== config.value.port
)

async function saveListen(): Promise<void> {
  // 清空输入框时 a-input-number 给 null，不能照单全收变成 0
  const raw = listenPort.value
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return void message.warning(t('proxy.portRequired'))
  }
  const port = Math.min(65535, Math.max(1024, Math.round(raw)))
  const allowLan = listenHost.value === '0.0.0.0'
  if (port === config.value.port && allowLan === config.value.allowLan) {
    listenOpen.value = false
    return
  }
  listenSaving.value = true
  try {
    // 主进程的 applyProxyConfig 会判断端口 / 监听范围变了就重启服务
    const ok = await store.save({ port, allowLan })
    if (!ok) return
    listenOpen.value = false
    message.success(store.running ? t('proxy.savedRestarted') : t('proxy.saved'))
  } finally {
    listenSaving.value = false
  }
}

// ============ API Key ============

const regenerating = ref(false)
/**
 * 默认打码（保留首尾几位，能认出是哪个 Key），点小眼睛才显示完整值；
 * 只影响页面显示，复制按钮始终复制完整 Key。不记忆，每次进页面都回到打码，免得截图时露出来。
 */
const keyRevealed = ref(false)
const keysOpen = ref(false)
const endpointsOpen = ref(false)
async function doRegenerate(): Promise<void> {
  regenerating.value = true
  try {
    const res = await window.api.regenerateProxyDefaultKey()
    if (!res.success || !res.data) return void message.error(res.error || t('proxy.generateFailed'))
    store.config = res.data.config
    store.status = res.data.status
    message.success(t('proxy.keyRegenerated'))
    // 已写入的客户端里还是旧 Key，卡片状态会变成「未配置」，要刷一下
    await store.loadClients()
  } finally {
    regenerating.value = false
  }
}

/**
 * 重新生成默认 Key。
 * 已经一键写入过的客户端里存的是旧 Key，换掉之后它们全都会 401，
 * 所以有旧 Key 时要先确认；第一次生成（还没有 Key）直接做。
 */
async function regenerateKey(): Promise<void> {
  if (regenerating.value) return
  if (!config.value.apiKey) return doRegenerate()
  regenerating.value = true
  try {
    await store.ensureClients()
  } finally {
    regenerating.value = false
  }
  if (disposed) return
  const applied = store.clients.filter((c) => c.applied).map((c) => CLIENT_META[c.target].name)
  confirmDanger({
    title: t('proxy.regenerateConfirmTitle'),
    content: applied.length
      ? t('proxy.regenerateConfirmApplied', { clients: applied.join(t('proxy.listSeparator')) })
      : t('proxy.regenerateConfirmContent'),
    okText: t('proxy.regenerate'),
    onOk: doRegenerate
  })
}

/*
 * 每次手动启动都要先确认一遍风险：页面顶部的风险提示可以收起，看过一次的人很容易忘，
 * 而一旦启动，账号额度和客户端发来的数据就都走这条链路了。
 * 应用启动时的「自动启动」在主进程里直接起，不经过这里，也就不弹这个框。
 */
const startConfirmOpen = ref(false)

function requestStart(): void {
  startConfirmOpen.value = true
}

async function confirmStart(): Promise<void> {
  startConfirmOpen.value = false
  await store.start()
}

function stopProxy(): void {
  void store.stop()
}

/**
 * 首字耗时拆成三段：准备账号 → 上游接收（发出请求到返回响应头）→ 模型出字（响应头到第一个事件）。
 * 主进程记的 prepareMs / upstreamHeadersMs 是从请求开始的累计时间点，直接并列展示会让人误以为能相加。
 */
function firstTokenSegments(entry: ProxyLogEntry): string {
  const { prepareMs, upstreamHeadersMs, firstTokenMs } = entry
  if (prepareMs == null || upstreamHeadersMs == null || firstTokenMs == null) return ''
  return [
    t('proxy.segmentPrepare', { ms: prepareMs }),
    t('proxy.segmentUpstream', { ms: Math.max(0, upstreamHeadersMs - prepareMs) }),
    t('proxy.segmentModel', { ms: Math.max(0, firstTokenMs - upstreamHeadersMs) })
  ].join(' · ')
}

/**
 * 成功率的颜色，和账号卡片用量条同一套绿 / 橙 / 红：
 *  - ≥ 95%：绿，偶发失败（客户端断开、个别限流）属正常
 *  - 80% ～ 95%：橙，有成批失败，值得看一眼日志
 *  - < 80%：红，账号池或上游有明显问题
 * 阈值与 API Key 管理、网关历史里的成功率一致。还没有请求时不上色。
 */
const successRateColor = computed(() => {
  if (!store.status.requests) return 'inherit'
  const rate = store.successRate
  if (rate >= 95) return '#52c41a'
  if (rate >= 80) return '#faad14'
  return '#ff4d4f'
})

/**
 * auto 的请求里，上游回报的实际模型；其余请求（本来就点名了模型）不重复显示。
 * 回报值是 auto 本身时也不显示，免得出现 auto → auto。
 * 实测官方目前对 auto 不回具体模型，这里平时不会出现；留着是为了官方以后回报时直接可见。
 */
function routedTo(entry: ProxyLogEntry): string {
  if (entry.kiroModel !== 'auto') return ''
  return entry.upstreamModel && entry.upstreamModel !== 'auto' ? entry.upstreamModel : ''
}

/** 流详情：上游各类事件块数 + 请求体大小；老日志没有这些字段时不显示这一行 */
function streamDetail(entry: ProxyLogEntry): string {
  const ev = entry.streamEvents
  if (!ev && entry.requestBytes == null) return ''
  const parts: string[] = []
  if (ev) {
    parts.push(
      t('proxy.streamText', { count: ev.text }),
      t('proxy.streamThinking', { count: ev.thinking }),
      t('proxy.streamToolCalls', { count: ev.toolCalls }),
      t('proxy.streamSearchCalls', { count: ev.searchCalls })
    )
  }
  if (entry.requestBytes != null) {
    const kb = entry.requestBytes / 1024
    parts.push(
      t('proxy.streamRequestBody', {
        size: kb >= 1024 ? `${(kb / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(kb))}KB`
      })
    )
  }
  return parts.join(' · ')
}

/**
 * 秒数输入框的统一处理：清空或输错时回落默认值，不让「没填」变成 0 或 NaN 存下去。
 * 合法值夹到范围内并取整。
 */
const SECONDS_RANGE = {
  upstreamKeepAliveSec: [KEEP_ALIVE_MIN_SEC, KEEP_ALIVE_MAX_SEC],
  heartbeatIntervalSec: [HEARTBEAT_MIN_SEC, HEARTBEAT_MAX_SEC]
} as const

function patchSeconds(key: keyof typeof SECONDS_RANGE, v: unknown): void {
  const [min, max] = SECONDS_RANGE[key]
  const value =
    typeof v === 'number' && Number.isFinite(v)
      ? Math.min(max, Math.max(min, Math.round(v)))
      : DEFAULT_PROXY_CONFIG[key]
  void store.save({ [key]: value })
}

// ============ 日志 ============
/*
 * 详情抽屉按 id 取当前这一条：流式期间每次推送都会换成新对象，
 * 按 id 从列表里取，抽屉开着时耗时、用量、输出类型也跟着刷新；这条被挤出列表（或日志清空）时抽屉自动关上。
 */
const logDetailId = ref<number | null>(null)
const logDetail = computed(() =>
  logDetailId.value == null ? null : (store.logs.find((item) => item.id === logDetailId.value) ?? null)
)
const logDrawerWidth = useLogDrawerWidth()
const logDrawerLabelStyle = useLogDrawerLabelStyle()

const stateMeta: Record<ProxyLogEntry['state'], { color: string; text: string }> = {
  pending: { color: 'default', get text() { return t('proxy.stateQueued') } },
  streaming: { color: 'processing', get text() { return t('proxy.stateStreaming') } },
  success: { color: 'success', get text() { return t('common.success') } },
  error: { color: 'error', get text() { return t('common.failed') } }
}

function accountLabel(entry: ProxyLogEntry): string {
  if (!entry.accountEmail) return '-'
  return displayEmail(entry.accountEmail, maskAccount('email'))
}

/** 客户端显示名；只在 client 有值时调用（a-table 给的 record 是 any，绕一层函数把类型接回来） */
function clientName(entry: ProxyLogEntry): string {
  return entry.client ? (CLIENT_META[entry.client]?.name ?? entry.client) : ''
}

function sessionSourceText(source: ProxyLogEntry['sessionSource']): string {
  if (source === 'client') return t('proxy.sessionSourceClient')
  if (source === 'header') return t('proxy.sessionSourceHeader')
  return t('proxy.sessionSourceFingerprint')
}

function stickyText(sticky: NonNullable<ProxyLogEntry['sticky']>): string {
  const keys = {
    hit: 'proxy.stickyHit',
    new: 'proxy.stickyNew',
    rebound: 'proxy.stickyRebound',
    off: 'proxy.stickyOff'
  } as const
  return t(keys[sticky])
}

/** a-table 的 bodyCell 给的 record 是 any，绕一层函数把类型接回来 */
function logState(entry: ProxyLogEntry): { color: string; text: string } {
  return stateMeta[entry.state]
}

/**
 * 日志表列。
 * 输入 / 输出只写类型（文本、图片、工具调用……），不放内容预览：
 * 内容会把行撑得参差不齐，而且客户端发来的是源码、密钥这类东西，
 * 主进程那边也不采集输出内容。token 数放进详情里。
 */
/*
 * 表格的这几个配置提成常量：写在模板里每次渲染都会生成新对象 / 新函数，
 * 流式期间日志每 150ms 刷一次，a-table 会把它们当成 props 变化重新处理一遍。
 */
const LOG_PAGINATION = { pageSize: 20, size: 'small', showSizeChanger: false, hideOnSinglePage: true } as const
// x 等于各列宽之和：小于它时固定列会和普通列重叠
const LOG_SCROLL = { x: 1622, y: 420 }
/*
 * 卡片的真实底色（深色下是 ant 的 colorBgContainer，和 --kal-card-bg 不是一个色）。
 * 表头与失败行叠在它上面画成不透明，横向滚动时固定列才不会透出底下的字，见样式里的说明。
 */
const { token: themeToken } = theme.useToken()
const logTableVars = computed(() => ({ '--log-base-bg': themeToken.value.colorBgContainer }))
function logRowProps(record: ProxyLogEntry): { onClick: () => void } {
  return { onClick: () => (logDetailId.value = record.id) }
}
function logRowClass(record: ProxyLogEntry): string {
  return `log-tr ${record.state}`
}

const logColumns = computed(() => [
  // 时间是 MM-DD HH:mm:ss.SSS 共 18 个等宽字符，约 130px 加单元格内边距，窄了会被截成省略号
  { title: t('proxy.time'), key: 'at', width: 160 },
  { title: t('common.status'), key: 'state', width: 78 },
  // 按 Key 后缀认出的客户端；手动配置、升级前写入的认不出，显示横线（悬停有说明）
  { title: t('proxy.colClient'), key: 'client', width: 150 },
  { title: t('proxy.protocol'), key: 'kind', width: 132 },
  { title: t('proxy.model'), key: 'model', width: 210, ellipsis: true },
  { title: t('proxy.account'), key: 'account', width: 168, ellipsis: true },
  { title: t('proxy.colInputTokens'), key: 'inputTokens', width: 110, align: 'right' as const },
  { title: t('proxy.colOutputTokens'), key: 'outputTokens', width: 110, align: 'right' as const },
  // 缓存两列的表头带一个问号，说明数是怎么来的（Kiro 不下发缓存用量，多数时候是估算）
  { title: t('proxy.colCacheRead'), key: 'cacheReadTokens', width: 110, align: 'right' as const },
  { title: t('proxy.colCacheWrite'), key: 'cacheCreationTokens', width: 110, align: 'right' as const },
  // 「7825ms（首字 5796ms）」约 20 个字符，按五位数毫秒留足，单元格禁止换行
  { title: t('proxy.duration'), key: 'duration', width: 200, className: 'log-duration' },
  // 固定在右侧：表格横向滚动时积分始终可见
  { title: t('proxy.credits'), key: 'credits', width: 84, fixed: 'right' as const }
])

const INPUT_LABEL: Record<ProxyInputType, string> = {
  get text() { return t('proxy.typeText') },
  get image() { return t('proxy.typeImage') },
  get toolResult() { return t('proxy.typeToolResult') }
}

const OUTPUT_LABEL: Record<ProxyOutputType, string> = {
  get text() { return t('proxy.typeText') },
  get thinking() { return t('proxy.typeThinking') },
  get toolUse() { return t('proxy.typeToolUse') },
  get webSearch() { return t('proxy.typeWebSearch') }
}

/**
 * 缓存命中率：缓存读取占输入的比例。本地反代的输入 token 已含缓存读写两部分（与 API反代日志的口径不同，
 * 那边的输入是未命中缓存的部分），所以直接除以输入。没有输入时没有意义，返回 null。
 */
function cacheHitRate(read: number | undefined, input: number | undefined): number | null {
  return input && input > 0 ? Math.min(1, (read ?? 0) / input) : null
}

const statHitRate = computed(() => cacheHitRate(store.status.cacheReadTokens, store.status.inputTokens))

/** 日志详情里的缓存命中率；没有缓存数据（老日志、进行中）时显示横线 */
function hitRateText(entry: ProxyLogEntry): string {
  if (entry.cacheReadTokens == null && entry.cacheCreationTokens == null) return '-'
  const rate = cacheHitRate(entry.cacheReadTokens, entry.inputTokens)
  return rate == null ? '-' : `${(rate * 100).toFixed(1)}%`
}

/** 累计的输入 + 输出；读回旧版本的统计时没有这两个字段，按 0 算 */
const totalTokens = computed(
  () => (store.status.inputTokens ?? 0) + (store.status.outputTokens ?? 0)
)

/** 没有内容时给个短横，比空格子好认 */
function inputLabel(entry: ProxyLogEntry): string {
  return entry.inputTypes?.length ? entry.inputTypes.map((t) => INPUT_LABEL[t]).join(' · ') : '-'
}

/** 还在排队 / 刚开始流式时输出类型为空，用省略号表示「还没出来」而不是「没有」 */
function outputLabel(entry: ProxyLogEntry): string {
  if (entry.outputTypes?.length) return entry.outputTypes.map((t) => OUTPUT_LABEL[t]).join(' · ')
  return entry.state === 'pending' || entry.state === 'streaming' ? '…' : '-'
}

const PROTOCOL_LABEL: Record<ProxyLogEntry['protocol'], string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  responses: 'Responses',
  gemini: 'Gemini'
}

/** 协议 + 流式与否，就是这条请求的「输入输出类型」 */
function kindLabel(entry: ProxyLogEntry): string {
  return `${PROTOCOL_LABEL[entry.protocol]} · ${entry.stream ? t('proxy.streaming') : t('proxy.nonStreaming')}`
}


let disposed = false

async function reload(): Promise<void> {
  try {
    await store.load()
  } catch (error) {
    if (!disposed) message.error((error as Error).message)
  }
}

onMounted(() => {
  document.addEventListener('keydown', revealUsage, true)
  // 沿用原表行数（含回收站）决定是否静默预热。旧版只为至少 128 行的表生成摘要。
  const hasAccounts = accountsStore.overview ? accountsStore.overview.size !== 0 : accountsStore.accounts.length > 0
  if (!store.models && hasAccounts) void store.refreshModels(true)
})

onUnmounted(() => {
  document.removeEventListener('keydown', revealUsage, true)
  disposed = true
})
</script>

<template>
  <div class="proxy-page">
    <!--
      风险提示放在整个页面最上面、所有卡片之外：反代是非官方用法，账号、额度、数据都在用户自己身上，
      这些事必须在他打开开关之前就看到。标题常驻，细则可以收起——看过一次的人不用每次都被这一大段占掉半屏。
    -->
    <a-alert class="risk-alert" type="error" show-icon :message="$t('proxy.riskTitle')">
      <template #action>
        <a-button type="link" size="small" class="risk-toggle" @click="toggleRisk">
          {{ riskOpen ? $t('proxy.collapse') : $t('proxy.expand') }}
          <UpOutlined v-if="riskOpen" />
          <DownOutlined v-else />
        </a-button>
      </template>
      <template v-if="riskOpen" #description>
        <ol class="risk-list">
          <li>
            <I18nT keypath="proxy.riskAccount">
              <template #title><b>{{ $t('proxy.riskAccountTitle') }}</b></template>
            </I18nT>
          </li>
          <li>
            <I18nT keypath="proxy.riskQuota">
              <template #title><b>{{ $t('proxy.riskQuotaTitle') }}</b></template>
            </I18nT>
          </li>
          <li>
            <I18nT keypath="proxy.riskExposure">
              <template #title><b>{{ $t('proxy.riskExposureTitle') }}</b></template>
            </I18nT>
          </li>
          <li>
            <I18nT keypath="proxy.riskData">
              <template #title><b>{{ $t('proxy.riskDataTitle') }}</b></template>
            </I18nT>
          </li>
          <li>
            <I18nT keypath="proxy.riskConfig">
              <template #title><b>{{ $t('proxy.riskConfigTitle') }}</b></template>
            </I18nT>
          </li>
        </ol>
      </template>
    </a-alert>

    <!-- 状态与开关 -->
    <a-card class="tool-card" :bordered="false">
      <div class="tool-row">
        <div class="tool-main">
          <div class="tool-title">
            <CloudServerOutlined />
            <strong>{{ $t('proxy.proxyTitle') }}</strong>
            <a-tag :color="store.running ? 'success' : 'default'">
              {{ store.running ? $t('proxy.statusRunning') : $t('proxy.statusStopped') }}
            </a-tag>
            <a-tag v-if="store.status.error" color="error">{{ store.status.error }}</a-tag>
          </div>
          <div class="tool-desc">
            {{ $t('proxy.proxyDesc') }}
          </div>
        </div>
        <!-- 按钮比开关更像一个「动作」：启动要先过风险确认，开关一拨就生效的观感不合适 -->
        <!-- 不写 size，直接跟随全局控件尺寸（默认 / 大）；工具栏那套会再降一档，这里是主操作，不降 -->
        <a-button
          v-if="store.running"
          type="primary"
          danger
          :loading="store.busy === 'stop'"
          @click="stopProxy"
        >
          <template #icon><PoweroffOutlined /></template>
          {{ $t('proxy.stopProxy') }}
        </a-button>
        <a-button
          v-else
          type="primary"
          :loading="store.busy === 'start'"
          @click="requestStart"
        >
          <template #icon><PlayCircleOutlined /></template>
          {{ $t('proxy.startProxy') }}
        </a-button>
      </div>

      <div class="addr-grid">
        <!-- 上：标题 + 编辑；下：两种协议的地址。和右边 API Key 块同一种结构 -->
        <div class="key-block">
          <div class="key-head">
            <span class="muted">{{ $t('proxy.proxyUrl') }}</span>
            <a-tag v-if="config.allowLan" :bordered="false" color="warning" class="mini-tag">
              {{ $t('proxy.lanAccessible') }}
            </a-tag>
            <!-- 纯文字按钮：一排图标认不出各是什么，写成字一眼就懂 -->
            <span class="key-actions text-actions">
              <a-button type="link" size="small" @click="endpointsOpen = true">{{ $t('proxy.apiEndpoints') }}</a-button>
              <a-button type="link" size="small" :loading="inspectingAddress" @click="openListen">{{ $t('proxy.editAddress') }}</a-button>
            </span>
          </div>
          <!-- 两行共用一套列：标签列按较长的那个自动定宽，两个冒号上下对齐 -->
          <div class="addr-list">
          <div class="addr-row">
            <span class="muted">{{ $t('proxy.anthropicUrl') }}</span>
            <span class="addr-value mono">{{ store.baseUrl }}</span>
            <a-button
              type="link"
              size="small"
              class="text-btn"
              @click="copyText(store.baseUrl, $t('proxy.addressCopied'))"
            >
              {{ $t('common.copy') }}
            </a-button>
          </div>
          <div class="addr-row">
            <span class="muted">{{ $t('proxy.openAiUrl') }}</span>
            <span class="addr-value mono">{{ store.openAiBaseUrl }}</span>
            <a-button
              type="link"
              size="small"
              class="text-btn"
              @click="copyText(store.openAiBaseUrl, $t('proxy.addressCopied'))"
            >
              {{ $t('common.copy') }}
            </a-button>
          </div>
          </div>
        </div>
        <!-- 上：标题 + 操作；下：密钥本身。密钥很长，横排会把按钮挤到换行 -->
        <div class="key-block">
          <div class="key-head">
            <span class="muted">API Key</span>
            <span v-if="store.extraKeyCount" class="muted key-count">{{ $t('proxy.extraKeys', { count: store.extraKeyCount }) }}</span>
            <span class="key-actions text-actions">
              <a-button
                type="link"
                size="small"
                :disabled="!config.apiKey"
                @click="keyRevealed = !keyRevealed"
              >
                {{ keyRevealed ? $t('common.hide') : $t('common.show') }}
              </a-button>
              <a-button type="link" size="small" :loading="regenerating" @click="regenerateKey">
                {{ $t('proxy.regenerate') }}
              </a-button>
              <a-button type="link" size="small" @click="keysOpen = true">{{ $t('proxy.manageKeys') }}</a-button>
            </span>
          </div>
          <div class="key-value mono">
            <!-- 与「模型列表」里的来源邮箱同一种交互：虚线下划线、悬停提示、点击复制完整 Key -->
            <a-tooltip v-if="config.apiKey" :title="$t('proxy.copyFullKeyTip')">
              <a class="copy-owner" @click="copyText(config.apiKey, $t('proxy.keyCopied'))">
                {{ keyRevealed ? config.apiKey : maskKey(config.apiKey) }}
              </a>
            </a-tooltip>
            <template v-else>{{ $t('proxy.keyNotSet') }}</template>
          </div>
        </div>
      </div>

    </a-card>

    <!-- 参数 -->
    <a-card class="tool-card" :bordered="false" :title="$t('proxy.paramsTitle')">
      <div class="form-grid">
        <div class="field">
          <span class="field-label">{{ $t('proxy.accountSource') }}</span>
          <a-radio-group
            :value="config.accountSource"
            :disabled="switchingSource"
            button-style="solid"
            @change="(e: any) => changePool({ accountSource: e.target.value })"
          >
            <a-radio-button value="account">{{ $t('proxy.sourceAccount') }}</a-radio-button>
            <a-radio-button value="apiKey">API Key</a-radio-button>
          </a-radio-group>
          <span class="field-hint muted">
            {{
              config.accountSource === 'apiKey'
                ? $t('proxy.sourceApiKeyHint')
                : $t('proxy.sourceAccountHint')
            }}
          </span>
        </div>

        <div class="field">
          <span class="field-label">{{ $t('proxy.accountMode') }}</span>
          <a-radio-group
            :value="config.accountMode"
            :disabled="switchingSource"
            button-style="solid"
            @change="(e: any) => changePool({ accountMode: e.target.value })"
          >
            <a-radio-button value="roundRobin">{{ $t('proxy.modeRoundRobin') }}</a-radio-button>
            <a-radio-button value="group">{{ $t('proxy.modeGroup') }}</a-radio-button>
            <a-radio-button value="selected">
              {{ config.accountSource === 'apiKey' ? $t('proxy.modeSelectedKeys') : $t('proxy.modeSelectedAccounts') }}
            </a-radio-button>
          </a-radio-group>
          <a-select
            v-if="config.accountMode === 'group'"
            :disabled="switchingSource"
            :value="selectedGroupIds"
            :options="groupOptions"
            mode="multiple"
            show-search
            option-filter-prop="label"
            :placeholder="$t('proxy.selectGroupsPlaceholder', { noun: sourceNoun, nouns: sourceNouns })"
            :not-found-content="$t('proxy.noGroups', { noun: sourceNoun, nouns: sourceNouns })"
            style="width: 320px"
            max-tag-count="responsive"
            @change="(v: any) => changePool(groupPatch(v))"
          />
          <a-select
            v-else-if="config.accountMode === 'selected'"
            :disabled="switchingSource"
            :value="selectedMemberIds"
            :options="memberOptions"
            mode="multiple"
            show-search
            option-filter-prop="label"
            :placeholder="$t('proxy.selectMembersPlaceholder', { noun: sourceNoun, nouns: sourceNouns })"
            style="width: 420px"
            max-tag-count="responsive"
            @change="(v: any) => changePool(memberPatch(v))"
          />
          <span class="field-hint muted">
            {{
              config.accountSource === 'apiKey'
                ? $t('proxy.scopeHintApiKey', { count: scopeCount })
                : $t('proxy.scopeHintAccount', { count: scopeCount })
            }}
          </span>
        </div>

        <div class="field">
          <span class="field-label">{{ $t('proxy.sessionAffinity') }}</span>
          <span class="switch-item">
            <a-switch
              size="small"
              :checked="config.sessionAffinity"
              @change="(v: any) => store.save({ sessionAffinity: !!v })"
            />
            <!-- 说明已经写在下面的 field-hint 里，不用带悬停提示的 switch-label 样式 -->
            <span>{{ $t('proxy.sessionAffinityLabel', { noun: sourceNoun }) }}</span>
          </span>
          <span class="field-hint muted">{{ $t('proxy.sessionAffinityHint', { noun: sourceNoun }) }}</span>
        </div>

        <div class="field">
          <span class="field-label">{{ $t('proxy.model') }}</span>
          <div class="model-picker">
            <ModelCascader
              :models="cascaderModels"
              :value="modelSelection"
              :disabled="store.modelsLoading"
              :placeholder="$t('proxy.modelPlaceholder')"
              @change="onModelChange"
            />
          </div>
          <a-tooltip :title="$t('proxy.refreshModelsTip')">
            <a-button :loading="store.modelsLoading" @click="store.refreshModels()">
              <template #icon><ReloadOutlined /></template>
              {{ $t('proxy.refreshModels') }}
            </a-button>
          </a-tooltip>
          <span class="field-hint muted">
            <I18nT keypath="proxy.modelListHint">
              <template #source>
                <I18nT v-if="modelSource" keypath="proxy.modelSourceFrom" :params="{ count: modelSource.count, at: modelSource.at }">
                  <template #owner>
                    <a-tooltip :title="modelSource.isEmail ? $t('proxy.copyFullEmailTip') : $t('proxy.copyTip')">
                      <a
                        class="copy-owner"
                        @click="copyText(modelSource.owner, modelSource.isEmail ? $t('proxy.emailCopied') : $t('common.copied'))"
                      >{{ modelSource.ownerText }}</a>
                    </a-tooltip>
                  </template>
                </I18nT>
                <template v-else>{{ $t('proxy.modelSourceNone') }}</template>
              </template>
            </I18nT>
          </span>
          <span class="field-hint muted">
            {{
              $t('proxy.effortHint', {
                effort: selectedEffort?.options.length
                  ? $t('proxy.effortOptions', {
                      options: selectedEffort.options.join(' / '),
                      default: selectedEffort.default ?? $t('proxy.effortUnlabeled')
                    })
                  : $t('proxy.effortNone')
              })
            }}
          </span>
        </div>

        <div v-if="!showNetwork" ref="networkAnchor" style="height: 680px" aria-hidden="true" />
        <template v-else>
          <div class="field">
            <span class="field-label">{{ $t('proxy.upstreamEndpoint') }}</span>
            <a-radio-group
              class="boxed-radio"
              :value="config.endpoint"
              @change="(e: any) => store.save({ endpoint: e.target.value })"
            >
              <a-radio value="auto">{{ $t('proxy.endpointAuto') }}</a-radio>
              <a-radio value="amazonq">Amazon Q</a-radio>
              <a-radio value="codewhisperer">CodeWhisperer</a-radio>
            </a-radio-group>
            <span class="field-hint muted">{{ $t('proxy.endpointHint') }}</span>
          </div>

          <div class="field">
            <span class="field-label">{{ $t('proxy.autoRetry') }}</span>
            <span class="switch-item">
              <a-switch
                size="small"
                :checked="config.retryEnabled"
                @change="(v: any) => store.save({ retryEnabled: !!v })"
              />
              <a-tooltip :title="$t('proxy.retryTip', { noun: sourceNoun, nouns: sourceNouns })">
                <span class="switch-label">{{ $t('proxy.retryLabel') }}</span>
              </a-tooltip>
            </span>
            <!-- 次数与间隔单独一行，只在开启时出现：关闭时它们不起作用，留着只会让人以为还在重试 -->
            <div v-if="config.retryEnabled" class="field-sub">
              <span class="muted">{{ $t('proxy.retryPerMember', { noun: sourceNoun, nouns: sourceNouns }) }}</span>
              <a-input-number
                :value="config.maxRetries"
                :min="0"
                :max="10"
                style="width: 110px"
                @change="(v: any) => typeof v === 'number' && store.save({ maxRetries: Math.round(v) })"
              />
              <span class="muted">{{ $t('proxy.retryTimes') }}</span>
              <a-divider type="vertical" style="margin: 0 4px" />
              <span class="muted">{{ $t('proxy.retryInterval') }}</span>
              <a-input-number
                :value="config.retryDelayMs"
                :min="0"
                :max="10000"
                :step="100"
                style="width: 120px"
                @change="(v: any) => typeof v === 'number' && store.save({ retryDelayMs: Math.round(v) })"
              />
              <span class="muted">ms</span>
            </div>
            <span class="field-hint muted">
              {{
                $t('proxy.retryHint', {
                  detail: config.retryEnabled
                    ? $t('proxy.retryHintOn', { noun: sourceNoun, nouns: sourceNouns, count: config.maxRetries })
                    : $t('proxy.retryHintOff', { noun: sourceNoun, nouns: sourceNouns })
                })
              }}
            </span>
          </div>

          <!-- 网络：连接保持与心跳。两项都可留空，留空按默认值 -->
          <div class="field">
            <span class="field-label">{{ $t('proxy.keepAlive') }}</span>
            <!--
              控件直接跟在标签后面，和「载荷」一样。别包 field-sub：它占满整行（flex-basis 100%），
              会把输入框挤到第二行，标签那一行就只剩一个字，空出一大块。
            -->
            <span class="muted">{{ $t('proxy.keepAliveBefore') }}</span>
            <a-input-number
                :value="config.upstreamKeepAliveSec"
                :min="KEEP_ALIVE_MIN_SEC"
                :max="KEEP_ALIVE_MAX_SEC"
                :placeholder="String(DEFAULT_PROXY_CONFIG.upstreamKeepAliveSec)"
                style="width: 120px"
                @change="(v: unknown) => patchSeconds('upstreamKeepAliveSec', v)"
              />
            <span class="muted">{{ $t('proxy.keepAliveAfter') }}</span>
            <span class="field-hint muted">
              {{ $t('proxy.keepAliveHint', { seconds: DEFAULT_PROXY_CONFIG.upstreamKeepAliveSec }) }}
            </span>
          </div>

          <div class="field">
            <span class="field-label">{{ $t('proxy.heartbeat') }}</span>
            <span class="switch-item">
              <a-switch
                size="small"
                :checked="config.heartbeatEnabled"
                @change="(v: any) => store.save({ heartbeatEnabled: !!v })"
              />
              <a-tooltip :title="$t('proxy.heartbeatTip')">
                <span class="switch-label">{{ $t('proxy.heartbeatLabel') }}</span>
              </a-tooltip>
            </span>
            <!-- 间隔只在开启时出现，和自动重试一致 -->
            <div v-if="config.heartbeatEnabled" class="field-sub">
              <span class="muted">{{ $t('proxy.heartbeatBefore') }}</span>
              <a-input-number
                :value="config.heartbeatIntervalSec"
                :min="HEARTBEAT_MIN_SEC"
                :max="HEARTBEAT_MAX_SEC"
                :placeholder="String(DEFAULT_PROXY_CONFIG.heartbeatIntervalSec)"
                style="width: 120px"
                @change="(v: unknown) => patchSeconds('heartbeatIntervalSec', v)"
              />
              <span class="muted">{{ $t('proxy.heartbeatAfter') }}</span>
            </div>
            <span class="field-hint muted">
              {{
                $t('proxy.heartbeatHint', {
                  detail: config.heartbeatEnabled
                    ? $t('proxy.heartbeatHintOn', {
                        seconds: config.heartbeatIntervalSec,
                        default: DEFAULT_PROXY_CONFIG.heartbeatIntervalSec
                      })
                    : $t('proxy.heartbeatHintOff')
                })
              }}
            </span>
          </div>

          <!--
            高级：工具、日志、载荷。每一项都对应反代里真实存在的行为（见 ProxyConfig 各字段的注释）。
          -->
          <div class="field">
            <span class="field-label">{{ $t('proxy.tools') }}</span>
            <span class="switch-item">
              <a-switch
                size="small"
                :checked="config.managedToolExecution"
                :disabled="config.disableTools"
                @change="(v: any) => store.save({ managedToolExecution: !!v })"
              />
              <a-tooltip>
                <template #title>
                  <div class="switch-tip">
                    <div>
                      <I18nT keypath="proxy.toolExecOn">
                        <template #label><b>{{ $t('proxy.whenOn') }}</b></template>
                      </I18nT>
                    </div>
                    <div>
                      <I18nT keypath="proxy.toolExecOff">
                        <template #label><b>{{ $t('proxy.whenOff') }}</b></template>
                      </I18nT>
                    </div>
                  </div>
                </template>
                <span class="switch-label">{{ $t('proxy.toolExecLabel') }}</span>
              </a-tooltip>
            </span>
            <span class="switch-item">
              <a-switch
                size="small"
                :checked="config.disableTools"
                @change="(v: any) => store.save({ disableTools: !!v })"
              />
              <a-tooltip>
                <template #title>
                  <div class="switch-tip">
                    <div>
                      <I18nT keypath="proxy.disableToolsOn">
                        <template #label><b>{{ $t('proxy.whenOn') }}</b></template>
                      </I18nT>
                    </div>
                    <div>
                      <I18nT keypath="proxy.disableToolsOff">
                        <template #label><b>{{ $t('proxy.whenOff') }}</b></template>
                      </I18nT>
                    </div>
                  </div>
                </template>
                <span class="switch-label">{{ $t('proxy.disableToolsLabel') }}</span>
              </a-tooltip>
            </span>
            <span v-if="config.disableTools" class="field-hint warn">
              {{ $t('proxy.toolsDisabledWarn') }}
            </span>
          </div>

          <div class="field">
            <span class="field-label">{{ $t('proxy.logs') }}</span>
            <span class="switch-item">
              <a-switch
                size="small"
                :checked="config.logRequests"
                @change="(v: any) => store.save({ logRequests: !!v })"
              />
              <a-tooltip :title="$t('proxy.logRequestsTip')">
                <span class="switch-label">{{ $t('proxy.logRequestsLabel') }}</span>
              </a-tooltip>
            </span>
            <span class="switch-item">
              <a-switch
                size="small"
                :checked="config.logStreamEvents"
                @change="(v: any) => store.save({ logStreamEvents: !!v })"
              />
              <a-tooltip :title="$t('proxy.logStreamTip')">
                <span class="switch-label">{{ $t('proxy.logStreamLabel') }}</span>
              </a-tooltip>
            </span>
          </div>

          <div class="field">
            <span class="field-label">{{ $t('proxy.payload') }}</span>
            <a-input-number
              :value="config.payloadLimitKB"
              :min="PAYLOAD_LIMIT_MIN_KB"
              :max="PAYLOAD_LIMIT_MAX_KB"
              :step="128"
              :precision="0"
              style="width: 140px"
              @change="
                (v: any) =>
                  typeof v === 'number' &&
                  store.save({
                    payloadLimitKB: Math.min(PAYLOAD_LIMIT_MAX_KB, Math.max(PAYLOAD_LIMIT_MIN_KB, Math.round(v)))
                  })
              "
            />
            <span class="field-hint muted">
              {{ $t('proxy.payloadHint') }}
            </span>
          </div>

          <div class="field">
            <span class="field-label">{{ $t('proxy.other') }}</span>
            <a-checkbox
              :checked="config.autoStart"
              @change="(e: any) => store.save({ autoStart: e.target.checked })"
            >
              {{ $t('proxy.autoStart') }}
            </a-checkbox>
            <a-checkbox
              :checked="config.requireApiKey"
              @change="(e: any) => store.save({ requireApiKey: e.target.checked })"
            >
              {{ $t('proxy.requireApiKey') }}
            </a-checkbox>
            <span v-if="!config.requireApiKey" class="field-hint warn">
              {{ $t('proxy.requireApiKeyWarn') }}
            </span>
          </div>
        </template>
      </div>
    </a-card>

    <!-- 客户端接入：卡片、详情与写入 / 还原弹窗都在共用面板里，API反代页 用的是同一个 -->
    <ClientSetupPanel v-if="showClients" gateway="local" />
    <div v-else ref="clientAnchor" class="client-placeholder" aria-hidden="true" />

    <!-- 请求日志 -->
    <a-card class="tool-card log-card" :bordered="false">
      <template #title>
        <span class="card-title">
          {{ $t('proxy.logTitle') }}
          <span class="muted">{{ $t('proxy.logCount', { count: store.logs.length }) }}</span>
        </span>
      </template>
      <template #extra>
        <a-space>
          <a-button :size="toolbarSize" :loading="store.loading" @click="reload">
            <template #icon><ReloadOutlined /></template>
            {{ $t('common.refresh') }}
          </a-button>
          <a-button :size="toolbarSize" :disabled="!store.logs.length" @click="store.clearLogs()">
            <template #icon><DeleteOutlined /></template>
            {{ $t('proxy.clearLogs') }}
          </a-button>
          <a-button :size="toolbarSize" @click="store.resetStats()">
            <template #icon><ClearOutlined /></template>
            {{ $t('proxy.resetStats') }}
          </a-button>
        </a-space>
      </template>

      <!-- 本次运行的累计：和下面的日志是同一批请求，放在一起看 -->
      <div class="stat-grid">
        <div class="stat-cell">
          <span class="stat-num">{{ store.status.requests }}</span>
          <span class="muted">{{ $t('proxy.statRequests') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-num ok">{{ store.status.succeeded }}</span>
          <span class="muted">{{ $t('common.success') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-num bad">{{ store.status.failed }}</span>
          <span class="muted">{{ $t('common.failed') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-num" :style="{ color: successRateColor }">
            {{ store.successRate.toFixed(1) }}<small>%</small>
          </span>
          <span class="muted">{{ $t('proxy.successRate') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-num">{{ compactTokens(totalTokens) }}</span>
          <span class="muted">{{ $t('proxy.tokensUsed') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-num">{{ compactTokens(store.status.cacheReadTokens ?? 0) }}</span>
          <span class="muted">{{ $t('proxy.colCacheRead') }}</span>
        </div>
        <div class="stat-cell">
          <a-tooltip :title="$t('proxy.cacheEstimatedHint')">
            <span class="stat-num">
              <template v-if="statHitRate != null">{{ (statHitRate * 100).toFixed(1) }}<small>%</small></template>
              <template v-else>-</template>
            </span>
          </a-tooltip>
          <span class="muted">{{ $t('proxy.cacheHitRate') }}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-num">{{ formatCredits(store.status.credits, true) }}</span>
          <span class="muted">{{ $t('proxy.creditsUsed') }}</span>
        </div>
      </div>
      <div v-if="!showLogTable" ref="logTableAnchor" style="height: 160px" aria-hidden="true" />
      <LogTable
        v-else
        class="log-table"
        :style="logTableVars"
        :columns="logColumns"
        :data-source="store.logs"
        :bordered="false"
        row-key="id"
        size="small"
        :pagination="LOG_PAGINATION"
        :scroll="LOG_SCROLL"
        :custom-row="logRowProps"
        :row-class-name="logRowClass"
      >
        <template #emptyText>
          <div class="empty muted">
            {{ $t('proxy.noRequests') }}
          </div>
        </template>
        <template #headerCell="{ column }">
          <template v-if="column.key === 'cacheReadTokens' || column.key === 'cacheCreationTokens'">
            {{ column.title }}
            <a-tooltip :title="$t('proxy.cacheEstimatedHint')">
              <QuestionCircleOutlined class="muted head-help" />
            </a-tooltip>
          </template>
          <template v-else>{{ column.title }}</template>
        </template>
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'at'">
            <span class="mono muted">{{ formatLogTime(record.at) }}</span>
          </template>
          <template v-else-if="column.key === 'state'">
            <a-tag :color="logState(record).color" :bordered="false">
              {{ logState(record).text }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'client'">
            <span v-if="record.client" class="client-cell">
              <ClientIcon :target="record.client" :size="14" />
              <span class="client-name">{{ clientName(record) }}</span>
            </span>
            <a-tooltip v-else :title="$t('proxy.clientUnknownHint')">
              <span class="muted">-</span>
            </a-tooltip>
          </template>
          <template v-else-if="column.key === 'kind'">
            <span class="muted">{{ kindLabel(record) }}</span>
          </template>
          <template v-else-if="column.key === 'model'">
            <span class="mono log-model">{{ record.kiroModel }}</span>
            <!-- auto 时把 Kiro 实际路由到的模型跟在后面，一眼看出这条请求用了谁 -->
            <span v-if="routedTo(record)" class="log-effort mono"> → {{ routedTo(record) }}</span>
            <span v-if="record.effort" class="log-effort mono"> · {{ record.effort }}</span>
          </template>
          <template v-else-if="column.key === 'account'">{{ accountLabel(record) }}</template>
          <template v-else-if="column.key === 'inputTokens'">
            <span class="num">{{ tokenCell(record, 'inputTokens') }}</span>
          </template>
          <template v-else-if="column.key === 'outputTokens'">
            <span class="num">{{ tokenCell(record, 'outputTokens') }}</span>
          </template>
          <template v-else-if="column.key === 'cacheReadTokens'">
            <span class="num">{{ tokenCell(record, 'cacheReadTokens') }}</span>
          </template>
          <template v-else-if="column.key === 'cacheCreationTokens'">
            <span class="num">{{ tokenCell(record, 'cacheCreationTokens') }}</span>
          </template>
          <template v-else-if="column.key === 'duration'">
            <span class="num">{{ record.durationMs != null ? `${record.durationMs}ms` : '…' }}</span>
            <!-- 开头的空格是原来跨行文字渲染出的那一个：与前面的耗时隔开 -->
            <span v-if="record.firstTokenMs != null" class="muted num">
              {{ ' ' }}{{ $t('proxy.firstTokenInline', { ms: record.firstTokenMs }) }}
            </span>
          </template>
          <template v-else-if="column.key === 'credits'">
            <span v-if="record.credits" class="credit num">
              {{ formatCredits(record.credits, true) }}
            </span>
            <span v-else class="muted">-</span>
          </template>
        </template>
      </LogTable>
      <div ref="usageAnchor" aria-hidden="true" />
    </a-card>

    <!-- 按账号用量 -->
    <a-card v-if="store.usage.length" class="tool-card" :bordered="false" :title="$t('proxy.usageByAccount')">
      <AccountUsageList :rows="store.usage" :show-all="showAllUsage" />
    </a-card>

    <!-- API 端点与在线调试 -->
    <ProxyEndpointsModal
      v-if="endpointsOpen"
      :base-url="store.baseUrl"
      :api-key="config.apiKey"
      :model="config.defaultModel"
      :running="store.running"
      @close="endpointsOpen = false"
    />

    <!-- 多 API Key 管理 -->
    <ProxyKeysModal v-if="keysOpen" @close="keysOpen = false" />

    <!-- 监听地址与端口 -->
    <a-modal
      v-if="listenOpen"
      :open="listenOpen"
      centered
      width="520px"
      :title="$t('proxy.proxyUrl')"
      :ok-text="$t('common.save')"
      :cancel-text="$t('common.cancel')"
      :confirm-loading="listenSaving"
      @ok="saveListen"
      @cancel="listenOpen = false"
    >
      <a-form layout="vertical" class="listen-form">
        <a-form-item :label="$t('proxy.listenAddress')">
          <a-radio-group v-model:value="listenHost" class="listen-hosts">
            <a-radio value="127.0.0.1">
              <span class="mono">127.0.0.1</span>
              <span class="muted">　{{ $t('proxy.listenLocalOnly') }}</span>
            </a-radio>
            <a-radio value="0.0.0.0">
              <span class="mono">0.0.0.0</span>
              <span class="muted">　{{ $t('proxy.listenLan') }}</span>
            </a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item :label="$t('proxy.port')">
          <a-input-number
            v-model:value="listenPort"
            :min="1024"
            :max="65535"
            :step="1"
            :precision="0"
            style="width: 160px"
          />
        </a-form-item>
      </a-form>
      <!-- 只在真会出问题的时候提示 -->
      <a-alert
        v-if="listenHost === '0.0.0.0' && !config.requireApiKey"
        type="error"
        show-icon
        :message="$t('proxy.lanNoKeyWarn')"
      />
      <a-alert
        v-else-if="listenPortChanged && store.clients.some((c) => c.applied)"
        type="warning"
        show-icon
        :message="$t('proxy.portChangedWarn')"
      />
    </a-modal>

    <!-- 手动启动前的风险确认；应用启动时的自动启动不走这里 -->
    <a-modal
      v-if="startConfirmOpen"
      v-model:open="startConfirmOpen"
      centered
      :width="480"
      :mask-closable="true"
    >
      <template #title>
        <span class="modal-title start-risk-title">
          <ExclamationCircleFilled />
          {{ $t('proxy.riskTitle') }}
        </span>
      </template>
      <ul class="start-risk-list">
        <li>{{ $t('proxy.startRiskAccount') }}</li>
        <li>{{ $t('proxy.startRiskCredits') }}</li>
        <li>{{ $t('proxy.startRiskData') }}</li>
      </ul>
      <template #footer>
        <a-button @click="startConfirmOpen = false">{{ $t('common.cancel') }}</a-button>
        <a-button type="primary" :loading="store.busy === 'start'" @click="confirmStart">
          {{ $t('proxy.startConfirm') }}
        </a-button>
      </template>
    </a-modal>

    <!-- 单条日志详情：按「概览 / 请求与模型 / 耗时 / 用量 / 会话与 Key / 重试过程」分组，失败原因放最上面 -->
    <LogDrawer
      v-if="logDetail"
      :open="true"
      :title="$t('proxy.logDetailTitle')"
      :width="logDrawerWidth"
      placement="right"
      @close="logDetailId = null"
    >
      <template v-if="logDetail">
        <a-alert v-if="logDetail.error" class="detail-alert" type="error" show-icon :message="logDetail.error" />

        <div class="section-title">{{ $t('proxy.logSectionOverview') }}</div>
        <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
          <a-descriptions-item :label="$t('proxy.time')">
            <span class="num">{{ formatLogTime(logDetail.at) }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('common.status')">
            <a-tag :color="stateMeta[logDetail.state].color" :bordered="false">{{ stateMeta[logDetail.state].text }}</a-tag>
            <span v-if="logDetail.httpStatus" :class="['num', logDetail.httpStatus >= 400 ? 'bad' : '']">
              HTTP {{ logDetail.httpStatus }}
            </span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.colClient')">
            <span v-if="logDetail.client" class="client-cell">
              <ClientIcon :target="logDetail.client" :size="16" />
              <span class="client-name">{{ clientName(logDetail) }}</span>
            </span>
            <a-tooltip v-else :title="$t('proxy.clientUnknownHint')">
              <span class="muted">{{ $t('proxy.clientUnknown') }}</span>
            </a-tooltip>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.account')">{{ accountLabel(logDetail) }}</a-descriptions-item>
        </a-descriptions>

        <div class="section-title">{{ $t('proxy.logSectionRequest') }}</div>
        <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
          <a-descriptions-item :label="$t('proxy.protocol')">{{ kindLabel(logDetail) }}</a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.path')">
            <span class="mono">{{ logDetail.path }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.clientModel')">
            <span class="mono">{{ logDetail.model }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.actualModel')">
            <span class="mono">{{ logDetail.kiroModel }}</span>
            <span class="muted"> · {{ logDetail.effort || $t('proxy.upstreamDefaultEffort') }}</span>
          </a-descriptions-item>
          <!-- 只看成功的：进行中还没收完事件，失败的没有完整响应，都不能下「没回报」的结论 -->
          <a-descriptions-item v-if="logDetail.state === 'success'" :label="$t('proxy.upstreamModel')" :span="2">
            <template v-if="logDetail.upstreamModel && logDetail.upstreamModel !== 'auto'">
              <span class="mono">{{ logDetail.upstreamModel }}</span>
              <span v-if="logDetail.kiroModel === 'auto'" class="muted">{{ $t('proxy.autoRoutedModel') }}</span>
            </template>
            <!-- 实测 Kiro 对 auto 要么不回 modelId，要么原样回一个 "auto"，都拿不到具体模型 -->
            <span v-else class="muted">
              {{ logDetail.upstreamModel ? $t('proxy.upstreamOnlyAuto') : $t('proxy.upstreamNoModel') }}
            </span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.upstreamEndpoint')" :span="2">
            <template v-if="logDetail.endpoint">
              {{ endpointName(logDetail.endpoint) }}
              <span class="mono muted">{{ $t('proxy.inParens', { text: logDetail.endpoint }) }}</span>
            </template>
            <span v-else class="muted">-</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.inputType')">{{ inputLabel(logDetail) }}</a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.outputType')">{{ outputLabel(logDetail) }}</a-descriptions-item>
        </a-descriptions>

        <div class="section-title">{{ $t('proxy.logSectionTiming') }}</div>
        <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
          <a-descriptions-item :label="$t('proxy.duration')">
            <span class="num">{{ logDetail.durationMs != null ? `${logDetail.durationMs}ms` : '…' }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.attempts')">
            <span class="num">{{ logDetail.attempts }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.firstToken')" :span="2">
            <span class="num">{{ logDetail.firstTokenMs != null ? `${logDetail.firstTokenMs}ms` : '-' }}</span>
            <!-- 拆开看慢在哪：账号准备（刷 token / 查 profile）、上游接收请求、模型出第一个字 -->
            <!-- 记录的是从请求开始的时间点，这里换算成三段各自的耗时，相加正好等于首字 -->
            <span v-if="firstTokenSegments(logDetail)" class="muted num">
              {{ $t('proxy.inParens', { text: firstTokenSegments(logDetail) }) }}
            </span>
          </a-descriptions-item>
          <!-- 和「记录流事件」写进系统日志的汇总同一份数据，不开那个开关也能在这里看到 -->
          <a-descriptions-item v-if="streamDetail(logDetail)" :label="$t('proxy.streamDetail')" :span="2">
            <span class="num">{{ streamDetail(logDetail) }}</span>
          </a-descriptions-item>
        </a-descriptions>

        <div class="section-title">{{ $t('proxy.logSectionUsage') }}</div>
        <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
          <a-descriptions-item :label="$t('proxy.colInputTokens')">
            <span class="num">{{ tokenCell(logDetail, 'inputTokens') }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.colOutputTokens')">
            <span class="num">{{ tokenCell(logDetail, 'outputTokens') }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.colCacheRead')">
            <span class="num">{{ tokenCell(logDetail, 'cacheReadTokens') }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.colCacheWrite')">
            <span class="num">{{ tokenCell(logDetail, 'cacheCreationTokens') }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.cacheHitRate')">
            <span class="num">{{ hitRateText(logDetail) }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('proxy.credits')">
            <span v-if="logDetail.credits != null" class="credit num">{{ formatCredits(logDetail.credits, true) }}</span>
            <span v-else class="muted">-</span>
          </a-descriptions-item>
          <!-- Kiro 一般不下发缓存用量，多数是按提示前缀估算的，标出来源免得当成真实计费 -->
          <a-descriptions-item
            v-if="logDetail.cacheReadTokens != null || logDetail.cacheCreationTokens != null"
            :label="$t('proxy.cacheSourceLabel')"
            :span="2"
          >
            {{ logDetail.cacheSource === 'upstream' ? $t('proxy.cacheSourceUpstream') : $t('proxy.cacheSourceEstimated') }}
          </a-descriptions-item>
        </a-descriptions>

        <div class="section-title">{{ $t('proxy.logSectionSession') }}</div>
        <a-descriptions class="detail-desc" :column="1" size="small" bordered :label-style="logDrawerLabelStyle">
          <!-- 会话：同一段对话的请求 conversationId 相同，可以据此看出它们是否一直落在同一个账号上 -->
          <a-descriptions-item :label="$t('proxy.logSession')">
            <template v-if="logDetail.sessionId">
              <span class="mono">{{ logDetail.sessionId }}</span>
              <span class="muted">
                · {{ sessionSourceText(logDetail.sessionSource) }}
                <template v-if="logDetail.sticky"> · {{ stickyText(logDetail.sticky) }}</template>
              </span>
            </template>
            <span v-else class="muted">-</span>
          </a-descriptions-item>
          <!-- 显示完整密钥而不是名称：名称可改、可能重名，认不准；排查时要能直接和客户端配置比对整串 -->
          <a-descriptions-item :label="$t('proxy.usedKey')">
            <template v-if="logDetail.keyValue">
              <a-tooltip :title="$t('proxy.copyTip')">
                <a class="copy-owner mono" @click="copyText(logDetail.keyValue, $t('proxy.keyCopied'))">
                  {{ logDetail.keyValue }}
                </a>
              </a-tooltip>
              <span v-if="logDetail.keyName" class="muted"> · {{ logDetail.keyName }}</span>
            </template>
            <span v-else-if="logDetail.keyName">{{ logDetail.keyName }}</span>
            <span v-else class="muted">{{ $t('proxy.noKey') }}</span>
          </a-descriptions-item>
        </a-descriptions>

        <template v-if="logDetail.retries.length">
          <div class="section-title">{{ $t('proxy.retryProcess') }}</div>
          <div class="retry-list">
            <div v-for="(line, index) in logDetail.retries" :key="index" class="detail-line warn">{{ line }}</div>
          </div>
        </template>
      </template>
    </LogDrawer>
  </div>
</template>

<style scoped>
.proxy-page { display: flex; flex-direction: column; gap: 16px; }
/* 无边框 a-card 默认带一层阴影，这里去掉，只保留描边 */
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
.tool-row { display: flex; align-items: flex-start; gap: 16px; }
.tool-main { flex: 1 1 auto; min-width: 0; }
/* 启动前风险确认：标题用警示色，要点压成三条，不重复页面顶部那份细则 */
.start-risk-title { color: var(--ant-color-error, #ff4d4f); }
.start-risk-list { margin: 4px 0 0; padding-left: 18px; line-height: 1.8; font-size: 13px; }
.tool-title { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; font-size: 16px; }
.tool-desc { margin-top: 8px; font-size: 13px; }
.card-title { font-size: 15px; }
.card-title .muted { font-size: 12px; font-weight: 400; }

/* 风险提示：整个模块最上面，红底，条目式列开 */
/* 在页面顶层，间距交给 .proxy-page 的 gap */
/* 和下面卡片的间距不单独设，统一用 .proxy-page 的 gap，与卡片之间一致 */
.risk-alert { border-radius: 10px; }
.risk-alert :deep(.ant-alert-action) { margin-left: 12px; }
.risk-toggle { padding: 0 4px; font-size: 12px; }
.risk-alert :deep(.ant-alert-message) { font-weight: 600; }
/*
 * 序号用「1、2、3、」：list-style 的 decimal 只能出「1.」，
 * 所以关掉自带标记，用计数器自己画，并用悬挂缩进让折行和正文对齐。
 */
.risk-list {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  counter-reset: risk;
  font-size: 12px;
  line-height: 1.85;
}
.risk-list li {
  position: relative;
  padding-left: 22px;
  counter-increment: risk;
}
.risk-list li::before {
  content: counter(risk) '、';
  position: absolute;
  left: 0;
  font-weight: 600;
}
/* 顿号序号是中日文的写法，其他界面语言（跟着 <html lang>）用「1.」 */
.risk-list li:lang(en)::before,
.risk-list li:lang(ko)::before,
.risk-list li:lang(vi)::before {
  content: counter(risk) '.';
}
.risk-list li + li { margin-top: 2px; }

/*
 * 地址区：「本地反代 URL」和「API Key」两块并排，结构一样——
 * 上面一行标题 + 右侧文字按钮，下面是内容。
 */
.addr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 10px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--kal-border);
}
.key-block {
  display: flex;
  flex-direction: column;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--kal-block-bg);
  font-size: 12px;
}
.key-head { display: flex; align-items: center; gap: 8px; min-height: 22px; }
.key-count { font-size: 11px; }
.key-actions { display: inline-flex; gap: 2px; margin-left: auto; }
/* 文字按钮宽度随文字，不能定死：定成图标按钮的 22px 会让几个按钮叠在一起 */
.key-block :deep(.ant-btn) { height: 22px; padding: 0; }
.key-value { margin-top: 6px; font-size: 13.5px; font-weight: 600; word-break: break-all; }
.mini-tag { margin: 0; font-size: 11px; line-height: 17px; }

/*
 * 两行地址对齐：外层定三列（标签 / 地址 / 复制），每一行用 subgrid 继承这三列。
 * 这样标签列宽度 = 两个标签里较长的那个，不用写死一个像素值——
 * 写死的话换字体、改文案都会重新错位。行本身还是一个盒子，分隔线照样画得出来。
 */
.addr-list {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) auto;
  column-gap: 6px;
  margin-top: 2px;
}
.addr-row {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
  padding: 5px 0;
}
.addr-row + .addr-row { border-top: 1px solid var(--kal-border); }
.addr-value { min-width: 0; font-weight: 600; word-break: break-all; }

.stat-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.stat-num.ok { color: #52c41a; }
.stat-num.bad { color: #ff4d4f; }
/* 窄窗口下排成两排各四个，一排八个会把数字挤到换行 */
@media (max-width: 1100px) {
  .stat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
/* 表头里的说明问号 */
.head-help { margin-left: 4px; font-size: 12px; cursor: help; }

/* 参数表单：每行一组，标签定宽，控件后跟灰色说明 */
.form-grid { display: flex; flex-direction: column; gap: 14px; }
.field { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 13px; }
.field-label { flex: 0 0 76px; font-weight: 600; }
.field-hint { flex: 1 1 100%; margin-left: 84px; font-size: 12px; line-height: 1.7; }
/* 字段的第二行控件：与 field-hint 同样从标签右侧对齐 */
.field-sub { flex: 1 1 100%; margin-left: 84px; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
/* 同一行里并排几个开关；说明藏进标签的悬停提示，行里只留名字 */
.switch-item { display: inline-flex; align-items: center; gap: 6px; margin-right: 18px; }
.switch-label { cursor: help; border-bottom: 1px dashed var(--kal-border); }
/* 级联选择器自己是 flex:1，外面包一层给它一个确定的宽度 */
.client-placeholder { min-height: 300px; }
.model-picker { display: flex; min-height: 32px; width: 420px; max-width: 100%; }
.field-hint.warn { color: #d48806; }
/* 地址 / Key 块里的文字按钮：去掉 link 按钮的内边距，按钮之间用 gap 隔开 */
.text-actions { display: inline-flex; align-items: center; gap: 12px; }
.text-actions :deep(.ant-btn),
.text-btn { padding: 0; height: auto; }
/* 说明文字里可点击复制的邮箱：沿用说明的颜色，悬停才显示为链接 */
/* 下划线用浅色：跟着文字色会是纯黑，太抢眼；悬停时再变成主题色 */
.copy-owner { color: inherit; border-bottom: 1px dashed var(--kal-muted); }
.copy-owner:hover { color: var(--kal-primary); border-bottom-color: var(--kal-primary); }

.listen-form { margin-top: 8px; }
.listen-hosts { display: flex; flex-direction: column; gap: 8px; }

/* 普通单选框，每项用圆角边框包成一块、彼此留间隔；选中项边框与底色跟随主题色 */
.boxed-radio {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
}
.boxed-radio :deep(.ant-radio-wrapper) {
  margin: 0;
  padding: 3px 12px;
  border: 1px solid var(--kal-border);
  border-radius: 6px;
  transition: border-color 0.2s, background 0.2s;
}
.boxed-radio :deep(.ant-radio-wrapper:hover) {
  border-color: var(--kal-primary);
}
.boxed-radio :deep(.ant-radio-wrapper-checked) {
  border-color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 8%, transparent);
}

/* 弹窗标题：图标与文字并排（启动前的风险确认） */
.modal-title { display: inline-flex; align-items: center; gap: 8px; }
/* 开关的悬停说明：「开启时 / 关闭时」各占一行 */
.switch-tip { display: flex; flex-direction: column; gap: 4px; line-height: 1.6; }
.switch-tip b { font-weight: 600; }
</style>
<style scoped src="../components/common/requestLog.css"></style>
<style scoped>
.log-effort { color: var(--kal-primary); font-weight: 600; }
.num { font-variant-numeric: tabular-nums; }

.credit { color: var(--kal-primary); font-weight: 600; }
.bad { color: #ff4d4f; }


.retry-list { padding: 8px 12px; border-radius: 8px; background: var(--kal-block-bg); }
.detail-line { font-size: 12px; line-height: 1.7; word-break: break-all; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
