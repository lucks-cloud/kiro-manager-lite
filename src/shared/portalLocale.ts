// 主进程用语言标签设置 Chromium 区域和 Accept-Language。界面支持预设与自定义标签。
import { t } from './i18n'
import type { SharedMessageKey } from './locales/types'

/** 语言标签，如 zh-CN / en-US；不限定枚举，用户可自定义 */
export type PortalLocale = string

export const DEFAULT_PORTAL_LOCALE = 'zh-CN'

/** 下拉里代表「自定义」的哨兵值，不会被保存到设置里 */
export const PORTAL_LOCALE_CUSTOM = '__custom__'

// 切换语言后，已创建的选项仍使用当前语言的标签。
function preset(value: string, key: SharedMessageKey) {
  return { value, get label() { return t(key) } }
}

export const PORTAL_LOCALE_PRESETS: { value: string; label: string }[] = [
  preset('zh-CN', 'shared.portalLocaleZhCN'),
  preset('zh-HK', 'shared.portalLocaleZhHK'),
  preset('zh-TW', 'shared.portalLocaleZhTW'),
  preset('zh-MO', 'shared.portalLocaleZhMO'),
  preset('zh-SG', 'shared.portalLocaleZhSG'),
  preset('en-US', 'shared.portalLocaleEnUS'),
  preset('en-GB', 'shared.portalLocaleEnGB'),
  preset('en-AU', 'shared.portalLocaleEnAU'),
  preset('en-CA', 'shared.portalLocaleEnCA'),
  preset('en-NZ', 'shared.portalLocaleEnNZ'),
  preset('en-IN', 'shared.portalLocaleEnIN'),
  preset('en-IE', 'shared.portalLocaleEnIE'),
  preset('de-DE', 'shared.portalLocaleDeDE'),
  preset('de-CH', 'shared.portalLocaleDeCH'),
  preset('fr-FR', 'shared.portalLocaleFrFR'),
  preset('fr-CA', 'shared.portalLocaleFrCA'),
  preset('it-IT', 'shared.portalLocaleItIT'),
  preset('es-ES', 'shared.portalLocaleEsES'),
  preset('es-MX', 'shared.portalLocaleEsMX'),
  preset('ru-RU', 'shared.portalLocaleRuRU'),
  preset('ja-JP', 'shared.portalLocaleJaJP'),
  preset('ko-KR', 'shared.portalLocaleKoKR'),
  preset('pt-BR', 'shared.portalLocalePtBR'),
  preset('pt-PT', 'shared.portalLocalePtPT'),
  preset('nl-NL', 'shared.portalLocaleNlNL'),
  preset('sv-SE', 'shared.portalLocaleSvSE'),
  preset('nb-NO', 'shared.portalLocaleNbNO'),
  preset('da-DK', 'shared.portalLocaleDaDK'),
  preset('fi-FI', 'shared.portalLocaleFiFI'),
  preset('pl-PL', 'shared.portalLocalePlPL'),
  preset('cs-CZ', 'shared.portalLocaleCsCZ'),
  preset('hu-HU', 'shared.portalLocaleHuHU'),
  preset('ro-RO', 'shared.portalLocaleRoRO'),
  preset('el-GR', 'shared.portalLocaleElGR'),
  preset('tr-TR', 'shared.portalLocaleTrTR'),
  preset('vi-VN', 'shared.portalLocaleViVN'),
  preset('th-TH', 'shared.portalLocaleThTH'),
  preset('id-ID', 'shared.portalLocaleIdID'),
  preset('ms-MY', 'shared.portalLocaleMsMY'),
  preset('ar-SA', 'shared.portalLocaleArSA'),
  preset('ar-AE', 'shared.portalLocaleArAE'),
  preset('bg-BG', 'shared.portalLocaleBgBG'),
  preset('hr-HR', 'shared.portalLocaleHrHR'),
  preset('sk-SK', 'shared.portalLocaleSkSK'),
  preset('lt-LT', 'shared.portalLocaleLtLT'),
  preset('lv-LV', 'shared.portalLocaleLvLV'),
  // 爱沙尼亚的地区码是 EE，ET 是埃塞俄比亚的国家码
  preset('et-EE', 'shared.portalLocaleEtEE'),
  preset('fil-PH', 'shared.portalLocaleFilPH'),
  preset('uk-UA', 'shared.portalLocaleUkUA'),
  preset('af-ZA', 'shared.portalLocaleAfZA')
]

/** 判断某个取值是否落在预设里，界面据此决定下拉显示预设项还是「自定义」 */
export function isPresetPortalLocale(value?: string): boolean {
  return PORTAL_LOCALE_PRESETS.some((item) => item.value === value)
}

/**
 * 规范化用户输入的语言标签。
 *
 * 只保留字母数字与连字符：这个值会进 Chromium 命令行与请求头，
 * 放任空格或引号进去可能被上游拆错，甚至影响命令行解析。
 * 大小写按 BCP 47 惯例对齐（语言小写、地区大写），非法输入回落到默认地区。
 */
export function normalizePortalLocale(value?: string): string {
  const raw = String(value ?? '').trim()
  if (!raw) return DEFAULT_PORTAL_LOCALE

  // 下划线与空格先归一成连字符：en_US 是很常见的写法，直接剥掉会拼成 enus
  const cleaned = raw.replace(/[_\s]+/g, '-').replace(/[^a-zA-Z0-9-]/g, '')
  const [language, ...rest] = cleaned.split('-').filter(Boolean)
  if (!language) return DEFAULT_PORTAL_LOCALE

  const parts = [language.toLowerCase()]
  // 只规范首个子标签（地区/文字），其余原样保留，避免破坏 zh-Hant-HK 这类写法
  for (const [index, part] of rest.entries()) {
    parts.push(index === 0 && part.length === 2 ? part.toUpperCase() : part)
  }
  return parts.join('-')
}

/**
 * 由语言标签派生 Accept-Language。
 *
 * 真实浏览器会带 q 降级项，只发一个精确标签反而不像浏览器；
 * 同时补一条 en 兜底，避免小语种地区遇到未本地化的页面时拿不到可读内容。
 */
export function acceptLanguageFor(value?: string): string {
  const locale = normalizePortalLocale(value)
  const base = locale.split('-')[0]
  const items = [locale]
  if (base && base !== locale) items.push(`${base};q=0.9`)
  if (base !== 'en') items.push('en;q=0.8')
  return items.join(',')
}
