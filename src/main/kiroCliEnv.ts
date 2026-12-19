// 把 API Key 写成 Kiro CLI 认的环境变量 KIRO_API_KEY，免得用户每次开终端都手动 export
//
// 各平台写到「新开的终端会自动读取」的位置：
//  - macOS / Linux：shell 启动文件里追加一段带标记的 export（zsh / bash / sh 的 rc 文件，fish 单独一个文件）
//  - Windows：用户级环境变量（注册表 HKCU\Environment）。PowerShell、cmd、Git Bash 新开的窗口都会继承
//
// 只动带标记的那一段 / 那一个变量，移除时原样拿掉；Windows 上原来就有值的，移除时写回原值。
// 已经开着的终端不会自动生效，要新开一个（Windows 上从已运行的 IDE 里开的终端，要先重启那个 IDE）。
import { execFile } from 'child_process'
import { isUtf8 } from 'buffer'
import { constants, existsSync, lstatSync, type Stats } from 'fs'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { log } from './logger'
import { cleanChildEnv } from './childEnv'
import { t } from './i18n'
import { getKiroCliEnvBackup, setKiroCliEnvBackup, type KiroCliEnvBackup } from './store'
import type { KiroCliEnvStatus } from '../shared/types'

const VAR = 'KIRO_API_KEY'
const BEGIN = '# >>> Kiro Manager Lite: KIRO_API_KEY >>>'
const END = '# <<< Kiro Manager Lite: KIRO_API_KEY <<<'
/** fish 的语法不同，文件内也只管理标记区块 */
const FISH_FILE = path.join(os.homedir(), '.config', 'fish', 'conf.d', 'kiro-manager-lite.fish')

/** Kiro 的 API Key 只含字母数字、下划线和短横；别的字符一律拒绝，避免拼进 shell / 注册表出事 */
function assertKey(key: string): string {
  const value = key.trim()
  if (!/^[A-Za-z0-9_\-.]{8,512}$/.test(value)) throw new Error(t('kiro.cliEnvKeyInvalid'))
  return value
}

// ============ macOS / Linux ============

/**
 * 要写的启动文件：已经存在的都写（用户可能在 zsh 和 bash 之间切换），
 * 一个都没有时按当前默认 shell 新建一个。
 * macOS 的 bash 打开终端走的是登录 shell，读 .bash_profile 而不是 .bashrc。
 */
function unixRcFiles(): string[] {
  const home = os.homedir()
  // zsh 设了 ZDOTDIR 时只读那个目录下的 .zshrc
  const dir = process.env.ZDOTDIR
  if (!path.isAbsolute(home) || (dir && !path.isAbsolute(dir))) {
    throw new Error(t('kiro.cliEnvPathChanged'))
  }
  const zshrc = path.join(dir || home, '.zshrc')
  const candidates = [zshrc, ...['.bashrc', '.bash_profile', '.profile'].map((f) => path.join(home, f))]
  const existing = candidates.filter((f) => lstatSync(f, { throwIfNoEntry: false }))
  if (existing.length) return existing
  const shell = path.basename(process.env.SHELL || '')
  if (shell === 'zsh') return [zshrc]
  if (shell === 'bash') return [path.join(home, process.platform === 'darwin' ? '.bash_profile' : '.bashrc')]
  return [path.join(home, '.profile')]
}

/** 区块必须完整、独占行且只有一份。标记损坏时不能猜测哪些内容可以删。 */
function managedBlock(content: string): { start: number; end: number; value: string } | null {
  const start = content.indexOf(BEGIN)
  const stop = content.indexOf(END)
  if (start < 0 && stop < 0) return null
  const end = stop + END.length
  const body = content.slice(start + BEGIN.length, stop)
  const value = /^\r?\n(?:export KIRO_API_KEY=|set -gx KIRO_API_KEY )'([A-Za-z0-9_.-]{8,512})'\r?\n$/.exec(body)?.[1]
  if (start < 0 || stop < start || !value ||
      (start > 0 && content[start - 1] !== '\n') ||
      (end < content.length && !/^\r?\n/.test(content.slice(end))) ||
      start !== content.lastIndexOf(BEGIN) || stop !== content.lastIndexOf(END)) {
    throw new Error('Incomplete or duplicate Kiro CLI configuration block')
  }
  return { start, end, value }
}

