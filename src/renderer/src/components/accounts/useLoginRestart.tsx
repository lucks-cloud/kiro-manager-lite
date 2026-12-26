import { DownOutlined, ReloadOutlined } from '@ant-design/icons'
import { Button, Dropdown, Space, message } from 'antd'
import { t } from '@/i18n'
import { useCell } from '@/state/hooks'

type RestartTarget = 'ide' | 'crew'

/** 单端登录直接重启对应应用，全部登录时由用户选择重启目标。 */
export function useLoginRestart(target: RestartTarget | 'all' | null, close: () => void) {
  const pending = useCell(false)
  if (!target) return { restarting: false, actions: null }

  async function restart(app: RestartTarget): Promise<void> {
    if (pending.value) return
    pending.value = true
    const failure = t(app === 'ide' ? 'accounts.restartIdeFailed' : 'accounts.restartCrewFailed')
    try {
      const result = await (app === 'ide' ? window.api.restartKiroIde() : window.api.restartKiroCrew())
      if (!result.success || !result.data?.started) {
        message.warning(result.data?.message || result.error || failure)
        return
      }
      message.success(result.data.message)
      close()
    } catch {
      message.warning(failure)
    } finally {
      pending.value = false
    }
  }

  const button = (
    <Button
      type="primary"
      loading={pending.value}
      icon={<ReloadOutlined />}
      onClick={target === 'all' ? undefined : () => void restart(target)}
    >
      {t('accountTasks.switchRestart')}
      {target === 'all' ? <DownOutlined /> : null}
    </Button>
  )

  return {
    restarting: pending.value,
    actions: (
      <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
        <Button disabled={pending.value} onClick={close}>{t('common.close')}</Button>
        {target === 'all' ? (
          <Dropdown
            trigger={['click']}
            disabled={pending.value}
            menu={{
              items: [
                { key: 'ide', label: t('accountTasks.switchRestartIde'), onClick: () => void restart('ide') },
                { key: 'crew', label: t('accountTasks.switchRestartCrew'), onClick: () => void restart('crew') }
              ]
            }}
          >
            {button}
          </Dropdown>
        ) : button}
      </Space>
    )
  }
}
