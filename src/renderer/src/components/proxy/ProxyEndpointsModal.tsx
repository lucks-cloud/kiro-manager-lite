import { message, Modal, Tooltip, Button, Input, Tag, Spin, Alert } from 'antd'
import { Fragment } from 'react'
import { useDerived, useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import I18nT from '@/i18n/I18nT'
import './ProxyEndpointsModal.css'
import { ApiOutlined, CopyOutlined, LoadingOutlined, PlayCircleOutlined, SendOutlined } from '@ant-design/icons'
import { t } from '@/i18n'
import { copyText } from '@/utils/ui'
type Method = 'GET' | 'POST'
/** 各家的鉴权头不一样，复制出来的 curl 要用对应那家的写法才能直接粘进文档对照 */
type AuthStyle = 'bearer' | 'anthropic' | 'gemini' | 'none'
interface Endpoint {
  id: string
  method: Method
  /** 列表里展示的路径（Gemini 那条带通配符） */
  path: string
  desc: string
  group: 'api' | 'admin'
  auth: AuthStyle
  /** 实际请求的路径 */
  requestPath: () => string
  sample?: () => Record<string, unknown>
}

type Props = {
  baseUrl: string
  apiKey: string

  /** 示例请求里用的模型；取界面上设的默认模型，保证真能跑通 */
  model: string
  running: boolean

  onClose: () => void
}

export default observer(function ProxyEndpointsModal(props: Props) {
  const chatMessages = [
    {
      role: 'user',
      get content() {
        return t('proxyUi.samplePrompt')
      }
    }
  ]
  const ENDPOINTS: Endpoint[] = [
    {
      id: 'openai',
      method: 'POST',
      path: '/v1/chat/completions',
      get desc() {
        return t('proxyUi.endpointOpenAi')
      },
      group: 'api',
      auth: 'bearer',
      requestPath: () => '/v1/chat/completions',
      sample: () => ({
        model: props.model,
        messages: chatMessages,
        stream: false
      })
    },
    {
      id: 'responses',
      method: 'POST',
      path: '/v1/responses',
      desc: 'OpenAI Responses',
      group: 'api',
      auth: 'bearer',
      requestPath: () => '/v1/responses',
      sample: () => ({
        model: props.model,
        input: t('proxyUi.samplePrompt'),
        stream: false
      })
    },
    {
      id: 'messages',
      method: 'POST',
      path: '/v1/messages',
      get desc() {
        return t('proxyUi.endpointClaude')
      },
      group: 'api',
      auth: 'anthropic',
      requestPath: () => '/v1/messages',
      sample: () => ({
        model: props.model,
        max_tokens: 1024,
        messages: chatMessages,
        stream: false
      })
    },
    {
      id: 'anthropic',
      method: 'POST',
      path: '/anthropic/v1/messages',
      desc: 'Claude Code',
      group: 'api',
      auth: 'anthropic',
      requestPath: () => '/anthropic/v1/messages',
      sample: () => ({
        model: props.model,
        max_tokens: 1024,
        messages: chatMessages,
        stream: false
      })
    },
    {
      id: 'count',
      method: 'POST',
      path: '/v1/messages/count_tokens',
      get desc() {
        return t('proxyUi.endpointCountTokens')
      },
      group: 'api',
      auth: 'anthropic',
      requestPath: () => '/v1/messages/count_tokens',
      sample: () => ({
        model: props.model,
        messages: chatMessages
      })
    },
    {
      id: 'models',
      method: 'GET',
      path: '/v1/models',
      get desc() {
        return t('proxyUi.endpointModels')
      },
      group: 'api',
      auth: 'bearer',
      requestPath: () => '/v1/models'
    },
    {
      id: 'gemini',
      method: 'POST',
      path: '/v1beta/models/*:generateContent',
      get desc() {
        return t('proxyUi.endpointGemini')
      },
      group: 'api',
      auth: 'gemini',
      requestPath: () => `/v1beta/models/${props.model}:generateContent`,
      sample: () => ({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: t('proxyUi.samplePrompt')
              }
            ]
          }
        ]
      })
    },
    {
      id: 'gemini-models',
      method: 'GET',
      path: '/v1beta/models',
      get desc() {
        return t('proxyUi.endpointGeminiModels')
      },
      group: 'api',
      auth: 'gemini',
      requestPath: () => '/v1beta/models'
    },
    {
      id: 'health',
      method: 'GET',
      path: '/health',
      get desc() {
        return t('proxyUi.endpointHealth')
      },
      group: 'api',
      auth: 'none',
      requestPath: () => '/health'
    },
    {
      id: 'admin-stats',
      method: 'GET',
      path: '/admin/stats',
      get desc() {
        return t('proxyUi.endpointAdminStats')
      },
      group: 'admin',
      auth: 'bearer',
      requestPath: () => '/admin/stats'
    },
    {
      id: 'admin-accounts',
      method: 'GET',
      path: '/admin/accounts',
      get desc() {
        return t('proxyUi.endpointAdminAccounts')
      },
      group: 'admin',
      auth: 'bearer',
      requestPath: () => '/admin/accounts'
    },
    {
      id: 'admin-logs',
      method: 'GET',
      path: '/admin/logs',
      get desc() {
        return t('proxyUi.endpointAdminLogs')
      },
      group: 'admin',
      auth: 'bearer',
      requestPath: () => '/admin/logs?limit=20'
    }
  ]
  const groups = useDerived(
    () => [
      {
        title: t('proxyUi.apiEndpoints'),
        items: ENDPOINTS.filter((e) => e.group === 'api')
      },
      {
        title: t('proxyUi.adminApi'),
        items: ENDPOINTS.filter((e) => e.group === 'admin')
      }
    ],
    [props.model]
  )

  // 复制 curl

  /** 单引号在 shell 里要写成 '\'' 才能留在单引号字符串里 */
  function shellQuote(text: string): string {
    return `'${text.replace(/'/g, `'\\''`)}'`
  }
  function authHeader(auth: AuthStyle): string[] {
    const key = props.apiKey || 'YOUR_API_KEY'
    if (auth === 'none') return []
    if (auth === 'anthropic') return [`-H ${shellQuote(`x-api-key: ${key}`)}`]
    if (auth === 'gemini') return [`-H ${shellQuote(`x-goog-api-key: ${key}`)}`]
    return [`-H ${shellQuote(`Authorization: Bearer ${key}`)}`]
  }
  function curlOf(endpoint: Endpoint, body?: string): string {
    const parts = [`curl -X ${endpoint.method} ${shellQuote(`${props.baseUrl}${endpoint.requestPath()}`)}`]
    parts.push(...authHeader(endpoint.auth))
    if (endpoint.method === 'POST') {
      parts.push(`-H ${shellQuote('Content-Type: application/json')}`)
      const payload = body ?? JSON.stringify(endpoint.sample?.() ?? {})
      // 压成一行：多行 JSON 粘到终端里容易被当成多条命令
      let compact = payload
      try {
        compact = JSON.stringify(JSON.parse(payload))
      } catch {
        // 用户改坏了 JSON 就原样给出去，让 curl 自己报错
      }
      parts.push(`-d ${shellQuote(compact)}`)
    }
    return parts.join(' \\\n  ')
  }
  function copyCurl(endpoint: Endpoint): void {
    const body = selected.value?.id === endpoint.id ? requestBody.value : undefined
    copyText(curlOf(endpoint, body), t('proxyUi.curlCopied'))
  }

  // 模拟请求

  const selected = useCell<Endpoint | null>(null)
  const requestBody = useCell('')
  const sending = useCell(false)
  const response = useCell<{
    status: number
    statusText: string
    durationMs: number
    contentType: string
    body: string
    raw: string
    formatted: boolean
    truncated: boolean
  } | null>(null)
  const sendError = useCell('')
  function select(endpoint: Endpoint): void {
    if (selected.value?.id === endpoint.id) return
    selected.value = endpoint
    requestBody.value = endpoint.sample ? JSON.stringify(endpoint.sample(), null, 2) : ''
    response.value = null
    sendError.value = ''
  }
  async function send(endpoint?: Endpoint): Promise<void> {
    if (endpoint) select(endpoint)
    const target = selected.value
    if (!target) return
    if (!props.running) return void message.warning(t('proxyUi.proxyNotRunning'))
    if (target.method === 'POST') {
      try {
        JSON.parse(requestBody.value || '{}')
      } catch {
        return void message.error(t('proxyUi.invalidJsonBody'))
      }
    }
    sending.value = true
    response.value = null
    sendError.value = ''
    try {
      const res = await window.api.tryProxyEndpoint({
        method: target.method,
        path: target.requestPath(),
        body: target.method === 'POST' ? requestBody.value || '{}' : undefined
      })
      if (!res.success || !res.data) sendError.value = res.error || t('proxyUi.requestFailed')
      else response.value = res.data
    } finally {
      sending.value = false
    }
  }
  const prettyBody = useDerived(() => response.value?.body ?? '')
  const statusColor = useDerived(() => {
    const code = response.value?.status ?? 0
    if (code >= 200 && code < 300) return 'success'
    if (code === 429) return 'warning'
    return 'error'
  })
  const currentResponse = response.value
  return (
    <Modal
      className="proxy-endpoints-modal"
      open
      centered
      width="min(1400px, 92vw)"
      footer={null}
      title={
        <span className="title">
          <ApiOutlined />
          {t('proxyUi.apiEndpoints')}
        </span>
      }
      onCancel={() => {
        props.onClose()
      }}
    >
      <div className="body">
        <div className="list">
          {groups.value.map((group) => (
            <Fragment key={group.title}>
              <div className="group-title">{group.title}</div>
              {group.items.map((endpoint) => (
                <div
                  key={endpoint.id}
                  role="button"
                  tabIndex={0}
                  className={clsx('row', {
                    active: selected.value?.id === endpoint.id
                  })}
                  onClick={() => {
                    select(endpoint)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    select(endpoint)
                  }}
                >
                  <span className={clsx('method', endpoint.method.toLowerCase())}>{endpoint.method}</span>
                  <span className="row-main">
                    <span className="mono path">{endpoint.path}</span>
                    <span className="muted desc">{endpoint.desc}</span>
                  </span>
                  <span
                    className="row-actions"
                    onClick={(event) => {
                      event.stopPropagation()
                    }}
                  >
                    <Tooltip title={t('proxyUi.copyCurl')}>
                      <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => {
                          copyCurl(endpoint)
                        }}
                      />
                    </Tooltip>
                    <Tooltip title={t('proxyUi.simulateRequest')}>
                      <Button
                        type="text"
                        size="small"
                        disabled={sending.value}
                        icon={
                          sending.value && selected.value?.id === endpoint.id ? (
                            <LoadingOutlined />
                          ) : (
                            <PlayCircleOutlined />
                          )
                        }
                        onClick={() => {
                          send(endpoint)
                        }}
                      />
                    </Tooltip>
                  </span>
                </div>
              ))}
            </Fragment>
          ))}
        </div>
        <div className="panel">
          {!selected.value ? (
            <div className="placeholder muted">
              <ApiOutlined />
              <I18nT keypath="proxyUi.endpointPlaceholder" components={{ icon: <PlayCircleOutlined /> }} />
            </div>
          ) : (
            <>
              <div className="req-line">
                <span className={clsx('method', selected.value.method.toLowerCase())}>
                  {selected.value.method}
                </span>
                <span className="mono req-url">
                  {props.baseUrl}
                  {selected.value.requestPath()}
                </span>
                <Button
                  type="primary"
                  size="small"
                  loading={sending.value}
                  icon={<SendOutlined />}
                  onClick={() => {
                    send()
                  }}
                >
                  {t('proxyUi.send')}
                </Button>
              </div>
              {selected.value.method === 'POST' ? (
                <>
                  <div className="section-title">{t('proxyUi.requestBody')}</div>
                  <Input.TextArea
                    value={requestBody.value}
                    autoSize={{
                      minRows: 8,
                      maxRows: 16
                    }}
                    spellCheck="false"
                    className="mono editor"
                    onChange={(event) => {
                      requestBody.value = event.target.value
                    }}
                  />
                </>
              ) : (
                <div className="muted get-hint">{t('proxyUi.getNoBody')}</div>
              )}
              <div className="section-title">
                {t('proxyUi.response')}{' '}
                {currentResponse ? (
                  <>
                    <Tag variant="filled" color={statusColor.value} className="mini-tag">
                      {currentResponse.status} {currentResponse.statusText}
                    </Tag>
                    <span className="muted">{currentResponse.durationMs}ms</span>
                    {currentResponse.contentType ? (
                      <span className="muted">· {currentResponse.contentType.split(';')[0]}</span>
                    ) : null}
                    <Button
                      type="text"
                      size="small"
                      icon={<CopyOutlined />}
                      className="copy-resp"
                      onClick={() => {
                        copyText(
                          currentResponse.raw,
                          currentResponse.truncated ? t('proxyUi.fullResponseCopied') : t('proxyUi.responseCopied')
                        )
                      }}
                    />
                  </>
                ) : null}
              </div>
              <div className="response">
                {sending.value ? (
                  <div className="resp-loading">
                    <Spin size="large" />
                    <span className="muted">{t('proxyUi.waitingResponse')}</span>
                  </div>
                ) : sendError.value ? (
                  <Alert type="error" showIcon title={sendError.value} />
                ) : currentResponse ? (
                  <pre className="mono resp-body">{prettyBody.value}</pre>
                ) : (
                  <span className="muted resp-empty">{t('proxyUi.notSent')}</span>
                )}
              </div>
              {currentResponse?.truncated ? (
                <div className="muted trunc">{t('proxyUi.responseTruncated')}</div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </Modal>
  )
})
