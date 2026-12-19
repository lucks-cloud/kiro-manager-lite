import { contextBridge, ipcRenderer } from 'electron'
import { activityChannels } from '../shared/activity'
import { createApi } from './api'
import { createHash } from 'crypto'

/**
 * 统一包装 ipcRenderer.invoke：主进程抛出的异常会让 invoke 变成 rejected promise，
 * 渲染层若没逐个 try/catch 就会冒出 "Uncaught (in promise)"。
 * 这里把所有失败都收敛成和主进程一致的 { success: false, error } 结构。
 */
async function invoke(channel: string, ...args: unknown[]): Promise<unknown> {
  try {
    return await ipcRenderer.invoke(channel, ...args)
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e)
    // 主进程版本比界面旧时会缺少新通道，给出可操作的提示而不是原始报错
    const error = raw.includes('No handler registered')
      ? `当前运行的主进程没有 ${channel} 这个能力，请完全退出并重新启动应用后再试` // i18n-ignore：preload 独立打包用不了主进程 t()；只在主进程比界面旧（缺新 IPC 通道）时出现的兜底提示
      : raw.replace(/^Error invoking remote method '[^']+':\s*/, '')
    return { success: false, error }
  }
}

/**
 * 订阅主进程推送，返回取消订阅的函数。
 * 组件卸载时必须调用它摘掉监听，否则热更新与反复开关弹窗会不断累积监听器。
 */
function subscribe<T>(channel: string, handler: (payload: T) => void): () => void {
  const listener = (_e: unknown, payload: T): void => handler(payload)
  ipcRenderer.on(channel, listener)
  if (activityChannels.includes(channel) && ipcRenderer.listenerCount(channel) === 1) syncActivity()
  return () => {
    ipcRenderer.removeListener(channel, listener)
    if (activityChannels.includes(channel) && ipcRenderer.listenerCount(channel) === 0) syncActivity()
  }
}

// Send before the page requests its first snapshot. No polling is needed.
function syncActivity(): void {
  ipcRenderer.send('app:activity', activityChannels.filter(name => ipcRenderer.listenerCount(name) > 0))
}

const api = createApi(invoke, subscribe, (text) => createHash('md5').update(text).digest('hex'))

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore contextIsolation 关闭时的回退
  window.api = api
}
