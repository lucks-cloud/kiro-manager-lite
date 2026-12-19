// 导入 / 导出格式转换
import { t } from '@/i18n'
import { DEFAULT_REGION } from '@shared/regions'
import { groupIdsOf } from '@shared/itemGroups'
import {
  EXPORT_FIELD_SEPARATOR,
  defaultExportFields,
  isFieldExportFormat,
  type ExportFieldKey,
  type ExportFieldSelection,
  type FieldExportFormat
} from '@shared/exportFields'
import type {
  Account,
  AccountExportData,
  AccountExportFormat,
  AccountGroup,
  AccountImportItem,
  ExportBundle,
  IdpType,
  KeyEntry
} from '@shared/types'

/** 与 AccountExportFormat 同一套取值，导出格式需要持久化所以类型定义放在 shared */
export type ExportFormat = AccountExportFormat

const VALID_IDPS: IdpType[] = ['BuilderId', 'Github', 'Google', 'Enterprise']

/** 把外部写法归一成内部 IdP 枚举，认不出来的按 BuilderId 处理 */
export function normalizeIdp(value?: string): IdpType {
  if (!value) return 'BuilderId'
  const lower = value.trim().toLowerCase()
  const hit = VALID_IDPS.find((v) => v.toLowerCase() === lower)
  if (hit) return hit
  // 别名：标准名已在上面命中，这里只处理简写
  if (lower === 'gh') return 'Github'
  if (lower === 'gmail') return 'Google'
  return 'BuilderId'
}

/** 社交登录（GitHub / Google）只有 refreshToken，IdC 才需要 clientId/secret */
export function isSocialIdp(idp: IdpType): boolean {
  return idp === 'Github' || idp === 'Google'
}

/** 卡密行分隔符自动识别：----、Tab、连续空格、逗号 */
function splitCredentialLine(line: string): string[] {
  if (line.includes('----')) return line.split('----')
  if (line.includes('\t')) return line.split('\t')
  if (/\s{2,}/.test(line)) return line.split(/\s{2,}/)
  return line.split(',')
}

/** 登录方式的已知写法（含简写），识别卡密行里哪一段是登录方式 */
function isIdpName(value: string): boolean {
  const lower = value.toLowerCase()
  return VALID_IDPS.some((v) => v.toLowerCase() === lower) || lower === 'gh' || lower === 'gmail'
}

/**
 * 解析一行卡密 / TXT。
 *
 * 导出字段可以任意勾选、排序，所以不按固定位置读，先按特征认出能认的段：
 * 邮箱含 @；登录方式是已知名字；AWS SSO OIDC 的 accessToken 以 aoa 开头、refreshToken 以 aor 开头；
 * clientSecret 是 JWT（eyJ 开头）；紧挨在 clientSecret 前面、认不出的那段是 clientId
 * （导出时 ID / Secret 总是成对跟在 RefreshToken 后面）。认不出的段再按经典顺序
 * 邮箱----密码----RefreshToken----ClientId----ClientSecret----登录方式 填进还空着的位置。
 */
