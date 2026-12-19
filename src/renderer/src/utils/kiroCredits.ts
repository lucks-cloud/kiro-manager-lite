/**
 * Kiro 套餐的升级费用与积分折算（2026-11-01 起的规则），供常用工具「套餐积分计算器」使用。
 *
 * 来源：https://kiro.dev/docs/billing/ 与 500 试用积分公告。适用于社交登录 / AWS Builder ID 的个人账户。
 *
 *   剩余比例   = UTC 本月剩余秒数 / 本月总秒数
 *   本月折算费 = 整月价 × 剩余比例
 *   首次减免   = min(整月价, Pro 月价 $20) × 剩余比例（只有首次从 Free 升级才有）
 *   预计实付   = max(0, 折算费 − 首次减免)
 *   本月积分   = 整月积分 × 剩余比例；Free 固定 50，不折算
 *   试用积分   = 首次升级另送 500，有效期 12 个月，不折算
 *   每小时减少 = 整月积分（或整月价）× 3600 / 本月总秒数
 *
 * 价格单位为美元，与官方一致。
 */
import { t } from '@/i18n'

interface KiroPlan {
  name: string
  /** 整月价（美元） */
  price: number
  /** 整月积分 */
  credits: number
}

/** 各套餐整月价与整月积分 */
const KIRO_PLANS: readonly KiroPlan[] = [
  { name: 'Kiro Free', price: 0, credits: 50 },
  { name: 'Kiro Pro', price: 20, credits: 1000 },
  { name: 'Kiro Pro+', price: 40, credits: 2000 },
  { name: 'Kiro Pro Max', price: 100, credits: 5000 },
  { name: 'Kiro Power', price: 200, credits: 10000 }
]

/** 本表规则的生效时间（2026-11-01 00:00 UTC）；更早的时间按旧规则计费，不适用本表 */
export const RULES_EFFECTIVE = Date.UTC(2026, 10, 1)

/** 首次升级减免：本月 Pro 的折算费，按 Pro 月价计 */
export const FIRST_UPGRADE_DISCOUNT = 20
/** 首次升级另送的试用积分及其有效期（月） */
export const TRIAL_CREDITS = 500
export const TRIAL_VALID_MONTHS = 12

interface KiroPlanRow extends KiroPlan {
  free: boolean
  /** 本月折算费 */
  fee: number
  /** 首次升级减免 */
  discount: number
  /** 预计实付 */
  due: number
  /** 本月可获套餐积分 */
  monthCredits: number
  /** 首次升级另送的试用积分 */
  trial: number
  /** 本月可获积分合计 */
  totalCredits: number
  /** 本月套餐积分每小时减少 */
  creditDropPerHour: number
  /** 本月折算费每小时减少 */
  feeDropPerHour: number
}

interface KiroCreditsResult {
  /** 下月 1 日 00:00 UTC 的毫秒时间戳 */
  end: number
  leftSec: number
  /** 剩余比例 0-1 */
  fraction: number
  rows: KiroPlanRow[]
}

/** nowMs 所在 UTC 自然月的起止 */
function utcMonthRange(nowMs: number): { start: number; end: number } {
  const d = new Date(nowMs)
  return {
    start: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1),
    end: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
  }
}

/**
 * 按某一时刻计算各套餐升级的费用与积分。
 * @param nowMs 计算时刻（毫秒时间戳）
 * @param firstUpgrade 是否首次从 Free 升级（享受减免与试用积分）
 */
export function calcKiroCredits(nowMs: number, firstUpgrade: boolean): KiroCreditsResult {
  const { start, end } = utcMonthRange(nowMs)
  const totalSec = (end - start) / 1000
  const leftSec = Math.max(0, (end - nowMs) / 1000)
  const fraction = Math.min(1, leftSec / totalSec)

  const rows = KIRO_PLANS.map((plan): KiroPlanRow => {
    const free = plan.price === 0
    const fee = free ? 0 : plan.price * fraction
    const discount = !free && firstUpgrade ? Math.min(plan.price, FIRST_UPGRADE_DISCOUNT) * fraction : 0
    const monthCredits = free ? plan.credits : plan.credits * fraction
    const trial = !free && firstUpgrade ? TRIAL_CREDITS : 0
    return {
      ...plan,
      free,
      fee,
      discount,
      due: Math.max(0, fee - discount),
      monthCredits,
      trial,
      totalCredits: monthCredits + trial,
      creditDropPerHour: free ? 0 : (plan.credits * 3600) / totalSec,
      feeDropPerHour: free ? 0 : (plan.price * 3600) / totalSec
    }
  })

  return { end, leftSec, fraction, rows }
}

/** 美元金额，默认 6 位小数（每秒的变化在第 5～6 位） */
export const usd = (value: number, places = 6): string => `$${value.toFixed(places)}`
/** 积分，默认 4 位小数 */
export const credit = (value: number, places = 4): string => value.toFixed(places)

const pad = (n: number): string => String(n).padStart(2, '0')

/** 剩余秒数 →「24 天 10:55:46」 */
export function leftText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return t('tools.creditsLeftText', {
    days: Math.floor(s / 86400),
    time: `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  })
}

/** 毫秒时间戳 → UTC 的「2026-12-07 12:00:00」 */
export function utcText(ms: number): string {
  const d = new Date(ms)
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  )
}
