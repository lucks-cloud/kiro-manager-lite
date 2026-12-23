import type { KeyChanges, KeyEditResult } from '../shared/rowChanges'
// API Key 管理与网关编排层
import { assertIdeFree } from './kiroIde'
import { randomUUID } from 'crypto'
import {
  getKeyData, saveGatewayFields, saveGatewaySettingsPath, saveKeyFields,
  setKeyData, updateKeyEntry, viewKeyData, viewKeyEntry
} from './store'
import { appendUsagePoint, clearUsageHistories, clearUsageHistory, pruneKeyUsageHistory } from './usageHistory'
import { clearGatewayHistory, pruneGatewayHistory } from './gatewayHistory'
import { discardGatewayStats, discardGatewayStatsBatch } from './gatewayStats'
import {
  fetchAccountInfo,
  getKeyUsageApiType,
  gatewayRunning,
  getGatewayObservation,
  startGateway,
  stopGateway
} from './keyGateway'
import {
  applyEndpointOverride,
  endpointConflict,
  isEndpointBound,
  isKiroInstalled,
  restoreEndpointOverride,
  restoreEndpointOverrideSync,
  watchEndpointOverride,
  type EndpointSnapshot
} from './kiroSettings'
import { assertKeyGatewaySupported } from './kiroCapability'
import { listApiKeyModels } from './kiroChat'
import { keyRequestId, sharePendingQueries } from './keyRequests'
import { releasePorts } from './localPorts'
import { log } from './logger'
import { t } from './i18n'
import { errorMessage } from '../shared/errors'
import { isRegionLabel } from '../shared/regions'
import { groupIdsOf, isTrashed, withGroupIds, type Groupable } from '../shared/itemGroups'
import type {
  AccountGroup,
  AccountUsage,
  GatewaySettingResult,
  KeyAppendFields,
  KeyDeleteResult,
  KeyRemovalFields,
  KeyEntry,
  KeyImportResult,
  KeyGatewayConflict,
  KeyGatewayData,
  KeyGatewayStatus,
  KeyModelInfo,
  KiroModelInfo
} from '../shared/types'

let notify: ((status: KeyGatewayStatus) => void) | null = null

// 启动、还原和改配置都可能等待 IDE。让它们按请求顺序执行，避免监听了旧端口、
// 保存的却是新端口。查询与用量更新无需等待。失败只影响当前调用。
let pendingGateway: Promise<void> | undefined
function orderedGateway<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
  return (...args: A): Promise<R> => {
    const result = pendingGateway ? pendingGateway.then(() => action(...args)) : action(...args)
    const release = () => {
      if (pendingGateway === tail) pendingGateway = undefined
    }
    const tail = result.then(release, release)
    pendingGateway = tail
    return result
  }
}

/** 接管期间的端点守护，关闭接管 / 退出时必须摘掉 */
let stopEndpointWatch: (() => void) | null = null

/**
 * 真实转发可作为「IDE 已接管」证据的有效期。
 * IDE 空闲时不发请求，窗口太短会在闲置后误报异常；太长则 IDE 重启并真的失去接管后仍显示正常。
 */
const FORWARD_EVIDENCE_WINDOW_MS = 30 * 60_000

function activeEntry(data: Readonly<KeyGatewayData> = viewKeyData()): KeyEntry | undefined {
  return data.keys.find((entry) => entry.id === data.activeKeyId)
}

/** 网关每个请求都会调：只读视图，不做整表深拷贝 */
function activeCredential(): { id: string; key: string } | null {
  const data = viewKeyData()
  if (!data.enabled) return null
  const entry = activeEntry(data)
  return entry ? { id: entry.id, key: entry.key } : null
}

/**
 * 网关转发实际使用的区域：跟随当前 Key。
 * 每次请求都重新读取，换 Key 后无需重启网关即可切到新区域。
 */
function region(): string {
  const data = viewKeyData()
  return activeEntry(data)?.region || data.region
}

/** 校验并归一区域串；空值回退到调用方给的默认区域 */
function normalizeRegion(value: unknown, fallback: string): string {
  const next = String(value ?? '').trim()
  if (!next) return fallback
  if (!isRegionLabel(next)) {
    throw new Error(t('service.regionInvalid'))
  }
  return next
}

function historySubjectId(id: string): string {
  return `key:${id}`
}

/**
 * API Key 用量历史由主进程在同步提交时写入，确保同步成功返回时弹窗即可读取。
 * appendUsagePoint 会跳过 current / limit 均未变化的连续快照。
 */
