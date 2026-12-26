import type { AccountStatus, IdpType, KeyStatus, QuotaValues, SubscriptionType } from '@shared/types'
import type { QuotaStats } from '@shared/overview'
import { t } from '@/i18n'

/** 数字左侧补零到固定位数，时间格式化共用 */
function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0')
}

/** 本地时区的时分秒（HH:mm:ss） */
function clockText(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** 本地时区的年月日时分秒（YYYY-MM-DD HH:mm:ss） */
function fullDateTimeText(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clockText(date)}`
}

/** 打码结果缓存：账号多、重渲染频繁，避免反复算 md5 */
const MASK_CACHE_LIMIT = 2048
const maskedEmailCache = new Map<string, string>()

/**
 * 邮箱打码：前缀取邮箱 md5 的前 10 位，其中中间 6 位用 * 隐藏，
 * 域名统一替换为 ***.com。同一邮箱结果稳定，便于横向比对。
 */
export function maskEmail(email: string): string {
  if (!email) return ''

  const cached = maskedEmailCache.get(email)
  if (cached) return cached

  let head: string
  const hash = window.api?.md5?.(email)
  if (hash) {
    const prefix = hash.slice(0, 10)
    head = `${prefix.slice(0, 2)}******${prefix.slice(8, 10)}`
  } else {
    // 防御性分支：preload 正常注入时不会走到，
    // 万一 md5 缺失也不能把邮箱原文露出去
    const name = email.split('@')[0] ?? ''
    head = `${name.slice(0, 2)}${'*'.repeat(Math.max(3, name.length - 2))}`
  }

  const masked = `${head}@***.com`
  // Evict in batches so a long scroll cannot retain every address ever
  // displayed, and a new entry need not walk a growing Map of deleted keys.
  if (maskedEmailCache.size >= MASK_CACHE_LIMIT) {
    let remaining = MASK_CACHE_LIMIT / 4
    for (const old of maskedEmailCache.keys()) {
      maskedEmailCache.delete(old)
      if (!--remaining) break
    }
  }
  maskedEmailCache.set(email, masked)
  return masked
}

/**
 * 昵称 / 账号名打码：直接取打码邮箱 @ 前面的那段，
 * 这样同一账号的邮箱与昵称在界面上呈现同一串遮罩，便于横向比对。
 */
export function maskNickname(email: string): string {
  return maskEmail(email).split('@')[0] ?? ''
}

/**
 * 积分数值。
 * 开启「积分两位小数」时固定保留两位，否则四舍五入到整数。
 */
export function formatCredits(value: number | undefined, precision = false): string {
  if (value == null || Number.isNaN(value)) return '-'
  return precision ? value.toFixed(2) : String(Math.round(value))
}

/**
 * 带千分位的积分数值，用于首页那种单独成块的大数字。
 * 卡片里的「已用 / 总额」不用这个：那里空间窄，加了分隔符更容易被截断。
 */
export function formatCreditsGrouped(value: number | undefined, precision = false): string {
  if (value == null || Number.isNaN(value)) return '-'
  return precision
    ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(value).toLocaleString()
}

/** 总额始终取整，使用率随积分精度显示一位或两位小数。 */
export function formatQuotaValues(stats: QuotaStats, precision: boolean): QuotaValues {
  if (!stats.validCount) return { total: '—', used: '—', available: '—', rate: '—' }
  return {
    total: formatCreditsGrouped(stats.totalLimit),
    used: formatCreditsGrouped(stats.totalUsed, precision),
    available: formatCreditsGrouped(stats.available, precision),
    rate: stats.percentUsed.toFixed(precision ? 2 : 1) + '%'
  }
}

/**
 * 模型消耗倍率，来自上游 Model.rateMultiplier。
 * 整数去掉多余小数（1 → 1x），小数保留两位以内（0.33 → 0.33x）。
 * auto 之类不返回倍率的模型返回空串，由调用方决定是否显示。
 */
export function formatRate(rate?: number): string {
  if (rate == null || Number.isNaN(rate)) return ''
  const text = Number.isInteger(rate) ? String(rate) : String(Number(rate.toFixed(2)))
  return `${text}x`
}

/**
 * 「已用 / 总额」的统一写法，界面上到处都在用这个组合。
 * @param compact 去掉斜杠两侧空格，用于空间紧张的表格列
 */
export function formatCreditsPair(
  current: number | undefined,
  limit: number | undefined,
  precision = false,
  compact = false
): string {
  const separator = compact ? '/' : ' / '
  return `${formatCredits(current, precision)}${separator}${formatCredits(limit, precision)}`
}

/**
 * 更新时间显示：当天只给时分秒，跨天则补上年月日。
 * nowMs 显式传入，便于配合响应式时钟在跨天后自动切换格式。
 */
export function formatCheckedAt(ts?: number, nowMs: number = Date.now()): string {
  if (!ts) return t('app.never')
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '-'

  const today = new Date(nowMs)
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  if (sameDay) return clockText(date)

  // 跨天与 formatFullDateTime 同一个格式
  return fullDateTimeText(date)
}

export function formatDate(ts?: number | string): string {
  if (!ts) return '-'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toISOString().slice(0, 10)
}

/**
 * 固定格式的年月日时分秒（YYYY-MM-DD HH:mm:ss）。
 * 与 formatDateTime 的区别是不走 toLocaleString：后者在中文环境下给出
 * 「2026/8/16 14:00:53」这种月日不补零的形式，列表里对不齐。
 */
export function formatFullDateTime(ts?: number | string): string {
  if (!ts) return '-'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '-'
  return fullDateTimeText(date)
}

// 在滚动时复用同一个日期格式器，避免逐个账号构造 Intl 对象。
const localDateTime = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
})

/** 本地时区的完整日期时间，用于悬浮提示里给出精确时间 */
export function formatDateTime(ts?: number | string): string {
  if (!ts) return '-'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '-'
  return localDateTime.format(date)
}

/** 日志行用的时间戳：MM-DD HH:mm:ss.SSS，毫秒能看出同一批请求的先后 */
export function formatLogTime(ts: number): string {
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '-'
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clockText(date)}.${pad(date.getMilliseconds(), 3)}`
}

