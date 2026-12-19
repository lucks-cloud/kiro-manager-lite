// 网关自动重试的候选状态码及说明：主进程判定与设置界面文案共用同一份定义
//
// 只列错误状态码。2xx 不在候选里不是遗漏——响应一旦是 2xx 就会开始流式输出，
// 内容已经写给 Kiro IDE，无法撤回重放。
//
// reason 取值来自 kiro-agent 内部枚举（解包 extension.js 得到），
// 用于在 402 / 429 里区分「等一会能恢复」和「本周期额度已用尽」。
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

/**
 * 界面上可勾选的状态码，顺序即展示顺序。
 * label / desc 写成 getter：每次读取都取当前语言的文案。
 */
export const RETRYABLE_STATUS_OPTIONS: RetryStatusOption[] = [
  {
    status: 429,
    get label() { return t('shared.retry429Label') },
    get desc() { return t('shared.retry429Desc') },
    recommended: true
  },
  {
    status: 500,
    get label() { return t('shared.retry500Label') },
    get desc() { return t('shared.retry500Desc') },
    recommended: true
  },
  {
    status: 502,
    get label() { return t('shared.retry502Label') },
    get desc() { return t('shared.retry502Desc') },
    recommended: true
  },
  {
    status: 503,
    get label() { return t('shared.retry503Label') },
    get desc() { return t('shared.retry503Desc') },
    recommended: true
  },
  {
    status: 504,
    get label() { return t('shared.retry504Label') },
    get desc() { return t('shared.retry504Desc') },
    recommended: true
  },
  {
    status: 408,
    get label() { return t('shared.retry408Label') },
    get desc() { return t('shared.retry408Desc') },
    recommended: true
  },
  {
    status: 402,
    get label() { return t('shared.retry402Label') },
    get desc() { return t('shared.retry402Desc') },
    recommended: false
  },
  {
    status: 403,
    get label() { return t('shared.retry403Label') },
    get desc() { return t('shared.retry403Desc') },
    recommended: false
  },
  {
    status: 409,
    get label() { return t('shared.retry409Label') },
    get desc() { return t('shared.retry409Desc') },
    recommended: false
  }
]

/**
 * retryStatusLabel 用的标题，固定取源语言（简体中文）的文案。
 * 它目前只用在主进程网关日志里，日志不翻译（docs/i18n.md），这样日志内容与迁移前一致；
 * 界面上显示状态码标题请读 RETRYABLE_STATUS_OPTIONS 的 label。
 */
const LOG_LABELS: Record<number, string> = {
  429: sourceText.retry429Label,
  500: sourceText.retry500Label,
  502: sourceText.retry502Label,
  503: sourceText.retry503Label,
  504: sourceText.retry504Label,
  408: sourceText.retry408Label,
  402: sourceText.retry402Label,
  403: sourceText.retry403Label,
  409: sourceText.retry409Label
}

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

const VALID_STATUSES = new Set(RETRYABLE_STATUS_OPTIONS.map((o) => o.status))

/** 过滤掉不认识的状态码，避免旧配置或手改数据带进无效值 */
export function normalizeRetryStatuses(list: unknown): number[] {
  if (!Array.isArray(list)) return []
  return [...new Set(list.filter((n): n is number => typeof n === 'number' && VALID_STATUSES.has(n)))]
}

export function retryStatusLabel(status: number): string {
  const hit = RETRYABLE_STATUS_OPTIONS.find((o) => o.status === status)
  return hit ? `${status} ${LOG_LABELS[status] ?? hit.label}` : String(status)
}
