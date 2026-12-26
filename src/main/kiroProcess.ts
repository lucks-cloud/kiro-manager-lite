// Kiro IDE 进程控制及桌面应用启动。
import { execFile, spawn } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { sleep, waitUntil } from './utils'
import type { RestartAppResult } from '../shared/types'
import { cleanChildEnv } from './childEnv'
import { log } from './logger'
import { t } from './i18n'
import { locateApp } from './proxyClientInstall'

/** 每轮等待 IDE 退出的间隔 */
const QUIT_POLL_MS = 300

/**
 * Linux 上匹配 Kiro IDE 进程的命令行。
 *
 * 不能用裸的 `kiro`：本应用在 Linux 上的可执行文件叫 kiro-account-lite，
 * `pgrep -f kiro` 会把自己算进去，`pkill -f kiro` 更会把自己一起杀掉。
 * 这里要求 kiro 是一个完整的路径段（/usr/share/kiro/kiro、/opt/Kiro/kiro、AppImage 挂载点下的 kiro），
 * 后面紧跟空格或行尾。故意区分大小写，避免命中「/opt/Kiro Manager Lite/...」这类安装目录。
 */
const LINUX_KIRO_PATTERN = '(^|/)kiro( |$)'

/** execFile 的 promise 版：只关心 stdout，失败不抛 */
function run(cmd: string, args: string[], timeout = 8000): Promise<{ ok: boolean; stdout: string }> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, windowsHide: true, env: cleanChildEnv() }, (error, stdout) => {
      resolve({ ok: !error, stdout: String(stdout ?? '') })
    })
  })
}

/** IDE 是否在运行 */
export async function isKiroRunning(): Promise<boolean> {
  if (process.platform === 'darwin') {
    const res = await run('pgrep', ['-f', 'Kiro.app/Contents/MacOS/'])
    return res.stdout.trim().length > 0
  }
  if (process.platform === 'win32') {
    const res = await run('tasklist', ['/FI', 'IMAGENAME eq Kiro.exe', '/NH'])
    return res.stdout.toLowerCase().includes('kiro.exe')
  }
  const res = await run('pgrep', ['-f', LINUX_KIRO_PATTERN])
  return res.stdout.trim().length > 0
}

/** IDE 已经完全退出 */
const kiroStopped = async (): Promise<boolean> => !(await isKiroRunning())

/**
 * Windows 上最近一次确认可用的 Kiro.exe 完整路径。
 *
 * 关闭用的是 taskkill /IM Kiro.exe，按进程名认，装在哪都关得掉；拉起却要知道 exe 在哪。
 * 用户把 Kiro 装到 D:\ 之类的自定义目录时，默认目录一个都对不上，就会「关得掉、开不起来」。
 * 所以关闭前先从运行中的进程上把路径记下来，重新拉起时优先用它。
 */
let lastKiroExe: string | undefined

/** 正在运行的 Kiro.exe 的完整路径；没在跑或读不到（例如 IDE 以管理员身份运行）时返回 undefined */
async function runningKiroExe(): Promise<string | undefined> {
  const res = await run(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      // 输出强制 UTF-8：默认按系统代码页（中文系统是 GBK）输出，用户名带中文时路径乱码，existsSync 永远对不上
      '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Process -Name Kiro -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1 -ExpandProperty Path'
    ],
    10_000
  )
  const exe = res.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean)
  return exe && fs.existsSync(exe) ? exe : undefined
}

/** 优雅退出，必要时强杀。返回是否确认已退出 */
async function quitKiro(): Promise<boolean> {
  if (!(await isKiroRunning())) return false

  // 关闭进程前保存可执行文件路径。
  if (process.platform === 'win32') lastKiroExe = (await runningKiroExe()) ?? lastKiroExe

  if (process.platform === 'darwin') {
    await run('osascript', ['-e', 'quit app "Kiro"'])
  } else if (process.platform === 'win32') {
    await run('taskkill', ['/IM', 'Kiro.exe'])
  } else {
    await run('pkill', ['-f', LINUX_KIRO_PATTERN])
  }

  // 给 IDE 一点时间保存状态；超时后强杀，否则新实例会被旧实例接管
  if (await waitUntil(kiroStopped, 20, QUIT_POLL_MS)) return true

  if (process.platform === 'darwin') await run('pkill', ['-f', 'Kiro.app/Contents/MacOS/'])
  else if (process.platform === 'win32') await run('taskkill', ['/F', '/IM', 'Kiro.exe'])
  else await run('pkill', ['-9', '-f', LINUX_KIRO_PATTERN])

  return waitUntil(kiroStopped, 10, QUIT_POLL_MS)
}

/**
 * Kiro 安装器会把 <安装目录>\bin 加进 PATH（里面是命令行入口 kiro.cmd），往上一级就是安装目录。
 * PATH 里的目录偶尔带引号，去掉再比。
 */
