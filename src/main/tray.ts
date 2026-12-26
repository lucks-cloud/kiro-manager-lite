// 单击打开快捷面板，右键保留系统菜单。
import { Tray, Menu, app, clipboard, nativeImage, screen } from 'electron'
import type { MenuItemConstructorOptions, NativeImage, Rectangle } from 'electron'
import { join } from 'path'
import type { TrayAction, TraySnapshot } from '../shared/types'
import { onLanguageChange, t } from './i18n'
import { TrayPanel } from './trayPanel'

let tray: Tray | null = null
let panel: TrayPanel | null = null
const EMPTY_SNAPSHOT: TraySnapshot = { total: 0, switchable: 0 }
let snapshot = EMPTY_SNAPSHOT

interface TrayCallbacks {
  onShowWindow: () => void
  onPanelVisibility: (visible: boolean) => void
  onQuit: () => void
  onAction: (action: TrayAction) => void
}

/** 登记一次后长期保留，供设置里动态关闭再启用托盘时复用 */
let callbacks: TrayCallbacks | null = null

// 图标

const iconCache = new Map<string, NativeImage>()

function iconDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'app.asar.unpacked', 'resources', 'tray')
    : join(__dirname, '../../resources/tray')
}

/** 菜单项小图标，统一缩放到 16x16 */
function icon(name: string, size = 16): NativeImage {
  const key = `${name}@${size}`
  const cached = iconCache.get(key)
  if (cached) return cached
  try {
    const image = nativeImage.createFromPath(join(iconDir(), `${name}.png`))
    const resized = image.isEmpty() ? image : image.resize({ width: size, height: size })
    iconCache.set(key, resized)
    return resized
  } catch {
    return nativeImage.createEmpty()
  }
}

// 菜单

function disabled(label: string, iconName?: string): MenuItemConstructorOptions {
  return { label, enabled: false, ...(iconName ? { icon: icon(iconName) } : {}) }
}

function buildMenu(): Menu {
  const items: MenuItemConstructorOptions[] = [
    disabled(`Kiro Manager Lite v${app.getVersion()}`, 'app'),
    // 部分 Linux 桌面只提供原生菜单入口。
    ...(process.platform === 'linux' ? [{ label: t('app.trayPanel'), click: () => togglePanel() }] : []),
    { type: 'separator' },
    disabled(
      snapshot.email ? t('app.traySignedIn', { email: snapshot.email }) : t('app.traySignedOut'),
      snapshot.email ? 'online' : 'offline'
    ),
    { type: 'separator' }
  ]

  if (snapshot.email) {
    items.push(
      disabled(t('app.trayCurrentAccount'), 'account'),
      disabled(`   ${snapshot.email}`),
      disabled(
        `   ${t('app.trayIdentity', {
          idp: snapshot.idp ?? t('app.trayUnknown'),
          subscription: snapshot.subscription ?? t('app.trayUnknown'),
          status: snapshot.status ?? t('app.trayUnknown')
        })}`,
        snapshot.healthy ? 'ok' : 'warning'
      )
    )
    if (snapshot.usageLimit) {
      items.push(
        disabled(
          `   ${t('app.trayUsage', { current: snapshot.usageCurrent ?? 0, limit: snapshot.usageLimit })}`,
          'usage'
        )
      )
    }
    if (snapshot.daysRemaining !== undefined) {
      items.push(disabled(`   ${t('app.trayDaysLeft', { days: snapshot.daysRemaining })}`, 'usage'))
    }
    if (snapshot.tokenLife) {
      items.push(disabled(`   Token: ${snapshot.tokenLife}`, 'refresh'))
    }
  } else {
    items.push(disabled(t('app.trayNoActiveAccount', { total: snapshot.total }), 'account'))
  }

  items.push(
    { type: 'separator' },
    {
      label: t('app.trayRefresh'),
      icon: icon('refresh'),
      enabled: !!snapshot.email,
      click: () => callbacks?.onAction('refresh')
    },
    {
      label: t('app.traySwitchNext', { count: snapshot.switchable }),
      icon: icon('switch'),
      enabled: snapshot.switchable > 0,
      click: () => callbacks?.onAction('switch-next')
    },
    {
      label: t('app.trayCopyEmail'),
      icon: icon('copy'),
      enabled: !!snapshot.email,
      click: () => {
        // writeText 自 Electron 44 起返回 Promise，失败不该冒成未处理的拒绝
        if (snapshot.email) void clipboard.writeText(snapshot.email).catch(() => undefined)
      }
    },
    { type: 'separator' },
    { label: t('app.trayShowWindow'), icon: icon('window'), click: () => callbacks?.onShowWindow() },
    { label: t('app.trayQuit'), icon: icon('quit'), click: () => callbacks?.onQuit() }
  )

  return Menu.buildFromTemplate(items)
}

