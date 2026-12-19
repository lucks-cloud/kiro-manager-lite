import { useLocation } from 'react-router'
import type { ComponentType } from 'react'
import type { MessageKey } from '@/i18n'
import { TOOLS, toolRouteName } from '@/components/tools/registry'

export interface Page {
  name: string
  path: string
  titleKey?: MessageKey
  navKey?: string
  toolId?: string
  load: () => Promise<{ default: ComponentType }>
}

// 标题和菜单只保存翻译键，切换界面语言时跟随重绘。工具详情也可以由桌面协议唤起。
export const pages: readonly [Page, ...Page[]] = [
  { name: 'home', path: '/home', titleKey: 'app.navHome', load: () => import('@/views/HomeView') },
  { name: 'accounts', path: '/accounts', titleKey: 'app.navAccounts', load: () => import('@/views/AccountsView') },
  { name: 'keys', path: '/keys', titleKey: 'app.navKeys', load: () => import('@/views/KeysView') },
  { name: 'proxy', path: '/proxy/local', titleKey: 'app.navProxyLocal', load: () => import('@/views/ProxyView') },
  { name: 'relay', path: '/proxy/relay', titleKey: 'app.navProxyRelay', load: () => import('@/views/RelayView') },
  { name: 'tools', path: '/tools', titleKey: 'app.navTools', load: () => import('@/views/ToolsView') },
  ...TOOLS.map((tool) => ({
    name: toolRouteName(tool.id),
    path: `/tools/${tool.id}`,
    navKey: 'tools',
    toolId: tool.id,
    load: tool.load
  })),
  { name: 'logs', path: '/logs', titleKey: 'app.navLogs', load: () => import('@/views/LogsView') },
  { name: 'settings', path: '/settings', titleKey: 'app.navSettings', load: () => import('@/views/SettingsView') },
  { name: 'about', path: '/about', titleKey: 'app.navAbout', load: () => import('@/views/AboutView') }
]

export const pageByName = new Map(pages.map((page) => [page.name, page]))
const pageByPath = new Map(pages.map((page) => [page.path, page]))

export function usePage(): Page {
  const { pathname } = useLocation()
  return pageByPath.get(pathname.replace(/\/$/, '')) ?? pages[0]
}
