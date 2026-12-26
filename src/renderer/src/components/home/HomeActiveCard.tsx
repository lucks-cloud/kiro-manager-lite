import { Empty, Tag, Button } from 'antd'
import { useCallback } from 'react'
import { useCell, useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import './HomeActiveCard.css'
import { ClockCircleOutlined } from '@ant-design/icons'
import CardModelCountTag from '@/components/common/CardModelCountTag'
import { usageColor } from '@/utils/format'

export interface HomeCardTag {
  text: string
  color: string
  title?: string
}

export interface HomeCardData {
  id: string
  modelCount?: number
  /** 第一行：邮箱或 Key */
  primary: string
  /** 第二行：昵称或邮箱，没有就不显示 */
  secondary?: string
  /** 第三行：备注（已按打码设置处理），空串显示 - */
  note: string
  /** 右上角：使用中、状态 */
  headTags: HomeCardTag[]
  /** 订阅、登录方式或区域排在模型数量前，分组排在其后。 */
  tags: HomeCardTag[]
  groupTags: HomeCardTag[]
  /** 0..1 */
  ratio: number
  /** 已用 / 总额 */
  usageText: string
  /** 用量更新时间 */
  updatedText: string
  updatedTitle?: string
  /** 底部左侧，如 Token 25 分钟 */
  footText: string
  footWarn?: boolean
  /** 底部右侧，如订阅剩余天数 */
  footExtra?: string
  /** IDE、CLI、Crew 和网关分别用绿、蓝、青、紫色边框。 */
  borderColor: string
  /** 报错原因，有就显示一条红色提示 */
  error?: string
}

export type HomeCardPanel = 'detail' | 'models'

type Props = {
  /** 账号或网关来源。 */
  title: string
  data: HomeCardData | null
  empty: string
  emptyAction?: string

  onOpen: (panel: HomeCardPanel) => void
  onEmpty: () => void
}

function renderTag(tag: HomeCardTag, index: number) {
  return (
    <Tag key={index} color={tag.color} variant="filled" title={tag.title}>
      {tag.text}
    </Tag>
  )
}

/*
 * 用量条格子数随实际宽度变化：固定根数时，大窗口每格被拉得很宽，小窗口又细成一条线。
 * 按「每格约 6px + 2px 间距」换算根数，夹在 16 ~ 80 之间；
 * 只在宽度真的变到要增减格子时才更新，拖动窗口时不会每帧重渲染。
 */
const BAR_WIDTH = 6

const BAR_GAP = 2

const MIN_BARS = 16

const MAX_BARS = 80

export default observer(function HomeActiveCard(props: Props) {
  const simpleImage = Empty.PRESENTED_IMAGE_SIMPLE

  const barCount = useCell(40)
  // 仅在用量条实际挂载时观察尺寸，卸载时释放监听。
  const observeBars = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return
      function measure(width: number) {
        barCount.value = Math.min(
          MAX_BARS,
          Math.max(MIN_BARS, Math.floor((width + BAR_GAP) / (BAR_WIDTH + BAR_GAP)))
        )
      }
      measure(el.clientWidth)
      const resize = new ResizeObserver(([entry]) => {
        if (entry) measure(entry.contentRect.width)
      })
      resize.observe(el)
      return () => resize.disconnect()
    },
    [barCount]
  )
  const ratio = useDerived(() => Math.min(1, Math.max(0, props.data?.ratio ?? 0)), [props.data])
  /** 与账号卡片同一口径：0 和 100 取整，其间保留两位小数 */
  const percentText = useDerived(() => {
    const v = ratio.value * 100
    if (v <= 0) return '0'
    if (v >= 100) return '100'
    return v.toFixed(2)
  }, [props.data])
  const filledBars = useDerived(() => Math.round(ratio.value * barCount.value), [props.data])
  const barColor = useDerived(() => usageColor(ratio.value), [props.data])
  function onKey(e: React.KeyboardEvent): void {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      props.onOpen('detail')
    }
  }
  return props.data ? (
    <div
      role="button"
      tabIndex={0}
      title={t('app.homeCardViewDetail', {
        name: props.title
      })}
      className="home-card"
      style={{
        borderColor: props.data.borderColor
      }}
      onClick={() => props.onOpen('detail')}
      onKeyDown={onKey}
    >
      <div className="card-source">
        <span className="source-title">{props.title}</span>
        {props.data.headTags.map((tag) => (
          <Tag key={tag.text} color={tag.color} className="head-tag">{tag.text}</Tag>
        ))}
      </div>
      <div className="card-head">
        <div className="identity">
          <span className="primary">{props.data.primary}</span>
          {props.data.secondary ? <span className="secondary">{props.data.secondary}</span> : null}
          <span className="note">
            {t('app.homeCardNote', {
              note: props.data.note || '-'
            })}
          </span>
        </div>
      </div>
      <div className="tag-row">
        {props.data.tags.map(renderTag)}
        <CardModelCountTag item={props.data} onOpen={() => props.onOpen('models')} />
        {props.data.groupTags.map(renderTag)}
      </div>
      <div title={props.data.updatedTitle} className="usage-block">
        <div
          ref={observeBars}
          className="usage-bars"
          style={{
            '--bar-on': barColor.value
          }}
        >
          {Array.from({ length: barCount.value }, (_, i) => i + 1).map((i) => (
            <span
              key={i}
              className={clsx('bar', {
                on: i <= filledBars.value
              })}
            />
          ))}
        </div>
        <strong
          className="usage-percent"
          style={{
            color: barColor.value
          }}
        >
          {percentText.value}
          <small>%</small>
        </strong>
        <div className="usage-foot">
          <span className="usage-number">{props.data.usageText}</span>
          <span className="muted">
            <ClockCircleOutlined /> {props.data.updatedText}
          </span>
        </div>
      </div>
      {props.data.error ? (
        <div title={props.data.error} className="error-line">
          {props.data.error}
        </div>
      ) : null}
      <div className="card-foot">
        <span className={props.data.footWarn ? 'warn' : 'muted'}>
          <ClockCircleOutlined /> {props.data.footText}
        </span>
        {props.data.footExtra ? <span className="muted">{props.data.footExtra}</span> : null}
      </div>
    </div>
  ) : (
    <div className="home-card is-empty">
      <div className="empty-title muted">{props.title}</div>
      <Empty image={simpleImage} description={props.empty} className="card-empty">
        {props.emptyAction ? (
          <Button
            size="small"
            type="primary"
            onClick={() => {
              props.onEmpty()
            }}
          >
            {props.emptyAction}
          </Button>
        ) : null}
      </Empty>
    </div>
  )
})
