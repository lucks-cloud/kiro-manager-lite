import { Progress } from 'antd'
import { observer } from 'mobx-react-lite'
import type { BonusUsage } from '@shared/types'
import { t } from '@/i18n'
import { formatCreditsPair, formatDate, usageColor, usagePercentText } from '@/utils/format'
import './DetailUsage.css'

export function UsageBar({ ratio }: { ratio: number }) {
  return (
    <div className="usage-bar">
      <Progress
        percent={Math.min(100, Math.max(0, ratio * 100))}
        strokeColor={usageColor(ratio)}
        showInfo={false}
        className="usage-progress"
      />
      <span className="usage-percent">{usagePercentText(ratio)}%</span>
    </div>
  )
}

interface BonusDetailsProps {
  bonus: BonusUsage
  precision: boolean
  expiresKey: 'accountForms.detailExpiresOn' | 'keysUi.detailBonusExpires'
}

export const BonusDetails = observer(function BonusDetails({ bonus, precision, expiresKey }: BonusDetailsProps) {
  const { current, limit, expiresAt, bonusType, description } = bonus
  return (
    <>
      <div>
        {formatCreditsPair(current, limit, precision)}{' '}
        {expiresAt && <span className="muted">{t(expiresKey, { date: formatDate(expiresAt) })}</span>}
      </div>
      {bonusType || description ? (
        <div className="muted" style={{ fontSize: '12px', marginTop: '2px' }}>
          {[bonusType, description].filter(Boolean).join(' • ')}
        </div>
      ) : null}
    </>
  )
})
