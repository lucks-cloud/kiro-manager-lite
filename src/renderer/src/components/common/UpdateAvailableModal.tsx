import { message, Modal, Tooltip, Button, Progress, Tag, Alert } from 'antd'
import { useDerived, useCell, useTaskEffect } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import './UpdateAvailableModal.css'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CloudDownloadOutlined,
  GithubOutlined,
  LoadingOutlined,
  RocketFilled
} from '@ant-design/icons'
import { getUpdateStore } from '@/stores/update'
import { formatBytes, formatDate } from '@/utils/format'
import { handleMarkdownClick, renderMarkdown } from '@/utils/markdown'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'

export default observer(function UpdateAvailableModal() {
  const updateStore = getUpdateStore()
  const update = useDerived(() => updateStore.result)

  /** 以发布流程追加的下载标题为界，仅显示更新内容。找不到标题时显示全文。 */
  function stripDownloadSection(notes: string): string {
    const match = /^#{1,6}\s*(?:📦\s*)?下载\s*$/m.exec(notes) // i18n-ignore：匹配 Release 说明里固定的中文「下载」标题
    if (!match) return notes
    // 截断后可能残留分隔线与空行
    return notes
      .slice(0, match.index)
      .replace(/(\s*\n)?\s*-{3,}\s*$/, '')
      .trimEnd()
  }

  // 渲染器按需加载，正文变化时异步转一次
  const notesHtml = useCell('')
  const notes = update.value?.notes ?? ''
  useTaskEffect(() => {
    if (!notes) {
      notesHtml.value = ''
      return
    }
    let active = true
    void renderMarkdown(stripDownloadSection(notes)).then((html) => {
      if (active) notesHtml.value = html
    })
    return () => {
      active = false
    }
  }, [notes])

  /** 打开 GitHub 的 Releases 页，想手动挑安装包时用 */
  function openGithub(): void {
    const url = update.value?.releaseUrl
    if (url) void window.api.openExternal(url)
  }

  // 下载进度蒙层
  const progress = useDerived(() => updateStore.progress)
  const phase = useDerived(() => updateStore.phase)
  const percent = useDerived(() => {
    const p = progress.value
    if (!p?.total) return 0
    return Math.min(100, Math.floor((p.received / p.total) * 1000) / 10)
  })

  /** 剩余时间：速度为 0（刚开始 / 卡住）时不估算 */
  const etaText = useDerived(() => {
    const p = progress.value
    if (!p || !p.speed || !p.total) return ''
    const seconds = Math.max(0, Math.round((p.total - p.received) / p.speed))
    if (seconds < 60)
      return t('components.updateEtaSeconds', {
        n: seconds
      })
    return t('components.updateEtaMinutes', {
      n: Math.ceil(seconds / 60)
    })
  })

  /** GitHub 给的值与本地算出的值是否一致（都是小写十六进制） */
  const hashMatched = useDerived(() => {
    const p = progress.value
    return !!p?.actualSha256 && p.actualSha256.toLowerCase() === p.expectedSha256?.toLowerCase()
  })
  const progressStatus = useDerived(() => {
    if (phase.value === 'error') return 'exception'
    if (phase.value === 'ready' || phase.value === 'installing') return 'success'
    return 'active'
  })
  const phaseTitle = useDerived(() => {
    switch (phase.value) {
      case 'downloading':
        return t('components.updatePhaseDownloading')
      case 'verifying':
        return t('components.updatePhaseVerifying')
      case 'ready':
        return t('components.updatePhaseReady')
      case 'installing':
        return t('components.updatePhaseInstalling')
      case 'error':
        return t('components.updateFailed')
      default:
        return t('components.updatePhasePreparing')
    }
  })

  /** 各平台安装时会发生什么，下载完成后告诉用户 */
  const installHint = useDerived(() => {
    const ua = navigator.userAgent
    if (/Mac/i.test(ua)) {
      return t('components.updateInstallHintMac')
    }
    if (/Windows/i.test(ua)) {
      return t('components.updateInstallHintWindows')
    }
    return t('components.updateInstallHintLinux')
  })
  async function onStart(): Promise<void> {
    await updateStore.startUpdate()
  }
  async function onInstall(): Promise<void> {
    const res = await updateStore.installUpdate()
    if (res.error) message.error(res.error)
  }
  const currentProgress = progress.value
  return (
    <>
      <Modal
        className="update-available-modal"
        open={updateStore.modalOpen}
        title={t('components.updateTitle')}
        width={720}
        centered
        closable={!updateStore.busy}
        keyboard={!updateStore.busy}
        footer={
          <div className="modal-footer">
            <Tooltip title={t('components.updateGithubTip')}>
              <Button
                aria-label={t('components.updateGithubAria')}
                icon={<GithubOutlined />}
                onClick={() => openGithub()}
              />
            </Tooltip>
            <div className="footer-right">
              <Button disabled={updateStore.busy} onClick={updateStore.closeModal}>
                {t('components.updateLater')}
              </Button>
              <Button
                type="primary"
                loading={updateStore.busy}
                icon={<CloudDownloadOutlined />}
                onClick={() => onStart()}
              >
                {t('components.updateStart')}
              </Button>
            </div>
          </div>
        }
        mask={{ closable: !updateStore.busy }}
        onCancel={updateStore.closeModal}
      >
        <div className="check-result">
          <RocketFilled className="check-icon" />
          <div className="check-title">{t('components.updateAvailable')}</div>
          <div className="version-flow">
            <span className="version-chip">v{update.value?.current}</span>
            <span className="muted">→</span>
            <span className="version-chip new">v{update.value?.latest}</span>
          </div>
          {update.value?.publishedAt ? (
            <div className="muted release-time">
              {t('components.updatePublishedAt', {
                date: formatDate(update.value.publishedAt)
              })}
            </div>
          ) : null}
        </div>
        {notesHtml.value ? (
          <div className="release-notes">
            <div className="release-notes-title muted">{t('components.updateNotes')}</div>
            <div
              dangerouslySetInnerHTML={{ __html: notesHtml.value }}
              className="release-notes-body markdown"
              onClick={handleMarkdownClick}
            />
          </div>
        ) : null}
      </Modal>
      {createPortal(
        updateStore.overlayOpen && currentProgress ? (
          <div role="dialog" aria-modal="true" className="update-overlay">
            <div className="update-panel">
              <div className="panel-head">
                {phase.value === 'ready' ? (
                  <CheckCircleFilled className="panel-icon ok" />
                ) : phase.value === 'error' ? (
                  <CloseCircleFilled className="panel-icon err" />
                ) : (
                  <LoadingOutlined className="panel-icon" />
                )}
                <div>
                  <div className="panel-title">{phaseTitle.value}</div>
                  <div className="muted panel-sub">
                    v{currentProgress.version}
                    {currentProgress.fileName ? <> · {currentProgress.fileName}</> : null}
                  </div>
                </div>
              </div>
              <Progress
                percent={phase.value === 'ready' || phase.value === 'installing' ? 100 : percent.value}
                status={progressStatus.value}
                strokeWidth={10}
              />
              <div className="panel-stats">
                <div className="stat">
                  <span className="muted">{t('components.updateTotalSize')}</span>
                  <span className="mono">
                    {currentProgress.total
                      ? formatBytes(currentProgress.total)
                      : t('components.updateSizeLoading')}
                  </span>
                </div>
                <div className="stat">
                  <span className="muted">{t('components.updateReceived')}</span>
                  <span className="mono">{formatBytes(currentProgress.received)}</span>
                </div>
                <div className="stat">
                  <span className="muted">{t('components.updateSpeed')}</span>
                  <span className="mono">
                    {phase.value === 'downloading' && currentProgress.speed
                      ? `${formatBytes(currentProgress.speed)}/s`
                      : '-'}
                  </span>
                </div>
                <div className="stat">
                  <span className="muted">{t('components.updateRemaining')}</span>
                  <span className="mono">{phase.value === 'downloading' ? etaText.value || '-' : '-'}</span>
                </div>
              </div>
              {currentProgress.actualSha256 && currentProgress.expectedSha256 ? (
                <div className="hash-block">
                  <div className="hash-head">
                    <span>{t('components.updateHashCheck')}</span>
                    <Tag color={hashMatched.value ? 'success' : 'error'} className="hash-tag">
                      {hashMatched.value ? <CheckCircleFilled /> : <CloseCircleFilled />}{' '}
                      {hashMatched.value ? t('components.updateHashMatched') : t('components.updateHashMismatch')}
                    </Tag>
                  </div>
                  <div className="hash-row">
                    <span className="muted hash-label">GitHub</span>
                    <a
                      title={t('components.clickToCopy')}
                      className="hash-value mono"
                      onClick={() => {
                        if (currentProgress.expectedSha256)
                          copyText(currentProgress.expectedSha256, t('components.updateGithubHashCopied'))
                      }}
                    >
                      {currentProgress.expectedSha256}
                    </a>
                  </div>
                  <div className="hash-row">
                    <span className="muted hash-label">{t('components.updateLocalFile')}</span>
                    <a
                      title={t('components.clickToCopy')}
                      className={clsx('hash-value mono', {
                        mismatch: !hashMatched.value
                      })}
                      onClick={() => {
                        if (currentProgress.actualSha256)
                          copyText(currentProgress.actualSha256, t('components.updateLocalHashCopied'))
                      }}
                    >
                      {currentProgress.actualSha256}
                    </a>
                  </div>
                </div>
              ) : null}
              {phase.value === 'error' ? (
                <Alert
                  type="error"
                  title={currentProgress.error || t('components.updateFailed')}
                  className="panel-alert"
                />
              ) : phase.value === 'ready' ? (
                <div className="muted panel-hint">{installHint.value}</div>
              ) : phase.value === 'installing' ? (
                <div className="muted panel-hint">{t('components.updateQuitting')}</div>
              ) : phase.value === 'verifying' ? (
                <div className="muted panel-hint">{t('components.updateVerifyingHint')}</div>
              ) : null}
              <div className="panel-actions">
                {phase.value === 'error' ? (
                  <>
                    <Button icon={<GithubOutlined />} onClick={() => openGithub()}>
                      {t('components.updateManualDownload')}
                    </Button>
                    <Button onClick={updateStore.dismissOverlay}>{t('common.close')}</Button>
                    <Button type="primary" onClick={() => onStart()}>
                      {t('common.retry')}
                    </Button>
                  </>
                ) : phase.value === 'ready' ? (
                  <>
                    <Button onClick={updateStore.cancelUpdate}>{t('components.updateCancel')}</Button>
                    <Button type="primary" onClick={() => onInstall()}>
                      {t('components.updateInstall')}
                    </Button>
                  </>
                ) : phase.value !== 'installing' ? (
                  <Button danger onClick={updateStore.cancelUpdate}>
                    {t('components.updateCancel')}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null,
        document.body
      )}
    </>
  )
})
