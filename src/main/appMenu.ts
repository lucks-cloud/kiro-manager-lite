// macOS 应用菜单（顶部菜单栏）：中文化系统默认菜单，并补上页面导航、
// Kiro IDE 开关与「关于」弹窗。
//
// 只在 darwin 生效：Windows / Linux 的窗口菜单走 autoHideMenuBar 的默认行为。
import { Menu, type MenuItemConstructorOptions } from 'electron'
import { sendToRenderer } from './utils'
import { onLanguageChange, t } from './i18n'
import { menuLayout } from './menuLayout'
import { runMenuTask, type AppMenuDeps } from './menuTask'

function buildTemplate(deps: AppMenuDeps): MenuItemConstructorOptions[] {
  const items = menuLayout(t)
  for (const group of items) {
    if (!Array.isArray(group.submenu)) continue
    for (const item of group.submenu) {
      const id = item.id
      if (!id) continue
      item.click = () => {
        if (id.startsWith('nav-')) {
          deps.focusWindow()
          sendToRenderer(deps.getWindow(), 'app:navigate', id === 'nav-preferences' ? 'settings' : id.slice(4))
        } else void runMenuTask(id, deps)
      }
    }
  }
  return items
}

/** 最近一次安装菜单用的依赖；切换界面语言后用它按新语言重建 */
let menuDeps: AppMenuDeps | null = null
let languageSubscribed = false

/** 按当前界面语言重建并安装菜单；还没调用过 setupAppMenu（或非 macOS）时什么都不做 */
function rebuildAppMenu(): void {
  if (!menuDeps) return
  Menu.setApplicationMenu(Menu.buildFromTemplate(buildTemplate(menuDeps)))
}

/** 安装应用菜单；非 macOS 保持系统默认，不做改动 */
export function setupAppMenu(deps: AppMenuDeps): void {
  if (process.platform !== 'darwin') return
  menuDeps = deps
  rebuildAppMenu()
  // 菜单是建好后常驻的原生界面，切换语言后要整份重建
  if (!languageSubscribed) {
    languageSubscribed = true
    onLanguageChange(() => rebuildAppMenu())
  }
}