function parseKamiLine(line: string): AccountImportItem {
  const parts = splitCredentialLine(line).map((p) => p.trim())
  const slots: Partial<Record<'email' | 'password' | 'refreshToken' | 'clientId' | 'clientSecret' | 'provider', string>> = {}
  type Kind = keyof typeof slots | 'accessToken'
  /** 认出这一段是什么并记下；认不出返回 null */
  const classify = (part: string): Kind | null => {
    if (!part) return null
    let kind: keyof typeof slots | null = null
    if (!slots.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) kind = 'email'
    else if (!slots.provider && isIdpName(part)) kind = 'provider'
    // accessToken 短期有效，导入时不需要
    else if (/^aoa[A-Za-z0-9_-]{20,}$/.test(part)) return 'accessToken'
    else if (!slots.refreshToken && /^aor[A-Za-z0-9_-]{20,}$/.test(part)) kind = 'refreshToken'
    else if (!slots.clientSecret && /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(part)) kind = 'clientSecret'
    if (kind) slots[kind] = part
    return kind
  }
  const kinds = parts.map(classify)
  const secretAt = kinds.indexOf('clientSecret')
  if (secretAt > 0 && kinds[secretAt - 1] === null && parts[secretAt - 1]) {
    slots.clientId = parts[secretAt - 1]
    kinds[secretAt - 1] = 'clientId'
  }
  const rest = parts.filter((_, i) => kinds[i] === null)
  // 经典顺序兜底：认不出的段依次填进还空着的位置（跳过 accessToken 这类导入用不到的）
  const order: (keyof typeof slots)[] = ['email', 'password', 'refreshToken', 'clientId', 'clientSecret', 'provider']
  for (const key of order) {
    if (slots[key] !== undefined) continue
    const value = rest.shift()
    if (value === undefined) break
    if (value) slots[key] = value
  }

  const clientId = slots.clientId || undefined
  const clientSecret = slots.clientSecret || undefined
  return {
    email: slots.email || undefined,
    password: slots.password && slots.password !== 'no_password' ? slots.password : undefined,
    refreshToken: slots.refreshToken || '',
    clientId,
    clientSecret,
    // 没有登录方式时按有无 clientId/secret 推断：social（GitHub/Google）只有 refreshToken，IdC 才带这两个
    provider: slots.provider || (!clientId && !clientSecret ? 'Google' : 'BuilderId')
  }
}

function parseKamiLines(text: string): AccountImportItem[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map(parseKamiLine)
    .filter((item) => !!item.refreshToken)
}

