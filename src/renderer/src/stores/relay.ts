import { cell, derive, snapshot, singleton } from '@/state/cell'
// API反代的界面状态
//
// 供应商列表、当前供应商、本机转发服务的状态与请求日志都在主进程，这里只持有一份副本并包一层调用；
// 转发服务的状态与新日志由主进程实时推送（subscribe），页面不用轮询。
// 客户端的接入状态（connectedTo / relaySupported）仍在 proxy store 的 clients 里：
// 两个页面 共用一份客户端列表，所以凡是会影响它的操作（换当前供应商、改协议、删供应商）做完都要让它重取一次。
import { message, Modal } from 'antd'
import { t } from '@/i18n'
import { uiVisible, visibleSubscription } from '@/utils/visibleInterval'
import { liveLog } from '@/utils/liveLog'
import { toPlain } from '@/utils/ipc'
import { getProxyStore } from '@/stores/proxy'
import type {
  RelayLatencyResult,
  RelayLogEntry,
  RelayLogStats,
  RelayModelFetchInput,
  RelayModelFetchResult,
  RelayModelMetaInput,
  RelayModelMetaResult,
  RelayProvider,
  RelayProviderInput,
  RelayServerStatus,
  RelayState
} from '@shared/types'
import { DEFAULT_RELAY_SERVER_PORT } from '@shared/types'

const EMPTY_STATS: RelayLogStats = {
  requests: 0,
  succeeded: 0,
  failed: 0,
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheCreationTokens: 0
}

/** 界面里最多留多少条，与主进程的容量一致 */
const LOG_LIMIT = 1000

