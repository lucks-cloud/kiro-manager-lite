<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  CopyOutlined,
  FolderOpenOutlined,
  IdcardOutlined,
  ReloadOutlined,
  RollbackOutlined,
  SyncOutlined
} from '@ant-design/icons-vue'
import { copyText, confirmDanger } from '@/utils/ui'
import { formatDateTime } from '@/utils/format'
import type { MachineIdActionResult, MachineIdField, MachineIdStatus } from '@shared/types'
import { I18nT, t } from '@/i18n'

const status = ref<MachineIdStatus | null>(null)
const loading = ref(false)
/** 当前正在执行的动作，用于给对应按钮上 loading、同时禁用其它按钮 */
const busy = ref<'' | 'reset' | 'restore'>('')

const backup = computed(() => status.value?.backup ?? null)

/** 顶部状态标签：没备份 / 与原始一致 / 已被改动 */
const stateTag = computed(() => {
  if (!status.value) return { color: 'default', text: t('tools.machineIdStateLoading') }
  if (!backup.value) return { color: 'default', text: t('tools.machineIdStateNoBackup') }
  if (status.value.matchesBackup) return { color: 'success', text: t('tools.machineIdStateOriginal') }
  return { color: 'processing', text: t('tools.machineIdStateReset') }
})

const rows = computed(() =>
  (status.value?.locations ?? []).map((loc) => {
    const value = status.value?.current[loc.field]
    const original = backup.value?.ids[loc.field]
    return {
      ...loc,
      value,
      // 有备份时标出和原始值不同的项，一眼看出这次重置改了哪些
      changed: !!backup.value && (value ?? '') !== (original ?? ''),
      // Windows 的共享 deviceid 在注册表里，没有文件可定位
      revealable: !loc.path.startsWith('HKCU\\')
    }
  })
)

async function refresh(): Promise<void> {
  loading.value = true
  try {
    const res = await window.api.getMachineIdStatus()
    if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdReadFailed'))
    status.value = res.data
  } finally {
    loading.value = false
  }
}

/**
 * 点「重新读取」按钮：读取本就很快，这里至少转 1 秒并在完成后给成功提示，
 * 让用户能感知到这次重新读取确实执行了（onMounted 的首次加载走 refresh，不提示）。
 */
async function reread(): Promise<void> {
  if (loading.value || busy.value) return
  loading.value = true
  try {
    const started = Date.now()
    const res = await window.api.getMachineIdStatus()
    const wait = 1000 - (Date.now() - started)
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdReadFailed'))
    status.value = res.data
    message.success(t('tools.machineIdReread'))
  } finally {
    loading.value = false
  }
}

async function reveal(field: MachineIdField): Promise<void> {
  const res = await window.api.revealMachineIdLocation(field)
  if (!res.success) message.error(res.error || t('tools.openDirFailed'))
}

/** 重置 / 恢复共用的结果提示：说明 IDE 被关闭、重启的情况，并逐条列出失败项 */
function reportAction(result: MachineIdActionResult, done: string): void {
  status.value = result.status
  const ideKey = result.ideClosed
    ? result.ideRestarted
      ? 'tools.machineIdIdeRestarted'
      : 'tools.machineIdIdeClosed'
    : 'tools.machineIdIdeNextStart'
  const text = t(ideKey, { done })
  if (result.warnings.length) {
    message.warning(
      t('tools.machineIdPartialWritten', {
        result: text,
        warnings: result.warnings.join(t('tools.machineIdWarningSep'))
      }),
      6
    )
  } else {
    message.success(text)
  }
}

function onReset(): void {
  confirmDanger({
    title: t('tools.machineIdResetConfirmTitle'),
    content: backup.value
      ? t('tools.machineIdResetConfirmBackedUp')
      : t('tools.machineIdResetConfirmFirst'),
    okText: t('tools.machineIdResetOk'),
    okButtonProps: { type: 'primary', danger: true },
    onOk: async () => {
      busy.value = 'reset'
      try {
        const res = await window.api.resetMachineId()
        if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdResetFailed'))
        reportAction(res.data, t('tools.machineIdResetDone'))
      } finally {
        busy.value = ''
      }
    }
  })
}

function onRestore(): void {
  if (!backup.value) return
  confirmDanger({
    title: t('tools.machineIdRestoreConfirmTitle'),
    content: t('tools.machineIdRestoreConfirmContent', { time: formatDateTime(backup.value.savedAt) }),
    okText: t('tools.machineIdRestoreOk'),
    okButtonProps: { type: 'primary' },
    onOk: async () => {
      busy.value = 'restore'
      try {
        const res = await window.api.restoreMachineId()
        if (!res.success || !res.data) return void message.error(res.error || t('tools.machineIdRestoreFailed'))
        reportAction(res.data, t('tools.machineIdRestoreDone'))
      } finally {
        busy.value = ''
      }
    }
  })
}