function recordKeyUsage(entry: KeyEntry): boolean {
  if (
    typeof entry.usedCredits !== 'number'
    || !Number.isFinite(entry.usedCredits)
    || typeof entry.totalCredits !== 'number'
    || !Number.isFinite(entry.totalCredits)
  ) return false
  const usage: AccountUsage = {
    current: entry.usedCredits,
    limit: entry.totalCredits,
    percentUsed: entry.totalCredits > 0 ? entry.usedCredits / entry.totalCredits : 0,
    lastUpdated: entry.lastCheckedAt ?? Date.now(),
    /*
     * 额度构成与详情抽屉同源：基础额度 + 各条奖励（试用赠送等在 Key 的接口里也算奖励）。
     * 不带的话积分变化弹窗的「额度构成」列只能显示「—」。
     */
    baseCurrent: entry.baseUsedCredits,
    baseLimit: entry.baseTotalCredits,
    bonuses: entry.bonuses
  }
  return appendUsagePoint(historySubjectId(entry.id), usage)
}

function originalSnapshot(data: KeyGatewayData): EndpointSnapshot {
  return data.originalEndpoints ?? { krs: [], cps: [] }
}

function validateKey(value: string): string {
  const key = String(value || '').trim()
  if (!key.startsWith('ksk_')) throw new Error(t('service.apiKeyPrefixInvalid'))
  if (key.length <= 4) throw new Error(t('service.apiKeyFormatInvalid'))
  return key
}

function validatePorts(krs: number, cps: number): void {
  for (const [name, value] of [['KRS', krs], ['CPS', cps]] as const) {
    if (!Number.isInteger(value) || value < 1024 || value > 65535) {
      throw new Error(t('service.portInvalid', { name }))
    }
  }
  if (krs === cps) throw new Error(t('service.portsMustDiffer'))
}

export async function getGatewayStatus(message?: string, needRestart = false): Promise<KeyGatewayStatus> {
  const data = viewKeyData()
  const running = gatewayRunning()
  // 端点映射按区域生成，这里必须用与写入时相同的区域（当前 Key 的区域）来比对
  const endpointsBound = data.enabled
    ? await isEndpointBound(data.ports.krs, data.ports.cps, region()).catch(() => false)
    : false
  const observation = getGatewayObservation()
  // observation 在网关启停时都会清空，本身就只包含当前会话的证据，无需再与磁盘状态相与。
  // 这里绝不能要求 endpointsBound：Kiro IDE 启动时会把 settings.json 里我们写的端点回写清空，
  // 而它内存里仍持有本地端点、请求照旧走网关。磁盘一空就否掉真实转发观测，
  // 会把「正在正常转发」误报成接管异常，并连带让界面认不出实际在用的 Key。
  const observedInCurrentSession = running && !!observation.lastForwardedKeyId
  const forwardedRecently =
    observedInCurrentSession
    && typeof observation.lastForwardedAt === 'number'
    && Date.now() - observation.lastForwardedAt <= FORWARD_EVIDENCE_WINDOW_MS
  // 磁盘端点已绑定，或近期确实有请求经过网关，两者任一成立即视为 IDE 已被接管
  const ideTakenOver = running && (endpointsBound || forwardedRecently)
  return {
    enabled: data.enabled,
    running,
    activeKeyId: data.enabled ? (data.activeKeyId ?? null) : null,
    lastForwardedKeyId: observedInCurrentSession ? observation.lastForwardedKeyId : null,
    lastForwardedAt: observedInCurrentSession ? observation.lastForwardedAt : undefined,
    observedInCurrentSession,
    ideTakenOver,
    endpointsHijacked: data.enabled && running && !endpointsBound,
    region: region(),
    ports: { ...data.ports },
    endpointsBound,
    needRestart,
    settingsPath: data.settingsPath,
    message
  }
}

async function emitStatus(message?: string, needRestart = false): Promise<KeyGatewayStatus> {
  const status = await getGatewayStatus(message, needRestart)
  notify?.(status)
  return status
}

/** 状态推送的即发即忘版本：调用方在同步路径上（观测回调、文件守护）用不了 await */
function emitStatusAsync(message?: string): void {
  void emitStatus(message).catch((error) => {
    log('warn', `[KeyGateway] 推送网关状态失败：${errorMessage(error)}`)
  })
}

function emitObservationStatus(): void {
  emitStatusAsync()
}

/**
 * 挂上端点守护：Kiro IDE 启动时会把我们写入的端点回写清空，不修就会在 IDE 下次重启时静默丢掉接管。
 * 区域用 region() 动态取，换 Key / 换区后守护跟着走，无需重挂。
 * 端口只在接管关闭时才允许修改，因此整个会话期间固定。
 */
