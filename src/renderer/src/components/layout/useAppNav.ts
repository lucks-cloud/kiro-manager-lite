/**
 * 导航菜单的数据与行为，左侧导航栏与顶部导航栏共用：菜单项、当前选中、跳转、明暗切换。
 */
import type { ComponentType } from 'react'
import { useDerived } from '@/state/hooks'
import { useNavigate } from 'react-router'
import { usePage, pageByName } from '@/router/pages'
import {
  HomeOutlined,
  TeamOutlined,
  KeyOutlined,
  CloudServerOutlined,
  ToolOutlined,
  FileTextOutlined,
  SettingOutlined,
  InfoCircleOutlined
} from '@ant-design/icons'
import { getSettingsStore } from '@/stores/settings'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { t } from '@/i18n'

/** 二级菜单项：key 就是路由名，只放文字 */
interface NavChild {
  key: string
  label: string
}

/** 一级菜单项。带 children 的是分组（如大模型网关），自己不对应页面，key 只用来记展开状态 */
export interface NavItem {
  key: string
  label: string
  icon: ComponentType
  children?: NavChild[]
}

export function useAppNav() {
  const route = usePage()
  const go = useNavigate()
  const settingsStore = getSettingsStore()
  const accountsStore = getAccountsStore()
  const keysStore = getKeysStore()

  // 二级页面（如常用工具下的各工具）用 meta.navKey 指向所属的一级菜单，没有就按路由名
  const selectedKey = route.navKey ?? route.name

  // 只在按下主键后加载目标页面。取消点击不会跳转，也不启动页面的后台任务。
  function preparePage(name: string): void {
    const page = pageByName.get(name)
    if (route.name === name || !page) return
    if (name === 'accounts' && accountsStore.overview) {
      void accountsStore.ensureRows().catch(() => {})
    }
    if (name === 'keys' && keysStore.overview) {
      // 与页面脚本并行读取。若预读失败，路由守卫仍能重试。
      void keysStore.ensureRows().catch(() => {})
    }
    void page.load().catch(() => {
      // 点击时仍由路由正常加载并报告错误。
    })
  }

  function navigate(info: { key: string | number }): void {
    const page = pageByName.get(String(info.key))
    if (page) void go(page.path)
  }

  /** logo 点击回主页 */
  function goHome(): void {
    if (route.name !== 'home') void go('/home')
  }

  const items = useDerived<NavItem[]>(() => {
    // 侧栏只数正常列表里的账号，不随「正在看回收站」变化
    const accountCount = accountsStore.liveCount
    return [
      { key: 'home', label: t('app.navHome'), icon: HomeOutlined },
      {
        key: 'accounts',
        label: accountCount ? t('app.navAccountsCount', { count: accountCount }) : t('app.navAccounts'),
        icon: TeamOutlined
      },
      {
        key: 'keys',
        label: keysStore.count ? t('app.navKeysCount', { count: keysStore.count }) : t('app.navKeys'),
        icon: KeyOutlined
      },
      {
        key: 'gateway',
        label: t('app.navProxy'),
        icon: CloudServerOutlined,
        children: [
          { key: 'proxy', label: t('app.navProxyLocal') },
          { key: 'relay', label: t('app.navProxyRelay') }
        ]
      },
      { key: 'tools', label: t('app.navTools'), icon: ToolOutlined },
      { key: 'logs', label: t('app.navLogs'), icon: FileTextOutlined },
      { key: 'settings', label: t('app.navSettings'), icon: SettingOutlined },
      { key: 'about', label: t('app.navAbout'), icon: InfoCircleOutlined }
    ]
  })

  /** 当前页所在的分组（一级菜单的 key）；不在任何分组里时为空 */
  const selectedGroup = items.value.find((item) => item.children?.some((child) => child.key === selectedKey))?.key

  /*
   * 快捷明暗切换：按当前实际明暗翻到另一边，固定成浅色 / 深色。
   * 「自动」下点一次也会变成固定值，想回到跟随系统去设置页选「自动」。
   */
  const darkModeLabel = useDerived(() => (settingsStore.isDark ? t('app.themeLightMode') : t('app.themeDarkMode')))

  function toggleDark(): void {
    void settingsStore.update({ themeMode: settingsStore.isDark ? 'light' : 'dark' })
  }

  return {
    items: items.value,
    selectedKey,
    selectedGroup,
    navigate,
    preparePage,
    goHome,
    darkModeLabel,
    toggleDark
  }
}
