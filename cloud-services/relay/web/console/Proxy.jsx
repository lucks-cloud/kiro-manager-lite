import { useState } from 'react'
import { Alert, Button, Card, Checkbox, Form, Input, Modal, Select, Switch } from 'antd'
import { Network, PlugZap } from 'lucide-react'
import { mount } from '../shared/Theme'
import Console from './Console'
import { api } from './api'
import './proxy.css'

const protocols = ['https', 'http', 'socks5'].map(value => ({ value, label: value.toUpperCase() }))

function config(proxy) {
  return {
    type: proxy.type || 'https', host: proxy.host || '', port: proxy.port || '', enabled: proxy.enabled,
    username: '', password: '', keep: !!proxy.hasAuth
  }
}

function Proxy({ data, pause, proxySaved }) {
  const [draft, setDraft] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [busy, setBusy] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const saved = data.proxy
  const values = draft || config(saved)
  const canKeep = form => !!saved.hasAuth && form.type === saved.type && form.host.trim() === saved.host && Number(form.port) === saved.port
  const keep = canKeep(values) && values.keep

  function change(patch) {
    const next = { ...values, ...patch }
    if (!canKeep(next)) next.keep = false
    setFeedback(null)
    setDraft(next)
  }
  const field = id => ({
    id, disabled: !!busy, value: values[id], onChange: event => change({ [id]: event.target.value })
  })
  async function submit(action, confirmed = false) {
    if (busy) return
    let body = { action }
    if (action === 'save' || action === 'test') {
      body = { ...values, action, keep, port: Number(values.port), host: values.host.trim(),
        username: keep ? '' : values.username, password: keep ? '' : values.password }
      if (!!body.username !== !!body.password) {
        setFeedback({ type: 'error', title: '请同时填写用户名和密码，免认证时两项都留空。' })
        return
      }
    }
    if (!confirmed && (action === 'clear' || action === 'disable' || (action === 'save' && saved.enabled && !body.enabled))) {
      setConfirmation(action)
      return
    }
    setConfirmation('')
    pause(true)
    setBusy(action)
    setFeedback(null)
    try {
      const result = await api('proxy', body)
      if (action === 'test') {
        setFeedback({ type: 'success', title: '连接成功 · ' + result.ms + ' ms，当前设置未改变。' })
      } else {
        proxySaved(result.proxy)
        setDraft(null)
        setFeedback({ type: 'success', title: action === 'clear' ? '已清除配置' : '当前出口为' + (result.proxy.enabled ? '住宅代理' : '服务器直连') })
      }
    } catch (e) {
      setFeedback({ type: 'error', title: e.message })
    } finally {
      setBusy('')
      pause(false)
    }
  }

  return <div className="proxy-layout">
    <Card className="config" title={<span className="card-title"><Network/>出站配置</span>} styles={{ body: { padding: 0 } }}
      extra={<span className="hint">{saved.enabled ? '住宅代理' : '服务器直连'}</span>}>
    {/* 外层仍是原生表单：主机、端口等必填项交给浏览器校验。Form 只负责标签和排版，不托管字段值。 */}
    <form autoComplete="off" onSubmit={e => { e.preventDefault(); submit('save') }}>
      <Form layout="vertical" component={false}>
      <div className="form-body">
        <div className="toggle">
          <div><strong>启用住宅代理</strong><p className="hint">所有中转连接经此出口转发，代理不可用时停止转发。</p></div>
          <Switch aria-label="启用住宅代理" checked={values.enabled} onChange={enabled => change({ enabled })} disabled={!!busy}/>
        </div>
        <div className="addresses">
          <Form.Item label="协议" htmlFor="protocol">
            <Select id="protocol" disabled={!!busy} value={values.type} options={protocols} onChange={type => change({ type })}/>
          </Form.Item>
          <Form.Item label="代理主机" htmlFor="host" required>
            <Input {...field('host')} required maxLength={253} placeholder="proxy.example.org"/>
          </Form.Item>
          <Form.Item label="端口" htmlFor="port" required>
            <Input {...field('port')} type="number" required min={1} max={65535} placeholder="443"/>
          </Form.Item>
        </div>
        {canKeep(values) && <Checkbox checked={keep} disabled={!!busy}
          onChange={e => change({ keep: e.target.checked, username: '', password: '' })}>沿用已保存的认证信息</Checkbox>}
        {!keep && <div className="credentials">
          <Form.Item label="用户名" htmlFor="username">
            <Input {...field('username')} autoComplete="off" maxLength={255} placeholder="可选"/>
          </Form.Item>
          <Form.Item label="密码" htmlFor="password">
            <Input.Password {...field('password')} autoComplete="new-password" maxLength={255} placeholder="可选"/>
          </Form.Item>
        </div>}
        <div className="notes">
          <p className={values.type === 'https' ? '' : 'risk'}>{values.type === 'https' ?
            '请填写代理服务商提供的 HTTPS 隧道地址和端口，主机栏无需协议前缀。' : '此协议与代理之间的认证信息未加密，请在受信网络中使用。'}</p>
          <p>启用前会测试到 Kiro 的连接。切换出口将中断现有中转连接，请避开正在进行的对话。</p>
        </div>
        {feedback && <Alert role="status" showIcon {...feedback}/>}
      </div>
      </Form>
      <div className="form-bottom">
        {saved.configured && <Button danger disabled={!!busy} onClick={() => submit(saved.enabled ? 'disable' : 'clear')}>
          {saved.enabled ? '停用代理' : '清除配置'}
        </Button>}
        <Button icon={<PlugZap/>} loading={busy === 'test'} disabled={!!busy} onClick={e => {
          if (e.currentTarget.form.reportValidity()) submit('test')
        }}>测试连接</Button>
        <Button type="primary" htmlType="submit" disabled={!!busy} loading={busy === 'save'}>
          {values.enabled ? '测试并启用' : '保存配置'}
        </Button>
      </div>
    </form>
    </Card>
    <Modal getContainer="#root" open={!!confirmation} onCancel={() => setConfirmation('')} onOk={() => submit(confirmation, true)}
      title={confirmation === 'clear' ? '清除代理配置' : '停用住宅代理'} okButtonProps={{ danger: true }} okText="确认">
      {confirmation === 'clear' ? '清除已保存的代理地址和认证信息？' : '停用后现有连接将断开，新连接将由服务器直接出站。是否继续？'}
    </Modal>
  </div>
}

mount(<Console page="proxy">{props => <Proxy {...props}/>}</Console>)
