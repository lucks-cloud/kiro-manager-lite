import { useCardActions } from '@/hooks/useCardActions'
import { Divider, message, Tag, Button, Dropdown, Checkbox, Spin, Empty } from 'antd'
import { useMemo, useRef, useCallback, createElement } from 'react'
import { useDerived, useCell, useChange, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { lazyComponent } from '@/utils/lazyComponent'
import clsx from 'clsx'
import './AccountsView.css'
import { useClock } from '@/utils/now'
import {
  AppstoreOutlined,
  CodeOutlined,
  CrownOutlined,
  DeleteOutlined,
  DownOutlined,
  UploadOutlined,
  EditOutlined,
  FilterOutlined,
  InboxOutlined,
  KeyOutlined,
  PlusOutlined,
  RestOutlined,
  RollbackOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  BranchesOutlined,
  DownloadOutlined
} from '@ant-design/icons'
import AccountCard from '@/components/accounts/AccountCard'
import CardContextMenu, { type ContextMenuItem } from '@/components/common/CardContextMenu'
import ListAction from '@/components/common/ListAction'
import ListPanelButton from '@/components/common/ListPanelButton'
import BatchQueryButton from '@/components/common/BatchQueryButton'
import ToolbarMenuButton from '@/components/common/ToolbarMenuButton'
import TrashToggle from '@/components/common/TrashToggle'
import BatchQueryTag from '@/components/common/BatchQueryTag'
import SearchScopeInput, { type SearchScopeOption } from '@/components/common/SearchScopeInput'
import PrivacyToggleButton from '@/components/common/PrivacyToggleButton'
import { useRecentUsage } from '@/hooks/useRecentUsage'
import { useCardContextMenu } from '@/hooks/useCardContextMenu'
import { selectedRows, useListSelection } from '@/hooks/useListSelection'
import VirtualGrid, { type GridHandle } from '@/components/common/VirtualGrid'
import { freshAccount } from '@/utils/freshAccount'
import SortMenu from '@/components/common/SortMenu'
import { RECENT_SORT_FIELDS, SORT_FIELDS, sortList, useSortKey, type ListOrder, type SortField } from '@/utils/listSort'
import DisplayModeSelect from '@/components/common/DisplayModeSelect'
import { getAccountsStore, type AccountLoginAction } from '@/stores/accounts'
import { getSettingsStore } from '@/stores/settings'
import { displayEmail as maskedEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { NO_BATCH_QUERY_HITS, notifyBatchQueryResult } from '@/utils/batchQuery'
import { accountGroupApi } from '@/utils/groupApi'
import { toPlain } from '@/utils/ipc'
import { buildExportContent } from '@/utils/transfer'
import type { CliLoginOutcome } from '@/utils/kiroToolsCheck'
import { confirmDanger, confirmDelete, copyText } from '@/utils/ui'
import { notifyResult } from '@/utils/notify'
import { t, type MessageKey } from '@/i18n'
import { accountRefreshPlan } from '@shared/refreshPolicy'
import { errorMessage } from '@shared/errors'
import type {
  Account,
  AccountDisplayMode,
  KiroCliLoginResult,
  KiroModelInfo,
  SwitchAccountResult
} from '@shared/types'
const GroupPanel = lazyComponent(() => import('@/components/common/GroupPanel'))
const AccountFilterPanel = lazyComponent(() => import('@/components/accounts/AccountFilterPanel'))
const BatchQueryModal = lazyComponent(() => import('@/components/common/BatchQueryModal'))
const AddAccountModal = lazyComponent(() => import('@/components/accounts/AddAccountModal'))
const ImportAccountsFileModal = lazyComponent(() => import('@/components/accounts/ImportAccountsFileModal'))
const ImportAccountsTextModal = lazyComponent(() => import('@/components/accounts/ImportAccountsTextModal'))
const ExportAccountsModal = lazyComponent(() => import('@/components/accounts/ExportAccountsModal'))
const EditAccountModal = lazyComponent(() => import('@/components/accounts/EditAccountModal'))
const BatchNoteModal = lazyComponent(() => import('@/components/common/BatchNoteModal'))
const GroupPickerModal = lazyComponent(() => import('@/components/common/GroupPickerModal'))
const GroupManageModal = lazyComponent(() => import('@/components/common/GroupManageModal'))
const BatchCreateApiKeyModal = lazyComponent(() => import('@/components/accounts/BatchCreateApiKeyModal'))
const BatchSubscriptionModal = lazyComponent(() => import('@/components/accounts/BatchSubscriptionModal'))
const BatchModelsModal = lazyComponent(() => import('@/components/accounts/BatchModelsModal'))
const ModelListModal = lazyComponent(() => import('@/components/common/ModelListModal'))
const AccountDetailDrawer = lazyComponent(() => import('@/components/accounts/AccountDetailDrawer'))
const AccountTestModal = lazyComponent(() => import('@/components/accounts/AccountTestModal'))
const CreateApiKeyModal = lazyComponent(() => import('@/components/accounts/CreateApiKeyModal'))
const UsageHistoryModal = lazyComponent(() => import('@/components/accounts/UsageHistoryModal'))
const SubscriptionModal = lazyComponent(() => import('@/components/accounts/SubscriptionModal'))
const SwitchResultModal = lazyComponent(() => import('@/components/accounts/SwitchResultModal'))
const KiroToolsCheckModal = lazyComponent(() => import('@/components/accounts/KiroToolsCheckModal'))
/** 网格数据：账号卡片 + 末尾一张「添加账号」卡 */
type GridItem = Account | null
type BusyAction = AccountLoginAction | 'refresh-key' | 'refresh-usage' | 'portal'

const gridItemKey = (item: GridItem) => item?.id ?? '__add__'

/**
 * 一张带报错的卡片比同类卡片高出多少像素 = 报错行本身 + 它上面那道间距。
 *
 * 与 AccountCard 里 .error-line 的样式硬绑定，改那边的行高 / padding / 间距
 * 必须同步改这里，否则虚拟滚动算出的行高会和实际差一截：
 *   卡片   28（18 行高 + 上下 5px padding）+ 12（卡片竖向间距）= 40
 *   紧凑   28 + 8（紧凑模式收紧后的间距）= 36
 *   列表   24（padding 收成 3px）+ 8（折行间距，报错独占一行）= 32
 */
const ERROR_ROW_EXTRA: Record<AccountDisplayMode, number> = {
  card: 40,
  compact: 36,
  list: 32
}

/** 批量刷新结束提示的标题：按刷新种类与是否被终止取文案 key，显示时再翻译 */
const BATCH_RESULT_TITLES: Record<'refresh' | 'check' | 'both', Record<'done' | 'aborted', MessageKey>> = {
  refresh: {
    done: 'accounts.batchKeyDone',
    aborted: 'accounts.batchKeyAborted'
  },
  check: {
    done: 'accounts.batchUsageDone',
    aborted: 'accounts.batchUsageAborted'
  },
  both: {
    done: 'accounts.batchFullDone',
    aborted: 'accounts.batchFullAborted'
  }
}

export default observer(function AccountsView() {
  const accountsStore = getAccountsStore()
  const accountSelection = useMemo(
    () => ({
      get value() {
        return accountsStore.selectedIds
      },
      set value(ids: string[]) {
        accountsStore.selectedIds = ids
      }
    }),
    [accountsStore]
  )
  const settingsStore = getSettingsStore()

  /**
   * 工具栏那一排的控件尺寸：大尺寸下用标准尺寸，默认尺寸下仍用 small。
   * 写死 small 时，选了大尺寸后这排和上方的添加 / 导入 / 导出差两档，看着不像一个页面。
   */
  const toolbarSize = useDerived(() => settingsStore.toolbarSize)
  const addOpen = useCell(false)
  /** 导入拆成两个入口：拖拽文件、粘贴文本 */
  const importFileOpen = useCell(false)
  const importTextOpen = useCell(false)

  /** 「添加账号」弹窗里的导入入口：它会先关掉自己，这里只负责打开对应的导入弹窗 */
  function openImport(kind: 'file' | 'text'): void {
    if (kind === 'file') importFileOpen.value = true
    else importTextOpen.value = true
  }
  const exportOpen = useCell(false)
  /** 右键「导出」指定的账号；为 null 时导出弹窗按工具栏规则（勾选项或全部） */
  const exportIds = useCell<string[] | null>(null)
  /** 导出弹窗实际的目标：右键指定优先，否则用列表勾选 */
  const exportSelectedIds = useDerived(() => exportIds.value ?? accountsStore.selectedIds)

  /** 工具栏导出：清掉右键指定，走勾选/全部规则 */
  function openExport(): void {
    exportIds.value = null
    exportOpen.value = true
  }
  const batchNoteOpen = useCell(false)
  const batchGroupOpen = useCell(false)
  type BatchAction = 'apikey' | 'subscription' | 'models'
  const batchDialog = useSnapshot<{ action: BatchAction; rows: Account[] } | null>(null)

  const editTarget = useSnapshot<Account | null>(null)
  const detailTarget = useSnapshot<Account | null>(null)
  const testTarget = useSnapshot<Account | null>(null)
  const apiKeyTarget = useSnapshot<Account | null>(null)
  const usageTarget = useSnapshot<Account | null>(null)
  /** 每个账号当前进行中的操作 key，用于只给被点的按钮加载态 */
  const rowBusy = useSnapshot<ReadonlyMap<string, BusyAction>>(new Map())
  const sortOrder = useMemo<ListOrder>(() => ({}), [])
  const sortKey = useSortKey('kal:accounts-sort', SORT_FIELDS)

  /**
   * 密钥刷新与用量刷新各走一条通道，可以同时跑；自动刷新与手动批量刷新共用 runBatch，
   * 所以这里能同时覆盖两种触发方式。菜单里正在跑的那项置灰，另一项仍可点。
   */
  const keyRefreshing = useDerived(() => accountsStore.tasks.key.running)
  const usageRefreshing = useDerived(() => accountsStore.tasks.usage.running)
  const fullRefreshing = useDerived(() => accountsStore.fullRefreshRunning)
  const refreshing = useDerived(() => keyRefreshing.value || usageRefreshing.value)

  /** 菜单按钮上直接反映正在跑的任务，不必展开菜单才知道进度 */
  const refreshButtonText = useDerived(() => {
    if (fullRefreshing.value) return t('accounts.refreshingFull')
    if (keyRefreshing.value && usageRefreshing.value) return t('accounts.refreshingKeyAndUsage')
    if (keyRefreshing.value) return t('accounts.refreshingKey')
    if (usageRefreshing.value) {
      const count = accountsStore.selectedIds.length
      return count
        ? t('accounts.refreshingUsageCount', {
            count
          })
        : t('accounts.refreshingUsage')
    }
    return t('accounts.refreshAll', {
      suffix: batchScopeSuffix.value
    })
  })
  const stats = useDerived(() => accountsStore.stats)
  const filterOpen = useCell(false)
  useClock(() => (filterOpen.value || accountsStore.filter.tokenStates.length ? 'countdown' : 'calendar'))
  const groupOpen = useCell(false)
  const groupManageOpen = useCell(false)

  /** 打开分组管理弹窗：先收起筛选浮层，免得两层叠在一起 */
  function openGroupManage(): void {
    groupOpen.value = false
    groupManageOpen.value = true
  }

  /** 筛选面板里生效的条件数量，显示在筛选按钮的角标上 */
  const activeFilterCount = useDerived(() => {
    const f = accountsStore.filter
    return (
      f.statuses.length +
      f.subscriptions.length +
      f.idps.length +
      f.tokenStates.length +
      // 分组筛选另有独立按钮与角标，这里不重复计入，只在「清除筛选」时一并清掉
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
  function clearFilter(): void {
    accountsStore.applyFilter({
      search: accountsStore.filter.search
    })
  }

  /** 隐私打码：与设置页同一个开关，按字段生效；工具栏上的开关与打码范围见 PrivacyToggleButton */
  const { maskAccount } = getPrivacy()

  /** 展示形态：卡片 / 紧凑卡片 / 列表，和隐私打码一样持久化在设置里 */
  const displayMode = useDerived(() => settingsStore.settings.accountDisplayMode)
  function setDisplayMode(mode: AccountDisplayMode): void {
    void settingsStore.update({
      accountDisplayMode: mode
    })
  }

  /** 分组读写门面：面板与批量弹窗都用它，屏蔽「账号同步写 / Key 走 IPC」的差异 */
  const groupApi = accountGroupApi()
  function toggleGroupFilter(id: string): void {
    const list = accountsStore.filter.groupIds
    accountsStore.filter.groupIds = list.includes(id) ? list.filter((v) => v !== id) : [...list, id]
  }

  /** 搜索范围：默认智能搜索（邮箱 + 昵称 + 备注），也可以只搜某一个字段 */
  const searchScopes = useDerived<SearchScopeOption<typeof accountsStore.filter.searchScope>[]>(() => [
    {
      value: 'all',
      label: t('accounts.searchSmart'),
      placeholder: t('accounts.searchAllPlaceholder')
    },
    {
      value: 'email',
      label: t('common.email'),
      placeholder: t('accounts.searchEmailPlaceholder')
    },
    {
      value: 'nickname',
      label: t('accounts.nickname'),
      placeholder: t('accounts.searchNicknamePlaceholder')
    },
    {
      value: 'note',
      label: t('common.note'),
      placeholder: t('accounts.searchNotePlaceholder')
    }
  ])

  // 批量查询
  const batchQueryOpen = useCell(false)

  /** 命中 / 未找到的统计，口径见 store 的 batchQuery（只看当前所在的一边，不受其它筛选影响） */
  const batchQueryHits = useDerived(() => accountsStore.batchQuery ?? NO_BATCH_QUERY_HITS)
  function applyBatchQuery(values: string[]): void {
    accountsStore.filter.queries = values
    batchQueryOpen.value = false
    notifyBatchQueryResult(values.length, batchQueryHits.value)
  }

  /**
   * 右键「设置备注 / 设置分组」只作用于那一个账号，和批量入口共用同一个弹窗。
   * 有值时弹窗的目标就是它，否则是全部勾选项。
   */
  const noteTarget = useSnapshot<Account | null>(null)
  const groupTarget = useSnapshot<Account | null>(null)
  const noteIds = useDerived(() => (noteTarget.value ? [noteTarget.value.id] : accountsStore.selectedIds))
  const groupPickIds = useDerived(() => (groupTarget.value ? [groupTarget.value.id] : accountsStore.selectedIds))
  function closeNote(): void {
    batchNoteOpen.value = false
    noteTarget.value = null
  }
  function closeGroupPicker(): void {
    batchGroupOpen.value = false
    groupTarget.value = null
  }

  /** 批量备注：覆盖式改写所选账号的备注，留空即清空 */
  function applyBatchNote(note: string): void {
    const changed = accountsStore.setNoteForAccounts(noteIds.value, note)
    message.success(
      note.trim()
        ? t('accounts.noteSet', {
            count: changed
          })
        : t('accounts.noteCleared', {
            count: changed
          })
    )
    closeNote()
  }

  /**
   * 有了这个值，虚拟滚动就只给「真的有报错卡片」的那一行加高，
   * 而不是一见到报错就把所有行一起抬高。
   */
  const errorRowExtra = ERROR_ROW_EXTRA[displayMode.value]
  const gridItemExtra = useCallback((item: GridItem) => (item?.lastError ? errorRowExtra : 0), [errorRowExtra])

  // 行高只用于估算屏外空间，已挂载的行会根据内容重新测量。
  const estimatedHeight = {
    card: 344,
    compact: 219,
    list: 74
  } satisfies Record<AccountDisplayMode, number>

  /*
   * 最近积分用量：选择近期用量排序时向主进程批量取。
   * 账号数据整组替换即表示有刷新结果写回（用量可能变了），据此重取。
   */
  const recentUsage = useRecentUsage({
    sortKey,
    subjectIds: () => accountsStore.accounts.map((a) => a.id),
    version: () => accountsStore.accounts
  })

  /** 排序取值：重置取剩余天数，Token 取 access token 过期时刻 */
  function accountSortValue(account: Account, field: SortField): number | string | undefined {
    if (field === 'email') return account.email
    // 没有积分变化记录的账号算缺值，排到最后；有记录但这段时间没消耗的是 0
    if (RECENT_SORT_FIELDS.includes(field)) return recentUsage.valueOf(account.id, field)
    // 没拉到过额度（limit 为 0）的账号三项积分都算缺值，排到最后
    const synced = account.usage.limit > 0
    if (field === 'usage') return synced ? account.usage.percentUsed : undefined
    if (field === 'usedCredits') return synced ? account.usage.current : undefined
    if (field === 'remainingCredits') return synced ? account.usage.limit - account.usage.current : undefined
    if (field === 'reset') return account.subscription.daysRemaining ?? undefined
    if (field === 'token') return account.credentials.expiresAt || undefined
    return undefined
  }

  // IDE 和 CLI 账号置顶，IDE 优先。
  const sorted = useDerived(() =>
    sortList(
      accountsStore.filtered,
      sortKey.value,
      accountSortValue,
      (a) => a.createdAt || 0,
      (a) => Number(!!a.isActive) * 2 + Number(!!a.isActiveCli),
      sortOrder
    )
  )

  // Keep account references intact during background updates. The final
  // add tile is the only synthetic item, and is omitted in the trash.
  const gridItems = useDerived<readonly GridItem[]>(() =>
    accountsStore.trashView ? sorted.value : [...sorted.value, null]
  )

  const gridRef = useRef<GridHandle>(null)

  // 只在搜索、筛选、排序或回收站切换时回顶，自动刷新整批替换账号时保留滚动位置。
  const scrollResetKey = useDerived(() =>
    JSON.stringify([accountsStore.filter, sortKey.value, accountsStore.trashView])
  )
  useChange(scrollResetKey.value, () => gridRef.current?.scrollToTop())

  // 页头「IDE / Kiro CLI 当前」标签点进来：打开对应账号的详情抽屉
  useChange(accountsStore.detailRequest, (req) => {
    if (!req) return
    const account = accountsStore.get(req.id)
    if (account) detailTarget.value = account
  })

  /**
   * 勾选：全选 / 半选状态、单击与 Shift 范围勾选、Ctrl / Cmd + A 勾选当前筛选结果（见 useListSelection）。
   * 勾选的 id 存在 store 里。
   *
   * batchScopeSuffix 是批量刷新按钮的范围后缀：有勾选时只刷勾选的账号，把数量带到按钮上。
   * 取全部勾选数（含被筛选挡住的），与 batch() 实际处理的条数、「批量操作（N个）」一致。
   */
  const {
    selectedSet: selectedIdSet,
    allVisibleSelected,
    someVisibleSelected,
    batchScopeSuffix,
    toggleSelect,
    toggleSelectVisible
  } = useListSelection<Account>({
    selectedIds: accountSelection,
    items: sorted
  })
  const batchTargets = useDerived(() => selectedRows(sorted.value, accountsStore.sideAccounts, selectedIdSet.value))

  // 打开弹窗时固定本次目标和顺序，后台刷新不再反复扫描整张表。
  function openBatch(action: BatchAction): void {
    batchDialog.value = { action, rows: batchTargets.value }
  }
  function closeBatch(): void {
    batchDialog.value = null
  }

  function displayEmail(email: string): string {
    return maskedEmail(email, maskAccount('email'))
  }
  function setBusy(id: string, action?: BusyAction): void {
    const next = new Map(rowBusy.value)
    if (action) next.set(id, action)
    else next.delete(id)
    rowBusy.value = next
  }
  async function withBusy(id: string, action: BusyAction, fn: () => Promise<void>): Promise<void> {
    setBusy(id, action)
    try {
      await fn()
    } finally {
      setBusy(id, undefined)
    }
  }
  async function refreshKey(account: Account): Promise<void> {
    await withBusy(account.id, 'refresh-key', async () => {
      const res = await accountsStore.refreshToken(account.id)
      notifyResult(res, {
        success: res.syncedToIde ? t('accounts.keyRefreshedSynced') : t('accounts.keyRefreshed'),
        failPrefix: t('accounts.keyRefreshFailed')
      })
    })
  }
  async function refreshUsage(account: Account): Promise<void> {
    await withBusy(account.id, 'refresh-usage', async () => {
      const res = await accountsStore.checkStatus(account.id)
      notifyResult(res, {
        success: t('accounts.usageRefreshed'),
        failPrefix: t('accounts.usageRefreshFailedPrefix')
      })
    })
  }

  /**
   * 用该账号凭证在私密窗口打开官网后台，与详情抽屉走同一个通道。
   * 官网靠注入的 AccessToken cookie 认身份，token 过期打开就是未登录，所以先按需续期一次。
   */
  async function openPortal(account: Account): Promise<void> {
    await withBusy(account.id, 'portal', async () => {
      try {
        const res = await window.api.openAccountPortal(toPlain(await freshAccount(account)))
        if (!res.success) message.error(res.error || t('accounts.openPortalFailed'))
      } catch (cause) {
        message.error(errorMessage(cause))
      }
    })
  }

  /**
   * 点订阅标签要看的账号。
   * 查询与分流（开账单页 / 列档位 / 报错重试）都在弹窗里做，这里只负责挂弹窗，
   * 于是「点了就有反应」，不用先在卡片上干等一个小转圈。
   */
  const subscriptionTarget = useSnapshot<Account | null>(null)

  /**
   * 复制凭证 JSON。
   *
   * 内容直接复用导出弹窗的精简 JSON 格式（buildExportContent 的 'oidc' 分支），
   * 两处保持同一份字段定义：以后加字段只改 transfer.ts，不会出现「导出有、复制没有」。
   * 结果是单元素数组，能原样粘进批量添加，也被各家管理器认。
   */
  function copyToken(account: Account): void {
    const { accessToken, refreshToken, clientId, clientSecret } = account.credentials
    if (!accessToken && !refreshToken && !clientId && !clientSecret) {
      return void message.warning(t('accounts.noCredentialsToCopy'))
    }
    const content = buildExportContent('oidc', [account], {
      includeCredentials: true,
      appVersion: settingsStore.appInfo?.version ?? '1.0.0',
      groups: accountsStore.groups
    })
    copyText(content, t('accounts.credentialsCopied'))
  }
  const switchResult = useCell<SwitchAccountResult | null>(null)
  const switchLabel = useCell('')
  const switchModalOpen = useCell(false)
  async function switchTo(account: Account): Promise<void> {
    await withBusy(account.id, 'switch', async () => {
      const res = await accountsStore.switchTo(account.id)
      if (!res.ok || !res.result)
        return void message.error(
          t('accounts.switchFailed', {
            error: res.error
          })
        )
      switchResult.value = res.result
      switchLabel.value = accountLabel(account)
      switchModalOpen.value = true
    })
  }

  /** 展示用的账号名：昵称被打码时不显示昵称，只留（按设置打码或不打码的）邮箱 */
  function accountLabel(account: Account): string {
    const email = displayEmail(account.email)
    if (!account.nickname || maskAccount('nickname')) return email
    return t('accounts.accountLabelWithNickname', {
      nickname: account.nickname,
      email
    })
  }

  /** 同时登录前检查 CLI 是否已安装，避免两端账号不一致。 */
  const cliLogin = useCell<{
    account: Account
    mode: 'cli' | 'all'
  } | null>(null)
  function loginToCli(account: Account): void {
    cliLogin.value = {
      account,
      mode: 'cli'
    }
  }
  function loginAll(account: Account): void {
    cliLogin.value = {
      account,
      mode: 'all'
    }
  }

  /**
   * 弹窗标题下那句话，账号名加粗。整句写在一条文案里（各语言语序不同），
   * 按文案里的 {account} 拆成前后两段交给弹窗。
   */
  function leadOf(key: MessageKey, account: string): NonNullable<CliLoginOutcome['lead']> {
    const [before = '', after = ''] = t(key).split('{account}')
    return {
      before,
      strong: account,
      after
    }
  }

  /** 交给弹窗执行的登录动作：按模式登录，并把结果整理成弹窗要显示的样子 */
  async function runCliLogin(): Promise<CliLoginOutcome> {
    const target = cliLogin.value
    if (!target)
      return {
        status: 'error',
        title: t('accounts.noAccountToLogin'),
        paths: []
      }
    const { account, mode } = target
    let outcome: CliLoginOutcome = {
      status: 'error',
      title: t('accounts.cliLoginFailed'),
      paths: []
    }
    await withBusy(account.id, mode === 'cli' ? 'cli-login' : 'login-all', async () => {
      outcome = mode === 'cli' ? await doLoginToCli(account) : await doLoginAll(account)
    })
    return outcome
  }
  async function doLoginToCli(account: Account): Promise<CliLoginOutcome> {
    const res = await accountsStore.loginToCli(account.id)
    if (!res.ok || !res.result) {
      return {
        status: 'error',
        title: t('accounts.cliLoginFailed'),
        lead: leadOf('accounts.cliLoginFailedLead', accountLabel(account)),
        alert: {
          type: 'error',
          message: String(res.error ?? t('accounts.unknownError'))
        },
        paths: []
      }
    }
    return cliOutcome(account, res.result, false)
  }

  /** IDE 登录成功后再写入 CLI。 */
  async function doLoginAll(account: Account): Promise<CliLoginOutcome> {
    const label = accountLabel(account)
    const ide = await accountsStore.switchTo(account.id)
    if (!ide.ok || !ide.result) {
      return {
        status: 'error',
        title: t('accounts.ideLoginFailed'),
        lead: leadOf('accounts.ideLoginFailedLead', label),
        alert: {
          type: 'error',
          message: String(ide.error ?? t('accounts.unknownError'))
        },
        paths: []
      }
    }
    const cli = await accountsStore.loginToCli(account.id)
    if (!cli.ok || !cli.result) {
      return {
        status: 'warning',
        title: t('accounts.ideOkCliFailed'),
        lead: leadOf('accounts.ideOkCliFailedLead', label),
        alert: {
          type: 'error',
          message: t('accounts.cliFailedReason', {
            error: cli.error ?? t('accounts.unknownError')
          })
        },
        paths: []
      }
    }
    return cliOutcome(account, cli.result, true)
  }

  /** 把 CLI 写入结果整理成弹窗内容：whoami 校验通过为成功，未通过为警告 */
  function cliOutcome(account: Account, r: KiroCliLoginResult, withIde: boolean): CliLoginOutcome {
    const paths = [
      {
        label: t('accounts.cliCredentialStore'),
        path: r.dbPath
      }
    ]
    if (r.backupPath)
      paths.push({
        label: t('accounts.cliCredentialBackup'),
        path: r.backupPath
      })
    return {
      status: r.verified ? 'success' : 'warning',
      title: r.verified ? t('accounts.loginSucceeded') : t('accounts.writtenButUnverified'),
      lead: leadOf(withIde ? 'accounts.cliWrittenLeadBoth' : 'accounts.cliWrittenLead', accountLabel(account)),
      alert: r.verified
        ? {
            type: 'success',
            message: r.accountType
              ? t('accounts.cliVerifiedWithType', {
                  type: r.accountType
                })
              : t('accounts.cliVerified')
          }
        : {
            type: 'warning',
            message: t('accounts.cliVerifyFailed', {
              error: r.verifyError || t('accounts.cliWhoamiNoResult')
            }),
            description: t('accounts.cliVerifyFailedHint')
          },
      paths,
      tip: t('accounts.cliEffectiveTip')
    }
  }
  function clearDeletedAccountUi(ids: string[]): void {
    const deleted = new Set(ids)
    if (editTarget.value && deleted.has(editTarget.value.id)) editTarget.value = null
    if (detailTarget.value && deleted.has(detailTarget.value.id)) detailTarget.value = null
    if (testTarget.value && deleted.has(testTarget.value.id)) testTarget.value = null
    if (usageTarget.value && deleted.has(usageTarget.value.id)) usageTarget.value = null
    if (rowBusy.value.size) {
      const next = new Map(rowBusy.value)
      for (const id of next.keys()) if (deleted.has(id)) next.delete(id)
      rowBusy.value = next
    }
  }

  /** 放入 / 移出回收站，统一提示 */
  function moveToTrash(ids: string[], trashed: boolean): void {
    const result = accountsStore.setTrashed(ids, trashed)
    if (result.error) return void message.error(result.error)
    clearDeletedAccountUi(ids)
    message.success(
      trashed
        ? t('accounts.movedToTrash', {
            count: result.changed
          })
        : t('accounts.restoredFromTrash', {
            count: result.changed
          })
    )
  }

  /** 正常列表支持移入回收站，回收站内仅提供彻底删除。 */
  function confirmRemove(ids: string[], title: string, content: React.ReactNode): void {
    const doRemove = async (): Promise<void> => {
      const result = await accountsStore.removeAccounts(ids)
      if (result.error) return void message.error(result.error)
      if (!result.removed) return void message.warning(t('accounts.accountGone'))
      clearDeletedAccountUi(ids)
      message.success(
        ids.length === 1
          ? t('accounts.deleted')
          : t('accounts.deletedCount', {
              count: result.removed
            })
      )
    }
    confirmDelete({
      title,
      content,
      onOk: doRemove,
      onTrash: accountsStore.trashView ? undefined : () => moveToTrash(ids, true)
    })
  }
  function removeOne(account: Account): void {
    const inTrash = accountsStore.trashView
    // 关了删除确认时照旧直接删；放入回收站要走确认框里的按钮或右键菜单
    if (!settingsStore.settings.confirmBeforeDelete) {
      void accountsStore.removeAccounts([account.id]).then((result) => {
        if (result.error) return void message.error(result.error)
        clearDeletedAccountUi([account.id])
        message.success(t('accounts.deleted'))
      })
      return
    }
    const name = displayEmail(account.email)
    confirmRemove(
      [account.id],
      inTrash ? t('accounts.deletePermanentTitle') : t('accounts.deleteTitle'),
      createElement('span', {}, [
        inTrash
          ? t('accounts.deletePermanentContent', {
              name
            })
          : t('accounts.deleteContent', {
              name
            })
      ])
    )
  }
  function removeSelected(): void {
    const ids = [...accountsStore.selectedIds]
    if (ids.length === 0) return void message.info(t('accounts.selectAccountFirst'))
    const inTrash = accountsStore.trashView
    const count = ids.length
    confirmRemove(
      ids,
      inTrash
        ? t('accounts.deleteManyPermanentTitle', {
            count
          })
        : t('accounts.deleteManyTitle', {
            count
          }),
      inTrash ? t('accounts.deleteManyPermanentContent') : t('accounts.deleteManyContent')
    )
  }

  // 回收站

  /** 进出回收站时清空勾选：两边条目互不可见，勾选状态跨视图没有意义 */
  function toggleTrashView(): void {
    accountsStore.trashView = !accountsStore.trashView
    accountsStore.selectedIds = []
  }

  // 右键菜单

  const normalMenu = useDerived<ContextMenuItem[]>(() => [
    {
      key: 'note',
      label: t('accounts.menuSetNote'),
      icon: EditOutlined
    },
    {
      key: 'group',
      label: t('accounts.menuSetGroup'),
      icon: AppstoreOutlined
    },
    {
      key: 'apikey',
      label: t('accounts.menuCreateApiKey'),
      icon: KeyOutlined
    },
    {
      key: 'subscription',
      label: t('accounts.menuSubscription'),
      icon: CrownOutlined
    },
    {
      key: 'models',
      label: t('accounts.menuListModels'),
      icon: BranchesOutlined
    },
    {
      key: 'export',
      label: t('common.export'),
      icon: UploadOutlined,
      divided: true
    },
    {
      key: 'trash',
      label: t('accounts.menuTrash'),
      icon: RestOutlined,
      divided: true
    },
    {
      key: 'remove',
      label: t('accounts.menuRemove'),
      icon: DeleteOutlined,
      danger: true
    }
  ])

  /** 「查询可用模型」弹窗对应的账号 */
  const modelsTarget = useSnapshot<Account | null>(null)

  /** 非 IDE 当前登录的账号 Token 多半已过期，按需续一次再拉 */
  async function loadAccountModels(): Promise<KiroModelInfo[]> {
    const target = modelsTarget.value
    if (!target) return []
    const account = await freshAccount(target, undefined, {
      upstream: true
    })
    const res = await accountsStore.listModels(account)
    if (!res.success) throw new Error(res.error || t('accounts.listModelsFailed'))
    return res.data ?? []
  }
  const trashMenu = useDerived<ContextMenuItem[]>(() => [
    {
      key: 'restore',
      label: t('accounts.menuRestore'),
      icon: RollbackOutlined
    },
    {
      key: 'remove',
      label: t('accounts.menuRemovePermanent'),
      icon: DeleteOutlined,
      danger: true,
      divided: true
    }
  ])

  /** 整页只有一个右键菜单实例；作用目标与高亮规则见 useCardContextMenu */
  const contextMenu = useCardContextMenu<Account>({
    selectedIds: accountSelection
  })
  const menuTargetIds = contextMenu.targetIds
  const contextIds = contextMenu.highlight

  const cardActions = useCardActions({
    onToggleSelect: toggleSelect,
    onDetailPress: AccountDetailDrawer.preloadOnPress,
    onDetail: (account: Account) => (detailTarget.value = account),
    onCreateApiKey: (account: Account) => (apiKeyTarget.value = account),
    onPortal: openPortal,
    onSubscription: (account: Account) => (subscriptionTarget.value = account),
    onEdit: (account: Account) => (editTarget.value = account),
    onRemove: removeOne,
    onSwitch: switchTo,
    onCliLogin: loginToCli,
    onLoginAll: loginAll,
    onLogout: logoutIde,
    onLogoutCli: logoutCli,
    onRefreshKey: refreshKey,
    onRefreshUsage: refreshUsage,
    onCopyToken: copyToken,
    onTest: (account: Account) => (testTarget.value = account),
    onUsage: (account: Account) => (usageTarget.value = account),
    onContextMenu: contextMenu.show
  })
  const renderCard = useCallback(
    ({ item }: { item: GridItem }) =>
      item ? (
        <AccountCard
          account={item}
          selected={selectedIdSet.value.has(item.id)}
          contextActive={contextIds.value.has(item.id)}
          busyAction={rowBusy.value.get(item.id)}
          mode={displayMode.value}
          {...cardActions}
        />
      ) : (
        <button
          className={clsx('add-card', {
            'add-card-row': displayMode.value === 'list'
          })}
          onClick={() => {
            addOpen.value = true
          }}
        >
          <PlusOutlined className="add-card-icon" />
          <span className="add-card-title">{t('accounts.addAccount')}</span>
          <span className="add-card-sub muted">{t('accounts.addCardSub')}</span>
        </button>
      ),
    [cardActions, displayMode, selectedIdSet, contextIds, rowBusy, addOpen]
  )

  /** 作用于多项时，菜单文案带上数量 */
  const contextMenuItems = useDerived<ContextMenuItem[]>(() => {
    const base = accountsStore.trashView ? trashMenu.value : normalMenu.value
    const count = menuTargetIds.value.length
    if (count <= 1) return base
    return base.map((item) => ({
      ...item,
      label:
        item.key === 'remove'
          ? accountsStore.trashView
            ? t('accounts.menuRemoveSelectedPermanent', {
                count
              })
            : t('accounts.menuRemoveSelected', {
                count
              })
          : t('accounts.menuWithCount', {
              label: item.label,
              count
            })
    }))
  })
  function onContextMenu(key: string): void {
    const account = contextMenu.target.value
    if (!account) return
    const ids = menuTargetIds.value.length ? menuTargetIds.value : [account.id]
    // 多项时勾选集合就是这批目标（见 useCardContextMenu），直接复用各个批量入口
    const multi = ids.length > 1
    if (key === 'note') multi ? (batchNoteOpen.value = true) : (noteTarget.value = account)
    else if (key === 'group') multi ? (batchGroupOpen.value = true) : (groupTarget.value = account)
    else if (key === 'apikey') multi ? openBatch('apikey') : (apiKeyTarget.value = account)
    else if (key === 'subscription') {
      multi ? openBatch('subscription') : (subscriptionTarget.value = account)
    } else if (key === 'models') {
      // 多个账号走批量获取（按模型数量归类），单个直接看模型详情
      multi ? openBatch('models') : (modelsTarget.value = account)
    } else if (key === 'export') {
      exportIds.value = [...ids]
      exportOpen.value = true
    } else if (key === 'trash') moveToTrash([...ids], true)
    else if (key === 'restore') moveToTrash([...ids], false)
    else if (key === 'remove') multi ? removeSelected() : removeOne(account)
  }

  /** 标题栏显示批量任务进度和终止入口，完成时统一提示。 */
  async function batch(kind: 'refresh' | 'check' | 'both'): Promise<void> {
    const isFullRun = !accountsStore.selectedIds.length
    const scope = isFullRun ? sorted.value : batchTargets.value

    // 对额度耗尽的账号分别应用密钥和用量策略，两个步骤均禁用时跳过该账号。
    const { skipExhaustedAccountKey, skipExhaustedAccountUsage } = settingsStore.settings
    const skip = {
      key: skipExhaustedAccountKey,
      usage: skipExhaustedAccountUsage
    }
    const want = {
      key: kind !== 'check',
      usage: kind !== 'refresh'
    }
    const now = Date.now()
    let invalid = 0
    let exhausted = 0
    const only = new Map<string, 'key' | 'usage'>()
    const ids: string[] = []
    for (const account of scope) {
      if (!isFullRun) {
        ids.push(account.id)
        continue
      }
      const plan = accountRefreshPlan(account, want, skip, now)
      if (!plan.key && !plan.usage) {
        if (plan.reason === 'invalid') invalid++
        else exhausted++
        continue
      }
      // 还有步骤要做却带着 exhausted：只会是密钥与积分一起刷、因额度用完去掉了其中一步
      if (plan.reason === 'exhausted') only.set(account.id, plan.key ? 'key' : 'usage')
      ids.push(account.id)
    }
    if (ids.length === 0) {
      const parts = [
        invalid
          ? t('accounts.skipInvalidCount', {
              count: invalid
            })
          : '',
        exhausted
          ? t('accounts.skipExhaustedCount', {
              count: exhausted
            })
          : ''
      ].filter(Boolean)
      return void message.info(
        parts.length
          ? t('accounts.allSkipped', {
              reasons: parts.join(t('accounts.clauseSeparator'))
            })
          : t('accounts.nothingToRun')
      )
    }

    // 节奏只受批量并发与频率限制约束（设置 → 账号刷新）
    const res = await accountsStore.runBatch(ids, kind, undefined, 'manual', only)

    // 全量刷新完成后重置自动任务间隔，中止时保留计划。
    if (isFullRun && !res.aborted) {
      if (kind !== 'check') accountsStore.scheduleKeyRefresh()
      if (kind !== 'refresh') accountsStore.scheduleUsageRefresh()
    }

    // 密钥与积分一起刷时，额度用完、只做了一步的账号没被跳过，单独说明它们少刷了哪一步
    const keyOnly = [...only.values()].filter((step) => step === 'key').length
    const usageOnly = only.size - keyOnly
    const skipped = invalid + exhausted
    const skippedText =
      (skipped
        ? t('accounts.batchSkippedSuffix', {
            count: skipped
          })
        : '') +
      (keyOnly
        ? t('accounts.batchKeyOnlySuffix', {
            count: keyOnly
          })
        : '') +
      (usageOnly
        ? t('accounts.batchUsageOnlySuffix', {
            count: usageOnly
          })
        : '')
    const title = t(BATCH_RESULT_TITLES[kind][res.aborted ? 'aborted' : 'done'])
    const counts = {
      title,
      success: res.success,
      failed: res.failed,
      skipped: skippedText
    }
    if (res.failed) {
      message.warning(t('accounts.batchResultWithFailed', counts))
      console.warn(res.messages)
    } else if (res.aborted) {
      message.info(t('accounts.batchResult', counts))
    } else {
      message.success(t('accounts.batchResult', counts))
    }
  }

  /**
   * 详情抽屉与首页发来的登录 / 退出动作：和卡片下拉走同一套处理，
   * 安装检测、切号结果弹窗与卡片上的转圈在两处完全一致。
   */
  function runLoginAction(action: AccountLoginAction, account: Account): void {
    if (action === 'switch') void switchTo(account)
    else if (action === 'cli-login') loginToCli(account)
    else if (action === 'login-all') loginAll(account)
    else if (action === 'logout') logoutIde(account)
    else logoutCli(account)
  }

  // 首页详情抽屉里点了登录 / 退出：跳到本页后在这里执行，首次挂载时也要消费已有的请求
  useChange(
    accountsStore.loginRequest,
    (req) => {
      if (!req) return
      accountsStore.clearLoginRequest()
      const account = accountsStore.get(req.id)
      if (account) runLoginAction(req.action, account)
    },
    true
  )

  /**
   * 退出 IDE 登录。入口只在账号卡片上，因此 account 必传。
   * 实际动作与账号无关（清空整个 sso cache 目录），account 只用于弹窗标题和行级加载态。
   */
  function logoutIde(account: Account): void {
    confirmDanger({
      title: t('accounts.logoutIdeTitle', {
        email: displayEmail(account.email)
      }),
      content: t('accounts.logoutIdeContent'),
      okText: t('accounts.continue'),
      onOk: async () => {
        setBusy(account.id, 'logout')
        try {
          const res = await accountsStore.logoutIde()
          notifyResult(res, {
            success: t('accounts.logoutIdeDone', {
              count: res.deleted
            })
          })
        } finally {
          setBusy(account.id, undefined)
        }
      }
    })
  }

  /**
   * 退出 Kiro CLI / KiroCrew 登录。
   * 清空本机 kiro-cli 凭证库（钥匙串 + data.sqlite3），已运行的 kiro-cli / KiroCrew
   * 下次读取凭证时即为未登录；account 用于弹窗标题与行级加载态。
   */
  function logoutCli(account: Account): void {
    confirmDanger({
      title: t('accounts.logoutCliTitle', {
        email: displayEmail(account.email)
      }),
      content: t('accounts.logoutCliContent'),
      okText: t('accounts.continue'),
      onOk: async () => {
        setBusy(account.id, 'logout-cli')
        try {
          const res = await accountsStore.logoutCli()
          notifyResult(res, {
            success: t('accounts.logoutCliDone')
          })
        } finally {
          setBusy(account.id, undefined)
        }
      }
    })
  }
  return (
    <div className="accounts-page">
      <div className="accounts-header">
        <div className="toolbar">
          <BatchQueryButton
            count={accountsStore.filter.queries.length}
            label={t('accounts.batchQuery')}
            onClick={() => {
              batchQueryOpen.value = true
            }}
          />
          <SearchScopeInput
            value={accountsStore.filter.search}
            scope={accountsStore.filter.searchScope}
            options={searchScopes.value}
            onValueChange={(value) => {
              accountsStore.filter.search = value
            }}
            onScopeChange={(event) => {
              accountsStore.filter.searchScope = event
            }}
          />
          {accountsStore.filter.queries.length ? (
            <BatchQueryTag
              total={accountsStore.filter.queries.length}
              hits={batchQueryHits.value.hits}
              missing={batchQueryHits.value.missing}
              onEdit={() => {
                batchQueryOpen.value = true
              }}
              onClear={() => {
                accountsStore.filter.queries = []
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
            {t('accounts.addAccount')}
          </ListAction>
          <ToolbarMenuButton
            icon={<DownloadOutlined />}
            menu={{
              items: [
                {
                  key: 'file',
                  onClick: () => {
                    importFileOpen.value = true
                  },
                  label: (
                    <>
                      <InboxOutlined />
                      {t('accounts.importFromFile')}
                    </>
                  )
                },
                {
                  key: 'text',
                  onClick: () => {
                    importTextOpen.value = true
                  },
                  label: (
                    <>
                      <CodeOutlined />
                      {t('accounts.importFromJson')}
                    </>
                  )
                }
              ]
            }}
          >
            {t('common.import')}
          </ToolbarMenuButton>
          <ListAction icon={<UploadOutlined />} onClick={() => openExport()}>
            {t('common.export')}
          </ListAction>
        </div>
        <div className="meta-bar">
          <span className="count-text">
            {t('accounts.totalCount', {
              count: sorted.value.length
            })}
          </span>
          {stats.value.byStatus.active ? (
            <Tag color="green" variant="filled">
              {t('accounts.normalCount', {
                count: stats.value.byStatus.active
              })}
            </Tag>
          ) : null}
          {stats.value.byStatus.error + stats.value.byStatus.banned ? (
            <Tag color="red" variant="filled">
              {t('accounts.errorCount', {
                count: stats.value.byStatus.error + stats.value.byStatus.banned
              })}
            </Tag>
          ) : null}
          {stats.value.expiringSoon ? (
            <Tag color="orange" variant="filled">
              {t('accounts.resetSoonCount', {
                count: stats.value.expiringSoon
              })}
            </Tag>
          ) : null}
          {activeFilterCount.value ? (
            <Tag color="purple" closable onClose={() => clearFilter()}>
              {t('accounts.filteringCount', {
                count: activeFilterCount.value
              })}
            </Tag>
          ) : null}
          <span className="toolbar-spacer" />
          <ListPanelButton
            open={filterOpen.value}
            size={toolbarSize.value}
            count={activeFilterCount.value}
            label={t('accounts.filter')}
            title={t('accounts.filterTitle')}
            icon={<FilterOutlined />}
            onOpenChange={(event) => {
              filterOpen.value = event
            }}
          >
            <AccountFilterPanel />
          </ListPanelButton>
          <ListPanelButton
            open={groupOpen.value}
            size={toolbarSize.value}
            count={accountsStore.filter.groupIds.length}
            label={t('accounts.group')}
            icon={<AppstoreOutlined />}
            onOpenChange={(event) => {
              groupOpen.value = event
            }}
          >
            <GroupPanel
              api={groupApi}
              selected={accountsStore.filter.groupIds}
              matched={accountsStore.filtered.length}
              entity={t('accounts.entity')}
              onToggle={toggleGroupFilter}
              onClear={() => {
                accountsStore.filter.groupIds = []
              }}
              onManage={openGroupManage}
            />
          </ListPanelButton>
          <SortMenu
            value={sortKey.value}
            fields={SORT_FIELDS}
            size={toolbarSize.value}
            onValueChange={(event) => {
              sortKey.value = event
            }}
          />
          <Divider orientation="vertical" style={{ margin: '0 2px' }} />
          <ToolbarMenuButton
            size={toolbarSize.value}
            icon={<SyncOutlined spin={refreshing.value} />}
            menu={{
              items: [
                {
                  key: 'refresh',
                  disabled: keyRefreshing.value,
                  onClick: () => {
                    batch('refresh')
                  },
                  label: (
                    <>
                      <KeyOutlined />{' '}
                      {t('accounts.refreshKeyMenu', {
                        suffix: batchScopeSuffix.value
                      })}
                    </>
                  )
                },
                {
                  key: 'check',
                  disabled: usageRefreshing.value,
                  onClick: () => {
                    batch('check')
                  },
                  label: (
                    <>
                      <SyncOutlined />{' '}
                      {t('accounts.refreshUsageMenu', {
                        suffix: batchScopeSuffix.value
                      })}
                    </>
                  )
                },
                {
                  key: 'both',
                  disabled: refreshing.value,
                  onClick: () => {
                    batch('both')
                  },
                  label: (
                    <>
                      <ThunderboltOutlined />{' '}
                      {t('accounts.refreshBothMenu', {
                        suffix: batchScopeSuffix.value
                      })}
                    </>
                  )
                }
              ]
            }}
          >
            {refreshButtonText.value}
          </ToolbarMenuButton>
          <PrivacyToggleButton size={toolbarSize.value} />
          <DisplayModeSelect value={displayMode.value} size={toolbarSize.value} onChange={setDisplayMode} />
          {accountsStore.trashedCount || accountsStore.trashView ? (
            <TrashToggle
              active={accountsStore.trashView}
              count={accountsStore.trashedCount}
              size={toolbarSize.value}
              onToggle={toggleTrashView}
            />
          ) : null}
          {accountsStore.trashView && accountsStore.selectedIds.length ? (
            <Button
              size={toolbarSize.value}
              icon={<RollbackOutlined />}
              onClick={() => {
                moveToTrash([...accountsStore.selectedIds], false)
              }}
            >
              {t('accounts.restoreCount', {
                count: accountsStore.selectedIds.length
              })}
            </Button>
          ) : null}
          {!accountsStore.trashView && accountsStore.selectedIds.length ? (
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'note',
                    onClick: () => {
                      batchNoteOpen.value = true
                    },
                    label: (
                      <>
                        <EditOutlined />{' '}
                        {t('accounts.batchNote')}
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
                        {t('accounts.batchGroup')}
                      </>
                    )
                  },
                  {
                    key: 'apikey',
                    onClick: () => {
                      openBatch('apikey')
                    },
                    label: (
                      <>
                        <KeyOutlined />{' '}
                        {t('accounts.batchApiKey')}
                      </>
                    )
                  },
                  {
                    key: 'subscription',
                    onClick: () => {
                      openBatch('subscription')
                    },
                    label: (
                      <>
                        <CrownOutlined />{' '}
                        {t('accounts.batchSubscription')}
                      </>
                    )
                  },
                  {
                    key: 'models',
                    onClick: () => {
                      openBatch('models')
                    },
                    label: (
                      <>
                        <BranchesOutlined />{' '}
                        {t('accounts.batchModels')}
                      </>
                    )
                  }
                ]
              }}
            >
              <Button size={toolbarSize.value}>
                {t('accounts.batchActions', {
                  count: accountsStore.selectedIds.length
                })}{' '}
                <DownOutlined />
              </Button>
            </Dropdown>
          ) : null}
          {accountsStore.selectedIds.length ? (
            <Button size={toolbarSize.value} danger icon={<DeleteOutlined />} onClick={() => removeSelected()}>
              {accountsStore.trashView
                ? t('accounts.removePermanentCount', {
                    count: accountsStore.selectedIds.length
                  })
                : t('accounts.removeCount', {
                    count: accountsStore.selectedIds.length
                  })}
            </Button>
          ) : null}
          <Divider orientation="vertical" style={{ margin: '0 2px' }} />
          <Checkbox
            checked={allVisibleSelected.value}
            indeterminate={someVisibleSelected.value}
            disabled={sorted.value.length === 0}
            onChange={(e) => toggleSelectVisible(e.target.checked)}
          >
            {t('common.selectAll')}
          </Checkbox>
          {accountsStore.selectedIds.length ? (
            <>
              <span className="count-text">
                {t('accounts.selectedCount', {
                  count: accountsStore.selectedIds.length
                })}
              </span>
              <Button
                type="link"
                size={toolbarSize.value}
                onClick={() => {
                  accountsStore.selectedIds = []
                }}
              >
                {t('common.clear')}
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {accountsStore.loading ? (
        <div className="grid-placeholder">
          <Spin />
        </div>
      ) : !accountsStore.accounts.length ? (
        <div className="grid-placeholder">
          <Empty description={t('accounts.emptyHint')}>
            <Button
              type="primary"
              onClick={() => {
                addOpen.value = true
              }}
            >
              {t('accounts.addAccount')}
            </Button>
          </Empty>
        </div>
      ) : accountsStore.trashView && !sorted.value.length ? (
        <div className="grid-placeholder">
          <Empty description={accountsStore.trashedCount ? t('accounts.trashNoMatch') : t('accounts.trashEmpty')}>
            <Button onClick={() => toggleTrashView()}>{t('accounts.backToList')}</Button>
          </Empty>
        </div>
      ) : (
        <VirtualGrid
          ref={gridRef}
          key={displayMode.value}
          items={gridItems.value}
          itemKey={gridItemKey}
          itemExtra={gridItemExtra}
          minColumnWidth={320}
          singleColumn={displayMode.value === 'list'}
          gap={displayMode.value === 'list' ? 8 : 14}
          estimatedHeight={estimatedHeight[displayMode.value]}
          bufferRows={displayMode.value === 'card' ? 0 : 1}
          className={displayMode.value === 'card' ? 'vg-cards' : undefined}
        >
          {renderCard}
        </VirtualGrid>
      )}
      {!accountsStore.trashView && !sorted.value.length && accountsStore.accounts.length ? (
        <div className="no-match muted">{t('accounts.noMatch')}</div>
      ) : null}
      {addOpen.value ? (
        <AddAccountModal
          open={addOpen.value}
          onOpenImport={openImport}
          onOpenChange={(event) => {
            addOpen.value = event
          }}
        />
      ) : null}
      {importFileOpen.value ? (
        <ImportAccountsFileModal
          open={importFileOpen.value}
          onOpenChange={(event) => {
            importFileOpen.value = event
          }}
        />
      ) : null}
      {importTextOpen.value ? (
        <ImportAccountsTextModal
          open={importTextOpen.value}
          onOpenChange={(event) => {
            importTextOpen.value = event
          }}
        />
      ) : null}
      {exportOpen.value ? (
        <ExportAccountsModal
          open={exportOpen.value}
          selectedIds={exportSelectedIds.value}
          onOpenChange={(event) => {
            exportOpen.value = event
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
      {editTarget.value ? (
        <EditAccountModal
          account={editTarget.value}
          onClose={() => {
            editTarget.value = null
          }}
        />
      ) : null}
      {batchQueryOpen.value ? (
        <BatchQueryModal
          fields={t('accounts.batchQueryFields')}
          initial={accountsStore.filter.queries}
          placeholder={t('accounts.batchQueryPlaceholder')}
          onSubmit={applyBatchQuery}
          onClose={() => {
            batchQueryOpen.value = false
          }}
        />
      ) : null}
      {batchNoteOpen.value || noteTarget.value ? (
        <BatchNoteModal
          ids={noteIds.value}
          initial={noteTarget.value?.note}
          entity={t('accounts.entity')}
          onSubmit={applyBatchNote}
          onClose={() => closeNote()}
        />
      ) : null}
      {batchDialog.value?.action === 'apikey' ? (
        <BatchCreateApiKeyModal accounts={batchDialog.value.rows} onClose={closeBatch} />
      ) : null}
      {batchDialog.value?.action === 'subscription' ? (
        <BatchSubscriptionModal accounts={batchDialog.value.rows} onClose={closeBatch} />
      ) : null}
      {batchDialog.value?.action === 'models' ? (
        <BatchModelsModal accounts={batchDialog.value.rows} onClose={closeBatch} />
      ) : null}
      {modelsTarget.value ? (
        <ModelListModal
          subject={displayEmail(modelsTarget.value.email)}
          load={loadAccountModels}
          onClose={() => {
            modelsTarget.value = null
          }}
        />
      ) : null}
      {batchGroupOpen.value || groupTarget.value ? (
        <GroupPickerModal
          api={groupApi}
          ids={groupPickIds.value}
          entity={t('accounts.entity')}
          titleEntity={t('accounts.titleEntity')}
          onClose={() => closeGroupPicker()}
          onManage={() => {
            groupManageOpen.value = true
          }}
        />
      ) : null}
      {groupManageOpen.value ? (
        <GroupManageModal
          api={groupApi}
          entity={t('accounts.entity')}
          onClose={() => {
            groupManageOpen.value = false
          }}
        />
      ) : null}
      {detailTarget.value ? (
        <AccountDetailDrawer
          account={detailTarget.value}
          busyAction={rowBusy.value.get(detailTarget.value.id)}
          onClose={() => {
            detailTarget.value = null
          }}
          onLogin={runLoginAction}
        />
      ) : null}
      {testTarget.value ? (
        <AccountTestModal
          account={testTarget.value}
          onClose={() => {
            testTarget.value = null
          }}
        />
      ) : null}
      {apiKeyTarget.value ? (
        <CreateApiKeyModal
          account={apiKeyTarget.value}
          onClose={() => {
            apiKeyTarget.value = null
          }}
        />
      ) : null}
      {usageTarget.value ? (
        <UsageHistoryModal
          account={usageTarget.value}
          onClose={() => {
            usageTarget.value = null
          }}
        />
      ) : null}
      {subscriptionTarget.value ? (
        <SubscriptionModal
          account={subscriptionTarget.value}
          onClose={() => {
            subscriptionTarget.value = null
          }}
        />
      ) : null}
      {cliLogin.value ? (
        <KiroToolsCheckModal
          mode={cliLogin.value.mode}
          run={runCliLogin}
          onClose={() => {
            cliLogin.value = null
          }}
        />
      ) : null}
      {switchModalOpen.value && switchResult.value ? (
        <SwitchResultModal
          open={switchModalOpen.value}
          accountLabel={switchLabel.value}
          result={switchResult.value}
          onOpenChange={(event) => {
            switchModalOpen.value = event
          }}
        />
      ) : null}
    </div>
  )
})
