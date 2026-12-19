import { Badge, Card, Empty, Pagination, Tag } from 'antd'
import { ScrollText } from 'lucide-react'
import { mount } from '../shared/Theme'
import Console, { Filter } from './Console'
import { ClearAction } from './ClearAction'
import { fmt, time } from './api'
import './audit.css'

// 与服务端 storage.mjs 的 auditTypes 一致
const types = { auth: ['登录', 'blue'], proxy: ['住宅代理', 'purple'], service: ['服务启停', 'orange'], data: ['数据清理', 'cyan'] }
const events = {
  login: ['登录管理端', 'auth'], login_failed: ['管理密钥错误', 'auth', true], logout: ['退出登录', 'auth'],
  test_ok: ['代理测试通过', 'proxy'], test_failed: ['代理测试失败', 'proxy', true], saved: ['保存代理配置', 'proxy'],
  enabled: ['启用住宅代理', 'proxy'], disabled: ['停用住宅代理', 'proxy'], cleared: ['清除代理配置', 'proxy'],
  service_started: ['启动服务', 'service'], service_stopped: ['停止服务', 'service'],
  records_cleared: ['清空连接记录', 'data'], audit_cleared: ['清空操作日志', 'data']
}
const filters = { type: { '': '全部类型', ...Object.fromEntries(Object.entries(types).map(([key, [label]]) => [key, label])) } }
const ClearAudit = props => <ClearAction kind="audit" {...props}/>

function Row({ row }) {
  const [label, type, failed] = events[row.event] || [row.event, '']
  const [typeLabel, color] = types[type] || ['其他', 'default']
  return <tr>
    <td className="when">{time(row.time)}</td>
    <td><Tag color={color} variant="filled">{typeLabel}</Tag></td>
    <td className="what">{label}</td>
    <td><Badge status={failed ? 'error' : 'success'} text={failed ? '失败' : '成功'}/></td>
  </tr>
}

function Audit({ data, query, update }) {
  // 筛选项后面附上各类数量，便于一眼看出失败登录等异常是否集中出现
  const choices = Object.fromEntries(Object.entries(filters.type).map(([key, label]) =>
    [key, label + ' · ' + fmt(data.counts[key || 'all'])]))
  return <Card className="audit" title={<span className="card-title"><ScrollText/>管理操作</span>} styles={{ body: { padding: 0 } }}
    extra={<span className="hint">共 {fmt(data.counts.all)} 条</span>}>
    <div className="audit-filters">
      <Filter id="type" label="操作类型" choices={choices} query={query} update={update}/>
      <span className="hint">保留近 30 天，最多 2,000 条。不记录来源 IP 和密钥内容。</span>
    </div>
    {data.rows.length ? <div className="table-wrap"><table>
      <thead><tr><th>时间</th><th>类型</th><th>操作</th><th>结果</th></tr></thead>
      <tbody>{data.rows.map(row => <Row key={row.id} row={row}/>)}</tbody>
    </table></div> : <Empty className="table-empty" image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={query.type ? '这一类暂无操作记录' : '暂无操作记录'}/>}
    <div className="pager">
      <span className="hint">{query.type ? '筛选后 ' + fmt(data.total) + ' 条' : '共 ' + fmt(data.total) + ' 条记录'}</span>
      <Pagination size="small" responsive current={data.page} total={data.total} pageSize={25}
        showSizeChanger={false} showLessItems onChange={page => update({ page })}/>
    </div>
  </Card>
}

mount(<Console page="audit" source="audit" filters={filters} Action={ClearAudit}>{props => <Audit {...props}/>}</Console>)
