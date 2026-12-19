// 主进程多语言：菜单、托盘、对话框、通知、回传给界面的错误信息都从这里取文案
//
// 用法：import { t } from './i18n'，t('app.trayQuit')、t('service.importFailed', { count: 3 })。
// 语言跟随设置里的 language（applyRuntimeSettings 调 applyLanguageSetting），
// 切换后通过 onLanguageChange 通知托盘、菜单栏这类已经建好的原生界面重建。
//
// 日志（log() / console.*）是给开发者排查用的诊断信息，不走翻译。
import { app } from 'electron'
import {
  bindSharedLanguage,
  createTranslator,
  resolveLanguageSetting,
  matchLanguage,
  SOURCE_LANGUAGE,
  SYSTEM_FALLBACK_LANGUAGE,
  type LanguageCode
} from '../shared/i18n'
import type { MainMessageKey } from './locales/types'
import { MESSAGES } from './messages'

let current: LanguageCode = SOURCE_LANGUAGE
const listeners = new Set<(lang: LanguageCode) => void>()
const warned = new Set<string>()

bindSharedLanguage(() => current)

export const t = createTranslator<MainMessageKey>({
  getLanguage: () => current,
  getMessages: (lang) => MESSAGES[lang],
  onMissing: (key) => {
    if (warned.has(key)) return
    warned.add(key)
    console.warn(`[i18n] missing main message: ${key}`)
  }
})

/** 当前生效的界面语言 */
export function currentLanguage(): LanguageCode {
  return current
}

/**
 * 系统首选语言对应的界面语言，给「跟随系统」用。
 * 渲染进程的 navigator.language 会被 --lang 开关（内置浏览器地区）改掉，不能代表系统语言，
 * 所以由主进程读操作系统的首选语言列表，经 app:info 交给渲染进程。
 */
export function systemLanguage(): LanguageCode {
  let tags: string[] = []
  try {
    tags = app.getPreferredSystemLanguages()
  } catch {
    tags = []
  }
  for (const tag of tags) {
    const matched = matchLanguage(tag)
    if (matched) return matched
  }
  return SYSTEM_FALLBACK_LANGUAGE
}

/** 按设置值切换语言；语言真的变了才通知订阅者 */
export function applyLanguageSetting(setting: unknown): void {
  const next = resolveLanguageSetting(setting, [systemLanguage()])
  if (next === current) return
  current = next
  for (const listener of listeners) {
    try {
      listener(next)
    } catch (e) {
      console.warn('[i18n] language listener failed:', e)
    }
  }
}

/** 订阅语言切换，返回取消订阅的函数；托盘、菜单栏这类原生界面用它重建 */
export function onLanguageChange(listener: (lang: LanguageCode) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
