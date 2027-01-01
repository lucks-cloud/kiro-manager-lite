import { CheckCircleFilled, CloseCircleFilled, CopyOutlined, LoadingOutlined, ReloadOutlined, WifiOutlined } from '@ant-design/icons'
import { Button, Modal } from 'antd'
import { observer } from 'mobx-react-lite'
import { IP_SOURCES, type IpSource, type ProxyIpResult } from '@shared/types'
import { t } from '@/i18n'
import { useInitialLoad, useRequestVersion, useShallowState } from '@/state/hooks'
import { ipLocation } from '@/utils/ipLocation'
import { copyText } from '@/utils/ui'
import './ProxyTestModal.css'

function renderResult(result: ProxyIpResult | null | undefined) {
  if (!result) return <span className="muted">{t('common.loading')}</span>
  if ('error' in result) {
    let reason = result.error === 'timeout' ? t('settings.proxyTimeout') : t('tools.networkIpFailed')
    if (result.error === 'http') {
      if (result.status === 429) reason = t('settings.proxyIpRateLimited')
      if (result.status === 403) reason = t('settings.proxyIpForbidden')
    }
    return <span className="ip-error">{reason}{result.error === 'http' && ` (HTTP ${result.status})`}</span>
  }
  const { flag, text } = ipLocation(result)
  return (
    <>
      <div className="ip-address">
        <strong className="mono">{result.ip}</strong>
        <Button
          size="small"
          type="text"
          aria-label={t('common.copy') + ' IP'}
          icon={<CopyOutlined />}
          onClick={() => copyText(result.ip, t('common.copiedLabel', { label: 'IP' }))}
        />
      </div>
      <span className="ip-location">
        {flag && <span aria-hidden>{flag}</span>}
        {text || t('common.unknown')}
      </span>
    </>
  )
}

export default observer(function ProxyTestModal({ onClose }: { onClose: () => void }) {
  const results = useShallowState<Partial<Record<IpSource, ProxyIpResult | null>>>({})
  const version = useRequestVersion()

  async function test(source: IpSource): Promise<void> {
    if (results[source] === null) return
    const request = version.current
    results[source] = null
    let result: ProxyIpResult = { error: 'failed' }
    try {
      const res = await window.api.testProxyIp(source)
      if (res.success && res.data) result = res.data
    } catch {
      // 仅显示通用错误，避免暴露代理认证信息。
    }
    if (request === version.current) results[source] = result
  }

  function testAll(): void {
    for (const source of IP_SOURCES) void test(source)
  }
  useInitialLoad(testAll)

  return (
    <Modal
      open
      centered
      width={560}
      className="proxy-test-modal"
      title={<><WifiOutlined /> {t('settings.proxyTestTitle')}</>}
      onCancel={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t('common.close')}</Button>
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            loading={IP_SOURCES.some((source) => !results[source])}
            onClick={testAll}
          >
            {t('tools.networkRetestAll')}
          </Button>
        </>
      }
    >
      <div className="muted">{t('settings.proxyTestHint')}</div>
      <div className="ip-sources">
        {IP_SOURCES.map((source) => {
          const result = results[source]
          const retry = t('tools.networkRetestSite', { host: source })
          return (
            <section key={source} aria-label={source} aria-busy={!result}>
              <div className="ip-source">
                {!result ? <LoadingOutlined /> : 'error' in result
                  ? <CloseCircleFilled className="ip-error" />
                  : <CheckCircleFilled className="ip-success" />}
                <strong>{source}</strong>
                {result && !('error' in result) && result.timezone && <span className="ip-zone">{result.timezone}</span>}
                <Button
                  size="small"
                  type="text"
                  icon={<ReloadOutlined />}
                  aria-label={retry}
                  title={retry}
                  disabled={!result}
                  onClick={() => void test(source)}
                />
              </div>
              <div className="ip-result" aria-live="polite">{renderResult(result)}</div>
            </section>
          )
        })}
      </div>
    </Modal>
  )
})
