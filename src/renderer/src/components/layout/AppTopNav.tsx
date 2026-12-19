import { Tooltip, Button } from 'antd'
import NavigationMenu from './NavigationMenu'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './AppTopNav.css'
/**
 * 上下布局的顶部导航栏：左侧 logo，中间横向菜单（放不下时 antd 自动收进「…」），右侧明暗切换。
 * 菜单项与跳转逻辑和左侧导航栏共用 useAppNav。
 */
import kiroLogo from '@/assets/kiro-logo.png'
import ThemeModeIcon from '@/components/common/ThemeModeIcon'
import { getSettingsStore } from '@/stores/settings'
import { getUpdateStore } from '@/stores/update'
import { useAppNav } from './useAppNav'

export default observer(function AppTopNav() {
  const settingsStore = getSettingsStore()
  const updateStore = getUpdateStore()
  const { items, selectedKey, navigate, preparePage, goHome, darkModeLabel, toggleDark } = useAppNav()
  return (
    <header className="app-topnav">
      <div role="link" aria-label={t('app.backHome')} className="topnav-logo" onClick={() => goHome()}>
        <img src={kiroLogo} alt="Kiro Manager Lite" className="brand-logo" />
        {updateStore.hasUpdate ? (
          <span
            className="topnav-badge"
            onClick={(event) => {
              event.stopPropagation()
              updateStore.showModal()
            }}
          >
            {t('app.newVersionBadge')}
          </span>
        ) : null}
      </div>
      <NavigationMenu
        mode="horizontal"
        selectedKey={selectedKey}
        items={items}
        onPrepare={preparePage}
        onNavigate={navigate}
      />
      <Tooltip title={darkModeLabel.value} placement="bottomRight">
        <Button type="text" aria-label={darkModeLabel.value} className="topnav-theme" onClick={() => toggleDark()}>
          <ThemeModeIcon mode={settingsStore.isDark ? 'light' : 'dark'} size={18} />
        </Button>
      </Tooltip>
    </header>
  )
})
