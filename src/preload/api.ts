// 两个桌面端共用一份接口清单。底层只负责请求、订阅和同步打码。
import type { ChatTestChunk, IpSource, KiroLoginMode, ProxyActivityRequest, ProxyUsageRequest, RefreshDetailQuery, TrayAction, TraySnapshot } from '../shared/types'

type Invoke = (channel: string, ...args: unknown[]) => Promise<unknown>
type Subscribe = <T>(channel: string, handler: (payload: T) => void) => () => void

// 主机只发送原文。两个桌面端在同一处生成展示副本，复制仍使用完整原文。
const TRY_BODY_LIMIT = 1_000_000

// 在完整 JSON 上格式化，再尽量沿行尾截断，避免大对象变成一行。
function formatForDisplay(text: string, contentType: string): { body: string; formatted: boolean; truncated: boolean } {
  let body = text
  let formatted = false
  if (/json/i.test(contentType) || /^\s*[[{]/.test(text)) {
    try {
      body = JSON.stringify(JSON.parse(text), null, 2)
      formatted = true
    } catch {
      // 不是合法 JSON（SSE、HTML 错误页之类）就原样显示
    }
  }
  if (body.length <= TRY_BODY_LIMIT) return { body, formatted, truncated: false }
  const cut = body.lastIndexOf('\n', TRY_BODY_LIMIT)
  return { body: body.slice(0, cut > 0 ? cut : TRY_BODY_LIMIT), formatted, truncated: true }
}

function endpointPreview(reply: unknown): unknown {
  const result = reply as { success?: boolean; data?: { raw: string; contentType: string } } | null
  if (!result?.success || !result.data) return reply
  const { raw, contentType } = result.data
  return { ...result, data: { ...result.data, ...formatForDisplay(raw, contentType) } }
}

export function createApi(invoke: Invoke, subscribe: Subscribe, md5: (text: string) => string) {
  return {
    md5,

    // 数据
    loadAccounts: (mode?: 'overview' | 'rows') => invoke('accounts:load', mode),
    saveAccounts: (data: unknown) => invoke('accounts:save', data),
    deleteAccounts: (ids: string[]) => invoke('accounts:delete', ids),

    /** 用账号凭证向 Kiro 控制面申请一个新的 API Key */
    createAccountApiKey: (account: unknown, label: string) =>
      invoke('accounts:create-api-key', account, label),
    /** 列出该账号已创建的 API Key（只有前缀，没有完整明文） */
    listAccountApiKeys: (account: unknown) => invoke('accounts:list-api-keys', account),

    /** 删除该账号的一个 API Key */
    deleteAccountApiKey: (account: unknown, keyId: string) =>
      invoke('accounts:delete-api-key', account, keyId),
    /** 用该账号凭证在私密窗口打开 Kiro 官网后台 */
    openAccountPortal: (account: unknown) => invoke('accounts:open-portal', account),

    /** 查订阅入口：已订阅返回账单管理链接，未订阅返回可开通档位 */
    getSubscriptionEntry: (account: unknown) => invoke('accounts:subscription-entry', account),
    /** 为指定档位生成 Stripe 结算链接 */
    createSubscriptionCheckout: (account: unknown, subscriptionType: string, rejectSubscribed?: boolean) =>
      invoke('accounts:subscription-checkout', account, subscriptionType, rejectSubscribed),
    /** 只查可开通档位（不判断是否已订阅） */
    listSubscriptionPlans: (account: unknown) => invoke('accounts:subscription-plans', account),
    /** 用内置浏览器打开链接 */
    openInAppBrowser: (url: string, title?: string) =>
      invoke('app:open-in-app-browser', url, title),

    // Kiro API Key 管理 / 本地网关
    loadKeys: (mode?: 'overview' | 'rows') => invoke('keys:load', mode),
    addKey: (key: string, note?: string, region?: string, ...mode: [mode?: 'appendFields']) =>
      invoke('keys:add', key, note, region, ...mode),
    importKeys: (text: string, region?: string, ...mode: [mode?: 'appendFields']) =>
      invoke('keys:import', text, region, ...mode),
    updateKey: (id: string, note: string) => invoke('keys:update', id, note, 'keyFields'),
    setKeysNote: (ids: string[], note: string) => invoke('keys:set-note', ids, note, 'keyFields'),
    setKeyGroups: (groups: unknown) => invoke('keys:set-groups', groups, 'keyFields'),
    setKeysGroup: (ids: string[], groupIds: string[]) => invoke('keys:set-group', ids, groupIds, 'keyFields'),
    setKeysTrashed: (ids: string[], trashed: boolean) => invoke('keys:set-trashed', ids, trashed, 'keyFields'),
    setKeyRegion: (...args: [id: string, region: string, mode?: 'gatewayFields']) =>
      invoke('keys:set-region', ...args),
    deleteKey: (...args: [id: string | string[], mode?: 'removalFields']) =>
      invoke('keys:delete', ...args),
    selectKey: (...args: [id: string | null, mode?: 'gatewayFields']) =>
      invoke('keys:select', ...args),
    listKeyModels: (id: string, useRecent?: boolean) => invoke('keys:models', id, useRecent),
    listKeyModelDetails: (id: string) => invoke('keys:model-details', id),
    /** 批量刷新用：只回这一个 Key 的最新记录 */
    syncKeyEntry: (id: string, importing?: boolean) => invoke('keys:sync-entry', id, importing),
    getKeyGatewayStatus: () => invoke('key-gateway:status'),
    getKiroCapability: () => invoke('key-gateway:capability'),
    getKeyGatewayStats: (since?: number) => invoke('key-gateway:stats', since),
    resetKeyGatewayStats: (keyId?: string) => invoke('key-gateway:stats-reset', keyId),
    getKeyGatewayHistory: (keyId: string) => invoke('key-gateway:history', keyId),
    inspectKeyGatewayConflict: () => invoke('key-gateway:inspect-conflict'),
    enableKeyGateway: (keyId?: string, force?: boolean) =>
      invoke('key-gateway:enable', keyId, force),
    disableKeyGateway: () => invoke('key-gateway:disable'),
    configureKeyGateway: (...args: [input: unknown, mode?: 'gatewayFields']) =>
      invoke('key-gateway:configure', ...args),
    onKeyGatewayChanged: (handler: (payload: unknown) => void) =>
      subscribe('key-gateway:changed', handler),

    // 账号操作
    verifyCredentials: (input: unknown) => invoke('accounts:verify', input),
    refreshAccountToken: (account: unknown) => invoke('accounts:refresh-token', account),
    checkAccountStatus: (account: unknown) => invoke('accounts:check-status', account),

    // 积分变化日志
    getUsageHistory: (...args: [accountId: string, mode?: 'columns']) => invoke('usage:history', ...args),
    getRecentUsage: (...args: [subjectIds: string[] | null, revision?: number]) =>
      invoke('usage:recent', ...args),
    recordUsagePoint: (...args: [string, unknown] | [[string, unknown][]]) =>
      invoke('usage:record', ...args),
    clearUsageHistory: (accountId: string) => invoke('usage:clear-history', accountId),

    // 账号刷新任务日志
    listRefreshTaskLogs: (...args: [mode?: 'summary' | 'detail', id?: string, query?: RefreshDetailQuery]) =>
      invoke('refresh-log:list', ...args),
    abortStaleRefreshTaskLogs: (...args: [keepIds: string[], mode?: 'cleanup']) =>
      invoke('refresh-log:abort-stale', ...args),
    upsertRefreshTaskLog: (...args: [entry: unknown, offset?: number]) =>
      invoke('refresh-log:upsert', ...args),
    clearRefreshTaskLogs: (scope?: string) => invoke('refresh-log:clear', scope),

    // Kiro IDE
    readLocalKiroCredentials: () => invoke('kiro:read-local-credentials'),
    getActiveKiroToken: () => invoke('kiro:get-active-token'),
    switchAccount: (input: unknown) => invoke('kiro:switch', input),
    restartKiroIde: () => invoke('kiro:restart-ide'),
    restartKiroCrew: () => invoke('kiro:restart-crew'),
    logoutKiro: () => invoke('kiro:logout'),

    // Kiro CLI 与 Kiro Crew
    getKiroCliActive: () => invoke('kiro:cli-active'),
    getKiroCrewActive: () => invoke('kiro:crew-active'),
    logoutKiroCrew: (id: string, session: string) => invoke('kiro:crew-logout', id, session),
    getKiroToolsInstall: (fresh?: boolean, mode?: KiroLoginMode) => invoke('kiro:tools-install', fresh === true, mode),
    revealKiroCliFile: (target: string) => invoke('kiro:cli-reveal', target),
    revealKiroCrewStore: () => invoke('kiro:crew-reveal'),
    loginKiroCli: (input: unknown) => invoke('kiro:cli-login', input),
    syncKiroCrew: (id: string) => invoke('kiro:crew-sync', id),
    logoutKiroCli: () => invoke('kiro:cli-logout'),

    // 账号测活
    listKiroModels: (input: unknown) => invoke('kiro:list-models', input),
    chatTest: (requestId: string, input: unknown) => invoke('kiro:chat-test', requestId, input),
    cancelChatTest: (requestId: string) => invoke('kiro:chat-cancel', requestId),
    onChatChunk: (handler: (payload: ChatTestChunk) => void) =>
      subscribe('kiro:chat-chunk', handler),
    keyChatTest: (requestId: string, input: unknown) => invoke('keys:chat-test', requestId, input),
    cancelKeyChatTest: (requestId: string) => invoke('keys:chat-cancel', requestId),
    onKeyChatChunk: (handler: (payload: ChatTestChunk) => void) =>
      subscribe('keys:chat-chunk', handler),

    // 在线登录
    startBuilderIdLogin: (region?: string, privateMode?: boolean) =>
      invoke('login:start-builder-id', region, privateMode),
    pollBuilderIdLogin: () => invoke('login:poll-builder-id'),
    startSocialLogin: (provider: 'Google' | 'Github', privateMode?: boolean) =>
      invoke('login:start-social', provider, privateMode),
    completeSocialLogin: (code: string, state: string) =>
      invoke('login:complete-social', code, state),
    startEnterpriseLogin: (startUrl: string, region?: string, privateMode?: boolean) =>
      invoke('login:start-enterprise', startUrl, region, privateMode),
    pollEnterpriseLogin: () => invoke('login:poll-enterprise'),
    cancelLogin: () => invoke('login:cancel'),
    onSocialCallback: (handler: (payload: unknown) => void) =>
      subscribe('login:social-callback', handler),

    // 文件
    exportToFile: (content: string, filename: string) =>
      invoke('file:export', content, filename),
    exportToXlsx: (sheet: unknown, filename: string) =>
      invoke('file:export-xlsx', sheet, filename),
    /** 打包导出：多个文件装进一个 zip */
    exportToZip: (bundle: unknown, filename: string) =>
      invoke('file:export-zip', bundle, filename),
    /* 剪贴板操作交给主进程执行。 */
    writeClipboard: (text: string) => {
      void invoke('clipboard:write', text)
    },
    readClipboard: () => invoke('clipboard:read'),

    // 设置 / 应用
    getSettings: () => invoke('settings:get'),
    testCloud: (url: string) => invoke('settings:test-cloud', url),
    confirmCloud: (choice: unknown) => invoke('settings:confirm-cloud', choice),
    changeCustomCloud: (change: unknown) => invoke('settings:change-custom-cloud', change),
    saveSettings: (patch: unknown) => invoke('settings:save', patch),
    getAppInfo: () => invoke('app:info'),
    checkUpdate: () => invoke('app:check-update'),
    getUpdateProgress: () => invoke('app:update-progress'),
    downloadUpdate: (version: string) => invoke('app:update-download', version),
    cancelUpdate: () => invoke('app:update-cancel'),
    installUpdate: () => invoke('app:update-install'),
    onUpdateProgress: (handler: (progress: unknown) => void) => subscribe('update:progress', handler),

    // 常用工具：Kiro Agent 权限
    getShellAutoApproveStatus: () => invoke('tools:shell-approve-status'),
    enableShellAutoApprove: () => invoke('tools:shell-approve-enable'),
    disableShellAutoApprove: () => invoke('tools:shell-approve-disable'),
    revealShellApproveTarget: (kind: 'trustedCommands' | 'permissionsYaml') =>
      invoke('tools:shell-approve-reveal', kind),

    // 常用工具：机器码
    getMachineIdStatus: () => invoke('tools:machine-id-status'),
    resetMachineId: () => invoke('tools:machine-id-reset'),
    restoreMachineId: () => invoke('tools:machine-id-restore'),
    revealMachineIdLocation: (field: string) => invoke('tools:machine-id-reveal', field),
    revealSsoCacheFile: (target: string) => invoke('accounts:reveal-sso-file', target),

    // 常用工具：网络检测
    getIpInfo: () => invoke('tools:ip-info'),
    testProxyIp: (source: IpSource) => invoke('settings:test-proxy', source),
    testSite: (id: string) => invoke('tools:site-test', id),
    getOutboundDomains: () => invoke('tools:outbound-domains'),
    getOutboundEvents: (host?: string) => invoke('tools:outbound-events', host),
    clearOutboundDomains: () => invoke('tools:outbound-clear'),

    // 本地反代
    getProxyState: (request?: boolean | ProxyActivityRequest) => invoke('proxy:state', request),
    getProxyUsage: () => invoke('proxy:usage'),
    saveProxyConfig: (patch: unknown) => invoke('proxy:save-config', patch),
    startProxy: () => invoke('proxy:start'),
    stopProxy: () => invoke('proxy:stop'),
    clearProxyLogs: () => invoke('proxy:clear-logs'),
    resetProxyStats: () => invoke('proxy:reset-stats'),
    listProxyKeys: () => invoke('proxy:keys'),
    createProxyKey: (input: unknown) => invoke('proxy:key-create', input),
    updateProxyKey: (id: string, patch: unknown) => invoke('proxy:key-update', id, patch),
    deleteProxyKey: (id: string) => invoke('proxy:key-delete', id),
    setDefaultProxyKey: (id: string) => invoke('proxy:key-set-default', id),
    getProxyKeyUsage: (request: string | ProxyUsageRequest) => invoke('proxy:key-usage', request),
    resetProxyKeyUsage: (id: string) => invoke('proxy:key-reset-usage', id),
    regenerateProxyDefaultKey: () => invoke('proxy:regenerate-default-key'),
    tryProxyEndpoint: (input: unknown) => invoke('proxy:try-endpoint', input).then(endpointPreview),
    getProxyClientStates: (fresh?: boolean) => invoke('proxy:client-states', fresh),
    refreshProxyModels: () => invoke('proxy:refresh-models'),
    applyProxyClient: (target: string) => invoke('proxy:client-apply', target),
    restoreProxyClient: (target: string) => invoke('proxy:client-restore', target),
    revealProxyClientFile: (target: string, index: number) =>
      invoke('proxy:client-reveal', target, index),
    openProxyClient: (target: string) => invoke('proxy:client-open', target),
    pickProxyClientPath: (target: string) => invoke('proxy:client-pick-path', target),
    clearProxyClientPath: (target: string) => invoke('proxy:client-clear-path', target),
    // API反代（第三方模型供应商，经本机转发服务）；还原用 restoreProxyClient，进度用 onProxyClientProgress
    getRelayState: () => invoke('relay:state'),
    saveRelayProvider: (input: unknown) => invoke('relay:save', input),
    reorderRelayProviders: (ids: string[]) => invoke('relay:reorder', ids),
    closeRelay: () => invoke('relay:close'),
    deleteRelayProvider: (id: string) => invoke('relay:delete', id),
    setCurrentRelayProvider: (id: string | null) => invoke('relay:set-current', id),
    fetchRelayModels: (input: unknown) => invoke('relay:fetch-models', input),
    getRelayModelMetadata: (input: unknown) => invoke('relay:model-metadata', input),
    testRelayLatency: (baseUrl: string) => invoke('relay:test-latency', baseUrl),
    applyRelayClient: (target: string) => invoke('relay:client-apply', target),
    getRelayLogs: () => invoke('relay:logs'),
    clearRelayLogs: () => invoke('relay:clear-logs'),
    getRelayServerStatus: () => invoke('relay:server-status'),
    startRelayServer: () => invoke('relay:server-start'),
    setRelayServerPort: (port: number) => invoke('relay:set-port', port),
    /** API反代本机转发服务的状态变化 */
    onRelayServerStatus: (cb: (status: unknown) => void) => subscribe('relay:status', cb),
    /** API反代请求日志新增或更新（带最新统计）；payload 为 null 表示日志已清空 */
    onRelayLog: (cb: (payload: unknown) => void) => subscribe('relay:log', cb),
    getKiroCliEnv: () => invoke('kiroCli:env-status'),
    writeKiroCliEnv: (key: string) => invoke('kiroCli:env-write', key),
    removeKiroCliEnv: () => invoke('kiroCli:env-remove'),
    /** 写入客户端配置时的进度（Cursor 首次要装 Cursor++） */
    onProxyClientProgress: (cb: (payload: unknown) => void) =>
      subscribe('proxy:client-progress', cb),
    /** 反代状态变化（启停、统计） */
    onProxyStatus: (cb: (status: unknown) => void) => subscribe('proxy:status', cb),
    /** 反代请求日志新增或更新；payload 为 null 表示日志已清空 */
    onProxyLog: (cb: (entry: unknown) => void) => subscribe('proxy:log', cb),

    // 系统日志
    queryLogs: (query: unknown) => invoke('log:query', query),
    clearLogs: () => invoke('log:clear'),
    exportLogs: (query: unknown, filename?: string) => invoke('log:export', query, filename),
    onLogAppended: (handler: (total: number) => void) => subscribe('log:appended', handler),

    openExternal: (url: string, privateMode?: boolean) =>
      invoke('app:open-external', url, privateMode),
    showPath: (target: 'store' | 'backup' | 'logs') => invoke('app:show-path', target),

    // 数据管理：整库导出 / 导入 / 清除（导入、清除完成后应用会自动重启）
    exportAllData: () => invoke('data:export'),
    pickImportData: () => invoke('data:import-pick'),
    applyImportData: () => invoke('data:import-apply'),
    resetAllData: () => invoke('data:reset'),
    getBackupStatus: () => invoke('backup:status'),
    runBackupNow: () => invoke('backup:run'),
    onBackupStatus: (handler: (status: unknown) => void) => subscribe('backup:status', handler),

    // 托盘
    syncTray: (snapshot: TraySnapshot) => invoke('tray:sync', snapshot),
    onTrayPanelVisibility: (handler: (visible: boolean) => void) => subscribe('tray:panel-visibility', handler),
    onTrayAction: (handler: (action: TrayAction) => void) => subscribe('tray:action', handler),

    // kiro-manager-lite:// 协议唤起时的路由跳转
    onAppNavigate: (handler: (target: string) => void) => subscribe('app:navigate', handler),

    // 主进程主动续期成功后回传新凭证，渲染进程据此同步内存
    onProactiveRenewal: (handler: (payload: unknown) => void) =>
      subscribe('proactive-renewal:done', handler),

    // 托盘「退出程序」触发的退出确认
    quitApp: () => invoke('app:quit'),
    onWindowVisibility: (handler: (visible: boolean) => void) => subscribe('app:visibility', handler),
    onConfirmQuit: (handler: () => void) => subscribe('app:confirm-quit', () => handler()),
    // 窗口关闭按钮「每次询问」：主进程请界面弹确认框，选完交回去
    onConfirmClose: (handler: () => void) => subscribe('app:confirm-close', () => handler()),
    closeWindowChoice: (choice: 'minimize' | 'quit' | 'cancel') => invoke('app:close-choice', choice)
  }
}