function startEndpointWatch(ports: { krs: number; cps: number }): void {
  stopEndpointWatch?.()
  stopEndpointWatch = watchEndpointOverride({
    krsPort: ports.krs,
    cpsPort: ports.cps,
    getRegion: region,
    onRepair: ({ settingsPath }) => {
      // 只更新路径。originalEndpoints 必须保持首次接管时记下的官方值：
      // 此刻磁盘上的端点已被清空，重新记录会把还原依据一起清掉。
      saveGatewaySettingsPath(settingsPath)
      log('warn', `[KeyGateway] Kiro 端点被外部改写，已自动改回本地网关：${settingsPath}`)
      emitStatusAsync(t('service.endpointRepaired'))
    },
    onError: (message) => log('warn', `[KeyGateway] 端点守护异常：${message}`)
  })
}

function stopEndpointWatcher(): void {
  stopEndpointWatch?.()
  stopEndpointWatch = null
}

export function loadKeys(maintainHistory = true): Readonly<KeyGatewayData> {
  // IPC 会复制返回值。按需读取明细时，首页请求已经维护过历史。
  const data = viewKeyData()
  if (!maintainHistory) return data
  const keyIds = data.keys.map((entry) => entry.id)
  // 启动时清理无关联对象的记录。
  pruneKeyUsageHistory(keyIds)
  pruneGatewayHistory(keyIds)
  // 升级兼容：已有额度但尚无历史的旧 Key 会在首次加载时补一条基线。
  for (const entry of data.keys) recordKeyUsage(entry)
  return data
}

function hasKeyHeader(data: Readonly<KeyGatewayData>): boolean {
  return Number.isSafeInteger(data.version) && typeof data.enabled === 'boolean' &&
    (data.activeKeyId === null || (data.enabled && typeof data.activeKeyId === 'string')) &&
    typeof data.region === 'string' && !!data.region && data.region.trim() === data.region &&
    Number.isFinite(data.ports?.krs) && Number.isFinite(data.ports?.cps)
}

function appendTarget(lines: string[], mode?: string) {
  const current = mode === 'appendFields' ? viewKeyData() : getKeyData()
  let compact = mode === 'appendFields' && hasKeyHeader(current)
  let activeFound = current.activeKeyId === null
  // 只索引输入涉及的 Key。旧表中同一 Key 出现多次时，最后一条决定跳过的 ID。
  const wanted = new Set(lines)
  const existing = new Map<string, string>()
  for (const row of current.keys) {
    if (compact) {
      if (typeof row.id !== 'string' || !row.id || typeof row.key !== 'string' || !row.key ||
          typeof row.region !== 'string' || !row.region) compact = false
      if (row.id === current.activeKeyId) activeFound = true
    }
    if (wanted.has(row.key)) existing.set(row.key, row.id)
  }
  return { current, existing, compact: compact && activeFound }
}

function commitAppend(
  { current, compact }: ReturnType<typeof appendTarget>, rows: KeyEntry[], region: string
): KeyGatewayData | KeyAppendFields {
  const data = rows.length ? { ...current, region, keys: current.keys.concat(rows) } : current
  if (rows.length || !compact) setKeyData(data)
  return compact ? { kind: 'appendFields', size: current.keys.length, rows, region: data.region } : data
}

export function addKey(value: string, note = '', region?: string, mode?: string): KeyGatewayData | KeyAppendFields {
  const key = validateKey(value)
  const target = appendTarget([key], mode)
  if (target.existing.has(key)) throw new Error(t('service.apiKeyExists'))
  const entryRegion = normalizeRegion(region, target.current.region)
  const entry: KeyEntry = {
    id: randomUUID(),
    key,
    note: note.trim() || undefined,
    region: entryRegion,
    createdAt: Date.now()
  }
  return commitAppend(target, [entry], entryRegion)
}

export function importKeys(text: string, region?: string, mode?: string): KeyImportResult<KeyGatewayData | KeyAppendFields> {
  const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const target = appendTarget(lines, mode)
  const { existing } = target
  const rows: KeyEntry[] = []
  const outcomes: KeyImportResult['outcomes'] = []
  const entryRegion = normalizeRegion(region, target.current.region)
  let skipped = 0
  let invalid = 0
  for (const key of lines) {
    try {
      validateKey(key)
    } catch (e) {
      outcomes.push({ status: 'invalid', error: e instanceof Error ? e.message : String(e) })
      invalid++
      continue
    }
    const id = existing.get(key)
    if (id) {
      outcomes.push({ status: 'skipped', id })
      skipped++
      continue
    }
    // 本批导入的 Key 共用同一个区域，后续可在卡片上逐个换区
    const entry: KeyEntry = { id: randomUUID(), key, region: entryRegion, createdAt: Date.now() }
    rows.push(entry)
    existing.set(key, entry.id)
    outcomes.push({ status: 'added', id: entry.id })
  }
  const data = commitAppend(target, rows, entryRegion)
  return { data, added: rows.length, skipped, invalid, outcomes }
}

