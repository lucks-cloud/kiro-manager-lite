// 使用独立浏览上下文打开指定账号的门户，工具条跟踪导航状态。
import {
  app,
  BaseWindow,
  BrowserWindow,
  Menu,
  WebContentsView,
  clipboard,
  screen,
  session as electronSession,
  shell,
  ipcMain
} from 'electron'
import { inAppChromeUserAgent } from './portalAgent'
import { join } from 'path'
import { acceptLanguageFor, DEFAULT_PORTAL_LOCALE, normalizePortalLocale } from '../shared/portalLocale'
import { normalizePortalTimeZone } from '../shared/portalTimeZone'
import { listAvailableProfiles } from './kiroApi'
import { recordOutbound } from './outboundLog'
import type { Account, AppSettings } from '../shared/types'
import { currentLanguage, t } from './i18n'

const PORTAL_ORIGIN = 'https://app.kiro.dev'

/**
 * 私密会话：分区名不带 persist: 前缀，Electron 就只在内存里保存，
 * 应用退出即消失，也不会与主窗口或其它账号共用登录态。
 */
const PARTITION = 'kiro-portal-private'

/** 工具条高度：第一行标题（macOS 红绿灯也在这一行），第二行后退前进刷新 + 地址栏 + 跳转 + 更多 */
const BAR_HEIGHT = 44 + 38

/**
 * 排查出网 IP 用的几个站点。
 * 三家的判定库不一致（尤其是地区归属），结果可疑时能交叉比对。
 */
const IP_LOOKUP_SITES = [
  { label: 'ip.me', url: 'https://ip.me/' },
  { label: 'ip.nchu.edu.cn', url: 'https://ip.nchu.edu.cn/' },
  { label: 'ipip.net', url: 'https://www.ipip.net/' }
]

/** 让 Chromium 判断连接超时。仅对尚未提交的 GET 的瞬时网络错误补试一次。 */
const LOAD_ATTEMPTS = 2
const RETRYABLE_ERRORS = new Set([
  'ERR_TIMED_OUT', 'ERR_CONNECTION_TIMED_OUT', 'ERR_CONNECTION_RESET',
  'ERR_CONNECTION_CLOSED', 'ERR_NETWORK_CHANGED', 'ERR_EMPTY_RESPONSE'
])

const CHROME_UA = inAppChromeUserAgent()

/** 只跟踪私有分区里的网页，包含原生登录弹窗，不含工具条和应用主界面。 */
const portalPages = new Set<Electron.WebContents>()
let portalLocale = DEFAULT_PORTAL_LOCALE
let acceptLanguage = acceptLanguageFor(portalLocale)
let portalTimeZone = ''
let portalSession: Electron.Session | undefined

/**
 * 把干净的 UA 设成全局默认值。
 *
 * 只设会话级 / webContents 级都不够——window.open 弹出的子窗口，UA 在创建那一刻
 * 就定好了：session.setUserAgent 管不到子窗口的首个请求，在 did-create-window 里
 * 补设也已经太晚，首个请求与 navigator.userAgent 里仍是带 Electron 的那串。
 * 只有 app.userAgentFallback 会被新建的 webContents 在创建时取用。
 *
 * 惰性设置：只在真正打开内置浏览器时才改，主窗口已经创建完毕不受影响；
 * 应用对外的接口请求都在主进程用 undici 显式带 UA 发出，也不走这个值。
 */
function getPortalSession(): Electron.Session {
  if (!portalSession) {
    app.userAgentFallback = CHROME_UA
    portalSession = electronSession.fromPartition(PARTITION)
    portalSession.setUserAgent(CHROME_UA, acceptLanguage)
  }
  return portalSession
}

/**
 * 会话只控制网络语言。通过 Chromium 的页面设置同步 navigator 和 Intl，
 * 不向远程页面注入脚本，也不拦截资源请求。
 */
async function applyPageLocale(page: Electron.WebContents): Promise<void> {
  if (page.isDestroyed()) return
  try {
    const client = page.debugger
    if (!client.isAttached()) client.attach()
    await Promise.all([
      // 空 userAgent 保留原有 UA，只设置语言列表。
      client.sendCommand('Emulation.setUserAgentOverride', { userAgent: '', acceptLanguage }),
      client.sendCommand('Emulation.setLocaleOverride', { locale: portalLocale })
    ])
  } catch (error) {
    // 同源原生弹窗可能和父页面共用渲染进程，此时已共享父页面的 Intl 地区。
    if (page.isDestroyed() || (error instanceof Error && /Another locale override|target closed/i.test(error.message))) return
    console.warn('[KiroPortal] 无法同步网页地区', error)
  }
}

/** 只改变网页的时区。空字符串撤销覆盖，让 Chromium 再次跟随系统时区。 */
async function applyPageTimeZone(page: Electron.WebContents, timezoneId: string): Promise<void> {
  if (page.isDestroyed()) return
  try {
    const client = page.debugger
    if (!client.isAttached()) client.attach()
    await client.sendCommand('Emulation.setTimezoneOverride', { timezoneId })
  } catch (error) {
    if (page.isDestroyed() || (error instanceof Error && /already in effect|target closed/i.test(error.message))) return
    console.warn('[KiroPortal] 无法同步网页时区', error)
  }
}

async function applyPageRegion(page: Electron.WebContents): Promise<void> {
  await Promise.all([applyPageLocale(page), portalTimeZone && applyPageTimeZone(page, portalTimeZone)])
}