function replaceBlock(content: string, fish: boolean, key?: string): string {
  const block = managedBlock(content)
  if (!key) {
    if (!block) return content
    return content.slice(0, block.start) + content.slice(block.end).replace(/^\r?\n/, '')
  }
  const line = fish ? `set -gx ${VAR} '${key}'` : `export ${VAR}='${key}'`
  const eol = content.includes('\r\n') ? '\r\n' : '\n'
  const next = [BEGIN, line, END].join(eol)
  if (block) return content.slice(0, block.start) + next + content.slice(block.end)
  return content + (content && !content.endsWith('\n') ? eol : '') + next + eol
}

type Files = KiroCliEnvBackup['files']
const MAX_RC_BYTES = 2 * 1024 * 1024
const OPEN_FLAGS = constants.O_NOFOLLOW | constants.O_NONBLOCK

function regular(stat: Stats): void {
  if (!stat.isFile() || stat.size > MAX_RC_BYTES) throw new Error('Invalid CLI configuration file or size')
}

/** 即使路径刚被替换成管道或文件正在增长，也不能阻塞或无界读取。 */
async function readContents(handle: fs.FileHandle, stat: Stats): Promise<Buffer> {
  regular(stat)
  const bytes = Buffer.allocUnsafe(stat.size + 1)
  let offset = 0
  while (offset < bytes.length) {
    const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset)
    if (!bytesRead) break
    offset += bytesRead
  }
  if (offset !== stat.size) throw new Error('CLI configuration changed while reading')
  const data = bytes.subarray(0, offset)
  if (!isUtf8(data)) throw new Error('Invalid UTF-8 in CLI configuration file')
  return data
}

async function readConfig(actual: string): Promise<{ stat: Stats; data: Buffer }> {
  regular(await fs.lstat(actual))
  const handle = await fs.open(actual, constants.O_RDONLY | OPEN_FLAGS)
  try {
    const stat = await handle.stat()
    return { stat, data: await readContents(handle, stat) }
  } finally {
    await handle.close()
  }
}

/** 只从当前环境确定位置。备份的路径仅供比对，不能用作读取、写入或删除的目标。 */
async function editUnix(previous: Files, key?: string): Promise<Files> {
  const targets = [...unixRcFiles(), FISH_FILE]
  const retained = previous.filter((item) => !targets.includes(item?.path))
  const files: Files = []
  const edits: Array<() => Promise<void>> = []
  const seen = new Set<string>()
  for (const file of targets) {
    const fish = file === FISH_FILE
    if (fish && !existsSync(path.dirname(path.dirname(file)))) continue
    const entry = await fs.lstat(file).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
      return undefined
    })
    if (!entry && !key) continue
    const actual = entry ? await fs.realpath(file) : file
    if (seen.has(actual)) throw new Error('Multiple CLI configurations resolve to one file')
    seen.add(actual)
    const { stat, data: original } = entry ? await readConfig(actual) : { stat: undefined, data: Buffer.alloc(0) }
    const content = original.toString('utf8')
    const next = replaceBlock(content, fish, key)
    const prior = previous.find((item) => item?.path === file)
    const created = prior ? prior.created === true : !entry
    if (key) files.push({ path: file, created })
    if (next === content) continue
    if (Buffer.byteLength(next) > MAX_RC_BYTES) throw new Error('CLI configuration file too large')
    if (stat && (stat.nlink !== 1 || stat.mode & 0o7000 || !(stat.mode & 0o200) ||
        (process.geteuid && stat.uid !== process.geteuid()))) {
      throw new Error('CLI configuration is not a writable regular file')
    }
    // 先校验所有文件，再应用更改。符号链接保留，绝不删除其目标。
    edits.push(async () => {
      if (!stat) {
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, next, { flag: 'wx', mode: 0o600 })
        return
      }
      const handle = await fs.open(actual, constants.O_RDWR | OPEN_FLAGS)
      try {
        const current = await handle.stat()
        if (current.dev !== stat.dev || current.ino !== stat.ino || current.nlink !== 1 ||
            current.mode !== stat.mode || current.uid !== stat.uid || current.gid !== stat.gid ||
            !(await readContents(handle, current)).equals(original)) {
          throw new Error('CLI configuration changed while saving')
        }
        if (!key && !next && created && entry?.isFile()) {
          await fs.unlink(file)
        } else {
          // 读写同一句柄，不重新解析可能已经改变的链接。
          const bytes = Buffer.from(next)
          let offset = 0
          while (offset < bytes.length) {
            const { bytesWritten } = await handle.write(bytes, offset, bytes.length - offset, offset)
            if (!bytesWritten) throw new Error('Incomplete CLI configuration write')
            offset += bytesWritten
          }
          await handle.truncate(bytes.length)
        }
      } finally {
        await handle.close()
      }
    })
  }
  for (const edit of edits) await edit()
  return [...files, ...retained]
}

