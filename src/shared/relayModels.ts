// API反代供应商的模型列表：思考等级的取值、存储前的清洗（含旧版数据的转换）、档位的简写
//
// 主进程（保存、读取、写入客户端）与界面（编辑表单）共用这一份，两边对「一行模型合不合法」的判断才一致。
import type { RelayModel, RelayProtocol } from './types'

/** 全部协议，按固定顺序；没勾选任何协议时默认三种都支持（多数中转站三种都给） */
export const RELAY_PROTOCOLS: readonly RelayProtocol[] = ['anthropic', 'openai', 'responses']

/**
 * 已知的「Anthropic 协议挂在兼容子路径上」的后缀（DeepSeek、Kimi、智谱等），按长度降序，长的先匹配。
 * 这类地址下面没有 /v1/models，要剥掉后缀回到根上去找。
 */
export const KNOWN_COMPAT_SUFFIXES = [
  '/api/claudecode',
  '/api/anthropic',
  '/apps/anthropic',
  '/api/coding',
  '/claudecode',
  '/anthropic',
  '/step_plan',
  '/coding',
  '/claude'
]

/**
 * new-api 系中转站给每个模型标了接口类型（supported_endpoint_types，主类型排第一位）。
 * 主类型是图片、视频、向量、重排的模型选进编程客户端只会每条消息都失败，取列表时滤掉；
 * 没有这个字段或形状不对的一律保留。
 */
export const NON_CHAT_ENDPOINT_TYPES = ['image-generation', 'openai-video', 'embeddings', 'jina-rerank']

/** A client-facing label only. Never use it for routing or saved model IDs. */
export function relayDisplayName(id: string, name?: string): string {
  const text = name?.trim() || id.trim()
  if (/^kml(?:[-\s]|$)/i.test(text)) return text
  return /\s/.test(text) ? `kml ${text}` : `kml-${text}`
}

/**
 * 思考等级，由浅到深。取 Codex 的那套叫法（其他客户端认的是它的一段连续子集），
 * 各客户端写入时再按自己认的档位过滤（见 proxyClients 的 clientEfforts）。
 */
export const RELAY_EFFORT_LEVELS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const

/** 上下文窗口的上限：再大就是填错了（多打了几个 0），存进去只会让客户端算错压缩时机 */
export const RELAY_CONTEXT_WINDOW_MAX = 100_000_000

/** 显示名的长度上限：客户端菜单里放不下更长的，写进配置文件也没必要 */
export const RELAY_MODEL_NAME_MAX = 80

/**
 * 中转站的 GPT 多来自 ChatGPT 订阅，窗口只有 272K（官方 API 才有更大的窗口）。
 * 窗口写大了客户端不压缩，直到上游拒收、这一轮失败；写小只是提前压缩。
 * 所以只能借原厂资料的窗口时按它封顶，用户手填的不经过这里，但界面上会提醒（见 isGptModelId）。
 * 数值与 cc-switch 的 GPT_CONTEXT_WINDOW_CAP 一致。
 */
export const GPT_CONTEXT_WINDOW_CAP = 272_000

/**
 * 查模型资料用的归一 id，规则照 cc-switch 的 normalizeModelsDevModelId：
 * 去掉最后一个斜杠前的厂商前缀（anthropic/…）、冒号后的变体（:free、:thinking），
 * @ 换成短横（Vertex 的写法），转小写，去掉 Claude Code 的 [1m] 后缀。
 * 不做点号与短横互换、不去日期：models.dev 里各家同名条目会用 canonical_model_id 指回原厂，靠它对上。
 */
export function normalizeModelId(modelId: string): string {
  const afterSlash = modelId.slice(modelId.lastIndexOf('/') + 1)
  const beforeColon = afterSlash.split(':')[0] ?? ''
  let normalized = beforeColon.trim().replace(/@/g, '-').toLowerCase()
  if (normalized.endsWith('[1m]')) normalized = normalized.slice(0, -4).trim()
  return normalized
}