type KeyEdit =
  | { kind: 'update'; id: string; note: string }
  | { kind: 'note'; ids: string[]; note: string }
  | { kind: 'group'; ids: string[]; groupIds: string[] }
  | { kind: 'groups'; groups: AccountGroup[] }
  | { kind: 'trash'; ids: string[]; trashed: boolean }

/** 只比较可编辑的字段。目标是同一行时保留并发更新过的其他字段。 */
export function editKeyFields(action: KeyEdit, mode?: string): Promise<KeyEditResult> {
  const data = viewKeyData()
  const changes: KeyChanges = { kind: 'keyFields', size: data.keys.length, rows: [], fields: {} }
  const ids = new Set('ids' in action ? action.ids.filter(Boolean) : [])
  const groupIds = new Set<string>()
  if (action.kind === 'groups') {
    const groups: AccountGroup[] = []
    for (const raw of action.groups ?? []) {
      const name = (raw?.name ?? '').trim()
      const id = raw?.id
      if (!id || !name || groupIds.has(id)) continue
      groupIds.add(id)
      groups.push({ id, name, order: groups.length })
    }
    changes.fields.groups = groups
  }
  if (action.kind === 'group') {
    const existing = new Set((data.groups ?? []).map(group => group.id))
    for (const id of Array.isArray(action.groupIds) ? action.groupIds : []) {
      if (!existing.has(id)) throw new Error(t('service.groupNotFound'))
      groupIds.add(id)
    }
  }
  if (action.kind === 'trash' && action.trashed && data.enabled && data.activeKeyId && ids.has(data.activeKeyId)) {
    throw new Error(t('service.activeKeyCannotTrash'))
  }
  const wanted = [...groupIds]
  const now = Date.now()
  let matched = false
  for (const [index, entry] of data.keys.entries()) {
    if (action.kind === 'update') {
      if (entry.id !== action.id) continue
      matched = true
    } else if (action.kind !== 'groups' && !ids.has(entry.id)) continue
    const set: Record<string, unknown> = {}
    const remove: string[] = []
    function field(key: 'note' | 'groupId' | 'groupIds' | 'trashedAt', value: unknown): void {
      const prev = entry[key]
      if (prev === value || (Array.isArray(prev) && Array.isArray(value) &&
          prev.length === value.length && prev.every((item,i) => item === value[i]))) return
      if (value === undefined) remove.push(key)
      else set[key] = value
    }
    if (action.kind === 'note' || action.kind === 'update') {
      field('note', action.note.trim() || undefined)
    } else if (action.kind === 'trash') {
      if (!action.trashed) field('trashedAt', undefined)
      else if (!isTrashed(entry)) field('trashedAt', now)
    } else {
      let groups = wanted
      if (action.kind === 'groups') {
        const current = groupIdsOf(entry)
        groups = current.filter(id => groupIds.has(id))
        if (groups.length === current.length && (Array.isArray(entry.groupIds) ||
          (entry.groupId === undefined && entry.groupIds === undefined))) continue
      }
      const updated = withGroupIds<Groupable>({}, groups)
      field('groupId', updated.groupId)
      field('groupIds', updated.groupIds)
    }
    if (remove.length || Object.keys(set).length) changes.rows.push({ index, id: entry.id, set, remove })
    if (action.kind === 'update') break
  }
  if (action.kind === 'update' && !matched) throw new Error(t('service.apiKeyNotFound'))
  return saveKeyFields(changes, mode)
}

/**
 * 修改单个 Key 的区域。
 * 网关正在使用该 Key 时无需重启：转发前会重新读取当前 Key 的区域。
 * 已缓存的额度按旧区域查得，换区后置为待同步，避免展示跨区的陈旧数据。
 */
export const updateKeyRegion = /* @__PURE__ */ orderedGateway(updateKeyRegionNow)

