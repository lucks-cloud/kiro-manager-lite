import { InputNumber, Button } from 'antd'
import { type ReactNode } from 'react'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import { t } from '@/i18n'
import clsx from 'clsx'
import DateRangeFilter from '@/components/common/DateRangeFilter'
import { SUBSCRIPTION_META } from '@/utils/format'
import { UNFETCHED_MODEL_COUNT } from '@/utils/listFilter'
import type { SubscriptionType } from '@shared/types'

/** 两边筛选条件里面板会读写的那部分字段 */
interface ItemFilter<K extends string> {
  subscriptions: SubscriptionType[]
  statuses: K[]
  modelCounts: number[]
  usageMin?: number
  usageMax?: number
  creditMin?: number
  creditMax?: number
  remainingMin?: number
  remainingMax?: number
  daysRemainingMin?: number
  daysRemainingMax?: number
  createdFrom?: number
  createdTo?: number
}

/** chip 列表：选项来自元数据表，数量由调用方传入已经算好的统计，不为面板单独遍历一遍 */
export function buildChips<K extends string>(
  meta: Record<K, { text: string }>,
  counts: Record<K, number>
): { key: K; label: string; count: number }[] {
  return (Object.keys(meta) as K[]).map((key) => ({
    key,
    label: meta[key].text,
    count: counts[key] || 0
  }))
}

/** 多选 chip 的切换：有就去掉，没有就加上 */
export function toggle<T extends string | number>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

type Props<S extends string> = {
  filter: ItemFilter<S>

  /** 状态 chip 的选项与文案 */
  statusMeta: Record<
    S,
    {
      text: string
    }
  >

  /** 各档位命中数 */
  bySubscription: Record<SubscriptionType, number>
  byStatus: Record<S, number>
  byModelCount: ReadonlyMap<number, number>

  /** 底部的命中文案，如「命中 12 个账号」 */
  matchedText: string

  onReset: () => void
  extra?: ReactNode
}

