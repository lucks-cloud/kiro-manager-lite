import { registerLookupIpc } from './lookupIpc'
import { app, dialog, ipcMain, nativeImage, screen, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { registerDesktopIpc } from './desktopIpc'
import { registerHistoryIpc } from './historyIpc'
import { getIpInfo, testProxyIp, testSite } from './networkCheck'
import type { Account, IpSource, SiteTestId } from '../shared/types'
import { registerUpdateIpc } from './updateIpc'
import { registerProfileIpc } from './profileIpc'
import { handle, ok } from './ipcCore'
import { applyRuntimeSettings, registerIpc } from './ipc'
import { flushStore, getSettings } from './store'
import { normalizePortalLocale } from '../shared/portalLocale'
import { closePortalWindow, openAccountPortal, openInAppUrl, setInAppLocale } from './kiroPortal'
import {
  cancelLogin,
  completeSocialLogin,
  startSocialLogin,
  handleProtocolUrl,
  registerLoginFocusHandler,
  shutdownLoginServers,
  unregisterProtocol
} from './onlineLogin'
import { destroyTray, registerTrayCallbacks, setTrayEnabled } from './tray'
import { setupAppMenu } from './appMenu'
import {
  findAppProtocolUrl,
  handleAppProtocolUrl,
  isAppProtocolUrl,
  registerAppProtocol
} from './appProtocol'
import {
  clearProactiveRenewal,
  initProactiveRenewal,
  scheduleForActiveAccount
} from './proactiveRenewal'
import { flushUsageHistory } from './usageHistory'
import { flushRefreshTaskLog } from './refreshTaskLog'
import { flushGatewayHistory } from './gatewayHistory'
import { setActivity, watching } from './activity'
import { installConsoleBridge } from './consoleBridge'
import { initLogger, log, shutdownLogger } from './logger'
import { sendToRenderer } from './utils'
import { initializeKeyService, shutdownKeyServiceSync } from './keyService'
import { initProxyServer, shutdownProxySync } from './proxyServer'
import { pauseIde } from './kiroIde'
import { relayModelMetadata } from './relayModelMeta'
import { fetchRelayModels, testRelayLatency } from './relayProviders'
import type { RelayModelFetchInput, RelayModelMetaInput } from '../shared/types'
import { initRelayServer, shutdownRelaySync } from './relayServer'
import { applyThemeMode, windowBackground } from './appearance'
import { initBackupScheduler, stopBackupScheduler } from './backupScheduler'
import { clearCrewVerification } from './kiroCrewMac'
import { warmKiroMachineId } from './kiroEndpoints'
import { t } from './i18n'

/* 在 app 就绪前同步设置 Chromium 语言。navigator.language 读取全局区域，单独设置 Accept-Language 只影响请求头。 */
app.commandLine.appendSwitch('lang', normalizePortalLocale(getSettings().portalLocale))

// app.exit 等路径可能跳过 will-quit，进程结束时同步写入未保存的修改。
process.once('exit', flushStore)

let mainWindow: BrowserWindow | null = null
/** 是否正在真正退出应用（区别于「关闭按钮最小化到托盘」） */
let isQuitting = false

/**
 * 应用图标：打包后 resources 被 asarUnpack 释放到 app.asar.unpacked，
 * 开发时直接读仓库里的源文件。mac 与 win 用两套不同留白的图。
 */
function appIconPath(name: 'mac-icon' | 'windows-icon'): string {
  const dir = app.isPackaged
    ? join(process.resourcesPath, 'app.asar.unpacked', 'resources', 'icons')
    : join(__dirname, '../../resources/icons')
  return join(dir, `${name}.png`)
}

/**
 * 默认窗口尺寸。1600x1200 在 1080p 等较矮的屏幕上会超出工作区，
 * 因此按当前显示器可用区域收一下，避免窗口一开就被系统裁掉或顶出屏幕。
 */
function defaultWindowSize(): { width: number; height: number } {
  const { width: aw, height: ah } = screen.getPrimaryDisplay().workAreaSize
  return {
    width: Math.min(1600, Math.max(940, aw - 80)),
    height: Math.min(1200, Math.max(620, ah - 80))
  }
}

function createWindow(): void {
  const { width, height } = defaultWindowSize()
  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 940,
    minHeight: 620,
    show: false,
    // Windows / Linux 的窗口与任务栏图标；macOS 用的是 Dock 图标，不看这里
    ...(process.platform === 'darwin' ? {} : { icon: appIconPath('windows-icon') }),
    autoHideMenuBar: true,
    // 先按主题风格设好 themeSource，「自动」时才能按系统当前明暗取底色
    backgroundColor: (applyThemeMode(getSettings().themeMode), windowBackground()),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      // 自动刷新的定时器跑在渲染进程里，窗口最小化到托盘后页面转入后台，
      // Chromium 默认会节流甚至冻结定时器，导致刷新迟迟不执行，这里必须关掉
      backgroundThrottling: false
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())
  const win = mainWindow
  setActivity([])
  const contents = win.webContents
  contents.ipc.on('app:activity', (event, names: unknown) => {
    if (win === mainWindow && event.senderFrame === contents.mainFrame) setActivity(names)
  })
  contents.on('did-start-navigation', event => {
    if (event.isMainFrame && !event.isSameDocument && win === mainWindow) setActivity([])
  })
  contents.on('render-process-gone', () => {
    if (win === mainWindow) setActivity([])
  })
  function notifyVisibility(): void {
    if (!win.isDestroyed()) win.webContents.send('app:visibility', win.isVisible() && !win.isMinimized())
  }
  win.on('hide', notifyVisibility)
  win.on('show', notifyVisibility)
  win.on('minimize', notifyVisibility)
  win.on('restore', notifyVisibility)

  // 渲染进程加载失败时留下线索：dev 模式下最常见的原因是 Vite dev server 已停止
  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error(`[Window] 渲染进程加载失败 ${code} ${desc} ${url}`)
  })

  /*
   * 把渲染进程的日志转发到主进程 stdout。
   * 打包后的应用没法随手开 DevTools，自动刷新之类的问题只能靠日志定位，
   * 这里只转发本应用自己打的 [Xxx] 前缀日志与错误，避免第三方库的噪音。
   */
  mainWindow.webContents.on('console-message', ({ level, message }) => {
    if (typeof message !== 'string') return
    const important = level === 'warning' || level === 'error'
    // 只关心本应用自己打的 [Xxx] 前缀日志与警告以上级别，避免第三方库刷屏
    if (!important && !message.startsWith('[')) return
    // 直接写入日志中心，保留渲染层的分类前缀。
    log(level === 'error' ? 'error' : level === 'warning' ? 'warn' : 'info', message)
  })

  // 关闭按钮：启用托盘时按设置决定最小化到托盘还是退出，实现后台常驻。
  // 隐藏而非销毁可以保留渲染进程状态（路由 / 内存数据），再次打开不会退回主页。
  mainWindow.on('close', (event) => {
    const settings = getSettings()
    if (isQuitting || !settings.trayEnabled) return

    let action = settings.closeAction
    /*
     * 「每次询问」：交给界面弹 a-modal，选完经 app:close-choice 回来再执行（见 applyCloseChoice）。
     * 页面还没加载完或已经崩了就收不到消息，窗口会关不掉，这种情况退回系统原生对话框。
     */
    if (action === 'ask' && mainWindow && !mainWindow.webContents.isLoading() && !mainWindow.webContents.isCrashed()) {
      event.preventDefault()
      sendToRenderer(mainWindow, 'app:confirm-close')
      return
    }
    if (action === 'ask') {
      const choice = dialog.showMessageBoxSync(mainWindow!, {
        type: 'question',
        buttons: [t('app.closeMinimize'), t('app.closeQuit'), t('app.closeCancel')],
        defaultId: 0,
        cancelId: 2,
        title: t('app.closeTitle'),
        message: t('app.closeMessage'),
        detail: t('app.closeDetail')
      })
      if (choice === 2) {
        event.preventDefault()
        return
      }
      action = choice === 0 ? 'minimize' : 'quit'
    }

    if (action === 'minimize') event.preventDefault()
    applyCloseChoice(action)
  })

  // 窗口真正销毁后清空引用，避免后续访问已销毁对象（Object has been destroyed）
  mainWindow.on('closed', () => {
    setActivity([])
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** 执行关闭窗口的选择：最小化到托盘或退出。原生对话框和界面的 a-modal 共用 */
function applyCloseChoice(action: 'minimize' | 'quit'): void {
  if (action === 'minimize') {
    mainWindow?.hide()
    // macOS：隐藏窗口的同时隐藏 Dock 图标，彻底常驻到菜单栏
    if (process.platform === 'darwin') app.dock?.hide()
    return
  }
  // 选择退出：置位后走正常退出流程，避免被 close 监听再次拦截
  isQuitting = true
  app.quit()
}

// 界面里「关闭窗口」确认框的选择；取消什么都不做
ipcMain.handle('app:close-choice', (_e, choice: unknown) => {
  if (choice === 'minimize' || choice === 'quit') applyCloseChoice(choice)
  return { success: true }
})

function focusWindow(): void {
  // 窗口不存在或已被销毁时重新创建
  if (!mainWindow || mainWindow.isDestroyed()) return createWindow()
  if (process.platform === 'darwin') app.dock?.show()
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

// 社交登录的 kiro:// 回调在 Windows/Linux 上以命令行参数唤起第二个实例
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    const appUrl = findAppProtocolUrl(commandLine)
    if (appUrl) {
      return handleAppProtocolUrl(appUrl, focusWindow, () => mainWindow)
    }
    const url = commandLine.find((arg) => arg.startsWith('kiro://'))
    if (url) handleProtocolUrl(url, mainWindow)
    focusWindow()
  })
}

