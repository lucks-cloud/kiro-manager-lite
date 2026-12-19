<script setup lang="ts">
/**
 * 账号批量生成 API Key：每个选中账号一行，点「开始生成」后按底部设置的并发数生成。
 * 完整 Key 上游只返回一次，生成后可逐个复制、复制全部，或通过批量导入添加到 API Key 管理。
 * 并发执行与中止见 useBatchRun。
 */
import { computed, ref } from 'vue'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  KeyOutlined,
  StopOutlined
} from '@ant-design/icons-vue'
import ImportApiKeysModal from '@/components/keys/ImportApiKeysModal.vue'
import BatchConcurrencyInput from '@/components/common/BatchConcurrencyInput.vue'
import { useSettingsStore } from '@/stores/settings'
import { useBatchRun, type BatchRow } from '@/utils/batchRun'
import { displayEmail } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { toPlain } from '@/utils/ipc'
import { confirmDanger, copyText } from '@/utils/ui'
import { applyControlResult, randomKeyName } from '@/utils/accountApiKey'
import { freshAccount } from '@/utils/freshAccount'
import { t } from '@/i18n'
import { DEFAULT_SETTINGS, type Account } from '@shared/types'

/** accounts 由调用方按界面顺序传入 */
const props = defineProps<{ accounts: Account[] }>()
const emit = defineEmits<{ close: [] }>()

const settingsStore = useSettingsStore()

const { maskAccount, maskKey } = usePrivacy()

interface Row extends BatchRow {
  account: Account
  apiKey?: string
  region?: string
}

const rows = ref<Row[]>(props.accounts.map((account) => ({ account, state: 'pending' })))
const label = ref('')
/** 批量导入弹窗 */
const importOpen = ref(false)
/** 生成出的 Key 已复制或已添加过，关闭时不再提醒 */
const saved = ref(false)
const listRef = ref<HTMLElement | null>(null)

const { running, aborted, stat, started, start, abort, stopSilently } = useBatchRun({
  rows,
  listRef,
  messageKey: 'batch-apikey-abort',
  concurrency: () => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency,
  async runOne(row) {
    const name = label.value.trim() || randomKeyName()
    // 控制面要未过期的 accessToken，非 IDE 当前账号的 token 多半已过期，按需续一次；续期失败按该行失败处理
    const account = await freshAccount(row.account)
    const res = await window.api.createAccountApiKey(toPlain(account), name)
    if (res.success && res.data) {
      applyControlResult(account, res.data)
      row.state = 'ok'
      row.apiKey = res.data.apiKey
      row.region = res.data.region
      saved.value = false
    } else {
      row.state = 'fail'
      row.error = res.error || t('accountIo.apiKeyCreateFailed')
    }
  }
})

const created = computed(() => rows.value.filter((row) => row.state === 'ok' && row.apiKey))
/** 一行一个，复制全部与批量导入共用 */
const importText = computed(() => created.value.map((row) => row.apiKey).join('\n'))
/** 导入弹窗一批共用一个区域，取第一个生成结果的区域；导入后可在卡片上逐个调整 */
const importRegion = computed(() => created.value[0]?.region)

function email(row: Row): string {
  return displayEmail(row.account.email, maskAccount('email'))
}

function displayKey(key: string): string {
  if (!maskKey('apiKey')) return key
  return `${key.slice(0, 8)}…${key.slice(-6)}`
}

function copyOne(row: Row): void {
  if (row.apiKey) copyText(row.apiKey, t('accountIo.apiKeyCopied'))
}

/** 复制全部：一行一个，可直接粘到 API Key 管理的批量导入里 */
function copyAll(): void {
  if (!created.value.length) return
  copyText(importText.value, t('accountIo.apiKeysCopied', { count: created.value.length }))
  saved.value = true
}

/** 添加到 API Key 管理：打开批量导入弹窗，预填生成出的 Key */
function openImport(): void {
  if (created.value.length) importOpen.value = true
}

/** 生成出的 Key 只显示这一次：既没复制也没添加过就先确认 */
function close(): void {
  stopSilently()
  if (!created.value.length || saved.value) return void emit('close')
  confirmDanger({
    title: t('accountIo.unsavedCloseTitle'),
    content: t('accountIo.unsavedCloseContent'),
    okText: t('accountIo.closeAnyway'),
    onOk: () => emit('close')
  })
}
</script>

