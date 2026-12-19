import {
  applyAccountAppend, applyAccountChanges, applyKeyChanges, type AccountAppend, type AccountChanges,
  type KeyChanges, type KeyEditResult
} from '../shared/rowChanges'
// 本地持久化（electron-store，账号数据加密存放）
import { CLOUD_PRESETS, CLOUD_PROTOCOL, CLOUD_TEST_FAILED, cloudMode, cloudOrigin, cloudHistory, type CloudConfirmation, type CloudMode, type CustomCloudChange } from '../shared/cloud'
import { openProfile } from './profileDisk'
import { changeKeyRegion } from '../shared/keyRegion'
import { EMPTY_DATA, PROFILE_DEFAULTS } from '../shared/profileDefaults'
import { app } from 'electron'
import * as path from 'path'
import { mkdirSync } from 'fs'
import { randomBytes } from 'crypto'
import {
  LEGACY_DEFAULT_AWS_SDK_VERSION,
  LEGACY_DEFAULT_KIRO_IDE_VERSION
} from '../shared/kiroVersion'
import {
  DEFAULT_KEY_GATEWAY_DATA,
  DEFAULT_PRIMARY_COLOR,
  DEFAULT_SETTINGS,
  type AccountStoreData,
  type AppSettings,
  DEFAULT_PROXY_CONFIG,
  DEFAULT_RELAY_SERVER_PORT,
  type KeyGatewayData,
  type GatewayFields,
  type KeyEntry,
  type KiroModelInfo,
  type MachineIdBackup,
  type ProxyAccountUsage,
  type ProxyApiKey,
  type ProxyConfig,
  type ProxyKeyUsage,
  type ProxyModelCache,
  type ProxyClientTarget,
  type RelayProvider,
  type RelayServerConfig,
  type RelayState,
  type SubscriptionType
} from '../shared/types'
import { normalizeSubscriptionType } from '../shared/subscription'
import { isLanguageSetting } from '../shared/i18n/core'
import { cleanRelayModels } from '../shared/relayModels'

/** permissions.yaml 开启前的原始状态 */
export interface ShellApproveYamlBackup {
  /** 备份时文件是否存在；false 表示关闭时应删除该文件 */
  existed: boolean
  content: string
}

/** Kiro IDE settings.json 里命令审批相关键的原值 */
export interface ShellApproveSettingsBackup {
  path: string
  /** 原本是否存在该键；false 表示关闭时应删除该键而不是写空数组 */
  hadTrustedCommands: boolean
  trustedCommands?: unknown
  hadCommandDenylist: boolean
  commandDenylist?: unknown
}

/** 开启「自动同意所有 Shell 命令」前的完整配置快照 */
interface ShellApproveBackup {
  savedAt: number
  yaml?: ShellApproveYamlBackup
  settings?: ShellApproveSettingsBackup
}

/** 写入桌面 agent 配置前的原始文件快照，用于「还原」 */
export interface ProxyClientBackupFile {
  path: string
  /** 写入前文件是否存在；false 表示还原时应删除该文件 */
  existed: boolean
  content: string
}

/** 本应用写过 KIRO_API_KEY 的记录，移除时据此还原 */
export interface KiroCliEnvBackup {
  writtenAt: number
  /** macOS / Linux：写过的启动文件；created 表示文件是我们新建的，移除后为空就删掉 */
  files: { path: string; created: boolean }[]
  /** Windows：第一次写入前用户原有的值（没有则为 null），移除时写回 */
  previousWindowsValue: string | null
}

interface ProxyClientBackup {
  savedAt: number
  files: ProxyClientBackupFile[]
}

/**
 * 某个客户端当前接的是哪一方：本地反代，或某个 API反代供应商。
 * 两边共用同一个写入位置，后写的覆盖先写的，所以每个客户端只记一条。
 */
type ProxyClientConnection = { kind: 'local' } | { kind: 'relay'; providerId: string }

interface Schema {
  accountData: AccountStoreData
  settings: AppSettings & { cloudConsent?: { protocol: string; origin: string; mode: string } }
  keyData: KeyGatewayData
  shellApproveBackup: ShellApproveBackup | null
  /** 原始机器码备份：首次重置前自动写入，用户手动备份时覆盖 */
  machineIdBackup: MachineIdBackup | null
  /** 本地反代配置 */
  proxyConfig: ProxyConfig
  /** 升级前的反代按账号用量；现存于 proxyUsageStore，这里只在迁移时读一次 */
  proxyUsage?: ProxyAccountUsage[]
  /** 从账号拉回的模型列表 */
  proxyModels: ProxyModelCache | null
  /** Codex 模型目录的模板条目（取自本机 Codex 自带目录） */
  proxyCodexTemplate: Record<string, unknown> | null
  /** 各桌面 agent 被改写前的配置备份，按目标分别保存 */
  proxyClientBackups: Record<string, ProxyClientBackup>
  /** 用户手动指定的客户端安装位置（.app / .exe / 命令行可执行文件），按目标保存 */
  proxyClientPaths: Record<string, string>
  /** 自定义的反代 API Key（默认 Key 仍在 proxyConfig.apiKey） */
  proxyApiKeys: ProxyApiKey[]
  /** 升级前的反代按 Key 用量；现存于 proxyUsageStore，这里只在迁移时读一次 */
  proxyKeyUsage?: Record<string, ProxyKeyUsage>
  /** 一次性迁移标记：载荷上限默认值 900 → 153600，见 migratePayloadDefault */
  proxyPayloadDefault153600: boolean
  /** 一次性迁移标记：强制校验 API Key 统一打开，见 migratePayloadDefault */
  proxyRequireKeyDefault: boolean
  /** 写入 Kiro CLI 环境变量的记录，见 kiroCliEnv */
  kiroCliEnvBackup: KiroCliEnvBackup | null
  /**
   * API反代的供应商列表。里面有供应商的 API Key，所以放在加密的主库里，
   * 不放进不加密的辅助库（请求日志那份只存用量元信息）。
   */
  relayProviders: RelayProvider[]
  /** 当前选中的供应商 id */
  relayCurrentId: string | null
  /** API反代本机转发服务的配置（端口） */
  relayServerConfig: RelayServerConfig
  /**
   * 各客户端连本机转发服务用的 Key，每个客户端一把：转发服务凭它认出请求来自哪个客户端、
   * 该转给哪个供应商（见 relayServer）。第一次接入时生成，之后一直不变。
   */
  relayClientKeys: Partial<Record<ProxyClientTarget, string>>
  /** 各客户端当前接的是本地反代还是哪个供应商，写入成功时记、还原时清 */
  proxyClientConnections: Partial<Record<ProxyClientTarget, ProxyClientConnection>>
}

