import { type TableColumnsType, message, Modal, Space, Tooltip, Button, Popconfirm, Table, Tag } from 'antd'
import { useDerived, useCell, useTaskEffect } from '@/state/hooks'
import { Observer, observer } from 'mobx-react-lite'
import './refreshTaskTable.css'
import { DeleteOutlined, ProfileOutlined, SyncOutlined } from '@ant-design/icons'
import { kindSteps, getRefreshLogStore } from '@/stores/refreshLog'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { formatDateTime } from '@/utils/format'
import { now, useClock } from '@/utils/now'
import { t } from '@/i18n'
import {
  REFRESH_KIND_TEXT,
  REFRESH_STATUS_META,
  REFRESH_TABLE_BODY_STYLE
} from '@/components/accounts/refreshTaskMeta'
import type { RefreshStepCount, RefreshTaskLog, RefreshTaskScope } from '@shared/types'

type Props = {
  scope?: RefreshTaskScope
  open: boolean
  onOpenChange: (value: boolean) => void
}

export default observer(function RefreshTaskLogModal(input: Props) {
  const props = { scope: 'account' as const, ...input }
  const logStore = getRefreshLogStore()
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()
  const isKeyScope = useDerived(() => props.scope === 'apikey', [props.scope])
  const scopeLogs = useDerived(() => logStore.logsOf(props.scope), [props.scope])
  useClock(() => (props.open && scopeLogs.value.some((log) => log.status === 'running') ? 'countdown' : false))
  const titleText = useDerived(
    () => (isKeyScope.value ? t('accountTasks.taskScopeApiKey') : t('accountTasks.taskScopeAccount')),
    [props.scope]
  )

  /** 这一类当前是否有可终止的任务 */
  const canAbort = useDerived(
    () => (isKeyScope.value ? keysStore.syncRunning : accountsStore.refreshTaskRunning),
    [props.scope]
  )
  const aborting = useDerived(
    () => (isKeyScope.value ? keysStore.refreshAborting : accountsStore.refreshAborting),
    [props.scope]
  )
  const loading = useCell(false)
  async function reload(force = true): Promise<void> {
    loading.value = true
    try {
      if (!(await logStore.load(force)) && props.open) message.error(t('logs.loadFailed'))
    } finally {
      loading.value = false
    }
  }
  useTaskEffect(() => {
    if (props.open) void reload(false)
  }, [props.open])
  function durationText(log: RefreshTaskLog): string {
    const end = log.finishedAt ?? (log.status === 'running' ? now.value : undefined)
    if (!end) return '-'
    const seconds = Math.max(0, Math.round((end - log.startedAt) / 1000))
    if (seconds < 60)
      return t('accountTasks.durationSeconds', {
        seconds
      })
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60)
      return t('accountTasks.durationMinutes', {
        minutes,
        seconds: seconds % 60
      })
    return t('accountTasks.durationHours', {
      hours: Math.floor(minutes / 60),
      minutes: minutes % 60
    })
  }

  /** API Key 只有用量积分这一步，不显示密钥刷新列 */
  const columns: TableColumnsType<RefreshTaskLog> = [
    {
      title: t('accountTasks.colStartedAt'),
      key: 'startedAt',
      width: 170,
      render: (_, record) => formatDateTime(record.startedAt)
    },
    {
      title: t('accountTasks.colKind'),
      key: 'kind',
      width: 180,
      render: (_, record) => REFRESH_KIND_TEXT[record.kind]
    },
    {
      title: t('accountTasks.colTrigger'),
      key: 'trigger',
      width: 70,
      render: (_, record) => (
        <Tag color={record.trigger === 'auto' ? 'blue' : 'purple'} variant="filled">
          {record.trigger === 'auto' ? t('accountTasks.triggerAuto') : t('accountTasks.triggerManual')}
        </Tag>
      )
    },
    {
      title: isKeyScope.value ? t('accountTasks.colKeyTotal') : t('accountTasks.colAccountTotal'),
      key: 'total',
      width: 80,
      align: 'right' as const,
      render: (_, record) => record.total
    },
    ...(isKeyScope.value
      ? []
      : [
          {
            title: t('accountTasks.keyStep'),
            key: 'keyStep',
            width: 120,
            align: 'center' as const,
            render: (_: unknown, record: RefreshTaskLog) => renderStep(record, 'keyStep')
          }
        ]),
    {
      title: t('accountTasks.usageStep'),
      key: 'usageStep',
      width: 120,
      align: 'center' as const,
      render: (_, record) => renderStep(record, 'usageStep')
    },
    {
      title: t('accountTasks.colDuration'),
      key: 'duration',
      width: 120,
      render: (_, record) => <Observer>{() => <>{durationText(record)}</>}</Observer>
    },
    {
      title: t('common.status'),
      key: 'status',
      width: 130,
      render: (_, record) => (
        <Observer>
          {() => (
            <Tag color={REFRESH_STATUS_META[record.status].color} variant="filled">
              {REFRESH_STATUS_META[record.status].text}{' '}
              {record.status === 'running' ? (
                <>
                  {record.success + record.failed + (record.skipped ?? 0)}/{record.total}
                </>
              ) : null}
            </Tag>
          )}
        </Observer>
      )
    },
    {
      title: t('accountTasks.colActions'),
      key: 'action',
      width: 140,
      fixed: 'right',
      render: (_, record) => (
        <Observer>
          {() => (
            <Space size={0}>
              <Button
                type="link"
                size="middle"
                onClick={() => {
                  logStore.openDetail(record.id)
                }}
              >
                {t('common.view')}
              </Button>
              {record.status === 'running' && canAbort.value ? (
                aborting.value ? (
                  <span className="muted aborting">{t('accountTasks.aborting')}</span>
                ) : (
                  <Popconfirm
                    title={t('accountTasks.abortConfirm')}
                    okText={t('accountTasks.abortOk')}
                    cancelText={t('common.cancel')}
                    okButtonProps={{
                      danger: true
                    }}
                    onConfirm={() => {
                      abortTask(record)
                    }}
                  >
                    <Button type="link" size="middle" danger>
                      {t('accountTasks.abort')}
                    </Button>
                  </Popconfirm>
                )
              ) : null}
            </Space>
          )}
        </Observer>
      )
    }
  ]

  function renderStep(log: RefreshTaskLog, columnKey: 'keyStep' | 'usageStep') {
    const step = columnKey === 'keyStep' ? 'key' : 'usage'
    if (!kindSteps(log.kind)[step]) return <span className="muted">-</span>
    const count: RefreshStepCount = log[`${step}Count`]
    return (
      <span>
        <span className="ok">{count.ok}</span>
        <span className="sep">/</span>
        <span className="fail">{count.fail}</span>
      </span>
    )
  }

  /** 按日志类型终止对应的密钥或用量刷新任务。 */
  function abortTask(log: RefreshTaskLog): void {
    if (isKeyScope.value) keysStore.abortRefresh()
    else accountsStore.abortRefresh(log.kind === 'usage' ? 'usage' : 'key')
    message.info(t('accountTasks.abortRequested'))
  }
  async function clearAll(): Promise<void> {
    const cleared = await logStore.clear(props.scope)
    if (cleared === null) return void message.error(t('accountTasks.clearFailed'))
    message.success(
      t('accountTasks.clearedTaskLogs', {
        count: cleared
      })
    )
  }
  return (
    <Modal
      className="refresh-task-log-modal"
      open={props.open}
      width="min(1240px, calc(100vw - 48px))"
      footer={null}
      centered
      title={
        <span className="title">
          <ProfileOutlined /> {t('accountTasks.taskLogTitle')}{' '}
          <span className="muted subtitle">
            {t('accountTasks.taskLogSubtitle', {
              name: titleText.value
            })}
          </span>
        </span>
      }
      styles={{ body: REFRESH_TABLE_BODY_STYLE }}
      onCancel={() => {
        props.onOpenChange(false)
      }}
    >
      <div className="toolbar">
        <span className="muted">
          {t('accountTasks.taskLogTotal', {
            count: scopeLogs.value.length
          })}
        </span>
        <Space>
          <Tooltip title={t('accountTasks.reload')}>
            <Button
              size="middle"
              loading={loading.value}
              icon={<SyncOutlined />}
              onClick={() => {
                reload()
              }}
            />
          </Tooltip>
          <Popconfirm
            title={t('accountTasks.clearTaskLogsConfirm')}
            okText={t('common.clear')}
            cancelText={t('common.cancel')}
            onConfirm={() => clearAll()}
          >
            <Button size="middle" danger disabled={!scopeLogs.value.length} icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      </div>
      <div className="table-box scroll-table">
        <Table<RefreshTaskLog>
          columns={columns}
          dataSource={scopeLogs.value}
          loading={loading.value}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{
            x: 1100,
            y: '100%'
          }}
        />
      </div>
    </Modal>
  )
})
