import { derive } from '@/state/cell'
import { useMemo, type ChangeEvent, type PointerEventHandler } from 'react'
import { Card, Tag } from 'antd'
import { useDerived } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import {
  CardIconView,
  ApiOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  GlobalOutlined,
  SwapOutlined,
  SyncOutlined,
  ThunderboltOutlined
} from '@/components/common/cardIcons'
import clsx from 'clsx'
import './KeyCard.css'
import { LoadingOutlined } from '@ant-design/icons'
import { usageBarStyle } from '@/components/common/usageBar'
import CardError from '@/components/common/CardError'
import CardTipButton from '@/components/common/CardTipButton'
import { getKeysStore } from '@/stores/keys'
import { getCardDisplay } from '@/utils/cardDisplay'
import CardGroupTags from '@/components/common/CardGroupTags'
import CardModelCountTag from '@/components/common/CardModelCountTag'
import { displayEmail, displayKey, displayNote } from '@/utils/display'
import {
  KEY_STATUS_META,
  formatCreditsPair,
  formatDate,
  formatDateTime,
  subscriptionMeta,
  usageColor,
  usagePercentText
} from '@/utils/format'
import { keyDaysRemaining, keyIssue, keyTier, keyUsageRatio } from '@/utils/keyEntry'
import { t } from '@/i18n'
import { regionLabel } from '@shared/regions'
import type { AccountDisplayMode, KeyEntry, KeyGatewayUsageStats } from '@shared/types'
// 事件

type EntryEvent = 'detail' | 'usage' | 'region' | 'select' | 'sync' | 'test' | 'copy' | 'cli' | 'edit' | 'remove'

// All cards use the same translated labels until the locale changes.
const actions = derive(() =>
  (
    [
      ['sync', 'keysUi.cardSyncTip', SyncOutlined],
      ['test', 'keysUi.cardTestTip', ThunderboltOutlined],
      ['copy', 'keysUi.cardCopyTip', CopyOutlined],
      ['cli', 'keysUi.cardCliTip', ApiOutlined],
      ['edit', 'keysUi.editNote', EditOutlined],
      ['remove', 'common.delete', DeleteOutlined]
    ] as const
  ).map(([event, label, icon]) => [event, t(label), icon] as const)
)

const statLabels = derive(() => ({
  requests: t('keysUi.requests'),
  successRate: t('keysUi.successRate'),
  successTip: t('keysUi.cardSuccessRateTip'),
  rpmTip: t('keysUi.cardRpmTip'),
  credits: t('keysUi.credits')
}))

const emptyStats = derive(() => {
  const none = t('keysUi.cardNoGatewayRequests')
  return {
    hasRequests: false,
    requests: '-',
    rpm: '-',
    successRate: '-',
    successColor: 'inherit',
    credit: '-',
    requestTip: none,
    creditTip: none
  }
})

type Props = {
  entry: KeyEntry

  /** 该 Key 的网关统计（原样传入，没有就是 undefined） */
  stats?: KeyGatewayUsageStats

  /** 是否为当前使用的 Key */
  active: boolean
  selected: boolean

  /** 右键菜单正作用于这张卡片 */
  contextActive: boolean
  mode: AccountDisplayMode

  /** 「切换到该 Key」进行中 */
  selecting: boolean

  /** 「刷新用量与积分」进行中 */
  syncing: boolean

  onToggleSelect: (id: string, checked: boolean) => void
  onDetailPress: PointerEventHandler
  onDetail: (entry: KeyEntry) => void
  onUsage: (entry: KeyEntry) => void
  onRegion: (entry: KeyEntry) => void
  onHistory: (entry: KeyEntry, metric: 'requests' | 'credits') => void
  onSelect: (entry: KeyEntry) => void
  onSync: (entry: KeyEntry) => void
  onTest: (entry: KeyEntry) => void
  onModels: (entry: KeyEntry) => void
  onCopy: (entry: KeyEntry) => void
  onCli: (entry: KeyEntry) => void
  onEdit: (entry: KeyEntry) => void
  onRemove: (entry: KeyEntry) => void
  onContextMenu: (event: MouseEvent, entry: KeyEntry) => void
}

const BAR_COUNT = 40

