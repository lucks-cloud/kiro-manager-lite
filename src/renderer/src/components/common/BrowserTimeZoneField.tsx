import { Button, Form, Input, Select, Space, message } from 'antd'
import { observer } from 'mobx-react-lite'
import { normalizePortalTimeZone, parsePortalTimeZone } from '@shared/portalTimeZone'
import { t } from '@/i18n'
import { useCell, useDerived } from '@/state/hooks'
import { getSettingsStore } from '@/stores/settings'
import { bodyPopupContainer } from '@/utils/ui'

const CUSTOM = '__custom__'

// 常用城市可按界面语言搜索，其他时区直接使用当前 Chromium 支持的 IANA 名称。
function zoneOptions() {
  const cities = new Map([
    ['Asia/Shanghai', t('settings.zoneShanghai')],
    ['Asia/Hong_Kong', t('settings.zoneHongKong')],
    ['Asia/Taipei', t('settings.zoneTaipei')],
    ['Asia/Tokyo', t('settings.zoneTokyo')],
    ['Asia/Seoul', t('settings.zoneSeoul')],
    ['Asia/Singapore', t('settings.zoneSingapore')],
    [parsePortalTimeZone('Asia/Ho_Chi_Minh') ?? 'Asia/Ho_Chi_Minh', t('settings.zoneHoChiMinh')],
    ['America/Los_Angeles', t('settings.zoneLosAngeles')],
    ['America/Denver', t('settings.zoneDenver')],
    ['America/Chicago', t('settings.zoneChicago')],
    ['America/New_York', t('settings.zoneNewYork')],
    ['Europe/London', t('settings.zoneLondon')],
    ['Europe/Paris', t('settings.zoneParis')],
    ['Europe/Berlin', t('settings.zoneBerlin')],
    ['Australia/Sydney', t('settings.zoneSydney')]
  ])
  const names = new Set(['UTC', ...cities.keys(), ...Intl.supportedValuesOf('timeZone')])
  return [
    { value: 'system', label: t('settings.browserZoneSystem') },
    { value: CUSTOM, label: t('settings.browserLocaleCustom') },
    ...Array.from(names, value => {
      const city = cities.get(value)
      return { value, label: city && !searchKey(value).endsWith(searchKey(city)) ? city + ' · ' + value : value }
    })
  ]
}

function searchKey(value: string): string {
  return value.toLowerCase().replace(/[\s_]+/g, '')
}

export default observer(function BrowserTimeZoneField() {
  const store = getSettingsStore()
  const saved = normalizePortalTimeZone(store.settings.portalTimeZone)
  const options = useDerived(zoneOptions)
  const draft = useCell<string | null>(null)
  const invalid = useCell(false)
  const saving = useCell(false)

  async function save(value: string): Promise<void> {
    if (saving.value) return
    invalid.value = false
    if (value === CUSTOM) {
      draft.value = saved === 'system' ? '' : saved
      return
    }
    saving.value = true
    try {
      if (value === saved || await store.update({ portalTimeZone: value })) draft.value = null
      else message.error(t('settings.browserZoneSaveFailed'))
    } catch {
      message.error(t('settings.browserZoneSaveFailed'))
    } finally {
      saving.value = false
    }
  }

  function saveCustom(): void {
    const value = parsePortalTimeZone(draft.value)
    if (value) void save(value)
    else invalid.value = true
  }

  return (
    <>
      <Form.Item label={t('settings.browserTimeZone')} className="field-inline">
        <Select
          aria-label={t('settings.browserTimeZone')}
          value={draft.value === null ? saved : CUSTOM}
          options={options.value}
          showSearch={{ filterOption: (input, option) => searchKey(option?.label ?? '').includes(searchKey(input)) }}
          getPopupContainer={bodyPopupContainer}
          popupMatchSelectWidth={380}
          style={{ width: 260, flexShrink: 0 }}
          disabled={saving.value}
          onChange={save}
        />
        <span className="muted">{t('settings.browserZoneSearch')}</span>
      </Form.Item>
      {draft.value !== null && (
        <Form.Item
          label={t('settings.browserZoneFixed')}
          className="field-inline"
          validateStatus={invalid.value ? 'error' : undefined}
          help={invalid.value ? t('settings.browserZoneInvalid') : undefined}
        >
          <Space.Compact>
            <Input
              aria-label={t('settings.browserZoneFixed')}
              value={draft.value}
              placeholder="America/Los_Angeles"
              style={{ width: 240 }}
              disabled={saving.value}
              onPressEnter={saveCustom}
              onChange={event => {
                draft.value = event.target.value
                invalid.value = false
              }}
            />
            <Button type="primary" loading={saving.value} onClick={saveCustom}>{t('common.save')}</Button>
          </Space.Compact>
          <span className="muted">
            {t('settings.customLocaleCurrent', { locale: options.value.find(item => item.value === saved)?.label ?? saved })}
          </span>
        </Form.Item>
      )}
    </>
  )
})