function parseCsvRow(row: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < row.length; i++) {
    const ch = row[i]
    if (quoted) {
      if (ch === '"') {
        if (row[i + 1] === '"') {
          cur += '"'
          i++
        } else quoted = false
      } else cur += ch
    } else if (ch === '"') {
      quoted = true
    } else if (ch === ',') {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((c) => c.trim())
}

const HEADER_ALIASES: Record<string, keyof AccountImportItem> = {
  邮箱: 'email', // i18n-ignore：导入时识别中文 CSV 表头（本应用导出的 CSV 表头就是中文）
  email: 'email',
  昵称: 'nickname', // i18n-ignore：导入时识别中文 CSV 表头
  nickname: 'nickname',
  登录方式: 'provider', // i18n-ignore：导入时识别中文 CSV 表头
  idp: 'provider',
  provider: 'provider',
  密码: 'password', // i18n-ignore：导入时识别中文 CSV 表头
  password: 'password',
  refreshtoken: 'refreshToken',
  'refresh token': 'refreshToken',
  clientid: 'clientId',
  clientsecret: 'clientSecret',
  profilearn: 'profileArn',
  profile_arn: 'profileArn',
  region: 'region',
  区域: 'region', // i18n-ignore：导入时识别中文 CSV 表头
  token: 'refreshToken'
}

function parseCsv(text: string): AccountImportItem[] {
  const lines = text
    .replace(/^\ufeff/, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return []

  const first = parseCsvRow(lines[0]).map((h) => h.toLowerCase())
  const mapped = first.map((h) => HEADER_ALIASES[h])
  const hasHeader = mapped.filter(Boolean).length >= 2

  if (!hasHeader) return parseKamiLines(text)

  return lines
    .slice(1)
    .map((line) => {
      const cells = parseCsvRow(line)
      const item: AccountImportItem = { refreshToken: '' }
      mapped.forEach((key, i) => {
        if (!key) return
        const value = cells[i]
        if (value) (item as unknown as Record<string, string>)[key] = value
      })
      return item
    })
    .filter((item) => !!item.refreshToken)
}

export interface ParsedImport {
  items: AccountImportItem[]
  /** 完整导出文件（含用量、订阅等），可直接恢复 */
  fullData?: AccountExportData
}

/** 取第一个非空字段，用于兼容各家导出的不同命名 */
function pick(entry: Record<string, unknown>, ...names: string[]): string | undefined {
  for (const name of names) {
    const value = entry[name]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number') return String(value)
  }
  return undefined
}

/**
 * 解析一条精简 JSON 记录。
 *
 * 各家导出的字段命名差别很大：camelCase、snake_case、把登录方式写成 login_provider，
 * 还可能把原始 token 文件整块塞在 kiro_auth_token_raw 里。登录方式认不出来会被当成
 * BuilderId，进而按 IdC 要求 clientId/secret——社交账号本来就没有这两个值，
 * 于是整批导入全部「校验失败」。所以这里把已知别名一次性覆盖掉。
 */
function parseJsonEntry(raw: Record<string, unknown>): AccountImportItem {
  // 有些导出把完整的 kiro-auth-token.json 原样嵌在里面，那份里的字段最权威
  const nested = (raw.kiro_auth_token_raw ?? raw.kiroAuthTokenRaw ?? {}) as Record<string, unknown>
  const entry = { ...nested, ...raw }

  const provider = pick(
    entry,
    'provider',
    'idp',
    'login_provider',
    'loginProvider',
    'login_option',
    'loginOption'
  )
  const authMethod = pick(entry, 'authMethod', 'auth_method')

  return {
    email: pick(entry, 'email', 'login_hint', 'loginHint'),
    password: pick(entry, 'password'),
    refreshToken: pick(entry, 'refreshToken', 'refresh_token') || '',
    clientId: pick(entry, 'clientId', 'client_id'),
    clientSecret: pick(entry, 'clientSecret', 'client_secret'),
    profileArn: pick(entry, 'profileArn', 'profile_arn'),
    region: pick(entry, 'region', 'authRegion', 'auth_region'),
    /*
     * provider 缺失时按 authMethod 兜底：social 说明是社交登录，
     * 具体是 GitHub 还是 Google 无从判断，取 Google 只为让它走 social 分支
     * （两者刷新都只用 refreshToken，走同一个 Kiro auth service）。
     */
    provider: provider || (authMethod?.toLowerCase() === 'social' ? 'Google' : undefined),
    nickname: pick(entry, 'nickname')
  }
}

/** 统一解析导入内容：完整 JSON / 精简 JSON 数组 / 卡密 / CSV / TXT */
export function parseImportContent(raw: string): ParsedImport {
  const text = raw.trim()
  if (!text) return { items: [] }

  try {
    const parsed = JSON.parse(text)

    // 完整导出文件
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.accounts)) {
      return { items: [], fullData: parsed as AccountExportData }
    }

    // 精简 JSON 数组 / 单对象
    const list = Array.isArray(parsed) ? parsed : [parsed]
    // 保留缺字段的行，让进度列表能按原序号逐条显示错误。
    const items = list.map((entry) =>
      entry && typeof entry === 'object' ? parseJsonEntry(entry) : { refreshToken: '' }
    )
    return { items }
  } catch {
    // 非 JSON：CSV / 卡密 / TXT
    return { items: text.includes(',') && !text.includes('----') ? parseCsv(text) : parseKamiLines(text) }
  }
}

// ============ 导出 ============

/**
 * 把导入条目导出成精简 JSON（字段与账号管理的 OIDC 导出一致）。
 *
 * 用于「导出失败账号」：失败条目从未校验通过，没有 accessToken，这里保持与
 * buildExportContent 的 'oidc' 分支相同的字段顺序（accessToken 置空串），
 * 额外带上 region，方便再次按文件导入时还原区域。导出结果可直接粘回批量导入框。
 *
 * @param items 导入条目
 * @returns 精简 JSON 文本
 */
export function buildImportItemsJson(items: AccountImportItem[]): string {
  return JSON.stringify(
    items.map((it) => {
      const out: Record<string, string> = {
        email: it.email || '',
        accessToken: '',
        refreshToken: it.refreshToken || '',
        provider: it.provider || 'BuilderId'
      }
      if (it.clientId) out.clientId = it.clientId
      if (it.clientSecret) out.clientSecret = it.clientSecret
      if (it.region) out.region = it.region
      if (it.profileArn) out.profileArn = it.profileArn
      return out
    }),
    null,
    2
  )
}

