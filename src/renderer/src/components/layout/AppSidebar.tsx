import { Tooltip, Button } from 'antd'
import NavigationMenu from './NavigationMenu'
import { useDerived, useCell, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './AppSidebar.css'
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons'
import kiroLogo from '@/assets/kiro-logo.png'
import ThemeModeIcon from '@/components/common/ThemeModeIcon'
import { getSettingsStore } from '@/stores/settings'
import { getUpdateStore } from '@/stores/update'
import { useAppNav } from './useAppNav'

export default observer(function AppSidebar() {
  const settingsStore = getSettingsStore()
  const updateStore = getUpdateStore()
  const { items, selectedKey, selectedGroup, navigate, preparePage, goHome, darkModeLabel, toggleDark } =
    useAppNav()
  const collapsed = useDerived(() => settingsStore.settings.sidebarCollapsed)

  /* 进入分组时展开当前项，手动收起后保持到下次进入。 */
  const openKeys = useCell<string[]>(selectedGroup ? [selectedGroup] : [])
  // 折叠时悬停弹出的菜单独立记录，恢复展开时沿用原分组，不把悬停当成展开操作。
  const popupKeys = useCell(collapsed.value ? [...openKeys.value] : [])
  useChange(collapsed.value, () => {
    popupKeys.value = []
  })
  useChange(selectedGroup, (group) => {
    const keys = collapsed.value ? popupKeys : openKeys
    if (group && !keys.value.includes(group)) keys.value = [...keys.value, group]
  })
  return (
    <aside
      className={clsx('app-sidebar', {
        collapsed: collapsed.value
      })}
      style={{
        width: collapsed.value ? '80px' : '228px'
      }}
    >
      <div className="sidebar-brand">
        <div role="link" aria-label={t('app.backHome')} className="brand-logo-wrap" onClick={() => goHome()}>
          <img src={kiroLogo} alt="Kiro Manager Lite" className="brand-logo" />
          {updateStore.hasUpdate ? (
            <span
              className="brand-update-badge"
              onClick={(event) => {
                event.stopPropagation()
                updateStore.showModal()
              }}
            >
              {t('app.newVersionBadge')}
            </span>
          ) : null}
        </div>
      </div>
      <NavigationMenu
        mode={collapsed.value ? 'collapsed' : 'inline'}
        selectedKey={selectedKey}
        items={items}
        onPrepare={preparePage}
        onNavigate={navigate}
        openKeys={collapsed.value ? popupKeys.value : openKeys.value}
        onOpenChange={(keys) => {
          ;(collapsed.value ? popupKeys : openKeys).value = keys
        }}
      />
      <div className="sidebar-footer">
        <Tooltip title={collapsed.value ? darkModeLabel.value : ''} placement="right">
          <Button
            type="text"
            icon={
              <ThemeModeIcon mode={settingsStore.isDark ? 'light' : 'dark'} size={16} className="theme-icon" />
            }
            className="footer-btn"
            onClick={() => toggleDark()}
          >
            {!collapsed.value ? <span>{darkModeLabel.value}</span> : null}
          </Button>
        </Tooltip>
        <Tooltip title={collapsed.value ? t('app.sidebarExpand') : ''} placement="right">
          <Button
            type="text"
            icon={collapsed.value ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            className="footer-btn"
            onClick={() => {
              settingsStore.update({
                sidebarCollapsed: !collapsed.value
              })
            }}
          >
            {!collapsed.value ? <span>{t('app.sidebarCollapse')}</span> : null}
          </Button>
        </Tooltip>
      </div>
    </aside>
  )
})
