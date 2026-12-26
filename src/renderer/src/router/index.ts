import { errorMessage } from '@shared/errors'
import { createHashRouter, replace, type LoaderFunctionArgs, type RouteObject } from 'react-router'
import { message } from 'antd'
import App from '@/App'
import { getAccountsStore } from '@/stores/accounts'
import { getKeysStore } from '@/stores/keys'
import { pages, type Page } from './pages'

/** 路由模块与明细请求并行。切页时由路由器取消已过时的加载。 */
export function createAppRouter() {
  let activePath = '/home'
  let releaseProxy: (() => void) | undefined

  async function prepare(name: string, { request }: LoaderFunctionArgs) {
    const { signal } = request
    try {
      if (name === 'accounts') await getAccountsStore().ensureRows()
      if (name === 'keys') await getKeysStore().ensureRows()
      if (name === 'proxy' && !releaseProxy) {
        const { getProxyStore } = await import('@/stores/proxy')
        if (signal.aborted) return null
        // 必须先监听再读取快照，以免漏掉进入期间的网关状态推送。
        const store = getProxyStore()
        const release = store.subscribe()
        releaseProxy = () => {
          if (releaseProxy !== cleanup) return
          signal.removeEventListener('abort', cleanup)
          releaseProxy = undefined
          release()
        }
        const cleanup = releaseProxy
        signal.addEventListener('abort', cleanup, { once: true })
        await store.load({ scanClients: false, entering: true })
      }
      return null
    } catch (error) {
      if (signal.aborted) return null
      if (name === 'proxy') releaseProxy?.()
      message.error(errorMessage(error))
      return replace(activePath)
    }
  }

  function pageRoute(page: Page): RouteObject {
    return {
      path: page.path,
      id: page.name,
      lazy: async () => ({ Component: (await page.load()).default }),
      loader: (args) => prepare(page.name, args)
    }
  }

  const router = createHashRouter([
    {
      path: '/',
      Component: App,
      HydrateFallback: () => null,
      children: [
        { index: true, loader: () => replace('/home') },
        {
          path: 'proxy',
          loader: ({ request }) =>
            replace(new URL(request.url).searchParams.get('tab') === 'relay' ? '/proxy/relay' : '/proxy/local')
        },
        ...pages.filter((page) => !page.toolId).map(pageRoute),
        {
          // 并行加载面包屑和所选工具，正文就绪后再切换页面。
          lazy: async () => ({ Component: (await import('@/views/ToolDetailView')).default }),
          children: pages.filter((page) => page.toolId).map(pageRoute)
        },
        { path: '*', loader: () => replace('/home') }
      ]
    }
  ])
  const unsubscribe = router.subscribe((state) => {
    if (state.navigation.state !== 'idle' || !state.initialized) return
    activePath = state.location.pathname
    // 托盘跳转被取消或载入失败时，下次进入管理页不再打开旧详情。
    const accounts = getAccountsStore()
    if (accounts.detailRequest && !state.matches.some((match) => match.route.id === 'accounts')) {
      accounts.clearDetailRequest()
    }
    const keys = getKeysStore()
    if (keys.detailRequest && !state.matches.some((match) => match.route.id === 'keys')) {
      keys.clearDetailRequest()
    }
    if (!state.matches.some((match) => match.route.id === 'proxy')) releaseProxy?.()
  })
  return {
    router,
    dispose() {
      unsubscribe()
      releaseProxy?.()
      router.dispose()
    }
  }
}