export const getRelayStore = singleton(() => {
  // Every edit replaces the list. Avoid wrapping each provider and every model.
  const providers = snapshot<RelayProvider[]>([])
  const currentId = cell<string | null>(null)
  /** 首次加载完成且列表为空时显示供应商配置引导。 */
  const loaded = cell(false)
  const loading = cell(false)
  /** 正在进行的操作：'save' / 'delete:<id>' / 'current:<id>'，按钮据此显示加载态 */
  const busy = cell('')
  /** 各供应商最近一次测速结果；只在本次运行里记着，测速结果过一会儿就不准了，不值得持久化 */
  const latency = cell<Record<string, RelayLatencyResult>>({})
  /** 正在测速的供应商 id */
  const testing = snapshot<string[]>([])

  // 日志每次都整组替换，不就地修改，用 snapshot 省掉逐条建代理
  const logs = snapshot<RelayLogEntry[]>([])
  const stats = cell<RelayLogStats>({ ...EMPTY_STATS })
  const logsLoading = cell(false)
  const feed = liveLog<RelayLogEntry, RelayLogStats>(LOG_LIMIT, (rows, totals) => {
    logs.value = rows
    if (totals) stats.value = totals
  })
  let logVersion = 0

  /** 本机转发服务 */
  const server = cell<RelayServerStatus>({
    running: false,
    port: DEFAULT_RELAY_SERVER_PORT,
    baseUrl: `http://127.0.0.1:${DEFAULT_RELAY_SERVER_PORT}`
  })
  let unsubscribe: (() => void)[] = []

  const current = derive(() => providers.value.find((p) => p.id === currentId.value) ?? null)

  function applyState(state: RelayState): void {
    // 测速属于请求地址，修改地址后不能沿用旧数据。
    for (const provider of state.providers) {
      const last = latency.value[provider.id]
      if (last && last.url !== provider.baseUrl) delete latency.value[provider.id]
    }
    providers.value = state.providers
    currentId.value = state.currentId
  }

  /** 当前供应商、协议变了以后，客户端的「是否支持 / 接的是谁」要按新状态重算 */
  function refreshClients(): Promise<void> {
    return getProxyStore().loadClients()
  }

  async function load(): Promise<void> {
    loading.value = true
    try {
      const res = await window.api.getRelayState()
      if (!res.success || !res.data) return void message.error(res.error || t('relay.loadFailed'))
      applyState(res.data)
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  /**
   * 新建或编辑供应商，成功返回它的 id。
   * 还没有当前供应商时，把刚建好的这个设为当前：只有一个供应商还得再点一次「设为当前」，多此一举。
   */
  async function saveProvider(input: RelayProviderInput): Promise<string | null> {
    busy.value = 'save'
    try {
      const before = new Set(providers.value.map((p) => p.id))
      const res = await window.api.saveRelayProvider(toPlain(input))
      if (!res.success || !res.data) {
        message.error(res.error || t('relay.saveFailed'))
        return null
      }
      applyState(res.data)
      const id = input.id ?? res.data.providers.find((p) => !before.has(p.id))?.id ?? null
      if (id && !res.data.currentId && !server.value.disabled) {
        const next = await window.api.setCurrentRelayProvider(id)
        if (next.success && next.data) applyState(next.data)
      }
      await refreshClients()
      return id
    } finally {
      busy.value = ''
    }
  }

  async function reorder(ids: string[]): Promise<void> {
    if (busy.value) return
    const byId = new Map(providers.value.map(p => [p.id, p]))
    if (ids.length !== byId.size || new Set(ids).size !== ids.length || ids.some(id => !byId.has(id))) return
    busy.value = 'reorder'
    providers.value = ids.map(id => byId.get(id)!)
    try {
      const res = await window.api.reorderRelayProviders(ids)
      if (res.success && res.data) applyState(res.data)
      else {
        message.error(res.error || t('relay.saveFailed'))
        await load()
      }
    } finally {
      busy.value = ''
    }
  }

  async function closeRelay(): Promise<void> {
    busy.value = 'close'
    try {
      const res = await window.api.closeRelay()
      await Promise.all([load(), loadServer(), refreshClients()])
      if (!res.success || !res.data) return void message.error(res.error || t('relay.closeFailed'))
      if (res.data.failures.length) {
        Modal.error({ title: t('relay.closeFailed'), content: res.data.failures.join(' · ') })
      } else message.success(t('relay.closed', { count: res.data.restored.length }))
    } finally {
      busy.value = ''
    }
  }

  async function deleteProvider(id: string): Promise<boolean> {
    busy.value = `delete:${id}`
    try {
      const res = await window.api.deleteRelayProvider(id)
      if (!res.success || !res.data) {
        message.error(res.error || t('relay.deleteFailed'))
        return false
      }
      applyState(res.data)
      delete latency.value[id]
      await refreshClients()
      return true
    } finally {
      busy.value = ''
    }
  }

  async function setCurrent(id: string | null): Promise<boolean> {
    busy.value = `current:${id ?? ''}`
    try {
      const res = await window.api.setCurrentRelayProvider(id)
      if (!res.success || !res.data) {
        message.error(res.error || t('relay.setCurrentFailed'))
        return false
      }
      applyState(res.data)
      await refreshClients()
      return true
    } finally {
      busy.value = ''
    }
  }

  /**
   * 取模型列表。结果和错误都交给调用方摊在表单里显示，这里不弹 toast：
   * 表单里要看得到「取到几个、为什么没取到」，一闪而过的提示不够。
   */
  async function fetchModels(
    input: RelayModelFetchInput
  ): Promise<{ data?: RelayModelFetchResult; error?: string }> {
    const res = await window.api.fetchRelayModels(toPlain(input))
    if (!res.success || !res.data) return { error: res.error || t('relay.fetchModelsFailed') }
    return { data: res.data }
  }

  /**
   * 查一批模型的资料（上下文、输出上限、推理、思考等级、图片）。
   * 查不到不算错：返回空表，调用方按「没查到」处理；IPC 本身失败时把原因放进 modelsDevError。
   */
  async function modelMetadata(input: RelayModelMetaInput): Promise<RelayModelMetaResult> {
    const res = await window.api.getRelayModelMetadata(toPlain(input))
    if (!res.success || !res.data) {
      return { metadata: {}, modelsDevAt: null, modelsDevError: res.error || t('relay.metaFailed') }
    }
    return res.data
  }

  /** 测速任意地址（表单里还没保存的也行）；失败同样摊给调用方显示 */
  async function testUrl(baseUrl: string): Promise<RelayLatencyResult> {
    const res = await window.api.testRelayLatency(baseUrl)
    if (!res.success || !res.data) {
      return { url: baseUrl, ok: false, error: res.error || t('relay.latencyFailed') }
    }
    return res.data
  }

  /** 列表上的测速：结果按供应商记下，显示在卡片里 */
  async function testProvider(provider: RelayProvider): Promise<void> {
    if (testing.value.includes(provider.id)) return
    testing.value = [...testing.value, provider.id]
    try {
      const result = await testUrl(provider.baseUrl)
      // 测速期间可能已经删除供应商或改了地址。
      if (providers.value.some(p => p.id === provider.id && p.baseUrl === provider.baseUrl)) {
        latency.value[provider.id] = result
      }
    } finally {
      testing.value = testing.value.filter((id) => id !== provider.id)
    }
  }

  /** 读日志与累计统计；之后的变化由 subscribe 收到的推送接上 */
  async function loadLogs(): Promise<void> {
    if (logsLoading.value || !uiVisible()) return
    logsLoading.value = true
    const version = ++logVersion
    const snapshot = feed.begin()
    try {
      const res = await window.api.getRelayLogs()
      if (version !== logVersion) return
      if (!res.success || !res.data) return void message.error(res.error || t('relay.logsLoadFailed'))
      feed.finish(snapshot, res.data.logs, res.data.stats)
    } finally {
      feed.finish(snapshot)
      if (version === logVersion) logsLoading.value = false
    }
  }

  async function clearLogs(): Promise<void> {
    const previous = logs.value
    const res = await window.api.clearRelayLogs()
    if (!res.success) return void message.error(res.error || t('relay.logsClearFailed'))
    if (previous === logs.value) feed.clear({ ...EMPTY_STATS })
    message.success(t('relay.logsCleared'))
  }

  async function loadServer(): Promise<void> {
    const initial = server.value
    const res = await window.api.getRelayServerStatus()
    if (initial === server.value && res.success && res.data) server.value = res.data
  }

  /** 手动重试启动（端口被占用时，对方程序关掉以后） */
  async function startServer(): Promise<boolean> {
    busy.value = 'server'
    try {
      const res = await window.api.startRelayServer()
      if (res.data) server.value = res.data
      if (!res.success) {
        message.error(res.error || t('relay.serverStartFailed'))
        return false
      }
      return true
    } finally {
      busy.value = ''
    }
  }

  /** 改端口并重启；成功后已接入的客户端要重新写入，交给调用方提示 */
  async function setPort(port: number): Promise<boolean> {
    busy.value = 'port'
    try {
      const res = await window.api.setRelayServerPort(port)
      if (!res.success || !res.data) {
        message.error(res.error || t('relay.serverStartFailed'))
        return false
      }
      server.value = res.data
      await refreshClients()
      return true
    } finally {
      busy.value = ''
    }
  }

  /** 订阅主进程推送；返回取消订阅的函数，页面卸载时调用 */
  function subscribe(): () => void {
    unsubscribe.forEach((fn) => fn())
    unsubscribe = [
      window.api.onRelayServerStatus((next) => {
        server.value = next
      }),
      visibleSubscription(() => {
        const offLog = window.api.onRelayLog((payload) => {
          if (payload) feed.push(payload.entry, payload.stats)
          else feed.clear({ ...EMPTY_STATS })
        })
        return () => {
          offLog()
          feed.cancel()
          logVersion++
          logsLoading.value = false
        }
      }, () => void loadLogs())
    ]
    return () => {
      unsubscribe.forEach((fn) => fn())
      unsubscribe = []
      feed.cancel()
      logVersion++
      logsLoading.value = false
    }
  }

  return {
    get providers() { return providers.value },
    get currentId() { return currentId.value },
    get current() { return current.value },
    get loaded() { return loaded.value },
    get loading() { return loading.value },
    get busy() { return busy.value },
    get latency() { return latency.value },
    get testing() { return testing.value },
    get logs() { return logs.value },
    get stats() { return stats.value },
    get logsLoading() { return logsLoading.value },
    get server() { return server.value },
    load,
    saveProvider,
    deleteProvider,
    reorder,
    closeRelay,
    setCurrent,
    fetchModels,
    modelMetadata,
    testUrl,
    testProvider,
    loadLogs,
    clearLogs,
    loadServer,
    startServer,
    setPort,
    subscribe
  }
})