const STORE_NAME = 'kiro-account-lite'

/** 升级到 electron-store 12 前的主库副本文件名（不含扩展名），清除全部数据时一并删除 */
export const PRE_UPGRADE_STORE_COPY = `${STORE_NAME}.pre-v1038`

const store = openProfile<Schema>(STORE_NAME, PROFILE_DEFAULTS)

/*
 * 内存快照：electron-store（conf）的每次 get 都会同步读文件、用 pbkdf2 派生密钥、
 * 解密、再整份 JSON.parse；这份文件装着全部账号，反代和 Key 网关每个请求都要读好几次，
 * 直接读会让主线程（界面与 IPC）每次卡上几毫秒。主进程是这个文件唯一的写入方，
 * 所以只在首次读取时解密一次。之后读写都走内存快照，由主进程合并写盘。
 *
 * read 返回深拷贝：调用方拿到的始终是独立对象（语义与 store.get 一致），
 * 就地修改不会悄悄改掉快照，必须经 write 才生效。
 * write 存进快照的是 JSON 往返后的值，与下次从磁盘读回来的内容完全一致。
 */
let snapshot: Schema | null = null

function read<K extends keyof Schema>(key: K): Schema[K] {
  snapshot ??= store.store
  return structuredClone(snapshot[key])
}

/**
 * 不拷贝，直接返回快照里的对象，只给只读调用方用。
 * 账号数据约 2MB，深拷贝一次在主线程上要 1ms 多；反代每个请求选号都要读一遍，
 * 走这条路省掉这次拷贝。返回值不能修改，要改的调用方用 read（经 write 才生效）。
 */
function peek<K extends keyof Schema>(key: K): Readonly<Schema[K]> {
  snapshot ??= store.store
  return snapshot[key]
}

/**
 * 写入合并：快照立即更新（之后的读取马上看到新值），落盘攒一小段时间再一次写完。
 *
 * 为什么要合并：conf 的每次 set 都要把整个文件读回来、pbkdf2 派生密钥、解密、JSON.parse，
 * 改完再派生一次密钥、加密、整份写盘。这个文件装着全部账号，上千个账号时一次就是上百毫秒的主线程阻塞；
 * 批量同步 Key、批量测活、反代刷新 Token 时每秒可能写几十次，界面与 IPC 会被卡住。
 * 合并后同一段时间内的多次修改只落一次盘，内容和逐次写完全一致（写的就是最新快照）。
 *
 * 只延迟 STORE_FLUSH_MS：正常退出、导入后重启、清除数据前都会立即 flushStore，
 * 只有进程被强杀时可能丢最后这一小段的修改。
 */
const STORE_FLUSH_MS = 300
const dirtyKeys = new Set<keyof Schema>()
let storeFlushTimer: NodeJS.Timeout | null = null
let retryDelay = 0

export function hasPendingStoreData(): boolean {
  return dirtyKeys.size > 0
}

/** 把待写的键一次写进磁盘；退出、重启、导出前调用 */
export function flushStore(): void {
  if (storeFlushTimer) {
    clearTimeout(storeFlushTimer)
    storeFlushTimer = null
  }
  if (!snapshot || !dirtyKeys.size) return
  const patch: Partial<Schema> = {}
  for (const key of dirtyKeys) (patch as Record<string, unknown>)[key] = snapshot[key]
  // Only acknowledge the snapshot after a successful synchronous disk write.
  // A failed write must leave the latest in-memory changes available for retry.
  try {
    ;(store.set as (patch: Partial<Schema>) => void)(patch)
    dirtyKeys.clear()
    retryDelay = 0
  } catch (err) {
    retryDelay = Math.min(30000, retryDelay ? retryDelay * 2 : 1000)
    storeFlushTimer = setTimeout(flushInBackground, retryDelay)
    storeFlushTimer.unref()
    throw err
  }
}

function flushInBackground(): void {
  try {
    flushStore()
  } catch {
    console.error('[Store] Could not save changes. Retrying in ' + retryDelay + ' ms')
  }
}

function write<K extends keyof Schema>(key: K, value: Schema[K]): void {
  snapshot ??= store.store
  // 快照里存 JSON 往返后的值，与之后从磁盘读回的内容完全一致，也和调用方的对象断开引用
  snapshot[key] = JSON.parse(JSON.stringify(value)) as Schema[K]
  markDirty(key)
}

function markDirty(key: keyof Schema): void {
  dirtyKeys.add(key)
  if (storeFlushTimer) return
  storeFlushTimer = setTimeout(flushInBackground, STORE_FLUSH_MS)
}

// 兜底：任何退出路径（含 app.exit）在进程结束前都把没写的写掉
process.on('exit', flushStore)

// ============ 初始化 ============

/** 主库回到出厂默认值 */
export function resetStoreData(): void {
  // 清空前丢掉待写的修改，否则它会在清空之后把旧数据又写回去
  if (storeFlushTimer) clearTimeout(storeFlushTimer)
  storeFlushTimer = null
  retryDelay = 0
  dirtyKeys.clear()
  store.clear()
  snapshot = null
  keyView = null
  keyStructure = Symbol()
}

/** 有改写前快照的桌面 agent（即当前写入过、还没还原的那些） */
export function proxyClientBackupTargets(): string[] {
  // 只取键名，不必整表深拷贝
  const all = peek('proxyClientBackups') as Readonly<Record<string, ProxyClientBackup>> | undefined
  return Object.keys(all ?? {})
}

/** The settings badge needs only the number of additional keys, never their usage histories. */
export function proxyExtraKeyCount(): number {
  const entries = peek('proxyApiKeys')
  if (!Array.isArray(entries)) return 0
  let count = 0
  for (const item of entries) if (typeof item?.key === 'string' && !item.isDefault) count++
  return count
}

export function getProxyApiKeys(): ProxyApiKey[] {
  const raw = read('proxyApiKeys') as ProxyApiKey[] | undefined
  return Array.isArray(raw) ? raw.filter((k) => k && typeof k.key === 'string') : []
}

export function setProxyApiKeys(keys: ProxyApiKey[]): void {
  write('proxyApiKeys', keys)
}


export function getProxyCodexTemplate(): Record<string, unknown> | null {
  const raw = read('proxyCodexTemplate') as Record<string, unknown> | null | undefined
  return raw && typeof raw === 'object' ? raw : null
}

export function setProxyCodexTemplate(template: Record<string, unknown> | null): void {
  write('proxyCodexTemplate', template)
}

