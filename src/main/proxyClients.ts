// 一键写入桌面 agent 的配置，让它们把请求打到本地反代
//
// 两个目标：
//  - Claude Code：~/.claude/settings.json 的 env 字段（ANTHROPIC_BASE_URL 等）
//  - Codex CLI：~/.codex/config.toml 的自定义 provider + ~/.codex/auth.json 的 key
//
// 写之前把原文件整份存进本应用的 store，「还原」时原样写回；
// 原本不存在的文件在还原时删除，不留下一个空壳配置。
//
// 同一套写入也给「API反代」用：地址写本机转发服务（relayServer）、Key 写这个客户端专用的本机 Key，
// 模型列表写供应商的；转发服务认出是哪个客户端后换上供应商的真实地址与 Key 转出去，并记下每次请求。
// 两种接入共用同一个写入位置与同一份原始备份，后写的覆盖先写的；区别都收在 ProxyTargetInfo 里，
// 供应商那边没有的东西（Kiro 的模型改名、反代代为执行的联网搜索）在接供应商时一律不写；
// 模型的显示名、上下文窗口、输出上限、图片与思考等级按供应商模型列表里填的写，没填的按缺省值。
import { relayDisplayName, RELAY_PROTOCOLS } from '../shared/relayModels'
import { PROXY_CLIENT_TARGETS } from '../shared/types'
import {
  cursorProxyPath, cursorSettingsPath, cursorProxyApplied, installCursorProxy, writeCursorProxy, restoreCursorProxy,
  cursorModelId, type CursorProvider
} from './cursorProxy'
import { CLIENT_ORDER, TARGET_PROTOCOLS, installHints } from './clientList'
import { applyIde, ideApplied, restoreIde } from './kiroIde'
import { kiroSettingsPath } from './kiroSettings'
import { isKiroRunning } from './kiroProcess'
import { assertKeyGatewaySupported } from './kiroCapability'
import { execFile, spawn } from 'child_process'
import { existsSync } from 'fs'
import * as http from 'http'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { log } from './logger'
import { t } from './i18n'
import { cleanChildEnv } from './childEnv'
import { readTextIfExists, sleep, writeFileAtomic } from './utils'
import { installLabel, locateCliSync, locateClient } from './proxyClientInstall'
import { resetRunningCache, winProcessPaths } from './winRunning'
import {
  getProxyClientBackup,
  getProxyClientConnection,
  getProxyCodexTemplate,
  setProxyClientBackup,
  setProxyClientConnection,
  setProxyCodexTemplate,
  type ProxyClientBackupFile
} from './store'
import { RELAY_PROTOCOL_LABELS } from './relayProviders'
import { clientProxyKey } from './proxyKeys'
import type {
  KiroModelInfo,
  ProxyClientState,
  ProxyClientTarget,
  RelayModel,
  RelayProtocol,
  RelayProvider,
  RelayState
} from '../shared/types'

/**
 * Codex 里我们用的 provider 与 profile 名，同时决定文件名
 * （Kiro-Manager-Lite.config.toml），用户在目录里一眼能认出是谁写的。
 *
 * 不叫 kiro：这个名字太常见，用户自己配过的其他 provider 很可能也叫 `kiro`，
 * 撞名会把用户已有的 provider 定义覆盖掉。
 * TOML 裸键允许字母、数字、短横与下划线，这个名字可以直接当表名。
 */
const CODEX_PROVIDER = 'Kiro-Manager-Lite'

/** 早期版本用过的名字：写入时清理它留下的文件与配置段 */
const LEGACY_CODEX_NAMES = ['kml']

function home(): string {
  return os.homedir()
}

/** 代为启动前先定位应用；手动指定过位置的按指定的来，别的地方也有一份时不会开错 */
async function requireApp(target: ProxyClientTarget): Promise<string> {
  const found = (await locateClient(target)).path
  if (!found) throw new Error(t('proxy.appNotFound', { name: installLabel(target) }))
  return found
}

/**
 * 启动命令里怎么调用命令行工具。
 * 手动指定了位置的用完整路径：它多半不在 PATH 里，只写命令名新终端会报 command not found。
 * 带引号是因为路径里可能有空格；macOS 的 shell 与 Windows 的 cmd 都认双引号。
 */
function cliInvoke(target: ProxyClientTarget, name: string): string {
  const located = locateCliSync(target)
  return located.custom && located.path ? `"${located.path}"` : name
}

/** Claude Code 的配置文件：默认 settings.json；它不存在而老版本的 claude.json 存在时用后者 */
function claudeSettingsPath(): string {
  const settings = path.join(home(), '.claude', 'settings.json')
  const legacy = path.join(home(), '.claude', 'claude.json')
  return existsSync(settings) || !existsSync(legacy) ? settings : legacy
}

/** Codex 的配置目录：尊重 CODEX_HOME，ChatGPT 桌面客户端也用这个变量 */
function codexHome(): string {
  return process.env.CODEX_HOME?.trim() || path.join(home(), '.codex')
}

function codexConfigPath(): string {
  return path.join(codexHome(), 'config.toml')
}

/**
 * Codex 0.158 起的 profile 格式：独立文件 $CODEX_HOME/<name>.config.toml，
 * `codex --profile <name>` 时叠加在 config.toml 之上。
 * 旧格式 `[profiles.<name>]` 表写在 config.toml 里，新版会直接拒绝启动。
 */
function codexProfilePath(): string {
  return path.join(codexHome(), `${CODEX_PROVIDER}.config.toml`)
}

/**
 * Kiro 模型的目录文件。
 * 反代的 /v1/models 在 Codex 来要目录时直接返回这份内容，见 proxyServer。
 */
function codexCatalogPath(): string {
  return path.join(codexHome(), `${CODEX_PROVIDER}.models.json`)
}

/**
 * 接供应商时的模型目录，两个 Codex 各一份。
 *
 * 不和本地反代共用 codexCatalogPath：本地反代的目录由反代经 /v1/models 现拼、这份文件只是留底，
 * 刷新模型时还会被 syncCodexCatalogFile 改写；而接供应商时 Codex 真的要读这份文件
 * （第三方供应商不提供 Codex 那种 /v1/models?client_version 目录）。
 * 两个 Codex 也可能一个接本地反代、一个接供应商，或接的是两个不同的供应商，共用一份会互相覆盖。
 */
function codexRelayCatalogPath(target: 'codex' | 'codexApp'): string {
  return path.join(codexHome(), `${CODEX_PROVIDER}.relay-${target === 'codexApp' ? 'app' : 'cli'}.models.json`)
}

/** 这个 Codex 目标当前接的是不是供应商（决定展示哪份目录、启动命令带不带目录参数） */
function codexOnRelay(target: 'codex' | 'codexApp'): boolean {
  return getProxyClientConnection(target)?.kind === 'relay'
}

function legacyCodexFiles(): string[] {
  return LEGACY_CODEX_NAMES.flatMap((name) => [
    path.join(codexHome(), `${name}.config.toml`),
    path.join(codexHome(), `${name}.models.json`)
  ])
}

function clientFiles(target: ProxyClientTarget): string[] {
  if (target === 'kiroIde') return [kiroSettingsPath()]
  /*
   * 各目标要备份的文件：
   *  - claudeCode：settings.json
   *  - codex（命令行版）：自己的 profile 与模型目录，外加旧名字留下的 kml.* 残留文件
   *    （写入时会删掉它们，备份里得有，还原才完整）
   *  - codexApp（桌面版）：config.toml 与模型目录。它只认全局默认 provider，没有 profile 可用。
   *    config.toml 是两个 Codex 共用的，而且桌面版自己也会改写它（插件、marketplaces 等），
   *    所以还原采用「只摘掉我们那几行」的方式，不整份覆盖，见 restoreCodexApp。
   * auth.json 一律不碰——那是 Codex 桌面版的 OAuth 登录态。
   */
  if (target === 'claudeCode') return [claudeSettingsPath()]
  // 接供应商时用的目录（见 codexRelayCatalogPath）也进备份：原本没有，还原时删掉
  if (target === 'codexApp') return [codexConfigPath(), codexCatalogPath(), codexRelayCatalogPath('codexApp')]
  if (target === 'cursor') return [cursorProxyPath(), cursorSettingsPath()]
  if (target === 'claudeApp') return [claude3pModePath(), claude3pConfigPath(), claude3pMetaPath()]
  // dsh：我们自己的 profile 一定归我们；默认 profile 只在是我们写的时候才参与还原
  if (target === 'deepseek') return [dshProfilePath(DSH_PROFILE), dshProfilePath('web')]
  // dsh 桌面版：只动它自己那一份 profile patch，和命令行版互不影响
  if (target === 'deepseekApp') return [dshProfilePath(DSH_DESKTOP_PROFILE)]
  // VS Code：只记它存不存在，还原是外科式的（只摘我们那一组），见 restoreVscode
  if (target === 'vscode') return [vscodeModelsPath()]
  // WorkBuddy：同样外科式还原（只摘我们的条目），快照用来判断原文件在不在、原白名单有哪些
  if (target === 'workbuddy') return [workbuddyModelsPath()]
  // Qoder：settings.json 里还有插件开关和用户自己加的提供方，还原只摘我们那一条，见 restoreQoder
  if (target === 'qoder') return [qoderSettingsPath()]
  // ZCode：provider_config.json 里还有用户自己加的供应商，还原只摘我们那一条，见 restoreZcode
  if (target === 'zcode') return [zcodeConfigPath()]
  // Kimi Code：config.toml 里还有它自己的托管供应商、权限、钩子，还原只摘我们那几张表，见 restoreKimi
  if (target === 'kimi') return [kimiConfigPath()]
  return [codexProfilePath(), codexCatalogPath(), codexRelayCatalogPath('codex'), ...legacyCodexFiles()]
}

/**
 * 界面上展示的文件：旧名字的残留文件只参与备份，不展示。「打开目录」也按这份下标取。
 * Codex 接供应商时第二项换成 codexRelayCatalogPath 那份目录，条数不变，下标照样对得上。
 */
export function displayFiles(target: ProxyClientTarget): string[] {
  if (target === 'kiroIde') return [kiroSettingsPath()]
  if (target === 'claudeCode') return [claudeSettingsPath()]
  if (target === 'codexApp') {
    return [codexConfigPath(), codexOnRelay('codexApp') ? codexRelayCatalogPath('codexApp') : codexCatalogPath()]
  }
  if (target === 'cursor') return clientFiles(target)
  if (target === 'claudeApp') return [claude3pConfigPath()]
  if (target === 'deepseek') return [dshProfilePath(DSH_PROFILE)]
  if (target === 'deepseekApp') return [dshProfilePath(DSH_DESKTOP_PROFILE)]
  if (target === 'vscode') return [vscodeModelsPath()]
  if (target === 'workbuddy') return [workbuddyModelsPath()]
  if (target === 'qoder') return [qoderSettingsPath()]
  if (target === 'zcode') return [zcodeConfigPath()]
  if (target === 'kimi') return [kimiConfigPath()]
  return [codexProfilePath(), codexOnRelay('codex') ? codexRelayCatalogPath('codex') : codexCatalogPath()]
}

/** 是不是普通对象（排除 null 与数组） */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

async function readJsonObject(file: string): Promise<Record<string, unknown>> {
  const text = await readTextIfExists(file)
  if (!text || !text.trim()) return {}
  try {
    const parsed = JSON.parse(text)
    if (isPlainObject(parsed)) return parsed
  } catch {
    // 解析失败时不能覆盖：里面可能是用户手写的带注释配置
    throw new Error(t('proxy.invalidJsonFile', { file }))
  }
  return {}
}

/**
 * JSON 配置写盘：默认 2 空格缩进、末尾补一个换行。
 * mode600：文件里有 API Key，写完收紧成只给本人读写（失败不影响写入结果）。
 */
async function writeJsonFile(
  file: string,
  value: unknown,
  opts: { indent?: string | number; mode600?: boolean } = {}
): Promise<void> {
  await writeFileAtomic(file, `${JSON.stringify(value, null, opts.indent ?? 2)}\n`)
  if (opts.mode600) await fs.chmod(file, 0o600).catch(() => undefined)
}

/** 原文用的换行符：有 CRLF 就沿用 CRLF，否则 LF */
function eolOf(content: string): string {
  return content.includes('\r\n') ? '\r\n' : '\n'
}

/**
 * 写入前留一份快照。已经备份过的文件不再重记（避免把自己写的值当成用户原值）；
 * 应用升级后新涉及的文件（比如模型目录）补记进同一份备份，
 * 否则「还原」时它会被漏掉，留下一个没人引用的残留文件。
 */
async function snapshot(target: ProxyClientTarget): Promise<void> {
  const existing = getProxyClientBackup(target)
  const recorded = new Set(existing?.files.map((f) => f.path) ?? [])
  const files: ProxyClientBackupFile[] = [...(existing?.files ?? [])]
  let added = false
  for (const file of clientFiles(target)) {
    if (recorded.has(file)) continue
    const content = await readTextIfExists(file)
    files.push({ path: file, existed: content !== null, content: content ?? '' })
    added = true
  }
  if (!existing || added) {
    setProxyClientBackup(target, { savedAt: existing?.savedAt ?? Date.now(), files })
  }
}

// ============ Claude Code ============

/**
 * 写进客户端的目标：本地反代，或某个 API反代供应商。
 * 各写入函数只认这里的地址：Anthropic 系用 anthropicBaseUrl（不带 /v1，客户端自己拼 /v1/messages），
 * OpenAI 系用 openaiBaseUrl（带 /v1）。本地反代两者就是 baseUrl 与 baseUrl/v1，写出来的内容和以前一字不差。
 */
export interface ProxyTargetInfo {
  gateway: 'local' | 'relay'
  /** 接供应商时是供应商 id */
  providerId?: string
  /** 写进客户端的提供方显示名：本地反代是 Kiro Manager Lite，接供应商时是供应商名 */
  providerName: string
  /**
   * 本机服务的根地址（系统代理检测用）：本地反代如 http://127.0.0.1:8990，
   * 接供应商时是本机转发服务如 http://127.0.0.1:8991，都等于 anthropicBaseUrl
   */
  baseUrl: string
  anthropicBaseUrl: string
  openaiBaseUrl: string
  /** 目标支持的协议：本地反代三种都有，接供应商时以供应商勾选的为准 */
  protocols: RelayProtocol[]
  /** 本地反代是反代的 Key；接供应商时是这个客户端专用的本机 Key（不是供应商的 Key） */
  apiKey: string
  /** 写进配置的默认模型 */
  model: string
  /** 默认模型的推理档位；空串表示用上游默认 */
  effort: string
  /**
   * 可用的模型。本地反代是账号拉回的列表（含上下文、档位等元数据）；
   * 接供应商时来自供应商的模型列表：显示名、上下文窗口、输出上限、图片、思考等级是表单里填的（或按 models.dev 补的），
   * 没填的一律缺省，各写入函数按缺省值处理（显示名用 id、上下文与输出按 FALLBACK_*_TOKENS、能收图片、不出档位菜单）。
   */
  models: KiroModelInfo[]
}

/** Kiro 本地反代的写入目标 */
export function localTargetInfo(input: {
  port: number
  apiKey: string
  model: string
  effort: string
  models: KiroModelInfo[]
}): ProxyTargetInfo {
  const baseUrl = `http://127.0.0.1:${input.port}`
  return {
    gateway: 'local',
    providerName: 'Kiro Manager Lite',
    baseUrl,
    anthropicBaseUrl: baseUrl,
    openaiBaseUrl: `${baseUrl}/v1`,
    protocols: [...RELAY_PROTOCOLS],
    apiKey: input.apiKey,
    model: input.model,
    effort: input.effort,
    models: input.models
  }
}

/** 某个客户端实际写入的本地反代目标：Key 换成带这个客户端后缀的那把（见 proxyKeys.clientProxyKey） */
function localClientInfo(info: ProxyTargetInfo, target: ProxyClientTarget): ProxyTargetInfo {
  return { ...info, apiKey: clientProxyKey(info.apiKey, target) }
}

/**
 * 供应商模型列表里的一行换成写入函数用的模型信息。
 * 思考等级借 KiroModelInfo.effort 传给各写入函数：它们本来就按 effort.options 出档位菜单，
 * 客户端按各自协议的标准写法发出档位，本机转发服务原样转给供应商（path 只有本地反代转换协议时用，这里留空）。
 */
function relayModelInfo(m: RelayModel): KiroModelInfo {
  return {
    modelId: m.id,
    ...(m.name ? { modelName: m.name } : {}),
    ...(m.contextWindow ? { maxInputTokens: m.contextWindow } : {}),
    ...(m.maxOutputTokens ? { maxOutputTokens: m.maxOutputTokens } : {}),
    // 没填按能收图片处理（modelTakesImages 对没有 inputTypes 的模型就是这么算的）
    ...(typeof m.images === 'boolean' ? { inputTypes: m.images ? ['TEXT', 'IMAGE'] : ['TEXT'] } : {}),
    ...(m.efforts?.length ? { effort: { path: [], options: [...m.efforts] } } : {})
  }
}

/** 本机转发服务的地址与某个客户端专用的 Key，见 relayServer */
interface RelayLocalEndpoint {
  port: number
  apiKey: string
}

/**
 * API反代供应商的写入目标：地址是本机转发服务，Key 是这个客户端专用的本机 Key，
 * 模型、协议、显示名来自供应商；供应商的真实地址与 Key 只在转发服务里用，不写进客户端。
 * 没设默认模型时取列表第一个。
 */
export function relayTargetInfo(provider: RelayProvider, local: RelayLocalEndpoint): ProxyTargetInfo {
  const preferred = provider.defaultModel
  const model =
    preferred && provider.models.some((m) => m.id === preferred) ? preferred : (provider.models[0]?.id ?? '')
  const baseUrl = `http://127.0.0.1:${local.port}`
  return {
    gateway: 'relay',
    providerId: provider.id,
    providerName: provider.name,
    baseUrl,
    anthropicBaseUrl: baseUrl,
    openaiBaseUrl: `${baseUrl}/v1`,
    protocols: [...provider.protocols],
    apiKey: local.apiKey,
    model,
    effort: '',
    models: provider.models.map(relayModelInfo)
  }
}

const isRelay = (info: ProxyTargetInfo): boolean => info.gateway === 'relay'

/** 这个目标在给定协议集合下走哪个协议；一个都对不上时为 null */
function targetProtocol(target: ProxyClientTarget, protocols: RelayProtocol[]): RelayProtocol | null {
  return TARGET_PROTOCOLS[target].find((p) => protocols.includes(p)) ?? null
}

/** 写给模型选择器的展示名：本地反代统一加 Kiro 前缀；API 反代给供应商的显示名或模型 id 加 kml 前缀 */
function modelLabel(info: ProxyTargetInfo, m: { modelId: string; modelName?: string }): string {
  return isRelay(info) ? relayDisplayName(m.modelId, m.modelName) : kiroLabel(m)
}

/** 接供应商时写进模型描述的一句话：只说明经哪个供应商，不带 Kiro 的积分倍率之类 */
function relayDescription(info: ProxyTargetInfo): string {
  return `via ${info.providerName}`
}

/*
 * 上下文与输出上限：必须按模型取，不能统一写死。
 * 上游 ListAvailableModels 的 tokenLimits 里实测跨度很大：
 * deepseek-3.2 是 164K，minimax 196K，Claude 4.5 一代 200K，qwen3-coder 256K，
 * 而 opus-4.6 及以上、sonnet-5、gpt-5.6 系列都是 1M。
 * 统一写一个值必然对不上大部分模型：
 * 填小了客户端会提前触发压缩/截断，填大了又会被上游拒。
 * 只有列表还没刷新（拿不到 tokenLimits）时才用下面的保守回落值。
 */
const FALLBACK_INPUT_TOKENS = 200_000
const FALLBACK_OUTPUT_TOKENS = 64_000

function modelInputTokens(m: { modelId: string; maxInputTokens?: number }): number {
  return m.maxInputTokens && m.maxInputTokens > 0 ? m.maxInputTokens : FALLBACK_INPUT_TOKENS
}

function modelOutputTokens(m: { modelId: string; maxOutputTokens?: number }): number {
  return m.maxOutputTokens && m.maxOutputTokens > 0 ? m.maxOutputTokens : FALLBACK_OUTPUT_TOKENS
}

/**
 * 在模型列表里挑某一系列里「最新」的那个，给 Claude Code 的 opus / haiku 快捷档位用。
 * 列表是上游按推荐顺序给的，靠前的通常更新；拿不到时回落到固定名字。
 */
function pickFamily(models: KiroModelInfo[], family: string, fallback: string): string {
  return models.find((m) => m.modelId.startsWith(`claude-${family}`))?.modelId ?? fallback
}

/**
 * 接供应商时的同一件事：供应商的模型名五花八门（anthropic/claude-opus-4.5、claude-3-5-haiku…），
 * 只要名字里带这个系列名就算；挑不到时回到默认模型，而不是一个供应商未必有的固定名字。
 */
function pickRelayFamily(models: KiroModelInfo[], family: string, fallback: string): string {
  return models.find((m) => m.modelId.toLowerCase().includes(family))?.modelId ?? fallback
}

/**
 * 给 Claude Code 借用能力的型号（modelPicker 条目的 behavesAs）。
 *
 * Claude Code 按模型 ID 认能力：认得的才开 /effort 与思考，Kiro 的 ID 用点号（claude-opus-4.7），
 * 和官方的短横（claude-opus-4-7）对不上，不借的话所有模型都没有档位滑块。
 *  - Claude 系：点号换成短横就是它自己，档位集合与默认档位都和真模型一致；
 *  - 其它有档位的（GPT 系）：按档位集合借一个同集合的 Claude 型号。借 opus-5 而不是 opus-4-7：
 *    4-7 的默认档位是 xhigh，一上来就最贵；opus-5 默认 high，和上游 GPT 的默认一致；
 *  - 没有档位的（GLM、Qwen…）不借，Claude Code 当成未知模型，不出滑块，这正是对的。
 * 借来的只是能力与默认档位，请求里发的仍是条目自己的 model。
 */
function claudeBehavesAs(m: KiroModelInfo): string | undefined {
  const options = m.effort?.options ?? []
  if (!options.length) return undefined
  if (m.modelId.startsWith('claude-')) return m.modelId.replace(/\./g, '-')
  if (options.includes('xhigh')) return 'claude-opus-5'
  return 'claude-opus-4-6'
}

/**
 * 写进 Claude Code 的模型名。上下文到 1M 的加 [1m]：走网关时 Claude Code 核实不了 1M，
 * 默认按 200K 算、过早压缩；带上后缀它按 1M 算，发请求前会自己去掉后缀，反代收到的还是原名。
 */
