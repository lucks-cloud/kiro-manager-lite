import {
  type TableColumnsType,
  message,
  Card,
  Radio,
  Select,
  DatePicker,
  TimePicker,
  Dropdown,
  Button,
  Table,
  Modal
} from 'antd'
import NumberField from '@/components/common/NumberField'
import { Fragment } from 'react'
import { useCell, useDerived, useChange } from '@/state/hooks'
import { observer } from 'mobx-react-lite'
import clsx from 'clsx'
import I18nT from '@/i18n/I18nT'
import './KiroCreditsCard.css'
/**
 * 套餐积分计算器：从 Free 升级到各付费套餐，本月要付多少美元、能拿到多少积分。
 * 按 UTC 自然月剩余秒数折算，规则与套餐数据见 utils/kiroCredits。
 *
 * 两种查看方式：
 *  - 实时：按本机时钟每秒刷新（换算到 UTC 计算）
 *  - 指定时间：选年月日、时分秒，按所选时刻计算。所选时间按「本机时区」或「UTC」解读，切换时区时保持同一时刻
 *
 * 金额默认按官方的美元显示；币种下拉可切到人民币，切换时弹窗填汇率（默认 6.949），表格金额按汇率换算。
 * 选过的币种与汇率记在 localStorage，下次打开沿用。
 *
 * 纯本地计算，不发任何网络请求；每秒的定时器只在打开这个工具时运行，离开即停。
 */
import { visibleInterval } from '@/utils/visibleInterval'
import dayjs, { type Dayjs } from 'dayjs'
import {
  AccountBookOutlined,
  CalculatorOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DownOutlined,
  InfoCircleOutlined,
  TransactionOutlined
} from '@ant-design/icons'
import {
  FIRST_UPGRADE_DISCOUNT,
  RULES_EFFECTIVE,
  TRIAL_CREDITS,
  TRIAL_VALID_MONTHS,
  calcKiroCredits,
  credit,
  leftText,
  usd,
  utcText
} from '@/utils/kiroCredits'
import { t } from '@/i18n'

// 币种：美元 / 人民币

type Currency = 'USD' | 'CNY'

// 指定时间：年月日 + 时分秒

type ViewMode = 'live' | 'custom'
/** 时区：local 本机时区 / utc */
type Zone = 'local' | 'utc'

/** 人民币汇率默认值：1 美元 = 6.949 人民币（按 Stripe 结算汇率估，比市场上的美元汇率高） */
const DEFAULT_CNY_RATE = 6.949

/**
 * 币种与汇率记在 localStorage 里，下次打开工具、重启应用后仍沿用（与列表排序同一种做法）。
 * 存档缺失或被改坏时回到美元、默认汇率。
 */
const CURRENCY_STORAGE_KEY = 'kal:kiro-credits-currency'

const SOURCES = [
  {
    get label() {
      return t('tools.creditsSourceBilling')
    },
    url: 'https://kiro.dev/docs/billing/'
  },
  {
    get label() {
      return t('tools.creditsSourceTrial')
    },
    url: 'https://kiro.dev/blog/kiros-new-free-trial-gives-you-500-extra-credits/'
  }
]