// Internal readers only map these rows to response objects. A refresh
// replaces the entire array, so concurrent readers retain a stable view.
export function viewProxyModels(): readonly KiroModelInfo[] | undefined {
  const rows = peek('proxyModels')?.models
  return Array.isArray(rows) && rows.length ? rows : undefined
}

export function getProxyModels(): ProxyModelCache | null {
  return viewProxyModels() ? read('proxyModels') : null
}

export function setProxyModels(cache: ProxyModelCache): void {
  write('proxyModels', cache)
}

// Writes, resets and profile handoffs replace the array. Never keep an old
// snapshot alive or index arbitrary model names supplied by clients.
const modelIndexes = new WeakMap<readonly KiroModelInfo[], {
  ids: string[]
  first: Map<string, KiroModelInfo>
}>()

function proxyModelIndex() {
  const models = viewProxyModels()
  if (!models) return
  const cached = modelIndexes.get(models)
  if (cached) return cached
  const ids: string[] = []
  const first = new Map<string, KiroModelInfo>()
  for (const model of models) {
    // Preserve the old map/find behavior on malformed imported catalogs.
    const id = model?.modelId
    if (typeof id !== 'string') return null
    ids.push(id)
    if (!first.has(id)) first.set(id, model)
  }
  const index = { ids, first }
  modelIndexes.set(models, index)
  return index
}

export function getProxyModelIds(): string[] {
  const index = proxyModelIndex()
  if (index === null) return getProxyModels()!.models.map(model => model.modelId)
  return index?.ids.slice() ?? []
}

export function getProxyModelField<K extends 'effort' | 'maxInputTokens'>(
  id: string, field: K
): KiroModelInfo[K] | undefined {
  const index = proxyModelIndex()
  if (index === null) return getProxyModels()!.models.find(model => model.modelId === id)?.[field]
  const value = index?.first.get(id)?.[field]
  // Keep caller-owned nested options and paths without copying the whole list.
  return value && typeof value === 'object' ? structuredClone(value) : value
}

// ============ 本地反代 ============

/**
 * 一次性迁移：磁盘上存的载荷上限若是旧默认值 900，迁到当前默认值 153600。
 *
 * 只靠 DEFAULT_PROXY_CONFIG 不够：saveProxyConfig 每次都把「默认值 + 改动」整份写回，
 * 只要保存过任何一项参数，900 就已经作为实值落了盘，默认值盖不上去。
 * 这里把「恰好等于旧默认值」的存值当成没设置过，删掉让它回落到当前默认。
 *
 * 只跑一次（用标记记住）：迁移之后用户如果自己把它设成 900，那是有意的，不能再被改掉。
 */
let payloadMigrated = false

function migratePayloadDefault(): void {
  // 每次读配置都会经过这里，查过一次就记在内存里
  if (payloadMigrated) return
  payloadMigrated = true
  migrateRequireKeyDefault()
  if (read('proxyPayloadDefault153600')) return
  const raw = read('proxyConfig') as Partial<ProxyConfig> | undefined
  if (raw && raw.payloadLimitKB === 900) {
    const { payloadLimitKB: _old, ...rest } = raw
    // 存的是缺了这个键的对象，读取时由 DEFAULT_PROXY_CONFIG 补上新默认值
    write('proxyConfig', rest as ProxyConfig)
  }
  write('proxyPayloadDefault153600', true)
}

/**
 * 一次性迁移：强制校验 API Key 默认打开。
 * 与载荷上限同理，保存过任何参数后 requireApiKey 已作为实值落盘，默认值盖不上去，
 * 所以对已有配置统一打开一次。之后用户自己关掉是有意的，不再改回来。
 */
function migrateRequireKeyDefault(): void {
  if (read('proxyRequireKeyDefault')) return
  const raw = read('proxyConfig') as Partial<ProxyConfig> | undefined
  if (raw && raw.requireApiKey === false) write('proxyConfig', { ...raw, requireApiKey: true } as ProxyConfig)
  write('proxyRequireKeyDefault', true)
}

export function getProxyConfig(): ProxyConfig {
  migratePayloadDefault()
  const merged = { ...DEFAULT_PROXY_CONFIG, ...(read('proxyConfig') as Partial<ProxyConfig>) }
  /*
   * 界面上没有「一律用默认模型」这个选项，模型一律跟随客户端。
   * 配置里存着 force 的用户没有地方能改回来，所以在唯一的读取入口上归一掉，
   * 否则他们会一直被锁在默认模型上，客户端里怎么切都没用。
   */
  merged.modelMode = 'client'
  return normalizeAccountStrategy(merged)
}

/**
 * 已存配置里的旧调度字段换算成当前策略，保证选号结果不变：
 *  - single + accountId      → selected + [accountId]
 *  - roundRobin + poolIds 非空 → selected + poolIds（旧字段的含义就是在这几个号里轮询）
 * 换算后删掉旧字段；下次保存时写回的就是新形状，这里不会再命中。
 */
function normalizeAccountStrategy(config: ProxyConfig): ProxyConfig {
  const legacy = config as ProxyConfig & { accountId?: string | null; poolIds?: string[] }
  const mode = legacy.accountMode as string
  if (mode === 'single') {
    config.accountMode = 'selected'
    if (!config.accountIds.length && legacy.accountId) config.accountIds = [legacy.accountId]
  } else if (mode === 'roundRobin' && legacy.poolIds?.length && !config.accountIds.length) {
    config.accountMode = 'selected'
    config.accountIds = [...legacy.poolIds]
  } else if (mode !== 'roundRobin' && mode !== 'group' && mode !== 'selected') {
    config.accountMode = 'roundRobin'
  }
  if (config.accountSource !== 'apiKey') config.accountSource = 'account'
  delete legacy.accountId
  delete legacy.poolIds
  return config
}

export function saveProxyConfig(patch: Partial<ProxyConfig>): ProxyConfig {
  const merged = { ...getProxyConfig(), ...patch }
  write('proxyConfig', merged)
  return merged
}

/**
 * 取出主库里残留的反代用量统计并从主库删掉。
 * 统计存在单独的 kiro-proxy-usage 文件（见 proxyUsageStore），这里只在首次载入时调一次，
 * 把主库里残留的数据交过去。
 */