function claudeCodeModel(m: KiroModelInfo, relay = false): string {
  // 接供应商时原样用供应商的 id：改名是给反代还原用的，供应商不认 kiro- 开头的名字
  const id = relay ? m.modelId : claudeCodeId(m.modelId)
  return modelInputTokens(m) >= 1_000_000 ? `${id}[1m]` : id
}

/**
 * Claude 系模型在 Claude Code 里改名为 kiro-<家族>-<版本>（claude-sonnet-4.5 → kiro-sonnet-4.5）。
 *
 * Claude Code 内置一张官方模型的退役表：ID 里能认出已退役的官方型号（claude-sonnet-4.5、
 * claude-sonnet-4，加前缀也一样认得出），/model 选择器就直接不列这一行。
 * Kiro 还在提供这些模型，去掉 claude- 后它不再当成官方型号，行照常显示；
 * 能力仍由 behavesAs 借（见 claudeBehavesAs），反代收到 kiro- 开头的名字会还原成真实 ID。
 */
function claudeCodeId(modelId: string): string {
  return modelId.startsWith('claude-') ? `kiro-${modelId.slice('claude-'.length)}` : modelId
}

/** 固定档位（opus / sonnet / haiku 别名）的能力声明，Claude Code 认不出 Kiro 的 ID 时靠它开档位 */
function claudeCapabilities(m: KiroModelInfo | undefined): string | undefined {
  const options = m?.effort?.options ?? []
  if (!options.length) return undefined
  return [
    'effort',
    ...(options.includes('xhigh') ? ['xhigh_effort'] : []),
    ...(options.includes('max') ? ['max_effort'] : []),
    'thinking',
    'adaptive_thinking',
    'interleaved_thinking'
  ].join(',')
}

async function applyClaudeCode(info: ProxyTargetInfo): Promise<void> {
  const file = claudeSettingsPath()
  const config = await readJsonObject(file)
  const env = isPlainObject(config.env) ? config.env : {}

  // 还没刷新过模型列表时只有默认模型这一条，至少保证它能用
  const models: KiroModelInfo[] = info.models.length ? info.models : [{ modelId: info.model }]
  const byId = (id: string): KiroModelInfo => models.find((m) => m.modelId === id) ?? { modelId: id }
  const main = byId(info.model)
  const relay = isRelay(info)

  env.ANTHROPIC_BASE_URL = info.anthropicBaseUrl
  /*
   * 只写 AUTH_TOKEN，不写 ANTHROPIC_API_KEY：
   * 两个都设置时 Claude Code 会提示凭证冲突，而 AUTH_TOKEN 才是自定义端点该用的那个。
   */
  env.ANTHROPIC_AUTH_TOKEN = info.apiKey
  // 和选择器里那一行写成同一个字符串（含 [1m]），启动后选择器才会把它标成当前模型
  env.ANTHROPIC_MODEL = claudeCodeModel(main, relay)

  /*
   * opus / sonnet / haiku 三个别名各指到对应系列里最新的那个：子代理、后台任务（haiku）
   * 和 opusplan 都按别名取模型。名字与能力一并声明，否则别名那一行显示成裸 ID、没有档位。
   * 接供应商时供应商不一定有 haiku，挑不到就落回默认模型：Claude Code 的后台任务照样能跑，
   * 不会去请求一个供应商没有的官方型号。
   */
  const pick = relay ? pickRelayFamily : pickFamily
  const pins: [string, KiroModelInfo][] = [
    ['OPUS', byId(pick(models, 'opus', info.model))],
    ['SONNET', byId(pick(models, 'sonnet', info.model))],
    ['HAIKU', byId(pick(models, 'haiku', relay ? info.model : 'claude-haiku-4.5'))]
  ]
  for (const [family, m] of pins) {
    const key = `ANTHROPIC_DEFAULT_${family}_MODEL`
    env[key] = claudeCodeModel(m, relay)
    env[`${key}_NAME`] = modelLabel(info, m)
    const caps = claudeCapabilities(m)
    if (caps) env[`${key}_SUPPORTED_CAPABILITIES`] = caps
    else delete env[`${key}_SUPPORTED_CAPABILITIES`]
  }
  config.env = env

  /*
   * /model 选择器列出账号能用的全部模型。只靠上面三个别名，选择器里就只有三行，
   * 其余模型得手敲 /model <id> 才能用。modelPicker 需要 Claude Code v2.1.242+，
   * 更老的版本不认这个键、原样忽略，不影响上面的环境变量生效。
   * replaceBuiltInOptions：内置那几行（官方 Opus / Sonnet / Fable）经反代大多调不通，只留我们的。
   */
  config.modelPicker = {
    replaceBuiltInOptions: true,
    options: models.map((m) => {
      /*
       * 接供应商时只有在模型列表里选了思考等级的模型才借能力（behavesAs），Claude Code 才出档位滑块；
       * 没选的不借：真 Claude 型号它自己认得出，别的模型就当成没有档位。
       */
      if (relay) {
        const behavesAs = claudeBehavesAs(m)
        return {
          model: claudeCodeModel(m, true),
          label: modelLabel(info, m),
          description: relayDescription(info),
          ...(behavesAs ? { behavesAs } : {})
        }
      }
      const behavesAs = claudeBehavesAs(m)
      const rate = typeof m.rate === 'number' ? ` · ${m.rate}x 积分` : '' // i18n-ignore：写进 Claude Code 的 settings.json，保持原样
      return {
        model: claudeCodeModel(m),
        label: kiroLabel(m),
        description: m.modelId === 'auto' ? '由 Kiro 按任务自动选择模型' : `经 Kiro 本地反代${rate}`, // i18n-ignore：写进 Claude Code 的 settings.json，保持原样
        ...(behavesAs ? { behavesAs } : {})
      }
    })
  }

  await writeJsonFile(file, config)
}

async function claudeCodeApplied(info: ProxyTargetInfo): Promise<boolean> {
  const config: Record<string, unknown> = await readJsonObject(claudeSettingsPath()).catch(() => ({}))
  const env = config.env as Record<string, unknown> | undefined
  const urlMatches = typeof env?.ANTHROPIC_BASE_URL === 'string' && env.ANTHROPIC_BASE_URL === info.anthropicBaseUrl
  // 接供应商时连 Key 一起比：Key 是这个客户端专用的本机 Key，重新生成过就要提示重新写入
  return isRelay(info) ? urlMatches && env?.ANTHROPIC_AUTH_TOKEN === info.apiKey : urlMatches
}

// ============ DeepSeek Harness (dsh) ============
//
// dsh 的配置在 $DSH_HOME（默认 ~/.dsh）下，每个 profile 一份
// profiles/<profile>/cordis.patch.yml。`dsh web` 用的 profile 叫 web。
//
// 为什么另起一个 profile 而不是改 web：
//   官方文档明确写着「A Cordis config override replaces the complete entry config;
//   preserve other providers and fields when editing an existing override」——
//   也就是说这份 YAML 里的 providers 字典是整体替换的，我们要么完整保留用户
//   已有的 provider，要么就会把它们抹掉。本项目没有 YAML 解析库，
//   手写字符串去合并嵌套 YAML 太容易出错，所以走「自己一个 profile」这条路：
//   文件整份归我们，写入即覆盖，还原就删掉，不可能碰坏用户的配置。
//   用户已有的 web profile 完全不动。
//
// 凭证：dsh 没有明文 apiKey 字段（apiKeyEnv 是「引用」，值从凭证库/环境变量取）。
// 官方对本地服务给的办法是把凭证放在 headers 里的 Authorization，
// 和我们给 Codex 写 http_headers 是同一个思路。
//
// 参考：deepseek-harness docs/user/guide/providers.md 与 packages/llm/llm-pi-ai/README.md

/** 我们自己的 profile 名，同时也是 provider id（必须小写） */
const DSH_PROFILE = 'kiro'
const DSH_PROVIDER = 'kiro-manager-lite'

/** 文件归属标记：还原时据此确认这份文件确实是我们写的 */
const DSH_MARKER = '# 由 Kiro Manager Lite 写入' // i18n-ignore：写进 dsh 配置文件，还原时靠它认领文件，不能随语言变

function dshHome(): string {
  return process.env.DSH_HOME?.trim() || path.join(home(), '.dsh')
}

function dshProfilePath(profile: string): string {
  return path.join(dshHome(), 'profiles', profile, 'cordis.patch.yml')
}

/** dsh 是否装过（有 $DSH_HOME 就说明跑过一次） */
function dshInstalled(): boolean {
  return existsSync(dshHome())
}

/**
 * 桌面版用的 profile 名。
 *
 * 这不是猜的：桌面版主进程的启动参数里第二个位置参数就是 profile 目录，
 * 实测是 `~/.dsh/profiles/desktop`（ps 里能直接看到）。
 * 它和命令行版完全不共享配置：只写 CLI 的 profile 的话，desktop 那份还是空的 `[]`，
 * 桌面版会报 `llm-deepseek: no API key for provider route "deepseek-official"`。
 */
const DSH_DESKTOP_PROFILE = 'desktop'

/** 桌面版是否装过（目录由它首次启动时创建） */
function dshDesktopReady(): boolean {
  return existsSync(path.join(dshHome(), 'profiles', DSH_DESKTOP_PROFILE))
}

/** YAML 标量：带空格或特殊字符的值一律加引号，省得踩到 YAML 的隐式类型 */
function yamlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
}

/**
 * dsh 认的推理档位键，是一个**闭集**（schemastery 的字典键枚举）。
 *
 * Kiro 的 gpt-5.6 系列档位里有 none，不在这个集合里。直接写进去
 * 整个 llm-pi-ai 插件会校验失败：
 *   ValidationError: $.providers.x.models[4].reasoningEfforts expected
 *   false | { [key: "off" | "minimal" | ... ] } but got {"none":"none",...}
 * 后果不是「少一个档位」，而是该 entry 整个不激活 → 一个路由都不注册 →
 * 模型选择器里我们的模型全部消失，设置页也只剩内置的 deepseek-official。
 * 这种失败只在 dsh 的启动日志里，界面上什么都看不到，非常难查。
 */
const DSH_EFFORT_KEYS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']

/**
 * 上游档位名 → dsh 的键。
 * 键是选择器里显示的档位名，值是发到线上的拼写，所以 none 可以挂在 minimal 这个槽上，
 * 用户选 minimal，我们照旧把 none 发给上游。
 */
const DSH_EFFORT_KEY_ALIASES: Record<string, string> = { none: 'minimal' }

/**
 * 把上游档位列表映射成 dsh 能接受的 (键, 线上拼写) 对。
 * 映射不到闭集里的一律丢掉——宁可少一个档位，也不能让整个插件不激活。
 * off 由调用方固定输出，这里预占掉避免 YAML 出现重复键。
 */
function dshEfforts(options: string[] | undefined): { key: string; wire: string }[] {
  const used = new Set(['off'])
  const out: { key: string; wire: string }[] = []
  for (const option of options ?? []) {
    const key = DSH_EFFORT_KEY_ALIASES[option] ?? option
    if (!DSH_EFFORT_KEYS.includes(key) || used.has(key)) continue
    used.add(key)
    out.push({ key, wire: option })
  }
  return out
}

/**
 * patch 文件里归我们维护的行 id，其余行一律原样保留。
 *
 * dsh 自己也往这个文件写：界面上改任何设置都会由 config-editor 追加 / 更新一行
 * （实测已经出现过 ui-settings-general 的 welcomeNoticeVersion）。
 * 所以不能整份覆盖，否则每次重新写入都会把用户在 dsh 里的设置清掉。
 */
const DSH_OWNED_IDS = ['agent-default-model', 'llm-pi-ai', 'web-search-deepseek']

/**
 * dsh 的 web_search 由它自己执行：内置搜索后端向 `<baseURL>/messages` 发一个只挂
 * Anthropic 服务端搜索工具（web_search_20250305）的请求，从返回的
 * web_search_tool_result 块里取来源。默认打到 DeepSeek 官方，要 DEEPSEEK_API_KEY。
 * 把它的 baseURL 指到反代，反代用 Kiro 的搜索按同样的格式回，dsh 的搜索就能直接用，
 * 界面里也照常显示来源卡片。
 *
 * 这个后端只认凭证引用（apiKeyEnv），值从 dsh 的凭证文件取，
 * 所以 Key 另写进 $DSH_HOME/.credentials.yaml 的 refs 里，引用名用下面这个。
 */
const DSH_SEARCH_KEY_REF = 'KIRO_MANAGER_LITE_API_KEY'

function dshCredentialsPath(): string {
  return path.join(dshHome(), '.credentials.yaml')
}

/**
 * 在凭证文件的 refs 段里写入 / 删除我们那一个引用，其余内容逐行原样保留。
 *
 * 文件结构固定：顶层只有 version、refs、records 三段，refs 下每行一个 `NAME: value`。
 * dsh 加载时会严格校验，所以只做按行的最小改动；文件不存在时按它的格式新建。
 * dsh 拒绝加载其他用户可读的凭证文件，写完固定成 600。
 */
async function setDshSearchKey(value: string | null): Promise<void> {
  const file = dshCredentialsPath()
  const existing = await readTextIfExists(file)
  if (existing === null && value === null) return
  const keyPattern = new RegExp(`^\\s+${DSH_SEARCH_KEY_REF}\\s*:`)

  const lines = (existing ?? 'version: 1\n').split(/\r?\n/).filter((line) => !keyPattern.test(line))
  const refsIndex = lines.findIndex((line) => /^refs:\s*(\{\s*\})?\s*$/.test(line))

  if (value !== null) {
    const entry = `  ${DSH_SEARCH_KEY_REF}: ${yamlString(value)}`
    if (refsIndex === -1) {
      const versionIndex = lines.findIndex((line) => /^version:/.test(line))
      const at = versionIndex === -1 ? 0 : versionIndex + 1
      lines.splice(at, 0, 'refs:', entry)
    } else {
      lines[refsIndex] = 'refs:'
      lines.splice(refsIndex + 1, 0, entry)
    }
  } else if (refsIndex !== -1) {
    // refs 段被摘空时连段名一起去掉：空的 `refs:` 是 null，dsh 会判为类型错误
    const next = lines[refsIndex + 1]
    if (next === undefined || !/^\s+\S/.test(next)) lines.splice(refsIndex, 1)
  }

  const content = lines.join('\n').replace(/\n*$/, '\n')
  await writeFileAtomic(file, content)
  await fs.chmod(file, 0o600).catch(() => undefined)
}

/**
 * 目标当前是不是接着本地反代。没有接入记录的（升级前写入的）按有没有备份判断：
 * 那时只有本地反代一种接入，有备份就是接着本地反代。
 */
function connectedLocally(target: ProxyClientTarget): boolean {
  const connection = getProxyClientConnection(target)
  return connection ? connection.kind === 'local' : getProxyClientBackup(target) !== null
}

/**
 * 两个 dsh 目标共用这一个引用：另一个还接着本地反代时不能删。
 * 搜索 Key 只给本地反代用（接供应商时搜索走 dsh 自己的默认后端），
 * 所以改接 API反代、或还原时，只要两个都不再接本地反代就删掉。
 */
async function releaseDshSearchKey(target: ProxyClientTarget): Promise<void> {
  const other: ProxyClientTarget = target === 'deepseek' ? 'deepseekApp' : 'deepseek'
  if (connectedLocally(other)) return
  await setDshSearchKey(null)
}

/**
 * 把 patch 文件拆成顶层行。
 *
 * 这个文件是扁平的 YAML 序列，顶层每一行都以行首的 `- ` 开头（缩进的都是子字段），
 * 所以按行首切分就够，不用引入 YAML 解析器（本项目依赖里没有）。
 * 文件开头的注释块和 `[]`（空序列的 flow 写法）都丢掉——头部我们自己重写。
 */
function foreignDshRows(content: string): string[] {
  const rows: string[] = []
  let current: string[] | null = null
  for (const line of content.split(/\r?\n/)) {
    if (/^- /.test(line)) {
      if (current) rows.push(current.join('\n'))
      current = [line]
    } else if (current) {
      current.push(line)
    }
  }
  if (current) rows.push(current.join('\n'))

  return rows
    .map((row) => row.replace(/\s+$/, ''))
    .filter((row) => {
      const id = dshRowId(row)
      // 认不出 id 的行也保留：宁可留一行看不懂的，也不要删掉用户的东西
      return id === null || !DSH_OWNED_IDS.includes(id)
    })
}

