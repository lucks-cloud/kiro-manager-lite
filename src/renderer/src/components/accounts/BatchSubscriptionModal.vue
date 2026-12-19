<script setup lang="ts">
/**
 * 账号批量生成订阅链接：顶部选要开通的档位（单选，平铺成一排，默认第一个），每个选中账号一行，
 * 点「开始生成」后按底部设置的并发数生成 Stripe 结算链接。
 *
 * 档位列表用勾选的第一个账号向门户的 GetAvailableSubscriptionPlans 查一次。
 * 已有订阅的账号判为生成失败：门户对它们只回现有订阅的账单页，不是新档位的结算链接。
 * 生成后点链接弹出菜单：复制、用内置浏览器打开、用系统默认浏览器打开；
 * 也可以下载 txt（邮箱----链接）/ xlsx（邮箱、订阅链接两列，链接可点击），或勾选字段后整批复制到剪贴板（写法同 txt）。
 * 每个档位的结果分开记着：切到别的档位再切回来，之前生成的链接和失败原因都还在。
 * 并发执行与中止见 useBatchRun。
 */
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  CrownOutlined,
  DownOutlined,
  DownloadOutlined,
  ExportOutlined,
  FileExcelOutlined,
  GlobalOutlined,
  ReloadOutlined,
  StopOutlined
} from '@ant-design/icons-vue'
import { t } from '@/i18n'
import { useSettingsStore } from '@/stores/settings'
import { useBatchRun, type BatchRow } from '@/utils/batchRun'
import BatchConcurrencyInput from '@/components/common/BatchConcurrencyInput.vue'
import { displayEmail } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { subscriptionLabel } from '@/utils/format'
import { freshAccount } from '@/utils/freshAccount'
import { toPlain } from '@/utils/ipc'
import { copyText } from '@/utils/ui'
import { errorMessage } from '@shared/errors'
import { DEFAULT_SETTINGS, type Account, type SubscriptionPlan } from '@shared/types'

/** accounts 由调用方按界面顺序传入 */
const props = defineProps<{ accounts: Account[] }>()
const emit = defineEmits<{ close: [] }>()

const settingsStore = useSettingsStore()

const { maskAccount } = usePrivacy()

/** 一个档位上的生成结果：成功有 url，失败有 error */
interface PlanResult {
  url?: string
  error?: string
}

interface Row extends BatchRow {
  account: Account
  /** 当前档位的链接 */
  url?: string
  /** 各档位生成过的结果，按 subscriptionType 存；换档位时从这里还原 */
  results: Record<string, PlanResult>
}

const rows = ref<Row[]>(props.accounts.map((account) => ({ account, state: 'pending', results: {} })))
const plans = ref<SubscriptionPlan[]>([])
const planType = ref('')
const plansLoading = ref(true)
const plansError = ref('')
/** 查档位时正在为第一个账号续期 Token，加载文案据此切换 */
const refreshingToken = ref(false)
const listRef = ref<HTMLElement | null>(null)

const { running, aborted, stat, started, start, abort, stopSilently } = useBatchRun({
  rows,
  listRef,
  messageKey: 'batch-subscription-abort',
  concurrency: () => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency,
  async runOne(row) {
    // 结果记在开始生成时的档位名下（生成期间档位不能切换，这里也不依赖这一点）
    const type = planType.value
    try {
      const res = await window.api.createSubscriptionCheckout(toPlain(await freshAccount(row.account)), type, true)
      if (res.success && res.data?.url) {
        row.state = 'ok'
        row.url = res.data.url
      } else {
        row.state = 'fail'
        row.error = res.error || t('accountForms.batchSubGenerateFailed')
      }
    } catch (cause) {
      // 自己接住异常，失败原因才能一并记进这个档位的结果
      row.state = 'fail'
      row.error = errorMessage(cause)
    }
    row.results[type] = row.state === 'ok' ? { url: row.url } : { error: row.error }
  }
})

const got = computed(() => rows.value.filter((row) => row.state === 'ok' && row.url))
/** 没有已生成的链接、或正在生成时不给下载 */
const noDownload = computed(() => !got.value.length || running.value)

