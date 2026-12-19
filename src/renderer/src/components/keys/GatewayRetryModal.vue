<script setup lang="ts">
/**
 * 网关错误自动续接：开关、重试次数 / 间隔与触发的状态码。
 *
 * 每项改动都立即写入设置，主进程 applyRuntimeSettings 会热更新网关的重试策略，
 * 网关运行中也能改，所以弹窗没有「确定」按钮。
 */
import { computed, ref } from 'vue'
import { message } from 'ant-design-vue'
import { CheckCircleFilled, RetweetOutlined } from '@ant-design/icons-vue'
import { useSettingsStore } from '@/stores/settings'
import { I18nT, t } from '@/i18n'
import { RETRYABLE_STATUS_OPTIONS, normalizeRetryStatuses } from '@shared/retryPolicy'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()

const settingsStore = useSettingsStore()
const savingRetry = ref(false)
const savingStatuses = ref(false)
/** 可勾选的状态码，与主进程判定共用 shared/retryPolicy 的同一份定义 */
const statusOptions = RETRYABLE_STATUS_OPTIONS
const maxAttempts = computed(() => settingsStore.settings.gatewayRetryMaxAttempts)
const retryDelay = computed(() => settingsStore.settings.gatewayRetryDelayMs)
const autoRetry = computed(() => settingsStore.settings.gatewayAutoRetryThrottle)
const selectedStatuses = computed(() =>
  normalizeRetryStatuses(settingsStore.settings.gatewayRetryStatuses)
)
/** 推荐项：重试通常有效的那些 */
const recommendedStatuses = statusOptions.filter((o) => o.recommended).map((o) => o.status)

async function onAutoRetry(next: boolean): Promise<void> {
  if (savingRetry.value) return
  savingRetry.value = true
  try {
    // 开启时如果一项都没勾，直接补上推荐项，避免"开了但什么都不重试"
    const patch: Record<string, unknown> = { gatewayAutoRetryThrottle: next }
    if (next && !selectedStatuses.value.length) patch.gatewayRetryStatuses = recommendedStatuses
    await settingsStore.update(patch)
    message.success(next ? t('keysUi.retryEnabled') : t('keysUi.retryDisabled'))
  } finally {
    savingRetry.value = false
  }
}

/** 点一下切换某个状态码的勾选状态 */
async function toggleStatus(status: number): Promise<void> {
  if (savingStatuses.value) return
  const current = selectedStatuses.value
  const next = current.includes(status)
    ? current.filter((s) => s !== status)
    : [...current, status]
  savingStatuses.value = true
  try {
    await settingsStore.update({ gatewayRetryStatuses: normalizeRetryStatuses(next) })
  } finally {
    savingStatuses.value = false
  }
}

async function onMaxAttempts(value: unknown): Promise<void> {
  // 同下：只接受真正的数字，清空输入框不写入
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 1) return
  await settingsStore.update({ gatewayRetryMaxAttempts: Math.min(100, Math.round(value)) })
}

async function onRetryDelay(value: unknown): Promise<void> {
  // 清空输入框时 a-input-number 会传 null，而 Number(null) 是 0——
  // 若照单全收就会静默变成「0ms 间隔」疯狂重试，所以只接受真正的数字。
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return
  await settingsStore.update({ gatewayRetryDelayMs: Math.min(60_000, Math.round(value)) })
}

async function resetStatuses(): Promise<void> {
  await settingsStore.update({ gatewayRetryStatuses: recommendedStatuses })
  message.success(t('keysUi.retryResetDone'))
}
</script>

