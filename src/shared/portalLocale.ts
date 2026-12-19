// 内置浏览器访问 Kiro 网页端时使用的地区
//
// 主进程按它设置 Chromium 区域与 Accept-Language，渲染层用同一份预设渲染下拉。
// 取值是标准 BCP 47 语言标签，用户可以直接填预设之外的任意地区，
// 因此这里只做规范化与派生，不做白名单校验。
import { t } from './i18n'

/** 语言标签，如 zh-CN / en-US；不限定枚举，用户可自定义 */
export type PortalLocale = string

export const DEFAULT_PORTAL_LOCALE = 'zh-CN'

/** 下拉里代表「自定义」的哨兵值，不会被保存到设置里 */
export const PORTAL_LOCALE_CUSTOM = '__custom__'

/**
 * 下拉预设：标签为「地区（语言标签）」，取值不限于此，用户可选自定义后手输。
 * label 写成 getter：每次读取都取当前语言的文案。
 */
export const PORTAL_LOCALE_PRESETS: { value: string; label: string }[] = [
  { value: 'zh-CN', get label() { return t('shared.portalLocaleZhCN') } },
  { value: 'zh-HK', get label() { return t('shared.portalLocaleZhHK') } },
  { value: 'zh-TW', get label() { return t('shared.portalLocaleZhTW') } },
  { value: 'zh-MO', get label() { return t('shared.portalLocaleZhMO') } },
  { value: 'zh-SG', get label() { return t('shared.portalLocaleZhSG') } },
  { value: 'en-US', get label() { return t('shared.portalLocaleEnUS') } },
  { value: 'en-GB', get label() { return t('shared.portalLocaleEnGB') } },
  { value: 'en-AU', get label() { return t('shared.portalLocaleEnAU') } },
  { value: 'en-CA', get label() { return t('shared.portalLocaleEnCA') } },
  { value: 'en-NZ', get label() { return t('shared.portalLocaleEnNZ') } },
  { value: 'en-IN', get label() { return t('shared.portalLocaleEnIN') } },
  { value: 'en-IE', get label() { return t('shared.portalLocaleEnIE') } },
  { value: 'de-DE', get label() { return t('shared.portalLocaleDeDE') } },
  { value: 'de-CH', get label() { return t('shared.portalLocaleDeCH') } },
  { value: 'fr-FR', get label() { return t('shared.portalLocaleFrFR') } },
  { value: 'fr-CA', get label() { return t('shared.portalLocaleFrCA') } },
  { value: 'it-IT', get label() { return t('shared.portalLocaleItIT') } },
  { value: 'es-ES', get label() { return t('shared.portalLocaleEsES') } },
  { value: 'es-MX', get label() { return t('shared.portalLocaleEsMX') } },
  { value: 'ru-RU', get label() { return t('shared.portalLocaleRuRU') } },
  { value: 'ja-JP', get label() { return t('shared.portalLocaleJaJP') } },
  { value: 'ko-KR', get label() { return t('shared.portalLocaleKoKR') } },
  { value: 'pt-BR', get label() { return t('shared.portalLocalePtBR') } },
  { value: 'pt-PT', get label() { return t('shared.portalLocalePtPT') } },
  { value: 'nl-NL', get label() { return t('shared.portalLocaleNlNL') } },
  { value: 'sv-SE', get label() { return t('shared.portalLocaleSvSE') } },
  { value: 'nb-NO', get label() { return t('shared.portalLocaleNbNO') } },
  { value: 'da-DK', get label() { return t('shared.portalLocaleDaDK') } },
  { value: 'fi-FI', get label() { return t('shared.portalLocaleFiFI') } },
  { value: 'pl-PL', get label() { return t('shared.portalLocalePlPL') } },
  { value: 'cs-CZ', get label() { return t('shared.portalLocaleCsCZ') } },
  { value: 'hu-HU', get label() { return t('shared.portalLocaleHuHU') } },
  { value: 'ro-RO', get label() { return t('shared.portalLocaleRoRO') } },
  { value: 'el-GR', get label() { return t('shared.portalLocaleElGR') } },
  { value: 'tr-TR', get label() { return t('shared.portalLocaleTrTR') } },
  { value: 'vi-VN', get label() { return t('shared.portalLocaleViVN') } },
  { value: 'th-TH', get label() { return t('shared.portalLocaleThTH') } },
  { value: 'id-ID', get label() { return t('shared.portalLocaleIdID') } },
  { value: 'ms-MY', get label() { return t('shared.portalLocaleMsMY') } },
  { value: 'ar-SA', get label() { return t('shared.portalLocaleArSA') } },
  { value: 'ar-AE', get label() { return t('shared.portalLocaleArAE') } },
  { value: 'bg-BG', get label() { return t('shared.portalLocaleBgBG') } },
  { value: 'hr-HR', get label() { return t('shared.portalLocaleHrHR') } },
  { value: 'sk-SK', get label() { return t('shared.portalLocaleSkSK') } },
  { value: 'lt-LT', get label() { return t('shared.portalLocaleLtLT') } },
  { value: 'lv-LV', get label() { return t('shared.portalLocaleLvLV') } },
  // 爱沙尼亚的地区码是 EE，ET 是埃塞俄比亚的国家码
  { value: 'et-EE', get label() { return t('shared.portalLocaleEtEE') } },
  { value: 'fil-PH', get label() { return t('shared.portalLocaleFilPH') } },
  { value: 'uk-UA', get label() { return t('shared.portalLocaleUkUA') } },
  { value: 'af-ZA', get label() { return t('shared.portalLocaleAfZA') } }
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
