/**
 * 本地反代与 API反代两张日志表共用的「请求详情」抽屉尺寸。
 *
 * 详情按分组排成两列（标签 + 值 各两格），长的值（路径、上游地址、Key）独占一行。
 * 各分组的表格用固定布局、标签列定宽，几个分组上下的列线才对得齐；
 * 宽度按界面语言取：日文、越南文、英文的标签明显更长。个别特别长的标签（如日文的「上游端点」）在格子里换行。
 * Record 的键要求每种已支持语言都登记，新增语言漏了这里会报类型错误。
 */
import { useDerived } from '@/state/hooks'
import type { Selector } from '@/state/cell'
import { locale } from '@/i18n'
import type { LanguageCode } from '@shared/i18n'

const LOG_DRAWER_WIDTH: Record<LanguageCode, number> = {
  'zh-CN': 720,
  'zh-TW': 740,
  ko: 780,
  en: 800,
  ja: 860,
  vi: 880
}

/*
 * 标签列宽（含左右各 16px 内边距）。按实测各语言常见标签的文字宽度定：
 * 简繁中文最长 6 个字约 84px，韩文约 113px，英文 / 越南文常见的在 125px 到 135px，日文「クライアントのモデル」约 140px。
 */
const LOG_DRAWER_LABEL_WIDTH: Record<LanguageCode, number> = {
  'zh-CN': 118,
  'zh-TW': 118,
  ko: 146,
  en: 156,
  ja: 176,
  vi: 168
}

/** 窄窗口下退回视口的 92%，抽屉不宽过窗口本身 */
export function useLogDrawerWidth(): Selector<number> {
  return useDerived(() => Math.min(LOG_DRAWER_WIDTH[locale.value], Math.round(window.innerWidth * 0.92)))
}

/** 分组表格的标签列样式：定宽，配合样式里的 table-layout: fixed 让各分组的列线对齐 */
export function useLogDrawerLabelStyle(): Selector<{ width: string }> {
  return useDerived(() => ({ width: `${LOG_DRAWER_LABEL_WIDTH[locale.value]}px` }))
}