interface LegacyUsage {
  accounts: ProxyAccountUsage[]
  keys: Record<string, ProxyKeyUsage>
}
export function migrateLegacyProxyUsage(persist: (usage: LegacyUsage) => void): LegacyUsage {
  const accounts = read('proxyUsage') as ProxyAccountUsage[] | undefined
  const keys = read('proxyKeyUsage') as Record<string, ProxyKeyUsage> | undefined
  const data = {
    accounts: Array.isArray(accounts) ? accounts : [],
    keys: keys && typeof keys === 'object' ? keys : {}
  }
  // Only relinquish the old copy once its replacement is on disk.
  persist(data)
  /*
   * 用内存快照判断有没有残留，不用 store.has：它每次都要同步读文件、pbkdf2 派生密钥、解密。
   * 这两个键没有任何 write 路径，快照里的有无与磁盘上一致。
   */
  snapshot ??= store.store
  if ('proxyUsage' in snapshot || 'proxyKeyUsage' in snapshot) {
    store.delete('proxyUsage')
    store.delete('proxyKeyUsage')
    snapshot = null
  }
  return data
}

export function getProxyClientBackup(target: string): ProxyClientBackup | null {
  // 只深拷贝取出的这一项，调用方拿到的仍是独立对象
  const all = peek('proxyClientBackups') as Readonly<Record<string, ProxyClientBackup>> | undefined
  const entry = all?.[target]
  return entry && Array.isArray(entry.files) ? structuredClone(entry) : null
}

export function getProxyClientPaths(): Record<string, string> {
  const raw = read('proxyClientPaths') as Record<string, string> | undefined
  return raw && typeof raw === 'object' ? raw : {}
}

/** 传 null 表示清掉手动指定，回到自动检测 */
export function setProxyClientPath(target: string, value: string | null): void {
  // 浅拷贝即可：值都是字符串，write 内部还会 JSON 往返一次断开引用
  const raw = peek('proxyClientPaths') as Readonly<Record<string, string>> | undefined
  const all: Record<string, string> = { ...(raw && typeof raw === 'object' ? raw : {}) }
  if (value) all[target] = value
  else delete all[target]
  write('proxyClientPaths', all)
}

export function setProxyClientBackup(target: string, backup: ProxyClientBackup | null): void {
  // 浅拷贝后写入：write 内部 JSON 往返，不会改到快照里的原对象
  const all = { ...((peek('proxyClientBackups') as Readonly<Record<string, ProxyClientBackup>>) ?? {}) }
  if (backup) all[target] = backup
  else delete all[target]
  write('proxyClientBackups', all)
}

// ============ API反代 ============

/** 读出来的供应商逐条校验形状：手改过的或旧版本写的坏条目直接丢掉，免得界面和写入时报错 */
function isRelayProvider(value: unknown): value is RelayProvider {
  const p = value as Partial<RelayProvider> | null
  return (
    !!p &&
    typeof p === 'object' &&
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.apiKey === 'string' &&
    typeof p.baseUrl === 'string' &&
    Array.isArray(p.protocols) &&
    Array.isArray(p.models)
  )
}

// 供应商变更总会替换整个数组。用数组本身作为缓存键，避免旧数据
// 在还原备份、删除或重新排序后被复用。重复 ID 取第一个有效条目。
const relayIndexes = new WeakMap<readonly RelayProvider[], Map<string, RelayProvider>>()

function findRelayRow(id: string): RelayProvider | undefined {
  const raw = peek('relayProviders')
  if (!Array.isArray(raw)) return
  let index = relayIndexes.get(raw)
  if (!index) {
    index = new Map()
    for (const p of raw) {
      if (isRelayProvider(p) && !index.has(p.id)) index.set(p.id, p)
    }
    relayIndexes.set(raw, index)
  }
  return index.get(id)
}

export function hasRelayProviders(): boolean {
  const raw = peek('relayProviders')
  return Array.isArray(raw) && raw.some(isRelayProvider)
}

/** 普通转发不需要读取模型目录。仅复制请求实际使用的四个字符串。 */
export function getRelayRoute(id: string): Pick<RelayProvider, 'id' | 'name' | 'baseUrl' | 'apiKey'> | undefined {
  const row = findRelayRow(id)
  if (row) return { id: row.id, name: row.name, baseUrl: row.baseUrl, apiKey: row.apiKey }
}

// 旧版本的模型可能是纯 ID 字符串。清洗后模型数组和每条记录都是新对象，
// 其余字段仍要深拷贝，避免调用方修改主库快照。
function copyRelayProvider({ models, ...fields }: RelayProvider): RelayProvider {
  return { ...structuredClone(fields), models: cleanRelayModels(models) }
}

export function getRelayProvider(id: string): RelayProvider | undefined {
  const row = findRelayRow(id)
  return row && copyRelayProvider(row)
}

export function currentRelayProvider(): RelayProvider | null {
  const id = peek('relayCurrentId')
  return id ? getRelayProvider(id) ?? null : null
}

export function getRelayProviders(): RelayProvider[] {
  const raw = peek('relayProviders')
  return Array.isArray(raw) ? raw.filter(isRelayProvider).map(copyRelayProvider) : []
}

export function setRelayProviders(providers: RelayProvider[]): void {
  write('relayProviders', providers)
}

/** 当前选中的供应商；指向的供应商已不存在时按没选处理 */
export function getRelayState(): RelayState {
  const providers = getRelayProviders()
  const id = read('relayCurrentId') as string | null | undefined
  return { providers, currentId: id && providers.some((p) => p.id === id) ? id : null }
}

export function setRelayCurrentId(id: string | null): void {
  write('relayCurrentId', id)
}

export function getRelayServerConfig(): RelayServerConfig {
  const raw = read('relayServerConfig') as Partial<RelayServerConfig> | undefined
  const port = Number(raw?.port)
  return { port: Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_RELAY_SERVER_PORT, disabled: raw?.disabled === true }
}

export function saveRelayServerConfig(config: RelayServerConfig): void {
  write('relayServerConfig', { port: config.port, disabled: config.disabled === true })
}

/** 这个客户端连本机转发服务的 Key；还没有就生成一把记下 */
export function relayClientKey(target: ProxyClientTarget): string {
  const keys = { ...((read('relayClientKeys') as Partial<Record<ProxyClientTarget, string>> | undefined) ?? {}) }
  const existing = keys[target]
  if (typeof existing === 'string' && existing) return existing
  const created = `sk-kml-relay-${randomBytes(24).toString('hex')}`
  keys[target] = created
  write('relayClientKeys', keys)
  return created
}

/** 这个客户端已有的本机 Key；还没接入过 API反代为空串（只读，不生成） */
export function peekRelayClientKey(target: ProxyClientTarget): string {
  const keys = (peek('relayClientKeys') as Readonly<Partial<Record<ProxyClientTarget, string>>> | undefined) ?? {}
  return keys[target] ?? ''
}

