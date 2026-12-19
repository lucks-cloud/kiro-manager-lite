import { Tag } from 'antd'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import type { BatchStats } from '@/utils/batchRows'
import './BatchDialog.css'

interface Props {
  stat: Readonly<BatchStats>
  total: string
  pending: string
  success?: string
  progress?: string
}

export default observer(function BatchSummary({ stat, total, pending, success, progress }: Props) {
  return (
    <div className="summary">
      <span className="count-text">{total}</span>
      {stat.ok > 0 && (
        <Tag color="green" variant="filled">
          {success ?? t('components.batchOk', { count: stat.ok })}
        </Tag>
      )}
      {stat.fail > 0 && (
        <Tag color="red" variant="filled">
          {t('components.batchFail', { count: stat.fail })}
        </Tag>
      )}
      {stat.pending > 0 && <Tag variant="filled">{pending}</Tag>}
      <span className="spacer" />
      {progress && <span className="count-text">{progress}</span>}
    </div>
  )
})