function kiroDirsFromPath(): string[] {
  return (process.env.PATH || '')
    .split(path.delimiter)
    .map((dir) => dir.replace(/"/g, '').trim())
    .filter((dir) => dir && fs.existsSync(path.join(dir, 'kiro.cmd')))
    .map((dir) => path.dirname(dir))
}

/**
 * Windows 上 Kiro IDE 的查找规则，交给 locateApp：先看下面这些目录，都没有再查注册表卸载项。
 * 关键字 Kiro 会同时命中 Kiro Manager Lite、Kiro Crew 等卸载项，但 locateApp 以目录里真有 Kiro.exe 为准，不会认错。
 */
const KIRO_IDE_APP: Parameters<typeof locateApp>[0] = {
  mac: { app: 'Kiro.app' },
  win: {
    exe: ['Kiro.exe'],
    dirs: () => {
      const home = os.homedir()
      const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local')
      return [
        // 用户级安装（默认）与全机安装
        path.join(local, 'Programs', 'Kiro'),
        path.join(home, 'AppData', 'Local', 'Programs', 'Kiro'),
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Kiro'),
        ...kiroDirsFromPath()
      ]
    },
    keywords: ['Kiro']
  }
}

/** Linux 上 Kiro 可执行文件的常见位置 */
const LINUX_KIRO_CANDIDATES = [
  '/usr/bin/kiro',
  '/usr/local/bin/kiro',
  // deb / rpm 包的实际安装位置，/usr/bin/kiro 只是指向它的软链，个别发行版不建软链
  '/usr/share/kiro/kiro',
  '/opt/Kiro/kiro',
  '/opt/kiro/kiro',
  '/snap/bin/kiro'
]

/** Windows / Linux 上找 Kiro 可执行文件 */
async function findKiroExecutable(): Promise<string | undefined> {
  if (process.platform === 'win32') {
    if (lastKiroExe && fs.existsSync(lastKiroExe)) return lastKiroExe
    return (await locateApp(KIRO_IDE_APP)) ?? undefined
  }
  return LINUX_KIRO_CANDIDATES.find((p) => fs.existsSync(p))
}

/** 使用系统启动器打开应用，脱离管理器进程并等待启动结果。 */
export async function launchKiroDesktop(exe: string): Promise<boolean> {
  if (process.platform === 'darwin') {
    const res = await run('/usr/bin/open', ['-a', exe])
    return res.ok
  }
  return new Promise(resolve => {
    const child = spawn(exe, [], { detached: true, stdio: 'ignore', env: cleanChildEnv(), cwd: path.dirname(exe) })
    child.once('error', () => resolve(false))
    child.once('spawn', () => {
      child.unref()
      resolve(true)
    })
  })
}

/** 拉起 IDE */
async function startKiro(): Promise<boolean> {
  if (process.platform === 'darwin') return launchKiroDesktop('Kiro')
  const exe = await findKiroExecutable()
  if (!exe) {
    log('warn', '[KiroIDE] 没找到 Kiro IDE 可执行文件：默认目录、PATH 与注册表卸载项里都没有')
    return false
  }
  try {
    if (!(await launchKiroDesktop(exe))) return false
    if (process.platform === 'win32') lastKiroExe = exe
    log('info', `[KiroIDE] 已拉起 ${exe}`)
    return true
  } catch {
    return false
  }
}

/** 打开 / 关闭 IDE 的结果，供菜单等入口直接拿去提示 */
interface IdeActionResult {
  ok: boolean
  message: string
}

/** 打开 Kiro IDE；已在运行时把它带到前台（macOS `open -a` 的天然行为） */
export async function openKiroIde(): Promise<IdeActionResult> {
  const running = await isKiroRunning()
  if (await startKiro()) {
    return { ok: true, message: running ? t('kiro.ideBroughtToFront') : t('kiro.ideStarted') }
  }
  return { ok: false, message: t('kiro.ideExecutableNotFound') }
}

/** 关闭 Kiro IDE；没在运行时直接返回 */
export async function closeKiroIde(): Promise<IdeActionResult> {
  if (!(await isKiroRunning())) return { ok: true, message: t('kiro.ideNotRunning') }
  return (await quitKiro())
    ? { ok: true, message: t('kiro.ideClosed') }
    : { ok: false, message: t('kiro.ideCloseFailed') }
}

/**
 * 重启 Kiro IDE。IDE 没在运行时直接启动。
 * 任何一步失败都不抛异常，把结论交给界面提示用户手动处理。
 */
export async function restartKiroIde(): Promise<RestartAppResult> {
  const running = await isKiroRunning()
  const quit = running ? await quitKiro() : false

  if (running && !quit) {
    return {
      quit: false,
      started: false,
      message: t('kiro.ideQuitFailed')
    }
  }

  // 退出后稍等一下再拉起，避免旧进程的单例锁还没释放
  if (quit) await sleep(800)

  const started = await startKiro()
  if (!started) {
    return {
      quit,
      started: false,
      message: quit ? t('kiro.ideClosedButNotFound') : t('kiro.ideExecutableNotFound')
    }
  }

  return {
    quit,
    started: true,
    message: quit ? t('kiro.ideRestarted') : t('kiro.ideStarted')
  }
}
