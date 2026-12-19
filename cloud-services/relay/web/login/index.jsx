import { useState } from 'react'
import { Button, Input } from 'antd'
import { ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react'
import { CloudMark, GithubMark, mount, ThemeButton } from '../shared/Theme'
import Particles from './Particles'
import './login.css'

function Login() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [visible, setVisible] = useState(false)
  async function login(event) {
    event.preventDefault()
    if (busy) return
    const input = event.currentTarget.elements.keyInput
    const key = input.value.trim()
    if (!/^[a-zA-Z0-9]{32}$/.test(key)) {
      setError('请输入完整的 32 位管理密钥')
      input.focus()
      return
    }
    setBusy(true)
    setVisible(false)
    setError('')
    try {
      const response = await fetch('/admin/api/login', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', 'X-Kiro-Admin': '1' },
        body: JSON.stringify({ key })
      })
      if (response.ok) {
        await response.json()
        input.value = ''
        location.replace('/admin/overview')
        return
      }
      const messages = { 401: '管理密钥不正确，请重新输入', 403: '请从当前站点打开管理页面', 429: '尝试次数过多，请稍后再试' }
      setError(messages[response.status] || '服务暂时不可用，请稍后再试')
    } catch {
      setError('连接中断或超时，请检查网络')
    }
    setBusy(false)
  }
  return <main className="login">
    <Particles />
    <div className="login-theme"><ThemeButton /></div>
    <form id="signin" onSubmit={login}>
      <CloudMark />
      <h1>Kiro Cloud Service</h1>
      <p>登录管理控制台</p>
      <div className="login-fields">
        <Input id="keyInput" name="keyInput" type={visible ? 'text' : 'password'}
          aria-label="管理密钥" aria-describedby={error ? 'loginError' : undefined} aria-invalid={!!error}
          status={error ? 'error' : undefined} readOnly={busy} placeholder="输入 32 位管理密钥"
          autoComplete="current-password" spellCheck={false} autoCapitalize="none" onChange={() => setError('')}
          prefix={<KeyRound />} suffix={<button type="button" className="icon-button" disabled={busy}
            aria-label={visible ? '隐藏密钥' : '显示密钥'} onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff /> : <Eye />}
          </button>} />
        {error && <div id="loginError" role="alert">{error}</div>}
        <Button id="enter" type="primary" htmlType="submit" loading={busy}>
          {busy ? '正在登录' : '登录控制台'}{!busy && <ArrowRight />}
        </Button>
      </div>
    </form>
    <footer>
      <GithubMark size={17}/>
      <span>Powered by <a href="https://github.com/lucks-cloud/kiro-manager-lite" target="_blank" rel="noopener noreferrer">Kiro Manager Lite</a></span>
    </footer>
  </main>
}

mount(<Login />)
