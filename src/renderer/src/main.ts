import { createApp } from 'vue'
import { createPinia } from 'pinia'
import type { RouteLocationNormalized } from 'vue-router'
import { message } from 'ant-design-vue'
import App from './App.vue'
import router from './router'
import { i18nPlugin } from './i18n'
import { useAccountsStore } from './stores/accounts'
import { useKeysStore } from './stores/keys'
import { useSettingsStore } from './stores/settings'

// ant-design-vue 组件按需自动引入（见 electron.vite.config.ts 的 Components 插件），
// 不要全量 app.use(Antd)。命令式 API（message / Modal / theme 等）按需具名导入。
// reset.css 是静态样式基线，与按需加载无关，需要全局引入。
import 'ant-design-vue/dist/reset.css'
import './assets/styles.css'

const pinia = createPinia()
const app = createApp(App).use(pinia).use(i18nPlugin)

// 语言包和两张表互不依赖。先订阅推送，再并行读取，首屏只等语言和主题就绪。
const settingsReady = useSettingsStore(pinia).load()
const accounts = useAccountsStore(pinia)
const keys = useKeysStore(pinia)
const offRenewal = window.api.onProactiveRenewal((payload) => accounts.applyRenewedCredentials(payload))
const offGateway = window.api.onKeyGatewayChanged((status) => keys.applyStatus(status))
let disposed = false
let openingProxy: RouteLocationNormalized | undefined
let releaseProxy: (() => void) | undefined
function leaveProxy(): void {
  openingProxy = undefined
  releaseProxy?.()
  releaseProxy = undefined
}
app.onUnmount(() => {
  disposed = true
  leaveProxy()
  offRenewal()
  offGateway()
})

// 键盘、首页卡片和直接跳转没有菜单按下事件。先启动读取，让页面模块并行加载。
// 同一窗口按表共用读取请求。只有导航最终落到该页时才提示错误。
router.beforeEach(to => {
  if (openingProxy) leaveProxy()
  if (to.name === 'accounts' && accounts.overview) void accounts.ensureRows().catch(() => {})
  if (to.name === 'keys' && keys.overview) void keys.ensureRows().catch(() => {})
})
router.beforeResolve(async (to, from) => {
  try {
    if (to.name === 'accounts') await accounts.ensureRows()
    if (to.name === 'keys') await keys.ensureRows()
    if (to.name === 'proxy' && from.name !== 'proxy') {
      // 先订阅再取一次状态，由配置决定需要哪张表。取消或离开时同时释放订阅。
      openingProxy = to
      const { useProxyStore } = await import('./stores/proxy')
      if (disposed || openingProxy !== to) return false
      const proxy = useProxyStore(pinia)
      releaseProxy = proxy.subscribe()
      await proxy.load({ scanClients: false, entering: true })
      if (openingProxy !== to) return false
    }
  } catch (error) {
    if (to.name === 'proxy') {
      if (openingProxy !== to) return false
      leaveProxy()
    }
    message.error((error as Error).message)
    return from.name ? false : { name: 'home' }
  }
})
router.afterEach((to, from, failure) => {
  if (openingProxy === to) {
    if (failure) leaveProxy()
    else openingProxy = undefined
  } else if (!failure && from.name === 'proxy' && to.name !== 'proxy') {
    leaveProxy()
  }
})
app.use(router)
const [path] = window.location.hash.slice(1).split(/[?#]/, 1)
const initialPath = path.replace(/\/$/, '')
const previewAccounts = initialPath !== '/accounts'
const previewKeys = initialPath !== '/keys'
const mounted = settingsReady.then(() => app.mount('#app'))
void Promise.all([mounted, accounts.load(previewAccounts), keys.load(previewKeys)]).then(() => {
  if (disposed) return
  accounts.startAutoRefresh()
  keys.startAutoRefresh()
  console.info(`[App] Initial data loaded in ${Math.round(performance.now())} ms`)
})
await mounted
