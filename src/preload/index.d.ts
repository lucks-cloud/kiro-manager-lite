import type { AccountOverview, KeyOverview } from '../shared/overview'
import type { AccountSave, KeyEditResult } from '../shared/rowChanges'
import type { CloudConfirmation, CustomCloudChange } from '../shared/cloud'
import type {
  Account,
  AccountApiKeyList,
  AccountGroup,
  AccountSnapshot,
  AccountStoreData,
  AccountUsage,
  ApiKeyChatTestInput,
  AppInfo,
  AppSettings,
  AuthMethod,
  IdpType,
  BackupScheduleStatus,
  DataBackupSummary,
  BrowserOpenInfo,
  BuilderIdStartInfo,
  ChatTestChunk,
  ChatTestInput,
  ChatTestResult,
  ChatTestResponse,
  CreateApiKeyResult,
  DeleteApiKeyResult,
  ExportBundle,
  IpcResult,
  KeyAppendFields,
  KeyEntry,
  KeyImportResult,
  KeyGatewayConflict,
  KeyGatewayData,
  KeyDeleteResult,
  KeyRemovalFields,
  GatewayCallPoint,
  GatewaySettingResult,
  KeyGatewayStatus,
  KeyGatewayUsageStats,
  KiroCapability,
  KeyModelInfo,
  KiroCliActive,
  KiroCliLoginInput,
  KiroCliLoginResult,
  KiroCrewSyncResult,
  KiroCrewActive,
  KiroCrewLogoutResult,
  KiroToolsInstallInfo,
  KiroLoginMode,
  KiroModelInfo,
  LocalKiroCredentials,
  LoginPollResult,
  OnlineLoginCredentials,
  RefreshDetailQuery,
  RefreshTaskDetail,
  RefreshTaskLog,
  RefreshTaskScope,
  RefreshTokenResult,
  RestartAppResult,
  IpInfo,
  IpSource,
  ProxyIpResult,
  MachineIdActionResult,
  MachineIdField,
  MachineIdStatus,
  ProxyAccountUsage,
  ProxyActivity,
  ProxyActivityRequest,
  ProxyApiKeyView,
  ProxyClientState,
  KiroCliEnvStatus,
  ProxyClientTarget,
  ProxyConfig,
  ProxyKeyUsage,
  ProxyUsagePage,
  ProxyUsageRequest,
  ProxyUsageSummary,
  ProxyLogEntry,
  ProxyModelCache,
  ProxyStatus,
  RelayLatencyResult,
  RelayLogEntry,
  RelayLogStats,
  RelayLogsResult,
  RelayServerStatus,
  RelayCloseResult,
  RelayModelFetchInput,
  RelayModelFetchResult,
  RelayModelMetaInput,
  RelayModelMetaResult,
  RelayProviderInput,
  RelayState,
  OutboundDomainEntry,
  OutboundRequestEvent,
  SiteTestId,
  SiteTestResult,
  ShellAutoApproveStatus,
  ShellAutoApproveTarget,
  SocialCallbackPayload,
  LogQuery,
  LogQueryResult,
  ProactiveRenewalPayload,
  SubscriptionEntry,
  SubscriptionPlan,
  SwitchAccountInput,
  SwitchAccountResult,
  TrayAction,
  TraySnapshot,
  UpdateCheckResult,
  UpdateProgress,
  RecentUsage,
  UsageHistoryEntry,
  UsageHistoryColumns,
  VerifyCredentialsInput,
  XlsxSheet
} from '../shared/types'

export interface KiroActiveToken {
  refreshToken: string
  accessToken: string
  expiresAt: string
  authMethod?: string
  provider?: string
}

export interface Api {
  md5: (text: string) => string