/** 取一行 patch 的 id，`- id: x` 和后续缩进行里的 `id: x` 都认 */
function dshRowId(row: string): string | null {
  for (const line of row.split('\n')) {
    const match = /^(?:-\s+)?\s*id:\s*["']?([\w.-]+)/.exec(line)
    if (match) return match[1]
  }
  return null
}

function buildDshConfig(info: ProxyTargetInfo, profile: string, existing?: string | null): string {
  const models = orderedModels(info)

  const modelLines = models.flatMap((m) => {
    const lines = [
      `          - id: ${yamlString(m.modelId)}`,
      `            name: ${yamlString(modelLabel(info, m))}`,
      /*
       * 逐个模型声明，否则全都套用 provider 级的 defaultContextWindow / defaultMaxTokens。
       * maxTokens 在 dsh 里有个副作用（官方字段注释写明）：显式配了它，
       * 它同时就成为该模型的每请求默认输出上限。这正是我们想要的——
       * 值直接来自上游 tokenLimits.maxOutputTokens，就是这个模型的真实能力。
       */
      `            contextWindow: ${modelInputTokens(m)}`,
      `            maxTokens: ${modelOutputTokens(m)}`,
      // 输入类型按上游报的来：不写时 dsh 只当纯文本模型，界面里不能发图片
      `            input: [${modelTakesImages(m) ? '"text", "image"' : '"text"'}]`
    ]
    /*
     * 手写的模型默认不声明档位，Effort 菜单就不出现。
     * off 留空表示「不发这个字段」（官方示例就是这个写法），对我们的反代就是用上游默认。
     */
    const efforts = dshEfforts('effort' in m ? m.effort?.options : undefined)
    if (efforts.length) {
      lines.push('            reasoningEfforts:')
      lines.push('              off:')
      for (const { key, wire } of efforts) {
        lines.push(`              ${key}: ${wire}`)
      }
    }
    return lines
  })

  /*
   * 默认模型指到我们的路由。
   * 不指的话 dsh 仍然用 bundle 层给的 deepseek-official，一发消息就是
   * MISSING_CREDENTIAL（桌面版首次接入最容易踩的就是这个），
   * 用户得自己在模型选择器里翻到 Kiro 那一组才行。
   *
   * agent-default-model 的 config 是 volatile 的：用户在界面上换模型时
   * dsh 会把这一行改掉，属于正常覆盖，不用我们维护。
   */
  const fallbackModel = models[0]
  const defaultModel = models.find((m) => m.modelId === info.model) ?? fallbackModel
  const defaultId = defaultModel ? defaultModel.modelId : info.model
  /*
   * 档位必须是这个模型真的声明过的**键**（不是上游拼写），否则选择器里对不上。
   * 走同一套映射：界面上选了 none 时，写进去的是 minimal。
   */
  const defaultEfforts = dshEfforts(
    defaultModel && 'effort' in defaultModel ? defaultModel.effort?.options : undefined
  )
  const defaultEffort = defaultEfforts.find((e) => e.wire === info.effort)?.key

  return [
    isRelay(info)
      ? `${DSH_MARKER}（API反代：${info.providerName}），在「API反代」页面点「还原」即可撤销` // i18n-ignore：写进 dsh 配置文件的注释，保持原样
      : `${DSH_MARKER}，在「本地反代」页面点「还原」即可撤销`, // i18n-ignore：写进 dsh 配置文件的注释，保持原样
    profile === DSH_DESKTOP_PROFILE
      ? '# 这是 DeepSeek Harness 桌面版读的 profile，改动会被它热重载，一般不用重启' // i18n-ignore：写进 dsh 配置文件的注释，保持原样
      : `# 启动：dsh web --profile ${profile}`, // i18n-ignore：写进 dsh 配置文件的注释，保持原样
    '- id: agent-default-model',
    '  config:',
    `    provider: ${yamlString(DSH_PROVIDER)}`,
    `    model: ${yamlString(defaultId)}`,
    ...(defaultEffort ? [`    reasoningEffort: ${yamlString(defaultEffort)}`] : []),
    '- id: llm-pi-ai',
    '  config:',
    '    providers:',
    `      ${DSH_PROVIDER}:`,
    `        displayName: ${yamlString(info.providerName)}`,
    // 反代（以及本机转发服务）提供的是 /v1/chat/completions
    '        api: openai-completions',
    `        baseURL: ${yamlString(info.openaiBaseUrl)}`,
    /*
     * 凭证走 headers：dsh 的 apiKeyEnv 只是个引用，值要从凭证库或环境变量里取，
     * 我们没法替用户写进那两处；官方对本地服务给的就是 Authorization 这条路。
     */
    '        headers:',
    `          Authorization: ${yamlString(`Bearer ${info.apiKey}`)}`,
    /*
     * 两个必须纠正的请求形状（官方 troubleshooting 里点名的两条）：
     *  - 声明了推理的模型，系统提示会以 role: "developer" 发出，很多网关不认；
     *  - 输出上限默认发 max_completion_tokens，只认 max_tokens 的服务端会拒。
     */
    '        compat:',
    '          supportsDeveloperRole: false',
    '          maxTokensField: max_tokens',
    // 只是兜底：上面每个模型都带了自己的 contextWindow / maxTokens，会盖掉这两个
    `        defaultContextWindow: ${FALLBACK_INPUT_TOKENS}`,
    `        defaultMaxTokens: ${FALLBACK_OUTPUT_TOKENS}`,
    '        models:',
    ...modelLines,
    /*
     * 联网搜索后端指到反代，原因见 DSH_SEARCH_KEY_REF。
     * 接供应商时不写：供应商不会替 dsh 执行搜索，这一行归我们（DSH_OWNED_IDS），
     * 不写就等于把之前本地反代写的那行摘掉，dsh 回到它自己的默认搜索后端。
     */
    ...(isRelay(info)
      ? []
      : [
          '- id: web-search-deepseek',
          '  config:',
          `    apiKeyEnv: ${DSH_SEARCH_KEY_REF}`,
          `    baseURL: ${yamlString(info.openaiBaseUrl)}`
        ]),
    // dsh 自己写进来的行原样接在后面，不能整份覆盖掉用户在它界面里改的设置
    ...foreignDshRows(existing ?? ''),
    ''
  ].join('\n')
}

async function applyDeepseek(info: ProxyTargetInfo): Promise<void> {
  // 安装检测统一在 applyProxyClient 里做（见 detectInstall）
  // 我们自己的 profile，llm-pi-ai 与默认模型两行归我们，其余行保留
  await writeDshProfile(info, DSH_PROFILE)

  /*
   * 默认 profile（web）：`dsh web` 不带 --profile 时读的就是它，用户基本都这么启。
   * 但它可能有用户自己配的 provider，而 providers 是整体替换语义，
   * 没有 YAML 解析器我们没法安全合并，所以只在它不存在、或本来就是我们写的时候才动。
   */
  const webPath = dshProfilePath('web')
  const existing = await readTextIfExists(webPath)
  if (existing === null || existing.includes(DSH_MARKER)) {
    await writeDshProfile(info, 'web')
  }
}

/** 读旧内容 → 重建我们那两行 → 写回，保留 dsh 自己追加的行 */
async function writeDshProfile(info: ProxyTargetInfo, profile: string): Promise<void> {
  const file = dshProfilePath(profile)
  const existing = await readTextIfExists(file)
  // 先写凭证再写 profile：profile 一落地就热重载，那时引用要已经能解析。接供应商时不用搜索 Key（见 buildDshConfig）
  if (!isRelay(info)) await setDshSearchKey(info.apiKey)
  await writeFileAtomic(file, buildDshConfig(info, profile, existing))
}

/**
 * 桌面版：写它自己那份 profile patch。
 *
 * 和 Codex 桌面版不同，这里**不用先退出应用**：
 *  - dsh-hmr 用 chokidar 盯着 profile.patchPath（带 awaitWriteFinish），
 *    文件一落地就热重载，provider 立刻出现在模型选择器里；
 *  - 它自己的「设置 → 模型」页写回这个文件时走的是 yaml 的 parseDocument +
 *    setIn，只替换对应 id 那一行的 config，不会整份覆盖，所以我们的注释和
 *    另一行 patch 都留得住（对比 Codex 桌面版是整份当状态存档回写，必须先杀）。
 */
async function applyDeepseekApp(info: ProxyTargetInfo): Promise<void> {
  // 「装了没」「启动过没」两道检测统一在 applyProxyClient 里做（见 detectInstall）
  await writeDshProfile(info, DSH_DESKTOP_PROFILE)
}

async function dshProfileApplied(profile: string, info: ProxyTargetInfo): Promise<boolean> {
  const content = (await readTextIfExists(dshProfilePath(profile))) ?? ''
  if (!isRelay(info)) return content.includes(DSH_MARKER) && content.includes(info.baseUrl)
  /*
   * 接供应商时地址与 Key 都要对得上：地址是本机转发服务，Key 是这个客户端专用的本机 Key。
   * 不按整行比：dsh 在自己的设置页改到这一行时会用它的 YAML 库重排引号与缩进。
   */
  return content.includes(DSH_MARKER) && content.includes(info.openaiBaseUrl) && content.includes(info.apiKey)
}

const deepseekApplied = (info: ProxyTargetInfo): Promise<boolean> =>
  dshProfileApplied(DSH_PROFILE, info)

const deepseekAppApplied = (info: ProxyTargetInfo): Promise<boolean> =>
  dshProfileApplied(DSH_DESKTOP_PROFILE, info)

/** 桌面版进程名就是 app 名，带空格 */
const deepseekAppRunning = appProbe('deepseekApp', ['-x', 'DeepSeek Harness'])

/**
 * 重启 / 打开桌面版。
 * 热重载已经能让配置生效，这里主要是给「还没开」的情况，以及热重载没赶上时的兜底。
 */
function restartDeepseekApp(): Promise<void> {
  return restartMacApp('DeepSeek Harness', 'deepseekApp', { name: 'DeepSeek Harness' }, deepseekAppRunning, {
    unsupported: t('proxy.restartUnsupportedDeepseek'),
    done: '[Proxy] 已重启 DeepSeek Harness 桌面版' // i18n-ignore：日志（restartMacApp 用它写 log）
  })
}

/** 启动命令：写过默认 profile 就不用带 --profile */
async function dshCommand(): Promise<string> {
  const web = (await readTextIfExists(dshProfilePath('web'))) ?? ''
  /*
   * 只用 npx 跑过、没全局装 dsh 的也算装过（见 detectInstall），这时终端里没有 dsh 命令，
   * 照样用 npx 起，否则「打开终端运行」一打开就是 command not found。
   */
  const dsh = locateCliSync('deepseek').path ? cliInvoke('deepseek', 'dsh') : 'npx -y @deepseek-ai/dsh'
  return web.includes(DSH_MARKER) ? `${dsh} web` : `${dsh} web --profile ${DSH_PROFILE}`
}

// ============ Claude 桌面版（3P 模式） ============
//
// Claude 桌面版有一个「企业网关」模式（官方文档叫 third-party inference / 3P）：
// 打开后所有推理都走自定义端点，不再发给 api.anthropic.com。
// 官方支持的下发方式是 MDM 描述文件，但它同样会读本地的 bootstrap 配置目录，
// 我们写的就是后者——三个文件：
//
//   Claude-3p/claude_desktop_config.json          {"deploymentMode":"3p"}  打开这个模式
//   Claude-3p/configLibrary/<uuid>.json           网关地址、Key、模型列表
//   Claude-3p/configLibrary/_meta.json            指向当前生效的那份配置
//
// 网关必须实现 Anthropic Messages API（POST /v1/messages 流式 + 工具调用），
// 我们的反代本来就实现了，所以这条路不需要额外转换。
//
// 关于模型：桌面版会拿 GET /v1/models 自动发现，但**只显示 ID 看起来像 Claude 的**，
// 我们账号里的 gpt-* 系列会被它过滤掉。所以这里显式写 inferenceModels，
// 既能带上全部模型，也省掉一次发现请求。
//
// 每个条目能配的就 7 个字段（app.asar 里的条目 schema）：
//   name / labelOverride / supports1m / prefer1m / anthropicFamilyTier /
//   isFamilyDefault / maxEffort
// 也就是说：
//  - 档位**可以**配（maxEffort 封顶 + 顶层 defaultModelEffort 定起始档）；
//  - 上下文**不能**按数值配，只有 supports1m 这个 1M 开关，
//    所以 164K / 196K / 256K 那几个模型没法告诉它真实窗口大小；
//  - 输出上限（max output tokens）**没有任何字段**，整个 3P 配置面里都没有。
//    inferenceMaxTokensPerWindow 不是这个东西，那是按时间窗计的用量软上限。
//
// 参考：claude.com/docs/third-party/claude-desktop/gateway

/**
 * 桌面应用写模型列表时共用。
 *
 * 界面里设的默认模型排第一个——这几个客户端的选择器都按写入顺序列，有的还把首项当默认模型。
 * auto（由 Kiro 按任务选模型）紧跟在默认模型后面，让用户在选择器里能直接选到它；
 * 它不是真实模型，所以不能因为上游把它排在列表最前，就让它抢走默认位：
 * 只有用户自己把默认模型设成 auto，它才排第一。
 * 还没刷新过模型列表时，至少把默认模型写进去。
 */
function orderedModels(info: ProxyTargetInfo): KiroModelInfo[] {
  const list: KiroModelInfo[] = info.models.length ? info.models : [{ modelId: info.model }]
  const auto = list.filter((m) => m.modelId === 'auto')
  const real = list.filter((m) => m.modelId !== 'auto')
  const ordered = [
    ...real.filter((m) => m.modelId === info.model),
    ...real.filter((m) => m.modelId !== info.model)
  ]
  if (!auto.length) return ordered
  if (info.model === 'auto') return [...auto, ...ordered]
  return [...ordered.slice(0, 1), ...auto, ...ordered.slice(1)]
}

/**
 * 各客户端模型选择器里的展示名，统一带 Kiro 前缀：客户端自带同名的官方模型（Claude、GPT），
 * 不加前缀分不清哪个走反代。上游名字本身已经以 Kiro 开头（如 Kiro Auto）时不重复加。
 */
function kiroLabel(m: { modelId: string; modelName?: string }): string {
  const name = (m.modelName || kiroDisplayName(m.modelId)).trim()
  return /^kiro\b/i.test(name) ? name : `Kiro ${name}`
}

/** 没拉到输入类型（旧缓存）时按支持图片算：Kiro 的对话模型现在都收图 */
function modelTakesImages(m: KiroModelInfo): boolean {
  return m.inputTypes ? m.inputTypes.includes('IMAGE') : true
}

/**
 * Qoder、ZCode、Kimi Code、Claude 桌面版认的推理档位，四家是同一套，从低到高。
 *  - Qoder：它界面上给的就是这套；
 *  - ZCode、Kimi Code：Kiro GPT 系的 none 在 Anthropic 协议下没有对应写法；
 *  - Claude 桌面版：它内部的闭集，见 claudeMaxEffort 上面的说明。
 * 所以 none 一律不写。
 */
const CLIENT_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']

/** 该模型的档位里客户端认得的那些（按 CLIENT_EFFORTS 过滤，保持模型自己的顺序） */
function clientEfforts(m: KiroModelInfo): string[] {
  return (m.effort?.options ?? []).filter((e) => CLIENT_EFFORTS.includes(e))
}

/** 默认档位：上游标注的默认值在给定档位里就用它，否则取中间那一档 */
function defaultEffortOf(m: KiroModelInfo, efforts: string[]): string {
  return m.effort?.default && efforts.includes(m.effort.default)
    ? m.effort.default
    : efforts[Math.floor(efforts.length / 2)]
}

// ============ WorkBuddy（腾讯） ============
//
// WorkBuddy 是 CodeBuddy 同一套内核的办公版，自定义模型读 ~/.workbuddy/models.json
// （CodeBuddy 读 ~/.codebuddy/models.json，同一份格式）。以下规则读自 WorkBuddy 5.6
// 的 app.asar（WorkbuddyCustomModelsProductProvider 与 isValidLocalCustomModel）：
//
//  - 文件两种形态都认：顶层数组，或 { models: [...], availableModels?: [...] }。
//    availableModels 一旦存在就是白名单，不在里面的模型会被滤掉——
//    所以用户写了它的话，我们的 id 也要加进去，否则写了等于没写。
//  - 条目字段：id（必填，就是请求里的 model）/ name / vendor / url / apiKey /
//    maxInputTokens / maxOutputTokens / supportsToolCall / supportsImages /
//    supportsReasoning / onlyReasoning / reasoning{ defaultEffort, supportedEfforts,
//    canDisableThinking }。类型不对的整条会被丢弃，所以数值一律写 number、开关写 boolean。
//  - url：useCustomProtocol 为 false（默认）时会规整成「以 /chat/completions 结尾」，
//    走的是 OpenAI Chat Completions。我们直接写完整路径，不靠它补。
//  - apiKey 可以是明文。它自己的设置页在加密策略打开时会把 apiKey 改写成 WBEV1 开头的密文，
//    读的时候再解开；我们写明文它照样认。
//  - 它用 fs.watch 盯着这个文件，改完约 1 秒自动重新加载，一般不用重启。
//
// 这个文件用户也会在「设置 → 模型 → 自定义模型」里改，所以只增删我们名下的条目
// （vendor 为 WORKBUDDY_VENDOR 的那些），别的条目和字段原样保留。

/** 我们那批条目的 vendor，也是还原时认领的依据；选择器里会作为厂商名显示 */
const WORKBUDDY_VENDOR = 'Kiro Manager Lite'

const WORKBUDDY_APP_NAME = 'WorkBuddy.app'
const WORKBUDDY_BUNDLE_ID = 'com.tencent.workbuddy.mac'

function workbuddyModelsPath(): string {
  // 和它自己的查找顺序一致：WORKBUDDY_CONFIG_DIR 优先
  const dir = process.env.WORKBUDDY_CONFIG_DIR?.trim()
  return path.join(dir || path.join(home(), '.workbuddy'), 'models.json')
}

interface WorkbuddyDoc {
  /** 原文是顶层数组还是对象包裹，写回时保持原样 */
  shape: 'array' | 'object'
  root: Record<string, unknown>
  models: Record<string, unknown>[]
}

/**
 * 读 models.json。空文件（它首次启动会建一个 0 字节的）当成空列表；
 * 解析失败时报错，绝不能当成空列表把用户配的模型覆盖掉。
 */
async function readWorkbuddyDoc(): Promise<WorkbuddyDoc> {
  const file = workbuddyModelsPath()
  const text = await readTextIfExists(file)
  if (!text || !text.trim()) return { shape: 'object', root: {}, models: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(t('proxy.workbuddyInvalidJson', { file }))
  }
  if (Array.isArray(parsed)) {
    return { shape: 'array', root: {}, models: parsed.filter((m) => m && typeof m === 'object') }
  }
  if (parsed && typeof parsed === 'object') {
    const root = parsed as Record<string, unknown>
    const models = Array.isArray(root.models)
      ? (root.models.filter((m) => m && typeof m === 'object') as Record<string, unknown>[])
      : []
    return { shape: 'object', root, models }
  }
  throw new Error(t('proxy.workbuddyUnknownFormat', { file }))
}

async function writeWorkbuddyDoc(doc: WorkbuddyDoc): Promise<void> {
  const content = doc.shape === 'array' ? doc.models : { ...doc.root, models: doc.models }
  await writeJsonFile(workbuddyModelsPath(), content)
}

const isWorkbuddyOurs = (m: Record<string, unknown>): boolean => m.vendor === WORKBUDDY_VENDOR

function workbuddyModels(info: ProxyTargetInfo): Record<string, unknown>[] {
  return orderedModels(info).map((m) => {
    const efforts = m.effort?.options ?? []
    return {
      id: m.modelId,
      // 加前缀：WorkBuddy 自带同名的 Claude 模型，选择器里得分得清是哪一个
      name: modelLabel(info, m),
      // vendor 是还原时认领条目的依据，接供应商时也不能换成供应商名
      vendor: WORKBUDDY_VENDOR,
      url: `${info.openaiBaseUrl}/chat/completions`,
      apiKey: info.apiKey,
      maxInputTokens: modelInputTokens(m),
      maxOutputTokens: modelOutputTokens(m),
      supportsToolCall: true,
      supportsImages: modelTakesImages(m),
      supportsReasoning: efforts.length > 0,
      ...(efforts.length
        ? {
            // Kiro 的推理模型都能不带档位直接调，所以允许关思考
            onlyReasoning: false,
            reasoning: {
              defaultEffort: defaultEffortOf(m, efforts),
              supportedEfforts: efforts,
              canDisableThinking: true
            }
          }
        : {})
    }
  })
}

async function applyWorkbuddy(info: ProxyTargetInfo): Promise<void> {
  const doc = await readWorkbuddyDoc()
  const ours = workbuddyModels(info)
  const oursIds = new Set(ours.map((m) => m.id as string))
  /*
   * 别人的条目原样留着，只把我们的整批换新。
   * 用户自己加过同 id 的条目（比如也叫 claude-sonnet-4.5）也保留：
   * 它会和我们的在选择器里各占一行，名字前缀能分清。
   */
  const previousIds = new Set(doc.models.filter(isWorkbuddyOurs).map((m) => String(m.id)))
  doc.models = [...doc.models.filter((m) => !isWorkbuddyOurs(m)), ...ours]
  // 有白名单就把我们的 id 补进去，原因见本段开头
  if (doc.shape === 'object' && Array.isArray(doc.root.availableModels)) {
    let list = doc.root.availableModels.filter((id): id is string => typeof id === 'string')
    /*
     * 在本地反代与供应商之间切换时，上一方写进白名单的 id 这次不在了，摘掉，
     * 否则还原时只认得出当时那一方的 id，另一方的会一直留在用户的白名单里。用户原本就有的 id 不动。
     */
    if (isRelay(info) || getProxyClientConnection('workbuddy')?.kind === 'relay') {
      const before = workbuddyOriginalWhitelist(getProxyClientBackup('workbuddy')?.files[0])
      list = list.filter((id) => !previousIds.has(id) || oursIds.has(id) || before.has(id))
    }
    doc.root.availableModels = [...list, ...[...oursIds].filter((id) => !list.includes(id))]
  }
  await writeWorkbuddyDoc(doc)
}

/** 写入前快照里用户自己的白名单；快照不是 JSON（空文件）或没有白名单时为空 */
function workbuddyOriginalWhitelist(backup: ProxyClientBackupFile | undefined): Set<string> {
  const before = new Set<string>()
  try {
    const old = JSON.parse(backup?.content ?? '') as Record<string, unknown>
    if (Array.isArray(old?.availableModels)) old.availableModels.forEach((id) => before.add(String(id)))
  } catch {
    // 快照不是 JSON（空文件）就说明原来没有白名单
  }
  return before
}

/**
 * 还原：只摘掉我们那批条目，白名单里也只摘我们加的 id。
 * 文件原本不存在（或是它建的空文件）、摘完又空了，就恢复成原来的样子。
 */
async function restoreWorkbuddy(backup: ProxyClientBackupFile): Promise<void> {
  const doc = await readWorkbuddyDoc()
  if (!doc.models.some(isWorkbuddyOurs)) return
  const oursIds = new Set(doc.models.filter(isWorkbuddyOurs).map((m) => String(m.id)))
  doc.models = doc.models.filter((m) => !isWorkbuddyOurs(m))
  if (doc.shape === 'object' && Array.isArray(doc.root.availableModels)) {
    // 用户原本就列过的 id 不能摘：以写入前的快照为准
    const before = workbuddyOriginalWhitelist(backup)
    doc.root.availableModels = doc.root.availableModels.filter(
      (id) => !oursIds.has(String(id)) || before.has(String(id))
    )
  }
  const untouched = !doc.models.length && Object.keys(doc.root).every((k) => k === 'models')
  if (untouched && !backup.content.trim()) {
    if (backup.existed) await writeFileAtomic(workbuddyModelsPath(), backup.content)
    else await fs.rm(workbuddyModelsPath(), { force: true })
    return
  }
  await writeWorkbuddyDoc(doc)
}

async function workbuddyApplied(info: ProxyTargetInfo): Promise<boolean> {
  const doc = await readWorkbuddyDoc().catch(() => null)
  const ours = doc?.models.filter(isWorkbuddyOurs) ?? []
  // 接供应商时地址按整串比：本机转发服务与本地反代都在 127.0.0.1，只是端口不同
  const urlMatches = (url: string): boolean =>
    isRelay(info) ? url === `${info.openaiBaseUrl}/chat/completions` : url.startsWith(info.baseUrl)
  // 地址和 Key 都对得上才算接入；Key 被它加密成 WBEV1 密文后没法比对，只看地址
  return (
    ours.length > 0 &&
    ours.every((m) => urlMatches(String(m.url ?? ''))) &&
    ours.some((m) => m.apiKey === info.apiKey || String(m.apiKey ?? '').startsWith('WBEV1'))
  )
}

/**
 * 进程探测：WorkBuddy 的可执行文件名就叫 Electron（没改名），pgrep -x 认不出，
 * 只能按 .app 里的路径匹配。
 */
const workbuddyRunning = appProbe('workbuddy', ['-f', `${WORKBUDDY_APP_NAME}/Contents/MacOS/`])

// ============ Qoder CN（阿里） ============
//
// 自定义模型存在本机 ~/.qoder-cn/settings.json 的 providers 里（不是云端）。规则读自 Qoder CN 0.4.3：
// 界面「设置 → 模型 → 添加模型」交给内置的 qodercli 进程，日志里是 storage=settings.providers；
// 写法照它自己生成的条目：
//  - 键形如 qoder-custom-<uuid>；type 固定 openai-compatible，真正的协议看 protocol（anthropic / openai）；
//  - baseUrl 不带 /v1，它按协议自己拼路径；
//  - models[] 逐个声明 contextWindow / maxOutputTokens / capabilities（vision、thinking 档位）。
//    它自己加的条目输出上限默认 8192，长回答会被截断，所以这里按模型填真实值。
// 能不能用自定义提供方由账号权限决定（日志里的 custom_provider_runtime_access），没登录时不显示。
// 这个文件 Qoder 自己也在写（插件开关、用户加的其它提供方），只增删我们那一个键。

/**
 * 我们那条提供方的键：照它的格式用固定的 uuid，还原时按它认领。
 * 不能另起名字：它的列表接口按 qoder-custom- 前缀识别自定义提供方。
 */
const QODER_PROVIDER_ID = 'qoder-custom-6b1d6f3e-4a7c-4e2b-9f1a-4b6c5a0d1e2f'
const QODER_BUNDLE_ID = 'com.qodercn.app'

function qoderSettingsPath(): string {
  return path.join(home(), '.qoder-cn', 'settings.json')
}

function qoderModels(info: ProxyTargetInfo): Record<string, unknown>[] {
  return orderedModels(info).map((m) => {
    // Qoder 的档位只认 CLIENT_EFFORTS 这几种
    const efforts = clientEfforts(m)
    return {
      model: m.modelId,
      // 加前缀：Qoder 自带同名的 Claude 模型，选择器里得分得清
      displayName: modelLabel(info, m),
      contextWindow: modelInputTokens(m),
      maxOutputTokens: modelOutputTokens(m),
      capabilities: {
        vision: modelTakesImages(m),
        /*
         * 思考模式写 adaptive（按档位自适应），不能只写 enabled。
         * 读自 Qoder 的 worker runtime：modes 含 enabled 时 requiresBudgetForEnabled 默认为 true，
         * 它会要求每次请求带固定的 budgetTokens，没有就在本地直接拒绝——
         * 「Invalid Anthropic thinking configuration … requires an explicit fixed budget」，
         * 请求根本没发到反代，界面只显示「系统发生异常」。
         * Kiro 的模型都是按档位（output_config.effort）控制思考的，正好对应 adaptive；
         * enabled 也留着（以防它有地方只认 enabled），但声明不需要固定预算。
         */
        thinking: efforts.length
          ? {
              modes: ['adaptive', 'enabled'],
              preferredMode: 'adaptive',
              requiresBudgetForEnabled: false,
              supportsEffort: true,
              supportedEffortLevels: efforts
            }
          : { modes: [], supportsEffort: false, supportedEffortLevels: [] }
      }
    }
  })
}

async function applyQoder(info: ProxyTargetInfo): Promise<void> {
  const file = qoderSettingsPath()
  const settings = await readJsonObject(file)
  const providers = isPlainObject(settings.providers) ? settings.providers : {}
  providers[QODER_PROVIDER_ID] = {
    // 两种协议都写不带 /v1 的根地址：它按协议自己拼路径
    baseUrl: info.anthropicBaseUrl,
    apiKey: info.apiKey,
    type: 'openai-compatible',
    /*
     * 走 Anthropic 协议：Kiro 的模型以 Claude 为主，推理档位、工具调用这条路最完整；GPT 等模型反代照样能转。
     * 接供应商时供应商不支持 Anthropic 才退到 OpenAI。
     */
    protocol: targetProtocol('qoder', info.protocols) === 'openai' ? 'openai' : 'anthropic',
    authType: 'api-key',
    model: info.model,
    models: qoderModels(info)
  }
  settings.providers = providers
  // 文件里有 API Key，和它自己写的一样只给本人读写
  await writeJsonFile(file, settings, { mode600: true })
}

/** 只摘我们那一条；摘完 providers 空了就连键一起删，回到它没加过自定义模型时的样子 */
async function restoreQoder(): Promise<void> {
  const file = qoderSettingsPath()
  const settings = await readJsonObject(file)
  const providers = settings?.providers as Record<string, unknown> | undefined
  if (!settings || !providers || typeof providers !== 'object' || !(QODER_PROVIDER_ID in providers)) return
  delete providers[QODER_PROVIDER_ID]
  if (!Object.keys(providers).length) delete settings.providers
  await writeJsonFile(file, settings, { mode600: true })
}

async function qoderApplied(info: ProxyTargetInfo): Promise<boolean> {
  const settings = await readJsonObject(qoderSettingsPath()).catch(() => null)
  const ours = (settings?.providers as Record<string, Record<string, unknown>> | undefined)?.[QODER_PROVIDER_ID]
  return !!ours && ours.baseUrl === info.anthropicBaseUrl && ours.apiKey === info.apiKey
}

/** 可执行文件名同样没改（Electron 默认名），按 .app 里的路径匹配 */
const qoderRunning = appProbe('qoder', ['-f', 'Qoder CN.app/Contents/MacOS/'])

// ============ ZCode（智谱） ============
//
// 自定义供应商存在本机 ~/.zcode/v2/provider_config.json（Windows 同样在用户目录下）。规则读自 ZCode 3.14.4：
//  - providerConfigRules.providerRules[]：group 固定 standard-personal（「个人供应商」），
//    access 写 api-key 并直接带 apiKey（个人供应商的 key 就存在这份文件里，不进 credentials.json）；
//    api.type 选 anthropic-messages，baseUrl 不带 /v1——它按协议固定拼 /v1/messages。
//  - personalModelIds 是模型列表；界面直接显示模型 id，没有单独的显示名，所以 Kiro 只能体现在供应商名上。
//  - modelConfigRules.manualProviderModelRules[]：按 providerId + modelId 逐个声明上下文、输入能力、
//    输出上限和推理档位。字段是严格校验的（多一个键整份配置都不认），只写它手动配置允许的那几项。
//  - 档位怎么落到请求体由 reasoningLevel.map 表达式决定；Kiro 的模型都是 output_config.effort 控制思考，
//    和它内置给 Claude 5 系的写法一致。
//  - 它会定时轮询这份文件，写完一般不用重启。
// 这个文件 ZCode 自己也在写（用户在设置里加的供应商、排序），只增删我们那一个 providerId。

const ZCODE_PROVIDER_ID = 'kiro-manager-lite'
const ZCODE_BUNDLE_ID = 'dev.zcode.app'

/**
 * 和 ZCode 自己找主目录的顺序一致：ZCODE_DESKTOP_HOME_DIR → HOME → USERPROFILE。
 * Windows 上装了 Git Bash 等工具的人常设了 HOME，它就以 HOME 为准，只用 os.homedir()（USERPROFILE）会写错地方。
 */
function zcodeConfigPath(): string {
  const root =
    process.env.ZCODE_DESKTOP_HOME_DIR?.trim() || process.env.HOME?.trim() || process.env.USERPROFILE?.trim() || home()
  return path.join(root, '.zcode', 'v2', 'provider_config.json')
}

/** 拿到 config 下的各层，缺哪层补哪层；结构不对（被手改坏）时按空的处理，不覆盖成别的类型 */
function zcodeSections(doc: Record<string, unknown>): {
  config: Record<string, unknown>
  order: unknown[]
  providers: Record<string, unknown>[]
  manualModels: Record<string, unknown>[]
} {
  const obj = (v: unknown): Record<string, unknown> => (isPlainObject(v) ? v : {})
  const config = obj(doc.config)
  const providerRules = obj(config.providerConfigRules)
  const modelRules = obj(config.modelConfigRules)
  if (!Array.isArray(config.providerOrder)) config.providerOrder = []
  if (!Array.isArray(providerRules.providerRules)) providerRules.providerRules = []
  if (!Array.isArray(modelRules.providerModelRules)) modelRules.providerModelRules = []
  if (!Array.isArray(modelRules.manualProviderModelRules)) modelRules.manualProviderModelRules = []
  config.providerConfigRules = providerRules
  config.modelConfigRules = modelRules
  doc.schemaVersion ??= 1
  doc.config = config
  return {
    config,
    order: config.providerOrder as unknown[],
    providers: providerRules.providerRules as Record<string, unknown>[],
    manualModels: modelRules.manualProviderModelRules as Record<string, unknown>[]
  }
}

/** 把我们名下的条目全部摘掉（重写前、还原时共用），别人的原样保留 */
function dropZcodeEntries(doc: Record<string, unknown>): boolean {
  const { config, providers, manualModels } = zcodeSections(doc)
  const before = providers.length + manualModels.length + (config.providerOrder as unknown[]).length
  config.providerOrder = (config.providerOrder as unknown[]).filter((id) => id !== ZCODE_PROVIDER_ID)
  const ruleSets = config.providerConfigRules as Record<string, unknown>
  ruleSets.providerRules = providers.filter((r) => r?.providerId !== ZCODE_PROVIDER_ID)
  const modelSets = config.modelConfigRules as Record<string, unknown>
  modelSets.manualProviderModelRules = manualModels.filter((r) => r?.providerId !== ZCODE_PROVIDER_ID)
  modelSets.providerModelRules = (modelSets.providerModelRules as Record<string, unknown>[]).filter(
    (r) => r?.providerId !== ZCODE_PROVIDER_ID
  )
  const after =
    (ruleSets.providerRules as unknown[]).length +
    (modelSets.manualProviderModelRules as unknown[]).length +
    (config.providerOrder as unknown[]).length
  return after !== before
}

function zcodeModelRule(m: KiroModelInfo): Record<string, unknown> {
  // 和 Qoder 一样只写 CLIENT_EFFORTS 这几档
  const efforts = clientEfforts(m)
  return {
    providerId: ZCODE_PROVIDER_ID,
    modelId: m.modelId,
    config: {
      enabled: true,
      properties: {
        contextWindow: modelInputTokens(m),
        supportsJsonSchemaOutput: false,
        // 不声明原生搜索：它会改走自己的搜索工具，反代那边的服务端搜索走不到
        supportsNativeWebSearch: false,
        supportsMidConversationSystem: false,
        inputFormat: { supportsImage: modelTakesImages(m), supportsVideo: false, supportsPdf: false }
      },
      optionSpecs: {
        /*
         * 有档位的按档位写 effort；没有档位的只给一个 disabled、映射为空对象（不往请求里加思考参数）。
         * 不能整个省掉：省掉就落到它的兜底规则 [disabled, enabled]，选 enabled 会给不支持档位的模型发 effort=high。
         */
        reasoningLevel: efforts.length
          ? {
              values: efforts,
              map: '{"thinking": {"type": "adaptive"}, "output_config": {"effort": reasoningLevel}}'
            }
          : { values: ['disabled'], map: '{}' },
        maxOutputTokens: { max: modelOutputTokens(m) }
      }
    }
  }
}

async function applyZcode(info: ProxyTargetInfo): Promise<void> {
  const file = zcodeConfigPath()
  const doc = await readJsonObject(file)
  dropZcodeEntries(doc)
  const { order, providers, manualModels } = zcodeSections(doc)
  const models = orderedModels(info)
  order.push(ZCODE_PROVIDER_ID)
  providers.push({
    providerId: ZCODE_PROVIDER_ID,
    // ZCode 只有模型 ID，API 反代在供应商名上标识来源。
    providerName: isRelay(info) ? relayDisplayName(info.providerName) : info.providerName,
    config: {
      group: 'standard-personal',
      access: { type: 'api-key', apiKey: info.apiKey },
      // Anthropic 协议：Kiro 的模型以 Claude 为主，推理档位、工具调用这条路最完整；GPT 等模型反代照样能转
      api: { type: 'anthropic-messages', baseUrl: info.anthropicBaseUrl },
      personalModelIds: models.map((m) => m.modelId),
      modelOrder: models.map((m) => m.modelId)
    }
  })
  manualModels.push(...models.map(zcodeModelRule))
  // 文件里有 API Key，和它自己写的一样只给本人读写
  await writeJsonFile(file, doc, { mode600: true })
}

async function restoreZcode(): Promise<void> {
  const file = zcodeConfigPath()
  const doc = await readJsonObject(file)
  if (!doc || !dropZcodeEntries(doc)) return
  await writeJsonFile(file, doc, { mode600: true })
}

async function zcodeApplied(info: ProxyTargetInfo): Promise<boolean> {
  const doc = await readJsonObject(zcodeConfigPath()).catch(() => null)
  if (!doc) return false
  const ours = zcodeSections(doc).providers.find((r) => r?.providerId === ZCODE_PROVIDER_ID)
  const cfg = ours?.config as { access?: { apiKey?: string }; api?: { baseUrl?: string } } | undefined
  return !!cfg && cfg.api?.baseUrl === info.anthropicBaseUrl && cfg.access?.apiKey === info.apiKey
}

const zcodeRunning = appProbe('zcode', ['-f', 'ZCode.app/Contents/MacOS/ZCode'])

// ============ Kimi Code（月之暗面） ============
//
// 配置在 ~/.kimi-code/config.toml（KIMI_CODE_HOME 可改），规则读自 Kimi Code 桌面版 1.0.4：
//  - [providers."<id>"]：type 可选 anthropic / openai / kimi / google-genai / openai_responses / vertexai，
//    键名是 snake_case（它读进来再转驼峰）：base_url、api_key、custom_headers……
//    走 anthropic：它用官方 Anthropic SDK，base_url 不带 /v1，SDK 自己拼 /v1/messages。
//  - [models."<provider>/<model>"]：provider、model、max_context_size（必填）、max_output_size、display_name、
//    capabilities（thinking / always_thinking / image_in / tool_use…）、support_efforts、default_effort、
//    adaptive_thinking。adaptive_thinking = true 时它发 thinking.type=adaptive + output_config.effort，
//    正是 Kiro 的模型认的写法；不写的话它按模型名猜，猜不中就退回 budget_tokens 那一套。
//  - 它自己改设置时会把整份 TOML 重新序列化（注释、标记行都会丢），
//    所以不用标记包裹，而是按表头前缀认领：[providers."kiro-manager-lite"] 和 [models."kiro-manager-lite/…"]。
//  - 只在启动时读配置，改完要重启。
// 不动 default_model：那是用户自己选的默认模型，在它的模型选择器里切到 Kiro 前缀的即可。
//
// 联网搜索另走一条线：它的 WebSearch 不经过模型供应商，而是用 Kimi 账号的登录凭证直连 Moonshot 搜索服务，
// 免费套餐一律 403。[services.moonshot_search] 配了 base_url 就优先用它，所以指到反代的 /kimi/search。
// 只接管 search 不碰 moonshot_fetch：抓网页失败时它自己会退回本地抓取，不受套餐影响。
// 它的托管登录刷新模型列表时只回写 providers / models / default_model / thinking，不会覆盖 services。

const KIMI_PROVIDER_ID = 'kiro-manager-lite'
const KIMI_BUNDLE_ID = 'com.kimi.code.desktop'

function kimiConfigPath(): string {
  const dir = process.env.KIMI_CODE_HOME?.trim()
  return path.join(dir || path.join(home(), '.kimi-code'), 'config.toml')
}

/**
 * 表头是不是我们的：providers 下我们那一张（含它可能补的子表）、models 下 kiro-manager-lite/ 开头的，
 * 以及搜索服务那张（含 custom_headers 之类的子表）。
 * 搜索服务那张表名是固定的，不带我们的前缀：用户原先若自己配过它，写入时会被我们接管，
 * 还原靠写入前的快照放回（见 restoreKimi）。
 */
function isKimiOurHeader(line: string): boolean {
  const header = line.trim()
  return (
    header.startsWith(`[providers."${KIMI_PROVIDER_ID}"]`) ||
    header.startsWith(`[providers."${KIMI_PROVIDER_ID}".`) ||
    header.startsWith(`[models."${KIMI_PROVIDER_ID}/`) ||
    isKimiSearchHeader(header)
  )
}

const KIMI_SEARCH_HEADER = '[services.moonshot_search]'

/** （已 trim 的）表头是不是搜索服务那张表或它的子表 */
function isKimiSearchHeader(header: string): boolean {
  return header === KIMI_SEARCH_HEADER || header.startsWith('[services.moonshot_search.')
}

/** 从一段 TOML 里取出 [services.moonshot_search] 及其子表的原文；没有就是空串 */
function kimiSearchSection(content: string): string {
  const out: string[] = []
  let inside = false
  for (const line of content.split(/\r?\n/)) {
    if (/^\s*\[/.test(line)) inside = isKimiSearchHeader(line.trim())
    if (inside) out.push(line)
  }
  return out.join('\n').trimEnd()
}

/** 摘掉我们名下的所有表，其余逐行原样保留 */
function dropKimiSections(content: string): string {
  const newline = eolOf(content)
  const out: string[] = []
  let skipping = false
  for (const line of content ? content.split(/\r?\n/) : []) {
    if (/^\s*\[/.test(line)) skipping = isKimiOurHeader(line)
    if (!skipping) out.push(line)
  }
  return out.join(newline).trimEnd()
}

function tomlStringArray(values: string[]): string {
  return `[ ${values.map((v) => `"${tomlString(v)}"`).join(', ')} ]`
}

/**
 * 我们那张 provider 表的 type 与地址。
 * 本地反代固定走 anthropic；接供应商时按供应商支持的协议依次选 anthropic → openai_responses → openai，
 * 后两种用官方 OpenAI SDK，base_url 要带 /v1。
 */
function kimiProvider(info: ProxyTargetInfo): { type: string; baseUrl: string } {
  const protocol = isRelay(info) ? targetProtocol('kimi', info.protocols) : 'anthropic'
  if (protocol === 'responses') return { type: 'openai_responses', baseUrl: info.openaiBaseUrl }
  if (protocol === 'openai') return { type: 'openai', baseUrl: info.openaiBaseUrl }
  return { type: 'anthropic', baseUrl: info.anthropicBaseUrl }
}

function kimiSections(info: ProxyTargetInfo): string {
  const provider = kimiProvider(info)
  const lines: string[] = [
    `[providers."${KIMI_PROVIDER_ID}"]`,
    `type = "${provider.type}"`,
    `base_url = "${tomlString(provider.baseUrl)}"`,
    `api_key = "${tomlString(info.apiKey)}"`
  ]
  // 联网搜索由反代代为执行（见本段开头）；接供应商时不接管，用户原来的设置留着（见 applyKimi）
  if (!isRelay(info)) {
    lines.push(
      '',
      KIMI_SEARCH_HEADER,
      `base_url = "${tomlString(`${info.baseUrl}/kimi/search`)}"`,
      `api_key = "${tomlString(info.apiKey)}"`
    )
  }
  for (const m of orderedModels(info)) {
    // 只写它界面上认的 CLIENT_EFFORTS 这几档
    const efforts = clientEfforts(m)
    const capabilities = [
      // 有档位才声明能思考；没档位的模型反代控制不了思考，声明了也只是个摆设开关
      ...(efforts.length ? ['thinking'] : []),
      ...(modelTakesImages(m) ? ['image_in'] : []),
      'tool_use'
    ]
    const defaultEffort = defaultEffortOf(m, efforts)
    lines.push(
      '',
      `[models."${KIMI_PROVIDER_ID}/${tomlString(m.modelId)}"]`,
      `provider = "${KIMI_PROVIDER_ID}"`,
      `model = "${tomlString(m.modelId)}"`,
      // 加前缀：它自带 Kimi 的模型，选择器里得分得清哪些走反代
      `display_name = "${tomlString(modelLabel(info, m))}"`,
      `max_context_size = ${modelInputTokens(m)}`,
      `max_output_size = ${modelOutputTokens(m)}`,
      `capabilities = ${tomlStringArray(capabilities)}`
    )
    if (efforts.length) {
      lines.push(
        `support_efforts = ${tomlStringArray(efforts)}`,
        `default_effort = "${defaultEffort}"`,
        'adaptive_thinking = true'
      )
    }
  }
  return lines.join('\n')
}

/**
 * 接供应商时搜索服务那张表该是什么样：当前文件里是用户自己的（不指向 /kimi/search）就原样留着；
 * 是本地反代写的，就换回写入前快照里用户原来的那段（和 restoreKimi 同一套规则），都没有就不要这张表。
 */
function kimiUserSearch(current: string, original: string | null): string {
  const now = kimiSearchSection(current)
  if (now && !now.includes('/kimi/search')) return now
  const saved = original ? kimiSearchSection(original) : ''
  return saved.includes('/kimi/search') ? '' : saved
}

async function applyKimi(info: ProxyTargetInfo, original: string | null): Promise<void> {
  const file = kimiConfigPath()
  const current = (await readTextIfExists(file)) ?? ''
  // dropKimiSections 连搜索服务那张表一起摘掉；接供应商时再把用户自己的那段放回来
  const kept = [dropKimiSections(current), isRelay(info) ? kimiUserSearch(current, original) : '']
    .filter(Boolean)
    .join('\n\n')
  const content = `${kept ? `${kept}\n\n` : ''}${kimiSections(info)}\n`
  await writeFileAtomic(file, content)
  // 文件里有 API Key，只给本人读写
  await fs.chmod(file, 0o600).catch(() => undefined)
}

/**
 * 摘掉我们的表；写入前用户自己配过搜索服务的，把那段原文放回去。
 * 其余部分以当前文件为准（不整份用快照盖回），写入后用户在 Kimi 里改的设置不会丢。
 */
async function restoreKimi(original: string | null): Promise<void> {
  const file = kimiConfigPath()
  const content = await readTextIfExists(file)
  if (content === null) return
  const kept = dropKimiSections(content)
  // 快照只在首次写入时拍；万一拍到的已经是我们写的（指向 /kimi/search），就不算用户的
  const saved = original ? kimiSearchSection(original) : ''
  const userSearch = saved.includes('/kimi/search') ? '' : saved
  const next = [kept, userSearch].filter(Boolean).join('\n\n')
  if (next === content.trimEnd()) return
  await writeFileAtomic(file, next ? `${next}\n` : '')
}

async function kimiApplied(info: ProxyTargetInfo): Promise<boolean> {
  const content = (await readTextIfExists(kimiConfigPath())) ?? ''
  // 只看我们那张 provider 表里的地址和 Key：它重新序列化后空格、引号风格可能变，按值比对
  const lines = content.split(/\r?\n/)
  const start = lines.findIndex((l) => l.trim() === `[providers."${KIMI_PROVIDER_ID}"]`)
  if (start < 0) return false
  const body: string[] = []
  for (const line of lines.slice(start + 1)) {
    if (/^\s*\[/.test(line)) break
    body.push(line)
  }
  const value = (key: string): string | undefined => {
    const pattern = new RegExp(`^\\s*${key}\\s*=\\s*["']([^"']*)["']`)
    return body.map((l) => l.match(pattern)?.[1]).find((v) => v !== undefined)
  }
  return value('base_url') === kimiProvider(info).baseUrl && value('api_key') === info.apiKey
}

// 同一台机器上常常还装着 Kimi.app（聊天版），按完整路径匹配，别认错
const kimiRunning = appProbe('kimi', ['-f', 'Kimi Code.app/Contents/MacOS/Kimi Code'])

// ============ Windows：检测运行状态、正常退出、重新打开 ============
//
// macOS 靠 bundle id 和 AppleScript；Windows 没有这一套，按可执行文件的完整路径来认进程：
// 只按进程名会撞车（Claude 桌面版和 Claude Code CLI 都叫 claude.exe）。
// Electron 应用一个实例有十来个同名进程（渲染、GPU…），都在同一个安装目录下，按目录前缀一起认。

/** PowerShell 单引号字符串转义：' → '' */
function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

/**
 * 安装根目录：同一个应用的所有进程都在它下面。
 * Squirrel 类（Claude）真正运行的是 app-<版本>\ 里的程序，Qoder 是 .qoder-versions\<版本>\，
 * 定位到的可能是外层的启动器，所以往上收一层到安装根。
 */
function winInstallRoot(exe: string): string {
  let dir = path.dirname(exe)
  const base = path.basename(dir).toLowerCase()
  if (base === 'app' || base.startsWith('app-')) dir = path.dirname(dir)
  if (path.basename(path.dirname(dir)).toLowerCase() === '.qoder-versions') dir = path.dirname(path.dirname(dir))
  return dir
}

/** 跑一次 PowerShell 列出进程路径；失败返回空列表，不抛错 */
async function queryWinProcessPaths(): Promise<string[]> {
  let paths: string[] = []
  try {
    const out = await run(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        // 输出强制 UTF-8：默认走系统代码页（中文系统是 GBK），Node 按 UTF-8 解码，
        // 用户名带中文时安装路径会乱码，进程永远匹配不上，按钮一直显示「打开」
        '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-Process | Where-Object { $_.Path } | ForEach-Object { $_.Path }'
      ],
      10_000
    )
    // 大小写由 isWinAppProcess 统一处理，这里只去空行
    paths = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  } catch {
    paths = []
  }
  return paths
}

/**
 * 是不是这个应用的进程：同名 exe，且在同一个安装根下。
 * 两边都转小写再比：Windows 路径不区分大小写，盘符和各级目录的大小写取决于谁给的值
 * （Get-Process 给的和我们检测到的安装路径经常不一致），不统一会把在跑的进程判成没在跑。
 */
function isWinAppProcess(procPath: string, exe: string): boolean {
  const proc = procPath.toLowerCase()
  const root = winInstallRoot(exe).replace(/[\\/]+$/, '').toLowerCase() + '\\'
  return proc.startsWith(root) && path.basename(proc) === path.basename(exe).toLowerCase()
}

async function winAppRunning(target: ProxyClientTarget): Promise<boolean> {
  const exe = (await locateClient(target)).path
  if (!exe) return false
  return (await winProcessPaths(queryWinProcessPaths)).some((p) => isWinAppProcess(p, exe))
}

/**
 * 生成桌面应用的「是否在运行」探测：Windows 按安装路径认进程（见 winAppRunning），
 * macOS 用 pgrep（没匹配到时退出码非零、run 会 reject），其余平台一律当没在跑。
 * 各应用只差 pgrep 的参数：进程名能认准的用 -x 精确匹配，可执行文件没改名（Electron）的按 .app 里的路径 -f 匹配。
 */
function appProbe(target: ProxyClientTarget, pgrepArgs: string[]): () => Promise<boolean> {
  return async () => {
    if (process.platform === 'win32') return winAppRunning(target)
    if (process.platform !== 'darwin') return false
    try {
      await run('pgrep', pgrepArgs, 5_000)
      return true
    } catch {
      return false
    }
  }
}

/**
 * 跑一段 PowerShell 脚本，经 -EncodedCommand（UTF-16LE base64）传入。
 *
 * 多行脚本不能直接走 -Command：Windows 把各个参数拼成一整条命令行，
 * 里面的换行和引号会被重新解析，脚本容易被截断或改意思。编码后只剩 base64，没有这个问题。
 */
function runPowerShell(script: string, timeout: number): Promise<string> {
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], timeout)
}

/**
 * Windows 上退出一个应用。整套流程放进一次 PowerShell 调用里完成。
 *
 * 为什么不在 Node 这边循环轮询：PowerShell 冷启动约一秒，轮询十几次就要等十几秒，
 * 点「重启」会明显卡住。所以关闭、等待、兜底收尾都交给同一段脚本，只付一次启动开销。
 *
 * 为什么先 CloseMainWindow 再兜底 Kill：前者等于点窗口的关闭按钮，应用能正常收尾
 * （保存会话、落库），有未保存内容时还会自己弹确认框。但 WorkBuddy、Qoder 这些
 * 关闭按钮是「缩到托盘」的应用，窗口关了进程还在，等下去也不会退出，
 * 只能在给足收尾时间后结束进程树——配置早在重启之前就写好落盘了，这一步不会丢我们的改动。
 *
 * 返回 PowerShell 最后一行的结论：closed（正常退出）/ killed（兜底结束）/ failed（没能结束）。
 */
async function quitWinApp(exe: string): Promise<string> {
  const root = winInstallRoot(exe).replace(/[\\/]+$/, '') + '\\'
  const name = path.basename(exe, path.extname(exe))
  const script = [
    `$root = ${psQuote(root)}`,
    `$procs = @(Get-Process -Name ${psQuote(name)} -ErrorAction SilentlyContinue |`,
    '  Where-Object { $_.Path -and $_.Path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) })',
    "if ($procs.Count -eq 0) { 'closed'; exit }",
    // 先让有主窗口的那个正常关闭；托盘类应用这一步只会隐藏窗口
    '$procs | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { [void]$_.CloseMainWindow() }',
    // 最多等 6 秒，够它保存会话；期间进程自己退了就直接返回
    'for ($i = 0; $i -lt 12; $i++) {',
    '  Start-Sleep -Milliseconds 500',
    '  $alive = @($procs | Where-Object { -not $_.HasExited })',
    "  if ($alive.Count -eq 0) { 'closed'; exit }",
    '}',
    // 还活着就是缩到托盘了：结束整棵进程树（Electron 一个实例有十来个子进程）
    '$alive = @($procs | Where-Object { -not $_.HasExited })',
    '$alive | ForEach-Object { & taskkill.exe /PID $_.Id /T /F 2>&1 | Out-Null }',
    'Start-Sleep -Milliseconds 500',
    '$alive = @($alive | Where-Object { -not $_.HasExited })',
    "if ($alive.Count -eq 0) { 'killed' } else { 'failed' }"
  ].join('\n')
  const out = await runPowerShell(script, 20_000).catch(() => 'failed')
  return out.trim().split(/\r?\n/).pop()?.trim() || 'failed'
}

/**
 * Windows 上重启 / 打开桌面应用。
 * 没在运行就只是打开；在运行先退出（见 quitWinApp），退不掉才报错让用户手动处理。
 *
 * 退出检测与关闭合并到 quitWinApp 一次 PowerShell 调用里完成：
 * 脚本开头如果没有匹配进程就直接返回 'closed'，等效于"没在运行就跳过"。
 * 避免先查一次进程（winAppRunning）再退一次的两次 PowerShell 冷启动（各约 1 秒），
 * 省去一半等待时间，点「重启」不会明显卡顿。
 */
async function restartWinApp(label: string, target: ProxyClientTarget): Promise<void> {
  const exe = await requireApp(target)
  const result = await quitWinApp(exe)
  if (result === 'failed') {
    throw new Error(t('proxy.quitFailedTray', { name: label }))
  }
  if (result === 'killed') log('info', `[Proxy] ${label} 关闭窗口后仍在托盘运行，已结束其进程`)
  // 退出后清除进程缓存，下次查要拿最新的
  resetRunningCache()
  // 脱离父进程：关掉本应用不会把它带走；环境变量要清掉本应用的 Electron 变量（见 childEnv）
  // 等 spawn 事件确认真的拉起来了再报成功；ChildProcess 的 error 不监听会变成主进程未捕获异常
  await new Promise<void>((resolve, reject) => {
    const child = spawn(exe, [], { detached: true, stdio: 'ignore', env: cleanChildEnv(), cwd: path.dirname(exe) })
    child.once('error', (err) => reject(new Error(t('proxy.launchFailed', { name: label, error: err.message }))))
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
  log('info', `[Proxy] 已重启 ${label}：${exe}`)
}

/**
 * 重启 / 打开一个桌面应用（Windows 走 restartWinApp）。
 * 用 AppleScript 正常退出，让它自己收尾（保存会话、落库），不直接杀进程；
 * 有未保存的文件时应用会自己弹确认框，不会丢东西。
 * @param app AppleScript 里怎么指代它：按 bundle id，或按应用名
 * @param texts 个别应用自己的提示文案，不传就用下面的通用说法
 */
async function restartMacApp(
  label: string,
  target: ProxyClientTarget,
  app: { id: string } | { name: string },
  running: () => Promise<boolean>,
  texts: { unsupported?: string; stuck?: string; done?: string } = {}
): Promise<void> {
  if (process.platform === 'win32') return restartWinApp(label, target)
  if (process.platform !== 'darwin') {
    throw new Error(texts.unsupported ?? t('proxy.restartUnsupported', { name: label }))
  }
  const appPath = await requireApp(target)
  if (await running()) {
    const scriptTarget = 'id' in app ? `application id "${app.id}"` : `application "${app.name}"`
    await run('osascript', ['-e', `tell ${scriptTarget} to quit`]).catch(() => undefined)
    for (let i = 0; i < 24; i++) {
      if (!(await running())) break
      await sleep(500)
    }
    if (await running()) throw new Error(texts.stuck ?? t('proxy.quitFailed', { name: label }))
  }
  await run('open', [appPath])
  log('info', texts.done ?? `[Proxy] 已重启 ${label}`)
}

// ============ VS Code（Copilot 的自定义端点） ============
//
// VS Code 1.13x 自带的 Copilot 扩展有一个 vendor = "customendpoint" 的模型提供方，
// 配置写在用户目录的 chatLanguageModels.json：一个数组，每项是一组模型（provider group）。
// 以下规则全部读自 VS Code 自带的 copilot 扩展（dist/extension.js 与 package.json）：
//
//  - url：写到具体路径（/chat/completions、/responses、/v1/messages）就原样用；
//    只写 host 时会补成 host/v1/chat/completions。我们写完整路径，不靠它猜。
//  - apiKey 是 secret 字段，只认 ${input:chat.lm.secret.xxx} 这种引用，真值在 VS Code
//    加密的 SecretStorage（钥匙串）里。**直接写明文不生效**：它会把明文当引用名去查，
//    查不到就当没填。那个存储是 Electron safeStorage 加密的，我们从外面写不进去。
//  - 绕开的办法：模型级的 requestHeaders。customendpoint 专门把 Authorization 从保留头里
//    放开了（_overridableReservedAuthHeaders），设了它就不再加自己的鉴权头
//    （_hasUserAuthHeader）。所以 Key 放进每个模型的 requestHeaders.Authorization，
//    分组上不写 apiKey，整份配置就能全自动写好，用户什么都不用填。
//  - 上下文 / 输出 / 视觉 / 工具 / 推理档位都能按模型配，值全部来自账号拉回的模型列表。
//
// 这个文件 VS Code 自己也会写（用户在「管理语言模型」里加分组时），所以：
// 只增删我们名下的那一组，别的组原样保留；还原也只摘掉我们那一组，不整份覆盖。

/** 我们那一组的名字，也是还原时认领的依据 */
const VSCODE_GROUP = 'Kiro Manager Lite'

function vscodeUserDir(): string {
  if (process.platform === 'darwin') {
    return path.join(home(), 'Library', 'Application Support', 'Code', 'User')
  }
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(home(), 'AppData', 'Roaming'), 'Code', 'User')
  }
  return path.join(home(), '.config', 'Code', 'User')
}

function vscodeModelsPath(): string {
  return path.join(vscodeUserDir(), 'chatLanguageModels.json')
}

/**
 * chatLanguageModels.json 读成数组。
 * VS Code 写的是标准 JSON（带制表符缩进），但用户可能手改加了注释或尾逗号——
 * 那种情况解析失败时报错，绝不能当成空数组把用户的配置覆盖掉。
 */
async function readVscodeGroups(): Promise<Record<string, unknown>[]> {
  const text = await readTextIfExists(vscodeModelsPath())
  if (!text || !text.trim()) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(t('proxy.vscodeInvalidJson', { file: vscodeModelsPath() }))
  }
  if (!Array.isArray(parsed)) throw new Error(t('proxy.vscodeNotArray', { file: vscodeModelsPath() }))
  return parsed.filter((item) => item && typeof item === 'object') as Record<string, unknown>[]
}

