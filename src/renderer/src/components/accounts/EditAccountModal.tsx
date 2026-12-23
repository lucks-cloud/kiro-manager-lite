import { message, Modal, Form, Input, Row, Col } from 'antd'
import { useFormState, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import RegionSelect from '@/components/common/RegionSelect'
import { t } from '@/i18n'
import { getAccountsStore } from '@/stores/accounts'
import { DEFAULT_REGION } from '@shared/regions'
import type { Account } from '@shared/types'

type Props = {
  account: Account | null

  onClose: () => void
}

export default observer(function EditAccountModal(props: Props) {
  const accountsStore = getAccountsStore()
  const form = useFormState({
    nickname: '',
    note: '',
    password: '',
    refreshToken: '',
    clientId: '',
    clientSecret: '',
    region: DEFAULT_REGION
  })
  useChange(
    props.account,
    (account) => {
      if (!account) return
      form.nickname = account.nickname ?? ''
      form.note = account.note ?? ''
      form.password = account.password ?? ''
      form.refreshToken = account.credentials.refreshToken ?? ''
      form.clientId = account.credentials.clientId ?? ''
      form.clientSecret = account.credentials.clientSecret ?? ''
      form.region = account.credentials.region ?? DEFAULT_REGION
    },
    true
  )
  function submit(): void {
    const account = props.account
    if (!account) return
    if (!form.refreshToken.trim()) return void message.warning(t('accountForms.editRefreshTokenRequired'))
    const current = account.credentials
    const credentials = {
      ...current,
      refreshToken: form.refreshToken.trim(),
      clientId: form.clientId.trim() || undefined,
      clientSecret: form.clientSecret.trim() || undefined,
      region: form.region.trim() || DEFAULT_REGION
    }
    const changed = credentials.refreshToken !== current.refreshToken ||
      credentials.clientId !== (current.clientId || undefined) ||
      credentials.clientSecret !== (current.clientSecret || undefined) ||
      credentials.region !== (current.region || DEFAULT_REGION)
    accountsStore.updateAccount(account.id, {
      nickname: form.nickname.trim() || undefined,
      note: form.note.trim() || undefined,
      password: form.password.trim() || undefined,
      credentials,
      ...(changed ? { modelCount: undefined } : {})
    })
    message.success(t('accountForms.editSaved'))
    props.onClose()
  }
  return (
    <Modal
      open={!!props.account}
      title={t('accountForms.editTitle')}
      width="580px"
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={() => submit()}
      onCancel={() => {
        props.onClose()
      }}
    >
      <Form layout="vertical">
        <Form.Item label={t('common.email')}>
          <Input value={props.account?.email} disabled />
        </Form.Item>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label={t('accountForms.nickname')}>
              <Input
                value={form.nickname}
                allowClear
                onChange={(event) => {
                  form.nickname = event.target.value
                }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label={t('accountForms.registerPassword')}>
              <Input
                value={form.password}
                allowClear
                onChange={(event) => {
                  form.password = event.target.value
                }}
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label={t('common.note')}>
          <Input.TextArea
            value={form.note}
            rows={2}
            allowClear
            onChange={(event) => {
              form.note = event.target.value
            }}
          />
        </Form.Item>
        <Form.Item label="Refresh Token">
          <Input.TextArea
            value={form.refreshToken}
            rows={3}
            onChange={(event) => {
              form.refreshToken = event.target.value
            }}
          />
        </Form.Item>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="Client ID">
              <Input
                value={form.clientId}
                allowClear
                onChange={(event) => {
                  form.clientId = event.target.value
                }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Client Secret">
              <Input.Password
                value={form.clientSecret}
                allowClear
                onChange={(event) => {
                  form.clientSecret = event.target.value
                }}
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label={t('accountForms.region')}>
          <RegionSelect
            value={form.region}
            onValueChange={(event) => {
              form.region = event
            }}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
})
