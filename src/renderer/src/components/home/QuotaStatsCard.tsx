import { Empty, Alert } from 'antd'
import { type ComponentType as Component } from 'react'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import './QuotaStatsCard.css'
/** 首页额度统计卡：账号与 API Key 各用一张，左右排列 */
import type { QuotaStats } from '@shared/overview'
import { BarChartOutlined, LineChartOutlined, RiseOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { formatCreditsGrouped } from '@/utils/format'
import HomeCard from './HomeCard'
import QuotaBar from './QuotaBar'

type Props = {
  title: string
  icon: Component

  /** 标题图标的颜色 */
  color: string

  /** 「个有效账号」「个有效 API Key」里的名词 */
  noun: string
  stats: QuotaStats
  precision: boolean
}

export default observer(function QuotaStatsCard(props: Props) {
  const simpleImage = Empty.PRESENTED_IMAGE_SIMPLE
  /** 可用额度见底时标红 */
  const noQuotaLeft = useDerived(() => props.stats.validCount > 0 && props.stats.available <= 0, [props.stats])

  /** 使用率文案：开启两位小数时保留 2 位，否则 1 位 */
  const percentText = useDerived(
    () => props.stats.percentUsed.toFixed(props.precision ? 2 : 1),
    [props.stats, props.precision]
  )
  const barColor = useDerived(() => {
    const p = props.stats.percentUsed
    if (p > 100) return '#f5222d'
    if (p >= 80) return '#fa8c16'
    if (p >= 50) return '#fadb14'
    return '#52c41a'
  }, [props.stats])
  return (
    <HomeCard
      title={
        <span className="card-title">
          <span
            className="icon-box sm"
            style={{
              background: `${props.color}1f`,
              color: props.color
            }}
          >
            <props.icon />
          </span>{' '}
          {props.title}{' '}
          <span className="muted title-hint">
            {t('app.quotaBasedOn', {
              count: props.stats.validCount,
              noun: props.noun
            })}
          </span>
        </span>
      }
      className="section-card quota-card"
    >
      {props.stats.validCount ? (
        <>
          <div className="tile-grid">
            <div className="tile">
              <div className="tile-head muted">
                <RiseOutlined style={{ color: '#1677ff' }} /> {t('app.quotaTotal')}
              </div>
              <div className="tile-value">{formatCreditsGrouped(props.stats.totalLimit)}</div>
            </div>
            <div className="tile">
              <div className="tile-head muted">
                <LineChartOutlined style={{ color: '#fa8c16' }} /> {t('app.quotaUsed')}
              </div>
              <div className="tile-value">{formatCreditsGrouped(props.stats.totalUsed, props.precision)}</div>
            </div>
            <div className="tile">
              <div className="tile-head muted">
                <ThunderboltOutlined style={{ color: '#52c41a' }} /> {t('app.quotaAvailable')}
              </div>
              <div
                className="tile-value"
                style={{
                  color: noQuotaLeft.value ? '#ff4d4f' : '#52c41a'
                }}
              >
                {formatCreditsGrouped(props.stats.available, props.precision)}
              </div>
            </div>
            <div className="tile">
              <div className="tile-head muted">
                <BarChartOutlined style={{ color: '#722ed1' }} /> {t('app.quotaUsageRate')}
              </div>
              <div className="tile-value">{percentText.value}%</div>
            </div>
          </div>
          <div className="progress-head">
            <span className="muted">{t('app.quotaProgress')}</span>
            <span className="progress-meta">
              <span className="muted">
                {formatCreditsGrouped(props.stats.totalUsed, props.precision)} /{' '}
                {formatCreditsGrouped(props.stats.totalLimit)}
              </span>
              <span
                className="percent-pill"
                style={{
                  background: `${barColor.value}26`,
                  color: barColor.value
                }}
              >
                {percentText.value}%
              </span>
            </span>
          </div>
          <QuotaBar
            percent={props.stats.percentUsed}
            color={barColor.value}
            aria-label={t('app.quotaProgress')}
            aria-valuetext={percentText.value + '%'}
          />
          {props.stats.overQuotaCount ? (
            <Alert
              type="warning"
              showIcon
              title={t('app.quotaOverWarning', {
                count: props.stats.overQuotaCount,
                noun: props.noun,
                excess: formatCreditsGrouped(props.stats.excess, props.precision)
              })}
              style={{ marginTop: '8px' }}
            />
          ) : null}
        </>
      ) : (
        <Empty
          image={simpleImage}
          description={t('app.quotaEmpty', {
            noun: props.noun
          })}
          className="quota-empty"
        />
      )}
    </HomeCard>
  )
})
