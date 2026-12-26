import { app, BrowserWindow, screen, type Rectangle } from 'electron'
import { join } from 'node:path'
import type { TrayPage, TrayPanelState, TrayPlatform, TraySnapshot } from '../shared/types'
import { currentLanguage, t } from './i18n'

const WIDTH = 360
const OPEN_TIMEOUT_MS = 4_000

function labels(): TrayPanelState['labels'] {
  return {
    accounts: t('app.menuAccounts'),
    keys: t('app.trayKeys'),
    proxy: t('app.trayProxyLocal'),
    relay: t('app.trayProxyRelay'),
    tools: t('app.trayTools'),
    logs: t('app.trayLogs'),
    settings: t('app.menuSettings'),
    about: t('app.menuAboutPage'),
    open: t('app.trayOpen')
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)))
}

/** 所有坐标使用 Electron 的逻辑像素，箭头在屏幕边缘仍指向托盘图标。 */
function placement(anchor: Rectangle, area: Rectangle, contentHeight: number) {
  const center = anchor.x + anchor.width / 2
  const above = anchor.y + anchor.height / 2 > area.y + area.height / 2
  const width = Math.min(WIDTH, area.width)
  const height = Math.min(contentHeight, area.height)
  const x = clamp(center - width / 2, area.x, area.x + area.width - width)
  const y = clamp(above ? anchor.y - height : anchor.y + anchor.height, area.y, area.y + area.height - height)
  return { bounds: { x, y, width, height }, above, arrowX: clamp(center - x, 22, width - 22) }
}

/** 托盘启用期间复用同一浮窗，只有用户打开时才订阅额度并发送展示内容。 */
export class TrayPanel {
  private win: BrowserWindow | null = null
  private anchor: Rectangle | null = null
  private ready = false
  private revision = 0
  private timer?: NodeJS.Timeout
  private lastIconBlur = 0

  constructor(
    private readonly file: string,
    private readonly snapshot: () => TraySnapshot,
    private readonly onVisibility: (visible: boolean) => void,
    private readonly select: (action: TrayPage | TrayPlatform | 'open') => void,
    private readonly fallback: () => void
  ) {}

  private cancelTimer(): void {
    clearTimeout(this.timer)
    this.timer = undefined
  }

  private fail(): void {
    const requested = !!this.anchor
    this.destroy()
    if (requested) this.fallback()
  }

  private ensureWindow(): void {
    if (this.win) return
    try {
      this.create()
    } catch (error) {
      console.warn('[Tray] Cannot create panel', error)
      this.fail()
    }
  }