async function updateKeyRegionNow(
  id: string,
  region: string,
  mode?: string
): Promise<GatewaySettingResult> {
  const data = viewKeyData()
  const index = data.keys.findIndex((item) => item.id === id)
  const entry = data.keys[index]
  if (!entry) throw new Error(t('service.apiKeyNotFound'))
  const next = normalizeRegion(region, '')
  if (!next) throw new Error(t('service.regionRequired'))
  const fields = saveGatewayFields({ kind: 'region', index, id, previous: entry.region, region: next })
  const compact = mode === 'gatewayFields'
  if (entry.region === next) {
    const full = compact ? undefined : getKeyData()
    const status = await getGatewayStatus()
    return { data: full ?? fields(), status }
  }
  clearUsageHistory(historySubjectId(id))
  clearGatewayHistory(id)
  const isActive = data.enabled && data.activeKeyId === id
  const rebind = regionChanged(id, next, isActive)
  const changed = rebind ? await rebind : false
  const full = compact ? undefined : getKeyData()
  const status = await emitRegionStatus(next, isActive, changed)
  return { data: full ?? fields(), status }
}

function regionChanged(id: string, next: string, active: boolean): Promise<boolean> | undefined {
  log('info', `[KeyGateway] Key ${id} 区域已改为 ${next}`)
  // 改的正是当前 Key 时，端点映射要补上新区域
  return active ? rebindEndpointsForRegion(next) : undefined
}

function emitRegionStatus(region: string, active: boolean, changed: boolean): Promise<KeyGatewayStatus> {
  return emitStatus(
    active ? t('service.activeKeyRegionChanged', { region }) : t('service.keyRegionChanged', { region }),
    changed
  )
}

/** 单删保留原错误，批删允许部分成功。按请求顺序报告 ID，重复记录全部删除。 */
export function deleteKeys(ids: string | string[], mode?: string): KeyGatewayData | KeyDeleteResult | KeyRemovalFields {
  const current = viewKeyData()
  const batch = Array.isArray(ids)
  const active = current.enabled ? current.activeKeyId : null
  const wanted = new Set<string>()
  if (batch) {
    for (const id of ids) {
      if (typeof id === 'string' && id.trim() && active !== id) wanted.add(id)
    }
  } else {
    if (current.enabled && active === ids) throw new Error(t('service.activeKeyCannotDelete'))
    wanted.add(ids)
  }

  // 在删除扫描中检查字段，修正记录时返回整表。
  let compact = mode === 'removalFields' && hasKeyHeader(current)
  if (!wanted.size && !compact) return { data: current, deletedIds: [] }
  let activeFound = active === null
  const removed = new Set<string>()
  const keys = current.keys.filter(({ id, region }) => {
    if (compact) {
      if (typeof id !== 'string' || !id || typeof region !== 'string' || !region) compact = false
      if (id === active) activeFound = true
    }
    if (!wanted.has(id)) return true
    removed.add(id)
    return false
  })
  if (!batch && !removed.size) throw new Error(t('service.apiKeyNotFound'))
  const deletedIds = [...wanted].filter(id => removed.has(id))
  const data = removed.size ? { ...current, keys, activeKeyId: active } : current
  if (removed.size) {
    setKeyData(data)
    if (batch) {
      try {
        clearUsageHistories(deletedIds.map(historySubjectId))
      } finally {
        // 主表已经提交，即使用量文件写入失败，也要阻止延迟响应恢复已删除的统计。
        discardGatewayStatsBatch(deletedIds)
      }
    } else {
      clearUsageHistory(historySubjectId(ids))
      discardGatewayStats(ids)
    }
  }
  if (compact && activeFound) {
    const size = current.keys.length
    return { kind: 'removalFields', size, deletedIds, removed: size - keys.length, clearActive: false }
  }
  return batch ? { data, deletedIds } : data
}

/**
 * 区域变化后重写 IDE 的端点映射。
 *
 * settings.json 里存的是「区域 -> 本地端点」列表，由 applyEndpointOverride 按区域生成。
 * 换 Key 或改区域后若不重写，isEndpointBound 会用新区域算出的期望值去比对旧映射而失配，
 * 界面就会误报「IDE 未由本应用网关接管」。
 * 这里不覆盖 originalEndpoints：首次接管记下的官方端点才是还原依据。
 */
async function rebindEndpointsForRegion(nextRegion: string): Promise<boolean> {
  const data = viewKeyData()
  if (!data.enabled) return false
  if (await isEndpointBound(data.ports.krs, data.ports.cps, nextRegion).catch(() => false)) {
    return false
  }
  const applied = await applyEndpointOverride(data.ports.krs, data.ports.cps, nextRegion)
  saveGatewaySettingsPath(applied.settingsPath)
  log('info', `[KeyGateway] 端点映射已按区域 ${nextRegion} 重写`)
  return applied.changed
}

/** 网关开启时切换当前 Key；关闭状态不允许保留当前 Key。 */
export const selectKey = /* @__PURE__ */ orderedGateway(selectKeyNow)

