<script setup lang="ts">
import { computed, defineAsyncComponent, h, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { message, Modal } from 'ant-design-vue'
import {
  AppstoreOutlined,
  DeleteOutlined,
  DownOutlined,
  UploadOutlined,
  EditOutlined,
  ExclamationCircleFilled,
  PlusOutlined,
  PoweroffOutlined,
  RestOutlined,
  RetweetOutlined,
  RollbackOutlined,
  SettingOutlined,
  FilterOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  BranchesOutlined,
  DownloadOutlined
} from '@ant-design/icons-vue'
import { useKeysStore } from '@/stores/keys'
import { useSettingsStore } from '@/stores/settings'
import { usePrivacy } from '@/composables/usePrivacy'
import { confirmDelete, confirmUseApiKey } from '@/utils/ui'
import {
  displayKey as maskedKey,
  displayNote as maskedNote
} from '@/utils/display'
import { keyUsageSkipReason } from '@shared/refreshPolicy'
import VirtualGrid from '@/components/common/VirtualGrid.vue'
import SortMenu from '@/components/common/SortMenu.vue'
import { RECENT_SORT_FIELDS, SORT_FIELDS, sortList, persistentSortKey, type SortField } from '@/utils/listSort'
import DisplayModeSelect from '@/components/common/DisplayModeSelect.vue'
import CardContextMenu, { type ContextMenuItem } from '@/components/common/CardContextMenu.vue'
import { useToolbarPopup } from '@/components/common/useToolbarPopup'
import ListAction from '@/components/common/ListAction.vue'
import { provideListToolbar } from '@/components/common/listToolbar'
import ListPanelButton from '@/components/common/ListPanelButton.vue'
import BatchQueryButton from '@/components/common/BatchQueryButton.vue'
import TrashToggle from '@/components/common/TrashToggle.vue'
import BatchQueryTag from '@/components/common/BatchQueryTag.vue'
import SearchScopeInput, {
  type SearchScopeOption
} from '@/components/common/SearchScopeInput.vue'
import PrivacyToggleButton from '@/components/common/PrivacyToggleButton.vue'
import { useRecentUsage } from '@/composables/useRecentUsage'
import { useCardContextMenu } from '@/composables/useCardContextMenu'
import { useListSelection } from '@/composables/useListSelection'
import { matchesGroupFilter } from '@/utils/groups'
import { daysInRange, filterList, inRange, selectionSet } from '@/utils/listFilter'
import {
  keyDaysRemaining,
  keyIssue,
  keyStatusKey,
  keyTier,
  keyUsageRatio as usageRatio
} from '@/utils/keyEntry'
import { provideCardStyles } from '@/composables/useCardStyles'
import { KeyOutlined, vCardIcon } from '@/components/common/cardIcons'
import KeyCard from '@/components/keys/KeyCard.vue'
import { NO_BATCH_QUERY_HITS, notifyBatchQueryResult, runBatchQuery } from '@/utils/batchQuery'
import { createScopedSearchText } from '@/utils/searchText'
import { isTrashed } from '@shared/itemGroups'
import { keyGroupApi } from '@/utils/groupApi'
import { DEFAULT_REGION } from '@shared/regions'
import type {
  AccountDisplayMode,
  KeyEntry,
  KeyFilter,
  KeyGatewayConflict,
  KeyStatus,
  KiroModelInfo,
  KiroCapability,
  SubscriptionType
} from '@shared/types'
import { t } from '@/i18n'

const GroupPanel = defineAsyncComponent(() => import('@/components/common/GroupPanel.vue'))
const ApiKeyFilterPanel = defineAsyncComponent(() => import('@/components/keys/ApiKeyFilterPanel.vue'))
const KeyNoteModal = defineAsyncComponent(() => import('@/components/keys/KeyNoteModal.vue'))
const KeyRegionModal = defineAsyncComponent(() => import('@/components/keys/KeyRegionModal.vue'))
const GatewayPortsModal = defineAsyncComponent(() => import('@/components/keys/GatewayPortsModal.vue'))
const AddApiKeyModal = defineAsyncComponent(() => import('@/components/keys/AddApiKeyModal.vue'))
const ImportApiKeysModal = defineAsyncComponent(() => import('@/components/keys/ImportApiKeysModal.vue'))
const UsageHistoryModal = defineAsyncComponent(() => import('@/components/accounts/UsageHistoryModal.vue'))
const GatewayHistoryModal = defineAsyncComponent(() => import('@/components/keys/GatewayHistoryModal.vue'))
const GatewayResultModals = defineAsyncComponent(() => import('@/components/keys/GatewayResultModals.vue'))
const GatewayRetryModal = defineAsyncComponent(() => import('@/components/keys/GatewayRetryModal.vue'))
const ApiKeyDetailDrawer = defineAsyncComponent(() => import('@/components/keys/ApiKeyDetailDrawer.vue'))
const ApiKeyTestModal = defineAsyncComponent(() => import('@/components/keys/ApiKeyTestModal.vue'))
const KiroCliConnectModal = defineAsyncComponent(() => import('@/components/keys/KiroCliConnectModal.vue'))
const ApiKeyBatchTestModal = defineAsyncComponent(() => import('@/components/keys/ApiKeyBatchTestModal.vue'))
const ExportApiKeysModal = defineAsyncComponent(() => import('@/components/keys/ExportApiKeysModal.vue'))
const GroupManageModal = defineAsyncComponent(() => import('@/components/common/GroupManageModal.vue'))
const GroupPickerModal = defineAsyncComponent(() => import('@/components/common/GroupPickerModal.vue'))
const BatchNoteModal = defineAsyncComponent(() => import('@/components/common/BatchNoteModal.vue'))
const BatchQueryModal = defineAsyncComponent(() => import('@/components/common/BatchQueryModal.vue'))
const ModelListModal = defineAsyncComponent(() => import('@/components/common/ModelListModal.vue'))
const BatchKeyModelsModal = defineAsyncComponent(() => import('@/components/keys/BatchKeyModelsModal.vue'))

const store = useKeysStore()
provideCardStyles(true)
// 卡片和只读标签的样式已由列表注册，主题变化只需同步样式哈希。
const listTheme = provideListToolbar()
const { ready: retryTip, triggerClass: retryClass, triggerEvents: retryEvents, PopupAnchor: RetryAnchor } =
  useToolbarPopup('tooltip')
const settingsStore = useSettingsStore()
const { maskKey } = usePrivacy()

/**
 * 工具栏那一排的控件尺寸：大尺寸下用标准尺寸，默认尺寸下仍用 small。
 * 写死 small 时，选了大尺寸后这排和上方的添加 / 导入 / 导出差两档，看着不像一个页面。
 */
const toolbarSize = computed(() => settingsStore.toolbarSize)
const { data, status, activeKey, loading } = storeToRefs(store)
const search = ref('')

/** 搜索范围：默认智能搜索（Key + 邮箱 + 备注），也可以只搜某一个字段 */
type SearchScope = 'all' | 'key' | 'email' | 'note'
const searchScopes = computed<SearchScopeOption[]>(() => [
  { value: 'all', label: t('keys.scopeAll'), placeholder: t('keys.scopeAllPlaceholder') },
  { value: 'key', label: 'API Key', placeholder: t('keys.scopeKeyPlaceholder') },
  { value: 'email', label: t('common.email'), placeholder: t('keys.scopeEmailPlaceholder') },
  { value: 'note', label: t('common.note'), placeholder: t('keys.scopeNotePlaceholder') }
])
const searchScope = ref<SearchScope>('all')

// 旧版 Kiro 不读端点覆盖，开启网关会「写成功但请求照旧」，加载时探测一次并给出提示
const capability = ref<KiroCapability | null>(null)
const gatewayUnsupported = computed(() => capability.value?.supportsKeyGateway === false)
async function detectCapability(): Promise<void> {
  const res = await window.api.getKiroCapability()
  if (res.success && res.data) capability.value = res.data
}

const addOpen = ref(false)
const importOpen = ref(false)

const editOpen = ref(false)
const editId = ref('')
const editNote = ref('')
const exportOpen = ref(false)
const detailTarget = ref<KeyEntry | null>(null)
const testTarget = ref<KeyEntry | null>(null)
const batchTestOpen = ref(false)
const batchModelsOpen = ref(false)
const usageTarget = ref<KeyEntry | null>(null)
const gatewayHistoryTarget = ref<KeyEntry | null>(null)
const gatewayHistoryMetric = ref<'requests' | 'credits'>('requests')
const selectedIds = ref<string[]>([])

const filterOpen = ref(false)
/** 筛选条件常驻本页：面板收起后条件仍然生效 */
const filter = ref<KeyFilter>({ subscriptions: [], statuses: [], groupIds: [] })

/** 空条件模板：重置时复用，避免漏掉某个新加的字段 */
function emptyFilter(): KeyFilter {
  return { subscriptions: [], statuses: [], groupIds: filter.value.groupIds }
}

/** 筛选面板里生效的条件数量，显示在筛选按钮的角标上 */
const activeFilterCount = computed(() => {
  const f = filter.value
  return (
    f.subscriptions.length +
    f.statuses.length +
    // 分组筛选另有独立按钮与角标，这里不重复计入
    // != null：输入框清空时给的是 null，按 !== undefined 判断会把它算成一个生效条件
    (f.usageMin != null ? 1 : 0) +
    (f.usageMax != null ? 1 : 0) +
    (f.creditMin != null ? 1 : 0) +
    (f.creditMax != null ? 1 : 0) +
    (f.remainingMin != null ? 1 : 0) +
    (f.remainingMax != null ? 1 : 0) +
    (f.daysRemainingMin != null ? 1 : 0) +
    (f.daysRemainingMax != null ? 1 : 0) +
    // 导入时间是一个区间，两端一起设置 / 清空，只算一项
    (f.createdFrom != null || f.createdTo != null ? 1 : 0)
  )
})

/** 重置只清筛选面板自己的条件，分组筛选有独立按钮与「清除分组筛选」 */
function resetFilter(): void {
  filter.value = emptyFilter()
}

// ============ 分组 ============
const groupOpen = ref(false)
const groupManageOpen = ref(false)
const batchGroupOpen = ref(false)
const batchNoteOpen = ref(false)

/** 打开分组管理弹窗：先收起筛选浮层，免得两层叠在一起 */
function openGroupManage(): void {
  groupOpen.value = false
  groupManageOpen.value = true
}

function toggleGroupFilter(id: string): void {
  const list = filter.value.groupIds
  filter.value.groupIds = list.includes(id) ? list.filter((v) => v !== id) : [...list, id]
}

/**
 * 右键「设置备注 / 设置分组」只作用于那一个 Key，和批量入口共用同一个弹窗。
 * 设置备注沿用卡片上已有的「修改备注」弹窗。
 */
const groupTarget = ref<KeyEntry | null>(null)
const groupPickIds = computed(() => (groupTarget.value ? [groupTarget.value.id] : selectedIds.value))

function closeGroupPicker(): void {
  batchGroupOpen.value = false
  groupTarget.value = null
}

// ============ 回收站 ============
/** 是否正在看回收站：打开时列表、搜索、筛选只作用于回收站里的 Key */
const trashView = ref(false)

// ============ 批量查询 ============
const batchQueryOpen = ref(false)
/**
 * 批量查询的关键字（一行一个，已转小写、去重）；
 * 按 API Key / 绑定邮箱 / 备注模糊匹配，命中任意一个关键字即显示。
 */
const batchQuery = ref<string[]>([])

/** 搜索与批量查询共用的小写文本，各搜索范围对应的字段；取值与缓存见 createScopedSearchText */
const queryTextOf = createScopedSearchText<KeyEntry, SearchScope>({
  all: (entry) => `${entry.key} ${entry.email ?? ''} ${entry.note ?? ''}`,
  key: (entry) => entry.key,
  email: (entry) => entry.email ?? '',
  note: (entry) => entry.note ?? ''
})

/**
 * Key 列表本身。data 是整体替换的，只切换网关开关 / 当前 Key 时 keys 数组不变：
 * 依赖这里而不是 data 的计算属性不会因此重新筛选。
 */
const keyList = computed(() => data.value.keys)
const activeKeyId = computed(() => data.value.activeKeyId)

/** 当前所在这一边（正常列表或回收站）的 Key，顺序与 keys 一致；批量查询、筛选与统计共用 */
const sideKeys = computed(() => {
  return trashView.value ? keyList.value.filter(isTrashed) : store.liveKeys
})

/** 批量查询结果：只在当前所在的一边里查，不受其它筛选影响，「未找到」就是真的不在这里 */
const batchQueryResult = computed(() => {
  if (!batchQuery.value.length) return null
  // 批量查询固定按「Key + 邮箱 + 备注」匹配，不跟搜索框的范围选择走
  return runBatchQuery(sideKeys.value, (entry) => queryTextOf(entry, 'all'), batchQuery.value)
})

const batchQueryHits = computed(() => batchQueryResult.value ?? NO_BATCH_QUERY_HITS)

function applyBatchQuery(values: string[]): void {
  batchQuery.value = values
  batchQueryOpen.value = false
  notifyBatchQueryResult(values.length, batchQueryHits.value)
}

function toggleTrashView(): void {
  trashView.value = !trashView.value
  // 两边条目互不可见，勾选状态跨视图没有意义
  selectedIds.value = []
}

async function moveToTrash(ids: string[], trashed: boolean): Promise<void> {
  const error = await store.setTrashed(ids, trashed)
  if (error) return void message.error(error)
  const moved = new Set(ids)
  selectedIds.value = selectedIds.value.filter((id) => !moved.has(id))
  clearDeletedKeyUi(ids)
  message.success(
    trashed
      ? t('keys.movedToTrash', { count: ids.length })
      : t('keys.movedOutOfTrash', { count: ids.length })
  )
}

// ============ 展示形态 ============
/** 与账号列表同一套三形态，各记一份设置，两边可以不一样 */
const displayMode = computed(() => settingsStore.settings.keyDisplayMode)

function setDisplayMode(mode: AccountDisplayMode): void {
  void settingsStore.update({ keyDisplayMode: mode })
}

/** 分组读写门面，与账号列表共用同一组分组组件 */
const groupApi = keyGroupApi()

/** 批量备注：覆盖式改写所选 Key 的备注，留空即清空 */
const savingNote = ref(false)

async function applyBatchNote(note: string): Promise<void> {
  savingNote.value = true
  try {
    const res = await store.setNoteForKeys(selectedIds.value, note)
    if (res.error) return void message.error(res.error)
    message.success(
      note.trim()
        ? t('keys.batchNoteSet', { count: res.changed ?? 0 })
        : t('keys.batchNoteCleared', { count: res.changed ?? 0 })
    )
    batchNoteOpen.value = false
  } finally {
    savingNote.value = false
  }
}

// 行高只用于估算屏外空间，已挂载的行会根据内容重新测量。
const estimatedHeight = { card: 320, compact: 219, list: 120 } satisfies Record<AccountDisplayMode, number>

/**
 * 一张带报错的卡片比同类卡片高出多少像素 = 报错行本身 + 它上面那道间距。
 * 与下面 .error-line 的样式硬绑定：行高 18 + 上下各 3px padding = 24，
 * 再加 8px 间距（卡片 / 紧凑的 row-gap 与列表的网格行间距都是 8）= 32。
 * 三种形态取值相同，所以用一个常量；改样式要同步改这里。
 */
const ERROR_ROW_EXTRA = 32

function keyItemExtra(entry: KeyEntry): number {
  return keyIssue(entry) ? ERROR_ROW_EXTRA : 0
}

/** 筛选面板的命中计数：按全部 Key 统计，不受当前筛选影响 */
const subscriptionCounts = computed(() => {
  const bySubscription: Record<SubscriptionType, number> = {
    Free: 0,
    Pro: 0,
    Pro_Plus: 0,
    Pro_Max: 0,
    Power: 0,
    Teams: 0,
    Student: 0
  }
  // Only the filter panel needs per-tier totals. The toolbar shows status.
  for (const entry of sideKeys.value) bySubscription[keyTier(entry)]++
  return bySubscription
})
const statusCounts = computed(() => {
  const byStatus: Record<KeyStatus, number> = { normal: 0, error: 0, unchecked: 0 }
  for (const entry of sideKeys.value) byStatus[keyStatusKey(entry)]++
  return byStatus
})
const configOpen = ref(false)
const configKrs = ref(19830)
const configCps = ref(19831)
const savingConfig = ref(false)
/** 网关错误自动续接弹窗；重试策略热更新，网关运行中也能改 */
const retryOpen = ref(false)
const autoRetry = computed(() => settingsStore.settings.gatewayAutoRetryThrottle)
/** 正在换区的 Key */
const regionTarget = ref<KeyEntry | null>(null)
const regionValue = ref(DEFAULT_REGION)
const savingRegion = ref(false)
const syncingAll = ref(false)
const busyActions = ref(new Set<string>())

/**
 * 刷新按钮的加载态。除了本页发起的批量刷新，还要带上 store 的 syncRunning，
 * 这样自动刷新那一轮也能在按钮上反映出来（自动刷新只调 store，不经过本地 ref）。
 */
const syncing = computed(() => syncingAll.value || store.syncRunning)

type RestartPromptReason = 'gateway-enabled' | 'gateway-disabled' | 'key-selected'
interface RestartPrompt {
  reason: RestartPromptReason
  keyId?: string
  needRestart: boolean
}
const restartPrompt = ref<RestartPrompt | null>(null)
const restartingIde = ref(false)

/** 其它本地网关已接管 IDE 时的强制接管提示 */
const conflictPrompt = ref<{ conflict: KeyGatewayConflict; keyId?: string } | null>(null)
const inspectingConflict = ref(false)
const forcingTakeover = ref(false)

/**
 * 开关网关前的确认弹窗。
 * select：网关未开启时点了某张卡片的「使用」，确认后开启网关并用这个 Key；
 * toggle：工具栏的开启 / 关闭网关，开启时用列表最上方的 Key。
 *
 * 写在模板里而不是 Modal.confirm：Modal.confirm 不在 a-config-provider 里，
 * 「设置 → 界面与显示 → 控件尺寸」管不到它的按钮，宽度也是写死的 416。
 */
type GatewayConfirm =
  | { kind: 'select'; entry: KeyEntry }
  | { kind: 'toggle'; enabling: boolean; entry?: KeyEntry }
const gatewayConfirm = ref<GatewayConfirm | null>(null)
const gatewayConfirmBusy = ref(false)
const restartPromptTitle = computed(() => {
  if (restartPrompt.value?.reason === 'gateway-enabled') return t('keys.takeoverEnabledTitle')
  if (restartPrompt.value?.reason === 'gateway-disabled') return t('keys.takeoverDisabledTitle')
  return t('keys.keySwitchedTitle')
})
const restartPromptKeyLabel = computed(() => {
  const keyId = restartPrompt.value?.keyId
  if (!keyId) return undefined
  const entry = data.value.keys.find((item) => item.id === keyId)
  return entry ? keyConfirmationLabel(entry) : undefined
})
const restartPromptMessage = computed(() => {
  const prompt = restartPrompt.value
  if (!prompt) return ''
  const keyLabel = restartPromptKeyLabel.value
  if (prompt.reason === 'key-selected') {
    return t('keys.switchedTo', { name: keyLabel || t('keys.newApiKey') })
  }
  if (prompt.reason === 'gateway-disabled') {
    return prompt.needRestart
      ? t('keys.gatewayDisabledNeedRestart')
      : t('keys.gatewayDisabledRestored')
  }
  const enabledText = keyLabel
    ? t('keys.gatewayEnabledWithKey', { name: keyLabel })
    : t('keys.gatewayEnabled')
  return prompt.needRestart
    ? t('keys.enabledNeedRestart', { text: enabledText })
    : t('keys.enabledMayRestart', { text: enabledText })
})

/** API Key 没有会过期的 Token，排序项里不列 Token 有效期 */
const sortFields = SORT_FIELDS.filter((item) => item.field !== 'token')
const sortKey = persistentSortKey('kal:keys-sort', sortFields)

/** Key 在积分变化日志里的 id 带 key: 前缀，与账号区分 */
const usageSubjectId = (entry: KeyEntry): string => `key:${entry.id}`

/*
 * 最近积分用量：选择近期用量排序时向主进程批量取。
 * Key 数据整表替换即表示有同步结果写回（用量可能变了），据此重取。
 */
const recentUsage = useRecentUsage({
  sortKey,
  subjectIds: () => data.value.keys.map(usageSubjectId),
  version: () => data.value.keys
})

/**
 * 筛选结果（保持 keys 的原始顺序，未排序）。
 * 与排序拆开：只改排序方式、近期用量刷新、切换当前 Key 时只需重排，不必重新筛选。
 */
const matchedKeys = computed(() => {
  const needle = search.value.trim().toLowerCase()
  if (!needle && !activeFilterCount.value && !filter.value.groupIds.length && !batchQuery.value.length) {
    return sideKeys.value
  }
  const {
    subscriptions,
    statuses,
    groupIds,
    usageMin,
    usageMax,
    creditMin,
    creditMax,
    remainingMin,
    remainingMax,
    daysRemainingMin,
    daysRemainingMax,
    createdFrom,
    createdTo
  } = filter.value
  const statusSet = selectionSet(statuses)
  const subscriptionSet = selectionSet(subscriptions)
  const groupSet = selectionSet(groupIds)
  const usageRanged = usageMin != null || usageMax != null
  const creditRanged = creditMin != null || creditMax != null
  const remainingRanged = remainingMin != null || remainingMax != null
  const daysRemainingRanged = daysRemainingMin != null || daysRemainingMax != null
  const createdRanged = createdFrom != null || createdTo != null
  // 分组表先取出来，判断时不必每次都经过 store 的 getter；只在按分组筛选时才需要它
  const groupLookup = groupSet ? store.groupMap : null
  const groupExists = (id: string): boolean => !!groupLookup?.has(id)
  const queryMatched = batchQueryResult.value?.matched ?? null
  const scope = searchScope.value
  // 回收站与正常列表互不可见：搜索与筛选都只作用于当前所在的那一边（sideKeys）
  return filterList(sideKeys.value, (entry) => {
    // 批量查询：命中任意一个关键字（Key / 邮箱 / 备注模糊匹配）
    if (queryMatched && !queryMatched.has(entry.id)) return false
    // 搜索：智能搜索走 Key + 邮箱 + 备注，选了具体字段就只搜那一个
    if (needle && !queryTextOf(entry, scope).includes(needle)) return false
    // 多分组：命中所选任一分组即可；分组都已被删除的 Key 视为未分组
    if (groupSet && !matchesGroupFilter(entry, groupSet, groupExists)) return false
    if (subscriptionSet && !subscriptionSet.has(keyTier(entry))) return false
    if (statusSet && !statusSet.has(keyStatusKey(entry))) return false
    // 范围条件（含两端、未设置的一端不限、天数缺值的处理）见 utils/listFilter
    if (usageRanged && !inRange(usageRatio(entry), usageMin, usageMax)) return false
    // 积分：按总积分（额度上限）过滤
    if (creditRanged && !inRange(entry.totalCredits || 0, creditMin, creditMax)) return false
    // 剩余积分：总积分 − 已用积分，超额使用时按 0 算
    if (remainingRanged) {
      const remaining = Math.max(0, (entry.totalCredits || 0) - (entry.usedCredits || 0))
      if (!inRange(remaining, remainingMin, remainingMax)) return false
    }
    if (daysRemainingRanged && !daysInRange(keyDaysRemaining(entry), daysRemainingMin, daysRemainingMax)) return false
    // 导入时间：界面给过来的是精确到秒的时刻
    if (createdRanged && !inRange(entry.createdAt, createdFrom, createdTo)) return false
    return true
  })
})

function keySortValue(entry: KeyEntry, field: SortField): number | string | undefined {
  if (field === 'email') return entry.email
  // 没有积分变化记录的 Key 算缺值，有记录但这段时间没消耗的是 0
  if (RECENT_SORT_FIELDS.includes(field)) return recentUsage.valueOf(usageSubjectId(entry), field)
  if (field === 'reset') return keyDaysRemaining(entry)
  // 没查到过额度的 Key 三项积分都算缺值
  const total = entry.totalCredits
  if (!total) return undefined
  if (field === 'usage') return usageRatio(entry)
  if (field === 'usedCredits') return entry.usedCredits || 0
  if (field === 'remainingCredits') return total - (entry.usedCredits || 0)
  return undefined
}

/** 界面上的卡片顺序：活跃的 Key 置顶，其余按所选排序 */
const filteredKeys = computed(() => {
  const activeId = activeKeyId.value
  return sortList(
    matchedKeys.value,
    sortKey.value,
    keySortValue,
    entry => entry.createdAt,
    entry => Number(entry.id === activeId)
  )
})

/**
 * 开启网关时默认使用的 Key：取界面上第一张卡片，保证弹窗里念的 Key 与用户看到的一致。
 * data.keys 是插入顺序（最早添加在前），与卡片的「活跃优先 + 排序 + 搜索」结果不同，
 * 直接用 keys[0] 会选中一个界面上根本不在首位的 Key。
 * 搜索把列表过滤空时回退到原始首个，避免明明有 Key 却提示先添加。
 */
const firstListedKey = computed<KeyEntry | undefined>(
  () => filteredKeys.value[0] ?? data.value.keys[0]
)

/** 虚拟网格使用稳定 ID 复用可见卡片，筛选和排序时不会错位。 */
function keyItemKey(entry: KeyEntry): string {
  return entry.id
}

/**
 * 勾选：全选 / 半选状态、单击与 Shift 范围勾选、Ctrl / Cmd + A 勾选当前筛选结果（见 useListSelection）。
 * batchScopeSuffix 是批量操作按钮的范围后缀：有勾选时把实际会处理的条数（全部勾选数）带到按钮上。
 */
const {
  selectedSet,
  allVisibleSelected,
  someVisibleSelected,
  batchScopeSuffix,
  toggleSelect,
  toggleSelectVisible
} = useListSelection<KeyEntry>({
  selectedIds,
  items: () => filteredKeys.value
})
/**
 * 批量操作（刷新、测活）的共同目标：有勾选就处理全部勾选项，否则处理当前列表全部。
 *
 * 勾选项包括被当前筛选挡住、看不见的那些——与「批量操作（N个）」「删除（N个）」口径一致，
 * 否则会出现「显示勾选了 1 个，点刷新却说没有可刷新的」。
 * 顺序按界面卡片，看不见的排在后面；只取当前所在的一边（正常列表 / 回收站）。
 */
const batchTargets = computed(() => {
  if (!selectedIds.value.length) return filteredKeys.value
  const visible = filteredKeys.value.filter((entry) => selectedSet.value.has(entry.id))
  const shown = new Set(visible.map((entry) => entry.id))
  const hidden = data.value.keys.filter(
    (entry) =>
      selectedSet.value.has(entry.id) && !shown.has(entry.id) && isTrashed(entry) === trashView.value
  )
  return [...visible, ...hidden]
})
// 复用筛选面板那一次遍历的结果，口径与状态 chip 完全一致
const normalCount = computed(() => statusCounts.value.normal)
const errorCount = computed(() => statusCounts.value.error)

/**
 * API Key 是否遮蔽只由全局「隐私打码」决定，本页所有展示位置一律走这里。
 * 接管面板、删除确认等处不要另写无条件打码的实现，否则关掉开关也看不到完整 Key。
 */
function displayKey(key: string): string {
  return maskedKey(key, maskKey('apiKey'))
}


/** 备注同样跟随隐私打码：里面常写着用途、渠道等不比邮箱次要的信息 */
function displayNote(note?: string): string {
  return maskedNote(note, maskKey('note'))
}

const usageSubject = computed(() => {
  const entry = usageTarget.value
  if (!entry) return null
  return {
    id: `key:${entry.id}`,
    label: displayKey(entry.key),
    percentUsed: usageRatio(entry),
    noun: 'API Key'
  }
})

/** 打开网关调用历史弹窗，metric 决定默认展示哪条曲线 */
function openGatewayHistory(entry: KeyEntry, metric: 'requests' | 'credits'): void {
  gatewayHistoryMetric.value = metric
  gatewayHistoryTarget.value = entry
}

type BusyAction = 'select' | 'sync'

function actionBusy(id: string, action: BusyAction): boolean {
  return busyActions.value.has(`${id}:${action}`)
}

function setBusy(id: string, action: BusyAction, busy: boolean): void {
  const next = new Set(busyActions.value)
  const key = `${id}:${action}`
  busy ? next.add(key) : next.delete(key)
  busyActions.value = next
}

function openEdit(entry: KeyEntry): void {
  detailTarget.value = null
  editId.value = entry.id
  editNote.value = entry.note || ''
  editOpen.value = true
}

async function submitEdit(): Promise<void> {
  const error = await store.update(editId.value, editNote.value)
  if (error) return void message.error(error)
  editOpen.value = false
  message.success(t('keys.noteSaved'))
}

function clearDeletedKeyUi(ids: string[]): void {
  const deleted = new Set(ids)
  if (detailTarget.value && deleted.has(detailTarget.value.id)) detailTarget.value = null
  if (testTarget.value && deleted.has(testTarget.value.id)) testTarget.value = null
  if (usageTarget.value && deleted.has(usageTarget.value.id)) usageTarget.value = null
  if (gatewayHistoryTarget.value && deleted.has(gatewayHistoryTarget.value.id)) {
    gatewayHistoryTarget.value = null
  }
  if (regionTarget.value && deleted.has(regionTarget.value.id)) regionTarget.value = null
  if (modelsTarget.value && deleted.has(modelsTarget.value.id)) modelsTarget.value = null
  if (editOpen.value && deleted.has(editId.value)) editOpen.value = false
  if (restartPrompt.value?.keyId && deleted.has(restartPrompt.value.keyId)) {
    restartPrompt.value = null
  }
  if (conflictPrompt.value?.keyId && deleted.has(conflictPrompt.value.keyId)) {
    conflictPrompt.value = null
  }
  const confirmEntry = gatewayConfirm.value?.entry
  if (confirmEntry && deleted.has(confirmEntry.id)) gatewayConfirm.value = null
  busyActions.value = new Set(
    [...busyActions.value].filter((key) => !deleted.has(key.slice(0, key.lastIndexOf(':'))))
  )
}

function remove(entry: KeyEntry): void {
  const doRemove = async (): Promise<void> => {
    const error = await store.remove(entry.id)
    if (error) return void message.error(error)
    selectedIds.value = selectedIds.value.filter((id) => id !== entry.id)
    clearDeletedKeyUi([entry.id])
    message.success(t('keys.deleted'))
  }
  if (!settingsStore.settings.confirmBeforeDeleteApiKey) {
    void doRemove()
    return
  }
  const label = displayNote(entry.note) || displayKey(entry.key)
  // 正常列表里多一个「放入回收站」；已在回收站里的再删就是彻底删除
  confirmDelete({
    title: trashView.value ? t('keys.deletePermanentTitle') : t('keys.deleteTitle'),
    content: trashView.value
      ? t('keys.deletePermanentContent', { name: label })
      : t('keys.deleteContent', { name: label }),
    onOk: doRemove,
    onTrash: trashView.value ? undefined : () => moveToTrash([entry.id], true)
  })
}

function keyConfirmationLabel(entry: KeyEntry): string {
  const key = displayKey(entry.key)
  const note = displayNote(entry.note)
  return note ? t('keys.keyWithNote', { note, key }) : key
}

async function applySelection(entry: KeyEntry): Promise<void> {
  if (actionBusy(entry.id, 'select')) return
  setBusy(entry.id, 'select', true)
  try {
    const error = await store.select(entry.id)
    if (error) return void message.error(error)
    restartPrompt.value = {
      reason: 'key-selected',
      keyId: entry.id,
      needRestart: false
    }
  } finally {
    setBusy(entry.id, 'select', false)
  }
}

/**
 * 开启网关前先探测是否已被其它本地网关接管。
 * 返回 true 表示已弹出强制接管弹窗，调用方不要再走常规确认。
 */
async function guardConflict(keyId?: string): Promise<boolean> {
  inspectingConflict.value = true
  try {
    const result = await store.inspectConflict()
    if (result.conflict) {
      conflictPrompt.value = { conflict: result.conflict, keyId }
      return true
    }
    // 探测本身失败不阻断开启：真正冲突时主进程仍会拒绝，并在下方引导强制接管
    if (result.error) message.warning(result.error)
    return false
  } finally {
    inspectingConflict.value = false
  }
}

/**
 * 开启失败时的兜底：竞态下别的网关抢先接管，仍给出强制接管入口。
 * 不按报错文案判断（主进程的报错随界面语言翻译），直接重新探测一次冲突，探到才弹强制接管。
 */
async function handleEnableError(error: string, keyId?: string): Promise<boolean> {
  if (await guardConflict(keyId)) return true
  message.error(t('keys.enableGatewayFailed', { error }))
  return false
}

async function enableGatewayAndSelect(entry: KeyEntry): Promise<void> {
  if (actionBusy(entry.id, 'select')) return
  setBusy(entry.id, 'select', true)
  try {
    const error = await store.setEnabled(true, entry.id)
    if (error) {
      if (await handleEnableError(error, entry.id)) return
      throw new Error(error)
    }

    restartPrompt.value = {
      reason: 'gateway-enabled',
      keyId: entry.id,
      needRestart: status.value?.needRestart ?? true
    }
  } finally {
    setBusy(entry.id, 'select', false)
  }
}

async function confirmEnableGatewayAndSelect(entry: KeyEntry): Promise<void> {
  if (await guardConflict(entry.id)) return
  gatewayConfirm.value = { kind: 'select', entry }
}

const gatewayConfirmTitle = computed(() => {
  const prompt = gatewayConfirm.value
  if (prompt?.kind === 'select') return t('keys.gatewayNotEnabledTitle')
  return prompt?.enabling ? t('keys.enableGatewayTitle') : t('keys.disableGatewayTitle')
})

const gatewayConfirmContent = computed(() => {
  const prompt = gatewayConfirm.value
  if (!prompt) return ''
  if (prompt.kind === 'select') {
    return t('keys.confirmSelectContent', { name: keyConfirmationLabel(prompt.entry) })
  }
  return prompt.enabling
    ? t('keys.confirmEnableContent', {
        name: prompt.entry ? keyConfirmationLabel(prompt.entry) : ''
      })
    : t('keys.confirmDisableContent')
})

const gatewayConfirmOkText = computed(() => {
  const prompt = gatewayConfirm.value
  if (prompt?.kind === 'select') return t('keys.enableAndUseKey')
  return prompt?.enabling ? t('keys.enableGateway') : t('keys.disableGateway')
})

/** 关闭网关用红色确认按钮，开启用主色 */
const gatewayConfirmDanger = computed(
  () => gatewayConfirm.value?.kind === 'toggle' && !gatewayConfirm.value.enabling
)

/** 执行中不让关：请求已经发出去，关掉弹窗也撤不回 */
function closeGatewayConfirm(): void {
  if (!gatewayConfirmBusy.value) gatewayConfirm.value = null
}

/**
 * 确认后执行，完成即关掉弹窗。
 * enableGatewayAndSelect 失败且没转去强制接管时会抛错，此时保持弹窗打开（与原先 Modal.confirm 的行为一致），
 * 失败原因 handleEnableError 已经提示过，这里不再重复。
 */
async function submitGatewayConfirm(): Promise<void> {
  const prompt = gatewayConfirm.value
  if (!prompt || gatewayConfirmBusy.value) return
  gatewayConfirmBusy.value = true
  try {
    if (prompt.kind === 'select') await enableGatewayAndSelect(prompt.entry)
    else await toggleGateway(prompt.enabling, prompt.entry)
    gatewayConfirm.value = null
  } catch {
    /* 见上方注释 */
  } finally {
    gatewayConfirmBusy.value = false
  }
}

/** 结束占用旧端点的其它本地网关，并把端点强制改写到本应用 */
async function forceTakeover(): Promise<void> {
  const prompt = conflictPrompt.value
  if (!prompt || forcingTakeover.value) return
  forcingTakeover.value = true
  try {
    const error = await store.setEnabled(true, prompt.keyId, true)
    if (error) return void message.error(t('keys.forceTakeoverFailed', { error }))
    conflictPrompt.value = null
    message.success(t('keys.forceTakeoverDone'))
    restartPrompt.value = {
      reason: 'gateway-enabled',
      keyId: prompt.keyId ?? data.value.activeKeyId ?? undefined,
      needRestart: status.value?.needRestart ?? true
    }
  } finally {
    forcingTakeover.value = false
  }
}

function select(entry: KeyEntry): void {
  if (entry.id === data.value.activeKeyId || actionBusy(entry.id, 'select')) return
  if (gatewayUnsupported.value) {
    showUnsupportedModal()
    return
  }
  if (!data.value.enabled) {
    void confirmEnableGatewayAndSelect(entry)
    return
  }
  confirmUseApiKey(keyConfirmationLabel(entry), () => applySelection(entry))
}

async function sync(entry: KeyEntry): Promise<void> {
  setBusy(entry.id, 'sync', true)
  try {
    const error = await store.sync(entry.id)
    if (error) return void message.error(error)
    message.success(t('keys.syncDone'))
  } finally {
    setBusy(entry.id, 'sync', false)
  }
}

async function syncAll(): Promise<void> {
  // 与批量测活共用目标口径：勾选项同样只取界面上可见的那些
  const scope = batchTargets.value
  const isFullRun = !selectedIds.value.length

  // 全量刷新时跳过确定性失败的 Key（凭证被拒、403、封禁），省下必然白跑的请求；
  // 开了「用完不再刷新」时，额度已用完、还没到重置时间的 Key 也跳过。
  // 勾选场景不跳过：用户已经明确指定了目标。单个卡片的刷新按钮同样不受影响。
  const skipExhausted = settingsStore.settings.skipExhaustedKeyUsage
  const now = Date.now()
  let invalid = 0
  let exhausted = 0
  const targets = isFullRun
    ? scope.filter((entry) => {
        const reason = keyUsageSkipReason(entry, skipExhausted, now)
        if (reason === 'invalid') invalid++
        else if (reason === 'exhausted') exhausted++
        return !reason
      })
    : scope
  const skipped = invalid + exhausted
  if (!targets.length) {
    const parts = [
      invalid ? t('keys.skipInvalidCount', { count: invalid }) : '',
      exhausted ? t('keys.skipExhaustedCount', { count: exhausted }) : ''
    ].filter(Boolean)
    return void message.info(
      parts.length
        ? t('keys.allSkipped', { reasons: parts.join(t('keys.clauseSeparator')) })
        : t('keys.nothingToRefresh')
    )
  }

  syncingAll.value = true
  try {
    const result = await store.syncMany(targets.map((entry) => entry.id))
    if (result.error) return void message.error(result.error)
    // 只有刷了当前列表全部才算「刷了全量」，据此把自动刷新整轮往后顺延；被终止的不算
    if (isFullRun && !result.aborted) store.scheduleUsageRefresh()
    const skippedText = skipped ? t('keys.refreshSkippedSuffix', { count: skipped }) : ''
    const counts = { success: result.success, failed: result.failed, skipped: skippedText }
    const text = result.aborted ? t('keys.refreshAborted', counts) : t('keys.refreshDone', counts)
    if (result.failed) message.warning(text)
    else if (result.aborted) message.info(text)
    else message.success(text)
  } finally {
    syncingAll.value = false
  }
}

function test(entry: KeyEntry): void {
  testTarget.value = entry
}

// ============ 右键菜单 ============

/**
 * 生成 API Key / 获取订阅链接要用账号的登录凭证，API Key 本身没有，
 * 所以 Key 卡片的右键菜单没有这两项。
 */
const normalMenu = computed<ContextMenuItem[]>(() => [
  { key: 'note', label: t('keys.menuSetNote'), icon: EditOutlined },
  { key: 'group', label: t('keys.menuSetGroup'), icon: AppstoreOutlined },
  { key: 'models', label: t('keys.menuListModels'), icon: BranchesOutlined },
  { key: 'trash', label: t('keys.menuTrash'), icon: RestOutlined, divided: true },
  { key: 'remove', label: t('keys.menuRemove'), icon: DeleteOutlined, danger: true }
])

/** 只作用于单个条目的菜单项：多选时也只查右键的那一个，文案不带数量 */
const SINGLE_ONLY = new Set(['models'])

/** 「查询可用模型」弹窗对应的 Key；按 id 在主进程取，明文不经渲染进程传 */
const modelsTarget = ref<KeyEntry | null>(null)

async function loadKeyModels(): Promise<KiroModelInfo[]> {
  const target = modelsTarget.value
  if (!target) return []
  const res = await window.api.listKeyModelDetails(target.id)
  if (!res.success) throw new Error(res.error || t('keys.listModelsQueryFailed'))
  return res.data ?? []
}

const trashMenu = computed<ContextMenuItem[]>(() => [
  { key: 'restore', label: t('keys.menuRestore'), icon: RollbackOutlined },
  { key: 'remove', label: t('keys.menuRemovePermanent'), icon: DeleteOutlined, danger: true, divided: true }
])

/** 整页只有一个右键菜单实例；作用目标与高亮规则见 useCardContextMenu */
const contextMenu = useCardContextMenu<KeyEntry>({ selectedIds })
const menuTargetIds = contextMenu.targetIds
const contextIds = contextMenu.highlight

/** 卡片上「打开某个弹窗」类事件的稳定处理器：模板里写内联赋值会让每张可见卡片每次都重新渲染 */
const cardHandlers = {
  detail: (entry: KeyEntry) => (detailTarget.value = entry),
  usage: (entry: KeyEntry) => (usageTarget.value = entry),
  cli: (entry: KeyEntry) => (cliTarget.value = entry)
}

/** 作用于多项时，菜单文案带上数量 */
const contextMenuItems = computed<ContextMenuItem[]>(() => {
  const base = trashView.value ? trashMenu.value : normalMenu.value
  const count = menuTargetIds.value.length
  if (count <= 1) return base
  return base.map((item) => {
    if (SINGLE_ONLY.has(item.key)) return item
    return {
      ...item,
      label:
        item.key === 'remove'
          ? trashView.value
            ? t('keys.menuRemoveSelectedPermanent', { count })
            : t('keys.menuRemoveSelected', { count })
          : t('keys.menuWithCount', { label: item.label, count })
    }
  })
})

function onContextMenu(key: string): void {
  const entry = contextMenu.target.value
  if (!entry) return
  const ids = menuTargetIds.value.length ? menuTargetIds.value : [entry.id]
  // 多项时勾选集合就是这批目标（见 useCardContextMenu），直接复用各个批量入口
  const multi = ids.length > 1
  if (key === 'note') multi ? (batchNoteOpen.value = true) : openEdit(entry)
  else if (key === 'group') multi ? (batchGroupOpen.value = true) : (groupTarget.value = entry)
  else if (key === 'models') modelsTarget.value = entry
  else if (key === 'trash') void moveToTrash([...ids], true)
  else if (key === 'restore') void moveToTrash([...ids], false)
  else if (key === 'remove') multi ? removeSelected() : remove(entry)
}

function removeSelected(): void {
  const ids = [...selectedIds.value]
  if (!ids.length) return void message.info(t('keys.selectKeyFirst'))
  const execute = async (): Promise<void> => {
    const { deletedIds, error } = await store.removeMany(ids)
    if (error) return void message.error(error)
    const failed = ids.length - deletedIds.length
    const remaining = new Set<string>()
    for (const entry of data.value.keys) remaining.add(entry.id)
    selectedIds.value = selectedIds.value.filter((id) => remaining.has(id))
    clearDeletedKeyUi(deletedIds)
    const text = t('keys.deletedCount', {
      count: deletedIds.length,
      failed: failed ? t('keys.deletedFailedSuffix', { count: failed }) : ''
    })
    failed ? message.warning(text) : message.success(text)
  }
  if (!settingsStore.settings.confirmBeforeDeleteApiKey) return void execute()
  confirmDelete({
    title: trashView.value
      ? t('keys.deleteManyPermanentTitle', { count: ids.length })
      : t('keys.deleteManyTitle', { count: ids.length }),
    content: trashView.value
      ? t('keys.deleteManyPermanentContent')
      : t('keys.deleteManyContent'),
    onOk: execute,
    onTrash: trashView.value ? undefined : () => moveToTrash(ids, true)
  })
}

/** 「连接 Kiro CLI」弹窗对应的 Key */
const cliTarget = ref<KeyEntry | null>(null)

function copy(entry: KeyEntry): void {
  window.api.writeClipboard(entry.key)
  message.success(t('keys.fullKeyCopied'))
}

function exportKeys(): void {
  exportOpen.value = true
}

/** target 由确认弹窗传入，确保最终启用的就是弹窗里确认过的那个 Key */
async function toggleGateway(checked: boolean, target?: KeyEntry): Promise<void> {
  const targetKey = checked ? target ?? firstListedKey.value : undefined
  if (checked && !targetKey) {
    message.warning(t('keys.addKeyFirst'))
    return
  }
  const error = await store.setEnabled(checked, targetKey?.id)
  if (error) {
    if (checked) await handleEnableError(error, targetKey?.id)
    else message.error(error)
    return
  }
  if (checked) {
    restartPrompt.value = {
      reason: 'gateway-enabled',
      keyId: targetKey?.id,
      needRestart: status.value?.needRestart ?? true
    }
  } else {
    restartPrompt.value = {
      reason: 'gateway-disabled',
      needRestart: status.value?.needRestart ?? true
    }
  }
}

/** 版本不支持弹窗：切换 Key 和开启网关共用 */
function showUnsupportedModal(): void {
  const ver = capability.value?.version
  Modal.warning({
    title: t('keys.unsupportedTitle'),
    content: h('div', [
      h('p', t('keys.unsupportedDetected', { version: ver || t('keys.unknownVersion') })),
      h('p', t('keys.unsupportedUpgrade')),
      h(
        'a',
        {
          href: 'https://kiro.dev/downloads/',
          target: '_blank',
          rel: 'noopener noreferrer',
          style: 'display:inline-block;margin-top:8px'
        },
        t('keys.goDownloadOfficial')
      )
    ]),
    okText: t('keys.gotIt')
  })
}

async function confirmToggleGateway(): Promise<void> {
  const enabling = !data.value.enabled
  const firstKey = firstListedKey.value
  if (enabling && gatewayUnsupported.value) {
    showUnsupportedModal()
    return
  }
  if (enabling && !firstKey) {
    message.warning(t('keys.addKeyFirst'))
    return
  }
  if (enabling && (await guardConflict(firstKey?.id))) return
  gatewayConfirm.value = { kind: 'toggle', enabling, entry: firstKey }
}

function openConfig(): void {
  configKrs.value = data.value.ports.krs
  configCps.value = data.value.ports.cps
  configOpen.value = true
}

async function saveConfig(): Promise<void> {
  savingConfig.value = true
  try {
    const error = await store.configure(configKrs.value, configCps.value)
    if (error) return void message.error(error)
    configOpen.value = false
    message.success(t('keys.configSaved'))
  } finally {
    savingConfig.value = false
  }
}

// ============ 单个 Key 换区 ============

function openRegion(entry: KeyEntry): void {
  regionTarget.value = entry
  regionValue.value = entry.region
}

async function submitRegion(): Promise<void> {
  const target = regionTarget.value
  if (!target) return
  const next = regionValue.value.trim()
  if (!next) return void message.warning(t('keys.regionRequired'))
  if (next === target.region) {
    regionTarget.value = null
    return
  }
  savingRegion.value = true
  try {
    const error = await store.setRegion(target.id, next)
    if (error) return void message.error(error)
    regionTarget.value = null
    message.success(t('keys.regionChanged', { region: next }))
  } finally {
    savingRegion.value = false
  }
}

async function restartIde(): Promise<boolean> {
  restartingIde.value = true
  try {
    const result = await window.api.restartKiroIde()
    if (!result.success || !result.data) {
      message.error(result.error || t('keys.restartIdeFailed'))
      return false
    }
    if (!result.data.started) {
      message.warning(result.data.message)
      return false
    }
    message.success(result.data.message)
    if (status.value) status.value = { ...status.value, needRestart: false }
    return true
  } catch (cause) {
    message.error(cause instanceof Error ? cause.message : t('keys.restartIdeFailed'))
    return false
  } finally {
    restartingIde.value = false
  }
}

async function confirmRestart(): Promise<void> {
  if (await restartIde()) restartPrompt.value = null
}

onMounted(() => {
  // Key 数据由 App 统一加载，避免进入本页时重复 IPC 和整表替换。
  void detectCapability()
})

store.watchCardStats()
</script>

<template>
  <div class="keys-page">
    <div class="gateway-card ant-card" :class="[listTheme, 'ant-card-' + settingsStore.settings.componentSize]">
      <div class="ant-card-body">
        <div class="gateway-row">
          <div class="gateway-main">
            <div class="gateway-title">
              <span v-once v-card-icon="KeyOutlined" />
              <strong>{{ $t('keys.takeoverTitle') }}</strong>
              <span
                class="ant-tag"
                :class="[listTheme, status?.ideTakenOver ? 'ant-tag-success' : data.enabled ? 'ant-tag-warning' : 'ant-tag-default']"
              >
                {{
                  status?.ideTakenOver
                    ? $t('keys.statusRunning')
                    : data.enabled
                      ? $t('keys.statusStarting')
                      : $t('keys.statusOff')
                }}
              </span>
              <a-tooltip v-if="status?.endpointsHijacked" :title="$t('keys.endpointsHijackedTip')">
                <a-tag color="warning">{{ $t('keys.endpointsHijacked') }}</a-tag>
              </a-tooltip>
            </div>
            <div class="gateway-desc">
              {{
                $t('keys.currentKey', {
                  name:
                    displayNote(activeKey?.note) ||
                    (activeKey ? displayKey(activeKey.key) : $t('keys.noKeySelected'))
                })
              }}
              · {{ activeKey?.region || status?.region || DEFAULT_REGION }}
              · KRS {{ data.ports.krs }} / CPS {{ data.ports.cps }}
            </div>
            <div class="gateway-hint">
              {{ $t('keys.gatewayHint') }}
            </div>
          </div>
          <a-button
            :type="data.enabled ? 'primary' : 'default'"
            :danger="data.enabled"
            :loading="loading || inspectingConflict"
            @click="confirmToggleGateway"
          >
            <template #icon><PoweroffOutlined /></template>
            {{ data.enabled ? $t('keys.disableGateway') : $t('keys.enableGateway') }}
          </a-button>
          <a-tooltip :title="data.enabled ? $t('keys.configLocked') : $t('keys.gatewayPorts')">
            <a-button :disabled="data.enabled || loading" :aria-label="$t('keys.gatewayPorts')" @click="openConfig">
              <template #icon><SettingOutlined /></template>
            </a-button>
          </a-tooltip>
          <!-- 按钮贴着卡片右缘：提示框右对齐、向左展开，下箭头对准按钮中心，不被窗口边缘挤歪 -->
          <a-badge :dot="autoRetry" color="green" :offset="[-4, 4]" :class="retryClass" v-bind="retryEvents">
            <ListAction :aria-label="$t('keys.autoRetry')" @click="retryOpen = true">
              <template #icon><RetweetOutlined /></template>
            </ListAction>
          </a-badge>
          <a-tooltip
            v-if="retryTip"
            :title="autoRetry ? $t('keys.autoRetryOn') : $t('keys.autoRetryOff')"
            placement="topRight"
            arrow-point-at-center
          >
            <RetryAnchor />
          </a-tooltip>
        </div>

        <a-alert
          v-if="gatewayUnsupported"
          class="gateway-unsupported"
          type="warning"
          show-icon
          :message="$t('keys.unsupportedTitle')"
        >
          <template #description>
            <span>
              {{
                $t('keys.unsupportedDesc', {
                  version: capability?.version || $t('keys.unknownVersion')
                })
              }}
            </span>
            <a
              href="https://kiro.dev/downloads/"
              target="_blank"
              rel="noopener noreferrer"
              style="margin-left: 8px"
            >{{ $t('keys.goDownload') }}</a>
          </template>
        </a-alert>
      </div>
    </div>

    <div class="keys-header">
      <div class="toolbar">
        <BatchQueryButton
          :count="batchQuery.length"
          :label="$t('keys.batchQuery')"
          @click="batchQueryOpen = true"
        />
        <SearchScopeInput
          v-model:value="search"
          v-model:scope="searchScope"
          :options="searchScopes"
        />
        <BatchQueryTag
          v-if="batchQuery.length"
          :total="batchQuery.length"
          :hits="batchQueryHits.hits"
          :missing="batchQueryHits.missing"
          @edit="batchQueryOpen = true"
          @clear="batchQuery = []"
        />
        <span class="toolbar-spacer" />
        <ListAction type="primary" @click="addOpen = true">
          <template #icon><PlusOutlined /></template>{{ $t('keys.addApiKey') }}
        </ListAction>
        <ListAction @click="importOpen = true"><template #icon><DownloadOutlined /></template>{{ $t('common.import') }}</ListAction>
        <ListAction :disabled="!data.keys.length" @click="exportKeys">
          <template #icon><UploadOutlined /></template>{{ $t('common.export') }}
        </ListAction>
      </div>

      <div class="meta-bar">
        <span class="count-text">{{ $t('keys.totalCount', { count: filteredKeys.length }) }}</span>
        <span v-if="normalCount" class="ant-tag ant-tag-green ant-tag-borderless" :class="listTheme">{{ $t('keys.normalCount', { count: normalCount }) }}</span>
        <span v-if="errorCount" class="ant-tag ant-tag-red ant-tag-borderless" :class="listTheme">{{ $t('keys.errorCount', { count: errorCount }) }}</span>
        <a-tag v-if="activeFilterCount" color="purple" closable @close="resetFilter">
          {{ $t('keys.filteringCount', { count: activeFilterCount }) }}
        </a-tag>
        <span class="toolbar-spacer" />

        <ListPanelButton
          v-model:open="filterOpen"
          :size="toolbarSize"
          :count="activeFilterCount"
          :label="$t('keys.filter')"
          :title="$t('keys.filterTitle')"
        >
          <template #icon><FilterOutlined /></template>
          <ApiKeyFilterPanel
            :filter="filter"
            :by-subscription="subscriptionCounts"
            :by-status="statusCounts"
            :matched="filteredKeys.length"
            @reset="resetFilter"
          />
        </ListPanelButton>

        <!-- 分组：管理入口 + 按分组筛选，与账号列表同一套交互 -->
        <ListPanelButton
          v-model:open="groupOpen"
          :size="toolbarSize"
          :count="filter.groupIds.length"
          :label="$t('keys.group')"
        >
          <template #icon><AppstoreOutlined /></template>
          <GroupPanel
            :api="groupApi"
            :selected="filter.groupIds"
            :matched="filteredKeys.length"
            entity="Key"
            @toggle="toggleGroupFilter"
            @clear="filter.groupIds = []"
            @manage="openGroupManage"
          />
        </ListPanelButton>

        <SortMenu v-model="sortKey" :fields="sortFields" :size="toolbarSize" />
        <div role="separator" class="ant-divider ant-divider-vertical" :class="listTheme" style="margin: 0 2px" />
        <a-button :size="toolbarSize" :loading="syncing" @click="syncAll">
          <template #icon><SyncOutlined /></template>
          {{
            syncing
              ? selectedIds.length
                ? $t('keys.refreshingCount', { count: selectedIds.length })
                : $t('keys.refreshing')
              : $t('keys.refreshUsage', { suffix: batchScopeSuffix })
          }}
        </a-button>
        <PrivacyToggleButton :size="toolbarSize" scope="key" />

        <!-- 展示形态：卡片 / 紧凑 / 列表，选择会持久化 -->
        <DisplayModeSelect :value="displayMode" :size="toolbarSize" @change="setDisplayMode" />
        <!-- 回收站为空时不显示；正在看回收站时保留，否则清空后就没有返回入口了 -->
        <TrashToggle
          v-if="store.trashedCount || trashView"
          :active="trashView"
          :count="store.trashedCount"
          :size="toolbarSize"
          @toggle="toggleTrashView"
        />

        <!-- 回收站里只有「移出回收站 / 彻底删除」两种批量动作 -->
        <a-button
          v-if="trashView && selectedIds.length"
          :size="toolbarSize"
          @click="moveToTrash([...selectedIds], false)"
        >
          <template #icon><RollbackOutlined /></template>
          {{ $t('keys.restoreCount', { count: selectedIds.length }) }}
        </a-button>

        <!-- 批量操作作用于全部勾选项，没有勾选时不显示 -->
        <a-dropdown v-if="!trashView && selectedIds.length">
          <a-button :size="toolbarSize">
            {{ $t('keys.batchActions', { count: selectedIds.length }) }}
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu>
              <a-menu-item key="test" @click="batchTestOpen = true">
                <ThunderboltOutlined />
                {{ $t('keys.batchTest') }}
              </a-menu-item>
              <a-menu-item key="models" @click="batchModelsOpen = true">
                <BranchesOutlined />
                {{ $t('keys.batchModels') }}
              </a-menu-item>
              <a-menu-item key="note" @click="batchNoteOpen = true">
                <EditOutlined />
                {{ $t('keys.batchNote') }}
              </a-menu-item>
              <a-menu-item key="group" @click="batchGroupOpen = true">
                <AppstoreOutlined />
                {{ $t('keys.batchGroup') }}
              </a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
        <!-- 删除作用于全部勾选项（不受当前搜索影响），条数与确认弹窗里的数字一致 -->
        <a-button v-if="selectedIds.length" :size="toolbarSize" danger @click="removeSelected">
          <template #icon><DeleteOutlined /></template>
          {{
            trashView
              ? $t('keys.removePermanentCount', { count: selectedIds.length })
              : $t('keys.removeCount', { count: selectedIds.length })
          }}
        </a-button>
        <div role="separator" class="ant-divider ant-divider-vertical" :class="listTheme" style="margin: 0 2px" />
        <a-checkbox
          :checked="allVisibleSelected"
          :indeterminate="someVisibleSelected"
          :disabled="!filteredKeys.length"
          @change="(event: any) => toggleSelectVisible(event.target.checked)"
        >{{ $t('common.selectAll') }}</a-checkbox>
        <template v-if="selectedIds.length">
          <span class="count-text">{{ $t('keys.selectedCount', { count: selectedIds.length }) }}</span>
          <a-button type="link" :size="toolbarSize" @click="selectedIds = []">{{ $t('common.clear') }}</a-button>
        </template>
      </div>
    </div>

    <!-- API Key 卡片同样使用虚拟网格：无论总数多少，只挂载视口附近的卡片。 -->
    <!-- 展示模式改变时同时清空旧模式的行高记录。 -->
    <VirtualGrid
      v-if="filteredKeys.length"
      :key="displayMode"
      :class="{ 'vg-cards': displayMode === 'card' }"
      class="key-grid"
      :items="filteredKeys"
      :item-key="keyItemKey"
      :item-extra="keyItemExtra"
      :min-column-width="350"
      :single-column="displayMode === 'list'"
      :gap="displayMode === 'list' ? 8 : 10"
      :estimated-height="estimatedHeight[displayMode]"
      :buffer-rows="displayMode === 'card' ? 0 : 1"
    >
      <!-- 事件一律绑定稳定的方法引用，props 没变的卡片不会被重新渲染（见 KeyCard） -->
      <template #default="{ item: entry }">
        <KeyCard
          :entry="entry"
          :stats="displayMode === 'card' ? store.gatewayStats[entry.id] : undefined"
          :active="entry.id === activeKeyId"
          :selected="selectedSet.has(entry.id)"
          :context-active="contextIds.has(entry.id)"
          :mode="displayMode"
          :selecting="actionBusy(entry.id, 'select')"
          :syncing="actionBusy(entry.id, 'sync')"
          @toggle-select="toggleSelect"
          @detail="cardHandlers.detail"
          @usage="cardHandlers.usage"
          @region="openRegion"
          @history="openGatewayHistory"
          @select="select"
          @sync="sync"
          @test="test"
          @copy="copy"
          @cli="cardHandlers.cli"
          @edit="openEdit"
          @remove="remove"
          @contextmenu="contextMenu.show"
        />
      </template>
    </VirtualGrid>
    <a-empty
      v-else-if="trashView"
      class="empty"
      :description="store.trashedCount ? $t('keys.trashNoMatch') : $t('keys.trashEmpty')"
    >
      <a-button @click="toggleTrashView">{{ $t('keys.backToList') }}</a-button>
    </a-empty>
    <a-empty v-else class="empty" :description="store.count ? $t('keys.noMatch') : $t('keys.noKeys')" />

    <KiroCliConnectModal
      v-if="cliTarget"
      :open="!!cliTarget"
      :api-key="cliTarget.key"
      :display-key="displayKey(cliTarget.key)"
      @update:open="(v) => !v && (cliTarget = null)"
    />

    <AddApiKeyModal v-if="addOpen" @close="addOpen = false" />

    <ImportApiKeysModal v-if="importOpen" @close="importOpen = false" />

    <KeyRegionModal
      v-if="regionTarget"
      v-model:region="regionValue"
      :display="displayKey(regionTarget.key)"
      :saving="savingRegion"
      @ok="submitRegion"
      @cancel="regionTarget = null"
    />

    <KeyNoteModal v-if="editOpen" v-model:open="editOpen" v-model:note="editNote" @ok="submitEdit" />

    <ExportApiKeysModal v-if="exportOpen" v-model:open="exportOpen" :selected-ids="selectedIds" />

    <ModelListModal
      v-if="modelsTarget"
      :subject="displayKey(modelsTarget.key)"
      :load="loadKeyModels"
      @close="modelsTarget = null"
    />

    <BatchKeyModelsModal
      v-if="batchModelsOpen"
      :keys="batchTargets"
      @close="batchModelsOpen = false"
    />

    <BatchNoteModal
      v-if="batchNoteOpen"
      :ids="selectedIds"
      entity="Key"
      :placeholder="$t('keys.batchNotePlaceholder')"
      :saving="savingNote"
      @submit="applyBatchNote"
      @close="batchNoteOpen = false"
    />

    <CardContextMenu
      v-if="contextMenu.target.value"
      :open="contextMenu.state.open"
      :x="contextMenu.state.x"
      :y="contextMenu.state.y"
      :items="contextMenuItems"
      @select="onContextMenu"
      @close="contextMenu.hide"
    />
    <BatchQueryModal
      v-if="batchQueryOpen"
      :fields="$t('keys.batchQueryFields')"
      :initial="batchQuery"
      :placeholder="$t('keys.batchQueryPlaceholder')"
      @submit="applyBatchQuery"
      @close="batchQueryOpen = false"
    />
    <GroupPickerModal
      v-if="batchGroupOpen || groupTarget"
      :api="groupApi"
      :ids="groupPickIds"
      entity="Key"
      title-entity="API Key"
      @close="closeGroupPicker"
      @manage="groupManageOpen = true"
    />
    <GroupManageModal
      v-if="groupManageOpen"
      :api="groupApi"
      entity="Key"
      @close="groupManageOpen = false"
    />

    <!-- 目标取自 filteredKeys（勾选时只取勾选项）：顺序与内容都跟界面卡片保持一致 -->
    <ApiKeyBatchTestModal
      v-if="batchTestOpen"
      v-model:open="batchTestOpen"
      :keys="batchTargets"
    />

    <ApiKeyDetailDrawer
      v-if="detailTarget"
      :key-entry="detailTarget"
      @close="detailTarget = null"
      @test="(entry) => { testTarget = entry }"
      @edit="openEdit"
      @select="select"
    />
    <ApiKeyTestModal
      v-if="testTarget"
      :key-entry="testTarget"
      @close="testTarget = null"
    />
    <UsageHistoryModal
      v-if="usageSubject"
      :subject="usageSubject"
      @close="usageTarget = null"
    />
    <GatewayHistoryModal
      v-if="gatewayHistoryTarget"
      :key-entry="gatewayHistoryTarget"
      :metric="gatewayHistoryMetric"
      @close="gatewayHistoryTarget = null"
    />

    <!-- 宽度按控件尺寸取（settings 的 confirmWidth），按钮尺寸由 App 的 a-config-provider 统一给 -->
    <a-modal
      v-if="gatewayConfirm"
      :open="true"
      :width="settingsStore.confirmWidth"
      :mask-closable="false"
      :keyboard="!gatewayConfirmBusy"
      :closable="!gatewayConfirmBusy"
      :ok-text="gatewayConfirmOkText"
      :ok-button-props="{ danger: gatewayConfirmDanger }"
      :cancel-button-props="{ disabled: gatewayConfirmBusy }"
      :confirm-loading="gatewayConfirmBusy"
      :cancel-text="$t('common.cancel')"
      @ok="submitGatewayConfirm"
      @cancel="closeGatewayConfirm"
    >
      <template #title>
        <span class="restart-title">
          <ExclamationCircleFilled style="color: #faad14" />
          {{ gatewayConfirmTitle }}
        </span>
      </template>
      <p class="gateway-confirm-text">{{ gatewayConfirmContent }}</p>
    </a-modal>

    <GatewayResultModals
      v-if="restartPrompt || conflictPrompt"
      :restart-prompt="restartPrompt"
      :restart-prompt-title="restartPromptTitle"
      :restart-prompt-message="restartPromptMessage"
      :restarting-ide="restartingIde"
      :conflict="conflictPrompt?.conflict"
      :ports="data.ports"
      :forcing-takeover="forcingTakeover"
      @dismiss-restart="restartPrompt = null"
      @confirm-restart="confirmRestart"
      @dismiss-conflict="conflictPrompt = null"
      @force-takeover="forceTakeover"
    />

    <GatewayRetryModal v-if="retryOpen" v-model:open="retryOpen" />

    <GatewayPortsModal
      v-if="configOpen"
      v-model:krs="configKrs"
      v-model:cps="configCps"
      :saving="savingConfig"
      @ok="saveConfig"
      @cancel="configOpen = false"
    />
  </div>
</template>

<style scoped>
/* 整页占满内容区：头部固定，Key 卡片区独立虚拟滚动。 */
.keys-page { display: flex; flex-direction: column; gap: 16px; height: 100%; min-height: 0; }
.gateway-card { flex: 0 0 auto; border: 1px solid color-mix(in srgb, var(--kal-primary) 35%, var(--kal-border)); background: color-mix(in srgb, var(--kal-primary) 5%, transparent); }
.gateway-row { display: flex; align-items: center; gap: 12px; }
.gateway-main { flex: 1 1 auto; min-width: 0; }
.gateway-title { display: flex; align-items: center; gap: 9px; font-size: 17px; }
.gateway-desc { margin-top: 7px; font-size: 13px; }
.gateway-hint { margin-top: 4px; color: var(--kal-muted); font-size: 12px; }
.gateway-unsupported { margin-top: 14px; }
.keys-header { flex: 0 0 auto; }
/* .toolbar 的 flex 排布沿用全局 styles.css，这里只改下边距 */
.toolbar { margin-bottom: 10px; }
.meta-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 32px; }
.count-text { color: var(--kal-muted); font-size: 12px; }
.key-grid { flex: 1 1 auto; min-height: 0; }
.empty { margin: 70px 0; }
.restart-title { display: inline-flex; align-items: center; gap: 8px; }
/* 隐私打码关闭时 Key 是一长串不带空格的字符，允许在任意处折行，免得撑出弹窗 */
.gateway-confirm-text { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 900px) {
  .gateway-row { align-items: flex-start; flex-wrap: wrap; }
}
</style>
