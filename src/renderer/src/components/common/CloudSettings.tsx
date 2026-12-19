import { message, Form, Switch, Modal, Tag, Alert } from 'antd'
import { useSnapshot, useDerived, useCell, useChanges } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './CloudSettings.css'
import { CLOUD_TEST_FAILED, cloudMode, type CloudConfirmation } from '@shared/cloud'
import { getSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'
import CloudAddressSelect from './CloudAddressSelect'

export default observer(function CloudSettings() {
  const store = getSettingsStore()
  const pending = useSnapshot<CloudConfirmation>()
  const direct = useDerived(() => {
    const origin = pending.value?.origin
    if (!origin) return false
    const preset = cloudMode(origin)
    return preset === 'direct' || (preset === 'custom' && store.settings.cloudCustomModes?.[origin] === 'direct')
  })
  const saving = useCell(false)
  const failure = useCell('')
  useChanges([store.settings.cloudUrl, store.settings.cloudEnabled] as const, () => {
    pending.value = undefined
  })
  function ask(origin: string): void {
    if (saving.value || pending.value) return
    // 重新选中已启用的当前地址不改变任何设置，无需再次确认。
    if (store.settings.cloudEnabled && origin === store.settings.cloudUrl) return
    failure.value = ''
    pending.value = {
      origin,
      previous: store.settings.cloudUrl,
      wasEnabled: store.settings.cloudEnabled
    }
  }
  function toggle(checked: unknown): void {
    if (checked) ask(store.settings.cloudUrl)
    else if (!pending.value) void save(null)
  }
  async function save(confirmation: typeof pending.value | null): Promise<void> {
    if (saving.value || confirmation === undefined) return
    saving.value = true
    failure.value = ''
    try {
      await store.setCloudEnabled(confirmation)
      pending.value = undefined
    } catch (error) {
      const reason =
        error instanceof Error && error.message === CLOUD_TEST_FAILED
          ? t('settings.cloudFailed')
          : t('settings.cloudToggleFailed')
      if (pending.value) failure.value = reason
      else message.error(reason)
    } finally {
      saving.value = false
    }
  }
  return (
    <>
      <Form.Item label={t('settings.cloudEnabled')}>
        <Switch
          aria-label={t('settings.cloudEnabled')}
          checked={store.settings.cloudEnabled}
          loading={saving.value}
          className="cloud-enable"
          onChange={toggle}
        />
      </Form.Item>
      <Form.Item label={t('settings.cloudUrl')}>
        <CloudAddressSelect disabled={saving.value} onSelect={ask} />
      </Form.Item>
      <Modal
        open={!!pending.value}
        title={t('settings.cloudConfirmTitle')}
        okText={t('settings.cloudAcknowledge')}
        okButtonProps={{
          danger: true
        }}
        cancelText={t('common.cancel')}
        confirmLoading={saving.value}
        cancelButtonProps={{
          disabled: saving.value
        }}
        closable={!saving.value}
        keyboard={!saving.value}
        focusable={{ focusTriggerAfterClose: false }}
        width={560}
        centered
        destroyOnHidden
        mask={{ closable: !saving.value }}
        onCancel={() => {
          pending.value = undefined
        }}
        onOk={() => {
          save(pending.value)
        }}
      >
        {pending.value ? (
          <div className="cloud-consent">
            <div>{t('settings.cloudScope')}</div>
            <div className="cloud-destination">
              <strong dir="ltr">{pending.value.origin}</strong>
              <Tag color={direct.value ? 'purple' : 'blue'}>
                {direct.value ? t('settings.cloudDirect') : t('settings.cloudRelay')}
              </Tag>
            </div>
            <div className="cloud-mode-description">
              {direct.value ? t('settings.cloudDirectHint') : t('settings.cloudRelayHint')}
            </div>
            {failure.value ? <Alert type="error" showIcon title={failure.value} /> : null}
          </div>
        ) : null}
      </Modal>
    </>
  )
})
