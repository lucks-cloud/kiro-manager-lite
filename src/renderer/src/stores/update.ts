import { cell, derive, singleton } from '@/state/cell'
import type { UpdateCheckResult, UpdateProgress } from '@shared/types'
import { t } from '@/i18n'

const CACHE_KEY = 'kal:update-check:v1'
const CACHE_TTL_MS = 6 * 60 * 60 * 1000

interface UpdateCache {
  checkedAt: number
  result: UpdateCheckResult
}

function validResult(value: unknown): value is UpdateCheckResult {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.current === 'string'
    && typeof item.latest === 'string'
    && typeof item.hasUpdate === 'boolean'
    && typeof item.releaseUrl === 'string'
    && typeof item.name === 'string'
    && typeof item.notes === 'string'
    && typeof item.publishedAt === 'string'
  )
}

function readCache(currentVersion: string): UpdateCache | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as Partial<UpdateCache> | null
    if (!parsed || typeof parsed.checkedAt !== 'number' || !validResult(parsed.result)) return null
    if (parsed.result.current !== currentVersion) return null
    return { checkedAt: parsed.checkedAt, result: parsed.result }
  } catch {
    return null
  }
}

/** 每个未关闭的版本自动提示一次。关闭后可从版本角标或关于页主动打开。 */
const DISMISSED_KEY = 'kal:update-dismissed:v1'

function readDismissed(): string {
  try {
    return localStorage.getItem(DISMISSED_KEY) || ''
  } catch {
    return ''
  }
}

function writeDismissed(version: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, version)
  } catch {
    // 写不进去最多就是下次启动再弹一次
  }
}

function writeCache(result: UpdateCheckResult): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ checkedAt: Date.now(), result }))
  } catch {
    // localStorage 不可写时仍保留本次会话内的检查结果。
  }
}


export const getUpdateStore = singleton(() => {
  const result = cell<UpdateCheckResult | null>(null)
  const checking = cell(false)
  const modalOpen = cell(false)
  /** 本次运行是否已做过启动检查；只在内部判断，不必是响应式状态 */
  let initialized = false
  let request: Promise<{ data?: UpdateCheckResult; error?: string }> | null = null

  const hasUpdate = derive(() => result.value?.hasUpdate === true)

  async function fetchLatest(): Promise<{ data?: UpdateCheckResult; error?: string }> {
    if (request) return request
    checking.value = true
    request = (async () => {
      try {
        const response = await window.api.checkUpdate()
        if (!response.success || !response.data) {
          return { error: response.error || t('components.updateCheckFailed') }
        }
        result.value = response.data
        writeCache(response.data)
        return { data: response.data }
      } catch (error) {
        return { error: error instanceof Error ? error.message : t('components.updateCheckFailed') }
      } finally {
        checking.value = false
        request = null
      }
    })()
    return request
  }

  /** 启动时是否自动弹窗：有新版本，且用户没关过这个版本的弹窗 */
  function shouldAutoOpen(data?: UpdateCheckResult | null): boolean {
    return data?.hasUpdate === true && readDismissed() !== data.latest
  }

  async function initialize(currentVersion: string): Promise<void> {
    if (initialized || !currentVersion) return
    initialized = true
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (navigation?.type === 'reload') void resumeProgress()
    const cache = readCache(currentVersion)
    if (cache) {
      result.value = cache.result
      if (Date.now() - cache.checkedAt < CACHE_TTL_MS) {
        if (shouldAutoOpen(cache.result)) modalOpen.value = true
        return
      }
    }
    const response = await fetchLatest()
    modalOpen.value = shouldAutoOpen(response.data)
  }

  async function checkNow(): Promise<{ data?: UpdateCheckResult; error?: string }> {
    const response = await fetchLatest()
    if (response.data) modalOpen.value = response.data.hasUpdate
    return response
  }

  function showModal(): void {
    if (result.value?.hasUpdate) modalOpen.value = true
  }

  function closeModal(): void {
    // 下载或安装进行中不允许关掉，避免进度蒙层没了、下载还在后台跑
    if (busy.value) return
    modalOpen.value = false
    // 记下已关闭的版本，仅抑制自动提示。
    if (result.value?.hasUpdate) writeDismissed(result.value.latest)
  }

  // 应用内更新
  const progress = cell<UpdateProgress | null>(null)
  /** 蒙层是否显示：点了「开始更新」到下载结束（成功等安装 / 失败等重试）都显示，取消后收起 */
  const overlayOpen = cell(false)
  let unsubscribe: (() => void) | null = null

  const phase = derive(() => progress.value?.phase ?? 'idle')
  /** 下载、校验、安装中：这时弹窗与蒙层都不能被关掉 */
  const busy = derive(() =>
    phase.value === 'downloading' || phase.value === 'verifying' || phase.value === 'installing'
  )

  function listen(): void {
    if (unsubscribe) return
    unsubscribe = window.api.onUpdateProgress((next) => {
      progress.value = next
      overlayOpen.value = next.phase !== 'idle' && next.phase !== 'canceled'
    })
  }

  // Subscribe before asking for a snapshot. A newer push or an explicit
  // user action during the round trip always wins over the older response.
  async function resumeProgress(): Promise<void> {
    listen()
    const snapshot = await window.api.getUpdateProgress().catch(() => undefined)
    if (progress.value || !snapshot?.success || !snapshot.data) return
    const { phase } = snapshot.data
    if (phase === 'idle' || phase === 'canceled') return
    progress.value = snapshot.data
    overlayOpen.value = true
  }

  async function startUpdate(): Promise<void> {
    const version = result.value?.latest
    if (!version || busy.value) return
    listen()
    overlayOpen.value = true
    progress.value = {
      phase: 'downloading',
      version,
      fileName: result.value?.asset?.name ?? '',
      received: 0,
      total: result.value?.asset?.size ?? 0,
      speed: 0
    }
    const res = await window.api.downloadUpdate(version)
    if (res.success && res.data) progress.value = res.data
    else progress.value = { ...progress.value, phase: 'error', error: res.error || t('components.downloadFailed') }
    if (progress.value?.phase === 'canceled') overlayOpen.value = false
  }

  async function cancelUpdate(): Promise<void> {
    const res = await window.api.cancelUpdate()
    if (!res.success) return
    // 正在下载时主进程会推一条 canceled；已下好未安装的直接收起
    if (res.data) progress.value = res.data
    if (phase.value !== 'downloading' && phase.value !== 'verifying') overlayOpen.value = false
  }

  async function installUpdate(): Promise<{ error?: string; quitting?: boolean }> {
    const res = await window.api.installUpdate()
    if (!res.success) return { error: res.error || t('components.updateInstallFailed') }
    return { quitting: res.data?.quitting === true }
  }

  /** 错误后收起蒙层，回到弹窗 */
  function dismissOverlay(): void {
    if (!busy.value) overlayOpen.value = false
  }

  return {
    get result() { return result.value },
    get checking() { return checking.value },
    get modalOpen() { return modalOpen.value },
    get hasUpdate() { return hasUpdate.value },
    initialize,
    checkNow,
    showModal,
    closeModal,
    get progress() { return progress.value },
    get phase() { return phase.value },
    get busy() { return busy.value },
    get overlayOpen() { return overlayOpen.value },
    startUpdate,
    cancelUpdate,
    installUpdate,
    dismissOverlay
  }
})
