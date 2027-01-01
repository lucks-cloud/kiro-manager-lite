import { signOut } from './lookupIpc'
import { restartKiroIde } from './kiroProcess'
import { restartKiroCrew } from './kiroCrewProcess'
import { kiroCliEnvStatus, kiroCliEnvWritten, removeKiroCliEnv, writeKiroCliEnv } from './kiroCliEnv'
import { app, dialog, session, type BrowserWindow } from 'electron'
import { readFile, writeFile } from 'fs/promises'
import { extname, join } from 'path'
import type { Account, AccountGroup, AppSettings, ProxyClientTarget, RelayProviderInput } from '../shared/types'
import { activeCloudMode, type CloudConfirmation, type CustomCloudChange } from '../shared/cloud'
import type { AccountSave } from '../shared/rowChanges'
import { isTrashed } from '../shared/itemGroups'
import { forgetSwitchedAccounts } from './accountService'
import { pruneUsageHistory } from './usageHistory'
import { fail, handle, ok } from './ipcCore'
import { cancelLogin, pollBuilderIdLogin, pollEnterpriseLogin, startBuilderIdLogin, startEnterpriseLogin } from './onlineLogin'
import { DEFAULT_REGION } from '../shared/regions'
import { withClientWrite } from './clientWrite'
import { deleteRelayProvider, reorderRelayProviders, saveRelayProvider, setCurrentRelayProvider } from './relayProviders'
import {
  disableRelayServer, ensureRelayServer, clearRelayRequestLogs, relayLogsResult, relayServerStatus, setRelayServerPort, startRelayServer
} from './relayServer'
import { registerLocationIpc } from './locationIpc'
import { applyRuntimeSettings, forgetIdeSession, readProxyClientStates, refreshProxyCatalog, revealExported, writeClientConfiguration, type StandaloneServices } from './ipc'
import { disableShellAutoApprove, getShellAutoApproveStatus } from './kiroPermissions'
import { detectKiroTools } from './kiroToolsInstall'
import { logoutKiroCrew, prepareCrewLogin, readKiroCrewActive, syncKiroCrew } from './kiroCrewAuth'
import { clearCustomPath, pickDialogOptions, resetInstallCache, saveCustomPath } from './proxyClientInstall'
import {
  changeCustomCloud, confirmCloud, deleteAccountData, flushStore, getBackupDir, getProxyConfig, getRelayServerConfig, getRelayState, getSettings, getStorePath,
  proxyExtraKeyCount, saveAccountAppend, saveAccountFields, saveProxyConfig, setAccountData, setSettings, viewAccountData
} from './store'
import {
  applyProxyConfig, clearProxyLogs, clearProxyUsage, proxyLogs, proxyModels,
  proxyStatus, resetProxyStats, startProxy, stopProxy, tryProxyEndpoint
} from './proxyServer'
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
import { accountUsage as proxyUsage } from './proxyUsageStore'
import { proxyUsagePage } from '../shared/proxyUsagePage'
import type { ProxyActivityRequest, ProxyConfig, ProxyUsageRequest } from '../shared/types'
import { initialAccounts, initialKeys } from '../shared/overview'
import {
  addKey, configureGateway, deleteKeys, disableGateway, editKeyFields, getGatewayStatus,
  importKeys, inspectGatewayConflict, listKeyModelDetails, listKeyModels, loadKeys, selectKey, updateKeyRegion
} from './keyService'
import { createSubscriptionCheckout, getSubscriptionEntry, listSubscriptionPlans } from './kiroSubscription'
import { listKiroModelsWithProfile } from './kiroChat'
import { withAccountSession, withNewCredentials } from './directRenewal'
import { detectKiroCapability } from './kiroCapability'
import { isHttpUrl, openUrl } from './browser'
import { cloudModeOf, setCloudConfig, testCloud } from './net'
import { clearProactiveRenewal, scheduleForActiveAccount } from './proactiveRenewal'
import { backupStatus, clearBackupState, onBackupSettingsChanged, runBackupNow, stopBackupScheduler } from './backupScheduler'
import { applyBackup, buildBackup, parseBackup, summarizeBackup, wipeLocalData } from './dataBackup'
import { systemLanguage, t } from './i18n'
import { clearLogs, log } from './logger'

