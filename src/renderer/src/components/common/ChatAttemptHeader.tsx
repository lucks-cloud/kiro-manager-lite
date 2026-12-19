import { Tag, Tooltip } from 'antd'
import { observer } from 'mobx-react-lite'
import './ChatAttemptHeader.css'
import { endpointName } from '@/utils/display'
import { RightOutlined } from '@ant-design/icons'
import { t } from '@/i18n'
import type { ChatRawAttempt } from '@shared/types'

/** profileArn 只显示末段 */
function arnLabel(arn: string | null | undefined): string {
  if (arn === undefined) return ''
  if (arn === null) return t('components.attemptNoProfileArn')
  return `profile/${arn.split('/').pop() ?? arn}`
}

const OUTCOME = {
  success: { color: 'success', label: 'common.success' },
  error: { color: 'error', label: 'common.failed' },
  cancelled: { color: 'default', label: 'components.attemptCancelled' }
} as const

type Props = {
  attempt: ChatRawAttempt
  index: number
  list?: boolean
}

export default observer(function ChatAttemptHeader(props: Props) {
  return (
    <div className="attempt-head">
      <span className="attempt-no">
        {t('components.attemptNo', {
          n: props.index + 1
        })}
      </span>
      <Tag color={OUTCOME[props.attempt.outcome].color}>{t(OUTCOME[props.attempt.outcome].label)}</Tag>
      <span>{endpointName(props.attempt.url)}</span>
      {props.list ? (
        props.attempt.profileArn !== undefined ? (
          <span className="mono muted">{arnLabel(props.attempt.profileArn)}</span>
        ) : null
      ) : props.attempt.profileArn ? (
        <Tooltip title={props.attempt.profileArn}>
          <span className="mono muted">{arnLabel(props.attempt.profileArn)}</span>
        </Tooltip>
      ) : props.attempt.profileArn === null ? (
        <span className="muted">{arnLabel(null)}</span>
      ) : null}
      <span className="mono muted">
        {props.attempt.status ? `HTTP ${props.attempt.status}` : t('components.attemptNoResponse')}
      </span>
      <span className="mono muted">{props.attempt.durationMs}ms</span>
      {props.list ? <RightOutlined className="attempt-arrow" /> : null}
    </div>
  )
})
