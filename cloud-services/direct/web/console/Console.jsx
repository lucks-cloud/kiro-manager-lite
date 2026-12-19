import { useEffect, useState, useSyncExternalStore } from 'react'
import { useReadTask } from './useReadTask'
import { Alert, Badge, Button, Menu, Modal, Select, Spin, Tag } from 'antd'
import {
  CalendarDays, ChevronsLeft, ChevronsRight, Globe, Info, LayoutGrid, List, LogOut, Menu as MenuIcon, Power,
  RefreshCw, Route, ScrollText
} from 'lucide-react'
import { CloudMark, GithubMark, ThemeButton } from '../shared/Theme'
import { api, leave, live, time } from './api'
import { build } from './build'
import './console.css'

const pages = {
  overview: ['运行概览', LayoutGrid],
  records: ['连接记录', List],
  proxy: ['住宅代理', Route],
  audit: ['操作日志', ScrollText],
  about: ['关于', Info]
}
// 这些页面与入口域名、时间范围无关：不显示这两个筛选，链接也不带它们
const unscoped = new Set(['proxy', 'audit', 'about'])
const ranges = { '24h': '近 24 小时', '7d': '近 7 天', '30d': '近 30 天' }
const sidebarKey = 'kiro-cloud-sidebar'

export function Filter({ id, label, choices, query, update, prefix }) {
  return <Select id={id} aria-label={label} className={'filter-' + id} value={query[id] || ''}
    prefix={prefix} popupMatchSelectWidth={false} onChange={value => update({ [id]: value })}
    options={Object.entries(choices).map(([value, label]) => ({ value, label }))}/>
}

function initialQuery(filters) {
  const params = new URLSearchParams(location.search)
  const range = params.get('range')
  const extra = {}
  for (const [id, choices] of Object.entries(filters)) {
    const value = params.get(id)
    if (value && Object.hasOwn(choices, value)) extra[id] = value
  }
  return {
    ...extra,
    domain: (params.get('domain') || '').slice(0, 253),
    range: Object.hasOwn(ranges, range) ? range : '24h', page: 1
  }
}

// 与 console.css 的窄屏断点一致：窄屏下侧栏是抽屉，菜单始终展开显示文字。
const narrowQuery = window.matchMedia('(max-width: 760px)')
const subscribeNarrow = callback => {
  narrowQuery.addEventListener('change', callback)
  return () => narrowQuery.removeEventListener('change', callback)
}
const useNarrow = () => useSyncExternalStore(subscribeNarrow, () => narrowQuery.matches)

// 首帧就按记住的状态渲染，翻页时侧栏不会先展开再收起。
function savedCollapsed() {
  try { return localStorage.getItem(sidebarKey) === 'collapsed' } catch { return false }
}

/**
 * source 是页面轮询的接口（默认 stats），返回值需带 proxy 和 service 供顶栏使用。
 * stats=false 的页面（关于）不轮询，也不显示筛选和刷新，只单独读取一次服务状态。
 */