/** 按 Key 找客户端；不是任何客户端的 Key 返回 null */
export function relayTargetOfKey(key: string): ProxyClientTarget | null {
  if (!key) return null
  const keys = (peek('relayClientKeys') as Readonly<Partial<Record<ProxyClientTarget, string>>> | undefined) ?? {}
  for (const [target, value] of Object.entries(keys)) {
    if (value === key) return target as ProxyClientTarget
  }
  return null
}

export function getProxyClientConnection(target: ProxyClientTarget): ProxyClientConnection | null {
  const all = peek('proxyClientConnections') as Readonly<Partial<Record<string, ProxyClientConnection>>> | undefined
  const entry = all?.[target]
  if (!entry || typeof entry !== 'object') return null
  if (entry.kind === 'local') return { kind: 'local' }
  if (entry.kind === 'relay' && typeof entry.providerId === 'string') return { kind: 'relay', providerId: entry.providerId }
  return null
}

// The forwarding listener records provider IDs and names on each request.
// Legacy connection intervals stay on disk for older versions. They no
// longer need to be decoded, scanned, copied and rewritten at every switch.
export function setProxyClientConnection(target: ProxyClientTarget, connection: ProxyClientConnection | null): void {
  const records = peek('proxyClientConnections')
  const current = records?.[target]
  if (!connection && current === undefined) return
  if (current?.kind === 'local' && connection?.kind === 'local') return
  if (current?.kind === 'relay' && connection?.kind === 'relay' && current.providerId === connection.providerId) return
  const all = { ...records }
  if (connection) all[target] = connection
  else delete all[target]
  write('proxyClientConnections', all)
}

export function getKiroCliEnvBackup(): KiroCliEnvBackup | null {
  const raw = read('kiroCliEnvBackup') as KiroCliEnvBackup | null | undefined
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.files)) return null
  return raw
}

export function setKiroCliEnvBackup(backup: KiroCliEnvBackup | null): void {
  write('kiroCliEnvBackup', backup)
}

export function getMachineIdBackup(): MachineIdBackup | null {
  const raw = read('machineIdBackup') as MachineIdBackup | null | undefined
  if (!raw || typeof raw !== 'object' || !raw.ids || typeof raw.ids !== 'object') return null
  return raw
}

export function setMachineIdBackup(backup: MachineIdBackup | null): void {
  write('machineIdBackup', backup)
}

/** 权限配置备份：仅在开关开启期间存在，关闭还原后清空 */
export function getShellApproveBackup(): ShellApproveBackup | null {
  const raw = read('shellApproveBackup') as Record<string, unknown> | null | undefined
  if (!raw || typeof raw !== 'object') return null

  // 1.0.4 以下版本写的备份只含 permissions.yaml、字段平铺在顶层，读取时换算成当前形状
  if (typeof raw.content === 'string' && !raw.yaml && !raw.settings) {
    return {
      savedAt: Number(raw.savedAt) || Date.now(),
      yaml: { existed: raw.existed === true, content: raw.content }
    }
  }
  if (!raw.yaml && !raw.settings) return null
  return raw as unknown as ShellApproveBackup
}

export function setShellApproveBackup(backup: ShellApproveBackup | null): void {
  write('shellApproveBackup', backup)
}

/** 当前有效的订阅档位，用于识别磁盘上遗留的废弃值 */
const VALID_SUBSCRIPTION_TYPES = new Set<string>([
  'Free',
  'Pro',
  'Pro_Plus',
  'Pro_Max',
  'Power',
  'Teams',
  'Student'
] satisfies SubscriptionType[])

/**
 * 按 title 重新对齐订阅档位，就地改写并落盘。
 *
 * subscription.type 是从 title 派生出来的持久化值。磁盘上可能有 Power 账号存着
 * 'Enterprise'，而 Enterprise 不是订阅档位（它是登录方式）。判定逻辑只作用于新算出的值，
 * 不重新对齐的话已存的值不会变，筛选面板里的 Power 会一直是 0，除非把每个账号的用量都重新刷一遍。
 *
 * 放在这个唯一读取入口上做，比放在渲染进程的 store.load() 里可靠：后者只在 load
 * 时跑一次，热重载或 store 状态被保留时根本不会执行。
 * 幂等；title 缺失时无判据，只把已废弃的档位归到 Free，其余保持原值。
 */
/**
 * 已对齐过的账号表（按对象身份记）。快照里的账号表只在写入时整体换新，
 * 同一个对象对齐一次就够了；反代每个请求都经 viewAccountData 读一次，
 * 不记的话上千个账号每个请求都要整表再扫一遍。
 */
const alignedTables = new WeakSet<AccountStoreData>()

function alignSubscription(account: AccountStoreData['accounts'][number]): boolean {
  const sub = account.subscription
  if (!sub || (!sub.title && VALID_SUBSCRIPTION_TYPES.has(sub.type))) return false
  const next = sub.title ? normalizeSubscriptionType(sub.title) : 'Free'
  if (next === sub.type) return false
  sub.type = next
  return true
}

function alignSubscriptionTypes(data: AccountStoreData): AccountStoreData {
  if (alignedTables.has(data)) return data
  alignedTables.add(data)
  let changed = false
  for (const account of data.accounts) {
    if (alignSubscription(account)) changed = true
  }
  // 对齐一次就写回，避免每次读取都重算
  if (changed) write('accountData', data)
  return data
}

/** 账号数据的独立副本：调用方可以修改，改完经 setAccountData 落盘 */
export function getAccountData(): AccountStoreData {
  const data = read('accountData') as AccountStoreData | undefined
  if (!data || !Array.isArray(data.accounts)) return EMPTY_DATA
  return alignSubscriptionTypes(data)
}

/**
 * 账号数据的只读视图（不拷贝），给反代选号、健康检查、IPC 下发这类只读不写的场景。
 * 订阅档位同样会对齐：对齐是在快照上就地改写并落盘，和走 getAccountData 结果一致。
 */
export function viewAccountData(): Readonly<AccountStoreData> {
  const data = peek('accountData') as AccountStoreData | undefined
  if (!data || !Array.isArray(data.accounts)) return EMPTY_DATA
  return alignSubscriptionTypes(data)
}

export async function setAccountData(data: AccountStoreData): Promise<void> {
  write('accountData', data)
}

/** 只复制变动字段，复用当前快照中的其他行和字段。 */
function acceptAccountFields(changes: AccountChanges) {
  const current = viewAccountData()
  const next = applyAccountChanges(current, changes)
  for (const edit of changes.rows) {
    if (Object.hasOwn(edit.set, 'subscription')) alignSubscription(next.accounts[edit.index])
  }
  alignedTables.add(next)
  snapshot!.accountData = next
}

