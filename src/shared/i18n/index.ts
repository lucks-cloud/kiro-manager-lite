// shared 目录自己的翻译函数：src/shared 下的模块（导出字段、重试策略、备份周期等）用它取文案。
//
// shared 代码同时跑在主进程与渲染进程，不能直接依赖任何一端的语言状态，
// 所以由两端启动时各自调用 bindSharedLanguage 把「当前语言」接进来：
//  - 渲染进程接的是一个读 ref 的函数，模板 / computed 里读到的 shared 文案也会随语言切换重算
//  - 主进程接的是普通变量
import { createTranslator, SOURCE_LANGUAGE, type LanguageCode } from './core'
import type { SharedMessageKey } from '../locales/types'
import { MESSAGES } from './messages'

let languageGetter: () => LanguageCode = () => SOURCE_LANGUAGE

/** 两端启动时调用一次，把各自的当前语言接给 shared */
export function bindSharedLanguage(getter: () => LanguageCode): void {
  languageGetter = getter
}

export const t = createTranslator<SharedMessageKey>({
  getLanguage: () => languageGetter(),
  getMessages: (lang) => MESSAGES[lang]
})

export * from './core'