async function readUnix(): Promise<{ value: string | null; locations: string[] }> {
  let value: string | null = null
  const locations: string[] = []
  for (const file of [...unixRcFiles(), FISH_FILE]) {
    const config = await fs.realpath(file).then(readConfig).catch(() => null)
    if (!config) continue
    const content = config.data.toString('utf8')
    if (!content.includes(BEGIN)) continue
    locations.push(file)
    try {
      value ??= managedBlock(content)?.value ?? null
    } catch {
      // 状态仍提示有标记，不能把区块以外的用户变量当成本应用写入的值。
    }
  }
  return { value, locations }
}

// ============ Windows ============

/**
 * 用 PowerShell 读写用户级环境变量。
 * 值经子进程环境变量 KML_VALUE 传入，不拼进脚本：脚本里只有固定文本，没有注入面。
 * SetEnvironmentVariable(…, 'User') 会写注册表并广播 WM_SETTINGCHANGE，
 * 资源管理器随后新开的 PowerShell / cmd 窗口都能读到，不用注销。
 */
function powershell(script: string, value?: string): Promise<string> {
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      {
        timeout: 30_000,
        windowsHide: true,
        env: { ...cleanChildEnv(), ...(value !== undefined ? { KML_VALUE: value } : {}) }
      },
      (error, stdout, stderr) => {
        if (error) reject(new Error(String(stderr || error.message).slice(0, 300)))
        else resolve(String(stdout))
      }
    )
  })
}

async function readWindows(): Promise<string | null> {
  const out = await powershell(
    `[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetEnvironmentVariable('${VAR}', 'User')`
  )
  return out.trim() || null
}

async function setWindows(value: string | null): Promise<void> {
  // $null 表示删除这个变量
  await powershell(
    value === null
      ? `[Environment]::SetEnvironmentVariable('${VAR}', $null, 'User')`
      : `[Environment]::SetEnvironmentVariable('${VAR}', $env:KML_VALUE, 'User')`,
    value ?? undefined
  )
}

// ============ 对外 ============

export async function kiroCliEnvStatus(): Promise<KiroCliEnvStatus> {
  if (process.platform === 'win32') {
    const value = await readWindows().catch(() => null)
    return {
      value,
      locations: value ? [t('kiro.cliEnvWindowsLocation')] : [],
      managed: !!getKiroCliEnvBackup() && !!value
    }
  }
  const { value, locations } = await readUnix()
  return { value, locations, managed: locations.length > 0 }
}

export async function writeKiroCliEnv(rawKey: string): Promise<KiroCliEnvStatus> {
  const key = assertKey(rawKey)
  const backup = getKiroCliEnvBackup()

  if (process.platform === 'win32') {
    // 只在第一次写入时记下用户原来的值；之后换 Key 不覆盖，移除时才能还原到最初的样子
    const original = backup ? backup.previousWindowsValue : await readWindows().catch(() => null)
    await setWindows(key)
    setKiroCliEnvBackup({ writtenAt: Date.now(), files: [], previousWindowsValue: original })
  } else {
    const files = await editUnix(backup?.files ?? [], key)
    setKiroCliEnvBackup({ writtenAt: Date.now(), files, previousWindowsValue: null })
  }
  log('info', `[KiroCLI] 已写入 ${VAR}`)
  return kiroCliEnvStatus()
}

/** 移除我们写的 KIRO_API_KEY；没写过时什么都不做 */
export async function removeKiroCliEnv(): Promise<KiroCliEnvStatus> {
  const backup = getKiroCliEnvBackup()
  if (process.platform === 'win32') {
    // 没有备份说明不是我们写的，不碰用户自己设的值
    if (backup) await setWindows(backup.previousWindowsValue)
  } else {
    const retained = await editUnix(backup?.files ?? [])
    if (backup && retained.length) {
      setKiroCliEnvBackup({ ...backup, files: retained })
      throw new Error(t('kiro.cliEnvPathChanged'))
    }
  }
  setKiroCliEnvBackup(null)
  log('info', `[KiroCLI] 已移除 ${VAR}`)
  return kiroCliEnvStatus()
}

/** 本应用是否写过（初始化时据此决定要不要还原） */
export function kiroCliEnvWritten(): boolean {
  return !!getKiroCliEnvBackup()
}