/** 「更多」下拉的开合由本组件管（见模板里的说明） */
const moreOpen = ref(false)

function onMorePick({ key }: { key: string | number }): void {
  moreOpen.value = false
  if (key === 'copy') copyPickerOpen.value = true
  else void download('xlsx')
}

// ============ 复制到剪贴板：先选字段 ============

/** 可复制的字段，顺序即复制时的顺序；邮箱写完整值，不做隐私打码，与 txt 下载一致 */
const COPY_FIELDS: { key: string; label: string; text: (row: Row) => string }[] = [
  {
    key: 'email',
    get label() {
      return t('common.email')
    },
    text: (row) => row.account.email
  },
  {
    key: 'url',
    get label() {
      return t('accountForms.subscriptionLink')
    },
    text: (row) => row.url ?? ''
  }
]
const copyPickerOpen = ref(false)
/** 勾选的字段，默认全选；弹窗开着期间保留上次的选择 */
const copyKeys = ref<string[]>(COPY_FIELDS.map((field) => field.key))
const copyOptions = computed(() => COPY_FIELDS.map((field) => ({ label: field.label, value: field.key })))
const copyTip = computed(() =>
  t('accountForms.batchSubCopyTip', { fields: COPY_FIELDS.map((field) => field.label).join(' → ') })
)

/** 一行一个账号，字段之间用 ---- 连接，与 txt 下载同一种写法；末尾不带换行，粘贴时不会多出空行 */
function copyLinks(): void {
  const list = got.value
  const fields = COPY_FIELDS.filter((field) => copyKeys.value.includes(field.key))
  if (!list.length || !fields.length) return
  copyText(
    list.map((row) => fields.map((field) => field.text(row)).join('----')).join('\n'),
    t('accountForms.batchSubCopied', { count: list.length })
  )
  copyPickerOpen.value = false
}
const planTitle = computed(() => plans.value.find((p) => p.subscriptionType === planType.value)?.title ?? '')

function email(account: Account): string {
  return displayEmail(account.email, maskAccount('email'))
}

function priceText(plan: SubscriptionPlan): string {
  if (plan.amount <= 0) return t('accountForms.free')
  return `${plan.currency === 'USD' ? '$' : ''}${plan.amount}${plan.currency === 'USD' ? '' : ` ${plan.currency}`}`
}

/** 用勾选的第一个账号查一次可开通档位 */
async function loadPlans(): Promise<void> {
  const first = rows.value[0]?.account
  plansError.value = ''
  if (!first) {
    plansLoading.value = false
    plansError.value = t('accountForms.batchSubNoAccount')
    return
  }
  plansLoading.value = true
  try {
    const account = await freshAccount(first, (v) => (refreshingToken.value = v))
    const res = await window.api.listSubscriptionPlans(toPlain(account))
    if (!res.success || !res.data) {
      plansError.value = res.error || t('accountForms.batchSubPlansFailed')
      return
    }
    // 免费档没有结算链接，不列出来
    plans.value = res.data.filter((plan) => plan.amount > 0)
    planType.value = plans.value[0]?.subscriptionType ?? ''
    if (!plans.value.length) plansError.value = t('accountForms.noPlansReturned')
  } catch (cause) {
    plansError.value = errorMessage(cause)
  } finally {
    plansLoading.value = false
  }
}

onMounted(loadPlans)

/**
 * 换档位：按新档位还原每个账号上次的结果，没生成过的回到待生成。
 * 切回生成过的档位，链接和失败原因都还在，「重试失败项」也只跑那个档位上失败的账号。
 */
function onPlanChange(): void {
  for (const row of rows.value) {
    const result = row.results[planType.value]
    row.url = result?.url
    row.error = result?.error
    row.state = result?.url ? 'ok' : result?.error ? 'fail' : 'pending'
  }
}

/**
 * 点链接弹出的菜单：
 * - copy：复制链接
 * - app：用内置浏览器打开，窗口标题带上档位与账号，几个账号同时开也分得清
 * - system：用系统默认浏览器打开
 */