/** 只更新私有分区和已打开的网页。保留登录和表单，用户刷新时页面就能读到新设置。 */
export async function applyPortalSettings(settings: Pick<AppSettings, 'portalLocale' | 'portalTimeZone'>): Promise<void> {
  const locale = normalizePortalLocale(settings.portalLocale)
  const preference = normalizePortalTimeZone(settings.portalTimeZone)
  const timeZone = preference === 'system' ? '' : preference
  const localeChanged = locale !== portalLocale
  const zoneChanged = timeZone !== portalTimeZone
  if (!localeChanged && !zoneChanged) return
  if (localeChanged) {
    portalLocale = locale
    acceptLanguage = acceptLanguageFor(locale)
    portalSession?.setUserAgent(CHROME_UA, acceptLanguage)
  }
  portalTimeZone = timeZone
  const updates: Promise<void>[] = []
  for (const page of portalPages) {
    if (localeChanged) updates.push(applyPageLocale(page))
    if (zoneChanged) updates.push(applyPageTimeZone(page, timeZone))
  }
  await Promise.all(updates)
}

/** 浏览外部站点的视图一律不给 Node 能力，也不注入 preload */
function contentWebPreferences(): Electron.WebPreferences {
  return {
    partition: PARTITION,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    webviewTag: false,
    preload: undefined,
    /*
     * 后台不降频。默认窗口失焦后 Chromium 会把定时器压到 1 秒一次，
     * 切回来时页面要重新追进度，表现就是「卡一下才恢复」。
     */
    backgroundThrottling: false,
    /** 关掉拼写检查：首次会去下载词典，浏览网页用不上 */
    spellcheck: false,
    /** 缓存编译后的字节码，同一站点第二次打开省掉 JS 重新编译 */
    v8CacheOptions: 'code'
  }
}

/**
 * 网页窗口尺寸：目标 1600x1200，但按当前显示器可用区域收一下。
 * 1080p 等较矮的屏幕放不下 1200 高，硬开会被系统裁掉或顶出屏幕。
 */
function portalWindowSize(): { width: number; height: number } {
  const { width: aw, height: ah } = screen.getPrimaryDisplay().workAreaSize
  return {
    width: Math.min(1600, Math.max(900, aw - 80)),
    height: Math.min(1200, Math.max(600, ah - 80))
  }
}

/** 保留 WebContents 引用。窗口关闭后，视图上的 webContents 可能已被清空。 */
interface PortalBarEntry {
  win: BaseWindow
  content: Electron.WebContents
  bar: Electron.WebContents
  preparing: boolean
  /** 应用交付的授权链接，即使首次响应丢失，也只能由用户主动重试。 */
  authorizedUrl?: string
  failedUrl?: string
  /** 导航提交前 getURL() 还没有新地址，工具条先展示目标地址。 */
  pendingUrl?: string
  /** 受控导航入口，错误页的刷新按钮也走它。 */
  load?: (url: string) => void
  notify?: () => void
  cancel?: () => void
  /** 让导航事件推送的状态带上重试进度。 */
  note?: string
}

const bars = new Map<number, PortalBarEntry>()

/** 复用官网主窗口，切换账号时更新 Cookie 并重新加载。 */
let portalWindow: BaseWindow | null = null
/** 换账号时重新进入首页。 */
let portalLoad: ((url: string) => void) | null = null

/** 本会话开出来的全部窗口（主窗口 + 弹窗），退出时统一收掉 */
const openedWindows = new Set<BaseWindow>()

/**
 * 需要保留 window.opener 的地址：这类登录流程靠 opener.postMessage 把结果
 * 回传给发起页，一旦我们改用自建窗口（deny + 手动开），opener 就断了、登录走不完。
 * 命中时退回原生弹窗——没有工具条，但流程完整，这个取舍必须偏向能用。
 */
const OPENER_SENSITIVE =
  /(accounts\.google\.|appleid\.apple\.com|github\.com\/(login|sessions)|amazoncognito\.com|oauth|openid|\/signin|\/sso|saml)/i

