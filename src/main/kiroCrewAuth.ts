import { execFile } from 'node:child_process'
import { createHash, createHmac, randomUUID } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, sep } from 'node:path'
import { promisify } from 'node:util'
import { DEFAULT_REGION } from '../shared/regions'
import type { Account, KiroCrewActive, KiroCrewLogoutResult, KiroCrewSyncResult } from '../shared/types'
import { KIRO_BUILDER_ID_PLACEHOLDER_ARN, KIRO_SOCIAL_PROFILE_ARN } from './kiroAuth'
import { verifiedCrewBundle } from './kiroCrewMac'
import { locateCrewApp } from './kiroToolsInstall'
import bridge from './kiroCrewBridge.py?raw'

const execute = promisify(execFile)
const options = { timeout: 20_000, windowsHide: true, maxBuffer: 16_384 }

/** 与 CLI 登录并行校验安装包，不提前读取或传递账号信息。 */
export async function prepareCrewLogin(): Promise<void> {
  if (process.platform !== 'darwin') return
  const app = await locateCrewApp()
  if (app) await verifiedCrewBundle(await realpath(app))
}

/** 桌面应用从安装位置启动，登录桥接可使用通过校验的运行时副本。 */
export async function resolveCrewDesktop(): Promise<{ app: string; python: string } | { status: 'unavailable' | 'unverified' }> {
  const app = await locateCrewApp()
  if (!app) return { status: 'unavailable' }
  const file = await realpath(app)
  const mac = process.platform === 'darwin'
  const win = process.platform === 'win32'
  const root = mac ? await verifiedCrewBundle(file) : win ? dirname(file) : file
  if (!root) return { status: 'unverified' }
  const resources = mac ? join(root, 'Contents', 'Resources') : join(root, 'resources')
  const dist = join(resources, 'backend-dist')
  const names = win ? ['kirocrew-backend'] : ['kirocrew-backend-' + process.arch, 'kirocrew-backend']
  let python: string | undefined
  for (const name of names) {
    const backend = join(dist, name)
    const candidate = await realpath(win ? join(backend, 'python.exe') : join(backend, 'bin', 'python3')).catch(() => null)
    if (candidate && candidate.startsWith(backend + sep)) {
      python = candidate
      break
    }
  }
  if (!python) return { status: 'unavailable' }
  if (win) {
    const shell = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const script = [
      '$ErrorActionPreference = "Stop"',
      '$sig = Get-AuthenticodeSignature -LiteralPath $env:KML_CREW_EXE',
      'if ($sig.Status -ne "Valid" -or $sig.SignerCertificate.GetNameInfo("SimpleName",$false) -ne "Amazon Web Services, Inc.") { exit 1 }'
    ].join('; ')
    const verified = await execute(shell, ['-NoProfile', '-NonInteractive', '-Command', script], {
      ...options, env: { ...process.env, KML_CREW_EXE: file }
    }).then(() => true, () => false)
    if (!verified) return { status: 'unverified' }
  } else if (!mac) {
    for (let path = python; path !== dirname(path); path = dirname(path)) {
      const info = await stat(path)
      if (info.uid !== 0 || (info.mode & 0o022)) return { status: 'unverified' }
    }
  }
  return { app: file, python }
}

function crewCredentials({ credentials: c, idp, profileArn }: Account) {
  const social = idp === 'Google' || idp === 'Github'
  const identity = social ? 'social' : idp === 'Enterprise' ? 'identity_center' : 'builder_id'
  if (!social && idp !== 'BuilderId' && idp !== 'Enterprise') return null
  const arn = [profileArn, c.profileArn].find(value => value && value !== KIRO_BUILDER_ID_PLACEHOLDER_ARN)
  if (!c.accessToken || !c.refreshToken || !Number.isFinite(c.expiresAt)) return null
  if (!social && (!c.clientId || !c.clientSecret)) return null
  if (idp === 'Enterprise' && (!arn || arn === KIRO_SOCIAL_PROFILE_ARN)) return null
  return {
    expiresAt: c.expiresAt,
    token: {
      identity,
      provider: idp,
      access_token: c.accessToken,
      refresh_token: c.refreshToken,
      profile_arn: social ? arn || KIRO_SOCIAL_PROFILE_ARN : idp === 'Enterprise' ? arn : undefined,
      region: social ? undefined : c.region || DEFAULT_REGION,
      client_id: social ? undefined : c.clientId,
      client_secret: social ? undefined : c.clientSecret,
      extra: idp === 'Enterprise' && c.startUrl ? { start_url: c.startUrl } : {}
    }
  }
}