<template>
  <a-modal
    :open="open"
    centered
    :width="1100"
    :footer="null"
    @cancel="emit('update:open', false)"
  >
    <template #title>
      <span class="modal-title">
        <RetweetOutlined />
        {{ $t('keysUi.retryTitle') }}
        <a-tag :color="autoRetry ? 'success' : 'default'">
          {{ autoRetry ? $t('common.enabled') : $t('common.disabled') }}
        </a-tag>
      </span>
    </template>

    <div class="kal-tool-row">
      <div class="kal-tool-main">
        <div class="kal-tool-desc">
          {{ $t('keysUi.retryDesc') }}
        </div>
        <div class="kal-tool-hint">
          <I18nT keypath="keysUi.retryHint">
            <template #error><span class="mono">Too many requests, please wait before trying again</span></template>
            <template #sameKey><strong>{{ $t('keysUi.retryHintSameKey') }}</strong></template>
            <template #noSwap><strong>{{ $t('keysUi.retryHintNoSwap') }}</strong></template>
          </I18nT>
        </div>
      </div>
      <a-switch :checked="autoRetry" :loading="savingRetry" @change="(v: any) => onAutoRetry(!!v)" />
    </div>

    <div class="retry-picker" :class="{ disabled: !autoRetry }">
      <div class="picker-title">
        <span>{{ $t('keysUi.retryMaxAttempts') }}</span>
        <a-input-number
          :value="maxAttempts"
          :min="1"
          :max="100"
          :step="1"
          size="small"
          style="width: 82px"
          :disabled="!autoRetry"
          @change="(v: any) => onMaxAttempts(v)"
        />
        <span class="muted">{{ $t('keysUi.retryTimesUnit') }}</span>
        <a-divider type="vertical" style="margin: 0 4px" />
        <span>{{ $t('keysUi.retryInterval') }}</span>
        <a-input-number
          :value="retryDelay"
          :min="0"
          :max="60000"
          :step="50"
          size="small"
          style="width: 96px"
          :disabled="!autoRetry"
          @change="(v: any) => onRetryDelay(v)"
        />
        <span class="muted">ms</span>
        <span class="spacer" />
        <a-button type="link" size="small" :disabled="!autoRetry" @click="resetStatuses">
          {{ $t('keysUi.retryResetRecommended') }}
        </a-button>
      </div>

      <div class="picker-title">
        <span>{{ $t('keysUi.retryStatusesTitle') }}</span>
        <span class="muted">{{ $t('keysUi.retrySelectedCount', { count: selectedStatuses.length }) }}</span>
      </div>
      <div class="chips">
        <button
          v-for="opt in statusOptions"
          :key="opt.status"
          type="button"
          class="chip"
          :class="{ on: selectedStatuses.includes(opt.status) }"
          :disabled="!autoRetry || savingStatuses"
          :title="opt.desc"
          @click="toggleStatus(opt.status)"
        >
          <span class="chip-text">
            <span class="chip-code mono">{{ opt.status }}</span>
            <span class="chip-label">{{ opt.label }}</span>
          </span>
          <CheckCircleFilled
            class="chip-check"
            :class="{ hidden: !selectedStatuses.includes(opt.status) }"
          />
        </button>
      </div>
    </div>

    <div class="retry-meta muted">{{ $t('keysUi.retryMeta') }}</div>
  </a-modal>
</template>

<style scoped>
.modal-title { display: inline-flex; align-items: center; gap: 8px; }
.modal-title :deep(.ant-tag) { margin-inline-end: 0; font-weight: 400; }
/* 弹窗里第一行就是说明，去掉 .kal-tool-desc 为标题预留的上边距 */
.kal-tool-desc { margin-top: 0; }

/* 状态码选择：紧凑的圆角块，两行（代码 + 标题），选中高亮紫色 */
.retry-picker { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--kal-border); }
.retry-picker.disabled { opacity: 0.55; }
.picker-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}
.picker-title .muted { font-weight: 400; font-size: 12px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
/* 数字与标题左对齐成一列，勾选图标贴在右侧，不挤压文字 */
.chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--kal-border);
  border-radius: 10px;
  background: var(--kal-block-bg);
  color: inherit;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}
.chip:hover:not(:disabled) { border-color: var(--kal-primary); }
.chip:disabled { cursor: not-allowed; }
.chip-text { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; }
.chip-code { font-size: 16px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
.chip-label { font-size: 11px; line-height: 1.3; color: var(--kal-muted); }
/* 图标始终占位，未选中时只是隐藏：否则点击后整块宽度会变，一排 chip 跟着抖 */
.chip-check { flex: 0 0 auto; font-size: 14px; color: var(--kal-primary); }
.chip-check.hidden { visibility: hidden; }
/* 选中态：紫色描边 + 淡紫底，文字跟着变主色 */
.chip.on {
  border-color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 12%, transparent);
  color: var(--kal-primary);
}
.chip.on .chip-label { color: var(--kal-primary); }
.retry-meta { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--kal-border); font-size: 12px; }
.spacer { flex: 1 1 auto; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
