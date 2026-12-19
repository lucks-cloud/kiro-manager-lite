import { cell, derive, snapshot, singleton } from '@/state/cell'
// 本地反代的界面状态
//
// 服务本身跑在主进程，这里只持有它的配置、状态、请求日志与按账号用量，
// 并订阅主进程的推送。日志是高频更新，所以按 id 就地替换，不整表重建。
import { message } from 'antd'
import { t } from '@/i18n'
import { getAccountsStore } from './accounts'
import { getKeysStore } from './keys'
import { visibleSubscription } from '@/utils/visibleInterval'
import { liveLog } from '@/utils/liveLog'
import { toPlain } from '@/utils/ipc'
import {
  DEFAULT_PROXY_CONFIG,
  type ProxyAccountUsage,
  type ProxyClientState,
  type ProxyClientTarget,
  type ProxyConfig,
  type ProxyLogEntry,
  type ProxyModelCache,
  type ProxyStatus
} from '@shared/types'

/** 界面上最多保留的日志条数，与主进程的容量一致 */
const LOG_LIMIT = 300

export const getProxyStore = singleton(() => {
  const config = cell<ProxyConfig>({ ...DEFAULT_PROXY_CONFIG })
  const status = cell<ProxyStatus>({
    running: false,
    port: DEFAULT_PROXY_CONFIG.port,
    baseUrl: `http://127.0.0.1:${DEFAULT_PROXY_CONFIG.port}`,
    requests: 0,
    succeeded: 0,
    failed: 0,
    credits: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0
  })
  // 流式期间每 150ms 整组替换一次，从不就地修改，用 snapshot 省掉逐条建代理
  const logs = snapshot<ProxyLogEntry[]>([])
  const feed = liveLog<ProxyLogEntry>(LOG_LIMIT, rows => { logs.value = rows })
  let loadVersion = 0
  // 只整体替换，用浅层响应式
  const usage = snapshot<ProxyAccountUsage[]>([])
  // Do not load the entire account history until its section is reached.
  // A later reset, refresh or navigation always wins over an in-flight read.
  let usageRequested = false
  let usageVersion = 0
  async function loadUsage(): Promise<void> {
    usageRequested = true
    const version = ++usageVersion
    const res = await window.api.getProxyUsage()
    if (version === usageVersion && res.success && res.data) usage.value = res.data
  }

  const extraKeyCount = cell(0)
  const clients = snapshot<ProxyClientState[]>([])
  /** 从账号拉回的模型列表；null 表示还没拉过 */
  const models = snapshot<ProxyModelCache | null>(null)
  const modelsChangedOnEntry = cell(false)
  const modelsLoading = cell(false)
  const loading = cell(false)
  const busy = cell('')

  let unsubscribe: (() => void)[] = []

  const running = derive(() => status.value.running)
  /** Anthropic 客户端（Claude Code）填的就是这个根地址 */
  const baseUrl = derive(() => `http://127.0.0.1:${config.value.port}`)
  /** OpenAI 系客户端（Codex 等）要带 /v1 */
  const openAiBaseUrl = derive(() => `${baseUrl.value}/v1`)

  const successRate = derive(() => {
    const total = status.value.succeeded + status.value.failed
    return total ? (status.value.succeeded / total) * 100 : 0
  })

  // A foreground refresh only replaces live fields. A stale read must not
  // override an edit, a new notification or the initial configuration load.
  let activityVersion = 0
  async function refreshActivity(): Promise<void> {
    const current = ++activityVersion
    const initial = status.value
    const snapshot = feed.begin()
    try {
      const usageRead = usageRequested ? ++usageVersion : undefined
      const res = await window.api.getProxyState({ activity: true, includeUsage: usageRequested })
      if (current !== activityVersion || !res.success || !res.data) return
      if (initial === status.value) status.value = res.data.status
      if (usageRead === usageVersion) usage.value = res.data.usage
      feed.finish(snapshot, res.data.logs)
    } finally {
      feed.finish(snapshot)
    }
  }

  function ensureSource(source: ProxyConfig['accountSource']): Promise<void> {
    return source === 'apiKey' ? getKeysStore().ensureRows() : getAccountsStore().ensureRows()
  }

  async function load({ scanClients = true, entering = false } = {}): Promise<void> {
    loading.value = true
    const version = ++loadVersion
    const activity = ++activityVersion
    const initial = status.value
    const before = config.value
    const snapshot = feed.begin()
    try {
      const usageRead = usageRequested ? ++usageVersion : undefined
      const res = await window.api.getProxyState(usageRequested)
      if (version !== loadVersion) return
      if (res.success && res.data) {
        const source = res.data.config.accountSource
        // 配置和对应明细一起生效，避免暂时的空表触发选择清理。
        await Promise.all([
          ensureSource(source),
          entering && source === 'apiKey' && !res.data.models && getAccountsStore().ensureSummary()
        ])
        if (version !== loadVersion || (!entering && config.value !== before)) return
        if (entering) modelsChangedOnEntry.value = models.value?.fetchedAt !== res.data.models?.fetchedAt
        config.value = res.data.config
        if (activity === activityVersion) {
          if (initial === status.value) status.value = res.data.status
          feed.finish(snapshot, res.data.logs)
          if (usageRead === usageVersion) usage.value = res.data.usage
        }
        extraKeyCount.value = res.data.extraKeyCount ?? 0
        models.value = res.data.models
      } else if (entering) {
        throw Error(res.error || t('proxyUi.requestFailed'))
      }
      if (scanClients) await ensureClients()
    } finally {
      feed.finish(snapshot)
      if (version === loadVersion) loading.value = false
    }
  }

  /**
   * 用当前选中的账号重新拉模型列表。
   * silent 用于页面首次打开时的自动拉取：失败不弹错误，免得一进页面就被打断。
   */
  async function refreshModels(silent = false): Promise<boolean> {
    if (modelsLoading.value) return false
    modelsLoading.value = true
    try {
      const res = await window.api.refreshProxyModels()
      if (!res.success || !res.data) {
        if (!silent) message.error(res.error || t('proxyUi.fetchModelsFailed'))
        return false
      }
      models.value = res.data
      if (!silent) message.success(t('proxyUi.fetchModelsDone', { count: res.data.models.length }))
      return true
    } finally {
      modelsLoading.value = false
    }
  }

  // 两张代理页面共用同一份客户端状态。切换页面时复用进行中的检测，
  // 手动检测和写入后的查询则替代前一次，旧请求不能覆盖新状态。
  let clientScan: Promise<void> | undefined
  function replaceClients(next: ProxyClientState[]): void {
    clientScan = undefined
    clients.value = next
  }
  function loadClients(fresh = false): Promise<void> {
    const request = window.api.getProxyClientStates(fresh).then(res => {
      if (clientScan === request && res.success && res.data) replaceClients(res.data)
    }).finally(() => {
      if (clientScan === request) clientScan = undefined
    })
    clientScan = request
    return request
  }
  function ensureClients(): Promise<void> {
    return clientScan ?? loadClients()
  }

  /** 订阅主进程推送；返回取消订阅的函数，页面卸载时调用 */
  function subscribe(): () => void {
    unsubscribe.forEach((fn) => fn())
    unsubscribe = [
      visibleSubscription(() => {
        const offStatus = window.api.onProxyStatus((next) => { status.value = next })
        const offLog = window.api.onProxyLog((entry) => {
          if (entry) feed.push(entry)
          else feed.clear()
        })
        return () => {
          offStatus()
          offLog()
          activityVersion++
          feed.cancel()
        }
      }, () => void refreshActivity())
    ]
    return () => {
      unsubscribe.forEach((fn) => fn())
      unsubscribe = []
      feed.cancel()
      loadVersion++
      usageVersion++
      usageRequested = false
      usage.value = []
      loading.value = false
    }
  }

  async function save(patch: Partial<ProxyConfig>): Promise<boolean> {
    const res = await window.api.saveProxyConfig(toPlain(patch))
    if (!res.success || !res.data) {
      message.error(res.error || t('proxyUi.saveFailed'))
      return false
    }
    const before = config.value
    const next = res.data.config
    config.value = next
    status.value = res.data.status
    // Keep in sync with clientInfo() in main/ipc.ts. Display and retry
    // preferences do not change the contents written to external clients.
    if (next.port !== before.port || next.apiKey !== before.apiKey ||
        next.defaultModel !== before.defaultModel || next.defaultEffort !== before.defaultEffort) {
      await loadClients()
    }
    return true
  }

  async function start(): Promise<void> {
    busy.value = 'start'
    try {
      const res = await window.api.startProxy()
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.startFailed'))
      status.value = res.data
      await loadClients()
      message.success(t('proxyUi.proxyStarted', { url: baseUrl.value }))
    } finally {
      busy.value = ''
    }
  }

  async function stop(): Promise<void> {
    busy.value = 'stop'
    try {
      const res = await window.api.stopProxy()
      if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.stopFailed'))
      status.value = res.data
      await loadClients()
      message.success(t('proxyUi.proxyStopped'))
    } finally {
      busy.value = ''
    }
  }

  async function clearLogs(): Promise<void> {
    const previous = logs.value
    const res = await window.api.clearProxyLogs()
    if (!res.success) return void message.error(res.error || t('proxyUi.clearFailed'))
    if (previous === logs.value) feed.clear()
  }

  async function resetStats(): Promise<void> {
    const res = await window.api.resetProxyStats()
    if (!res.success || !res.data) return void message.error(res.error || t('proxyUi.resetFailed'))
    status.value = res.data
    usageVersion++
    usage.value = []
    message.success(t('proxyUi.statsReset'))
  }

  /**
   * 写入 / 还原各自的接口与失败兜底文案。
   *
   * busy 前缀：写入本地反代和写入 API反代供应商都记成 apply，
   * 两个页面 共用同一份客户端列表，同一个客户端不管从哪边写，按钮的加载态都一致；
   * 还原两边是同一个接口（共用一个写入位置与备份），只有一种。
   */
  const CLIENT_ACTIONS = {
    apply: {
      busy: 'apply',
      run: (target: ProxyClientTarget) => window.api.applyProxyClient(target),
      get fallback() {
        return t('proxyUi.applyClientFailed')
      }
    },
    applyRelay: {
      busy: 'apply',
      run: (target: ProxyClientTarget) => window.api.applyRelayClient(target),
      get fallback() {
        return t('proxyUi.applyClientFailed')
      }
    },
    restore: {
      busy: 'restore',
      run: (target: ProxyClientTarget) => window.api.restoreProxyClient(target),
      get fallback() {
        return t('proxyUi.restoreClientFailed')
      }
    }
  } as const

  /**
   * 写入 / 还原客户端配置。
   *
   * 错误不在这里弹 toast：调用方会把成功和失败都摊在同一个弹窗里显示
   * （写入可能要装 Cursor++，过程较长，结果必须留在屏幕上而不是飘一下就没了）。
   */
  async function runClientAction(
    action: keyof typeof CLIENT_ACTIONS,
    target: ProxyClientTarget
  ): Promise<{ state?: ProxyClientState; error?: string }> {
    busy.value = `${CLIENT_ACTIONS[action].busy}:${target}`
    try {
      const res = await CLIENT_ACTIONS[action].run(target)
      if (!res.success || !res.data) {
        // 失败也可能已经改了一部分（比如只还原了部分配置），重新取一次状态，卡片别停在旧的
        await loadClients()
        return { error: res.error || CLIENT_ACTIONS[action].fallback }
      }
      replaceClients(res.data)
      return { state: res.data.find((item) => item.target === target) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    } finally {
      busy.value = ''
    }
  }

  function applyClient(target: ProxyClientTarget): Promise<{ state?: ProxyClientState; error?: string }> {
    return runClientAction('apply', target)
  }

  /** 把 API反代的当前供应商写进客户端；结果同样回到这份客户端列表，两个页面 看到的状态一致 */
  function applyRelayClient(target: ProxyClientTarget): Promise<{ state?: ProxyClientState; error?: string }> {
    return runClientAction('applyRelay', target)
  }

  function restoreClient(target: ProxyClientTarget): Promise<{ state?: ProxyClientState; error?: string }> {
    return runClientAction('restore', target)
  }

  return {
    get config() { return config.value },
    set config(value: typeof config.value) { config.value = value },
    get status() { return status.value },
    set status(value: typeof status.value) { status.value = value },
    get logs() { return logs.value },
    get usage() { return usage.value },
    get extraKeyCount() { return extraKeyCount.value },
    set extraKeyCount(value: typeof extraKeyCount.value) { extraKeyCount.value = value },
    get clients() { return clients.value },
    get models() { return models.value },
    get modelsChangedOnEntry() { return modelsChangedOnEntry.value },
    get modelsLoading() { return modelsLoading.value },
    get loading() { return loading.value },
    get busy() { return busy.value },
    get running() { return running.value },
    get baseUrl() { return baseUrl.value },
    get openAiBaseUrl() { return openAiBaseUrl.value },
    get successRate() { return successRate.value },
    load,
    ensureSource,
    loadUsage,
    loadClients,
    ensureClients,
    replaceClients,
    refreshModels,
    subscribe,
    save,
    start,
    stop,
    clearLogs,
    resetStats,
    applyClient,
    applyRelayClient,
    restoreClient
  }
})
