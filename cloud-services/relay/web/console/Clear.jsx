import { useEffect, useState } from 'react'
import { Alert, Modal, Radio } from 'antd'
import { api, fmt } from './api'

const ranges = { '1h': '最近 1 小时', '6h': '最近 6 小时', '1d': '最近 1 天',
  '3d': '最近 3 天', '7d': '最近 7 天', '30d': '最近一个月', all: '全部记录' }
const stamp = t => new Date(t).toLocaleString('sv-SE')

export default function Clear({ cancel, done }) {
  const [range, setRange] = useState('1h')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const count = preview?.counts[range]
  async function load() {
    setPreview(null)
    try { setPreview(await api('records/preview', {})) }
    catch (e) { setError(e.message) }
  }
  useEffect(() => { load() }, [])

  async function confirm() {
    if (busy || !count) return
    setBusy(true)
    setError('')
    try {
      const { deleted } = await api('records/clear', { range, token: preview.token })
      done(deleted)
    } catch (e) {
      if (e.status === 409) {
        setError('预览已过期，请核对更新后的数量并再次确认。')
        await load()
      } else setError(e.status === 400 ? '清空范围无效，请重新选择。' : e.message)
    } finally { setBusy(false) }
  }

  return <Modal getContainer="#root" open title="清空连接记录" onCancel={() => !busy && cancel()} onOk={confirm}
    closable={!busy} cancelButtonProps={{ disabled: busy }} confirmLoading={busy}
    okButtonProps={{ danger: true, disabled: !count }} okText={count ? '确认清空 ' + fmt(count) + ' 条' : '确认清空'}>
    <p>按连接开始时间清空所有域名的记录，不受当前筛选条件限制。</p>
    {preview ? <>
      <Radio.Group aria-label="清空范围" className="ranges" value={range} onChange={e => setRange(e.target.value)} disabled={busy}>
        {Object.entries(ranges).map(([key, label]) => <Radio value={key} key={key}>
          {label}<span>{fmt(preview.counts[key])} 条</span>
        </Radio>)}
      </Radio.Group>
      <p className="hint">{range === 'all' ? '截至 ' : stamp(preview.starts[range]) + ' 至 '}{stamp(preview.now)}</p>
      <p className="warning">清空后无法恢复，相关统计将同步更新。现有连接不会断开。</p>
    </> : !error && <p>正在统计记录…</p>}
    {error && <Alert type="error" title={error}/>}
  </Modal>
}
