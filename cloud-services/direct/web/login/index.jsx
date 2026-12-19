import { useState } from 'react'
import { Button, Input } from 'antd'
import { ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react'
import { CloudMark, mount, ThemeButton } from '../shared/Theme'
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
      <svg width="17" height="17" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.24c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.25 1.84 1.25 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.31-.54-1.53.12-3.18 0 0 1.01-.32 3.3 1.23A11.5 11.5 0 0 1 12 6.3a11.5 11.5 0 0 1 3 .4c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.24 2.87.12 3.18a4.65 4.65 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.49 5.92.43.37.82 1.1.82 2.23v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/>
      </svg>
      <span>Powered by <a href="https://github.com/lucks-cloud/kiro-manager-lite" target="_blank" rel="noopener noreferrer">Kiro Manager Lite</a></span>
    </footer>
  </main>
}

mount(<Login />)
