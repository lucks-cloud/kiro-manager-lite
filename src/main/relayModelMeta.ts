// API反代：查模型资料（上下文窗口、输出上限、推理、思考等级、图片输入）
//
// 中转站的 /v1/models 只给 id（new-api 系多一个 owned_by），这些参数得另外查。做法照 cc-switch
// （src/lib/modelMetadata.ts 的 resolveModelMetadata），逐字段按优先级取值，前面的来源没写的字段才由后面的补：
//  1. models.dev 里按请求地址认出的那家供应商（provider.api 与请求地址是同一个接口）；
//  2. models.dev 里的原厂条目：各家的同名条目用 canonical_model_id 指回原厂（anthropic/claude-opus-4-6），
//     GPT 的窗口按 GPT_CONTEXT_WINDOW_CAP 封顶。比 cc-switch 宽松：同名条目按写法变体多找几种
//     （点与短横、日期快照、版本号前的 v），指向按票数过半认定，原厂名下已经没有这一条时按各家托管条目取常见值，
//     细节见 idVariants 与 resolveVendor。claude-sonnet-4.5、deepseek-3.2 这类 cc-switch 查不到的由此补上；
//  3. 本机本地反代从 Kiro 账号拉到的模型列表（cc-switch 没有这一层）。不少中转站背后就是 Kiro，
//     模型名一模一样，models.dev 实在查不到的（auto 等）从这里补。
//
// models.dev 的 api.json 解压后约 7MB，只留用得到的几个字段存一份到 userData，12 小时内不重复下载；
// 下载失败时用旧的那份，一份都没有就只查 Kiro 列表，界面上提示一句。
import { app } from 'electron'
import * as fs from 'fs/promises'
import * as path from 'path'
import { httpRequest } from './net'
import { log } from './logger'
import { t } from './i18n'
import { writeFileAtomic } from './utils'
import { getProxyModels } from './store'
import { errorMessage } from '../shared/errors'
import { GPT_CONTEXT_WINDOW_CAP, RELAY_EFFORT_LEVELS, isGptModelId, normalizeModelId } from '../shared/relayModels'
import type {
  KiroModelInfo,
  RelayModelMeta,
  RelayModelMetaInput,
  RelayModelMetaResult,
  RelayModelMetaSource
} from '../shared/types'

const MODELS_DEV_URL = 'https://models.dev/api.json'
const FETCH_TIMEOUT_MS = 60_000
/** 响应体上限，与 cc-switch 一致；正常是 7MB 左右 */
const MAX_BYTES = 32 * 1024 * 1024
/** 资料多久算旧：models.dev 一天更新几次，模型的窗口、档位很少变 */
const FRESH_MS = 12 * 60 * 60 * 1000

/**
 * 不查 models.dev 的 id：auto 是中转站自己的「自动选模型」，models.dev 里同名的是别家的路由条目
 * （morph 名下的 auto 只有 32K），借过来只会填错。
 */
const PSEUDO_IDS = new Set(['auto'])

// ============ models.dev 资料：精简后的形状 ============

/** 一个模型条目里用得到的字段（键名缩短，存盘小一些） */
interface DevModel {
  /** 条目自己的 id；和所在的键相同时不存 */
  id?: string
  /** canonical_model_id，如 anthropic/claude-opus-4-6 */
  c?: string
  ctx?: number
  out?: number
  r?: boolean
  /** reasoning_options 里 type 为 effort 的取值 */
  e?: string[]
  /** modalities.input */
  in?: string[]
}

interface DevProvider {
  api?: string
  models: Record<string, DevModel>
}

interface DevData {
  fetchedAt: number
  providers: Record<string, DevProvider>
}

/** 正整数（接受数字字符串）；其余为 undefined。与 cc-switch 的 positiveInteger 一致 */
function positiveInteger(value: unknown): number | undefined {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : undefined
}