async function writeVscodeGroups(groups: Record<string, unknown>[]): Promise<void> {
  // 和 VS Code 自己写出来的格式保持一致（制表符缩进），用户打开对比时不会一整份都是 diff
  await writeJsonFile(vscodeModelsPath(), groups, { indent: '\t' })
}

/** 我们那一组的模型条目：字段名与取值范围照 customendpoint 的 JSON Schema */
function vscodeModels(info: ProxyTargetInfo): Record<string, unknown>[] {
  // 默认模型在前、auto 紧随其后：VS Code 选择器里同组按配置顺序列
  return orderedModels(info).map((m) => {
    const efforts = 'effort' in m ? (m.effort?.options ?? []) : []
    const inputTypes = 'inputTypes' in m ? m.inputTypes : undefined
    return {
      id: m.modelId,
      name: modelLabel(info, m),
      url: `${info.openaiBaseUrl}/chat/completions`,
      // 固定走 Chat Completions：反代这条路最成熟，Cursor、Cherry Studio 等都在用
      apiType: 'chat-completions',
      toolCalling: true,
      // 没拉到输入类型（旧缓存）时按支持图片算：Kiro 的对话模型现在都收图
      vision: inputTypes ? inputTypes.includes('IMAGE') : true,
      maxInputTokens: modelInputTokens(m),
      maxOutputTokens: modelOutputTokens(m),
      ...(efforts.length
        ? {
            thinking: true,
            // 选择器里出现 Thinking Effort，选中的值以顶层 reasoning_effort 发给反代，
            // 反代再按该模型的 schema 就近取值（none、xhigh 这些不认的档位不会 400）
            supportsReasoningEffort: efforts,
            reasoningEffortFormat: 'chat-completions'
          }
        : {}),
      // Key 放这里而不是分组的 apiKey，原因见本段开头
      requestHeaders: { Authorization: `Bearer ${info.apiKey}` }
    }
  })
}

