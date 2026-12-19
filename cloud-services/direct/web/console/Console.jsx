import { useEffect, useState } from 'react'
import { Alert, Button, Select, Spin } from 'antd'
import { CalendarDays, Globe, LayoutGrid, List, LogOut, RefreshCw, Route } from 'lucide-react'
import { CloudMark, ThemeButton } from '../shared/Theme'
import { api, leave, live, time } from './api'
import './console.css'

const pages = {
  overview: ['运行概览', LayoutGrid],
  records: ['连接记录', List],
  proxy: ['住宅代理', Route]
}
const ranges = { '24h': '近 24 小时', '7d': '近 7 天', '30d': '近 30 天' }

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

export default function Console({ page, children, Action, filters = {} }) {
  const [query, setQuery] = useState(() => initialQuery(filters))
  const [data, setData] = useState()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [paused, pause] = useState(false)
  const update = changes => setQuery(current => ({ ...current, page: 1, ...changes }))
  const refresh = () => setQuery(current => ({ ...current }))
  const proxySaved = proxy => setData(current => ({ ...current, proxy }))
  const interval = d => page !== 'proxy' && d.rows.some(live) ? 3 : 15

  useEffect(() => {
    if (paused) return
    const controller = new AbortController()
    const { signal } = controller
    let timer
    async function load() {
      let seconds = 15
      try {
        const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined))
        const next = await api('stats?' + params, undefined, signal)
        if (signal.aborted) return
        setData(next)
        setError('')
        seconds = interval(next)
      } catch (e) {
        if (!signal.aborted) setError(e.message)
      } finally {
        if (!signal.aborted) {
          setLoading(false)
          timer = setTimeout(tick, seconds * 1000)
        }
      }
    }
    function tick() {
      if (document.hidden || document.querySelector('[role="dialog"]')) timer = setTimeout(tick, 3000)
      else load()
    }
    setLoading(true)
    load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [query, paused])

  const params = new URLSearchParams()
  if (query.domain) params.set('domain', query.domain)
  if (query.range !== '24h') params.set('range', query.range)
  const link = key => '/admin/' + key + (key !== 'proxy' && params.size ? '?' + params : '')
  const hosts = [...(data?.domains || []), query.domain].filter(Boolean)
  const domainChoices = { '': '全部域名', ...Object.fromEntries(hosts.map(host => [host, host])) }
  async function logout() {
    try { await api('logout', {}); leave() }
    catch (e) { setError(e.message) }
  }

  return <>
    <header className="topbar">
      <div className="wrap">
        <a className="brand" href={link('overview')}><CloudMark/>Kiro Cloud Service</a>
        <nav aria-label="管理导航">
          {Object.entries(pages).map(([key, [name, Icon]]) =>
            <a key={key} href={link(key)} aria-current={page === key ? 'page' : undefined}>
              <Icon/>{key === 'overview' ? '概览' : name}
            </a>)}
        </nav>
        <div className="account">
          {data && <span className="outlet">{data.proxy.enabled ? '住宅代理' : '服务器直连'}</span>}
          <ThemeButton/>
          <button className="icon-button logout" onClick={logout} aria-label="退出登录" title="退出登录">
            <LogOut/><span>退出</span>
          </button>
        </div>
      </div>
    </header>
    <main className="wrap">
      <div className="heading">
        <div>
          <h1>{pages[page][0]}</h1>
          <p>{data ? '更新于 ' + time(data.now).slice(6) + ' · 每 ' + interval(data) + ' 秒刷新' : error ? '更新失败' : '正在加载…'}</p>
        </div>
        <div className="tools">
          {page !== 'proxy' && <>
            <Filter id="domain" label="入口域名" choices={domainChoices} query={query} update={update} prefix={<Globe/>}/>
            <Filter id="range" label="时间范围" choices={ranges} query={query} update={update} prefix={<CalendarDays/>}/>
          </>}
          <Button aria-label="刷新" title="刷新" icon={<RefreshCw/>} loading={loading} disabled={paused} onClick={refresh}/>
          {Action && <Action update={update} disabled={!data}/>}
        </div>
      </div>
      {error && <Alert type="error" showIcon title={error}/>}
      {data ? children({ data, query, update, refresh, pause, link, proxySaved }) : !error && <div className="empty"><Spin/></div>}
    </main>
  </>
}
