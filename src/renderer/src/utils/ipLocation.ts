import type { IpInfo } from '@shared/types'
import { locale } from '@/i18n'
import { derive } from '@/state/cell'

const regions = derive(() => new Intl.DisplayNames([locale.value], { type: 'region', fallback: 'none' }))

export function ipLocation(info: IpInfo): { flag: string; text: string } {
  const code = /^[a-z]{2}$/i.test(info.countryCode ?? '') ? info.countryCode?.toUpperCase() : undefined
  const flag = code ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : ''
  const country = (code && regions.value.of(code)) || info.country || code
  const places = [info.region, info.city].filter((part) => part && part !== info.country)
  return { flag, text: [...new Set([country, ...places].filter(Boolean))].join(' · ') }
}