/** 去空、小写、去重的字符串列表；空列表为 undefined。与 cc-switch 的 stringList 一致 */
function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const list = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  return list.length ? [...new Set(list)] : undefined
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** 把 api.json 精简成 DevData：每个模型只留 id、canonical、窗口、输出、推理、档位、输入模态 */
function compactModelsDev(raw: unknown, fetchedAt: number): DevData {
  const providers: Record<string, DevProvider> = {}
  if (!isObject(raw)) return { fetchedAt, providers }
  for (const [providerId, provider] of Object.entries(raw)) {
    if (!isObject(provider)) continue
    const models: Record<string, DevModel> = {}
    for (const [key, model] of Object.entries(isObject(provider.models) ? provider.models : {})) {
      if (!isObject(model)) continue
      const limit = isObject(model.limit) ? model.limit : {}
      const options = Array.isArray(model.reasoning_options) ? model.reasoning_options : []
      const efforts = stringList(
        options.filter((o) => isObject(o) && o.type === 'effort').flatMap((o) => (isObject(o) && Array.isArray(o.values) ? o.values : []))
      )
      const entry: DevModel = {}
      if (typeof model.id === 'string' && model.id !== key) entry.id = model.id
      if (typeof model.canonical_model_id === 'string') entry.c = model.canonical_model_id
      const ctx = positiveInteger(limit.context)
      if (ctx) entry.ctx = ctx
      const out = positiveInteger(limit.output)
      if (out) entry.out = out
      if (typeof model.reasoning === 'boolean') entry.r = model.reasoning
      if (efforts) entry.e = efforts
      const input = stringList(isObject(model.modalities) ? model.modalities.input : undefined)
      if (input) entry.in = input
      models[key] = entry
    }
    providers[providerId] = { ...(typeof provider.api === 'string' ? { api: provider.api } : {}), models }
  }
  return { fetchedAt, providers }
}

// ============ 索引与查找（照 cc-switch） ============

const VERSION_SEGMENT = /^v\d+(?:(?:alpha|beta)\d*)?$/
const REQUEST_SEGMENTS = new Set(['responses', 'messages'])

/**
 * 地址归一成「域名 + 路径」，去掉末尾的版本号（v1、v4、v1beta）与请求路径（chat/completions、responses、messages）。
 * 其余路径必须完全一致才算同一个接口：同域名下不同路径常是不同套餐，窗口和价格都不同。
 */
function endpointKey(url: string): string | null {
  const trimmed = url.trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }
  const segments = parsed.pathname
    .split('/')
    .filter(Boolean)
    .map((s) => s.toLowerCase())
  for (;;) {
    const last = segments[segments.length - 1]
    if (last === 'completions' && segments[segments.length - 2] === 'chat') segments.length -= 2
    else if (last && (REQUEST_SEGMENTS.has(last) || VERSION_SEGMENT.test(last))) segments.length -= 1
    else break
  }
  return [parsed.hostname.toLowerCase(), ...segments].join('/')
}

interface DevIndex {
  providers: { id: string; endpoint: string | null; models: Map<string, DevModel> }[]
  byId: Map<string, Map<string, DevModel>>
  /** 归一 id → 各家的同名条目，给原厂兜底用 */
  byNormalizedId: Map<string, { providerId: string; key: string; model: DevModel }[]>
  /** 被 canonical_model_id 指向过的供应商，即原厂 */
  vendors: Set<string>
}

function buildIndex(data: DevData): DevIndex {
  const providers: DevIndex['providers'] = []
  const byId = new Map<string, Map<string, DevModel>>()
  const byNormalizedId: DevIndex['byNormalizedId'] = new Map()
  const vendors = new Set<string>()
  for (const [providerId, provider] of Object.entries(data.providers)) {
    const models = new Map(Object.entries(provider.models))
    for (const [key, model] of models) {
      const normalized = normalizeModelId(key)
      if (normalized) {
        const list = byNormalizedId.get(normalized) ?? []
        list.push({ providerId, key, model })
        byNormalizedId.set(normalized, list)
      }
      if (model.c?.includes('/')) vendors.add(model.c.slice(0, model.c.indexOf('/')))
    }
    providers.push({ id: providerId, endpoint: provider.api ? endpointKey(provider.api) : null, models })
    byId.set(providerId, models)
  }
  return { providers, byId, byNormalizedId, vendors }
}

/** 精确 → 不分大小写 → 归一后相同的第一个 */
function findModelInMap(models: Map<string, DevModel>, modelId: string): DevModel | undefined {
  const exact = models.get(modelId)
  if (exact) return exact
  const lower = modelId.toLowerCase()
  const normalized = normalizeModelId(modelId)
  let normalizedMatch: DevModel | undefined
  for (const [key, model] of models) {
    if (key.toLowerCase() === lower) return model
    if (!normalizedMatch && normalizeModelId(key) === normalized) normalizedMatch = model
  }
  return normalizedMatch
}