/** 失败账号导出文件名：kiro-failed-时间戳-N个.json */
export function failedItemsFilename(count: number): string {
  return t('accountIo.failedFilename', { stamp: exportStamp(), count })
}

interface ExportOptions {
  /** JSON 是否带 Token 等凭证；精简 JSON 固定带，按字段导出的格式由字段决定 */
  includeCredentials: boolean
  appVersion: string
  groups?: AccountGroup[]
  /** 卡密 / TXT / CSV / 剪贴板的字段顺序与勾选；不传用该格式的默认值 */
  fields?: ExportFieldSelection[]
}

/** 单个字段在一个账号上的取值 */
function exportFieldValue(account: Account, key: ExportFieldKey): string {
  switch (key) {
    case 'email':
      return account.email
    case 'password':
      return account.password || 'no_password'
    case 'accessToken':
      return account.credentials.accessToken || ''
    case 'refreshToken':
      return account.credentials.refreshToken || ''
    case 'provider':
      return account.idp || 'BuilderId'
    case 'nickname':
      return account.nickname || ''
    case 'region':
      return account.credentials.region || DEFAULT_REGION
    case 'subscription':
      return account.subscription.title || account.subscription.type
    case 'usedCredits':
      return String(account.usage.current ?? '')
    case 'totalCredits':
      return String(account.usage.limit ?? '')
    case 'status':
      return account.status
  }
}

/**
 * 一个账号在一个字段上输出的单元格（可能不止一个）：
 * RefreshToken 后面自动跟 ClientId 与 ClientSecret——IdC / Enterprise 账号刷新必须带它们，
 * 社交账号没有就不带。CSV 列数要固定，表头里有这两列，缺的填空。
 */
function exportFieldCells(account: Account, key: ExportFieldKey, fixedColumns: boolean): string[] {
  const value = exportFieldValue(account, key)
  if (key !== 'refreshToken') return [value]
  const { clientId, clientSecret } = account.credentials
  if (fixedColumns || clientId || clientSecret) return [value, clientId || '', clientSecret || '']
  return [value]
}

/**
 * CSV 表头固定用简体中文，不随界面语言变：导入时 HEADER_ALIASES 靠这些中文表头认列，
 * 换成界面语言的字段名后，其他语言下导出的 CSV 就导不回来了。取值与 EXPORT_FIELD_META 的中文 label 一致。
 */
const CSV_HEADER_LABELS: Record<ExportFieldKey, string> = {
  email: '邮箱', // i18n-ignore：CSV 表头，导入时按中文表头认列
  password: '密码', // i18n-ignore：CSV 表头，导入时按中文表头认列
  refreshToken: 'RefreshToken',
  provider: '登录方式', // i18n-ignore：CSV 表头，导入时按中文表头认列
  accessToken: 'AccessToken',
  nickname: '昵称', // i18n-ignore：CSV 表头，导入时按中文表头认列
  region: '区域', // i18n-ignore：CSV 表头，导入时按中文表头认列
  subscription: '订阅', // i18n-ignore：CSV 表头，与旧版导出的文件格式保持一致
  usedCredits: '已用积分', // i18n-ignore：CSV 表头，与旧版导出的文件格式保持一致
  totalCredits: '总积分', // i18n-ignore：CSV 表头，与旧版导出的文件格式保持一致
  status: '状态' // i18n-ignore：CSV 表头，与旧版导出的文件格式保持一致
}

/** CSV 表头：RefreshToken 后面跟 clientId、clientSecret 两列（能被导入解析认出） */
function exportFieldHeaders(key: ExportFieldKey): string[] {
  const label = CSV_HEADER_LABELS[key]
  return key === 'refreshToken' ? [label, 'clientId', 'clientSecret'] : [label]
}

