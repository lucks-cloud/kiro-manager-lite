import { lazy, Suspense, useState } from 'react'
import { Empty } from 'antd'
import { ChevronRight, Boxes, Import, LogIn, MessageSquare, Network, Activity } from 'lucide-react'
import { bytes, duration, elapsed, operations, services, statuses, time } from './api'
import './connections.css'
const Detail = lazy(() => import('./Detail'))
const icons = { models: Boxes, chat: MessageSquare, import: Import, login: LogIn, gateway: Network }
export function Status({ row }) {
  return <span className={'badge ' + row.status}>{statuses[row.status]}</span>
}
export function Operation({ row }) {
  const Icon = icons[row.operation] || Activity
  return <span className={'operation ' + row.operation}><Icon/>{operations[row.operation] || operations.unknown}</span>
}
export const routeLabel = row => row.route === 'proxy' ? '住宅代理' : '直连'
// 连接表格保留原生 table：antd Table 挂载时会插入不带 nonce 的滚动条测量样式，被后台 CSP 拦截。
export default function Connections({ data, limit, refresh }) {
  const [selected, select] = useState(null)
  const items = data.rows.slice(0, limit)
  return <>
    <div className="table-wrap"><table>
      <thead><tr>
        <th>开始时间</th><th>类型</th><th className="domain">入口域名</th><th className="dest">服务 / 区域</th>
        <th className="route">出站</th><th>状态</th><th className="latency">建连</th>
        <th className="duration">时长</th><th className="traffic">上传 / 下载</th><th aria-label="详情"/>
      </tr></thead>
      <tbody>
        {items.map(row => {
          const stamp = time(row.time)
          return <tr key={row.id} onClick={() => select({ row, now: data.now })}>
            <td><span className="date">{stamp.slice(0, 6)}</span>{stamp.slice(6)}</td>
            <td><Operation row={row}/></td>
            <td className="domain" title={row.domain}>{row.domain}</td>
            <td className="dest">{services[row.service] || row.service}<small>{row.region || '全球'}</small></td>
            <td className="route">{routeLabel(row)}</td>
            <td><Status row={row}/></td>
            <td className="latency">{elapsed(row.latency)}</td>
            <td className="duration">{duration(row, data.now)}</td>
            <td className="traffic">{bytes(row.up)} <span>/</span> {bytes(row.down)}</td>
            <td><button type="button" aria-haspopup="dialog" aria-label={'查看连接 #' + row.id + ' 详情'} className="icon-button"><ChevronRight/></button></td>
          </tr>
        })}
      </tbody>
    </table></div>
    {!items.length && <Empty className="table-empty" image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无匹配的连接记录"/>}
    {selected && <Suspense><Detail initial={selected} close={() => { select(null); refresh() }}/></Suspense>}
  </>
}
