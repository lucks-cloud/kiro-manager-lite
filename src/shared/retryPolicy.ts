// 网关和设置页共用重试状态。成功响应可能已开始流式传输，不能重放。
import { t } from './i18n'
import sourceText from './locales/zh-CN/shared'

interface RetryStatusOption {
  status: number
  /** 简短标题，如「请求过于频繁」 */
  label: string
  /** 一句话说明成因 */
  desc: string
  /** 重试是否通常有效，用于界面上给出建议标记 */
  recommended: boolean
}

// 数组顺序与界面一致，布尔值标记是否推荐重试。
const statusOptions = [
  [429, true],
  [500, true],
  [502, true],
  [503, true],
  [504, true],
  [408, true],
  [402, false],
  [403, false],
  [409, false]
] as const

export const RETRYABLE_STATUS_OPTIONS: RetryStatusOption[] = statusOptions.map(([status, recommended]) => ({
  status,
  get label() { return t(`shared.retry${status}Label`) },
  get desc() { return t(`shared.retry${status}Desc`) },
  recommended
}))

// 主进程日志使用固定的简体中文标签，界面按语言取值。
const logLabels = new Map<number, string>(
  statusOptions.map(([status]) => [status, sourceText[`retry${status}Label`]])
)

/** 本周期额度已用尽，重试只是白等 */
export const QUOTA_EXHAUSTED_REASONS = new Set([
  'HOURLY_REQUEST_COUNT',
  'DAILY_REQUEST_COUNT',
  'WEEKLY_REQUEST_COUNT',
  'MONTHLY_REQUEST_COUNT',
  'USAGE_LIMIT_REACHED',
  'OVERAGE_REQUEST_LIMIT_EXCEEDED',
  'CONVERSATION_LIMIT_EXCEEDED',
  // Kiro 1.x /v1/responses 的 error.code（credit_balance_exhausted）与 error.type（insufficient_quota），
  // 由网关去掉 kiro: 前缀后转大写得到；kiro-agent（1.2.56、1.6.8）把两者都映射成 402
  'CREDIT_BALANCE_EXHAUSTED',
  'INSUFFICIENT_QUOTA'
])

/** 只接受可配置的数字状态码，按输入顺序去重。 */
export function normalizeRetryStatuses(list: unknown): number[] {
  if (!Array.isArray(list)) return []
  return [...new Set(list.filter((n): n is number => typeof n === 'number' && logLabels.has(n)))]
}

export function retryStatusLabel(status: number): string {
  const label = logLabels.get(status)
  return label === undefined ? String(status) : `${status} ${label}`
}
