// API反代供应商表单里的模型行：编辑时用的形状（ModelRow），它和存储形状（RelayModel）之间的转换，
// 以及按查到的模型资料补空格
import { cleanEffortLevels, formatTokenCount } from '@shared/relayModels'
import { t } from '@/i18n'
import type { RelayModel, RelayModelMeta, RelayModelMetaSource } from '@shared/types'

export interface ModelRow {
  /** 只在表单里用的行标识（v-for 的 key、拖动、默认模型的选中），不存 */
  key: string
  /** 实际请求模型 */
  id: string
  /** 显示名；编辑时总有值（没单独起名就和 id 一样），保存时与 id 相同的不存 */
  name: string
  contextWindow: number | null
  maxOutputTokens: number | null
  /** 能不能收图片；null 表示没填，写入时按能收处理，界面上显示为勾选 */
  images: boolean | null
  efforts: string[]
}

let seq = 0

type RowSeed = Partial<Omit<RelayModel, 'images'>> & { images?: boolean | null }

/** 新的一行；name 不给就跟 id 一样（获取到的模型、旧数据里没起名的，显示名都先等于 id） */
export function newRow(seed: RowSeed = {}): ModelRow {
  seq += 1
  return {
    key: `row-${seq}`,
    id: seed.id ?? '',
    name: seed.name || seed.id || '',
    contextWindow: seed.contextWindow ?? null,
    maxOutputTokens: seed.maxOutputTokens ?? null,
    images: seed.images ?? null,
    efforts: [...(seed.efforts ?? [])]
  }
}

export function rowsFromModels(models: RelayModel[]): ModelRow[] {
  return models.map((m) => newRow(m))
}

/** 什么都没填的行：点了「手动添加」又没填，保存时直接丢掉，不算错 */
export function isBlankRow(row: ModelRow): boolean {
  return (
    !row.id.trim() &&
    !row.name.trim() &&
    !row.contextWindow &&
    !row.maxOutputTokens &&
    row.images === null &&
    !row.efforts.length
  )
}

/** 转成存储形状，空行丢掉。缺 id、id 重复这些问题要先用 findRowProblem 拦下 */
export function modelsFromRows(rows: ModelRow[]): RelayModel[] {
  return rows
    .filter((row) => !isBlankRow(row))
    .map((row) => {
      const id = row.id.trim()
      const name = row.name.trim().replace(/\s+/g, ' ')
      const efforts = cleanEffortLevels(row.efforts)
      return {
        id,
        ...(name && name !== id ? { name } : {}),
        ...(row.contextWindow ? { contextWindow: row.contextWindow } : {}),
        ...(row.maxOutputTokens ? { maxOutputTokens: row.maxOutputTokens } : {}),
        ...(row.images !== null ? { images: row.images } : {}),
        ...(efforts.length ? { efforts } : {})
      }
    })
}

interface RowProblem {
  key: string
  /** 第几行，从 1 开始，给提示文案用 */
  row: number
  kind: 'missing' | 'duplicate'
  id: string
}

/** 第一处有问题的行：填了别的却没填实际请求模型，或实际请求模型和前面某行重复；没有问题返回 null */
export function findRowProblem(rows: ModelRow[]): RowProblem | null {
  const seen = new Set<string>()
  for (const [index, row] of rows.entries()) {
    if (isBlankRow(row)) continue
    const id = row.id.trim()
    if (!id) return { key: row.key, row: index + 1, kind: 'missing', id }
    if (seen.has(id)) return { key: row.key, row: index + 1, kind: 'duplicate', id }
    seen.add(id)
  }
  return null
}

/**
 * 按查到的资料补这一行：只补空着的格，填过的一律不动（与 cc-switch 的 fillCodexCatalogModel 同一规则）。
 * 图片只在还没填（null）时补，资料说只收文字就补成不勾。
 */
export function fillRowFromMeta(row: ModelRow, meta: RelayModelMeta | undefined): ModelRow {
  if (!meta) return row
  const next = { ...row }
  if (!row.contextWindow && meta.contextWindow) next.contextWindow = meta.contextWindow
  if (!row.maxOutputTokens && meta.maxOutputTokens) next.maxOutputTokens = meta.maxOutputTokens
  if (row.images === null && typeof meta.images === 'boolean') next.images = meta.images
  if (!row.efforts.length && meta.efforts?.length) next.efforts = cleanEffortLevels(meta.efforts)
  return next
}

/** 资料来源的叫法：models.dev 是网站名不翻译，Kiro 列表按界面语言 */
function metaSourceLabel(sources: readonly RelayModelMetaSource[]): string {
  return sources.map((s) => (s === 'kiro' ? t('relay.metaSourceKiro') : 'models.dev')).join(' / ')
}

/** 选择器每行右侧的摘要：「1M · 推理 · 图片」，与 cc-switch 的写法一致；查不到为空串 */
export function metaSummary(meta: RelayModelMeta | undefined): string {
  if (!meta) return ''
  const parts: string[] = []
  if (meta.contextWindow) parts.push(formatTokenCount(meta.contextWindow))
  if (meta.reasoning || meta.efforts?.length) parts.push(t('relay.metaReasoning'))
  if (meta.images) parts.push(t('relay.metaImage'))
  return parts.join(' · ')
}

/** 摘要的悬停提示：把简写背后的数值、档位和来源都写出来 */
export function metaDetail(meta: RelayModelMeta | undefined): string {
  if (!meta) return ''
  const parts: string[] = []
  if (meta.contextWindow) parts.push(t('relay.metaContext', { n: meta.contextWindow.toLocaleString('en-US') }))
  if (meta.maxOutputTokens) parts.push(t('relay.metaOutput', { n: meta.maxOutputTokens.toLocaleString('en-US') }))
  if (meta.efforts?.length) parts.push(t('relay.metaEfforts', { levels: meta.efforts.join(', ') }))
  else if (meta.reasoning) parts.push(t('relay.metaReasoningToggle'))
  if (typeof meta.images === 'boolean') parts.push(meta.images ? t('relay.metaImage') : t('relay.metaTextOnly'))
  const source = metaSourceLabel(meta.sources)
  parts.push(
    meta.consensusOf
      ? t('relay.metaSourceConsensus', { source, count: meta.consensusOf })
      : t('relay.metaSource', { source })
  )
  return parts.join(' · ')
}
