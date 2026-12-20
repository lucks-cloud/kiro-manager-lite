import { useCardActions } from '@/hooks/useCardActions'
import { Card, Divider, message, Modal, Tooltip, Tag, Button, Badge, Alert, Dropdown, Checkbox, Empty } from 'antd'
import { useCallback, useMemo, createElement } from 'react'
import { useDerived, useCell, useTaskEffect, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { lazyComponent } from '@/utils/lazyComponent'
import { CardIconView, KeyOutlined } from '@/components/common/cardIcons'
import clsx from 'clsx'
import './KeysView.css'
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
} from '@ant-design/icons'
import { getKeysStore } from '@/stores/keys'
import { getSettingsStore } from '@/stores/settings'
import { getPrivacy } from '@/utils/privacy'
import { confirmDelete, confirmUseApiKey } from '@/utils/ui'
import { displayKey as maskedKey, displayNote as maskedNote } from '@/utils/display'
import { keyUsageSkipReason } from '@shared/refreshPolicy'
import VirtualGrid, { type GridHeightEstimate } from '@/components/common/VirtualGrid'
import SortMenu from '@/components/common/SortMenu'
import { RECENT_SORT_FIELDS, SORT_FIELDS, sortList, useSortKey, type ListOrder, type SortField } from '@/utils/listSort'
import DisplayModeSelect from '@/components/common/DisplayModeSelect'
import CardContextMenu, { type ContextMenuItem } from '@/components/common/CardContextMenu'
import ListAction from '@/components/common/ListAction'
import ListPanelButton from '@/components/common/ListPanelButton'
import BatchQueryButton from '@/components/common/BatchQueryButton'
import TrashToggle from '@/components/common/TrashToggle'
import BatchQueryTag from '@/components/common/BatchQueryTag'
import SearchScopeInput, { type SearchScopeOption } from '@/components/common/SearchScopeInput'
import PrivacyToggleButton from '@/components/common/PrivacyToggleButton'
import { useRecentUsage } from '@/hooks/useRecentUsage'
import { useCardContextMenu } from '@/hooks/useCardContextMenu'
import { selectedRows, useListSelection } from '@/hooks/useListSelection'
import { matchesGroupFilter } from '@/utils/groups'
import { daysInRange, filterList, inRange, selectionSet } from '@/utils/listFilter'
import { keyDaysRemaining, keyIssue, keyStatusKey, keyTier, keyUsageRatio as usageRatio } from '@/utils/keyEntry'
import KeyCard from '@/components/keys/KeyCard'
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
const GroupPanel = lazyComponent(() => import('@/components/common/GroupPanel'))
const ApiKeyFilterPanel = lazyComponent(() => import('@/components/keys/ApiKeyFilterPanel'))
const KeyNoteModal = lazyComponent(() => import('@/components/keys/KeyNoteModal'))
const KeyRegionModal = lazyComponent(() => import('@/components/keys/KeyRegionModal'))
const GatewayPortsModal = lazyComponent(() => import('@/components/keys/GatewayPortsModal'))
const AddApiKeyModal = lazyComponent(() => import('@/components/keys/AddApiKeyModal'))
const ImportApiKeysModal = lazyComponent(() => import('@/components/keys/ImportApiKeysModal'))
const UsageHistoryModal = lazyComponent(() => import('@/components/accounts/UsageHistoryModal'))
const GatewayHistoryModal = lazyComponent(() => import('@/components/keys/GatewayHistoryModal'))
const GatewayResultModals = lazyComponent(() => import('@/components/keys/GatewayResultModals'))
const GatewayRetryModal = lazyComponent(() => import('@/components/keys/GatewayRetryModal'))
const ApiKeyDetailDrawer = lazyComponent(() => import('@/components/keys/ApiKeyDetailDrawer'))
const ApiKeyTestModal = lazyComponent(() => import('@/components/keys/ApiKeyTestModal'))
const KiroCliConnectModal = lazyComponent(() => import('@/components/keys/KiroCliConnectModal'))
const ApiKeyBatchTestModal = lazyComponent(() => import('@/components/keys/ApiKeyBatchTestModal'))
const ExportApiKeysModal = lazyComponent(() => import('@/components/keys/ExportApiKeysModal'))
const GroupManageModal = lazyComponent(() => import('@/components/common/GroupManageModal'))
const GroupPickerModal = lazyComponent(() => import('@/components/common/GroupPickerModal'))
const BatchNoteModal = lazyComponent(() => import('@/components/common/BatchNoteModal'))
const BatchQueryModal = lazyComponent(() => import('@/components/common/BatchQueryModal'))
const ModelListModal = lazyComponent(() => import('@/components/common/ModelListModal'))
const BatchKeyModelsModal = lazyComponent(() => import('@/components/keys/BatchKeyModelsModal'))
/** 搜索范围：默认智能搜索（Key + 邮箱 + 备注），也可以只搜某一个字段 */
type SearchScope = 'all' | 'key' | 'email' | 'note'
type RestartPromptReason = 'gateway-enabled' | 'gateway-disabled' | 'key-selected'
interface RestartPrompt {
  reason: RestartPromptReason
  keyId?: string
  needRestart: boolean
}
/**
 * 开关网关前的确认弹窗。
 * select：网关未开启时点了某张卡片的「使用」，确认后开启网关并用这个 Key；
 * toggle：工具栏的开启 / 关闭网关，开启时用列表最上方的 Key。
 *
 * 使用受控弹窗。静态 Modal.confirm 获取不到上层 ConfigProvider 的配置，
 * 「设置 → 界面与显示 → 控件尺寸」管不到它的按钮，宽度也是写死的 416。
 */
type GatewayConfirm =
  | {
      kind: 'select'
      entry: KeyEntry
    }
  | {
      kind: 'toggle'
      enabling: boolean
      entry?: KeyEntry
    }
type BusyAction = 'select' | 'sync'

/** 只作用于单个条目的菜单项：多选时也只查右键的那一个，文案不带数量 */
const SINGLE_ONLY = new Set(['models'])

const estimatedHeight = {
  card: 320,
  compact: 219,
  // 与 KeyCard.css 的容器断点对应，挂载后使用实测行高。
  list: (width) => {
    if (width > 1343) return 90
    if (width > 1153) return 120
    if (width > 745) return 122
    return 223
  }
} satisfies Record<AccountDisplayMode, GridHeightEstimate>