  private create(): void {
    const mac = process.platform === 'darwin'
    const win = new BrowserWindow({
      width: WIDTH,
      height: 300,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: true,
      roundedCorners: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      movable: false,
      acceptFirstMouse: true,
      ...(mac ? { type: 'panel' } : {}),
      webPreferences: {
        preload: join(__dirname, '../preload/trayPanel.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        partition: 'tray-panel',
        devTools: false
      }
    })
    this.win = win
    win.setMenu(null)
    if (mac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    const web = win.webContents
    web.setWindowOpenHandler(() => ({ action: 'deny' }))
    web.on('will-navigate', event => event.preventDefault())
    web.once('did-finish-load', () => {
      if (this.win !== win) return
      this.ready = true
      if (this.anchor) this.refresh()
    })
    web.ipc.on('tray:layout', (event, revision: unknown, height: unknown) => {
      if (this.win !== win || event.senderFrame !== web.mainFrame || !this.anchor || revision !== this.revision) return
      if (typeof height !== 'number' || !Number.isSafeInteger(height) || height < 1) return
      this.cancelTimer()
      const { bounds } = placement(this.anchor, screen.getDisplayMatching(this.anchor).workArea, height)
      // 只变动额度数字时无需移动窗口或重算阴影。
      const visible = win.isVisible()
      const resized = !visible || win.getBounds().height !== bounds.height
      if (resized) win.setBounds(bounds)
      if (!visible) win.show()
      if (mac && resized) win.invalidateShadow()
    })
    web.ipc.on('tray:select', (event, action: unknown) => {
      if (this.win !== win || event.senderFrame !== web.mainFrame || !win.isVisible() || typeof action !== 'string') return
      if (!['ide', 'cli', 'crew', 'gateway'].includes(action) && !Object.hasOwn(labels(), action)) return
      this.hide()
      this.select(action as TrayPage | TrayPlatform | 'open')
    })
    web.ipc.on('tray:dismiss', event => {
      if (this.win === win && event.senderFrame === web.mainFrame) this.hide()
    })
    win.on('blur', () => {
      const box = this.anchor
      if (this.win !== win || !box || !win.isVisible()) return
      // 部分系统先派发失焦，随后才触发同一次托盘点击。
      const { x, y } = screen.getCursorScreenPoint()
      if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) {
        this.lastIconBlur = Date.now()
      }
      this.hide()
    })
    const dismiss = () => this.hide()
    screen.on('display-removed', dismiss)
    screen.on('display-metrics-changed', dismiss)
    win.once('closed', () => {
      screen.off('display-removed', dismiss)
      screen.off('display-metrics-changed', dismiss)
      if (this.win === win) this.reset()
    })
    const fail = () => {
      if (this.win === win) this.fail()
    }
    web.once('render-process-gone', fail)
    web.once('preload-error', fail)
    void win.loadFile(this.file).catch(fail)
  }

  warm(): void {
    if (this.win || this.timer) return
    // 先让当前 IPC 返回。提前点击会取消此任务，直接使用同一创建路径。
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.ensureWindow()
    }, 0)
    this.timer.unref()
  }

  toggle(anchor: Rectangle): void {
    if (this.anchor) return this.hide()
    if (Date.now() - this.lastIconBlur < 200) return
    this.cancelTimer()
    this.anchor = anchor
    // 资源加载失败或预加载脚本没有回报尺寸时，保留原生菜单入口。
    this.timer = setTimeout(() => this.fail(), OPEN_TIMEOUT_MS)
    this.timer.unref()
    this.ensureWindow()
    this.refresh()
  }

  refresh(identityChanged = false): void {
    if (!this.win) return
    // 尚未展示的空页面不含账号信息。展示过的页面在切号或打码后换新，防止闪出旧邮箱。
    if (!this.anchor) {
      if (identityChanged && this.revision > 0) {
        this.destroy()
        this.warm()
      }
      return
    }
    const { email, cliEmail, crewEmail, gateway, quotas, accent } = this.snapshot()
    // 汇总与页面并行加载，拿到完整内容后一次定位，避免先闪出一个较矮的窗口。
    if (!quotas) {
      this.onVisibility(true)
      return
    }
    if (!this.ready) return
    const area = screen.getDisplayMatching(this.anchor).workArea
    const { above, arrowX } = placement(this.anchor, area, 1)
    const state: TrayPanelState = {
      language: currentLanguage(), version: app.getVersion(), accent,
      identities: { ide: email, cli: cliEmail, crew: crewEmail, gateway: gateway?.label },
      gatewayTitle: gateway?.title, quotas, labels: labels(), opening: !this.win.isVisible(),
      above, arrowX, maxHeight: area.height
    }
    this.win.webContents.send('tray:render', state, ++this.revision)
  }

  hide(): void {
    if (!this.win || !this.anchor) return
    this.cancelTimer()
    this.anchor = null
    this.onVisibility(false)
    this.win.hide()
  }

  private reset(): void {
    this.cancelTimer()
    this.revision = 0
    if (this.anchor) this.onVisibility(false)
    this.win = null
    this.ready = false
    this.anchor = null
  }

  destroy(): void {
    const win = this.win
    this.reset()
    win?.destroy()
  }
}
