// 明文 JSON 备份包含账号凭证、分组、API Key、用量和供应商数据。监听端口、客户端绑定和请求日志留在本机。
// format 标识备份类型，只有不兼容的结构变更才递增 schemaVersion。
// 导入时跳过未知分区，保留未知字段，缺失分区保持本机内容。结构转换集中在 migrate。
import { app } from 'electron'
import Store from 'electron-store'
import { existsSync, rmSync } from 'fs'
import * as path from 'path'
import {
  getAccountData,
  getBackupDir,
  getKeyData,
  getProxyApiKeys,
  getProxyConfig,
  getRelayState,
  PRE_UPGRADE_STORE_COPY,
  resetStoreData,
  saveProxyConfig,
  setAccountData,
  setKeyData,
  setProxyApiKeys,
  setRelayCurrentId,
  setRelayProviders
} from './store'
import { flushUsageHistory } from './usageHistory'
import { clearRefreshTaskLogs } from './refreshTaskLog'
import { flushGatewayHistory } from './gatewayHistory'
import { flushProxyData } from './proxyServer'
import { t } from './i18n'
import type {
  AccountStoreData,
  DataBackupSummary,
  KeyGatewayData,
  ProxyApiKey,
  RelayProvider
} from '../shared/types'

const FORMAT = 'kiro-manager-lite-data'
/** 当前写出的结构版本；读到更大的版本仍按已知字段导入，并在摘要里提示 */
const SCHEMA_VERSION = 1

/** 辅助库的 electron-store 名字；和各模块里 new Store({ name }) 保持一致 */
const USAGE_HISTORY_STORE = 'kiro-usage-history'
const GATEWAY_HISTORY_STORE = 'kiro-gateway-history'
/** 初始化时一并清掉的辅助库（含反代请求日志与 API反代的请求日志，它们不导出） */
const AUX_STORES = [
  USAGE_HISTORY_STORE,
  GATEWAY_HISTORY_STORE,
  'kiro-proxy-logs',
  'kiro-proxy-usage',
  'kiro-relay-logs'
] as const

type Json = Record<string, unknown>

interface DataSections {
  accounts?: AccountStoreData
  apiKeys?: Pick<KeyGatewayData, 'keys' | 'groups'>
  accountUsageHistory?: Json
  apiKeyUsageHistory?: { totals?: Json; points?: Json }
  proxyApiKeys?: {
    /** 默认 Key 存在反代配置里，不在列表中，单独带出来 */
    defaultKey?: { key: string; name?: string; creditLimit?: number } | null
    keys?: ProxyApiKey[]
  }
  relayProviders?: {
    providers?: RelayProvider[]
    currentId?: string | null
  }
}

interface DataFile {
  format: typeof FORMAT
  schemaVersion: number
  /** 导出时的应用版本 */
  appVersion: string
  /** 导出时间，毫秒时间戳 */
  exportedAt: number
  /** 同一时间的可读形式（本地时区的 ISO），方便直接打开文件看 */
  exportedAtText: string
  platform: string
  sections: DataSections
  /** 留给以后的附加信息，读取时不依赖它 */
  [extra: string]: unknown
}

/** 导入前给用户看的摘要；文件路径由调用方补上 */
type BackupSummary = Omit<DataBackupSummary, 'file'>

/**
 * 辅助库按名字新开一个实例读写：各模块自己的实例是私有的，
 * electron-store 同名同目录就是同一个文件，多开实例只是多一个读写入口。
 */
function auxStore(name: string): Store<Json> {
  return new Store<Json>({ name })
}