/**
 * 按字段勾选与顺序拼每个账号一行。
 * CSV 带表头、每个单元格加引号（内容里的引号写成两个），并加 BOM 让 Excel 认出 UTF-8；
 * 其余三种只是用各自的分隔符把字段连起来。
 */
function buildFieldLines(
  format: FieldExportFormat,
  accounts: Account[],
  fields: ExportFieldSelection[]
): string {
  const keys = fields.filter((f) => f.on).map((f) => f.key)
  const sep = EXPORT_FIELD_SEPARATOR[format]
  if (format === 'csv') {
    const quote = (cell: string): string => `"${cell.replace(/"/g, '""')}"`
    const header = keys.flatMap(exportFieldHeaders).map(quote).join(sep)
    const rows = accounts.map((a) =>
      keys.flatMap((key) => exportFieldCells(a, key, true)).map(quote).join(sep)
    )
    return '\ufeff' + [header, ...rows].join('\n')
  }
  return accounts
    .map((a) => keys.flatMap((key) => exportFieldCells(a, key, false)).join(sep))
    .join('\n')
}

export function buildExportContent(
  format: ExportFormat,
  accounts: Account[],
  options: ExportOptions
): string {
  const { includeCredentials, appVersion, groups } = options
  if (isFieldExportFormat(format)) {
    return buildFieldLines(format, accounts, options.fields ?? defaultExportFields(format))
  }

  switch (format) {
    case 'json': {
      // 只带上这批账号真正用到的分组，避免把无关分组塞进别人的备份
      const referenced = new Set(accounts.flatMap((a) => groupIdsOf(a)))
      const usedGroups = (groups ?? []).filter((g) => referenced.has(g.id))
      const data: AccountExportData = {
        app: 'kiro-account-lite',
        version: appVersion,
        exportedAt: Date.now(),
        accounts: accounts.map(({ isActive: _isActive, ...rest }) =>
          includeCredentials
            ? rest
            : { ...rest, password: undefined, credentials: { ...rest.credentials, accessToken: '', refreshToken: '' } }
        ),
        ...(usedGroups.length ? { groups: usedGroups } : {})
      }
      return JSON.stringify(data, null, 2)
    }

    case 'oidc':
      // 精简 JSON，可直接粘回批量导入框；也是各家 Kiro 账号管理器都认的字段组合
      return JSON.stringify(
        accounts.map((a) => {
          const provider = a.idp || 'BuilderId'
          const item: Record<string, string> = {
            email: a.email,
            // accessToken 放在 refreshToken 前面：部分管理器只读第一个 token 字段，
            // 带上它能让对方直接拿到可用的短期凭证，不必先做一次刷新
            accessToken: a.credentials.accessToken || '',
            refreshToken: a.credentials.refreshToken || '',
            provider,
            // 老账号可能没存 authMethod，按登录方式推断：GitHub / Google 是 social，其余是 IdC
            authMethod: a.credentials.authMethod || (isSocialIdp(provider) ? 'social' : 'IdC')
          }
          if (a.credentials.clientId) item.clientId = a.credentials.clientId
          if (a.credentials.clientSecret) item.clientSecret = a.credentials.clientSecret
          // 只导出实测生效过的 ARN；没存过就不带，不替对方猜（Enterprise 猜错会被判 Invalid token）
          const profileArn = a.profileArn || a.credentials.profileArn
          if (profileArn) item.profileArn = profileArn
          return item
        }),
        null,
        2
      )

  }
}

const EXPORT_EXTENSION: Record<ExportFormat, string> = {
  json: 'json',
  oidc: 'json',
  kami: 'txt',
  csv: 'csv',
  txt: 'txt',
  clipboard: 'txt'
}

/** 本地时间的紧凑时间戳：20260726-201330，精确到秒避免同一天多次导出重名 */
export function exportStamp(date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  const ymd = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
  const hms = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `${ymd}-${hms}`
}

