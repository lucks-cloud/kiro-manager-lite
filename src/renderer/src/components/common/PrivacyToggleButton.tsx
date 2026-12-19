import { Space, Button, Popover, Checkbox } from 'antd'
import { useDerived, useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './PrivacyToggleButton.css'
import { EyeInvisibleOutlined, EyeOutlined, SettingOutlined } from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import { bodyPopupContainer } from '@/utils/ui'
import {
  ACCOUNT_PRIVACY_OPTIONS,
  DEFAULT_ACCOUNT_PRIVACY_FIELDS,
  DEFAULT_KEY_PRIVACY_FIELDS,
  KEY_PRIVACY_OPTIONS
} from '@shared/privacyFields'

type Props = {
  size?: 'small' | 'middle' | 'large'
  scope?: 'account' | 'key'
}

export default observer(function PrivacyToggleButton(input: Props) {
  const props = { scope: 'account' as const, ...input }
  const settingsStore = getSettingsStore()
  const privacyMode = useDerived(() => settingsStore.settings.privacyMode)
  function togglePrivacy(): void {
    void settingsStore.update({
      privacyMode: !privacyMode.value
    })
  }

  // 打码范围
  const settingsOpen = useCell(false)
  const isAccount = useDerived(() => props.scope === 'account', [props.scope])
  const options = useDerived(
    () => (isAccount.value ? ACCOUNT_PRIVACY_OPTIONS : KEY_PRIVACY_OPTIONS),
    [props.scope]
  )
  const defaults = useDerived<string[]>(
    () => (isAccount.value ? DEFAULT_ACCOUNT_PRIVACY_FIELDS : DEFAULT_KEY_PRIVACY_FIELDS),
    [props.scope]
  )
  /** 每一项都可自由勾选或取消，包括账号的邮箱与 API Key 的 Key */
  const selected = useDerived<string[]>(() => {
    const s = settingsStore.settings
    return [...((isAccount.value ? s.accountPrivacyFields : s.keyPrivacyFields) ?? defaults.value)]
  }, [props.scope])
  const isDefault = useDerived(
    () =>
      selected.value.length === defaults.value.length && defaults.value.every((f) => selected.value.includes(f)),
    [props.scope]
  )

  /** 写回时按选项顺序排好，存下来的值稳定，便于比较 */
  function save(next: string[]): void {
    const wanted = new Set(next)
    const ordered = options.value.map((o) => o.value).filter((v) => wanted.has(v))
    void settingsStore.update(
      isAccount.value
        ? {
            accountPrivacyFields: ordered as typeof DEFAULT_ACCOUNT_PRIVACY_FIELDS
          }
        : {
            keyPrivacyFields: ordered as typeof DEFAULT_KEY_PRIVACY_FIELDS
          }
    )
  }
  return (
    <Space.Compact size={props.size}>
      <Button
        size={props.size}
        type={privacyMode.value ? 'primary' : 'default'}
        icon={privacyMode.value ? <EyeInvisibleOutlined /> : <EyeOutlined />}
        onClick={() => togglePrivacy()}
      >
        {privacyMode.value ? t('components.privacyOn') : t('components.privacyOff')}
      </Button>
      <Popover
        open={settingsOpen.value}
        trigger="click"
        placement="bottomRight"
        getPopupContainer={bodyPopupContainer}
        title={
          <div className="privacy-title">
            <span>{t('components.privacyFields')}</span>
            <Button
              type="link"
              size="small"
              disabled={isDefault.value}
              onClick={() => {
                save(defaults.value)
              }}
            >
              {t('components.privacyRestoreDefault')}
            </Button>
          </div>
        }
        content={
          <div className="privacy-panel">
            <Checkbox.Group
              value={selected.value}
              className="privacy-options"
              onChange={(v) => save(v.map(String))}
            >
              {options.value.map((o) => (
                <Checkbox key={o.value} value={o.value}>
                  {o.label}
                </Checkbox>
              ))}
            </Checkbox.Group>
          </div>
        }
        onOpenChange={(event) => {
          settingsOpen.value = event
        }}
      >
        <Button
          size={props.size}
          type={privacyMode.value ? 'primary' : 'default'}
          title={t('components.privacySettings')}
          aria-label={t('components.privacySettings')}
          icon={<SettingOutlined />}
        />
      </Popover>
    </Space.Compact>
  )
})
