// 多语言核心：语言清单、语言解析、插值与翻译函数工厂
//
// 主进程、渲染进程、shared 三处各有一套文案表，但共用这里的语言清单与翻译逻辑：
//  - 主进程：src/main/locales/<语言>/，经 src/main/i18n.ts 的 t()
//  - 渲染进程：src/renderer/src/locales/<语言>/，经 @/i18n 的 t() / 模板里的 $t()
//  - shared：src/shared/locales/<语言>/，经 src/shared/i18n 的 t()，两端都会打包进去
//
// 文案以简体中文（zh-CN）为源：其他语言的文案类型由 zh-CN 推导，少一个 key、多一个 key 都过不了类型检查。
// 新增语言的步骤见 docs/i18n.md。

/**
 * 已支持的界面语言，顺序即设置页下拉里的顺序。
 * nativeName 用该语言自己的写法，不随界面语言变化：用户切错语言后也能认出自己的语言。
 */
export const LANGUAGES = [
  { code: 'zh-CN', nativeName: '简体中文', englishName: 'Chinese (Simplified)' }, // i18n-ignore：语言自称
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'zh-TW', nativeName: '繁體中文', englishName: 'Chinese (Traditional)' }, // i18n-ignore：语言自称
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese' }, // i18n-ignore：语言自称
  { code: 'ko', nativeName: '한국어', englishName: 'Korean' },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese' }
] as const

export type LanguageMeta = (typeof LANGUAGES)[number]
export type LanguageCode = LanguageMeta['code']

/** 设置里存的取值：具体语言，或 system 跟随系统 */
export type LanguageSetting = LanguageCode | 'system'

/** 文案的源语言，也是兜底语言 */
export const SOURCE_LANGUAGE: LanguageCode = 'zh-CN'

/** 跟随系统时，系统语言不在支持列表里就用英文 */
export const SYSTEM_FALLBACK_LANGUAGE: LanguageCode = 'en'

const CODES = new Set<string>(LANGUAGES.map((item) => item.code))

function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && CODES.has(value)
}

export function isLanguageSetting(value: unknown): value is LanguageSetting {
  return value === 'system' || isLanguageCode(value)
}

export function languageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((item) => item.code === code) ?? LANGUAGES[0]
}

/**
 * 把一个 BCP 47 语言标签（zh-Hans-CN、zh-HK、en-US、ja-JP 等）对到支持的语言上，对不上返回 undefined。
 * 中文按书写体系分：标了 Hant，或地区是台港澳的算繁体，其余算简体。
 */
export function matchLanguage(tag: string | undefined | null): LanguageCode | undefined {
  if (!tag) return undefined
  const lower = tag.replace(/_/g, '-').toLowerCase()
  const [primary, ...rest] = lower.split('-')
  if (primary === 'zh') {
    const traditional = rest.includes('hant') || rest.some((part) => ['tw', 'hk', 'mo'].includes(part))
    return traditional ? 'zh-TW' : 'zh-CN'
  }
  return LANGUAGES.find((item) => item.code.toLowerCase().split('-')[0] === primary)?.code
}

/**
 * 设置值 → 实际使用的语言。
 * system 时按系统的首选语言列表依次匹配，都对不上用英文；存值非法（如以后删掉的语言）时回到源语言。
 */
export function resolveLanguageSetting(
  setting: unknown,
  systemTags: readonly (string | undefined | null)[]
): LanguageCode {
  if (isLanguageCode(setting)) return setting
  if (setting === 'system') {
    for (const tag of systemTags) {
      const matched = matchLanguage(tag)
      if (matched) return matched
    }
    return SYSTEM_FALLBACK_LANGUAGE
  }
  return SOURCE_LANGUAGE
}

/**
 * 缺某条文案时依次往后找：繁体先退简体，其余先退英文，最后退源语言。
 * 已支持的语言都由类型检查保证齐全，这条链主要给以后只翻了一部分的新语言兜底。
 */
export function fallbackChain(lang: LanguageCode): LanguageCode[] {
  const chain: LanguageCode[] = [lang]
  if (lang === 'zh-TW') chain.push('zh-CN')
  chain.push('en', SOURCE_LANGUAGE)
  return [...new Set(chain)]
}

// ============ 文案类型 ============

/** 插值参数：文案里的 {name} 换成 params.name */
export type TranslateParams = Record<string, string | number | boolean | null | undefined>

/** 一种语言的全部文案：命名空间 → key → 文本 */
export type MessageDict = Record<string, Record<string, string>>

/** 由源语言文案推导出的全部 key：'命名空间.key' */
export type MessageKeyOf<S> = {
  [N in keyof S & string]: `${N}.${keyof S[N] & string}`
}[keyof S & string]

/** 由源语言文案推导出的单个命名空间的形状：key 一一对应，值都是 string */
export type NamespaceOf<S, N extends keyof S> = { [K in keyof S[N]]: string }

/** 由源语言文案推导出的整套文案的形状，其他语言的 index.ts 按它声明 */
export type TranslationOf<S> = { [N in keyof S]: NamespaceOf<S, N> }

// ============ 插值与翻译 ============

/**
 * 把 {name} 换成参数值。只换 params 里有的名字，其余原样保留：
 * 文案里写 JSON 示例之类的花括号不会被误伤，<I18nT> 也靠这一点把剩下的 {xxx} 交给插槽。
 */
function formatMessage(template: string, params?: TranslateParams): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(params, name)) return whole
    const value = params[name]
    return value === null || value === undefined ? '' : String(value)
  })
}

export interface TranslatorOptions {
  /** 当前语言；渲染进程传入读 ref 的函数，模板与 computed 里调用 t() 时就能跟着语言切换重算 */
  getLanguage: () => LanguageCode
  /** 取某种语言已加载的文案，尚未加载返回 undefined */
  getMessages: (lang: LanguageCode) => MessageDict | undefined
  /** 找不到文案时的回调（开发期提示用） */
  onMissing?: (key: string) => void
}

/** 生成一个 t(key, params)。key 写成 '命名空间.key'，按 fallbackChain 逐个语言找 */
export function createTranslator<Key extends string>(options: TranslatorOptions) {
  // 同一语言的查找顺序固定。每次仍读取当前语言和文案，让切换语言、异步补载和替换语言包都能生效。
  let chain: LanguageCode[] | undefined
  return function t(key: Key, params?: TranslateParams): string {
    const dot = key.indexOf('.')
    const ns = key.slice(0, dot)
    const name = key.slice(dot + 1)
    const language = options.getLanguage()
    if (!chain || chain[0] !== language) chain = fallbackChain(language)
    for (const lang of chain) {
      const value = options.getMessages(lang)?.[ns]?.[name]
      if (typeof value === 'string') return formatMessage(value, params)
    }
    options.onMissing?.(key)
    return key
  }
}
