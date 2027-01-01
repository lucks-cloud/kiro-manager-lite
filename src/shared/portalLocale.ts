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

/** 兼容 en_US 等旧输入，统一校验请求头与网页使用的语言标签。 */
export function normalizePortalLocale(value?: string): string {
  const tag = String(value ?? '').trim().replace(/[_\s]+/g, '-')
  if (!tag) return DEFAULT_PORTAL_LOCALE
  try {
    return Intl.getCanonicalLocales(tag)[0] ?? DEFAULT_PORTAL_LOCALE
  } catch {
    return DEFAULT_PORTAL_LOCALE
  }
}

/** Electron 和 Chromium 都接受无权重的语言列表，发请求时会自动添加 q 值。 */
export function acceptLanguageFor(locale: string): string {
  const base = locale.split('-')[0] || locale
  return [...new Set([locale, base, 'en'])].join(',')
}
