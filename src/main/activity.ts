import { activityChannels } from '../shared/activity'

// 主窗口上报当前订阅的事件。首次上报前保持默认推送。
let watched: Set<string> | undefined

export function setActivity(names: unknown): void {
  watched = new Set(activityChannels.filter(name => Array.isArray(names) && names.includes(name)))
}

export function watching(name: 'proxy:log' | 'proxy:status' | 'relay:log' | 'log:appended'): boolean {
  return watched?.has(name) ?? true
}