function refreshMenu(previous?: TraySnapshot): void {
  if (!tray) return
  if (process.platform === 'linux') tray.setContextMenu(buildMenu())
  const identityChanged = !previous || previous.email !== snapshot.email ||
    previous.cliEmail !== snapshot.cliEmail || previous.crewEmail !== snapshot.crewEmail ||
    previous.gateway?.label !== snapshot.gateway?.label
  if (identityChanged) {
    const label = snapshot.email || snapshot.cliEmail || snapshot.crewEmail || snapshot.gateway?.label
    tray.setToolTip(label ? `Kiro Manager Lite · ${label}` : t('app.trayTooltipSignedOut'))
  }
  panel?.refresh(identityChanged)
}

function togglePanel(bounds?: Rectangle): void {
  if (bounds?.width && bounds.height) return panel?.toggle(bounds)
  const iconBounds = process.platform === 'linux' ? null : tray?.getBounds()
  if (iconBounds?.width && iconBounds.height) return panel?.toggle(iconBounds)
  panel?.toggle({ ...screen.getCursorScreenPoint(), width: 1, height: 1 })
}

function contextMenu(): void {
  panel?.hide()
  if (process.platform === 'linux') callbacks?.onShowWindow()
  else tray?.popUpContextMenu(buildMenu())
}

onLanguageChange(() => refreshMenu())

/** 渲染进程推送账号摘要后刷新菜单 */
export function setTraySnapshot(data: TraySnapshot): void {
  const previous = snapshot
  snapshot = data
  refreshMenu(previous)
  // 首份摘要来自主界面挂载后的订阅。此时再准备浮窗，避免与主窗口争抢启动资源。
  if (previous === EMPTY_SNAPSHOT) panel?.warm()
}

/** 仅登记回调，不立即创建托盘（由 setTrayEnabled 决定是否创建） */
export function registerTrayCallbacks(cbs: TrayCallbacks): void {
  callbacks = cbs
}

/** 根据设置动态启用 / 关闭托盘图标 */
export function setTrayEnabled(enabled: boolean): void {
  if (enabled) {
    if (!tray && callbacks) createTray(callbacks)
  } else {
    destroyTray()
  }
}

function createTray(cbs: TrayCallbacks): void {
  if (tray) return

  try {
    const mac = process.platform === 'darwin'
    const image = mac ? nativeImage.createFromBuffer(icon('app', 16).toPNG()) : icon('app', 18)
    if (mac && !image.isEmpty()) {
      image.addRepresentation({ scaleFactor: 2, buffer: icon('app', 32).toPNG() })
      image.setTemplateImage(true)
    }

    tray = new Tray(image)
    panel = new TrayPanel(join(iconDir(), 'panel.html'), () => snapshot, cbs.onPanelVisibility, action => {
      if (action === 'open') cbs.onShowWindow()
      else cbs.onAction(action)
    }, contextMenu)
    refreshMenu()
    // 从设置重新开启托盘时，渲染进程也可能已经先发来了摘要。
    if (snapshot !== EMPTY_SNAPSHOT) panel.warm()

    tray.on('click', (_event, bounds) => togglePanel(bounds))
    tray.on('double-click', () => {
      panel?.hide()
      cbs.onShowWindow()
    })
    if (process.platform !== 'linux') {
      tray.on('right-click', contextMenu)
      // 用户先移到托盘时可以提前准备，不必等首份摘要。
      tray.on('mouse-enter', () => panel?.warm())
    }

    console.log('[Tray] created')
  } catch (e) {
    destroyTray()
    console.error('[Tray] failed to create:', e)
  }
}

export function destroyTray(): void {
  panel?.destroy()
  panel = null
  tray?.destroy()
  tray = null
  snapshot = EMPTY_SNAPSHOT
}
