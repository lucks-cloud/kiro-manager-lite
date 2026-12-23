import { message, Button, Modal, Collapse, Alert, Tooltip, Space, BorderBeam, type BorderBeamItem } from 'antd'
import { memo, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Selector } from '@/state/cell'
import { useCell, useDerived, useChange, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './TestOutputPanel.css'
import { CopyOutlined, FileSearchOutlined, RightOutlined } from '@ant-design/icons'
import ChatAttemptHeader from './ChatAttemptHeader'
import ChatFrameList, { type FrameView } from './ChatFrameList'
import ChatAttemptList from './ChatAttemptList'
import { handleMarkdownClick, renderMarkdown } from '@/utils/markdown'
import { t } from '@/i18n'
import type { ChatRawAttempt, ChatRawTrace } from '@shared/types'

const streamBeam: BorderBeamItem[] = [
  {
    color: [
      { color: '#1677ff', percent: 0 },
      { color: '#36cfc9', percent: 52 },
      { color: '#95de64', percent: 100 }
    ]
  }
]

type Props = {
  /** 已收到的回复文本 */
  output: Selector<string>
  thinking: Selector<string>
  thinkingDone: boolean
  running: boolean

  /** 还没有回复文本时显示的灰色提示 */
  hint: string

  /** 全部尝试的原始返回；没有（还没测、或在发请求前就失败了）时不显示按钮 */
  raw?: ChatRawTrace | null
}

type ThinkingStatus = 'active' | 'complete' | 'interrupted'

function nearBottom(viewport: HTMLElement): boolean {
  return viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 12
}

// 只在正文换行或 Markdown 排版改变尺寸时跟随，用户向上翻阅时保留阅读位置。
function followResponse(content: HTMLDivElement | null) {
  const viewport = content?.parentElement
  if (!content || !viewport) return
  let following = true
  const onScroll = () => {
    following = nearBottom(viewport)
  }
  const resize = new ResizeObserver(() => {
    if (following) viewport.scrollTop = viewport.scrollHeight
  })
  viewport.addEventListener('scroll', onScroll)
  resize.observe(content)
  return () => {
    resize.disconnect()
    viewport.removeEventListener('scroll', onScroll)
  }
}

const ThinkingBlock = observer(function ThinkingBlock({
  thinking, status
}: Pick<Props, 'thinking'> & { status: ThinkingStatus }) {
  const active = status === 'active'
  const [expanded, setExpanded] = useState(active)
  const id = useId()
  const viewport = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  useChange(active, (value) => setExpanded(value))
  const text = expanded ? thinking.value : ''
  useLayoutEffect(() => {
    const el = viewport.current
    if (el && active && expanded && follow.current) el.scrollTop = el.scrollHeight
  }, [active, expanded, text])

  return (
    <div className="thinking-block">
      <button
        type="button"
        className="thinking-toggle"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => {
          follow.current = true
          setExpanded(!expanded)
        }}
      >
        <RightOutlined aria-hidden />
        <span aria-live="polite">
          {active ? t('components.testThinking') : status === 'complete'
            ? t('components.testThinkingDone')
            : t('components.testThinkingInterrupted')}
        </span>
      </button>
      <div
        ref={viewport}
        id={id}
        className="thinking-text"
        data-streaming={active || undefined}
        hidden={!expanded}
        onScroll={({ currentTarget: el }) => {
          follow.current = nearBottom(el)
        }}
      >
        {text}
        {active && expanded ? <span className="cursor" /> : null}
      </div>
    </div>
  )
})

// 流式接收时只更新文本节点，结束后对整段回复排版一次。
const OutputText = observer(function OutputText({ output, running }: Pick<Props, 'output' | 'running'>) {
  const text = output.value
  const finished = running ? '' : text
  const [rendered, setRendered] = useState<{ source: string; html: string }>()
  useTaskEffect(() => {
    if (!finished) return
    let active = true
    void renderMarkdown(finished, { reply: true })
      .then((html) => {
        if (active && html) setRendered({ source: finished, html })
      })
      .catch(() => {
        // 加载或解析失败时保留可复制的纯文本。
      })
    return () => {
      active = false
    }
  }, [finished])

  if (rendered?.source !== finished) return <div ref={followResponse} className="output-text">{text}</div>
  return (
    <div
      ref={followResponse}
      className="output-text markdown"
      onClick={handleMarkdownClick}
      onAuxClick={(event) => {
        if (event.button === 1) handleMarkdownClick(event)
      }}
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  )
})

