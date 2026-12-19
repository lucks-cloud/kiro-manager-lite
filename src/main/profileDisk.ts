import Store, { type Options } from 'electron-store'
import { app } from 'electron'
import * as path from 'path'
import { copyFileSync, existsSync } from 'fs'

/** 为每份配置保留一次加密格式迁移备份，供版本回退时恢复。 */
function backupBeforeStoreFormatChange(name: string): void {
  try {
    const dir = app.getPath('userData')
    const source = path.join(dir, `${name}.json`)
    const target = path.join(dir, `${name}.pre-v1038.json`)
    if (existsSync(source) && !existsSync(target)) copyFileSync(source, target)
  } catch {
    // 副本写入失败不阻断正常启动。
  }
}

export function openProfile<T extends object>(name: string, defaults: T & NonNullable<Options<T>['defaults']>) {
  backupBeforeStoreFormatChange(name)
  return new Store<T>({ name, defaults, encryptionKey: 'kiro-account-lite-local-key' })
}
