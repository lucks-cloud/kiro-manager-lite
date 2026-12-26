import { shell } from 'electron'
import { existsSync, statSync } from 'fs'
import { dirname } from 'path'
import { fail, handle, ok } from './ipcCore'
import { kiroCliRevealablePath } from './kiroCliAuth'
import { kiroCrewRevealablePath } from './kiroCrewAuth'
import { ssoCacheFile } from './kiroAuth'
import { machineIdLocationFile } from './kiroMachineId'
import { shellApproveTargetPath } from './kiroPermissions'
import { t } from './i18n'
import { PROXY_CLIENT_TARGETS, type MachineIdField, type ProxyClientTarget, type ShellAutoApproveTarget } from '../shared/types'

/** 文件存在就在文件管理器里定位；还不存在时退一步打开它所在目录，至少让用户看到位置 */
async function revealOrOpenDir(file: string): Promise<void> {
  if (existsSync(file)) shell.showItemInFolder(file)
  else {
    const parent = dirname(file)
    if (statSync(parent, { throwIfNoEntry: false })?.isDirectory()) await shell.openPath(parent)
  }
}

export function registerLocationIpc(): void {
  /** 在文件管理器里定位 kiro-cli 的凭证库 / 备份 / 可执行文件（仅限 kiro-cli 自己的目录） */
  handle('kiro:cli-reveal', async (_e, target: string) => {
    const file = kiroCliRevealablePath(String(target ?? ''))
    if (!file) return fail(new Error(t('service.cliRevealOutOfScope')))
    await revealOrOpenDir(file)
    return ok()
  })

  handle('kiro:crew-reveal', async () => {
    const file = await kiroCrewRevealablePath()
    if (!file) return fail(t('service.unknownConfigFile'))
    shell.showItemInFolder(file)
    return ok()
  })

  /**
   * 在文件管理器里定位配置文件。
   * 渲染层只能传机制标识，路径一律由主进程自行解析，避免任意路径被打开。
   */
  handle('tools:shell-approve-reveal', async (_e, kind: ShellAutoApproveTarget['kind']) => {
    if (kind !== 'trustedCommands' && kind !== 'permissionsYaml') return fail(t('service.unknownConfigFile'))
    await revealOrOpenDir(shellApproveTargetPath(kind))
    return ok()
  })

  /** 只接受字段名，路径由主进程解析 */
  handle('tools:machine-id-reveal', async (_e, field: MachineIdField) => {
    const target = machineIdLocationFile(field)
    if (!target) return fail(new Error(t('service.machineIdInRegistry')))
    await revealOrOpenDir(target)
    return ok()
  })

  /** 切号结果里的 Token 文件 / 客户端注册：只接受 SSO 缓存目录下的文件 */
  handle('accounts:reveal-sso-file', async (_e, target: string) => {
    const file = ssoCacheFile(target)
    if (!file) return fail(new Error(t('service.ssoRevealOutOfScope')))
    await revealOrOpenDir(file)
    return ok()
  })

  /** 在文件管理器里定位客户端配置；只接受目标与下标，路径由主进程解析 */
  handle('proxy:client-reveal', async (_e, target: ProxyClientTarget, index: number) => {
    // 与界面展示的列表同一份，下标才对得上
    const file = PROXY_CLIENT_TARGETS.includes(target) && Number.isSafeInteger(index) && index >= 0
      ? (await import('./proxyClients')).displayFiles(target)[index] : undefined
    if (!file) return fail(new Error(t('service.unknownConfigFile')))
    await revealOrOpenDir(file)
    return ok()
  })
}
