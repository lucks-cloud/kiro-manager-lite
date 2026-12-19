import { app, clipboard, dialog } from 'electron'
import type { BrowserWindow } from 'electron'
import { release, type as osType } from 'os'
import { closeKiroIde, openKiroIde } from './kiroProcess'
import { t } from './i18n'

/** 菜单里展示的应用名（打包后的 productName，不跟随 package.json 的包名） */
import { APP_NAME } from './menuLayout'

export interface AppMenuDeps {
  /** 把主窗口带到前台（隐藏到托盘时也能唤回） */
  focusWindow: () => void
  getWindow: () => BrowserWindow | null
}

/** 拿一个可用的父窗口，供原生弹窗挂载；窗口不可用时返回 null 走无主窗弹窗 */
function parentWindow(deps: AppMenuDeps): BrowserWindow | null {
  const win = deps.getWindow()
  return win && !win.isDestroyed() ? win : null
}

/** 统一的原生提示弹窗 */
function alert(deps: AppMenuDeps, message: string, ok = true): void {
  const options = { type: ok ? ('info' as const) : ('warning' as const), buttons: [t('app.dialogOk')], message }
  const parent = parentWindow(deps)
  if (parent) void dialog.showMessageBox(parent, options)
  else void dialog.showMessageBox(options)
}

// ============ 关于弹窗 ============

/** 运行环境明细，与 Kiro IDE 的关于面板同样的字段顺序 */
function aboutDetail(): string {
  const { electron, chrome, node, v8 } = process.versions
  return [
    t('app.aboutVersion', { version: app.getVersion() }),
    `Electron: ${electron}`,
    `Chromium: ${chrome}`,
    `Node.js: ${node}`,
    `V8: ${v8}`,
    `OS: ${osType()} ${process.arch} ${release()}`
  ].join('\n')
}

/** 「关于 Kiro Manager Lite」：原生弹窗，确定 / 复制两个按钮 */
async function showAbout(deps: AppMenuDeps): Promise<void> {
  const detail = aboutDetail()
  const options = {
    type: 'info' as const,
    title: t('app.menuAbout', { name: APP_NAME }),
    message: APP_NAME,
    detail,
    buttons: [t('app.dialogOk'), t('app.aboutCopy')],
    defaultId: 1,
    cancelId: 0,
    noLink: true
  }
  const parent = parentWindow(deps)
  const { response } = parent
    ? await dialog.showMessageBox(parent, options)
    : await dialog.showMessageBox(options)
  // writeText 自 Electron 44 起返回 Promise；这里不等它，失败也不该影响菜单
  if (response === 1) void clipboard.writeText(`${APP_NAME}\n${detail}`).catch(() => undefined)
}

// ============ 菜单项 ============


/** These actions require the existing about dialog or the IDE lifecycle service. */
export async function runMenuTask(id: string, deps: AppMenuDeps): Promise<void> {
  if (id === 'app-about') return showAbout(deps)
  if (id === 'ide-open' || id === 'ide-close') {
    const result = id === 'ide-open' ? await openKiroIde() : await closeKiroIde()
    alert(deps, result.message, result.ok)
  }
}
