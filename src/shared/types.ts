// =
// 账户管理 —— 主进程 / 渲染进程共享类型
// =
import { DEFAULT_CLOUD_URL, type CloudMode } from './cloud'
import { DEFAULT_REGION } from './regions'
import { DEFAULT_BACKUP_CYCLE, DEFAULT_BACKUP_KEEP, type BackupCycle } from './backupSchedule'
import { DEFAULT_PORTAL_LOCALE, type PortalLocale } from './portalLocale'
import { DEFAULT_AWS_SDK_VERSION, DEFAULT_KIRO_IDE_VERSION } from './kiroVersion'
import {
  DEFAULT_ACCOUNT_PRIVACY_FIELDS,
  DEFAULT_KEY_PRIVACY_FIELDS,
  type AccountPrivacyField,
  type KeyPrivacyField
} from './privacyFields'
import type { ModelEffort } from './modelSchema'
import type { LanguageCode, LanguageSetting } from './i18n/core'

export type IdpType = 'BuilderId' | 'Github' | 'Google' | 'Enterprise'

/**
 * 订阅档位。不含 Enterprise —— 那是登录方式（见 IdpType），
 * 一个账号可以「订阅 Power + 用 Enterprise 登录」，两者是正交的。
 */
export type SubscriptionType =
  | 'Free'
  | 'Pro'
  | 'Pro_Plus'
  | 'Pro_Max'
  | 'Power'
  | 'Teams'
  /** 学生号：教育邮箱认证后拿到的档位，接口标题形如 KIRO STUDENT */
  | 'Student'

export type AccountStatus = 'active' | 'expired' | 'error' | 'banned' | 'unknown'

export type AuthMethod = 'IdC' | 'social'

/** 账号凭证 */
export interface AccountCredentials {
  accessToken: string
  refreshToken: string
  clientId?: string
  clientSecret?: string
  region?: string
  startUrl?: string
  /** access token 过期时间戳（ms） */
  expiresAt: number
  authMethod?: AuthMethod
  provider?: IdpType
  profileArn?: string
}

/** 奖励额度 */
export interface BonusUsage {
  code: string
  name: string
  /** 奖励类型，如 "FIRST_UPGRADE_TRIAL" */
  bonusType?: string
  /** 奖励说明，如 "Trial credits from your first upgrade" */
  description?: string
  current: number
  limit: number
  expiresAt?: string
}

/** 资源（积分）详情 */
interface ResourceDetail {
  resourceType?: string
  displayName?: string
  displayNamePlural?: string
  currency?: string
  unit?: string
  overageRate?: number
  overageCap?: number
  overageEnabled?: boolean
}

/** 用量 / 积分 */
export interface AccountUsage {
  current: number
  limit: number
  percentUsed: number
  lastUpdated: number
  baseLimit?: number
  baseCurrent?: number
  freeTrialLimit?: number
  freeTrialCurrent?: number
  freeTrialExpiry?: string
  bonuses?: BonusUsage[]
  nextResetDate?: string
  resourceDetail?: ResourceDetail
}

/** 账号或 API Key 最近各时间窗口的积分消耗。 */
export interface RecentUsage {
  m30: number
  m60: number
  h24: number
}

/** 积分变化日志的一条记录（以账号为单位保存） */
export interface UsageHistoryEntry {
  /** 记录时间戳（ms） */
  at: number
  /** 已用积分 */
  current: number
  /** 总额度 */
  limit: number
  /** 使用占比 0-1 */
  percentUsed: number
  /** 与上一条相比的增量，第一条为 0 */
  delta: number
  baseCurrent?: number
  baseLimit?: number
  freeTrialCurrent?: number
  freeTrialLimit?: number
  /** 奖励额度合计 */
  bonusCurrent?: number
  bonusLimit?: number
}

/** 用量曲线的按列回复。每列按原顺序对齐，缺失的可选值用 null 表示。 */
export interface UsageHistoryColumns {
  at: number[]
  current: number[]
  limit: number[]
  delta: number[]
  percentUsed: number[]
  minTime: number
  maxTime: number
  maxCurrent: number
  consumed: number
  extra: Partial<Record<
    'baseCurrent' | 'baseLimit' | 'freeTrialCurrent' | 'freeTrialLimit' | 'bonusCurrent' | 'bonusLimit',
    (number | null)[]
  >>
}

/** 订阅 */
export interface AccountSubscription {
  type: SubscriptionType
  title?: string
  rawType?: string
  /** 下次重置时间戳（ms） */
  expiresAt?: number
  daysRemaining?: number
}

/** 可开通的订阅档位（GetAvailableSubscriptionPlans 的一条） */
export interface SubscriptionPlan {
  /** 内部名，如 KIRO_PRO_PLUS，仅作为列表 key */
  name: string
  /** 下单时要回传的订阅类型，如 Q_DEVELOPER_STANDALONE_PRO_PLUS */
  subscriptionType: string
  /** 展示名，如 KIRO PRO+ */
  title: string
  amount: number
  currency: string
  /** 计费周期文案，如 per month */
  billingInterval: string
  featureHeader: string
  features: string[]
}

/**
 * 点订阅标签后一次问到的结果。
 * 已订阅的账号能拿到 Stripe 账单管理链接；未订阅的账号拿不到（接口回 400），
 * 于是退化成「列出可开通档位」——两种情况合并成一次 IPC，省掉一轮来回。
 */
export interface SubscriptionEntry {
  /** Stripe 账单管理链接；未订阅时为空 */
  manageUrl?: string
  plans: SubscriptionPlan[]
  /** 接口给的免责声明文案 */
  disclaimer: string[]
}

/** 账号实体 */
export interface Account {
  id: string
  email: string
  password?: string
  nickname?: string
  note?: string
  idp: IdpType
  /**
   * 单分组字段。写入时镜像为 groupIds 的第一个，供只认 groupId 的版本保住至少一个分组。
   * 读写一律经 shared/itemGroups 的 groupIdsOf / withGroupIds，不要直接用。
   */
  groupId?: string
  /** 所属的全部分组 id；分组被删除后残留的 id 由界面按「未分组」处理 */
  groupIds?: string[]
  /** 放入回收站的时间；存在即表示在回收站里，不参与列表、搜索、自动刷新与反代选号 */
  trashedAt?: number
  userId?: string
  profileArn?: string
  credentials: AccountCredentials
  /** 最近一次成功查询的可用模型数。未查询时省略。 */
  modelCount?: number
  subscription: AccountSubscription
  usage: AccountUsage
  status: AccountStatus
  lastError?: string
  /** 该账号是否为 Kiro IDE 当前使用中的账号（按本机 kiro-auth-token.json 反向匹配） */
  isActive: boolean
  /** 该账号是否为 Kiro CLI 当前使用中的账号（按本机 kiro-cli 凭证库反向匹配） */
  isActiveCli?: boolean
  /** 本机 Crew 独立登录的会话标记，不包含账号凭据。 */
  crewSession?: string
  createdAt: number
  lastUsedAt: number
  lastCheckedAt?: number
}

/**
 * 分组：用户自定义的归类标签，顺序由 order 决定（拖动排序时重写）。
 * 账号与 API Key 共用这一个结构 —— 字段完全一样，没理由拆成两份。
 */
export interface AccountGroup {
  id: string
  name: string
  /** 展示顺序，越小越靠前 */
  order: number
}

/** 持久化载荷 */
export interface AccountStoreData {
  version: number
  accounts: Account[]
  activeAccountId?: string | null
  /** 缺少分组定义时按空数组处理。 */
  groups?: AccountGroup[]
}

/** 导出文件结构 */
export interface AccountExportData {
  app: 'kiro-account-lite'
  version: string
  exportedAt: number
  accounts: Omit<Account, 'isActive'>[]
  /**
   * 被导出账号所引用的分组定义。
   * 账号里只存 groupId，不带上定义的话恢复到另一台机器就只剩悬空 id，
   * 分组标签会全部消失。老备份没有该字段，按空处理。
   */
  groups?: AccountGroup[]
}

/** 简化导入项（卡密 / 精简 JSON / CSV） */
export interface AccountImportItem {
  email?: string
  password?: string
  refreshToken: string
  clientId?: string
  clientSecret?: string
  region?: string
  profileArn?: string
  provider?: string
  nickname?: string
}

/** 出站域名统计的单条记录（按完整主机名去重） */
export interface OutboundDomainEntry {
  /** 完整主机名（FQDN），如 q.us-east-1.amazonaws.com */
  host: string
  /** 可注册域（二级域），用于分组展示，如 amazonaws.com */
  apex: string
  /** 命中次数 */
  count: number
  /** 首次出站时间（ms） */
  firstAt: number
  /** 最近一次出站时间（ms） */
  lastAt: number
  /** 最近一次的请求地址（已去掉查询串） */
  sample: string
}

/** 出站明细的单条事件（一次对外请求 / 内置浏览器导航） */
export interface OutboundRequestEvent {
  /** 发生时间（ms） */
  at: number
  /** 完整主机名 */
  host: string
  /** 完整地址（协议 + 主机 + 路径，已去掉查询串） */
  url: string
}

export interface BatchResult {
  success: number
  failed: number
  skipped: number
  messages: string[]
  /** 批量刷新被用户终止 */
  aborted?: boolean
}

// =
// 账号刷新任务日志
// =

/** 任务日志最多保留的条数，超出丢弃最早的 */
export const REFRESH_TASK_LOG_LIMIT = 30

/** 任务日志分两类管理：账号刷新、API Key 刷新 */
export type RefreshTaskScope = 'account' | 'apikey'

export function refreshTaskScopeOf(kind: RefreshTaskKind): RefreshTaskScope {
  return kind === 'apikey' ? 'apikey' : 'account'
}

/**
 * key / usage / both 是账号刷新（both：逐个账号先刷新密钥、紧接着刷新用量与积分）；
 * apikey 是 API Key 的用量与积分刷新。两类各自保留最近 REFRESH_TASK_LOG_LIMIT 条。
 */
export type RefreshTaskKind = 'key' | 'usage' | 'both' | 'apikey'
export type RefreshTaskTrigger = 'auto' | 'manual'
/**
 * running：进行中；done：已完成；
 * aborted：中途停止（用户终止、被手动操作打断），
 * 以及任务进行中关闭软件 / 重新加载页面后留下的残留记录
 */
export type RefreshTaskStatus = 'running' | 'done' | 'aborted'

/** 单个步骤（密钥刷新 / 用量积分刷新）的结果 */
export interface RefreshStepResult {
  ok: boolean
  /** 失败时接口返回的原因 */
  error?: string
}

/** 一个账号在本次任务里的刷新结果 */
export interface RefreshTaskItem {
  accountId: string
  email: string
  /** 整体结果：本次执行的步骤全部成功才算成功 */
  ok: boolean
  /** 失败原因汇总 */
  error?: string
  /** 密钥刷新结果；本次没有执行这一步时缺省 */
  key?: RefreshStepResult
  /** 用量积分刷新结果；本次没有执行这一步时缺省 */
  usage?: RefreshStepResult
  at: number
}

/** 一个步骤的成功 / 失败计数 */
export interface RefreshStepCount {
  ok: number
  fail: number
}