/** 授权标识也可能出现在路径中。错误页和域名统计只需要来源。 */
function pageOrigin(url: string): string {
  const parsed = URL.parse(url)
  return parsed && (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.origin : ''
}

/**
 * 只跟踪工具条和应用显式发起的 GET。每次 loadURL 各有自己的 Promise，
 * 旧导航的失败不会误伤新地址。主帧一经提交就解除重试，即使页面还在流式输出、
 * 等待脚本或子资源，也不能用 dom-ready 是否到达来判断连接是否中断。
 */
function installNavGuard(wc: Electron.WebContents, entry?: PortalBarEntry): (url: string) => void {
  let active: { started: boolean; redirected: boolean } | undefined

  const cancel = (): void => {
    active = undefined
    if (!entry) return
    entry.note = undefined
    entry.pendingUrl = undefined
    entry.notify?.()
  }
  if (entry) entry.cancel = cancel

  const showError = (target: string, code: number, desc: string): void => {
    if (wc.isDestroyed() || target.startsWith('data:')) return
    if (entry) entry.failedUrl = target
    const page = `data:text/html;charset=utf-8,${encodeURIComponent(errorHtml(target, code, desc))}`
    // 仅在本地错误页监听按钮。页面拿不到原始链接，也不能指定重试目标。
    void wc.loadURL(page).then(async () => {
      if (wc.isDestroyed() || wc.getURL() !== page) return
      const clicked = await wc.executeJavaScriptInIsolatedWorld(1001, [{ code: `
        new Promise(resolve => {
          const button = document.getElementById('retry')
          if (!button) return resolve(false)
          button.disabled = false
          button.addEventListener('click', () => resolve(true), { once: true })
          window.addEventListener('pagehide', () => resolve(false), { once: true })
        })
      ` }])
      if (!clicked || wc.isDestroyed() || wc.getURL() !== page || active) return
      if (entry) runNavAction(wc, 'reload', entry)
      else load(target)
    }).catch(() => undefined)
  }

  const load = (url: string, attempt = 1): void => {
    if (wc.isDestroyed()) return
    const request = { started: false, redirected: false }
    active = request
    if (entry) {
      entry.pendingUrl = url
      entry.note = attempt > 1 ? t('app.browserRetrying', { attempt, total: LOAD_ATTEMPTS }) : undefined
      entry.notify?.()
    }
    wc.loadURL(url, { userAgent: CHROME_UA }).then(
      () => {
        // 同文档跳转等可能没有 did-navigate。
        if (active === request) cancel()
      },
      (error: NodeJS.ErrnoException) => {
        if (active !== request || wc.isDestroyed()) return
        cancel()
        // 用户停止、改址、下载或被页面取消，均不应触发重放或覆盖当前页。
        if (error.errno === -3 || error.code === 'ERR_ABORTED') return
        if (url !== entry?.authorizedUrl && !request.redirected &&
            attempt < LOAD_ATTEMPTS && RETRYABLE_ERRORS.has(error.code ?? '')) {
          load(url, attempt + 1)
          return
        }
        const timeout = error.code === 'ERR_TIMED_OUT' || error.code === 'ERR_CONNECTION_TIMED_OUT'
        showError(url, error.errno ?? 0, timeout ? t('app.connectTimeout') : error.code ?? t('app.browserUnknownError'))
      }
    )
  }

  wc.on('did-start-navigation', ({ isMainFrame, isSameDocument, url }) => {
    if (!isMainFrame || isSameDocument) return
    // 首次 start 对应 loadURL。之后页面自行跳走，不能再重放原先的地址。
    if (active?.started) cancel()
    if (active) active.started = true
    if (entry && !url.startsWith('data:')) {
      entry.pendingUrl = url
      entry.notify?.()
    }
  })
  wc.on('did-redirect-navigation', ({ isMainFrame, url }) => {
    if (!isMainFrame) return
    if (active) active.redirected = true
    if (entry && !url.startsWith('data:')) {
      entry.pendingUrl = url
      entry.notify?.()
    }
  })
  wc.on('did-navigate', (_e, url) => {
    cancel()
    if (entry && !url.startsWith('data:')) entry.failedUrl = undefined
  })
  wc.on('render-process-gone', (_e, details) => {
    const target = entry?.pendingUrl || wc.getURL()
    cancel()
    showError(target, 0, t('app.browserProcessGone', { reason: details.reason }))
  })
  wc.once('destroyed', () => { active = undefined })
  return load
}

/** 合并同一轮事件，只有工具条实际显示的内容有变化时才发 IPC。 */
function pipeStateToBar(entry: PortalBarEntry): void {
  const { bar, content: wc } = entry
  let ready = false
  let queued = false
  const snapshot = () => ({
    url: entry.pendingUrl || entry.failedUrl || wc.getURL(),
    title: wc.getTitle(),
    canGoBack: wc.navigationHistory.canGoBack(),
    canGoForward: wc.navigationHistory.canGoForward(),
    loading: entry.preparing || wc.isLoadingMainFrame(),
    note: entry.note
  })
  let previous: ReturnType<typeof snapshot> | undefined

  const notify = (): void => {
    if (!ready || queued) return
    queued = true
    setImmediate(() => {
      queued = false
      if (bar.isDestroyed() || wc.isDestroyed()) return
      const state = snapshot()
      if (previous && previous.url === state.url && previous.title === state.title &&
          previous.canGoBack === state.canGoBack && previous.canGoForward === state.canGoForward &&
          previous.loading === state.loading && previous.note === state.note) return
      previous = state
      bar.send('portal-bar:state', state)
    })
  }

  entry.notify = notify
  wc.on('did-navigate-in-page', (_event, _url, isMainFrame) => {
    if (isMainFrame) notify()
  })
  wc.on('page-title-updated', notify)
  wc.on('did-start-loading', notify)
  wc.on('did-finish-load', notify)
  wc.on('did-stop-loading', () => {
    if (!entry.preparing && !wc.isLoadingMainFrame()) entry.pendingUrl = undefined
    notify()
  })
  // 工具条可能晚于网页就绪，首次加载或重载时强制同步。
  bar.on('did-finish-load', () => {
    ready = true
    previous = undefined
    notify()
  })
}

/**
 * 把导航留在应用内。
 *
 * 系统浏览器里没有这份会话，支付页、AWS 文档这类站外链接一旦交给它，流程就直接断掉，
 * 所以 http(s) 一律用应用内新窗口承载，并对新窗口递归挂上同样的规则。
 *
 * 弹窗保持 action: 'allow'（原生窗口、没有工具条）而不是自己另开一个带工具条的窗口——
 * 换成 deny + 手动开窗会断掉 window.opener，而「用 Google 登录」这类流程
 * 正是靠 opener.postMessage 把结果回传给发起页的。
 */
function keepNavigationInApp(contents: Electron.WebContents): void {
  portalPages.add(contents)
  contents.once('destroyed', () => portalPages.delete(contents))
  // 打开开发者工具可能断开原先的调试会话。
  contents.on('devtools-closed', () => {
    if (!contents.isDestroyed() && !contents.debugger.isAttached()) void applyPageRegion(contents)
  })
  // 内置浏览器（Stripe 账单、Kiro 官网后台等）的顶层导航也登记进出站域名统计。
  // 只登记顶层页面的来源，不能把可能包含会话标识的路径传给统计。
  contents.on('did-navigate', (_e, url) => {
    const origin = pageOrigin(url)
    if (origin) recordOutbound(origin)
  })
  contents.setWindowOpenHandler(({ url, postBody }) => {
    if (url !== 'about:blank' && !/^https?:\/\//i.test(url)) {
      // 非 http(s)（mailto、itms-apps 等）Electron 渲染不了，交给系统处理
      void shell.openExternal(url)
      return { action: 'deny' }
    }

    /*
     * 登录类地址退回原生弹窗：自建窗口会断掉 window.opener，
     * 而这类流程正是靠 opener.postMessage 回传结果的。
     */
    if (url === 'about:blank' || postBody || OPENER_SENSITIVE.test(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          ...portalWindowSize(),
          autoHideMenuBar: true,
          webPreferences: contentWebPreferences()
        }
      }
    }

    /*
     * 其余弹窗改由自己开：BrowserWindow 的页面不是 contentView 的子视图
     * （实测 contentView 是个空 View），没法把页面下移给工具条腾位置，
     * 只有 BaseWindow + 两个 WebContentsView 的结构才能带上工具条与地址栏。
     */
    const popup = createBrowserShell(t('app.browserWindowTitle'))
    popup.load(url)
    return { action: 'deny' }
  })

  // 原生弹窗里再点 target=_blank 也要有人接管
  contents.on('did-create-window', (child) => {
    applyPopupBehavior(child)
  })
}