export default observer(function KeyCard(props: Props) {
  const store = getKeysStore()
  const { keyMask: mask, precision } = getCardDisplay()

  // 同一档位的下一张卡片不必再次规范化标题。未知档位文案仍跟随界面语言。
  const subscription = props.entry.subscription
  const tierColor = useMemo(() => subscriptionMeta(keyTier({ subscription })).color, [subscription])
  const fields = mask.value
  const precise = precision.value
  const identity = useMemo(() => {
    const entry = props.entry
    return {
      key: displayKey(entry.key, fields.apiKey),
      email: entry.email ? displayEmail(entry.email, fields.email) : '-',
      note: displayNote(entry.note, fields.note) || '-'
    }
  }, [props.entry, fields])
  const badges = useMemo(() => {
    const entry = props.entry
    const issue = keyIssue(entry)
    return {
      issue,
      status: KEY_STATUS_META[issue ? 'error' : entry.lastCheckedAt ? 'normal' : 'unchecked']
    }
  }, [props.entry])

  // Key 用量条直接按原始比例决定亮起的根数，避免先取整到百分比的误差。
  const meter = useMemo(() => {
    const entry = props.entry
    const ratio = keyUsageRatio(entry)
    return {
      percent: Math.round(ratio * 100),
      text: usagePercentText(ratio),
      color: usageColor(ratio),
      filled: Math.round(ratio * BAR_COUNT),
      credits: formatCreditsPair(entry.usedCredits ?? 0, entry.totalCredits ?? 0, precise)
    }
  }, [precise, props.entry])

  // 只有完整卡片展示更新时间，紧凑和列表不需要格式化时间。
  const updated = useDerived(() => {
    const at = props.entry.lastCheckedAt
    const text = at ? formatDateTime(at) : t('keysUi.cardNotSynced')
    return {
      text,
      title: at
        ? t('keysUi.cardUpdatedAt', {
            time: text
          })
        : undefined
    }
  }, [props.entry])

  // 网关调用统计

  /** 大数字压成 12.3k / 1.2M，避免撑破卡片上的窄格子 */
  function compactNumber(n: number): string {
    if (!n) return '0'
    if (n < 1000) return String(n)
    if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`
    return `${(n / 1_000_000).toFixed(1)}M`
  }
  const statView = useDerived(() => {
    const s = props.stats
    if (!s || !(s.requests > 0)) return emptyStats.value
    const rate = s.succeeded / s.requests
    const unit = s.meteredUnit ? ` ${s.meteredUnit}` : ''
    return {
      hasRequests: true,
      requests: String(s.requests),
      rpm: String(s.rpm),
      successRate: (rate * 100).toFixed(2),
      successColor: rate >= 0.95 ? '#52c41a' : rate >= 0.8 ? '#faad14' : '#ff4d4f',
      /*
       * 积分消耗：取响应流里 MeteringEvent 的累计值，这是 Kiro 的计费口径。
       * 上游给的是长浮点，固定两位小数即可；上万后压成 k。
       * 请求跑过但没有计费事件时显示 0，与"从没跑过"的 - 区分。
       */
      credit: s.metered >= 10000 ? compactNumber(s.metered) : s.metered.toFixed(2),
      requestTip:
        t('keysUi.cardRequestTip', {
          requests: s.requests,
          succeeded: s.succeeded,
          failed: s.failed
        }) +
        (s.auxRequests
          ? `\n${t('keysUi.cardAuxRequestTip', {
              aux: s.auxRequests,
              auxFailed: s.auxFailed
            })}`
          : ''),
      creditTip: t('keysUi.cardCreditTip', {
        amount: s.metered.toFixed(4),
        unit
      })
    }
  }, [props.stats])

  function fire(event: EntryEvent): void {
    const actions = {
      detail: props.onDetail,
      usage: props.onUsage,
      region: props.onRegion,
      select: props.onSelect,
      sync: props.onSync,
      test: props.onTest,
      copy: props.onCopy,
      cli: props.onCli,
      edit: props.onEdit,
      remove: props.onRemove
    }
    actions[event](props.entry)
  }
  function openHistory(metric: 'requests' | 'credits'): void {
    props.onHistory(props.entry, metric)
  }

  /** 整卡点击 = 勾选 / 取消勾选；有自己语义的区域各自 stop */
  function onCardClick(): void {
    props.onToggleSelect(props.entry.id, !props.selected)
  }
  function onCheckChange(e: ChangeEvent<HTMLInputElement>): void {
    props.onToggleSelect(props.entry.id, (e.target as HTMLInputElement).checked)
  }
  function onContextMenu(e: React.MouseEvent): void {
    props.onContextMenu(e.nativeEvent, props.entry)
  }
  return (
    <Card
      className={clsx('key-card', [
        `mode-${props.mode}`,
        {
          active: props.active,
          selected: props.selected,
          'context-active': props.contextActive
        }
      ])}
      onClick={() => onCardClick()}
      onContextMenu={onContextMenu}
    >
      <div className="key-head">
        <label
          className="card-selection"
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          <input
            type="checkbox"
            checked={props.selected}
            aria-label={t('common.select') + ' ' + identity.key}
            onChange={onCheckChange}
          />
        </label>
        <div
          className="key-identity"
          onPointerDown={props.onDetailPress}
          onClick={(event) => {
            event.stopPropagation()
            fire('detail')
          }}
        >
          <span title={fields.apiKey ? undefined : props.entry.key} className="key-value mono">
            {identity.key}
          </span>
          <span
            title={props.entry.email && !fields.email ? props.entry.email : undefined}
            className="key-email muted"
          >
            {t('keysUi.cardEmail', {
              email: identity.email
            })}
          </span>
          <span title={props.entry.note && !fields.note ? props.entry.note : undefined} className="key-note muted">
            {t('keysUi.cardNote', {
              note: identity.note
            })}
          </span>
        </div>
      </div>
      <div className="tag-row">
        <Tag color={badges.status.color} className="status-tag">
          {badges.status.text}
        </Tag>
        <Tag color={tierColor} variant="filled">
          {subscription || t('keysUi.cardTierUnknown')}
        </Tag>
        <CardModelCountTag item={props.entry} onOpen={props.onModels} />
        <CardGroupTags source={store} item={props.entry} hidden={fields.group} hint="keysUi.cardGroupTitle" />
        <CardTipButton
          itemId={props.entry.id}
          title={t('keysUi.cardRegionTip', {
            region: regionLabel(props.entry.region)
          })}
          className="region-chip mono"
          onClick={(event) => {
            event.stopPropagation()
            fire('region')
          }}
        >
          <CardIconView icon={GlobalOutlined} /> {props.entry.region}
        </CardTipButton>
      </div>
      <div
        title={t('keysUi.cardUsageTip')}
        className="usage-block"
        onClick={(event) => {
          event.stopPropagation()
          fire('usage')
        }}
      >
        <div className="usage-head">
          {props.mode === 'card' ? (
            <span className="usage-title">
              <span className="muted">{t('keysUi.cardUsage')}</span>
              <span title={updated.value.title} className="usage-updated muted">
                {updated.value.text}
              </span>
            </span>
          ) : null}
          <strong
            className="usage-percent"
            style={{
              color: meter.color
            }}
          >
            {meter.text}
            <small>%</small>
          </strong>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={meter.percent}
          className="usage-bars segmented-usage"
          style={usageBarStyle(meter.color, BAR_COUNT, meter.filled)}
        />
        <div className="usage-foot">
          <span className="usage-number">{meter.credits}</span>
          {props.entry.nextResetAt ? (
            <span
              title={t('keysUi.cardResetRemaining', {
                days: keyDaysRemaining(props.entry)
              })}
              className="muted"
            >
              <CardIconView icon={CalendarOutlined} />{' '}
              {t('keysUi.cardResetOn', {
                date: formatDate(props.entry.nextResetAt)
              })}
            </span>
          ) : (
            <span className="muted">{t('keysUi.cardUsedTotal')}</span>
          )}
        </div>
      </div>
      {props.mode === 'card' ? (
        <div className="stat-grid">
          <div
            title={statView.value.requestTip}
            className="stat-cell clickable"
            onClick={(event) => {
              event.stopPropagation()
              openHistory('requests')
            }}
          >
            <span className="stat-label">{statLabels.value.requests}</span>
            <strong className="stat-value">{statView.value.requests}</strong>
          </div>
          <div
            title={statLabels.value.successTip}
            className="stat-cell clickable"
            onClick={(event) => {
              event.stopPropagation()
              openHistory('requests')
            }}
          >
            <span className="stat-label">{statLabels.value.successRate}</span>
            <strong
              className="stat-value"
              style={{
                color: statView.value.successColor
              }}
            >
              {statView.value.successRate}
              {statView.value.hasRequests ? <small>%</small> : null}
            </strong>
          </div>
          <div
            title={statLabels.value.rpmTip}
            className="stat-cell clickable"
            onClick={(event) => {
              event.stopPropagation()
              openHistory('requests')
            }}
          >
            <span className="stat-label">RPM</span>
            <strong className="stat-value">{statView.value.rpm}</strong>
          </div>
          <div
            title={statView.value.creditTip}
            className="stat-cell clickable"
            onClick={(event) => {
              event.stopPropagation()
              openHistory('credits')
            }}
          >
            <span className="stat-label">{statLabels.value.credits}</span>
            <strong className="stat-value">{statView.value.credit}</strong>
          </div>
        </div>
      ) : null}
      {badges.issue ? <CardError key={props.entry.id} text={badges.issue} /> : null}
      <div className="key-actions">
        <div className="key-switch-action">
          {props.active ? (
            <span className="current-key-label">
              <CardIconView icon={CheckCircleFilled} /> {t('keysUi.currentInUse')}
            </span>
          ) : (
            <button
              type="button"
              disabled={props.selecting}
              className="switch-key-btn"
              onClick={(event) => {
                event.stopPropagation()
                fire('select')
              }}
            >
              {props.selecting ? <LoadingOutlined /> : <CardIconView icon={SwapOutlined} />}{' '}
              {t('keysUi.switchToKey')}
            </button>
          )}
        </div>
        <div
          className="action-row"
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          {actions.value.map(([event, label, icon]) => (
            <CardTipButton
              key={event}
              itemId={props.entry.id}
              aria-label={label}
              title={label}
              disabled={event === 'sync' && props.syncing}
              className={clsx('action-btn card-action-icon', {
                danger: event === 'remove'
              })}
              onClick={(e) => {
                e.stopPropagation()
                fire(event)
              }}
            >
              {event === 'sync' && props.syncing ? <LoadingOutlined /> : <CardIconView icon={icon} />}
            </CardTipButton>
          ))}
        </div>
      </div>
    </Card>
  )
})
