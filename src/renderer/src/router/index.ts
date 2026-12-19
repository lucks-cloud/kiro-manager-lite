import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { TOOLS, toolRouteName } from '@/components/tools/registry'
import type { MessageKey } from '@/i18n'

declare module 'vue-router' {
  interface RouteMeta {
    /** 页面标题的文案 key，标题栏显示时再 t()，切换语言后跟着变 */
    titleKey?: MessageKey
    /** 二级页面所属的一级菜单，侧栏 / 顶栏据此高亮（见 useAppNav） */
    navKey?: string
    /** 常用工具二级页面对应的工具 id，标题取 findTool(toolId).title */
    toolId?: string
  }
}

/**
 * 常用工具的二级页面：每个工具一条 /tools/<id>，共用 ToolDetailView。
 * navKey 让侧栏 / 顶栏在二级页面上仍高亮「常用工具」（见 useAppNav）。
 */
const toolRoutes: RouteRecordRaw[] = TOOLS.map((tool) => ({
  path: `/tools/${tool.id}`,
  name: toolRouteName(tool.id),
  component: () => import('@/views/ToolDetailView.vue'),
  meta: { navKey: 'tools', toolId: tool.id }
}))

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/home' },
    {
      path: '/home',
      name: 'home',
      component: () => import('@/views/HomeView.vue'),
      meta: { titleKey: 'app.navHome' }
    },
    {
      path: '/accounts',
      name: 'accounts',
      component: () => import('@/views/AccountsView.vue'),
      meta: { titleKey: 'app.navAccounts' }
    },
    {
      path: '/keys',
      name: 'keys',
      component: () => import('@/views/KeysView.vue'),
      meta: { titleKey: 'app.navKeys' }
    },
    /*
     * 大模型网关：导航里是一个二级菜单，下面分本地反代与 API反代两页。
     * 本地反代的路由名沿用 proxy（各处按名字跳转的不用改）；
     * 旧地址 /proxy（含 ?tab=relay）跳到对应的子页。
     */
    {
      path: '/proxy',
      // 返回对象并清空 query：只给路径的话旧的 ?tab= 会被原样带到新地址上
      redirect: (to) => ({ path: to.query.tab === 'relay' ? '/proxy/relay' : '/proxy/local', query: {} })
    },
    {
      path: '/proxy/local',
      name: 'proxy',
      component: () => import('@/views/ProxyView.vue'),
      meta: { titleKey: 'app.navProxyLocal' }
    },
    {
      path: '/proxy/relay',
      name: 'relay',
      component: () => import('@/views/RelayView.vue'),
      meta: { titleKey: 'app.navProxyRelay' }
    },
    {
      path: '/tools',
      name: 'tools',
      component: () => import('@/views/ToolsView.vue'),
      meta: { titleKey: 'app.navTools' }
    },
    ...toolRoutes,
    {
      path: '/logs',
      name: 'logs',
      component: () => import('@/views/LogsView.vue'),
      meta: { titleKey: 'app.navLogs' }
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { titleKey: 'app.navSettings' }
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('@/views/AboutView.vue'),
      meta: { titleKey: 'app.navAbout' }
    }
  ]
})

export default router