async function onLinkAction(row: Row, key: string | number): Promise<void> {
  const url = row.url
  if (!url) return
  if (key === 'copy') {
    copyText(url, t('accountForms.batchSubLinkCopied'))
    return
  }
  const res =
    key === 'app'
      ? await window.api.openInAppBrowser(
          url,
          t('accountForms.batchSubWindowTitle', { plan: planTitle.value, email: row.account.email })
        )
      : await window.api.openExternal(url)
  if (!res.success) message.error(res.error || t('accountForms.batchSubOpenLinkFailed'))
}

/**
 * 下载已生成的链接。
 * - txt：一行一个 `邮箱----链接`，可以直接粘到别处
 * - xlsx：两列「邮箱 / 订阅链接」，链接列是可点击的超链接
 */
async function download(kind: 'txt' | 'xlsx'): Promise<void> {
  const rows = got.value
  if (!rows.length) return

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  const plan = planTitle.value.replace(/[^\w+]+/g, '_') || 'plan'
  const filename = `${t('accountForms.batchSubFilename', { plan, count: rows.length, stamp })}.${kind}`

  const res =
    kind === 'txt'
      ? await window.api.exportToFile(
          `${rows.map((row) => `${row.account.email}----${row.url}`).join('\n')}\n`,
          filename
        )
      : await window.api.exportToXlsx(
          {
            name: t('accountForms.subscriptionLink'),
            columns: [
              { title: t('common.email'), width: 36 },
              // Stripe 结算链接很长，列宽给大些，打开就能看到一长段
              { title: t('accountForms.subscriptionLink'), width: 180, format: 'link' }
            ],
            rows: rows.map((row) => [row.account.email, row.url ?? null])
          },
          filename
        )

  if (!res.success) return void message.error(res.error || t('accountForms.batchSubDownloadFailed'))
  if (res.data?.saved) message.success(t('accountForms.batchSubExported', { count: rows.length }))
}

function close(): void {
  stopSilently()
  emit('close')
}
</script>

