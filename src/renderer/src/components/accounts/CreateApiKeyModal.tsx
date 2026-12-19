import {
  type TableColumnsType,
  message,
  Modal,
  Form,
  Row,
  Col,
  Input,
  Button,
  Result,
  Spin,
  Table,
  Alert
} from 'antd'
import { useCell, useDerived, useInitialLoad, useSnapshot } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './CreateApiKeyModal.css'
import { CopyOutlined, DeleteOutlined, KeyOutlined, ReloadOutlined } from '@ant-design/icons'
import AddApiKeyModal from '@/components/keys/AddApiKeyModal'
import { t } from '@/i18n'
import { displayEmail } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { formatFullDateTime } from '@/utils/format'
import { toPlain } from '@/utils/ipc'
import { applyControlResult, randomKeyName } from '@/utils/accountApiKey'
import { freshAccount } from '@/utils/freshAccount'
import { confirmDanger, copyText } from '@/utils/ui'
import { errorMessage } from '@shared/errors'
import type { Account, AccountApiKeyItem, CreateApiKeyResult } from '@shared/types'

type Props = {
  account: Account

  onClose: () => void
}

/** 明文弹窗要压在管理弹窗之上，添加弹窗再压在它之上 */
const FRESH_MODAL_Z_INDEX = 1100

