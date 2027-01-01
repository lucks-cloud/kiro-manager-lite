import { cell, derive, deriveSnapshot, snapshot, singleton } from '@/state/cell'
import { createAtom, runInAction } from 'mobx'
import { TableLoader } from '@/utils/tableLoader'
import type { AccountOverview } from '@shared/overview'
import { RowLookup } from '@/utils/rowLookup'
import { deadlineTimer } from '@/utils/deadline'
import {
  DEFAULT_SETTINGS,
  type Account,
  type AccountExportData,
  type AccountGroup,
  type AccountImportItem,
  type AccountSnapshot,
  type AccountStatus,
  type AccountStoreData,
  type BatchResult,
  type IdpType,
  type OnlineLoginCredentials,
  type ProactiveRenewalPayload,
  type RefreshStepResult,
  type RefreshTaskTrigger,
  type SubscriptionType,
  type KiroCliLoginResult,
  type KiroCrewSyncResult,
  type KiroCrewActive,
  type KiroCrewLogoutResult,
  type SwitchAccountInput,
  type SwitchAccountResult,
  type VerifyCredentialsInput
} from '@shared/types'
import { errorMessage, isCredentialRejected } from '@shared/errors'
import { accountRefreshPlan, oldestCheckedFirst, skipsExhaustedKey } from '@shared/refreshPolicy'
import { DEFAULT_REGION } from '@shared/regions'
import { runPool } from '@/utils/format'
import type { ImportReporter } from '@/utils/importProgress'
import { createRateGate, type RateGate } from '@/utils/rateGate'
import { now } from '@/utils/now'
import { getRefreshLogStore, type RefreshSteps } from './refreshLog'
import {
  countByGroup,
  findGroupByName,
  matchesGroupFilter,
  renameGroupError,
  reorderGroups as reorderGroupList
} from '@/utils/groups'
import { runBatchQuery, type BatchQueryResult } from '@/utils/batchQuery'
import { renewCredentials } from '@/utils/credentials'
import { daysInRange, FilterCounts, filterList, inRange, modelCountFilterKey, selectionSet } from '@/utils/listFilter'
import { createScopedSearchText } from '@/utils/searchText'
import {
  groupIdsOf,
  isTrashed,
  groupAssignment,
  withGroupIds
} from '@shared/itemGroups'
import { AccountWriter } from '@/utils/accountSave'
import { recordImportedUsage, toPlain } from '@/utils/ipc'
import { isSocialIdp, normalizeIdp } from '@/utils/transfer'
import { t } from '@/i18n'
import { getSettingsStore } from './settings'

/** 搜索框左侧的范围选择 */
type AccountSearchScope = 'all' | 'email' | 'nickname' | 'note'

/** 账号的登录 / 退出动作，与账号卡片「登录 / 退出」下拉的各项一一对应 */
export type AccountLoginAction = 'switch' | 'cli-login' | 'crew-login' | 'login-all' | 'logout' | 'logout-cli' | 'logout-crew'

/**
 * Token 状态：valid 为 accessToken 尚未过期；expired 为已过期或没有记录过期时间。
 * 和账号状态里的「失效」（expired，Refresh Token 被拒）是两回事，
 * 这里只看访问令牌本身，过期了下次使用时会自动续期。
 */
export type TokenState = 'valid' | 'expired'

export const TOKEN_STATE_META: Record<TokenState, { text: string }> = {
  valid: {
    get text() {
      return t('accounts.tokenValid')
    }
  },
  expired: {
    get text() {
      return t('accounts.tokenExpired')
    }
  }
}

function tokenStateOf(account: Account, at: number): TokenState {
  const expiresAt = account.credentials.expiresAt
  return expiresAt && expiresAt > at ? 'valid' : 'expired'
}

export interface AccountFilter {
  search: string
  statuses: AccountStatus[]
  modelCounts: number[]
  subscriptions: SubscriptionType[]
  idps: IdpType[]
  /** Token 状态：按 accessToken 的过期时间判断有效 / 已过期 */
  tokenStates: TokenState[]
  /** 订阅剩余天数下限（含） */
  daysRemainingMin?: number
  /** 订阅剩余天数上限（含），用于「即将到期」快捷筛选 */
  daysRemainingMax?: number
  /** 用量占比下限（0-1），用于「额度告急」快捷筛选 */
  usageMin?: number
  /** 用量占比上限（0-1） */
  usageMax?: number
  /** 总积分（额度上限）下限（含） */
  creditMin?: number
  /** 总积分（额度上限）上限（含） */
  creditMax?: number
  /** 剩余积分（总积分 − 已用积分）下限（含） */
  remainingMin?: number
  /** 剩余积分（总积分 − 已用积分）上限（含） */
  remainingMax?: number
  /**
   * 导入时间（createdAt）范围，含两端，单位毫秒，精度到秒。
   * 只选日期不碰时间时，界面会补成起点 00:00:00 / 终点 23:59:59。
   */
  createdFrom?: number
  createdTo?: number
  /**
   * 按分组筛选。空数组表示不限；特殊值 __none__ 代表「未分组」，
   * 这样「未分组」能和普通分组一样被勾选，不必再加一个布尔开关。
   */
  groupIds: string[]
  /** 搜索范围：all 为智能搜索（邮箱 + 昵称 + 备注一起找），其余只搜对应字段 */
  searchScope: AccountSearchScope
  /**
   * 批量查询的关键字（一行一个，已转小写、去重）；空数组表示没有在批量查询。
   * 按邮箱 / 昵称 / 备注模糊匹配，命中任意一个即显示。
   */
  queries: string[]
}

export type AccountTaskType =
  | 'import-validation'
  | 'account-key-refresh'
  | 'account-usage-refresh'
  | 'account-full-refresh'

/**
 * 批量任务分三条通道，各自独立、可以同时进行：
 * import 是导入校验；key 是密钥刷新（「密钥与积分」一起刷的也走这条）；usage 是用量 / 积分刷新。
 * 同一条通道同一时刻只跑一轮。
 */
export type AccountTaskLane = 'import' | 'key' | 'usage'
type RefreshLane = Exclude<AccountTaskLane, 'import'>
type RefreshPlan = RefreshLane | 'both'
const REFRESH_LANES: readonly RefreshLane[] = ['key', 'usage']

export interface AccountTaskState {
  running: boolean
  type: AccountTaskType
  label: string
  total: number
  done: number
  /** 已请求终止、正在等手上的请求返回 */
  aborting: boolean
  /** 频率限制暂停中时为恢复时间，未暂停为 null */
  throttleUntil: number | null
  /** 本轮对应的任务日志 id，标题栏点进度打开它；导入校验没有 */
  logId: string | null
}

function idleTask(type: AccountTaskType): AccountTaskState {
  return {
    running: false,
    type,
    label: '',
    total: 0,
    done: 0,
    aborting: false,
    throttleUntil: null,
    logId: null
  }
}

function authMethodOf(idp: IdpType): 'IdC' | 'social' {
  return isSocialIdp(idp) ? 'social' : 'IdC'
}

/**
 * 把账号的 IDE / CLI 使用中标记设为 value；已经是这个值就沿用原对象。
 *
 * 切号、退出、与 IDE / CLI 对齐时要给整表每个账号设一遍标记，绝大多数其实没变。
 * 原样沿用能保住对象身份：搜索文本缓存、各种按身份缓存的索引与卡片 props 都不会因此失效。
 * 必须严格相等比较：缺这个字段（undefined）的照样展开新建、规范成 true / false，
 * 结果与整表展开新建逐键相同。
 */
function withFlag(account: Account, flag: 'isActive' | 'isActiveCli', value: boolean): Account {
  // isActiveCli is optional. A missing flag already means inactive and
  // must not turn a single selection into a write to every legacy row.
  if (flag === 'isActiveCli' && !value && account.isActiveCli == null) return account
  return account[flag] === value ? account : { ...account, [flag]: value }
}

/** 切号到 IDE 与写入 kiro-cli 时交给主进程的同一组账号凭证 */
function loginPayloadOf(account: Account): SwitchAccountInput {
  return {
    accountId: account.id,
    accessToken: account.credentials.accessToken,
    refreshToken: account.credentials.refreshToken,
    clientId: account.credentials.clientId,
    clientSecret: account.credentials.clientSecret,
    region: account.credentials.region,
    startUrl: account.credentials.startUrl,
    authMethod: authMethodOf(account.idp),
    provider: account.idp,
    profileArn: account.profileArn || account.credentials.profileArn
  }
}

function emptyUsage(): Account['usage'] {
  return { current: 0, limit: 0, percentUsed: 0, lastUpdated: 0 }
}

/** 托盘和侧栏共用统计。记录当前账号的位置，展示时读取最新行。 */
function accountMembership(rows: readonly Account[]) {
  let trashed = 0, switchable = 0, ide = -1, cli = -1
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    if (ide < 0 && row.isActive) ide = i
    if (cli < 0 && row.isActiveCli) cli = i
    if (isTrashed(row)) trashed++
    else if (row.status === 'active' && !row.isActive) switchable++
  }
  return { trashed, switchable, ide, cli }
}

/** 列表和持久化读取不可变快照，任务按 ID 立即读取最新行。 */
function accountRows() {
  const notifyMs = 120
  const lookup = new RowLookup<Account>()
  const changed = createAtom('account rows')
  let edits = lookup.edit([])
  let membership: ReturnType<typeof accountMembership> | undefined
  function members() {
    changed.reportObserved()
    return membership ??= accountMembership(edits.snapshot())
  }

  let lastNotify = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  function notify(): void {
    timer = undefined
    lastNotify = Date.now()
    changed.reportChanged()
  }
  function invalidate(): void {
    if (timer) return
    const elapsed = Date.now() - lastNotify
    if (elapsed < 0 || elapsed >= notifyMs) notify()
    else timer = setTimeout(notify, notifyMs - elapsed)
  }

  return {
    get value(): Account[] {
      changed.reportObserved()
      return edits.snapshot()
    },
    set value(next: Account[]) {
      if (next === edits.snapshot()) return
      edits = lookup.edit(next)
      membership = undefined
      invalidate()
    },
    get trashed() { return members().trashed },
    get switchable() { return members().switchable },
    active(client: 'ide' | 'cli') {
      const index = members()[client]
      return index < 0 ? null : edits.snapshot()[index] ?? null
    },
    get(id: string) {
      changed.reportObserved()
      return edits.get(id)
    },
    patch(id: string, changes: Partial<Account>) {
      const updated = edits.update(id, row => {
        const next = { ...row, ...changes }
        if (membership) {
          if (row.isActive !== next.isActive || row.isActiveCli !== next.isActiveCli ||
              isTrashed(row) !== isTrashed(next)) {
            membership = undefined
          } else if (row.status !== next.status && !row.isActive && !isTrashed(row)) {
            membership.switchable += Number(next.status === 'active') - Number(row.status === 'active')
          }
        }
        return next
      })
      if (!updated) return false
      invalidate()
      return true
    }
  }
}

/** 统计里「即将重置」的天数阈值 */
const EXPIRING_SOON_DAYS = 7