  loadAccounts: {
    (mode?: 'rows'): Promise<IpcResult<AccountStoreData>>
    (mode: 'overview' | 'rows' | undefined): Promise<IpcResult<AccountStoreData | AccountOverview>>
  }
  saveAccounts: (data: AccountSave) => Promise<IpcResult>
  deleteAccounts: (ids: string[]) => Promise<IpcResult<{
    accounts: AccountStoreData
    removed: number
  }>>

  loadKeys: {
    (mode?: 'rows'): Promise<IpcResult<KeyGatewayData>>
    (mode: 'overview' | 'rows' | undefined): Promise<IpcResult<KeyGatewayData | KeyOverview>>
  }
  addKey: {
    (key: string, note?: string, region?: string): Promise<IpcResult<KeyGatewayData>>
    (key: string, note: string | undefined, region: string | undefined, mode: 'appendFields'): Promise<IpcResult<KeyGatewayData | KeyAppendFields>>
  }
  importKeys: {
    (text: string, region?: string): Promise<IpcResult<KeyImportResult>>
    (text: string, region: string | undefined, mode: 'appendFields'): Promise<IpcResult<KeyImportResult<KeyGatewayData | KeyAppendFields>>>
  }
  updateKey: (id: string, note: string) => Promise<IpcResult<KeyEditResult>>
  /** 批量覆盖备注，留空即清空 */
  setKeysNote: (ids: string[], note: string) => Promise<IpcResult<KeyEditResult>>
  /** 整表替换分组定义（新建 / 改名 / 删除 / 排序共用），顺带清掉悬空的 groupId */
  setKeyGroups: (groups: AccountGroup[]) => Promise<IpcResult<KeyEditResult>>
  /** 批量设置分组：整体替换为 groupIds，空数组表示移出全部分组 */
  setKeysGroup: (ids: string[], groupIds: string[]) => Promise<IpcResult<KeyEditResult>>
  /** 放入 / 移出回收站 */
  setKeysTrashed: (ids: string[], trashed: boolean) => Promise<IpcResult<KeyEditResult>>
  /** 修改单个 Key 的区域 */
  setKeyRegion: {
    (id: string, region: string): Promise<IpcResult<{ data: KeyGatewayData; status: KeyGatewayStatus }>>
    (id: string, region: string, mode: 'gatewayFields' | undefined): Promise<IpcResult<GatewaySettingResult>>
  }
  deleteKey: {
    (id: string): Promise<IpcResult<KeyGatewayData>>
    (ids: string[]): Promise<IpcResult<KeyDeleteResult>>
    (id: string | string[], mode: 'removalFields' | undefined): Promise<IpcResult<KeyRemovalFields | KeyGatewayData | KeyDeleteResult>>
  }
  selectKey: {
    (id: string | null): Promise<IpcResult<{ data: KeyGatewayData; status: KeyGatewayStatus }>>
    (id: string | null, mode: 'gatewayFields' | undefined): Promise<IpcResult<GatewaySettingResult>>
  }
  listKeyModels: (id: string, useRecent?: boolean) => Promise<IpcResult<KeyModelInfo[]>>
  /** 该 Key 可用模型的完整信息（上下文 / 输出上限、倍率、推理档位） */
  listKeyModelDetails: (id: string) => Promise<IpcResult<KiroModelInfo[]>>
  /** 批量刷新用：同步一个 Key，只回这一条的最新记录（失败时 ok 为 false 并带 error） */
  syncKeyEntry: (
    id: string, importing?: boolean
  ) => Promise<IpcResult<{ ok: boolean; error?: string; entry?: KeyEntry }>>
  /** 默认返回完整列表。summary 省略逐项结果，detail 可指定分页，旧主机返回该任务全部结果。 */
  listRefreshTaskLogs: (
    mode?: 'summary' | 'detail', id?: string, query?: RefreshDetailQuery
  ) => Promise<IpcResult<RefreshTaskDetail[]>>
  /** 把不属于当前页面的进行中任务标成已中止。cleanup 返回空数组，默认返回完整列表。 */
  abortStaleRefreshTaskLogs: (keepIds: string[], mode?: 'cleanup') => Promise<IpcResult<RefreshTaskLog[]>>
  /** 按 id 新增或整条替换 */
  upsertRefreshTaskLog: (
    entry: RefreshTaskLog, offset?: number
  ) => Promise<IpcResult<{ savedItems: number }>>
  /** 传 scope 只清这一类（账号 / API Key），不传清全部 */
  clearRefreshTaskLogs: (scope?: RefreshTaskScope) => Promise<IpcResult<{ cleared: number }>>
  getKeyGatewayStatus: () => Promise<IpcResult<KeyGatewayStatus>>
  /** 探测当前 Kiro 是否支持 API Key 网关接管 */
  getKiroCapability: () => Promise<IpcResult<KiroCapability>>
  /** 不传版本时返回全表。partial 为真时，data 仅包含自上次读取后有变化的行。 */
  getKeyGatewayStats: (since?: number) => Promise<
    IpcResult<Record<string, KeyGatewayUsageStats>> & { revision?: number; partial?: boolean }
  >
  resetKeyGatewayStats: (
    keyId?: string
  ) => Promise<IpcResult<Record<string, KeyGatewayUsageStats>>>
  /** 某个 Key 的网关调用历史，按分钟聚合，用于画曲线 */
  getKeyGatewayHistory: (keyId: string) => Promise<IpcResult<GatewayCallPoint[]>>
  inspectKeyGatewayConflict: () => Promise<IpcResult<KeyGatewayConflict | null>>
  enableKeyGateway: (keyId?: string, force?: boolean) => Promise<IpcResult<KeyGatewayStatus>>
  disableKeyGateway: () => Promise<IpcResult<KeyGatewayStatus>>
  configureKeyGateway: {
    (input: Partial<Pick<KeyGatewayData, 'ports'>>): Promise<IpcResult<{ data: KeyGatewayData; status: KeyGatewayStatus }>>
    (input: Partial<Pick<KeyGatewayData, 'ports'>>, mode: 'gatewayFields' | undefined): Promise<IpcResult<GatewaySettingResult>>
  }
  onKeyGatewayChanged: (handler: (status: KeyGatewayStatus) => void) => () => void