export default observer(function CreateApiKeyModal(props: Props) {
  const { maskAccount } = getPrivacy()
  const label = useCell('')
  const creating = useCell(false)
  const loading = useCell(false)
  /** 是否已成功加载过一次：首次加载只显示加载态，加载成功后才显示标题与表格 */
  const loaded = useCell(false)
  const listError = useCell('')
  const keys = useSnapshot<AccountApiKeyItem[]>([])
  /**
   * 刚生成的 Key，完整明文只存在这里。
   * 它对应的弹窗一关就置空，之后列表里只剩前缀，与上游「只给一次」的行为一致。
   */
  const freshKey = useCell<CreateApiKeyResult | null>(null)
  /** 「添加到 API Key 管理」弹窗 */
  const addOpen = useCell(false)

  const email = useDerived(() => displayEmail(props.account.email, maskAccount('email')), [props.account])
  const columns: TableColumnsType<AccountApiKeyItem> = [
    {
      title: t('accountForms.name'),
      dataIndex: 'label',
      key: 'label',
      width: 130,
      ellipsis: true,
      render: (_, record) => <span title={record.label}>{record.label || '-'}</span>
    },
    {
      title: t('accountForms.apiKeyPrefixColumn'),
      key: 'key',
      render: (_, record) => <span className="mono key-text">{record.keyPrefix}…</span>
    },
    {
      title: t('accountForms.createdAt'),
      key: 'createdAt',
      width: 160,
      render: (_, record) => <span className="muted mono">{formatFullDateTime(record.createdAt)}</span>
    },
    {
      title: t('accountForms.apiKeyActions'),
      key: 'action',
      width: 64,
      align: 'center',
      render: (_, record) => (
        <Button
          type="text"
          size="small"
          danger
          loading={deletingId.value === record.keyId}
          disabled={creating.value || loading.value || (!!deletingId.value && deletingId.value !== record.keyId)}
          title={t('common.delete')}
          icon={<DeleteOutlined />}
          onClick={() => {
            removeKey(record)
          }}
        />
      )
    }
  ]

  /** 正在删除的 keyId，用于该行按钮的加载态 */
  const deletingId = useCell('')

  /** 正在为账号续期 Token，首次加载的文案据此切换 */
  const refreshingToken = useCell(false)

  /**
   * 控制面要未过期的 accessToken，过期时上游回 400 AccessDeniedException "Invalid token"。
   * 和测活弹窗一样，每次请求前按需续期一次（见 utils/freshAccount），续期失败按错误抛出。
   */
  function freshTarget(): Promise<Account> {
    return freshAccount(props.account, (refreshing) => (refreshingToken.value = refreshing))
  }
  async function loadList(): Promise<void> {
    if (loading.value) return
    loading.value = true
    try {
      const account = await freshTarget()
      const res = await window.api.listAccountApiKeys(toPlain(account))
      if (!res.success || !res.data) {
        listError.value = res.error || t('accountForms.apiKeyListFailed')
        return
      }
      listError.value = ''
      keys.value = res.data.keys
      loaded.value = true
      applyControlResult(account, res.data)
    } catch (cause) {
      listError.value = errorMessage(cause)
    } finally {
      loading.value = false
    }
  }
  async function submit(): Promise<void> {
    if (creating.value || deletingId.value || loading.value) return
    // 名称非必填：留空则用时间戳随机名提交
    const name = label.value.trim() || randomKeyName()
    creating.value = true
    try {
      // 响应式代理无法结构化克隆，过 IPC 前先剥成普通对象
      const account = await freshTarget()
      const res = await window.api.createAccountApiKey(toPlain(account), name)
      if (!res.success || !res.data) return void message.error(res.error || t('accountForms.apiKeyCreateFailed'))
      const data = res.data
      applyControlResult(account, data)
      label.value = ''
      freshKey.value = data

      // 响应已有完整行时直接插入，缺少可删除的 ID 或原列表未加载才补查。
      const rowId = data.apiKeyId
      if (!rowId || !loaded.value || listError.value) {
        await loadList()
        return
      }
      keys.value = [
        {
          keyId: rowId,
          label: data.label,
          keyPrefix: data.keyPrefix || data.apiKey.slice(0, 12),
          createdAt: data.createdAt
        },
        ...keys.value.filter((item) => item.keyId !== rowId)
      ]
    } catch (cause) {
      message.error(errorMessage(cause))
    } finally {
      creating.value = false
    }
  }

  /** 删除成功后只移除对应行 */
  function removeKey(record: AccountApiKeyItem): void {
    confirmDanger({
      title: t('accountForms.apiKeyDeleteTitle'),
      content: t('accountForms.apiKeyDeleteConfirm', {
        name: record.label || record.keyPrefix
      }),
      okText: t('accountForms.apiKeyDeleteOk'),
      okButtonProps: {
        type: 'primary',
        danger: true
      },
      onOk: async () => {
        if (creating.value || deletingId.value || loading.value) return
        deletingId.value = record.keyId
        try {
          const account = await freshTarget()
          const res = await window.api.deleteAccountApiKey(toPlain(account), record.keyId)
          if (!res.success) return void message.error(res.error || t('accountForms.apiKeyDeleteFailed'))
          if (res.data) applyControlResult(account, res.data)
          keys.value = keys.value.filter((item) => item.keyId !== record.keyId)
          message.success(t('accountForms.apiKeyDeleted'))
        } catch (cause) {
          message.error(errorMessage(cause))
        } finally {
          deletingId.value = ''
        }
      }
    })
  }
  function copyFresh(): void {
    if (!freshKey.value) return
    copyText(freshKey.value.apiKey, t('accountForms.apiKeyFullCopied'))
  }

  /** 关闭明文弹窗即丢弃完整 Key（顶部提示已说明只显示这一次） */
  function closeFresh(): void {
    freshKey.value = null
  }
  useInitialLoad(loadList)
  return (
    <>
      <Modal
        className="create-api-key-modal-content"
        open
        title={t('accountForms.apiKeyTitle', {
          email: email.value
        })}
        centered
        width="780px"
        footer={null}
        wrapClassName="api-key-modal"
        onCancel={() => {
          props.onClose()
        }}
      >
        <div className="modal-body">
          <Form layout="vertical" className="create-form">
            <Row gutter={12} align="bottom">
              <Col span={18}>
                <Form.Item label={t('accountForms.apiKeyNameLabel')}>
                  <Input
                    value={label.value}
                    placeholder={t('accountForms.apiKeyNamePlaceholder')}
                    maxLength={64}
                    allowClear
                    onPressEnter={submit}
                    onChange={(event) => {
                      label.value = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item label=" ">
                  <Button
                    type="primary"
                    block
                    loading={creating.value}
                    disabled={loading.value || !!deletingId.value}
                    onClick={() => submit()}
                  >
                    {t('accountForms.apiKeyCreate')}
                  </Button>
                </Form.Item>
              </Col>
            </Row>
          </Form>
          {listError.value ? (
            <div className="table-area table-area-error">
              <Result
                status="error"
                title={t('accountForms.apiKeyListFailed')}
                subTitle={listError.value}
                extra={
                  <Button
                    type="primary"
                    loading={loading.value}
                    disabled={creating.value || !!deletingId.value}
                    icon={<ReloadOutlined />}
                    onClick={() => loadList()}
                  >
                    {t('common.retry')}
                  </Button>
                }
              />
            </div>
          ) : !loaded.value ? (
            <div className="table-area table-area-error">
              <Spin
                spinning
                description={
                  refreshingToken.value ? t('accountForms.renewingToken') : t('accountForms.loadingDots')
                }
              />
            </div>
          ) : (
            <>
              <div className="list-head">
                <span className="list-title">
                  {t('accountForms.apiKeyListTitle', {
                    count: keys.value.length
                  })}
                </span>
                <Button
                  type="text"
                  size="small"
                  loading={loading.value}
                  disabled={creating.value || !!deletingId.value}
                  icon={<ReloadOutlined />}
                  onClick={() => loadList()}
                >
                  {t('common.refresh')}
                </Button>
              </div>
              <div className="table-area">
                <Table<AccountApiKeyItem>
                  columns={columns}
                  dataSource={keys.value}
                  rowKey="keyId"
                  size="small"
                  loading={loading.value}
                  pagination={false}
                  locale={{
                    emptyText: (
                      <span className="muted">
                        {loading.value ? t('accountForms.loadingDots') : t('accountForms.apiKeyEmpty')}
                      </span>
                    )
                  }}
                />
              </div>
            </>
          )}
          <div className="modal-foot">
            <Button
              type="primary"
              onClick={() => {
                props.onClose()
              }}
            >
              {t('common.done')}
            </Button>
          </div>
        </div>
      </Modal>
      {freshKey.value ? (
        <Modal
          className="create-api-key-modal-content"
          open
          title={t('accountForms.apiKeyCreatedTitle')}
          centered
          width="560px"
          zIndex={FRESH_MODAL_Z_INDEX}
          footer={
            <div className="fresh-footer">
              <Button
                icon={<KeyOutlined />}
                onClick={() => {
                  addOpen.value = true
                }}
              >
                {t('accountForms.apiKeyAddToManager')}
              </Button>
              <span className="footer-spacer" />
              <Button onClick={() => closeFresh()}>{t('common.close')}</Button>
              <Button type="primary" icon={<CopyOutlined />} onClick={() => copyFresh()}>
                {t('accountForms.apiKeyCopy')}
              </Button>
            </div>
          }
          onCancel={() => closeFresh()}
        >
          <Alert type="warning" showIcon description={t('accountForms.apiKeyShowOnce')} />
          <div className="fresh-rows">
            <div className="fresh-row">
              <span className="fresh-label muted">{t('accountForms.name')}</span>
              <span className="fresh-value">{freshKey.value.label || '-'}</span>
            </div>
            <div className="fresh-row">
              <span className="fresh-label muted">{t('accountForms.createdAt')}</span>
              <span className="fresh-value mono">{formatFullDateTime(freshKey.value.createdAt)}</span>
            </div>
            <div className="fresh-row">
              <span className="fresh-label muted">{t('accountForms.region')}</span>
              <span className="fresh-value mono">{freshKey.value.region}</span>
            </div>
            <div className="fresh-row">
              <span className="fresh-label muted">API Key</span>
              <div className="key-box mono">{freshKey.value.apiKey}</div>
            </div>
          </div>
        </Modal>
      ) : null}
      {addOpen.value && freshKey.value ? (
        <AddApiKeyModal
          initialKey={freshKey.value.apiKey}
          initialRegion={freshKey.value.region}
          zIndex={FRESH_MODAL_Z_INDEX + 100}
          onClose={() => {
            addOpen.value = false
          }}
        />
      ) : null}
    </>
  )
})