/** 保留原生弹窗的 opener 和原始请求体，登录或表单提交不得按地址重放。 */
function applyPopupBehavior(win: BrowserWindow): void {
  trackWindow(win)
  keepNavigationInApp(win.webContents)
  void applyPageRegion(win.webContents)
  installNavGuard(win.webContents)
  bindNavKeys(win, win.webContents)
}

/** 纳入窗口集合，退出时统一收掉 */
function trackWindow(win: BaseWindow): void {
  openedWindows.add(win)
  win.on('closed', () => openedWindows.delete(win))
}

/** 快捷键和工具条共用同一路径。用户接管导航时，之前的请求不再补试。 */
function runNavAction(
  wc: Electron.WebContents,
  action: 'back' | 'forward' | 'reload' | 'forceReload' | 'stop',
  entry: PortalBarEntry | undefined
): void {
  const history = wc.navigationHistory
  if (action === 'back' && !history.canGoBack()) return
  if (action === 'forward' && !history.canGoForward()) return
  entry?.cancel?.()
  if (action === 'back') history.goBack()
  else if (action === 'forward') history.goForward()
  else if (action === 'stop') wc.stop()
  else if (entry?.failedUrl && entry.load) entry.load(entry.failedUrl)
  else if (action === 'forceReload') wc.reloadIgnoringCache()
  else wc.reload()
}

/** 没有菜单栏就没有前进后退入口，补上 ⌘/Ctrl + [ ] 与 R / W */
function bindNavKeys(win: BaseWindow, target: Electron.WebContents): void {
  const entry = [...bars.values()].find((item) => item.win === win)
  target.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (input.key === 'F5' || ((input.meta || input.control) && input.key.toLowerCase() === 'r')) {
      event.preventDefault()
      runNavAction(target, input.shift || (input.key === 'F5' && input.control) ? 'forceReload' : 'reload', entry)
      return
    }
    if (!input.meta && !input.control) return
    const key = input.key.toLowerCase()
    if (key !== '[' && key !== ']' && key !== 'w') return
    event.preventDefault()
    if (key === 'w') win.close()
    else runNavAction(target, key === '[' ? 'back' : 'forward', entry)
  })
}

// 工具条的动作分发

let actionBound = false

/**
 * 工具条动作只注册一次全局监听，按 sender.id 找回对应窗口。
 * 每开一个窗口注册一个 ipcMain.on 会不断叠加监听器。
 */
function bindBarActions(): void {
  if (actionBound) return
  actionBound = true

  ipcMain.on('portal-bar:action', (event, name: string, payload?: string) => {
    const entry = bars.get(event.sender.id)
    if (!entry || event.senderFrame !== entry.bar.mainFrame || entry.content.isDestroyed()) return
    const wc = entry.content

    switch (name) {
      case 'back':
      case 'forward':
      case 'reload':
      case 'stop':
        runNavAction(wc, name, entry)
        break
      case 'menu':
        popupBarMenu(entry.win, wc, entry.bar, menuAnchor(payload))
        break
      case 'navigate': {
        const target = toNavigableUrl(payload || '')
        if (!target) break
        // 手输地址同样使用受控导航。
        if (entry.load) entry.load(target)
        else void wc.loadURL(target, { userAgent: CHROME_UA })
        break
      }
    }
  })
}

/**
 * 把地址栏里输入的内容转成可导航的地址。
 *
 * 带协议的原样用；看着像域名的（含点、无空格）补上 https://；
 * 其余当搜索词交给百度——这和普通浏览器地址栏的行为一致，
 * 输错一个字母不至于直接跳出个 ERR_NAME_NOT_RESOLVED 错误页。
 */