  verifyCredentials: (input: VerifyCredentialsInput) => Promise<IpcResult<AccountSnapshot>>
  refreshAccountToken: (account: Account) => Promise<IpcResult<RefreshTokenResult>>
  checkAccountStatus: (
    account: Account
  ) => Promise<IpcResult<AccountSnapshot> & { banned?: boolean }>
  /** 用账号凭证生成一个新的 Kiro API Key，label 为密钥名称 */
  createAccountApiKey: (
    account: Account,
    label: string
  ) => Promise<IpcResult<CreateApiKeyResult>>
  /** 列出该账号已创建的 API Key */
  listAccountApiKeys: (account: Account) => Promise<IpcResult<AccountApiKeyList>>
  /** 删除该账号的一个 API Key */
  deleteAccountApiKey: (
    account: Account,
    keyId: string
  ) => Promise<IpcResult<DeleteApiKeyResult>>
  /** 用该账号凭证在私密窗口打开 Kiro 官网后台 */
  openAccountPortal: (account: Account) => Promise<IpcResult<{ url: string }>>
  /** 查订阅入口：已订阅返回 Stripe 账单管理链接，未订阅返回可开通档位 */
  getSubscriptionEntry: (account: Account) => Promise<IpcResult<SubscriptionEntry>>
  /** 为指定档位生成 Stripe 结算链接；rejectSubscribed 为真时已订阅的账号直接报错 */
  createSubscriptionCheckout: (
    account: Account,
    subscriptionType: string,
    rejectSubscribed?: boolean
  ) => Promise<IpcResult<{ url: string }>>
  /** 只查可开通档位（不判断是否已订阅） */
  listSubscriptionPlans: (account: Account) => Promise<IpcResult<SubscriptionPlan[]>>
  /** 用内置浏览器打开链接 */
  openInAppBrowser: (url: string, title?: string) => Promise<IpcResult<{ url: string }>>