/**
 * 同一个模型的几种常见写法（都已归一）。models.dev 各家写法不一，中转站也是：
 *  - 版本号的点与短横：claude-sonnet-4.5 ↔ claude-sonnet-4-5（只转 1~2 位的小版本，日期不受影响）；
 *  - 日期快照：claude-sonnet-4-5-20250929、gpt-4o-2024-08-06 → 去掉日期；
 *  - 版本号前的 v：deepseek-3.2 ↔ deepseek-v3.2。
 * 第一项是原样的写法。变体只用来多找几条同名条目，最后是哪个模型由 canonical_model_id 投票决定（见 resolveVendor）。
 */
function idVariants(modelId: string): string[] {
  const base = normalizeModelId(modelId)
  const out = new Set<string>([base])
  const undated = base.replace(/-\d{8}$/, '').replace(/-\d{4}-\d{2}-\d{2}$/, '')
  for (const id of [base, undated]) {
    out.add(id)
    out.add(id.replace(/(\d)\.(\d)/g, '$1-$2'))
    out.add(id.replace(/-(\d+)-(\d{1,2})(?=$|[^\d])/g, '-$1.$2'))
  }
  for (const id of [...out]) {
    out.add(id.replace(/^([a-z][a-z0-9]*)-v(\d)/, '$1-$2'))
    out.add(id.replace(/^([a-z][a-z0-9]*)-(\d)/, '$1-v$2'))
  }
  return [...out].filter(Boolean)
}

/** 按请求地址认出 models.dev 里的那家供应商，再查它名下的这个模型（原样写法优先，再试变体） */
function findByProvider(index: DevIndex, baseUrl: string, modelId: string): DevModel | undefined {
  const target = endpointKey(baseUrl)
  if (!target) return undefined
  for (const provider of index.providers) {
    if (provider.endpoint !== target) continue
    for (const id of [modelId, ...idVariants(modelId).slice(1)]) {
      const model = findModelInMap(provider.models, id)
      if (model) return model
    }
  }
  return undefined
}

/** canonical_model_id 的分组键：小写、去日期快照（vercel 写 anthropic/claude-sonnet-4-5-20250929，别家写不带日期的） */
function canonicalKey(canonical: string): string {
  return canonical.toLowerCase().replace(/-\d{8}$/, '')
}

/** 原厂名下按 canonical 找条目：先原样，再不分大小写，再按归一写法与变体 */
function findInVendor(index: DevIndex, canonical: string): DevModel | undefined {
  const slash = canonical.indexOf('/')
  if (slash < 0) return undefined
  const models = index.byId.get(canonical.slice(0, slash))
  if (!models) return undefined
  const rest = canonical.slice(slash + 1)
  const direct = findModelInMap(models, rest)
  if (direct) return direct
  const wanted = new Set(idVariants(rest))
  for (const [key, model] of models) if (wanted.has(normalizeModelId(key))) return model
  return undefined
}

interface Candidate {
  providerId: string
  key: string
  model: DevModel
}

/**
 * cc-switch 原样的原厂兜底（findByVendor）：同名条目指向的原厂条目；指向都落空时才用原厂自己名下的同名条目。
 * 指向不止一家时放弃。指向别家却落空的条目也不算自有（别家微调的版本不能冒充原厂资料）。
 */
function findByVendorStrict(index: DevIndex, modelId: string): DevModel | undefined {
  const normalized = normalizeModelId(modelId)
  const pointed = new Map<string, DevModel>()
  const owned = new Map<string, DevModel>()
  for (const { providerId, key, model } of index.byNormalizedId.get(normalized) ?? []) {
    const canonical = model.c
    if (canonical?.includes('/')) {
      const vendorId = canonical.slice(0, canonical.indexOf('/'))
      const vendorModel = index.byId.get(vendorId)?.get(canonical.slice(vendorId.length + 1))
      if (vendorModel) {
        pointed.set(canonical, vendorModel)
        continue
      }
      if (vendorId !== providerId) continue
    }
    if (index.vendors.has(providerId)) owned.set(`${providerId}/${model.id ?? key}`, model)
  }
  const found = pointed.size ? pointed : owned
  return found.size === 1 ? found.values().next().value : undefined
}

