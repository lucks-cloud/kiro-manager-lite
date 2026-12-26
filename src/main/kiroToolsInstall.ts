// 重新检测工具时读取系统 PATH，以识别应用启动后安装的工具。
import { execFile } from 'child_process'
import { existsSync } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { findKiroCliBinary, kiroCliDb } from './kiroCliAuth'
import { findBinary, locateApp, resetInstallCache } from './proxyClientInstall'
import type { KiroLoginMode, KiroToolsInstallInfo } from '../shared/types'

/** 把 %USERPROFILE% 这类写法按当前环境变量展开；注册表里的 PATH 常是 REG_EXPAND_SZ（Windows 的 env 不分大小写） */
function expandWinVars(value: string): string {
  return value.replace(/%([^%]+)%/g, (whole, name: string) => process.env[name] ?? whole)
}

/** 从注册表重新读用户 + 系统 PATH；读不到返回空数组，只是少一层兜底 */
function freshWinPathDirs(): Promise<string[]> {
  if (process.platform !== 'win32') return Promise.resolve([])
  const script =
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Environment]::GetEnvironmentVariable('Path','User') + ';' + [Environment]::GetEnvironmentVariable('Path','Machine')"
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 8_000, windowsHide: true },
      (error, stdout) => {
        if (error) return resolve([])
        resolve(
          String(stdout)
            .split(';')
            .map((dir) => expandWinVars(dir.trim()))
            .filter(Boolean)
        )
      }
    )
  })
}

/** macOS 按安装包名和 bundle ID 查找，兼容改名或移动过的应用。 */
const CREW_APP: Parameters<typeof locateApp>[0] = {
  mac: { app: 'KiroCrew.app', bundleId: 'com.amazon.kiro.crew' },
  win: {
    exe: ['Kiro Crew.exe', 'KiroCrew.exe', 'kirocrew-desktop.exe'],
    dirs: () => {
      const programs = path.join(
        process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
        'Programs'
      )
      const programFiles = process.env.ProgramFiles || 'C:\\Program Files'
      return [
        path.join(programs, 'Kiro Crew'),
        path.join(programs, 'KiroCrew'),
        path.join(programFiles, 'Kiro Crew'),
        path.join(programFiles, 'KiroCrew')
      ]
    },
    keywords: ['Kiro Crew', 'KiroCrew']
  }
}

export async function locateCrewApp(): Promise<string | null> {
  if (process.platform === 'linux') {
    return ['/opt/KiroCrew', '/opt/Kiro Crew', '/opt/kirocrew-desktop', '/usr/lib/kirocrew-desktop']
      .find(dir => existsSync(path.join(dir, 'resources', 'backend-dist'))) ?? null
  }
  const app = await locateApp(CREW_APP)
  if (app || process.platform !== 'darwin') return app
  return locateApp({ ...CREW_APP, mac: { app: 'Kiro Crew.app' } })
}

/**
 * 检测 kiro-cli 与 Kiro Crew 的安装情况。
 * fresh 为 true 时清掉注册表查询缓存（用户点「重新检测」时用），否则 30 秒内复用上次结果。
 */
export async function detectKiroTools(fresh = false, mode?: KiroLoginMode): Promise<KiroToolsInstallInfo> {
  if (fresh) resetInstallCache()
  // Windows 上两步各要起一次 PowerShell（重读 PATH / 查注册表与 MSIX），并行跑，等待时间取较长的那个
  const [pathDirs, crewAppFound] = await Promise.all([
    mode === 'crew' ? [] : freshWinPathDirs(),
    mode === 'cli' ? null : locateCrewApp()
  ])

  const kiroCliPath = mode === 'crew' ? null : findKiroCliBinary(pathDirs) ?? null

  // 快捷登录仅支持可验证的桌面版，通用安装检测也识别命令行版。
  const crewCli = mode ? null : findBinary('kirocrew', pathDirs) ?? findBinary('kirocrew-desktop', pathDirs)
  const crewPath = crewCli ?? crewAppFound

  return {
    platform: process.platform,
    kiroCli: {
      installed: !!kiroCliPath,
      path: kiroCliPath,
      // 装了但从没运行过时还没有凭证库，写入会失败，界面据此提示先初始化
      dbExists: mode !== 'crew' && kiroCliDb().dbExists
    },
    crew: { installed: !!crewPath, path: crewPath, kind: crewCli ? 'cli' : crewPath ? 'app' : null }
  }
}