  readLocalKiroCredentials: () => Promise<IpcResult<LocalKiroCredentials>>
  getActiveKiroToken: () => Promise<IpcResult<KiroActiveToken>>
  switchAccount: (input: SwitchAccountInput) => Promise<IpcResult<SwitchAccountResult>>
  restartKiroIde: () => Promise<IpcResult<RestartAppResult>>
  restartKiroCrew: () => Promise<IpcResult<RestartAppResult>>
  logoutKiro: () => Promise<IpcResult<{ deleted: number }>>

  /** 查 Kiro CLI 当前使用中账号；未登录返回 null */
  getKiroCliActive: () => Promise<IpcResult<KiroCliActive | null>>
  getKiroCrewActive: () => Promise<IpcResult<KiroCrewActive>>
  logoutKiroCrew: (id: string, session: string) => Promise<IpcResult<KiroCrewLogoutResult>>
  /** 登录 Kiro CLI 前检测 kiro-cli / Kiro Crew 是否已安装；fresh 跳过检测缓存 */
  getKiroToolsInstall: (fresh?: boolean, mode?: KiroLoginMode) => Promise<IpcResult<KiroToolsInstallInfo>>
  /** 在文件管理器里定位 kiro-cli 的文件（仅限 kiro-cli 数据目录与可执行文件） */
  revealKiroCliFile: (target: string) => Promise<IpcResult<void>>
  revealKiroCrewStore: () => Promise<IpcResult<void>>
  loginKiroCli: (input: KiroCliLoginInput) => Promise<IpcResult<KiroCliLoginResult>>
  syncKiroCrew: (id: string) => Promise<IpcResult<KiroCrewSyncResult>>
  /** 退出 Kiro CLI 登录（清理本机 kiro-cli 凭证） */
  logoutKiroCli: () => Promise<IpcResult<{ cleared: boolean; keychainCleared: boolean }>>

  getUsageHistory: {
    (accountId: string): Promise<IpcResult<UsageHistoryEntry[]>>
    (accountId: string, mode: 'columns'): Promise<IpcResult<UsageHistoryColumns | UsageHistoryEntry[]>>
  }
  /** 提交 ID 获取各时间窗口的积分消耗，null 携版本号续读，空数组携版本号释放查询。 */
  getRecentUsage: (
    subjectIds: string[] | null,
    revision?: number
  ) => Promise<IpcResult<Record<string, RecentUsage>> & {
    revision?: number
    partial?: boolean
    retry?: boolean
    removed?: string[]
  }>
  recordUsagePoint: (
    ...args: [accountId: string, usage: AccountUsage] | [batch: [string, AccountUsage][]]
  ) => Promise<IpcResult<{ recorded: boolean }>>
  clearUsageHistory: (accountId: string) => Promise<IpcResult<{ cleared: number }>>

  listKiroModels: (input: {
    /** 已保存的账号：主进程据此读取刷新凭据，供直连服务端在令牌失效时代为刷新 */
    accountId?: string
    /** 刚验证、尚未保存的新凭据：直接附带刷新凭据，用途同上 */
    refresh?: { refreshToken: string; clientId?: string; clientSecret?: string; provider?: IdpType }
    accessToken: string
    profileArn?: string
    region?: string
    idp?: string
    authMethod?: AuthMethod
  }) => Promise<IpcResult<KiroModelInfo[]> & {
    profileArn?: string
    /** 新凭据查询期间直连服务端代为刷新时回传的新令牌，调用方需写回账号 */
    renewal?: { accessToken: string; refreshToken: string; expiresAt: number }
  }>
  chatTest: (requestId: string, input: ChatTestInput) => Promise<ChatTestResponse>
  cancelChatTest: (requestId: string) => Promise<IpcResult>
  onChatChunk: (handler: (payload: ChatTestChunk) => void) => () => void
  keyChatTest: (
    requestId: string,
    input: ApiKeyChatTestInput
  ) => Promise<ChatTestResponse>
  cancelKeyChatTest: (requestId: string) => Promise<IpcResult>
  onKeyChatChunk: (handler: (payload: ChatTestChunk) => void) => () => void

