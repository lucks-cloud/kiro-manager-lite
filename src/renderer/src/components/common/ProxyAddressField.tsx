import { WifiOutlined } from '@ant-design/icons'
import { Button, Flex, Input, Space, message } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import { useCell } from '@/state/hooks'
import { getSettingsStore } from '@/stores/settings'
import { lazyComponent } from '@/utils/lazyComponent'

const ProxyTestModal = lazyComponent(() => import('./ProxyTestModal'))

export default observer(function ProxyAddressField() {
  const store = getSettingsStore()
  const draft = useCell<string | null>(null)
  const saving = useCell(false)
  const open = useCell(false)
  const saved = store.settings.proxyUrl?.trim() ?? ''
  const value = draft.value ?? saved
  const canTest = !saving.value && !!saved && value.trim() === saved

  async function save(): Promise<void> {
    if (saving.value) return
    saving.value = true
    try {
      const ok = await store.update({ proxyUrl: value.trim() })
      if (ok) {
        draft.value = null
        message.success(t('settings.proxySaved'))
      } else {
        message.error(t('settings.proxySaveFailed'))
      }
    } catch {
      message.error(t('settings.proxySaveFailed'))
    } finally {
      saving.value = false
    }
  }

  return (
    <Flex wrap gap={8} align="center">
      <Space.Compact style={{ maxWidth: '100%' }}>
        <Input
          className="proxy-url-input"
          autoComplete="off"
          value={value}
          disabled={saving.value}
          placeholder="http://127.0.0.1:7890"
          style={{ width: 300, minWidth: 0 }}
          onChange={(event) => { draft.value = event.target.value }}
        />
        <Button type="primary" loading={saving.value} onClick={save}>
          {t('common.save')}
        </Button>
      </Space.Compact>
      {canTest && (
        <Button
          className="proxy-test-button"
          icon={<WifiOutlined />}
          onPointerDown={ProxyTestModal.preloadOnPress}
          onClick={() => { open.value = true }}
        >
          {t('settings.testConnection')}
        </Button>
      )}
      {canTest && open.value && <ProxyTestModal onClose={() => { open.value = false }} />}
    </Flex>
  )
})
