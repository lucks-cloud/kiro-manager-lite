import { Tooltip, Progress } from 'antd'
import { useRef, useLayoutEffect } from 'react'
import { useDerived, useCell, useChanges } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './RefreshProgress.css'
import { LoadingOutlined } from '@ant-design/icons'
import { visibleInterval } from '@/utils/visibleInterval'
import { getRefreshLogStore } from '@/stores/refreshLog'
import { confirmDanger } from '@/utils/ui'
import { t } from '@/i18n'
import {
  getAccountsStore,
  type AccountTaskLane,
  type AccountTaskState,
  type AccountTaskType
} from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'

export default observer(function RefreshProgress() {
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()
  const accountTaskLabels = useDerived<Record<AccountTaskType, string>>(() => ({
    'import-validation': t('app.taskImportValidation'),
    'account-key-refresh': t('app.taskKeyRefresh'),
    'account-usage-refresh': t('app.taskUsageRefresh'),
    'account-full-refresh': t('app.taskFullRefresh')
  }))
  /** 正在跑的账号任务，按通道各一块：导入校验、密钥刷新、用量刷新可以同时进行 */
  const runningAccountTasks = useDerived(() =>
    (Object.entries(accountsStore.tasks) as [AccountTaskLane, AccountTaskState][]).filter(
      ([, task]) => task.running
    )
  )
  const refreshLog = getRefreshLogStore()
  const keyRunningLogId = useDerived(() =>
    keysStore.syncRunning ? (refreshLog.runningApiKeyLog?.id ?? null) : null
  )
  function openDetail(id: string | null): void {
    if (id) refreshLog.openDetail(id)
  }

  /** 终止指定通道的刷新，等待在途请求返回并停止派发新任务。 */
  function confirmAbort(lane: AccountTaskLane, task: AccountTaskState): void {
    if (lane === 'import') return
    confirmDanger({
      title: t('app.abortRefreshTitle'),
      content: t('app.abortRefreshContent', {
        task: accountTaskLabels.value[task.type],
        done: task.done,
        total: task.total
      }),
      okText: t('app.taskAbort'),
      onOk: () => accountsStore.abortRefresh(lane)
    })
  }
  function confirmKeyAbort(): void {
    confirmDanger({
      title: t('app.abortKeyRefreshTitle'),
      content: t('app.abortKeyRefreshContent', {
        done: keysStore.usageTask.done,
        total: keysStore.usageTask.total
      }),
      okText: t('app.taskAbort'),
      onOk: () => keysStore.abortRefresh()
    })
  }

  /*
   * 频率限制暂停的倒计时要逐秒走：全局 now 5 秒才跳一次，这里只在有暂停时开一个秒级定时器，
   * 两边都不在暂停或组件卸载就停掉，平时不额外占用。
   */
  const throttleNow = useCell(Date.now)
  const throttleTimer = useRef<(() => void) | null>(null)
  function stopThrottleTimer(): void {
    throttleTimer.current?.()
    throttleTimer.current = null
  }
  useChanges(
    [
      accountsStore.tasks.key.throttleUntil,
      accountsStore.tasks.usage.throttleUntil,
      keysStore.throttleUntil
    ] as const,
    (untils) => {
      stopThrottleTimer()
      if (untils.every((until) => !until)) return
      throttleTimer.current = visibleInterval(() => (throttleNow.value = Date.now()), 1000)
    },
    true
  )
  useLayoutEffect(
    () => () => {
      stopThrottleTimer()
    },
    []
  )
  function countdown(until: number | null): string {
    if (!until) return ''
    return `${Math.max(0, Math.ceil((until - throttleNow.value) / 1000))}s`
  }
  const keyThrottleText = useDerived(() => countdown(keysStore.throttleUntil))
  return (
    <>
      {Array.from(runningAccountTasks.value).map(([lane, task]) => (
        <div key={lane} className="refresh-progress task">
          <Tooltip title={task.logId ? t('app.taskViewResult') : undefined}>
            <div
              role={task.logId ? 'button' : undefined}
              className={clsx('task-main', {
                clickable: !!task.logId
              })}
              onClick={() => {
                openDetail(task.logId)
              }}
            >
              <Progress
                percent={Math.round((task.done / Math.max(1, task.total)) * 100)}
                showInfo={false}
                size="small"
                className="task-bar"
              />
              <span className="muted task-text">
                {accountTaskLabels.value[task.type]} {task.done}/{task.total}{' '}
                {countdown(task.throttleUntil) ? (
                  <span className="freeze throttle">
                    <LoadingOutlined /> {countdown(task.throttleUntil)}
                  </span>
                ) : null}
              </span>
            </div>
          </Tooltip>
          {lane !== 'import' ? (
            task.aborting ? (
              <span className="muted task-text">{t('app.taskAborting')}</span>
            ) : (
              <a
                role="button"
                className="stop-link"
                onClick={() => {
                  confirmAbort(lane, task)
                }}
              >
                {t('app.taskAbort')}
              </a>
            )
          ) : null}
        </div>
      ))}
      {keysStore.usageTask.running ? (
        <div className="refresh-progress task">
          <Tooltip title={keyRunningLogId.value ? t('app.taskViewResult') : undefined}>
            <div
              role={keyRunningLogId.value ? 'button' : undefined}
              className={clsx('task-main', {
                clickable: !!keyRunningLogId.value
              })}
              onClick={() => {
                openDetail(keyRunningLogId.value)
              }}
            >
              <Progress
                percent={Math.round((keysStore.usageTask.done / Math.max(1, keysStore.usageTask.total)) * 100)}
                showInfo={false}
                size="small"
                className="task-bar"
              />
              <span className="muted task-text">
                {t('app.taskApiKeyUsageRefresh')} {keysStore.usageTask.done}/{keysStore.usageTask.total}{' '}
                {keyThrottleText.value ? (
                  <span className="freeze throttle">
                    <LoadingOutlined /> {keyThrottleText.value}
                  </span>
                ) : null}
              </span>
            </div>
          </Tooltip>
          {keysStore.refreshAborting ? (
            <span className="muted task-text">{t('app.taskAborting')}</span>
          ) : (
            <a role="button" className="stop-link" onClick={() => confirmKeyAbort()}>
              {t('app.taskAbort')}
            </a>
          )}
        </div>
      ) : null}
    </>
  )
})