  startBuilderIdLogin: (
    region?: string,
    privateMode?: boolean
  ) => Promise<IpcResult<BuilderIdStartInfo>>
  pollBuilderIdLogin: () => Promise<IpcResult<LoginPollResult>>
  startSocialLogin: (
    provider: 'Google' | 'Github',
    privateMode?: boolean
  ) => Promise<IpcResult<BrowserOpenInfo & { loginUrl: string }>>
  completeSocialLogin: (
    code: string,
    state: string
  ) => Promise<IpcResult<OnlineLoginCredentials>>
  startEnterpriseLogin: (
    startUrl: string,
    region?: string,
    privateMode?: boolean
  ) => Promise<IpcResult<BrowserOpenInfo & { authorizeUrl: string; expiresIn: number }>>
  pollEnterpriseLogin: () => Promise<IpcResult<LoginPollResult>>
  cancelLogin: () => Promise<IpcResult>
  onSocialCallback: (handler: (payload: SocialCallbackPayload) => void) => () => void

  exportToFile: (
    content: string,
    filename: string
  ) => Promise<IpcResult<{ saved: boolean; path?: string }>>
  /** 导出为 Excel 工作簿；主进程负责生成二进制并弹保存对话框 */
  exportToXlsx: (
    sheet: XlsxSheet,
    filename: string
  ) => Promise<IpcResult<{ saved: boolean; path?: string }>>
  /** 打包导出：把多个文件装进一个 zip 落盘 */
  exportToZip: (
    bundle: ExportBundle,
    filename: string
  ) => Promise<IpcResult<{ saved: boolean; path?: string; count?: number }>>
  writeClipboard: (text: string) => void
  readClipboard: () => Promise<IpcResult<string>>