export interface RefreshTaskLog {
  id: string
  kind: RefreshTaskKind
  trigger: RefreshTaskTrigger
  startedAt: number
  finishedAt?: number
  /** 本次计划刷新的账号数 */
  total: number
  /** 排队期间移入回收站或被删除，未发出请求的条目数。旧日志没有此字段。 */
  skipped?: number
  /** 按账号整体结果计数 */
  success: number
  failed: number
  /** 分步计数 */
  keyCount: RefreshStepCount
  usageCount: RefreshStepCount
  status: RefreshTaskStatus
  items: RefreshTaskItem[]
}

export interface RefreshDetailQuery {
  page: number
  filter: 'all' | 'ok' | 'fail'
  keyword: string
}

/** 只读详情。带分页信息时 items 已筛选、倒序，indices 指向原始记录。 */
export interface RefreshTaskDetail extends RefreshTaskLog {
  detailPage?: {
    version: string
    page: number
    matched: number
    total: number
    okCount: number
    indices: number[]
  }
}

// IPC 结果

export interface IpcResult<T = undefined> {
  success: boolean
  data?: T
  error?: string
}

/** 校验/查询接口返回的账号快照 */
export interface AccountSnapshot {
  email: string
  userId?: string
  idp?: string
  accessToken?: string
  refreshToken?: string
  expiresIn?: number
  profileArn?: string
  subscription: AccountSubscription
  usage: AccountUsage
}

export interface VerifyCredentialsInput {
  refreshToken: string
  clientId?: string
  clientSecret?: string
  region?: string
  authMethod?: AuthMethod
  provider?: IdpType
  /**
   * 在线登录已经拿到真实 profileArn 时一并带上（Enterprise 尤其重要）。
   * 调用方本就在运行时传了这个字段，这里补上声明，避免校验时又去猜一遍。
   */
  profileArn?: string
}

export interface RefreshTokenResult {
  accessToken: string
  refreshToken: string
  expiresIn: number
  syncedToIde: boolean
  syncSkipReason?: string
}

/** 用账号凭证向 Kiro 控制面申请到的一个新 API Key */
export interface CreateApiKeyResult {
  /** 完整的 ksk_ 明文，取自上游 rawKey，只在创建时返回一次 */
  apiKey: string
  /** 提交时填写的名称（上游字段名为 label） */
  label: string
  /** 上游返回的 Key 标识（kskid_ 开头），用于和列表对照 */
  apiKeyId?: string
  /** 上游返回的 Key 前缀，仅用于展示 */
  keyPrefix?: string
  /** 创建时间（ms） */
  createdAt: number
  /** 实际生效的区域，决定该 Key 之后查额度用哪个端点 */
  region: string
  /** 本次调用实际使用的 profileArn */
  profileArn?: string
  /** accessToken 过期触发了刷新时带回轮换后的凭证 */
  refreshed?: RefreshTokenResult
}

/** 账号已创建的 API Key，列表接口只返回前缀 */
export interface AccountApiKeyItem {
  keyId: string
  label: string
  /** ksk_ 开头的前缀，不是可用的完整 Key */
  keyPrefix: string
  /** 创建时间（ms） */
  createdAt: number
}

export interface AccountApiKeyList {
  profileArn?: string
  keys: AccountApiKeyItem[]
  region: string
  refreshed?: RefreshTokenResult
}

/** 删除某个 API Key 的结果，refreshed 用于同步刷新过的凭证 */
export interface DeleteApiKeyResult {
  profileArn?: string
  keyId: string
  refreshed?: RefreshTokenResult
}

/** 在线登录拿到的原始凭证 */
export interface OnlineLoginCredentials {
  accessToken: string
  refreshToken: string
  clientId?: string
  clientSecret?: string
  region: string
  startUrl?: string
  expiresIn: number
  authMethod: AuthMethod
  provider: IdpType
  profileArn?: string
}

export type OnlineLoginMethod = 'Google' | 'Github' | 'BuilderId' | 'Enterprise'

// 系统日志

/** 日志级别，按严重程度升序 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export const LOG_LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error']

export interface LogEntry {
  /** 自增序号，同时用作列表 key 与增量拉取的游标 */
  id: number
  at: number
  level: LogLevel
  /** 来源分类，取自日志的 [Xxx] 前缀，如 Net / KiroApi / AutoRefresh */
  category: string
  message: string
}

/** 日志查询条件，全部为可选，未提供即不限制 */
export interface LogQuery {
  keyword?: string
  /** 命中其中任一级别；空数组或不传表示全部 */
  levels?: LogLevel[]
  category?: string
  /** 只看这个时间点之后的日志 */
  since?: number
  /** 最多返回多少条（取最新的） */
  limit?: number
  /** 相同条件下已读取的全局日志序号。无法增量读取时返回完整查询结果。 */
  afterId?: number
  /** 时间窗口刷新时，游标所对应的上次查询下界。 */
  previousSince?: number
}

export interface LogQueryResult {
  /** 按时间升序返回，便于界面直接追加显示 */
  entries: LogEntry[]
  /** 所有日志的最大序号，与筛选无关。缓冲区为空时为 0。 */
  cursor?: number
  /** 仅在增量结果中回传请求的游标；缺失时 entries 为完整快照。 */
  afterId?: number
  /** 增量查询时缓冲区仍保留的最小序号，早于此序号的旧行应丢弃。 */
  firstId?: number
  /** 命中筛选的总条数（可能大于 entries.length） */
  matched: number
  /** 当前保留的日志总条数 */
  total: number
  /** 各级别条数，用于顶部徽章（不受 levels 筛选影响） */
  counts: Record<LogLevel, number>
  /** 出现过的分类，用于下拉选项 */
  categories: string[]
}

/**
 * 主进程主动续期成功后回传给渲染进程的新凭证。
 * refreshToken 是轮换式的，渲染进程必须同步内存，否则会用作废的旧值继续刷新。
 */
export interface ProactiveRenewalPayload {
  accountId: string
  accessToken: string
  refreshToken: string
  expiresIn: number
  /**
   * 新凭证是否已写进 Kiro IDE。
   * false 表示该账号已不是 IDE 当前激活账号，续期让位给渲染进程的自动刷新。
   */
  syncedToIde: boolean
}

export type TrayPlatform = 'ide' | 'cli' | 'crew' | 'gateway'
export type TrayPage = 'accounts' | 'keys' | 'proxy' | 'relay' | 'tools' | 'logs' | 'settings' | 'about'
export type TrayAction = 'refresh' | 'switch-next' | TrayPlatform | TrayPage

export interface QuotaValues {
  total: string
  used: string
  available: string
  rate: string
}

interface TrayQuotaGroup {
  title: string
  hint: string
  values: QuotaValues
  exhausted: boolean
}

interface TrayQuotas {
  labels: QuotaValues
  accounts: TrayQuotaGroup
  keys: TrayQuotaGroup
}

/** 托盘浮窗只接收可展示的文字和布局，不传递账号对象或凭证。 */
export interface TrayPanelState {
  language: string
  version: string
  accent?: string
  /** 三端显示账号邮箱，网关显示密钥首尾摘要。 */
  identities: Partial<Record<TrayPlatform, string>>
  gatewayTitle?: string
  quotas: TrayQuotas
  labels: Record<TrayPage | 'open', string>
  opening: boolean
  arrowX: number
  above: boolean
  maxHeight: number
}

/** 渲染进程推送给托盘的账号摘要 */
export interface TraySnapshot {
  total: number
  /** 可切换的正常账号数 */
  switchable: number
  email?: string
  cliEmail?: string
  crewEmail?: string
  gateway?: { title: string; label: string }
  quotas?: TrayQuotas
  accent?: string
  idp?: string
  subscription?: string
  status?: string
  healthy?: boolean
  usageCurrent?: number
  usageLimit?: number
  daysRemaining?: number
  tokenLife?: string
}

/** 外部浏览器打开结果 */
export interface BrowserOpenInfo {
  /** 是否真的用无痕/隐私窗口打开 */
  privateMode: boolean
  /** 实际使用的浏览器 */
  browser?: string
}

export interface BuilderIdStartInfo extends BrowserOpenInfo {
  userCode: string
  verificationUri: string
  interval: number
  expiresIn: number
}

export interface LoginPollResult {
  completed: boolean
  credentials?: OnlineLoginCredentials
  slowDown?: boolean
}

export interface SocialCallbackPayload {
  code?: string
  state?: string
  error?: string
}

export interface LocalKiroCredentials {
  accessToken: string
  refreshToken: string
  clientId: string
  clientSecret: string
  region: string
  authMethod: AuthMethod
  provider: IdpType
}

export interface SwitchAccountInput {
  accountId: string
  accessToken: string
  refreshToken: string
  clientId?: string
  clientSecret?: string
  region?: string
  startUrl?: string
  authMethod?: AuthMethod
  provider?: IdpType
  profileArn?: string
}

export interface SwitchAccountResult {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenPath: string
  /** IdC 账号额外写入的客户端注册文件 */
  clientRegPath?: string
  /** 最终写盘的 profileArn（BuilderId 通常为空） */
  profileArn?: string
  /** 写盘后是否用该 token 实测通过了用量接口 */
  verified: boolean
  /** 校验失败时的原因，仅用于提示，不代表切号失败 */
  verifyError?: string
  /** 过程中的提示信息（如换用了哪个 profileArn、清理了几个陈旧注册文件） */
  notes?: string[]
}

export interface KiroCrewActive {
  mode: 'independent' | 'shared' | 'unavailable' | 'unverified'
  accountId?: string
  session?: string
  signedIn?: boolean
  /** 当前没有独立登录，Crew 会复用 CLI 账号。 */
  usesCli?: boolean
}

export type KiroLoginMode = 'cli' | 'crew' | 'all'

export type KiroCrewLogoutResult = 'signedOut' | 'changed' | 'failed' | 'unavailable' | 'unverified' | 'legacy'

export type KiroCrewSyncResult =
  | { status: 'synced'; session: string; credentialPath?: string }
  | { status: 'legacy' | 'unavailable' | 'unverified' | 'invalid' | 'failed' | 'changed' }

/** 渲染层发起「登录 Kiro CLI」时带的账号凭证 */
export interface KiroCliLoginInput extends SwitchAccountInput {
  /** 「全部登录」在同一轮内复用已经写入 IDE 的凭据。 */
  reuseIdeLogin?: boolean
}

/** writeKiroCliAuth 的结果，不含刷新后的凭证（由 accountService 合并） */
export interface KiroCliWriteResult {
  /** 实际写入的 data.sqlite3 路径 */
  dbPath: string
  /** 改动前的备份文件路径 */
  backupPath?: string
  /** 是否写了 macOS 钥匙串（其它平台只写 sqlite） */
  keychainWritten: boolean
  /** 写盘后 kiro-cli whoami 是否认这份凭证 */
  verified: boolean
  /** whoami 识别出的账号类型，如 SocialGitHub / BuilderId */
  accountType?: string
  /** 校验失败原因，仅作提示 */
  verifyError?: string
  /** 过程说明（备份位置、识别结果、清理项等） */
  notes: string[]
}

