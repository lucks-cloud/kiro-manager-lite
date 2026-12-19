<script setup lang="ts">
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
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import dayjs, { type Dayjs } from 'dayjs'
import {
  AccountBookOutlined,
  CalculatorOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DownOutlined,
  InfoCircleOutlined,
  TransactionOutlined
} from '@ant-design/icons-vue'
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
import { I18nT, t } from '@/i18n'

/** 是否首次从 Free 升级：影响减免与试用积分两项 */
const firstUpgrade = ref(true)

// ============ 币种：美元 / 人民币 ============

type Currency = 'USD' | 'CNY'
/** 人民币汇率默认值：1 美元 = 6.949 人民币（按 Stripe 结算汇率估，比市场上的美元汇率高） */
const DEFAULT_CNY_RATE = 6.949

/**
 * 币种与汇率记在 localStorage 里，下次打开工具、重启应用后仍沿用（与列表排序同一种做法）。
 * 存档缺失或被改坏时回到美元、默认汇率。
 */
const CURRENCY_STORAGE_KEY = 'kal:kiro-credits-currency'

function readCurrencyPref(): { currency: Currency; rate: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(CURRENCY_STORAGE_KEY) || 'null') as {
      currency?: unknown
      rate?: unknown
    } | null
    const rate = typeof saved?.rate === 'number' && saved.rate > 0 ? saved.rate : DEFAULT_CNY_RATE
    return { currency: saved?.currency === 'CNY' ? 'CNY' : 'USD', rate }
  } catch {
    return { currency: 'USD', rate: DEFAULT_CNY_RATE }
  }
}

function saveCurrencyPref(): void {
  try {
    localStorage.setItem(
      CURRENCY_STORAGE_KEY,
      JSON.stringify({ currency: currency.value, rate: cnyRate.value })
    )
  } catch {
    // localStorage 不可写时只在本次打开期间生效
  }
}

const savedPref = readCurrencyPref()
const currency = ref<Currency>(savedPref.currency)
/** 生效中的汇率（1 美元 = cnyRate 人民币），只在汇率弹窗点确定后才更新 */
const cnyRate = ref(savedPref.rate)
const rateModalOpen = ref(false)
/** 弹窗里正在填的汇率，取消就丢掉 */
const rateDraft = ref<number | null>(DEFAULT_CNY_RATE)
const rateValid = computed(() => typeof rateDraft.value === 'number' && rateDraft.value > 0)