/** 字节数：B / KB / MB / GB，1 KB 以上保留一位小数 */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

export const STATUS_META: Record<AccountStatus, { text: string; color: string }> = {
  active: { get text() { return t('app.statusNormal') }, color: 'green' },
  expired: { get text() { return t('app.statusExpired') }, color: 'orange' },
  error: { get text() { return t('app.statusError') }, color: 'red' },
  banned: { get text() { return t('app.statusBanned') }, color: 'volcano' },
  unknown: { get text() { return t('app.statusUnchecked') }, color: 'default' }
}

export const SUBSCRIPTION_META: Record<SubscriptionType, { text: string; color: string }> = {
  Free: { text: 'Free', color: 'default' },
  Pro: { text: 'Pro', color: 'blue' },
  Pro_Plus: { text: 'Pro+', color: 'purple' },
  Pro_Max: { text: 'Pro Max', color: 'magenta' },
  // Power 用 gold，与 API Key 页的配色一致
  Power: { text: 'Power', color: 'gold' },
  Teams: { text: 'Teams', color: 'cyan' },
  // 学生号：接口标题是 KIRO STUDENT，这里与其余档位一样用英文原名
  Student: { text: 'Student', color: 'green' }
}

/** 订阅档位可能缺失或无效，展示时需提供回退值。 */
export function subscriptionMeta(type: SubscriptionType): { text: string; color: string } {
  return SUBSCRIPTION_META[type] ?? SUBSCRIPTION_META.Free
}

/** 订阅展示名：优先用接口给的标题，缺失时回退到内部枚举文案 */
export function subscriptionLabel(subscription: {
  type: SubscriptionType
  title?: string
}): string {
  return subscription.title || subscriptionMeta(subscription.type).text
}

/** API Key 的检查状态：卡片标签与筛选 chip 共用 */
export const KEY_STATUS_META: Record<KeyStatus, { text: string; color: string }> = {
  normal: { get text() { return t('app.statusNormal') }, color: 'green' },
  error: { get text() { return t('app.statusError') }, color: 'red' },
  unchecked: { get text() { return t('app.statusUnchecked') }, color: 'default' }
}