/**
 * 原厂兜底。先按 cc-switch 的严格规则查（findByVendorStrict），查得到就用它的结果；查不到时再放宽两处：
 *
 * 1. 指向投票。cc-switch 要求同名条目指向的原厂条目只有一个，有一家指错就整个放弃
 *    （minimax-m2.5 有 35 家指向 minimax/MiniMax-M2.5，greenpt 一家指向 MiniMax-M3，结果什么都查不到）。
 *    这里按 canonical_model_id 分组计票，过半的那组胜出；没有过半说明确实说不清，仍然放弃。
 *    没写指向的条目，只有原厂自己名下的才算一票（投给它自己），和 cc-switch 的「自有条目」一致。
 *
 * 2. 原厂条目缺失时取常见值。models.dev 的 anthropic 名下已经没有 claude-sonnet-4-5、deepseek 名下没有
 *    deepseek-v3.2，cc-switch 遇到这种情况查不到。但各家托管的条目还在（claude-sonnet-4.5 有二十来家），
 *    就按胜出那组的条目逐字段取最常见的值：窗口、输出持平时取小的（写小只是提前压缩，写大会被上游拒），
 *    思考等级持平时不声明（声明了模型不支持的档位，请求会失败），是否推理、能否收图要过半才算。
 */
function resolveVendor(index: DevIndex, modelId: string): { fields: MetaFields; consensusOf?: number } | undefined {
  // cc-switch 能查到的照它的结果，放宽的规则只管它查不到的：两边对同一个模型给出不同答案时以 cc-switch 为准
  const strict = findByVendorStrict(index, modelId)
  if (strict) return { fields: fromDev(strict) }
  const seen = new Set<DevModel>()
  const candidates: Candidate[] = []
  for (const id of idVariants(modelId)) {
    for (const entry of index.byNormalizedId.get(id) ?? []) {
      if (seen.has(entry.model)) continue
      seen.add(entry.model)
      candidates.push(entry)
    }
  }
  const groups = new Map<string, { canonical: string; entries: Candidate[] }>()
  for (const entry of candidates) {
    const canonical = entry.model.c?.includes('/')
      ? entry.model.c
      : index.vendors.has(entry.providerId)
        ? `${entry.providerId}/${entry.model.id ?? entry.key}`
        : ''
    if (!canonical) continue
    const key = canonicalKey(canonical)
    const group = groups.get(key) ?? { canonical, entries: [] }
    group.entries.push(entry)
    groups.set(key, group)
  }
  const ranked = [...groups.values()].sort((a, b) => b.entries.length - a.entries.length)
  const total = ranked.reduce((sum, g) => sum + g.entries.length, 0)
  const winner = ranked[0]
  if (!winner || winner.entries.length * 2 <= total) return undefined
  /*
   * 原厂资料的优先顺序：canonical 指向的原厂条目 → 组里其他写法的 canonical → 原厂自己名下的同名条目。
   * 最后一种是 deepseek-flash 的情况：deepseek 名下的 deepseek-flash 指向一个已经不存在的
   * deepseek-v4.1-flash-1017，但它本身就是原厂发布的资料，比各家转售条目的常见值准。
   */
  const vendorId = winner.canonical.slice(0, winner.canonical.indexOf('/'))
  const vendorModel =
    findInVendor(index, winner.canonical) ??
    winner.entries.map((e) => e.model.c && findInVendor(index, e.model.c)).find((m): m is DevModel => !!m) ??
    winner.entries.find((e) => e.providerId === vendorId)?.model
  if (vendorModel) return { fields: fromDev(vendorModel) }
  return { fields: consensus(winner.entries.map((e) => e.model)), consensusOf: winner.entries.length }
}

/** 出现次数最多的值；持平时按 prefer 挑（返回负数表示 a 更好） */
function mostCommon<T>(values: T[], prefer: (a: T, b: T) => number): T | undefined {
  const counts = new Map<T, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: T | undefined
  let bestCount = 0
  for (const [value, count] of counts) {
    if (count > bestCount || (count === bestCount && best !== undefined && prefer(value, best) < 0)) {
      best = value
      bestCount = count
    }
  }
  return best
}

/** 是 / 否过半才给结论，持平或没人写为 undefined */
function majority(values: (boolean | undefined)[]): boolean | undefined {
  const yes = values.filter((v) => v === true).length
  const no = values.filter((v) => v === false).length
  return yes > no ? true : no > yes ? false : undefined
}