function ItemFilterPanel<S extends string>(props: Props<S>) {
  const filter = useDerived(() => props.filter, [props.filter])
  const subscriptionChips = useDerived(
    () => buildChips<SubscriptionType>(SUBSCRIPTION_META, props.bySubscription),
    [props.bySubscription]
  )
  const statusChips = useDerived(
    () => buildChips<S>(props.statusMeta, props.byStatus),
    [props.statusMeta, props.byStatus]
  )
  const modelCountChips = useDerived(
    () => [...props.byModelCount].sort(([a], [b]) => a - b),
    [props.byModelCount]
  )

  /** 百分比在界面上按 0-100 展示，存储里是 0-1 */
  const usageMinPercent = {
    get value() {
      return filter.value.usageMin == null ? null : Math.round(filter.value.usageMin * 100)
    },
    set value(v) {
      {
        filter.value.usageMin = v == null ? undefined : Math.max(0, Math.min(100, v)) / 100
      }
    }
  }
  const usageMaxPercent = {
    get value() {
      return filter.value.usageMax == null ? null : Math.round(filter.value.usageMax * 100)
    },
    set value(v) {
      {
        filter.value.usageMax = v == null ? undefined : Math.max(0, Math.min(100, v)) / 100
      }
    }
  }
  /** 总积分（额度上限）范围，界面与存储同单位，空值收敛成 undefined */
  const creditMin = {
    get value() {
      return filter.value.creditMin ?? null
    },
    set value(v) {
      {
        filter.value.creditMin = v == null ? undefined : Math.max(0, v)
      }
    }
  }
  const creditMax = {
    get value() {
      return filter.value.creditMax ?? null
    },
    set value(v) {
      {
        filter.value.creditMax = v == null ? undefined : Math.max(0, v)
      }
    }
  }
  /** 剩余积分（总积分 − 已用积分）范围 */
  const remainingMin = {
    get value() {
      return filter.value.remainingMin ?? null
    },
    set value(v) {
      {
        filter.value.remainingMin = v == null ? undefined : Math.max(0, v)
      }
    }
  }
  const remainingMax = {
    get value() {
      return filter.value.remainingMax ?? null
    },
    set value(v) {
      {
        filter.value.remainingMax = v == null ? undefined : Math.max(0, v)
      }
    }
  }
  const daysRemainingMin = {
    get value() {
      return filter.value.daysRemainingMin ?? null
    },
    set value(v) {
      {
        filter.value.daysRemainingMin = v == null ? undefined : Math.max(0, v)
      }
    }
  }
  const daysRemainingMax = {
    get value() {
      return filter.value.daysRemainingMax ?? null
    },
    set value(v) {
      {
        filter.value.daysRemainingMax = v == null ? undefined : Math.max(0, v)
      }
    }
  }
  function toggleSubscription(value: SubscriptionType): void {
    filter.value.subscriptions = toggle(filter.value.subscriptions, value)
  }
  function toggleStatus(value: S): void {
    filter.value.statuses = toggle(filter.value.statuses, value)
  }

  /** 导入时间范围：控件给的是精确到秒的时间戳，这里只负责写回筛选条件 */
  function setCreated(from: number | undefined, to: number | undefined): void {
    filter.value.createdFrom = from
    filter.value.createdTo = to
  }
  return (
    <div className="filter-panel">
      <div className="filter-row">
        <span className="filter-label">{t('components.filterSubscription')}</span>
        <div className="chips">
          {subscriptionChips.value.map((item) => (
            <button
              key={item.key}
              className={clsx('chip', {
                on: filter.value.subscriptions.includes(item.key),
                empty: !item.count
              })}
              onClick={() => {
                toggleSubscription(item.key)
              }}
            >
              {item.label}
              <span className="chip-count">({item.count})</span>
            </button>
          ))}
        </div>
      </div>
      <div className="filter-row">
        <span className="filter-label">{t('common.status')}</span>
        <div className="chips">
          {statusChips.value.map((item) => (
            <button
              key={item.key}
              className={clsx('chip', {
                on: filter.value.statuses.includes(item.key),
                empty: !item.count
              })}
              onClick={() => {
                toggleStatus(item.key)
              }}
            >
              {item.label}
              <span className="chip-count">({item.count})</span>
            </button>
          ))}
        </div>
      </div>
      <div className="filter-row">
        <span className="filter-label">{t('components.modelCount')}</span>
        <div className="chips model-count-chips">
          {modelCountChips.value.map(([count, matches]) => {
            const selected = filter.value.modelCounts.includes(count)
            return (
              <button
                type="button"
                key={count}
                className={clsx('chip', { on: selected, empty: !matches })}
                aria-pressed={selected}
                onClick={() => {
                  filter.value.modelCounts = toggle(filter.value.modelCounts, count)
                }}
              >
                {count === UNFETCHED_MODEL_COUNT
                  ? t('components.modelCountUnfetched')
                  : t('components.modelListCount', { count })}
                <span className="chip-count">({matches})</span>
              </button>
            )
          })}
        </div>
      </div>
      {props.extra}
      <div className="filter-row">
        <span className="filter-label">{t('components.filterUsage')}</span>
        <div className="range">
          <InputNumber
            value={usageMinPercent.value}
            min={0}
            max={100}
            placeholder="min"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              usageMinPercent.value = event
            }}
          />
          <span className="muted">-</span>
          <InputNumber
            value={usageMaxPercent.value}
            min={0}
            max={100}
            placeholder="max"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              usageMaxPercent.value = event
            }}
          />
          <span className="muted">%</span>
        </div>
      </div>
      <div className="filter-row">
        <span title={t('components.filterCreditTip')} className="filter-label">
          {t('components.filterCredit')}
        </span>
        <div className="range">
          <InputNumber
            value={creditMin.value}
            min={0}
            placeholder="min"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              creditMin.value = event
            }}
          />
          <span className="muted">-</span>
          <InputNumber
            value={creditMax.value}
            min={0}
            placeholder="max"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              creditMax.value = event
            }}
          />
          <span className="muted">{t('components.credits')}</span>
        </div>
      </div>
      <div className="filter-row">
        <span title={t('components.filterRemainingTip')} className="filter-label">
          {t('components.filterRemaining')}
        </span>
        <div className="range">
          <InputNumber
            value={remainingMin.value}
            min={0}
            placeholder="min"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              remainingMin.value = event
            }}
          />
          <span className="muted">-</span>
          <InputNumber
            value={remainingMax.value}
            min={0}
            placeholder="max"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              remainingMax.value = event
            }}
          />
          <span className="muted">{t('components.credits')}</span>
        </div>
      </div>
      <div className="filter-row">
        <span className="filter-label">{t('components.filterResetDays')}</span>
        <div className="range">
          <InputNumber
            value={daysRemainingMin.value}
            min={0}
            placeholder="min"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              daysRemainingMin.value = event
            }}
          />
          <span className="muted">-</span>
          <InputNumber
            value={daysRemainingMax.value}
            min={0}
            placeholder="max"
            size="small"
            style={{ width: '88px' }}
            onChange={(event) => {
              daysRemainingMax.value = event
            }}
          />
          <span className="muted">{t('common.days')}</span>
        </div>
      </div>
      <div className="filter-row">
        <span className="filter-label">{t('components.filterCreatedAt')}</span>
        <div className="range grow">
          <DateRangeFilter from={filter.value.createdFrom} to={filter.value.createdTo} onChange={setCreated} />
        </div>
      </div>
      <div className="filter-footer">
        <span className="muted">{props.matchedText}</span>
        <Button
          type="link"
          size="small"
          onClick={() => {
            props.onReset()
          }}
        >
          {t('components.filterReset')}
        </Button>
      </div>
    </div>
  )
}
export default observer(ItemFilterPanel) as typeof ItemFilterPanel