async function selectKeyNow(id: string, mode?: string): Promise<GatewaySettingResult> {
  const data = viewKeyData()
  if (!data.enabled) throw new Error(t('service.gatewayNotEnabled'))
  const index = data.keys.findIndex(entry => entry.id === id)
  const target = data.keys[index]
  if (!target) throw new Error(t('service.apiKeyNotFound'))
  const fields = saveGatewayFields({
    kind: 'select', index, id, previous: data.activeKeyId ?? null, region: target.region
  })
  const changed = await selectionChanged(id, target.region)
  const full = mode === 'gatewayFields' ? undefined : getKeyData()
  const status = await emitStatus(t('service.activeKeyUpdated'), changed)
  return { data: full ?? fields(), status }
}

function selectionChanged(id: string, region: string): Promise<boolean> {
  log('info', `[KeyGateway] 接管 Key 已选择为 ${id}`)
  // 新 Key 可能在另一个区域，端点映射要跟着补上该区域
  return rebindEndpointsForRegion(region)
}

function keyEntry(id: string): KeyEntry {
  const entry = viewKeyEntry(id)
  if (!entry) throw new Error(t('service.apiKeyNotFound'))
  return entry
}

function assertCurrentKey(source: KeyEntry): KeyEntry {
  const current = viewKeyEntry(source.id)
  if (current?.key !== source.key || current.region !== source.region) throw new Error(t('service.apiKeyReplaced'))
  return current
}

/** 测活选择器与模型详情使用同一份模型信息。只有自动打开弹窗时允许使用近期结果。 */
export async function listKeyModels(id: string, useRecent = false): Promise<KeyModelInfo[]> {
  const models = await listKeyModelDetails(id, useRecent)
  return models.map(({ modelId, modelName, rate, effort }) => ({ id: modelId, name: modelName, rate, effort }))
}

export async function listKeyModelDetails(id: string, useRecent = false): Promise<KiroModelInfo[]> {
  const entry = keyEntry(id)
  const models = await listApiKeyModels(entry.key, entry.region, useRecent)
  const current = assertCurrentKey(entry)
  if (current.modelCount !== models.length) {
    updateKeyEntry(id, row => { row.modelCount = models.length })
  }
  return models
}

/**
 * 记录一次真实对话测活的结论。
 * 单独存在 lastChatError 里，不与管理面同步的 lastError 混用，
 * 否则下一轮用量同步成功就会把这里查出来的 403 清掉。
 */
export function recordChatTestResult(id: string, error?: string): void {
  updateKeyEntry(id, entry => {
    entry.lastChatError = error ? String(error).slice(0, 500) : undefined
    entry.lastChatCheckedAt = Date.now()
  })
}

const queryKeyUsage = sharePendingQueries<void>()

async function refreshEntry(id: string, importing: boolean): Promise<void> {
  const source = keyEntry(id)
  // 导入验证与普通刷新共享同一次本机用量查询，只有导入成功才继续查询模型。
  const request = keyRequestId(source.key, source.region, id, getKeyUsageApiType())
  await queryKeyUsage(request, () => performKeySync(source))
  if (!importing) return
  assertCurrentKey(source)
  // 模型服务不可用不影响凭据验证结果，用户可从卡片重新查询。
  try {
    await listKeyModelDetails(id)
  } catch {
    assertCurrentKey(source)
  }
}

async function performKeySync(source: KeyEntry): Promise<void> {
  const { id } = source
  let info: Awaited<ReturnType<typeof fetchAccountInfo>>
  try {
    info = await fetchAccountInfo(source.region, source.key)
  } catch (error) {
    updateKeyEntry(id, current => {
      if (current.key !== source.key || current.region !== source.region) return false
      current.lastError = errorMessage(error)
      // 失败也算检查过，避免自动刷新每轮都卡在同一条记录。
      current.lastCheckedAt = Date.now()
      return true
    })
    throw error
  }

  const entry = updateKeyEntry(id, current => {
    if (current.key !== source.key || current.region !== source.region) return false
    current.subscription = info.subscriptionTitle
    current.tier = info.tier
    current.usedCredits = info.used ?? undefined
    current.totalCredits = info.total ?? undefined
    current.baseUsedCredits = info.baseUsed ?? undefined
    current.baseTotalCredits = info.baseLimit ?? undefined
    current.bonusUsedCredits = info.bonusUsed ?? undefined
    current.bonusTotalCredits = info.bonusLimit ?? undefined
    current.bonuses = info.bonuses.length ? info.bonuses : undefined
    current.nextResetAt = info.nextResetAt ?? undefined
    // 上游按 isEmailRequired=true 返回的账号信息；查不到时保留旧值，不用 undefined 覆盖
    if (info.email) current.email = info.email
    if (info.userId) current.userId = info.userId
    current.lastCheckedAt = Date.now()
    current.lastError = undefined
    return true
  })
  if (!entry) throw new Error(t('service.apiKeyReplaced'))
  recordKeyUsage(entry)
}