/** Electron's IPC caller can still own references inside the patch. */
export function saveAccountFields(input: AccountChanges): void {
  acceptAccountFields(JSON.parse(JSON.stringify(input)))
  markDirty('accountData')
}

function acceptAccountAppend(input: AccountAppend) {
  const current = peek('accountData')
  const next = applyAccountAppend(current, input)
  for (const row of input.rows) alignSubscription(row)
  if (alignedTables.has(current)) alignedTables.add(next)
  snapshot!.accountData = next
}

/** 校验后复用旧行。只向历史保留操作提供这一版的完整 ID 集合。 */
export function saveAccountAppend(input: AccountAppend): string[] {
  const append: AccountAppend = JSON.parse(JSON.stringify(input))
  acceptAccountAppend(append)
  markDirty('accountData')
  return append.ids.concat(append.rows.map(row => row.id))
}

/** 从主进程最新快照删除账号，避免渲染进程用旧整表覆盖主动续期刚写入的新凭证 */
export async function deleteAccountData(
  ids: string[]
): Promise<{ accounts: AccountStoreData; removed: number }> {
  const remove = new Set(ids.filter(Boolean))
  const current = getAccountData()
  if (!remove.size) return { accounts: current, removed: 0 }

  const remaining = current.accounts.filter((account) => !remove.has(account.id))
  const removed = current.accounts.length - remaining.length
  if (!removed) return { accounts: current, removed: 0 }

  const accounts: AccountStoreData = {
    ...current,
    accounts: remaining,
    activeAccountId:
      current.activeAccountId && remove.has(current.activeAccountId)
        ? null
        : current.activeAccountId
  }
  await setAccountData(accounts)
  return { accounts, removed }
}

export function getSettings(): AppSettings {
  const raw = (read('settings') ?? {}) as Partial<Schema['settings']> & { darkMode?: unknown }
  const { darkMode, cloudConsent, ...rest } = raw
  const merged: AppSettings = { ...DEFAULT_SETTINGS, ...rest }
  /*
   * 已存设置里可能只有 darkMode 开关而没有 themeMode，此时按 darkMode 换算，明暗保持不变；
   * 不能直接落到默认的「自动」，否则开着浅色的人会在系统深色时突然变黑。
   * 旧键在下一次保存时自然被丢掉（rest 里已经没有它）。
   */
  if (rest.themeMode === undefined && typeof darkMode === 'boolean') {
    merged.themeMode = darkMode ? 'dark' : 'light'
  }
  // 存值不是十六进制色值（如 system）时回到默认紫
  if (!/^#[0-9a-f]{6}$/i.test(merged.primaryColor)) merged.primaryColor = DEFAULT_PRIMARY_COLOR
  /*
   * 界面语言：新装（一项设置都没存过）默认跟随系统；
   * 从没有这项的旧版本升级上来的，界面原本就是简体中文，保持不变，不因系统是英文就突然换语言。
   * 存值不是认识的语言（如以后删掉的语言）时按跟随系统处理。
   */
  if (rest.language === undefined) {
    merged.language = Object.keys(rest).length > 0 ? 'zh-CN' : 'system'
  } else if (!isLanguageSetting(merged.language)) {
    merged.language = 'system'
  }
  /*
   * Kiro UA 请求头版本号的默认值升级：每次保存设置都会把整份合并结果写盘，没动过这项的用户
   * 存的也是旧默认值。存值恰好等于旧默认组合时视为「没改过」，换成新默认；
   * 用户自己选过的组合原样保留（旧默认 0.12.333 不在级联可选列表里，只可能来自默认值或恢复默认）。
   */
  if (
    merged.kiroIdeVersion === LEGACY_DEFAULT_KIRO_IDE_VERSION &&
    merged.awsSdkVersion === LEGACY_DEFAULT_AWS_SDK_VERSION
  ) {
    merged.kiroIdeVersion = DEFAULT_SETTINGS.kiroIdeVersion
    merged.awsSdkVersion = DEFAULT_SETTINGS.awsSdkVersion
  }
  const origin = cloudOrigin(rest.cloudUrl)
  if (rest.cloudEnabled === undefined) {
    // 从未设置过云端开关（新安装或从没有该功能的版本升级）：默认开启，使用第一个官方地址。
    merged.cloudEnabled = true
    merged.cloudUrl = DEFAULT_SETTINGS.cloudUrl
  } else {
    // 设置过开关后，协议变化或无效地址不能沿用授权，尤其不能把授权转给回退地址。
    merged.cloudEnabled = merged.cloudEnabled === true && !!origin &&
      cloudConsent?.protocol === CLOUD_PROTOCOL && cloudConsent.origin === origin && cloudConsent.mode === cloudMode(origin)
    merged.cloudUrl = origin ?? DEFAULT_SETTINGS.cloudUrl
  }
  merged.cloudCustomUrls = cloudHistory(merged.cloudCustomUrls, merged.cloudUrl)
  merged.cloudCustomModes = pruneCloudModes(merged.cloudCustomModes, merged.cloudCustomUrls)
  return merged
}

/** 只保留仍在自定义列表中的地址及合法模式值，避免历史残留污染界面标注。 */
function pruneCloudModes(input: unknown, urls: string[]): Record<string, CloudMode> {
  const result: Record<string, CloudMode> = {}
  if (input && typeof input === 'object') {
    for (const url of urls) {
      const mode = (input as Record<string, unknown>)[url]
      if (mode === 'relay' || mode === 'direct') result[url] = mode
    }
  }
  return result
}

type CloudTest = (url: string) => Promise<number>
type CloudProbe = (url: string) => Promise<CloudMode>

async function verifyCustomCloud(url: string, testCloud: CloudTest): Promise<void> {
  try {
    await testCloud(url)
  } catch {
    throw new Error(CLOUD_TEST_FAILED)
  }
}

function saveSettingsPatch(patch: Partial<AppSettings>, confirmed?: CloudConfirmation): AppSettings {
  const current = getSettings()
  const merged = { ...current, ...patch }
  if (confirmed) {
    checkCloudChoice(confirmed, current)
    merged.cloudUrl = confirmed.origin
    merged.cloudEnabled = true
  } else {
    merged.cloudEnabled = current.cloudEnabled && merged.cloudUrl === current.cloudUrl && patch.cloudEnabled !== false
  }
  merged.cloudCustomUrls = cloudHistory(merged.cloudCustomUrls, merged.cloudUrl)
  merged.cloudCustomModes = pruneCloudModes(merged.cloudCustomModes, merged.cloudCustomUrls)
  write('settings', {
    ...merged,
    cloudConsent: merged.cloudEnabled
      ? { protocol: CLOUD_PROTOCOL, origin: merged.cloudUrl, mode: cloudMode(merged.cloudUrl) }
      : undefined
  })
  return merged
}

function checkCloudChoice(choice: CloudConfirmation, current: AppSettings): void {
  if (!choice?.origin || cloudOrigin(choice.origin) !== choice.origin ||
      !(CLOUD_PRESETS.includes(choice.origin) || current.cloudCustomUrls.includes(choice.origin))) {
    throw new Error('Unknown cloud address')
  }
  if (choice.previous !== current.cloudUrl || choice.wasEnabled !== current.cloudEnabled) {
    throw new Error('Cloud address changed before confirmation')
  }
}

/** 地址、开关与授权一次写入。自建服务测试结束后重新检查，避免覆盖期间的切换或删除。 */
export async function confirmCloud(choice: CloudConfirmation, testCloud: CloudTest): Promise<AppSettings> {
  checkCloudChoice(choice, getSettings())
  if (!CLOUD_PRESETS.includes(choice.origin)) await verifyCustomCloud(choice.origin, testCloud)
  return saveSettingsPatch({}, choice)
}

export async function setSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const { cloudCustomUrls: _history, cloudConsent: _consent, ...patch } = settings as Partial<Schema['settings']>
  if (patch.cloudEnabled === true || 'cloudUrl' in patch) throw new Error('Cloud confirmation required')
  return saveSettingsPatch(patch)
}