function isObject(value: unknown): value is Json {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function localIso(at: number): string {
  const d = new Date(at)
  const offset = -d.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const pad = (n: number): string => String(Math.floor(Math.abs(n))).padStart(2, '0')
  const local = new Date(at + offset * 60_000).toISOString().slice(0, 19)
  return `${local}${sign}${pad(offset / 60)}:${pad(offset % 60)}`
}

/** 生成导出内容（格式化的 JSON 文本）。先把各模块内存里没落盘的数据刷下去，导出的才是最新的 */
export async function buildBackup(): Promise<string> {
  flushGatewayHistory()
  await flushUsageHistory()
  flushProxyData()
  const at = Date.now()
  const keyData = getKeyData()
  const proxyConfig = getProxyConfig()
  const defaultKey = proxyConfig.apiKey.trim()
  const gateway = auxStore(GATEWAY_HISTORY_STORE)
  const file: DataFile = {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    appVersion: app.getVersion(),
    exportedAt: at,
    exportedAtText: localIso(at),
    platform: process.platform,
    sections: {
      accounts: getAccountData(),
      apiKeys: { keys: keyData.keys, groups: keyData.groups ?? [] },
      accountUsageHistory: (auxStore(USAGE_HISTORY_STORE).get('history') as Json) ?? {},
      apiKeyUsageHistory: {
        totals: (gateway.get('totals') as Json) ?? {},
        points: (gateway.get('points') as Json) ?? {}
      },
      proxyApiKeys: {
        defaultKey: defaultKey
          ? { key: defaultKey, name: proxyConfig.defaultKeyName, creditLimit: proxyConfig.defaultKeyCreditLimit }
          : null,
        keys: getProxyApiKeys()
      },
      relayProviders: getRelayState()
    }
  }
  return `${JSON.stringify(file, null, 2)}\n`
}

/** 按 schemaVersion 将备份转换为导入所需的结构。 */
function migrate(file: DataFile): DataFile {
  return file
}

/** 解析并校验；不是本应用导出的文件一律拒绝 */
export function parseBackup(text: string): DataFile {
  let parsed: unknown
  try {
    // 去掉 BOM：用 Windows 记事本另存过的文件开头会带一个
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error(t('service.backupUnreadable'))
  }
  if (!isObject(parsed) || parsed.format !== FORMAT || !isObject(parsed.sections)) {
    throw new Error(t('service.backupNotOurs'))
  }
  const version = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1
  return migrate({ ...(parsed as DataFile), schemaVersion: version })
}

function arrayLength(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

export function summarizeBackup(file: DataFile): BackupSummary {
  const s = file.sections
  const proxyKeys = arrayLength(s.proxyApiKeys?.keys) + (s.proxyApiKeys?.defaultKey?.key ? 1 : 0)
  return {
    exportedAt: typeof file.exportedAt === 'number' ? file.exportedAt : 0,
    appVersion: typeof file.appVersion === 'string' ? file.appVersion : '',
    newerSchema: file.schemaVersion > SCHEMA_VERSION,
    accounts: isObject(s.accounts) ? arrayLength(s.accounts.accounts) : null,
    apiKeys: isObject(s.apiKeys) ? arrayLength(s.apiKeys.keys) : null,
    proxyKeys: isObject(s.proxyApiKeys) ? proxyKeys : null,
    usageHistory: isObject(s.accountUsageHistory) || isObject(s.apiKeyUsageHistory)
  }
}

/**
 * 把文件里带了的分区写进本机，没带的分区保持现状。必须同步执行完、紧接着重启应用：
 * 各模块手里还有内存缓存与延迟落盘的定时器，给它们留出运行的机会，就会把旧数据写回去。
 */
export function applyBackup(file: DataFile): void {
  const s = file.sections

  if (isObject(s.accounts) && Array.isArray(s.accounts.accounts)) {
    const current = getAccountData()
    void setAccountData({
      ...current,
      ...s.accounts,
      version: current.version,
      accounts: s.accounts.accounts,
      groups: Array.isArray(s.accounts.groups) ? s.accounts.groups : []
    })
  }

  if (isObject(s.apiKeys) && Array.isArray(s.apiKeys.keys)) {
    // 网关开关、端口、IDE 端点原值是本机的，只换 Key 和分组；当前 Key 不在新列表里时 getKeyData 会自动置空
    const current = getKeyData()
    setKeyData({
      ...current,
      keys: s.apiKeys.keys,
      groups: Array.isArray(s.apiKeys.groups) ? s.apiKeys.groups : []
    })
  }

  if (isObject(s.accountUsageHistory)) {
    auxStore(USAGE_HISTORY_STORE).set('history', s.accountUsageHistory)
  }

  if (isObject(s.apiKeyUsageHistory)) {
    const gateway = auxStore(GATEWAY_HISTORY_STORE)
    gateway.set('totals', isObject(s.apiKeyUsageHistory.totals) ? s.apiKeyUsageHistory.totals : {})
    gateway.set('points', isObject(s.apiKeyUsageHistory.points) ? s.apiKeyUsageHistory.points : {})
  }

  if (isObject(s.proxyApiKeys)) {
    if (Array.isArray(s.proxyApiKeys.keys)) setProxyApiKeys(s.proxyApiKeys.keys)
    const def = s.proxyApiKeys.defaultKey
    if (isObject(def) && typeof def.key === 'string' && def.key.trim()) {
      saveProxyConfig({
        apiKey: def.key.trim(),
        ...(typeof def.name === 'string' ? { defaultKeyName: def.name } : {}),
        ...(typeof def.creditLimit === 'number' ? { defaultKeyCreditLimit: def.creditLimit } : {})
      })
    }
  }

  if (isObject(s.relayProviders) && Array.isArray(s.relayProviders.providers)) {
    // 形状不对的条目由 getRelayProviders 读的时候滤掉；选中的不在列表里时 getRelayState 按没选处理
    setRelayProviders(s.relayProviders.providers)
    const currentId = s.relayProviders.currentId
    setRelayCurrentId(typeof currentId === 'string' && currentId ? currentId : null)
  }
}

/**
 * 全部数据回到初始状态（同样要紧接着重启）：主库、辅助库、备份目录、内置浏览器登录缓存。
 * 系统日志由调用方先用 clearLogs 清掉；还原外部配置（机器码、Kiro IDE 端点、权限、桌面 agent）也由调用方先做，
 * 这里只管本应用自己的数据。
 */
export async function wipeLocalData(): Promise<void> {
  resetStoreData()
  for (const name of AUX_STORES) auxStore(name).clear()
  // 任务日志在内存里有缓存，走模块自己的清空，退出时的落盘才不会把旧日志写回去
  await clearRefreshTaskLogs()
  const userData = app.getPath('userData')
  for (const dir of [getBackupDir(), path.join(userData, 'login-browser')]) {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
  }
  // 主库格式转换时的备份包含凭据，清除全部数据时须一并删除。
  const legacyCopy = path.join(userData, `${PRE_UPGRADE_STORE_COPY}.json`)
  if (existsSync(legacyCopy)) rmSync(legacyCopy, { force: true })
}
