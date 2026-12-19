import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { PROXY_USAGE_PAGE_SIZE as pageSize, usageFirstAt } from '@shared/proxyUsagePage'
import type { ProxyKeyUsageRecord, ProxyUsageSummary } from '@shared/types'

/** 只保留摘要（含第一页）和当前页。切换 Key 或刷新后，之前的读取不能再发布结果。 */
export function useProxyKeyUsage(detailId: Readonly<Ref<string | null>>, fail: (error?: string) => void) {
  const usage = shallowRef<ProxyUsageSummary | null>(null)
  const usageLoading = ref(false)
  const page = ref(1)
  const rows = shallowRef<ProxyKeyUsageRecord[]>([])
  let version = 0
  let disposed = false

  const recentRows = computed(() => rows.value.map((row, index) => ({
    ...row, rowKey: `${row?.at}-${(page.value - 1) * pageSize + index}`
  })))
  const recentPagination = computed(() => ({
    current: page.value, total: usage.value?.recentCount ?? 0, pageSize,
    size: 'small' as const, showSizeChanger: false, hideOnSinglePage: true, onChange: selectPage
  }))

  async function selectPage(target: number): Promise<void> {
    const id = detailId.value
    const base = usage.value
    if (disposed || !id || !base || !Number.isSafeInteger(target) || target < 1 ||
        target > Math.ceil(base.recentCount / pageSize)) return
    const request = ++version
    if (target === 1) {
      page.value = 1
      rows.value = base.recent
      usageLoading.value = false
      return
    }
    usageLoading.value = true
    try {
      const res = await window.api.getProxyKeyUsage({
        id, mode: 'page', offset: (target - 1) * pageSize,
        baseCount: base.recentCount, firstAt: usageFirstAt(base.recent[0])
      })
      if (request !== version) return
      if (!res.success || !res.data) return fail(res.error)
      if (res.data.stale) return restart()
      page.value = target
      rows.value = res.data.rows
    } catch {
      if (request === version) fail()
    } finally {
      if (request === version) usageLoading.value = false
    }
  }

  async function loadUsage(): Promise<void> {
    const id = detailId.value
    if (disposed || !id) return
    const request = ++version
    usageLoading.value = true
    try {
      const res = await window.api.getProxyKeyUsage({ id, mode: 'summary' })
      if (request !== version) return
      if (!res.success || !res.data) return fail(res.error)
      // 手动刷新保留当前页。缩短后的记录数可能只够显示前几页。
      const target = Math.min(page.value, Math.ceil(res.data.recentCount / pageSize))
      usage.value = res.data
      rows.value = res.data.recent
      page.value = 1
      if (target > 1) await selectPage(target)
    } catch {
      if (request === version) fail()
    } finally {
      if (request === version) usageLoading.value = false
    }
  }

  function clear(): void {
    version++
    usageLoading.value = false
    usage.value = null
    rows.value = []
    page.value = 1
  }
  function restart(): Promise<void> {
    clear()
    return loadUsage()
  }
  watch(detailId, restart, { flush: 'sync' })
  onScopeDispose(() => {
    disposed = true
    clear()
  })
  return { usage, usageLoading, loadUsage, recentPagination, recentRows, restart }
}