// macOS 上通过 open-url 唤起
app.on('open-url', (event, url) => {
  event.preventDefault()
  if (isAppProtocolUrl(url)) {
    return handleAppProtocolUrl(url, focusWindow, () => mainWindow)
  }
  handleProtocolUrl(url, mainWindow)
})

app.whenReady().then(() => {
  electronApp.setAppUserModelId('dev.kiro.account.lite')

  // 日志中心要最先启动，后面各模块的启动日志才不会漏
  initLogger((total) => {
    if (watching('log:appended')) sendToRenderer(mainWindow, 'log:appended', total)
  })
  installConsoleBridge(log)
  // UA 里的机器码首次计算要跑 ioreg / REG，提前异步算好，免得第一个请求同步阻塞主线程
  warmKiroMachineId()

  // 开发态的 Dock 图标默认是 Electron 的，手动换成应用图标。
  // 打包后由 .app 里的 icns 提供，这里不覆盖，避免二次缩放变糊。
  if (process.platform === 'darwin' && !app.isPackaged) {
    const dockIcon = nativeImage.createFromPath(appIconPath('mac-icon'))
    if (!dockIcon.isEmpty()) app.dock?.setIcon(dockIcon)
  }
  app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

  // 本应用自有协议，常驻注册（区别于社交登录临时接管的 kiro://）
  if (!app.commandLine.hasSwitch('no-register-protocols')) registerAppProtocol()

  const initialSettings = getSettings()
  applyRuntimeSettings(initialSettings)
  setInAppLocale(initialSettings.portalLocale)
  // 授权回调页的「返回应用」按钮靠这个回调把主窗口带到前台
  registerLoginFocusHandler(focusWindow)
  initProactiveRenewal(() => mainWindow)
  const getWindow = () => mainWindow
  registerLookupIpc()
  registerIpc(registerProfileIpc(getWindow, { setTrayEnabled, setInAppLocale }))
  handle('accounts:open-portal', async (_e, account: Account) =>
    ok(await openAccountPortal(account))
  )

  /** 用内置浏览器打开链接（Stripe 账单 / 结算页） */
  handle('app:open-in-app-browser', async (_e, url: string, title?: string) =>
    ok(await openInAppUrl(url, title || 'Kiro'))
  )

  handle('login:start-social', async (_e, provider: 'Google' | 'Github', privateMode?: boolean) =>
    ok(await startSocialLogin(provider, privateMode))
  )

  handle('login:complete-social', async (_e, code: string, state: string) =>
    ok(await completeSocialLogin(code, state))
  )

  registerUpdateIpc(() => mainWindow)
  handle('tools:ip-info', async () => ok(await getIpInfo()))
  handle('settings:test-proxy', async (_e, source: IpSource) => ok(await testProxyIp(source)))
  handle('tools:site-test', async (_e, id: SiteTestId) => ok(await testSite(id)))
  handle('relay:fetch-models', async (_e, input: RelayModelFetchInput) => ok(await fetchRelayModels(input)))
  handle('relay:model-metadata', async (_e, input: RelayModelMetaInput) => ok(await relayModelMetadata(input)))
  handle('relay:test-latency', async (_e, baseUrl: string) => ok(await testRelayLatency(String(baseUrl ?? ''))))
  registerHistoryIpc()
  registerDesktopIpc(() => mainWindow)
  pauseIde()
  // 恢复上次的 API Key 接管；状态变化主动推送给渲染进程。
  void initializeKeyService((status) => sendToRenderer(mainWindow, 'key-gateway:changed', status))
  // 本地反代：状态与请求日志主动推给界面；配置里开了自动启动就直接起服务
  initProxyServer(
    (event, payload) => sendToRenderer(mainWindow, `proxy:${event}`, payload),
    app.getVersion()
  )
  // API反代的本机转发服务：有供应商就起，状态与请求日志同样主动推给界面
  initRelayServer((event, payload) => sendToRenderer(mainWindow, `relay:${event}`, payload))
  // macOS 顶部菜单栏（中文菜单 + 页面导航），其他平台维持默认
  setupAppMenu({ focusWindow, getWindow: () => mainWindow })
  createWindow()

  // Windows / Linux 冷启动经协议唤起时，URL 挂在命令行参数上
  const launchUrl = findAppProtocolUrl(process.argv)
  if (launchUrl) handleAppProtocolUrl(launchUrl, focusWindow, () => mainWindow)

  // 按上次持久化的激活账号，启动即恢复主动续期调度（若功能已开启）
  scheduleForActiveAccount()
  // 备份计划：开了就按周期静默备份；启动时若已过点会立即补一次
  initBackupScheduler((status) => sendToRenderer(mainWindow, 'backup:status', status))

  // 先登记回调，再按设置决定是否真正创建托盘图标
  registerTrayCallbacks({
    onShowWindow: focusWindow,
    onPanelVisibility: visible => sendToRenderer(mainWindow, 'tray:panel-visibility', visible),
    // 不直接退出：先把主窗口带到前台，让渲染进程弹确认框，确认后走 app:quit
    onQuit: () => {
      focusWindow()
      sendToRenderer(mainWindow, 'app:confirm-quit')
    },
    onAction: (action) => {
      focusWindow()
      sendToRenderer(mainWindow, 'tray:action', action)
    }
  })
  setTrayEnabled(getSettings().trayEnabled)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
    else focusWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// 兜住所有退出入口（Cmd+Q、应用菜单退出、系统关机等），让 close 拦截失效
app.on('before-quit', () => {
  isQuitting = true
})

/*
 * 收到 SIGTERM 时走正常退出，而不是直接被结束。
 * 应用内更新的助手脚本、pkg 的 preinstall 在本应用迟迟不退时会发 TERM；
 * 走 app.quit() 才会执行 will-quit 里的收尾（还原 Kiro IDE 端点、停反代、刷盘）。
 * Windows 没有这个信号，安装助手在那边按进程号等待。
 */
process.on('SIGTERM', () => {
  isQuitting = true
  app.quit()
})

// 退出前一定要把临时接管的 kiro:// 协议还给 Kiro IDE，
// 并把还没落盘的积分日志刷出去
app.on('will-quit', () => {
  clearCrewVerification()
  cancelLogin()
  shutdownLoginServers()
  unregisterProtocol()
  clearProactiveRenewal('app quitting')
  stopBackupScheduler()
  flushUsageHistory()
  flushRefreshTaskLog()
  flushGatewayHistory()
  // 同步还原 Kiro IDE 端点后再退出，避免 IDE 指向已停止的本地网关。
  pauseIde()
  shutdownKeyServiceSync()
  shutdownProxySync()
  shutdownRelaySync()
  // 内置浏览器是 BaseWindow，不受主窗口关闭影响，得显式收掉
  closePortalWindow()
  destroyTray()
  // 主库的合并写入最后刷：上面几步（还原端点等）可能还会改数据
  flushStore()
  void shutdownLogger()
})
