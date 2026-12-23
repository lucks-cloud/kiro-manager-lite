import type { IpSource, SiteTestId } from '../shared/types'

/** 测试目标只在主进程定义，渲染层传标识，避免被当成任意地址探测工具 */
export const SITE_URLS: Record<SiteTestId, string> = {
  github: 'https://github.com',
  google: 'https://www.google.com',
  youtube: 'https://www.youtube.com',
  kiro: 'https://kiro.dev',
  amazon: 'https://www.amazon.com'
}

export const IP_URLS: Record<IpSource, string> = {
  'ipinfo.io': 'https://ipinfo.io/json',
  'ipapi.co': 'https://ipapi.co/json/',
  'ip.sb': 'https://api.ip.sb/geoip'
}
