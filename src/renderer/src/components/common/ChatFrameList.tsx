import { Segmented, Tag } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import './ChatFrameList.css'
import { t } from '@/i18n'
import type { ChatRawAttempt } from '@shared/types'
interface Row {
  /** 在原始事件流里的序号（从 1 开始）；省略行没有 */
  index?: number
  type: string
  text: string
}

export type FrameView = 'brief' | 'all' | 'json'

type Props = {
  frames: ChatRawAttempt['frames'][number][]
  truncated: boolean
  value: FrameView
  onValueChange: (value: FrameView) => void
}

const KEEP_TEXT_FRAMES = 3

const TEXT_TYPE = 'assistantResponseEvent'

export default observer(function ChatFrameList(props: Props) {
  // 计数和精简视图共用同一份统计，切换显示方式无需重新统计。
  const counts = useDerived(() => {
    const map = new Map<string, number>()
    for (const { type } of props.frames) map.set(type, (map.get(type) ?? 0) + 1)
    return map
  }, [props.frames])
  const folded = useDerived(() => (counts.value.get(TEXT_TYPE) ?? 0) - KEEP_TEXT_FRAMES, [props.frames])
  const mode = useDerived(
    () => (props.value === 'brief' && folded.value <= 0 ? 'all' : props.value),
    [props.value, props.frames]
  )
  const options = useDerived(() => {
    const items: {
      label: string
      value: FrameView
    }[] = []
    if (folded.value > 0)
      items.push({
        label: t('components.testViewBrief'),
        value: 'brief'
      })
    items.push(
      {
        label: t('components.testViewAll'),
        value: 'all'
      },
      {
        label: 'JSON',
        value: 'json'
      }
    )
    return items
  }, [props.frames])
  const toLine = (payload: unknown): string => (typeof payload === 'string' ? payload : JSON.stringify(payload))

  // 展开时只保留当前视图。省略标记位于第一条被折叠的文本帧，其他类型仍按原顺序显示。
  const content = useDerived(() => {
    const frames = props.frames
    if (mode.value === 'json')
      return {
        json: JSON.stringify(frames, null, 2)
      }
    const rows: Row[] = []
    const keys = mode.value === 'brief' ? new Set<string>() : null
    let shown = 0
    let omitted: Row | undefined
    frames.forEach(({ type, payload }, i) => {
      if (keys && type === TEXT_TYPE) {
        if (payload && typeof payload === 'object') {
          for (const name of Object.keys(payload)) keys.add(name)
        }
        if (shown++ >= KEEP_TEXT_FRAMES) {
          if (!omitted) {
            omitted = {
              type: '…',
              text: ''
            }
            rows.push(omitted)
          }
          return
        }
      }
      rows.push({
        index: i + 1,
        type,
        text: toLine(payload)
      })
    })
    if (omitted && keys) {
      omitted.text = t('components.testOmittedFrames', {
        count: folded.value,
        type: TEXT_TYPE,
        fields: [...keys].join(t('components.listSeparator')) || t('common.none')
      })
    }
    return {
      rows
    }
  }, [props.frames, props.value])
  return (
    <>
      <div className="chat-frame-list raw-section frames-head">
        <span>
          {t(props.truncated ? 'components.testFramesTruncated' : 'components.testFrames', {
            count: props.frames.length
          })}
        </span>
        {props.frames.length ? (
          <Segmented
            value={mode.value}
            size="small"
            options={options.value}
            onChange={(v: FrameView) => props.onValueChange(v)}
          />
        ) : null}
      </div>
      {props.frames.length ? (
        <div className="chat-frame-list raw-counts">
          {Array.from(counts.value).map(([type, n]) => (
            <Tag key={type}>
              {type} × {n}
            </Tag>
          ))}
        </div>
      ) : null}
      {props.frames.length && content.value.json !== undefined ? (
        <pre className="chat-frame-list raw-pre mono">{content.value.json}</pre>
      ) : props.frames.length ? (
        <div className="chat-frame-list raw-frames mono">
          {content.value.rows?.map((row, r) => (
            <div
              key={r}
              className={clsx('raw-row', {
                omitted: row.index === undefined
              })}
            >
              <span className="raw-index">{row.index ?? ''}</span>
              <span className="raw-type">{row.type}</span>
              <span className="raw-text">{row.text}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="chat-frame-list muted raw-note">{t('components.testNoFrames')}</div>
      )}
      {props.truncated ? (
        <div className="chat-frame-list muted raw-note">{t('components.testTruncatedNote')}</div>
      ) : null}
    </>
  )
})