/** 各家同一模型条目的常见值（见 resolveVendor 的第 2 点） */
function consensus(models: DevModel[]): MetaFields {
  const smaller = (a: number, b: number): number => a - b
  const effortKeys = models.map((m) => (knownEfforts(m.e) ?? []).join(','))
  const effortKey = mostCommon(effortKeys, (a, b) => (a === '' ? -1 : b === '' ? 1 : a.length - b.length))
  return {
    contextWindow: mostCommon(models.map((m) => m.ctx).filter((v): v is number => !!v), smaller),
    maxOutputTokens: mostCommon(models.map((m) => m.out).filter((v): v is number => !!v), smaller),
    reasoning: majority(models.map((m) => m.r)),
    efforts: effortKey ? effortKey.split(',') : undefined,
    images: majority(models.map((m) => (m.in ? m.in.includes('image') : undefined)))
  }
}

/** 只留认识的思考等级，按由浅到深排；一个都不剩为 undefined */
function knownEfforts(values: readonly string[] | undefined): string[] | undefined {
  const list = RELAY_EFFORT_LEVELS.filter((level) => values?.includes(level))
  return list.length ? list : undefined
}

type MetaFields = Omit<RelayModelMeta, 'sources' | 'consensusOf'>

function fromDev(model: DevModel): MetaFields {
  return {
    contextWindow: model.ctx,
    maxOutputTokens: model.out,
    reasoning: model.r,
    efforts: knownEfforts(model.e),
    images: model.in ? model.in.includes('image') : undefined
  }
}

// ============ 本机 Kiro 模型列表 ============

/**
 * Kiro 列表用点号写版本（claude-sonnet-4.5），中转站有的照搬、有的改成短横（claude-sonnet-4-5），
 * 有的带日期快照或 -thinking 后缀，依次换几种写法去对。不用本地反代的别名表：那张表会把 gpt-* 指到 sonnet，
 * 拿来查资料就张冠李戴了。
 */
function kiroCandidates(modelId: string): string[] {
  const base = normalizeModelId(modelId).replace(/-thinking$/, '')
  const dotted = base.replace(/^(claude-[a-z]+)-(\d+)-(\d{1,2})(?=$|[^\d])/, '$1-$2.$3')
  return [...new Set([base, dotted, dotted.replace(/-\d{8}$/, '')])]
}

function fromKiro(models: KiroModelInfo[], modelId: string): MetaFields | null {
  const byId = new Map(models.map((m) => [m.modelId.toLowerCase(), m]))
  const hit = kiroCandidates(modelId)
    .map((id) => byId.get(id))
    .find(Boolean)
  if (!hit) return null
  const efforts = knownEfforts(hit.effort?.options)
  return {
    contextWindow: positiveInteger(hit.maxInputTokens),
    maxOutputTokens: positiveInteger(hit.maxOutputTokens),
    reasoning: efforts ? true : undefined,
    efforts,
    images: hit.inputTypes ? hit.inputTypes.includes('IMAGE') : undefined
  }
}

// ============ 合并 ============

function countFields(meta: MetaFields): number {
  return Object.values(meta).filter((v) => v !== undefined).length
}

/** 逐字段补：已有的不动，只填还空着的 */
function mergeMissing(into: MetaFields, from: MetaFields): MetaFields {
  const merged: MetaFields = { ...into }
  for (const [key, value] of Object.entries(from) as [keyof MetaFields, MetaFields[keyof MetaFields]][]) {
    if (merged[key] === undefined && value !== undefined) (merged as Record<string, unknown>)[key] = value
  }
  return merged
}

/** 查一个模型的资料；哪个来源都没查到为 null */
function resolveRelayModelMeta(
  modelId: string,
  baseUrl: string,
  sources: { dev: DevIndex | null; kiro: KiroModelInfo[] }
): RelayModelMeta | null {
  const id = modelId.trim()
  if (!id) return null
  let meta: MetaFields = {}
  let consensusOf: number | undefined
  const used: RelayModelMetaSource[] = []
  const add = (source: RelayModelMetaSource, found: MetaFields): void => {
    const before = countFields(meta)
    meta = mergeMissing(meta, found)
    if (countFields(meta) > before && !used.includes(source)) used.push(source)
  }
  if (sources.dev && !PSEUDO_IDS.has(normalizeModelId(id))) {
    const providerModel = findByProvider(sources.dev, baseUrl, id)
    if (providerModel) add('models.dev', fromDev(providerModel))
    const vendor = resolveVendor(sources.dev, id)
    if (vendor) {
      if (vendor.fields.contextWindow && isGptModelId(id)) {
        vendor.fields.contextWindow = Math.min(vendor.fields.contextWindow, GPT_CONTEXT_WINDOW_CAP)
      }
      const before = countFields(meta)
      add('models.dev', vendor.fields)
      // 常见值确实补上了字段才记下参与统计的条目数，界面据此提示「按 N 家的常见值」
      if (vendor.consensusOf && countFields(meta) > before) consensusOf = vendor.consensusOf
    }
  }
  const kiro = fromKiro(sources.kiro, id)
  if (kiro) add('kiro', kiro)
  if (!used.length) return null
  // 去掉值为 undefined 的键，IPC 传过去干净些
  const clean = Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined)) as MetaFields
  return { ...clean, ...(consensusOf ? { consensusOf } : {}), sources: used }
}

