import type { SiteTestId } from '../shared/types'

/** 测试目标只在主进程定义，渲染层传标识，避免被当成任意地址探测工具 */
export const SITE_URLS: Record<SiteTestId, string> = {
  github: 'https://github.com',
  google: 'https://www.google.com',
  youtube: 'https://www.youtube.com',
  kiro: 'https://kiro.dev',
  amazon: 'https://www.amazon.com'
}

export const IP_SOURCES = [
  { source: 'ipinfo.io', url: 'https://ipinfo.io/json' },
  { source: 'ipapi.co', url: 'https://ipapi.co/json/' },
  { source: 'ip.sb', url: 'https://api.ip.sb/geoip' }
] as const
