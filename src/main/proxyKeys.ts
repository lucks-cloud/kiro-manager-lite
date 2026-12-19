// 本地反代的多 API Key：鉴权、额度与按 Key 的用量统计
//
// 默认 Key 仍然是 ProxyConfig.apiKey —— 「一键写入」写进各客户端的是它加上客户端后缀（见 clientProxyKey），
// 这里把它合成进列表（id 固定为 PROXY_DEFAULT_KEY_ID），不另存一份，
// 免得两处明文对不上。自定义 Key 用来分给别的工具或别人，各自限额、各自统计。
import { randomBytes, randomUUID, timingSafeEqual } from 'crypto'
import { getProxyApiKeys, getProxyConfig, saveProxyConfig, setProxyApiKeys } from './store'
import { keyUsage as usageMap, resetProxyKeyUsage, stagePromotion } from './proxyUsageStore'
import { emptyStats } from './proxyUsageRows'
export { recordKeyUsage, resetProxyKeyUsage } from './proxyUsageStore'
import { t } from './i18n'
import {
  DEFAULT_PROXY_CONFIG,
  PROXY_CLIENT_TARGETS,
  PROXY_DEFAULT_KEY_ID,
  type ProxyApiKey,
  type ProxyApiKeyView,
  type ProxyClientTarget,
  type ProxyKeyStats,
  type ProxyKeyUsage
} from '../shared/types'

/** 统一的 Key 格式：sk- 前缀让各家客户端的「看起来像不像 Key」校验都能过 */
export function generateProxyKey(): string {
  return `sk-${randomBytes(24).toString('hex')}`
}

/*
 * 「一键写入」写进各客户端的 Key：默认 Key 后面接「-客户端」，如 sk-…-claudeCode。
 * 反代按后缀认出请求来自哪个客户端，记进日志；鉴权、停用、额度和用量统计仍算在默认 Key 名下，
 * 所以换默认 Key、限额这些行为和以前一样。手动配置的客户端用不带后缀的 Key 照样能用，只是日志里认不出是谁。
 */
export function clientProxyKey(key: string, target: ProxyClientTarget): string {
  return key ? `${key}-${target}` : key
}

/** 拆出 clientProxyKey 加的后缀；不带已知客户端后缀时返回 null */
function splitClientKey(given: string): { key: string; client: ProxyClientTarget } | null {
  for (const client of PROXY_CLIENT_TARGETS) {
    const suffix = `-${client}`
    if (given.length > suffix.length && given.endsWith(suffix)) {
      return { key: given.slice(0, -suffix.length), client }
    }
  }
  return null
}

function emptyUsage(keyId: string): ProxyKeyUsage {
  return { keyId, total: emptyStats(), byModel: {}, byDay: {}, recent: [] }
}

// ============ 用量 ============
//
// 存在 proxyUsageStore：内存累加，和按账号的用量合并成一次落盘。

function statsOf(keyId: string): ProxyKeyStats {
  return usageMap()[keyId]?.total ?? emptyStats()
}

export function proxyKeyUsage(keyId: string): ProxyKeyUsage {
  return usageMap()[keyId] ?? emptyUsage(keyId)
}

// ============ Key 列表 ============

/**
 * 默认 Key 的名称里用户自己起的那部分：空，或仍是出厂存进配置的名字（DEFAULT_PROXY_CONFIG.defaultKeyName）时
 * 视为没改过，返回空串，由调用方按当前界面语言给一个名字。
 */
function customKeyName(name: string): string {
  const trimmed = name.trim()
  return trimmed && trimmed !== DEFAULT_PROXY_CONFIG.defaultKeyName ? trimmed : ''
}