onMounted(() => void refresh())
</script>

<template>
  <a-card class="tool-card" :bordered="false">
    <div class="tool-title">
      <IdcardOutlined />
      <strong>{{ $t('tools.machineIdTitle') }}</strong>
      <a-tag :color="stateTag.color">{{ stateTag.text }}</a-tag>
      <span class="spacer" />
      <!-- 操作按钮与标题同一行、靠右：卡片下方只留参数，整体更紧凑 -->
      <a-space :size="8" wrap>
        <a-button size="small" :loading="loading" :disabled="!!busy" @click="reread">
          <template #icon><ReloadOutlined /></template>
          {{ $t('tools.machineIdRereadBtn') }}
        </a-button>
        <a-button
          size="small"
          :loading="busy === 'restore'"
          :disabled="!!busy || !backup || status?.matchesBackup"
          @click="onRestore"
        >
          <template #icon><RollbackOutlined /></template>
          {{ $t('tools.machineIdRestoreBtn') }}
        </a-button>
        <a-button
          size="small"
          type="primary"
          danger
          :loading="busy === 'reset'"
          :disabled="!!busy || status?.kiroMissing"
          @click="onReset"
        >
          <template #icon><SyncOutlined /></template>
          {{ $t('tools.machineIdResetBtn') }}
        </a-button>
      </a-space>
    </div>
    <div class="kal-tool-desc">
      {{ $t('tools.machineIdCardDesc') }}
      <span class="muted backup-note">
        {{
          backup
            ? $t('tools.machineIdBackupAt', { time: formatDateTime(backup.savedAt) })
            : $t('tools.machineIdNoBackup')
        }}
      </span>
    </div>
    <div class="kal-tool-hint">
      <I18nT keypath="tools.machineIdHint">
        <template #storage><span class="mono">storage.json</span></template>
        <template #machineid><span class="mono">machineid</span></template>
        <template #state><span class="mono">state.vscdb</span></template>
        <template #deviceid><span class="mono">deviceid</span></template>
      </I18nT>
    </div>

    <a-alert
      v-if="status?.kiroMissing"
      class="tool-alert"
      type="warning"
      show-icon
      :message="$t('tools.machineIdKiroMissing')"
    />

    <!-- 每项一个圆角块，按内容宽度自动换行排布 -->
    <div class="id-list">
      <div v-for="row in rows" :key="row.field" class="id-chip" :class="{ changed: row.changed }">
        <span class="id-label mono">{{ row.label }}</span>
        <span v-if="row.value" class="mono value-text">{{ row.value }}</span>
        <span v-else class="muted value-text">
          {{ row.value === '' ? $t('tools.machineIdValueEmpty') : $t('tools.machineIdValueMissing') }}
        </span>
        <a-tooltip v-if="row.changed" :title="$t('tools.machineIdChanged')">
          <span class="changed-dot" />
        </a-tooltip>
        <a-tooltip v-if="row.value" :title="$t('common.copy')">
          <a-button type="text" size="small" @click="copyText(row.value, $t('common.copied'))">
            <template #icon><CopyOutlined /></template>
          </a-button>
        </a-tooltip>
        <a-tooltip v-if="row.revealable" :title="row.path">
          <a-button type="text" size="small" @click="reveal(row.field)">
            <template #icon><FolderOpenOutlined /></template>
          </a-button>
        </a-tooltip>
        <a-tooltip v-else :title="row.path">
          <span class="muted reg-hint">{{ $t('tools.machineIdRegistry') }}</span>
        </a-tooltip>
      </div>
    </div>
  </a-card>
</template>

<style scoped>
.tool-card { border: 1px solid var(--kal-border); }
.tool-title { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; font-size: 16px; }
.backup-note { margin-left: 8px; font-size: 12px; }
/* .kal-tool-desc / .kal-tool-hint 与其它工具卡共用，在 assets/styles.css */
.tool-alert { margin-top: 14px; }
.id-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--kal-border);
}
.id-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 3px 4px 3px 10px;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
  background: var(--kal-block-bg);
  font-size: 12px;
}
/* 和原始备份不同的项：描边换成主题色，一眼看出这次重置改了哪些 */
.id-chip.changed { border-color: color-mix(in srgb, var(--kal-primary) 45%, var(--kal-border)); }
.id-label { flex: 0 0 auto; color: var(--kal-muted); }
/* 64 位 hex 在窄窗口下允许断行，不撑破卡片 */
.value-text { min-width: 0; word-break: break-all; }
.changed-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--kal-primary);
}
.id-chip :deep(.ant-btn) { flex: 0 0 auto; width: 22px; height: 22px; min-width: 22px; padding: 0; font-size: 12px; }
.reg-hint { flex: 0 0 auto; padding-right: 6px; cursor: help; }
.spacer { flex: 1 1 auto; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