/**
 * 批量刷新用：同步一个 Key，只回这一条的最新记录而不是整张表。
 * 几千个 Key 逐个回整表会把进程间传输的序列化开销放大成平方级。
 * 失败时同样回传（带上 lastError），让界面能就地更新状态。
 */
export async function syncKeyEntry(
  id: string, importing = false
): Promise<{ ok: boolean; error?: string; entry?: KeyEntry }> {
  try {
    await refreshEntry(id, importing)
    return { ok: true, entry: viewKeyEntry(id) }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      entry: viewKeyEntry(id)
    }
  }
}

/** 查询当前是否被其它本地网关接管；未安装 IDE 时无从判断，按无冲突处理。 */
export async function inspectGatewayConflict(): Promise<KeyGatewayConflict | null> {
  assertIdeFree()
  const data = viewKeyData()
  if (!isKiroInstalled()) return null
  return endpointConflict(data.ports.krs, data.ports.cps, region())
}

/** 强制接管时停止占用端点的网关进程，端点由 applyEndpointOverride 写入。 */
async function releaseConflictingGateways(conflict: KeyGatewayConflict): Promise<string> {
  log('warn', `[KeyGateway] 强制接管：原接管端点 ${conflict.endpoints.join('、')}`)
  const results = conflict.ports.length ? await releasePorts(conflict.ports) : []
  const failed = results.filter((item) => !item.stopped)
  const separator = t('service.listSeparator')
  if (failed.length) {
    return t('service.forcedPortsStillBusy', { ports: failed.map((item) => item.port).join(separator) })
  }
  const stoppedPorts = results.filter((item) => item.pids.length).map((item) => item.port)
  return stoppedPorts.length
    ? t('service.forcedStoppedGateways', { ports: stoppedPorts.join(separator) })
    : t('service.forcedNoOtherGateway')
}

export const enableGateway = /* @__PURE__ */ orderedGateway(enableGatewayNow)

async function enableGatewayNow(
  keyId?: string,
  options: { force?: boolean } = {}
): Promise<KeyGatewayStatus> {
  const data = viewKeyData()
  validatePorts(data.ports.krs, data.ports.cps)
  if (!data.keys.length) throw new Error(t('service.addKeyBeforeEnable'))
  const selectedId = keyId ?? data.activeKeyId
  const selected = data.keys.find((entry) => entry.id === selectedId)
  if (!selected) throw new Error(t('service.selectKeyBeforeEnable'))
  if (!isKiroInstalled()) throw new Error(t('service.kiroIdeNotInstalled'))
  // 仅在 Kiro 支持端点覆盖时写入配置。
  await assertKeyGatewaySupported()

  assertIdeFree()
  const conflict = await endpointConflict(data.ports.krs, data.ports.cps, selected.region)
  if (conflict && !options.force) throw new Error(conflict.message)
  // 强制接管是用户在弹窗里显式确认的操作，会终止其它本地网关进程。
  const forcedNote = conflict ? await releaseConflictingGateways(conflict) : ''

  const pendingCredential = { id: selected.id, key: selected.key }
  let applied: Awaited<ReturnType<typeof applyEndpointOverride>> | null = null
  try {
    // 启用提交前持久态仍为“关闭且无当前 Key”，局部凭证只服务于启动窗口。
    await startGateway(
      data.ports.krs,
      data.ports.cps,
      () => activeCredential() ?? pendingCredential,
      region,
      emitObservationStatus
    )
    applied = await applyEndpointOverride(data.ports.krs, data.ports.cps, selected.region)

    // 异步启动期间 Key 可能被删除，提交前重新读取并复验。
    const latest = viewKeyData()
    const latestSelected = latest.keys.find((entry) => entry.id === selected.id)
    if (!latestSelected || latestSelected.key !== selected.key) {
      throw new Error(t('service.selectedKeyReplaced'))
    }
    setKeyData({
      ...latest,
      activeKeyId: selected.id,
      enabled: true,
      originalEndpoints: latest.originalEndpoints ?? applied.original,
      settingsPath: applied.settingsPath
    })
    // 端点刚写好就挂守护：Kiro IDE 启动时会把这两个键按自身内存回写清空
    startEndpointWatch(data.ports)
    log('info', `[KeyGateway] 已开启接管，settings=${applied.settingsPath}`)
    const opened = t('service.takeoverEnabled')
    return await emitStatus(
      forcedNote ? t('service.forcedNoteWithEnabled', { note: forcedNote, opened }) : opened,
      applied.changed
    )
  } catch (error) {
    // 先摘守护再还原，否则还原写入会被守护判为「端点被改」又改回本地端点
    stopEndpointWatcher()
    stopGateway()
    if (applied) {
      await restoreEndpointOverride(applied.original, applied.settingsPath).catch(() => undefined)
    } else if (data.enabled) {
      await restoreEndpointOverride(originalSnapshot(data), data.settingsPath).catch(() => undefined)
    }
    clearGatewayBinding()
    throw error
  }
}

