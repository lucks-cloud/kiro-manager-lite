// 渲染进程多语言
//
// 用法：
//  - 模板里：{{ $t('accounts.title') }}、:placeholder="$t('common.search')"
//  - 脚本里：import { t } from '@/i18n'，在函数 / computed 里调用 t('accounts.deleted', { count })
//  - 句中嵌组件（链接、标签）：<I18nT keypath="ns.key"><template #link>...</template></I18nT>
//
// t() 读的是响应式的当前语言，所以只要在渲染、computed、事件处理时调用，切换语言后自然重算；
// 不要在模块顶层或 setup 顶层把 t() 的结果存成普通常量，那样切换语言后不会变（规则见 docs/i18n.md）。
import { readonly, ref, shallowReactive, shallowRef, type App } from 'vue'
import dayjs from 'dayjs'
import type { Locale as AntdLocale } from 'ant-design-vue/es/locale'
import antdZhCN from 'ant-design-vue/es/locale/zh_CN'
import 'dayjs/locale/zh-cn'
import {
  bindSharedLanguage,
  createTranslator,
  fallbackChain,
  SOURCE_LANGUAGE,
  type LanguageCode
} from '@shared/i18n'
import zhCN from '@/locales/zh-CN'
import type { MessageKey, Translation } from '@/locales/types'

/** 源语言随主包加载；其余语言按需加载，选中哪种才下载哪种 */
const loaders = import.meta.glob<{ default: Translation }>([
  '../locales/*/index.ts',
  '!../locales/zh-CN/index.ts'
])

const loaded = shallowReactive<Partial<Record<LanguageCode, Translation>>>({ [SOURCE_LANGUAGE]: zhCN })
const current = ref<LanguageCode>(SOURCE_LANGUAGE)

/** 当前界面语言（只读） */
export const locale = readonly(current)

/**
 * Ant Design Vue 组件内置文案（分页、日期选择器、空状态等）的语言包。
 * Record 的键要求每种已支持语言都登记，新增语言漏了这里会报类型错误。
 */
const ANTD_LOCALES: Record<LanguageCode, () => Promise<{ default: AntdLocale }>> = {
  'zh-CN': () => Promise.resolve({ default: antdZhCN }),
  en: () => import('ant-design-vue/es/locale/en_US'),
  'zh-TW': () => import('ant-design-vue/es/locale/zh_TW'),
  ja: () => import('ant-design-vue/es/locale/ja_JP'),
  ko: () => import('ant-design-vue/es/locale/ko_KR'),
  vi: () => import('ant-design-vue/es/locale/vi_VN')
}

/** dayjs 的语言：日期选择器里的月份、星期名称取自这里。en 是 dayjs 内置的，不用加载 */
const DAYJS_LOCALES: Record<LanguageCode, { name: string; load?: () => Promise<unknown> }> = {
  'zh-CN': { name: 'zh-cn' },
  en: { name: 'en' },
  'zh-TW': { name: 'zh-tw', load: () => import('dayjs/locale/zh-tw') },
  ja: { name: 'ja', load: () => import('dayjs/locale/ja') },
  ko: { name: 'ko', load: () => import('dayjs/locale/ko') },
  vi: { name: 'vi', load: () => import('dayjs/locale/vi') }
}

/** 给 App.vue 的 a-config-provider 用 */
export const antdLocale = shallowRef<AntdLocale>(antdZhCN)

const warned = new Set<string>()
let deferred: LanguageCode[] = []

export const t = createTranslator<MessageKey>({
  getLanguage: () => current.value,
  getMessages: (lang) => loaded[lang],
  onMissing: (key) => {
    // 非标准或残缺的词典仍可补载后续回退语言。loaded 更新时响应式文案会重新求值。
    for (const code of deferred.splice(0)) void ensureMessages(code).catch(() => undefined)
    if (!import.meta.env.DEV || warned.has(key)) return
    warned.add(key)
    console.warn(`[i18n] missing message: ${key}`)
  }
})

// shared 模块里的文案跟着渲染进程的当前语言走（读 ref，所以同样是响应式的）
bindSharedLanguage(() => current.value)

async function ensureMessages(lang: LanguageCode): Promise<void> {
  if (loaded[lang]) return
  const loader = loaders[`../locales/${lang}/index.ts`]
  if (!loader) return
  loaded[lang] = (await loader()).default
}

/** 防止快速连切时，先发起、后完成的旧请求把语言改回去 */
let switchToken = 0

/**
 * 切换界面语言：先把文案、组件库语言包、dayjs 语言都加载好再一起切，避免切到一半出现混排。
 * 某个语言包加载失败时仍然切换，缺的文案按 fallbackChain 兜底。
 */
export async function setLocale(lang: LanguageCode): Promise<void> {
  const token = ++switchToken
  const dayjsLocale = DAYJS_LOCALES[lang]
  // 源语言定义所有合法键。简繁中文查到源语言时已经完整，无需首屏再等待英语。
  const chain = fallbackChain(lang)
  const later = chain.splice(chain.indexOf(SOURCE_LANGUAGE) + 1)
  const [antd] = await Promise.all([
    ANTD_LOCALES[lang]()
      .then((mod) => mod.default)
      .catch(() => antdZhCN),
    ...chain.map((item) => ensureMessages(item).catch(() => undefined)),
    dayjsLocale.load?.().catch(() => undefined)
  ])
  if (token !== switchToken) return
  deferred = later
  dayjs.locale(dayjsLocale.name)
  antdLocale.value = antd
  current.value = lang
  document.documentElement.lang = lang
}

/** 注册模板里的 $t */
export const i18nPlugin = {
  install(app: App): void {
    app.config.globalProperties.$t = t
  }
}

export type { MessageKey }
export { default as I18nT } from './I18nT'