/** 渲染层自己的小状态（定时任务上次执行时间、更新检查缓存等）也一并清掉 */
async function clearRendererStorage(): Promise<void> {
  await session.defaultSession.clearStorageData({ storages: ['localstorage'] })
}

export function registerProfileIpc(
  getWindow: () => BrowserWindow | null,
  desktop?: { setTrayEnabled(enabled: boolean): void; applyPortalSettings(settings: AppSettings): Promise<void> }
): StandaloneServices {
  registerLocationIpc()
  handle('kiro:logout', () => signOut('ide', forgetIdeSession))
  handle('kiro:cli-logout', () => signOut('cli', forgetIdeSession))
  const crewAccounts = () => viewAccountData().accounts
  handle('kiro:crew-active', async () => ok(await readKiroCrewActive(crewAccounts)))
  handle('kiro:crew-logout', async (_e, id: string, session: string) => ok(await logoutKiroCrew(crewAccounts, id, session)))
  handle('kiro:crew-sync', async (_e, id: string) =>
    ok(await syncKiroCrew(() => crewAccounts().find(a => a.id === id && !a.trashedAt)))
  )
  handle('kiro:restart-ide', async () => ok(await restartKiroIde()))
  handle('kiro:restart-crew', async () => ok(await restartKiroCrew()))
  handle('proxy:client-open', async (_e, target: ProxyClientTarget) => {
    const { openProxyClient } = await import('./proxyClients')
    await openProxyClient(target)
    return ok()
  })

  // 在线登录
  handle('login:start-builder-id', async (_e, region?: string, privateMode?: boolean) =>
    ok(await startBuilderIdLogin(region || DEFAULT_REGION, privateMode))
  )

  handle('login:poll-builder-id', async () => ok(await pollBuilderIdLogin()))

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

  // Kiro CLI 环境变量
  handle('kiroCli:env-status', async () => ok(await kiroCliEnvStatus()))
  handle('kiroCli:env-write', async (_e, key: string) => ok(await writeKiroCliEnv(String(key ?? ''))))
  handle('kiroCli:env-remove', async () => ok(await removeKiroCliEnv()))

  /** 登录前检测 kiro-cli / Kiro Crew 是否已安装；fresh 为 true 时不用缓存。 */
  handle('kiro:tools-install', async (_e, fresh?: boolean, mode?: unknown) => {
    const target = mode === 'cli' || mode === 'crew' || mode === 'all' ? mode : undefined
    const tools = await detectKiroTools(fresh === true, target)
    if (target === 'all' && tools.kiroCli.dbExists && tools.crew.installed) void prepareCrewLogin().catch(() => {})
    return ok(tools)
  })

  handle('tools:shell-approve-status', async () => ok(await getShellAutoApproveStatus()))
  handle('tools:shell-approve-disable', async () => ok(await disableShellAutoApprove()))

  handle('proxy:client-apply', (e, target: ProxyClientTarget) => writeClientConfiguration(e.sender, target, 'apply'))
  handle('proxy:client-restore', (e, target: ProxyClientTarget) => writeClientConfiguration(e.sender, target, 'restore'))
  handle('relay:client-apply', (e, target: ProxyClientTarget) => writeClientConfiguration(e.sender, target, 'relayApply'))

  handle('proxy:client-states', async (_e, fresh?: boolean) => {
    // 用户刚装完点「重新检测」：Windows 的注册表查询有 30 秒缓存，不清掉会还是旧结果
    if (fresh) resetInstallCache()
    return ok(await readProxyClientStates())
  })

  /** 只接受系统对话框返回的安装位置，取消时不改路径。 */
  handle('proxy:client-pick-path', async (_e, target: ProxyClientTarget) => {
    const result = await dialog.showOpenDialog(getWindow()!, pickDialogOptions(target))
    if (result.canceled || !result.filePaths[0]) return ok(null)
    await saveCustomPath(target, result.filePaths[0])
    return ok(await readProxyClientStates())
  })
  handle('proxy:client-clear-path', async (_e, target: ProxyClientTarget) => {
    clearCustomPath(target)
    return ok(await readProxyClientStates())
  })

  /** API 端点弹窗的模拟请求：由主进程对本机反代发真实请求 */
  handle(
    'proxy:try-endpoint',
    async (_e, input: { method: 'GET' | 'POST'; path: string; body?: string }) =>
      ok(await tryProxyEndpoint(input))
  )

  handle('proxy:refresh-models', async () => ok(await refreshProxyCatalog()))
  handle('proxy:start', async () => ok(await startProxy()))
  handle('proxy:stop', () => ok(stopProxy()))
  handle('proxy:state', (_e, request?: boolean | ProxyActivityRequest) => {
    const activity = (includeUsage: boolean) => ({
      status: proxyStatus(),
      logs: proxyLogs(),
      usage: includeUsage ? proxyUsage() : []
    })
    if (typeof request === 'object' && request?.activity === true) {
      return ok(activity(request.includeUsage !== false))
    }
    return ok({
      config: getProxyConfig(),
      ...activity(request !== false),
      extraKeyCount: proxyExtraKeyCount(),
      models: proxyModels()
    })
  })
  handle('proxy:save-config', async (_e, patch: Partial<ProxyConfig>) => {
    const merged = saveProxyConfig(patch)
    // 端口 / 监听范围变了要重启才生效，applyProxyConfig 自己判断
    const status = await applyProxyConfig(merged)
    return ok({ config: merged, status })
  })
  handle('proxy:clear-logs', () => {
    clearProxyLogs()
    return ok()
  })
  handle('proxy:reset-stats', () => {
    resetProxyStats()
    clearProxyUsage()
    return ok(proxyStatus())
  })

  handle('proxy:usage', () => ok(proxyUsage()))
  handle('proxy:keys', () => ok(listProxyKeys()))
  handle('proxy:key-usage', (_e, request: string | ProxyUsageRequest) => {
    if (typeof request === 'string') return ok(proxyKeyUsage(request))
    return ok(proxyUsagePage(proxyKeyUsage(request.id), request))
  })

  // 多 API Key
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

  handle('log:clear', async () => {
    await clearLogs()
    return ok()
  })
  handle('accounts:save', async (_e, data: AccountSave) => {
    // 回收站里的账号也可能被 IDE 重新登录。恢复时重新安排专用续期，普通字段更新不重置定时器。
    const checkTrash = 'accounts' in data || (data.kind === 'accountFields' &&
      data.rows.some(row => Object.hasOwn(row.set, 'trashedAt') || row.remove.includes('trashedAt')))
    const before = checkTrash ? viewAccountData() : undefined
    if ('accounts' in data) {
      if (!Array.isArray(data.accounts)) throw Error('Invalid account table')
      await setAccountData(data)
      pruneUsageHistory(data.accounts.map((a) => a.id))
    } else if (data.kind === 'accountAppend') {
      pruneUsageHistory(saveAccountAppend(data))
    } else {
      // 只改字段时成员没有变化，无需重新遍历历史记录。
      await saveAccountFields(data)
    }
    if (before) {
      const { activeAccountId, accounts } = viewAccountData()
      if (activeAccountId) {
        const prev = before.accounts.find(row => row.id === activeAccountId)
        const next = accounts.find(row => row.id === activeAccountId)
        if (prev && next && isTrashed(prev) !== isTrashed(next) && !getSettings().autoRefreshTrashedAccountKey) {
          scheduleForActiveAccount()
        }
      }
    }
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

  handle('keys:add', (_e, key: string, note?: string, region?: string, mode?: string) =>
    ok(addKey(key, note, region, mode))
  )
  handle('keys:import', (_e, text: string, region?: string, mode?: string) => ok(importKeys(text, region, mode)))
  handle('keys:delete', (_e, ids: string | string[], mode?: string) => ok(deleteKeys(ids, mode)))
  handle('keys:set-region', async (_e, id: string, region: string, mode?: string) =>
    ok(await updateKeyRegion(id, region, mode))
  )
  handle('keys:select', async (_e, id: string, mode?: string) => ok(await selectKey(id, mode)))
  handle('keys:models', async (_e, id: string, useRecent?: boolean) => ok(await listKeyModels(id, useRecent === true)))
  handle('keys:model-details', async (_e, id: string) => ok(await listKeyModelDetails(id)))
  handle('key-gateway:inspect-conflict', async () => ok(await inspectGatewayConflict()))
  handle('key-gateway:disable', async () => ok(await disableGateway()))
  handle('key-gateway:status', async () => ok(await getGatewayStatus()))
  handle('key-gateway:configure', async (_e, input: { ports?: { krs: number; cps: number } }, mode?: string) =>
    ok(await configureGateway(input, mode))
  )
  handle('accounts:load', (_e, mode?: string) => {
    const data = viewAccountData()
    return ok(mode === 'overview' ? initialAccounts(data) : data)
  })
  handle('keys:load', (_e, mode?: string) => {
    const data = loadKeys(mode !== 'rows')
    return ok(mode === 'overview' ? initialKeys(data) : data)
  })
  handle('keys:update', async (_e, id: string, note: string, mode?: string) =>
    ok(await editKeyFields({ kind: 'update', id, note }, mode))
  )
  handle('keys:set-note', async (_e, ids: string[], note: string, mode?: string) =>
    ok(await editKeyFields({ kind: 'note', ids, note }, mode))
  )
  handle('keys:set-groups', async (_e, groups: AccountGroup[], mode?: string) =>
    ok(await editKeyFields({ kind: 'groups', groups }, mode))
  )
  handle('keys:set-group', async (_e, ids: string[], groupIds: string[], mode?: string) =>
    ok(await editKeyFields({ kind: 'group', ids, groupIds }, mode))
  )
  handle('keys:set-trashed', async (_e, ids: string[], trashed: boolean, mode?: string) =>
    ok(await editKeyFields({ kind: 'trash', ids, trashed: trashed === true }, mode))
  )
  handle('kiro:list-models', async (_e, request: Parameters<typeof listKiroModelsWithProfile>[0] & {
    accountId?: string
    refresh?: Pick<Account['credentials'], 'refreshToken' | 'clientId' | 'clientSecret' | 'provider'>
  }) => {
    const { accountId, refresh, ...input } = request
    const query = () => listKiroModelsWithProfile(input)
    if (accountId) {
      // 已保存的账号：刷新凭据在主进程按 id 读取，服务端刷新后的新令牌由落盘处理写回。
      const { models, profileArn } = await withAccountSession(viewAccountData().accounts.find(a => a.id === accountId), query)
      return { ...ok(models), profileArn }
    }
    // 刚验证的新凭据（可能尚未入库）：同样附带刷新凭据；服务端刷新后的新令牌随结果返回，由渲染层写回。
    const credentials = refresh?.refreshToken
      ? {
          ...refresh, accessToken: input.accessToken, region: input.region,
          authMethod: input.authMethod as Account['credentials']['authMethod'], expiresAt: 0
        }
      : undefined
    const { result, error, renewal } = await withNewCredentials(credentials, query)
    if (!result) return { ...fail(error), renewal }
    return { ...ok(result.models), profileArn: result.profileArn, renewal }
  })

  // 订阅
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

  /** 请求日志：转发服务每转发一个请求记一条，之后的变化通过 relay:log 事件实时推送 */
  handle('relay:logs', async () => ok(await relayLogsResult()))
  handle('relay:clear-logs', async () => {
    await clearRelayRequestLogs()
    return ok()
  })
  handle('relay:server-status', async () => ok(await relayServerStatus()))
  /** 还原客户端以后才允许停服和取消选择。 */
  handle('relay:close', () => withClientWrite(async () => {
    const { restoreRelayClients } = await import('./proxyClients')
    const result = await restoreRelayClients()
    if (!result.failures.length) {
      await disableRelayServer()
      setCurrentRelayProvider(null)
    }
    flushStore()
    return ok(result)
  }))
  /** 手动重试启动（端口被占用、换了端口后） */
  handle('relay:server-start', () => withClientWrite(async () => ok(await startRelayServer())))
  /**
   * 改本机转发服务的端口并重启。已接入的客户端里写着旧端口，需要用户重新写入（与本地反代改端口一样），
   * 界面在确认前提示。不能和本地反代用同一个端口。
   */
  handle('relay:set-port', async (_e, port: number) => {
    const value = Number(port)
    if (!Number.isInteger(value) || value < 1024 || value > 65535) throw new Error(t('relay.portInvalid'))
    if (value === getProxyConfig().port) throw new Error(t('relay.portSameAsProxy', { port: value }))
    return withClientWrite(async () => ok(await setRelayServerPort(value)))
  })
  handle('relay:state', () => ok(getRelayState()))
  handle('relay:save', (_e, input: RelayProviderInput) => {
    const state = saveRelayProvider(input)
    // 第一次添加供应商时把本机转发服务起来；起不来（端口被占用）由状态栏提示，不影响保存
    if (!getRelayServerConfig().disabled) void ensureRelayServer().catch(() => undefined)
    return ok(state)
  })
  handle('relay:reorder', (_e, ids: string[]) => ok(reorderRelayProviders(ids)))
  handle('relay:delete', (_e, id: string) => ok(deleteRelayProvider(String(id ?? ''))))
  handle('relay:set-current', (_e, id: string | null) =>
    ok(setCurrentRelayProvider(typeof id === 'string' && id ? id : null))
  )
  handle('settings:get', () => ok(getSettings()))
  handle('key-gateway:capability', async () => ok(await detectKiroCapability()))

  handle('settings:test-cloud', async (_e, url: string) => ok(await testCloud(url)))

  handle('settings:confirm-cloud', async (_e, choice: CloudConfirmation) => {
    const settings = await confirmCloud(choice, testCloud)
    setCloudConfig(settings.cloudEnabled, settings.cloudUrl, activeCloudMode(settings.cloudUrl, settings.cloudCustomModes))
    return ok(settings)
  })

  handle('settings:change-custom-cloud', async (_e, change: CustomCloudChange) => {
    const settings = await changeCustomCloud(change, testCloud, cloudModeOf)
    setCloudConfig(settings.cloudEnabled, settings.cloudUrl, activeCloudMode(settings.cloudUrl, settings.cloudCustomModes))
    return ok(settings)
  })

  handle('settings:save', async (_e, patch: Partial<AppSettings>) => {
    const merged = await setSettings(patch)
    applyRuntimeSettings(merged)
    await desktop?.applyPortalSettings(merged)
    // 托盘开关变化时动态启用 / 关闭托盘图标
    if (patch.trayEnabled !== undefined) desktop?.setTrayEnabled(patch.trayEnabled)
    // 主动续期开关变化时立即生效：开启则按当前激活账号调度，关闭则清除
    if (patch.proactiveRenewalEnabled !== undefined) {
      if (patch.proactiveRenewalEnabled) scheduleForActiveAccount()
      else clearProactiveRenewal('disabled by user')
    } else if (patch.autoRefreshTrashedAccountKey !== undefined && merged.proactiveRenewalEnabled) {
      // 只在当前 IDE 账号受回收站策略影响时重排，避免打断正常账号的续期。
      const { activeAccountId, accounts } = viewAccountData()
      if (activeAccountId && accounts.some(row => row.id === activeAccountId && isTrashed(row))) {
        scheduleForActiveAccount()
      }
    }
    // 备份计划的开关或周期变了就重新排程；只改保留份数不用（下次备份时按新值清理）
    if (patch.backupEnabled !== undefined || patch.backupCycle !== undefined) {
      onBackupSettingsChanged()
    }
    return ok(merged)
  })

  handle('app:info', () =>
    ok({
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      platform: process.platform,
      storePath: getStorePath(),
      dataDir: app.getPath('userData'),
      backupDir: getBackupDir(),
      systemLanguage: systemLanguage()
    })
  )

  handle('app:open-external', async (_e, url: string, privateMode?: boolean) => {
    // 只放行 http(s)，避免被诱导打开本地程序或自定义协议
    if (!isHttpUrl(url)) throw new Error(t('service.httpOnly'))
    return ok(await openUrl(url, privateMode))
  })

  handle('backup:status', async () => ok(await backupStatus()))
  handle('backup:run', async () => ok(await runBackupNow()))

  /** 导出数据为 .json，保存后在文件管理器里定位它 */
  handle('data:export', async () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
    const result = await dialog.showSaveDialog(getWindow()!, {
      title: t('service.exportDataTitle'),
      defaultPath: join(app.getPath('downloads'), `kiro-manager-lite-${stamp}.json`),
      filters: [{ name: t('service.filterAppData'), extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return ok({ saved: false })
    // Windows 上用户改名时可能把后缀删了，补回来，否则导入时选不到
    const file = extname(result.filePath).toLowerCase() === '.json' ? result.filePath : `${result.filePath}.json`
    await writeFile(file, await buildBackup(), 'utf8')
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
      title: t('service.importDataTitle'),
      properties: ['openFile'],
      filters: [{ name: t('service.filterAppData'), extensions: ['json'] }]
    })
    const file = result.filePaths[0]
    if (result.canceled || !file) return ok(null)
    // 对话框的过滤在部分平台可以被「所有文件」绕过，这里再卡一次后缀
    if (extname(file).toLowerCase() !== '.json') throw new Error(t('service.importJsonOnly'))
    pendingImport = parseBackup(await readFile(file, 'utf8'))
    return ok({ file, ...summarizeBackup(pendingImport) })
  })

  /*
   * 开发模式不能自己重启：界面跑在 electron-vite 的 dev server（localhost:5173）上，
   * 旧进程一退出它就跟着停了，relaunch 出来的新进程只能加载到一片白屏。
   * 所以开发时只退出，提示重新 npm run dev；打包后界面是本地文件，照常重启。
   */
  async function relaunchNow(): Promise<void> {
    await flushStore()
    if (!app.isPackaged) {
      dialog.showMessageBoxSync({
        type: 'info',
        title: 'Kiro Manager Lite',
        message: t('service.dataProcessed'),
        detail: t('service.devRelaunchUnsupported')
      })
      app.exit(0)
      return
    }
    app.relaunch()
    app.exit(0)
  }

  return {
    async restoreCliEnvironment() {
      if (kiroCliEnvWritten() || process.platform !== 'win32') await removeKiroCliEnv()
    },
    registerDialogs(handlers) {
      handle('kiro:chat-test', handlers.account)
      handle('keys:chat-test', handlers.key)
      handle('kiro:chat-cancel', (_e, id: string) => handlers.cancelAccount(id))
      handle('keys:chat-cancel', (_e, id: string) => handlers.cancelKey(id))
    },
    registerDataIpc(restoreExternal, stopServices) {
      function stopForRelaunch(): void {
        // 导入 / 清除期间不能把半新半旧的数据打成一份备份。
        stopBackupScheduler()
        stopServices()
      }

      handle('data:import-apply', async () => {
        if (!pendingImport) throw new Error(t('service.pickImportFirst'))
        const file = pendingImport
        pendingImport = null
        stopForRelaunch()
        applyBackup(file)
        log('info', '[Backup] 导入数据，应用将重启')
        await relaunchNow()
        return ok()
      })

      handle('data:reset', async () => {
        log('info', '[Backup] 清除全部数据，应用将重启')
        await restoreExternal()
        await clearRelayRequestLogs()
        await clearLogs()
        await clearRendererStorage().catch(() => undefined)
        stopForRelaunch()
        await wipeLocalData()
        clearBackupState()
        await relaunchNow()
        return ok()
      })
    }
  }
}
