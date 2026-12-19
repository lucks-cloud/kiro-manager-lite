// 检查 kiro-agent 是否同时识别 krsEndpoints 和 cpsEndpoints。
// 只校验 settings.json 无法判断 IDE 是否实际使用这两个端点。
import { createReadStream } from 'fs'
import * as fs from 'fs/promises'
import { existsSync } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { log } from './logger'
import { currentLanguage, t } from './i18n'
import type { KiroCapability } from '../shared/types'

export type { KiroCapability }

/** 扩展里出现这个键，说明 IDE 会读取我们写的端点覆盖 */
const CAPABILITY_MARKER = 'krsEndpoints'

/** Kiro 安装目录候选（resources/app 的父级形态各平台不同） */
function appRootCandidates(): string[] {
  const home = os.homedir()
  if (process.platform === 'darwin') {
    return [
      '/Applications/Kiro.app/Contents/Resources/app',
      path.join(home, 'Applications', 'Kiro.app', 'Contents', 'Resources', 'app')
    ]
  }
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local')
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files'
    const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
    return [
      path.join(localAppData, 'Programs', 'kiro', 'resources', 'app'),
      path.join(localAppData, 'Programs', 'Kiro', 'resources', 'app'),
      path.join(programFiles, 'Kiro', 'resources', 'app'),
      path.join(programFilesX86, 'Kiro', 'resources', 'app')
    ]
  }
  return [
    '/opt/Kiro/resources/app',
    '/opt/kiro/resources/app',
    '/usr/share/kiro/resources/app',
    '/usr/lib/kiro/resources/app'
  ]
}

/** 找到第一个存在 product.json 的安装目录 */
function findAppRoot(): string | undefined {
  return appRootCandidates().find((dir) => existsSync(path.join(dir, 'product.json')))
}

async function readJson(file: string): Promise<Record<string, unknown> | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf-8')) as Record<string, unknown>
  } catch {
    return null
  }
}

/**
 * 在 extension.js 里流式查找标记字符串。
 * 文件有 40MB 以上，不能整体读进内存；跨块边界靠保留上一块的尾部处理。
 */
function fileContains(file: string, marker: string): Promise<boolean> {
  return new Promise((resolve) => {
    let tail = ''
    let found = false
    const stream = createReadStream(file, { encoding: 'utf-8', highWaterMark: 1 << 20 })
    stream.on('data', (chunk) => {
      const text = tail + String(chunk)
      if (text.includes(marker)) {
        found = true
        stream.destroy()
        return
      }
      // 只留 marker 长度 - 1 的尾巴，保证被切开的标记仍能被拼回来
      tail = text.slice(-(marker.length - 1))
    })
    stream.on('close', () => resolve(found))
    stream.on('error', () => resolve(found))
  })
}

let cached: KiroCapability | null = null
let cacheKey = ''

/** 缓存键取 extension.js 的体积与修改时间：IDE 升级后自动失效 */
async function extensionStamp(file: string): Promise<string> {
  try {
    const st = await fs.stat(file)
    return `${st.size}:${st.mtimeMs}`
  } catch {
    return 'missing'
  }
}

/**
 * 探测当前安装的 Kiro 是否支持 API Key 网关。
 *
 * 探测不到安装目录或扩展文件时一律返回「支持」：
 * 宁可放过一个未知形态的安装（用户仍可通过「等待 IDE 请求确认」自行发现问题），
 * 也不要因为路径没覆盖到就把本来能用的功能拦下来。
 */
export async function detectKiroCapability(force = false): Promise<KiroCapability> {
  const appRoot = findAppRoot()
  if (!appRoot) {
    return {
      supportsKeyGateway: true,
      reason: t('kiro.capabilityNoInstallDir')
    }
  }

  const extensionFile = path.join(
    appRoot,
    'extensions',
    'kiro.kiro-agent',
    'dist',
    'extension.js'
  )
  const stamp = await extensionStamp(extensionFile)
  // 结果里的 reason 是按当前界面语言生成的，语言变了也要重新生成
  const key = `${appRoot}|${stamp}|${currentLanguage()}`
  if (!force && cached && cacheKey === key) return cached

  const product = await readJson(path.join(appRoot, 'product.json'))
  const agent = await readJson(path.join(appRoot, 'extensions', 'kiro.kiro-agent', 'package.json'))
  const version = typeof product?.version === 'string' ? product.version : undefined
  const agentVersion = typeof agent?.version === 'string' ? agent.version : undefined

  let result: KiroCapability
  if (stamp === 'missing') {
    result = {
      appRoot,
      version,
      agentVersion,
      supportsKeyGateway: true,
      reason: t('kiro.capabilityNoExtension')
    }
  } else {
    const supported = await fileContains(extensionFile, CAPABILITY_MARKER)
    result = {
      appRoot,
      version,
      agentVersion,
      supportsKeyGateway: supported,
      reason: supported
        ? undefined
        : version
          ? t('kiro.capabilityNoOverrideVersion', { version })
          : t('kiro.capabilityNoOverride')
    }
  }

  cached = result
  cacheKey = key
  log(
    result.supportsKeyGateway ? 'info' : 'warn',
    `[KiroCapability] version=${version ?? '未知'} agent=${agentVersion ?? '未知'} ` + // i18n-ignore：日志续行
      `支持网关=${result.supportsKeyGateway}${result.reason ? ` (${result.reason})` : ''}` // i18n-ignore：日志续行
  )
  return result
}

/** 开启网关前的硬门槛：确认不支持就直接拦下，避免写出一份 IDE 根本不看的配置 */
export async function assertKeyGatewaySupported(): Promise<void> {
  const cap = await detectKiroCapability()
  if (cap.supportsKeyGateway) return
  const label = cap.version ? `Kiro ${cap.version}` : t('kiro.gatewayCurrentKiro')
  throw new Error(t('kiro.gatewayUnsupported', { label }))
}
