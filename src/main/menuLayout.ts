import type { MenuItemConstructorOptions } from 'electron'
import type { t as translate } from './i18n'

export const APP_NAME = 'Kiro Manager Lite'

export function menuLayout(t: typeof translate): MenuItemConstructorOptions[] {
  return [
    {
      label: APP_NAME,
      submenu: [
        { label: t('app.menuAbout', { name: APP_NAME }), id: 'app-about' },
        { type: 'separator' },
        { label: t('app.menuSettingsEllipsis'), id: 'nav-preferences', accelerator: 'Command+,' },
        { type: 'separator' },
        { label: t('app.menuServices'), role: 'services' },
        { type: 'separator' },
        { label: t('app.menuHide', { name: APP_NAME }), role: 'hide' },
        { label: t('app.menuHideOthers'), role: 'hideOthers' },
        { label: t('app.menuShowAll'), role: 'unhide' },
        { type: 'separator' },
        { label: t('app.menuQuit', { name: APP_NAME }), role: 'quit' }
      ]
    },
    {
      label: t('app.menuActions'),
      submenu: [
        { label: t('app.menuHome'), id: 'nav-home', accelerator: 'Command+1' },
        { label: t('app.menuAccounts'), id: 'nav-accounts', accelerator: 'Command+2' },
        { label: t('app.menuSettings'), id: 'nav-settings', accelerator: 'Command+3' },
        { label: t('app.menuAboutPage'), id: 'nav-about', accelerator: 'Command+4' },
        { type: 'separator' },
        { label: t('app.menuOpenIde'), id: 'ide-open' },
        { label: t('app.menuCloseIde'), id: 'ide-close' }
      ]
    },
    {
      label: t('app.menuEdit'),
      submenu: [
        { label: t('app.menuUndo'), role: 'undo' },
        { label: t('app.menuRedo'), role: 'redo' },
        { type: 'separator' },
        { label: t('app.menuCut'), role: 'cut' },
        { label: t('app.menuCopy'), role: 'copy' },
        { label: t('app.menuPaste'), role: 'paste' },
        { label: t('app.menuSelectAll'), role: 'selectAll' }
      ]
    },
    {
      label: t('app.menuView'),
      submenu: [
        { label: t('app.menuReload'), role: 'reload' },
        { label: t('app.menuForceReload'), role: 'forceReload' },
        { label: t('app.menuDevTools'), role: 'toggleDevTools' },
        { type: 'separator' },
        { label: t('app.menuActualSize'), role: 'resetZoom' },
        { label: t('app.menuZoomIn'), role: 'zoomIn' },
        { label: t('app.menuZoomOut'), role: 'zoomOut' },
        { type: 'separator' },
        { label: t('app.menuFullScreen'), role: 'togglefullscreen' }
      ]
    },
    {
      label: t('app.menuWindow'),
      submenu: [
        { label: t('app.menuMinimize'), role: 'minimize' },
        { label: t('app.menuZoom'), role: 'zoom' },
        { label: t('app.menuCloseWindow'), role: 'close' },
        { type: 'separator' },
        { label: t('app.menuBringAllToFront'), role: 'front' }
      ]
    }
  ]
}