async function applyVscode(info: ProxyTargetInfo): Promise<void> {
  const groups = await readVscodeGroups()
  const ours = {
    name: VSCODE_GROUP,
    vendor: 'customendpoint',
    apiType: 'chat-completions',
    models: vscodeModels(info)
  }
  const index = groups.findIndex((g) => g.name === VSCODE_GROUP && g.vendor === 'customendpoint')
  if (index >= 0) groups[index] = ours
  else groups.push(ours)
  await writeVscodeGroups(groups)
}

/** 还原：只摘掉我们那一组。VS Code 自己也会改这个文件，整份覆盖会丢掉用户后来加的分组 */
async function restoreVscode(existedBefore: boolean): Promise<void> {
  const groups = await readVscodeGroups()
  if (!groups.some(g => g.name === VSCODE_GROUP && g.vendor === 'customendpoint')) return
  const rest = groups.filter((g) => !(g.name === VSCODE_GROUP && g.vendor === 'customendpoint'))
  // 原本就没有这个文件、摘完又空了：删掉，不留一个 [] 的空壳
  if (!rest.length && !existedBefore) {
    await fs.rm(vscodeModelsPath(), { force: true })
    return
  }
  await writeVscodeGroups(rest)
}

async function vscodeApplied(info: ProxyTargetInfo): Promise<boolean> {
  const groups = await readVscodeGroups().catch(() => [])
  const ours = groups.find((g) => g.name === VSCODE_GROUP && g.vendor === 'customendpoint')
  const models = Array.isArray(ours?.models) ? (ours.models as Record<string, unknown>[]) : []
  // 接供应商时地址按整串比：本机转发服务与本地反代都在 127.0.0.1，只是端口不同
  const urlMatches = (url: string): boolean =>
    isRelay(info) ? url === `${info.openaiBaseUrl}/chat/completions` : url.startsWith(info.baseUrl)
  // 地址和 Key 都对得上才算接入：换过端口或重新生成过 Key，都要提示重新写入
  return (
    models.length > 0 &&
    models.every((m) => urlMatches(String(m.url ?? ''))) &&
    models.some(
      (m) =>
        (m.requestHeaders as Record<string, unknown> | undefined)?.Authorization ===
        `Bearer ${info.apiKey}`
    )
  )
}

const VSCODE_BUNDLE_ID = 'com.microsoft.VSCode'

// 主进程名就叫 Code（Electron 的可执行文件名），不是 Visual Studio Code
const vscodeRunning = appProbe('vscode', ['-x', 'Code'])

/**
 * 重启 / 打开 VS Code。
 * chatLanguageModels.json 改了它一般会自己重新加载；这里给「没出现 / 还是旧的」时兜底。
 * 用 AppleScript 正常退出：有未保存的文件时它会自己弹窗确认，不会丢东西。
 */
function restartVscode(): Promise<void> {
  return restartMacApp('VS Code', 'vscode', { id: VSCODE_BUNDLE_ID }, vscodeRunning, {
    stuck: t('proxy.quitFailedUnsaved', { name: 'VS Code' })
  })
}

/** 3P 配置目录；和主程序的 Application Support/Claude 是两个目录，不要混 */
function claude3pDir(): string {
  if (process.platform === 'darwin') {
    return path.join(home(), 'Library', 'Application Support', 'Claude-3p')
  }
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(home(), 'AppData', 'Local'), 'Claude-3p')
  }
  return path.join(home(), '.config', 'Claude-3p')
}

function claude3pModePath(): string {
  return path.join(claude3pDir(), 'claude_desktop_config.json')
}

/*
 * 配置条目的 UUID 固定成这个值：_meta.json 要靠 id 指向它，
 * 每次写入换一个新 UUID 会在 configLibrary 里堆一堆没人引用的旧文件。
 */
const CLAUDE_3P_CONFIG_ID = '00000000-0000-4000-8000-0000000001ff'

function claude3pConfigPath(): string {
  return path.join(claude3pDir(), 'configLibrary', `${CLAUDE_3P_CONFIG_ID}.json`)
}

function claude3pMetaPath(): string {
  return path.join(claude3pDir(), 'configLibrary', '_meta.json')
}

/**
 * 取该模型能开放到的最高档。
 *
 * Claude 桌面版认的档位就是 CLIENT_EFFORTS（从低到高），这是它内部的闭集
 * （app.asar 里 `Go=["low","medium","high","xhigh","max"]`），没有 Kiro 那边的 none。两处会用到：
 *  - 条目的 maxEffort（该模型最高开放到哪一档）
 *  - 顶层 defaultModelEffort（默认模型的起始档位）
 * 两者的 schema 都是 `.catch("low")`：给了它不认的值不会报错，而是**静默降到 low**，
 * 所以宁可不写也不能瞎写。
 *
 * maxEffort 只能封顶，没法做白名单，所以中间缺档的模型（比如 4.6 有
 * low/medium/high/max 但没有 xhigh）仍会在选择器里露出 xhigh。
 * 这不会出错：反代的 resolveEffort → nearestEffort 会把它钳到「不超过的最强档」，
 * 上游收到的是 high。
 */
function claudeMaxEffort(options: string[] | undefined): string | undefined {
  const ranked = (options ?? [])
    .map((option) => CLIENT_EFFORTS.indexOf(option))
    .filter((rank) => rank >= 0)
  if (!ranked.length) return undefined
  return CLIENT_EFFORTS[Math.max(...ranked)]
}

/**
 * 写给 Claude 桌面版的模型名：Claude 系把版本号的点换成短横（claude-opus-5.5 → claude-opus-5-5）。
 *
 * 桌面版的档位选择器不看我们给的 maxEffort 有没有，而是先拿模型名去它的模型目录
 * （model-catalog/published.json，和内置的兜底表）里查这个模型支持哪些档位，查不到就不显示档位菜单；
 * maxEffort 只能在查到的档位里再封顶。目录里的 id 全是短横写法，比较时只做小写和去日期，
 * 所以 Kiro 的点号写法除了恰好没有小版本号的（claude-opus-5）以外全都查不到。
 * 反代的 mapProxyModel 会把短横写法还原成点号，请求照样落到对的模型上。
 */
function claudeAppModelName(modelId: string): string {
  return modelId.replace(/^(claude-[a-z]+-\d+)\.(\d{1,2})(?=$|[^\d])/i, '$1-$2')
}

async function applyClaudeApp(info: ProxyTargetInfo): Promise<void> {
  // 1. 打开 3P 模式。这个文件可能已有别的字段（用户配过 MCP 等），只加不覆盖
  const mode = await readJsonObject(claude3pModePath()).catch(() => ({}) as Record<string, unknown>)
  mode.deploymentMode = '3p'
  await writeJsonFile(claude3pModePath(), mode)

  /*
   * 2. 网关配置。auth scheme 用 bearer（默认），和我们反代的鉴权方式一致。
   *    显式给 inferenceModels：自动发现只认 ID 像 Claude 的模型，会漏掉 gpt-* 那些。
   */
  /*
   * 界面里设的默认模型必须排在第一个：桌面版把 inferenceModels 的首项当默认模型，
   * defaultModelEffort 也只作用在它身上。按账号返回的顺序写，默认模型大概率不在首位。
   * auto 紧随其后，见 orderedModels。
   */
  const ordered = orderedModels(info)
  // 点号换短横是给反代的 mapProxyModel 还原用的，接供应商时供应商只认它自己的写法
  const appModelName = (id: string): string => (isRelay(info) ? id : claudeAppModelName(id))

  const models = ordered.map((m, index) => {
    const supports1m = modelInputTokens(m) >= 1_000_000
    const cap = claudeMaxEffort('effort' in m ? m.effort?.options : undefined)
    return {
      name: appModelName(m.modelId),
      labelOverride: modelLabel(info, m),
      /*
       * 桌面版没有「填上下文大小」这种字段（条目 schema 就 7 个字段，没有数值项），
       * 只有 supports1m 这个开关：打开后选择器多出一行 1M 上下文的变体，选它才按 1M 走。
       * 所以只有上游确实给到 1M 的模型才加，多加了会让选择器出现用不了的行。
       */
      ...(supports1m ? { supports1m: true } : {}),
      // prefer1m 只对默认模型（首项）有意义：让选择器默认就落在 1M 那一行
      ...(supports1m && index === 0 ? { prefer1m: true } : {}),
      /*
       * 档位上限。它是「最高档」而不是白名单：高于它的档位在选择器里隐藏、也绝不会被请求。
       * 注意 schema 是 .catch("low") —— 写了个它不认的值会**静默**降到 low，
       * 所以只能给 CLIENT_EFFORTS 里的值，拿不到就整个省掉（交给它内置目录）。
       */
      ...(cap ? { maxEffort: cap } : {})
    }
  })

  // 默认模型的起始档位。同样必须落在它的枚举内，Kiro 的 none 之类一律省掉
  const defaultEffort = CLIENT_EFFORTS.includes(info.effort) ? info.effort : undefined

  await writeJsonFile(claude3pConfigPath(), {
    inferenceProvider: 'gateway',
    inferenceCredentialKind: 'static',
    inferenceGatewayBaseUrl: info.anthropicBaseUrl,
    inferenceGatewayApiKey: info.apiKey,
    inferenceGatewayAuthScheme: 'bearer',
    inferenceModels: models.length ? models : [{ name: appModelName(info.model) }],
    ...(defaultEffort ? { defaultModelEffort: defaultEffort } : {})
  })

  // 3. 注册表：告诉它当前生效的是哪一份（名字在接供应商时写供应商名，它的配置列表里认得出是哪家）
  await writeJsonFile(claude3pMetaPath(), {
    appliedId: CLAUDE_3P_CONFIG_ID,
    entries: [{ id: CLAUDE_3P_CONFIG_ID, name: info.providerName }]
  })
}

async function claudeAppApplied(info: ProxyTargetInfo): Promise<boolean> {
  const mode = await readJsonObject(claude3pModePath()).catch(() => ({}) as Record<string, unknown>)
  if (mode.deploymentMode !== '3p') return false
  if (!isRelay(info)) {
    const content = (await readTextIfExists(claude3pConfigPath())) ?? ''
    return content.includes(info.baseUrl)
  }
  // 接供应商时地址与 Key 逐字段比：Key 是这个客户端专用的本机 Key
  const config = await readJsonObject(claude3pConfigPath()).catch(() => ({}) as Record<string, unknown>)
  return config.inferenceGatewayBaseUrl === info.anthropicBaseUrl && config.inferenceGatewayApiKey === info.apiKey
}

/** Claude 桌面版是否在运行 */
const claudeAppRunning = appProbe('claudeApp', ['-x', 'Claude'])

/** 退出并重新打开 Claude 桌面版：3P 配置只在启动时读一次 */
function restartClaudeApp(): Promise<void> {
  return restartMacApp('Claude', 'claudeApp', { name: 'Claude' }, claudeAppRunning, {
    unsupported: t('proxy.restartUnsupportedClaude'),
    done: '[Proxy] 已重启 Claude 桌面版' // i18n-ignore：日志（restartMacApp 用它写 log）
  })
}

