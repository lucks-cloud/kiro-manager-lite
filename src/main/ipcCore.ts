import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { IpcResult } from '../shared/types'
import { errorMessage } from '../shared/errors'

export function ok<T>(data?: T): IpcResult<T> {
  return { success: true, data }
}

export function fail(error: unknown): IpcResult<never> {
  return { success: false, error: errorMessage(error) }
}

/**
 * 注册 IPC 通道：统一把未捕获异常收敛成 { success: false, error }，
 * 各 handler 只负责返回结果，不必逐个写 try/catch。
 */
export function handle(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: never[]) => unknown
): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await handler(event, ...(args as never[]))
    } catch (e) {
      return fail(e)
    }
  })
}