/** 是不是 OpenAI 的 GPT 模型（gpt-5.6-sol、openai/gpt-5.5、openai-gpt-6-1-sol） */
export function isGptModelId(modelId: string): boolean {
  return /(?:^|[^a-z0-9])gpt-/.test(normalizeModelId(modelId))
}

/**
 * 上下文窗口的简写：整除 1024 的按 1024 进位，其余按 1000，最多三位有效数字。
 * 1000000 → 1M、1048576 → 1M、262144 → 256K、200000 → 200K。与 cc-switch 的 formatContextWindow 一致。
 */
export function formatTokenCount(tokens: number): string {
  const base = tokens % 1024 === 0 ? 1024 : 1000
  if (tokens >= base * base) return `${Number((tokens / (base * base)).toPrecision(3))}M`
  if (tokens >= base) return `${Number((tokens / base).toPrecision(3))}K`
  return String(tokens)
}

/** 控制字符：换行会把写进 TOML / YAML 的值截断或拆行，一律去掉 */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(CONTROL_CHARS, '').trim() : ''
}

/** token 数（上下文窗口、输出上限）：只收不超过上限的正整数 */
function tokenLimit(value: unknown): number | undefined {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 && n <= RELAY_CONTEXT_WINDOW_MAX ? n : undefined
}

/** 思考等级：只留认识的、去重，并按由浅到深排（客户端的档位菜单按数组顺序排） */
export function cleanEffortLevels(value: unknown): string[] {
  const picked = Array.isArray(value) ? value : []
  return RELAY_EFFORT_LEVELS.filter((level) => picked.includes(level))
}

/**
 * 清洗模型列表，保持填写顺序（第一个是没设默认模型时的默认）。
 *  - 旧版本存的是纯 id 字符串，原样转成 { id }；
 *  - id 为空的行丢掉，id 重复的只留第一行；
 *  - 显示名与 id 相同就不存（写入时本来就回落到 id），上下文窗口与输出上限只收正整数。
 */
export function cleanRelayModels(value: unknown): RelayModel[] {
  const out: RelayModel[] = []
  const seen = new Set<string>()
  for (const item of Array.isArray(value) ? value : []) {
    const raw = (typeof item === 'string' ? { id: item } : item) as Partial<RelayModel> | null
    if (!raw || typeof raw !== 'object') continue
    const id = cleanText(raw.id)
    if (!id || seen.has(id)) continue
    seen.add(id)
    const name = cleanText(raw.name).replace(/\s+/g, ' ').slice(0, RELAY_MODEL_NAME_MAX)
    const contextWindow = tokenLimit(raw.contextWindow)
    const maxOutputTokens = tokenLimit(raw.maxOutputTokens)
    const efforts = cleanEffortLevels(raw.efforts)
    out.push({
      id,
      ...(name && name !== id ? { name } : {}),
      ...(contextWindow ? { contextWindow } : {}),
      ...(maxOutputTokens ? { maxOutputTokens } : {}),
      // 只存明确的是 / 否；没填（undefined）写入时按支持图片处理
      ...(typeof raw.images === 'boolean' ? { images: raw.images } : {}),
      ...(efforts.length ? { efforts } : {})
    })
  }
  return out
}

/**
 * 档位的简写，给表格单元格这种窄地方用：连续三档及以上缩成「首 → 尾」，
 * 中间断开的分段写（none、low → max 表示跳过了 minimal），不会让人误以为选了没选的档。
 * 做法与 cc-switch 的 formatReasoningLevelsLabel 一致。
 */
export function formatEffortLevels(levels: readonly string[]): string {
  const canonical = RELAY_EFFORT_LEVELS as readonly string[]
  const positions = levels.map((level) => canonical.indexOf(level))
  const ordered = positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1]))
  if (!ordered) return levels.join(', ')
  const parts: string[] = []
  let start = 0
  for (let i = 1; i <= levels.length; i++) {
    if (i < levels.length && positions[i] === positions[i - 1] + 1) continue
    const run = levels.slice(start, i)
    if (run.length >= 3) parts.push(`${run[0]} → ${run[run.length - 1]}`)
    else parts.push(...run)
    start = i
  }
  return parts.join(', ')
}