export default observer(function KiroCreditsCard() {
  /** 是否首次从 Free 升级：影响减免与试用积分两项 */
  const firstUpgrade = useCell(true)

  function readCurrencyPref(): {
    currency: Currency
    rate: number
  } {
    try {
      const saved = JSON.parse(localStorage.getItem(CURRENCY_STORAGE_KEY) || 'null') as {
        currency?: unknown
        rate?: unknown
      } | null
      const rate = typeof saved?.rate === 'number' && saved.rate > 0 ? saved.rate : DEFAULT_CNY_RATE
      return {
        currency: saved?.currency === 'CNY' ? 'CNY' : 'USD',
        rate
      }
    } catch {
      return {
        currency: 'USD',
        rate: DEFAULT_CNY_RATE
      }
    }
  }
  function saveCurrencyPref(): void {
    try {
      localStorage.setItem(
        CURRENCY_STORAGE_KEY,
        JSON.stringify({
          currency: currency.value,
          rate: cnyRate.value
        })
      )
    } catch {
      // localStorage 不可写时只在本次打开期间生效
    }
  }
  const savedPref = readCurrencyPref()
  const currency = useCell<Currency>(savedPref.currency)
  /** 生效中的汇率（1 美元 = cnyRate 人民币），只在汇率弹窗点确定后才更新 */
  const cnyRate = useCell(savedPref.rate)
  const rateModalOpen = useCell(false)
  /** 弹窗里正在填的汇率，取消就丢掉 */
  const rateDraft = useCell<number | null>(DEFAULT_CNY_RATE)
  const rateValid = useDerived(() => typeof rateDraft.value === 'number' && rateDraft.value > 0)
  const currencyLabel = useDerived(() =>
    currency.value === 'CNY'
      ? t('tools.creditsCurrencyCny', {
          rate: cnyRate.value
        })
      : t('tools.creditsCurrencyUsd')
  )

  /** 选美元直接切换；选人民币先弹窗填汇率（已是人民币时再选一次就是改汇率） */
  function onCurrencyPick({ key }: { key: string | number }): void {
    if (key === 'USD') {
      currency.value = 'USD'
      saveCurrencyPref()
      return
    }
    rateDraft.value = cnyRate.value
    rateModalOpen.value = true
  }
  function onRateInput(value: unknown): void {
    rateDraft.value = typeof value === 'number' ? value : null
  }

  /** 输入框已经是默认汇率时，不显示「填充默认」 */
  const isDefaultRate = useDerived(() => rateDraft.value === DEFAULT_CNY_RATE)

  /** 把输入框恢复成默认汇率；还要点「确定」才生效 */
  function fillDefaultRate(): void {
    rateDraft.value = DEFAULT_CNY_RATE
  }

  /** 确认汇率后切换人民币，取消时保留所选币种。 */
  function confirmRate(): void {
    if (!rateValid.value) return
    cnyRate.value = rateDraft.value as number
    currency.value = 'CNY'
    saveCurrencyPref()
    rateModalOpen.value = false
  }

  /** 表格里的金额：美元原值，或按汇率换算成人民币；小数位数两种币种一致 */
  function money(usdValue: number, places = 6): string {
    return currency.value === 'CNY' ? `¥${(usdValue * cnyRate.value).toFixed(places)}` : usd(usdValue, places)
  }

  // 实时：本机时钟

  const nowMs = useCell(Date.now)

  const mode = useCell<ViewMode>('live')
  useChange(
    mode.value,
    (current, _, cleanup) => {
      if (current === 'live') cleanup(visibleInterval(() => (nowMs.value = Date.now()), 1000))
    },
    true
  )

  /** 所选时刻（毫秒时间戳，整秒）；时区只影响选择器里怎么显示和解读，不改变这个时刻 */
  const pickedAt = useCell(RULES_EFFECTIVE)

  const zone = useCell<Zone>('local')
  function offsetLabel(minutesEast: number): string {
    const abs = Math.abs(minutesEast)
    const mm = abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : ''
    return `UTC${minutesEast >= 0 ? '+' : '-'}${Math.floor(abs / 60)}${mm}`
  }
  const zoneOptions = useDerived(() => [
    {
      value: 'local',
      label: t('tools.creditsZoneLocal', {
        offset: offsetLabel(-new Date().getTimezoneOffset())
      })
    },
    {
      value: 'utc',
      label: 'UTC'
    }
  ])

  /**
   * 时刻 ↔ 选择器的年月日时分秒。
   * 选择器只认本机时区的 dayjs：选 UTC 时，把 UTC 的年月日时分秒原样放进一个本机 dayjs 里显示，
   * 读回时再按 UTC 解读。
   */
  function toWall(ms: number): Dayjs {
    if (zone.value === 'local') return dayjs(ms)
    const d = new Date(ms)
    return dayjs(
      new Date(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        d.getUTCHours(),
        d.getUTCMinutes(),
        d.getUTCSeconds()
      )
    )
  }
  function fromWall(w: Dayjs): number {
    return zone.value === 'local'
      ? w.millisecond(0).valueOf()
      : Date.UTC(w.year(), w.month(), w.date(), w.hour(), w.minute(), w.second())
  }
  const wall = useDerived(() => toWall(pickedAt.value))
  function setPicked(w: Dayjs): void {
    let ms = fromWall(w)
    // 日期和时间分开选择，组合后需再次校验生效时间。
    if (ms < RULES_EFFECTIVE) {
      ms = RULES_EFFECTIVE
      message.warning(t('tools.creditsBeforeEffective'))
    }
    pickedAt.value = ms
  }

  /** 换日期保留时分秒 */
  function onPickDate(value: unknown): void {
    if (!dayjs.isDayjs(value)) return
    const w = wall.value
    setPicked(value.hour(w.hour()).minute(w.minute()).second(w.second()))
  }
  /** 换时间保留日期 */
  function onPickTime(value: unknown): void {
    if (!dayjs.isDayjs(value)) return
    setPicked(wall.value.hour(value.hour()).minute(value.minute()).second(value.second()))
  }

  /** 禁用整天都未生效的日期。 */
  function disabledDate(d: Dayjs): boolean {
    return fromWall(d.hour(23).minute(59).second(59)) < RULES_EFFECTIVE
  }

  /** 生效当天按所选时区限制可用的时分秒。 */
  function disabledTime(): {
    disabledHours?: () => number[]
    disabledMinutes?: (hour: number) => number[]
    disabledSeconds?: (hour: number, minute: number) => number[]
  } {
    const day = wall.value
    if (fromWall(day.hour(0).minute(0).second(0)) >= RULES_EFFECTIVE) return {}
    const before = (h: number, m = 59, s = 59): boolean =>
      fromWall(day.hour(h).minute(m).second(s)) < RULES_EFFECTIVE
    const pick = (n: number, test: (i: number) => boolean): number[] =>
      Array.from(
        {
          length: n
        },
        (_, i) => i
      ).filter(test)
    return {
      disabledHours: () => pick(24, (h) => before(h)),
      disabledMinutes: (h) => pick(60, (m) => before(h, m)),
      disabledSeconds: (h, m) => pick(60, (s) => before(h, m, s))
    }
  }

  /** 切到指定时间时，从当前时刻开始调整 */
  function setMode(value: ViewMode): void {
    if (value === mode.value) return
    if (value === 'custom') pickedAt.value = Math.max(RULES_EFFECTIVE, Math.floor(nowMs.value / 1000) * 1000)
    mode.value = value
  }

  // 折算

  /** 参与计算的时刻：实时用本机时间，指定时间用所选时刻（此时不随秒刷新） */
  const calcAt = useDerived(() => (mode.value === 'custom' ? pickedAt.value : nowMs.value))
  const calc = useDerived(() => calcKiroCredits(calcAt.value, firstUpgrade.value))

  /** 下次整月续费日：本月结束即下月 1 日（UTC） */
  const renewDate = useDerived(() => utcText(calc.value.end).slice(0, 10))
  const statusText = useDerived(() => {
    const time =
      mode.value === 'custom'
        ? t('tools.creditsStatusCustom', {
            time: utcText(pickedAt.value)
          })
        : t('tools.creditsStatusLive')
    return currency.value === 'CNY'
      ? t('tools.creditsStatusWithRate', {
          status: time,
          rate: cnyRate.value
        })
      : time
  })

  /**
   * 表格列。「首次订阅减免」和「试用积分」只有首次升级才有值，
   * 非首次升级时整列都是「—」，直接不显示这两列。
   */
  const columns: TableColumnsType<(typeof calc.value.rows)[number]> = [
    {
      title: t('tools.creditsColPlan'),
      key: 'name',
      fixed: 'left',
      render: (_, r) => <strong>{r.name}</strong>
    },
    {
      title: t('tools.creditsColFullMonth'),
      children: [
        {
          title: t('tools.creditsColPrice'),
          key: 'price',
          align: 'right' as const,
          render: (_, r) => <span className="num">{money(r.price, 2)}</span>
        },
        {
          title: t('tools.creditsColPlanCredits'),
          key: 'credits',
          align: 'right' as const,
          render: (_, r) => <span className="num">{r.credits}</span>
        }
      ]
    },
    {
      title: t('tools.creditsColUpgradeFee'),
      children: [
        {
          title: t('tools.creditsColFee'),
          key: 'fee',
          align: 'right' as const,
          render: (_, r) =>
            r.free ? (
              <span className="muted">{t('tools.creditsFree')}</span>
            ) : (
              <span className="num">{money(r.fee)}</span>
            )
        },
        ...(firstUpgrade.value
          ? [
              {
                title: t('tools.creditsColDiscount'),
                key: 'discount',
                align: 'right' as const,
                render: (_: unknown, r: (typeof calc.value.rows)[number]) =>
                  r.discount > 0 ? (
                    <span className="num success">-{money(r.discount)}</span>
                  ) : (
                    <span className="muted">—</span>
                  )
              }
            ]
          : []),
        {
          title: t('tools.creditsColDue'),
          key: 'due',
          align: 'right' as const,
          render: (_, r) =>
            r.free ? (
              <strong className="success">{t('tools.creditsFree')}</strong>
            ) : (
              <strong className="num primary">{money(r.due)}</strong>
            )
        }
      ]
    },
    {
      title: t('tools.creditsColMonthCredits'),
      children: [
        {
          title: t('tools.creditsColPlanCredits'),
          key: 'monthCredits',
          align: 'right' as const,
          render: (_, r) => <span className="num">{credit(r.monthCredits)}</span>
        },
        ...(firstUpgrade.value
          ? [
              {
                title: t('tools.creditsColTrial'),
                key: 'trial',
                align: 'right' as const,
                render: (_: unknown, r: (typeof calc.value.rows)[number]) =>
                  r.trial > 0 ? <span className="num success">+{r.trial}</span> : <span className="muted">—</span>
              }
            ]
          : []),
        {
          title: t('tools.creditsColTotal'),
          key: 'totalCredits',
          align: 'right' as const,
          render: (_, r) => <strong className="num primary">{credit(r.totalCredits)}</strong>
        }
      ]
    },
    {
      title: t('tools.creditsColHourlyDrop'),
      children: [
        {
          title: t('tools.creditsColCredits'),
          key: 'creditDrop',
          align: 'right' as const,
          render: (_, r) => <span className="num">{credit(r.creditDropPerHour)}</span>
        },
        {
          title: t('tools.creditsColFee'),
          key: 'feeDrop',
          align: 'right' as const,
          render: (_, r) => <span className="num">{money(r.feeDropPerHour)}</span>
        }
      ]
    },
    {
      title: t('tools.creditsColRenew'),
      key: 'renew',
      align: 'right' as const,
      render: (_, r) =>
        r.free ? (
          <span className="muted">{t('tools.creditsFree')}</span>
        ) : (
          <span className="num">{money(r.price, 2)}</span>
        )
    }
  ]
  const rules = useDerived(() => [
    t('tools.creditsRuleProrate', {
      price: `$${FIRST_UPGRADE_DISCOUNT}`
    }),
    t('tools.creditsRuleTrial', {
      trial: TRIAL_CREDITS,
      months: TRIAL_VALID_MONTHS
    }),
    t('tools.creditsRuleHourly'),
    t('tools.creditsRuleLegacy'),
    t('tools.creditsRuleEstimate')
  ])

  /** 来源链接交给系统浏览器打开 */
  function openSource(url: string): void {
    void window.api.openExternal(url)
  }
  return (
    <div className="credits-tool">
      <Card variant="borderless" className="tool-card overview">
        <div className="overview-glow" />
        <div className="overview-body">
          <div className="kal-tool-title">
            <CalculatorOutlined className="title-icon" />
            <strong>{t('tools.creditsOverviewTitle')}</strong>
          </div>
          <div className="kal-tool-desc muted">{t('tools.creditsOverviewDesc')}</div>
          <div className="time-bar">
            <Radio.Group
              value={mode.value}
              buttonStyle="solid"
              onChange={(event) => ((v: ViewMode) => setMode(v))(event.target.value)}
            >
              <Radio.Button value="live">
                <ClockCircleOutlined /> {t('tools.creditsModeLive')}
              </Radio.Button>
              <Radio.Button value="custom">
                <CalendarOutlined /> {t('tools.creditsModeCustom')}
              </Radio.Button>
            </Radio.Group>
            {mode.value === 'custom' ? (
              <>
                <Select
                  value={zone.value}
                  options={zoneOptions.value}
                  className="zone-select"
                  onChange={(event) => {
                    zone.value = event
                  }}
                />
                <DatePicker
                  value={wall.value}
                  format="YYYY-MM-DD"
                  allowClear={false}
                  showToday={false}
                  disabledDate={disabledDate}
                  className="date-input"
                  onChange={onPickDate}
                />
                <TimePicker
                  value={wall.value}
                  format="HH:mm:ss"
                  allowClear={false}
                  showNow={false}
                  disabledTime={disabledTime}
                  className="time-input"
                  onChange={onPickTime}
                />
              </>
            ) : null}
          </div>
          <div className="stats">
            <div className="stat">
              <div className="stat-label">
                {mode.value === 'custom' ? t('tools.creditsPickedTime') : t('tools.creditsNowTime')}
              </div>
              <div className="stat-value">{utcText(calcAt.value)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">{t('tools.creditsMonthLeft')}</div>
              <div className="stat-value">{leftText(calc.value.leftSec)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">{t('tools.creditsLeftRatio')}</div>
              <div className="stat-value primary">{(calc.value.fraction * 100).toFixed(6)}%</div>
            </div>
            <div className="stat">
              <div className="stat-label">{t('tools.creditsNextRenew')}</div>
              <div className="stat-value">{renewDate.value}</div>
            </div>
          </div>
        </div>
      </Card>
      <Card variant="borderless" className="tool-card">
        <div className="table-head">
          <div className="table-head-main">
            <div className="kal-tool-title">
              <AccountBookOutlined className="title-icon" />
              <strong>
                {mode.value === 'custom' ? t('tools.creditsTableTitleCustom') : t('tools.creditsTableTitleLive')}
              </strong>
            </div>
            <div className="status muted">
              <span className={clsx('status-dot', mode.value)} /> {statusText.value}
            </div>
          </div>
          <div className="head-actions">
            <Radio.Group
              value={firstUpgrade.value}
              buttonStyle="solid"
              onChange={(event) => {
                firstUpgrade.value = event.target.value
              }}
            >
              <Radio.Button value>{t('tools.creditsFirstUpgrade')}</Radio.Button>
              <Radio.Button value={false}>{t('tools.creditsNotFirstUpgrade')}</Radio.Button>
            </Radio.Group>
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                selectedKeys: [currency.value],
                onClick: onCurrencyPick,
                items: [
                  { key: 'USD', label: t('tools.creditsMenuUsd') },
                  { key: 'CNY', label: t('tools.creditsMenuCny') }
                ]
              }}
            >
              <Button icon={<TransactionOutlined />}>
                {currencyLabel.value} <DownOutlined className="drop-arrow" />
              </Button>
            </Dropdown>
          </div>
        </div>
        <div className="upgrade-note">
          {firstUpgrade.value ? (
            <I18nT
              keypath="tools.creditsNoteFirst"
              params={{
                trial: TRIAL_CREDITS
              }}
              components={{ title: <strong className="primary">{t('tools.creditsNoteFirstTitle')}</strong> }}
            />
          ) : (
            <I18nT
              keypath="tools.creditsNoteNotFirst"
              components={{ title: <strong>{t('tools.creditsNotFirstUpgrade')}</strong> }}
            />
          )}
        </div>
        <Table
          columns={columns}
          dataSource={calc.value.rows}
          rowKey="name"
          pagination={false}
          size="middle"
          bordered
          scroll={{
            x: 'max-content'
          }}
          className="credits-table"
        />
      </Card>
      <Card variant="borderless" className="tool-card">
        <div className="kal-tool-title">
          <InfoCircleOutlined className="title-icon" />
          <strong>{t('tools.creditsRulesTitle')}</strong>
        </div>
        <ul className="rules">
          {rules.value.map((rule, i) => (
            <li key={i}>{rule}</li>
          ))}
        </ul>
        <div className="sources muted">
          {t('tools.creditsSources')}{' '}
          {SOURCES.map((source, i) => (
            <Fragment key={source.url}>
              <a
                href={source.url}
                onClick={(event) => {
                  event.preventDefault()
                  openSource(source.url)
                }}
              >
                {source.label}
              </a>
              {i < SOURCES.length - 1 ? <span>{t('tools.creditsSourceSep')}</span> : null}
            </Fragment>
          ))}
        </div>
      </Card>
      <Modal
        className="kiro-credits-card-dialog"
        open={rateModalOpen.value}
        title={t('tools.creditsRateModalTitle')}
        centered
        width="400px"
        okText={t('common.ok')}
        destroyOnHidden
        okButtonProps={{
          disabled: !rateValid.value
        }}
        onOk={() => confirmRate()}
        onCancel={() => {
          rateModalOpen.value = false
        }}
      >
        <div className="rate-row">
          <span className="rate-label">{t('tools.creditsRateUsd')}</span>
          <NumberField
            value={rateDraft.value}
            min={0.0001}
            max={1000}
            step={0.01}
            autoFocus
            after={t('tools.creditsCny')}
            className="rate-input"
            onChange={onRateInput}
            onPressEnter={confirmRate}
          />
        </div>
        <p className="muted rate-tip">
          {t('tools.creditsRateTip', {
            rate: DEFAULT_CNY_RATE
          })}{' '}
          {!isDefaultRate.value ? (
            <a
              role="button"
              className="fill-default"
              onClick={(event) => {
                event.preventDefault()
                fillDefaultRate()
              }}
            >
              {t('tools.creditsFillDefault')}
            </a>
          ) : null}
        </p>
      </Modal>
    </div>
  )
})
