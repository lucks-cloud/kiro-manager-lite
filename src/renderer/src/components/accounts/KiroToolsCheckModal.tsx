import { message, Modal, Alert, Descriptions, Space, Button, Spin, Result, Tag } from 'antd'
import { useRef, useEffectEvent } from 'react'
import { useDerived, useCell, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import './KiroToolsCheckModal.css'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CodeOutlined,
  ExclamationCircleFilled,
  SyncOutlined
} from '@ant-design/icons'
import PathMenu from '@/components/common/PathMenu'
import { copyText } from '@/utils/ui'
import {
  crewGuide,
  detectKiroTools,
  kiroCliGuide,
  skipCrewPrompt,
  toolsReady,
  type CliLoginOutcome,
  type InstallGuide
} from '@/utils/kiroToolsCheck'
import { errorMessage } from '@shared/errors'
import { t } from '@/i18n'
import type { KiroToolsInstallInfo } from '@shared/types'
interface GuideBlock {
  title: string
  guide: InstallGuide
  /** 做完之后要干什么 */
  after?: string
}

/** 只列还没就绪的那几项的处理方法 */

type Props = {
  /** cli：只登录 Kiro CLI；all：先登录 Kiro IDE 再登录 Kiro CLI */
  mode: 'cli' | 'all'

  /** 真正的登录动作；校验通过后在弹窗里执行，返回要展示的结果 */
  run: () => Promise<CliLoginOutcome>

  onClose: () => void
}

