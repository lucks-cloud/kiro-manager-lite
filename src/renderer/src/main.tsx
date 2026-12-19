import { StrictMode } from 'react'
import { clearTimers } from 'mobx-react-lite'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { ConfigProvider } from 'antd'
import { AppTheme } from './App'
import { createAppRouter } from './router'
import { getAccountsStore } from './stores/accounts'
import { getKeysStore } from './stores/keys'
import { getSettingsStore } from './stores/settings'
import 'antd/dist/reset.css'
import './assets/styles.css'

// 让命令式提示和确认框共享当前语言与主题。
ConfigProvider.config({ holderRender: (children) => <AppTheme>{children}</AppTheme> })

const settingsReady = getSettingsStore().load()
const accounts = getAccountsStore()
const keys = getKeysStore()
// 先订阅推送，再并行读取。只有首屏是明细页时才直接读取整张表。
const offRenewal = window.api.onProactiveRenewal((payload) => accounts.applyRenewedCredentials(payload))
const offGateway = window.api.onKeyGatewayChanged((status) => keys.applyStatus(status))
const path = window.location.hash.slice(1).replace(/[?#].*$/, '').replace(/\/$/, '')
const loaded = Promise.all([accounts.load(path !== '/accounts'), keys.load(path !== '/keys')])
const { router, dispose } = createAppRouter()
const container = document.getElementById('app')
if (!container) throw new Error('Missing #app container')
const root = createRoot(container)
let disposed = false
function shutdown() {
  if (disposed) return
  disposed = true
  root.unmount()
  dispose()
  offRenewal()
  offGateway()
  accounts.stopAutoRefresh()
  keys.stopAutoRefresh()
  // 卸载时同步释放未提交的观察者，防止延迟清理误取消新文档复用的定时器编号。
  clearTimers()
}
window.addEventListener('pagehide', shutdown, { once: true })
if (import.meta.hot) import.meta.hot.dispose(shutdown)

await settingsReady
if (!disposed) {
  root.render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  )
}
void loaded.then(() => {
  if (disposed) return
  accounts.startAutoRefresh()
  keys.startAutoRefresh()
  console.info(`[App] Initial data loaded in ${Math.round(performance.now())} ms`)
})