// ============ 下载与缓存 ============

/** 下载失败后多久内不再重试：离线时每打开一次选择器都等满超时，体验太差 */
const RETRY_AFTER_FAIL_MS = 5 * 60 * 1000

let memory: { data: DevData; index: DevIndex } | null = null
let inflight: Promise<void> | null = null
let lastError = ''
let lastFailAt = 0

function cacheFile(): string {
  return path.join(app.getPath('userData'), 'models-dev.json')
}

function setMemory(data: DevData): void {
  memory = { data, index: buildIndex(data) }
}

async function readDiskCache(): Promise<DevData | null> {
  try {
    const parsed = JSON.parse(await fs.readFile(cacheFile(), 'utf8')) as DevData
    return typeof parsed?.fetchedAt === 'number' && isObject(parsed.providers) ? parsed : null
  } catch {
    return null
  }
}

async function download(): Promise<void> {
  const res = await httpRequest(MODELS_DEV_URL, {
    headers: { Accept: 'application/json', 'User-Agent': 'Kiro-Manager-Lite' },
    timeoutMs: FETCH_TIMEOUT_MS
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const text = await res.text()
  if (text.length > MAX_BYTES) throw new Error(`> ${MAX_BYTES} bytes`)
  const data = compactModelsDev(JSON.parse(text), Date.now())
  setMemory(data)
  await writeFileAtomic(cacheFile(), JSON.stringify(data)).catch((error) =>
    log('warn', `[Relay] models.dev 资料写入缓存失败：${errorMessage(error)}`)
  )
  log('info', `[Relay] 已更新 models.dev 模型资料（${Object.keys(data.providers).length} 家供应商）`)
}

/**
 * 拿到可用的 models.dev 资料：内存里的够新就直接用；否则先看磁盘缓存，还是旧的就下载。
 * 下载失败时退回旧资料（记下原因给界面提示），并发的调用共用同一次下载。
 */
async function ensureModelsDev(): Promise<void> {
  if (!memory) {
    const disk = await readDiskCache()
    if (disk) setMemory(disk)
  }
  const fetchedAt = memory?.data.fetchedAt ?? 0
  if (Date.now() - fetchedAt < FRESH_MS) return
  if (lastError && Date.now() - lastFailAt < RETRY_AFTER_FAIL_MS) return
  inflight ??= download()
    .then(() => {
      lastError = ''
    })
    .catch((error) => {
      const aborted = /abort/i.test(errorMessage(error)) || (error as { name?: string })?.name === 'AbortError'
      lastError = aborted ? t('relay.requestTimeout', { seconds: FETCH_TIMEOUT_MS / 1000 }) : errorMessage(error)
      lastFailAt = Date.now()
      log('warn', `[Relay] 获取 models.dev 模型资料失败：${lastError}`)
    })
    .finally(() => {
      inflight = null
    })
  await inflight
}

/** 一批模型的资料；models.dev 拿不到时照样用本机 Kiro 列表查 */
export async function relayModelMetadata(input: RelayModelMetaInput): Promise<RelayModelMetaResult> {
  const ids = [...new Set((Array.isArray(input?.ids) ? input.ids : []).filter((id): id is string => typeof id === 'string'))]
  const baseUrl = typeof input?.baseUrl === 'string' ? input.baseUrl : ''
  await ensureModelsDev()
  const kiro = getProxyModels()?.models ?? []
  const metadata: Record<string, RelayModelMeta> = {}
  for (const id of ids) {
    const meta = resolveRelayModelMeta(id, baseUrl, { dev: memory?.index ?? null, kiro })
    if (meta) metadata[id] = meta
  }
  return {
    metadata,
    modelsDevAt: memory?.data.fetchedAt ?? null,
    ...(lastError ? { modelsDevError: lastError } : {})
  }
}
