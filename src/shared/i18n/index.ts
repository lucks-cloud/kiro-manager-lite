import { createTranslator, SOURCE_LANGUAGE, type TranslateParams } from './core'
import zhCN from '../locales/zh-CN'
import type { SharedMessageKey } from '../locales/types'

// 模块初始化时可独立使用源语言。启动后复用所在进程的词典与回退顺序。
let translate = createTranslator<SharedMessageKey>({
  getLanguage: () => SOURCE_LANGUAGE,
  getMessages: () => zhCN
})

export function bindSharedLanguage(translator: typeof translate): void {
  translate = translator
}

export function t(key: SharedMessageKey, params?: TranslateParams): string {
  return translate(key, params)
}

export * from './core'
