import { useState } from 'react'
import { Button, Card, Input, Pagination } from 'antd'
import { Search } from 'lucide-react'
import { mount } from '../shared/Theme'
import Console, { Filter } from './Console'
import Connections from './Connections'
import { ClearAction } from './ClearAction'
import { fmt, isDebugId, operations, services, statuses } from './api'
import './records.css'

const ClearRecords = props => <ClearAction kind="records" {...props}/>
const filters = {
  operation: { '': '全部类型', ...operations },
  service: { '': '全部服务', ...services },
  route: { '': '全部出站', direct: '直连', proxy: '住宅代理' },
  status: { '': '全部状态', ...statuses }
}

function RequestSearch({ value = '', update }) {
  // 只把已提交的完整编号放入查询，编辑中的内容不会随定时刷新发送。
  const [draft, setDraft] = useState(value)
  const [invalid, setInvalid] = useState(false)
  function change(event) {
    const text = event.target.value
    setDraft(text)
    setInvalid(false)
    if (!text && value) update({ debugId: undefined })
  }
  function search(text) {
    if (!text) return
    const debugId = text.trim()
    if (!isDebugId(debugId)) return setInvalid(true)
    setDraft(debugId)
    setInvalid(false)
    update({ debugId })
  }
  return <div className="request-search">
    <Input.Search aria-label="请求编号" placeholder="输入完整请求编号" allowClear
      autoComplete="off" autoCapitalize="none" spellCheck={false}
      value={draft} onChange={change} onSearch={search} status={invalid ? 'error' : undefined}
      aria-invalid={invalid} aria-describedby={invalid ? 'request-error' : undefined}
      enterButton={<Button aria-label="搜索请求编号" title="搜索请求编号" icon={<Search/>}/>}/>
    {invalid && <p id="request-error" role="alert">请输入 24 位请求编号，仅限 0–9 和 a–f。</p>}
    {value && draft !== value && <p className="hint">当前筛选 <code>{value}</code></p>}
  </div>
}

function Records({ data, query, update, refresh }) {
  return <Card className="logs" title="中转连接" styles={{ body: { padding: 0 } }}
    extra={<span className="hint">共 {fmt(data.totals.total)} 条</span>}>
    <div className="record-filters">
      <RequestSearch value={query.debugId} update={update}/>
      <div className="tools filters">{Object.entries(filters).map(([id, choices]) =>
        <Filter key={id} id={id} label={choices['']} choices={choices} query={query} update={update}/>)}</div>
    </div>
    <Connections data={data} refresh={refresh}/>
    <div className="pager">
      <span className="hint">共 {fmt(data.totals.total)} 条记录</span>
      <Pagination size="small" responsive current={data.page} total={data.totals.total} pageSize={25}
        showSizeChanger={false} showLessItems onChange={page => update({ page })}/>
    </div>
  </Card>
}

mount(<Console page="records" filters={filters} Action={ClearRecords}>{props => <Records {...props}/>}</Console>)
