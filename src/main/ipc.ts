import {
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  shell,
  app,
  type IpcMainInvokeEvent,
  type SaveDialogOptions
} from 'electron'
import { readFile, writeFile } from 'fs/promises'
import { sendToRenderer } from './utils'
import { existsSync } from 'fs'
import { dirname, extname, join } from 'path'
import {
  checkAccountStatus,
  forgetSwitchedAccounts,
  loginAccountToCli,
  refreshAccountToken,
  setLastSwitchedAccountId,
  switchAccount,
  syncCredentialsToIde,
  verifyCredentials
} from './accountService'
import { kiroCliRevealablePath, logoutKiroCli, readKiroCliActive } from './kiroCliAuth'
import { detectKiroTools } from './kiroToolsInstall'
import { createAccountApiKey, deleteAccountApiKey, listAccountApiKeys } from './kiroApiKey'
import { openAccountPortal, openInAppUrl } from './kiroPortal'
import { createSubscriptionCheckout, getSubscriptionEntry, listSubscriptionPlans } from './kiroSubscription'
import { clearKiroSsoCache, readKiroAuthToken, readLocalKiroCredentials, ssoCacheFile } from './kiroAuth'
import { restartKiroIde } from './kiroProcess'
import { chatTraceOf, listKiroModels, streamApiKeyChat, streamKiroChat } from './kiroChat'
import {
  cancelLogin,
  shutdownLoginServers,
  unregisterProtocol,
  completeSocialLogin,
  pollBuilderIdLogin,
  pollEnterpriseLogin,
  startBuilderIdLogin,
  startEnterpriseLogin,
  startSocialLogin
} from './onlineLogin'
import { isHttpUrl, openUrl } from './browser'
import { detectKiroCapability } from './kiroCapability'
import { setGatewayRetryPolicy } from './keyGateway'
import { getGatewayStats, resetGatewayStats } from './gatewayStats'
import { getPoints } from './gatewayHistory'
import { setTraySnapshot, setTrayEnabled } from './tray'
import {
  clearProactiveRenewal,
  scheduleForActiveAccount,
  scheduleProactiveRenewal
} from './proactiveRenewal'
import { setUsageApiType } from './kiroApi'
import { setInAppLocale } from './kiroPortal'
import { setKiroVersions } from './kiroEndpoints'
import { setProxyConfig } from './net'
import { applyThemeMode } from './appearance'
import { checkForUpdate } from './updater'
import {
  cancelUpdate,
  downloadUpdate,
  getUpdateProgress,
  initUpdateInstaller,
  installUpdate
} from './updateInstaller'
import {
  disableShellAutoApprove,
  enableShellAutoApprove,
  getShellAutoApproveStatus,
  shellApproveTargetPath
} from './kiroPermissions'
import {
  getMachineIdStatus,
  machineIdLocationFile,
  resetMachineId,
  restoreMachineId
} from './kiroMachineId'
import { getIpInfo, testSite } from './networkCheck'
import { clearOutboundDomains, listOutboundDomains, listOutboundEvents } from './outboundLog'
import {
  applyProxyConfig,
  clearProxyLogs,
  clearProxyUsage,
  proxyLogs,
  proxyModels,
  proxyStatus,
  proxyUsage,
  refreshProxyModels,
  resetProxyStats,
  shutdownProxySync,
  startProxy,
  stopProxy,
  tryProxyEndpoint
} from './proxyServer'
import {
  applyBackup,
  buildBackup,
  clearRendererStorage,
  parseBackup,
  summarizeBackup,
  wipeLocalData
} from './dataBackup'
import {
  backupStatus,
  clearBackupState,
  onBackupSettingsChanged,
  runBackupNow,
  stopBackupScheduler
} from './backupScheduler'
import {
  createProxyKey,
  deleteProxyKey,
  generateProxyKey,
  listProxyKeys,
  proxyKeyUsage,
  resetProxyKeyUsage,
  setDefaultProxyKey,
  updateProxyKey
} from './proxyKeys'
import {
  applyProxyClient,
  displayFiles,
  openProxyClient,
  proxyClientStates,
  restoreProxyClient,
  syncCodexCatalogFile
} from './proxyClients'
import { clearCustomPath, pickDialogOptions, resetInstallCache, saveCustomPath } from './proxyClientInstall'
import { FALLBACK_MODEL_IDS } from '../shared/proxyModels'
import { clearLogs, exportLogs, getLogDir, log, queryLogs } from './logger'
import { kiroCliEnvStatus, kiroCliEnvWritten, removeKiroCliEnv, writeKiroCliEnv } from './kiroCliEnv'
import { buildXlsx, buildZip } from './xlsxWriter'
import {
  addKey,
  configureGateway,
  deleteKey,
  disableGateway,
  shutdownKeyServiceSync,
  enableGateway,
  getGatewayStatus,
  importKeys,
  inspectGatewayConflict,
  listKeyModelDetails,
  listKeyModels,
  loadKeys,
  recordChatTestResult,
  selectKey,
  setKeyGroups,
  setKeysGroup,
  setKeysTrashed,
  setKeysNote,
  syncKey,
  syncKeyEntry,
  updateKey,
  updateKeyRegion
} from './keyService'
import { errorMessage } from '../shared/errors'
import {
  deleteAccountData,
  viewAccountData,
  getBackupDir,
  ensureBackupDir,
  getKeyData,
  getProxyConfig,
  getSettings,
  getShellApproveBackup,
  proxyClientBackupTargets,
  getStorePath,
  flushStore,
  saveProxyConfig,
  setAccountData,
  setSettings
} from './store'
import {
  appendUsagePoint,
  clearUsageHistory,
  getRecentUsage,
  getUsageHistory,
  pruneUsageHistory
} from './usageHistory'
import {
  abortStaleRefreshTaskLogs,
  clearRefreshTaskLogs,
  getRefreshTaskLogs,
  upsertRefreshTaskLog
} from './refreshTaskLog'
import { DEFAULT_REGION } from '../shared/regions'
import type {
  Account,
  AccountGroup,
  AccountStoreData,
  AccountUsage,
  AppSettings,
  ApiKeyChatTestInput,
  ChatTestInput,
  IpcResult,
  KiroCliLoginInput,
  KiroModelInfo,
  LogQuery,
  MachineIdField,
  RefreshTaskLog,
  RefreshTaskScope,
  ProxyClientTarget,
  ProxyConfig,
  ShellAutoApproveTarget,
  SiteTestId,
  SwitchAccountInput,
  TraySnapshot,
  VerifyCredentialsInput,
  ExportBundle,
  XlsxSheet
} from '../shared/types'