// ============ Cursor · Cursor++ ============
type ProgressFn = (line: string) => void

function cursorProvider(info: ProxyTargetInfo): CursorProvider {
  const protocol = targetProtocol('cursor', info.protocols)
  const anthropic = protocol === 'anthropic'
  return {
    name: info.providerName,
    type: anthropic ? 'anthropic' : protocol === 'responses' ? 'openai-responses' : 'openai-chat',
    baseUrl: anthropic ? info.anthropicBaseUrl : info.openaiBaseUrl,
    auth: { kind: 'apiKey', value: info.apiKey },
    models: orderedModels(info).map(m => {
      const effort = m.effort?.options ?? []
      const preferred = m.modelId === info.model && info.effort ? info.effort : m.effort?.default
      return {
        id: cursorModelId(m.modelId),
        apiModel: m.modelId,
        displayName: modelLabel(info, m),
        contextTokenLimit: modelInputTokens(m),
        maxOutputTokens: modelOutputTokens(m),
        defaultOn: true,
        thinking: effort.length > 0,
        ...(preferred && effort.includes(preferred) ? { thinkingLevel: preferred } : {}),
        ...(effort.length ? { parameters: { thinking: true as const, effort } } : {})
      }
    })
  }
}

async function applyCursor(info: ProxyTargetInfo, onProgress?: ProgressFn): Promise<void> {
  await installCursorProxy(await requireApp('cursor'), onProgress)
  await snapshot('cursor')
  await writeCursorProxy(cursorProvider(info))
  onProgress?.(t('proxy.cursorApplyDone'))
}

const cursorRunning = appProbe('cursor', ['-x', 'Cursor'])
function restartCursorApp(): Promise<void> {
  return restartMacApp('Cursor', 'cursor', { id: 'com.todesktop.230313mzl4w4u92' }, cursorRunning, {
    unsupported: t('proxy.restartUnsupportedCursor'),
    stuck: t('proxy.quitFailedUnsaved', { name: 'Cursor' })
  })
}

async function cursorApplied(info: ProxyTargetInfo): Promise<boolean> {
  return cursorProxyApplied(cursorProvider(info), (await locateClient('cursor')).path)
}

/**
 * 把「可执行文件 + 参数」换成 Windows 上能直接 spawn 的形式。
 *
 * Node 18.20.2 / 20.12.2 起（CVE-2024-27980 的修复），
 * 不带 shell 直接 spawn / execFile 一个 .cmd / .bat 会立刻抛 EINVAL（界面上是「写入失败 spawn EINVAL」）。npm 装的 npx、codex、claude
 * 在 Windows 上都是 .cmd，Electron 自带的 Node 也在这个版本之后，所以只要碰到它们就必挂。
 * 解法是交给 cmd.exe 去跑：/d 不读 AutoRun，/s 配合外层引号原样保留命令行；
 * 参数逐个加引号并原样拼接（windowsVerbatimArguments），不走 Node 那套 \" 转义——cmd 不认那个。
 * 这里的参数都是我们自己拼的固定值，不含用户输入，不存在命令注入的问题。
 */
function winSpawnable(file: string, args: string[]): { file: string; args: string[]; verbatim: boolean } {
  if (process.platform !== 'win32' || !/\.(cmd|bat)$/i.test(file)) return { file, args, verbatim: false }
  const quote = (value: string): string => `"${value.replace(/"/g, '""')}"`
  return {
    file: process.env.ComSpec || 'cmd.exe',
    args: ['/d', '/s', '/c', `"${[file, ...args].map(quote).join(' ')}"`],
    verbatim: true
  }
}

// ============ Codex CLI ============

/*
 * TOML 一律手写、按行处理，不引第三方库：
 * 我们只需要改两三个根键和一个表，为此加依赖不值得，
 * 而且 toml 库重新序列化会打乱用户原有的注释与排版。
 */

/** 删掉指定的表（含其下所有键），用于重写我们自己那段 */
function removeSection(content: string, section: string): string {
  const newline = eolOf(content)
  const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const header = new RegExp(`^\\s*\\[(${escaped}|"${escaped}")\\]\\s*$`)
  const out: string[] = []
  let skipping = false
  for (const line of content ? content.split(/\r?\n/) : []) {
    if (header.test(line)) {
      skipping = true
      continue
    }
    if (skipping && /^\s*\[/.test(line)) skipping = false
    if (!skipping) out.push(line)
  }
  return out.join(newline).trimEnd()
}

/** TOML 基础字符串转义：路径与 Key 里出现引号或反斜杠时不能直接塞进去 */
function tomlString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

/*
 * 两个 Codex 目标共同的硬约束（均为实测）：
 *
 *  1. **Key 只能写进 provider 的 `http_headers`**。
 *     `env_key` 指向的环境变量没设置时，Codex 加载 config.toml 直接失败——
 *     桌面版启动时会拉起内置 codex 读启动策略，于是弹「无法加载登录要求」。
 *     这个报错与改全局 provider 无关，改全局是安全的（见 applyCodexApp）。
 *
 *  2. **不动 auth.json**。那里面是 ChatGPT 桌面客户端的 OAuth 登录态
 *     （auth_mode / tokens / last_refresh），往 OPENAI_API_KEY 里塞我们的 Key
 *     会干扰它的登录判定。
 *
 * 两个目标的区别只在作用范围：命令行版写独立 profile 文件（只在 --profile 时生效），
 * 桌面版没有命令行参数，只能改 config.toml 的全局默认。
 */
// ============ Codex 模型目录 ============
//
// Codex 的 /model 切换菜单只列「模型目录」里的条目。自定义 provider 不给目录时，
// 它只认启动时那一个模型，还会报「Model metadata not found，Defaulting to fallback」。
//
// 目录条目字段很多（系统提示、工具形态、上下文窗口……），而且随 Codex 版本变化。
// 自己手写一份迟早对不上，所以从本机 Codex 自带的目录里取一条当模板，
// 只替换模型名、上下文窗口、身份描述等与 Kiro 相关的字段。

/** 可能的 codex 可执行文件位置，按常见程度排列 */
function codexBinaryCandidates(): string[] {
  const out: string[] = []
  const located = locateCliSync('codex').path
  if (located) out.push(located)
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (dir) out.push(path.join(dir, process.platform === 'win32' ? 'codex.exe' : 'codex'))
  }
  if (process.platform === 'darwin') {
    const bundled = 'ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex'
    out.push(path.join('/Applications', bundled), path.join(home(), 'Applications', bundled))
    out.push('/opt/homebrew/bin/codex', '/usr/local/bin/codex')
  } else if (process.platform !== 'win32') {
    out.push('/usr/local/bin/codex', '/usr/bin/codex')
  }
  out.push(path.join(home(), '.npm-global', 'bin', 'codex'))
  return [...new Set(out)]
}

function runCodex(binary: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    // execFile 不经过 shell，参数原样传入；Windows 上的 codex.cmd 要经 cmd.exe（原因见 winSpawnable）
    const cmd = winSpawnable(binary, args)
    execFile(
      cmd.file,
      cmd.args,
      {
        timeout: 20_000,
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
        windowsVerbatimArguments: cmd.verbatim
      },
      (error, stdout, stderr) => {
        if (error) reject(new Error(String(stderr || error.message).slice(0, 300)))
        else resolve(String(stdout))
      }
    )
  })
}

/** 取本机 Codex 自带目录里排序最靠前的可见模型，作为克隆模板 */
async function codexTemplateModel(): Promise<{ binary: string; model: Record<string, unknown> } | null> {
  for (const binary of codexBinaryCandidates()) {
    if (!existsSync(binary)) continue
    try {
      /*
       * 必须显式指定官方 provider：不指定时 codex 会按全局配置走，
       * 而全局配置很可能已经指向我们的反代，于是「模板」抓到的是我们上一次
       * 生成的目录——自己克隆自己，一旦某次生成有问题就会一直沿用下去。
       */
      const parsed = JSON.parse(
        await runCodex(binary, ['debug', 'models', '-c', 'model_provider=openai'])
      ) as {
        models?: Record<string, unknown>[]
      }
      const visible = (parsed.models ?? [])
        .filter((m) => m.visibility === 'list')
        .sort((a, b) => Number(a.priority ?? 99) - Number(b.priority ?? 99))
      /*
       * 优先挑「原生工具调用」的模型当模板，也就是没有 tool_mode 字段的那些。
       *
       * 带 tool_mode = "code_mode_only" 的模型走的是 code mode：Codex 不把
       * shell / apply_patch 作为原生工具发出来，而是让模型在沙箱里写代码调用
       * （请求体里连 tools 字段都没有）。克隆到这种模板，接反代的模型就会
       * 「只有联网搜索、不能执行命令也不能写文件」。
       * buildCodexCatalog 里还会再删一次 tool_mode 兜底。
       */
      const native = visible.find((m) => m.tool_mode === undefined || m.tool_mode === null)
      const picked = native ?? visible[0]
      if (picked) return { binary, model: picked }
    } catch {
      // 这个位置的 codex 太旧（没有 debug models）或者跑不起来，换下一个
    }
  }
  return null
}

/** Kiro 模型的展示名 */
function kiroDisplayName(id: string): string {
  if (id === 'auto') return 'Kiro Auto'
  return id
    .replace(/^claude-/, 'Claude ')
    .replace(/-/g, ' ')
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
}

/** 模型出自哪家：Kiro 列表里既有 Claude，也有 GPT、DeepSeek、Qwen 等 */
function vendorOf(id: string): string {
  if (id.startsWith('claude')) return 'an Anthropic Claude model'
  if (id.startsWith('gpt')) return 'an OpenAI GPT model'
  if (id === 'auto') return 'automatically selected by Kiro'
  return 'a model'
}

/**
 * 把系统提示里的「based on GPT-x」换成真实模型。
 * 不换的话模型会照着系统提示自称 GPT / o1，用户问「你是什么模型」时得到错误答案。
 */
function rewriteIdentity(text: unknown, id: string, name: string): unknown {
  if (typeof text !== 'string') return text
  // 版本号按「数字段 + 可选后缀」匹配，不能用 [\w.-]+：那样会吞掉句末的句号
  return text.replace(
    /based on GPT-\d+(?:\.\d+)*(?:-[A-Za-z]+)?/g,
    `powered by ${name} (${vendorOf(id)}, served through Kiro)`
  )
}

/**
 * 按模型列表拼 Codex 模型目录。
 * 模型来自「刷新模型」拉回的真实列表；反代的 /v1/models 每次请求都现拼一份。
 */
/** Codex 档位菜单里每一档的说明 */
const EFFORT_DESCRIPTIONS: Record<string, string> = {
  none: '不推理，最快', // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  minimal: '极少推理', // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  low: '轻量推理，响应快', // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  medium: '均衡', // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  high: '深入推理', // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  xhigh: '更深入的推理', // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  max: '最强推理，最慢、消耗最多' // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
}

/**
 * 该模型在 Codex 里的档位菜单与默认档位。
 *
 * 档位来自模型自己的 schema（与测活弹窗同一份数据），不写死：
 * Claude 系 low…max、GPT 系多一个 none、4.6 及更早没有 xhigh。
 * 默认档位：界面里给默认模型配了档位就用它，否则用 schema 标注的默认值。
 *
 * 没有档位这一层的模型也要给一项：Codex 要求 supported_reasoning_levels 非空。
 * 这时反代收到任何档位都会忽略（resolveEffort 返回 undefined），不会带给上游。
 */
function codexEffort(
  model: KiroModelInfo,
  defaults?: { model: string; effort: string }
): { levels: { effort: string; description: string }[]; level: string; updatable: boolean } {
  const options = model.effort?.options ?? []
  if (!options.length) {
    return { levels: [{ effort: 'medium', description: '该模型没有可调档位' }], level: 'medium', updatable: false } // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
  }
  const configured =
    defaults && defaults.model === model.modelId && options.includes(defaults.effort)
      ? defaults.effort
      : undefined
  const fallback = defaultEffortOf(model, options)
  return {
    levels: options.map((effort) => ({
      effort,
      description:
        (EFFORT_DESCRIPTIONS[effort] ?? effort) + (effort === model.effort?.default ? '（上游默认）' : '') // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
    })),
    level: configured ?? fallback,
    updatable: true
  }
}

/**
 * 接供应商时的系统提示改写：同样把「based on GPT-x」换成真实模型，但不提 Kiro
 * （供应商的模型和 Kiro 没有关系）。
 */
function rewriteRelayIdentity(text: unknown, name: string): unknown {
  if (typeof text !== 'string') return text
  return text.replace(/based on GPT-\d+(?:\.\d+)*(?:-[A-Za-z]+)?/g, `powered by ${name}`)
}

/** 接供应商时目录的不同之处：不写 Kiro 的身份与积分说明，档位只写用户选了的，见 buildCodexCatalog */
interface CodexCatalogOptions {
  relay?: { providerName: string }
}

export function buildCodexCatalog(
  template: Record<string, unknown>,
  list: readonly KiroModelInfo[],
  /** 界面里设的默认模型与档位：该模型在 Codex 里的默认档位跟随它 */
  defaults?: { model: string; effort: string },
  options: CodexCatalogOptions = {}
): Record<string, unknown> {
  const relay = options.relay
  const models = list.map((model, index) => {
    const effort = codexEffort(model, defaults)
    const id = model.modelId
    const name = relay ? (model.modelName || id).trim() : model.modelName || kiroDisplayName(id)
    const identity = (text: unknown): unknown => (relay ? rewriteRelayIdentity(text, name) : rewriteIdentity(text, id, name))
    const messages =
      template.model_messages && typeof template.model_messages === 'object'
        ? { ...(template.model_messages as Record<string, unknown>) }
        : undefined
    if (messages) {
      messages.instructions_template = identity(messages.instructions_template)
    }
    const rate = typeof model.rate === 'number' ? `，${model.rate}x 积分` : '' // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
    /*
     * 档位：Kiro 的模型按各自的 schema 给（codexEffort）。接供应商时用户在模型列表里选了思考等级的，
     * 同样按选的档位给；没选的沿用模板（本机 Codex 自带的 GPT 条目）的档位菜单：
     * 中转站给的多是 OpenAI 系模型，不认 reasoning 参数的也大多直接忽略；模板里没有时才退回「没有可调档位」。
     */
    const templateLevels = Array.isArray(template.supported_reasoning_levels) && template.supported_reasoning_levels.length
    const reasoning =
      relay && templateLevels && !model.effort?.options.length
        ? {}
        : {
            supported_reasoning_levels: effort.levels,
            default_reasoning_level: effort.level,
            supports_reasoning_effort_updates: effort.updatable
          }

    return {
      ...template,
      slug: id,
      display_name: relay ? relayDisplayName(id, name) : kiroLabel(model),
      description: relay
        ? `via ${relay.providerName}`
        : id === 'auto'
          ? '由 Kiro 按任务自动选择模型' // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
          : `经 Kiro Manager Lite 本地反代${rate}`, // i18n-ignore：写进 Codex 模型目录文件 / 经 /v1/models 发给 Codex，保持原样
      visibility: 'list',
      priority: index + 1,
      /*
       * 按模型取，别统一写死：Codex 用这个值算 /status 的剩余上下文和压缩时机。
       * 填小了会在还远没满的时候就压缩，填大了则会一直发到上游拒绝。
       */
      context_window: modelInputTokens(model),
      max_context_window: modelInputTokens(model),
      // 注：Codex 的模型目录里没有输出上限字段（实测 codex debug models 的键里没有），
      // 别自作聪明加 max_output_tokens，它用的是 serde 反序列化，多余的键没好处
      auto_compact_token_limit: null,
      base_instructions: identity(template.base_instructions),
      ...(messages ? { model_messages: messages } : {}),
      /*
       * 推理档位：来自该模型的 schema，Codex 的 /model 会把它显示成第二步选择。
       * Codex 把选中的档位放在 reasoning.effort 里发来，反代再转成
       * Kiro 的 additionalModelRequestFields。接供应商时见上面 reasoning 的说明。
       */
      ...reasoning,
      /*
       * 与 OpenAI 专有能力相关的字段一律关掉：
       *  - websocket：本反代只有 HTTP SSE
       *  - 推理摘要：Kiro 侧没有对应参数
       *  - 服务档位、套餐可见性、升级提示：都是 OpenAI 账号体系里的东西
       */
      prefer_websockets: false,
      /*
       * Responses Lite 会把工具定义挪进 input 里的 additional_tools 项并省略顶层 tools，
       * 关掉后 Codex 每轮都在顶层 tools 里带完整工具，反代按标准 Responses 转换即可。
       */
      use_responses_lite: false,
      supports_reasoning_summaries: false,
      supports_reasoning_summary_parameter: false,
      default_reasoning_summary: 'none',
      service_tiers: [],
      additional_speed_tiers: [],
      default_service_tier: null,
      available_in_plans: [],
      availability_nux: null,
      upgrade: null
    }
  })

  /*
   * 强制走原生工具调用：只要条目里带 tool_mode（目前只见过 "code_mode_only"），
   * Codex 就不会把 shell / apply_patch 等工具放进请求的 tools 字段，
   * 而是期望模型在它的代码沙箱里调用。接反代时的表现是模型说
   * 「我只有联网搜索，不能运行命令或写文件」。删掉这个键即可恢复成原生模式。
   */
  for (const model of models) delete (model as Record<string, unknown>).tool_mode

  return { models }
}

/**
 * 生成 Kiro 模型目录并用本机 Codex 校验一遍，校验通过才记下模板。
 * 找不到 Codex 或校验失败时返回 false，反代的 /v1/models 就退回普通列表，
 * 不至于连启动都失败。
 */
async function writeCodexCatalog(
  models: KiroModelInfo[],
  defaults: { model: string; effort: string }
): Promise<boolean> {
  const found = await codexTemplateModel()
  if (!found) return false
  const file = codexCatalogPath()
  await writeJsonFile(file, buildCodexCatalog(found.model, models, defaults))
  try {
    const rendered = JSON.parse(
      await runCodex(found.binary, [
        'debug',
        'models',
        '-c',
        `model_catalog_json="${tomlString(file)}"`,
        /*
         * 校验只看目录本身：把 provider 固定成内置的 openai，
         * config.toml 根级的 model_provider 指向哪里（甚至指向一个不存在的表）都不影响结果
         */
        '-c',
        'model_provider="openai"'
      ])
    ) as { models?: { slug?: string }[] }
    if (rendered.models?.some((m) => m.slug === models[0]?.modelId)) {
      setProxyCodexTemplate(found.model)
      return true
    }
  } catch (error) {
    log('warn', `[Proxy] Codex 不接受生成的模型目录，已退回单模型配置：${(error as Error).message}`)
  }
  await fs.unlink(file).catch(() => undefined)
  setProxyCodexTemplate(null)
  return false
}

/**
 * 接供应商时写这个 Codex 目标自己的模型目录，返回文件路径；写不成（找不到本机 Codex 当模板、
 * Codex 不接受生成的目录）时返回 null，调用方照常写配置，只是 /model 里只有默认模型那一个。
 *
 * 和 writeCodexCatalog 的区别：不动反代用的模板（setProxyCodexTemplate），那是本地反代的东西；
 * 本机找不到 Codex 时退一步用反代存下的模板，它当初已经校验过。
 */
async function writeRelayCodexCatalog(target: 'codex' | 'codexApp', info: ProxyTargetInfo): Promise<string | null> {
  const file = codexRelayCatalogPath(target)
  const found = await codexTemplateModel()
  const template = found?.model ?? getProxyCodexTemplate()
  if (!template || !info.models.length) return null
  const catalog = buildCodexCatalog(template, orderedModels(info), undefined, {
    relay: { providerName: info.providerName }
  })
  await writeJsonFile(file, catalog)
  if (!found) return file
  try {
    const rendered = JSON.parse(
      await runCodex(found.binary, ['debug', 'models', '-c', `model_catalog_json="${tomlString(file)}"`, '-c', 'model_provider="openai"'])
    ) as { models?: { slug?: string }[] }
    if (rendered.models?.some((m) => m.slug === info.model)) return file
  } catch (error) {
    log('warn', `[Relay] Codex 不接受生成的模型目录，只写默认模型：${(error as Error).message}`)
  }
  await fs.unlink(file).catch(() => undefined)
  return null
}

/**
 * 模型列表刷新后同步更新目录文件。
 * 反代的 /v1/models 本来就是现拼的，这份文件只是给用户看、给 Codex 校验用；
 * 没写入过 Codex（没有模板）时什么也不做。
 */
export async function syncCodexCatalogFile(
  template: Record<string, unknown>,
  models: KiroModelInfo[],
  defaults: { model: string; effort: string }
): Promise<void> {
  /*
   * 只动本地反代那份目录。接着供应商的 Codex 读的是各自的 codexRelayCatalogPath，
   * 不会被这里换成 Kiro 的模型。
   */
  if (!existsSync(codexCatalogPath())) return
  await writeJsonFile(codexCatalogPath(), buildCodexCatalog(template, models, defaults))
}

// ============ Codex 桌面版 ============
//
// 桌面版（/Applications/ChatGPT.app，bundle id com.openai.codex）和命令行版共用
// $CODEX_HOME，但它没有命令行参数，`--profile` 用不上，只认 config.toml 里的
// **全局默认** provider。所以这个目标必须改根级 model / model_provider。
//
// 实测（桌面版 26.924.51851）：全局 provider 指向本地反代后，桌面版能正常启动、
// 登录态不受影响。「无法加载登录要求」弹框是 config.toml 本身加载失败导致的——
// 桌面版启动时会拉起内置 codex 的 app-server 读取策略（见 app.asar 里的
// startup-requirements），配置解析不了就会弹那个框。env_key 指向一个没设置的
// 环境变量就会触发，所以 Key 走 http_headers，不依赖环境变量。

const MANAGED_BEGIN = '# >>> Kiro Manager Lite（本地反代）' // i18n-ignore：写进 config.toml 的标记，摘除时靠它匹配，不能随语言变
const MANAGED_END = '# <<< Kiro Manager Lite'

/**
 * 我们会写进 config.toml 根级的键。
 *
 * 重写和还原都按这份列表清理：桌面版运行时会把自己的值追加到根级区域，
 * 位置正好落在我们的标记块里（根键都排在第一个 [表] 之前），
 * 光靠摘标记块清不干净，必须逐个键删。
 */
const MANAGED_ROOT_KEYS = ['model', 'model_provider', 'web_search', 'model_catalog_json'] as const