/** 不把凭据放入命令行、环境变量、临时文件或子进程错误信息。 */
function runBridge(python: string, input: string): Promise<string> {
  const env: NodeJS.ProcessEnv = { HOME: homedir(), PATH: '/usr/bin:/bin' }
  if (process.platform === 'win32') env.PATH = join(process.env.SystemRoot || 'C:\\Windows', 'System32')
  for (const key of ['USERPROFILE', 'SystemRoot', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP', 'KIRO_HOME', 'KIROCREW_HOME']) {
    if (process.env[key]) env[key] = process.env[key]
  }
  return new Promise(resolve => {
    const child = execFile(python, ['-I', '-B', '-X', 'utf8', '-c', bridge], {
      ...options, env, cwd: homedir(), encoding: 'utf8'
    }, (error, stdout) => resolve(error ? '' : stdout))
    child.stdin?.on('error', () => resolve('')).end(input)
  })
}

let syncing = false
let lastCrewStore: string | undefined

/** 仅定位 Crew 登录时确认的凭证库，排除库目录和文件上的符号链接。 */
async function checkedCrewStore(file: unknown): Promise<string | undefined> {
  const suffix = sep + join('kas', '.vault', 'secrets.enc')
  if (typeof file !== 'string' || !isAbsolute(file) || !file.endsWith(suffix)) return
  try {
    const home = await realpath(file.slice(0, -suffix.length))
    const path = join(home, suffix)
    if (await realpath(path) !== path) return
    return (await stat(path)).isFile() ? path : undefined
  } catch {
    return undefined
  }
}

export function kiroCrewRevealablePath(): Promise<string | undefined> {
  return checkedCrewStore(lastCrewStore)
}

const digestPattern = /^[a-f0-9]{64}$/

/** Crew 刷新令牌时会保留登录代次。标记绑定账号 ID，避免重复导入后串号。 */
function sessionFor(marker: string, id: string): string {
  return createHash('sha256').update(marker).update(':').update(id).digest('hex')
}

type AccountReader = () => readonly Account[]
type CrewProbe = { state: KiroCrewActive; revision?: string; marker?: string }

async function probeCrew(python: string, read: AccountReader): Promise<CrewProbe> {
  const nonce = randomUUID()
  const raw = await runBridge(python, JSON.stringify({ action: 'status', nonce }))
  const reply: Record<string, unknown> = JSON.parse(raw)
  if (reply.status === 'legacy') return { state: { mode: 'shared', usesCli: true } }
  if (reply.status === 'empty') return { state: { mode: 'independent', usesCli: reply.usesCli === true } }
  const { session: marker, revision, proof } = reply
  if (reply.status !== 'active' || typeof revision !== 'string' || !revision ||
      typeof marker !== 'string' || !digestPattern.test(marker) ||
      typeof proof !== 'string' || !digestPattern.test(proof)) return { state: { mode: 'unavailable' } }
  const rows = read()
  const state: KiroCrewActive = { mode: 'independent', signedIn: true }
  let matched = rows.find(row => !row.trashedAt && row.crewSession && row.crewSession === sessionFor(marker, row.id))
  if (!matched) {
    // 首次匹配仅在本机用一次性校验值比对，不向 Crew 传递账号列表。
    for (const row of rows) {
      if (row.trashedAt || !row.credentials?.refreshToken) continue
      if (createHmac('sha256', nonce).update(row.credentials.refreshToken).digest('hex') !== proof) continue
      if (matched) return { state }
      matched = row
    }
  }
  if (matched) {
    state.accountId = matched.id
    state.session = sessionFor(marker, matched.id)
  }
  return { state, revision, marker }
}

export async function readKiroCrewActive(read: AccountReader): Promise<KiroCrewActive> {
  try {
    const desktop = await resolveCrewDesktop()
    if ('status' in desktop) return { mode: desktop.status }
    return (await probeCrew(desktop.python, read)).state
  } catch {
    return { mode: 'unavailable' }
  }
}

/** 退出前核对账号和登录代次，Crew 在锁内再次验证，防止弹窗期间切换到另一账号。 */
export async function logoutKiroCrew(read: AccountReader, id: string, session: string): Promise<KiroCrewLogoutResult> {
  if (!id || !session || syncing) return 'changed'
  syncing = true
  try {
    const desktop = await resolveCrewDesktop()
    if ('status' in desktop) return desktop.status
    const { state, revision, marker } = await probeCrew(desktop.python, read)
    if (state.mode === 'shared') return 'legacy'
    if (!revision || !marker || state.accountId !== id || state.session !== session) return 'changed'
    const raw = await runBridge(desktop.python, JSON.stringify({ action: 'logout', revision, session: marker }))
    const reply: Record<string, unknown> = JSON.parse(raw)
    return reply.status === 'signedOut' || reply.status === 'changed' ? reply.status : 'failed'
  } catch {
    return 'failed'
  } finally {
    syncing = false
  }
}

/** 通过 Crew 的本地登录接口切换到所选账号，写入并回读成功后返回会话标记。 */
export async function syncKiroCrew(getAccount: () => Account | undefined): Promise<KiroCrewSyncResult> {
  if (syncing) return { status: 'failed' }
  syncing = true
  try {
    const desktop = await resolveCrewDesktop().catch(() => null)
    if (!desktop) return { status: 'unavailable' }
    if ('status' in desktop) return desktop
    const account = getAccount()
    if (!account || account.trashedAt) return { status: 'invalid' }
    const credentials = crewCredentials(account)
    if (!credentials) return { status: 'invalid' }
    const raw = await runBridge(desktop.python, JSON.stringify({ action: 'login', ...credentials }))
    const reply: Record<string, unknown> = JSON.parse(raw)
    const status = reply.status
    if (status === 'synced' && typeof reply.session === 'string' && digestPattern.test(reply.session)) {
      lastCrewStore = await checkedCrewStore(reply.credentialPath)
      return { status, session: sessionFor(reply.session, account.id), ...(lastCrewStore && { credentialPath: lastCrewStore }) }
    }
    if (status === 'legacy' || status === 'unavailable' ||
        status === 'invalid' || status === 'changed') return { status }
    return { status: 'failed' }
  } catch {
    return { status: 'failed' }
  } finally {
    syncing = false
  }
}
