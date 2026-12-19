import clsx from 'clsx'
import { message, Modal, ConfigProvider, Form, Row, Col, Input, Button, Checkbox, Select } from 'antd'
import { useRef } from 'react'
import { useDerived, useFormState, useCell, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './RelayProviderModal.css'
import { ThunderboltOutlined } from '@ant-design/icons'
import { locale, t } from '@/i18n'
import { getRelayStore } from '@/stores/relay'
import { RELAY_PROTOCOLS } from '@shared/relayModels'
import { RELAY_PROTOCOL_LABEL } from '@/components/proxy/clientMeta'
import RelayModelTable from './RelayModelTable'
import RelayModelPicker from './RelayModelPicker'
import { isHttpUrl, latencyDetail, latencyLevel, latencyText } from './relayFormat'
import {
  fillRowFromMeta,
  findRowProblem,
  isBlankRow,
  modelsFromRows,
  newRow,
  rowsFromModels,
  type ModelRow
} from './relayModelRows'
import type {
  RelayFetchedModel,
  RelayLatencyResult,
  RelayModelMeta,
  RelayModelMetaResult,
  RelayProtocol,
  RelayProvider,
  RelayProviderInput
} from '@shared/types'

/** provider 为 null 表示新建 */

type Props = {
  provider: RelayProvider | null

  onClose: () => void
  onSaved?: (id: string) => void
}

export default observer(function RelayProviderModal(props: Props) {
  const relayStore = getRelayStore()
  const editing = useDerived(() => !!props.provider, [props.provider])
  const form = useFormState({
    name: props.provider?.name ?? '',
    note: props.provider?.note ?? '',
    websiteUrl: props.provider?.websiteUrl ?? '',
    apiKey: props.provider?.apiKey ?? '',
    baseUrl: props.provider?.baseUrl ?? '',
    // 新建时默认全选：绝大多数中转站三种协议都支持，少勾一个反而会把能用的客户端挡在外面
    protocols: (props.provider?.protocols.length
      ? [...props.provider.protocols]
      : [...RELAY_PROTOCOLS]) as RelayProtocol[]
  })

  /** 模型列表的行；每次改动都整份换掉（见 RelayModelTable 的 patch） */
  const rows = useCell<ModelRow[]>(() => rowsFromModels(props.provider?.models ?? []))

  /**
   * 默认模型记的是行（key）而不是模型 id：改这一行的实际请求模型时默认模型跟着走，
   * 不会因为 id 变了就被清掉；保存时再换成这一行的 id。
   */
  const defaultKey = useCell<string | undefined>(
    () => rows.value.find((row) => row.id === props.provider?.defaultModel)?.key
  )

  /** 请求地址的测速：拿表单里正在填的地址去试 */
  const testingUrl = useCell(false)
  const urlLatency = useCell<RelayLatencyResult | null>(null)

  /** 各字段的校验错误，提交时统一算；用户改了对应字段就清掉，不让红字一直挂着 */
  const errors = useFormState<Record<'name' | 'apiKey' | 'baseUrl' | 'websiteUrl' | 'protocols', string>>({
    name: '',
    apiKey: '',
    baseUrl: '',
    websiteUrl: '',
    protocols: ''
  })
  /** 模型列表里没过校验的那一行 */
  const modelError = useCell<{
    key: string
    text: string
  } | null>(null)
  useChange(form.name, () => (errors.name = ''))
  useChange(form.apiKey, () => (errors.apiKey = ''))
  useChange(form.websiteUrl, () => (errors.websiteUrl = ''))
  useChange(form.protocols.length, () => (errors.protocols = ''))
  useChange(form.baseUrl, () => {
    errors.baseUrl = ''
    // 地址改了，上一次的测速结果就不是这个地址的了
    urlLatency.value = null
  })
  useChange(rows.value, (list) => {
    modelError.value = null
    // 删除默认模型时清空选择，保存时回退到首个可用模型。
    if (defaultKey.value && !list.some((row) => row.key === defaultKey.value)) defaultKey.value = undefined
  })
  const protocolOptions = useDerived(() =>
    RELAY_PROTOCOLS.map((value) => ({
      value,
      label: RELAY_PROTOCOL_LABEL[value]
    }))
  )

  /** 默认模型下拉：列出填了实际请求模型的行，起了显示名的把名字也带上，方便认 */
  const defaultOptions = useDerived(
    () =>
      rows.value
        .filter((row) => row.id.trim())
        .map((row) => {
          const id = row.id.trim()
          const name = row.name.trim()
          return {
            value: row.key,
            label: name && name !== id ? `${name} (${id})` : id
          }
        }),
    [props.provider]
  )
  const firstModelId = useDerived(() => rows.value.find((row) => row.id.trim())?.id.trim() ?? '', [props.provider])
  /** 默认模型那一行的实际请求模型被清空时下拉里没有它，按没选显示，不把行 key 露出来 */
  const defaultSelect = {
    get value() {
      return defaultOptions.value.some((o) => o.value === defaultKey.value) ? defaultKey.value : undefined
    },
    set value(key) {
      defaultKey.value = key
    }
  }
  function checkBaseUrl(): string {
    const baseUrl = form.baseUrl.trim()
    if (!baseUrl) return t('relay.baseUrlRequired')
    if (!isHttpUrl(baseUrl)) return t('relay.baseUrlInvalid')
    return ''
  }

  /** 校验模型列表：只报第一处问题，把那一行滚到看得见的地方并标红 */
  const tableRef = useRef<{ reveal(key: string): void }>(null)
  function checkModels(): boolean {
    const problem = findRowProblem(rows.value)
    if (!problem) return true
    modelError.value = {
      key: problem.key,
      text:
        problem.kind === 'missing'
          ? t('relay.modelRowMissingId', {
              row: problem.row
            })
          : t('relay.modelRowDuplicate', {
              row: problem.row,
              model: problem.id
            })
    }
    tableRef.current?.reveal(problem.key)
    return false
  }
  function validate(): boolean {
    errors.name = form.name.trim() ? '' : t('relay.nameRequired')
    errors.apiKey = form.apiKey.trim() ? '' : t('relay.apiKeyRequired')
    errors.baseUrl = checkBaseUrl()
    const site = form.websiteUrl.trim()
    errors.websiteUrl = site && !isHttpUrl(site) ? t('relay.websiteInvalid') : ''
    errors.protocols = form.protocols.length ? '' : t('relay.protocolsRequired')
    const modelsOk = checkModels()
    return modelsOk && !Object.values(errors).some(Boolean)
  }

  // 测速

  async function testUrl(): Promise<void> {
    errors.baseUrl = checkBaseUrl()
    if (errors.baseUrl) return
    testingUrl.value = true
    try {
      urlLatency.value = await relayStore.testUrl(form.baseUrl.trim())
    } finally {
      testingUrl.value = false
    }
  }

  // 获取模型、选择模型、补全参数
  const fetching = useCell(false)
  /** 上一次获取 / 选择的结果，显示在模型列表标题下面；失败时原样给出原因 */
  const fetchNote = useCell<{
    type: 'success' | 'warning' | 'error'
    text: string
  } | null>(null)
  /** 这次打开表单后从供应商取到的模型；null 表示还没取过 */
  const fetched = useCell<RelayFetchedModel[] | null>(null)
  const pickerOpen = useCell(false)

  /**
   * 查到的模型资料，按 id。中转站的 /v1/models 只给 id，上下文、档位这些由主进程查 models.dev 与本机 Kiro 列表。
   * 选择器展示的摘要和应用选择时自动填充的参数都来自这里。
   */
  const metadata = useCell<Record<string, RelayModelMeta>>({})
  const metaLoading = useCell(false)
  /** models.dev 这次没拿到时的说明 */
  const metaNote = useCell('')
  /** 正在进行的资料查询：「应用」要等它查完再补空格 */
  const metaPending = useRef<Promise<void> | null>(null)
  const applyingMeta = useCell(false)

  /* 请求地址变化时清除关联的供应商资料。 */
  useChange(form.baseUrl, () => {
    metadata.value = {}
  })
  function devNote(result: RelayModelMetaResult): string {
    if (!result.modelsDevError) return ''
    return result.modelsDevAt
      ? t('relay.metaDevStale', {
          error: result.modelsDevError,
          at: new Date(result.modelsDevAt).toLocaleString(locale.value)
        })
      : t('relay.metaDevMissing', {
          error: result.modelsDevError
        })
  }

  /** 查还没查过的那些 id；查不到的不记，下次再查（主进程有缓存，很快） */
  async function lookup(ids: string[]): Promise<void> {
    const want = [...new Set(ids.map((id) => id.trim()).filter((id) => id && !(id in metadata.value)))]
    if (!want.length) return
    metaLoading.value = true
    try {
      const result = await relayStore.modelMetadata({
        baseUrl: form.baseUrl.trim(),
        ids: want
      })
      metadata.value = {
        ...metadata.value,
        ...result.metadata
      }
      metaNote.value = devNote(result)
    } finally {
      metaLoading.value = false
    }
  }

  /** 按勾选结果增删模型，保留用户编辑的名称和上下文，同步补充模型资料。 */
  async function fetchModels(): Promise<void> {
    errors.baseUrl = checkBaseUrl()
    errors.apiKey = form.apiKey.trim() ? '' : t('relay.apiKeyRequired')
    errors.protocols = form.protocols.length ? '' : t('relay.protocolsRequired')
    if (errors.baseUrl || errors.apiKey || errors.protocols) return
    fetching.value = true
    fetchNote.value = null
    try {
      const { data, error } = await relayStore.fetchModels({
        baseUrl: form.baseUrl.trim(),
        apiKey: form.apiKey.trim(),
        protocols: RELAY_PROTOCOLS.filter((p) => form.protocols.includes(p))
      })
      if (!data) {
        fetchNote.value = {
          type: 'error',
          text: t('relay.fetchModelsError', {
            error: error ?? ''
          })
        }
        return
      }
      if (!data.models.length) {
        fetchNote.value = {
          type: 'warning',
          text: t('relay.fetchModelsEmpty')
        }
        return
      }
      fetched.value = data.models
      fetchNote.value = {
        type: 'success',
        text: t('relay.fetchModelsResult', {
          count: data.models.length
        })
      }
      pickerOpen.value = true
      metaPending.current = lookup([...data.models.map((m) => m.id), ...rows.value.map((row) => row.id)])
    } finally {
      fetching.value = false
    }
  }

  /** 选择器的「应用」：移除取消勾选的，新勾选的按供应商返回的顺序接在末尾，再按查到的资料补空格 */
  async function applyPick(selection: { add: string[]; remove: string[] }): Promise<void> {
    const removed = new Set(selection.remove)
    const names = new Map(fetched.value?.map((m) => [m.id, m.name]))
    const added = selection.add.map((id) =>
      newRow({
        id,
        name: names.get(id)
      })
    )
    const retained = rows.value.filter((row) => !isBlankRow(row) && !removed.has(row.id.trim()))
    rows.value = [
      ...retained.map((row) => {
        // 仅补充缺失或等于 ID 的显示名，保留用户自定义名称。
        const name = names.get(row.id.trim())
        return name && (!row.name.trim() || row.name.trim() === row.id.trim())
          ? {
              ...row,
              name
            }
          : row
      }),
      ...added
    ]
    fetchNote.value = {
      type: 'success',
      text: t('relay.pickApplied', {
        added: selection.add.length,
        removed: selection.remove.length
      })
    }
    if (!rows.value.length) return
    // 应用时也补齐已选模型的缺失参数。资料查询未结束时可以继续编辑，保存前等待本次补齐。
    const selected = new Map(rows.value.map((row) => [row.key, row.id.trim()]))
    applyingMeta.value = true
    try {
      await metaPending.current
      rows.value = rows.value.map((row) => {
        const id = row.id.trim()
        return selected.get(row.key) === id ? fillRowFromMeta(row, metadata.value[id]) : row
      })
    } finally {
      applyingMeta.value = false
    }
  }

  // 保存

  async function submit(): Promise<void> {
    if (!validate()) return
    const models = modelsFromRows(rows.value)
    const defaultRow = rows.value.find((row) => row.key === defaultKey.value)
    const defaultModel = defaultRow?.id.trim()
    const input: RelayProviderInput = {
      name: form.name.trim(),
      note: form.note.trim() || undefined,
      websiteUrl: form.websiteUrl.trim() || undefined,
      apiKey: form.apiKey.trim(),
      baseUrl: form.baseUrl.trim(),
      // 按固定顺序存，供应商卡片上的协议标签顺序才稳定
      protocols: RELAY_PROTOCOLS.filter((p) => form.protocols.includes(p)),
      models,
      defaultModel: defaultModel && models.some((m) => m.id === defaultModel) ? defaultModel : undefined
    }
    if (props.provider) input.id = props.provider.id
    const id = await relayStore.saveProvider(input)
    if (!id) return
    message.success(
      editing.value
        ? t('relay.providerSaved', {
            name: input.name
          })
        : t('relay.providerAdded', {
            name: input.name
          })
    )
    props.onSaved?.(id)
    props.onClose()
  }
  return (
    <Modal
      className="relay-provider-modal"
      open
      centered
      width={1100}
      title={
        editing.value
          ? t('relay.editProviderTitle', {
              name: props.provider?.name ?? ''
            })
          : t('relay.addProviderTitle')
      }
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={applyingMeta.value || relayStore.busy === 'save'}
      mask={{ closable: false }}
      onOk={() => submit()}
      onCancel={() => {
        props.onClose()
      }}
    >
      <ConfigProvider componentSize="middle">
        <div className="provider-scroll">
          <Form layout="vertical" className="provider-form">
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  label={t('relay.fieldName')}
                  required
                  validateStatus={errors.name ? 'error' : ''}
                  help={errors.name || undefined}
                >
                  <Input
                    value={form.name}
                    maxLength={40}
                    placeholder={t('relay.namePlaceholder')}
                    onChange={(event) => {
                      form.name = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item label={t('common.note')}>
                  <Input
                    value={form.note}
                    maxLength={80}
                    placeholder={t('relay.notePlaceholder')}
                    onChange={(event) => {
                      form.note = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  label={t('relay.fieldWebsite')}
                  validateStatus={errors.websiteUrl ? 'error' : ''}
                  help={errors.websiteUrl || undefined}
                >
                  <Input
                    value={form.websiteUrl}
                    placeholder={t('relay.websitePlaceholder')}
                    onChange={(event) => {
                      form.websiteUrl = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  label="API Key"
                  required
                  validateStatus={errors.apiKey ? 'error' : ''}
                  help={errors.apiKey || undefined}
                >
                  <Input.Password
                    value={form.apiKey}
                    placeholder={t('relay.apiKeyPlaceholder')}
                    autoComplete="off"
                    onChange={(event) => {
                      form.apiKey = event.target.value
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item
              label={t('relay.fieldBaseUrl')}
              required
              validateStatus={errors.baseUrl ? 'error' : ''}
              help={errors.baseUrl || undefined}
              extra={
                urlLatency.value ? (
                  <span className={clsx('latency', latencyLevel(urlLatency.value))}>
                    {latencyText(urlLatency.value)}{' '}
                    <span className="muted">· {latencyDetail(urlLatency.value)}</span>
                  </span>
                ) : (
                  <span>{t('relay.baseUrlHint')}</span>
                )
              }
            >
              <div className="inline-row">
                <Input
                  value={form.baseUrl}
                  placeholder="https://your-api-endpoint.com"
                  onChange={(event) => {
                    form.baseUrl = event.target.value
                  }}
                />
                <Button loading={testingUrl.value} icon={<ThunderboltOutlined />} onClick={() => testUrl()}>
                  {t('relay.testLatency')}
                </Button>
              </div>
            </Form.Item>
            <Form.Item
              label={t('relay.fieldProtocols')}
              validateStatus={errors.protocols ? 'error' : ''}
              help={errors.protocols || undefined}
              extra={errors.protocols ? undefined : t('relay.protocolsHint')}
            >
              <Checkbox.Group
                value={form.protocols}
                options={protocolOptions.value}
                onChange={(event) => {
                  form.protocols = event
                }}
              />
            </Form.Item>
            <RelayModelTable
              ref={tableRef}
              rows={rows.value}
              fetching={fetching.value || applyingMeta.value}
              fetched={!!fetched.value}
              fetchNote={fetchNote.value}
              error={modelError.value}
              onFetch={fetchModels}
              onPick={() => {
                pickerOpen.value = true
              }}
              onRowsChange={(event) => {
                rows.value = event
              }}
            />
            <Form.Item
              label={t('relay.fieldDefaultModel')}
              extra={t('relay.defaultModelHint')}
              className="last-item"
            >
              <Select
                value={defaultSelect.value}
                options={defaultOptions.value}
                showSearch={{ optionFilterProp: 'label' }}
                allowClear
                placeholder={
                  firstModelId.value
                    ? t('relay.defaultModelPlaceholder', {
                        model: firstModelId.value
                      })
                    : t('relay.noModels')
                }
                disabled={!defaultOptions.value.length}
                onChange={(event) => {
                  defaultSelect.value = event
                }}
              />
            </Form.Item>
          </Form>
        </div>
      </ConfigProvider>
      <RelayModelPicker
        open={pickerOpen.value}
        models={fetched.value ?? []}
        configuredIds={rows.value.map((row) => row.id)}
        fetching={fetching.value}
        metadata={metadata.value}
        metaLoading={metaLoading.value}
        metaNote={metaNote.value}
        onApply={applyPick}
        onRefresh={fetchModels}
        onOpenChange={(event) => {
          pickerOpen.value = event
        }}
      />
    </Modal>
  )
})