// 探测失败不阻断增删改：按中继标注，真正连接时在握手处校验模式是否相符。
async function probeOrRelay(url: string, probeMode: CloudProbe): Promise<CloudMode> {
  try {
    return await probeMode(url)
  } catch {
    return 'relay'
  }
}

/** 自定义列表维护与启用分开。编辑或删除使用中的地址会撤销原授权。 */
export async function changeCustomCloud(
  change: CustomCloudChange,
  testCloud: CloudTest,
  probeMode: CloudProbe
): Promise<AppSettings> {
  if (change.action === 'add') {
    const address = cloudOrigin(change.url)
    if (!address || CLOUD_PRESETS.includes(address)) throw new Error('Invalid custom cloud URL')
    if (getSettings().cloudCustomUrls.includes(address)) throw new Error('Duplicate custom cloud URL')
    await verifyCustomCloud(address, testCloud)
    const mode = await probeOrRelay(address, probeMode)
    const { cloudCustomUrls, cloudCustomModes } = getSettings()
    if (cloudCustomUrls.includes(address)) throw new Error('Duplicate custom cloud URL')
    return saveSettingsPatch({
      cloudCustomUrls: [address, ...cloudCustomUrls],
      cloudCustomModes: { ...cloudCustomModes, [address]: mode }
    })
  }
  const { url } = change
  let replacement: string | undefined
  if (change.action === 'edit') {
    replacement = cloudOrigin(change.replacement)
    if (!replacement || CLOUD_PRESETS.includes(replacement)) throw new Error('Invalid custom cloud URL')
  } else if (change.action !== 'delete') {
    throw new Error('Invalid custom cloud action')
  }

  function currentSettings(): AppSettings {
    const settings = getSettings()
    const urls = settings.cloudCustomUrls
    if (!urls.includes(url) || (replacement && urls.includes(replacement))) {
      throw new Error('Unknown or duplicate custom cloud URL')
    }
    return settings
  }

  let replacementMode: CloudMode = 'relay'
  if (replacement) {
    currentSettings()
    await verifyCustomCloud(replacement, testCloud)
    replacementMode = await probeOrRelay(replacement, probeMode)
  }
  const { cloudUrl, cloudCustomUrls, cloudCustomModes } = currentSettings()
  const index = cloudCustomUrls.indexOf(url)
  const modes = { ...cloudCustomModes }
  delete modes[url]
  if (replacement) {
    cloudCustomUrls[index] = replacement
    modes[replacement] = replacementMode
  } else {
    cloudCustomUrls.splice(index, 1)
  }
  return saveSettingsPatch({
    cloudCustomUrls,
    cloudCustomModes: modes,
    cloudUrl: cloudUrl === url ? replacement ?? DEFAULT_SETTINGS.cloudUrl : cloudUrl
  })
}

export function getStorePath(): string {
  return store.path
}

// ============ Key 网关数据 ============

/** Key 网关数据的独立副本：调用方可以修改，改完经 setKeyData 落盘 */
export function getKeyData(): KeyGatewayData {
  return normalizeKeyData(read('keyData') as Partial<KeyGatewayData> | undefined)
}

/**
 * Key 网关数据的只读视图，按快照对象身份缓存，写入后自动失效。
 *
 * 网关每转发一个请求都要读当前 Key 与区域，走 getKeyData 就是整表深拷贝再逐条补默认值；
 * 上千个 Key 时这一步每个请求都要好几毫秒。返回值不能修改，要改的调用方用 getKeyData。
 */
let keyView: { source: unknown; data: KeyGatewayData; positions?: Map<string, number> } | null = null
// Replacing the table can change row order or the active key. Usage and
// chat results preserve the structure and must not starve a pending edit.
let keyStructure = Symbol()

export function viewKeyData(): Readonly<KeyGatewayData> {
  const source = peek('keyData')
  if (keyView?.source !== source) {
    // normalizeKeyData creates a new container and key list. This view shares
    // immutable entries. Mutations still use getKeyData's independent copy.
    keyView = { source, data: normalizeKeyData(source) }
  }
  return keyView.data
}

// Structural changes rebuild the index on demand. A usage refresh keeps
// the same order and can reuse it even when other rows finish concurrently.
function keyPosition(id: string, data: Readonly<KeyGatewayData>): number | undefined {
  const view = keyView!
  if (!view.positions) {
    const positions = new Map<string, number>()
    data.keys.forEach((row, index) => {
      if (!positions.has(row.id)) positions.set(row.id, index)
    })
    view.positions = positions
  }
  return view.positions.get(id)
}

export function viewKeyEntry(id: string): Readonly<KeyEntry> | undefined {
  const data = viewKeyData()
  const index = keyPosition(id, data)
  return index === undefined ? undefined : data.keys[index]
}

/** Store just the new version of a single entry. Old read views stay immutable.
 * Changes to identity, order or region still go through setKeyData. */