/** 写入 kiro-cli 的完整返回：含刷新轮换出的新凭证，供渲染层回写账号 */
export interface KiroCliLoginResult extends KiroCliWriteResult {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

/** 单个工具的安装检测结果 */
interface KiroToolInstall {
  installed: boolean
  /** 找到的可执行文件 / .app 位置；没找到为 null */
  path: string | null
}

/**
 * 各端单独检测安装状态，「全部登录」同时检查 CLI 与 Crew。
 */
export interface KiroToolsInstallInfo {
  platform: 'darwin' | 'win32' | 'linux' | string
  /** dbExists：kiro-cli 的凭证库 data.sqlite3 是否已存在（装了但从没运行过时没有） */
  kiroCli: KiroToolInstall & { dbExists: boolean }
  /** Crew 命令行版 kirocrew 或桌面版任一存在即算已装 */
  crew: KiroToolInstall & { kind: 'cli' | 'app' | null }
}

/**
 * Kiro CLI 当前登录账号。
 * refreshToken 取自本机 kiro-cli 凭证库，供界面按它反向匹配到已管理账号；
 * email / accountType 来自 kiro-cli whoami，仅作展示（社交登录 email 可能为空）。
 */
export interface KiroCliActive {
  accountType?: string
  email?: string
  refreshToken?: string
}

/** Kiro 官方可用模型 */
export interface KiroModelInfo {
  modelId: string
  modelName?: string
  description?: string
  /** 消耗额度倍率（上游 rateMultiplier）；auto 等模型可能不返回 */
  rate?: number
  /**
   * 推理档位选项，从上游的 additionalModelRequestFieldsSchema 解析而来。
   * 只有部分模型有（Claude 系与 GPT 系），字段路径与枚举各不相同，详见 shared/modelSchema。
   */
  effort?: ModelEffort
  /**
   * 上游 tokenLimits.maxInputTokens：该模型的上下文窗口。
   * 各模型差别很大（实测 164K ~ 1M），写客户端配置时必须按模型取，不能统一写死。
   */
  maxInputTokens?: number
  /** 上游 tokenLimits.maxOutputTokens：单次输出上限（64K / 128K 两档） */
  maxOutputTokens?: number
  /** 上游 supportedInputTypes，如 ['TEXT', 'IMAGE']；/v1/models 据此给出 modalities */
  inputTypes?: string[]
  /** 上游 rateUnit，目前都是 'Credit' */
  rateUnit?: string
  /** 上游 promptCaching.supportsPromptCaching */
  promptCaching?: boolean
}

/** 账号和 API Key 测活共用的消息参数，不包含凭据。 */
export interface ChatTestMessage {
  modelId: string
  /** 来自已选模型的显示名称，不含倍率和推理档位。 */
  modelName?: string
  message: string
  /** 按模型 schema 生成的请求体根级字段，例如推理档位。 */
  additionalModelRequestFields?: Record<string, unknown>
}

export interface ApiKeyChatTestInput extends ChatTestMessage {
  keyId: string
}

/** 账号测活：发起一次真实的流式对话 */
export interface ChatTestInput extends ChatTestMessage {
  accountId: string
  accessToken: string
  profileArn?: string
  region?: string
  idp?: string
  /** social / IdC：决定 profileArn 兜底策略 */
  authMethod?: AuthMethod
}

/** 官方响应流里的一帧：事件类型 + 原样的负载 */
interface ChatRawFrame {
  /** :event-type；异常帧是 :exception-type */
  type: string
  /** 负载（JSON 能解析就是对象，否则是原文字符串） */
  payload: unknown
}

/**
 * 测活时向官方发的一次请求及其原样返回，供界面「查看完整响应」展示。
 * 请求头原样留底（Authorization 由界面默认打码、可切换显示）；响应头去掉了 set-cookie 与 authorization。
 */
export interface ChatRawAttempt {
  /** 请求地址 */
  url: string
  /** 这次带的 profileArn；null 表示没带。API Key 测活不涉及这一项，省略 */
  profileArn?: string | null
  /** 实际发出的请求头 */
  requestHeaders: Record<string, string>
  /** 本次测活提交的 JSON 请求体，不含认证头 */
  requestBody: Record<string, unknown>
  /** HTTP 状态；连接都没建立（网络错误、超时）时没有 */
  status?: number
  headers: Record<string, string>
  /** 事件帧，按到达顺序；非 2xx 时为空 */
  frames: ChatRawFrame[]
  /** 非 2xx 时的响应体原文 */
  body?: string
  /** success：出了正文；error：失败；cancelled：用户中止 */
  outcome: 'success' | 'error' | 'cancelled'
  /** 失败原因（我们的判断或上游原文） */
  error?: string
  durationMs: number
  /** 帧太多或体积太大时只留了前面一部分 */
  truncated: boolean
}

/**
 * 一次测活的全部尝试：账号测活会依次换 profileArn 候选、换端点，每一次都留底，
 * 最后一条就是给出结论的那次。
 */
export interface ChatRawTrace {
  attempts: ChatRawAttempt[]
}

/** 测活接口的返回：失败时 data 为空，原始返回放在 raw 里 */
export type ChatTestResponse = IpcResult<ChatTestResult> & { raw?: ChatRawTrace }

export interface ChatTestResult {
  endpoint: string
  text: string
  /** 本次成功响应中所有积分计量事件的合计，未返回计量时为空。 */
  credits?: number
  /** 官方原始返回（全部尝试） */
  raw?: ChatRawTrace
  /** 首字延迟（毫秒） */
  firstByteMs: number
  totalMs: number
  /** 后端在流里回报的模型。实测 Kiro 对 auto 不回具体模型（不回或原样回 "auto"），只有点名模型时才回那个模型 */
  modelId?: string
  /** 思考内容字数，推理型模型才有 */
  thinkingChars?: number
}

/** 测活正文、思考文本和对应的阶段通知。未标注类型的片段为正文。 */
export type ChatTestChunk =
  | { requestId: string; kind?: 'text' | 'thinking'; delta: string }
  | { requestId: string; kind: 'thinkingEnd' | 'thinkingReset' }

/** Kiro IDE 或 Kiro Crew 的启动结果。 */
export interface RestartAppResult {
  /** 运行中的应用是否已退出。 */
  quit: boolean
  /** 是否成功启动应用。 */
  started: boolean
  message: string
}

/** 备份计划的状态，设置页展示用 */
export interface BackupScheduleStatus {
  /** 上次自动备份的时间；从没备份过为 null */
  lastAt: number | null
  /** 上次自动备份失败的原因；成功后清空 */
  lastError: string | null
  /** 下次执行时间；计划没开为 null */
  nextAt: number | null
  /** 备份目录里现有的份数 */
  count: number
}

/** 导入整库备份（.kml）前给用户确认的摘要 */
export interface DataBackupSummary {
  /** 数据文件路径 */
  file: string
  /** 导出时间；旧文件或手改过缺这一项时为 0 */
  exportedAt: number
  /** 导出时的应用版本 */
  appVersion: string
  /** 文件来自更新版本的应用：已知的部分照常导入，新增的部分会被忽略 */
  newerSchema: boolean
  /** 各部分的数量；文件里没带这一部分时为 null（导入时保持本机现状） */
  accounts: number | null
  apiKeys: number | null
  /** 反代 API Key 数量，含默认 Key */
  proxyKeys: number | null
  /** 带了账号 / API Key 的用量记录 */
  usageHistory: boolean
}

/** 应用与运行时信息 */
export interface AppInfo {
  version: string
  electron: string
  chrome: string
  node: string
  platform: string
  /** 加密主库文件（electron-store，名字固定带 .json 后缀，内容是密文） */
  storePath: string
  /** 应用数据目录：主库、历史记录、日志、备份都在这下面 */
  dataDir: string
  backupDir: string
  /** 操作系统首选语言对应的界面语言，「跟随系统」时用它 */
  systemLanguage: LanguageCode
}

// =
// 表格导出（xlsx）
// =

/** 单元格取值：数字走数值格式，字符串走文本，null 留空 */
export type XlsxCellValue = string | number | null

/** 一列的表头与格式；格式按列统一应用，和界面表格的列一一对应 */
export interface XlsxColumn {
  title: string
  /** 列宽（Excel 字符宽度），不填由 Excel 默认 */
  width?: number
  /**
   * 数值呈现方式：
   * - number 普通数值，配合 decimals 控制小数位
   * - percent 百分比，值传 0-1 的小数
   * - datetime 日期时间，值传毫秒时间戳
   * - link 超链接，值传 http(s) 地址，单元格显示地址本身、点击可打开
   * - 不填按常规格式（文本原样、数字通用）
   */
  format?: 'number' | 'percent' | 'datetime' | 'link'
  /** number / percent 的小数位数，默认 2 */
  decimals?: number
}

/** 导出用的单个工作表数据 */
export interface XlsxSheet {
  /** 工作表名称（Excel 限制 31 字符且不能含 : \ / ? * [ ]） */
  name: string
  columns: XlsxColumn[]
  /** 数据行，顺序与 columns 对应 */
  rows: XlsxCellValue[][]
  /** 已归档的分页详情由桌面端从同一版本生成所有匹配行，此时 rows 为空。 */
  refresh?: Omit<RefreshDetailQuery, 'page'> & {
    id: string
    version: string
    matched: number
    successLabel: string
    failedLabel: string
  }
}

/** 打包导出：把多个文本文件装进一个 zip */
export interface ExportBundle {
  files: { name: string; content: string }[]
}

// =
// 常用工具：Kiro Agent 命令审批配置
// =

/** 「自动同意 AI 操作（命令 / 文件 / 网络）」涉及的一种配置机制 */
export interface ShellAutoApproveTarget {
  /**
   * trustedCommands：Kiro IDE settings.json 的 kiroAgent.trustedCommands，
   *   0.x 版本命令审批的真正入口（列表含字面 "*" 即无条件放行）。
   * permissionsYaml：~/.kiro/settings/permissions.yaml，1.0+ 的权限规则表。
   */
  kind: 'trustedCommands' | 'permissionsYaml'
  label: string
  path: string
  fileExists: boolean
  /** 本应用写入的配置当前是否在位 */
  applied: boolean
  /** 是否允许写入，不可写时提供 blockedReason。 */
  writable: boolean
  /** 不可写原因，或需要提醒用户的说明 */
  note?: string
}

/**
 * 「自动同意 AI 操作（命令 / 文件 / 网络）」的当前状态。
 * 一律以配置文件的真实内容为准，不依赖本应用自己记录的开关值。
 */
export interface ShellAutoApproveStatus {
  /** 两种机制都已按预期写入即为开启 */
  enabled: boolean
  /** 部分机制写入成功、部分失败 */
  partial: boolean
  /** 两种机制都是热加载，正常情况下恒为 false */
  requiresRestart: boolean
  /** 是否存有开启前的原始配置，可用于精确还原 */
  hasBackup: boolean
  /** 用户自己已经配置了放行，不属于本应用，关闭开关时不会被改动 */
  externalAllow: boolean
  /** 存在优先级更高的拦截规则，会让放行失效 */
  denyConflict: boolean
  denyConflictReason?: string
  /** 完全无法自动处理时的原因 */
  blockedReason?: string
  targets: ShellAutoApproveTarget[]
}

// 机器码

/**
 * Kiro IDE 用到的各处设备标识。
 * 缺失（文件或键不存在）时字段为 undefined，恢复时据此删除而不是写空串。
 */
export interface MachineIdSnapshot {
  /** storage.json 的 telemetry.machineId：64 位十六进制，请求 UA 里带的就是它 */
  machineId?: string
  /** storage.json 的 telemetry.devDeviceId：UUID，是共享 deviceid 的缓存 */
  devDeviceId?: string
  /** storage.json 的 telemetry.sqmId：仅 Windows 有值，其余平台通常是空串 */
  sqmId?: string
  /** <Kiro 数据目录>/machineid 文件：UUID */
  machineIdFile?: string
  /** state.vscdb 里的 storage.serviceMachineId：UUID，设置同步用 */
  serviceMachineId?: string
  /**
   * Microsoft DeveloperTools 共享 deviceid：VS Code 系 IDE 启动时从这里读 devDeviceId。
   * macOS / Linux 是一个文件，Windows 在注册表 HKCU\SOFTWARE\Microsoft\DeveloperTools。
   */
  sharedDeviceId?: string
}

export type MachineIdField = keyof MachineIdSnapshot

/** 每个标识的存放位置，供界面展示 */
export interface MachineIdLocation {
  field: MachineIdField
  label: string
  /** 文件路径或注册表路径 */
  path: string
}

export interface MachineIdBackup {
  savedAt: number
  ids: MachineIdSnapshot
}

export interface MachineIdStatus {
  current: MachineIdSnapshot
  /** 原始机器码备份；首次重置前自动生成，之后的重置不会覆盖它 */
  backup: MachineIdBackup | null
  locations: MachineIdLocation[]
  /** 当前与备份完全一致，恢复没有意义 */
  matchesBackup: boolean
  /** 没检测到 Kiro 数据目录，说明本机没装过或没启动过 Kiro */
  kiroMissing: boolean
}

/** 重置 / 恢复的结果 */
export interface MachineIdActionResult {
  status: MachineIdStatus
  /** 操作前 IDE 在运行，已先关闭再写入 */
  ideClosed: boolean
  /** 写入后已重新拉起 IDE */
  ideRestarted: boolean
  /** 个别位置写入失败（例如 Windows 注册表无权限），其余已生效 */
  warnings: string[]
}

// 本地反代

/** 凭证来源：账号管理里的 OAuth 账号，或 API Key 管理里的 Kiro API Key（ksk_） */
export type ProxyAccountSource = 'account' | 'apiKey'
/**
 * 使用策略，三种都在选出的范围里按请求轮询：
 *  - roundRobin：全部可用的账号 / Key
 *  - group：指定分组里的
 *  - selected：指定的那几个（可多选）
 */
export type ProxyAccountMode = 'roundRobin' | 'group' | 'selected'
/** 上游端点：auto 先 Amazon Q（与官方 IDE 一致）失败再 CodeWhisperer */
export type ProxyEndpoint = 'auto' | 'codewhisperer' | 'amazonq'
/**
 * 模型策略：client 用客户端请求的模型（按映射表转换）。
 * force（一律用默认模型）界面上不提供，读取配置时会被归一成 client，
 * 类型里保留它，是因为已存配置里可能还有这个值。
 */
type ProxyModelMode = 'client' | 'force'

export interface ProxyConfig {
  port: number
  /** 只监听本机；打开后才监听 0.0.0.0，局域网可访问 */
  allowLan: boolean
  /** 客户端访问反代要带的密钥（Authorization: Bearer / x-api-key） */
  apiKey: string
  /** 默认 Key 在「API Key 管理」里显示的名称 */
  defaultKeyName: string
  /** 默认 Key 的积分额度，0 为不限；用完后返回 429，和自定义 Key 一样 */
  defaultKeyCreditLimit: number
  requireApiKey: boolean
  accountSource: ProxyAccountSource
  accountMode: ProxyAccountMode
  /** 来源为账号时：group 策略选中的账号分组 */
  groupIds: string[]
  /** 来源为账号时：selected 策略选中的账号 */
  accountIds: string[]
  /** 来源为 API Key 时：group 策略选中的 Key 分组（与账号分组是两套，分开存，切换来源时互不覆盖） */
  keyGroupIds: string[]
  /** 来源为 API Key 时：selected 策略选中的 Key */
  keyIds: string[]
  defaultModel: string
  /**
   * 默认模型的推理档位（low / medium / high / xhigh / max，GPT 系另有 none）。
   * 空串表示不带该字段、用上游默认档位。取值必须在该模型 schema 的枚举里，见 shared/modelSchema。
   */
  defaultEffort: string
  modelMode: ProxyModelMode
  endpoint: ProxyEndpoint
  /**
   * 工具执行模式：开 = 反代托管执行联网搜索（给模型挂 web_search，调用时由反代打 Kiro 的搜索、结果回灌）；
   * 关 = 纯客户端执行，反代不注入、不代执行任何工具，客户端声明什么模型就只看到什么。
   * 这是我们反代里唯一一个由反代自己执行的工具，所以开关落在它身上才有实际意义。
   */
  managedToolExecution: boolean
  /** 禁用工具调用：去掉请求里全部工具定义（也不注入搜索），只剩纯对话 */
  disableTools: boolean
  /**
   * 记录日志：关掉后请求照常处理、统计照常累计，但不进请求日志、不写逐条请求的应用日志。
   * 失败告警仍然写：出了问题总得有地方能查。
   */
  logRequests: boolean
  /** 流式日志：每个请求结束后往应用日志写一行流式事件摘要（文本块、推理块、工具调用各多少），排查用 */
  logStreamEvents: boolean
  /**
   * 发往 Kiro 的请求体上限（KB）。超了先截断最旧的超长历史消息，还不够再从最旧的历史整条丢。
   * 上游对体积有硬限制，超了直接 400。
   */
  payloadLimitKB: number
  /**
   * 自动重试总开关。关闭时请求失败直接报给客户端，不重发；
   * 额度耗尽、被封、凭证失效这类「这个号本来就用不了」的仍会跳到下一个，那是选号不是重试。
   */
  retryEnabled: boolean
  /**
   * 每个账号（Key）上的重试次数：同一个号先重发这么多次，仍失败再静默换下一个号，
   * 在新号上同样最多重发这么多次，直到池子里的号都试过。0 表示不在同一个号上重发、失败即换号。
   */
  maxRetries: number
  /** 每次重发前的等待（ms） */
  retryDelayMs: number
  /**
   * 上游连接空闲多久才关闭（秒）。网络库默认 4 秒，agent 两次请求之间往往更久，
   * 几乎每次都要重新握手；放宽后能复用连接。服务端要求更短时以服务端为准。
   */
  upstreamKeepAliveSec: number
  /**
   * 流式心跳开关：流已开始后静默太久就补一条保活（Anthropic 用 ping 事件，其余用 SSE 注释），
   * 避免带空闲超时的客户端把长时间生成（写大文件、思考、托管搜索）当成断线。
   */
  heartbeatEnabled: boolean
  /** 静默超过这么多秒才发心跳 */
  heartbeatIntervalSec: number
  /** 应用启动时自动启动反代 */
  autoStart: boolean
  /**
   * 会话粘连：同一段对话一小时内优先用上次成功的账号，新对话优先分给绑定会话最少的账号。
   * 上游的提示缓存按账号隔离，按请求轮询会把同一段对话打散，缓存命中不了。
   * 关掉后按请求轮询（conversationId 仍按会话固定）。
   */
  sessionAffinity: boolean
}

/** 会话键从哪来：客户端自带的会话标识 / 请求头 / 按内容指纹兜底 */
export type ProxySessionSource = 'client' | 'header' | 'fingerprint'

/**
 * 会话粘连的选号结果：
 *  hit = 沿用了绑定的账号；new = 新会话，按绑定最少分配；
 *  rebound = 绑定的账号这次用不了，换了别的号并改绑；off = 粘连已关闭
 */
export type ProxyStickyOutcome = 'hit' | 'new' | 'rebound' | 'off'

export const DEFAULT_PROXY_CONFIG: ProxyConfig = {
  port: 8990,
  allowLan: false,
  apiKey: '',
  defaultKeyName: '默认', // i18n-ignore：会持久化进设置（proxyConfig）的数据默认值，用户可改名，不是界面文案
  defaultKeyCreditLimit: 0,
  requireApiKey: true,
  accountSource: 'account',
  accountMode: 'roundRobin',
  groupIds: [],
  accountIds: [],
  keyGroupIds: [],
  keyIds: [],
  defaultModel: 'claude-sonnet-4.5',
  defaultEffort: '',
  modelMode: 'client',
  endpoint: 'auto',
  managedToolExecution: true,
  disableTools: false,
  logRequests: true,
  logStreamEvents: false,
  /*
   * 150MB。
   * 这么大基本不会触发裁剪，大图片、长上下文原样发给上游；
   * 真遇到上游因体积 400，再调小（900KB 是实测一直稳定的保守值）。
   */
  payloadLimitKB: 153_600,
  retryEnabled: true,
  maxRetries: 3,
  retryDelayMs: 500,
  upstreamKeepAliveSec: 60,
  heartbeatEnabled: true,
  heartbeatIntervalSec: 15,
  autoStart: false,
  sessionAffinity: true
}

/** Kiro CLI 环境变量 KIRO_API_KEY 的当前状态 */
export interface KiroCliEnvStatus {
  /** 当前写在启动文件 / 用户环境变量里的值；没有为 null */
  value: string | null
  /** 写在了哪些位置，给界面展示 */
  locations: string[]
  /** 是否由本应用写入（可以一键移除） */
  managed: boolean
}

/** 上游连接保持时间的可调范围（秒） */
export const KEEP_ALIVE_MIN_SEC = 1
export const KEEP_ALIVE_MAX_SEC = 600
/** 心跳间隔的可调范围（秒）：太短刷屏，太长起不到保活作用 */
export const HEARTBEAT_MIN_SEC = 5
export const HEARTBEAT_MAX_SEC = 120

/** 载荷上限的可调范围（KB）：太小连系统提示都放不下，太大上游一样会拒 */
export const PAYLOAD_LIMIT_MIN_KB = 256
export const PAYLOAD_LIMIT_MAX_KB = 204_800

/** 页面恢复到前台时只补回实时数据。 */
export interface ProxyActivityRequest {
  activity: true
  includeUsage: boolean
}

export interface ProxyActivity {
  status: ProxyStatus
  logs: ProxyLogEntry[]
  usage: ProxyAccountUsage[]
}

export interface ProxyStatus {
  running: boolean
  port: number
  /** 给客户端用的根地址，如 http://127.0.0.1:8990 */
  baseUrl: string
  startedAt?: number
  error?: string
  requests: number
  succeeded: number
  failed: number
  credits: number
  /** 成功请求的输入 / 输出 token 累计；界面上的「消耗 Tokens」是两者之和 */
  inputTokens: number
  outputTokens: number
  /** 成功请求的缓存读取 / 写入累计（输入 token 的一部分），口径见 ProxyLogEntry.cacheSource */
  cacheReadTokens: number
  cacheCreationTokens: number
}

export type ProxyProtocol = 'anthropic' | 'openai' | 'responses' | 'gemini'

/** 请求输入里出现的内容类型 */
export type ProxyInputType = 'text' | 'image' | 'toolResult'

/** 模型输出里出现的内容类型；webSearch 是反代代为执行的搜索 */
export type ProxyOutputType = 'text' | 'thinking' | 'toolUse' | 'webSearch'

export interface ProxyLogEntry {
  id: number
  at: number
  protocol: ProxyProtocol
  path: string
  stream: boolean
  /** 客户端请求的模型 */
  model: string
  /** 实际发给 Kiro 的模型 */
  kiroModel: string
  /** 实际使用的推理档位；没带该字段（用上游默认）时为空 */
  effort?: string
  accountId?: string
  accountEmail?: string
  /** 客户端用的是哪个反代 API Key（名称）；关掉校验且没带 Key 时为空 */
  keyName?: string
  /** 客户端带来的完整 Key 值：详情里要能认出、复制实际用的是哪串，名称可能被改过或重名 */
  keyValue?: string
  /** 客户端标识来自一键写入的 Key 后缀，无法识别时留空。 */
  client?: ProxyClientTarget
  state: 'pending' | 'streaming' | 'success' | 'error'
  httpStatus?: number
  /** 总尝试次数（含首次） */
  attempts: number
  durationMs?: number
  firstTokenMs?: number
  /** 首字前的耗时分解（都从请求开始算起）：账号就绪、上游返回响应头 */
  prepareMs?: number
  upstreamHeadersMs?: number
  /** 流详情：上游各类事件的块数，与「记录流事件」写进系统日志的汇总同一份数据 */
  streamEvents?: { text: number; thinking: number; toolCalls: number; searchCalls: number }
  /** 发给上游的请求体大小（字节，最后一次尝试） */
  requestBytes?: number
  /** 实际处理这次请求的上游端点主机名（如 q.us-east-1.amazonaws.com） */
  endpoint?: string
  /**
   * 上游在响应里回报的模型 id；上游没回报为空。
   * 实测 Kiro 对 auto 不回具体模型（不回或原样回 "auto"），只有点名模型时才回那个模型；
   * 留着这个字段是为了官方以后开始回报时界面能直接显示。
   */
  upstreamModel?: string
  /** 输入 token，含缓存读取与写入的部分 */
  inputTokens?: number
  outputTokens?: number
  /** 输入里命中缓存、按缓存读取计的 token */
  cacheReadTokens?: number
  /** 输入里新写进缓存的 token */
  cacheCreationTokens?: number
  /**
   * 缓存读写数从哪来：upstream 是 Kiro 在 metadataEvent.tokenUsage 里给的真实值；
   * estimated 是本地按提示前缀估算的（Kiro 目前不下发缓存用量，见 proxyCacheMeter）
   */
  cacheSource?: 'upstream' | 'estimated'
  /** 服务端 meteringEvent 给出的积分消耗 */
  credits?: number
  toolCalls?: number
  /** 反代代为执行的联网搜索次数（Codex 的 web_search 是托管工具，由反代自己搜） */
  webSearches?: number
  /**
   * 这一轮客户端发来的内容类型（取最后一条 user 消息）。
   * 只记类型不记内容：源码、密钥这些不该因为一条日志落到本地磁盘上。
   */
  inputTypes: ProxyInputType[]
  /** 模型这一轮产出的内容类型 */
  outputTypes: ProxyOutputType[]
  error?: string
  /** 重试过程说明，如「账号 A 403，换账号 B」 */
  retries: string[]
  /** 发给上游的 conversationId（同一会话固定不变），用来在日志里认出同一段对话 */
  sessionId?: string
  sessionSource?: ProxySessionSource
  /** 会话粘连的选号结果 */
  sticky?: ProxyStickyOutcome
}

// 反代的多 API Key

/** 默认 Key 在列表与用量里用的固定 id；它的明文存在 ProxyConfig.apiKey */
export const PROXY_DEFAULT_KEY_ID = 'default'

/**
 * 自定义的反代 API Key。
 *
 * 和 ProxyConfig.apiKey（默认 Key）的分工：默认 Key 是「一键写入」写进各客户端的那一个，
 * 自定义 Key 用来分给别的工具 / 别人，各自限额、各自统计。
 */
export interface ProxyApiKey {
  id: string
  name: string
  /** 明文。只存在本机加密的 electron-store 里，所以列表里可以随时查看与复制 */
  key: string
  /** 积分额度上限；0 表示不限 */
  creditLimit: number
  /** 停用后请求一律 401，但保留统计 */
  enabled: boolean
  createdAt: number
  /** 默认 Key 为 true：不能删除、不设额度 */
  isDefault?: boolean
}

/** 一组累计量 */
export interface ProxyKeyStats {
  requests: number
  failed: number
  credits: number
  inputTokens: number
  outputTokens: number
}

/** 一条用量明细 */
export interface ProxyKeyUsageRecord {
  at: number
  model: string
  protocol: ProxyProtocol
  ok: boolean
  credits: number
  inputTokens: number
  outputTokens: number
  durationMs: number
}

/** 某个 Key 的完整用量 */
export interface ProxyKeyUsage {
  keyId: string
  total: ProxyKeyStats
  /** 按实际发给 Kiro 的模型汇总 */
  byModel: Record<string, ProxyKeyStats>
  /** 按本地日期（YYYY-MM-DD）汇总，画每日折线用 */
  byDay: Record<string, ProxyKeyStats>
  /** 全部明细，新的在前。摘要接口只返回第一页。 */
  recent: ProxyKeyUsageRecord[]
  lastUsedAt?: number
}

export type ProxyUsageRequest =
  | { id: string; mode: 'summary' }
  | { id: string; mode: 'page'; baseCount: number; offset: number; firstAt: number | null }

export interface ProxyUsageSummary extends ProxyKeyUsage {
  recentCount: number
}

export interface ProxyUsagePage {
  rows: ProxyKeyUsageRecord[]
  stale: boolean
}

/** 列表里的一行：Key 本身 + 总计，不带明细，避免列表一刷就搬几千条记录过 IPC */
export interface ProxyApiKeyView extends ProxyApiKey {
  total: ProxyKeyStats
  lastUsedAt?: number
}

/** 按账号累计的反代用量，持久化 */
export interface ProxyAccountUsage {
  accountId: string
  email: string
  requests: number
  failed: number
  credits: number
  lastUsedAt: number
  /** 以下三项可选：已存的用量记录可能没有它们，读的时候按 0 算 */
  inputTokens?: number
  outputTokens?: number
  /** 所有请求的耗时之和，/admin/stats 用它算平均响应时间 */
  totalResponseMs?: number
}

/**
 * 从账号拉回来的模型列表缓存。
 * 反代的 /v1/models、模型映射、Codex 模型目录、界面下拉都以它为准，不要写死。
 */
export interface ProxyModelCache {
  models: KiroModelInfo[]
  fetchedAt: number
  /** 用哪个账号拉的；不同账号（订阅档位）能用的模型可能不同 */
  accountId: string
  accountEmail: string
}

/**
 * 可一键接入的桌面 agent。
 * codex 是命令行版（走独立 profile），codexApp 是桌面版（只认全局默认 provider）。
 * Cursor 使用随包离线安装的 Cursor++，通过 providers.json 接入。
 */
export type ProxyClientTarget =
  | 'claudeCode'
  | 'claudeApp'
  | 'codex'
  | 'codexApp'
  | 'cursor'
  | 'kiroIde'
  | 'vscode'
  /** DeepSeek Harness 命令行版（dsh web），用我们自己的 profile */
  | 'deepseek'
  /** DeepSeek Harness 桌面版，读的是它固定的 desktop profile */
  | 'deepseekApp'
  /** 腾讯 WorkBuddy 桌面版，读 ~/.workbuddy/models.json 里的自定义模型 */
  | 'workbuddy'
  /** 阿里 Qoder CN 桌面版，读 ~/.qoder-cn/settings.json 的 providers */
  | 'qoder'
  /** 智谱 ZCode 桌面版，读 ~/.zcode/v2/provider_config.json 的自定义供应商 */
  | 'zcode'
  /** 月之暗面 Kimi Code 桌面版，读 ~/.kimi-code/config.toml 的 providers / models */
  | 'kimi'

/** 全部可接入的客户端；按 Key 后缀认客户端（proxyKeys.clientOfKey）时逐个比对 */
export const PROXY_CLIENT_TARGETS: readonly ProxyClientTarget[] = [
  'claudeCode',
  'claudeApp',
  'codex',
  'codexApp',
  'cursor',
  'kiroIde',
  'vscode',
  'deepseek',
  'deepseekApp',
  'workbuddy',
  'qoder',
  'zcode',
  'kimi'
]

export interface ProxyClientState {
  target: ProxyClientTarget
  /** 配置文件路径（多个时用换行连接） */
  paths: string[]
  /** 目标应用当前是否在运行：决定按钮显示「重启」还是「打开」 */
  appRunning?: boolean
  /** 本机是否装了这个客户端。没装时禁掉写入，免得给不存在的客户端造配置文件 */
  installed: boolean
  /** 检测到的安装位置（macOS 图形应用是 .app，Windows 是 exe，命令行版是可执行文件） */
  installPath?: string
  /** 安装位置是用户手动指定的 */
  customPath?: boolean
  /** 已写入本应用的配置 */
  applied: boolean
  /** 有写入前的原始备份，可以还原 */
  hasBackup: boolean
  /** 写入后要用的启动命令，为空表示无需额外参数 */
  command?: string
  /** 检测到的隐患，例如全局配置被别的工具改过 */
  warning?: string
  /**
   * 当前接入的是本地反代还是某个 API反代供应商；没接入（或接入状态对不上任何一方）时为空。
   * 一个客户端同一时间只接一方：两边共用同一个写入位置，后写的覆盖先写的，原始备份不变。
   */
  connectedTo?: { kind: 'local' } | { kind: 'relay'; providerId: string; providerName: string }
  /**
   * 当前选中的 API反代供应商是否支持这个客户端需要的协议；没选供应商时为 false。
   * 例如 Claude Code 只能走 Anthropic 协议，Codex 只能走 Responses。
   */
  relaySupported?: boolean
}

// API反代（第三方模型供应商，经本机转发）
//
// 客户端里写的是本机转发服务的地址（127.0.0.1:<端口>）和这个客户端专用的本机 Key，
// 转发服务按 Key 认出是哪个客户端、它接的是哪个供应商，换上供应商的真实地址与 Key 原样转发，
// 不做协议转换。每个请求都经过本应用，所以能记下完整日志（见 RelayLogEntry）；
// 与本地反代的区别是请求最终发给第三方供应商，而不是 Kiro。

/** 供应商支持的协议：Anthropic Messages、OpenAI Chat Completions、OpenAI Responses */
export type RelayProtocol = 'anthropic' | 'openai' | 'responses'

/**
 * 供应商的一个模型，即模型列表里的一行。
 * 除 id 外都可不填，写入客户端时没填的按缺省处理（显示名用 id、上下文按 200K、不出档位菜单）。
 */
export interface RelayModel {
  /** 实际请求模型：请求里发给供应商的 model */
  id: string
  /** 显示名：客户端模型菜单里显示的名字；不填时用 id */
  name?: string
  /** 上下文窗口（token） */
  contextWindow?: number
  /** 单次输出上限（token）；不填按 64K */
  maxOutputTokens?: number
  /** 能不能收图片；不填按能收处理（与本地反代对旧缓存的处理一致） */
  images?: boolean
  /** 支持的思考等级，由浅到深，取值见 RELAY_EFFORT_LEVELS；不填表示不声明档位 */
  efforts?: string[]
}

/** 「获取模型列表」拿到的一个模型 */
export interface RelayFetchedModel {
  id: string
  /** 供应商返回的显示名，不参与实际请求 */
  name?: string
  /** 接口返回的 owned_by（new-api 系中转站会给，如 claude、newapi），选择器里显示在右侧 */
  ownedBy?: string
}

/** 模型资料的来源：models.dev 的公开模型库，或本机本地反代从 Kiro 账号拉到的模型列表 */
export type RelayModelMetaSource = 'models.dev' | 'kiro'

/**
 * 查到的模型资料（中转站自己的 /v1/models 只给 id，这些都得另外查）。
 * 只有查到的字段才有值；选择器据此显示「1M · 推理 · 图片」，应用到模型列表时只补空着的格。
 */
export interface RelayModelMeta {
  contextWindow?: number
  maxOutputTokens?: number
  /** 支持推理（有的模型只有开关、没有档位，如 glm-5） */
  reasoning?: boolean
  /** 思考等级，已按 RELAY_EFFORT_LEVELS 过滤并排序 */
  efforts?: string[]
  /** 能不能收图片；资料里没写输入模态时为 undefined */
  images?: boolean
  /**
   * models.dev 里原厂条目缺失、改按同一模型各家托管条目取常见值时，参与统计的条目数。
   * 界面在悬停提示里写明「按 N 家的常见值」，这类值更要用户核对。
   */
  consensusOf?: number
  sources: RelayModelMetaSource[]
}

export interface RelayModelMetaInput {
  /** 供应商的请求地址：models.dev 里能按地址认出是哪家时，优先用那家的资料 */
  baseUrl: string
  ids: string[]
}

export interface RelayModelMetaResult {
  /** 按模型 id；查不到的不在里面 */
  metadata: Record<string, RelayModelMeta>
  /** models.dev 资料的获取时间；一次都没拿到过为 null */
  modelsDevAt: number | null
  /** models.dev 这次没拿到（离线、超时）时的原因；用的是旧缓存或只查了本机 Kiro 列表 */
  modelsDevError?: string
}

export interface RelayProvider {
  id: string
  name: string
  note?: string
  /** 官网链接（可选），界面上可点开 */
  websiteUrl?: string
  apiKey: string
  /**
   * 请求地址，如 https://api.example.com 或 https://api.example.com/v1。
   * 写入客户端时按协议换算：Anthropic 用去掉 /v1 的根地址，OpenAI / Responses 用带 /v1 的地址。
   */
  baseUrl: string
  /** 供应商支持的协议，决定哪些客户端能接入 */
  protocols: RelayProtocol[]
  /** 按此顺序填充客户端模型选择器。读取时由 cleanRelayModels 将字符串 ID 规范化为对象。 */
  models: RelayModel[]
  /** 写进客户端的默认模型（模型的 id）；为空时取 models 的第一个 */
  defaultModel?: string
  createdAt: number
  updatedAt: number
}

/** 新建 / 编辑供应商时提交的内容；带 id 表示编辑 */
export type RelayProviderInput = Omit<RelayProvider, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

export interface RelayState {
  providers: RelayProvider[]
  /** 当前选中的供应商：「一键写入」写的就是它 */
  currentId: string | null
}

export interface RelayModelFetchInput {
  baseUrl: string
  apiKey: string
  protocols: RelayProtocol[]
}

export interface RelayModelFetchResult {
  models: RelayFetchedModel[]
  /** 实际取到列表的地址 */
  url: string
}

/** 请求地址测速：任何 HTTP 响应都算连通 */
export interface RelayLatencyResult {
  url: string
  ok: boolean
  status?: number
  latencyMs?: number
  error?: string
}

/** API反代本机转发服务的默认端口：紧挨本地反代的 8990 */
export const DEFAULT_RELAY_SERVER_PORT = 8991

export interface RelayServerConfig {
  port: number
  disabled?: boolean
}

export interface RelayCloseResult {
  restored: ProxyClientTarget[]
  failures: string[]
}

export interface RelayServerStatus {
  disabled?: boolean
  running: boolean
  port: number
  /** http://127.0.0.1:<端口>，客户端里写的就是它（OpenAI 系再加 /v1） */
  baseUrl: string
  /** 没能启动的原因（端口被占用等） */
  error?: string
}

/** 转发的是哪种接口：按请求路径判断；models 是取模型列表，other 是其余接口 */
export type RelayLogProtocol = 'anthropic' | 'openai' | 'responses' | 'models' | 'other'

/**
 * API反代的一条请求日志：本机转发服务每转发一个请求记一条。
 * token 的口径统一成 Anthropic 的：inputTokens 是未命中缓存的输入，缓存读取 / 写入另计；
 * OpenAI 系接口给的 prompt_tokens 含缓存部分，记录时已经减掉。
 */
export interface RelayLogEntry {
  id: number
  at: number
  /** 发起请求的客户端（按它的本机 Key 认出来） */
  client: ProxyClientTarget
  providerId?: string
  providerName?: string
  protocol: RelayLogProtocol
  method: string
  /** 客户端请求的路径（不含查询串），如 /v1/messages */
  path: string
  stream: boolean
  /** 请求里的 model；取不到为空串 */
  model: string
  /** 供应商在响应里报的模型，与请求的不同时才有意义（中转站改名、自动路由） */
  upstreamModel?: string
  state: 'pending' | 'streaming' | 'success' | 'error'
  /** 供应商返回的 HTTP 状态码；没连上供应商时是本应用回给客户端的 502 / 499 等 */
  status?: number
  durationMs?: number
  /** 收到供应商响应头的耗时 */
  firstByteMs?: number
  inputTokens?: number
  outputTokens?: number
  cacheReadTokens?: number
  cacheCreationTokens?: number
  /** 供应商的响应里没有用量（不规范的中转站），token 都记为空 */
  usageMissing?: boolean
  error?: string
  requestBytes?: number
  responseBytes?: number
  /** 实际转发到的供应商地址（域名 + 路径），方便排查换算得对不对 */
  upstreamUrl?: string
}

export interface RelayLogStats {
  requests: number
  succeeded: number
  failed: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheCreationTokens: number
}

export interface RelayLogsResult {
  /** 按时间倒序 */
  logs: RelayLogEntry[]
  stats: RelayLogStats
}

// 网络检测

export const IP_SOURCES = ['ipinfo.io', 'ipapi.co', 'ip.sb'] as const
export type IpSource = (typeof IP_SOURCES)[number]

/** IP 查询来源返回的出口地址和地理位置。 */
export interface IpInfo {
  ip: string
  country?: string
  countryCode?: string
  region?: string
  city?: string
  /** 运营商 / 机房，如 AS13335 Cloudflare */
  org?: string
  timezone?: string
  /** 数据来源，便于用户判断可信度 */
  source: IpSource
}

export type ProxyIpResult = IpInfo | { error: 'failed' | 'timeout' } | { error: 'http'; status: number }

/** 网站连通性测试目标；具体地址由主进程决定，渲染层只传标识 */
export type SiteTestId = 'github' | 'google' | 'youtube' | 'kiro' | 'amazon'

export interface SiteTestResult {
  id: SiteTestId
  url: string
  /** 收到任何 HTTP 响应都算连通（403 / 429 也说明网络是通的） */
  ok: boolean
  status?: number
  /** 从发起请求到收到响应头的耗时 */
  latencyMs?: number
  error?: string
}

/** GitHub Release 检查更新结果 */
export interface UpdateCheckResult {
  /** 当前运行版本，如 1.0.3 */
  current: string
  /** 远端最新版本，已去掉 tag 前缀 v */
  latest: string
  /** 远端版本高于当前版本 */
  hasUpdate: boolean
  /** Release 页面地址，用于「前往更新」 */
  releaseUrl: string
  /** Release 名称，缺失时回退成 tag */
  name: string
  /** Release 正文（更新说明），可能为空 */
  notes: string
  /** 发布时间 ISO 字符串，可能为空 */
  publishedAt: string
  /**
   * 当前平台与架构对应的安装包，应用内更新用它下载与校验。
   * 走 Releases 页面兜底检查、或该平台没有对应包时为空，界面退回「去 GitHub 下载」。
   */
  asset?: UpdateAsset
}

/** Release 里的一个安装包附件 */
export interface UpdateAsset {
  name: string
  /** 只接受本仓库 releases/download 下的地址 */
  url: string
  /** 字节数 */
  size: number
  /** GitHub 给每个附件算好的 sha256（十六进制），下载完逐字节校验 */
  sha256: string
}

/** 应用内更新的阶段 */
type UpdatePhase =
  | 'idle'
  | 'downloading'
  | 'verifying'
  /** 下载并校验完成，等用户点「安装并重启」 */
  | 'ready'
  /** 已拉起安装助手，应用正在退出 */
  | 'installing'
  | 'error'
  | 'canceled'

/** 主进程推给界面的下载进度 */
export interface UpdateProgress {
  phase: UpdatePhase
  version: string
  fileName: string
  /** 已下载字节数 */
  received: number
  /** 总字节数 */
  total: number
  /** 最近一段时间的平均速度（字节 / 秒） */
  speed: number
  error?: string
  /** GitHub 给这个附件算好的 sha256，开始下载时就有 */
  expectedSha256?: string
  /** 下载完本地算出的 sha256，校验阶段之后才有 */
  actualSha256?: string
}

/**
 * 账号列表的展示形态。
 * card：完整卡片（用量 + 额度明细）；
 * compact：卡片去掉额度明细那一块，一屏能多放几行；
 * list：一排一个的横向长条，信息压到一行里。
 */
export type AccountDisplayMode = 'card' | 'compact' | 'list'

/**
 * 账号导出格式，取值与 renderer/utils/transfer 的 ExportFormat 一致。
 * 放在 shared 里是为了把「上次选的格式」持久化进设置。
 */
export type AccountExportFormat = 'json' | 'oidc' | 'kami' | 'csv' | 'txt' | 'clipboard'

/** 主题风格：auto 跟随系统明暗，light / dark 固定 */
export type ThemeMode = 'auto' | 'light' | 'dark'

/** 布局风格：side 左侧导航栏，top 顶部导航栏 */
export type LayoutMode = 'side' | 'top'

export const FONT_MODES = ['auto', 'sans', 'serif'] as const
export type FontMode = (typeof FONT_MODES)[number]

/** 自定义圆角按 rem 标注，auto 使用各组件的默认值。 */
export const RADIUS_MODES = ['auto', '0', '0.3', '0.5', '0.75', '1.0'] as const
export type RadiusMode = (typeof RADIUS_MODES)[number]

/** 默认主题色：紫罗兰 */
export const DEFAULT_PRIMARY_COLOR = '#7c3aed'

export interface AppSettings {
  /** 新装默认跟随系统，已有配置缺少语言字段时按简体中文处理。 */
  language: LanguageSetting
  /** 主题色，十六进制色值 */
  primaryColor: string
  /** 主题字段缺失时，主进程按 darkMode 推导浅色或深色。 */
  themeMode: ThemeMode
  /** 布局风格：左右（导航在左侧）或上下（导航在顶部） */
  layoutMode: LayoutMode
  fontMode: FontMode
  radiusMode: RadiusMode
  /**
   * 全局控件尺寸。
   * large 是本应用的默认观感（按钮、输入框都偏大，信息密度低但好点）；
   * default 是 Ant Design 原生尺寸，一屏能放下更多内容。
   */
  componentSize: 'default' | 'large'
  /** 账号列表的展示形态，见 AccountDisplayMode */
  accountDisplayMode: AccountDisplayMode
  /** API Key 列表的展示形态，与账号各记一份，两边可以不一样 */
  keyDisplayMode: AccountDisplayMode
  /**
   * 导出账号时上次选择的格式，下次打开导出弹窗默认选中它。
   * 取值不在当前支持列表里时回落到第一项。
   */
  accountExportFormat: AccountExportFormat
  /**
   * 卡密 / TXT / CSV / 剪贴板导出的字段配置，按格式分别记：字段顺序与是否勾选，
   * 由导出弹窗里勾选与拖动排序写入。缺某种格式时用该格式的默认值（见 shared/exportFields）。
   */
  accountExportFields: Partial<Record<'kami' | 'txt' | 'csv' | 'clipboard', { key: string; on: boolean }[]>>
  /** 侧栏折叠 */
  sidebarCollapsed: boolean
  /** 隐私打码：列表与详情中隐藏邮箱、昵称等隐私信息 */
  privacyMode: boolean
  /** 显示两位小数积分 */
  usagePrecision: boolean
  /** 在线登录默认用无痕窗口打开 */
  loginPrivateMode: boolean
  /** 记住上次填写的 Enterprise SSO 地址与区域 */
  enterpriseStartUrl: string
  enterpriseRegion: string
  /** 自动刷新 token */
  autoRefresh: boolean
  /** 自动刷新积分用量：按下面的检查间隔与批量并发，定期拉取账号的用量与订阅 */
  autoRefreshUsage: boolean
  /** 密钥刷新间隔（分钟） */
  keyRefreshInterval: number
  /** 用量刷新间隔（分钟） */
  usageRefreshInterval: number
  /** 批量并发 */
  concurrency: number
  /**
   * 账号刷新频率限制：每刷新 refreshThrottleEvery 个账号，
   * 等手上的请求全部返回后暂停 refreshThrottleWaitSeconds 秒再继续。
   * 等待秒数为 0 时不限制。密钥刷新与用量刷新（手动、自动）都受它约束。
   */
  refreshThrottleEvery: number
  refreshThrottleWaitSeconds: number
  /** 全量及自动刷新可跳过额度耗尽的账号用量，重置后恢复。允许超额付费的账号除外。 */
  skipExhaustedAccountUsage: boolean
  /** 密钥刷新复用额度跳过规则，IDE 当前激活账号除外。 */
  skipExhaustedAccountKey: boolean
  /** 回收站账号是否参与密钥自动刷新和 IDE 主动续期。 */
  autoRefreshTrashedAccountKey: boolean
  /** 回收站账号是否参与积分用量自动刷新。 */
  autoRefreshTrashedAccountUsage: boolean
  /** 用量接口类型 */
  usageApiType: 'rest' | 'cbor'
  /**
   * 批量导入时同时校验的账号数量。导入几千条时靠这个并发池分批处理，
   * 避免一次性发起全部请求把内存和接口打满。
   */
  importConcurrency: number
  /** 批量获取模型、批量生成 API Key、批量生成订阅链接同时执行的条目数，在各弹窗底部修改 */
  batchConcurrency: number
  /** 应用的网络代理 */
  proxyEnabled: boolean
  proxyUrl: string
  cloudEnabled: boolean
  cloudUrl: string
  cloudCustomUrls: string[]
  /** 自定义地址加入时探测到的模式（中继 / 直连），用于界面标注与确认提示。 */
  cloudCustomModes: Record<string, CloudMode>
  /** 删除前二次确认 */
  confirmBeforeDelete: boolean
  /** 自动刷新 API Key 的订阅与积分用量 */
  autoRefreshApiKeyUsage: boolean
  /** API Key 用量刷新间隔（分钟） */
  apiKeyUsageRefreshInterval: number
  /** API Key 批量同步并发数 */
  apiKeyRefreshConcurrency: number
  /** API Key 刷新的频率限制，含义同 refreshThrottleEvery / refreshThrottleWaitSeconds */
  apiKeyThrottleEvery: number
  apiKeyThrottleWaitSeconds: number
  /** API Key 用量刷新按额度策略跳过已耗尽的条目。 */
  skipExhaustedKeyUsage: boolean
  /** 回收站 API Key 是否参与积分用量自动刷新。 */
  autoRefreshTrashedKeyUsage: boolean
  /**
   * API Key 用量接口：management = 管理面 Get-Usage-Limits（Kiro IDE 的 API Key 模式用的），
   * rest = Amazon Q 的 getUsageLimits，cbor = 网页门户 GetUserUsageAndLimits。
   * 三者实测都认 ksk_（需带 tokentype: API_KEY），返回同一份用量；REST / CBOR 失败时回退管理接口。
   */
  keyUsageApiType: 'management' | 'rest' | 'cbor'
  /** 删除 API Key 前二次确认 */
  confirmBeforeDeleteApiKey: boolean
  /** 备份计划开关：开启后按 backupCycle 静默导出全部数据（和手动导出的 .kml 完全一致） */
  backupEnabled: boolean
  /** 备份计划的执行周期，见 shared/backupSchedule */
  backupCycle: BackupCycle
  /** 备份目录里只保留最新的几份，更早的自动删除 */
  backupKeep: number
  /** 启用系统托盘 */
  trayEnabled: boolean
  /** 点击窗口关闭按钮时的行为：每次询问 / 最小化到托盘 / 直接退出 */
  closeAction: 'ask' | 'minimize' | 'quit'
  /**
   * IDE 主动续期：开启后账号管理器会在 IDE 当前激活账号的 token 剩 ~15 分钟时
   * 抢先 refresh 并写盘，让 Kiro IDE 永远拿到剩余时间充足的 token，
   * IDE 内部 refresh loop 不会触发，彻底消除双方同时 refresh 撞车的可能。
   */
  proactiveRenewalEnabled: boolean
  /**
   * 网关遇到可恢复错误时自动续接：开启后本地网关碰到指定状态码会自己退避重发，
   * 不把错误抛给 Kiro IDE，对话不会中断、不需要用户手动点继续。
   *
   * 始终使用同一个 Key，不会替换成别的 Key。
   */
  gatewayAutoRetryThrottle: boolean
  /**
   * 哪些 HTTP 状态码触发自动重试，取值见 shared/retryPolicy 的 RETRYABLE_STATUS_OPTIONS。
   *
   * 只能是错误状态码：2xx 一旦开始流式输出就已经有内容写给 IDE，无法重放。
   * 即使勾选了 402 / 429，若响应里的 reason 表明是本周期额度用尽，仍会直接透传——
   * 那种情况重试 100% 失败，只会白等。
   */
  gatewayRetryStatuses: number[]
  /** 单个请求最多尝试几次（含首次），超过就把错误透传给 IDE */
  gatewayRetryMaxAttempts: number
  /** 两次尝试之间的固定间隔（ms） */
  gatewayRetryDelayMs: number
  /** 内置浏览器及其弹窗的地区，用于请求头、navigator 语言和 Intl 默认格式。 */
  portalLocale: PortalLocale
  /** system 跟随电脑，其他取值为 IANA 命名时区。 */
  portalTimeZone: string
  /** 请求头里上报的 Kiro IDE 版本（KiroIDE-<版本>-<机器码>） */
  kiroIdeVersion: string
  /** 请求头里上报的 AWS SDK 版本（aws-sdk-js/<版本>） */
  awsSdkVersion: string
  /** 隐私打码开启时，账号相关界面遮住哪些字段 */
  accountPrivacyFields: AccountPrivacyField[]
  /** 隐私打码开启时，API Key 相关界面遮住哪些字段 */
  keyPrivacyFields: KeyPrivacyField[]
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'system',
  primaryColor: DEFAULT_PRIMARY_COLOR,
  themeMode: 'auto',
  layoutMode: 'side',
  fontMode: 'auto',
  radiusMode: 'auto',
  componentSize: 'large',
  accountDisplayMode: 'card',
  keyDisplayMode: 'card',
  accountExportFormat: 'json',
  accountExportFields: {},
  sidebarCollapsed: false,
  privacyMode: false,
  usagePrecision: false,
  loginPrivateMode: false,
  enterpriseStartUrl: '',
  enterpriseRegion: DEFAULT_REGION,
  autoRefresh: true,
  autoRefreshUsage: true,
  keyRefreshInterval: 5,
  usageRefreshInterval: 5,
  concurrency: 5,
  refreshThrottleEvery: 100,
  refreshThrottleWaitSeconds: 30,
  // 默认开启：用完的号在重置前用量不会再变，省掉这部分白跑的请求；到重置时间自动恢复刷新
  skipExhaustedAccountUsage: true,
  // 默认关闭：密钥照常刷新，与拆分前只能跳过积分余量时的行为一致
  skipExhaustedAccountKey: false,
  autoRefreshTrashedAccountKey: false,
  autoRefreshTrashedAccountUsage: false,
  usageApiType: 'rest',
  importConcurrency: 50,
  batchConcurrency: 3,
  proxyEnabled: false,
  proxyUrl: '',
  // 默认开启云端转发，使用第一个官方地址
  cloudEnabled: true,
  cloudUrl: DEFAULT_CLOUD_URL,
  cloudCustomUrls: [],
  cloudCustomModes: {},
  confirmBeforeDelete: true,
  autoRefreshApiKeyUsage: true,
  apiKeyUsageRefreshInterval: 5,
  apiKeyRefreshConcurrency: 5,
  apiKeyThrottleEvery: 100,
  apiKeyThrottleWaitSeconds: 30,
  skipExhaustedKeyUsage: true,
  autoRefreshTrashedKeyUsage: false,
  keyUsageApiType: 'management',
  confirmBeforeDeleteApiKey: true,
  // 默认开启：每 30 分钟静默备份一次，只留最新 3 份
  backupEnabled: true,
  backupCycle: { ...DEFAULT_BACKUP_CYCLE },
  backupKeep: DEFAULT_BACKUP_KEEP,
  trayEnabled: true,
  closeAction: 'minimize',
  proactiveRenewalEnabled: true,
  // 默认关闭：自动重试会让请求看起来变慢，且可能掩盖真实的限流问题，交给用户显式开启
  gatewayAutoRetryThrottle: false,
  // 默认只勾选纯粹的临时性故障：限流与服务端 5xx。402 / 403 这类要用户自己决定
  gatewayRetryStatuses: [429, 500, 502, 503, 504],
  // 固定间隔重试，10 次也只多花 1 秒左右，对话不会有明显卡顿
  gatewayRetryMaxAttempts: 10,
  gatewayRetryDelayMs: 100,
  portalLocale: DEFAULT_PORTAL_LOCALE,
  portalTimeZone: 'system',
  kiroIdeVersion: DEFAULT_KIRO_IDE_VERSION,
  awsSdkVersion: DEFAULT_AWS_SDK_VERSION,
  accountPrivacyFields: [...DEFAULT_ACCOUNT_PRIVACY_FIELDS],
  keyPrivacyFields: [...DEFAULT_KEY_PRIVACY_FIELDS]
}

// =
// Key 管理（Kiro API Key / ksk_ 网关）
// =

/** 与输入的非空行一一对应。重复行复用已存在的条目 ID。 */
type KeyImportOutcome =
  | { status: 'added' | 'skipped'; id: string }
  | { status: 'invalid'; error: string }

/** 仅新增行。size 是原表行数，region 是提交后的默认区域。 */
export interface KeyAppendFields {
  kind: 'appendFields'
  size: number
  rows: KeyEntry[]
  region: string
}

export interface KeyImportResult<T = KeyGatewayData> {
  data: T
  added: number
  skipped: number
  invalid: number
  outcomes: KeyImportOutcome[]
}

/**
 * 一条 Kiro API Key（ksk_ 开头）。
 * 除密钥本身外，缓存一份最近查询到的订阅 / 积分信息，用于列表展示，
 * 不必每次进页面都重新拉取。
 */
export interface KeyEntry {
  id: string
  /** 完整密钥，ksk_ 开头 */
  key: string
  note?: string
  /**
   * 单分组字段，写入时镜像为 groupIds 的第一个（兼容只认 groupId 的版本）。
   * 读写一律经 shared/itemGroups，不要直接用。
   */
  groupId?: string
  /** 所属的全部分组 id；分组被删除时由主进程清掉对应项 */
  groupIds?: string[]
  /** 放入回收站的时间；存在即表示在回收站里，不参与列表、搜索、自动刷新与反代选号 */
  trashedAt?: number
  /**
   * 该 Key 所属 AWS 区域。不同 Key 可能来自不同区域，
   * 查询额度与网关转发都按各自的区域走。旧数据由 store 迁移时补齐。
   */
  region: string
  /** 该 Key 绑定的注册邮箱，同步时从上游查回；上游未返回则为空 */
  email?: string
  /** 账号唯一标识，形如 d-<目录ID>.<用户UUID> */
  userId?: string
  createdAt: number
  /** 最近一次查询到的订阅名称，如 Kiro Pro */
  subscription?: string
  /** 最近一次成功查询的可用模型数，按当前区域记录。 */
  modelCount?: number
  /**
   * 订阅粗分层：free / pro / pro+ / power / other。
   * 渲染层的档位判定与筛选统一走 shared/subscription 的 normalizeSubscriptionType(subscription)，
   * 这个字段只作为历史数据保留。
   */
  tier?: string
  /** 额度下次重置时间戳（ms），用于算剩余天数 */
  nextResetAt?: number
  /** 已用积分（基础 + 奖励合计） */
  usedCredits?: number
  /** 总积分额度（基础 + 奖励合计） */
  totalCredits?: number
  /** 基础额度已用 */
  baseUsedCredits?: number
  /** 基础额度上限 */
  baseTotalCredits?: number
  /** 奖励额度已用（试用赠送、首充赠送等 ACTIVE 奖励合计） */
  bonusUsedCredits?: number
  /** 奖励额度上限 */
  bonusTotalCredits?: number
  /** 各条 ACTIVE 奖励明细（名称 / 类型 / 说明 / 额度 / 到期） */
  bonuses?: BonusUsage[]
  /** 最近一次成功查询时间戳（ms） */
  lastCheckedAt?: number
  /** 最近一次查询的错误信息 */
  lastError?: string
  /**
   * 最近一次真实对话测活失败的原因。
   *
   * 必须与 lastError 分开存：管理面的 Get-Usage-Limits 不校验账号状态，
   * 被封禁的 Key 在那里照样返回 200，而用量同步成功后会清空 lastError。
   * 若共用一个字段，测活查出来的 403 会被下一轮自动刷新擦掉。
   */
  lastChatError?: string
  /** 最近一次真实对话测活的时间戳（ms） */
  lastChatCheckedAt?: number
}

/** API Key 的检查状态，与账号的 AccountStatus 不同：Key 只关心「查得通不通」 */
export type KeyStatus = 'normal' | 'error' | 'unchecked'

/** API Key 列表的筛选条件 */
export interface KeyFilter {
  /** 订阅档位，判定口径与账号一致（见 shared/subscription） */
  subscriptions: SubscriptionType[]
  statuses: KeyStatus[]
  modelCounts: number[]
  /** 按分组筛选，可多选；「未分组」用 UNGROUPED 哨兵值参与 */
  groupIds: string[]
  /** 用量占比下限（0-1） */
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
  /** 额度重置剩余天数下限（含） */
  daysRemainingMin?: number
  /** 额度重置剩余天数上限（含） */
  daysRemainingMax?: number
  /**
   * 导入时间（createdAt）范围，含两端，单位毫秒，精度到秒。
   * 只选日期不碰时间时，界面会补成起点 00:00:00 / 终点 23:59:59。
   */
  createdFrom?: number
  createdTo?: number
}

/** Key 网关持久化数据 */
export interface KeyGatewayData {
  version: number
  keys: KeyEntry[]
  /** 缺少分组定义时按空数组处理。 */
  groups?: AccountGroup[]
  /** 当前激活（用于连接）的 key id */
  activeKeyId?: string | null
  /** 总开关：开启后接管 Kiro IDE 内置对话 */
  enabled: boolean
  /**
   * 新增 Key 时的默认区域，仅作为添加 / 导入弹窗的预填值。
   * 真正生效的区域记录在每个 KeyEntry.region 上。
   */
  region: string
  /** 本地代理端口，默认 KRS 19830 / CPS 19831 */
  ports: { krs: number; cps: number }
  /** 开启接管前的端点原值；关闭或异常退出时原样恢复 */
  originalEndpoints?: {
    krs: { region: string; endpoint: string }[]
    cps: { region: string; endpoint: string }[]
  }
  /** 本次接管实际改写的 settings.json */
  settingsPath?: string
}

/** 设置页可只接收变更字段。region 是表头默认值，实际生效区域由 status 给出。 */
export interface GatewayFields {
  kind: 'gatewayFields'
  size: number
  region: string
  ports: KeyGatewayData['ports']
  settingsPath?: string
  row?: { index: number; id: string; previous: string; region: string }
  selection?: { index: number; id: string; region: string }
}

export type GatewaySettingResult = {
  data: KeyGatewayData | GatewayFields
  status: KeyGatewayStatus
}

/** 批量删除只返回一份最新数据。成功项按请求顺序去重，缺失或正在使用的 Key 会保留。 */
export interface KeyDeleteResult {
  data: KeyGatewayData
  deletedIds: string[]
}

/** 单删和批删共用。旧表可能有重复 ID，removed 按实际行数计算。 */
export interface KeyRemovalFields {
  kind: 'removalFields'
  size: number
  deletedIds: string[]
  removed: number
  clearActive: boolean
}

export const DEFAULT_KEY_GATEWAY_DATA: KeyGatewayData = {
  version: 1,
  keys: [],
  activeKeyId: null,
  enabled: false,
  region: 'us-east-1',
  ports: { krs: 19830, cps: 19831 }
}

/** 单个模型信息（Key 网关测活返回） */
export interface KeyModelInfo {
  id: string
  name?: string
  rate?: number
  /** 推理档位选项，来源同 KiroModelInfo.effort */
  effort?: ModelEffort
}


/**
 * 开启网关前检测到的接管冲突：Kiro IDE 的端点已经指向别的本地网关。
 * 结构化返回冲突端点与端口，界面才能给出「强制接管」而不是只报错。
 */
export interface KeyGatewayConflict {
  /** 面向用户的说明文案 */
  message: string
  /** 冲突的本地端点，如 http://127.0.0.1:19820 */
  endpoints: string[]
  /** 冲突端点对应的本地端口，用于强制接管时释放 */
  ports: number[]
}

/** 强制接管时对单个冲突端口的处理结果 */
export interface KeyGatewayReleaseResult {
  port: number
  /** 该端口上监听的进程（不含本应用自身） */
  pids: number[]
  /** 端口是否已释放。 */
  stopped: boolean
  message: string
}

/** 应用当前网关状态后回传给渲染进程的运行时信息 */
export interface KeyGatewayStatus {
  enabled: boolean
  /** 两个本地代理是否都已监听并通过健康检查 */
  running: boolean
  /** 已选择、下一次网关请求将使用的 Key；不代表最近实际使用 */
  activeKeyId: string | null
  /** 当前网关会话最近一次真实转发所使用的 Key */
  lastForwardedKeyId: string | null
  /** 最近一次真实转发准备发送到上游的时间戳（ms） */
  lastForwardedAt?: number
  /** 最近实际使用的 Key 是否来自当前已接管的网关运行会话 */
  observedInCurrentSession: boolean
  /**
   * IDE 的 AI 请求是否确实由本网关接管。
   * 磁盘端点已绑定，或本次网关会话近期有过真实转发（IDE 进程内存里仍持有本地端点）。
   * 判定接管请用这个字段，而不是单看 endpointsBound。
   */
  ideTakenOver: boolean
  /**
   * 接管中但磁盘端点已被外部改写（典型为 Kiro IDE 启动时按自身内存回写清空）。
   * 端点守护会自动改回，持续为真说明守护没能生效，IDE 重启后接管会失效。
   */
  endpointsHijacked: boolean
  /** 当前 Key 的区域，也是网关转发实际使用的区域；未选择 Key 时为默认区域 */
  region: string
  ports: { krs: number; cps: number }
  /** settings.json 端点是否已成功指向本地代理 */
  endpointsBound: boolean
  /** 是否需要重启 / 重载 Kiro IDE 才能生效 */
  needRestart: boolean
  /** Kiro IDE settings.json 路径（用于提示） */
  settingsPath?: string
  /** 过程中的说明信息 */
  message?: string
}

/**
 * 单个 API Key 经本地网关产生的实际调用统计。
 *
 * 全部来自网关对真实请求的观测：请求数与状态码由转发层计数，
 * 积分消耗来自响应流里的 MeteringEvent（服务端权威值，Kiro 的计费口径）。
 * 不统计 token——该协议的响应流里不带 tokenUsage，拿不到有效数据。
 */
/**
 * 网关调用的一条时间序列记录，按分钟聚合。
 * 逐请求存会让长期使用后记录数爆炸，按分钟桶聚合足够画曲线。
 */
export interface GatewayCallPoint {
  /** 该分钟桶的起始时间戳（ms） */
  at: number
  /** 该分钟内的对话请求数 */
  requests: number
  /** 其中成功的次数 */
  succeeded: number
  /** 该分钟内消耗的积分 */
  credits: number
}

export interface KeyGatewayUsageStats {
  /** 对话请求数（generateAssistantResponse），即用户理解的「发了几次对话」 */
  requests: number
  /** 对话请求里的 2xx 响应数 */
  succeeded: number
  /** 对话请求里的非 2xx 响应数（含网络异常） */
  failed: number
  /**
   * 辅助请求总数与失败数：/mcp、模型列表、用量查询这些。
   * 单独统计是因为 /mcp 在 API Key 鉴权下稳定返回 403，
   * 混进成功率会让「对话其实全部成功」显示成 40% 这类误导数字。
   */
  auxRequests: number
  auxFailed: number
  /** 最近一分钟的请求数，即当前 RPM。只在内存中统计，重启后重新计算 */
  rpm: number
  /** MeteringEvent 累计计费用量，即积分消耗 */
  metered: number
  /** 计费单位，来自 MeteringEvent.unitPlural／unit，实测为 credits */
  meteredUnit?: string
  /** 最近一次对话请求的时间戳（ms） */
  lastRequestAt?: number
}

/**
 * 当前安装的 Kiro IDE 是否支持 API Key 网关接管。
 * 判据是扩展 dist 里是否读取 krsEndpoints / cpsEndpoints，而非版本号比较。
 */
export interface KiroCapability {
  /** Kiro 安装目录下的 resources/app；没找到时为 undefined */
  appRoot?: string
  /** product.json 里的 IDE 版本 */
  version?: string
  /** kiro-agent 扩展版本 */
  agentVersion?: string
  /** IDE 是否会读取 krsEndpoints / cpsEndpoints，即能否被本应用接管 */
  supportsKeyGateway: boolean
  /** 判定依据说明，用于日志与界面提示 */
  reason?: string
}
