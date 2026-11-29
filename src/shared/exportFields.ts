// 账号导出（卡密 / TXT / CSV / 剪贴板）的字段选择：每种格式各记一份「字段顺序 + 是否勾选」
//
// 四种格式都是「每个账号一行、字段按顺序用分隔符拼起来」，差别只在分隔符与有没有表头，
// 所以共用同一套字段定义；用户在导出弹窗里勾选、拖动排序，结果按格式分别记在设置里。
import type { AccountExportFormat } from './types'

export type ExportFieldKey =
  | 'email'
  | 'password'
  | 'accessToken'
  | 'refreshToken'
  | 'provider'
  | 'nickname'
  | 'region'
  | 'subscription'
  | 'usedCredits'
  | 'totalCredits'
  | 'status'

export interface ExportFieldOption {
  key: ExportFieldKey
  /** 界面上的名字，也是 CSV 表头（能被导入解析认出的要和 HEADER_ALIASES 对得上） */
  label: string
  /** 导出后能被本应用的导入解析读回；只做展示的字段（订阅、积分、状态）不能 */
  importable: boolean
  /** 字段块上的补充说明 */
  note?: string
}

export const EXPORT_FIELDS: readonly ExportFieldOption[] = [
  { key: 'email', label: '邮箱', importable: true },
  { key: 'password', label: '密码', importable: true },
  {
    key: 'refreshToken',
    label: 'RefreshToken',
    importable: true,
    // IdC / Enterprise 账号刷新必须带 ClientId 与 ClientSecret，社交账号没有；跟着 RefreshToken 走，不单独勾
    note: '有 ID / Secret 的账号自动跟在后面'
  },
  { key: 'provider', label: '登录方式', importable: true },
  { key: 'accessToken', label: 'AccessToken', importable: false },
  { key: 'nickname', label: '昵称', importable: true },
  { key: 'region', label: '区域', importable: true },
  { key: 'subscription', label: '订阅', importable: false },
  { key: 'usedCredits', label: '已用积分', importable: false },
  { key: 'totalCredits', label: '总积分', importable: false },
  { key: 'status', label: '状态', importable: false }
]

export const EXPORT_FIELD_META: Record<ExportFieldKey, ExportFieldOption> = Object.fromEntries(
  EXPORT_FIELDS.map((f) => [f.key, f])
) as Record<ExportFieldKey, ExportFieldOption>

/** 一种格式的字段配置：按导出顺序排列，on 为是否输出 */
export interface ExportFieldSelection {
  key: ExportFieldKey
  on: boolean
}

/** 支持按字段勾选与排序的格式 */
export type FieldExportFormat = Extract<AccountExportFormat, 'kami' | 'txt' | 'csv' | 'clipboard'>

export const FIELD_EXPORT_FORMATS: readonly FieldExportFormat[] = ['kami', 'txt', 'csv', 'clipboard']

export function isFieldExportFormat(format: AccountExportFormat): format is FieldExportFormat {
  return (FIELD_EXPORT_FORMATS as readonly string[]).includes(format)
}

/**
 * 默认勾选的凭证字段及顺序，四种格式相同：
 * 邮箱----密码----RefreshToken----登录方式（有 ID / Secret 的账号自动跟在 RefreshToken 后面），
 * 与经典卡密的字段顺序一致。
 * 其余字段排在后面、默认不勾。界面上这两组之间有一条分割线。
 */
export const DEFAULT_EXPORT_FIELD_KEYS: readonly ExportFieldKey[] = [
  'email',
  'password',
  'refreshToken',
  'provider'
]

export function defaultExportFields(_format: FieldExportFormat): ExportFieldSelection[] {
  const on = DEFAULT_EXPORT_FIELD_KEYS
  const rest = EXPORT_FIELDS.map((f) => f.key).filter((key) => !on.includes(key))
  return [...on.map((key) => ({ key, on: true })), ...rest.map((key) => ({ key, on: false }))]
}

/**
 * 把设置里读出来的配置归一：丢掉不认识的字段、补上缺的（排在末尾、不勾），
 * 去重后保证每个字段恰好出现一次。读不到就用默认值。
 */
export function normalizeExportFields(
  format: FieldExportFormat,
  raw: unknown
): ExportFieldSelection[] {
  if (!Array.isArray(raw)) return defaultExportFields(format)
  const seen = new Set<ExportFieldKey>()
  const out: ExportFieldSelection[] = []
  for (const item of raw) {
    const key = (item as { key?: unknown })?.key
    if (typeof key !== 'string' || !(key in EXPORT_FIELD_META) || seen.has(key as ExportFieldKey)) continue
    seen.add(key as ExportFieldKey)
    out.push({ key: key as ExportFieldKey, on: !!(item as { on?: unknown }).on })
  }
  for (const f of EXPORT_FIELDS) if (!seen.has(f.key)) out.push({ key: f.key, on: false })
  return out
}

/** 各格式的分隔符 */
export const EXPORT_FIELD_SEPARATOR: Record<FieldExportFormat, string> = {
  kami: '----',
  txt: ',',
  csv: ',',
  clipboard: ','
}