export function updateKeyEntry(
  id: string, change: (entry: KeyEntry) => boolean | void
): Readonly<KeyEntry> | undefined {
  const data = viewKeyData()
  const index = keyPosition(id, data)
  if (index === undefined) return
  const previous = data.keys[index]
  const row = structuredClone(previous)
  if (change(row) === false) return
  if (row.id !== previous.id || row.key !== previous.key || row.region !== previous.region) {
    throw Error('Invalid key entry update')
  }
  const entry = JSON.parse(JSON.stringify(row)) as KeyEntry
  const keys = data.keys.slice()
  keys[index] = entry
  const next = { ...data, keys }
  snapshot!.keyData = next
  keyView = { source: next, data: next, positions: keyView!.positions }
  markDirty('keyData')
  return entry
}

/** 编辑备注、分组和回收站时复用旧行及位置索引。先更新本地只读视图，保证后续用量更新能读到新值。 */
function acceptKeyFields(changes: KeyChanges) {
  const current = viewKeyData()
  const next = applyKeyChanges(current, changes)
  snapshot!.keyData = next
  keyView = { source: next, data: next, positions: keyView?.positions }
  return next
}

export async function saveKeyFields(changes: KeyChanges, mode?: string): Promise<KeyEditResult> {
  if (!changes.rows.length && !changes.fields.groups) return mode === 'keyFields' ? changes : viewKeyData()
  const next = acceptKeyFields(changes)
  markDirty('keyData')
  return mode === 'keyFields' ? changes : next
}

type GatewaySetting =
  | { kind: 'region'; id: string; index: number; previous: string; region: string }
  | { kind: 'select'; id: string; index: number; previous: string | null; region: string }
  | { kind: 'ports'; ports: KeyGatewayData['ports'] }

function stageGatewaySetting(current: Readonly<KeyGatewayData>, plan: GatewaySetting) {
  if (plan?.kind === 'ports') {
    const { krs, cps } = plan.ports ?? {}
    if (current.enabled || !Number.isInteger(krs) || !Number.isInteger(cps)) throw Error('Gateway settings changed')
    if (current.ports.krs === krs && current.ports.cps === cps && Object.keys(current.ports).length === 2) return
    return { ...current, ports: { krs, cps } }
  }
  if ((plan?.kind !== 'region' && plan?.kind !== 'select') || typeof plan.id !== 'string' ||
      !Number.isSafeInteger(plan.index) || typeof plan.region !== 'string' || !plan.region) {
    throw Error(plan?.kind === 'select' ? 'Invalid selection plan' : 'Invalid region plan')
  }
  const { index, id, previous, region } = plan
  const before = current.keys[index]
  if (before?.id !== id ||
      (keyView?.positions?.get(id) ?? current.keys.findIndex(row => row.id === id)) !== index) {
    throw Error(plan.kind === 'select' ? 'Gateway selection changed' : 'Key region changed')
  }
  if (plan.kind === 'select') {
    if (current.enabled !== true || before.region !== region || (current.activeKeyId ?? null) !== previous) {
      throw Error('Gateway selection changed')
    }
    if (previous === id) return
    return { ...current, activeKeyId: id }
  }
  if (typeof previous !== 'string' || before.region !== previous) throw Error('Key region changed')
  if (previous === region) return
  const keys = current.keys.slice()
  keys[index] = { ...before }
  changeKeyRegion(keys[index], region)
  return { ...current, keys, region }
}

/** 校验端点期间若表格被替换，改为返回最新全量数据。 */
export function saveGatewayFields(plan: GatewaySetting): () => GatewayFields | KeyGatewayData {
  const next = stageGatewaySetting(viewKeyData(), plan)
  if (next) {
    keyStructure = Symbol()
    snapshot!.keyData = next
    keyView = { source: next, data: next, positions: keyView?.positions }
    markDirty('keyData')
  }
  const structure = keyStructure
  return () => {
    if (keyStructure !== structure) return getKeyData()
    const { keys, ports, region, settingsPath } = viewKeyData()
    const fields: GatewayFields = { kind: 'gatewayFields', size: keys.length, region, ports: { ...ports } }
    if (settingsPath !== undefined) fields.settingsPath = settingsPath
    if (plan.kind === 'region') {
      fields.row = { index: plan.index, id: plan.id, previous: plan.previous, region: plan.region }
    } else if (plan.kind === 'select') {
      fields.selection = { index: plan.index, id: plan.id, region: plan.region }
    }
    return fields
  }
}

/** A rebind changes the path only. Keep row positions and in-flight usage intact. */
export function saveGatewaySettingsPath(settingsPath: string): void {
  const data = viewKeyData()
  const next = { ...data, settingsPath }
  snapshot!.keyData = next
  keyView = { source: next, data: next, positions: keyView?.positions }
  markDirty('keyData')
}

function normalizeKeyData(data: Partial<KeyGatewayData> | undefined): KeyGatewayData {
  // 用默认值打底，兼容旧数据缺字段
  const merged: KeyGatewayData = { ...DEFAULT_KEY_GATEWAY_DATA, ...(data ?? {}) }
  if (!Array.isArray(merged.keys)) merged.keys = []
  if (!merged.ports || typeof merged.ports.krs !== 'number' || typeof merged.ports.cps !== 'number') {
    merged.ports = { ...DEFAULT_KEY_GATEWAY_DATA.ports }
  }
  // 区域按 Key 各存一份；没有 region 的 Key（1.0.6 以下版本写入）沿用顶层的全局区域
  const fallbackRegion = String(merged.region || DEFAULT_KEY_GATEWAY_DATA.region).trim()
  merged.region = fallbackRegion || DEFAULT_KEY_GATEWAY_DATA.region
  merged.keys = merged.keys.map((entry) =>
    entry.region ? entry : { ...entry, region: merged.region }
  )
  // 当前 Key 只属于已开启的网关；网关关闭或 activeKeyId 指向不存在的 Key 时清空。
  if (!merged.enabled || !merged.keys.some((entry) => entry.id === merged.activeKeyId)) {
    merged.activeKeyId = null
  }
  return merged
}

export function setKeyData(data: KeyGatewayData): void {
  keyView = null
  keyStructure = Symbol()
  write('keyData', {
    ...data,
    activeKeyId: data.enabled ? (data.activeKeyId ?? null) : null
  })
}

// ============ 备份目录 ============

/** 自动备份的 JSON 存放位置；清除全部数据时整个目录一起删 */
export function getBackupDir(): string {
  return path.join(app.getPath('userData'), 'backups')
}

/**
 * 确保备份目录存在。启动时就建好：设置页上能看到这个路径、能点「打开备份目录」，
 * 不能等第一次备份才出现（目录不存在时打开会静默失败，看起来像按钮坏了）。
 */
export function ensureBackupDir(): string {
  const dir = getBackupDir()
  try {
    mkdirSync(dir, { recursive: true })
  } catch (error) {
    console.warn('[Store] 创建备份目录失败:', error)
  }
  return dir
}