/**
 * model_catalog_json 只有接供应商时才由我们写（指向 codexRelayCatalogPath）。用户自己也可能配过它，
 * 所以接本地反代与还原时只摘指向我们目录的那一行，用户自己的原样留着；
 * 接供应商时整个替换（同一个根键不能出现两次），用户原来的那行在还原时从快照放回。
 */
function isOurCatalogLine(line: string): boolean {
  return line.includes(`${CODEX_PROVIDER}.relay-`)
}

/** 摘掉我们管的根键；ownedOnly 时 model_catalog_json 只摘我们写的那一行 */
function removeManagedRootKeys(content: string, ownedOnly: boolean): string {
  for (const key of MANAGED_ROOT_KEYS) {
    content =
      key === 'model_catalog_json' && ownedOnly
        ? removeRootKey(content, key, isOurCatalogLine)
        : removeRootKey(content, key)
  }
  return content
}

/** 取根级某个键的整行（含注释），用于记录改之前的值 */
function rootKeyLine(content: string, key: string): string | undefined {
  const root = stripSections(content)
  const pattern = new RegExp(`^\\s*${key}\\s*=`)
  return root.split(/\r?\n/).find((line) => pattern.test(line))
}

/** 摘掉我们写入的标记块 */
function stripManagedBlock(content: string): string {
  const pattern = new RegExp(
    `\\n*${escapeRegExp(MANAGED_BEGIN)}[\\s\\S]*?${escapeRegExp(MANAGED_END)}[^\\n]*\\n?`,
    'g'
  )
  const stripped = content.replace(pattern, '\n')
  // 结束标记丢了（被别的程序改过）时，标记块认不全，至少把开头标记和我们的两行说明摘掉
  return stripped
    .split(/\r?\n/)
    .filter((line) => line !== MANAGED_BEGIN && !MANAGED_COMMENTS.includes(line))
    .join(eolOf(content))
}

/** 标记块开头的两行说明，与 applyCodexApp 写入的保持一致 */
const MANAGED_COMMENTS = [
  '# 桌面版只认全局默认 provider，所以这几行是全局生效的；', // i18n-ignore：写进 config.toml 的注释，摘除时按原文匹配
  '# 命令行版可以用 --profile 覆盖。在「本地反代」页面点「还原」即可撤销。' // i18n-ignore：写进 config.toml 的注释，摘除时按原文匹配
]

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * 删掉根级某个键（只在第一个 [section] 之前找，不碰表内的同名键）。
 * 传了 only 时只删它认可的那几行。
 */
