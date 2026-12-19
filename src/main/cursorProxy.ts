// Cursor 反代：内置 Cursor++（CCursor）的安装器，用 Electron 自带 Node 在子进程中运行，
// 不再依赖 npx 联网下载。产物在 resources/ccursor/（AGPL-3.0，见其 LICENSE）：
//   dist/cli.cjs            —— 自包含安装器（给 Cursor 打 workbench 补丁 + 装 cursor2plus 扩展）
//   dist/models-catalog.json、vsix/cursor2plus-*.vsix —— cli 运行时按相对路径读取
//
// 打补丁后，Cursor 的对话请求由 cursor2plus 扩展按 ~/.ccursor/providers.json 里的
// provider 转发到本机网关；routes.json 的 byokMode=1 表示启用该 provider、0 表示直通官方。
// 我们只认领固定 id 的那一个 provider（PROVIDER_ID），用户在 Cursor++ 面板里自己加的 provider 不动。
import { app } from 'electron'
import * as fs from 'fs/promises'
import { existsSync, realpathSync } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { spawn } from 'child_process'
import { isDeepStrictEqual } from 'util'
import { applyEdits, modify, parse as parseJsonc } from 'jsonc-parser'
import { cleanChildEnv } from './childEnv'
import { t } from './i18n'
import { log } from './logger'
import { readTextIfExists, writeFileAtomic } from './utils'
import type { ProxyClientBackupFile } from './store'

/** 我们在 providers.json 里的 provider id，也是还原时认领的唯一依据 */
const PROVIDER_ID = 'kiro-proxy'

// Cursor++ 直接读这条供应商配置。只使用本机端点和客户端专用的 Key。
export interface CursorProvider {
  name: string
  type: 'openai-chat' | 'openai-responses' | 'anthropic'
  baseUrl: string
  auth: { kind: 'apiKey'; value: string }
  models: {
    id: string
    apiModel: string
    displayName: string
    contextTokenLimit: number
    maxOutputTokens: number
    defaultOn: boolean
    thinking: boolean
    thinkingLevel?: string
    parameters?: { thinking: true; effort: string[] }
  }[]
}

// ============ 路径 ============

const ccursorDir = (): string => path.join(os.homedir(), '.ccursor')
export const cursorProxyPath = (): string => path.join(ccursorDir(), 'providers.json')
const routesPath = (): string => path.join(ccursorDir(), 'routes.json')

/**
 * Cursor 的用户设置文件，和 VS Code 同一套目录约定（Cursor 是 VS Code 分支）。
 * 必须按平台区分：Windows 上套用 macOS 路径会写到 Cursor 根本不读的位置，关 HTTP/2 不生效。
 */
export function cursorSettingsPath(): string {
  if (process.platform === 'win32') {
    const roaming = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
    return path.join(roaming, 'Cursor', 'User', 'settings.json')
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Cursor', 'User', 'settings.json')
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Cursor', 'User', 'settings.json')
}

/** Cursor 程序根目录（product.json 所在层）：mac 是 .app 里的 Contents/Resources/app */
function cursorAppRoot(installPath: string): string {
  if (process.platform === 'darwin') return path.join(installPath, 'Contents', 'Resources', 'app')
  // Linux 的启动器常是指向安装目录下 bin/cursor 的符号链接。
  const dir = path.dirname(process.platform === 'linux' ? realpathSync(installPath) : installPath)
  const root = process.platform === 'linux' && path.basename(dir) === 'bin' ? path.dirname(dir) : dir
  return path.join(root, 'resources', 'app')
}

/** 扩展已装入 Cursor 的标志：cursor2plus 的 package.json 存在 */
function isPatched(appRoot: string): boolean {
  return existsSync(path.join(appRoot, 'extensions', 'cursor2plus', 'package.json'))
}

/** 内置安装器 cli.cjs 的绝对路径（dev 用工程根，打包用 asar.unpacked） */
function ccursorCli(): string {
  const root = app.isPackaged ? path.join(process.resourcesPath, 'app.asar.unpacked') : app.getAppPath()
  return path.join(root, 'resources', 'ccursor', 'dist', 'cli.cjs')
}

// ============ 运行内置 cli ============

/**
 * 用 Electron 自带 node（ELECTRON_RUN_AS_NODE）跑内置 cli.cjs，逐行回调输出。
 * CCURSOR_CURSOR_ROOT 显式指向 appRoot：装在非默认位置时 cli 自己找不到。
 */
function runInstaller(appRoot: string, onProgress?: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [ccursorCli(), 'install'], {
      env: cleanChildEnv({ ELECTRON_RUN_AS_NODE: '1', CCURSOR_CURSOR_ROOT: appRoot, CI: '1' }),
      windowsHide: true
    })
    const emit = (chunk: Buffer): void => {
      for (const line of chunk.toString().split(/\r?\n/)) {
        const text = line.replace(/\u001b\[[0-9;]*m/g, '').trim()
        if (text) onProgress?.(text)
      }
    }
    child.stdout?.on('data', emit)
    child.stderr?.on('data', emit)
    // 给 Cursor 的大文件打补丁较慢，给足时间
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(t('proxy.cursorInstallFailed') + ' (timeout)'))
    }, 180_000)
    child.on('error', error => {
      clearTimeout(timer)
      reject(new Error(t('proxy.cursorInstallFailed') + ' (' + error.message + ')'))
    })
    child.on('close', code => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(t('proxy.cursorInstallFailed') + ' (' + (code ?? 'CLI') + ')'))
    })
  })
}

