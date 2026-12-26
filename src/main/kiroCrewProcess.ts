import { execFile } from 'node:child_process'
import { realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { RestartAppResult } from '../shared/types'
import { cleanChildEnv } from './childEnv'
import { t } from './i18n'
import { resolveCrewDesktop } from './kiroCrewAuth'
import { launchKiroDesktop } from './kiroProcess'
import { waitUntil } from './utils'

const execute = promisify(execFile)
type ExitState = 'absent' | 'stopped' | 'blocked'

// 按应用标识和安装目录定位唯一实例，等待正常退出，让 Crew 完成后台任务的收尾。
const macQuit = `
ObjC.import('AppKit')
function run(argv) {
  const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier('com.amazon.kiro.crew')
  if (Number(apps.count) === 0) return 'absent'
  const app = apps.firstObject
  const file = $.NSURL.fileURLWithPath(argv[0]).URLByResolvingSymlinksInPath
  if (Number(apps.count) !== 1 || !app.bundleURL.URLByResolvingSymlinksInPath.isEqual(file)) return 'blocked'
  if (!app.terminate) return 'blocked'
  for (let i = 0; i < 60 && !app.isTerminated; i++) {
    $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.2))
  }
  return app.isTerminated ? 'stopped' : 'blocked'
}`

const winQuit = `
$ErrorActionPreference = 'Stop'
$file = $env:KML_CREW_EXE
$session = (Get-Process -Id $PID).SessionId
$apps = @(Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($file)) -ErrorAction SilentlyContinue |
  Where-Object { $_.SessionId -eq $session -and $_.Path -eq $file })
if (!$apps.Count) { 'absent'; exit }
$windows = @($apps | Where-Object { $_.MainWindowHandle -ne 0 })
if (!$windows.Count) { 'blocked'; exit }
$windows | ForEach-Object { [void]$_.CloseMainWindow() }
for ($i = 0; $i -lt 48; $i++) {
  if (!($apps | Where-Object { !$_.HasExited })) { 'stopped'; exit }
  Start-Sleep -Milliseconds 250
}
'blocked'`

async function linuxExecutable(root: string): Promise<string | undefined> {
  for (const file of ['kirocrew-desktop', 'KiroCrew', 'kirocrew', 'Kiro Crew']) {
    const path = join(root, file)
    const info = await stat(path).catch(() => null)
    if (!info?.isFile() || info.uid !== 0 || !(info.mode & 0o111) || (info.mode & 0o022)) continue
    if (await realpath(path).catch(() => null) === path) return path
  }
  return undefined
}

/** 只向当前用户的桌面主进程发出退出请求，排除 Electron 子进程和独立的 CLI。 */
async function quitLinux(exe: string): Promise<ExitState> {
  if (!process.getuid) return 'blocked'
  const { stdout } = await execute('/usr/bin/ps', ['-u', String(process.getuid()), '-o', 'pid=,ppid=,comm='], {
    env: cleanChildEnv(), timeout: 5_000
  })
  const matches = new Map<number, number>()
  const executable = (pid: number) => realpath(`/proc/${pid}/exe`).catch(() => null)
  for (const line of stdout.split('\n')) {
    const row = /^\s*(\d+)\s+(\d+)\s+kiro\s?crew/i.exec(line)
    if (row && await executable(Number(row[1])) === exe) matches.set(Number(row[1]), Number(row[2]))
  }
  const roots = [...matches].filter(([, parent]) => !matches.has(parent))
  if (!roots.length) return 'absent'
  const pid = roots[0]?.[0]
  if (!pid || roots.length !== 1 || await executable(pid) !== exe) return 'blocked'
  process.kill(pid, 'SIGTERM')
  return await waitUntil(async () => await executable(pid) !== exe, 48, 250) ? 'stopped' : 'blocked'
}

async function quitCrew(exe: string): Promise<ExitState> {
  if (process.platform === 'linux') return quitLinux(exe)
  if (process.platform !== 'darwin' && process.platform !== 'win32') return 'blocked'
  const options = { timeout: 16_000, windowsHide: true }
  const { stdout } = process.platform === 'darwin'
    ? await execute('/usr/bin/osascript', ['-l', 'JavaScript', '-e', macQuit, exe], { ...options, env: cleanChildEnv() })
    : await execute(
        join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
        ['-NoProfile', '-NonInteractive', '-Command', winQuit],
        { ...options, env: cleanChildEnv({ KML_CREW_EXE: exe }) }
      )
  const state = stdout.trim()
  return state === 'absent' || state === 'stopped' ? state : 'blocked'
}

async function restartDesktop(): Promise<RestartAppResult> {
  const desktop = await resolveCrewDesktop().catch(() => null)
  const file = desktop && 'app' in desktop ? desktop.app : undefined
  const exe = file && process.platform === 'linux' ? await linuxExecutable(file) : file
  if (!exe) return { quit: false, started: false, message: t('kiro.crewStartFailed') }
  const state = await quitCrew(exe).catch(() => 'blocked')
  if (state === 'blocked') {
    const key = process.platform === 'win32' ? 'proxy.quitFailedTray' : 'proxy.quitFailed'
    return { quit: false, started: false, message: t(key, { name: 'Kiro Crew' }) }
  }
  const quit = state === 'stopped'
  const started = await launchKiroDesktop(exe).catch(() => false)
  return { quit, started, message: t(!started ? 'kiro.crewStartFailed' : quit ? 'kiro.crewRestarted' : 'kiro.crewStarted') }
}

let pending: Promise<RestartAppResult> | undefined

export function restartKiroCrew(): Promise<RestartAppResult> {
  return pending ??= restartDesktop().finally(() => { pending = undefined })
}
