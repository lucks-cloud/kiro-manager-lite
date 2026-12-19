import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './ChatAttemptList.css'
/**
 * 测活失败时逐次列出向官方发出的请求与各自的结果，点任意一行打开该次的完整返回
 * （请求地址、响应头、响应体）。账号测活会换 profileArn、换端点多试几次，
 * 只给最后一次的错误看不出前几次是怎么失败的。
 */
import ChatAttemptHeader from './ChatAttemptHeader'
import type { ChatRawAttempt } from '@shared/types'

type Props = {
  attempts: ChatRawAttempt[]

  onSelect: (index: number) => void
}

export default observer(function ChatAttemptList(props: Props) {
  return (
    <div className="attempts">
      {props.attempts.map((attempt, i) => (
        <button
          key={i}
          type="button"
          title={t('components.attemptViewTip', {
            n: i + 1
          })}
          className={clsx('attempt', {
            ok: attempt.outcome !== 'error'
          })}
          onClick={() => {
            props.onSelect(i)
          }}
        >
          <ChatAttemptHeader attempt={attempt} index={i} list />
          {attempt.error ? <div className="attempt-error">{attempt.error}</div> : null}
        </button>
      ))}
    </div>
  )
})
