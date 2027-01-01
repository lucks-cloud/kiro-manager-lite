import { cell, derive, deriveSnapshot, deriveWithPrevious, snapshot, singleton } from '@/state/cell'
import { reaction } from 'mobx'
import { TableLoader } from '@/utils/tableLoader'
import type { KeyOverview } from '@shared/overview'
import { applyKeyChanges, mergeKeyUsage, type KeyEditResult } from '@shared/rowChanges'
import { changeKeyRegion } from '@shared/keyRegion'
import { filterList } from '@/utils/listFilter'
import { RowLookup } from '@/utils/rowLookup'
import { deadlineTimer } from '@/utils/deadline'
import { mergeGatewayStats } from '@/utils/gatewayStats'
import { visibleInterval } from '@/utils/visibleInterval'
import {
  DEFAULT_KEY_GATEWAY_DATA,
  DEFAULT_SETTINGS,
  type AccountGroup,
  type GatewayFields,
  type GatewaySettingResult,
  type KeyAppendFields,
  type KeyEntry,
  type KeyImportResult,
  type KeyRemovalFields,
  type RefreshTaskTrigger,
  type KeyGatewayConflict,
  type KeyGatewayData,
  type KeyGatewayStatus,
  type KeyGatewayUsageStats,
  type KeyModelInfo,
  type IpcResult
} from '@shared/types'
import { keyUsageSkipReason, oldestCheckedFirst } from '@shared/refreshPolicy'
import { createRateGate } from '@/utils/rateGate'
import { runPool } from '@/utils/format'
import type { ImportReporter } from '@/utils/importProgress'
import { getRefreshLogStore } from '@/stores/refreshLog'
import { groupAssignment, isTrashed } from '@shared/itemGroups'
import {
  EMPTY_GROUP_NAME,
  countByGroup,
  findGroupByName,
  renameGroupError,
  reorderGroups as reorderGroupList,
  sortGroups
} from '@/utils/groups'
import { toPlain } from '@/utils/ipc'
import { sameData, shareUnchangedById } from '@/utils/sameData'
import { getSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'

/** Electron 轮询和原生通知失败时的重试间隔。 */
const STATS_POLL_MS = 3000

/** 排队期间移出正常列表的 Key 不算凭证失效。 */
function describeKeySkips({ skipped = 0, skippedExhausted = 0, skippedQueued = 0 }: KeyBatchResult): string {
  const invalid = skipped - skippedExhausted - skippedQueued
  const parts = [
    invalid > 0 ? `${invalid} 个凭证已失效的 Key` : '', // i18n-ignore：只拼进 console 日志，日志不翻译
    skippedExhausted > 0 ? `${skippedExhausted} 个额度已用完的 Key` : '', // i18n-ignore：只拼进 console 日志，日志不翻译
    skippedQueued > 0 ? `${skippedQueued} 个排队期间移出正常列表的 Key` : '' // i18n-ignore：只拼进 console 日志，日志不翻译
  ].filter(Boolean)
  return parts.length ? `，跳过 ${parts.join('、')}` : '' // i18n-ignore：只拼进 console 日志，日志不翻译
}

interface KeyBatchResult {
  error?: string
  success?: number
  failed?: number
  /** 跳过总数，其中 skippedExhausted 个是额度已用完 */
  skipped?: number
  skippedExhausted?: number
  skippedQueued?: number
  aborted?: boolean
}

export const getKeysStore = singleton(() => {
  const settingsStore = getSettingsStore()
  const refreshLog = getRefreshLogStore()
  /*
   * 浅层响应式：Key 可能有上千个，深层响应式要给每个 Key 的每个字段建代理并逐个追踪，
   * 筛选、排序、统计每次重算都要经过这些代理。这里的写法一律整体替换（replace / 展开后赋值），
   * 从不就地改某个 Key 的字段；新增写法时也要保持「替换而不是就地修改」。
   */
  const data = snapshot<KeyGatewayData>({
    ...DEFAULT_KEY_GATEWAY_DATA,
    keys: [],
    ports: { ...DEFAULT_KEY_GATEWAY_DATA.ports }
  })
  const overview = snapshot<KeyOverview | null>(null)
  const status = cell<KeyGatewayStatus | null>(null)
  const loading = cell(false)
  const detecting = cell(false)
  const syncRunning = cell(false)
  /** 频率限制暂停中时为恢复时间，标题栏据此显示倒计时；未暂停为 null */
  const throttleUntil = cell<number | null>(null)
  /** 已请求终止、正在等手上的请求返回，供界面显示「正在终止」 */
  const refreshAborting = cell(false)
  /** 按 keyId 索引的持久化统计，网关关闭时仍显示累计值。 */
  const gatewayStats = snapshot<Record<string, KeyGatewayUsageStats>>({})
  const usageTask = cell({
    running: false,
    type: 'api-key-usage-refresh' as const,
    total: 0,
    done: 0
  })
  const nextUsageRefreshAt = cell<number | null>(null)

  const lookup = new RowLookup<KeyEntry>()
  function findKey(id: string | null | undefined): KeyEntry | undefined {
    const preview = overview.value?.activeKey
    return preview && preview.id === id ? preview : lookup.first(data.value.keys, id)
  }
  const activeKey = derive(() =>
    data.value.enabled ? findKey(data.value.activeKeyId) : undefined
  )
  // 托盘只记录点击时的 ID，在路由完成后从当前明细表解析。
  const detailRequest = cell<string | null>(null)
  function requestKeyDetail(id: string): void {
    detailRequest.value = id
  }
  function clearDetailRequest(): void {
    detailRequest.value = null
  }
  const effectiveKey = derive(() => {
    const current = status.value
    if (!current?.observedInCurrentSession || !current.lastForwardedKeyId) return undefined
    return findKey(current.lastForwardedKeyId)
  })
  // 切换网关状态或端口只替换 data 外层，不必再次扫描整张表。
  const keyRows = derive(() => data.value.keys)
  /** 列表和页头共用同一个回收站状态。 */
  const trashView = cell(false)
  /** 回收站里的 Key 数，显示在回收站按钮的角标上；只计数，不分配数组 */
  const trashedCount = derive(() => {
    let trashed = 0
    for (const entry of keyRows.value) {
      if (isTrashed(entry)) trashed++
    }
    return trashed
  })
  /** 回收站为空时保留原数组。列表排序和筛选均不原地修改它。 */
  const liveKeys = deriveSnapshot(keyRows, rows => filterList(rows, entry => !isTrashed(entry)))
  /** 侧栏等处展示的数量只算正常列表 */
  const count = derive(() => overview.value?.count ?? (keyRows.value.length - trashedCount.value))

  // 回收站自动刷新关闭时，主进程写入到界面收到回执之间也要阻止派发。
  const pendingTrash = new Set<ReadonlySet<string>>()
  function unavailableForAutoRefresh(id: string): boolean {
    const entry = lookup.first(data.value.keys, id)
    if (!entry) return true
    if (settingsStore.settings.autoRefreshTrashedKeyUsage) return false
    for (const ids of pendingTrash) if (ids.has(id)) return true
    return isTrashed(entry)
  }

  /** 放入 / 移出回收站；接管中使用的当前 Key 由主进程拒绝 */
  async function setTrashed(ids: string[], trashed: boolean): Promise<string | null> {
    const target = new Set(ids.filter(Boolean))
    if (!target.size) return null
    if (trashed) pendingTrash.add(target)
    try {
      const res = await window.api.setKeysTrashed([...target], trashed)
      return await applyFields(res, trashed ? t('keys.trashFailed') : t('keys.restoreFailed'))
    } finally {
      pendingTrash.delete(target)
    }
  }

  let statusRevision = 0
  let tableRevision = 0

  const loader = new TableLoader(
    'keys',
    mode => window.api.loadKeys(mode),
    next => {
      if (!('keys' in next)) {
        // 明细仍为空，避免把预览当作可修改的整表。较晚的网关推送优先。
        overview.value = next
        data.value = { ...data.value, region: next.region, ...(next.groups && { groups: next.groups }) }
        if (next.activeKey && !status.value) applyGatewayFlags(true, next.activeKey.id)
        return
      }
      overview.value = null
      showRows(next)
    },
    () => t('proxyUi.loadKeysFailed')
  )

  function replace(next: KeyGatewayData): void {
    loader.replace(next)
  }

  function showRows(next: KeyGatewayData): void {
    tableRevision++
    data.value = {
      ...next,
      activeKeyId: next.enabled ? (next.activeKeyId ?? null) : null,
      /*
       * 结构共享：主进程返回整表新对象时，内容没变的 Key 沿用旧对象。
       * 卡片按对象身份判断 props、搜索文本按对象身份缓存，新增、导入和删除时
       * 只有真正变了的那几张卡会重新渲染。keys 数组本身照旧每次换新，依赖它判断「有同步结果写回」的地方不受影响。
       */
      keys: shareUnchangedById(data.value.keys, next.keys),
      ports: { ...next.ports }
    }
  }

  /**
   * 主进程返回整表的接口统一收尾：失败返回错误文案（接口没给时用 fallback），成功替换本地数据并返回 null。
   */
  function applyData(res: IpcResult<KeyGatewayData>, fallback: string): string | null {
    if (!res.success || !res.data) return res.error || fallback
    replace(res.data)
    return null
  }

  /** 行号与 ID 都要匹配。导入或删除与回复交错时只重读一次，切勿重复提交修改。 */
  async function applyFields(res: IpcResult<KeyEditResult>, fallback: string): Promise<string | null> {
    if (!res.success || !res.data) return res.error || fallback
    if ('keys' in res.data) return applyData({success:true, data:res.data}, fallback)
    try {
      const edits = res.data
      if (edits.rows.length || edits.fields.groups || edits.size !== data.value.keys.length) {
        const next = applyKeyChanges(data.value, edits)
        lookup.reusePositions(data.value.keys, next.keys)
        data.value = next
      }
      return null
    } catch {
      return applyData(await window.api.loadKeys(), fallback)
    }
  }

  /** 大表只合并短时间内的列表更新。每次提交都在最新记录上修改对应字段。 */
  function keyUpdates(total: number) {
    const batch = total > 1 && data.value.keys.length >= 128
    const pending: { id: string; patch: (row: KeyEntry) => KeyEntry }[] = []
    let timer: ReturnType<typeof setTimeout> | undefined

    function flush(): void {
      if (timer) clearTimeout(timer)
      timer = undefined
      if (!pending.length) return
      const current = data.value
      const edits = lookup.edit(current.keys)
      for (const { id, patch } of pending) edits.update(id, patch)
      pending.length = 0
      const keys = edits.snapshot()
      if (keys !== current.keys) data.value = { ...current, keys }
    }

    function enqueue(id: string, patch: (row: KeyEntry) => KeyEntry): void {
      pending.push({ id, patch })
      if (!batch || pending.length >= 512) flush()
      else timer ??= setTimeout(flush, 80)
    }

    return {
      flush,
      usage(entry: KeyEntry, importing = false) {
        enqueue(entry.id, row => mergeKeyUsage(row, entry, importing))
      },
      models(entry: KeyEntry, count: number) {
        if (entry.modelCount === count) return
        enqueue(entry.id, row => {
          if (row.key !== entry.key || row.region !== entry.region || row.modelCount !== entry.modelCount) return row
          return { ...row, modelCount: count }
        })
      },
      chat(id: string, error?: string) {
        const entry = lookup.first(data.value.keys, id)
        if (!entry) return
        const at = Date.now()
        enqueue(id, row => {
          if (row.key !== entry.key || row.region !== entry.region ||
              row.lastChatCheckedAt !== entry.lastChatCheckedAt || row.lastChatError !== entry.lastChatError) return row
          return { ...row, lastChatError: error || undefined, lastChatCheckedAt: at }
        })
      }
    }
  }
  const immediate = keyUpdates(1)

  /** 只同步网关开关与当前 Key；值没变就不换对象，免得整页白白重算 */
  function applyGatewayFlags(enabled: boolean, activeKeyId: string | null): void {
    const nextActive = enabled ? activeKeyId : null
    if (data.value.enabled === enabled && data.value.activeKeyId === nextActive) return
    data.value = { ...data.value, enabled, activeKeyId: nextActive }
  }

  function needsActiveRow(current: KeyGatewayStatus): boolean {
    const previewId = overview.value?.activeKey?.id
    return (current.enabled && (!previewId || current.activeKeyId !== previewId)) ||
      !!(current.observedInCurrentSession && current.lastForwardedKeyId && current.lastForwardedKeyId !== previewId)
  }

  function applyStatus(next: KeyGatewayStatus): void {
    statusRevision++
    status.value = next
    applyGatewayFlags(next.enabled, next.activeKeyId)
    if (overview.value && needsActiveRow(next)) {
      void ensureRows().catch(error => console.error('[Key]', error))
    }
  }

  async function ensureRows(): Promise<void> {
    await loader.ensureRows()
    // 状态推送可能在读明细期间到达。只有最新推送能决定当前网关状态。
    const current = status.value
    if (current) applyGatewayFlags(current.enabled, current.activeKeyId)
  }

  async function load(preferOverview = false): Promise<void> {
    const revisionAtStart = statusRevision
    const [, statusRes] = await Promise.all([
      loader.start(preferOverview).catch(error => console.error('[Key]', error)),
      window.api.getKeyGatewayStatus()
    ])
    if (statusRes.success && statusRes.data && statusRevision === revisionAtStart) {
      applyStatus(statusRes.data)
    } else if (status.value) {
      applyGatewayFlags(status.value.enabled, status.value.activeKeyId)
    }
    if (overview.value && status.value && needsActiveRow(status.value)) {
      await ensureRows().catch(error => console.error('[Key]', error))
    }
  }

  type AppendResult = KeyGatewayData | KeyAppendFields
  type AppendInput = { text: string; region?: string; note?: string; summary?: KeyImportResult<AppendResult> }

  function patchAppend(before: KeyGatewayData, fields: KeyAppendFields, input: AppendInput): boolean {
    const current = data.value
    const { text, region, note, summary } = input
    if (!loader.loaded || overview.value || fields.kind !== 'appendFields' ||
        fields.size !== before.keys.length || fields.size !== current.keys.length ||
        !Array.isArray(fields.rows) || fields.rows.length !== (summary ? summary.added : 1) ||
        !fields.region || fields.region !== (fields.rows.length ? region?.trim() || before.region : before.region)) {
      return false
    }
    const ids = new Set<string>()
    const keys = new Set<string>()
    for (const row of fields.rows) {
      if (typeof row?.id !== 'string' || !row.id || ids.has(row.id) ||
          typeof row.key !== 'string' || !row.key || keys.has(row.key) ||
          row.region !== fields.region || !Number.isSafeInteger(row.createdAt)) return false
      ids.add(row.id)
      keys.add(row.key)
    }
    const lines = summary ? text.split(/\r?\n/).map(line => line.trim()).filter(Boolean) : []
    const matches = new Map<string, string>()
    const wanted = new Set(lines)
    for (let i = 0; i < current.keys.length; i++) {
      const row = current.keys[i]
      const previous = before.keys[i]
      if (!row || (previous !== row && !sameKey(row, previous)) || ids.has(row.id) || keys.has(row.key)) return false
      if (summary && wanted.has(row.key)) matches.set(row.key, row.id)
    }
    if (summary) {
      // 重复行既可命中旧记录，又可指向本次更早加入的一行，保留原始行序。
      if (!Array.isArray(summary.outcomes) || summary.outcomes.length !== lines.length) return false
      let added = 0, skipped = 0, invalid = 0
      for (const [index, outcome] of summary.outcomes.entries()) {
        const key = lines[index]
        if (!key) return false
        if (outcome?.status === 'added') {
          const row = fields.rows[added++]
          if (!row || outcome.id !== row.id || key !== row.key) return false
          matches.set(key, row.id)
        } else if (outcome?.status === 'skipped') {
          if (!outcome.id || matches.get(key) !== outcome.id) return false
          skipped++
        } else if (outcome?.status === 'invalid' && typeof outcome.error === 'string') invalid++
        else return false
      }
      if (added !== summary.added || skipped !== summary.skipped || invalid !== summary.invalid) return false
    } else if (fields.rows[0]?.key !== text.trim() || fields.rows[0].note !== (note?.trim() || undefined)) {
      return false
    }
    if (fields.rows.length) {
      tableRevision++
      data.value = { ...current, keys: current.keys.concat(fields.rows), region: fields.region }
    }
    return true
  }

  function appendSnapshot() {
    return { before: data.value, revision: tableRevision, statusAtStart: statusRevision }
  }

  async function applyAppend(
    { before, revision, statusAtStart }: ReturnType<typeof appendSnapshot>, next: AppendResult, input: AppendInput
  ): Promise<string | null> {
    if (revision === tableRevision && next && typeof next === 'object' && 'keys' in next && Array.isArray(next.keys)) {
      replaceAfterEdit(before, next)
    } else if (revision === tableRevision && next && typeof next === 'object' && 'kind' in next &&
               patchAppend(before, next, input)) {
      return null
    } else {
      // 追加已提交。遇到过期投影只取一次最新表，避免重新执行并生成新的 ID。
      const pending = appendSnapshot()
      const rows = await window.api.loadKeys('rows')
      if (!rows.success || !rows.data) return rows.error || t('proxyUi.loadKeysFailed')
      if (pending.revision === tableRevision) {
        replaceAfterEdit(pending.before, rows.data)
      } else if (next && typeof next === 'object' && 'kind' in next && Array.isArray(next.rows) &&
                 next.rows.length && next.rows.every((row, i) => row && sameKey(row, rows.data?.keys[next.size + i]))) {
        // 追加批次乱序返回时，先确认前缀与新增行匹配再合并。
        patchAppend(data.value, next, input)
      }
      // 校验不通过的投影不能将错误 ID 送入导入后的自动验证。
      if (input.summary) {
        const lines = input.text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        const { outcomes } = input.summary
        if (!Array.isArray(outcomes) || outcomes.length !== lines.length ||
            outcomes.some((outcome, i) => outcome?.status !== 'invalid' &&
              (!outcome?.id || lookup.first(data.value.keys, outcome.id)?.key !== lines[i]))) {
          return t('keys.importFailed')
        }
      }
    }
    if (statusAtStart !== statusRevision && status.value) applyGatewayFlags(status.value.enabled, status.value.activeKeyId)
    return null
  }

  async function add(key: string, note?: string, region?: string): Promise<string | null> {
    const snapshot = appendSnapshot()
    const res = await window.api.addKey(key, note, region, 'appendFields')
    if (!res.success || !res.data) return res.error || t('keys.addFailed')
    return applyAppend(snapshot, res.data, { text: key, note, region })
  }

  async function importText(
    text: string,
    region?: string
  ): Promise<KeyImportResult | { error: string }> {
    const snapshot = appendSnapshot()
    const res = await window.api.importKeys(text, region, 'appendFields')
    if (!res.success || !res.data) return { error: res.error || t('keys.importFailed') }
    const error = await applyAppend(snapshot, res.data.data, { text, region, summary: res.data })
    return error ? { error } : { ...res.data, data: data.value }
  }

  async function update(id: string, note: string): Promise<string | null> {
    return applyFields(await window.api.updateKey(id, note), t('keys.saveFailed'))
  }

  type GatewayTarget = { kind: 'region'; id: string; region: string } | { kind: 'selection'; id: string }

  function patchGateway(fields: GatewayFields, target?: GatewayTarget): boolean {
    const current = data.value
    if (!loader.loaded || overview.value || fields.kind !== 'gatewayFields' ||
        fields.size !== current.keys.length || typeof fields.region !== 'string' ||
        (fields.settingsPath !== undefined && typeof fields.settingsPath !== 'string') ||
        !Number.isInteger(fields.ports?.krs) || !Number.isInteger(fields.ports?.cps)) return false
    const { row, selection, region, settingsPath } = fields
    let keys = current.keys
    if (target?.kind === 'selection') {
      // 旧数据可能有重复 ID。与网关一致，只能接管第一个匹配项。
      if (row !== undefined || !selection || selection.id !== target.id ||
          !Number.isSafeInteger(selection.index) || typeof selection.region !== 'string' ||
          lookup.firstPosition(keys, selection.id) !== selection.index ||
          keys[selection.index]?.region !== selection.region) return false
    } else if (target?.kind === 'region') {
      if (selection !== undefined || !row || row.id !== target.id || row.region !== target.region ||
          typeof row.previous !== 'string' || !Number.isSafeInteger(row.index) ||
          lookup.firstPosition(keys, row.id) !== row.index) return false
      const entry = keys[row.index]
      if (!entry || entry.region !== row.previous) return false
      if (row.previous !== row.region) {
        // 以回复到达时的行保留并发更新的备注、分组和回收站标记。
        const changed = { ...entry }
        changeKeyRegion(changed, row.region)
        keys = keys.slice()
        keys[row.index] = changed
        lookup.reusePositions(current.keys, keys)
      }
    } else if (row !== undefined || selection !== undefined) return false

    const ports = current.ports.krs === fields.ports.krs && current.ports.cps === fields.ports.cps
      ? current.ports : fields.ports
    if (keys !== current.keys || ports !== current.ports || region !== current.region || settingsPath !== current.settingsPath) {
      const next = { ...current, keys, ports, region }
      if (settingsPath === undefined) delete next.settingsPath
      else next.settingsPath = settingsPath
      data.value = next
    }
    return true
  }

  let settingRequest = 0
  let appliedSetting = 0
  let settingStatusRevision = -1

  async function saveGateway(
    request: Promise<IpcResult<GatewaySettingResult>>,
    fallback: string,
    target?: GatewayTarget
  ): Promise<string | null> {
    const ticket = ++settingRequest
    const revision = statusRevision
    const before = data.value
    const res = await request
    if (!res.success || !res.data) return res.error || fallback
    const { data: result, status: nextStatus } = res.data
    const stale = ticket < appliedSetting
    if (stale && target?.kind !== 'region') return null
    if (!stale) appliedSetting = ticket
    let error: string | null = null
    if (!stale && 'keys' in result && before.keys === data.value.keys) {
      replace(result)
    } else if (stale || 'keys' in result || !patchGateway(result, target)) {
      // 只补读一次，不重复提交。补读期间已到达的新整表或行编辑优先。
      const snapshot = data.value
      const wasLoaded = loader.loaded
      const latest = appliedSetting
      const rows = await window.api.loadKeys('rows')
      if (latest === appliedSetting && snapshot.keys === data.value.keys) {
        error = applyData(rows, t('proxyUi.loadKeysFailed'))
      } else if (!wasLoaded && ticket === appliedSetting && !('keys' in result)) {
        // 明细读取先完成时只补齐缺失的网关字段。
        patchGateway(result, target)
      }
    }
    // 请求期间可能有更晚的启停推送。它决定接管状态，表头区域仍来自 Key 表。
    if (ticket === appliedSetting && (revision === statusRevision || statusRevision === settingStatusRevision)) {
      applyStatus(nextStatus)
      settingStatusRevision = statusRevision
    } else if (status.value) {
      applyGatewayFlags(status.value.enabled, status.value.activeKeyId)
    }
    if (target?.kind === 'region') await sync(target.id)
    return error
  }

  /**
   * 换区会清空该 Key 的缓存额度与历史，随即按新区域重新同步一次。
   * 同步失败不影响换区本身：sync 内部已持久化 lastError 并回填数据，卡片会展示。
   */
  async function setRegion(id: string, region: string): Promise<string | null> {
    return saveGateway(window.api.setKeyRegion(id, region, 'gatewayFields'),
      t('keys.setRegionFailed'), { kind: 'region', id, region: region.trim() })
  }

  function finishDeletion(deletedIds: string[]): void {
    if (!deletedIds.length) return
    console.warn(`[Key] 已删除 ${deletedIds.length} 个 API Key`)
    const nextStats = { ...gatewayStats.value }
    for (const id of deletedIds) delete nextStats[id]
    gatewayStats.value = nextStats
    invalidateStats()
  }

  type Deletion = { deletedIds: string[]; error?: string }

  function sameKey(a: KeyEntry, b: KeyEntry | undefined): boolean {
    return !!b && a.id === b.id && a.key === b.key && a.createdAt === b.createdAt
  }

  // 只在兼容整表或恢复读取期间发生了行更新时才合并。不能让旧快照撤销新的用量。
  function replaceAfterEdit(before: KeyGatewayData, next: KeyGatewayData): void {
    const live = data.value.keys
    if (live !== before.keys) {
      const updates = new Map<string, KeyEntry>()
      for (let i = 0; i < live.length; i++) {
        const old = before.keys[i]
        const latest = live[i]
        if (latest && latest !== old && sameKey(latest, old)) updates.set(latest.id, latest)
      }
      if (updates.size) {
        const keys = next.keys.map(row => {
          const update = updates.get(row.id)
          if (!update || !sameKey(row, update)) return row
          updates.delete(row.id)
          return (update.lastCheckedAt ?? 0) >= (row.lastCheckedAt ?? 0) ? update : row
        })
        next = { ...next, keys }
      }
    }
    replace(next)
  }

  function patchRemoval(before: KeyGatewayData, wanted: Set<string>, fields: KeyRemovalFields): boolean {
    const current = data.value
    // 正常表永远不能删除接管中的 Key。旧表需要清理失效选择时返回整表。
    if (!loader.loaded || overview.value || fields.kind !== 'removalFields' || fields.clearActive !== false ||
        fields.size !== before.keys.length || fields.size !== current.keys.length ||
        !Number.isSafeInteger(fields.removed) || fields.removed < 0 || fields.removed > fields.size ||
        !Array.isArray(fields.deletedIds) || fields.deletedIds.length > fields.removed) return false
    const found = new Set<string>()
    const keys: KeyEntry[] = []
    for (let i = 0; i < current.keys.length; i++) {
      const entry = current.keys[i]
      const previous = before.keys[i]
      if (!entry || (previous !== entry && !sameKey(entry, previous))) return false
      if (wanted.has(entry.id) && !(before.enabled && before.activeKeyId === entry.id)) {
        if (current.enabled && current.activeKeyId === entry.id) return false
        found.add(entry.id)
      } else if (fields.removed) {
        // 保留删除请求期间写回的用量、备注等最新字段和所有未删除行的引用。
        keys.push(entry)
      }
    }
    if (found.size !== fields.deletedIds.length || (fields.removed && keys.length !== fields.size - fields.removed)) {
      return false
    }
    let index = 0
    for (const id of wanted) {
      if (found.has(id) && fields.deletedIds[index++] !== id) return false
    }
    if (fields.removed) {
      tableRevision++
      data.value = { ...current, keys }
    }
    return true
  }

  async function deleteRows(ids: string | string[]): Promise<Deletion> {
    const before = data.value
    const revision = tableRevision
    const statusAtStart = statusRevision
    const batch = Array.isArray(ids)
    const wanted = new Set(batch ? ids.filter(id => typeof id === 'string' && id.trim()) : [ids])
    const res = await window.api.deleteKey(ids, 'removalFields')
    if (!res.success || !res.data) {
      return { deletedIds: [], error: res.error || t('keys.deleteFailed') }
    }
    const result = res.data
    let deletedIds: string[]
    if (revision === tableRevision && typeof result === 'object' &&
        ('keys' in result && Array.isArray(result.keys) ||
          'data' in result && Array.isArray(result.data?.keys) && Array.isArray(result.deletedIds))) {
      // 处理单删返回的整表与批删返回的包装对象。
      const full = 'keys' in result ? result : result.data
      deletedIds = 'keys' in result ? [...wanted] : result.deletedIds
      replaceAfterEdit(before, full)
    } else if (revision === tableRevision && typeof result === 'object' && 'kind' in result &&
               (batch || result.removed > 0) &&
               patchRemoval(before, wanted, result)) {
      deletedIds = result.deletedIds
    } else {
      // 删除已提交，不能重试写操作。重新取一次快照，期间若有更新的整表则以它为准。
      const reading = tableRevision
      const snapshot = data.value
      const rows = await window.api.loadKeys('rows')
      if (!rows.success || !rows.data) return { deletedIds: [], error: rows.error || t('proxyUi.loadKeysFailed') }
      if (reading === tableRevision) {
        replaceAfterEdit(snapshot, rows.data)
      } else {
        // 两次删除的回复可能乱序。只补上本次快照已确认删除的原行，不能复活另一批已删行。
        const confirmed = rows.data.keys
        const current = data.value
        const keys = current.keys.filter(row => {
          if (!wanted.has(row.id) || (current.enabled && current.activeKeyId === row.id)) return true
          const old = lookup.first(before.keys, row.id)
          return !old || !sameKey(old, row) || !!lookup.first(confirmed, row.id)
        })
        if (keys.length !== current.keys.length) {
          tableRevision++
          data.value = { ...current, keys }
        }
      }
      deletedIds = [...wanted].filter(id => lookup.first(before.keys, id) && !lookup.first(data.value.keys, id))
    }
    if (statusAtStart !== statusRevision && status.value) applyGatewayFlags(status.value.enabled, status.value.activeKeyId)
    finishDeletion(deletedIds)
    return { deletedIds }
  }

  async function remove(id: string): Promise<string | null> {
    return (await deleteRows(id)).error ?? null
  }

  async function removeMany(ids: string[]): Promise<Deletion> {
    return ids.length ? deleteRows(ids) : { deletedIds: [] }
  }

  /**
   * 批量覆盖备注，留空即清空；返回实际变化的条数。
   * 走主进程的批量接口，几百个 Key 也只落一次盘。
   */
  async function setNoteForKeys(
    ids: string[],
    note: string
  ): Promise<{ error?: string; changed?: number }> {
    const target = new Set(ids.filter(Boolean))
    if (!target.size) return { changed: 0 }
    const value = note.trim() || undefined
    const changed = data.value.keys.filter(
      (entry) => target.has(entry.id) && entry.note !== value
    ).length
    const error = await applyFields(await window.api.setKeysNote([...target], note), t('keys.setNoteFailed'))
    return error ? { error } : { changed }
  }

  // 分组
  /*
   * 分组数据存在主进程的 keyData 里，所以每个动作都是一次 IPC。
   * 主进程只给「整表替换」一个原语（setKeyGroups），新建 / 改名 / 删除 / 排序
   * 都在这里算出新列表再提交 —— 省掉四套通道，也不会出现「分组删了、
   * Key 上还留着 id」的中间态（主进程会顺手清掉悬空 id）。
   */

  /**
   * 按 order 排好的分组列表。
   * 每次整表替换都会排出一个新数组，内容没变时沿用上一次的结果，
   * 下游的 groupMap、分组面板与按分组筛选就不会跟着白白重算。
   */
  const groups = deriveWithPrevious<AccountGroup[]>((prev) => {
    const next = sortGroups(data.value.groups)
    return prev && sameData(prev, next) ? prev : next
  })
  /** id -> 分组，供卡片取名与筛选判断已删除分组 */
  const groupMap = deriveSnapshot(groups, list => new Map(list.map(g => [g.id, g])))
  /** 各分组下的 Key 数，外加「未分组」一项 */
  const groupCounts = derive(() => countByGroup(data.value.keys, groups.value))

  async function commitGroups(next: AccountGroup[]): Promise<string | null> {
    return applyFields(await window.api.setKeyGroups(toPlain(next)), t('keys.saveGroupsFailed'))
  }

  /** 新建分组；同名直接复用已有的那个，避免建出一堆重名分组 */
  async function addGroup(name: string): Promise<{ error?: string; group?: AccountGroup }> {
    const label = name.trim()
    if (!label) return { error: EMPTY_GROUP_NAME }
    const existing = findGroupByName(groups.value, label)
    if (existing) return { group: existing }

    const group: AccountGroup = { id: crypto.randomUUID(), name: label, order: groups.value.length }
    const error = await commitGroups([...groups.value, group])
    return error ? { error } : { group }
  }

  async function renameGroup(id: string, name: string): Promise<string | null> {
    const label = name.trim()
    // 空名称、和别的分组重名时拒绝，否则筛选里会出现两个同名分组
    const error = renameGroupError(groups.value, id, label)
    if (error) return error
    return commitGroups(groups.value.map((g) => (g.id === id ? { ...g, name: label } : g)))
  }

  /** 删除分组：主进程会把引用它的 Key 置回未分组 */
  async function removeGroup(id: string): Promise<string | null> {
    return commitGroups(groups.value.filter((group) => group.id !== id))
  }

  /** 拖动排序后按给定顺序重排 */
  async function reorderGroups(orderedIds: string[]): Promise<string | null> {
    return commitGroups(reorderGroupList(groups.value, orderedIds))
  }

  /** 批量设置分组：整体替换为 groupIds（可多个），空数组表示移出全部分组；返回实际变化的条数 */
  async function setGroupForKeys(
    ids: string[],
    groupIds: string[]
  ): Promise<{ error?: string; changed?: number }> {
    const target = new Set(ids.filter(Boolean))
    if (!target.size) return { changed: 0 }
    const { wanted, changes } = groupAssignment(groupIds, groupMap.value)
    let changed = 0
    for (const entry of data.value.keys) {
      if (target.has(entry.id) && changes(entry)) changed++
    }
    const error = await applyFields(await window.api.setKeysGroup([...target], toPlain(wanted)), t('keys.setGroupFailed'))
    return error ? { error } : { changed }
  }

  async function select(id: string): Promise<string | null> {
    return saveGateway(window.api.selectKey(id, 'gatewayFields'),
      t('keys.switchFailed'), { kind: 'selection', id })
  }

  async function queryModels<T>(id: string, query: () => Promise<IpcResult<T[]>>, updates = immediate) {
    const source = lookup.first(data.value.keys, id)
    const res = await query()
    if (source && res.success && Array.isArray(res.data)) {
      const current = lookup.first(data.value.keys, id)
      if (current?.key === source.key && current.region === source.region) updates.models(current, res.data.length)
    }
    return res
  }

  function listModelDetails(id: string, updates = immediate) {
    return queryModels(id, () => window.api.listKeyModelDetails(id), updates)
  }

  async function listModels(id: string, useRecent = false): Promise<{ error?: string; data?: KeyModelInfo[] }> {
    const res = await queryModels(id, () => window.api.listKeyModels(id, useRecent))
    return res.success && res.data ? { data: res.data } : { error: res.error || t('keys.listModelsFailed') }
  }

  async function sync(id: string, importing = false): Promise<string | null> {
    const res = await window.api.syncKeyEntry(id, importing)
    // 成功与失败都返回最新条目，避免重新载入所有 Key 和校验用量历史。
    if (res.data?.entry) immediate.usage(res.data.entry, importing && res.data.ok)
    if (res.success && res.data?.ok) return null
    return res.data?.error || res.error || t('keys.syncFailed')
  }

  /** 任务日志里显示的名字：有邮箱用邮箱，没有就用 Key 的首尾片段 */
  function labelOf(entry?: KeyEntry): string {
    if (!entry) return ''
    if (entry.email) return entry.email
    const key = entry.key || ''
    return key.length > 16 ? `${key.slice(0, 10)}…${key.slice(-4)}` : key
  }

  let batchAborted = false

  /** 停止派发新的 API Key 刷新任务，等待在途请求完成。 */
  function abortRefresh(): void {
    if (!syncRunning.value) return
    batchAborted = true
    refreshAborting.value = true
    console.info('[Key] 用户终止 API Key 用量刷新')
  }

  /**
   * 批量刷新 API Key 的用量与积分，手动与自动共用。
   *
   * 节奏由批量并发与设置里的频率限制（每刷新 N 个等待 M 秒）控制。
   * 普通刷新记录任务日志，导入校验通过 report 直接更新弹窗中的原始行。
   */
  async function runKeyBatch(
    ids: string[],
    trigger: RefreshTaskTrigger,
    report?: ImportReporter<string>
  ): Promise<KeyBatchResult> {
    if (!ids.length) return { success: 0, failed: 0 }
    const { apiKeyThrottleEvery, apiKeyThrottleWaitSeconds } = settingsStore.settings
    const gate = createRateGate({
      every: apiKeyThrottleEvery ?? DEFAULT_SETTINGS.apiKeyThrottleEvery,
      waitMs: (apiKeyThrottleWaitSeconds ?? DEFAULT_SETTINGS.apiKeyThrottleWaitSeconds) * 1000,
      shouldAbort: () => batchAborted,
      onPause: (until) => {
        throttleUntil.value = until
        if (until) {
          console.info(
            `[Key] 频率限制：每刷新 ${apiKeyThrottleEvery} 个暂停 ${apiKeyThrottleWaitSeconds}s` // i18n-ignore：console 日志，不翻译
          )
        }
      }
    })
    const updates = keyUpdates(ids.length)
    let recorder: ReturnType<typeof refreshLog.begin> | null = null
    let success = 0
    let failed = 0
    let skippedQueued = 0
    function skipUnavailable(id: string): boolean {
      if (trigger !== 'auto' || !unavailableForAutoRefresh(id)) return false
      skippedQueued++
      recorder?.skip()
      usageTask.value.done++
      return true
    }

    let finished = false
    batchAborted = false
    refreshAborting.value = false
    syncRunning.value = true
    try {
      usageTask.value = { running: true, type: 'api-key-usage-refresh', total: ids.length, done: 0 }
      if (!report) recorder = refreshLog.begin('apikey', trigger, ids.length)
      await runPool(
        ids,
        Math.max(1, settingsStore.settings.apiKeyRefreshConcurrency),
        async (id) => {
          if (batchAborted || skipUnavailable(id)) return
          if (!(await gate.enter())) return
          if (batchAborted || skipUnavailable(id)) {
            gate.leave()
            return
          }
          const label = recorder && labelOf(lookup.first(data.value.keys, id))
          report?.(id, { state: 'running' })
          try {
            const res = await window.api.syncKeyEntry(id, !!report)
            const outcome = res.success && res.data ? res.data : { ok: false, error: res.error }
            if (res.data?.entry) updates.usage(res.data.entry, !!report && res.data.ok)
            const error = outcome.error || t('keys.syncFailed')
            outcome.ok ? success++ : failed++
            const entry = res.data?.entry
            report?.(id, outcome.ok
              ? { state: 'ok', email: entry?.email, tier: entry?.subscription }
              : { state: 'fail', error })
            recorder?.record(id, label || id, { usage: outcome.ok ? { ok: true } : { ok: false, error } })
          } catch (e) {
            failed++
            const error = e instanceof Error ? e.message : String(e)
            report?.(id, { state: 'fail', error })
            recorder?.record(id, label || id, { usage: { ok: false, error } })
          } finally {
            gate.leave()
            usageTask.value.done++
          }
        },
        // 上游按突发流量限流，通道同帧起跑时一批里总有几个吃 403
        { staggerMs: 400, shouldStop: () => batchAborted }
      )
      finished = !batchAborted
      return { success, failed, aborted: !finished, ...(skippedQueued && { skippedQueued }) }
    } finally {
      try {
        updates.flush()
        recorder?.finish(finished ? 'done' : 'aborted')
      } finally {
        usageTask.value.running = false
        throttleUntil.value = null
        refreshAborting.value = false
        batchAborted = false
        syncRunning.value = false
      }
      console.info(
        `[Key] API Key 用量刷新结束：共 ${ids.length}，成功 ${success}，失败 ${failed}，跳过 ${skippedQueued}` + // i18n-ignore：console 日志，不翻译
          (finished ? '' : '（已终止）') // i18n-ignore：console 日志，不翻译
      )
    }
  }

  /** 自动任务按回收站开关选取范围，手动全量仍使用正常列表。 */
  async function syncAll(trigger: RefreshTaskTrigger = 'manual'): Promise<KeyBatchResult> {
    if (syncRunning.value) return { error: t('keys.usageSyncBusy') }
    const skipExhausted = settingsStore.settings.skipExhaustedKeyUsage
    const now = Date.now()
    let skippedExhausted = 0
    const scope = trigger === 'auto' && settingsStore.settings.autoRefreshTrashedKeyUsage
      ? keyRows.value
      : liveKeys.value
    const candidates = scope.filter((entry) => {
      const reason = keyUsageSkipReason(entry, skipExhausted, now)
      if (reason === 'exhausted') skippedExhausted++
      return !reason
    })
    const skipped = scope.length - candidates.length
    const result = await runKeyBatch(oldestCheckedFirst(candidates), trigger)
    return { ...result, skipped: skipped + (result.skippedQueued ?? 0), skippedExhausted }
  }

  /** 手动刷新指定的 Key（按传入顺序），逐个完成时更新页头进度 */
  async function syncMany(
    ids: string[],
    report?: ImportReporter<string>
  ): Promise<KeyBatchResult> {
    if (syncRunning.value) return { error: t('keys.usageSyncBusy') }
    return runKeyBatch(ids, 'manual', report)
  }

  let statsCursor = 0
  let pendingStats: ReturnType<typeof window.api.getKeyGatewayStats> | undefined

  // 删除和重置后重新读取完整快照。切换显示模式只需作废在途请求，保留上次已合并的游标。
  function invalidateStats(): void {
    pendingStats = undefined
    statsCursor = 0
  }

  async function refreshStats(): Promise<boolean | undefined> {
    if (pendingStats) return
    let request: ReturnType<typeof window.api.getKeyGatewayStats> | undefined
    try {
      request = window.api.getKeyGatewayStats(statsCursor)
      pendingStats = request
      const res = await request
      if (pendingStats !== request) return
      if (!res.success || !res.data) return false
      gatewayStats.value = mergeGatewayStats(gatewayStats.value, res.data, res.partial)
      statsCursor = res.revision ?? 0
      return true
    } catch (error) {
      if (pendingStats !== request) return
      console.warn('[Key] getKeyGatewayStats', error)
      return false
    } finally {
      if (pendingStats === request) pendingStats = undefined
    }
  }

  async function resetStats(keyId?: string): Promise<void> {
    const res = await window.api.resetKeyGatewayStats(keyId)
    if (res.success && res.data) {
      invalidateStats()
      gatewayStats.value = mergeGatewayStats(gatewayStats.value, res.data)
    }
  }

  /** 只在密钥页的卡片模式订阅统计。停用网关时只刷新一次。 */
  function watchCardStats(): () => void {
    let stop: (() => void) | undefined
    const dispose = reaction(
      () => settingsStore.settings.keyDisplayMode === 'card' ? data.value.enabled : undefined,
      (enabled) => {
        stop?.()
        pendingStats = undefined
        stop = enabled ? visibleInterval(refreshStats, STATS_POLL_MS) : undefined
        if (enabled === false) void refreshStats()
      },
      { fireImmediately: true }
    )
    return () => {
      dispose()
      stop?.()
      pendingStats = undefined
    }
  }

  /** 查询 Kiro IDE 是否已被其它本地网关接管；无冲突返回 null。 */
  async function inspectConflict(): Promise<{
    error?: string
    conflict?: KeyGatewayConflict | null
  }> {
    const res = await window.api.inspectKeyGatewayConflict()
    if (!res.success) return { error: res.error || t('keys.inspectConflictFailed') }
    return { conflict: res.data ?? null }
  }

  async function setEnabled(enabled: boolean, keyId?: string, force = false): Promise<string | null> {
    loading.value = true
    try {
      const res = enabled
        ? await window.api.enableKeyGateway(keyId, force)
        : await window.api.disableKeyGateway()
      if (!res.success || !res.data) return res.error || t('keys.operationFailed')
      applyStatus(res.data)
      return null
    } finally {
      loading.value = false
    }
  }

  async function configure(krs: number, cps: number): Promise<string | null> {
    return saveGateway(window.api.configureKeyGateway({ ports: { krs, cps } }, 'gatewayFields'),
      t('keys.saveConfigFailed'))
  }

  async function detectCurrentApiKey(): Promise<string | null> {
    detecting.value = true
    try {
      const res = await window.api.getKeyGatewayStatus()
      if (!res.success || !res.data) return res.error || t('keys.detectFailed')
      applyStatus(res.data)
      return null
    } catch (error) {
      return error instanceof Error ? error.message : t('keys.detectFailed')
    } finally {
      detecting.value = false
    }
  }

  // API Key 用量自动刷新
  const LAST_RUN_STORAGE = 'kal:auto-api-key-usage-refresh-at'
  let autoRunning = false
  let appliedInterval = 0

  function intervalMs(): number {
    return Math.max(1, settingsStore.settings.apiKeyUsageRefreshInterval) * 60_000
  }

  function readLastRun(): number {
    const value = Number(localStorage.getItem(LAST_RUN_STORAGE))
    return Number.isFinite(value) && value > 0 ? value : 0
  }

  function markRan(): void {
    try {
      localStorage.setItem(LAST_RUN_STORAGE, String(Date.now()))
    } catch {
      // localStorage 不可写时退化为每次启动补跑一轮
    }
  }

  async function autoTick(): Promise<void> {
    if (nextUsageRefreshAt.value === null || Date.now() < nextUsageRefreshAt.value) return
    // 上一轮（自动或手动）还没跑完：跳过这一轮，到期时间按间隔推到下一个未来的点，
    // 否则账号多、又开了频率限制时，两轮会首尾相接、不停地刷
    if (autoRunning || syncRunning.value) {
      let due = nextUsageRefreshAt.value
      while (due <= Date.now()) due += intervalMs()
      nextUsageRefreshAt.value = due
      console.info(
        `[ApiKeyAutoRefresh] 上一轮刷新还没结束，跳过本轮，下一轮 ${new Date(due).toLocaleTimeString('zh-CN', { hour12: false })}` // i18n-ignore：console 日志，不翻译
      )
      return
    }
    autoRunning = true
    const next = Date.now() + intervalMs()
    nextUsageRefreshAt.value = next
    try {
      await ensureRows()
      if (nextUsageRefreshAt.value !== next) return
      if (data.value.keys.length) {
        const result = await syncAll('auto')
        if (result.error) console.warn(`[ApiKeyAutoRefresh] ${result.error}`)
        else
          console.info(
            `[ApiKeyAutoRefresh] 完成：成功 ${result.success}，失败 ${result.failed}` + // i18n-ignore：console 日志，不翻译
              describeKeySkips(result)
          )
      }
      markRan()
      if (nextUsageRefreshAt.value === next && Date.now() >= next) nextUsageRefreshAt.value = Date.now() + intervalMs()
    } catch (error) {
      console.error('[ApiKeyAutoRefresh] 本轮刷新异常：', error)
    } finally {
      autoRunning = false
    }
  }

  const { start: ensureTick, stop: stopTick } = deadlineTimer([nextUsageRefreshAt], autoTick)

  function startAutoRefresh(): void {
    const enabled = settingsStore.settings.autoRefreshApiKeyUsage
    const interval = settingsStore.settings.apiKeyUsageRefreshInterval
    if (!enabled) {
      nextUsageRefreshAt.value = null
      stopTick()
      return
    }
    if (nextUsageRefreshAt.value === null || appliedInterval !== interval) {
      appliedInterval = interval
      const due = readLastRun() + intervalMs()
      nextUsageRefreshAt.value = due <= Date.now() ? Date.now() : due
    }
    ensureTick()
  }

  /** 手动全量同步完成后重置自动任务计时。 */
  function scheduleUsageRefresh(): void {
    appliedInterval = settingsStore.settings.apiKeyUsageRefreshInterval
    if (!settingsStore.settings.autoRefreshApiKeyUsage) {
      nextUsageRefreshAt.value = null
      return
    }
    markRan()
    nextUsageRefreshAt.value = Date.now() + intervalMs()
    ensureTick()
  }

  function stopAutoRefresh(): void {
    // 可能正停在频率限制的等待里，让它退出，否则关窗后仍在后台刷
    if (syncRunning.value) batchAborted = true
    stopTick()
    nextUsageRefreshAt.value = null
  }

  return {
    get data() { return data.value },
    get overview() { return overview.value },
    ensureRows,
    get status() { return status.value },
    get loading() { return loading.value },
    get detecting() { return detecting.value },
    get syncRunning() { return syncRunning.value },
    get usageTask() { return usageTask.value },
    get nextUsageRefreshAt() { return nextUsageRefreshAt.value },
    get throttleUntil() { return throttleUntil.value },
    get refreshAborting() { return refreshAborting.value },
    abortRefresh,
    get activeKey() { return activeKey.value },
    get detailRequest() { return detailRequest.value },
    requestKeyDetail,
    clearDetailRequest,
    get effectiveKey() { return effectiveKey.value },
    get count() { return count.value },
    get liveKeys() { return liveKeys.value },
    get trashView() { return trashView.value },
    set trashView(value: boolean) { trashView.value = value },
    get trashedCount() { return trashedCount.value },
    setTrashed,
    applyChatResult: immediate.chat,
    keyUpdates,
    load,
    add,
    importText,
    update,
    setNoteForKeys,
    remove,
    removeMany,
    // 分组
    get groups() { return groups.value },
    get groupMap() { return groupMap.value },
    get groupCounts() { return groupCounts.value },
    addGroup,
    renameGroup,
    removeGroup,
    reorderGroups,
    setGroupForKeys,
    select,
    listModels,
    listModelDetails,
    sync,
    syncAll,
    syncMany,
    get gatewayStats() { return gatewayStats.value },
    resetStats,
    watchCardStats,
    startAutoRefresh,
    scheduleUsageRefresh,
    stopAutoRefresh,
    setEnabled,
    inspectConflict,
    configure,
    setRegion,
    detectCurrentApiKey,
    applyStatus
  }
})