function ok<T>(data?: T): IpcResult<T> {
  return { success: true, data }
}

function fail(error: unknown): IpcResult<never> {
  return { success: false, error: errorMessage(error) }
}

/**
 * 凭证刷新后若已同步给 IDE（刷新的正是 IDE 当前激活账号），按新的到期时间重排主动续期。
 * 没刷新过（refreshed 为空）或没同步给 IDE 时什么都不做。
 */
function rescheduleIfSynced(
  accountId: string,
  refreshed: { syncedToIde: boolean; expiresIn: number } | undefined
): void {
  if (refreshed?.syncedToIde) {
    scheduleProactiveRenewal(accountId, Date.now() + refreshed.expiresIn * 1000)
  }
}

/** 文件存在就在文件管理器里定位；还不存在时退一步打开它所在目录，至少让用户看到位置 */
async function revealOrOpenDir(file: string): Promise<void> {
  if (existsSync(file)) shell.showItemInFolder(file)
  else await shell.openPath(dirname(file))
}

/**
 * 跑一次测活对话（账号与 API Key 共用）：
 * 登记 AbortController 供 chat-cancel 取消，增量文本推给发起请求的渲染进程，
 * 结束后按身份注销（同一 requestId 已被新请求覆盖时不误删）。
 * onError 在失败返回前调用，aborted 表示是否为用户主动中止。
 */
async function runChatTest(
  aborters: Map<string, AbortController>,
  event: IpcMainInvokeEvent,
  requestId: string,
  chunkChannel: string,
  run: (callbacks: { onDelta: (delta: string) => void }, signal: AbortSignal) => Promise<unknown>,
  onError?: (error: unknown, aborted: boolean) => void
): Promise<unknown> {
  const controller = new AbortController()
  aborters.set(requestId, controller)
  try {
    const result = await run(
      {
        onDelta: (delta) => {
          // 渲染进程可能已经关闭弹窗，发送前确认还活着
          if (!event.sender.isDestroyed()) {
            event.sender.send(chunkChannel, { requestId, delta })
          }
        }
      },
      controller.signal
    )
    return ok(result)
  } catch (error) {
    onError?.(error, controller.signal.aborted)
    // 失败也把官方原始返回带回去：空响应、异常帧、403 这些最需要看原文的恰恰是失败的情况
    return { ...fail(error), raw: chatTraceOf(error) }
  } finally {
    if (aborters.get(requestId) === controller) aborters.delete(requestId)
  }
}

/** 取消一次测活对话 */
function cancelChatTest(aborters: Map<string, AbortController>, requestId: string): IpcResult<unknown> {
  aborters.get(requestId)?.abort(new Error('用户取消'))
  return ok()
}

/**
 * 注册 IPC 通道：统一把未捕获异常收敛成 { success: false, error }，
 * 各 handler 只负责返回结果，不必逐个写 try/catch。
 */
function handle(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: never[]) => unknown
): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await handler(event, ...(args as never[]))
    } catch (e) {
      return fail(e)
    }
  })
}

/** 把设置里与主进程相关的部分同步下去 */
export function applyRuntimeSettings(settings: AppSettings): void {
  applyThemeMode(settings.themeMode)
  setUsageApiType(settings.usageApiType)
  setProxyConfig(settings.proxyEnabled, settings.proxyUrl)
  setInAppLocale(settings.portalLocale)
  setKiroVersions(settings.kiroIdeVersion, settings.awsSdkVersion)
  setGatewayRetryPolicy(
    settings.gatewayAutoRetryThrottle,
    settings.gatewayRetryStatuses,
    settings.gatewayRetryMaxAttempts,
    settings.gatewayRetryDelayMs
  )
}

