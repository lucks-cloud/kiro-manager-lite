import { contextBridge, ipcRenderer } from 'electron'
import { createHash } from 'crypto'

/**
 * 统一包装 ipcRenderer.invoke：主进程抛出的异常会让 invoke 变成 rejected promise，
 * 渲染层若没逐个 try/catch 就会冒出 "Uncaught (in promise)"。
 * 这里把所有失败都收敛成和主进程一致的 { success: false, error } 结构。
 */
async function invoke(channel: string, ...args: unknown[]): Promise<unknown> {
  try {
    return await ipcRenderer.invoke(channel, ...args)
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e)
    // 主进程版本比界面旧时会缺少新通道，给出可操作的提示而不是原始报错
    const error = raw.includes('No handler registered')
      ? `当前运行的主进程没有 ${channel} 这个能力，请完全退出并重新启动应用后再试`
      : raw.replace(/^Error invoking remote method '[^']+':\s*/, '')
    return { success: false, error }
  }
}

/**
 * 订阅主进程推送，返回取消订阅的函数。
 * 组件卸载时必须调用它摘掉监听，否则热更新与反复开关弹窗会不断累积监听器。
 */
function subscribe<T>(channel: string, handler: (payload: T) => void): () => void {
  const listener = (_e: unknown, payload: T): void => handler(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api = {
  /** 同步 md5，供邮箱打码使用（在 preload 内直接算，不走 IPC） */
  md5: (text: string) => createHash('md5').update(text).digest('hex'),

  // 数据
  loadAccounts: () => invoke('accounts:load'),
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
  loadKeys: () => invoke('keys:load'),
  addKey: (key: string, note?: string, region?: string) =>
    invoke('keys:add', key, note, region),
  importKeys: (text: string, region?: string) => invoke('keys:import', text, region),
  updateKey: (id: string, note: string) => invoke('keys:update', id, note),
  setKeysNote: (ids: string[], note: string) => invoke('keys:set-note', ids, note),
  setKeyGroups: (groups: unknown) => invoke('keys:set-groups', groups),
  setKeysGroup: (ids: string[], groupIds: string[]) => invoke('keys:set-group', ids, groupIds),
  setKeysTrashed: (ids: string[], trashed: boolean) => invoke('keys:set-trashed', ids, trashed),
  setKeyRegion: (id: string, region: string) => invoke('keys:set-region', id, region),
  deleteKey: (id: string) => invoke('keys:delete', id),
  selectKey: (id: string | null) => invoke('keys:select', id),
  listKeyModels: (id: string) => invoke('keys:models', id),
  listKeyModelDetails: (id: string) => invoke('keys:model-details', id),
  syncKey: (id: string) => invoke('keys:sync', id),
  /** 批量刷新用：只回这一个 Key 的最新记录 */
  syncKeyEntry: (id: string) => invoke('keys:sync-entry', id),
  getKeyGatewayStatus: () => invoke('key-gateway:status'),
  getKiroCapability: () => invoke('key-gateway:capability'),
  getKeyGatewayStats: () => invoke('key-gateway:stats'),
  resetKeyGatewayStats: (keyId?: string) => invoke('key-gateway:stats-reset', keyId),
  getKeyGatewayHistory: (keyId: string) => invoke('key-gateway:history', keyId),
  inspectKeyGatewayConflict: () => invoke('key-gateway:inspect-conflict'),
  enableKeyGateway: (keyId?: string, force?: boolean) =>
    invoke('key-gateway:enable', keyId, force),
  disableKeyGateway: () => invoke('key-gateway:disable'),
  configureKeyGateway: (input: unknown) => invoke('key-gateway:configure', input),
  onKeyGatewayChanged: (handler: (payload: unknown) => void) =>
    subscribe('key-gateway:changed', handler),

  // 账号操作
  verifyCredentials: (input: unknown) => invoke('accounts:verify', input),
  refreshAccountToken: (account: unknown) => invoke('accounts:refresh-token', account),
  checkAccountStatus: (account: unknown) => invoke('accounts:check-status', account),

  // 积分变化日志
  getUsageHistory: (accountId: string) => invoke('usage:history', accountId),
  getRecentUsage: (subjectIds: string[]) => invoke('usage:recent', subjectIds),
  recordUsagePoint: (accountId: string, usage: unknown) =>
    invoke('usage:record', accountId, usage),
  clearUsageHistory: (accountId: string) => invoke('usage:clear-history', accountId),

  // 账号刷新任务日志
  listRefreshTaskLogs: () => invoke('refresh-log:list'),
  abortStaleRefreshTaskLogs: (keepIds: string[]) => invoke('refresh-log:abort-stale', keepIds),
  upsertRefreshTaskLog: (entry: unknown) => invoke('refresh-log:upsert', entry),
  clearRefreshTaskLogs: (scope?: string) => invoke('refresh-log:clear', scope),

  // Kiro IDE
  readLocalKiroCredentials: () => invoke('kiro:read-local-credentials'),
  getActiveKiroToken: () => invoke('kiro:get-active-token'),
  switchAccount: (input: unknown) => invoke('kiro:switch', input),
  restartKiroIde: () => invoke('kiro:restart-ide'),
  logoutKiro: () => invoke('kiro:logout'),

  // 命令行版 Kiro CLI（KiroCrew 读同一套凭证）
  getKiroCliActive: () => invoke('kiro:cli-active'),
  getKiroToolsInstall: (fresh?: boolean) => invoke('kiro:tools-install', fresh === true),
  revealKiroCliFile: (target: string) => invoke('kiro:cli-reveal', target),
  loginKiroCli: (input: unknown) => invoke('kiro:cli-login', input),
  logoutKiroCli: () => invoke('kiro:cli-logout'),

  // 账号测活
  listKiroModels: (input: unknown) => invoke('kiro:list-models', input),
  chatTest: (requestId: string, input: unknown) => invoke('kiro:chat-test', requestId, input),
  cancelChatTest: (requestId: string) => invoke('kiro:chat-cancel', requestId),
  onChatChunk: (handler: (payload: { requestId: string; delta: string }) => void) =>
    subscribe('kiro:chat-chunk', handler),
  keyChatTest: (requestId: string, input: unknown) => invoke('keys:chat-test', requestId, input),
  cancelKeyChatTest: (requestId: string) => invoke('keys:chat-cancel', requestId),
  onKeyChatChunk: (handler: (payload: { requestId: string; delta: string }) => void) =>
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
  /*
   * 交给主进程写剪贴板：Electron 44 起 clipboard 模块不再暴露给渲染进程（含 preload），
   * 直接用会拿到 undefined。调用方不关心结果，这里不等它返回。
   */
  writeClipboard: (text: string) => {
    void invoke('clipboard:write', text)
  },
  readClipboard: () => invoke('clipboard:read'),

  // 设置 / 应用
  getSettings: () => invoke('settings:get'),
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
  testSite: (id: string) => invoke('tools:site-test', id),
  getOutboundDomains: () => invoke('tools:outbound-domains'),
  getOutboundEvents: (host?: string) => invoke('tools:outbound-events', host),
  clearOutboundDomains: () => invoke('tools:outbound-clear'),

  // 本地反代
  getProxyState: () => invoke('proxy:state'),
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
  getProxyKeyUsage: (id: string) => invoke('proxy:key-usage', id),
  resetProxyKeyUsage: (id: string) => invoke('proxy:key-reset-usage', id),
  regenerateProxyDefaultKey: () => invoke('proxy:regenerate-default-key'),
  tryProxyEndpoint: (input: unknown) => invoke('proxy:try-endpoint', input),
  getProxyClientStates: (fresh?: boolean) => invoke('proxy:client-states', fresh),
  refreshProxyModels: () => invoke('proxy:refresh-models'),
  applyProxyClient: (target: string) => invoke('proxy:client-apply', target),
  restoreProxyClient: (target: string) => invoke('proxy:client-restore', target),
  revealProxyClientFile: (target: string, index: number) =>
    invoke('proxy:client-reveal', target, index),
  openProxyClient: (target: string) => invoke('proxy:client-open', target),
  pickProxyClientPath: (target: string) => invoke('proxy:client-pick-path', target),
  clearProxyClientPath: (target: string) => invoke('proxy:client-clear-path', target),
  getKiroCliEnv: () => invoke('kiroCli:env-status'),
  writeKiroCliEnv: (key: string) => invoke('kiroCli:env-write', key),
  removeKiroCliEnv: () => invoke('kiroCli:env-remove'),
  /** 写入客户端配置时的进度（Cursor 首次要装 CCursor） */
  onProxyClientProgress: (cb: (payload: unknown) => void) =>
    subscribe('proxy:client-progress', cb),
  /** 反代状态变化（启停、统计） */
  onProxyStatus: (cb: (status: unknown) => void) => subscribe('proxy:status', cb),
  /** 反代请求日志新增或更新；payload 为 null 表示日志已清空 */
  onProxyLog: (cb: (entry: unknown) => void) => subscribe('proxy:log', cb),

  // 系统日志
  queryLogs: (query: unknown) => invoke('log:query', query),
  clearLogs: () => invoke('log:clear'),
  exportLogs: (query: unknown) => invoke('log:export', query),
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
  syncTray: (snapshot: unknown) => invoke('tray:sync', snapshot),
  onTrayAction: (handler: (action: string) => void) => subscribe('tray:action', handler),

  // kiro-manager-lite:// 协议唤起时的路由跳转
  onAppNavigate: (handler: (target: string) => void) => subscribe('app:navigate', handler),

  // 主进程主动续期成功后回传新凭证，渲染进程据此同步内存
  onProactiveRenewal: (handler: (payload: unknown) => void) =>
    subscribe('proactive-renewal:done', handler),

  // 托盘「退出程序」触发的退出确认
  quitApp: () => invoke('app:quit'),
  onConfirmQuit: (handler: () => void) => subscribe('app:confirm-quit', () => handler()),
  // 窗口关闭按钮「每次询问」：主进程请界面弹确认框，选完交回去
  onConfirmClose: (handler: () => void) => subscribe('app:confirm-close', () => handler()),
  closeWindowChoice: (choice: 'minimize' | 'quit' | 'cancel') => invoke('app:close-choice', choice)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore contextIsolation 关闭时的回退
  window.api = api
}
