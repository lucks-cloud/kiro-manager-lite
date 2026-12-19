// API反代界面的几个显示口径：供应商列表和表单共用的测速结果与地址校验
import { t } from '@/i18n'
import type { RelayLatencyResult } from '@shared/types'

/**
 * 测速结果的颜色档：
 *  - good：800ms 以内，和直连官方差不多
 *  - slow：通，但慢（跨境中转常见），能用
 *  - bad：不通
 * 只看连通与首包耗时，不代表模型出字速度。
 */
export function latencyLevel(result: RelayLatencyResult): 'good' | 'slow' | 'bad' {
  if (!result.ok || result.latencyMs == null) return 'bad'
  return result.latencyMs < 800 ? 'good' : 'slow'
}

/** 列表上的短文字：通就给毫秒数，不通只写「不通」，原因放悬停提示里 */
export function latencyText(result: RelayLatencyResult): string {
  if (result.ok && result.latencyMs != null) return t('relay.latencyMs', { ms: result.latencyMs })
  return t('relay.latencyUnreachable')
}

/** 悬停提示：测的是哪个地址、HTTP 状态码或失败原因 */
export function latencyDetail(result: RelayLatencyResult): string {
  if (result.ok) {
    return result.status != null
      ? t('relay.latencyDetailOk', { url: result.url, status: result.status })
      : result.url
  }
  return t('relay.latencyDetailFailed', { url: result.url, error: result.error || t('relay.latencyFailed') })
}

/** 请求地址、官网是不是 http(s) 地址：表单校验与测速前的检查共用 */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && !!url.host
  } catch {
    return false
  }
}

/** 官网链接展示成去掉协议的短域名 */
export function siteLabel(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}