<template>
  <a-modal :open="true" width="760px" centered :footer="null" :mask-closable="!running" @cancel="close">
    <template #title>
      <span class="title"><CrownOutlined />{{ $t('accountForms.batchSubTitle') }}</span>
    </template>

    <!-- 档位查回来之前只显示加载 / 失败态，与单个订阅管理弹窗一致；查到后再显示档位与账号列表 -->
    <div v-if="plansLoading" class="stage">
      <a-spin size="large" />
      <span class="stage-text muted">
        {{ refreshingToken ? $t('accountForms.batchSubRenewingFirst') : $t('accountForms.batchSubLoadingPlans') }}
      </span>
    </div>
    <div v-else-if="plansError" class="stage">
      <a-result status="error" :title="$t('accountForms.batchSubPlansQueryFailed')" :sub-title="plansError">
        <template #extra>
          <a-space>
            <a-button @click="close">{{ $t('common.close') }}</a-button>
            <a-button type="primary" @click="loadPlans">
              <template #icon><ReloadOutlined /></template>
              {{ $t('common.retry') }}
            </a-button>
          </a-space>
        </template>
      </a-result>
    </div>
    <template v-else>
    <a-alert
      type="info"
      show-icon
      style="margin-bottom: 12px"
      :message="$t('accountForms.batchSubAlert')"
    />

    <!-- 第一排标题，第二排档位单选平铺成一排；每块两行：档位名、价格 -->
    <div class="plan-bar">
      <div class="plan-label">{{ $t('accountForms.batchSubPlanType') }}</div>
      <a-radio-group v-model:value="planType" :disabled="running" class="plan-options" @change="onPlanChange">
        <a-radio v-for="plan in plans" :key="plan.subscriptionType" :value="plan.subscriptionType">
          <span class="plan-option">
            <span class="plan-title">{{ plan.title }}</span>
            <span class="plan-price muted">{{ priceText(plan) }} / {{ plan.billingInterval }}</span>
          </span>
        </a-radio>
      </a-radio-group>
    </div>

    <div class="summary">
      <span class="count-text">{{ $t('accountForms.batchSubTotal', { count: stat.total }) }}</span>
      <a-tag v-if="stat.ok" color="green" :bordered="false">{{ $t('accountForms.batchSubStatOk', { count: stat.ok }) }}</a-tag>
      <a-tag v-if="stat.fail" color="red" :bordered="false">{{ $t('accountForms.batchSubStatFail', { count: stat.fail }) }}</a-tag>
      <a-tag v-if="stat.pending" :bordered="false">{{ $t('accountForms.batchSubStatPending', { count: stat.pending }) }}</a-tag>
      <span class="spacer" />
      <span v-if="running" class="count-text">
        {{ $t('accountForms.batchSubProgress', { current: stat.ok + stat.fail + 1, total: stat.total }) }}
      </span>
    </div>

    <div ref="listRef" class="kal-batch-row-list">
      <div
        v-for="(row, index) in rows"
        :key="row.account.id"
        :data-row-index="index"
        class="row"
        :class="row.state"
      >
        <div class="row-main">
          <div class="row-email">
            {{ email(row.account) }}
            <a-tag :bordered="false" class="kal-batch-tier-tag">{{ subscriptionLabel(row.account.subscription) }}</a-tag>
          </div>
          <!-- 点链接弹出菜单：复制 / 内置浏览器打开 / 系统默认浏览器打开 -->
          <a-dropdown v-if="row.url" :trigger="['click']" placement="bottomLeft">
            <a class="row-url mono" :href="row.url" :title="row.url" @click.prevent>{{ row.url }}</a>
            <template #overlay>
              <a-menu @click="(info: { key: string | number }) => onLinkAction(row, info.key)">
                <a-menu-item key="copy">
                  <CopyOutlined />
                  {{ $t('accountForms.batchSubCopyLink') }}
                </a-menu-item>
                <a-menu-item key="app">
                  <GlobalOutlined />
                  {{ $t('accountForms.openInAppBrowser') }}
                </a-menu-item>
                <a-menu-item key="system">
                  <ExportOutlined />
                  {{ $t('accountForms.openInSystemBrowser') }}
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
        </div>
        <div class="kal-batch-row-state">
          <template v-if="row.state === 'pending'">
            <span class="muted">{{ $t('accountForms.batchSubPending') }}</span>
          </template>
          <template v-else-if="row.state === 'running'">
            <a-spin size="small" />
            <span class="running-text">{{ $t('accountForms.batchSubRunning') }}</span>
          </template>
          <template v-else-if="row.state === 'ok'">
            <CheckCircleFilled class="ok-icon" />
            <span class="ok-text">{{ $t('accountForms.batchSubDone') }}</span>
          </template>
          <template v-else>
            <CloseCircleFilled class="fail-icon" />
            <span class="kal-batch-fail-text" :title="row.error">{{ row.error }}</span>
          </template>
        </div>
      </div>
    </div>

    <div class="kal-batch-footer">
      <!-- 按钮组：主按钮下载 txt，右侧下箭头可改为下载 xlsx 或复制到剪贴板（size 见 settings 的 compactSize） -->
      <a-space-compact :size="settingsStore.compactSize">
        <a-button :disabled="noDownload" @click="download('txt')">
          <template #icon><DownloadOutlined /></template>
          {{ $t('accountForms.batchSubDownloadTxt', { count: got.length }) }}
        </a-button>
        <a-dropdown v-model:open="moreOpen" :disabled="noDownload" placement="topRight" :trigger="['click']">
          <a-button :disabled="noDownload" :aria-label="$t('accountForms.batchSubPickFormat')">
            <template #icon><DownOutlined /></template>
          </a-button>
          <template #overlay>
            <a-menu @click="onMorePick">
              <a-menu-item key="xlsx">
                <FileExcelOutlined />
                {{ $t('accountForms.batchSubDownloadXlsx', { count: got.length }) }}
              </a-menu-item>
              <a-menu-item key="copy">
                <CopyOutlined />
                {{ $t('accountForms.batchSubCopyToClipboard', { count: got.length }) }}
              </a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </a-space-compact>
      <span class="spacer" />
      <BatchConcurrencyInput :disabled="running" />
      <a-button @click="close">{{ $t('common.close') }}</a-button>
      <a-button v-if="running" danger :loading="aborted" @click="abort">
        <template v-if="!aborted" #icon><StopOutlined /></template>
        {{ aborted ? $t('accountForms.batchSubAborting') : $t('accountForms.batchSubAbort') }}
      </a-button>
      <a-button
        v-else
        type="primary"
        :disabled="!planType || (!stat.pending && !stat.fail)"
        @click="start"
      >
        <template #icon><CrownOutlined /></template>
        {{ started && stat.fail ? $t('accountForms.batchSubRetryFailed') : $t('accountForms.batchSubStart') }}
      </a-button>
    </div>
    </template>

    <!-- 复制前选字段；至少勾一个才能复制 -->
    <a-modal
      :open="copyPickerOpen"
      :title="$t('accountForms.batchSubCopyPickerTitle', { count: got.length })"
      centered
      width="420px"
      :ok-text="$t('common.copy')"
      :ok-button-props="{ disabled: !copyKeys.length }"
      @ok="copyLinks"
      @cancel="copyPickerOpen = false"
    >
      <p class="muted copy-tip">{{ copyTip }}</p>
      <a-checkbox-group v-model:value="copyKeys" :options="copyOptions" class="copy-fields" />
    </a-modal>
  </a-modal>