/** 账号名转文件名片段：只留字母数字与 . _ -，其余折成单个短横 */
export function safeNamePart(value: string): string {
  const cleaned = value
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned.slice(0, 40)
}

/**
 * 导出文件名。
 * 单个账号带上账号名便于辨认，多个账号用统一前缀，末尾一律带时间戳。
 */
export function exportFilename(format: ExportFormat, accounts: Account[]): string {
  const ext = EXPORT_EXTENSION[format]
  if (accounts.length === 1) {
    const account = accounts[0]
    const name = safeNamePart(account.nickname || account.email.split('@')[0])
    if (name) return `kiro-account-${name}-${exportStamp()}.${ext}`
  }
  return `kiro-accounts-${exportStamp()}.${ext}`
}

// ============ API Key 导出 ============

/**
 * API Key 导出格式。
 * keyRegion 带区域，回导时能还原每个 Key 归属的区域；key 只给裸密钥，便于粘到别处使用。
 */
export type ApiKeyExportFormat = 'keyRegion' | 'key'

/** 分隔符沿用卡密格式的 ----，导入侧已能识别 */
export function buildApiKeyExportContent(
  format: ApiKeyExportFormat,
  keys: Pick<KeyEntry, 'key' | 'region'>[]
): string {
  const lines = keys.map((entry) =>
    format === 'keyRegion' ? `${entry.key}----${entry.region || DEFAULT_REGION}` : entry.key
  )
  return lines.join('\n') + '\n'
}

export function apiKeyExportFilename(): string {
  return `kiro-api-keys-${exportStamp()}.txt`
}

// ============ 分割导出（打包成 zip） ============

/** 压缩包文件名：与多账号导出同一套命名，只是换成 .zip */
export function bundleFilename(accounts: Account[]): string {
  if (accounts.length === 1) {
    const name = safeNamePart(accounts[0].nickname || accounts[0].email.split('@')[0])
    if (name) return `kiro-account-${name}-${exportStamp()}.zip`
  }
  return `kiro-accounts-${exportStamp()}.zip`
}

/**
 * 逐个分割导出：每个账号一个独立文件，外加一个整批的 all 文件，打成一个压缩包。
 *
 * 全部文件都用**当前选中的格式**，不混格式：选 JSON 得到 N 个 .json + all.json，
 * 选 TXT 得到 N 个 .txt + all.txt，以此类推。
 *
 * 单账号文件沿用 exportFilename 的命名，和「只选一个账号导出」时拿到的文件名完全一致，
 * 这样从包里取出单个文件也能直接回导。
 * 同名冲突（两个账号昵称相同）会自动补 -2、-3 后缀，否则 zip 里会出现重复条目。
 */
export function buildSplitBundle(
  format: ExportFormat,
  accounts: Account[],
  options: Partial<ExportOptions> = {}
): ExportBundle {
  const { includeCredentials = true, appVersion = '1.0.0', groups, fields } = options
  const build = (list: Account[]): string =>
    buildExportContent(format, list, { includeCredentials, appVersion, groups, fields })

  const used = new Set<string>()
  const uniqueName = (name: string): string => {
    if (!used.has(name)) {
      used.add(name)
      return name
    }
    const dot = name.lastIndexOf('.')
    const base = dot > 0 ? name.slice(0, dot) : name
    const ext = dot > 0 ? name.slice(dot) : ''
    for (let i = 2; ; i++) {
      const candidate = `${base}-${i}${ext}`
      if (!used.has(candidate)) {
        used.add(candidate)
        return candidate
      }
    }
  }

  const files = accounts.map((account) => ({
    name: uniqueName(exportFilename(format, [account])),
    content: build([account])
  }))

  // 整批汇总一份，便于一次性回导或肉眼核对；扩展名跟随所选格式
  files.push({ name: uniqueName(`all.${EXPORT_EXTENSION[format]}`), content: build(accounts) })

  return { files }
}