export function registerIpc(getWindow: () => BrowserWindow | null): void {
  // ============ 数据持久化 ============
  // 返回值经 IPC 序列化后渲染进程拿到的就是副本，这里不必再深拷贝一次
  handle('accounts:load', () => ok(viewAccountData()))

  handle('accounts:save', async (_e, data: AccountStoreData) => {
    await setAccountData(data)
    // 账号被删掉后它的积分日志就没人看了，顺手清掉
    pruneUsageHistory((data.accounts ?? []).map((a) => a.id))
    return ok()
  })

  handle('accounts:delete', async (_e, ids: string[]) => {
    const result = await deleteAccountData(Array.isArray(ids) ? ids : [])
    if (result.removed) {
      pruneUsageHistory(result.accounts.accounts.map((account) => account.id))
      forgetSwitchedAccounts(ids)
      // 删除的若是 IDE 激活账号，立即清掉旧续期 timer；否则按剩余激活账号重新对齐。
      scheduleForActiveAccount()
    }
    return ok(result)
  })

  // ============ 积分变化日志 ============
  handle('usage:history', (_e, accountId: string) => ok(getUsageHistory(accountId)))
  // 列表按「最近半小时 / 一小时消耗」排序时批量取值；API Key 的 id 要带 key: 前缀
  handle('usage:recent', (_e, subjectIds: string[]) =>
    ok(getRecentUsage(Array.isArray(subjectIds) ? subjectIds : []))
  )

  handle('usage:record', (_e, accountId: string, usage: AccountUsage) =>
    ok({ recorded: appendUsagePoint(accountId, usage) })
  )

  handle('usage:clear-history', (_e, accountId: string) =>
    ok({ cleared: clearUsageHistory(accountId) })
  )

  // ============ 账号刷新任务日志 ============
  handle('refresh-log:list', () => ok(getRefreshTaskLogs()))
  handle('refresh-log:abort-stale', (_e, keepIds: string[]) =>
    ok(abortStaleRefreshTaskLogs(Array.isArray(keepIds) ? keepIds : []))
  )
  handle('refresh-log:upsert', (_e, entry: RefreshTaskLog) => {
    upsertRefreshTaskLog(entry)
    return ok()
  })
  handle('refresh-log:clear', (_e, scope?: RefreshTaskScope) =>
    ok({ cleared: clearRefreshTaskLogs(scope === 'account' || scope === 'apikey' ? scope : undefined) })
  )

  // ============ 账号操作 ============
  handle('accounts:verify', async (_e, input: VerifyCredentialsInput) =>
    ok(await verifyCredentials(input))
  )

  handle('accounts:refresh-token', async (_e, account: Account) => {
    const result = await refreshAccountToken(account)
    // 刷新的正是 IDE 当前激活账号时，基于新 expiresAt 重排主动续期
    rescheduleIfSynced(account.id, result)
    return ok(result)
  })

  handle('accounts:create-api-key', async (_e, account: Account, label: string) => {
    const result = await createAccountApiKey(account, label)
    // 生成过程中若刷新过凭证，按新的到期时间重排主动续期
    rescheduleIfSynced(account.id, result.refreshed)
    return ok(result)
  })

  handle('accounts:open-portal', async (_e, account: Account) =>
    ok(await openAccountPortal(account))
  )

  // ============ 订阅 ============
  handle('accounts:subscription-entry', async (_e, account: Account) =>
    ok(await getSubscriptionEntry(account))
  )

  handle(
    'accounts:subscription-checkout',
    async (_e, account: Account, subscriptionType: string, rejectSubscribed?: boolean) =>
      ok(await createSubscriptionCheckout(account, subscriptionType, !!rejectSubscribed))
  )

  handle('accounts:subscription-plans', async (_e, account: Account) =>
    ok(await listSubscriptionPlans(account))
  )

  /** 用内置浏览器打开链接（Stripe 账单 / 结算页） */
  handle('app:open-in-app-browser', (_e, url: string, title?: string) =>
    ok(openInAppUrl(url, title || 'Kiro'))
  )

  handle('accounts:list-api-keys', async (_e, account: Account) => {
    const result = await listAccountApiKeys(account)
    rescheduleIfSynced(account.id, result.refreshed)
    return ok(result)
  })

  handle('accounts:delete-api-key', async (_e, account: Account, keyId: string) => {
    const result = await deleteAccountApiKey(account, keyId)
    rescheduleIfSynced(account.id, result.refreshed)
    return ok(result)
  })

  // 封禁需要额外回传 banned 标记，单独注册以保留该字段
  ipcMain.handle('accounts:check-status', async (_e, account: Account) => {
    try {
      const snapshot = await checkAccountStatus(account)
      /*
       * accessToken 过期时 checkAccountStatus 会顺手刷新一次，refreshToken 随之轮换。
       * 这种轮换必须同步给 IDE 并重排主动续期，否则 IDE 手里的 refreshToken 已作废，
       * 主动续期也会因为磁盘值对不上而判定「不是激活账号」并停止调度。
       */
      const { accessToken, refreshToken } = snapshot
      if (accessToken && refreshToken && refreshToken !== account.credentials.refreshToken) {
        // 接口没给 expiresIn 时按 1 小时兜底，与 accountService 的默认值一致
        const expiresIn = snapshot.expiresIn ?? 3600
        const { syncedToIde } = await syncCredentialsToIde(
          account,
          { accessToken, refreshToken, expiresIn },
          account.credentials.refreshToken
        )
        if (syncedToIde) scheduleProactiveRenewal(account.id, Date.now() + expiresIn * 1000)
      }
      return ok(snapshot)
    } catch (e) {
      const banned = (e as { isBanned?: boolean }).isBanned === true
      return { ...fail(e), banned }
    }
  })

  // ============ Kiro IDE 交互 ============
  handle('kiro:read-local-credentials', async () => {
    const result = await readLocalKiroCredentials()
    if ('error' in result) return fail(result.error)
    return ok(result)
  })

  handle('kiro:get-active-token', async () => {
    const token = await readKiroAuthToken()
    if (!token) return fail('本地没有 Kiro 登录状态')
    return ok({
      refreshToken: token.refreshToken,
      accessToken: token.accessToken,
      expiresAt: token.expiresAt,
      authMethod: token.authMethod,
      provider: token.provider
    })
  })

  handle('kiro:switch', async (_e, input: SwitchAccountInput) => {
    const result = await switchAccount(input)
    // 新账号成为 IDE 激活账号，按其 token expiresAt 重排主动续期
    scheduleProactiveRenewal(input.accountId, Date.now() + result.expiresIn * 1000)
    return ok(result)
  })

  handle('kiro:logout', async () => {
    setLastSwitchedAccountId(null)
    clearProactiveRenewal('logout ide')
    return ok({ deleted: await clearKiroSsoCache() })
  })

  handle('kiro:restart-ide', async () => ok(await restartKiroIde()))

  // ============ 写入 Kiro CLI（KiroCrew 读同一套凭证） ============
  /** 查 Kiro CLI / KiroCrew 当前使用中账号（启动对齐与界面「重新检测」用） */
  handle('kiro:cli-active', async () => ok(await readKiroCliActive()))

  /** 登录前检测 kiro-cli / Kiro Crew 是否已安装；fresh 为 true 时不用缓存（「重新检测」） */
  handle('kiro:tools-install', async (_e, fresh?: boolean) => ok(await detectKiroTools(fresh === true)))

  handle('kiro:cli-login', async (_e, input: KiroCliLoginInput) => ok(await loginAccountToCli(input)))

  /** 在文件管理器里定位 kiro-cli 的凭证库 / 备份 / 可执行文件（仅限 kiro-cli 自己的目录） */
  handle('kiro:cli-reveal', async (_e, target: string) => {
    const file = kiroCliRevealablePath(String(target ?? ''))
    if (!file) return fail(new Error('只能定位 kiro-cli 数据目录下的文件'))
    await revealOrOpenDir(file)
    return ok()
  })

  /** 退出 Kiro CLI / KiroCrew 登录（清理本机 kiro-cli 凭证） */
  handle('kiro:cli-logout', async () => ok(await logoutKiroCli()))

  // ============ Kiro API Key 管理 / 本地网关 ============
  handle('keys:load', () => ok(loadKeys()))
  handle('keys:add', (_e, key: string, note?: string, region?: string) =>
    ok(addKey(key, note, region))
  )
  handle('keys:import', (_e, text: string, region?: string) => ok(importKeys(text, region)))
  handle('keys:update', (_e, id: string, note: string) => ok(updateKey(id, note)))
  handle('keys:set-note', (_e, ids: string[], note: string) => ok(setKeysNote(ids, note)))
  handle('keys:set-groups', (_e, groups: AccountGroup[]) => ok(setKeyGroups(groups)))
  handle('keys:set-group', (_e, ids: string[], groupIds: string[]) => ok(setKeysGroup(ids, groupIds)))
  handle('keys:set-trashed', (_e, ids: string[], trashed: boolean) =>
    ok(setKeysTrashed(ids, trashed === true))
  )
  handle('keys:set-region', async (_e, id: string, region: string) =>
    ok(await updateKeyRegion(id, region))
  )
  handle('keys:delete', (_e, id: string) => ok(deleteKey(id)))
  handle('keys:select', async (_e, id: string) => ok(await selectKey(id)))
  handle('keys:models', async (_e, id: string) => ok(await listKeyModels(id)))
  handle('keys:model-details', async (_e, id: string) => ok(await listKeyModelDetails(id)))
  handle('keys:sync', async (_e, id: string) => ok(await syncKey(id)))
  // 批量刷新逐个调用：只回这一条记录，不回整张表（见 syncKeyEntry）
  handle('keys:sync-entry', async (_e, id: string) => ok(await syncKeyEntry(id)))

  handle('key-gateway:status', async () => ok(await getGatewayStatus()))
  handle('key-gateway:capability', async () => ok(await detectKiroCapability()))
  handle('key-gateway:stats', () => ok(getGatewayStats()))
  handle('key-gateway:stats-reset', (_e, keyId?: string) => {
    resetGatewayStats(keyId)
    return ok(getGatewayStats())
  })
  /** 某个 Key 的调用历史（按分钟聚合），用于画请求 / 成功率 / 积分曲线 */
  handle('key-gateway:history', (_e, keyId: string) => ok(getPoints(keyId)))
  handle('key-gateway:inspect-conflict', async () => ok(await inspectGatewayConflict()))
  handle('key-gateway:enable', async (_e, keyId?: string, force?: boolean) =>
    ok(await enableGateway(keyId, { force: !!force }))
  )
  handle('key-gateway:disable', async () => ok(await disableGateway()))
  handle('key-gateway:configure', async (_e, input: { ports?: { krs: number; cps: number } }) =>
    ok(await configureGateway(input))
  )

  // ============ 账号测活（真实对话）============

  handle('kiro:list-models', async (_e, input: Parameters<typeof listKiroModels>[0]) =>
    ok(await listKiroModels(input))
  )

  // 一个请求一个 AbortController，账号与 API Key 测活分别管理，避免 requestId 相同时相互取消。
  const accountChatAborters = new Map<string, AbortController>()
  const keyChatAborters = new Map<string, AbortController>()

  handle('kiro:chat-test', (event, requestId: string, input: ChatTestInput) =>
    runChatTest(accountChatAborters, event, requestId, 'kiro:chat-chunk', (callbacks, signal) =>
      streamKiroChat(input, callbacks, signal)
    )
  )

  handle('kiro:chat-cancel', (_e, requestId: string) => cancelChatTest(accountChatAborters, requestId))

  // API Key 在线对话测活：凭证只在主进程读取，不下发到渲染层。
  handle('keys:chat-test', async (event, requestId: string, input: ApiKeyChatTestInput) => {
    const data = loadKeys()
    const entry = data.keys.find((key) => key.id === input.keyId)
    if (!entry) return fail('未找到该 API Key')
    return runChatTest(
      keyChatAborters,
      event,
      requestId,
      'keys:chat-chunk',
      async (callbacks, signal) => {
        const result = await streamApiKeyChat(
          entry.key,
          entry.region,
          {
            modelId: input.modelId,
            message: input.message,
            additionalModelRequestFields: input.additionalModelRequestFields
          },
          callbacks,
          signal
        )
        // 真实对话是唯一能查出封禁/失效的途径，结论必须落库，否则卡片仍显示「正常」
        recordChatTestResult(entry.id, undefined)
        return result
      },
      (error, aborted) => {
        // 用户主动中止不构成测活结论，不能据此把 Key 标成异常
        if (!aborted) {
          recordChatTestResult(entry.id, errorMessage(error))
        }
      }
    )
  })

  handle('keys:chat-cancel', (_e, requestId: string) => cancelChatTest(keyChatAborters, requestId))

  // ============ 在线登录 ============
  handle('login:start-builder-id', async (_e, region?: string, privateMode?: boolean) =>
    ok(await startBuilderIdLogin(region || DEFAULT_REGION, privateMode))
  )

  handle('login:poll-builder-id', async () => ok(await pollBuilderIdLogin()))

  handle('login:start-social', async (_e, provider: 'Google' | 'Github', privateMode?: boolean) =>
    ok(await startSocialLogin(provider, privateMode))
  )

  handle('login:complete-social', async (_e, code: string, state: string) =>
    ok(await completeSocialLogin(code, state))
  )

  handle(
    'login:start-enterprise',
    async (_e, startUrl: string, region?: string, privateMode?: boolean) =>
      ok(await startEnterpriseLogin(startUrl, region || DEFAULT_REGION, privateMode))
  )

  handle('login:poll-enterprise', async () => ok(await pollEnterpriseLogin()))

  handle('login:cancel', () => {
    cancelLogin()
    return ok()
  })

  // ============ 文件导入导出 ============
  /** 保存对话框的类型筛选：与文件名扩展名一致的那一项排在最前 */
  function exportFilters(filename: string): { name: string; extensions: string[] }[] {
    const known = [
      { name: 'JSON', extensions: ['json'] },
      { name: '日志', extensions: ['log'] },
      { name: '文本', extensions: ['txt'] },
      { name: 'CSV', extensions: ['csv'] },
      { name: 'Excel 工作簿', extensions: ['xlsx'] }
    ]
    const ext = filename.split('.').pop()?.toLowerCase() ?? ''
    const matched = known.filter((f) => f.extensions.includes(ext))
    const rest = known.filter((f) => !f.extensions.includes(ext))
    return [...matched, ...rest, { name: '全部文件', extensions: ['*'] }]
  }

  /**
   * 落盘后一律在文件管理器里定位该文件。
   *
   * 导出的多是凭证类文件，用户下一步基本都要去拿它，省掉自己翻目录这一步。
   * 用 showItemInFolder 而不是 openPath：后者会直接用默认程序打开文件内容，
   * 凭证文件被自动弹开并不是我们想要的效果。
   */
  function revealExported(filePath: string): void {
    // 定位失败不该让导出本身算失败，文件已经写成功了
    try {
      shell.showItemInFolder(filePath)
    } catch {
      /* ignore */
    }
  }

  /**
   * 弹保存对话框 → 写文件 → 在文件管理器里定位，返回保存路径；用户取消返回 null。
   * 内容由 build 在用户选好位置之后才生成（zip / xlsx 组装有开销，取消时不必白做）。
   * 字符串按 utf-8 写，Buffer 原样写。
   */
  async function saveViaDialog(
    options: SaveDialogOptions,
    build: () => string | Buffer
  ): Promise<string | null> {
    const result = await dialog.showSaveDialog(getWindow()!, options)
    if (result.canceled || !result.filePath) return null
    const data = build()
    if (typeof data === 'string') await writeFile(result.filePath, data, 'utf-8')
    else await writeFile(result.filePath, data)
    revealExported(result.filePath)
    return result.filePath
  }

  handle('file:export', async (_e, content: string, filename: string) => {
    const saved = await saveViaDialog(
      {
        title: filename.endsWith('.log') ? '导出日志' : '导出账号数据',
        defaultPath: filename,
        // 匹配文件名扩展名的类型必须排在首位，否则 macOS 会按第一项再追加一次扩展名
        filters: exportFilters(filename)
      },
      () => content
    )
    if (!saved) return ok({ saved: false })
    return ok({ saved: true, path: saved })
  })

  // 打包导出：把多个文件塞进一个 zip 再落盘
  handle('file:export-zip', async (_e, bundle: ExportBundle, filename: string) => {
    const entries = bundle.files ?? []
    if (!entries.length) throw new Error('没有可打包的内容')

    const saved = await saveViaDialog(
      {
        title: '导出压缩包',
        defaultPath: filename,
        filters: [
          { name: '压缩包', extensions: ['zip'] },
          { name: '全部文件', extensions: ['*'] }
        ]
      },
      () => buildZip(entries)
    )
    if (!saved) return ok({ saved: false })
    return ok({ saved: true, path: saved, count: entries.length })
  })

  // xlsx 是二进制 zip，走不了上面的 utf-8 通道；渲染层只传结构化数据，落盘前在主进程组装
  handle('file:export-xlsx', async (_e, sheet: XlsxSheet, filename: string) => {
    const saved = await saveViaDialog(
      { title: '导出表格', defaultPath: filename, filters: exportFilters(filename) },
      () => buildXlsx(sheet)
    )
    if (!saved) return ok({ saved: false })
    return ok({ saved: true, path: saved })
  })

  // ============ 设置 ============
  handle('settings:get', () => {
    const settings = getSettings()
    applyRuntimeSettings(settings)
    return ok(settings)
  })

  handle('settings:save', (_e, patch: Partial<AppSettings>) => {
    const merged = setSettings(patch)
    applyRuntimeSettings(merged)
    // 托盘开关变化时动态启用 / 关闭托盘图标
    if (patch.trayEnabled !== undefined) setTrayEnabled(patch.trayEnabled)
    // 主动续期开关变化时立即生效：开启则按当前激活账号调度，关闭则清除
    if (patch.proactiveRenewalEnabled !== undefined) {
      if (patch.proactiveRenewalEnabled) scheduleForActiveAccount()
      else clearProactiveRenewal('disabled by user')
    }
    // 备份计划的开关或周期变了就重新排程；只改保留份数不用（下次备份时按新值清理）
    if (patch.backupEnabled !== undefined || patch.backupCycle !== undefined) onBackupSettingsChanged()
    return ok(merged)
  })

  // ============ 应用 ============
  handle('app:info', () =>
    ok({
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      platform: process.platform,
      storePath: getStorePath(),
      dataDir: app.getPath('userData'),
      backupDir: getBackupDir()
    })
  )

  // 检查更新：对比 GitHub 最新 Release 的版本号，只给结论不做下载
  handle('app:check-update', async () => ok(await checkForUpdate()))

  // ============ 应用内更新：下载、取消、安装（进度经 update:progress 推送） ============
  initUpdateInstaller((progress) => sendToRenderer(getWindow(), 'update:progress', progress))
  handle('app:update-progress', () => ok(getUpdateProgress()))
  handle('app:update-download', async (_e, version: string) =>
    ok(await downloadUpdate(String(version ?? '')))
  )
  handle('app:update-cancel', async () => ok(await cancelUpdate()))
  handle('app:update-install', async () => ok(await installUpdate()))

  // ============ 常用工具：Kiro Agent 权限 ============
  handle('tools:shell-approve-status', async () => ok(await getShellAutoApproveStatus()))
  handle('tools:shell-approve-enable', async () => ok(await enableShellAutoApprove()))
  handle('tools:shell-approve-disable', async () => ok(await disableShellAutoApprove()))

  /**
   * 在文件管理器里定位配置文件。
   * 渲染层只能传机制标识，路径一律由主进程自行解析，避免任意路径被打开。
   */
  handle('tools:shell-approve-reveal', async (_e, kind: ShellAutoApproveTarget['kind']) => {
    await revealOrOpenDir(shellApproveTargetPath(kind))
    return ok()
  })

  // ============ 常用工具：机器码 ============
  handle('tools:machine-id-status', async () => ok(await getMachineIdStatus()))
  handle('tools:machine-id-reset', async () => ok(await resetMachineId()))
  handle('tools:machine-id-restore', async () => ok(await restoreMachineId()))
  /** 同上：只接受字段名，路径由主进程解析 */
  handle('tools:machine-id-reveal', async (_e, field: MachineIdField) => {
    const target = machineIdLocationFile(field)
    if (!target) return fail(new Error('该项存放在注册表中，没有对应的文件'))
    await revealOrOpenDir(target)
    return ok()
  })

  /** 切号结果里的 Token 文件 / 客户端注册：只接受 SSO 缓存目录下的文件 */
  handle('accounts:reveal-sso-file', async (_e, target: string) => {
    const file = ssoCacheFile(target)
    if (!file) return fail(new Error('只能定位 Kiro SSO 缓存目录下的凭证文件'))
    await revealOrOpenDir(file)
    return ok()
  })

  // ============ 常用工具：网络检测 ============
  handle('tools:ip-info', async () => ok(await getIpInfo()))
  handle('tools:site-test', async (_e, id: SiteTestId) => ok(await testSite(id)))

  // 出站域名统计：去重域名列表 / 明细事件（可按域名过滤）/ 清空
  handle('tools:outbound-domains', () => ok(listOutboundDomains()))
  handle('tools:outbound-events', (_e, host?: string) =>
    ok(listOutboundEvents(typeof host === 'string' && host ? host : undefined))
  )
  handle('tools:outbound-clear', () => {
    clearOutboundDomains()
    return ok()
  })

  // ============ 本地反代 ============
  handle('proxy:state', () =>
    ok({
      config: getProxyConfig(),
      status: proxyStatus(),
      logs: proxyLogs(),
      usage: proxyUsage(),
      models: proxyModels()
    })
  )
  handle('proxy:save-config', async (_e, patch: Partial<ProxyConfig>) => {
    const merged = saveProxyConfig(patch)
    // 端口 / 监听范围变了要重启才生效，applyProxyConfig 自己判断
    const status = await applyProxyConfig(merged)
    return ok({ config: merged, status })
  })
  handle('proxy:start', async () => ok(await startProxy()))
  handle('proxy:stop', () => ok(stopProxy()))
  handle('proxy:clear-logs', () => {
    clearProxyLogs()
    return ok()
  })
  handle('proxy:reset-stats', () => {
    resetProxyStats()
    clearProxyUsage()
    return ok(proxyStatus())
  })

  /** API 端点弹窗的模拟请求：由主进程对本机反代发真实请求 */
  handle(
    'proxy:try-endpoint',
    async (_e, input: { method: 'GET' | 'POST'; path: string; body?: string }) =>
      ok(await tryProxyEndpoint(input))
  )

  // ---- 多 API Key ----
  handle('proxy:keys', () => ok(listProxyKeys()))
  handle('proxy:key-create', (_e, input: { name?: string; creditLimit?: number }) =>
    ok(createProxyKey(input ?? {}))
  )
  handle(
    'proxy:key-update',
    (_e, id: string, patch: { name?: string; creditLimit?: number; enabled?: boolean }) => {
      updateProxyKey(id, patch ?? {})
      return ok(listProxyKeys())
    }
  )
  handle('proxy:key-delete', (_e, id: string) => {
    deleteProxyKey(id)
    return ok(listProxyKeys())
  })
  /** 设为默认：会改 proxyConfig.apiKey，要同步给正在运行的反代，并把新配置回给界面 */
  handle('proxy:key-set-default', async (_e, id: string) => {
    setDefaultProxyKey(id)
    const config = getProxyConfig()
    const status = await applyProxyConfig(config)
    return ok({ keys: listProxyKeys(), config, status })
  })
  handle('proxy:key-usage', (_e, id: string) => ok(proxyKeyUsage(id)))
  handle('proxy:key-reset-usage', (_e, id: string) => {
    resetProxyKeyUsage(id)
    return ok(listProxyKeys())
  })
  /**
   * 重新生成默认 Key。
   * 放主进程生成：随机源用 node 的 crypto，前缀规则也只在 proxyKeys 一处。
   * 旧 Key 的用量挂在固定的 default id 上，换 Key 不清统计。
   */
  handle('proxy:regenerate-default-key', async () => {
    const merged = saveProxyConfig({ apiKey: generateProxyKey() })
    const status = await applyProxyConfig(merged)
    return ok({ config: merged, status })
  })

  /** 写入 / 还原桌面 agent 配置；反代地址、Key、模型列表一律由主进程按当前配置算 */
  const clientInfo = (): {
    baseUrl: string
    apiKey: string
    model: string
    effort: string
    models: KiroModelInfo[]
  } => {
    const cfg = getProxyConfig()
    return {
      baseUrl: `http://127.0.0.1:${cfg.port}`,
      apiKey: cfg.apiKey,
      model: cfg.defaultModel,
      effort: cfg.defaultEffort,
      // 还没拉过模型时用兜底表，至少保证写得进去
      models: proxyModels()?.models ?? FALLBACK_MODEL_IDS.map((modelId) => ({ modelId }))
    }
  }

  /** 用当前选中的账号重新拉模型列表，并同步 Codex 目录文件 */
  handle('proxy:refresh-models', async () => {
    const cache = await refreshProxyModels()
    const cfg = getProxyConfig()
    await syncCodexCatalogFile(cache.models, { model: cfg.defaultModel, effort: cfg.defaultEffort })
    return ok(cache)
  })
  handle('proxy:client-states', async (_e, fresh?: boolean) => {
    // 用户刚装完点「重新检测」：Windows 的注册表查询有 30 秒缓存，不清掉会还是旧结果
    if (fresh) resetInstallCache()
    return ok(await proxyClientStates(clientInfo()))
  })
  /**
   * 写入 / 还原的过程逐行推给界面，同时记进系统日志：
   * 弹窗关掉后进度就没了，用户反馈问题时只能靠系统日志里的这份留底。
   * 失败也单独记一条 error，handle 只会把异常转成返回值，不会自己记日志。
   */
  const clientAction = async (
    e: IpcMainInvokeEvent,
    target: ProxyClientTarget,
    action: 'apply' | 'restore'
  ): Promise<IpcResult<unknown>> => {
    const verb = action === 'apply' ? '写入' : '还原'
    const progress = (line: string): void => {
      log('info', `[Proxy] ${target} ${verb}：${line}`)
      if (!e.sender.isDestroyed()) e.sender.send('proxy:client-progress', { target, line })
    }
    try {
      const run = action === 'apply' ? applyProxyClient : restoreProxyClient
      return ok(await run(target, clientInfo(), progress))
    } catch (err) {
      log('error', `[Proxy] ${target} 配置${verb}失败：${errorMessage(err)}`)
      throw err
    }
  }
  // Cursor 首次写入要先装 CCursor，还原要卸补丁，过程都较慢
  handle('proxy:client-apply', (e, target: ProxyClientTarget) => clientAction(e, target, 'apply'))
  handle('proxy:client-restore', (e, target: ProxyClientTarget) => clientAction(e, target, 'restore'))
  /** 代为打开 / 重启客户端：图形界面的退出再拉起，命令行的开一个新终端 */
  handle('proxy:client-open', async (_e, target: ProxyClientTarget) => {
    await openProxyClient(target)
    return ok()
  })
  /**
   * 手动指定客户端安装位置：弹系统选择框、校验、存下，返回刷新后的状态。
   * 对话框在主进程里开，渲染层传不进任意路径，选错的位置也不会被存下。
   * 用户点了取消返回 null，界面什么都不提示。
   */
  handle('proxy:client-pick-path', async (_e, target: ProxyClientTarget) => {
    const result = await dialog.showOpenDialog(getWindow()!, pickDialogOptions(target))
    if (result.canceled || !result.filePaths[0]) return ok(null)
    await saveCustomPath(target, result.filePaths[0])
    return ok(await proxyClientStates(clientInfo()))
  })
  /** 清掉手动指定，回到自动检测 */
  handle('proxy:client-clear-path', async (_e, target: ProxyClientTarget) => {
    clearCustomPath(target)
    return ok(await proxyClientStates(clientInfo()))
  })
  /** 在文件管理器里定位客户端配置；只接受目标与下标，路径由主进程解析 */
  handle('proxy:client-reveal', async (_e, target: ProxyClientTarget, index: number) => {
    // 与界面展示的列表同一份，下标才对得上
    const file = displayFiles(target)[index]
    if (!file) return fail(new Error('未知的配置文件'))
    await revealOrOpenDir(file)
    return ok()
  })

  handle('app:open-external', async (_e, url: string, privateMode?: boolean) => {
    // 只放行 http(s)，避免被诱导打开本地程序或自定义协议
    if (!isHttpUrl(url)) return fail(new Error('仅支持 http/https 链接'))
    return ok(await openUrl(url, privateMode))
  })

  handle('tray:sync', (_e, data: TraySnapshot) => {
    setTraySnapshot(data)
    return ok()
  })

  /*
   * 剪贴板写入只能在主进程做：Electron 44 起 clipboard 模块不再暴露给渲染进程。
   * 写入本身是异步的（44 起 writeText 返回 Promise），要 await 后再回结果。
   */
  handle('clipboard:write', async (_e, text: string) => {
    await clipboard.writeText(typeof text === 'string' ? text : String(text ?? ''))
    return ok()
  })
  // 读剪贴板同理只能在主进程做（批量查询的「粘贴」按钮）
  handle('clipboard:read', async () => ok(await clipboard.readText()))

  handle('app:show-path', (_e, target: 'store' | 'backup' | 'logs') => {
    const paths = { store: app.getPath('userData'), backup: ensureBackupDir(), logs: getLogDir() }
    shell.openPath(paths[target] ?? paths.store)
    return ok()
  })

  // ============ 数据管理：整库导出 / 导入 / 清除 ============

  handle('backup:status', async () => ok(await backupStatus()))
  handle('backup:run', async () => ok(await runBackupNow()))

  /**
   * 导入、清除之后重启应用：各模块的内存缓存、定时器、已启动的网关与反代都还是旧数据，
   * 逐个通知它们重载容易漏，重启最可靠。
   *
   * 不走正常退出流程（will-quit 里会把内存里的旧用量、旧日志刷回磁盘，盖掉刚写入的数据），
   * 所以这里先手动做完退出时必须做的事：还原 Kiro IDE 端点、停反代、交还 kiro:// 协议，
   * 然后由调用方写数据，最后 app.exit 立即退出、不再给任何定时器运行的机会。
   */
  function stopServicesForRelaunch(): void {
    // 先停备份计划：导入 / 清除写数据的中途要是正好到点，会把半新半旧的数据打成一份备份
    stopBackupScheduler()
    cancelLogin()
    shutdownLoginServers()
    unregisterProtocol()
    clearProactiveRenewal('data reset')
    shutdownKeyServiceSync()
    shutdownProxySync()
  }

  /*
   * 开发模式不能自己重启：界面跑在 electron-vite 的 dev server（localhost:5173）上，
   * 旧进程一退出它就跟着停了，relaunch 出来的新进程只能加载到一片白屏。
   * 所以开发时只退出，提示重新 npm run dev；打包后界面是本地文件，照常重启。
   */
  function relaunchNow(): void {
    if (!app.isPackaged) {
      dialog.showMessageBoxSync({
        type: 'info',
        title: 'Kiro Manager Lite',
        message: '数据已处理完成',
        detail: '开发模式下无法自动重启（dev server 会随应用一起退出），请重新运行 npm run dev。'
      })
      flushStore()
      app.exit(0)
      return
    }
    // app.exit 不走 will-quit：导入写进主库的数据要在这里立即落盘
    flushStore()
    app.relaunch()
    app.exit(0)
  }

  /** 导出数据为 .json，保存后在文件管理器里定位它 */
  handle('data:export', async () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
    const result = await dialog.showSaveDialog(getWindow()!, {
      title: '导出数据',
      defaultPath: join(app.getPath('downloads'), `kiro-manager-lite-${stamp}.json`),
      filters: [{ name: 'Kiro Manager Lite 数据', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return ok({ saved: false })
    // Windows 上用户改名时可能把后缀删了，补回来，否则导入时选不到
    const file = extname(result.filePath).toLowerCase() === '.json' ? result.filePath : `${result.filePath}.json`
    await writeFile(file, buildBackup(), 'utf8')
    revealExported(file)
    log('info', `[Backup] 已导出数据：${file}`)
    return ok({ saved: true, path: file })
  })

  /**
   * 选一份导出的 .json 并解析，返回摘要给界面确认；真正导入要再调 data:import-apply。
   * 解析结果暂存在主进程，渲染层传不进任意内容。
   */
  let pendingImport: ReturnType<typeof parseBackup> | null = null
  handle('data:import-pick', async () => {
    const result = await dialog.showOpenDialog(getWindow()!, {
      title: '导入数据',
      properties: ['openFile'],
      filters: [{ name: 'Kiro Manager Lite 数据', extensions: ['json'] }]
    })
    const file = result.filePaths[0]
    if (result.canceled || !file) return ok(null)
    // 对话框的过滤在部分平台可以被「所有文件」绕过，这里再卡一次后缀
    if (extname(file).toLowerCase() !== '.json') return fail(new Error('只支持导入 .json 数据文件'))
    pendingImport = parseBackup(await readFile(file, 'utf8'))
    return ok({ file, ...summarizeBackup(pendingImport) })
  })

  /** 把暂存文件里带了的部分写进本机（没带的保持现状），然后重启 */
  handle('data:import-apply', () => {
    if (!pendingImport) return fail(new Error('请先选择要导入的备份文件'))
    const file = pendingImport
    pendingImport = null
    log('info', '[Backup] 导入数据，应用将重启')
    stopServicesForRelaunch()
    applyBackup(file)
    relaunchNow()
    return ok()
  })

  /**
   * 清除全部数据，回到刚安装时的状态，然后重启。
   *
   * 先把本应用改过的外部配置还原：本地备份一删，就再也找不到改写前的原样了——
   * Kiro IDE 会一直指向已经不存在的本地网关，权限规则和桌面 agent 的配置也会残留。
   * 外部还原失败不中断清除（文件被用户删了、应用卸载了），只记日志。
   */
  /** 机器码被重置过：有原始备份、且当前值和它对不上 */
  async function machineIdChanged(): Promise<boolean> {
    try {
      const status = await getMachineIdStatus()
      return !!status.backup && !status.matchesBackup
    } catch {
      return false
    }
  }

  handle('data:reset', async () => {
    log('info', '[Backup] 清除全部数据，应用将重启')
    /*
     * 机器码最先还原：它要关掉再拉起 Kiro IDE；放在后面的话，IDE 重新起来时
     * 端点、权限配置还没还原完，会读到半新半旧的状态。
     * 原始机器码备份在主库里，下面一清就没了，这是唯一的还原机会。
     */
    if (await machineIdChanged()) {
      await restoreMachineId()
        .then((r) => r.warnings.forEach((w) => log('warn', `[Backup] 还原机器码：${w}`)))
        .catch((e) => log('warn', `[Backup] 还原机器码失败：${errorMessage(e)}`))
    }
    if (getKeyData().enabled) {
      await disableGateway().catch((e) => log('warn', `[Backup] 还原 Kiro IDE 端点失败：${errorMessage(e)}`))
    }
    if (getShellApproveBackup()) {
      await disableShellAutoApprove().catch((e) => log('warn', `[Backup] 还原 Shell 自动同意失败：${errorMessage(e)}`))
    }
    for (const target of proxyClientBackupTargets()) {
      await restoreProxyClient(target as ProxyClientTarget, clientInfo()).catch((e) =>
        log('warn', `[Backup] 还原 ${target} 配置失败：${errorMessage(e)}`)
      )
    }
    // 写进终端启动文件 / 用户环境变量的 KIRO_API_KEY 也拿掉，否则清完数据 Key 还留在系统里
    if (kiroCliEnvWritten() || process.platform !== 'win32') {
      await removeKiroCliEnv().catch((e) => log('warn', `[Backup] 移除 KIRO_API_KEY 失败：${errorMessage(e)}`))
    }
    await clearLogs()
    await clearRendererStorage().catch(() => undefined)
    stopServicesForRelaunch()
    wipeLocalData()
    clearBackupState()
    relaunchNow()
    return ok()
  })

  // ============ Kiro CLI 环境变量 ============
  handle('kiroCli:env-status', async () => ok(await kiroCliEnvStatus()))
  handle('kiroCli:env-write', async (_e, key: string) => ok(await writeKiroCliEnv(String(key ?? ''))))
  handle('kiroCli:env-remove', async () => ok(await removeKiroCliEnv()))

  // ============ 系统日志 ============
  handle('log:query', (_e, query: LogQuery) => ok(queryLogs(query)))

  handle('log:clear', async () => {
    await clearLogs()
    return ok()
  })

  /** 导出当前筛选结果的纯文本，由渲染层再决定存文件还是复制 */
  handle('log:export', (_e, query: LogQuery) => ok({ content: exportLogs(query) }))

  // 渲染进程确认退出后真正退出。before-quit 会先置位退出标记，
  // 所以窗口 close 监听里的「最小化到托盘」不会把这次退出拦下来
  handle('app:quit', () => {
    app.quit()
    return ok()
  })
}