function toNavigableUrl(input: string): string {
  const text = input.trim()
  if (!text) return ''
  if (/^https?:\/\//i.test(text)) return text
  /*
   * 只拦明确危险或无意义的协议，而不是拦下所有含冒号的输入——
   * 后者会把 localhost:5173、127.0.0.1:19830 这类带端口的地址一起误伤。
   */
  if (/^(about|chrome|devtools|file|javascript|data|blob|view-source):/i.test(text)) return ''
  // 含点的域名，或 host:port 形式，都按网址处理
  if (/^[^\s]+\.[^\s]+$/.test(text) || /^[^\s:]+:\d+(\/[^\s]*)?$/.test(text)) {
    return `https://${text}`
  }
  return `https://www.baidu.com/s?wd=${encodeURIComponent(text)}`
}

/**
 * 「更多」按钮传来的菜单位置（工具条页面里的坐标）。
 * 工具条视图贴在窗口内容区的左上角，页面坐标就是 Menu.popup 要的窗口内容区坐标。
 * 解析失败时返回 undefined，菜单退回到鼠标位置弹出。
 */
function menuAnchor(payload?: string): { x: number; y: number } | undefined {
  try {
    const { x, y } = JSON.parse(payload || '') as { x?: unknown; y?: unknown }
    if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) {
      return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) }
    }
  } catch {
    /* 没带位置 */
  }
  return undefined
}

/**
 * 「更多」下拉菜单，用原生 Menu 而不是自绘下拉：外观与系统一致，也不会被内容视图裁切。
 * 关闭时通知工具条，让按钮退出按下态。
 */