<template>
  <a-modal :open="true" width="900px" centered :footer="null" :mask-closable="false" @cancel="close">
    <template #title>
      <span class="title"><KeyOutlined />{{ $t('accountIo.batchApiKeyTitle') }}</span>
    </template>

    <a-alert
      type="info"
      show-icon
      style="margin-bottom: 12px"
      :message="$t('accountIo.batchApiKeyAlert')"
    />

    <a-input
      v-model:value="label"
      :placeholder="$t('accountIo.apiKeyNamePlaceholder')"
      :maxlength="64"
      :disabled="running"
      allow-clear
      style="margin-bottom: 12px"
    />

    <div class="summary">
      <span class="count-text">{{ $t('accountIo.totalAccounts', { count: stat.total }) }}</span>
      <a-tag v-if="stat.ok" color="green" :bordered="false">{{ $t('accountIo.statOk', { count: stat.ok }) }}</a-tag>
      <a-tag v-if="stat.fail" color="red" :bordered="false">{{ $t('accountIo.statFail', { count: stat.fail }) }}</a-tag>
      <a-tag v-if="stat.pending" :bordered="false">{{ $t('accountIo.statPending', { count: stat.pending }) }}</a-tag>
      <span class="spacer" />
      <span v-if="running" class="count-text">
        {{ $t('accountIo.generatingProgress', { current: stat.ok + stat.fail + 1, total: stat.total }) }}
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
          <div class="row-email">{{ email(row) }}</div>
          <div v-if="row.apiKey" class="row-key mono">{{ displayKey(row.apiKey) }}</div>
        </div>
        <div class="row-state">
          <template v-if="row.state === 'pending'">
            <span class="muted">{{ $t('accountIo.rowPending') }}</span>
          </template>
          <template v-else-if="row.state === 'running'">
            <a-spin size="small" />
            <span class="running-text">{{ $t('accountIo.rowRunning') }}</span>
          </template>
          <template v-else-if="row.state === 'ok'">
            <CheckCircleFilled class="ok-icon" />
            <span class="ok-text">{{ $t('accountIo.rowDone') }}</span>
            <a-tooltip :title="$t('accountIo.copyApiKey')">
              <a-button type="text" size="small" @click="copyOne(row)">
                <template #icon><CopyOutlined /></template>
              </a-button>
            </a-tooltip>
          </template>
          <template v-else>
            <CloseCircleFilled class="fail-icon" />
            <span class="kal-batch-fail-text" :title="row.error">{{ row.error }}</span>
          </template>
        </div>
      </div>
    </div>

    <div class="kal-batch-footer">
      <a-button :disabled="!created.length || running" @click="copyAll">
        <template #icon><CopyOutlined /></template>
        {{ $t('accountIo.copyAllCount', { count: created.length }) }}
      </a-button>
      <a-button :disabled="!created.length || running" @click="openImport">
        <template #icon><KeyOutlined /></template>
        {{ $t('accountIo.addToApiKeys') }}
      </a-button>
      <span class="spacer" />
      <BatchConcurrencyInput :disabled="running" />
      <a-button @click="close">{{ $t('common.close') }}</a-button>
      <a-button v-if="running" danger :loading="aborted" @click="abort">
        <template v-if="!aborted" #icon><StopOutlined /></template>
        {{ aborted ? $t('accountIo.aborting') : $t('accountIo.abort') }}
      </a-button>
      <a-button
        v-else
        type="primary"
        :disabled="!stat.pending && !stat.fail"
        @click="start"
      >
        <template #icon><KeyOutlined /></template>
        {{ started && stat.fail ? $t('accountIo.retryFailedItems') : $t('accountIo.startGenerate') }}
      </a-button>
    </div>
  </a-modal>

  <!-- 压在本弹窗之上；导入成功即视为已保存，关闭时不再提醒 -->
  <ImportApiKeysModal
    v-if="importOpen"
    :initial-text="importText"
    :initial-region="importRegion"
    :z-index="1100"
    @imported="(added) => added && (saved = true)"
    @close="importOpen = false"
  />
</template>

<style scoped>
.title { display: inline-flex; align-items: center; gap: 8px; }
.summary { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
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
.row-email { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row-key { margin-top: 2px; color: var(--kal-muted); font-size: 12px; word-break: break-all; }

.row-state { flex: 0 0 auto; max-width: 52%; display: flex; align-items: center; gap: 6px; font-size: 12px; }
.running-text { color: var(--kal-primary); }
.ok-icon, .ok-text { color: #52c41a; }
.fail-icon { color: #ff4d4f; flex: 0 0 auto; }

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
