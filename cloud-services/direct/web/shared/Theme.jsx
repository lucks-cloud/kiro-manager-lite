import { createContext, StrictMode, useContext, useEffect, useLayoutEffect, useState } from 'react'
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

function Theme({ children }) {
  const [mode, setMode] = useState(preference)
  const dark = mode === 'dark'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode
  }, [mode])
  useEffect(() => {
    const sync = () => setMode(preference())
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
    setMode(next)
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
        },
        // 组件颜色与 base.css 里的同名变量一致，保持侧栏、卡片和表格的原有外观。
        components: {
          Card: { borderRadiusLG: 16, headerFontSize: 16, headerHeight: 62, colorBorderSecondary: dark ? '#2e333e' : '#e5e8ee' },
          Menu: {
            itemHeight: 40, itemBorderRadius: 10, itemMarginInline: 0, itemMarginBlock: 2, itemPaddingInline: 12,
            iconSize: 18, collapsedIconSize: 18, collapsedWidth: 48, activeBarBorderWidth: 0,
            itemBg: 'transparent', itemColor: dark ? '#c6cbda' : '#40485a', itemHoverBg: dark ? '#232832' : '#f3f5f9',
            itemSelectedBg: dark ? '#262f51' : '#edf1ff', itemSelectedColor: dark ? '#94a7ff' : '#3856e9',
            dangerItemColor: dark ? '#ff91a1' : '#c4354b', dangerItemHoverColor: dark ? '#ff91a1' : '#c4354b',
            dangerItemActiveBg: dark ? '#3b222b' : '#fff1f2'
          },
          Table: {
            headerBg: dark ? '#202633' : '#f6f8fd', headerColor: dark ? '#9ba4b7' : '#697284', headerSplitColor: 'transparent',
            rowHoverBg: dark ? '#202633' : '#f6f8fd', borderColor: dark ? '#2e333e' : '#e5e8ee',
            cellPaddingBlockMD: 11, cellPaddingInlineMD: 10, cellFontSizeMD: 13, headerBorderRadius: 0
          },
          Descriptions: { labelColor: dark ? '#9ba4b7' : '#697284', titleMarginBottom: 12, itemPaddingBottom: 12 },
          Statistic: { contentFontSize: 30, titleFontSize: 14 },
          Timeline: { tailColor: dark ? '#2e333e' : '#e5e8ee', itemPaddingBottom: 18 }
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

/** GitHub 标志。lucide 不提供品牌图标，这里内联官方标志的路径 */
export function GithubMark({ size = 18 }) {
  return <svg className="github-mark" width={size} height={size} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.24c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.25 1.84 1.25 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.31-.54-1.53.12-3.18 0 0 1.01-.32 3.3 1.23A11.5 11.5 0 0 1 12 6.3a11.5 11.5 0 0 1 3 .4c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.24 2.87.12 3.18a4.65 4.65 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.49 5.92.43.37.82 1.1.82 2.23v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/>
  </svg>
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
  createRoot(document.getElementById('root')).render(<StrictMode><Theme>{content}</Theme></StrictMode>)
}
