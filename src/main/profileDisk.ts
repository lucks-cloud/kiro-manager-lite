import Store from 'electron-store'
import { app } from 'electron'
import * as path from 'path'
import { copyFileSync, existsSync } from 'fs'

/**
 * 升级到 electron-store 12 之前留一份原文件副本。
 *
 * 新版底层（conf 16）能读旧版（conf 8 / conf 10）写的加密文件，升级没问题；
 * 但它写回时换了密钥派生的 salt，旧版读不回去。用户若把应用退回旧版本，
 * 旧版会在启动时解密失败。副本只做一次（有了就不再覆盖），
 * 退回旧版本时把它改回原名即可继续使用。
 */
function backupBeforeStoreFormatChange(name: string): void {
  try {
    const dir = app.getPath('userData')
    const source = path.join(dir, `${name}.json`)
    const target = path.join(dir, `${name}.pre-v1038.json`)
    if (existsSync(source) && !existsSync(target)) copyFileSync(source, target)
  } catch {
    // 备份失败不影响启动：正常读写用的是原文件，这份副本只在退回旧版本时才需要
  }
}

export function openProfile<T extends Record<string, any>>(name: string, defaults: T) {
  backupBeforeStoreFormatChange(name)
  return new Store<T>({ name, defaults, encryptionKey: 'kiro-account-lite-local-key' })
}