function removeRootKey(content: string, key: string, only?: (line: string) => boolean): string {
  const lines = content.split(/\r?\n/)
  const sectionIndex = lines.findIndex((line) => /^\s*\[/.test(line))
  const end = sectionIndex === -1 ? lines.length : sectionIndex
  const pattern = new RegExp(`^\\s*${key}\\s*=`)
  const kept = lines.filter((line, index) => index >= end || !pattern.test(line) || (only ? !only(line) : false))
  return kept.join(eolOf(content))
}

/**
 * 把一段根级内容插到第一个 [表] 之前：根级键必须排在所有表之前，否则会被算进最后一个表里。
 * 三段之间空一行，空的段直接省掉。
 */
function insertBeforeSections(content: string, middle: string, newline: string): string {
  const lines = content.split(/\r?\n/)
  const sectionIndex = lines.findIndex((line) => /^\s*\[/.test(line))
  const head = (sectionIndex === -1 ? lines : lines.slice(0, sectionIndex)).join(newline).trimEnd()
  const tail = sectionIndex === -1 ? '' : lines.slice(sectionIndex).join(newline)
  return [head, middle, tail].filter((part) => part.trim()).join(`${newline}${newline}`)
}

/**
 * Codex 的 provider 定义，两个 Codex 目标共用；连接符与前后包裹由调用方决定
 * （桌面版用原文件的换行符并包在标记块里，命令行版的 profile 文件用 \n）。
 */
function codexProviderLines(
  info: ProxyTargetInfo,
  /** 接供应商时桌面版的模型目录（见 applyCodexApp）；命令行版的 profile 不认这个键，不传 */
  catalogPath?: string | null
): string[] {
  const relay = isRelay(info)
  return [
    `model = "${tomlString(info.model)}"`,
    `model_provider = "${CODEX_PROVIDER}"`,
    ...(catalogPath ? [`model_catalog_json = "${tomlString(catalogPath)}"`] : []),
    /*
     * 联网搜索开关。WebSearchMode 的合法值是 live / cached。
     * 开了它 Codex 才会把 web_search 工具挂上去。这个工具是 OpenAI 设计成服务端执行的托管工具，
     * Kiro 上游不执行它：proxyConvert 会跳过客户端挂上来的这一个，
     * 改由反代注入同名工具、拦下调用后自己去搜（见下面 supports_standalone_web_search 的说明）。
     * 接供应商时不开：没有人替它执行这个托管工具，第三方供应商收到多半直接报错。
     */
    ...(relay ? [] : ['web_search = "live"']),
    '',
    `[model_providers.${CODEX_PROVIDER}]`,
    `name = "${tomlString(info.providerName)}"`,
    `base_url = "${tomlString(info.openaiBaseUrl)}"`,
    'wire_api = "responses"',
    /*
     * 声明这个 provider 支持联网搜索，Codex 才会把 web_search 工具挂进请求。
     * 少了这一行，即使 web_search = "live" 也不会发工具过来，
     * 模型于是回答「这个会话没有联网搜索工具」。
     * 搜索实际由反代执行（打 Kiro 的 MCP 端点），见 kiroWebSearch.ts。接供应商时同样不写。
     */
    ...(relay ? [] : ['supports_standalone_web_search = true']),
    `http_headers = { Authorization = "Bearer ${tomlString(info.apiKey)}" }`
  ]
}

async function applyCodexApp(info: ProxyTargetInfo): Promise<void> {
  const file = codexConfigPath()
  const existing = (await readTextIfExists(file)) ?? ''
  const newline = eolOf(existing)

  const relay = isRelay(info)

  // 先摘掉上一次写的那段与我们设过的根键，再整段重写，避免重复累积
  let content = stripManagedBlock(existing)
  content = removeManagedRootKeys(content, !relay)
  content = removeSection(content, `model_providers.${CODEX_PROVIDER}`)

  /*
   * 接供应商时模型目录要先写好：配置里要引用它（model_catalog_json），
   * 第三方供应商不提供 Codex 那种目录接口，不引用的话 /model 里只有默认模型一个。写不成就不引用。
   */
  const catalog = relay ? await writeRelayCodexCatalog('codexApp', info) : null

  const block = [MANAGED_BEGIN, ...MANAGED_COMMENTS, ...codexProviderLines(info, catalog), MANAGED_END].join(newline)

  // 根级键必须排在所有 [表] 之前，所以这一段整体插到第一个 [section] 之前
  const body = insertBeforeSections(content, block, newline)
  await writeFileAtomic(file, `${body}${newline}`)

  // 目录文件也写一份：桌面版的模型选择器与命令行版共用同一份元数据
  if (!relay) await writeCodexCatalog(info.models, { model: info.model, effort: info.effort })
}

/**
 * 还原桌面版配置。
 *
 * 不整份覆盖 config.toml：这个文件桌面版自己也在写（插件、marketplaces、[desktop] 段），
 * 用几分钟前的快照盖回去会把它这期间的改动一起抹掉。
 * 所以只摘掉我们那段，再把备份里记录的旧根键原样放回去。
 */
async function restoreCodexApp(): Promise<void> {
  const file = codexConfigPath()
  const current = await readTextIfExists(file)
  if (current === null) return

  const snapshot = getProxyClientBackup('codexApp')?.files.find((f) => f.path === file)
  const newline = eolOf(current)

  let content = stripManagedBlock(current)
  // model_catalog_json 只摘我们写的：接本地反代期间用户自己那行一直留在文件里（见 isOurCatalogLine）
  content = removeManagedRootKeys(content, true)
  content = removeSection(content, `model_providers.${CODEX_PROVIDER}`)

  /*
   * 把写入前的根键原样放回（用户原本可能指向别的反代，也可能自己开过 web_search）。
   * 文件里已经有的键不再放：用户自己的 model_catalog_json 没被摘掉时，再放一行就成了重复的键。
   */
  const previous = snapshot?.existed
    ? MANAGED_ROOT_KEYS.filter((key) => !rootKeyLine(content, key))
        .map((key) => rootKeyLine(snapshot.content, key))
        .filter((line): line is string => !!line)
        .join(newline)
    : ''
  if (previous) content = insertBeforeSections(content, previous, newline)

  /*
   * 原本没有 config.toml（用户只用桌面版、从没配过命令行）时，
   * 摘掉我们那段就什么都不剩了，这种情况把文件删掉，别留一个空壳。
   */
  if (!snapshot?.existed && !content.trim()) {
    await fs.unlink(file).catch(() => undefined)
    return
  }
  await writeFileAtomic(file, `${content.trimEnd()}${newline}`)
}

async function codexAppApplied(info: ProxyTargetInfo): Promise<boolean> {
  const content = (await readTextIfExists(codexConfigPath())) ?? ''
  if (!content) return false
  const root = stripSections(content)
  if (!CODEX_OUR_PROVIDER_LINE.test(root)) return false
  if (!isRelay(info)) return content.includes(info.openaiBaseUrl)
  return codexProviderMatches(sectionBody(content, `model_providers.${CODEX_PROVIDER}`), info)
}

/** 取某张表下的键（到下一个表头为止）；没有这张表时为空串 */
function sectionBody(content: string, section: string): string {
  const lines = content.split(/\r?\n/)
  const header = new RegExp(`^\\s*\\[(${escapeRegExp(section)}|"${escapeRegExp(section)}")\\]\\s*$`)
  const start = lines.findIndex((line) => header.test(line))
  if (start < 0) return ''
  const end = lines.findIndex((line, index) => index > start && /^\s*\[/.test(line))
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n')
}

/**
 * 接供应商时核对我们那张 provider 表：base_url 整串相等、Key 对得上。
 * 只看子串的话，端口互为前缀（如 899 与 8991）时会认错。
 */
function codexProviderMatches(body: string, info: ProxyTargetInfo): boolean {
  const baseUrl = /^\s*base_url\s*=\s*"([^"]*)"/m.exec(body)?.[1]
  return baseUrl === tomlString(info.openaiBaseUrl) && body.includes(`Bearer ${tomlString(info.apiKey)}`)
}

/**
 * 根级 model_provider 指向我们的那一行（桌面版处于写入状态的标志）。
 * 没有 g / y 标志，test 不读写 lastIndex，可以共用一个实例。
 */
const CODEX_OUR_PROVIDER_LINE = new RegExp(`^\\s*model_provider\\s*=\\s*"${escapeRegExp(CODEX_PROVIDER)}"`, 'm')

/** 本应用早期版本写进 config.toml 的那一行注释，清理时一并去掉 */
const LEGACY_MARKER = /^# 以下两段由 Kiro Manager Lite 写入.*$\r?\n?/m // i18n-ignore：匹配旧版写进 config.toml 的注释

async function applyCodex(info: ProxyTargetInfo): Promise<void> {
  /*
   * 1. 清理 config.toml 里旧版遗留的 [profiles.*] 与 [model_providers.*]（新旧两个名字）。
   *    新版 Codex 只要看到 config.toml 里有同名的 [profiles.x]，
   *    `--profile x` 就直接报错退出，所以必须先拿掉。其余内容一字不动。
   */
  const configFile = codexConfigPath()
  const existing = await readTextIfExists(configFile)
  if (existing !== null) {
    let cleaned = existing.replace(LEGACY_MARKER, '')
    /*
     * 桌面版处于写入状态时，config.toml 根级的 model_provider 指着我们，
     * 同名 provider 表是桌面版那段的一部分，删了它桌面版和 `codex` 都会报
     * 「Model provider not found」起不来，所以这时只清 profiles 与旧名字。
     */
    const desktopOwned = CODEX_OUR_PROVIDER_LINE.test(stripSections(existing))
    for (const name of [CODEX_PROVIDER, ...LEGACY_CODEX_NAMES]) {
      cleaned = removeSection(cleaned, `profiles.${name}`)
      if (name === CODEX_PROVIDER && desktopOwned) continue
      cleaned = removeSection(cleaned, `model_providers.${name}`)
    }
    const newline = eolOf(existing)
    if (cleaned.trimEnd() !== existing.trimEnd()) {
      await writeFileAtomic(configFile, `${cleaned.trimEnd()}${newline}`)
    }
  }

  /*
   * 2. 写 profile 文件：provider 定义与默认模型都放在这里，
   *    只有 `codex --profile Kiro-Manager-Lite` 时才会生效，不影响全局默认与 ChatGPT 客户端。
   *
   *    wire_api 必须是 responses：Codex 0.158 已移除 chat，写 chat 会启动报错。
   *    Key 写在 http_headers 里：env_key 指向的变量没设置时 Codex 加载即失败，
   *    写 auth.json 又会干扰 ChatGPT 客户端的登录态。
   */
  // 旧名字（kml.*）留下的文件：确认是我们写的才删，别人同名的文件不碰
  for (const file of legacyCodexFiles()) {
    const text = await readTextIfExists(file)
    if (text === null) continue
    const ours = file.endsWith('.json')
      ? text.includes('经 Kiro Manager Lite 本地反代') // i18n-ignore：按旧版写进模型目录的原文认领文件
      : text.includes('Kiro Manager Lite')
    if (ours) await fs.unlink(file).catch(() => undefined)
  }

  /*
   * 3. 模型目录：有了它 /model 才能在运行中切换 Kiro 的各个模型。
   *
   *    不在 profile 里写 model_catalog_json：实测 Codex 0.159 在 profile 文件里
   *    忽略这个键（只认 config.toml 或命令行 -c），照样报「Model metadata not found」，
   *    模型也照着默认系统提示自称 GPT。所以由反代的 /v1/models 直接返回这份目录——
   *    Codex 本来就会向 provider 要 /v1/models?client_version=…，这条路不需要任何额外参数。
   *
   *    接供应商时这条路走不通（供应商不给 Codex 的目录），另写一份目录，
   *    由启动命令的 -c model_catalog_json 引用（见 codexCommand）。写不成就只有默认模型。
   */
  const relay = isRelay(info)
  if (relay) await writeRelayCodexCatalog('codex', info)
  else await writeCodexCatalog(info.models, { model: info.model, effort: info.effort })

  // provider 定义与桌面版同一份（联网搜索两行的说明见 codexProviderLines）
  const content = [
    `# 由 Kiro Manager Lite 写入，使用：codex --profile ${CODEX_PROVIDER}`, // i18n-ignore：写进 Codex config.toml 的注释，保持原样
    relay
      ? `# API反代：${info.providerName}，在「API反代」页面点「还原」即可撤销` // i18n-ignore：写进 Codex config.toml 的注释，保持原样
      : `# 在「本地反代」页面点「还原」即可撤销`, // i18n-ignore：写进 Codex config.toml 的注释，保持原样
    ...codexProviderLines(info),
    ''
  ].join('\n')
  await writeFileAtomic(codexProfilePath(), content)
}

async function codexApplied(info: ProxyTargetInfo): Promise<boolean> {
  const content = (await readTextIfExists(codexProfilePath())) ?? ''
  const ours = content.includes(`[model_providers.${CODEX_PROVIDER}]`) && content.includes('wire_api = "responses"')
  if (!ours) return false
  if (!isRelay(info)) return content.includes(info.openaiBaseUrl)
  return codexProviderMatches(sectionBody(content, `model_providers.${CODEX_PROVIDER}`), info)
}

// ============ 系统代理 ============
//
// Codex 的 HTTP 栈（Rust reqwest）会读操作系统的代理设置，
// 但不认系统里「忽略这些主机」的例外列表。于是 http://127.0.0.1:<端口> 也被交给代理，
// 代理再按自己的规则把这条连接转发到远端节点，远端当然到不了用户的 localhost，
// 最终拿到 502。表现是反复 Reconnecting、模型列表为空（模型目录也是 HTTP 拉的）。
//
// 正确的解法在代理工具那一侧：把 127.0.0.1/8 设为 DIRECT（直连）。
// 这样所有客户端都不用改环境变量，一次配置永久生效。
// 下面的检测就是替用户确认这条规则到底生效了没有——经系统代理去访问一次
// 本机反代的 /health，通了说明回环流量能到达我们，不通就提示他去加规则。

/**
 * 命令行版的启动命令。
 * 接的是供应商时带上 -c model_catalog_json：profile 文件里写这个键 Codex 不认（见 applyCodex），只能走命令行。
 * 值两边的双引号会被 shell 去掉，Codex 解析 TOML 失败时把它当原始字符串，路径照样生效（cmd 下也一样）。
 */
function codexCommand(): string {
  const base = `${cliInvoke('codex', 'codex')} --profile ${CODEX_PROVIDER}`
  const catalog = codexRelayCatalogPath('codex')
  return codexOnRelay('codex') && existsSync(catalog) ? `${base} -c model_catalog_json="${catalog}"` : base
}

/** Codex 桌面版（ChatGPT.app）的可执行文件；找不到返回 null */
async function codexAppBinary(): Promise<string | null> {
  if (process.platform !== 'darwin') return null
  const app = (await locateClient('codexApp')).path
  const binary = app ? path.join(app, 'Contents', 'MacOS', 'ChatGPT') : ''
  return binary && existsSync(binary) ? binary : null
}

function run(command: string, args: string[], timeout = 15_000): Promise<string> {
  return new Promise((resolve, reject) => {
    // open / osascript 拉起的应用会继承这里的环境，不能把本应用的 Electron 变量带过去（见 childEnv）
    execFile(command, args, { timeout, windowsHide: true, env: cleanChildEnv() }, (error, stdout, stderr) => {
      if (error) reject(new Error(String(stderr || error.message).slice(0, 300)))
      else resolve(String(stdout))
    })
  })
}

/** 桌面版是否在跑；-x 精确匹配进程名，避免把我们自己或别的 helper 算进来 */
const codexAppRunning = appProbe('codexApp', ['-x', 'ChatGPT'])

/**
 * 让桌面版正常退出，返回它原本是否在运行。
 *
 * **改 config.toml 之前必须做这一步**，实测过的原因：桌面版运行期间把这个文件
 * 当成自己的状态存档，会按自己内存里的值回写根级 model / model_provider
 * （在应用里换个模型就会写一次）。我们在它运行时写入或还原，几秒后就会被它覆盖回去——
 * 表现为「写入成功但配置里没有」或者「还原后 model_provider 又冒出来」。
 *
 * 用 AppleScript 让它自己退出，而不是 kill：给它存盘的机会。
 */
async function quitCodexApp(): Promise<boolean> {
  if (!(await codexAppRunning())) return false
  await run('osascript', ['-e', 'tell application id "com.openai.codex" to quit']).catch(
    () => undefined
  )
  for (let i = 0; i < 24; i++) {
    if (!(await codexAppRunning())) return true
    await sleep(500)
  }
  throw new Error(t('proxy.codexAppQuitFailed'))
}

/**
 * 启动 Codex 桌面版。
 *
 * 已经在运行时必须先退出：macOS 对同一个 bundle 只会激活现有实例，
 * 不退出就等于什么都没做，新配置读不进去。用 AppleScript 正常退出（而不是 kill），
 * 让它有机会存盘（见 quitCodexApp）。
 */
async function launchCodexApp(): Promise<void> {
  const binary = await codexAppBinary()
  if (!binary) {
    throw new Error(
      process.platform === 'darwin'
        ? t('proxy.codexAppNotFound')
        : t('proxy.codexAppLaunchUnsupported')
    )
  }
  // 已经在跑的话必须先退出：macOS 对同一个 bundle 只会激活现有实例，新配置读不进去
  await quitCodexApp()

  const child = spawn(binary, [], { detached: true, stdio: 'ignore', env: cleanChildEnv() })
  // 脱离父进程，关掉本应用不会把它带走
  child.unref()
  log('info', `[Proxy] 已启动 Codex 桌面版：${binary}`)
}

// ============ 系统代理检测 ============

interface SystemProxy {
  host: string
  port: number
}

/** 读系统代理；没开返回 null */
async function systemProxy(): Promise<SystemProxy | null> {
  if (process.platform === 'darwin') {
    try {
      const out = await run('scutil', ['--proxy'], 5_000)
      if (!/\bHTTPEnable\s*:\s*1\b/.test(out)) return null
      const host = /\bHTTPProxy\s*:\s*(\S+)/.exec(out)?.[1]
      const port = Number(/\bHTTPPort\s*:\s*(\d+)/.exec(out)?.[1])
      return host && port ? { host, port } : null
    } catch {
      return null
    }
  }
  // 其它平台按环境变量判断，拿不到具体地址就只报「开了代理」
  const raw = process.env.HTTP_PROXY || process.env.http_proxy
  if (!raw) return null
  try {
    const url = new URL(raw)
    return { host: url.hostname, port: Number(url.port) || 80 }
  } catch {
    return null
  }
}

/**
 * 经系统代理访问一次本机反代，确认回环流量能不能到达我们。
 *
 * 用绝对形式的 GET（代理协议里访问 http:// 就是这么发的），
 * 拿到 200 说明代理把这条连接直连回本机了，Codex 就能正常工作；
 * 超时或非 200 说明被转发到远端了，需要用户加 127.0.0.1/8 → DIRECT 规则。
 */
function loopbackReachableVia(proxy: SystemProxy, baseUrl: string): Promise<boolean> {
  return new Promise((resolve) => {
    let target: URL
    try {
      target = new URL(`${baseUrl}/health`)
    } catch {
      return resolve(false)
    }
    const req = http.request(
      {
        host: proxy.host,
        port: proxy.port,
        method: 'GET',
        // 绝对形式：告诉代理「帮我取这个地址」
        path: target.toString(),
        headers: { Host: target.host, Connection: 'close' },
        timeout: 5_000
      },
      (res) => {
        res.resume()
        resolve(res.statusCode === 200)
      }
    )
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
    req.end()
  })
}

/** 不经代理直连反代的 /health，确认反代本身在跑 */
function proxyAliveDirect(baseUrl: string): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(`${baseUrl}/health`, { timeout: 1_500 }, (res) => {
      res.resume()
      resolve(res.statusCode === 200)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

/** 结论缓存：同一个代理、同一个反代地址，短时间内不重复探测 */
let loopbackCache: { key: string; at: number; value: string | undefined } | null = null
const LOOPBACK_CACHE_MS = 30_000

/**
 * 给界面用的系统代理结论。
 * 返回 undefined 表示没问题（没开代理、反代没在跑，或者开了代理但回环能直连）。
 *
 * 反代没启动时经代理去连回环，代理那头连不上会等到超时（Clash 约 3 秒）再回 502，
 * 每张卡片各探一次就是十几次串行等待，刷新一次客户端列表要半分钟，
 * 界面上「重新生成 Key」之类会顺带刷新列表的按钮就一直转圈；而且这时报「被代理拦了」也是误判。
 * 所以先不经代理直连一次：反代都没在跑就不用查代理；查出的结论缓存 30 秒。
 */
async function proxyLoopbackWarning(baseUrl: string): Promise<string | undefined> {
  const proxy = await systemProxy()
  if (!proxy) return undefined
  const key = `${proxy.host}:${proxy.port}|${baseUrl}`
  if (loopbackCache && loopbackCache.key === key && Date.now() - loopbackCache.at < LOOPBACK_CACHE_MS) {
    return loopbackCache.value
  }
  let value: string | undefined
  if ((await proxyAliveDirect(baseUrl)) && !(await loopbackReachableVia(proxy, baseUrl))) {
    value = t('proxy.systemProxyLoopback', { host: proxy.host, port: proxy.port })
  }
  loopbackCache = { key, at: Date.now(), value }
  return value
}

/**
 * 在新的终端窗口里跑一条命令，命令行客户端的「打开」就是这个。
 * 用 do script 而不是 spawn：要的是一个用户能继续交互的终端会话，
 * 不是一个后台进程。
 */
async function openInTerminal(command: string): Promise<void> {
  if (process.platform === 'darwin') {
    // 命令里的双引号要转义，否则 AppleScript 的字符串会提前结束
    const escaped = command.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    await run('osascript', [
      '-e',
      `tell application "Terminal" to do script "${escaped}"`,
      '-e',
      'tell application "Terminal" to activate'
    ])
    return
  }
  if (process.platform === 'win32') {
    /*
     * 原样拼参数：命令里可能带引号的完整路径，Node 默认的转义（\"）cmd 不认。
     * start 的第一个带引号参数会被当成窗口标题，所以先给一个空标题 ""。
     */
    const child = spawn('cmd', ['/c', 'start', '""', 'cmd', '/k', command], {
      env: cleanChildEnv(),
      detached: true,
      stdio: 'ignore',
      windowsVerbatimArguments: true
    })
    child.unref()
    return
  }
  throw new Error(t('proxy.runInTerminalManually', { command }))
}

/**
 * 代为打开 / 重启目标客户端。
 * 图形界面的先正常退出再拉起（配置只在启动时读），命令行的开一个新终端窗口。
 */
export async function openProxyClient(target: ProxyClientTarget): Promise<void> {
  if (target === 'claudeApp') return restartClaudeApp()
  if (target === 'codexApp') return launchCodexApp()
  if (target === 'cursor') return restartCursorApp()
  if (target === 'deepseekApp') return restartDeepseekApp()
  if (target === 'kiroIde') return restartMacApp('Kiro IDE', target, { name: 'Kiro' }, isKiroRunning)
  if (target === 'vscode') return restartVscode()
  if (target === 'workbuddy') {
    return restartMacApp('WorkBuddy', 'workbuddy', { id: WORKBUDDY_BUNDLE_ID }, workbuddyRunning)
  }
  if (target === 'qoder') return restartMacApp('Qoder CN', 'qoder', { id: QODER_BUNDLE_ID }, qoderRunning)
  if (target === 'zcode') return restartMacApp('ZCode', 'zcode', { id: ZCODE_BUNDLE_ID }, zcodeRunning)
  if (target === 'kimi') return restartMacApp('Kimi Code', 'kimi', { id: KIMI_BUNDLE_ID }, kimiRunning)
  // 和卡片上展示的启动命令同一份：手动指定了位置的会带完整路径
  if (target === 'claudeCode') return openInTerminal(cliInvoke('claudeCode', 'claude'))
  if (target === 'codex') return openInTerminal(codexCommand())
  if (target === 'deepseek') return openInTerminal(await dshCommand())
  throw new Error(t('proxy.launchNotSupported'))
}

// ============ 安装检测 ============
//
// 为什么写入前一定要先查：这些客户端的配置文件都在它们自己的目录下。
// 没装就写，等于凭空造出一个 ~/.claude、~/.codex，界面上还显示「已指向本反代」，
// 用户以为配好了，实际根本没有这个客户端 —— 比直接报错难查得多。
// 还原时也会把这些空目录留在那里。

interface ClientInstall {
  installed: boolean
  /** 没装时告诉用户怎么装；已装时为 undefined */
  hint?: string
  /** 检测到的位置，界面上展示，方便用户确认认的是哪一份 */
  installPath?: string
  customPath: boolean
}

const INSTALL_HINTS = installHints(t)

async function detectInstall(target: ProxyClientTarget): Promise<ClientInstall> {
  const location = await locateClient(target)
  const base = { installPath: location.path ?? undefined, customPath: location.custom }
  /*
   * dsh 只用 npx 跑过也算装过（那时 ~/.dsh 已经建好），不一定有全局命令。
   */
  if (target === 'deepseek' && !location.path && dshInstalled()) return { installed: true, ...base }
  if (!location.path) return { installed: false, hint: INSTALL_HINTS[target], ...base }
  /*
   * DeepSeek 桌面版装了但没启动过：profile 目录还不存在。
   * 这时也不该写 —— 目录里缺 package.json，bundle 列表得由它首次启动时生成，
   * 我们光放一个 patch 文件不会生效。
   */
  if (target === 'deepseekApp' && !dshDesktopReady()) {
    return { installed: false, hint: t('proxy.deepseekAppNotLaunched'), ...base }
  }
  return { installed: true, ...base }
}

/** 没装就抛错，错误文案直接是给用户看的安装指引 */
async function ensureClientInstalled(target: ProxyClientTarget): Promise<void> {
  const result = await detectInstall(target)
  if (!result.installed) throw new Error(result.hint ?? t('proxy.installNotDetected', { target }))
}

// ============ 对外接口 ============

/**
 * 算客户端状态要用的上下文：本地反代的写入目标，加上全部 API反代供应商。
 * 每个客户端接的是哪一方要两边都比对过才知道（见 resolveConnection）。
 */
export interface ClientContext {
  local: ProxyTargetInfo
  relay: RelayState
  /**
   * API反代本机转发服务的端口，与按客户端取它已有的本机 Key（还没接入过的客户端为空串）。
   * 判断接入状态时只读不生成：生成 Key 是写入时的事。
   */
  relayLocal: { port: number; keyOf: (target: ProxyClientTarget) => string }
}

/** 这个目标能不能接这个供应商；不能时抛出给用户看的原因 */
function assertRelayUsable(target: ProxyClientTarget, info: ProxyTargetInfo): void {
  if (!targetProtocol(target, info.protocols)) {
    throw new Error(
      t('relay.protocolUnsupported', {
        name: info.providerName,
        client: installLabel(target),
        protocols: TARGET_PROTOCOLS[target].map((p) => RELAY_PROTOCOL_LABELS[p]).join(' / ')
      })
    )
  }
  if (!info.models.length || !info.model) throw new Error(t('relay.noModels', { name: info.providerName }))
}

export async function applyProxyClient(
  target: ProxyClientTarget,
  info: ProxyTargetInfo,
  context: ClientContext,
  /** 首次接入 Cursor 时运行随包的 Cursor++ 离线安装器 */
  onProgress?: ProgressFn
): Promise<ProxyClientState[]> {
  const relay = isRelay(info)
  if (!info.apiKey.trim()) throw new Error(t(relay ? 'relay.apiKeyRequired' : 'proxy.apiKeyRequiredForApply'))
  if (relay) assertRelayUsable(target, info)
  // 本地反代写的是带这个客户端后缀的 Key，反代据此在日志里认出客户端（API反代本来就是每个客户端一把 Key）
  info = relay ? info : localClientInfo(info, target)
  // 排在最前面：没装的话后面每一步都是在给不存在的客户端造配置文件
  await ensureClientInstalled(target)

  /*
   * 桌面版必须在它没运行的时候改 config.toml。
   * 退出要排在备份之前：它运行期间随时会把内存里的配置回写到这个文件，
   * 备份读早了就会存下一份即将被覆盖的内容。
   */
  if (target === 'codexApp') await quitCodexApp()

  if (target !== 'kiroIde' && target !== 'cursor') await snapshot(target)
  if (target === 'kiroIde') {
    await assertKeyGatewaySupported()
    applyIde(info.gateway)
  } else if (target === 'claudeCode') await applyClaudeCode(info)
  else if (target === 'claudeApp') await applyClaudeApp(info)
  else if (target === 'codexApp') await applyCodexApp(info)
  else if (target === 'deepseek') await applyDeepseek(info)
  else if (target === 'deepseekApp') await applyDeepseekApp(info)
  else if (target === 'vscode') await applyVscode(info)
  else if (target === 'workbuddy') await applyWorkbuddy(info)
  else if (target === 'qoder') await applyQoder(info)
  else if (target === 'zcode') await applyZcode(info)
  else if (target === 'kimi') await applyKimi(info, originalContent(target, kimiConfigPath()))
  else if (target === 'cursor') await applyCursor(info, onProgress)
  else await applyCodex(info)

  // 写成功才记接入方：日志归属、界面上的接入状态都以它为准
  setProxyClientConnection(
    target,
    relay ? { kind: 'relay', providerId: info.providerId ?? '' } : { kind: 'local' }
  )
  // 改接供应商后，dsh 的搜索 Key 只在另一个 dsh 目标还接着本地反代时才留着（见 releaseDshSearchKey）
  if (relay && (target === 'deepseek' || target === 'deepseekApp')) await releaseDshSearchKey(target)

  if (relay) log('info', `[Relay] 已把 ${target} 接到 ${info.providerName}：${clientFiles(target).join('、')}`)
  else log('info', `[Proxy] 已写入 ${target} 配置：${clientFiles(target).join('、')}`)

  /*
   * 不自动把桌面版启回来：用户可能只是想先改配置，突然弹出一个应用很打扰。
   * 弹窗里会按当前是否在运行给出「重启 / 打开」按钮，由用户决定什么时候起。
   */
  return proxyClientStates(context)
}

/** 备份里某个文件写入前的原文；原本不存在时为 null */
function originalContent(target: ProxyClientTarget, file: string): string | null {
  const entry = getProxyClientBackup(target)?.files.find((f) => f.path === file)
  return entry?.existed ? entry.content : null
}

/** 还原成写入前的样子；原本不存在的文件会被删除 */
export async function restoreProxyClient(
  target: ProxyClientTarget,
  /** 还原本身不看它，只用来算还原后的状态 */
  context: ClientContext,
  /** 回传还原进度 */
  onProgress?: ProgressFn
): Promise<ProxyClientState[]> {
  await restoreClientFiles(target, onProgress)
  return proxyClientStates(context)
}

// Only recorded API relay bindings count. Even deleted providers or changed ports
// can leave client files behind. Keep failed backups for the next attempt.
export async function restoreRelayClients(): Promise<{ restored: ProxyClientTarget[]; failures: string[] }> {
  const restored: ProxyClientTarget[] = []
  const failures: string[] = []
  for (const target of PROXY_CLIENT_TARGETS) {
    if (getProxyClientConnection(target)?.kind !== 'relay') continue
    try {
      await restoreClientFiles(target)
      restored.push(target)
    } catch (error) {
      failures.push(`${installLabel(target)} · ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return { restored, failures }
}

async function restoreClientFiles(target: ProxyClientTarget, onProgress?: ProgressFn): Promise<void> {
  const backup = getProxyClientBackup(target)
  if (!backup) throw new Error(t('proxy.noBackup'))

  if (target === 'cursor') {
    await restoreCursorProxy(backup.files)
    onProgress?.(t('proxy.cursorRestoreDone'))
    setProxyClientBackup(target, null)
    setProxyClientConnection(target, null)
    log('info', '[Proxy] 已还原 cursor 写入前的配置')
    return
  }

  // 同样要先退出，否则还原完几秒后它又把 model_provider 写回来（原因见 quitCodexApp）
  if (target === 'codexApp') await quitCodexApp()

  for (const file of backup.files) {
    if (target === 'kiroIde') {
      restoreIde()
      break
    }
    /*
     * config.toml 是共用、且桌面版自己也在写的文件，只摘掉我们那段（原因见 restoreCodexApp），
     * 绝不能用快照整份盖回去。
     */
    if (target === 'codexApp' && file.path === codexConfigPath()) {
      await restoreCodexApp()
      continue
    }
    // The optional web profile may have been skipped on apply, edited by
    // its owner or deleted later. Restore only a file we still manage.
    if (target === 'deepseek' && file.path === dshProfilePath('web')) {
      const current = await readTextIfExists(file.path)
      if (!current?.includes(DSH_MARKER)) continue
    }
    // 同理：VS Code 自己也写这个文件，只摘掉我们那一组
    if (target === 'vscode' && file.path === vscodeModelsPath()) {
      await restoreVscode(file.existed)
      continue
    }
    // 同理：用户会在 WorkBuddy 设置页里增删自定义模型，只摘我们的条目
    if (target === 'qoder' && file.path === qoderSettingsPath()) {
      await restoreQoder()
      continue
    }
    // 同理：用户会在 ZCode 设置里加自己的供应商，只摘我们那一条
    if (target === 'zcode' && file.path === zcodeConfigPath()) {
      await restoreZcode()
      continue
    }
    // 同理：config.toml 里还有它自己的托管供应商等配置，只摘我们那几张表
    if (target === 'kimi' && file.path === kimiConfigPath()) {
      await restoreKimi(file.existed ? file.content : null)
      continue
    }
    if (target === 'workbuddy' && file.path === workbuddyModelsPath()) {
      await restoreWorkbuddy(file)
      continue
    }
    /*
     * 模型目录是两个 Codex 目标共用的产物。还原其中一个时，
     * 另一个还处于已写入状态就把文件留着，否则它那边的界面会显示一个不存在的路径。
     */
    if (
      file.path === codexCatalogPath() &&
      getProxyClientBackup(target === 'codexApp' ? 'codex' : 'codexApp') !== null
    ) {
      continue
    }
    if (file.existed) await writeFileAtomic(file.path, file.content)
    else {
      await fs.unlink(file.path).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
      })
    }
  }
  if (target === 'deepseek' || target === 'deepseekApp') await releaseDshSearchKey(target)
  setProxyClientBackup(target, null)
  setProxyClientConnection(target, null)
  log('info', `[Proxy] 已还原 ${target} 写入前的配置`)
}

/** 各目标「是否已写入」的判定 */
const APPLIED_CHECKS: Record<ProxyClientTarget, (info: ProxyTargetInfo) => Promise<boolean>> = {
  claudeCode: claudeCodeApplied,
  claudeApp: claudeAppApplied,
  codex: codexApplied,
  codexApp: codexAppApplied,
  cursor: cursorApplied,
  deepseek: deepseekApplied,
  deepseekApp: deepseekAppApplied,
  kiroIde: ideApplied,
  vscode: vscodeApplied,
  workbuddy: workbuddyApplied,
  qoder: qoderApplied,
  zcode: zcodeApplied,
  kimi: kimiApplied
}

/** 能探测进程的（图形界面）才有值，命令行版是 undefined */
const APP_RUNNING_CHECKS: Partial<Record<ProxyClientTarget, () => Promise<boolean>>> = {
  claudeApp: claudeAppRunning,
  codexApp: codexAppRunning,
  cursor: cursorRunning,
  deepseekApp: deepseekAppRunning,
  kiroIde: isKiroRunning,
  vscode: vscodeRunning,
  workbuddy: workbuddyRunning,
  qoder: qoderRunning,
  zcode: zcodeRunning,
  kimi: kimiRunning
}

/** 需要用户自己敲的启动命令 */
const CLIENT_COMMANDS: Partial<Record<ProxyClientTarget, () => Promise<string>>> = {
  // Claude Code 读的是全局 settings.json，不用带参数；列出来是为了和 Codex 一样能一键复制
  claudeCode: async () => cliInvoke('claudeCode', 'claude'),
  codex: async () => codexCommand(),
  deepseek: dshCommand
}

export type ConnectedTo = NonNullable<ProxyClientState['connectedTo']>

/**
 * 判断一个客户端现在接的是哪一方。
 *
 * 记下的是某个供应商时先按它比对，对不上（文件被改过、换过端口或本机 Key）再试本地反代；
 * 两个都对不上就算未接入。
 */
export async function resolveConnection(target: ProxyClientTarget, context: ClientContext): Promise<ConnectedTo | undefined> {
  const check = APPLIED_CHECKS[target]
  const providers = context.relay.providers
  const recorded = getProxyClientConnection(target)
  const recordedProvider = recorded?.kind === 'relay' ? providers.find((p) => p.id === recorded.providerId) : undefined
  /*
   * API反代写进客户端的是本机转发地址 + 这个客户端的本机 Key，与接的是哪个供应商无关，
   * 光看配置文件分不出是哪家；接的是谁以接入记录为准（转发服务也是按它转的），所以只试记录里的那家。
   */
  const key = context.relayLocal.keyOf(target)
  const relayCandidate = (p: RelayProvider): { connectedTo: ConnectedTo; info: () => ProxyTargetInfo } => ({
    connectedTo: { kind: 'relay', providerId: p.id, providerName: p.name },
    info: () => relayTargetInfo(p, { port: context.relayLocal.port, apiKey: key })
  })
  const local = { kind: 'local' } as ConnectedTo
  const candidates = [
    ...(recordedProvider && key ? [relayCandidate(recordedProvider)] : []),
    { connectedTo: local, info: () => localClientInfo(context.local, target) },
    // 升级前写入的是不带客户端后缀的默认 Key：照样算接着本地反代，只是日志里认不出客户端，重新写入一次就好
    { connectedTo: local, info: () => context.local }
  ]
  for (const candidate of candidates) {
    if (await check(candidate.info()).catch(() => false)) return candidate.connectedTo
  }
  return undefined
}

export async function proxyClientStates(context: ClientContext): Promise<ProxyClientState[]> {
  const info = context.local
  const currentProvider = context.relay.providers.find((p) => p.id === context.relay.currentId) ?? null
  const targets = CLIENT_ORDER
  const proxyIssue = await proxyLoopbackWarning(info.baseUrl).catch(() => undefined)
  /*
   * 安装检测：Windows 上各目标共用 proxyClientInstall 里「查完才写」的注册表缓存，
   * 并发去查会同时起好几个 PowerShell，所以那里先按顺序查一遍；其余平台没有共享缓存，跟着下面一起并行。
   */
  const installs = new Map<ProxyClientTarget, ClientInstall>()
  if (process.platform === 'win32') {
    for (const target of targets) installs.set(target, await detectInstall(target))
  }
  const installOf = async (target: ProxyClientTarget): Promise<ClientInstall> =>
    installs.get(target) ?? detectInstall(target)

  // 各目标的检查互不依赖（只读文件、探进程），并行跑；结果顺序由 map 保证
  const settled = await Promise.allSettled(
    targets.map(async (target): Promise<ProxyClientState> => {
      /*
       * applied 保持原来的含义（接的是本地反代），本地反代页面照旧按它显示；
       * 接的是哪个供应商看 connectedTo。
       */
      const connectedTo = await resolveConnection(target, context)
      const applied = connectedTo?.kind === 'local'
      // 当前选中的供应商有没有这个客户端能走的协议
      const relaySupported = !!currentProvider && !!targetProtocol(target, currentProvider.protocols)
      const install = await installOf(target)
      // 只有图形界面客户端才探测进程，命令行版由用户自己开终端，不显示「重启」
      const probe = APP_RUNNING_CHECKS[target]
      // Claude Code 与各桌面版直接读默认配置；命令行版走 profile，必须显式带参数
      const command = CLIENT_COMMANDS[target]
      // 系统代理拦回环：本地反代与 API反代都是连 127.0.0.1，两边都要提示
      const loopbackIssue = proxyIssue
      return {
        target,
        paths: displayFiles(target),
        appRunning: probe ? await probe().catch(() => false) : undefined,
        installed: install.installed,
        installPath: install.installPath,
        customPath: install.customPath,
        applied,
        connectedTo,
        relaySupported,
        hasBackup: getProxyClientBackup(target) !== null,
        command: command ? await command().catch(() => undefined) : undefined,
        // 没装是最根本的问题，优先于系统代理等其它提示
        warning: install.hint ?? (await clientWarning(target, loopbackIssue).catch(() => undefined))
      }
    })
  )
  // 出错时和逐个检查时一样，报排在最前的那个目标的错
  const failed = settled.find((result): result is PromiseRejectedResult => result.status === 'rejected')
  if (failed) throw failed.reason
  return settled.map((result) => (result as PromiseFulfilledResult<ProxyClientState>).value)
}

/**
 * 各目标的隐患提示。
 * 命令行版：全局 provider 被指到第三方时提醒（会影响桌面版）。
 * 桌面版：写入本身就会改全局默认，提醒它同时影响不带 --profile 的命令行调用。
 */
/** 只保留根级内容（第一个 [section] 之前），用于判断根键 */
function stripSections(content: string): string {
  const lines = content.split(/\r?\n/)
  const index = lines.findIndex((line) => /^\s*\[/.test(line))
  return (index === -1 ? lines : lines.slice(0, index)).join('\n')
}

/**
 * 命令行版的隐患提示：config.toml 里的全局默认 provider 被指到了第三方。
 * 不带 --profile 时 codex 会走它而不是本反代，容易误判成「写入没生效」。
 * 排除我们自己写的那个——那是「Codex 桌面版」目标的正常结果。
 */
async function codexWarning(): Promise<string | undefined> {
  const content = (await readTextIfExists(codexConfigPath())) ?? ''
  if (!content) return undefined
  const provider = /^\s*model_provider\s*=\s*"([^"]+)"/m.exec(stripSections(content))?.[1]
  if (!provider || provider === 'openai' || provider === CODEX_PROVIDER) return undefined
  return t('proxy.codexGlobalProvider', { provider })
}

/**
 * 卡片上的提示，只留真正会让功能不工作的那一条。
 * 系统代理拦回环是唯一「写入成功但一用就报错」的原因，优先级最高。
 */
async function clientWarning(
  target: ProxyClientTarget,
  /** 系统代理的结论对所有卡片都一样，由调用方查一次传进来 */
  proxyIssue: string | undefined
): Promise<string | undefined> {
  // Cursor 走内置 Cursor++ 补丁 + 本机回环网关，与系统代理无关，无特殊告警。
  if (target === 'cursor') return undefined
  if (proxyIssue) return proxyIssue

  // 命令行版：全局默认 provider 被指到第三方时，不带 --profile 会走错地方
  if (target === 'codex') return codexWarning()
  return undefined
}