/** 默认 Key 合成成列表里的一项；没设置明文时不出现 */
function defaultKey(): ProxyApiKey | null {
  const config = getProxyConfig()
  const key = config.apiKey.trim()
  if (!key) return null
  return {
    id: PROXY_DEFAULT_KEY_ID,
    name: customKeyName(config.defaultKeyName) || t('proxy.defaultKeyName'),
    key,
    creditLimit: normalizeLimit(config.defaultKeyCreditLimit),
    enabled: true,
    createdAt: 0,
    isDefault: true
  }
}

function allKeys(): ProxyApiKey[] {
  const fallback = defaultKey()
  return [...(fallback ? [fallback] : []), ...getProxyApiKeys()]
}

export function listProxyKeys(): ProxyApiKeyView[] {
  return allKeys().map((key) => ({
    ...key,
    total: statsOf(key.id),
    lastUsedAt: usageMap()[key.id]?.lastUsedAt
  }))
}

function normalizeLimit(value: unknown): number {
  const n = Number(value)
  // 空、负数、非数字一律当「不限」，和界面上「不填或填 0 代表不限」一致
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function createProxyKey(input: { name?: string; creditLimit?: number }): ProxyApiKeyView {
  const keys = getProxyApiKeys()
  const name = input.name?.trim() || `key-${Date.now().toString(36).slice(-6)}`
  const entry: ProxyApiKey = {
    id: randomUUID(),
    name,
    key: generateProxyKey(),
    creditLimit: normalizeLimit(input.creditLimit),
    enabled: true,
    createdAt: Date.now()
  }
  setProxyApiKeys([...keys, entry])
  return { ...entry, total: emptyStats() }
}

export function updateProxyKey(
  id: string,
  patch: { name?: string; creditLimit?: number; enabled?: boolean }
): void {
  if (id === PROXY_DEFAULT_KEY_ID) {
    /*
     * 默认 Key 不在自定义列表里，名称与额度存在反代配置上。
     * 不能停用：它是写进各客户端的那一个，停掉等于让所有客户端一起失效，要停就换一个 Key 使用。
     */
    if (patch.enabled === false) throw new Error(t('proxy.defaultKeyCannotDisable'))
    const next: { defaultKeyName?: string; defaultKeyCreditLimit?: number } = {}
    if (patch.name !== undefined && patch.name.trim()) next.defaultKeyName = patch.name.trim()
    if (patch.creditLimit !== undefined) next.defaultKeyCreditLimit = normalizeLimit(patch.creditLimit)
    saveProxyConfig(next)
    return
  }
  const keys = getProxyApiKeys()
  const index = keys.findIndex((k) => k.id === id)
  if (index < 0) throw new Error(t('proxy.keyNotFound'))
  const next = { ...keys[index] }
  if (patch.name !== undefined) next.name = patch.name.trim() || next.name
  if (patch.creditLimit !== undefined) next.creditLimit = normalizeLimit(patch.creditLimit)
  if (patch.enabled !== undefined) next.enabled = !!patch.enabled
  keys[index] = next
  setProxyApiKeys(keys)
}

export function deleteProxyKey(id: string): void {
  if (id === PROXY_DEFAULT_KEY_ID) throw new Error(t('proxy.defaultKeyCannotDelete'))
  setProxyApiKeys(getProxyApiKeys().filter((k) => k.id !== id))
  // 用量一起删：Key 没了，它的统计也没有意义，还白占空间
  resetProxyKeyUsage(id)
}

/**
 * 把一个自定义 Key 设为默认（也就是写进各客户端配置的那一个）。
 *
 * 做法是让两个 Key 互换位置，两串密钥都继续有效，用着它们的客户端不会突然被拒：
 *  - 选中的 Key 成为默认，从自定义列表里移除；
 *  - 原来的默认 Key 变成一个自定义 Key，名为「原默认 Key」。
 * 名称、额度与用量统计都跟着密钥走：默认 Key 的统计挂在固定 id 上，互换时把两边的统计也对调，
 * 否则「默认」这一行会显示另一串密钥攒下的数据。默认 Key 不能停用，所以停用中的不能设为默认。
 */
export function setDefaultProxyKey(id: string): void {
  if (id === PROXY_DEFAULT_KEY_ID) return
  const keys = getProxyApiKeys()
  const target = keys.find((k) => k.id === id)
  if (!target) throw new Error(t('proxy.keyNotFound'))
  if (!target.enabled) throw new Error(t('proxy.disabledKeyCannotBeDefault'))

  const config = getProxyConfig()
  const oldDefault = config.apiKey.trim()
  const rest = keys.filter((k) => k.id !== id)
  const demotedId = oldDefault ? randomUUID() : null
  if (oldDefault && demotedId) {
    // 原默认 Key 带着自己的名称与额度转成自定义 Key；名称还是出厂的「默认」时改个好认的名字
    rest.unshift({
      id: demotedId,
      name: customKeyName(config.defaultKeyName) || t('proxy.demotedKeyName'),
      key: oldDefault,
      creditLimit: normalizeLimit(config.defaultKeyCreditLimit),
      enabled: true,
      createdAt: Date.now()
    })
  }

  const publish = stagePromotion(id, demotedId)
  setProxyApiKeys(rest)
  // 名称与额度跟着 Key 走，换成当前使用后原样保留
  saveProxyConfig({
    apiKey: target.key,
    defaultKeyName: target.name,
    defaultKeyCreditLimit: normalizeLimit(target.creditLimit)
  })
  publish()
}

// ============ 鉴权 ============

export type KeyCheck =
  /** client：Key 带了 clientProxyKey 的后缀时认出的客户端 */
  | { ok: true; keyId?: string; keyName?: string; keyValue?: string; client?: ProxyClientTarget }
  | { ok: false; status: number; message: string }

/** 等长才能比，不等长直接不相等；用恒定时间比较，不给时序侧信道留余地 */
function sameKey(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/**
 * 按客户端带来的密钥找到对应的 Key，并检查停用与额度。
 *
 * 不要求校验时照样尝试匹配：能对上就记到那个 Key 名下，对不上就不记，
 * 这样关掉校验也不会让统计整个失效。
 */
export function checkProxyKey(given: string, required: boolean): KeyCheck {
  const keys = allKeys()
  // 先按整串比：自定义 Key 恰好以「-客户端名」结尾时也不会被拆错
  let match = given ? keys.find((k) => sameKey(k.key, given)) : undefined
  const split = !match && given ? splitClientKey(given) : null
  if (split) match = keys.find((k) => sameKey(k.key, split.key))
  const client = split?.client

  if (!match) {
    // 不要求校验时 Key 对不上也放行；后缀照样能认出客户端
    if (!required) return { ok: true, client }
    if (!keys.length) {
      return {
        ok: false,
        status: 401,
        message: t('proxy.apiKeyNotConfigured')
      }
    }
    return { ok: false, status: 401, message: t('proxy.apiKeyInvalid') }
  }

  if (!match.enabled) {
    return { ok: false, status: 401, message: t('proxy.keyDisabled', { name: match.name }) }
  }

  /*
   * 额度按「已消耗积分 ≥ 上限」判：只能在请求开始前拦，
   * 并发的几个请求可能一起放行、略微超出一点，这是不锁账本换来的简单。
   * 用 429 而不是 401：客户端看到 401 会以为 Key 填错了，让用户去改配置。
   */
  if (match.creditLimit > 0) {
    const used = statsOf(match.id).credits
    if (used >= match.creditLimit) {
      return {
        ok: false,
        status: 429,
        message: t('proxy.keyQuotaExhausted', {
          name: match.name,
          used: used.toFixed(2),
          limit: match.creditLimit
        })
      }
    }
  }

  // keyValue 记客户端实际带来的整串（含后缀），详情里复制出来能直接和客户端配置比对
  return { ok: true, keyId: match.id, keyName: match.name, keyValue: given, client }
}
