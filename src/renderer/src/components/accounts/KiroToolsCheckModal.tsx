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
import { useLoginRestart } from './useLoginRestart'
import I18nT from '@/i18n/I18nT'
import { IDP_META } from '@/utils/format'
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
import { getAccountsStore } from '@/stores/accounts'
import { t } from '@/i18n'
import type { IdpType, IpcResult, KiroCrewSyncResult, KiroLoginMode, KiroToolsInstallInfo } from '@shared/types'
interface GuideBlock {
  title: string
  guide: InstallGuide
  /** 做完之后要干什么 */
  after?: string
}

type Props = {
  mode: KiroLoginMode
  accountId: string
  idp: IdpType
  accountLabel: string

  /** 真正的登录动作；校验通过后在弹窗里执行，返回要展示的结果 */
  run: () => Promise<CliLoginOutcome>

  onClose: () => void
}

const crewMessages = {
  synced: 'accounts.crewSynced',
  legacy: 'accounts.crewLegacy',
  changed: 'accounts.crewChanged',
  unavailable: 'accounts.crewUnavailable',
  unverified: 'accounts.crewUnverified',
  invalid: 'accounts.crewInvalid',
  failed: 'accounts.crewFailed'
} as const

function fileRow(label: string, path: string, reveal: () => Promise<IpcResult<void>>) {
  async function onReveal(): Promise<void> {
    const res = await reveal()
    if (!res.success) message.error(res.error || t('accountIo.openDirFailed'))
  }
  return { key: path, label, children: <PathMenu path={path} onReveal={onReveal} /> }
}