export async function installCursorProxy(installPath: string, onProgress?: (line: string) => void): Promise<void> {
  const appRoot = cursorAppRoot(installPath)
  if (isPatched(appRoot)) return
  onProgress?.(t('proxy.cursorInstalling'))
  await runInstaller(appRoot, onProgress)
  // 退出码 0 也要按实际文件核对：Cursor 版本太新、锚点没找到时补丁可能没真正打上
  if (!isPatched(appRoot)) throw new Error(t('proxy.cursorInstallFailed'))
}

// ============ routes.json：BYOK 开关 ============

async function readJsonObject(file: string): Promise<Record<string, unknown> | null> {
  const text = await readTextIfExists(file)
  if (!text) return null
  try {
    const value = JSON.parse(text)
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

/**
 * 切换 byokMode：0=直通官方后端，1=用 providers.json 里的 provider。扩展每 2s 轮询即时生效。
 * redirect 列表随模式变，置空交扩展按模式重算；routes.json 不存在（没装过）就不动。
 */
async function setByokMode(mode: 0 | 1): Promise<void> {
  const file = routesPath()
  const routes = await readJsonObject(file)
  if (!routes || !Object.keys(routes).length) return
  if (routes.byokMode === mode) return
  routes.byokMode = mode
  delete routes.redirect
  await writeFileAtomic(file, JSON.stringify(routes, null, 2) + '\n')
  log('info', `[Proxy] Cursor BYOK 模式已${mode ? '开启' : '关闭'}`)
}

async function byokOn(): Promise<boolean> {
  const routes = await readJsonObject(routesPath())
  const mode = routes?.byokMode
  // 扩展口径：0 / false / "off" 为关，其余算开
  return !!routes && mode !== 0 && mode !== false && mode !== 'off'
}

// ============ providers.json：我们的 provider ============

/** claude 点号 → 短横，auto → kiro-auto（对齐 Cursor++ 内置目录的命名，避免撞 Cursor 自带 Auto） */
export function cursorModelId(id: string): string {
  if (id === 'auto') return 'kiro-auto'
  return id.replace(/^(claude-(?:sonnet|haiku|opus|fable))-(\d+)\.(\d+)/, '$1-$2-$3')
}

/** providers.json 里我们那条是否与期望逐字段一致（相同则不重写，避免打断当前对话） */
async function matchesProvider(provider: CursorProvider): Promise<boolean> {
  const doc = await readJsonObject(cursorProxyPath())
  const providers = Array.isArray(doc?.providers) ? (doc!.providers as Record<string, unknown>[]) : []
  const ours = providers.find(p => p?.id === PROVIDER_ID)
  return !!ours && isDeepStrictEqual(ours, { id: PROVIDER_ID, ...provider })
}

/** 写入/更新我们的 provider，保留用户自己加的其它 provider */
async function ensureProvider(provider: CursorProvider): Promise<void> {
  const doc = (await readJsonObject(cursorProxyPath())) ?? {}
  const others = Array.isArray(doc.providers)
    ? (doc.providers as Record<string, unknown>[]).filter(p => p?.id !== PROVIDER_ID)
    : []
  const next = { ...doc, $schemaVersion: 1, providers: [...others, { id: PROVIDER_ID, ...provider }] }
  await writeFileAtomic(cursorProxyPath(), JSON.stringify(next, null, 2) + '\n', 0o600)
}

// ============ Cursor settings.json：关闭 HTTP/2 ============

function jsoncObject(text: string): Record<string, unknown> {
  const value = parseJsonc(text, [], { allowTrailingComma: true })
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

const HTTP2_KEY = 'cursor.general.disableHttp2'

/**
 * 关掉 Cursor 的 HTTP/2：Cursor++ 注入的是 HTTP/1.1 白名单路由器，默认 HTTP/2 会绕过它，
 * 表现为模型列表正常但一发消息就报官方服务器错误。用 jsonc-parser 改键，保住用户的注释。
 */
async function disableHttp2(): Promise<void> {
  const file = cursorSettingsPath()
  const text = await readTextIfExists(file)
  if (text) {
    if (jsoncObject(text)[HTTP2_KEY] === true) return
    await writeFileAtomic(file, applyEdits(text, modify(text, [HTTP2_KEY], true, {})))
  } else {
    await fs.mkdir(path.dirname(file), { recursive: true })
    await writeFileAtomic(file, JSON.stringify({ [HTTP2_KEY]: true }, null, 4) + '\n')
  }
  log('info', '[Proxy] 已为 Cursor 关闭 HTTP/2')
}

/** 还原 settings.json 的 HTTP/2 开关：回到写入前的值，原本没有这个键就删掉 */
async function restoreHttp2(files: ProxyClientBackupFile[]): Promise<void> {
  const file = cursorSettingsPath()
  const backup = files.find(f => f.path === file)
  if (!backup) return
  const text = await readTextIfExists(file)
  if (!text || jsoncObject(text)[HTTP2_KEY] !== true) return
  const previous = backup.existed ? jsoncObject(backup.content)[HTTP2_KEY] : undefined
  if (previous === true) return
  const restored = applyEdits(text, modify(text, [HTTP2_KEY], previous, {}))
  if (!backup.existed && /^\s*\{\s*\}\s*$/.test(restored)) await fs.unlink(file).catch(() => undefined)
  else await writeFileAtomic(file, restored)
}

// ============ 对外：写入 / 校验 / 还原 ============

export async function writeCursorProxy(provider: CursorProvider): Promise<void> {
  await setByokMode(1)
  if (!await matchesProvider(provider)) await ensureProvider(provider)
  await disableHttp2()
}

export async function cursorProxyApplied(provider: CursorProvider, installPath: string | null): Promise<boolean> {
  if (!await matchesProvider(provider)) return false
  if (!await byokOn()) return false
  if (installPath && !isPatched(cursorAppRoot(installPath))) return false
  return true
}

/**
 * 还原：从 providers.json 摘掉我们的 provider（保留用户自己的）、没有别的了就关 BYOK、回滚 HTTP/2。
 * 补丁保留：关掉 BYOK 后它只是把请求原样直通官方后端，Cursor 用起来和没装一样；要彻底卸再单独处理。
 */
export async function restoreCursorProxy(files: ProxyClientBackupFile[]): Promise<void> {
  const file = cursorProxyPath()
  const original = files.find(f => f.path === file)
  const doc = await readJsonObject(file)
  let others = 0
  if (doc && Array.isArray(doc.providers)) {
    const rest = (doc.providers as Record<string, unknown>[]).filter(p => p?.id !== PROVIDER_ID)
    others = rest.length
    if (!others && original && !original.existed) await fs.unlink(file).catch(() => undefined)
    else await writeFileAtomic(file, JSON.stringify({ ...doc, providers: rest }, null, 2) + '\n', 0o600)
  }
  if (!others) await setByokMode(0)
  await restoreHttp2(files)
}