// 由折叠面板在首次展开时格式化，切换事件帧或凭据显示时复用。
const RequestBody = memo(function RequestBody({ body }: { body: ChatRawAttempt['requestBody'] }) {
  return <pre className="raw-pre mono">{JSON.stringify(body, null, 2)}</pre>
})

export default observer(function TestOutputPanel(props: Props) {
  const open = useCell(false)
  /** 事件帧的查看方式：精简（折叠文本帧）/ 逐帧列表 / 整段 JSON */
  const view = useCell<FrameView>('brief')
  const attempts = useDerived<ChatRawAttempt[]>(() => props.raw?.attempts ?? [], [props.raw])
  const hasOutput = useDerived(() => !!props.output.value, [props.output])
  const hasThinking = useDerived(() => !!props.thinking.value.trimStart(), [props.thinking])
  /** 没出字就结束了（失败、中止）：正文位置直接列每一次请求的结果，它本身就是这次测活的响应 */
  const showAttempts = useDerived(
    () => !props.running && !hasOutput.value && attempts.value.length > 0,
    [props.running, props.output, props.raw]
  )
  /** 打开时展开的那一次：默认是最后一次（它决定了这次测活的结论），点失败列表时是被点的那次 */
  const activeKeys = useCell<string[]>([])
  const pendingKey = useRef<number | null>(null)
  useChange(open.value, (value) => {
    if (!value) return
    const index = pendingKey.current ?? attempts.value.length - 1
    pendingKey.current = null
    activeKeys.value = index >= 0 ? [String(index)] : []
  })

  /** 打开弹窗并展开第 index 次请求 */
  function showAttempt(index: number): void {
    pendingKey.current = index
    open.value = true
  }

  /** 凭证头默认打码：只留末 4 位，保留 Bearer 前缀 */
  function maskAuth(value: string): string {
    return value.replace(
      /^(Bearer\s+)?(.*)$/i,
      (_m, scheme: string | undefined, token: string) =>
        `${scheme ?? ''}${token.length > 8 ? `****${token.slice(-4)}` : '****'}`
    )
  }
  const isAuthHeader = (name: string): boolean => /^authorization$/i.test(name)

  /** 已点击、明文显示凭证的请求序号；弹窗每次打开都重新全部隐藏 */
  const revealed = useCell(new Set<number>())
  useChange(open.value, (value) => {
    if (value) revealed.value = new Set()
  })
  function toggleReveal(index: number): void {
    const next = new Set(revealed.value)
    next.has(index) ? next.delete(index) : next.add(index)
    revealed.value = next
  }

  /** 请求头逐行；凭证那一行单独标出来，渲染时让它可点击切换明文 / 打码 */
  function requestHeaderRows(
    attempt: ChatRawAttempt,
    index: number
  ): {
    name: string
    value: string
    auth: boolean
  }[] {
    const show = revealed.value.has(index)
    return Object.entries(attempt.requestHeaders ?? {}).map(([name, value]) => {
      const auth = isAuthHeader(name)
      return {
        name,
        value: auth && !show ? maskAuth(value) : value,
        auth
      }
    })
  }
  function headerLines(headers: Record<string, string>): string {
    return Object.entries(headers)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n')
  }

  /** 非 2xx 的响应体：是 JSON 就排版一下，否则原样 */
  function prettyBody(body: string): string {
    try {
      return JSON.stringify(JSON.parse(body), null, 2)
    } catch {
      return body
    }
  }

  /** 弹窗顶部一句话结论 */
  const summary = useDerived(() => {
    const list = attempts.value
    const last = list.at(-1)
    if (!last) return ''
    const result =
      last.outcome === 'success'
        ? t('components.testSummarySuccess')
        : last.outcome === 'cancelled'
          ? t('components.testSummaryCancelled')
          : t('components.testSummaryError', {
              error: last.error ?? t('components.testUnknownReason')
            })
    return list.length > 1
      ? t('components.testSummaryMulti', {
          count: list.length,
          result
        })
      : result
  }, [props.raw])
  function copyAll(): void {
    if (!props.raw) return
    // 没点开眼睛的那几次，复制出去的凭证同样打码
    const safe: ChatRawTrace = {
      attempts: attempts.value.map((attempt, index) => {
        if (revealed.value.has(index)) return attempt
        const headers: Record<string, string> = {}
        for (const [name, value] of Object.entries(attempt.requestHeaders ?? {})) {
          headers[name] = isAuthHeader(name) ? maskAuth(value) : value
        }
        return {
          ...attempt,
          requestHeaders: headers
        }
      })
    }
    window.api.writeClipboard(JSON.stringify(safe, null, 2))
    message.success(t('components.testCopied'))
  }
  return (
    <>
      <BorderBeam items={props.running ? streamBeam : []} duration={4}>
        <div className="test-output-panel panel">
          <div className="panel-head">
            <span className="panel-title">{t('components.testPanelTitle')}</span>
            {attempts.value.length && !props.running ? (
              <Button
                type="link"
                size="small"
                icon={<FileSearchOutlined />}
                className="panel-action"
                onClick={() => {
                  open.value = true
                }}
              >
                {t('components.testViewRaw')}
              </Button>
            ) : null}
          </div>
          <div className="panel-body">
            {hasThinking.value ? (
              <ThinkingBlock
                thinking={props.thinking}
                status={props.thinkingDone || hasOutput.value ? 'complete' : props.running ? 'active' : 'interrupted'}
              />
            ) : null}
            {hasOutput.value ? (
              <OutputText output={props.output} running={props.running} />
            ) : showAttempts.value ? (
              <ChatAttemptList attempts={attempts.value} onSelect={showAttempt} />
            ) : !hasThinking.value ? (
              <div className="muted">{props.hint}</div>
            ) : null}
            {props.running && (!hasThinking.value || hasOutput.value) ? <span className="cursor" /> : null}
          </div>
        </div>
      </BorderBeam>
      <Modal
        className="test-output-panel-dialog"
        open={open.value}
        title={t('components.testRawTitle')}
        centered
        width={900}
        footer={null}
        onCancel={() => {
          open.value = false
        }}
      >
        <div className="raw">
          <div className="raw-top muted">{summary.value}</div>
          <Collapse
            activeKey={activeKeys.value}
            onChange={(event) => {
              activeKeys.value = event
            }}
            items={attempts.value.map((attempt, i) => {
              const headers = requestHeaderRows(attempt, i)
              return {
                key: String(i),
                label: <ChatAttemptHeader attempt={attempt} index={i} />,
                children: (
                  <>
                    <div className="raw-meta mono">POST {attempt.url}</div>
                    {attempt.error && attempt.outcome !== 'success' ? (
                      <Alert
                        type={attempt.outcome === 'cancelled' ? 'info' : 'error'}
                        title={attempt.error}
                        showIcon
                        className="raw-error"
                      />
                    ) : null}
                    <div className="raw-section">{t('components.testRequestHeaders')}</div>
                    <div className="raw-pre mono">
                      {headers.length
                        ? headers.map((row) => (
                            <div key={row.name} className="hdr-row">
                              {row.auth ? (
                                <>
                                  {row.name}:{' '}
                                  <Tooltip
                                    title={
                                      revealed.value.has(i)
                                        ? t('components.testHideAuth')
                                        : t('components.testShowAuth')
                                    }
                                  >
                                    <span
                                      role="button"
                                      className="auth-value"
                                      onClick={() => {
                                        toggleReveal(i)
                                      }}
                                    >
                                      {row.value}
                                    </span>
                                  </Tooltip>
                                </>
                              ) : (
                                <>
                                  {row.name}: {row.value}
                                </>
                              )}
                            </div>
                          ))
                        : t('components.parenNone')}
                    </div>
                    <div className="raw-section">{t('components.testRequestParams')}</div>
                    <RequestBody body={attempt.requestBody} />
                    {!attempt.status ? (
                      <div className="muted raw-note">{t('components.testNoResponseNote')}</div>
                    ) : (
                      <>
                        <div className="raw-section">{t('components.testResponseHeaders')}</div>
                        <pre className="raw-pre mono">
                          {headerLines(attempt.headers) || t('components.parenNone')}
                        </pre>
                        {attempt.body !== undefined ? (
                          <>
                            <div className="raw-section">{t('components.testResponseBody')}</div>
                            <pre className="raw-pre mono">
                              {attempt.body ? prettyBody(attempt.body) : t('components.parenEmpty')}
                            </pre>
                          </>
                        ) : (
                          <ChatFrameList
                            value={view.value}
                            frames={attempt.frames}
                            truncated={attempt.truncated}
                            onValueChange={(event) => {
                              view.value = event
                            }}
                          />
                        )}
                      </>
                    )}
                  </>
                )
              }
            })}
          />
        </div>
        <Space style={{ width: '100%', justifyContent: 'flex-end', marginTop: '16px' }}>
          <Button icon={<CopyOutlined />} onClick={() => copyAll()}>
            {t('components.testCopyJson')}
          </Button>
          <Button
            type="primary"
            onClick={() => {
              open.value = false
            }}
          >
            {t('common.close')}
          </Button>
        </Space>
      </Modal>
    </>
  )
})