// Only replace the binding fields. The asynchronous work may have overlapped
// with a newer row update. setKeyData already takes an independent snapshot.
function clearGatewayBinding(): void {
  setKeyData({
    ...viewKeyData(),
    enabled: false,
    activeKeyId: null,
    originalEndpoints: undefined,
    settingsPath: undefined
  })
}

export const disableGateway = /* @__PURE__ */ orderedGateway(disableGatewayNow)

async function disableGatewayNow(): Promise<KeyGatewayStatus> {
  const snapshot = viewKeyData()
  // 必须先摘守护：否则还原官方端点的写入会被守护判为「端点被改」，立刻又改回本地网关，网关根本关不掉
  stopEndpointWatcher()
  const original = originalSnapshot(snapshot)
  const result = await restoreEndpointOverride(original, snapshot.settingsPath)
  stopGateway()
  // 兜底：摘守护是同步的，但它可能有一次修复正卡在写盘途中，写入会在还原之后才落地。
  // 回读确认端点没有又被指回本地，否则再还原一次，避免 IDE 永久指向已停止的端口。
  if (await isEndpointBound(snapshot.ports.krs, snapshot.ports.cps, region()).catch(() => false)) {
    log('warn', '[KeyGateway] 还原后端点又被指回本地网关，重新还原一次')
    await restoreEndpointOverride(original, snapshot.settingsPath).catch(() => undefined)
  }
  // 恢复端点期间其它 Key 数据可能更新，提交时只修改网关相关字段。
  clearGatewayBinding()
  log('info', '[KeyGateway] 已关闭接管、清除当前 Key 并恢复 Kiro 官方端点')
  return await emitStatus(t('service.takeoverDisabled'), result.changed)
}

/** 网关配置只剩本地端口；区域由每个 Key 自己带 */
export const configureGateway = /* @__PURE__ */ orderedGateway(configureGatewayNow)

async function configureGatewayNow(input: {
  ports?: { krs: number; cps: number }
}, mode?: string): Promise<GatewaySettingResult> {
  const data = viewKeyData()
  const nextPorts = input.ports ?? data.ports
  validatePorts(Number(nextPorts.krs), Number(nextPorts.cps))
  if (data.enabled) throw new Error(t('service.disableBeforePortChange'))
  const fields = saveGatewayFields({ kind: 'ports', ports: { krs: Number(nextPorts.krs), cps: Number(nextPorts.cps) } })
  const full = mode === 'gatewayFields' ? undefined : getKeyData()
  const status = await emitStatus(t('service.gatewayConfigSaved'))
  return { data: full ?? fields(), status }
}

/** 应用启动时恢复上次的接管状态；启动失败则安全还原并关闭开关。 */
export async function initializeKeyService(
  onStatus?: (status: KeyGatewayStatus) => void
): Promise<void> {
  notify = onStatus ?? null
  if (!viewKeyData().enabled) {
    await emitStatus()
    return
  }
  await restoreGateway()
}

const restoreGateway = orderedGateway(async () => {
  const data = viewKeyData()
  if (!data.enabled) return
  try {
    await enableGatewayNow()
  } catch (error) {
    stopEndpointWatcher()
    stopGateway()
    await restoreEndpointOverride(originalSnapshot(data), data.settingsPath).catch(() => undefined)
    // Preserve region changes and usage results received during startup.
    clearGatewayBinding()
    const message = errorMessage(error)
    log('error', `[KeyGateway] 启动恢复失败：${message}`)
    await emitStatus(t('service.takeoverRestoreFailed', { error: message }))
  }
})

/** 退出前同步还原端点，避免 IDE 永久指向已经停止的本地端口。 */
export function shutdownKeyServiceSync(): void {
  // 同上：守护还挂着的话，同步还原写入会被它改回本地端点，IDE 就会永久指向已停止的端口
  stopEndpointWatcher()
  const data = viewKeyData()
  if (data.enabled) {
    restoreEndpointOverrideSync(originalSnapshot(data), data.settingsPath)
  }
  stopGateway()
}
