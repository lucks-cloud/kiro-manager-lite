import { message, Tag, Button } from 'antd'
import { useDerived, useCell } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { lazyComponent } from '@/utils/lazyComponent'
import { usePage } from '@/router/pages'
import { CheckCircleFilled, ExclamationCircleOutlined } from '@ant-design/icons'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { displayEmail, displayKey, displayNote } from '@/utils/display'
import { getPrivacy } from '@/utils/privacy'
import { getRefreshLogStore } from '@/stores/refreshLog'
import { findTool } from '@/components/tools/registry'
import { t } from '@/i18n'
const RefreshTaskDetailModal = lazyComponent(() => import('@/components/accounts/RefreshTaskDetailModal'))
const RefreshProgress = lazyComponent(() => import('./RefreshProgress'))

export default observer(function AppTitleBar() {
  const route = usePage()
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()
  const { maskAccount, maskKey } = getPrivacy()
  const title = useDerived(() => {
    const { titleKey, toolId } = route
    if (titleKey) return t(titleKey)
    return findTool(toolId)?.title || t('app.navHome')
  }, [route])
  const refreshLog = getRefreshLogStore()
  const hasProgress = useDerived(
    () => keysStore.usageTask.running || Object.values(accountsStore.tasks).some((task) => task.running)
  )

  /** 三端登录状态只在账户管理页展示。 */
  const showIdeStatus = useDerived(() => route.name === 'accounts', [route])
  const showApiKeyStatus = useDerived(() => route.name === 'keys', [route])
  const showTrash = (route.name === 'accounts' && accountsStore.trashView) ||
    (route.name === 'keys' && keysStore.trashView)
  function keyLabel(entry: { key: string; note?: string }): string {
    const shownKey = displayKey(entry.key, maskKey('apiKey'))
    // 备注与 Key 一起受隐私打码约束，否则页头会把卡片上遮住的备注露出来
    const note = displayNote(entry.note, maskKey('note'))
    return note ? `${note} · ${shownKey}` : shownKey
  }
  const effectiveKeyLabel = useDerived(() => {
    const entry = keysStore.effectiveKey
    return entry ? keyLabel(entry) : null
  })
  const selectedKeyLabel = useDerived(() => {
    const entry = keysStore.activeKey
    return entry ? keyLabel(entry) : null
  })
  const gatewayStatusLoaded = useDerived(() => keysStore.status !== null)
  const gatewayEnabled = useDerived(() => keysStore.status?.enabled ?? keysStore.data.enabled)
  /**
   * 接管判定统一用 ideTakenOver：只看 endpointsBound 会在 Kiro IDE 回写清空 settings.json 后
   * 把正常转发误报成异常（IDE 内存里仍持有本地端点，请求照旧走网关）。
   */
  const gatewayOwnsIde = useDerived(() => keysStore.status?.ideTakenOver === true)
  async function detectCurrentApiKey(): Promise<void> {
    const error = await keysStore.detectCurrentApiKey()
    if (error) message.error(error)
  }

  /** 账号展示名：昵称被打码时不显示昵称，邮箱按设置打码 */
  function accountLabel(account: { email: string; nickname?: string }): string {
    const email = displayEmail(account.email, maskAccount('email'))
    if (!account.nickname || maskAccount('nickname')) return email
    return `${account.nickname} · ${email}`
  }
  const activeLabel = useDerived(() => {
    const account = accountsStore.activeAccount
    return account ? accountLabel(account) : null
  })
  const activeCliLabel = useDerived(() => {
    const account = accountsStore.activeAccountCli
    return account ? accountLabel(account) : null
  })
  const activeCrewLabel = useDerived(() => {
    const account = accountsStore.activeAccountCrew
    return account ? accountLabel(account) : null
  })
  const detecting = useCell(false)

  /** 同时刷新 IDE、CLI 和 Crew 的使用中账号。 */
  async function detectActiveAccounts(): Promise<void> {
    detecting.value = true
    try {
      await accountsStore.detectLogins()
    } finally {
      detecting.value = false
    }
  }

  /** 点检测标签：打开对应账号的详情（由 AccountsView 监听打开抽屉） */
  function openActiveDetail(
    account: {
      id: string
    } | null
  ): void {
    if (account) accountsStore.requestAccountDetail(account.id)
  }
  return (
    <header className="app-titlebar">
      <div className="app-titlebar-heading">
        <strong>{title.value}</strong>
        {showTrash ? <Tag color="red" variant="filled">{t('components.trash')}</Tag> : null}
      </div>
      {hasProgress.value ? <RefreshProgress /> : null}
      {showIdeStatus.value ? (
        <div className="app-titlebar-status">
          {activeLabel.value ? (
            <Tag
              color="green"
              title={t('app.viewAccountDetail')}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                openActiveDetail(accountsStore.activeAccount)
              }}
            >
              <CheckCircleFilled />{' '}
              {t('app.ideAccount', {
                account: activeLabel.value
              })}
            </Tag>
          ) : (
            <Tag>
              <ExclamationCircleOutlined /> {t('app.ideNoMatch')}
            </Tag>
          )}
          {activeCliLabel.value ? (
            <Tag
              color="blue"
              title={t('app.viewAccountDetail')}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                openActiveDetail(accountsStore.activeAccountCli)
              }}
            >
              <CheckCircleFilled />{' '}
              {t('app.cliAccount', {
                account: activeCliLabel.value
              })}
            </Tag>
          ) : (
            <Tag>
              <ExclamationCircleOutlined /> {t('app.cliNoMatch')}
            </Tag>
          )}
          {!accountsStore.crewState ? (
            <Tag>{t('app.crewDetecting')}</Tag>
          ) : accountsStore.crewState.mode === 'unverified' || accountsStore.crewState.mode === 'unavailable' ? (
            <Tag title={t(accountsStore.crewState.mode === 'unverified' ? 'accounts.crewUnverified' : 'accounts.crewUnavailable')}>
              <ExclamationCircleOutlined /> {t('app.crewDetectionUnavailable')}
            </Tag>
          ) : activeCrewLabel.value ? (
            <Tag
              color="cyan"
              title={t('app.viewAccountDetail')}
              style={{ cursor: 'pointer' }}
              onClick={() => openActiveDetail(accountsStore.activeAccountCrew)}
            >
              <CheckCircleFilled />{' '}
              {t(accountsStore.crewState?.usesCli ? 'app.crewCliAccount' : 'app.crewAccount', {
                account: activeCrewLabel.value
              })}
            </Tag>
          ) : (
            <Tag>
              <ExclamationCircleOutlined /> {t('app.crewNoMatch')}
            </Tag>
          )}
          <Button size="small" loading={detecting.value} onClick={() => detectActiveAccounts()}>
            {t('app.redetect')}
          </Button>
        </div>
      ) : null}
      {showApiKeyStatus.value ? (
        <div className="app-titlebar-status">
          {effectiveKeyLabel.value ? (
            <Tag color="green" title={effectiveKeyLabel.value}>
              <CheckCircleFilled />{' '}
              {t('app.currentApiKey', {
                key: effectiveKeyLabel.value
              })}
            </Tag>
          ) : !gatewayStatusLoaded.value ? (
            <Tag>
              <ExclamationCircleOutlined /> {t('app.gatewayDetecting')}
            </Tag>
          ) : gatewayOwnsIde.value && selectedKeyLabel.value ? (
            <Tag color="gold" title={selectedKeyLabel.value}>
              <ExclamationCircleOutlined />{' '}
              {t('app.currentApiKeyPending', {
                key: selectedKeyLabel.value
              })}
            </Tag>
          ) : gatewayOwnsIde.value ? (
            <Tag color="gold">
              <ExclamationCircleOutlined /> {t('app.gatewayNoKey')}
            </Tag>
          ) : gatewayEnabled.value && selectedKeyLabel.value ? (
            <Tag color="orange" title={selectedKeyLabel.value}>
              <ExclamationCircleOutlined />{' '}
              {t('app.selectedKeyTakeoverError', {
                key: selectedKeyLabel.value
              })}
            </Tag>
          ) : gatewayEnabled.value ? (
            <Tag color="orange">
              <ExclamationCircleOutlined /> {t('app.gatewayNotTakenOver')}
            </Tag>
          ) : (
            <Tag>
              <ExclamationCircleOutlined /> {t('app.gatewayOff')}
            </Tag>
          )}
          <Button size="small" loading={keysStore.detecting} onClick={() => detectCurrentApiKey()}>
            {t('app.redetect')}
          </Button>
        </div>
      ) : null}
      {refreshLog.detailId ? <RefreshTaskDetailModal /> : null}
    </header>
  )
})