</template>

<style scoped>
.title { display: inline-flex; align-items: center; gap: 8px; }
.plan-bar { margin-bottom: 6px; }
.plan-label { margin-bottom: 8px; font-size: 13px; }
/* 档位单选：平铺成一排，每项用圆角边框包成一块；选中项边框与底色跟随主题色（与反代页的 boxed-radio 同一套） */
.plan-options { display: flex; flex-wrap: wrap; gap: 8px; }
.plan-options :deep(.ant-radio-wrapper) {
  flex: 1 1 140px;
  min-width: 0;
  margin: 0;
  padding: 6px 10px;
  border: 1px solid var(--kal-border);
  border-radius: 6px;
  transition: border-color 0.2s, background 0.2s;
}
.plan-options :deep(.ant-radio-wrapper:not(.ant-radio-wrapper-disabled):hover) {
  border-color: var(--kal-primary);
}
.plan-options :deep(.ant-radio-wrapper-checked) {
  border-color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 8%, transparent);
}
.plan-option { display: flex; flex-direction: column; line-height: 1.4; }
.plan-title { font-size: 13px; white-space: nowrap; }
.plan-price { font-size: 12px; white-space: nowrap; }

.stage { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; min-height: 360px; }
.stage-text { font-size: 13px; }
.summary { display: flex; align-items: center; gap: 8px; margin: 10px 0; }
.spacer { flex: 1 1 auto; }
.count-text { color: var(--kal-muted); font-size: 12px; }

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--kal-block-bg);
  border: 1px solid transparent;
  transition: border-color 0.2s, background 0.2s;
}
.row.running { border-color: var(--kal-primary); }
.row.ok { border-color: #52c41a33; }
.row.fail { border-color: #ff4d4f33; }

.row-main { min-width: 0; flex: 1 1 auto; }
.row-email { display: flex; align-items: center; gap: 8px; font-size: 13px; overflow: hidden; white-space: nowrap; }
/*
 * 链接可点：平时沿用说明的灰色，悬停、菜单展开时高亮成主题色并加下划线。
 * inline-block + max-width 让可点区域只有文字本身，长链接照样省略号截断。
 */
.row-url {
  display: inline-block;
  max-width: 100%;
  margin-top: 2px;
  vertical-align: top;
  color: var(--kal-muted);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s;
}
.row-url:hover,
.row-url.ant-dropdown-open {
  color: var(--kal-primary);
  text-decoration: underline;
}

.running-text { color: var(--kal-primary); }
.ok-icon, .ok-text { color: #52c41a; }
.fail-icon { color: #ff4d4f; flex: 0 0 auto; }

/* 复制选字段弹窗：与批量获取模型的选字段弹窗同一套排版 */
.copy-tip { margin: 0 0 12px; font-size: 12px; }
.copy-fields { display: flex; flex-direction: column; gap: 10px; }

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
