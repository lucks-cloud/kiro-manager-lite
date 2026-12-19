import type { LanguageCode } from './core'
import type { SharedTranslation } from '../locales/types'
import zhCN from '../locales/zh-CN'
import en from '../locales/en'
import zhTW from '../locales/zh-TW'
import ja from '../locales/ja'
import ko from '../locales/ko'
import vi from '../locales/vi'

export const MESSAGES: Record<LanguageCode, SharedTranslation> = {
  'zh-CN': zhCN,
  en,
  'zh-TW': zhTW,
  ja,
  ko,
  vi
}