  getSettings: () => Promise<IpcResult<AppSettings>>
  testCloud: (url: string) => Promise<IpcResult<number>>
  confirmCloud: (choice: CloudConfirmation) => Promise<IpcResult<AppSettings>>
  changeCustomCloud: (change: CustomCloudChange) => Promise<IpcResult<AppSettings>>
  saveSettings: (patch: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>
  getAppInfo: () => Promise<IpcResult<AppInfo>>
  checkUpdate: () => Promise<IpcResult<UpdateCheckResult>>
  /** 应用内更新：当前下载状态（界面重新挂载时用来恢复进度） */
  getUpdateProgress: () => Promise<IpcResult<UpdateProgress>>
  /** 下载并校验指定版本的安装包，结束时（就绪 / 失败 / 取消）才返回 */
  downloadUpdate: (version: string) => Promise<IpcResult<UpdateProgress>>
  /** 中断下载；已下好未安装的一并丢弃 */
  cancelUpdate: () => Promise<IpcResult<UpdateProgress>>
  /** 拉起安装助手并退出应用（开发模式同样真实执行） */
  installUpdate: () => Promise<IpcResult<{ quitting: boolean }>>
  onUpdateProgress: (handler: (progress: UpdateProgress) => void) => () => void
  getShellAutoApproveStatus: () => Promise<IpcResult<ShellAutoApproveStatus>>
  enableShellAutoApprove: () => Promise<IpcResult<ShellAutoApproveStatus>>
  disableShellAutoApprove: () => Promise<IpcResult<ShellAutoApproveStatus>>
  /** 在文件管理器里定位对应机制的配置文件 */
  revealShellApproveTarget: (
    kind: ShellAutoApproveTarget['kind']
  ) => Promise<IpcResult<void>>
  getMachineIdStatus: () => Promise<IpcResult<MachineIdStatus>>
  /** 生成新机器码；IDE 运行中会先关闭、写完再拉起 */
  resetMachineId: () => Promise<IpcResult<MachineIdActionResult>>
  /** 把备份的原始机器码写回 */
  restoreMachineId: () => Promise<IpcResult<MachineIdActionResult>>
  revealMachineIdLocation: (field: MachineIdField) => Promise<IpcResult<void>>
  /** 在文件管理器里定位切号写入的凭证文件（仅限 Kiro SSO 缓存目录） */
  revealSsoCacheFile: (target: string) => Promise<IpcResult<void>>
  /** 当前出口 IP，走应用代理设置 */
  getIpInfo: () => Promise<IpcResult<IpInfo>>
  /** 只通过已保存的代理检测指定来源。 */
  testProxyIp: (source: IpSource) => Promise<IpcResult<ProxyIpResult>>
  /** 测试单个网站的连通性与延迟 */
  testSite: (id: SiteTestId) => Promise<IpcResult<SiteTestResult>>
  /** 出站域名统计：本应用对外请求过的域名（按完整主机名去重） */
  getOutboundDomains: () => Promise<IpcResult<OutboundDomainEntry[]>>
  /** 出站明细事件（时间 + 完整地址）；传 host 只看该域名，不传看全部 */
  getOutboundEvents: (host?: string) => Promise<IpcResult<OutboundRequestEvent[]>>
  /** 清空出站域名统计 */
  clearOutboundDomains: () => Promise<IpcResult>

  // 本地反代
  getProxyUsage: () => Promise<IpcResult<ProxyAccountUsage[]>>
  getProxyState: {
    (request: ProxyActivityRequest): Promise<IpcResult<ProxyActivity>>
    (includeUsage?: boolean): Promise<IpcResult<ProxyActivity & {
      config: ProxyConfig
      extraKeyCount: number
      /** 从账号拉回的模型列表；还没拉过时为 null */
      models: ProxyModelCache | null
    }>>
  }
  /** 用反代当前选中的账号重新拉模型列表 */
  refreshProxyModels: () => Promise<IpcResult<ProxyModelCache>>
  saveProxyConfig: (
    patch: Partial<ProxyConfig>
  ) => Promise<IpcResult<{ config: ProxyConfig; status: ProxyStatus }>>
  startProxy: () => Promise<IpcResult<ProxyStatus>>
  stopProxy: () => Promise<IpcResult<ProxyStatus>>
  clearProxyLogs: () => Promise<IpcResult<void>>
  /** 清空统计与按账号的用量累计 */
  resetProxyStats: () => Promise<IpcResult<ProxyStatus>>
  /** 反代的全部 API Key（含默认 Key），带总计 */
  listProxyKeys: () => Promise<IpcResult<ProxyApiKeyView[]>>
  createProxyKey: (input: {
    name?: string
    creditLimit?: number
  }) => Promise<IpcResult<ProxyApiKeyView>>
  updateProxyKey: (
    id: string,
    patch: { name?: string; creditLimit?: number; enabled?: boolean }
  ) => Promise<IpcResult<ProxyApiKeyView[]>>
  deleteProxyKey: (id: string) => Promise<IpcResult<ProxyApiKeyView[]>>
  /** 传 ID 读取完整用量，详情弹窗只读取摘要和可见页。 */
  getProxyKeyUsage: {
    (id: string): Promise<IpcResult<ProxyKeyUsage>>
    (request: Extract<ProxyUsageRequest, {mode: 'summary'}>): Promise<IpcResult<ProxyUsageSummary>>
    (request: Extract<ProxyUsageRequest, {mode: 'page'}>): Promise<IpcResult<ProxyUsagePage>>
  }
  resetProxyKeyUsage: (id: string) => Promise<IpcResult<ProxyApiKeyView[]>>
  /** 对本机反代发一次真实请求（API 端点弹窗的模拟请求） */
  tryProxyEndpoint: (input: {
    method: 'GET' | 'POST'
    path: string
    body?: string
  }) => Promise<
    IpcResult<{
      status: number
      statusText: string
      durationMs: number
      contentType: string
      /** 显示用的 JSON 已格式化，可能被截断 */
      body: string
      /** 原始完整响应，复制用 */
      raw: string
      formatted: boolean
      truncated: boolean
    }>
  >
  /** 把某个自定义 Key 设为默认，原默认 Key 转为自定义 Key */
  setDefaultProxyKey: (
    id: string
  ) => Promise<IpcResult<{ keys: ProxyApiKeyView[]; config: ProxyConfig; status: ProxyStatus }>>
  /** 重新生成默认 Key（写进客户端的那一个） */
  regenerateProxyDefaultKey: () => Promise<
    IpcResult<{ config: ProxyConfig; status: ProxyStatus }>
  >
  /** fresh 为 true 时跳过安装检测的缓存，重新查一遍 */
  getProxyClientStates: (fresh?: boolean) => Promise<IpcResult<ProxyClientState[]>>
  applyProxyClient: (target: ProxyClientTarget) => Promise<IpcResult<ProxyClientState[]>>
  restoreProxyClient: (target: ProxyClientTarget) => Promise<IpcResult<ProxyClientState[]>>
  /** 在文件管理器里定位客户端配置文件 */
  revealProxyClientFile: (
    target: ProxyClientTarget,
    index: number
  ) => Promise<IpcResult<void>>
  /** 代为打开 / 重启客户端（图形界面退出再拉起，命令行开新终端） */
  openProxyClient: (target: ProxyClientTarget) => Promise<IpcResult<void>>
  /** 手动选择客户端安装位置；用户取消时 data 为 null */
  pickProxyClientPath: (target: ProxyClientTarget) => Promise<IpcResult<ProxyClientState[] | null>>
  /** 清掉手动指定的安装位置，回到自动检测 */
  clearProxyClientPath: (target: ProxyClientTarget) => Promise<IpcResult<ProxyClientState[]>>
  /** Kiro CLI 的 KIRO_API_KEY：读当前状态 / 写入（新开的终端生效）/ 移除本应用写的 */
  getKiroCliEnv: () => Promise<IpcResult<KiroCliEnvStatus>>
  writeKiroCliEnv: (key: string) => Promise<IpcResult<KiroCliEnvStatus>>
  removeKiroCliEnv: () => Promise<IpcResult<KiroCliEnvStatus>>
  // API反代（第三方模型供应商，经本机转发服务）
  getRelayState: () => Promise<IpcResult<RelayState>>
  /** 新建或编辑（带 id）供应商；返回更新后的整份状态 */
  saveRelayProvider: (input: RelayProviderInput) => Promise<IpcResult<RelayState>>
  reorderRelayProviders: (ids: string[]) => Promise<IpcResult<RelayState>>
  closeRelay: () => Promise<IpcResult<RelayCloseResult>>
  deleteRelayProvider: (id: string) => Promise<IpcResult<RelayState>>
  /** 选中当前供应商（null 表示不选）；只改选中，不改任何客户端配置 */
  setCurrentRelayProvider: (id: string | null) => Promise<IpcResult<RelayState>>
  /** 用填写中的地址与 Key 向供应商取模型列表（表单里还没保存也能取） */
  fetchRelayModels: (input: RelayModelFetchInput) => Promise<IpcResult<RelayModelFetchResult>>
  /** 查一批模型的资料（上下文、输出上限、推理、思考等级、图片）：models.dev 与本机 Kiro 模型列表 */
  getRelayModelMetadata: (input: RelayModelMetaInput) => Promise<IpcResult<RelayModelMetaResult>>
  /** 请求地址测速 */
  testRelayLatency: (baseUrl: string) => Promise<IpcResult<RelayLatencyResult>>
  /** 把当前选中的供应商写进客户端；还原用 restoreProxyClient（两边共用一个写入位置与备份） */
  applyRelayClient: (target: ProxyClientTarget) => Promise<IpcResult<ProxyClientState[]>>
  /** 读 API反代的请求日志与累计统计；之后的变化走 onRelayLog */
  getRelayLogs: () => Promise<IpcResult<RelayLogsResult>>
  clearRelayLogs: () => Promise<IpcResult>
  getRelayServerStatus: () => Promise<IpcResult<RelayServerStatus>>
  /** 手动重试启动本机转发服务 */
  startRelayServer: () => Promise<IpcResult<RelayServerStatus>>
  /** 改本机转发服务的端口并重启；已接入的客户端需要重新写入 */
  setRelayServerPort: (port: number) => Promise<IpcResult<RelayServerStatus>>
  onRelayServerStatus: (handler: (status: RelayServerStatus) => void) => () => void
  /** 新增或更新的一条日志与最新统计；null 表示日志已清空 */
  onRelayLog: (handler: (payload: { entry: RelayLogEntry; stats: RelayLogStats } | null) => void) => () => void
  /** 写入客户端配置时的进度回调（Cursor 首次要装 Cursor++，过程较慢） */
  onProxyClientProgress: (
    handler: (payload: { target: ProxyClientTarget; line: string }) => void
  ) => () => void
  onProxyStatus: (handler: (status: ProxyStatus) => void) => () => void
  onProxyLog: (handler: (entry: ProxyLogEntry | null) => void) => () => void
  openExternal: (url: string, privateMode?: boolean) => Promise<IpcResult<BrowserOpenInfo>>
  showPath: (target: 'store' | 'backup' | 'logs') => Promise<IpcResult>
  /** 导出全部数据为 .kml；用户取消时 saved 为 false */
  exportAllData: () => Promise<IpcResult<{ saved: boolean; path?: string }>>
  /** 选择 .kml 并返回摘要；用户取消时 data 为 null */
  pickImportData: () => Promise<IpcResult<DataBackupSummary | null>>
  /** 用刚选的备份替换全部数据，成功后应用立即重启（这个调用通常等不到返回） */
  applyImportData: () => Promise<IpcResult>
  /** 清除全部数据并还原外部配置，成功后应用立即重启 */
  resetAllData: () => Promise<IpcResult>
  /** 备份计划状态：上次 / 下次执行时间、备份目录里的份数 */
  getBackupStatus: () => Promise<IpcResult<BackupScheduleStatus>>
  /** 立即执行一次备份（和计划到点时完全一样） */
  runBackupNow: () => Promise<IpcResult<BackupScheduleStatus>>
  onBackupStatus: (handler: (status: BackupScheduleStatus) => void) => () => void

  queryLogs: (query: LogQuery) => Promise<IpcResult<LogQueryResult>>
  clearLogs: () => Promise<IpcResult>
  exportLogs: (query: LogQuery, filename?: string) =>
    Promise<IpcResult<{ content?: string; saved?: boolean; empty?: boolean }>>
  onLogAppended: (handler: (total: number) => void) => () => void

  syncTray: (snapshot: TraySnapshot) => Promise<IpcResult>
  onTrayPanelVisibility: (handler: (visible: boolean) => void) => () => void
  onTrayAction: (handler: (action: TrayAction) => void) => () => void
  onAppNavigate: (handler: (target: string) => void) => () => void
  onProactiveRenewal: (handler: (payload: ProactiveRenewalPayload) => void) => () => void

  quitApp: () => Promise<IpcResult>
  onWindowVisibility: (handler: (visible: boolean) => void) => () => void
  onConfirmQuit: (handler: () => void) => () => void
  onConfirmClose: (handler: () => void) => () => void
  closeWindowChoice: (choice: 'minimize' | 'quit' | 'cancel') => Promise<IpcResult>
}

declare global {
  interface Window {
    api: Api
  }
}
