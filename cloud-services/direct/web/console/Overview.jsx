import { Card, Progress, Statistic } from 'antd'
import { ArrowRight, ArrowDown, ArrowUp, ArrowDownUp, CircleCheck, Network, Timer } from 'lucide-react'
import { mount } from '../shared/Theme'
import Console from './Console'
import Connections, { Operation } from './Connections'
import Trend from './Trend'
import { bytes, fmt } from './api'
import './overview.css'

const ratio = (n, total) => total ? (100 * n / total).toFixed(1) + '%' : '—'
const colors = { models: 'var(--chart)', import: '#20b69b', login: '#f5ae54', chat: '#8c73ee' }

function Metrics({ totals: s }) {
  const items = [
    [Network, '连接总数', fmt(s.total), '当前连接 ' + fmt(s.live), 'brand'],
    [CircleCheck, '建连成功率', ratio(s.connected, s.total), '异常连接 ' + fmt(s.failures), 'ok'],
    [Timer, '平均建连耗时', s.latency == null ? '—' : fmt(s.latency) + ' ms', '已建连 ' + fmt(s.connected) + ' 次', 'amber'],
    [ArrowDownUp, '传输流量', bytes(s.up + s.down), <><ArrowUp/>{bytes(s.up)} <ArrowDown/>{bytes(s.down)}</>, 'violet']
  ]
  return <Card className="metrics">
    {items.map(([Icon, label, value, detail, color]) => <article key={label}>
      <Statistic title={<><Icon style={{ color: 'var(--' + color + ')' }}/>{label}</>} value={value}/>
      <small>{detail}</small>
    </article>)}
  </Card>
}

function OperationDistribution({ counts, total }) {
  const included = Object.values(counts).reduce((sum, n) => sum + n, 0)
  return <Card className="distribution" title="类型分布" extra={<span className="hint">连接数 / 占比</span>}>
    {Object.entries(counts).map(([operation, n]) =>
      <div className="distribution-row" key={operation}>
        <div>
          <Operation row={{ operation }}/>
          <b>{fmt(n)}</b><span className="share">{ratio(n, included)}</span>
        </div>
        <Progress percent={included ? 100 * n / included : 0} showInfo={false} size="small"
          strokeColor={colors[operation]} railColor="var(--subtle)" aria-label={operation}/>
      </div>)}
    <p className="hint">{total === 0 ? '此时段暂无连接' : total > included
      ? '另有 ' + fmt(total - included) + ' 条其他连接未计入占比'
      : '共 ' + fmt(included) + ' 条连接'}</p>
  </Card>
}

function Overview({ data, link, refresh }) {
  return <>
    <Metrics totals={data.totals}/>
    <div className="graphs">
      <Trend series={data.series} now={data.now}/>
      <OperationDistribution counts={data.byOperation} total={data.totals.total}/>
    </div>
    <Card className="logs" title="最近连接" styles={{ body: { padding: 0 } }}
      extra={<a href={link('records')} className="more">查看全部<ArrowRight/></a>}>
      <Connections data={data} limit={6} refresh={refresh}/>
    </Card>
  </>
}

mount(<Console page="overview">{props => <Overview {...props}/>}</Console>)
