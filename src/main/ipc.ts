import { fail, handle, ok } from './ipcCore'
import { withClientWrite } from './clientWrite'
import { ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import {
  checkAccountStatus,
  loginAccountToCli,
  refreshAccountToken,
  setLastSwitchedAccountId,
  switchAccount,
  syncCredentialsToIde,
  verifyCredentials
} from './accountService'
import { createAccountApiKey, deleteAccountApiKey, listAccountApiKeys } from './kiroApiKey'
import { readLocalKiroCredentials } from './kiroAuth'
import { chatTraceOf, streamApiKeyChat, streamKiroChat, type ChatStreamCallbacks } from './kiroChat'
import { withAccountSession } from './directRenewal'
import {
  cancelLogin,
  shutdownLoginServers,
  unregisterProtocol
} from './onlineLogin'
import { setGatewayRetryPolicy, setKeyUsageApiType } from './keyGateway'
import {
  clearProactiveRenewal,
  scheduleProactiveRenewal
} from './proactiveRenewal'
import { setUsageApiType } from './kiroApi'
import { setKiroVersions } from './kiroEndpoints'
import { setCloudConfig, setProxyConfig } from './net'
import { activeCloudMode } from '../shared/cloud'
import { applyThemeMode } from './appearance'
import { applyLanguageSetting, t } from './i18n'
import { disableShellAutoApprove, enableShellAutoApprove } from './kiroPermissions'
import {
  getMachineIdStatus,
  resetMachineId,
  restoreMachineId
} from './kiroMachineId'
import {
  proxyModels,
  refreshProxyModels,
  shutdownProxySync,
  startProxy
} from './proxyServer'
import type { ClientContext, ProxyTargetInfo } from './proxyClients'
import {
  ensureRelayServer,
  disableRelayServer
} from './relayServer'
import { FALLBACK_MODEL_IDS } from '../shared/proxyModels'
import { log } from './logger'
import {
  disableGateway,
  shutdownKeyServiceSync,
  enableGateway,
  recordChatTestResult,
  syncKeyEntry
} from './keyService'
import { errorMessage } from '../shared/errors'
import {
  currentRelayProvider,
  getKeyData,
  viewKeyData,
  getProxyCodexTemplate,
  getProxyConfig,
  getRelayServerConfig,
  getRelayState,
  peekRelayClientKey,
  relayClientKey,
  getShellApproveBackup,
  proxyClientBackupTargets,
  viewAccountData
} from './store'
import type {
  Account,
  AppSettings,
  ApiKeyChatTestInput,
  ChatTestChunk,
  ChatTestInput,
  IpcResult,
  KiroCliLoginInput,
  KiroModelInfo,
  ProxyClientTarget,
  ProxyModelCache,
  SwitchAccountInput,
  VerifyCredentialsInput
} from '../shared/types'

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

/**
 * 跑一次测活对话（账号与 API Key 共用）：
 * 登记 AbortController 供 chat-cancel 取消，增量文本推给发起请求的渲染进程，
 * 结束后按身份注销（同一 requestId 已被新请求覆盖时不误删）。
 * onError 在失败返回前调用，aborted 表示是否为用户主动中止。
 */
async function runChatTest(
  aborters: Map<string, AbortController & { flushChunks?(): void }>,
  event: IpcMainInvokeEvent,
  requestId: string,
  chunkChannel: string,
  run: (callbacks: ChatStreamCallbacks, signal: AbortSignal) => Promise<unknown>,
  onError?: (error: unknown, aborted: boolean) => void
): Promise<unknown> {
  const { sender } = event
  const limit = 16 * 1024
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending = ''
  let pendingKind: 'text' | 'thinking' | undefined
  let closed = false

  function send(chunk: ChatTestChunk): void {
    if (sender.isDestroyed()) return
    try { sender.send(chunkChannel, chunk) }
    catch { closed = true }
  }

  function flushChunks(): void {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    const delta = pending
    pending = ''
    if (delta) send({ requestId, kind: pendingKind, delta })
  }
  function thinkingStatus(kind: 'thinkingEnd' | 'thinkingReset'): void {
    if (closed) return
    flushChunks()
    pendingKind = undefined
    send({ requestId, kind })
  }
  function destroyed(): void {
    pending = ''
    finish()
  }
  function finish(): void {
    closed = true
    flushChunks()
  }
  function queueText(kind: 'text' | 'thinking', text: string): void {
    if (!text || closed) return
    const current = aborters.get(requestId)
    // Reusing an ID cannot let an older timer reorder text from the two
    // streams. An overlapping old stream still owns its original result.
    if (current !== controller) current?.flushChunks?.()
    // 每类文本的首段立即发送，切换类型时先发完同一批中的剩余片段。
    const first = pendingKind !== kind
    if (first) {
      flushChunks()
      pendingKind = kind
    }
    let start = 0
    while (pending.length + text.length - start >= limit) {
      let end = start + limit - pending.length
      // Do not split a UTF-16 surrogate pair across JSON envelopes.
      if (end < text.length && (text.charCodeAt(end - 1) & 0xfc00) === 0xd800 &&
          (text.charCodeAt(end) & 0xfc00) === 0xdc00) end--
      pending += text.slice(start, end)
      flushChunks()
      if (closed) return
      start = end
    }
    pending += text.slice(start)
    if (first || current !== controller) flushChunks()
    else if (pending) timer ??= setTimeout(flushChunks, 8)
  }

  const controller = Object.assign(new AbortController(), { flushChunks })
  aborters.get(requestId)?.flushChunks?.()
  aborters.set(requestId, controller)
  controller.signal.addEventListener('abort', finish, { once: true })
  sender.once('destroyed', destroyed)
  try {
    const result = await run({
      onDelta: text => queueText('text', text),
      onThinking: text => queueText('thinking', text),
      onThinkingEnd: () => thinkingStatus('thinkingEnd'),
      onThinkingReset: () => thinkingStatus('thinkingReset')
    }, controller.signal)
    return ok(result)
  } catch (error) {
    onError?.(error, controller.signal.aborted)
    // 失败也把官方原始返回带回去：空响应、异常帧、403 这些最需要看原文的恰恰是失败的情况
    return { ...fail(error), raw: chatTraceOf(error) }
  } finally {
    controller.signal.removeEventListener('abort', finish)
    sender.removeListener('destroyed', destroyed)
    finish()
    if (aborters.get(requestId) === controller) aborters.delete(requestId)
  }
}

function cancelDialog(controller?: AbortController): IpcResult<unknown> {
  controller?.abort(new Error(t('service.userCancelled')))
  return ok()
}

export function createDialogHandlers() {
  // 账号测活（真实对话）

  // 一个请求一个 AbortController，账号与 API Key 测活分别管理，避免 requestId 相同时相互取消。
  const accountChatAborters = new Map<string, AbortController>()
  const keyChatAborters = new Map<string, AbortController>()

  const account = (event: IpcMainInvokeEvent, requestId: string, input: ChatTestInput) =>
    runChatTest(accountChatAborters, event, requestId, 'kiro:chat-chunk', (callbacks, signal) =>
      withAccountSession(
        viewAccountData().accounts.find((a) => a.id === input.accountId),
        () => streamKiroChat(input, callbacks, signal)
      )
    )

  // API Key 在线对话测活：凭证只在主进程读取，不下发到渲染层。
  const key = async (event: IpcMainInvokeEvent, requestId: string, input: ApiKeyChatTestInput) => {
    // 发送对话只需要当前条目，避免每条消息都遍历全表补写用量历史。
    const entry = viewKeyData().keys.find((key) => key.id === input.keyId)
    if (!entry) return fail(t('service.apiKeyNotFound'))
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
            modelName: input.modelName,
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
  }
  return {
    account, key,
    cancelAccount: (id: string) => cancelDialog(accountChatAborters.get(id)),
    cancelKey: (id: string) => cancelDialog(keyChatAborters.get(id))
  }
}

/** 把设置里与主进程相关的部分同步下去 */
export function applyRuntimeSettings(settings: AppSettings): void {
  applyLanguageSetting(settings.language)
  applyThemeMode(settings.themeMode)
  setUsageApiType(settings.usageApiType)
  setKeyUsageApiType(settings.keyUsageApiType)
  setProxyConfig(settings.proxyEnabled, settings.proxyUrl)
  setCloudConfig(settings.cloudEnabled, settings.cloudUrl, activeCloudMode(settings.cloudUrl, settings.cloudCustomModes))
  setKiroVersions(settings.kiroIdeVersion, settings.awsSdkVersion)
  setGatewayRetryPolicy(
    settings.gatewayAutoRetryThrottle,
    settings.gatewayRetryStatuses,
    settings.gatewayRetryMaxAttempts,
    settings.gatewayRetryDelayMs
  )
}

export interface StandaloneServices {
  restoreCliEnvironment(): Promise<void>
  registerDialogs(handlers: ReturnType<typeof createDialogHandlers>): void
  registerDataIpc(restoreExternal: () => Promise<void>, stopServices: () => void): void
}

// 客户端适配器包含各应用的文件格式与启动方式。按需加载，在原写队列内读取配置。
type Clients = typeof import('./proxyClients')

/** 写入 / 还原桌面 agent 配置；反代地址、Key、模型列表一律由主进程按当前配置算 */
function clientInfo(clients: Clients): ProxyTargetInfo {
  const cfg = getProxyConfig()
  const models: KiroModelInfo[] = proxyModels()?.models ?? FALLBACK_MODEL_IDS.map((modelId) => ({ modelId }))
  return clients.localTargetInfo({
    port: cfg.port,
    apiKey: cfg.apiKey,
    model: cfg.defaultModel,
    effort: cfg.defaultEffort,
    // 还没拉过模型时用兜底表，至少保证写得进去
    models
  })
}

/** 算客户端状态时两边都要比对：本地反代，与按接入记录接的那个 API反代供应商 */
function proxyClientContext(clients: Clients): ClientContext {
  return {
    local: clientInfo(clients),
    relay: getRelayState(),
    relayLocal: { port: getRelayServerConfig().port, keyOf: peekRelayClientKey }
  }
}

export async function readProxyClientStates() {
  const clients = await import('./proxyClients')
  return clients.proxyClientStates(proxyClientContext(clients))
}

/** 目录同步失败时仍保留已刷新的模型列表，与自动预热的行为保持一致。 */
export async function refreshProxyCatalog(): Promise<ProxyModelCache> {
  const cache = await refreshProxyModels()
  const cfg = getProxyConfig()
  const template = getProxyCodexTemplate()
  if (template) {
    const { syncCodexCatalogFile } = await import('./proxyClients')
    await syncCodexCatalogFile(template, cache.models, { model: cfg.defaultModel, effort: cfg.defaultEffort })
  }
  return cache
}

/**
 * API反代「一键写入」写的是当前选中的供应商：地址是本机转发服务，Key 是这个客户端专用的本机 Key
 * （第一次写入时生成）。没选供应商时直接报错，不退回本地反代。
 */
const relayInfo = (clients: Clients, target: ProxyClientTarget): ProxyTargetInfo => {
  const provider = currentRelayProvider()
  if (!provider) throw new Error(t('relay.noCurrentProvider'))
  return clients.relayTargetInfo(provider, { port: getRelayServerConfig().port, apiKey: relayClientKey(target) })
}

/**
 * 写入 / 还原的过程逐行推给界面，同时记进系统日志：
 * 弹窗关掉后进度就没了，用户反馈问题时只能靠系统日志里的这份留底。
 * 失败也单独记一条 error，handle 只会把异常转成返回值，不会自己记日志。
 * relayApply 是 API反代的「一键写入」：写的是当前选中的供应商，进度同样走 proxy:client-progress。
 */
export function writeClientConfiguration(
  sender: Pick<IpcMainInvokeEvent['sender'], 'isDestroyed' | 'send'>,
  target: ProxyClientTarget,
  action: 'apply' | 'restore' | 'relayApply'
): Promise<IpcResult<unknown>> {
  return withClientWrite(async () => {
    const verb = action === 'restore' ? '还原' : '写入' // i18n-ignore：只拼进下面的日志，不显示在界面
    const tag = action === 'relayApply' ? '[Relay]' : '[Proxy]'
    const progress = (line: string): void => {
      log('info', `${tag} ${target} ${verb}：${line}`)
      if (!sender.isDestroyed()) sender.send('proxy:client-progress', { target, line })
    }
    try {
      const clients = await import('./proxyClients')
      if (action === 'restore') return ok(await clients.restoreProxyClient(target, proxyClientContext(clients), progress))
      // 写进客户端的是本机转发地址：服务没起来（端口被占用等）就别写，写了也连不上
      const info = action === 'relayApply' ? relayInfo(clients, target) : clientInfo(clients)
      if (action === 'relayApply') await ensureRelayServer()
      if (action === 'apply' && target === 'kiroIde') await startProxy()
      return ok(await clients.applyProxyClient(target, info, proxyClientContext(clients), progress))
    } catch (err) {
      log('error', `${tag} ${target} 配置${verb}失败：${errorMessage(err)}`)
      throw err
    }
  })
}

export function forgetIdeSession(): void {
  setLastSwitchedAccountId(null)
  clearProactiveRenewal('logout ide')
}

const adapterActions = {
  verifyAccount: async (_e: unknown, input: VerifyCredentialsInput) =>
    ok(await verifyCredentials(input)),
  refreshSession: async (_e: unknown, account: Account) => {
    const result = await refreshAccountToken(account)
    // 刷新的正是 IDE 当前激活账号时，基于新 expiresAt 重排主动续期
    rescheduleIfSynced(account.id, result)
    return ok(result)
  },
  createAccountKey: async (_e: unknown, account: Account, label: string) => {
    const result = await createAccountApiKey(account, label)
    // 生成过程中若刷新过凭证，按新的到期时间重排主动续期
    rescheduleIfSynced(account.id, result.refreshed)
    return ok(result)
  },
  listAccountKeys: async (_e: unknown, account: Account) => {
    const result = await listAccountApiKeys(account)
    rescheduleIfSynced(account.id, result.refreshed)
    return ok(result)
  },
  removeAccountKey: async (_e: unknown, account: Account, keyId: string) => {
    const result = await deleteAccountApiKey(account, keyId)
    rescheduleIfSynced(account.id, result.refreshed)
    return ok(result)
  },
  accountState: async (_e: unknown, account: Account) => {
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
  },
  readLocalSession: async () => {
    const result = await readLocalKiroCredentials()
    if ('error' in result) return fail(result.error)
    return ok(result)
  },
  switchAccount: async (_e: unknown, input: SwitchAccountInput) => {
    const result = await switchAccount(input)
    // 新账号成为 IDE 激活账号，按其 token expiresAt 重排主动续期
    scheduleProactiveRenewal(input.accountId, Date.now() + result.expiresIn * 1000)
    return ok(result)
  },
  cliLogin: async (_e: unknown, input: KiroCliLoginInput) => ok(await loginAccountToCli(input)),
  // 批量刷新逐个调用：只回这一条记录，不回整张表（见 syncKeyEntry）
  syncEntry: async (_e: unknown, id: string, importing?: boolean) => ok(await syncKeyEntry(id, importing === true)),
  enableGateway: async (_e: unknown, keyId?: string, force?: boolean) =>
    ok(await enableGateway(keyId, { force: !!force })),
  enableApproval: async () => ok(await enableShellAutoApprove()),
  deviceStatus: async () => ok(await getMachineIdStatus()),
  resetDevice: async () => ok(await resetMachineId()),
  restoreDevice: async () => ok(await restoreMachineId())
}

export function registerIpc(profile: StandaloneServices): void {
  handle('accounts:verify', adapterActions.verifyAccount)
  handle('accounts:refresh-token', adapterActions.refreshSession)
  handle('accounts:create-api-key', adapterActions.createAccountKey)
  handle('accounts:list-api-keys', adapterActions.listAccountKeys)
  handle('accounts:delete-api-key', adapterActions.removeAccountKey)
  ipcMain.handle('accounts:check-status', adapterActions.accountState)
  handle('kiro:read-local-credentials', adapterActions.readLocalSession)
  handle('kiro:switch', adapterActions.switchAccount)
  handle('kiro:cli-login', adapterActions.cliLogin)
  handle('keys:sync-entry', adapterActions.syncEntry)
  handle('key-gateway:enable', adapterActions.enableGateway)
  handle('tools:shell-approve-enable', adapterActions.enableApproval)
  handle('tools:machine-id-status', adapterActions.deviceStatus)
  handle('tools:machine-id-reset', adapterActions.resetDevice)
  handle('tools:machine-id-restore', adapterActions.restoreDevice)
  profile.registerDialogs(createDialogHandlers())

  /**
   * 导入或清除数据时先还原 IDE 端点、停止反代并交还 kiro://，再由调用方写盘和重启。
   * 跳过常规退出时的缓存回写，防止覆盖导入结果。
   */
  function stopServicesForRelaunch(): void {
    cancelLogin()
    shutdownLoginServers()
    unregisterProtocol()
    clearProactiveRenewal('data reset')
    shutdownKeyServiceSync()
    shutdownProxySync()
  }

  /** 机器码被重置过：有原始备份、且当前值和它对不上 */
  async function machineIdChanged(): Promise<boolean> {
    try {
      const status = await getMachineIdStatus()
      return !!status.backup && !status.matchesBackup
    } catch {
      return false
    }
  }

  /** 趁备份还在先还原外部配置。各项还原失败只记录警告，停服失败则中止清除。 */
  async function restoreExternal(): Promise<void> {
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
    const backups = proxyClientBackupTargets()
    if (backups.length) {
      const clients = await import('./proxyClients')
      for (const target of backups) {
        await clients.restoreProxyClient(target as ProxyClientTarget, proxyClientContext(clients)).catch((e) =>
          log('warn', `[Backup] 还原 ${target} 配置失败：${errorMessage(e)}`)
        )
      }
    }
    await profile.restoreCliEnvironment().catch((e) => log('warn', `[Backup] 移除 KIRO_API_KEY 失败：${errorMessage(e)}`))
    await disableRelayServer()
  }

  profile.registerDataIpc(restoreExternal, stopServicesForRelaunch)
}

/**
 * 落盘后一律在文件管理器里定位该文件。
 *
 * 导出的多是凭证类文件，用户下一步基本都要去拿它，省掉自己翻目录这一步。
 * 用 showItemInFolder 而不是 openPath：后者会直接用默认程序打开文件内容，
 * 凭证文件被自动弹开并不是我们想要的效果。
 */
export function revealExported(filePath: string): void {
  // 定位失败不该让导出本身算失败，文件已经写成功了
  try {
    shell.showItemInFolder(filePath)
  } catch {
    /* ignore */
  }
}
