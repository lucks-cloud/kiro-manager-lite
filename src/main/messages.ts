import type { MainTranslation } from './locales/types'
import type { LanguageCode } from '../shared/i18n/core'
import zhCN from './locales/zh-CN'
import en from './locales/en'
import zhTW from './locales/zh-TW'
import ja from './locales/ja'
import ko from './locales/ko'
import vi from './locales/vi'

/** 主进程文案不大，全部语言直接打包；Record 的键要求每种已支持语言都登记一份 */
export const MESSAGES: Record<LanguageCode, MainTranslation> = {
  'zh-CN': zhCN,
  en,
  'zh-TW': zhTW,
  ja,
  ko,
  vi
}