/** 搜索与批量查询共用的小写文本，各搜索范围对应的字段；取值与缓存见 createScopedSearchText */
const searchText = createScopedSearchText<KeyEntry, SearchScope>({
  all: (entry) => `${entry.key} ${entry.email ?? ''} ${entry.note ?? ''}`,
  key: (entry) => entry.key,
  email: (entry) => entry.email ?? '',
  note: (entry) => entry.note ?? ''
})

export default observer(function KeysView() {
  const store = getKeysStore()
  const settingsStore = getSettingsStore()
  const { maskKey } = getPrivacy()

  /**
   * 工具栏那一排的控件尺寸：大尺寸下用标准尺寸，默认尺寸下仍用 small。
   * 写死 small 时，选了大尺寸后这排和上方的添加 / 导入 / 导出差两档，看着不像一个页面。
   */
  const toolbarSize = useDerived(() => settingsStore.toolbarSize)

  const search = useCell('')

  const searchScopes = useDerived<SearchScopeOption<SearchScope>[]>(() => [
    {
      value: 'all',
      label: t('keys.scopeAll'),
      placeholder: t('keys.scopeAllPlaceholder')
    },
    {
      value: 'key',
      label: 'API Key',
      placeholder: t('keys.scopeKeyPlaceholder')
    },
    {
      value: 'email',
      label: t('common.email'),
      placeholder: t('keys.scopeEmailPlaceholder')
    },
    {
      value: 'note',
      label: t('common.note'),
      placeholder: t('keys.scopeNotePlaceholder')
    }
  ])
  const searchScope = useCell<SearchScope>('all')

  // 加载时探测 IDE 的端点覆盖能力，不支持时提示用户。
  const capability = useCell<KiroCapability | null>(null)
  const gatewayUnsupported = useDerived(() => capability.value?.supportsKeyGateway === false)
  // 账号和 Key 数据由应用统一加载，进入本页只读取客户端能力。
  useTaskEffect(() => {
    let active = true
    void window.api.getKiroCapability().then((res) => {
      if (active && res.success && res.data) capability.value = res.data
    })
    return () => { active = false }
  }, [capability])
  const addOpen = useCell(false)
  const importOpen = useCell(false)
  const editOpen = useCell(false)
  const editId = useCell('')
  const editNote = useCell('')
  const exportOpen = useCell(false)
  const detailTarget = useSnapshot<KeyEntry | null>(null)
  const testTarget = useSnapshot<KeyEntry | null>(null)
  const batchDialog = useSnapshot<{ action: 'test' | 'models'; rows: readonly KeyEntry[] } | null>(null)
  function closeBatch(): void {
    batchDialog.value = null
  }
  const usageTarget = useSnapshot<KeyEntry | null>(null)
  const gatewayHistoryTarget = useSnapshot<KeyEntry | null>(null)
  const gatewayHistoryMetric = useCell<'requests' | 'credits'>('requests')
  const selectedIds = useSnapshot<string[]>([])
  const filterOpen = useCell(false)
  /** 筛选条件常驻本页：面板收起后条件仍然生效 */
  const filter = useCell<KeyFilter>({
    subscriptions: [],
    statuses: [],
    groupIds: []
  })

  /** 重置筛选时复用空条件模板。 */
  function emptyFilter(): KeyFilter {
    return {
      subscriptions: [],
      statuses: [],
      groupIds: filter.value.groupIds
    }
  }

  /** 筛选面板里生效的条件数量，显示在筛选按钮的角标上 */
  const activeFilterCount = useDerived(() => {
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

  // 分组
  const groupOpen = useCell(false)
  const groupManageOpen = useCell(false)
  const batchGroupOpen = useCell(false)
  const batchNoteOpen = useCell(false)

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
  const groupTarget = useSnapshot<KeyEntry | null>(null)
  const groupPickIds = useDerived(() => (groupTarget.value ? [groupTarget.value.id] : selectedIds.value))
  function closeGroupPicker(): void {
    batchGroupOpen.value = false
    groupTarget.value = null
  }

  // 回收站
  /** 是否正在看回收站：打开时列表、搜索、筛选只作用于回收站里的 Key */
  const trashView = useCell(false)

  // 批量查询
  const batchQueryOpen = useCell(false)
  /**
   * 批量查询的关键字（一行一个，已转小写、去重）；
   * 按 API Key / 绑定邮箱 / 备注模糊匹配，命中任意一个关键字即显示。
   */
  const batchQuery = useSnapshot<string[]>([])

  /**
   * Key 列表本身。data 是整体替换的，只切换网关开关 / 当前 Key 时 keys 数组不变：
   * 依赖这里而不是 data 的计算属性不会因此重新筛选。
   */
  const keyList = useDerived(() => store.data.keys)
  const activeKeyId = useDerived(() => store.data.activeKeyId)

  /** 当前所在这一边（正常列表或回收站）的 Key，顺序与 keys 一致；批量查询、筛选与统计共用 */
  const sideKeys = useDerived(() => {
    return trashView.value ? keyList.value.filter(isTrashed) : store.liveKeys
  })

  /** 批量查询结果：只在当前所在的一边里查，不受其它筛选影响，「未找到」就是真的不在这里 */
  const batchQueryResult = useDerived(() => {
    if (!batchQuery.value.length) return null
    // 批量查询固定按「Key + 邮箱 + 备注」匹配，不跟搜索框的范围选择走
    return runBatchQuery(sideKeys.value, searchText.all.value, batchQuery.value)
  })
  const batchQueryHits = useDerived(() => batchQueryResult.value ?? NO_BATCH_QUERY_HITS)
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
        ? t('keys.movedToTrash', {
            count: ids.length
          })
        : t('keys.movedOutOfTrash', {
            count: ids.length
          })
    )
  }

  // 展示形态
  /** 与账号列表同一套三形态，各记一份设置，两边可以不一样 */
  const displayMode = useDerived(() => settingsStore.settings.keyDisplayMode)
  function setDisplayMode(mode: AccountDisplayMode): void {
    void settingsStore.update({
      keyDisplayMode: mode
    })
  }

  /** 分组读写门面，与账号列表共用同一组分组组件 */
  const groupApi = keyGroupApi()

  /** 批量备注：覆盖式改写所选 Key 的备注，留空即清空 */
  const savingNote = useCell(false)
  async function applyBatchNote(note: string): Promise<void> {
    savingNote.value = true
    try {
      const res = await store.setNoteForKeys(selectedIds.value, note)
      if (res.error) return void message.error(res.error)
      message.success(
        note.trim()
          ? t('keys.batchNoteSet', {
              count: res.changed ?? 0
            })
          : t('keys.batchNoteCleared', {
              count: res.changed ?? 0
            })
      )
      batchNoteOpen.value = false
    } finally {
      savingNote.value = false
    }
  }

  /**
   * 一张带报错的卡片比同类卡片高出多少像素 = 报错行本身 + 它上面那道间距。
   * 与下面 .error-line 的样式硬绑定：行高 18 + 上下各 3px padding = 24，
   * 再加 8px 间距（卡片 / 紧凑的 row-gap 与列表的网格行间距都是 8）= 32。
   * 三种形态取值相同，所以用一个常量；改样式要同步改这里。
   */
  const keyItemExtra = useCallback((entry: KeyEntry) => (keyIssue(entry) ? 32 : 0), [])

  /** 筛选面板的命中计数：按全部 Key 统计，不受当前筛选影响 */
  const subscriptionCounts = useDerived(() => {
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
  const statusCounts = useDerived(() => {
    const byStatus: Record<KeyStatus, number> = {
      normal: 0,
      error: 0,
      unchecked: 0
    }
    for (const entry of sideKeys.value) byStatus[keyStatusKey(entry)]++
    return byStatus
  })
  const configOpen = useCell(false)
  const configKrs = useCell(19830)
  const configCps = useCell(19831)
  const savingConfig = useCell(false)
  /** 网关错误自动续接弹窗；重试策略热更新，网关运行中也能改 */
  const retryOpen = useCell(false)
  const autoRetry = useDerived(() => settingsStore.settings.gatewayAutoRetryThrottle)
  /** 正在换区的 Key */
  const regionTarget = useSnapshot<KeyEntry | null>(null)
  const regionValue = useCell(DEFAULT_REGION)
  const savingRegion = useCell(false)
  const syncingAll = useCell(false)
  const busyActions = useSnapshot<ReadonlySet<string>>(new Set())

  /**
   * 刷新按钮的加载态。除了本页发起的批量刷新，还要带上 store 的 syncRunning，
   * 这样自动刷新那一轮也能在按钮上反映出来（自动刷新只调 store，不经过本地状态）。
   */
  const syncing = useDerived(() => syncingAll.value || store.syncRunning)
  const restartPrompt = useCell<RestartPrompt | null>(null)
  const restartingIde = useCell(false)

  /** 其它本地网关已接管 IDE 时的强制接管提示 */
  const conflictPrompt = useCell<{
    conflict: KeyGatewayConflict
    keyId?: string
  } | null>(null)
  const inspectingConflict = useCell(false)
  const forcingTakeover = useCell(false)

  const gatewayConfirm = useCell<GatewayConfirm | null>(null)
  const gatewayConfirmBusy = useCell(false)
  const restartPromptTitle = useDerived(() => {
    if (restartPrompt.value?.reason === 'gateway-enabled') return t('keys.takeoverEnabledTitle')
    if (restartPrompt.value?.reason === 'gateway-disabled') return t('keys.takeoverDisabledTitle')
    return t('keys.keySwitchedTitle')
  })
  const restartPromptKeyLabel = useDerived(() => {
    const keyId = restartPrompt.value?.keyId
    if (!keyId) return undefined
    const entry = store.data.keys.find((item) => item.id === keyId)
    return entry ? keyConfirmationLabel(entry) : undefined
  })
  const restartPromptMessage = useDerived(() => {
    const prompt = restartPrompt.value
    if (!prompt) return ''
    const keyLabel = restartPromptKeyLabel.value
    if (prompt.reason === 'key-selected') {
      return t('keys.switchedTo', {
        name: keyLabel || t('keys.newApiKey')
      })
    }
    if (prompt.reason === 'gateway-disabled') {
      return prompt.needRestart ? t('keys.gatewayDisabledNeedRestart') : t('keys.gatewayDisabledRestored')
    }
    const enabledText = keyLabel
      ? t('keys.gatewayEnabledWithKey', {
          name: keyLabel
        })
      : t('keys.gatewayEnabled')
    return prompt.needRestart
      ? t('keys.enabledNeedRestart', {
          text: enabledText
        })
      : t('keys.enabledMayRestart', {
          text: enabledText
        })
  })

  /** API Key 没有会过期的 Token，排序项里不列 Token 有效期 */
  const sortFields = SORT_FIELDS.filter((item) => item.field !== 'token')
  const sortOrder = useMemo<ListOrder>(() => ({}), [])
  const sortKey = useSortKey('kal:keys-sort', sortFields)

  /** Key 在积分变化日志里的 id 带 key: 前缀，与账号区分 */
  const usageSubjectId = (entry: KeyEntry): string => `key:${entry.id}`

  /*
   * 最近积分用量：选择近期用量排序时向主进程批量取。
   * Key 数据整表替换即表示有同步结果写回（用量可能变了），据此重取。
   */
  const recentUsage = useRecentUsage({
    sortKey,
    subjectIds: () => store.data.keys.map(usageSubjectId),
    version: () => store.data.keys
  })

  /**
   * 筛选结果（保持 keys 的原始顺序，未排序）。
   * 与排序拆开：只改排序方式、近期用量刷新、切换当前 Key 时只需重排，不必重新筛选。
   */
  const matchedKeys = useDerived(() => {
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
    const readText = needle ? searchText[searchScope.value].value : null
    // 回收站与正常列表互不可见：搜索与筛选都只作用于当前所在的那一边（sideKeys）
    return filterList(sideKeys.value, (entry) => {
      // 批量查询：命中任意一个关键字（Key / 邮箱 / 备注模糊匹配）
      if (queryMatched && !queryMatched.has(entry.id)) return false
      // 搜索：智能搜索走 Key + 邮箱 + 备注，选了具体字段就只搜那一个
      if (readText && !readText(entry).includes(needle)) return false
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
      if (daysRemainingRanged && !daysInRange(keyDaysRemaining(entry), daysRemainingMin, daysRemainingMax))
        return false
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
  const filteredKeys = useDerived(() => {
    const activeId = activeKeyId.value
    return sortList(
      matchedKeys.value,
      sortKey.value,
      keySortValue,
      (entry) => entry.createdAt,
      (entry) => Number(entry.id === activeId),
      sortOrder
    )
  })

  /**
   * 开启网关时默认使用的 Key：取界面上第一张卡片，保证弹窗里念的 Key 与用户看到的一致。
   * data.keys 是插入顺序（最早添加在前），与卡片的「活跃优先 + 排序 + 搜索」结果不同，
   * 直接用 keys[0] 会选中一个界面上根本不在首位的 Key。
   * 搜索把列表过滤空时回退到原始首个，避免明明有 Key 却提示先添加。
   */
  const firstListedKey = useDerived<KeyEntry | undefined>(() => filteredKeys.value[0] ?? store.data.keys[0])

  /** 虚拟网格使用稳定 ID 复用可见卡片，筛选和排序时不会错位。 */
  const keyItemKey = useCallback((entry: KeyEntry) => entry.id, [])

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
    items: filteredKeys
  })
  const batchTargets = useDerived(() => selectedIds.value.length
    ? selectedRows(filteredKeys.value, sideKeys.value, selectedSet.value)
    : filteredKeys.value
  )
  // 复用筛选面板那一次遍历的结果，口径与状态 chip 完全一致
  const normalCount = useDerived(() => statusCounts.value.normal)
  const errorCount = useDerived(() => statusCounts.value.error)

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
  const usageSubject = useDerived(() => {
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
  const actionBusy = useCallback(
    (id: string, action: BusyAction) => busyActions.value.has(`${id}:${action}`),
    [busyActions]
  )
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
        ? t('keys.deletePermanentContent', {
            name: label
          })
        : t('keys.deleteContent', {
            name: label
          }),
      onOk: doRemove,
      onTrash: trashView.value ? undefined : () => moveToTrash([entry.id], true)
    })
  }
  function keyConfirmationLabel(entry: KeyEntry): string {
    const key = displayKey(entry.key)
    const note = displayNote(entry.note)
    return note
      ? t('keys.keyWithNote', {
          note,
          key
        })
      : key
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
        conflictPrompt.value = {
          conflict: result.conflict,
          keyId
        }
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
    message.error(
      t('keys.enableGatewayFailed', {
        error
      })
    )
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
        needRestart: store.status?.needRestart ?? true
      }
    } finally {
      setBusy(entry.id, 'select', false)
    }
  }
  async function confirmEnableGatewayAndSelect(entry: KeyEntry): Promise<void> {
    if (await guardConflict(entry.id)) return
    gatewayConfirm.value = {
      kind: 'select',
      entry
    }
  }
  const gatewayConfirmTitle = useDerived(() => {
    const prompt = gatewayConfirm.value
    if (prompt?.kind === 'select') return t('keys.gatewayNotEnabledTitle')
    return prompt?.enabling ? t('keys.enableGatewayTitle') : t('keys.disableGatewayTitle')
  })
  const gatewayConfirmContent = useDerived(() => {
    const prompt = gatewayConfirm.value
    if (!prompt) return ''
    if (prompt.kind === 'select') {
      return t('keys.confirmSelectContent', {
        name: keyConfirmationLabel(prompt.entry)
      })
    }
    return prompt.enabling
      ? t('keys.confirmEnableContent', {
          name: prompt.entry ? keyConfirmationLabel(prompt.entry) : ''
        })
      : t('keys.confirmDisableContent')
  })
  const gatewayConfirmOkText = useDerived(() => {
    const prompt = gatewayConfirm.value
    if (prompt?.kind === 'select') return t('keys.enableAndUseKey')
    return prompt?.enabling ? t('keys.enableGateway') : t('keys.disableGateway')
  })

  /** 关闭网关用红色确认按钮，开启用主色 */
  const gatewayConfirmDanger = useDerived(
    () => gatewayConfirm.value?.kind === 'toggle' && !gatewayConfirm.value.enabling
  )

  /** 执行中不让关：请求已经发出去，关掉弹窗也撤不回 */
  function closeGatewayConfirm(): void {
    if (!gatewayConfirmBusy.value) gatewayConfirm.value = null
  }

  /** 强制接管失败时保留弹窗，错误由启用流程提示。 */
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
      if (error)
        return void message.error(
          t('keys.forceTakeoverFailed', {
            error
          })
        )
      conflictPrompt.value = null
      message.success(t('keys.forceTakeoverDone'))
      restartPrompt.value = {
        reason: 'gateway-enabled',
        keyId: prompt.keyId ?? store.data.activeKeyId ?? undefined,
        needRestart: store.status?.needRestart ?? true
      }
    } finally {
      forcingTakeover.value = false
    }
  }
  function select(entry: KeyEntry): void {
    if (entry.id === store.data.activeKeyId || actionBusy(entry.id, 'select')) return
    if (gatewayUnsupported.value) {
      showUnsupportedModal()
      return
    }
    if (!store.data.enabled) {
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
    // 有勾选时包含同一列表下被筛选隐藏的条目，无勾选时只刷新筛选结果。
    const scope = batchTargets.value
    const isFullRun = !selectedIds.value.length

    // 全量刷新跳过已失效和额度策略排除的 Key，用户明确选择的条目仍可单独刷新。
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
        invalid
          ? t('keys.skipInvalidCount', {
              count: invalid
            })
          : '',
        exhausted
          ? t('keys.skipExhaustedCount', {
              count: exhausted
            })
          : ''
      ].filter(Boolean)
      return void message.info(
        parts.length
          ? t('keys.allSkipped', {
              reasons: parts.join(t('keys.clauseSeparator'))
            })
          : t('keys.nothingToRefresh')
      )
    }
    syncingAll.value = true
    try {
      const result = await store.syncMany(targets.map((entry) => entry.id))
      if (result.error) return void message.error(result.error)
      // 只有刷了当前列表全部才算「刷了全量」，据此把自动刷新整轮往后顺延；被终止的不算
      if (isFullRun && !result.aborted) store.scheduleUsageRefresh()
      const skippedText = skipped
        ? t('keys.refreshSkippedSuffix', {
            count: skipped
          })
        : ''
      const counts = {
        success: result.success,
        failed: result.failed,
        skipped: skippedText
      }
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

  // 右键菜单

  /**
   * 生成 API Key / 获取订阅链接要用账号的登录凭证，API Key 本身没有，
   * 所以 Key 卡片的右键菜单没有这两项。
   */
  const normalMenu = useDerived<ContextMenuItem[]>(() => [
    {
      key: 'note',
      label: t('keys.menuSetNote'),
      icon: EditOutlined
    },
    {
      key: 'group',
      label: t('keys.menuSetGroup'),
      icon: AppstoreOutlined
    },
    {
      key: 'models',
      label: t('keys.menuListModels'),
      icon: BranchesOutlined
    },
    {
      key: 'trash',
      label: t('keys.menuTrash'),
      icon: RestOutlined,
      divided: true
    },
    {
      key: 'remove',
      label: t('keys.menuRemove'),
      icon: DeleteOutlined,
      danger: true
    }
  ])

  /** 「查询可用模型」弹窗对应的 Key；按 id 在主进程取，明文不经渲染进程传 */
  const modelsTarget = useSnapshot<KeyEntry | null>(null)
  async function loadKeyModels(): Promise<KiroModelInfo[]> {
    const target = modelsTarget.value
    if (!target) return []
    const res = await window.api.listKeyModelDetails(target.id)
    if (!res.success) throw new Error(res.error || t('keys.listModelsQueryFailed'))
    return res.data ?? []
  }
  const trashMenu = useDerived<ContextMenuItem[]>(() => [
    {
      key: 'restore',
      label: t('keys.menuRestore'),
      icon: RollbackOutlined
    },
    {
      key: 'remove',
      label: t('keys.menuRemovePermanent'),
      icon: DeleteOutlined,
      danger: true,
      divided: true
    }
  ])

  /** 整页只有一个右键菜单实例；作用目标与高亮规则见 useCardContextMenu */
  const contextMenu = useCardContextMenu<KeyEntry>({
    selectedIds
  })
  const menuTargetIds = contextMenu.targetIds
  const contextIds = contextMenu.highlight

  const cardActions = useCardActions({
    onToggleSelect: toggleSelect,
    onDetailPress: ApiKeyDetailDrawer.preloadOnPress,
    onDetail: (entry: KeyEntry) => (detailTarget.value = entry),
    onUsage: (entry: KeyEntry) => (usageTarget.value = entry),
    onRegion: openRegion,
    onHistory: openGatewayHistory,
    onSelect: select,
    onSync: sync,
    onTest: test,
    onCopy: copy,
    onCli: (entry: KeyEntry) => (cliTarget.value = entry),
    onEdit: openEdit,
    onRemove: remove,
    onContextMenu: contextMenu.show
  })
  const renderCard = useCallback(
    ({ item: entry }: { item: KeyEntry }) => (
      <KeyCard
        entry={entry}
        stats={displayMode.value === 'card' ? store.gatewayStats[entry.id] : undefined}
        active={entry.id === activeKeyId.value}
        selected={selectedSet.value.has(entry.id)}
        contextActive={contextIds.value.has(entry.id)}
        mode={displayMode.value}
        selecting={actionBusy(entry.id, 'select')}
        syncing={actionBusy(entry.id, 'sync')}
        {...cardActions}
      />
    ),
    [cardActions, displayMode, store, activeKeyId, selectedSet, contextIds, actionBusy]
  )

  /** 作用于多项时，菜单文案带上数量 */
  const contextMenuItems = useDerived<ContextMenuItem[]>(() => {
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
              ? t('keys.menuRemoveSelectedPermanent', {
                  count
                })
              : t('keys.menuRemoveSelected', {
                  count
                })
            : t('keys.menuWithCount', {
                label: item.label,
                count
              })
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
      for (const entry of store.data.keys) remaining.add(entry.id)
      selectedIds.value = selectedIds.value.filter((id) => remaining.has(id))
      clearDeletedKeyUi(deletedIds)
      const text = t('keys.deletedCount', {
        count: deletedIds.length,
        failed: failed
          ? t('keys.deletedFailedSuffix', {
              count: failed
            })
          : ''
      })
      failed ? message.warning(text) : message.success(text)
    }
    if (!settingsStore.settings.confirmBeforeDeleteApiKey) return void execute()
    confirmDelete({
      title: trashView.value
        ? t('keys.deleteManyPermanentTitle', {
            count: ids.length
          })
        : t('keys.deleteManyTitle', {
            count: ids.length
          }),
      content: trashView.value ? t('keys.deleteManyPermanentContent') : t('keys.deleteManyContent'),
      onOk: execute,
      onTrash: trashView.value ? undefined : () => moveToTrash(ids, true)
    })
  }

  /** 「连接 Kiro CLI」弹窗对应的 Key */
  const cliTarget = useSnapshot<KeyEntry | null>(null)
  function copy(entry: KeyEntry): void {
    window.api.writeClipboard(entry.key)
    message.success(t('keys.fullKeyCopied'))
  }
  function exportKeys(): void {
    exportOpen.value = true
  }

  /** target 由确认弹窗传入，确保最终启用的就是弹窗里确认过的那个 Key */
  async function toggleGateway(checked: boolean, target?: KeyEntry): Promise<void> {
    const targetKey = checked ? (target ?? firstListedKey.value) : undefined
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
        needRestart: store.status?.needRestart ?? true
      }
    } else {
      restartPrompt.value = {
        reason: 'gateway-disabled',
        needRestart: store.status?.needRestart ?? true
      }
    }
  }

  /** 版本不支持弹窗：切换 Key 和开启网关共用 */
  function showUnsupportedModal(): void {
    const ver = capability.value?.version
    Modal.warning({
      title: t('keys.unsupportedTitle'),
      content: createElement('div', [
        createElement(
          'p',
          t('keys.unsupportedDetected', {
            version: ver || t('keys.unknownVersion')
          })
        ),
        createElement('p', t('keys.unsupportedUpgrade')),
        createElement(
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
    const enabling = !store.data.enabled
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
    gatewayConfirm.value = {
      kind: 'toggle',
      enabling,
      entry: firstKey
    }
  }
  function openConfig(): void {
    configKrs.value = store.data.ports.krs
    configCps.value = store.data.ports.cps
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

  // 单个 Key 换区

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
      message.success(
        t('keys.regionChanged', {
          region: next
        })
      )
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
      if (store.status) store.applyStatus({ ...store.status, needRestart: false })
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
  useTaskEffect(() => store.watchCardStats(), [store])
  return (
    <div className="keys-page">
      <Card className="gateway-card" variant="borderless">
        <div className="gateway-row">
          <div className="gateway-main">
            <div className="gateway-title">
              <CardIconView icon={KeyOutlined} />
              <strong>{t('keys.takeoverTitle')}</strong>
              <Tag color={store.status?.ideTakenOver ? 'success' : store.data.enabled ? 'warning' : 'default'}>
                {store.status?.ideTakenOver
                  ? t('keys.statusRunning')
                  : store.data.enabled
                    ? t('keys.statusStarting')
                    : t('keys.statusOff')}
              </Tag>
              {store.status?.endpointsHijacked ? (
                <Tooltip title={t('keys.endpointsHijackedTip')}>
                  <Tag color="warning">{t('keys.endpointsHijacked')}</Tag>
                </Tooltip>
              ) : null}
            </div>
            <div className="gateway-desc">
              {t('keys.currentKey', {
                name:
                  displayNote(store.activeKey?.note) ||
                  (store.activeKey ? displayKey(store.activeKey.key) : t('keys.noKeySelected'))
              })}{' '}
              · {store.activeKey?.region || store.status?.region || DEFAULT_REGION} · KRS {store.data.ports.krs} /
              CPS {store.data.ports.cps}
            </div>
            <div className="gateway-hint">{t('keys.gatewayHint')}</div>
          </div>
          <Button
            type={store.data.enabled ? 'primary' : 'default'}
            danger={store.data.enabled}
            loading={store.loading || inspectingConflict.value}
            icon={<PoweroffOutlined />}
            onClick={() => confirmToggleGateway()}
          >
            {store.data.enabled ? t('keys.disableGateway') : t('keys.enableGateway')}
          </Button>
          <Tooltip title={store.data.enabled ? t('keys.configLocked') : t('keys.gatewayPorts')}>
            <Button
              disabled={store.data.enabled || store.loading}
              aria-label={t('keys.gatewayPorts')}
              icon={<SettingOutlined />}
              onClick={() => openConfig()}
            />
          </Tooltip>
          <Tooltip
            title={autoRetry.value ? t('keys.autoRetryOn') : t('keys.autoRetryOff')}
            placement="topRight"
            arrow={{ pointAtCenter: true }}
          >
            <Badge dot={autoRetry.value} color="green" offset={[-4, 4]}>
              <ListAction
                aria-label={t('keys.autoRetry')}
                icon={<RetweetOutlined />}
                onClick={() => {
                  retryOpen.value = true
                }}
              />
            </Badge>
          </Tooltip>
        </div>
        {gatewayUnsupported.value ? (
          <Alert
            type="warning"
            showIcon
            title={t('keys.unsupportedTitle')}
            description={
              <>
                <span>
                  {t('keys.unsupportedDesc', {
                    version: capability.value?.version || t('keys.unknownVersion')
                  })}
                </span>
                <a
                  href="https://kiro.dev/downloads/"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ marginLeft: '8px' }}
                >
                  {t('keys.goDownload')}
                </a>
              </>
            }
            className="gateway-unsupported"
          />
        ) : null}
      </Card>
      <div className="keys-header">
        <div className="toolbar">
          <BatchQueryButton
            count={batchQuery.value.length}
            label={t('keys.batchQuery')}
            onClick={() => {
              batchQueryOpen.value = true
            }}
          />
          <SearchScopeInput
            value={search.value}
            scope={searchScope.value}
            options={searchScopes.value}
            onValueChange={(value) => {
              search.value = value
            }}
            onScopeChange={(event) => {
              searchScope.value = event
            }}
          />
          {batchQuery.value.length ? (
            <BatchQueryTag
              total={batchQuery.value.length}
              hits={batchQueryHits.value.hits}
              missing={batchQueryHits.value.missing}
              onEdit={() => {
                batchQueryOpen.value = true
              }}
              onClear={() => {
                batchQuery.value = []
              }}
            />
          ) : null}
          <span className="toolbar-spacer" />
          <ListAction
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              addOpen.value = true
            }}
          >
            {t('keys.addApiKey')}
          </ListAction>
          <ListAction
            icon={<DownloadOutlined />}
            onClick={() => {
              importOpen.value = true
            }}
          >
            {t('common.import')}
          </ListAction>
          <ListAction disabled={!store.data.keys.length} icon={<UploadOutlined />} onClick={() => exportKeys()}>
            {t('common.export')}
          </ListAction>
        </div>
        <div className="meta-bar">
          <span className="count-text">
            {t('keys.totalCount', {
              count: filteredKeys.value.length
            })}
          </span>
          {normalCount.value ? (
            <Tag color="green" variant="filled">
              {t('keys.normalCount', {
                count: normalCount.value
              })}
            </Tag>
          ) : null}
          {errorCount.value ? (
            <Tag color="red" variant="filled">
              {t('keys.errorCount', {
                count: errorCount.value
              })}
            </Tag>
          ) : null}
          {activeFilterCount.value ? (
            <Tag color="purple" closable onClose={() => resetFilter()}>
              {t('keys.filteringCount', {
                count: activeFilterCount.value
              })}
            </Tag>
          ) : null}
          <span className="toolbar-spacer" />
          <ListPanelButton
            open={filterOpen.value}
            size={toolbarSize.value}
            count={activeFilterCount.value}
            label={t('keys.filter')}
            title={t('keys.filterTitle')}
            icon={<FilterOutlined />}
            onOpenChange={(event) => {
              filterOpen.value = event
            }}
          >
            <ApiKeyFilterPanel
              filter={filter.value}
              bySubscription={subscriptionCounts}
              byStatus={statusCounts.value}
              matched={filteredKeys.value.length}
              onReset={resetFilter}
            />
          </ListPanelButton>
          <ListPanelButton
            open={groupOpen.value}
            size={toolbarSize.value}
            count={filter.value.groupIds.length}
            label={t('keys.group')}
            icon={<AppstoreOutlined />}
            onOpenChange={(event) => {
              groupOpen.value = event
            }}
          >
            <GroupPanel
              api={groupApi}
              selected={filter.value.groupIds}
              matched={filteredKeys.value.length}
              entity="Key"
              onToggle={toggleGroupFilter}
              onClear={() => {
                filter.value.groupIds = []
              }}
              onManage={openGroupManage}
            />
          </ListPanelButton>
          <SortMenu
            value={sortKey.value}
            fields={sortFields}
            size={toolbarSize.value}
            onValueChange={(event) => {
              sortKey.value = event
            }}
          />
          <Divider orientation="vertical" style={{ margin: '0 2px' }} />
          <Button
            size={toolbarSize.value}
            loading={syncing.value}
            icon={<SyncOutlined />}
            onClick={() => syncAll()}
          >
            {syncing.value
              ? selectedIds.value.length
                ? t('keys.refreshingCount', {
                    count: selectedIds.value.length
                  })
                : t('keys.refreshing')
              : t('keys.refreshUsage', {
                  suffix: batchScopeSuffix.value
                })}
          </Button>
          <PrivacyToggleButton size={toolbarSize.value} scope="key" />
          <DisplayModeSelect value={displayMode.value} size={toolbarSize.value} onChange={setDisplayMode} />
          {store.trashedCount || trashView.value ? (
            <TrashToggle
              active={trashView.value}
              count={store.trashedCount}
              size={toolbarSize.value}
              onToggle={toggleTrashView}
            />
          ) : null}
          {trashView.value && selectedIds.value.length ? (
            <Button
              size={toolbarSize.value}
              icon={<RollbackOutlined />}
              onClick={() => {
                moveToTrash([...selectedIds.value], false)
              }}
            >
              {t('keys.restoreCount', {
                count: selectedIds.value.length
              })}
            </Button>
          ) : null}
          {!trashView.value && selectedIds.value.length ? (
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'test',
                    onClick: () => {
                      batchDialog.value = { action: 'test', rows: batchTargets.value }
                    },
                    label: (
                      <>
                        <ThunderboltOutlined />{' '}
                        {t('keys.batchTest')}
                      </>
                    )
                  },
                  {
                    key: 'models',
                    onClick: () => {
                      batchDialog.value = { action: 'models', rows: batchTargets.value }
                    },
                    label: (
                      <>
                        <BranchesOutlined />{' '}
                        {t('keys.batchModels')}
                      </>
                    )
                  },
                  {
                    key: 'note',
                    onClick: () => {
                      batchNoteOpen.value = true
                    },
                    label: (
                      <>
                        <EditOutlined />{' '}
                        {t('keys.batchNote')}
                      </>
                    )
                  },
                  {
                    key: 'group',
                    onClick: () => {
                      batchGroupOpen.value = true
                    },
                    label: (
                      <>
                        <AppstoreOutlined />{' '}
                        {t('keys.batchGroup')}
                      </>
                    )
                  }
                ]
              }}
            >
              <Button size={toolbarSize.value}>
                {t('keys.batchActions', {
                  count: selectedIds.value.length
                })}{' '}
                <DownOutlined />
              </Button>
            </Dropdown>
          ) : null}
          {selectedIds.value.length ? (
            <Button size={toolbarSize.value} danger icon={<DeleteOutlined />} onClick={() => removeSelected()}>
              {trashView.value
                ? t('keys.removePermanentCount', {
                    count: selectedIds.value.length
                  })
                : t('keys.removeCount', {
                    count: selectedIds.value.length
                  })}
            </Button>
          ) : null}
          <Divider orientation="vertical" style={{ margin: '0 2px' }} />
          <Checkbox
            checked={allVisibleSelected.value}
            indeterminate={someVisibleSelected.value}
            disabled={!filteredKeys.value.length}
            onChange={(event) => toggleSelectVisible(event.target.checked)}
          >
            {t('common.selectAll')}
          </Checkbox>
          {selectedIds.value.length ? (
            <>
              <span className="count-text">
                {t('keys.selectedCount', {
                  count: selectedIds.value.length
                })}
              </span>
              <Button
                type="link"
                size={toolbarSize.value}
                onClick={() => {
                  selectedIds.value = []
                }}
              >
                {t('common.clear')}
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {filteredKeys.value.length ? (
        <VirtualGrid
          key={displayMode.value}
          items={filteredKeys.value}
          itemKey={keyItemKey}
          itemExtra={keyItemExtra}
          minColumnWidth={350}
          singleColumn={displayMode.value === 'list'}
          gap={displayMode.value === 'list' ? 8 : 10}
          estimatedHeight={estimatedHeight[displayMode.value]}
          bufferRows={displayMode.value === 'card' ? 0 : 1}
          className={clsx(
            {
              'vg-cards': displayMode.value === 'card'
            },
            'key-grid'
          )}
        >
          {renderCard}
        </VirtualGrid>
      ) : trashView.value ? (
        <Empty description={store.trashedCount ? t('keys.trashNoMatch') : t('keys.trashEmpty')} className="empty">
          <Button onClick={() => toggleTrashView()}>{t('keys.backToList')}</Button>
        </Empty>
      ) : (
        <Empty description={store.count ? t('keys.noMatch') : t('keys.noKeys')} className="empty" />
      )}
      {cliTarget.value ? (
        <KiroCliConnectModal
          open={!!cliTarget.value}
          apiKey={cliTarget.value.key}
          displayKey={displayKey(cliTarget.value.key)}
          onOpenChange={(v) => !v && (cliTarget.value = null)}
        />
      ) : null}
      {addOpen.value ? (
        <AddApiKeyModal
          onClose={() => {
            addOpen.value = false
          }}
        />
      ) : null}
      {importOpen.value ? (
        <ImportApiKeysModal
          onClose={() => {
            importOpen.value = false
          }}
        />
      ) : null}
      {regionTarget.value ? (
        <KeyRegionModal
          region={regionValue.value}
          display={displayKey(regionTarget.value.key)}
          saving={savingRegion.value}
          onOk={() => submitRegion()}
          onCancel={() => {
            regionTarget.value = null
          }}
          onRegionChange={(event) => {
            regionValue.value = event
          }}
        />
      ) : null}
      {editOpen.value ? (
        <KeyNoteModal
          onOpenChange={(open) => {
            editOpen.value = open
          }}
          open={editOpen.value}
          note={editNote.value}
          onOk={() => submitEdit()}
          onNoteChange={(event) => {
            editNote.value = event
          }}
        />
      ) : null}
      {exportOpen.value ? (
        <ExportApiKeysModal
          open={exportOpen.value}
          selectedIds={selectedIds.value}
          onOpenChange={(event) => {
            exportOpen.value = event
          }}
        />
      ) : null}
      {modelsTarget.value ? (
        <ModelListModal
          subject={displayKey(modelsTarget.value.key)}
          load={loadKeyModels}
          onClose={() => {
            modelsTarget.value = null
          }}
        />
      ) : null}
      {batchDialog.value?.action === 'models' ? (
        <BatchKeyModelsModal keys={batchDialog.value.rows} onClose={closeBatch} />
      ) : null}
      {batchNoteOpen.value ? (
        <BatchNoteModal
          ids={selectedIds.value}
          entity="Key"
          placeholder={t('keys.batchNotePlaceholder')}
          saving={savingNote.value}
          onSubmit={applyBatchNote}
          onClose={() => {
            batchNoteOpen.value = false
          }}
        />
      ) : null}
      {contextMenu.target.value ? (
        <CardContextMenu
          open={contextMenu.state.open}
          x={contextMenu.state.x}
          y={contextMenu.state.y}
          items={contextMenuItems.value}
          onSelect={onContextMenu}
          onClose={contextMenu.hide}
        />
      ) : null}
      {batchQueryOpen.value ? (
        <BatchQueryModal
          fields={t('keys.batchQueryFields')}
          initial={batchQuery.value}
          placeholder={t('keys.batchQueryPlaceholder')}
          onSubmit={applyBatchQuery}
          onClose={() => {
            batchQueryOpen.value = false
          }}
        />
      ) : null}
      {batchGroupOpen.value || groupTarget.value ? (
        <GroupPickerModal
          api={groupApi}
          ids={groupPickIds.value}
          entity="Key"
          titleEntity="API Key"
          onClose={() => closeGroupPicker()}
          onManage={() => {
            groupManageOpen.value = true
          }}
        />
      ) : null}
      {groupManageOpen.value ? (
        <GroupManageModal
          api={groupApi}
          entity="Key"
          onClose={() => {
            groupManageOpen.value = false
          }}
        />
      ) : null}
      {batchDialog.value?.action === 'test' ? (
        <ApiKeyBatchTestModal keys={batchDialog.value.rows} onClose={closeBatch} />
      ) : null}
      {detailTarget.value ? (
        <ApiKeyDetailDrawer
          keyEntry={detailTarget.value}
          onClose={() => {
            detailTarget.value = null
          }}
          onTest={(entry) => {
            testTarget.value = entry
          }}
          onEdit={openEdit}
          onSelect={select}
        />
      ) : null}
      {testTarget.value ? (
        <ApiKeyTestModal
          keyEntry={testTarget.value}
          onClose={() => {
            testTarget.value = null
          }}
        />
      ) : null}
      {usageSubject.value ? (
        <UsageHistoryModal
          subject={usageSubject.value}
          onClose={() => {
            usageTarget.value = null
          }}
        />
      ) : null}
      {gatewayHistoryTarget.value ? (
        <GatewayHistoryModal
          keyEntry={gatewayHistoryTarget.value}
          metric={gatewayHistoryMetric.value}
          onClose={() => {
            gatewayHistoryTarget.value = null
          }}
        />
      ) : null}
      {gatewayConfirm.value ? (
        <Modal
          className="keys-view-dialog"
          open
          width={settingsStore.confirmWidth}
          keyboard={!gatewayConfirmBusy.value}
          closable={!gatewayConfirmBusy.value}
          okText={gatewayConfirmOkText.value}
          okButtonProps={{
            danger: gatewayConfirmDanger.value
          }}
          cancelButtonProps={{
            disabled: gatewayConfirmBusy.value
          }}
          confirmLoading={gatewayConfirmBusy.value}
          cancelText={t('common.cancel')}
          title={
            <span className="restart-title">
              <ExclamationCircleFilled style={{ color: '#faad14' }} /> {gatewayConfirmTitle.value}
            </span>
          }
          mask={{ closable: false }}
          onOk={() => submitGatewayConfirm()}
          onCancel={() => closeGatewayConfirm()}
        >
          <p className="gateway-confirm-text">{gatewayConfirmContent.value}</p>
        </Modal>
      ) : null}
      {restartPrompt.value || conflictPrompt.value ? (
        <GatewayResultModals
          restartPrompt={restartPrompt.value}
          restartPromptTitle={restartPromptTitle.value}
          restartPromptMessage={restartPromptMessage.value}
          restartingIde={restartingIde.value}
          conflict={conflictPrompt.value?.conflict}
          ports={store.data.ports}
          forcingTakeover={forcingTakeover.value}
          onDismissRestart={() => {
            restartPrompt.value = null
          }}
          onConfirmRestart={confirmRestart}
          onDismissConflict={() => {
            conflictPrompt.value = null
          }}
          onForceTakeover={forceTakeover}
        />
      ) : null}
      {retryOpen.value ? (
        <GatewayRetryModal
          open={retryOpen.value}
          onOpenChange={(event) => {
            retryOpen.value = event
          }}
        />
      ) : null}
      {configOpen.value ? (
        <GatewayPortsModal
          krs={configKrs.value}
          cps={configCps.value}
          saving={savingConfig.value}
          onOk={() => saveConfig()}
          onCancel={() => {
            configOpen.value = false
          }}
          onKrsChange={(port) => {
            configKrs.value = port
          }}
          onCpsChange={(event) => {
            configCps.value = event
          }}
        />
      ) : null}
    </div>
  )
})