export default observer(function KiroToolsCheckModal(props: Props) {
  const title = useDerived(
    () => (props.mode === 'all' ? t('accountIo.titleLoginAll') : t('accountIo.titleLoginCli')),
    [props.mode]
  )
  const loading = useCell(true)
  const error = useCell('')
  const info = useCell<KiroToolsInstallInfo | null>(null)

  /** 正在登录 / 登录结果 */
  const loggingIn = useCell(false)
  const outcome = useCell<CliLoginOutcome | null>(null)

  /**
   * 弹窗已关闭。检测中用户就点了关闭时，检测结束后不能再自动开始登录：
   * 关掉弹窗就是不登录了，而且结果已经没处显示。
   */
  const disposed = useRef(false)
  async function startLogin(): Promise<void> {
    loggingIn.value = true
    try {
      outcome.value = await props.run()
    } catch (e) {
      outcome.value = {
        status: 'error',
        title: t('accountIo.cliLoginFailed'),
        alert: {
          type: 'error',
          message: errorMessage(e)
        },
        paths: []
      }
    } finally {
      loggingIn.value = false
    }
  }
  async function check(fresh: boolean): Promise<void> {
    loading.value = true
    error.value = ''
    try {
      const result = await detectKiroTools(fresh)
      if (disposed.current) return
      info.value = result
      if (toolsReady(result)) void startLogin()
    } catch (e) {
      error.value = errorMessage(e)
    } finally {
      loading.value = false
    }
  }
  const initialCheck = useEffectEvent(() => check(false))
  useTaskEffect(() => {
    disposed.current = false
    void initialCheck()
    return () => {
      disposed.current = true
    }
  }, [])

  /** kiro-cli 装了，但从没运行过：还没有凭证库，写不进去 */
  const needsInit = useDerived(() => !!info.value?.kiroCli.installed && !info.value.kiroCli.dbExists)

  /**
   * 初始化命令。用检测到的完整路径：Windows 安装器不会把 kiro-cli 加进 PATH，
   * 新开的 PowerShell 里直接敲 kiro-cli 找不到。
   */
  function initGuide(current: KiroToolsInstallInfo): InstallGuide {
    const bin = current.kiroCli.path || 'kiro-cli'
    const win = current.platform === 'win32'
    const quoted = /\s/.test(bin) ? `"${bin}"` : bin
    return {
      shell: win ? 'PowerShell' : t('accountIo.shellTerminal'),
      // PowerShell 里带引号的路径要用 & 才会被当成命令执行
      command: win ? `& "${bin}" login` : `${quoted} login`,
      note: t('accountIo.initNote'),
      url: kiroCliGuide(current.platform).url
    }
  }

  const guides = useDerived<GuideBlock[]>(() => {
    const current = info.value
    if (!current) return []
    const blocks: GuideBlock[] = []
    if (!current.kiroCli.installed) {
      blocks.push({
        title: t('accountIo.guideInstallCli'),
        guide: kiroCliGuide(current.platform),
        after: t('accountIo.guideInstallCliAfter')
      })
    } else if (!current.kiroCli.dbExists) {
      blocks.push({
        title: t('accountIo.guideInitCli'),
        guide: initGuide(current)
      })
    }
    if (!current.crew.installed) {
      blocks.push({
        title: t('accountIo.guideInstallCrew'),
        guide: crewGuide(current.platform)
      })
    }
    return blocks
  })
  function continueWithoutCrew(): void {
    skipCrewPrompt()
    void startLogin()
  }
  function copyCommand(guide: InstallGuide): void {
    if (guide.command) copyText(guide.command, t('accountIo.commandCopied'))
  }

  /** 「打开所在目录」：主进程只放行 kiro-cli 自己目录下的文件 */
  async function reveal(file: string): Promise<void> {
    const res = await window.api.revealKiroCliFile(file)
    if (!res.success) message.error(res.error || t('accountIo.openDirFailed'))
  }
  function openGuide(guide: InstallGuide): void {
    void window.api.openExternal(guide.url)
  }
  return (
    <Modal
      className="kiro-tools-check-modal"
      open
      centered
      width={outcome.value ? '760px' : '600px'}
      footer={null}
      closable={!loggingIn.value}
      keyboard={!loggingIn.value}
      title={
        outcome.value ? (
          <span className="modal-title">
            {outcome.value.status === 'success' ? (
              <CheckCircleFilled style={{ color: '#52c41a' }} />
            ) : outcome.value.status === 'warning' ? (
              <ExclamationCircleFilled style={{ color: '#faad14' }} />
            ) : (
              <CloseCircleFilled style={{ color: '#ff4d4f' }} />
            )}{' '}
            {outcome.value.title}
          </span>
        ) : (
          <span className="modal-title">
            <CodeOutlined /> {title.value}
          </span>
        )
      }
      mask={{ closable: !loggingIn.value }}
      onCancel={() => {
        props.onClose()
      }}
    >
      {outcome.value ? (
        <div className="result">
          {outcome.value.lead ? (
            <p className="lead">
              {outcome.value.lead.before}
              <strong>{outcome.value.lead.strong}</strong>
              {outcome.value.lead.after}
            </p>
          ) : null}
          {outcome.value.alert ? (
            <Alert
              type={outcome.value.alert.type}
              showIcon
              title={outcome.value.alert.message}
              description={outcome.value.alert.description}
              className="result-alert"
            />
          ) : null}
          {outcome.value.paths.length ? (
            <Descriptions column={1} size="small" className="detail">
              {outcome.value.paths.map((item) => (
                <Descriptions.Item key={item.label} label={item.label}>
                  <PathMenu
                    path={item.path}
                    onReveal={() => {
                      reveal(item.path)
                    }}
                  />
                </Descriptions.Item>
              ))}
            </Descriptions>
          ) : null}
          {outcome.value.tip ? <p className="muted result-tip">{outcome.value.tip}</p> : null}
          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button
              type="primary"
              onClick={() => {
                props.onClose()
              }}
            >
              {t('common.done')}
            </Button>
          </Space>
        </div>
      ) : (
        <div className="modal-body">
          {loading.value || loggingIn.value ? (
            <div className="stage">
              <Spin size="large" />
              <span className="stage-text muted">
                {loggingIn.value
                  ? props.mode === 'all'
                    ? t('accountIo.loggingInAll')
                    : t('accountIo.loggingInCli')
                  : t('accountIo.detecting')}
              </span>
            </div>
          ) : error.value ? (
            <div className="stage">
              <Result
                status="warning"
                title={t('accountIo.detectFailedTitle')}
                subTitle={error.value}
                extra={
                  <Space>
                    <Button onClick={() => startLogin()}>{t('accountIo.skipDetectContinue')}</Button>
                    <Button
                      type="primary"
                      icon={<SyncOutlined />}
                      onClick={() => {
                        check(true)
                      }}
                    >
                      {t('common.retry')}
                    </Button>
                  </Space>
                }
              />
            </div>
          ) : info.value ? (
            <>
              <p className="tip">
                {!info.value.kiroCli.installed
                  ? t('accountIo.tipCliMissing')
                  : needsInit.value
                    ? t('accountIo.tipNeedsInit')
                    : t('accountIo.tipReady')}
              </p>
              <div className="status-list">
                <div className="status-row">
                  <Tag
                    color={!info.value.kiroCli.installed ? 'error' : needsInit.value ? 'warning' : 'success'}
                    variant="filled"
                  >
                    {!info.value.kiroCli.installed
                      ? t('accountIo.statusNotInstalled')
                      : needsInit.value
                        ? t('accountIo.statusNotInitialized')
                        : t('accountIo.statusInstalled')}
                  </Tag>
                  <span className="status-name">{t('accountIo.cliRequired')}</span>
                  {info.value.kiroCli.path ? (
                    <span className="status-path muted">{info.value.kiroCli.path}</span>
                  ) : null}
                </div>
                <div className="status-row">
                  <Tag color={info.value.crew.installed ? 'success' : 'default'} variant="filled">
                    {info.value.crew.installed
                      ? t('accountIo.statusInstalled')
                      : t('accountIo.statusNotInstalled')}
                  </Tag>
                  <span className="status-name">{t('accountIo.crewOptional')}</span>
                  {info.value.crew.path ? <span className="status-path muted">{info.value.crew.path}</span> : null}
                </div>
              </div>
              {guides.value.map((block) => (
                <div key={block.title} className="guide">
                  <div className="guide-title">{block.title}</div>
                  {block.guide.command ? (
                    <>
                      <div className="muted">
                        {t('accountIo.runIn', {
                          shell: block.guide.shell
                        })}
                      </div>
                      <code className="guide-command">{block.guide.command}</code>
                    </>
                  ) : null}
                  {block.guide.note ? <div className="muted">{block.guide.note}</div> : null}
                  {block.after ? <div className="muted">{block.after}</div> : null}
                  <Space size={4} className="guide-links">
                    {block.guide.command ? (
                      <Button
                        size="small"
                        type="link"
                        onClick={() => {
                          copyCommand(block.guide)
                        }}
                      >
                        {t('accountIo.copyCommand')}
                      </Button>
                    ) : null}
                    <Button
                      size="small"
                      type="link"
                      onClick={() => {
                        openGuide(block.guide)
                      }}
                    >
                      {t('accountIo.openWebsite')}
                    </Button>
                  </Space>
                </div>
              ))}
              <div className="footer">
                <Space>
                  <Button
                    onClick={() => {
                      props.onClose()
                    }}
                  >
                    {info.value.kiroCli.installed && !needsInit.value ? t('common.cancel') : t('common.close')}
                  </Button>
                  {!info.value.kiroCli.installed ? (
                    <Button
                      type="primary"
                      icon={<SyncOutlined />}
                      onClick={() => {
                        check(true)
                      }}
                    >
                      {t('accountIo.recheckInstalled')}
                    </Button>
                  ) : needsInit.value ? (
                    <Button
                      type="primary"
                      icon={<SyncOutlined />}
                      onClick={() => {
                        check(true)
                      }}
                    >
                      {t('accountIo.recheckInitialized')}
                    </Button>
                  ) : (
                    <Button type="primary" onClick={() => continueWithoutCrew()}>
                      {props.mode === 'all' ? t('accountIo.continueLoginAll') : t('accountIo.continueLoginCli')}
                    </Button>
                  )}
                </Space>
              </div>
            </>
          ) : null}
        </div>
      )}
    </Modal>
  )
})
