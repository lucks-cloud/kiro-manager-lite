import { ipcRenderer } from 'electron'
import type { QuotaValues, TrayPanelState, TrayPlatform } from '../shared/types'

// 面板使用隔离的预加载脚本。页面不运行脚本，也不暴露主窗口的 API。
window.addEventListener('DOMContentLoaded', () => {
  const buttons = Array.from(document.querySelectorAll('button'))
  const content = document.querySelector<HTMLElement>('.panel-content')!
  const template = document.querySelector<HTMLTemplateElement>('#quota-tiles')!
  const groups = content.querySelectorAll<HTMLElement>('[data-quota]')
  for (const group of groups) group.append(template.content.cloneNode(true))
  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (!button.hidden) ipcRenderer.send('tray:select', button.dataset.platform ?? button.dataset.action)
    })
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      ipcRenderer.send('tray:dismiss')
      return
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const visible = buttons.filter(button => !button.hidden)
    const current = visible.findIndex(button => button === document.activeElement)
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
    const index = current < 0 && step < 0 ? 0 : current
    visible[(index + step + visible.length) % visible.length]?.focus()
  })
  ipcRenderer.on('tray:render', (_event, state: TrayPanelState, revision: number) => {
    const root = document.documentElement
    root.lang = state.language
    root.style.setProperty('--arrow-x', state.arrowX + 'px')
    root.style.setProperty('--accent', state.accent ?? '')
    root.style.setProperty('--max-height', state.maxHeight + 'px')
    document.body.classList.toggle('above', state.above)
    document.body.classList.toggle('compact', state.maxHeight < 760)
    document.getElementById('version')!.textContent = 'v' + state.version
    for (const button of buttons) {
      const platform = button.dataset.platform as TrayPlatform | undefined
      if (platform) {
        const identity = state.identities[platform] ?? ''
        if (platform === 'gateway') button.querySelector('span')!.textContent = state.gatewayTitle ?? ''
        button.hidden = !identity
        button.querySelector('bdi')!.textContent = identity
        button.title = identity
      } else {
        const label = state.labels[button.dataset.action as keyof TrayPanelState['labels']]
        const text = button.querySelector('span')
        if (text) text.textContent = label
        else {
          button.title = label
          button.setAttribute('aria-label', label)
        }
      }
    }
    for (const group of groups) {
      const data = state.quotas[group.dataset.quota as 'accounts' | 'keys']
      group.querySelector('h2 span')!.textContent = data.title
      group.querySelector('small')!.textContent = data.hint
      group.classList.toggle('exhausted', data.exhausted)
      for (const tile of group.querySelectorAll<HTMLElement>('[data-metric]')) {
        const field = tile.dataset.metric as keyof QuotaValues
        tile.querySelector('dt span')!.textContent = state.quotas.labels[field]
        const value = tile.querySelector('dd')!
        value.title = value.textContent = data.values[field]
      }
    }
    // 再次打开从账号区开始。面板内数据刷新时保留用户的滚动位置。
    if (state.opening) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      content.scrollTop = 0
    }
    ipcRenderer.send('tray:layout', revision, Math.ceil(document.body.getBoundingClientRect().height))
  })
}, { once: true })
