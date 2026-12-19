import { message, Card, Button, Skeleton } from 'antd'
import { useCell, useDerived, useFormState, useInitialLoad } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './NetworkCheckCard.css'
import { CopyOutlined, ReloadOutlined, WifiOutlined } from '@ant-design/icons'
import { copyText } from '@/utils/ui'
import githubSvg from '@/assets/sites/github.svg?raw'
import googleSvg from '@/assets/sites/google.svg?raw'
import youtubeSvg from '@/assets/sites/youtube.svg?raw'
import kiroSvg from '@/assets/sites/kiro.svg?raw'
import amazonSvg from '@/assets/sites/amazon.svg?raw'
import type { IpInfo, SiteTestId, SiteTestResult } from '@shared/types'
import { t } from '@/i18n'

/**
 * 图标以内联 SVG 渲染而不是 <img>：GitHub 图标用 currentColor 填充，
 * 暗色模式下跟着文字变白，否则黑色图标在深色背景上看不见。
 * 只允许使用仓库内置的静态 SVG，不能在此插入外部输入。
 */
const SITES: {
  id: SiteTestId
  name: string
  host: string
  icon: string
}[] = [
  {
    id: 'github',
    name: 'GitHub',
    host: 'github.com',
    icon: githubSvg
  },
  {
    id: 'google',
    name: 'Google',
    host: 'google.com',
    icon: googleSvg
  },
  {
    id: 'youtube',
    name: 'YouTube',
    host: 'youtube.com',
    icon: youtubeSvg
  },
  {
    id: 'kiro',
    name: 'Kiro',
    host: 'kiro.dev',
    icon: kiroSvg
  },
  {
    id: 'amazon',
    name: 'Amazon',
    host: 'amazon.com',
    icon: amazonSvg
  }
]

export default observer(function NetworkCheckCard() {
  // 出口 IP
  const ip = useCell<IpInfo | null>(null)
  const ipError = useCell('')
  const ipLoading = useCell(false)
  async function loadIp(): Promise<void> {
    ipLoading.value = true
    ipError.value = ''
    try {
      const res = await window.api.getIpInfo()
      if (!res.success || !res.data) {
        ip.value = null
        ipError.value = res.error || t('tools.networkIpFailed')
        return
      }
      ip.value = res.data
    } finally {
      ipLoading.value = false
    }
  }

  /** 国家代码转旗帜 emoji：两个字母各自映射到区域指示符 */
  function flagOf(code?: string): string {
    if (!code || !/^[a-z]{2}$/i.test(code)) return ''
    return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
  }
  const location = useDerived(() => {
    const info = ip.value
    if (!info) return ''
    const parts = [info.country || info.countryCode, info.region, info.city].filter(Boolean)
    // 城市与省份同名（如新加坡、香港）时去重
    return [...new Set(parts)].join(' · ')
  })

  // 网站测试
  const results = useFormState<Partial<Record<SiteTestId, SiteTestResult>>>({})
  const testing = useFormState<Partial<Record<SiteTestId, boolean>>>({})
  const anyTesting = useDerived(() => SITES.some((s) => testing[s.id]))
  async function testOne(id: SiteTestId): Promise<void> {
    if (testing[id]) return
    testing[id] = true
    try {
      const res = await window.api.testSite(id)
      if (res.success && res.data) results[id] = res.data
      else
        results[id] = {
          id,
          url: '',
          ok: false,
          error: res.error || t('tools.networkTestFailed')
        }
    } finally {
      testing[id] = false
    }
  }

  /** 五个站点并行测，各自出结果就各自刷新，不必等最慢的那个 */
  function testAll(): void {
    for (const site of SITES) void testOne(site.id)
  }
  function refreshAll(): void {
    void loadIp()
    testAll()
  }

  /** 延迟分档着色：绿色流畅、橙色可用但偏慢、红色很慢或不通 */
  function latencyLevel(result?: SiteTestResult): 'good' | 'fair' | 'poor' | 'fail' | '' {
    if (!result) return ''
    if (!result.ok) return 'fail'
    const ms = result.latencyMs ?? 0
    if (ms < 500) return 'good'
    if (ms < 1500) return 'fair'
    return 'poor'
  }
  function copyIp(): void {
    if (ip.value)
      copyText(
        ip.value.ip,
        t('common.copiedLabel', {
          label: 'IP'
        })
      )
    else message.warning(t('tools.networkNoIpYet'))
  }
  useInitialLoad(refreshAll)
  return (
    <Card variant="borderless" className="network-check-card tool-card">
      <div className="kal-tool-row">
        <div className="kal-tool-main">
          <div className="kal-tool-title">
            <WifiOutlined />
            <strong>{t('tools.networkTitle')}</strong>
          </div>
          <div className="kal-tool-desc">{t('tools.networkCardDesc')}</div>
          <div className="kal-tool-hint">{t('tools.networkHint')}</div>
        </div>
        <Button
          size="small"
          loading={ipLoading.value || anyTesting.value}
          icon={<ReloadOutlined />}
          onClick={() => refreshAll()}
        >
          {t('tools.networkRetestAll')}
        </Button>
      </div>
      <div className="ip-box">
        {ipLoading.value ? (
          <div>
            <div className="ip-main">
              <Skeleton.Button active size="small" shape="circle" className="sk-flag" />
              <Skeleton.Input active size="small" className="sk-ip" />
            </div>
            <div className="ip-meta sk-meta-row">
              <Skeleton.Input active size="small" className="sk-meta" />
            </div>
          </div>
        ) : ip.value ? (
          <div>
            <div className="ip-main">
              <span className="ip-flag">{flagOf(ip.value.countryCode)}</span>
              <span className="ip-addr mono">{ip.value.ip}</span>
              <Button type="link" size="small" icon={<CopyOutlined />} onClick={() => copyIp()} />
            </div>
            <div className="ip-meta">
              {location.value ? <span>{location.value}</span> : null}
              {ip.value.org ? <span>{ip.value.org}</span> : null}
              {ip.value.timezone ? <span>{ip.value.timezone}</span> : null}
              <span className="muted">
                {t('tools.networkIpSource', {
                  source: ip.value.source
                })}
              </span>
            </div>
          </div>
        ) : ipError.value ? (
          <div className="ip-error">{ipError.value}</div>
        ) : (
          <div className="muted ip-placeholder">{t('tools.networkNoIp')}</div>
        )}
      </div>
      <div className="site-grid">
        {SITES.map((site) => (
          <button
            key={site.id}
            type="button"
            disabled={testing[site.id]}
            title={
              results[site.id]?.error ||
              t('tools.networkRetestSite', {
                host: site.host
              })
            }
            className={clsx('site-tile', latencyLevel(results[site.id]))}
            onClick={() => {
              testOne(site.id)
            }}
          >
            <span dangerouslySetInnerHTML={{ __html: site.icon }} className="site-icon" />
            <span className="site-name">{site.name}</span>
            <span className="site-host muted">{site.host}</span>
            {testing[site.id] ? (
              <>
                <Skeleton.Input active size="small" className="sk-result" />
                <Skeleton.Input active size="small" className="sk-status" />
              </>
            ) : (
              <span className="site-result">
                {results[site.id]?.ok ? (
                  <>{results[site.id]?.latencyMs} ms </>
                ) : results[site.id] ? (
                  t('tools.networkUnreachable')
                ) : (
                  '-'
                )}
              </span>
            )}
            {results[site.id]?.status && !testing[site.id] ? (
              <span className="site-status muted"> HTTP {results[site.id]?.status}</span>
            ) : null}
          </button>
        ))}
      </div>
    </Card>
  )
})