function popupBarMenu(
  win: BaseWindow,
  wc: Electron.WebContents,
  bar: Electron.WebContents,
  anchor?: { x: number; y: number }
): void {
  const url = wc.getURL()
  const entry = bars.get(bar.id)

  /**
   * 排查类入口一律开新窗口，不顶掉当前页面。
   * 当前页面往往是登录后的后台，被替换掉就得重新导航回去；开新窗口还能左右对照。
   * 新窗口共用同一个会话分区，出网路径与当前页面完全一致，IP 查询结果才有参考意义。
   */
  const openInNewWindow = (target: string): void => {
    createBrowserShell(t('app.browserWindowTitle')).load(target)
  }

  Menu.buildFromTemplate([
    { label: t('app.browserMenuReload'), click: () => runNavAction(wc, 'reload', entry) },
    { label: t('app.browserMenuForceReload'), click: () => runNavAction(wc, 'forceReload', entry) },
    { type: 'separator' },
    {
      /*
       * 排查用：确认这个分区实际出网的 IP 与地区。
       * 三家并列是因为它们的判定库不一致，遇到结果可疑时能交叉比对。
       */
      label: t('app.browserMenuIpLookup'),
      submenu: IP_LOOKUP_SITES.map(({ label, url: site }) => ({
        label,
        click: () => openInNewWindow(site)
      }))
    },
    {
      // 百度能连上说明基础网络通，用来区分「网络问题」还是「目标站点问题」
      label: t('app.browserMenuOpenBaidu'),
      click: () => openInNewWindow('https://www.baidu.com')
    },
    { type: 'separator' },
    {
      label: t('app.browserMenuCopyLink'),
      enabled: !!url && !url.startsWith('data:'),
      // writeText 自 Electron 44 起返回 Promise，失败不该冒成未处理的拒绝
      click: () => void clipboard.writeText(url).catch(() => undefined)
    },
    {
      // 这里是用户显式选择才外跳，和「点链接自动跳到系统浏览器」是两回事。
      // 注意：系统浏览器里没有这份会话，打开后会是未登录状态。
      label: t('app.browserMenuOpenExternal'),
      enabled: /^https?:\/\//i.test(url),
      click: () => void shell.openExternal(url)
    },
    { type: 'separator' },
    {
      label: wc.isDevToolsOpened() ? t('app.browserMenuCloseDevTools') : t('app.browserMenuOpenDevTools'),
      click: () => (wc.isDevToolsOpened() ? wc.closeDevTools() : wc.openDevTools({ mode: 'right' }))
    }
  ]).popup({
    window: win,
    ...anchor,
    callback: () => {
      if (!bar.isDestroyed()) bar.send('portal-bar:menu-closed')
    }
  })
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 无脚本的本地错误页，原生弹窗也能从这里手动重试。 */
function errorHtml(url: string, code: number, desc: string): string {
  const origin = escapeHtml(pageOrigin(url))
  const reason = escapeHtml(desc || t('app.browserUnknownError'))
  const codeText = code ? escapeHtml(t('app.browserErrorCode', { code })) : ''

  return `<!doctype html>
<html lang="${currentLanguage()}">
<head><meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src 'unsafe-inline'" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    height: 100vh; display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 10px; padding: 24px;
    font: 14px -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
    color: #1f2328; background: #fff; text-align: center;
  }
  h1 { font-size: 17px; font-weight: 600; }
  p { color: #6b7075; font-size: 13px; max-width: 520px; word-break: break-all; }
  code {
    font-family: 'SF Mono', Menlo, Consolas, monospace; font-size: 12px;
    background: #f3f4f6; padding: 2px 6px; border-radius: 5px;
  }
  #retry {
    margin-top: 6px; padding: 7px 18px; font-size: 13px; text-decoration: none;
    border: 0; border-radius: 7px; background: #6c5ce7; color: #fff; cursor: pointer;
  }
  #retry:hover { background: #5b4bd6; }
</style></head>
<body>
  <h1>${escapeHtml(t('app.browserErrorTitle'))}</h1>
  <p>${reason}${codeText ? ` · ${codeText}` : ''}</p>
  ${origin ? `<p><code>${origin}</code></p>` : ''}
  <button id="retry" type="button" disabled>${escapeHtml(t('app.browserRetry'))}</button>
</body></html>`
}

/** 工具条页面：内联在这里，用 data: URL 加载，不占渲染层的构建入口 */
function barHtml(padLeft: number): string {
  return `<!doctype html>
<html lang="${currentLanguage()}">
<head><meta charset="utf-8" />
<!--
  显式声明 CSP：内容全部内联在本文件里，不允许任何外部加载。
  不写的话 Electron 会在控制台刷一条 Insecure Content-Security-Policy 警告。
-->
<meta http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { height: 100%; overflow: hidden; }
  body {
    display: flex; flex-direction: column;
    font: 13px -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
    color: #1f2328; background: #f6f7f9;
    border-bottom: 1px solid #e3e5e8;
    -webkit-user-select: none; user-select: none;
  }
  /*
   * 第一行：只放标题，整行可拖动窗口；macOS 的红绿灯也压在这一行。
   * 左右留一样宽，标题才是相对整个窗口居中，不会被红绿灯的让位挤偏
   */
  #row1 {
    flex: 0 0 44px; display: flex; align-items: center;
    padding: 0 ${padLeft}px;
    -webkit-app-region: drag;
  }
  /* 第二行：后退 / 前进 / 刷新 + 地址栏 + 跳转 + 更多。整行不可拖动，否则点不进输入框 */
  #row2 {
    flex: 0 0 38px; display: flex; align-items: center; gap: 6px;
    padding: 0 8px 6px;
    -webkit-app-region: no-drag;
  }
  #nav { flex: 0 0 auto; display: flex; align-items: center; gap: 4px; }
  /* 后退 / 前进 / 刷新：和地址栏、「更多」同一套圆角描边底，高度都是 28 */
  #nav button { height: 28px; border: 1px solid #dcdfe3; background: #fff; }
  #nav button:hover:not(:disabled) { background: #eef0f3; }
  #nav button:disabled { background: #fafbfc; border-color: #e6e8eb; }
  #url {
    flex: 1; min-width: 0; height: 28px; padding: 0 10px;
    font: inherit; color: #1f2328;
    border: 1px solid #dcdfe3; border-radius: 7px; background: #fff;
    outline: none;
  }
  #url:focus { border-color: #6c5ce7; }
  #go {
    flex: 0 0 auto; width: auto; height: 28px; padding: 0 12px;
    border-radius: 7px; background: #6c5ce7; color: #fff; font: inherit;
  }
  #go:hover { background: #5b4bd6; }
  /* 更多操作：描边按钮 + 下拉箭头，一眼看出点开是菜单；菜单打开期间保持按下态 */
  #more {
    width: auto; height: 28px; padding: 0 8px 0 10px;
    display: flex; align-items: center; gap: 4px;
    border: 1px solid #dcdfe3; background: #fff; font: inherit; color: #3c4043;
  }
  #more:hover, #more.open { background: #eef0f3; }
  #more .chevron { width: 12px; height: 12px; transition: transform 0.15s; }
  #more.open .chevron { transform: rotate(180deg); }
  button {
    -webkit-app-region: no-drag;
    flex: 0 0 auto; width: 28px; height: 28px;
    display: grid; place-items: center;
    border: 0; border-radius: 7px; background: transparent;
    color: #3c4043; cursor: pointer;
  }
  button:hover:not(:disabled) { background: rgba(0, 0, 0, 0.07); }
  button:disabled { color: #c2c5c9; cursor: default; }
  svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2;
        stroke-linecap: round; stroke-linejoin: round; }
  #title {
    flex: 1; min-width: 0; margin: 0 6px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    text-align: center; color: #3c4043;
  }
  #title.loading { color: #8b8f94; }
  /* 加载进度条：站点慢的时候至少让用户看到「在动」，而不是干等一片空白 */
  #progress {
    position: fixed; left: 0; bottom: 0; height: 2px; width: 100%;
    overflow: hidden; opacity: 0; transition: opacity 0.2s;
  }
  #progress.on { opacity: 1; }
  #progress.on::after {
    content: ''; position: absolute; inset: 0; width: 40%;
    background: linear-gradient(90deg, transparent, #6c5ce7, transparent);
    animation: slide 1.1s linear infinite;
  }
  @keyframes slide { from { transform: translateX(-100%) } to { transform: translateX(350%) } }
</style></head>
<body>
  <div id="row1">
    <div id="title"></div>
  </div>

  <div id="row2">
    <div id="nav">
      <button id="back" title="${escapeHtml(t('app.browserBack'))}">
        <svg viewBox="0 0 24 24"><path d="M15 19l-7-7 7-7" /></svg>
      </button>
      <button id="forward" title="${escapeHtml(t('app.browserForward'))}">
        <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
      </button>
      <button id="reload" title="${escapeHtml(t('app.browserReload'))}">
        <svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 5v6h-6" /></svg>
      </button>
    </div>
    <input id="url" type="text" spellcheck="false" autocomplete="off"
           placeholder="${escapeHtml(t('app.browserUrlPlaceholder'))}" />
    <button id="go" title="${escapeHtml(t('app.browserGo'))}">${escapeHtml(t('app.browserGo'))}</button>
    <button id="more" title="${escapeHtml(t('app.browserMoreTitle'))}" aria-haspopup="menu" aria-expanded="false">
      ${escapeHtml(t('app.browserMore'))}
      <svg class="chevron" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" /></svg>
    </button>
  </div>
  <div id="progress"></div>

<script>
  var $ = function (id) { return document.getElementById(id) }
  var titleEl = $('title')
  var urlEl = $('url')
  var loading = false
  /** 用户是否正在编辑地址栏：编辑期间不让状态推送覆盖输入内容 */
  var editing = false

  $('back').onclick = function () { window.portalBar.action('back') }
  $('forward').onclick = function () { window.portalBar.action('forward') }
  $('reload').onclick = function () { window.portalBar.action(loading ? 'stop' : 'reload') }
  var moreEl = $('more')
  var setMenuOpen = function (open) {
    moreEl.className = open ? 'open' : ''
    moreEl.setAttribute('aria-expanded', open ? 'true' : 'false')
  }
  // 把按钮左下角的位置带过去，菜单贴着按钮下沿弹出，而不是跟着鼠标
  moreEl.onclick = function () {
    var r = moreEl.getBoundingClientRect()
    setMenuOpen(true)
    window.portalBar.action('menu', JSON.stringify({ x: Math.round(r.left), y: Math.round(r.bottom + 4) }))
  }
  window.portalBar.onMenuClosed(function () { setMenuOpen(false) })

  var go = function () {
    var value = urlEl.value.trim()
    if (!value) return
    editing = false
    urlEl.blur()
    window.portalBar.action('navigate', value)
  }
  $('go').onclick = go

  urlEl.addEventListener('focus', function () {
    editing = true
    urlEl.select()
  })
  urlEl.addEventListener('blur', function () { editing = false })
  urlEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); go() }
    // Esc 放弃编辑，把地址栏还原成当前页面地址
    else if (e.key === 'Escape') { urlEl.value = urlEl.dataset.current || ''; urlEl.blur() }
  })

  window.portalBar.onState(function (s) {
    loading = s.loading
    // note 是重试进度这类临时提示，比标题更该让用户看到
    titleEl.textContent = s.note || (s.loading ? ${JSON.stringify(t('app.browserLoading'))} : (s.title || s.url || ''))
    titleEl.className = s.loading ? 'loading' : ''
    titleEl.title = s.url || ''
    $('back').disabled = !s.canGoBack
    $('forward').disabled = !s.canGoForward
    $('reload').title = s.loading ? ${JSON.stringify(t('app.browserStopLoading'))} : ${JSON.stringify(t('app.browserReload'))}
    $('progress').className = s.loading ? 'on' : ''

    /*
     * 地址栏跟随当前页面，但正在输入时不覆盖——否则用户打一半就被跳转事件冲掉。
     * data: URL 是我们自己的错误页，不该显示给用户。
     */
    var shown = s.url && s.url.indexOf('data:') !== 0 ? s.url : ''
    urlEl.dataset.current = shown
    if (!editing) urlEl.value = shown
  })
</script>
</body></html>`
}

/**
 * 门户认的会话 cookie。
 *
 * Idp / AccessToken / RefreshToken 三个是社交与 Builder ID 账号进后台的充分条件。
 * Enterprise（IdC / SSO）账号还必须带 ProfileArn，否则门户把会话判为 stale、停在登录页
 * —— 实测同一 token 补上该 cookie，user-status 立刻从 stale 变 active、user-id 也出现。
 * 对其它登录方式带上它无副作用（本就 active，加了仍 active），因此只要账号有 ARN 就一并注入。
 */
function portalCookies(account: Account, profileArn: string): { name: string; value: string }[] {
  const { accessToken, refreshToken } = account.credentials
  return [
    { name: 'Idp', value: account.idp },
    { name: 'AccessToken', value: accessToken },
    { name: 'RefreshToken', value: refreshToken },
    { name: 'ProfileArn', value: profileArn }
  ].filter((item) => !!item.value)
}

/**
 * 定出注入 cookie 用的 profileArn。
 *
 * 优先用账号已存的值。仅当 Enterprise 账号一次都没存过 ARN 时，才现场问一次
 * ListAvailableProfiles 补齐——否则这类账号打开官网只会停在登录页（stale）。
 * 失败或非 Enterprise 一律返回空串，即不注入 ProfileArn cookie。
 */
async function resolvePortalArn(account: Account): Promise<string> {
  const stored = account.profileArn || account.credentials.profileArn
  if (stored) return stored
  if (account.idp !== 'Enterprise') return ''

  const { accessToken, region } = account.credentials
  if (!accessToken) return ''
  try {
    const [arn] = await listAvailableProfiles(accessToken, region)
    if (arn) console.info('[KiroPortal] Enterprise 账号缺 profileArn，已现查补齐')
    return arn || ''
  } catch {
    return ''
  }
}

/**
 * 建一个带工具条的浏览器窗口（主窗口与弹窗共用同一套外壳）。
 * 返回 load()，调用方用它加载首个地址。
 */
function createBrowserShell(title: string, authorizedUrl?: string): { win: BaseWindow; load: (url: string) => void } {
  const { width, height } = portalWindowSize()
  const win = new BaseWindow({
    width,
    height,
    minWidth: 480,
    minHeight: 400,
    title,
    /*
     * macOS 隐藏原生标题栏，红绿灯直接压在工具条上，接近微信那种一体感。
     * 其他平台保留原生边框：Windows / Linux 下自绘还得补最小化最大化关闭三个键。
     */
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    backgroundColor: '#ffffff',
    /*
     * 先不显示。两个视图都还没加载完就把窗口摆出来，用户看到的就是一整块空白——
     * 这是「刚打开就白屏」最直接的来源。等工具条就绪再显示，
     * 至少第一眼是个有按钮、有「加载中…」提示的界面。
     */
    show: false
  })

  const bar = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, '../preload/portalBar.js'),
      contextIsolation: true,
      sandbox: true
    }
  })
  const content = new WebContentsView({ webPreferences: contentWebPreferences() })
  // 视图默认背景透明，加载间隙会透出窗口底色甚至闪黑，显式铺白
  bar.setBackgroundColor('#f6f7f9')
  content.setBackgroundColor('#ffffff')

  win.contentView.addChildView(bar)
  win.contentView.addChildView(content)

  const layout = (): void => {
    const [w = 0, h = 0] = win.getContentSize()
    bar.setBounds({ x: 0, y: 0, width: w, height: BAR_HEIGHT })
    content.setBounds({ x: 0, y: BAR_HEIGHT, width: w, height: Math.max(0, h - BAR_HEIGHT) })
  }
  layout()
  win.on('resize', layout)

  const entry: PortalBarEntry = { win, content: content.webContents, bar: bar.webContents, preparing: true, authorizedUrl }
  const barId = entry.bar.id
  bars.set(barId, entry)

  /*
   * WebContentsView 的 webContents 不会随窗口关闭自动销毁，得手动收，
   * 否则关一次窗口漏一对渲染进程。
   */
  win.on('closed', () => {
    bars.delete(barId)
    for (const wc of [entry.bar, entry.content]) {
      if (!wc.isDestroyed()) wc.close()
    }
    // 只有主窗口才需要清掉这两个引用，弹窗本来就不占用它们
    if (portalWindow === win) {
      portalWindow = null
      portalLoad = null
    }
  })

  keepNavigationInApp(entry.content)
  bindNavKeys(win, entry.content)
  pipeStateToBar(entry)
  void preparePortalView(entry)

  /*
   * 工具条就绪就显示窗口。
   * 兜底定时器是为了防止 data: URL 万一没触发 did-finish-load——
   * 那种情况下窗口永远不显示，用户会以为「点了没反应」，比白屏更糟。
   */
  let shown = false
  const reveal = (): void => {
    if (shown || win.isDestroyed()) return
    shown = true
    win.show()
  }
  entry.bar.once('did-finish-load', reveal)
  const revealTimer = setTimeout(reveal, 600)
  win.on('closed', () => clearTimeout(revealTimer))

  // macOS 隐藏标题栏后红绿灯占住左上角，给工具条留出让位空间
  const padLeft = process.platform === 'darwin' ? 78 : 12
  // 工具条是本地 data: URL。
  entry.bar
    .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(barHtml(padLeft))}`)
    .catch(() => undefined)

  trackWindow(win)
  return { win, load: (url) => entry.load?.(url) }
}

/**
 * 新视图要先有渲染进程才能确认地区生效。与工具条并行加载本地空白文档，
 * 避免快速响应的网页在地区设置完成前执行首段脚本。等待期间只保留最后一次导航。
 */
async function preparePortalView(entry: PortalBarEntry): Promise<void> {
  const wc = entry.content
  entry.load = (url) => {
    entry.pendingUrl = url
    entry.notify?.()
  }
  entry.cancel = () => { entry.pendingUrl = undefined }
  await wc.loadURL('about:blank').catch(() => undefined)
  if (wc.isDestroyed()) return
  await applyPageRegion(wc)
  if (wc.isDestroyed()) return
  wc.once('did-navigate', () => {
    const history = wc.navigationHistory
    if (history.getActiveIndex() > 0 && history.getEntryAtIndex(0)?.url === 'about:blank') {
      history.removeEntryAtIndex(0)
    }
  })
  entry.preparing = false
  entry.load = installNavGuard(wc, entry)
  if (entry.pendingUrl) entry.load(entry.pendingUrl)
  else entry.notify?.()
}

/**
 * 打开官网后台并以该账号身份登录。
 * 已有窗口时复用：换账号只需重写 cookie，不必再开一个窗口。
 */
export async function openAccountPortal(account: Account): Promise<{ url: string }> {
  const { accessToken, refreshToken } = account.credentials
  if (!accessToken && !refreshToken) throw new Error(t('app.browserMissingCredentials'))

  const ses = getPortalSession()
  // 建连可以与准备登录信息并行，预连接不发送 HTTP 请求或 Cookie。
  ses.preconnect({ url: PORTAL_ORIGIN, numSockets: 1 })
  const profileArn = await resolvePortalArn(account)
  await ses.clearStorageData({ storages: ['cookies'] })
  await Promise.all(portalCookies(account, profileArn).map(({ name, value }) =>
    ses.cookies.set({
      url: PORTAL_ORIGIN, name, value, domain: 'app.kiro.dev', path: '/',
      secure: true, httpOnly: true, sameSite: 'lax'
    })
  ))

  const title = t('app.browserAccountWindowTitle', { email: account.email })
  if (!portalWindow || portalWindow.isDestroyed()) {
    const shellWindow = createBrowserShell(title)
    portalWindow = shellWindow.win
    portalLoad = shellWindow.load
  }
  portalWindow.setTitle(title)
  portalLoad?.(PORTAL_ORIGIN)
  if (portalWindow.isMinimized()) portalWindow.restore()
  portalWindow.focus()
  return { url: PORTAL_ORIGIN }
}

/** 链接自带授权信息，无需注入额外的 Cookie。 */
export async function openInAppUrl(url: string, title = 'Kiro'): Promise<{ url: string }> {
  if (!/^https?:\/\//i.test(url)) throw new Error(t('app.browserHttpOnly'))
  getPortalSession()
  const shellWindow = createBrowserShell(title, url)
  shellWindow.load(url)
  shellWindow.win.focus()
  return { url }
}

/** 应用退出时收掉全部窗口（主窗口 + 弹窗），避免残留窗口挡住退出流程 */
export function closePortalWindow(): void {
  for (const win of [...openedWindows]) {
    if (!win.isDestroyed()) win.close()
  }
  openedWindows.clear()
  portalWindow = null
  portalLoad = null
}

bindBarActions()
