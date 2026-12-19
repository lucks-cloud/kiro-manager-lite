import { Fragment, useEffect, useState } from 'react'
import { Alert, Drawer, Typography } from 'antd'
import { api, bytes, duration, elapsed, isDebugId, live, services } from './api'
import { Operation, routeLabel, Status } from './Connections'

const stamp = t => new Date(t).toLocaleString('sv-SE') + '.' + String(Math.trunc(t) % 1000).padStart(3, '0')

function Fields({ title, pairs }) {
  return <section className="fields">
    <h3>{title}</h3>
    <dl>{Object.entries(pairs).map(([label, value]) =>
      <Fragment key={label}><dt>{label}</dt><dd>{value}</dd></Fragment>)}</dl>
  </section>
}

export default function Detail({ initial, close }) {
  const [{ row, now }, setDetail] = useState(initial)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(true)
  useEffect(() => {
    if (!open || !live(initial.row)) return
    const controller = new AbortController()
    let timer
    async function poll() {
      try {
        const next = await api('records/' + initial.row.id, undefined, controller.signal)
        setDetail(next)
        setError('')
        if (!live(next.row)) return
      } catch (e) {
        if (controller.signal.aborted) return
        setError(e.message)
        if (e.status === 404) return
      }
      timer = setTimeout(poll, 2000)
    }
    poll()
    return () => { clearTimeout(timer); controller.abort() }
  }, [initial, open])
  return <Drawer getContainer="#root" open={open} onClose={() => setOpen(false)} afterOpenChange={visible => !visible && close()}
    title={'连接详情  #' + row.id} size={440} placement="right">
    <div className="detail-head"><Operation row={row}/><Status row={row}/></div>
    {error && <Alert title={error} type="error"/>}
    <Fields title="连接路径" pairs={{
      ...isDebugId(row.debugId) && {
        请求编号: <Typography.Text className="request-id" copyable={{ tooltips: ['复制请求编号', '已复制'] }}>
          {row.debugId}
        </Typography.Text>
      },
      入口域名: row.domain, 目标服务: services[row.service] || row.service, 服务区域: row.region || '全球', 出站方式: routeLabel(row)
    }}/>
    <Fields title="时间与耗时" pairs={{
      开始时间: stamp(row.time), 结束时间: row.duration == null ? '—' : stamp(row.time + row.duration),
      建连耗时: elapsed(row.latency), 连接时长: duration(row, now)
    }}/>
    <Fields title="加密流量" pairs={{ 上传: bytes(row.up), 下载: bytes(row.down), 合计: bytes(row.up + row.down) }}/>
    {row.operation === 'unknown' && <p className="hint">此连接未上报操作类型，无法从加密流量判断。</p>}
    {row.status === 'idle' && <p className="hint">最近 3 秒未传输数据，连接可能在等待响应或保活。</p>}
  </Drawer>
}
