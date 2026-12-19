export const live = row => ['opening', 'active', 'idle'].includes(row.status)
export const isDebugId = value => typeof value === 'string' && /^[0-9a-f]{24}$/.test(value)
export const fmt = n => Number(n || 0).toLocaleString('zh-CN')
export const time = t => new Date(t).toLocaleString('sv-SE').slice(5)
export function bytes(value) {
  let n = value || 0, i = 0
  while (n >= 1024 && i < 4) { n /= 1024; i++ }
  return (i ? n.toFixed(1) : n) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][i]
}
export const statuses = { opening: '连接中', active: '传输中', idle: '连接空闲', done: '已结束', failed: '连接失败', timeout: '超时', interrupted: '已中断' }
export const operations = { login: '在线登录', models: '获取模型', import: '导入', chat: '对话', usage: '查询用量', refresh: '刷新令牌',
  test: '连接测试', gateway: '网关转发', other: '其他', unknown: '未标注' }
export const services = { management: 'Management', codewhisperer: 'CodeWhisperer', q: 'Amazon Q', runtime: 'Runtime', auth: 'Auth', oidc: 'OIDC', portal: 'Portal' }
export function elapsed(ms) {
  if (ms == null) return '—'
  if (ms < 1000) return ms + ' ms'
  if (ms < 60000) return (ms / 1000).toFixed(2) + ' s'
  return Math.floor(ms / 60000) + ' 分 ' + Math.floor(ms % 60000 / 1000) + ' 秒'
}
export function duration(row, now) {
  return elapsed(live(row) ? Math.max(0, now - row.time) : row.duration)
}
export async function api(name, body, signal) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    const headers = { 'X-Kiro-Admin': '1' }
    if (body) headers['Content-Type'] = 'application/json'
    const response = await fetch('/admin/api/' + name, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers,
      cache: 'no-store', signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    })
    if (!response.ok) {
      if (response.status === 401) leave()
      const error = new Error(({
        400: '请检查主机、端口和认证信息。', 401: '登录已过期，请重新登录', 403: '请从当前站点打开管理页面。',
        404: '这条记录已被清理。', 409: '正在处理另一项配置，请稍后重试。', 429: '尝试次数过多，请稍后再试。',
        502: '代理连接测试失败，请检查地址、认证信息及出口网络。原配置未更改。'
      })[response.status] || '服务暂时不可用，请稍后再试。')
      error.status = response.status
      throw error
    }
    return await response.json()
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) throw new Error('连接中断或超时，请检查网络。')
    throw error
  } finally { clearTimeout(timer) }
}

export function leave() {
  document.body.hidden = true
  location.replace('/admin')
}

window.addEventListener('pagehide', () => { document.body.hidden = true })
window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })
// Revalidate the page if the session or deployment changes before a dialog is opened.
window.addEventListener('vite:preloadError', () => location.reload())