const currencyLabel = computed(() =>
  currency.value === 'CNY'
    ? t('tools.creditsCurrencyCny', { rate: cnyRate.value })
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
const isDefaultRate = computed(() => rateDraft.value === DEFAULT_CNY_RATE)

/** 把输入框恢复成默认汇率；还要点「确定」才生效 */
function fillDefaultRate(): void {
  rateDraft.value = DEFAULT_CNY_RATE
}

/** 确定汇率后才切到人民币；取消则保持原来的币种 */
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

// ============ 实时：本机时钟 ============

const nowMs = ref(Date.now())

// ============ 指定时间：年月日 + 时分秒 ============

type ViewMode = 'live' | 'custom'
const mode = ref<ViewMode>('live')
watch(mode, (current, _, cleanup) => {
  if (current === 'live') cleanup(visibleInterval(() => (nowMs.value = Date.now()), 1000))
}, { immediate: true })

/** 所选时刻（毫秒时间戳，整秒）；时区只影响选择器里怎么显示和解读，不改变这个时刻 */
const pickedAt = ref(RULES_EFFECTIVE)

/** 时区：local 本机时区 / utc */
type Zone = 'local' | 'utc'
const zone = ref<Zone>('local')

function offsetLabel(minutesEast: number): string {
  const abs = Math.abs(minutesEast)
  const mm = abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : ''
  return `UTC${minutesEast >= 0 ? '+' : '-'}${Math.floor(abs / 60)}${mm}`
}
const zoneOptions = computed(() => [
  {
    value: 'local',
    label: t('tools.creditsZoneLocal', { offset: offsetLabel(-new Date().getTimezoneOffset()) })
  },
  { value: 'utc', label: 'UTC' }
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

const wall = computed(() => toWall(pickedAt.value))

function setPicked(w: Dayjs): void {
  let ms = fromWall(w)
  // 日期与时间分开选，换日期时可能落到生效时间之前（如本机 UTC+8 的 11-01 凌晨），这里兜底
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

/** 整天都在生效时间之前的日期不可选 */
function disabledDate(d: Dayjs): boolean {
  return fromWall(d.hour(23).minute(59).second(59)) < RULES_EFFECTIVE
}

/** 生效当天（按所选时区）禁用生效时间之前的时分秒 */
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
    Array.from({ length: n }, (_, i) => i).filter(test)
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

// ============ 折算 ============

/** 参与计算的时刻：实时用本机时间，指定时间用所选时刻（此时不随秒刷新） */
const calcAt = computed(() => (mode.value === 'custom' ? pickedAt.value : nowMs.value))
const calc = computed(() => calcKiroCredits(calcAt.value, firstUpgrade.value))

/** 下次整月续费日：本月结束即下月 1 日（UTC） */
const renewDate = computed(() => utcText(calc.value.end).slice(0, 10))

const statusText = computed(() => {
  const time =
    mode.value === 'custom'
      ? t('tools.creditsStatusCustom', { time: utcText(pickedAt.value) })
      : t('tools.creditsStatusLive')
  return currency.value === 'CNY'
    ? t('tools.creditsStatusWithRate', { status: time, rate: cnyRate.value })
    : time
})

/**
 * 表格列。「首次订阅减免」和「试用积分」只有首次升级才有值，
 * 非首次升级时整列都是「—」，直接不显示这两列。
 */
const columns = computed(() => [
  { title: t('tools.creditsColPlan'), key: 'name', fixed: 'left' as const },
  {
    title: t('tools.creditsColFullMonth'),
    children: [
      { title: t('tools.creditsColPrice'), key: 'price', align: 'right' as const },
      { title: t('tools.creditsColPlanCredits'), key: 'credits', align: 'right' as const }
    ]
  },
  {
    title: t('tools.creditsColUpgradeFee'),
    children: [
      { title: t('tools.creditsColFee'), key: 'fee', align: 'right' as const },
      ...(firstUpgrade.value
        ? [{ title: t('tools.creditsColDiscount'), key: 'discount', align: 'right' as const }]
        : []),
      { title: t('tools.creditsColDue'), key: 'due', align: 'right' as const }
    ]
  },
  {
    title: t('tools.creditsColMonthCredits'),
    children: [
      { title: t('tools.creditsColPlanCredits'), key: 'monthCredits', align: 'right' as const },
      ...(firstUpgrade.value
        ? [{ title: t('tools.creditsColTrial'), key: 'trial', align: 'right' as const }]
        : []),
      { title: t('tools.creditsColTotal'), key: 'totalCredits', align: 'right' as const }
    ]
  },
  {
    title: t('tools.creditsColHourlyDrop'),
    children: [
      { title: t('tools.creditsColCredits'), key: 'creditDrop', align: 'right' as const },
      { title: t('tools.creditsColFee'), key: 'feeDrop', align: 'right' as const }
    ]
  },
  { title: t('tools.creditsColRenew'), key: 'renew', align: 'right' as const }
])

const rules = computed(() => [
  t('tools.creditsRuleProrate', { price: `$${FIRST_UPGRADE_DISCOUNT}` }),
  t('tools.creditsRuleTrial', { trial: TRIAL_CREDITS, months: TRIAL_VALID_MONTHS }),
  t('tools.creditsRuleHourly'),
  t('tools.creditsRuleLegacy'),
  t('tools.creditsRuleEstimate')
])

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

/** 来源链接交给系统浏览器打开 */
function openSource(url: string): void {
  void window.api.openExternal(url)
}
</script>

<template>
  <div class="credits-tool">
    <!-- 概览：说明 + 查看时间 + 本月剩余 -->
    <a-card class="tool-card overview" :bordered="false">
      <div class="overview-glow" />
      <div class="overview-body">
        <div class="kal-tool-title">
          <CalculatorOutlined class="title-icon" />
          <strong>{{ $t('tools.creditsOverviewTitle') }}</strong>
        </div>
        <div class="kal-tool-desc muted">
          {{ $t('tools.creditsOverviewDesc') }}
        </div>

        <!-- 查看时间：实时 / 指定时间；指定时间时在右侧依次排开时区、日期、时间 -->
        <div class="time-bar">
          <a-radio-group
            :value="mode"
            button-style="solid"
            @update:value="(v: ViewMode) => setMode(v)"
          >
            <a-radio-button value="live"><ClockCircleOutlined /> {{ $t('tools.creditsModeLive') }}</a-radio-button>
            <a-radio-button value="custom"><CalendarOutlined /> {{ $t('tools.creditsModeCustom') }}</a-radio-button>
          </a-radio-group>
          <template v-if="mode === 'custom'">
            <a-select v-model:value="zone" :options="zoneOptions" class="zone-select" />
            <a-date-picker
              :value="wall"
              format="YYYY-MM-DD"
              :allow-clear="false"
              :show-today="false"
              :disabled-date="disabledDate"
              class="date-input"
              @update:value="onPickDate"
            />
            <a-time-picker
              :value="wall"
              format="HH:mm:ss"
              :allow-clear="false"
              :show-now="false"
              :disabled-time="disabledTime"
              class="time-input"
              @update:value="onPickTime"
            />
          </template>
        </div>

        <div class="stats">
          <div class="stat">
            <div class="stat-label">
              {{ mode === 'custom' ? $t('tools.creditsPickedTime') : $t('tools.creditsNowTime') }}
            </div>
            <div class="stat-value">{{ utcText(calcAt) }}</div>
          </div>
          <div class="stat">
            <div class="stat-label">{{ $t('tools.creditsMonthLeft') }}</div>
            <div class="stat-value">{{ leftText(calc.leftSec) }}</div>
          </div>
          <div class="stat">
            <div class="stat-label">{{ $t('tools.creditsLeftRatio') }}</div>
            <div class="stat-value primary">{{ (calc.fraction * 100).toFixed(6) }}%</div>
          </div>
          <div class="stat">
            <div class="stat-label">{{ $t('tools.creditsNextRenew') }}</div>
            <div class="stat-value">{{ renewDate }}</div>
          </div>
        </div>
      </div>
    </a-card>

    <!-- 各套餐费用与积分 -->
    <a-card class="tool-card" :bordered="false">
      <div class="table-head">
        <div class="table-head-main">
          <div class="kal-tool-title">
            <AccountBookOutlined class="title-icon" />
            <strong>
              {{ mode === 'custom' ? $t('tools.creditsTableTitleCustom') : $t('tools.creditsTableTitleLive') }}
            </strong>
          </div>
          <div class="status muted">
            <span class="status-dot" :class="mode" />
            {{ statusText }}
          </div>
        </div>
        <div class="head-actions">
          <a-radio-group v-model:value="firstUpgrade" button-style="solid">
            <a-radio-button :value="true">{{ $t('tools.creditsFirstUpgrade') }}</a-radio-button>
            <a-radio-button :value="false">{{ $t('tools.creditsNotFirstUpgrade') }}</a-radio-button>
          </a-radio-group>
          <!-- 币种：美元直接切换，人民币先弹窗填汇率 -->
          <a-dropdown :trigger="['click']" placement="bottomRight">
            <a-button>
              <template #icon><TransactionOutlined /></template>
              {{ currencyLabel }}
              <DownOutlined class="drop-arrow" />
            </a-button>
            <template #overlay>
              <a-menu :selected-keys="[currency]" @click="onCurrencyPick">
                <a-menu-item key="USD">{{ $t('tools.creditsMenuUsd') }}</a-menu-item>
                <a-menu-item key="CNY">{{ $t('tools.creditsMenuCny') }}</a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
        </div>
      </div>

      <div class="upgrade-note">
        <I18nT v-if="firstUpgrade" keypath="tools.creditsNoteFirst" :params="{ trial: TRIAL_CREDITS }">
          <template #title><strong class="primary">{{ $t('tools.creditsNoteFirstTitle') }}</strong></template>
        </I18nT>
        <I18nT v-else keypath="tools.creditsNoteNotFirst">
          <template #title><strong>{{ $t('tools.creditsNotFirstUpgrade') }}</strong></template>
        </I18nT>
      </div>

      <a-table
        class="credits-table"
        :columns="columns"
        :data-source="calc.rows"
        row-key="name"
        :pagination="false"
        size="middle"
        bordered
        :scroll="{ x: 'max-content' }"
      >
        <template #bodyCell="{ column, record: r }">
          <template v-if="column.key === 'name'">
            <strong>{{ r.name }}</strong>
          </template>
          <template v-else-if="column.key === 'price'">
            <span class="num">{{ money(r.price, 2) }}</span>
          </template>
          <template v-else-if="column.key === 'credits'">
            <span class="num">{{ r.credits }}</span>
          </template>
          <template v-else-if="column.key === 'fee'">
            <span v-if="r.free" class="muted">{{ $t('tools.creditsFree') }}</span>
            <span v-else class="num">{{ money(r.fee) }}</span>
          </template>
          <template v-else-if="column.key === 'discount'">
            <span v-if="r.discount > 0" class="num success">-{{ money(r.discount) }}</span>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'due'">
            <strong v-if="r.free" class="success">{{ $t('tools.creditsFree') }}</strong>
            <strong v-else class="num primary">{{ money(r.due) }}</strong>
          </template>
          <template v-else-if="column.key === 'monthCredits'">
            <span class="num">{{ credit(r.monthCredits) }}</span>
          </template>
          <template v-else-if="column.key === 'trial'">
            <span v-if="r.trial > 0" class="num success">+{{ r.trial }}</span>
            <span v-else class="muted">—</span>
          </template>
          <template v-else-if="column.key === 'totalCredits'">
            <strong class="num primary">{{ credit(r.totalCredits) }}</strong>
          </template>
          <template v-else-if="column.key === 'creditDrop'">
            <span class="num">{{ credit(r.creditDropPerHour) }}</span>
          </template>
          <template v-else-if="column.key === 'feeDrop'">
            <span class="num">{{ money(r.feeDropPerHour) }}</span>
          </template>
          <template v-else-if="column.key === 'renew'">
            <span v-if="r.free" class="muted">{{ $t('tools.creditsFree') }}</span>
            <span v-else class="num">{{ money(r.price, 2) }}</span>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 规则说明 -->
    <a-card class="tool-card" :bordered="false">
      <div class="kal-tool-title">
        <InfoCircleOutlined class="title-icon" />
        <strong>{{ $t('tools.creditsRulesTitle') }}</strong>
      </div>
      <ul class="rules">
        <li v-for="(rule, i) in rules" :key="i">{{ rule }}</li>
      </ul>
      <div class="sources muted">
        {{ $t('tools.creditsSources') }}
        <template v-for="(source, i) in SOURCES" :key="source.url">
          <a :href="source.url" @click.prevent="openSource(source.url)">{{ source.label }}</a>
          <span v-if="i < SOURCES.length - 1">{{ $t('tools.creditsSourceSep') }}</span>
        </template>
      </div>
    </a-card>

    <!-- 切到人民币前填汇率；确定才生效，取消保持原币种 -->
    <a-modal
      v-model:open="rateModalOpen"
      :title="$t('tools.creditsRateModalTitle')"
      centered
      width="400px"
      :ok-text="$t('common.ok')"
      destroy-on-close
      :ok-button-props="{ disabled: !rateValid }"
      @ok="confirmRate"
    >
      <div class="rate-row">
        <span class="rate-label">{{ $t('tools.creditsRateUsd') }}</span>
        <a-input-number
          :value="rateDraft"
          :min="0.0001"
          :max="1000"
          :step="0.01"
          autofocus
          :addon-after="$t('tools.creditsCny')"
          class="rate-input"
          @update:value="onRateInput"
          @press-enter="confirmRate"
        />
      </div>
      <p class="muted rate-tip">
        {{ $t('tools.creditsRateTip', { rate: DEFAULT_CNY_RATE }) }}
        <a v-if="!isDefaultRate" class="fill-default" role="button" @click.prevent="fillDefaultRate">
          {{ $t('tools.creditsFillDefault') }}
        </a>
      </p>
    </a-modal>
  </div>
</template>

<style scoped>
.credits-tool { display: flex; flex-direction: column; gap: 16px; }
/* 无边框 a-card 默认带一层阴影，这里去掉，只保留描边 */
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
/* 标题区（.kal-tool-title / -desc）与其它工具卡共用，在 assets/styles.css */
.title-icon { color: var(--kal-primary); }

/* 概览卡右上角一团主题色光晕，纯装饰 */
.overview { position: relative; overflow: hidden; }
.overview-glow {
  position: absolute;
  top: -40px;
  right: -40px;
  width: 160px;
  height: 160px;
  border-radius: 50%;
  background: var(--kal-primary);
  opacity: 0.12;
  filter: blur(32px);
  pointer-events: none;
}
.overview-body { position: relative; }

.time-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 16px; }
.zone-select { width: 196px; }
.date-input { width: 150px; }
.time-input { width: 128px; }

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px 12px;
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--kal-border);
}
.stat { min-width: 0; }
.stat-label { color: var(--kal-muted); font-size: 13px; }
.stat-value {
  margin-top: 4px;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.table-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.table-head-main { min-width: 0; }
.head-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.drop-arrow { margin-left: 2px; font-size: 11px; }

.rate-row { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
.rate-label { flex: 0 0 auto; }
.rate-input { flex: 1 1 auto; }
.rate-tip { margin: 12px 0 0; font-size: 12px; line-height: 1.7; }
/* 说明末尾的「填充默认」：主题色高亮，悬停加下划线 */
.fill-default { margin-left: 4px; color: var(--kal-primary); white-space: nowrap; cursor: pointer; }
.fill-default:hover { text-decoration: underline; }
.status { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 12px; }
.status-dot { flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: #52c41a; }
.status-dot.custom { background: var(--kal-primary); }

.upgrade-note {
  margin: 14px 0;
  padding: 10px 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--kal-primary) 8%, var(--kal-card-bg));
  font-size: 13px;
  line-height: 1.7;
}
.upgrade-note strong { font-weight: 500; }

/* 数字列不折行，宽度不够时横向滚动（套餐列固定在左侧） */
.credits-table :deep(.ant-table-thead > tr > th),
.credits-table :deep(.ant-table-tbody > tr > td) { white-space: nowrap; }

.rules { margin: 12px 0 0; padding-left: 20px; font-size: 13px; line-height: 1.9; }
.rules li::marker { color: var(--kal-primary); }
.sources { margin-top: 14px; font-size: 12px; }
.sources a { color: var(--kal-primary); }
.sources a:hover { text-decoration: underline; }

.num { font-variant-numeric: tabular-nums; }
.primary { color: var(--kal-primary); }
.success { color: #52c41a; }
.muted { color: var(--kal-muted); }
</style>
