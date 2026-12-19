import type { BrowserWindow } from 'electron'
import { handle, ok } from './ipcCore'
import { sendToRenderer } from './utils'
import { checkForUpdate } from './updater'
import {
  cancelUpdate,
  downloadUpdate,
  getUpdateProgress,
  initUpdateInstaller,
  installUpdate
} from './updateInstaller'

export function registerUpdateIpc(getWindow: () => BrowserWindow | null): void {
  handle('app:check-update', async () => ok(await checkForUpdate()))
  initUpdateInstaller((progress) => sendToRenderer(getWindow(), 'update:progress', progress))
  handle('app:update-progress', () => ok(getUpdateProgress()))
  handle('app:update-download', async (_e, version: string) =>
    ok(await downloadUpdate(String(version ?? '')))
  )
  handle('app:update-cancel', async () => ok(await cancelUpdate()))
  handle('app:update-install', async () => ok(await installUpdate()))
}
