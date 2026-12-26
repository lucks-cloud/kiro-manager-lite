import { errorMessage } from '@shared/errors'
import { useCallback, useEffect, type PropsWithChildren } from 'react'
import { Outlet, useNavigate } from 'react-router'
import { ConfigProvider, message, type Modal } from 'antd'
import { observer } from 'mobx-react-lite'
import { antdLocale, t } from '@/i18n'
import { pageByName } from '@/router/pages'
import AppSidebar from '@/components/layout/AppSidebar'
import AppTitleBar from '@/components/layout/AppTitleBar'
import AppTopNav from '@/components/layout/AppTopNav'
import CloseConfirmModal from '@/components/common/CloseConfirmModal'
import { getSettingsStore } from '@/stores/settings'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { getUpdateStore } from '@/stores/update'
import { setHostVisible } from '@/utils/visibleInterval'
import { useTrayBridge } from '@/utils/tray'
import { lazyComponent } from '@/utils/lazyComponent'
import { useChanges } from '@/state/hooks'

const UpdateAvailableModal = lazyComponent(() => import('@/components/common/UpdateAvailableModal'))

export const AppTheme = observer(function AppTheme({ children }: PropsWithChildren) {
  const settings = getSettingsStore()
  return (
    <ConfigProvider
      theme={settings.themeConfig}
      locale={antdLocale.value}
      componentSize={settings.compactSize}
      wave={{ disabled: true }}
      button={{ autoInsertSpace: false }}
    >
      {children}
    </ConfigProvider>
  )
})

export default observer(function App() {
  const { settings, appInfo } = getSettingsStore()
  const update = getUpdateStore()
  const navigate = useNavigate()
  const version = appInfo?.version
  const top = settings.layoutMode === 'top'
  const openPage = useCallback((target: string) => {
    const page = pageByName.get(target)
    if (page) void navigate(page.path)
  }, [navigate])
  useTrayBridge(openPage)

  useEffect(() => {
    document.title = version ? `Kiro Manager Lite v${version}` : 'Kiro Manager Lite'
  }, [version])
  useEffect(() => {
    let active = true
    let opening = false
    let quit: ReturnType<typeof Modal.confirm> | undefined
    const offVisibility = window.api.onWindowVisibility(setHostVisible)
    const offNavigate = window.api.onAppNavigate(openPage)
    const offConfirmQuit = window.api.onConfirmQuit(async () => {
      // 菜单和快捷键可能连续触发，加载弹窗代码期间也只响应一次。
      if (opening || quit) return
      opening = true
      try {
        const { default: Dialog } = await import('antd/es/modal')
        if (!active) return
        quit = Dialog.confirm({
          title: t('app.quitTitle'),
          content: t('app.quitContent'),
          okText: t('app.quitOk'),
          okButtonProps: { type: 'primary', danger: true },
          cancelText: t('common.cancel'),
          centered: true,
          onOk: () => void window.api.quitApp(),
          afterClose: () => {
            quit = undefined
          }
        })
      } catch (error) {
        if (active) message.error(errorMessage(error))
      } finally {
        opening = false
      }
    })
    void update.initialize(getSettingsStore().appInfo?.version ?? '')
    return () => {
      active = false
      offVisibility()
      offNavigate()
      offConfirmQuit()
      quit?.destroy()
    }
  }, [openPage, update])

  // 与启动阶段分开，只在对应开关或间隔变化时重排任务。
  useChanges(
    [settings.autoRefresh, settings.autoRefreshUsage, settings.keyRefreshInterval, settings.usageRefreshInterval],
    () => getAccountsStore().startAutoRefresh()
  )
  useChanges([settings.autoRefreshApiKeyUsage, settings.apiKeyUsageRefreshInterval], () =>
    getKeysStore().startAutoRefresh()
  )

  return (
    <AppTheme>
      <div className={top ? 'app-shell layout-top' : 'app-shell'}>
        {top ? <AppTopNav /> : <AppSidebar />}
        <div className="app-body">
          <AppTitleBar />
          <main className="app-content">
            <Outlet />
          </main>
        </div>
      </div>
      {(update.modalOpen || update.overlayOpen) && <UpdateAvailableModal />}
      <CloseConfirmModal />
    </AppTheme>
  )
})