export default function Console({ page, children, Action, filters = {}, stats = true, source = 'stats' }) {
  const [query, setQuery] = useState(() => initialQuery(filters))
  const [data, setData] = useState()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(stats)
  const [paused, pause] = useState(false)
  const [collapsed, setCollapsed] = useState(savedCollapsed)
  const [navOpen, setNavOpen] = useState(false)
  const narrow = useNarrow()
  const [service, setService] = useState()
  const [switching, setSwitching] = useState(false)
  const [confirmStop, setConfirmStop] = useState(false)
  const update = changes => setQuery(current => ({ ...current, page: 1, ...changes }))
  const refresh = () => setQuery(current => ({ ...current }))
  const proxySaved = proxy => setData(current => ({ ...current, proxy }))
  const interval = d => page !== 'proxy' && d.rows.some(live) ? 3 : 15

  useReadTask(async (signal, initial) => {
    if (!stats || paused) return
    if (!initial && (document.hidden || document.querySelector('[role="dialog"]'))) return 3000
    if (initial) setLoading(true)
    try {
      const params = new URLSearchParams(Object.entries(query).filter(([key, value]) =>
        value !== undefined && !(unscoped.has(page) && (key === 'domain' || key === 'range'))))
      const next = await api(source + '?' + params, undefined, signal)
      if (signal.aborted) return
      setData(next)
      setService(next.service)
      setError('')
      return interval(next) * 1000
    } catch (e) {
      if (!signal.aborted) setError(e.message)
      return 15000
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }, [stats, source, page, query, paused])

  useReadTask(async signal => {
    if (stats) return
    try {
      const next = await api('service', undefined, signal)
      if (!signal.aborted) setService(next)
    } catch (e) {
      if (!signal.aborted) setError(e.message)
    }
  }, [stats])

  useEffect(() => {
    if (!navOpen) return
    const close = e => { if (e.key === 'Escape') setNavOpen(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [navOpen])

  const params = new URLSearchParams()
  if (query.domain) params.set('domain', query.domain)
  if (query.range !== '24h') params.set('range', query.range)
  const link = key => '/admin/' + key + (!unscoped.has(key) && params.size ? '?' + params : '')
  const hosts = [...(data?.domains || []), query.domain].filter(Boolean)
  const domainChoices = { '': '全部域名', ...Object.fromEntries(hosts.map(host => [host, host])) }
  async function logout() {
    try { await api('logout', {}); leave() }
    catch (e) { setError(e.message) }
  }
  function toggleCollapsed() {
    const next = !collapsed
    try { localStorage.setItem(sidebarKey, next ? 'collapsed' : 'expanded') } catch { /* 只在本页生效 */ }
    setCollapsed(next)
  }
  async function switchService(action) {
    setConfirmStop(false)
    setSwitching(true)
    try {
      setService(await api('service', { action }))
      setError('')
      // 重新拉取统计，进行中的连接数和管理操作记录随之更新
      if (stats) refresh()
    } catch (e) {
      setError(e.message)
    } finally {
      setSwitching(false)
    }
  }
  const ToggleIcon = collapsed ? ChevronsRight : ChevronsLeft
  const toggleLabel = collapsed ? '展开侧栏' : '收起侧栏'
  const stopped = service?.running === false
  const folded = collapsed && !narrow
  // 菜单项的文字是普通链接，后台各页面是独立文档，整页跳转。
  const navItems = Object.entries(pages).map(([key, [name, Icon]]) => ({
    key, icon: <Icon/>, label: <a href={link(key)}>{name}</a>, title: name
  }))
  const footItems = [
    ...narrow ? [] : [{ key: 'collapse', icon: <ToggleIcon/>, label: toggleLabel, title: toggleLabel }],
    { key: 'logout', icon: <LogOut/>, label: '退出登录', title: '退出登录', danger: true }
  ]
  function footAction({ key }) {
    if (key === 'collapse') toggleCollapsed()
    if (key === 'logout') logout()
  }

  return <div className={'shell' + (collapsed ? ' collapsed' : '') + (navOpen ? ' nav-open' : '')}>
    <aside className="sidebar" aria-label="侧边栏">
      <a className="brand" href={link('overview')} title={'Kiro Cloud ' + build.mode}>
        <CloudMark/>
        <span><b>Kiro Cloud</b><small>云端{build.mode}服务</small></span>
      </a>
      <nav className="side-nav" aria-label="管理导航">
        <Menu mode="inline" items={navItems} selectedKeys={[page]} inlineCollapsed={folded}/>
      </nav>
      <div className="side-foot">
        <a className="side-version" href={link('about')} title={'当前版本 v' + build.version + '，查看更新日志'}>
          <span>版本</span><b>v{build.version}</b>
        </a>
        <Menu mode="inline" items={footItems} selectable={false} inlineCollapsed={folded} onClick={footAction}/>
      </div>
    </aside>
    <div className="backdrop" aria-hidden="true" onClick={() => setNavOpen(false)}/>
    <div className="frame">
      <header className="topbar">
        <div className="pagebar">
          <button type="button" className="icon-button menu" aria-label="打开导航" aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}><MenuIcon/></button>
          <h1>{pages[page][0]}</h1>
          <div className="account">
            {data && <Badge className="outlet" status={data.proxy.enabled ? 'processing' : 'success'}
              text={data.proxy.enabled ? '住宅代理' : '服务器直连'}/>}
            <Tag className="mode-tag" color={build.mode === '直连' ? 'purple' : 'blue'} variant="filled">{build.mode}</Tag>
            {service && <Tag className="service-state" role="status" color={stopped ? 'error' : 'success'} variant="filled">
              <Badge status={stopped ? 'error' : 'success'}/>{stopped ? '服务已停止' : '服务运行中'}
            </Tag>}
            <a className="icon-button" href={build.repository} target="_blank" rel="noreferrer"
              aria-label="在 GitHub 查看源码（新窗口）" title="在 GitHub 查看源码"><GithubMark/></a>
            <ThemeButton/>
          </div>
        </div>
      </header>
      <main className="content">
        {stopped && <Alert type="warning" showIcon className="service-alert" title="服务已停止"
          description={'自 ' + time(service.changedAt).slice(0, 11) + ' 起，新的云端请求一律返回错误，桌面端无法通过本服务在线登录、导入、获取模型或对话。管理后台照常可用，重启容器后仍保持停止。'}
          action={<Button size="small" type="primary" icon={<Power/>} loading={switching}
            onClick={() => switchService('start')}>启动服务</Button>}/>}
        {stats && <div className="heading">
          <p>{data ? '更新于 ' + time(data.now).slice(6) + ' · 每 ' + interval(data) + ' 秒刷新' : error ? '更新失败' : '正在加载…'}</p>
          <div className="tools">
            {!unscoped.has(page) && <>
              <Filter id="domain" label="入口域名" choices={domainChoices} query={query} update={update} prefix={<Globe/>}/>
              <Filter id="range" label="时间范围" choices={ranges} query={query} update={update} prefix={<CalendarDays/>}/>
            </>}
            <Button aria-label="刷新" title="刷新" icon={<RefreshCw/>} loading={loading} disabled={paused} onClick={refresh}/>
            {Action && <Action update={update} disabled={!data}/>}
          </div>
        </div>}
        {error && <Alert type="error" showIcon title={error}/>}
        {!stats ? children({ link, service, switching, switchService, requestStop: () => setConfirmStop(true) })
          : data ? children({ data, query, update, refresh, pause, link, proxySaved })
            : !error && <div className="empty"><Spin/></div>}
      </main>
    </div>
    <Modal getContainer="#root" open={confirmStop} title="停止服务" okText="停止服务"
      okButtonProps={{ danger: true, loading: switching }} onCancel={() => setConfirmStop(false)}
      onOk={() => switchService('stop')}>
      <p className="modal-copy">停止后，在线登录、导入、获取模型、对话和连接测试等云端请求都会被拒绝，桌面端会收到连接失败的提示。正在进行的连接会立即断开。</p>
      <p className="modal-copy">管理后台照常可用，可以随时在「关于」页重新启动。重启容器后仍保持停止状态。</p>
    </Modal>
  </div>
}