export const IDP_META: Record<IdpType, { text: string; color: string }> = {
  BuilderId: { text: 'Builder ID', color: 'geekblue' },
  Github: { text: 'GitHub', color: 'default' },
  Google: { text: 'Google', color: 'red' },
  Enterprise: { text: 'Enterprise', color: 'gold' }
}

export function usageColor(percent: number): string {
  if (percent >= 0.9) return '#ff4d4f'
  if (percent >= 0.7) return '#faad14'
  return '#52c41a'
}

/**
 * 用量占比文案（不含 % 号），卡片与详情抽屉共用，保证同一账号 / Key 两处显示一致。
 * ratio 为 0-1 的已用占比；0 和 100 取整，其间保留两位小数。
 */
export function usagePercentText(ratio: number): string {
  const value = Math.min(100, Math.max(0, (ratio || 0) * 100))
  if (value <= 0) return '0'
  if (value >= 100) return '100'
  return value.toFixed(2)
}

/** Access Token 剩余时间的归一结果，文案与配色由各展示处自行决定 */
interface TokenLife {
  /** unknown = 没有过期时间；expired = 已过期 */
  state: 'unknown' | 'expired' | 'minutes' | 'hours'
  /** 剩余分钟数，state 为 minutes 时使用 */
  minutes: number
  /** 剩余小时数，state 为 hours 时使用 */
  hours: number
}

/**
 * 计算 Access Token 剩余时间。
 * @param expiresAt 过期时间戳（ms）
 * @param rounding 不足 1 小时时分钟数的取整方式
 * @param at 显示时钟的当前时间戳（ms）
 */
export function tokenLife(expiresAt?: number, rounding: 'floor' | 'round' = 'floor', at = Date.now()): TokenLife {
  if (!expiresAt) return { state: 'unknown', minutes: 0, hours: 0 }
  const remaining = expiresAt - at
  if (remaining <= 0) return { state: 'expired', minutes: 0, hours: 0 }

  const minutes =
    rounding === 'round' ? Math.round(remaining / 60_000) : Math.floor(remaining / 60_000)
  // 四舍五入到 0 说明只剩几十秒，按已过期处理，避免出现「0 分钟」
  if (rounding === 'round' && minutes <= 0) return { state: 'expired', minutes: 0, hours: 0 }
  if (minutes < 60) return { state: 'minutes', minutes, hours: 0 }
  return { state: 'hours', minutes, hours: Math.floor(minutes / 60) }
}

/**
 * 带并发上限的任务池。
 *
 * @param options.staggerMs 各通道启动前的错峰上限（毫秒）。
 *   首个通道立即执行，其他通道只在首次取任务时随机延迟，降低突发请求量。
 */
export async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
  options: { staggerMs?: number; shouldStop?: () => boolean } = {}
): Promise<void> {
  // 上限 100 是兜底防呆，各调用方按自己的设置传入更小的值
  const limit = Math.max(1, Math.min(Math.floor(concurrency) || 1, 100))
  const stagger = Math.max(0, options.staggerMs ?? 0)
  const queue = items.entries()
  const waiting = new Map<ReturnType<typeof setTimeout>, () => void>()
  let drained = false
  const runners = Array.from({ length: Math.min(limit, items.length) }, async (_, channel) => {
    if (drained) return
    if (stagger && channel > 0) {
      await new Promise<void>(resolve => {
        const timer = setTimeout(() => {
          waiting.delete(timer)
          resolve()
        }, Math.random() * stagger)
        waiting.set(timer, resolve)
      })
      if (drained) return
    }
    try {
      for (const [index, item] of queue) {
        if (drained || options.shouldStop?.()) break
        await worker(item, index)
      }
    } finally {
      // 队列耗尽或停止后取消空闲通道的启动等待。已开始的任务仍由各自的通道完成。
      drained = true
      for (const [timer, release] of waiting) {
        clearTimeout(timer)
        release()
      }
      waiting.clear()
    }
  })
  await Promise.all(runners)
}
