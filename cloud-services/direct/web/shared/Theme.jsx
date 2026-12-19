import { createContext, useContext, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ConfigProvider, theme } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { Moon, Sun } from 'lucide-react'
import './base.css'

const key = 'kiro-cloud-theme'
const system = window.matchMedia('(prefers-color-scheme: dark)')
const ThemeContext = createContext(null)
const nonce = document.querySelector('meta[property="csp-nonce"]').nonce

function preference() {
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* A private window can restrict storage. */ }
  return system.matches ? 'dark' : 'light'
}

function apply(mode) {
  document.documentElement.dataset.theme = mode
  return mode
}

function Theme({ children }) {
  const [mode, setMode] = useState(() => apply(preference()))
  const dark = mode === 'dark'
  useEffect(() => {
    const sync = () => setMode(apply(preference()))
    system.addEventListener('change', sync)
    window.addEventListener('storage', sync)
    return () => {
      system.removeEventListener('change', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const change = () => {
    const next = dark ? 'light' : 'dark'
    try { localStorage.setItem(key, next) } catch { /* Keep it for this page. */ }
    setMode(apply(next))
  }
  return <ThemeContext.Provider value={{ dark, change }}>
    <ConfigProvider locale={zhCN} csp={{ nonce }} wave={{ disabled: true }}
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: dark ? '#869cff' : '#3e5af2',
          colorBgContainer: dark ? '#191c23' : '#ffffff',
          colorBgElevated: dark ? '#20242c' : '#ffffff',
          colorText: dark ? '#f2f4fa' : '#161a25',
          colorTextSecondary: dark ? '#aeb5c5' : '#5d6576',
          colorTextPlaceholder: dark ? '#8a91a3' : '#828a99',
          colorBorder: dark ? '#383d49' : '#dfe2ea',
          colorBorderSecondary: dark ? '#2b303b' : '#ebedf2',
          colorBgLayout: dark ? '#101217' : '#f7f8fa',
          fontFamily: getComputedStyle(document.body).fontFamily,
          borderRadius: 9, borderRadiusLG: 14, controlHeight: 38,
          boxShadowSecondary: dark ? '0 8px 28px #0005' : '0 6px 24px #1e293b14, 0 0 0 1px #0f172a0a'
        }
      }}>
      {children}
    </ConfigProvider>
  </ThemeContext.Provider>
}

export function ThemeButton() {
  const { dark, change } = useContext(ThemeContext)
  const label = dark ? '切换至浅色模式' : '切换至深色模式'
  return <button type="button" className="icon-button" aria-label={label} title={label} onClick={change}>
    {dark ? <Sun /> : <Moon />}
  </button>
}

export function CloudMark() {
  return <svg className="mark" aria-hidden="true" viewBox="0 0 68 52" fill="none">
    <defs>
      <linearGradient id="cloud" x1="7" x2="60" y1="45" y2="9" gradientUnits="userSpaceOnUse">
        <stop stopColor="#537bff"/><stop offset=".55" stopColor="#3857f6"/><stop offset="1" stopColor="#7657fa"/>
      </linearGradient>
    </defs>
    <path d="M17 49a16 16 0 0 1-2.3-31.8 20.9 20.9 0 0 1 40.5 2.2A15 15 0 0 1 52 49Z" fill="url(#cloud)"/>
    <path d="M2 38a16 16 0 0 1 25-18l8 7-15 14A12 12 0 0 1 2 38Z" fill="#58bcff" opacity=".8"/>
    <path d="M26 49 51 24c4-4 9-4 12 0A15 15 0 0 1 52 49Z" fill="#864fff" opacity=".8"/>
    <path d="M25 15h5.8v11.4L41.3 15H49L36.6 28 50 42h-8.2l-11-11.9V42H25Z" fill="#fff"/>
  </svg>
}

export function mount(content) {
  createRoot(document.getElementById('root')).render(<Theme>{content}</Theme>)
}
