import { computed } from 'vue'
import { locale, t } from '@/i18n'
import type { ProxyLogEntry, RelayLogEntry } from '@shared/types'

// 统计格按界面语言缩写。只保留当前语言的格式器，不缓存数值。
const short = computed(() => new Intl.NumberFormat(locale.value, {
  notation: 'compact', maximumFractionDigits: 1
}))

export function compactTokens(n: number, scope: 'proxy' | 'proxyUi' = 'proxy'): string {
  if (n >= 100_000_000) {
    return t(scope === 'proxy' ? 'proxy.compactHundredMillion' : 'proxyUi.compactHundredMillion', {
      n: (n / 100_000_000).toFixed(2), short: short.value.format(n)
    })
  }
  if (n >= 10_000) {
    return t(scope === 'proxy' ? 'proxy.compactTenThousand' : 'proxyUi.compactTenThousand', {
      n: (n / 10_000).toFixed(1), short: short.value.format(n)
    })
  }
  // Key 用量卡片对小数取整，日志页保留原值。
  return String(scope === 'proxyUi' ? Math.round(n) : n)
}

export type TokenField = 'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'cacheCreationTokens'

// 进行中的请求尚无用量时显示省略号，已结束但未返回用量时显示短横线。
export function tokenCell(entry: ProxyLogEntry | RelayLogEntry, field: TokenField): string {
  const value = entry[field]
  if (value == null) return entry.state === 'pending' || entry.state === 'streaming' ? '…' : '-'
  return value.toLocaleString('en-US')
}