export default observer(function KiroToolsCheckModal(props: Props) {
  const crewOnly = props.mode === 'crew'
  const withCrew = props.mode !== 'cli'
  const title = useDerived(
    () => props.mode === 'crew' ? t('accounts.cardLoginCrew')
      : props.mode === 'all' ? t('accountIo.titleLoginAll') : t('accountIo.titleLoginCli'),
    [props.mode]
  )
  const loading = useCell(true)
  const error = useCell('')
  const info = useCell<KiroToolsInstallInfo | null>(null)

  /** 正在登录 / 登录结果 */
  const loggingIn = useCell(false)
  const syncing = useCell(false)
  const outcome = useCell<CliLoginOutcome | null>(null)
  const crew = useCell<KiroCrewSyncResult | null>(null)

  /**
   * 弹窗已关闭。检测中用户就点了关闭时，检测结束后不能再自动开始登录：
   * 关掉弹窗就是不登录了，而且结果已经没处显示。
   */
  const disposed = useRef(false)
  async function syncCrew(): Promise<void> {
    if (syncing.value || disposed.current) return
    syncing.value = true
    try {
      crew.value = await getAccountsStore().syncToCrew(props.accountId)
    } catch {
      crew.value = { status: 'failed' }
    } finally {
      syncing.value = false
    }
  }
  async function startLogin(): Promise<void> {
    if (loggingIn.value || syncing.value || disposed.current || outcome.value || crew.value) return
    loggingIn.value = true
    try {
      if (props.mode === 'crew') {
        await syncCrew()
        return
      }
      outcome.value = await props.run()
      if (props.mode === 'all' && outcome.value.status === 'success' && info.value?.crew.installed !== false) {
        await syncCrew()
      }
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
      const result = await detectKiroTools(fresh, props.mode)
      if (disposed.current) return
      info.value = result
      if (toolsReady(result, props.mode)) void startLogin()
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

  /** CLI 首次使用前需要初始化凭证库。 */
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
    if (!crewOnly && !current.kiroCli.installed) {
      blocks.push({
        title: t('accountIo.guideInstallCli'),
        guide: kiroCliGuide(current.platform),
        after: t('accountIo.guideInstallCliAfter')
      })
    } else if (!crewOnly && !current.kiroCli.dbExists) {
      blocks.push({
        title: t('accountIo.guideInitCli'),
        guide: initGuide(current)
      })
    }
    if (withCrew && !current.crew.installed) {
      blocks.push({
        title: t(crewOnly ? 'accountIo.crewRequired' : 'accountIo.guideInstallCrew'),
        guide: crewGuide()
      })
    }
    return blocks
  }, [crewOnly, withCrew])
  function continueWithoutCrew(): void {
    skipCrewPrompt()
    void startLogin()
  }
  function copyCommand(guide: InstallGuide): void {
    if (guide.command) copyText(guide.command, t('accountIo.commandCopied'))
  }

  function openGuide(guide: InstallGuide): void {
    void window.api.openExternal(guide.url)
  }
  const busy = loggingIn.value || syncing.value
  const crewResult = crew.value
  const synced = crewResult?.status === 'synced'
  const { restarting, actions } = useLoginRestart(synced ? (crewOnly ? 'crew' : 'all') : null, props.onClose)
  const closable = !busy && !restarting
  const crewOk = synced || (!crewOnly && crewResult?.status === 'legacy')
  const retry = crewResult?.status === 'changed' || crewResult?.status === 'failed' ||
    crewResult?.status === 'unverified' || crewResult?.status === 'unavailable'
  const result: CliLoginOutcome | null = busy ? null : outcome.value ?? (crewResult ? {
    status: crewOk ? 'success' : 'warning', title: crewOk ? t('accounts.loginSucceeded') : title.value, paths: []
  } : null)
  const partial = outcome.value && crewResult && !crewOk
  const lead = synced ? (crewOnly ? 'accounts.crewWrittenLead' : 'accounts.allWrittenLead') : result?.lead
  const crewPath = synced ? crewResult.credentialPath : undefined
  const files = result?.paths.map(({ label, path }) =>
    fileRow(crewPath ? `CLI ${label}` : label, path, () => window.api.revealKiroCliFile(path))
  ) ?? []
  if (crewPath) {
    const label = t('accounts.cliCredentialStore')
    files.push(fileRow(crewOnly ? label : `Crew ${label}`, crewPath, window.api.revealKiroCrewStore))
  }
  return (
    <Modal
      className="kiro-tools-check-modal"
      open
      centered
      width={result ? '760px' : '600px'}
      footer={null}
      closable={closable}
      keyboard={closable}
      title={
        result ? (
          <span className="modal-title">
            {result.status === 'success' && !partial ? (
              <CheckCircleFilled style={{ color: '#52c41a' }} />
            ) : result.status === 'warning' || partial ? (
              <ExclamationCircleFilled style={{ color: '#faad14' }} />
            ) : (
              <CloseCircleFilled style={{ color: '#ff4d4f' }} />
            )}{' '}
            {partial ? t('accounts.crewPending') : result.title}
          </span>
        ) : (
          <span className="modal-title">
            <CodeOutlined /> {title.value}
          </span>
        )
      }
      mask={{ closable }}
      onCancel={props.onClose}
    >
      {result ? (
        <div className="result">
          {lead ? (
            <I18nT tag="p" className="lead" keypath={lead} components={{ account: <strong>{props.accountLabel}</strong> }} />
          ) : null}
          {result.alert ? (
            <Alert
              type={result.alert.type}
              showIcon
              title={result.alert.message}
              description={result.alert.description}
              className="result-alert"
            />
          ) : null}
          {crewResult ? (
            <Alert
              type={crewOk ? 'success' : 'warning'}
              showIcon
              title={synced ? t(crewMessages.synced, { type: IDP_META[props.idp].text }) : t(crewMessages[crewResult.status])}
              className="result-alert"
            />
          ) : null}
          {files.length ? <Descriptions column={1} size="small" className="detail" items={files} /> : null}
          {result.tip || synced ? (
            <p className="muted result-tip">
              {result.tip}
              {result.tip && synced ? <br /> : null}
              {synced ? t('accounts.crewEffectiveTip') : null}
            </p>
          ) : null}
          {actions ?? (
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button type={retry ? 'default' : 'primary'} onClick={props.onClose}>
                {t('common.done')}
              </Button>
              {retry ? (
                <Button type="primary" onClick={() => void syncCrew()}>{t('common.retry')}</Button>
              ) : null}
            </Space>
          )}
        </div>
      ) : (
        <div className="modal-body">
          {loading.value || busy ? (
            <div className="stage">
              <Spin size="large" />
              <span className="stage-text muted">
                {syncing.value ? t('accounts.crewSyncing') : loggingIn.value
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
              {!crewOnly && (
                <p className="tip">
                  {!info.value.kiroCli.installed
                    ? t('accountIo.tipCliMissing')
                    : needsInit.value ? t('accountIo.tipNeedsInit') : t('accountIo.tipReady')}
                </p>
              )}
              {!crewOnly && (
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
                  {withCrew && (
                    <div className="status-row">
                      <Tag color={info.value.crew.installed ? 'success' : 'default'} variant="filled">
                        {info.value.crew.installed
                          ? t('accountIo.statusInstalled')
                          : t('accountIo.statusNotInstalled')}
                      </Tag>
                      <span className="status-name">{t('accountIo.crewOptional')}</span>
                      {info.value.crew.path ? <span className="status-path muted">{info.value.crew.path}</span> : null}
                    </div>
                  )}
                </div>
              )}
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
                  {crewOnly || !info.value.kiroCli.installed ? (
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
                      {t('accountIo.continueLoginAll')}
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