function countFilterOptions(scope: readonly Account[]) {
  const counts = new FilterCounts()
  const byIdp: Record<IdpType, number> = { BuilderId: 0, Github: 0, Google: 0, Enterprise: 0 }
  for (const { subscription, idp, modelCount } of scope) {
    counts.add(subscription.type, modelCount)
    byIdp[idp] = (byIdp[idp] ?? 0) + 1
  }
  return { bySubscription: counts.bySubscription, byModelCount: counts.byModelCount, byIdp }
}

/** 自动刷新密钥只处理这个时间窗内即将过期的账号 */
const AUTO_REFRESH_WINDOW_MS = 30 * 60_000
/** 接口没给 expiresIn 时的兜底有效期（秒） */
const DEFAULT_EXPIRES_IN = 3600

export const getAccountsStore = singleton(() => {
  const settingsStore = getSettingsStore()
  const refreshLog = getRefreshLogStore()

  const accounts = accountRows()
  /** 分组定义，始终按 order 升序维护，界面直接按数组顺序渲染 */
  const groups = snapshot<AccountGroup[]>([])
  const activeAccountId = cell<string | null>(null)
  /** Kiro CLI 当前使用中账号 id */
  const cliActiveAccountId = cell<string | null>(null)
  const crewState = snapshot<KiroCrewActive | null>(null)
  let ideRequest = 0
  let cliRequest = 0
  let crewRequest = 0
  const selectedIds = snapshot<string[]>([])
  /**
   * 是否正在看回收站。打开时列表只显示回收站里的账号（搜索与筛选也只作用于它们），
   * 关闭时回收站里的账号对列表、搜索、筛选计数完全不可见。
   */
  const trashView = cell(false)
  const loading = cell(false)
  const tasks = cell<Record<AccountTaskLane, AccountTaskState>>({
    import: idleTask('import-validation'),
    key: idleTask('account-key-refresh'),
    usage: idleTask('account-usage-refresh')
  })
  const filter = cell<AccountFilter>({
    search: '',
    statuses: [],
    modelCounts: [],
    subscriptions: [],
    idps: [],
    tokenStates: [],
    groupIds: [],
    searchScope: 'all',
    queries: []
  })

  // 持久化

  let saveTimer: ReturnType<typeof setTimeout> | null = null

  function snapshotForStore(): AccountStoreData {
    return {
      version: 1,
      accounts: accounts.value,
      activeAccountId: activeAccountId.value,
      groups: groups.value
    }
  }

  const writer = new AccountWriter((payload) => window.api.saveAccounts(payload), () => window.api.loadAccounts())

  function persist(immediate = false): void {
    // A preview has no editable rows. Never let it become a replacement snapshot.
    if (!loader.loaded) return
    if (saveTimer) clearTimeout(saveTimer)
    const write = (): void => {
      saveTimer = null
      void writer.save(snapshotForStore()).then((saved) => {
        if (!saved) console.error('[Account] Save failed')
      })
    }
    if (immediate) write()
    else saveTimer = setTimeout(write, 600)
  }

  const overview = snapshot<AccountOverview | null>(null)
  const loader = new TableLoader(
    'accounts',
    mode => window.api.loadAccounts(mode),
    next => {
      if (!('accounts' in next)) {
        if (next.activeRows) {
          groups.value = [...(next.groups ?? [])].sort((a, b) => a.order - b.order)
          activeAccountId.value = next.activeRows.find(row => row.isActive)?.id ?? null
          cliActiveAccountId.value = next.activeRows.find(row => row.isActiveCli)?.id ?? null
        }
        overview.value = next
        return
      }
      // Only a full, normalized table can become the baseline for a save.
      accounts.value = next.accounts
      activeAccountId.value = next.activeAccountId ?? null
      groups.value = [...(next.groups ?? [])].sort((a, b) => a.order - b.order)
      writer.reset(snapshotForStore(), next)
      overview.value = null
    },
    () => t('accounts.loadFailed')
  )

  function ensureRows(): Promise<void> {
    return loader.ensureRows()
  }

  /** 本地反代预热只需知道原表是否为空，可以共用还在加载的首页摘要。 */
  function ensureSummary(): Promise<void> {
    return overview.value ? Promise.resolve() : loader.start(true)
  }

  async function load(preferOverview = false): Promise<void> {
    loading.value = true
    try {
      await loader.start(preferOverview)
      await syncActiveFromIde()
    } catch (error) {
      console.error('[Account]', error)
    } finally {
      loading.value = false
    }
    // 桌面端登录检测在后台运行，不阻塞首页。
    void syncActiveFromCli().catch(error => console.error('[Account]', error))
    void syncActiveFromCrew().catch(error => console.error('[Account]', error))
  }

  // 查询

  const get = accounts.get

  const activeAccount = derive(() => overview.value
    ? overview.value.activeRows?.find(row => row.isActive) ?? null
    : accounts.active('ide'))
  const activeAccountCli = derive(() => overview.value
    ? overview.value.activeRows?.find(row => row.isActiveCli) ?? null
    : accounts.active('cli'))
  const activeAccountCrew = derive(() => {
    const state = crewState.value
    if (state?.usesCli) return activeAccountCli.value
    const id = state?.accountId
    if (!id) return null
    const row = overview.value ? overview.value.activeRows?.find(item => item.id === id) : get(id)
    return row && !isTrashed(row) && row.crewSession === state.session ? row : null
  })
  const switchableCount = derive(() => {
    if (!overview.value) return accounts.switchable
    const active = activeAccount.value
    return overview.value.normal - (active?.status === 'active' && !isTrashed(active) ? 1 : 0)
  })

  /** 页头和托盘共用一次性详情请求，等待账户管理页载入明细后消费。 */
  const detailRequest = cell<string | null>(null)
  function requestAccountDetail(id: string): void {
    detailRequest.value = id
  }
  function clearDetailRequest(): void {
    detailRequest.value = null
  }

  /**
   * 别的页面（首页详情抽屉）要求对某个账号执行登录 / 退出：交给账户管理页执行，
   * 那里有安装检测弹窗、切号结果弹窗与卡片上的加载态，两处行为完全一致。
   * 账户管理页消费后清空，避免返回时重复执行。
   */
  const loginRequest = cell<{ id: string; action: AccountLoginAction; at: number } | null>(null)
  function requestAccountLogin(id: string, action: AccountLoginAction): void {
    loginRequest.value = { id, action, at: Date.now() }
  }
  function clearLoginRequest(): void {
    loginRequest.value = null
  }

  // 分组

  /** id -> 分组，供卡片取名与筛选判断已删除分组 */
  const groupMap = deriveSnapshot(groups, list => new Map(list.map(g => [g.id, g])))

  /** 各分组下的账号数，外加「未分组」一项，用于面板上的计数（回收站里的不计） */
  const groupCounts = derive(() => countByGroup(accounts.value, groups.value))

  /** 正常列表不含回收站。回收站为空时共享只读快照，避免单行刷新也复制整表。 */
  const liveAccounts = deriveSnapshot(accounts, rows => accounts.trashed ? filterList(rows, a => !isTrashed(a)) : rows)
  const trashedAccounts = deriveSnapshot(accounts, rows => rows.filter(isTrashed))
  const trashedCount = derive(() => accounts.trashed)
  /** 正常列表里的账号数，侧栏只需要这个数字，不必为它生成 liveAccounts */
  const liveCount = derive(() => overview.value?.count ?? (accounts.value.length - trashedCount.value))

  /**
   * 当前所在这一边（正常列表或回收站）的账号，顺序与 accounts 一致。
   * 批量查询、筛选与统计都只作用于这一边，共用这一份，不必各自再过滤一遍整表。
   */
  const sideAccounts = derive(() => {
    return trashView.value ? trashedAccounts.value : liveAccounts.value
  })

  /** 新建分组；同名直接复用已有的那个，避免建出一堆重名分组 */
  function addGroup(name: string): AccountGroup | null {
    const label = name.trim()
    if (!label) return null
    const existing = findGroupByName(groups.value, label)
    if (existing) return existing

    const group: AccountGroup = {
      id: crypto.randomUUID(),
      name: label,
      // 追加到末尾
      order: groups.value.length ? Math.max(...groups.value.map((g) => g.order)) + 1 : 0
    }
    groups.value = [...groups.value, group]
    persist()
    return group
  }

  /** 改名；返回错误文案，成功为 null。和别的分组重名时拒绝，否则筛选里会出现两个同名分组 */
  function renameGroup(id: string, name: string): string | null {
    const label = name.trim()
    const error = renameGroupError(groups.value, id, label)
    if (error) return error
    groups.value = groups.value.map((g) => (g.id === id ? { ...g, name: label } : g))
    persist()
    return null
  }

  /** 删除分组：同时把引用它的账号置回未分组，不留悬空 id */
  function removeGroup(id: string): void {
    // 顺手把 order 重排连续，否则删掉中间项后会留下空洞（0、2、3…）
    groups.value = groups.value
      .filter((g) => g.id !== id)
      .map((g, index) => ({ ...g, order: index }))
    // 只摘掉被删的这一个分组，账号的其它分组保持不变
    let touched = false
    const next = accounts.value.map((a) => {
      const ids = groupIdsOf(a)
      if (!ids.includes(id)) return a
      touched = true
      return withGroupIds(a, ids.filter((g) => g !== id))
    })
    if (touched) accounts.value = next
    // 该分组若正被用于筛选，一并摘掉，否则列表会突然空掉
    if (filter.value.groupIds.includes(id)) {
      filter.value.groupIds = filter.value.groupIds.filter((g) => g !== id)
    }
    persist(true)
  }

  /**
   * 按给定顺序重排（拖动排序后调用），order 重新按下标写死；
   * 漏掉的（理论上不会有）按原顺序补在后面，避免丢分组。
   * 唯一的调用方（分组管理里的拖动排序）传的总是全部分组的一个排列，与 Key 那边共用同一个实现。
   */
  function reorderGroups(orderedIds: string[]): void {
    groups.value = reorderGroupList(groups.value, orderedIds)
    persist()
  }

  /**
   * 批量设置分组：把所选账号的分组整体替换成 groupIds（可多个），空数组表示移出全部分组。
   * 一次性换数组引用 + 单次 persist，避免逐个写盘。
   */
  function setGroupForAccounts(ids: string[], groupIds: string[]): number {
    const target = new Set(ids.filter(Boolean))
    if (!target.size) return 0
    const { wanted, changes } = groupAssignment(groupIds, groupMap.value)
    let changed = 0
    const next = accounts.value.map((account) => {
      if (!target.has(account.id) || !changes(account)) return account
      changed++
      return withGroupIds(account, wanted)
    })
    if (changed) {
      accounts.value = next
      // 立即落盘：反代按分组选号时直接读主进程的数据，防抖 600ms 会让新成员晚一拍才生效
      persist(true)
    }
    return changed
  }

  /** 各搜索范围对应的字段，取值与缓存见 createScopedSearchText */
  const searchText = createScopedSearchText<Account, AccountSearchScope>({
    all: (a) => `${a.email} ${a.nickname ?? ''} ${a.note ?? ''}`,
    email: (a) => a.email,
    nickname: (a) => a.nickname ?? '',
    note: (a) => a.note ?? ''
  })

  /**
   * 批量查询结果：与搜索框同一份搜索文本（邮箱 / 昵称 / 备注），模糊匹配。
   * 只在当前所在的一边（正常列表或回收站）里查，不受其它筛选影响，
   * 这样「未找到」就是真的不在这里，而不是被筛选挡住了。
   */
  const batchQuery = derive<BatchQueryResult | null>(() => {
    const queries = filter.value.queries
    if (!queries.length) return null
    // 批量查询固定按「邮箱 + 昵称 + 备注」匹配，不跟搜索框的范围选择走
    return runBatchQuery(sideAccounts.value, searchText.all.value, queries)
  })

  const filtered = derive(() => {
    const {
      search,
      statuses,
      modelCounts,
      subscriptions,
      idps,
      tokenStates,
      daysRemainingMin,
      daysRemainingMax,
      usageMin,
      usageMax,
      creditMin,
      creditMax,
      remainingMin,
      remainingMax,
      createdFrom,
      createdTo,
      groupIds,
      searchScope
    } = filter.value
    const statusSet = selectionSet(statuses)
    const modelCountSet = selectionSet(modelCounts)
    const subscriptionSet = selectionSet(subscriptions)
    const idpSet = selectionSet(idps)
    const tokenStateSet = selectionSet(tokenStates)
    const groupSet = selectionSet(groupIds)
    const usageRanged = usageMin != null || usageMax != null
    const creditRanged = creditMin != null || creditMax != null
    const remainingRanged = remainingMin != null || remainingMax != null
    const daysRemainingRanged = daysRemainingMin != null || daysRemainingMax != null
    const createdRanged = createdFrom != null || createdTo != null
    // 只有选了 Token 状态才读时钟：否则列表会跟着全局时钟每 5 秒重算一遍
    const tokenAt = tokenStateSet ? now.value : 0
    const keyword = search.trim().toLowerCase()
    const readText = keyword ? searchText[searchScope].value : null
    const queryMatched = batchQuery.value?.matched ?? null
    if (!keyword && !groupSet && !queryMatched && !statusSet && !modelCountSet && !subscriptionSet &&
        !idpSet && !tokenStateSet && !daysRemainingRanged &&
        !usageRanged && !creditRanged &&
        !remainingRanged && !createdRanged) {
      return sideAccounts.value
    }
    // 分组表先取出来，判断时不必每次都经过计算属性的 getter；只在按分组筛选时才需要它
    const groupLookup = groupSet ? groupMap.value : null
    const groupExists = (id: string): boolean => !!groupLookup?.has(id)
    // 回收站与正常列表互不可见：搜索与筛选都只作用于当前所在的那一边（sideAccounts）
    return filterList(sideAccounts.value, (a) => {
      // 批量查询：命中任意一个关键字（邮箱 / 昵称 / 备注模糊匹配）
      if (queryMatched && !queryMatched.has(a.id)) return false
      // 搜索：智能搜索走邮箱 + 昵称 + 备注，选了具体字段就只搜那一个
      if (readText && !readText(a).includes(keyword)) return false
      // 多分组：命中所选任一分组即可；分组都已被删除的账号视为未分组
      if (groupSet && !matchesGroupFilter(a, groupSet, groupExists)) return false
      if (statusSet && !statusSet.has(a.status)) return false
      if (modelCountSet && !modelCountSet.has(modelCountFilterKey(a.modelCount))) return false
      if (subscriptionSet && !subscriptionSet.has(a.subscription.type)) return false
      if (idpSet && !idpSet.has(a.idp)) return false
      if (tokenStateSet && !tokenStateSet.has(tokenStateOf(a, tokenAt))) return false
      // 范围条件（含两端、未设置的一端不限、天数缺值的处理）见 utils/listFilter
      if (daysRemainingRanged && !daysInRange(a.subscription.daysRemaining, daysRemainingMin, daysRemainingMax)) {
        return false
      }
      if (usageRanged && !inRange(a.usage.percentUsed || 0, usageMin, usageMax)) return false
      // 积分：按总积分（额度上限）过滤
      if (creditRanged && !inRange(a.usage.limit || 0, creditMin, creditMax)) return false
      // 剩余积分：总积分 − 已用积分，超额使用时按 0 算
      if (remainingRanged) {
        const remaining = Math.max(0, (a.usage.limit || 0) - (a.usage.current || 0))
        if (!inRange(remaining, remainingMin, remainingMax)) return false
      }
      // 导入时间：界面给过来的是精确到秒的时刻
      if (createdRanged && !inRange(a.createdAt, createdFrom, createdTo)) return false
      return true
    })
  })

  /**
   * 覆盖式设置筛选条件（首页告警跳转、筛选面板重置用）。
   *
   * groupIds 默认沿用当前值：分组是工具栏上独立的一个按钮，有自己的角标和
   * 「清除分组筛选」，用户点筛选面板的重置并不期待分组选择被顺带清掉。
   * 需要连分组一起清的调用方显式传 `groupIds: []`。
   */
  function applyFilter(patch: Partial<AccountFilter>): void {
    filter.value = {
      search: '',
      statuses: [],
      modelCounts: [],
      subscriptions: [],
      idps: [],
      tokenStates: [],
      groupIds: filter.value.groupIds,
      // 搜索框清空了，范围跟着回到默认的智能搜索
      searchScope: 'all',
      // 批量查询同样是独立入口（搜索框旁的标签上有 ×），筛选面板重置不清它
      queries: filter.value.queries,
      daysRemainingMin: undefined,
      daysRemainingMax: undefined,
      usageMin: undefined,
      usageMax: undefined,
      creditMin: undefined,
      creditMax: undefined,
      remainingMin: undefined,
      remainingMax: undefined,
      createdFrom: undefined,
      createdTo: undefined,
      ...patch
    }
  }

  /** 工具栏只需状态和即将重置数量。订阅、登录方式和模型数按需一起统计。 */
  const stats = deriveSnapshot(sideAccounts, scope => {
    const byStatus: Record<AccountStatus, number> = {
      active: 0,
      expired: 0,
      error: 0,
      banned: 0,
      unknown: 0
    }
    let expiringSoon = 0

    for (const { status, subscription } of scope) {
      // ?? 0 兜底磁盘上可能存在的旧枚举值，避免出现 NaN
      byStatus[status] = (byStatus[status] ?? 0) + 1
      if ((subscription.daysRemaining ?? 99) <= EXPIRING_SOON_DAYS) expiringSoon++
    }

    // 缓存绑定列表快照，切换列表不会改变已取得的账号引用。
    let options: ReturnType<typeof countFilterOptions> | undefined
    return {
      total: scope.length,
      byStatus,
      get bySubscription() { return (options ??= countFilterOptions(scope)).bySubscription },
      get byModelCount() { return (options ??= countFilterOptions(scope)).byModelCount },
      get byIdp() { return (options ??= countFilterOptions(scope)).byIdp },
      expiringSoon
    }
  })

  /**
   * Token 状态计数，供筛选面板的 chip 显示数量。
   * 单独放一个 computed：它依赖时钟（每 5 秒一跳），放进 stats 会让顶部统计标签跟着反复重算；
   * 只有筛选面板打开时才有人读它，没人读就不会计算。
   */
  const tokenStats = derive<Record<TokenState, number>>(() => {
    const at = now.value
    const counts: Record<TokenState, number> = { valid: 0, expired: 0 }
    for (const a of sideAccounts.value) counts[tokenStateOf(a, at)]++
    return counts
  })

  // 增删改

  /** 查重索引仅在本批导入期间存活。并行编辑替换账号表时重新读取已入库的身份。 */
  function importDuplicates() {
    const accepted = new Set<string>()
    const acceptedUsers = new Set<string>()
    let indexed: Account[] | undefined
    const userIds = new Set<string>()
    const emailIdp = new Set<string>()
    return (email: string, idp: IdpType, userId?: string): boolean => {
      const list = accounts.value
      if (indexed !== list) {
        indexed = list
        userIds.clear()
        emailIdp.clear()
        for (const row of list) {
          if (row.userId) userIds.add(row.userId)
          emailIdp.add(`${row.email}\u0000${row.idp}`)
        }
      }
      const key = `${email}\u0000${idp}`
      if ((userId && (userIds.has(userId) || acceptedUsers.has(userId))) ||
          (email && emailIdp.has(key)) || accepted.has(key)) return true
      if (userId) acceptedUsers.add(userId)
      accepted.add(key)
      return false
    }
  }

  /** 用校验结果拼出完整账号对象 */
  type BuildInput = VerifyCredentialsInput & {
    password?: string
    nickname?: string
    note?: string
    startUrl?: string
    profileArn?: string
  }

  /** 按当前时间与库内最大 createdAt 确定时间基准，避免连续导入大批数据时排序交错。 */
  function importBaseTime(): number {
    let max = Date.now()
    for (const account of accounts.value) {
      if ((account.createdAt || 0) > max) max = account.createdAt
    }
    return max
  }

  function buildAccount(snapshot: AccountSnapshot, input: BuildInput): Account {
    const now = Date.now()
    const idp = (input.provider || 'BuilderId') as IdpType
    const profileArn = snapshot.profileArn || input.profileArn
    return {
      id: crypto.randomUUID(),
      email: snapshot.email,
      password: input.password,
      nickname: input.nickname,
      note: input.note,
      idp,
      userId: snapshot.userId,
      profileArn,
      credentials: {
        accessToken: snapshot.accessToken || '',
        refreshToken: snapshot.refreshToken || input.refreshToken,
        clientId: input.clientId,
        clientSecret: input.clientSecret,
        region: input.region || DEFAULT_REGION,
        startUrl: input.startUrl,
        expiresAt: now + (snapshot.expiresIn ?? DEFAULT_EXPIRES_IN) * 1000,
        authMethod: authMethodOf(idp),
        provider: idp,
        profileArn
      },
      subscription: snapshot.subscription,
      usage: snapshot.usage,
      status: 'active',
      isActive: false,
      createdAt: now,
      lastUsedAt: now,
      lastCheckedAt: now
    }
  }

  /** 校验凭证并添加单个账号 */
  async function addByCredentials(
    input: BuildInput
  ): Promise<{ ok: boolean; error?: string; account?: Account }> {
    const res = await window.api.verifyCredentials(input)
    if (!res.success || !res.data) return { ok: false, error: res.error || t('accounts.verifyFailed') }

    const idp = (input.provider || 'BuilderId') as IdpType
    const { email, userId } = res.data
    if (accounts.value.some(row => (userId && row.userId === userId) || (email && row.email === email && row.idp === idp))) {
      return { ok: false, error: t('accounts.accountExists', { email: res.data.email }) }
    }

    const account = buildAccount(res.data, input)
    accounts.value = [...accounts.value, account]
    // 入库时记一条基线，之后的变化才有对比对象
    void window.api.recordUsagePoint(account.id, toPlain(account.usage))
    persist()
    await loadInitialModels(account)
    return { ok: true, account: get(account.id) ?? account }
  }

  /** 在线登录成功后拉取账号信息并入库 */
  async function addByOnlineLogin(
    credentials: OnlineLoginCredentials,
    extra?: { nickname?: string; note?: string }
  ): Promise<{ ok: boolean; error?: string; account?: Account }> {
    return addByCredentials({
      refreshToken: credentials.refreshToken,
      clientId: credentials.clientId,
      clientSecret: credentials.clientSecret,
      region: credentials.region,
      authMethod: credentials.authMethod,
      provider: credentials.provider,
      startUrl: credentials.startUrl,
      profileArn: credentials.profileArn,
      nickname: extra?.nickname
    })
  }

  /** 验证查询目标。续期只替换令牌，编辑凭据、切换区域或更新 ARN 则使在途结果失效。 */
  function sameProfile(current: Account, previous: Account, allowRenewal = false): boolean {
    if (current === previous) return true
    const a = current.credentials
    const b = previous.credentials
    if (current.idp !== previous.idp || a.clientId !== b.clientId || a.clientSecret !== b.clientSecret ||
        (a.region || DEFAULT_REGION) !== (b.region || DEFAULT_REGION) ||
        (current.profileArn || a.profileArn) !== (previous.profileArn || b.profileArn)) return false
    if (a.accessToken === b.accessToken) return a.refreshToken === b.refreshToken
    // 直连查询可能在响应返回前完成续期。只接受同一账号且未被其他查询更新的结果。
    const sameOwner = previous.userId ? current.userId === previous.userId : !!previous.email && current.email === previous.email
    return allowRenewal && sameOwner && !!a.accessToken && (a.expiresAt ?? 0) > (b.expiresAt ?? 0) &&
      current.modelCount === previous.modelCount
  }

  /**
   * 已保存的账号按 id 由主进程读取刷新凭据。首次查询时账号可能尚未入库，
   * 直接附带刚验证的刷新凭据，直连服务端同样可在令牌失效时代为刷新。
   */
  function queryModels(account: Account, initial: boolean) {
    const { credentials, idp } = account
    const profileArn = account.profileArn || credentials.profileArn
    return window.api.listKiroModels({
      accountId: initial ? undefined : account.id,
      refresh: initial && credentials.refreshToken
        ? {
            refreshToken: credentials.refreshToken,
            clientId: credentials.clientId,
            clientSecret: credentials.clientSecret,
            provider: credentials.provider
          }
        : undefined,
      accessToken: credentials.accessToken ?? '',
      profileArn,
      region: credentials.region,
      idp,
      authMethod: credentials.authMethod
    })
  }

  type ModelResponse = Awaited<ReturnType<typeof queryModels>>

  function modelChanges(account: Account, res: ModelResponse): Partial<Account> | undefined {
    // 首次查询期间直连服务端代为刷新：必须写回轮换后的 refreshToken，旧的已失效。
    const renewal = res.renewal
    const renewed = renewal ? {
      ...account.credentials,
      accessToken: renewal.accessToken, refreshToken: renewal.refreshToken, expiresAt: renewal.expiresAt
    } : undefined
    if (!res.success || !Array.isArray(res.data)) return renewed && { credentials: renewed }
    const { profileArn, credentials, idp } = account
    const count = res.data.length
    const resolved = res.profileArn
    if (idp === 'Enterprise' && count && resolved && resolved !== (profileArn || credentials.profileArn)) {
      return { modelCount: count, profileArn: resolved, credentials: { ...(renewed ?? credentials), profileArn: resolved } }
    }
    if (renewed) return { modelCount: count, credentials: renewed }
    return account.modelCount === count ? undefined : { modelCount: count }
  }

  /** 单查、批查、测活选模型与导入共用回填规则。未入库的批次只修改本批新对象。 */
  async function listModels(row: Account, initial = false) {
    const account = initial ? row : get(row.id) ?? row
    const res = await queryModels(account, initial)
    const current = get(account.id)
    if (current && sameProfile(current, account, true)) {
      const patch = modelChanges(current, res)
      if (patch) updateAccount(current.id, patch)
    }
    return res
  }

  async function loadInitialModels(account: Account, pending = false): Promise<void> {
    if (!account.credentials.accessToken) return
    try {
      if (pending) {
        const res = await queryModels(account, true)
        Object.assign(account, modelChanges(account, res))
      } else {
        await listModels(account, true)
      }
    } catch {
      // 模型服务不可用时保留已验证的账号，可从卡片重新查询。
    }
  }

  function updateAccount(id: string, patch: Partial<Account>): void {
    if (accounts.patch(id, patch)) persist()
  }

  /**
   * 批量覆盖备注，空串表示清空。整批更新只换一次数组并持久化一次。
   * @returns 实际改动的账号数
   */
  function setNoteForAccounts(ids: string[], note: string): number {
    const target = new Set(ids.filter(Boolean))
    if (!target.size) return 0
    const value = note.trim() || undefined
    let changed = 0
    const next = accounts.value.map((account) => {
      if (!target.has(account.id) || account.note === value) return account
      changed++
      return { ...account, note: value }
    })
    if (changed) {
      accounts.value = next
      persist()
    }
    return changed
  }

  /**
   * 放入 / 移出回收站，返回实际变化的条数。
   * IDE 正在使用的账号不允许放入：放进去后界面上就找不到它，IDE 却还在用。
   */
  function setTrashed(ids: string[], trashed: boolean): { changed: number; error?: string } {
    const target = new Set(ids.filter(Boolean))
    if (!target.size) return { changed: 0 }
    if (trashed && accounts.value.some((a) => target.has(a.id) && a.isActive)) {
      return { changed: 0, error: t('accounts.activeCannotTrash') }
    }
    const now = Date.now()
    let changed = 0
    const next = accounts.value.map((account) => {
      if (!target.has(account.id) || isTrashed(account) === trashed) return account
      changed++
      if (trashed) return { ...account, trashedAt: now }
      const { trashedAt: _drop, ...rest } = account
      return rest as Account
    })
    if (changed) {
      accounts.value = next
      // 两边视图互不可见，勾选状态跨视图没有意义
      selectedIds.value = selectedIds.value.filter((id) => !target.has(id))
      // 立即落盘：反代按账号选号时直接读主进程的数据
      persist(true)
    }
    return { changed }
  }

  async function removeAccounts(
    ids: string[]
  ): Promise<{ removed: number; error?: string }> {
    const uniqueIds = [...new Set(ids.filter(Boolean))]
    if (!uniqueIds.length) return { removed: 0 }
    // 先提交尚未发送的修改，避免删除覆盖其他行的备注，或旧快照在删除之后回写。
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
    if (!(await writer.save(snapshotForStore()))) {
      return { removed: 0, error: t('accounts.deleteFailed') }
    }
    // 删除前记下邮箱写进日志，删完就查不到了；日志里写完整邮箱，不做隐私打码
    const removingSet = new Set(uniqueIds)
    const emails = accounts.value.filter((a) => removingSet.has(a.id)).map((a) => a.email)
    const res = await window.api.deleteAccounts(uniqueIds)
    if (!res.success || !res.data) {
      return { removed: 0, error: res.error || t('accounts.deleteFailed') }
    }
    accounts.value = res.data.accounts.accounts ?? []
    activeAccountId.value = res.data.accounts.activeAccountId ?? null
    writer.reset(snapshotForStore(), res.data.accounts)
    selectedIds.value = selectedIds.value.filter((id) => !removingSet.has(id))
    if (res.data.removed) {
      console.warn(`[Account] 已删除 ${res.data.removed} 个账号（${emails.join('、')}）`)
    }
    return { removed: res.data.removed }
  }

  // 批量导入

  async function importItems(items: AccountImportItem[], report: ImportReporter): Promise<void> {
    tasks.value.import = {
      ...idleTask('import-validation'),
      running: true,
      label: t('accounts.taskImportValidating'),
      total: items.length
    }
    const created: Account[] = []
    const duplicate = importDuplicates()
    /** 本批统一的时间基准，各条按输入下标偏移，保证列表顺序与文件顺序一致 */
    const baseTime = importBaseTime()
    const total = items.length
    // 导入并发独立于批量刷新的并发，单独设置更好控速；上下限由 runPool 兜底
    const limit = settingsStore.settings.importConcurrency || DEFAULT_SETTINGS.importConcurrency

    try {
      await runPool(items, limit, async (item, index) => {
        /*
         * 登录方式认不出来时的兜底：没有 clientId / clientSecret 的账号不可能是 IdC
         * （IdC 刷新必须带这两个值），只能是社交登录。否则会被当成 BuilderId 送去校验，
         * 直接报「IdC 账号需要同时提供 Client ID 与 Client Secret」而整批失败。
         */
        const idp =
          !item.provider && !item.clientId && !item.clientSecret
            ? 'Google'
            : normalizeIdp(item.provider)
        try {
          if (!item.refreshToken) {
            report(index, { state: 'fail', error: t('accounts.noValidRefreshToken') })
            return
          }
          report(index, { state: 'running', provider: idp })
          const res = await window.api.verifyCredentials({
            refreshToken: item.refreshToken,
            profileArn: item.profileArn,
            clientId: item.clientId,
            clientSecret: item.clientSecret,
            region: item.region || DEFAULT_REGION,
            authMethod: authMethodOf(idp),
            provider: idp
          })
          if (!res.success || !res.data) {
            report(index, { state: 'fail', error: res.error || t('accounts.verifyFailed') })
            return
          }
          const email = res.data.email || item.email || ''
          if (duplicate(email, idp, res.data.userId)) {
            report(index, { state: 'skipped', email })
            return
          }
          const account = buildAccount(
            { ...res.data, email },
            {
              refreshToken: item.refreshToken,
              profileArn: item.profileArn,
              clientId: item.clientId,
              clientSecret: item.clientSecret,
              region: item.region,
              provider: idp,
              password: item.password,
              nickname: item.nickname
            }
          )
          /*
           * createdAt 按输入顺序定序，而不是用 buildAccount 里的「此刻」。
           * 导入是并发的，各账号完成校验的先后与文件顺序无关；不定序的话
           * 同一批在列表里的排列是随机的，看着像乱序。
           * 倒序排列下用 total - index，让文件里靠前的排在列表更上方。
           */
          account.createdAt = baseTime + (total - index)
          await loadInitialModels(account, true)
          created.push(account)
          report(index, { state: 'ok', email, tier: account.subscription?.title })
        } catch (e) {
          report(index, { state: 'fail', error: errorMessage(e) })
        } finally {
          tasks.value.import.done++
        }
      })
    } finally {
      if (created.length) {
        accounts.value = [...accounts.value, ...created]
        recordImportedUsage(created, window.api.recordUsagePoint)
        persist(true)
      }
      // running 一定要复位，否则导入弹窗会一直显示校验中
      tasks.value.import.running = false
    }
  }

  /**
   * 恢复备份里的分组定义，返回「备份 id -> 本机 id」映射。
   *
   * 同名分组复用本机已有的（只改映射，不新建），其余按备份顺序追加到末尾。
   * 只换一次数组引用，写盘交给调用方的 persist，避免一组一次 IO。
   */
  function restoreGroups(incoming?: AccountGroup[]): Map<string, string> {
    const map = new Map<string, string>()
    if (!incoming?.length) return map

    const byName = new Map(groups.value.map((g) => [g.name, g]))
    const usedIds = new Set(groups.value.map((g) => g.id))
    const added: AccountGroup[] = []
    let order = groups.value.length ? Math.max(...groups.value.map((g) => g.order)) + 1 : 0

    for (const raw of [...incoming].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
      const name = (raw?.name ?? '').trim()
      if (!name || !raw?.id) continue
      const existing = byName.get(name)
      if (existing) {
        map.set(raw.id, existing.id)
        continue
      }
      // 备份 id 在本机没被占用就沿用，能让同一份备份反复恢复时保持稳定
      const id = usedIds.has(raw.id) ? crypto.randomUUID() : raw.id
      const group: AccountGroup = { id, name, order: order++ }
      usedIds.add(id)
      byName.set(name, group)
      added.push(group)
      map.set(raw.id, id)
    }

    if (added.length) groups.value = [...groups.value, ...added]
    return map
  }

  /** 恢复备份时先在本机检查凭据。离线时仍可恢复分组及用量快照。 */
  async function importFullData(data: AccountExportData, report: ImportReporter): Promise<void> {
    const created: Account[] = []
    const indices: number[] = []
    const duplicate = importDuplicates()
    const baseTime = importBaseTime()
    const list = data.accounts ?? []
    const total = list.length

    /*
     * 先把备份里的分组定义落地，得到「备份里的 id -> 本机的 id」映射。
     * 备份文件的 id 在本机可能不存在（换机恢复），直接沿用会变成悬空 id；
     * 同名分组则复用本机已有的那个，不重复建。
     */
    const groupsBefore = groups.value.length
    const groupIdMap = restoreGroups(data.groups)
    const existingGroups = groupMap.value

    for (const [i, raw] of list.entries()) {
      if (typeof raw?.credentials?.refreshToken !== 'string' || !raw.credentials.refreshToken.trim()) {
        report(i, { state: 'fail', error: t('accounts.noValidRefreshToken') })
        continue
      }
      if (
        (raw.idp != null && typeof raw.idp !== 'string') ||
        (raw.email != null && typeof raw.email !== 'string')
      ) {
        report(i, { state: 'fail', error: t('accountIo.noValidCredentials') })
        continue
      }
      const provider = raw.credentials.provider
      const idp = normalizeIdp(raw.idp || (typeof provider === 'string' ? provider : undefined))
      const email = raw.email || ''
      if (duplicate(email, idp, raw.userId)) {
        report(i, { state: 'skipped', provider: idp })
        continue
      }
      // 分组 ID 优先映射到本机同名分组，无法匹配时仅保留本机存在的 ID。
      const mappedGroupIds = groupIdsOf(raw)
        .map((id) => groupIdMap.get(id) ?? (existingGroups.has(id) ? id : undefined))
        .filter((id): id is string => !!id)
      // 导入的账号一律进正常列表，不保留备份里的回收站标记
      const { trashedAt: _dropTrash, modelCount: _dropCount, ...restRaw } = withGroupIds(raw, mappedGroupIds)
      created.push({
        ...restRaw,
        credentials: {
          ...raw.credentials,
          provider: idp,
          authMethod: raw.credentials.authMethod ?? authMethodOf(idp)
        },
        email,
        id: raw.id || crypto.randomUUID(),
        idp,
        isActive: false,
        usage: raw.usage ?? emptyUsage(),
        subscription: raw.subscription ?? { type: 'Free' },
        status: raw.status ?? 'unknown',
        createdAt: baseTime + (total - i),
        lastUsedAt: raw.lastUsedAt ?? baseTime
      })
      indices.push(i)
    }

    if (created.length) {
      tasks.value.import = {
        ...idleTask('import-validation'),
        running: true,
        label: t('accounts.taskImportValidating'),
        total: created.length
      }
      try {
        const limit = settingsStore.settings.importConcurrency || DEFAULT_SETTINGS.importConcurrency
        await runPool(created, limit, async (account, index) => {
          const original = indices[index]!
          report(original, { state: 'running', provider: account.idp })
          try {
            const res = await window.api.checkAccountStatus(toPlain(account))
            if (res.success && res.data) {
              Object.assign(account, snapshotChanges(account, account, res.data))
              await loadInitialModels(account, true)
            }
          } catch {
            // 备份恢复不依赖网络，验证失败时不向模型接口发送凭据。
          } finally {
            tasks.value.import.done++
            report(original, { state: 'ok', email: account.email, tier: account.subscription.title })
          }
        })
      } finally {
        tasks.value.import.running = false
      }
      accounts.value = [...accounts.value, ...created]
    }
    // 即使所有账号都跳过，也需要保存新增分组。
    if (created.length || groups.value.length !== groupsBefore) persist(true)
  }

  // 刷新 Token

  function snapshotChanges(account: Account, previous: Account, snapshot: AccountSnapshot): Partial<Account> {
    const profileArn = snapshot.profileArn && sameProfile(account, previous)
      ? snapshot.profileArn
      : account.profileArn || account.credentials.profileArn
    const credentials = snapshot.accessToken && account.credentials.accessToken === previous.credentials.accessToken
      ? renewCredentials(account.credentials, {
          accessToken: snapshot.accessToken,
          refreshToken: snapshot.refreshToken || account.credentials.refreshToken,
          expiresIn: snapshot.expiresIn ?? DEFAULT_EXPIRES_IN
        })
      : account.credentials
    return {
      email: snapshot.email || account.email,
      userId: snapshot.userId ?? account.userId,
      // 记住主进程实测生效的 profileArn，下轮一次命中（Enterprise 免去重问 profile）
      profileArn,
      subscription: snapshot.subscription,
      usage: snapshot.usage,
      status: 'active',
      lastError: undefined,
      lastCheckedAt: Date.now(),
      credentials: profileArn === credentials.profileArn ? credentials : { ...credentials, profileArn }
    }
  }

  function applySnapshot(previous: Account, snapshot: AccountSnapshot): void {
    const account = get(previous.id)
    if (!account) return
    void window.api.recordUsagePoint(account.id, toPlain(snapshot.usage))
    updateAccount(account.id, snapshotChanges(account, previous, snapshot))
  }

  async function refreshToken(id: string): Promise<{ ok: boolean; error?: string; syncedToIde?: boolean }> {
    const account = get(id)
    if (!account) return { ok: false, error: t('accounts.accountNotFound') }

    const res = await window.api.refreshAccountToken(toPlain(account))
    if (!res.success || !res.data) {
      // 凭证被拒和网络异常要区分状态，但错误文案一律保留接口原始返回，便于排查
      const raw = res.error || t('accounts.tokenRefreshFailed')
      updateAccount(id, {
        status: isCredentialRejected(raw) ? 'expired' : 'error',
        lastError: raw,
        lastCheckedAt: Date.now()
      })
      return { ok: false, error: raw }
    }

    // 等待异步操作后重新读取凭证，避免覆盖并行更新。
    const latest = get(id) ?? account
    updateAccount(id, {
      credentials: renewCredentials(latest.credentials, res.data),
      status: 'active',
      lastError: undefined
    })
    return { ok: true, syncedToIde: res.data.syncedToIde }
  }

  /**
   * 同步主进程主动续期后的新凭证。
   *
   * 主进程只对 IDE 激活账号续期，并且会把新凭证写进磁盘。渲染进程若不同步，
   * 内存里留着的旧 refreshToken 会在下一次 persist 时覆盖磁盘（全量写入），
   * 之后无论谁再拿它去刷新都会 invalid_grant，表现就是自动刷新时不时失败。
   */
  function applyRenewedCredentials(payload: ProactiveRenewalPayload): void {
    if (!loader.loaded) {
      void ensureRows().then(() => applyRenewedCredentials(payload))
        .catch(error => console.error('[Account]', error))
      return
    }
    const account = get(payload.accountId)
    if (!account) return
    updateAccount(payload.accountId, {
      credentials: renewCredentials(account.credentials, payload),
      /* 主进程无法将续期结果写入 IDE 时清除激活标记，由 refreshExpiringKeys 接管刷新。 */
      ...(payload.syncedToIde ? {} : { isActive: false }),
      status: 'active',
      lastError: undefined
    })
    console.info(
      payload.syncedToIde
        ? `[ProactiveRenewal] 已同步续期后的凭证：${account.email}` // i18n-ignore：console 日志，不翻译
        : `[ProactiveRenewal] 已同步凭证，但该账号不再由主动续期负责：${account.email}` // i18n-ignore：console 日志，不翻译
    )
  }

  async function checkStatus(id: string): Promise<{ ok: boolean; error?: string }> {
    const account = get(id)
    if (!account) return { ok: false, error: t('accounts.accountNotFound') }

    const res = await window.api.checkAccountStatus(toPlain(account))
    if (!res.success || !res.data) {
      const raw = res.error || t('accounts.usageRefreshFailed')
      const credentialGone = !res.banned && isCredentialRejected(raw)
      updateAccount(id, {
        status: res.banned ? 'banned' : credentialGone ? 'expired' : 'error',
        lastError: raw,
        lastCheckedAt: Date.now()
      })
      return { ok: false, error: raw }
    }
    applySnapshot(account, res.data)
    return { ok: true }
  }

  /**
   * 按设置里的「每刷新 N 个等待 M 秒」生成本轮的频率闸门。
   * 每轮（一次批量刷新）单独计数；暂停时间写进所在通道，标题栏据此显示倒计时。
   */
  function createRefreshGate(lane: RefreshLane, shouldAbort?: () => boolean): RateGate {
    const { refreshThrottleEvery, refreshThrottleWaitSeconds } = settingsStore.settings
    return createRateGate({
      every: refreshThrottleEvery ?? DEFAULT_SETTINGS.refreshThrottleEvery,
      waitMs: (refreshThrottleWaitSeconds ?? DEFAULT_SETTINGS.refreshThrottleWaitSeconds) * 1000,
      shouldAbort,
      onPause: (until) => {
        tasks.value[lane].throttleUntil = until
        if (until) {
          console.info(
            `[Account] 频率限制：每刷新 ${refreshThrottleEvery} 个暂停 ${refreshThrottleWaitSeconds}s` // i18n-ignore：console 日志，不翻译
          )
        }
      }
    })
  }

  /** 同一通道只允许一个任务执行。接管等待期间，仅最新的请求可以启动。 */
  const requested: Partial<Record<RefreshLane, symbol>> = {}
  const laneRuns: Record<RefreshLane, { aborted: boolean; run: Promise<BatchResult> | null }> = {
    key: { aborted: false, run: null },
    usage: { aborted: false, run: null }
  }

  /**
   * 正在被某条通道处理的账号。密钥通道与用量通道可以同时跑，但同一个账号不能同时在两边：
   * 刷新密钥会轮换 refreshToken，另一边若恰好 401 也去刷，两边拿同一个旧 refreshToken，
   * 必有一边 invalid_grant，账号会被错标成失效。
   */
  const inFlight = new Set<string>()

  async function stopLaneRun(lane: RefreshLane): Promise<void> {
    const state = laneRuns[lane]
    if (!state.run) return
    state.aborted = true
    try {
      await state.run
    } catch {
      // 内部已逐个兜住异常，这里只关心它已经结束
    }
  }

  /** 当前是否有可终止的账号刷新任务（导入校验不算） */
  const refreshTaskRunning = derive(
    () => tasks.value.key.running || tasks.value.usage.running
  )

  /** 任一刷新通道处于「正在终止」 */
  const refreshAborting = derive(
    () => tasks.value.key.aborting || tasks.value.usage.aborting
  )

  /** 终止指定通道，等待在途请求完成并记录中止状态。 */
  function abortRefresh(lane?: RefreshLane): void {
    for (const target of lane ? [lane] : REFRESH_LANES) {
      delete requested[target]
      const state = tasks.value[target]
      if (!state.running) continue
      laneRuns[target].aborted = true
      state.aborting = true
      console.info(`[Account] 用户终止：${state.label}`)
    }
  }

  /** 把单步调用的结果 / 异常收敛成 { ok, error } */
  async function runStep(
    step: () => Promise<{ ok: boolean; error?: string }>
  ): Promise<RefreshStepResult> {
    try {
      const res = await step()
      return res.ok ? { ok: true } : { ok: false, error: res.error || t('accounts.unknownError') }
    } catch (e) {
      return { ok: false, error: errorMessage(e) }
    }
  }

  /** 排队期间账号可能移入回收站，两个开关也可能改变。只保留本轮原计划中的步骤。 */
  function autoRefreshPlan(id: string, wanted: RefreshPlan): RefreshPlan | null {
    const account = get(id)
    if (!account) return null
    if (!isTrashed(account)) return wanted
    const settings = settingsStore.settings
    const key = wanted !== 'usage' && settings.autoRefreshTrashedAccountKey
    const usage = wanted !== 'key' && settings.autoRefreshTrashedAccountUsage
    if (key && usage) return 'both'
    return key ? 'key' : usage ? 'usage' : null
  }

  /**
   * 逐个账号先刷新密钥、紧接着刷新用量与积分，两步结果分开记录。
   * 密钥刷新失败也照样查用量：用量查询遇到 401 会自己续期，
   * 可能出现「密钥刷新失败、积分刷新成功」，分开记才看得出来。
   */
  async function refreshKeyThenUsage(id: string, trigger: RefreshTaskTrigger): Promise<RefreshSteps> {
    const key = await runStep(() => refreshToken(id))
    if (trigger === 'auto' && !autoRefreshPlan(id, 'usage')) return { key }
    const usage = await runStep(() => checkStatus(id))
    return { key, usage }
  }

  // label 写成 getter：每轮开始时按当前界面语言取文案
  const BATCH_META = {
    refresh: {
      type: 'account-key-refresh',
      get label() {
        return t('accounts.taskKeyRefresh')
      },
      log: 'key',
      lane: 'key'
    },
    check: {
      type: 'account-usage-refresh',
      get label() {
        return t('accounts.taskUsageRefresh')
      },
      log: 'usage',
      lane: 'usage'
    },
    both: {
      type: 'account-full-refresh',
      get label() {
        return t('accounts.taskFullRefresh')
      },
      log: 'both',
      lane: 'key'
    }
  } as const

  type BatchKind = keyof typeof BATCH_META

  /** 密钥与用量一起刷的那轮是否在跑：它占着密钥通道，同时也在刷用量 */
  const fullRefreshRunning = derive(
    () => tasks.value.key.running && tasks.value.key.type === 'account-full-refresh'
  )

  /**
   * 新任务要接管哪些通道：只刷密钥接管密钥通道，只刷用量接管用量通道，
   * 两者一起刷接管两条；正在跑「密钥与积分」时再来只刷用量的，也把它停掉，否则同一批账号被刷两遍。
   */
  function lanesToTakeOver(kind: BatchKind): RefreshLane[] {
    if (kind === 'both') return [...REFRESH_LANES]
    if (kind === 'check' && fullRefreshRunning.value) return ['usage', 'key']
    return [BATCH_META[kind].lane]
  }

  /**
   * 按 ids 顺序并发启动任务，完成顺序取决于响应。密钥与用量通道独立，同通道只运行一轮。
   * both 依次刷新单个账号的密钥和用量，按账号的刷新策略可仅执行其中一步。
   */
  async function runBatch(
    ids: string[],
    kind: BatchKind,
    onProgress?: (done: number, total: number) => void,
    trigger: RefreshTaskTrigger = 'manual',
    only?: ReadonlyMap<string, 'key' | 'usage'>
  ): Promise<BatchResult> {
    if (ids.length === 0) return { success: 0, failed: 0, skipped: 0, messages: [] }
    const lane = BATCH_META[kind].lane
    const required = kind === 'both' ? REFRESH_LANES : [lane]
    const ticket = Symbol()
    for (const target of required) requested[target] = ticket
    const active = lanesToTakeOver(kind).filter(target => laneRuns[target].run)
    if (active.length) {
      await Promise.all(active.map(stopLaneRun))
      if (required.some(target => requested[target] !== ticket)) {
        return { success: 0, failed: 0, skipped: 0, messages: [], aborted: true }
      }
    }
    const run = runInAction(() => {
      const task = executeBatch(ids, kind, onProgress, trigger, only)
      laneRuns[lane].run = task
      return task
    })
    try {
      return await run
    } finally {
      if (laneRuns[lane].run === run) laneRuns[lane].run = null
    }
  }

  async function executeBatch(
    ids: string[],
    kind: BatchKind,
    onProgress: ((done: number, total: number) => void) | undefined,
    trigger: RefreshTaskTrigger,
    only?: ReadonlyMap<string, 'key' | 'usage'>
  ): Promise<BatchResult> {
    const result: BatchResult = { success: 0, failed: 0, skipped: 0, messages: [] }
    const meta = BATCH_META[kind]
    const lane = meta.lane
    const runtime = laneRuns[lane]
    runtime.aborted = false
    const gate = createRefreshGate(lane, () => runtime.aborted)
    const recorder = refreshLog.begin(meta.log, trigger, ids.length)

    const state = tasks.value[lane]
    state.running = true
    state.type = meta.type
    state.label = meta.label
    state.total = ids.length
    state.done = 0
    state.aborting = false
    state.throttleUntil = null
    state.logId = recorder.id

    function advance(): void {
      state.done++
      onProgress?.(state.done, ids.length)
    }

    // 入队后列表仍可编辑。手动刷新允许从回收站发起。
    function planOrSkip(id: string): RefreshPlan | null {
      const wanted = kind === 'both' ? only?.get(id) ?? 'both' : meta.log
      const plan = trigger === 'auto' ? autoRefreshPlan(id, wanted) : wanted
      if (plan) return plan
      result.skipped++
      recorder.skip()
      advance()
      return null
    }

    // running 必须在 finally 里复位：池子里任何一个任务抛异常都会让整个 runPool reject，
    // 一旦这里漏掉复位，running 会永久为 true，之后这条通道的自动刷新都会被静默跳过
    let finished = false
    try {
      await runPool(
        ids,
        settingsStore.settings.concurrency,
        async (id) => {
          // 已终止：剩下的账号直接跳过（不计进度，不记日志）
          if (runtime.aborted || !planOrSkip(id)) return
          if (!(await gate.enter())) return
          // 另一条通道正在处理这个账号：等它处理完再动，见 inFlight
          while (!runtime.aborted && inFlight.has(id)) {
            await new Promise((resolve) => setTimeout(resolve, 150))
          }
          // 限速或另一条通道的等待结束后，再按最新记录决定是否发请求。
          const step = runtime.aborted ? null : planOrSkip(id)
          if (!step) {
            gate.leave()
            return
          }
          inFlight.add(id)
          // 单个账号的异常必须就地兜住：抛出去会中断所在的并发通道，
          // 该通道排队中的账号会被整批丢掉，表现为「一批里有些账号没刷新」
          const email = get(id)?.email ?? id
          try {
            const steps: RefreshSteps =
              step === 'key'
                ? { key: await runStep(() => refreshToken(id)) }
                : step === 'usage'
                  ? { usage: await runStep(() => checkStatus(id)) }
                  : await refreshKeyThenUsage(id, trigger)
            const errors = [steps.key, steps.usage].filter((s) => s && !s.ok).map((s) => s!.error)
            if (errors.length === 0) result.success++
            else {
              result.failed++
              result.messages.push(`${email}：${errors.join('；')}`)
            }
            recorder.record(id, email, steps)
          } finally {
            inFlight.delete(id)
            gate.leave()
            advance()
          }
        },
        // 上游按突发流量限流，通道同帧起跑时一批里总有几个吃 403
        { staggerMs: 400, shouldStop: () => runtime.aborted }
      )
      finished = !runtime.aborted
    } finally {
      result.aborted = !finished
      try {
        recorder.finish(finished ? 'done' : 'aborted')
      } finally {
        runInAction(() => {
          state.running = false
          state.aborting = false
          state.throttleUntil = null
          state.logId = null
          runtime.aborted = false
        })
        persist(true)
      }
      console.info(
        `[Account] ${state.label}结束：共 ${ids.length}，成功 ${result.success}，失败 ${result.failed}，跳过 ${result.skipped}` // i18n-ignore：console 日志，不翻译
      )
    }
    return result
  }

  // 切号 / IDE 同步

  async function switchTo(
    id: string
  ): Promise<{ ok: boolean; error?: string; result?: SwitchAccountResult }> {
    const account = get(id)
    if (!account) return { ok: false, error: t('accounts.accountNotFound') }

    const res = await window.api.switchAccount(loginPayloadOf(account))
    if (!res.success || !res.data) {
      console.warn(`[Account] 切换到 ${account.email} 失败：${res.error}`)
      return { ok: false, error: res.error }
    }

    const result = res.data
    console.info(
      `[Account] 已切换到 ${account.email}（profileArn 校验${result.verified ? '通过' : '未通过'}）` // i18n-ignore：console 日志，不翻译
    )
    accounts.value = accounts.value.map((a) =>
      a.id === id
        ? {
            ...a,
            isActive: true,
            lastUsedAt: Date.now(),
            status: 'active',
            lastError: undefined,
            // 记住主进程实测可用的 profileArn，下次切号少试一轮
            profileArn: result.profileArn || a.profileArn,
            credentials: renewCredentials(a.credentials, result)
          }
        : withFlag(a, 'isActive', false)
    )
    ++ideRequest
    activeAccountId.value = id
    persist(true)
    return { ok: true, result }
  }

  /**
   * 把账号写入本机 kiro-cli 的凭证库。
   * 与切号到 IDE 不同：这不改变 IDE 的激活账号，只回写轮换后的凭证。
   */
  async function loginToCli(
    id: string, reuseIdeLogin = false
  ): Promise<{ ok: boolean; error?: string; result?: KiroCliLoginResult }> {
    const account = get(id)
    if (!account) return { ok: false, error: t('accounts.accountNotFound') }

    const res = await window.api.loginKiroCli({ ...loginPayloadOf(account), reuseIdeLogin })
    if (!res.success || !res.data) {
      console.warn(`[Account] 写入 kiro-cli 失败（${account.email}）：${res.error}`)
      return { ok: false, error: res.error }
    }

    const result = res.data
    console.info(
      `[Account] 已写入 kiro-cli：${account.email}（${result.accountType || '未知'}，校验${result.verified ? '通过' : '未通过'}）` // i18n-ignore：console 日志，不翻译
    )
    // 刷新轮换出的新凭证回写内存，否则下次用旧 refreshToken 会失败
    accounts.value = accounts.value.map((a) =>
      a.id === id ? { ...a, credentials: renewCredentials(a.credentials, result) } : a
    )
    persist(true)
    // 写入后这个账号就是 CLI 当前使用中账号，按凭证库实际值回读对齐
    await syncActiveFromCli()
    return { ok: true, result }
  }

  /** 新检测和登录操作使尚未返回的检测失效。 */
  async function applyCrewState(state: KiroCrewActive, request: number): Promise<void> {
    if (request !== crewRequest) return
    if (state.mode === 'unverified' || state.mode === 'unavailable') {
      crewState.value = state
      return
    }
    if (!loader.loaded) {
      const marked = overview.value?.activeRows?.find(row => row.crewSession)
      if (marked?.id !== state.accountId || marked?.crewSession !== state.session) await ensureRows()
    }
    if (request !== crewRequest) return
    crewState.value = state
    if (!loader.loaded) return
    const marker = (row: Account) => row.id === state.accountId ? state.session : undefined
    if (!accounts.value.some(row => row.crewSession !== marker(row))) return
    accounts.value = accounts.value.map(row => {
      const crewSession = marker(row)
      return row.crewSession === crewSession ? row : { ...row, crewSession }
    })
    persist(true)
  }

  async function syncActiveFromCrew(): Promise<void> {
    const request = ++crewRequest
    const result = await window.api.getKiroCrewActive().catch(() => null)
    await applyCrewState(result?.success && result.data ? result.data : { mode: 'unavailable' }, request)
  }

  async function detectLogins(): Promise<void> {
    await Promise.all([syncActiveFromIde(), syncActiveFromCli(), syncActiveFromCrew()])
  }

  /** 主进程按所选账号 ID 读取已保存的凭据，不依赖 CLI 当前使用的账号。 */
  async function syncToCrew(id: string): Promise<KiroCrewSyncResult> {
    if (!loader.loaded || !get(id) || !(await writer.save(snapshotForStore()))) return { status: 'failed' }
    ++crewRequest
    const result = await window.api.syncKiroCrew(id)
    if (!result.success || !result.data) return { status: 'failed' }
    const reply = result.data
    if (reply.status === 'synced') {
      await applyCrewState({ mode: 'independent', signedIn: true, accountId: id, session: reply.session }, ++crewRequest)
    } else if (reply.status === 'legacy') {
      await applyCrewState({ mode: 'shared', usesCli: true }, ++crewRequest)
    } else if (reply.status === 'changed') {
      await syncActiveFromCrew()
    }
    return reply
  }

  async function logoutCrew(id: string, session: string): Promise<KiroCrewLogoutResult> {
    if (!session || activeAccountCrew.value?.id !== id || crewState.value?.session !== session) return 'changed'
    ++crewRequest
    const result = await window.api.logoutKiroCrew(id, session)
    const status = result.success && result.data ? result.data : 'failed'
    if (status === 'signedOut') await applyCrewState({ mode: 'independent' }, ++crewRequest)
    await syncActiveFromCrew()
    return status
  }

  /** 读本地 kiro-auth-token.json，按 refreshToken 反向匹配当前激活账号 */
  async function syncActiveFromIde(): Promise<void> {
    const request = ++ideRequest
    if (!overview.value && !accounts.value.length) {
      activeAccountId.value = null
      return
    }
    const res = await window.api.getActiveKiroToken()
    if (request !== ideRequest) return
    const diskRefresh = res.success ? res.data?.refreshToken : undefined
    // A changed or removed local session needs the complete, latest table.
    if (!loader.loaded) {
      const marked = overview.value?.activeRows?.find(row => row.isActive)
      if (diskRefresh ? marked?.credentials.refreshToken === diskRefresh : !marked) return
      await ensureRows()
      if (request !== ideRequest) return
    }
    const matchedId = diskRefresh
      ? accounts.value.find((a) => a.credentials.refreshToken === diskRefresh)?.id ?? null
      : null
    const changed = accounts.value.some((a) => a.isActive !== (a.id === matchedId))
    if (!changed) {
      activeAccountId.value = matchedId
      return
    }
    // 数组照旧整体替换（触发通知与持久化的语义不变），值没变的账号沿用原对象
    accounts.value = accounts.value.map((a) => withFlag(a, 'isActive', a.id === matchedId))
    activeAccountId.value = matchedId
    persist()
  }

  async function logoutIde(): Promise<{ ok: boolean; deleted?: number; error?: string }> {
    const res = await window.api.logoutKiro()
    if (!res.success) return { ok: false, error: res.error }
    ++ideRequest
    accounts.value = accounts.value.map((a) => withFlag(a, 'isActive', false))
    activeAccountId.value = null
    persist(true)
    return { ok: true, deleted: res.data?.deleted }
  }

  /**
   * 读本机 kiro-cli 凭证库，按 refresh_token（取不到时回退 email）反向匹配，
   * 标出 Kiro CLI 当前使用中的账号。
   */
  async function syncActiveFromCli(): Promise<void> {
    const request = ++cliRequest
    if (!overview.value && !accounts.value.length) {
      cliActiveAccountId.value = null
      return
    }
    const res = await window.api.getKiroCliActive()
    if (request !== cliRequest) return
    const active = res.success ? res.data : null
    if (!loader.loaded) {
      const marked = overview.value?.activeRows?.find(row => row.isActiveCli)
      // Email-only matches use the original case-insensitive search on all rows.
      if (active?.refreshToken ? marked?.credentials.refreshToken === active.refreshToken : !marked && !active?.email) return
      await ensureRows()
      if (request !== cliRequest) return
    }
    let matchedId: string | null = null
    if (active?.refreshToken) {
      matchedId =
        accounts.value.find((a) => a.credentials.refreshToken === active.refreshToken)?.id ?? null
    }
    // 社交登录等拿不到 refresh_token 时退回按邮箱匹配
    if (!matchedId && active?.email) {
      const email = active.email.toLowerCase()
      matchedId = accounts.value.find((a) => a.email.toLowerCase() === email)?.id ?? null
    }
    const changed = accounts.value.some((a) => !!a.isActiveCli !== (a.id === matchedId))
    if (!changed) {
      cliActiveAccountId.value = matchedId
      return
    }
    accounts.value = accounts.value.map((a) => withFlag(a, 'isActiveCli', a.id === matchedId))
    cliActiveAccountId.value = matchedId
    persist()
  }

  async function logoutCli(): Promise<{ ok: boolean; error?: string }> {
    const res = await window.api.logoutKiroCli()
    if (!res.success) return { ok: false, error: res.error }
    ++cliRequest
    accounts.value = accounts.value.map((a) => withFlag(a, 'isActiveCli', false))
    cliActiveAccountId.value = null
    persist(true)
    return { ok: true }
  }

  // 自动刷新调度

  /** 两条自动任务各自的锁：一轮没跑完不重入，但两条之间互不等待 */
  const autoRunning: Record<AutoKind, boolean> = { key: false, usage: false }

  /** 下一轮密钥 / 用量刷新的时间戳，未启用时为 null，供界面展示 */
  const nextKeyRefreshAt = cell<number | null>(null)
  const nextUsageRefreshAt = cell<number | null>(null)

  /**
   * 上次真正跑完一轮的时间，落 localStorage 跨启动保留。
   * 冷启动时据此判断是否已经欠了一轮，欠了就立刻补跑，不必再等一个完整间隔。
   */
  const LAST_RUN_STORAGE = {
    key: 'kal:auto-key-refresh-at',
    usage: 'kal:auto-usage-refresh-at'
  } as const

  type AutoKind = keyof typeof LAST_RUN_STORAGE

  /** 两条自动任务 */
  const AUTO_KINDS: readonly AutoKind[] = ['key', 'usage']

  /** 两条任务各自对应的设置项（开关、间隔分钟数）与下一轮时间 */
  const AUTO_TASKS = {
    key: { enabled: 'autoRefresh', interval: 'keyRefreshInterval', nextAt: nextKeyRefreshAt },
    usage: {
      enabled: 'autoRefreshUsage',
      interval: 'usageRefreshInterval',
      nextAt: nextUsageRefreshAt
    }
  } as const

  // 已生效的间隔（分钟）。设置对象是整体替换的，换主题、折叠侧边栏这类无关改动
  // 也会触发外部订阅，靠这两个值判断间隔是否真的变了，避免倒计时被无故清零
  const appliedInterval: Record<AutoKind, number> = { key: 0, usage: 0 }

  function readLastRun(kind: AutoKind): number {
    const raw = Number(localStorage.getItem(LAST_RUN_STORAGE[kind]))
    // 缺记录（首次启动）或数据被改坏时返回 0，一律按「欠一轮」处理
    return Number.isFinite(raw) && raw > 0 ? raw : 0
  }

  function markRan(kind: AutoKind): void {
    try {
      localStorage.setItem(LAST_RUN_STORAGE[kind], String(Date.now()))
    } catch {
      // 隐私模式下 localStorage 可能不可写，退化成「每次启动都补跑一轮」
    }
  }

  const intervalMs = (kind: AutoKind): number =>
    Math.max(1, settingsStore.settings[AUTO_TASKS[kind].interval]) * 60_000

  /**
   * 只处理即将到期的密钥。启用主动续期时，IDE 当前账号由专用任务刷新并同步写盘。
   * 其余账号按额度策略决定是否跳过本轮。
   */
  async function refreshExpiringKeys(): Promise<void> {
    const renewalOn = settingsStore.settings.proactiveRenewalEnabled
    const skipKey = settingsStore.settings.skipExhaustedAccountKey
    const now = Date.now()
    let exhausted = 0
    const scope = settingsStore.settings.autoRefreshTrashedAccountKey ? accounts.value : liveAccounts.value
    const soon = scope.filter((a) => {
      if (a.status === 'banned' || (renewalOn && a.isActive)) return false
      if (a.credentials.expiresAt - now >= AUTO_REFRESH_WINDOW_MS) return false
      if (skipsExhaustedKey(a, skipKey, now)) {
        exhausted++
        return false
      }
      return true
    })
    const ids = oldestCheckedFirst(soon)
    const skippedText = exhausted ? `（跳过 ${exhausted} 个额度已用完账号）` : '' // i18n-ignore：只拼进 console 日志，日志不翻译
    if (!ids.length) {
      console.info(`[AutoRefresh] 本轮没有需要刷新的即将过期账号，跳过密钥刷新${skippedText}`)
      return
    }
    if (exhausted) console.info(`[AutoRefresh] 开始刷新密钥：${ids.length} 个账号${skippedText}`)
    // 自动任务保持静默：定时弹通知会打扰，结果看任务管理与卡片状态
    await runBatch(ids, 'refresh', undefined, 'auto')
  }

  /** 后台静默刷新用量，跳过封禁、凭证失效及策略排除的账号。临时错误留待下轮重试。 */
  async function refreshAllUsage(): Promise<void> {
    const { skipExhaustedAccountKey, skipExhaustedAccountUsage } = settingsStore.settings
    const skip = { key: skipExhaustedAccountKey, usage: skipExhaustedAccountUsage }
    const now = Date.now()
    let invalid = 0
    let exhausted = 0
    const scope = settingsStore.settings.autoRefreshTrashedAccountUsage ? accounts.value : liveAccounts.value
    const runnable = scope.filter((a) => {
      const plan = accountRefreshPlan(a, { key: false, usage: true }, skip, now)
      if (plan.reason === 'invalid') invalid++
      else if (plan.reason === 'exhausted') exhausted++
      return plan.usage
    })
    const ids = oldestCheckedFirst(runnable)
    if (!ids.length) return
    const startedAt = Date.now()
    const skippedParts = [
      invalid ? `${invalid} 个封禁或凭证失效账号` : '', // i18n-ignore：只拼进 console 日志，日志不翻译
      exhausted ? `${exhausted} 个额度已用完账号` : '' // i18n-ignore：只拼进 console 日志，日志不翻译
    ].filter(Boolean)
    console.info(
      `[AutoRefresh] 开始刷新用量：${ids.length} 个账号` + // i18n-ignore：console 日志，不翻译
        (skippedParts.length ? `（跳过 ${skippedParts.join('、')}）` : '') // i18n-ignore：console 日志，不翻译
    )
    const res = await runBatch(ids, 'check', undefined, 'auto')
    // 打印耗时便于对照间隔：耗时接近或超过间隔时下一轮会紧接着开始
    console.info(
      `[AutoRefresh] 用量刷新结束：成功 ${res.success}，失败 ${res.failed}，` + // i18n-ignore：console 日志，不翻译
        `耗时 ${Math.round((Date.now() - startedAt) / 1000)}s` // i18n-ignore：console 日志，不翻译
    )
    if (res.failed) console.warn('[AutoRefresh] 用量刷新失败明细：', res.messages)
  }

  /**
   * 用量轮次到期时上一轮用量（自动或手动）还没跑完：跳过这一轮，把到期时间按间隔往后推到下一个未来的点。
   *
   * 账号多、又开了频率限制时一轮可能远超间隔，若只是「等它结束再补跑」，
   * 两轮会首尾相接、实际上不停地刷；这里直接跳过，保持节奏。
   */
  function skipOverlappedUsageRound(at: number): void {
    if (nextUsageRefreshAt.value === null || at < nextUsageRefreshAt.value) return
    const interval = intervalMs('usage')
    let due = nextUsageRefreshAt.value
    while (due <= at) due += interval
    nextUsageRefreshAt.value = due
    console.info(
      `[AutoRefresh] 上一轮用量刷新还没结束，跳过本轮，下一轮 ${new Date(due).toLocaleTimeString('zh-CN', { hour12: false })}` // i18n-ignore：console 日志，不翻译
    )
  }

  /** 跑一轮自动任务并维护下一轮时间；两条任务各自独立，互不等待 */
  async function runAutoRound(kind: AutoKind, at: number, job: () => Promise<void>): Promise<void> {
    const { nextAt } = AUTO_TASKS[kind]
    autoRunning[kind] = true
    // 到期时间先往后推一轮再执行：中途异常也不会卡在「一直到期」的状态里反复重试。
    // 执行结束后只在「已经超过下一轮时间」时才顺延，否则每轮都会被本轮耗时顶后一截，
    // 账号多的时候实际间隔会越跑越长
    const next = at + intervalMs(kind)
    nextAt.value = next
    try {
      if (!loader.loaded) {
        await ensureRows()
        // The user may have disabled or rescheduled this task while loading.
        if (!settingsStore.settings[AUTO_TASKS[kind].enabled] || nextAt.value !== next) return
      }
      await job()
      markRan(kind)
      if (nextAt.value === next && Date.now() >= next) nextAt.value = Date.now() + intervalMs(kind)
    } catch (e) {
      console.error(`[AutoRefresh] 本轮${kind === 'key' ? '密钥' : '用量'}自动刷新异常：`, e)
    } finally {
      autoRunning[kind] = false
    }
  }

  /**
   * 到期时检查两条任务；到期就跑，跑完从当前时间重新计时。
   * 密钥刷新与用量刷新各走一条通道，可以同时进行：
   *  - 密钥轮次到期时密钥通道还被占着（上一轮自动、或手动批量）：保持到期状态，通道空出来的下一个 tick 就跑；
   *  - 用量轮次到期时用量通道还被占着（含「密钥与积分」一起刷的那轮）：跳过本轮、顺延到下一个间隔。
   */
  function autoTick(): void {
    const at = Date.now()
    const keyDue = nextKeyRefreshAt.value !== null && at >= nextKeyRefreshAt.value
    const usageDue = nextUsageRefreshAt.value !== null && at >= nextUsageRefreshAt.value

    if (keyDue && !autoRunning.key && !tasks.value.key.running) {
      void runAutoRound('key', at, refreshExpiringKeys)
    }
    if (usageDue) {
      if (autoRunning.usage || tasks.value.usage.running || fullRefreshRunning.value) {
        skipOverlappedUsageRound(at)
      } else {
        void runAutoRound('usage', at, refreshAllUsage)
      }
    }
  }

  const { start: ensureTick, stop: stopTick } = deadlineTimer(
    [nextKeyRefreshAt, nextUsageRefreshAt], autoTick
  )

  /** 任务完成后重新计时，手动全量刷新也重置下一轮间隔。 */
  function scheduleRefresh(kind: AutoKind): void {
    const { enabled, interval, nextAt } = AUTO_TASKS[kind]
    appliedInterval[kind] = settingsStore.settings[interval]
    if (!settingsStore.settings[enabled]) {
      nextAt.value = null
      return
    }
    // 调用方刚刚全量刷过，等价于跑完一轮，记下来供下次启动判断
    markRan(kind)
    nextAt.value = Date.now() + intervalMs(kind)
    ensureTick()
  }

  /** 密钥刷新整轮重新计时，见 scheduleRefresh */
  function scheduleKeyRefresh(): void {
    scheduleRefresh('key')
  }

  /** 用量刷新整轮重新计时，同上 */
  function scheduleUsageRefresh(): void {
    scheduleRefresh('usage')
  }

  /** 按上次完成时间加间隔安排任务，逾期时在下一次 tick 补跑。 */
  function alignNextRun(kind: AutoKind): number {
    const interval = intervalMs(kind)
    const due = readLastRun(kind) + interval
    // 已经欠一轮：统一归到当下，界面显示「本轮正在执行…」而不是一个久远的时间
    return due <= Date.now() ? Date.now() : due
  }

  function alignRefresh(kind: AutoKind): void {
    const { enabled, interval, nextAt } = AUTO_TASKS[kind]
    appliedInterval[kind] = settingsStore.settings[interval]
    if (!settingsStore.settings[enabled]) {
      nextAt.value = null
      return
    }
    nextAt.value = alignNextRun(kind)
    ensureTick()
  }

  /**
   * 按当前设置对齐两条任务：开关刚打开或间隔真的改了才重新计时，
   * 其余设置改动（主题、侧边栏、隐私模式……）不影响已经在跑的倒计时。
   *
   * 计时基准是「上次跑完的时间」，所以冷启动时若距上次刷新已超过间隔，
   * 会立刻补跑一轮而不是干等一个完整间隔。
   */
  function startAutoRefresh(): void {
    const settings = settingsStore.settings
    // 用 align 而不是 schedule：冷启动或改短间隔后若已欠一轮，会立刻补跑
    for (const kind of AUTO_KINDS) {
      const { enabled, interval, nextAt } = AUTO_TASKS[kind]
      if (!settings[enabled]) nextAt.value = null
      else if (nextAt.value === null || appliedInterval[kind] !== settings[interval]) {
        alignRefresh(kind)
      }
    }

    if (nextKeyRefreshAt.value === null && nextUsageRefreshAt.value === null) stopTick()
    else ensureTick()
  }

  return {
    // 状态
    get accounts() { return accounts.value },
    get overview() { return overview.value },
    ensureRows,
    ensureSummary,
    get liveAccounts() { return liveAccounts.value },
    get sideAccounts() { return sideAccounts.value },
    get liveCount() { return liveCount.value },
    get trashedCount() { return trashedCount.value },
    get switchableCount() { return switchableCount.value },
    get trashView() { return trashView.value },
    set trashView(value: typeof trashView.value) { trashView.value = value },
    get activeAccount() { return activeAccount.value },
    get activeAccountCli() { return activeAccountCli.value },
    get activeAccountCrew() { return activeAccountCrew.value },
    get crewState() { return crewState.value },
    get detailRequest() { return detailRequest.value },
    requestAccountDetail,
    clearDetailRequest,
    get loginRequest() { return loginRequest.value },
    requestAccountLogin,
    clearLoginRequest,
    get selectedIds() { return selectedIds.value },
    set selectedIds(value: typeof selectedIds.value) { selectedIds.value = value },
    get loading() { return loading.value },
    get tasks() { return tasks.value },
    get fullRefreshRunning() { return fullRefreshRunning.value },
    get filter() { return filter.value },
    set filter(value: typeof filter.value) { filter.value = value },
    // 查询
    get filtered() { return filtered.value },
    get batchQuery() { return batchQuery.value },
    get stats() { return stats.value },
    get tokenStats() { return tokenStats.value },
    get,
    applyFilter,
    // 增删改
    load,
    addByCredentials,
    addByOnlineLogin,
    updateAccount,
    listModels,
    setNoteForAccounts,
    // 分组
    get groups() { return groups.value },
    get groupMap() { return groupMap.value },
    get groupCounts() { return groupCounts.value },
    addGroup,
    renameGroup,
    removeGroup,
    reorderGroups,
    setGroupForAccounts,
    setTrashed,
    removeAccounts,
    importItems,
    importFullData,
    // 刷新 / 切号
    refreshToken,
    checkStatus,
    applyRenewedCredentials,
    runBatch,
    get refreshAborting() { return refreshAborting.value },
    get refreshTaskRunning() { return refreshTaskRunning.value },
    abortRefresh,
    switchTo,
    loginToCli,
    syncToCrew,
    syncActiveFromIde,
    syncActiveFromCli,
    syncActiveFromCrew,
    detectLogins,
    logoutIde,
    logoutCli,
    logoutCrew,
    get nextKeyRefreshAt() { return nextKeyRefreshAt.value },
    get nextUsageRefreshAt() { return nextUsageRefreshAt.value },
    scheduleKeyRefresh,
    scheduleUsageRefresh,
    startAutoRefresh,
    stopAutoRefresh: stopTick
  }
})
