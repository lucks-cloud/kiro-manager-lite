import { useRef } from 'react'
import { type InputRef, message, Select, Button, Tag, Modal, Alert, Form, Input } from 'antd'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './CloudAddressSelect.css'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { CLOUD_PRESETS, CLOUD_TEST_FAILED, DEFAULT_CLOUD_URL, type CloudMode, cloudMode, cloudOrigin } from '@shared/cloud'
import { getSettingsStore } from '@/stores/settings'
import { bodyPopupContainer } from '@/utils/ui'
import { t } from '@/i18n'
type DialogMode = 'add' | 'edit' | 'delete'

type Props = {
  disabled: boolean

  onSelect: (origin: string) => void
}

export default observer(function CloudAddressSelect(props: Props) {
  const store = getSettingsStore()

  // 预设地址模式已知；自定义地址用加入时探测并持久化的模式，缺失时按中继显示。
  function modeOf(value: string): CloudMode {
    const preset = cloudMode(value)
    if (preset !== 'custom') return preset
    return store.settings.cloudCustomModes?.[value] === 'direct' ? 'direct' : 'relay'
  }
  const dropdownOpen = useCell(false)
  const modalOpen = useCell(false)
  const mode = useCell<DialogMode>('add')
  const original = useCell('')
  const deleting = useDerived(() => mode.value === 'delete')
  const modalTitle = useDerived(() => {
    if (deleting.value) return t('settings.cloudDelete')
    return mode.value === 'edit' ? t('settings.cloudEdit') : t('settings.cloudAdd')
  })
  const addressInput = useRef<InputRef>(null)
  const draft = useCell('')
  const saving = useCell(false)
  const testing = useCell(false)
  const saveError = useCell('')
  const options = useDerived(() => [
    {
      key: 'official',
      label: t('settings.cloudOfficial'),
      options: CLOUD_PRESETS.map((value) => ({
        value,
        label: value
      }))
    },
    {
      key: 'custom',
      label: (
        <div className="cloud-custom-group">
          <span>{t('settings.cloudCustom')}</span>
          <Button
            type="link"
            size="small"
            icon={<PlusOutlined />}
            className="cloud-add"
            onMouseDown={(event) => {
              event.preventDefault()
              event.stopPropagation()
            }}
            onClick={(event) => {
              event.stopPropagation()
              openDialog('add')
            }}
          >
            {t('common.add')}
          </Button>
        </div>
      ),
      options: store.settings.cloudCustomUrls.map((value) => ({
        value,
        label: value
      }))
    }
  ])
  const origin = useDerived(() => cloudOrigin(draft.value))
  const inputError = useDerived(() => {
    if (!draft.value) return ''
    if (!origin.value) return t('settings.cloudInvalid')
    if (origin.value === original.value) return ''
    if (CLOUD_PRESETS.includes(origin.value) || store.settings.cloudCustomUrls.includes(origin.value)) {
      return t('settings.cloudDuplicate')
    }
    return ''
  })
  const canSubmit = useDerived(
    () => deleting.value || (!!origin.value && origin.value !== original.value && !inputError.value)
  )
  function openDialog(action: DialogMode, url = ''): void {
    dropdownOpen.value = false
    mode.value = action
    original.value = url
    draft.value = url
    saveError.value = ''
    modalOpen.value = true
  }

  // select 在重新选中当前地址时也会触发。确认前不改变选择框显示的生效地址。
  function select(url: unknown): void {
    dropdownOpen.value = false
    if (typeof url === 'string' && !props.disabled && !saving.value && !testing.value && !modalOpen.value) {
      props.onSelect(url)
    }
  }
  async function save(): Promise<void> {
    if (saving.value || !modalOpen.value || !canSubmit.value) return
    const action = mode.value
    saveError.value = ''
    saving.value = true
    try {
      if (action === 'delete')
        await store.saveCloudUrl({
          action,
          url: original.value
        })
      else if (action === 'edit')
        await store.saveCloudUrl({
          action,
          url: original.value,
          replacement: origin.value!
        })
      else
        await store.saveCloudUrl({
          action,
          url: origin.value!
        })
      modalOpen.value = false
      message.success(action === 'delete' ? t('settings.cloudDeleted') : t('settings.cloudSaved'))
    } catch (error) {
      const reason =
        error instanceof Error && error.message === CLOUD_TEST_FAILED
          ? t('settings.cloudAddressCheckFailed')
          : action === 'delete'
            ? t('settings.cloudDeleteFailed')
            : t('settings.cloudSaveFailed')
      saveError.value = reason
    } finally {
      saving.value = false
    }
  }
  async function test(): Promise<void> {
    if (testing.value || saving.value) return
    testing.value = true
    try {
      const res = await window.api.testCloud(store.settings.cloudUrl)
      if (res.success)
        message.success(
          t('settings.cloudConnected', {
            ms: res.data ?? 0
          })
        )
      else message.error(t('settings.cloudFailed'))
    } catch {
      message.error(t('settings.cloudFailed'))
    } finally {
      testing.value = false
    }
  }
  return (
    <>
      <div className="cloud-controls">
        <Select
          value={store.settings.cloudUrl}
          open={dropdownOpen.value && !modalOpen.value && !props.disabled}
          options={options.value}
          showSearch={false}
          showAction={['focus']}
          virtual={false}
          getPopupContainer={bodyPopupContainer}
          disabled={props.disabled || saving.value || testing.value}
          optionRender={({ label, value }) =>
            typeof value === 'string' ? (
              <div className="cloud-option">
                <span title={value} className="cloud-option-url">
                  {label}
                </span>
                {modeOf(value) === 'direct' ? (
                  <Tag color="purple">{t('settings.cloudDirect')}</Tag>
                ) : (
                  <Tag color="blue">{t('settings.cloudRelay')}</Tag>
                )}
                {!CLOUD_PRESETS.includes(value) ? (
                  <div
                    className="cloud-actions"
                    onMouseDown={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                    }}
                    onClick={(event) => {
                      event.stopPropagation()
                    }}
                    onKeyDown={(event) => {
                      event.stopPropagation()
                    }}
                  >
                    <Button
                      type="text"
                      size="small"
                      title={t('common.edit')}
                      aria-label={t('common.edit')}
                      icon={<EditOutlined />}
                      className="cloud-edit"
                      onClick={(event) => {
                        event.stopPropagation()
                        openDialog('edit', value)
                      }}
                    />
                    <Button
                      type="text"
                      size="small"
                      danger
                      title={t('common.delete')}
                      aria-label={t('common.delete')}
                      icon={<DeleteOutlined />}
                      className="cloud-delete"
                      onClick={(event) => {
                        event.stopPropagation()
                        openDialog('delete', value)
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              label
            )
          }
          style={{ width: '320px', maxWidth: '100%' }}
          onSelect={select}
          onOpenChange={(event) => {
            dropdownOpen.value = event
          }}
        />
        <Button disabled={props.disabled || saving.value} loading={testing.value} onClick={() => test()}>
          {t('settings.testConnection')}
        </Button>
      </div>
      <Modal
        open={modalOpen.value}
        centered
        destroyOnHidden
        focusable={{ focusTriggerAfterClose: false }}
        afterOpenChange={(opened) => {
          if (opened) addressInput.current?.focus()
        }}
        title={modalTitle.value}
        okText={deleting.value ? t('common.delete') : saving.value ? t('settings.cloudTesting') : t('common.save')}
        confirmLoading={saving.value}
        okButtonProps={{
          danger: deleting.value,
          disabled: !canSubmit.value
        }}
        cancelButtonProps={{
          disabled: saving.value
        }}
        closable={!saving.value}
        keyboard={!saving.value}
        mask={{ closable: !saving.value }}
        onOk={() => save()}
        onCancel={() => {
          modalOpen.value = false
        }}
      >
        {deleting.value ? (
          <div className="cloud-delete-confirm">
            <p>
              {t('settings.cloudDeleteConfirm', {
                url: original.value
              })}
            </p>
            {original.value === store.settings.cloudUrl ? (
              <p>
                {t('settings.cloudDeleteActive', {
                  url: DEFAULT_CLOUD_URL
                })}
              </p>
            ) : null}
            {saveError.value ? <Alert type="error" title={saveError.value} /> : null}
          </div>
        ) : (
          <Form layout="vertical" component={false}>
            <Form.Item
              label={t('settings.cloudUrl')}
              style={{ marginBottom: 0 }}
              validateStatus={inputError.value || saveError.value ? 'error' : undefined}
              help={
                inputError.value ||
                saveError.value ||
                (mode.value === 'edit' ? t('settings.cloudEditHint') : t('settings.cloudAddHint'))
              }
            >
              <Input
                ref={addressInput}
                value={draft.value}
                placeholder="https://relay.example.org"
                autoComplete="off"
                disabled={saving.value}
                className="cloud-url-input"
                onChange={(event) => {
                  draft.value = event.target.value
                  saveError.value = ''
                }}
                onPressEnter={(event) => {
                  event.preventDefault()
                  save()
                }}
              />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </>
  )
})
