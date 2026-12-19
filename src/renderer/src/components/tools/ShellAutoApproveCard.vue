<script setup lang="ts">
/**
 * 自动同意 AI 操作（命令 / 文件 / 网络）：常用工具的一个二级页面。
 * 从 ToolsView 原样抽出，逻辑与界面不变；开启前的风险确认框放在卡片里，随卡片一起挂载。
 */
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  CheckCircleFilled,
  ExclamationCircleFilled,
  MinusCircleOutlined,
  ReloadOutlined,
  ThunderboltOutlined
} from '@ant-design/icons-vue'
import PathMenu from '@/components/common/PathMenu.vue'
import type { ShellAutoApproveStatus, ShellAutoApproveTarget } from '@shared/types'
import { I18nT, t } from '@/i18n'

const status = ref<ShellAutoApproveStatus | null>(null)
const loading = ref(false)
const busy = ref(false)
const confirmOpen = ref(false)

const enabled = computed(() => status.value?.enabled === true)
const partial = computed(() => status.value?.partial === true)
/** 已写入放行，但存在优先级更高的拦截规则，命令仍会被拦下 */
const denyConflict = computed(() => status.value?.denyConflict === true)
/** 开关关闭，但用户自己配了放行规则，命令依然不会弹窗 */
const externalAllow = computed(() => status.value?.externalAllow === true)
const blockedReason = computed(() => status.value?.blockedReason)
const targets = computed(() => status.value?.targets ?? [])

async function refresh(): Promise<void> {
  loading.value = true
  try {
    const res = await window.api.getShellAutoApproveStatus()
    if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveReadFailed'))
    status.value = res.data
  } finally {
    loading.value = false
  }
}

/**
 * 点「重新检测」按钮：读取本就很快，这里至少转 1 秒并在完成后给成功提示，
 * 让用户能感知到这次重新检测确实执行了（onMounted 的首次加载走 refresh，不提示）。
 */
async function recheck(): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    const started = Date.now()
    const res = await window.api.getShellAutoApproveStatus()
    const wait = 1000 - (Date.now() - started)
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveReadFailed'))
    status.value = res.data
    message.success(t('tools.autoApproveRechecked'))
  } finally {
    loading.value = false
  }
}

async function reveal(target: ShellAutoApproveTarget): Promise<void> {
  const res = await window.api.revealShellApproveTarget(target.kind)
  if (!res.success) return void message.error(res.error || t('tools.openDirFailed'))
  if (!target.fileExists) message.info(t('tools.autoApproveFileMissing'))
}

function onSwitch(next: boolean): void {
  if (busy.value) return
  if (next) {
    if (blockedReason.value) return void message.warning(blockedReason.value)
    confirmOpen.value = true
    return
  }
  void disable()
}

async function enable(): Promise<void> {
  busy.value = true
  try {
    const res = await window.api.enableShellAutoApprove()
    if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveEnableFailed'))
    status.value = res.data
    confirmOpen.value = false
    // Kiro 实时读取设置并监听权限文件，两套机制都是热加载
    message.success(t('tools.autoApproveEnabled'))
  } finally {
    busy.value = false
  }
}

async function disable(): Promise<void> {
  busy.value = true
  try {
    const restored = status.value?.hasBackup === true
    const res = await window.api.disableShellAutoApprove()
    if (!res.success || !res.data) return void message.error(res.error || t('tools.autoApproveDisableFailed'))
    status.value = res.data
    message.success(
      restored ? t('tools.autoApproveDisabledRestored') : t('tools.autoApproveDisabledRemoved')
    )
  } finally {
    busy.value = false
  }
}

onMounted(() => void refresh())
</script>

<template>
  <a-card class="tool-card" :bordered="false">
    <div class="kal-tool-row">
      <div class="kal-tool-main">
        <div class="kal-tool-title">
          <ThunderboltOutlined />
          <strong>{{ $t('tools.autoApproveCardTitle') }}</strong>
          <a-tag :color="enabled ? 'success' : partial ? 'warning' : 'default'">
            {{ enabled ? $t('common.enabled') : partial ? $t('tools.autoApprovePartial') : $t('common.disabled') }}
          </a-tag>
        </div>
        <div class="kal-tool-desc">
          {{ $t('tools.autoApproveCardDesc') }}
        </div>
        <div class="kal-tool-hint">
          <I18nT keypath="tools.autoApproveHint">
            <template #trusted><span class="mono">kiroAgent.trustedCommands</span></template>
            <template #wildcard><span class="mono">*</span></template>
            <template #denylist><span class="mono">commandDenylist</span></template>
            <template #permissions><span class="mono">permissions.yaml</span></template>
            <template #tools><span class="mono">shell / fs_read / fs_write / web_fetch / web_search</span></template>
          </I18nT>
        </div>
      </div>
      <a-switch
        :checked="enabled || partial"
        :loading="busy || loading"
        :disabled="!!blockedReason && !enabled && !partial"
        @change="(next: any) => onSwitch(!!next)"
      />
    </div>

    <a-alert
      v-if="blockedReason"
      class="tool-alert"
      type="warning"
      show-icon
      :message="blockedReason"
    />
    <a-alert
      v-else-if="denyConflict"
      class="tool-alert"
      type="warning"
      show-icon
      :message="$t('tools.autoApproveDenyConflict')"
      :description="status?.denyConflictReason"
    />
    <a-alert
      v-else-if="externalAllow"
      class="tool-alert"
      type="info"
      show-icon
      :message="$t('tools.autoApproveExternalAllow')"
    />

    <div class="target-list">
      <div v-for="item in targets" :key="item.kind" class="target-row">
        <CheckCircleFilled v-if="item.applied" class="ok-icon" />
        <MinusCircleOutlined v-else class="idle-icon" />
        <div class="target-body">
          <div class="target-label">
            {{ item.label }}
            <a-tag v-if="!item.writable" color="default">{{ $t('tools.autoApproveUnavailable') }}</a-tag>
            <a-tag v-else-if="item.applied" color="success">{{ $t('tools.autoApproveApplied') }}</a-tag>
            <a-tag v-else color="default">{{ $t('tools.autoApproveNotWritten') }}</a-tag>
          </div>
          <div class="target-path">
            <PathMenu :path="item.path" @reveal="reveal(item)" />
          </div>
          <div v-if="item.note" class="target-note">{{ item.note }}</div>
        </div>
      </div>
    </div>

    <div class="tool-meta">
      <span class="muted">{{ $t('tools.autoApproveNoRestartTip') }}</span>
      <span class="spacer" />
      <a-button size="small" :loading="loading" @click="recheck">
        <template #icon><ReloadOutlined /></template>
        {{ $t('tools.autoApproveRecheck') }}
      </a-button>
    </div>

    <a-modal
      :open="confirmOpen"
      :width="560"
      centered
      :mask-closable="false"
      :closable="!busy"
      @cancel="confirmOpen = false"
    >
      <template #title>
        <span class="modal-title">
          <ExclamationCircleFilled style="color: #faad14" />
          {{ $t('tools.autoApproveConfirmTitle') }}
        </span>
      </template>

      <p class="modal-lead">
        {{ $t('tools.autoApproveConfirmLead') }}
      </p>

      <a-alert
        type="error"
        show-icon
        style="margin-bottom: 14px"
        :message="$t('tools.autoApproveRiskTitle')"
        :description="$t('tools.autoApproveRiskDesc')"
      />

      <ul class="modal-points">
        <li>
          <I18nT keypath="tools.autoApprovePointWrite">
            <template #trusted><span class="mono">kiroAgent.trustedCommands</span></template>
            <template #permissions><span class="mono">~/.kiro/settings/permissions.yaml</span></template>
          </I18nT>
        </li>
        <li>{{ $t('tools.autoApprovePointBackup') }}</li>
        <li>
          <I18nT keypath="tools.autoApprovePointHotReload">
            <template #noRestart><strong>{{ $t('tools.autoApproveNoRestart') }}</strong></template>
          </I18nT>
        </li>
        <li>{{ $t('tools.autoApprovePointTrust') }}</li>
      </ul>

      <template #footer>
        <a-button :disabled="busy" @click="confirmOpen = false">{{ $t('common.cancel') }}</a-button>
        <a-button type="primary" danger :loading="busy" @click="enable">
          <template #icon><CheckCircleFilled /></template>
          {{ $t('tools.autoApproveConfirmOk') }}
        </a-button>
      </template>
    </a-modal>
  </a-card>
</template>

<style scoped>
/* 无边框 a-card 默认带一层阴影，这里去掉，只保留描边 */
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
/* 标题区（.kal-tool-row / -main / -title / -desc / -hint）与其它工具卡共用，在 assets/styles.css */
.tool-alert { margin-top: 14px; }
.target-list { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--kal-border); }
.target-row { display: flex; align-items: flex-start; gap: 10px; }
.ok-icon { margin-top: 3px; color: #52c41a; }
.idle-icon { margin-top: 3px; color: var(--kal-muted); }
.target-body { flex: 1 1 auto; min-width: 0; }
.target-label { display: flex; align-items: center; gap: 8px; font-size: 13px; }
/* 路径完整展示，不做省略：窄窗口下允许整体换行，按钮跟着走 */
.target-path { display: flex; align-items: center; flex-wrap: wrap; gap: 2px 6px; margin-top: 2px; font-size: 12px; color: var(--kal-muted); }
.target-note { margin-top: 2px; font-size: 12px; color: #d48806; }
.target-path :deep(.ant-btn-link) { flex: 0 0 auto; padding: 0 4px; height: 20px; font-size: 12px; }
.tool-meta { display: flex; align-items: center; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--kal-border); font-size: 12px; }
.spacer { flex: 1 1 auto; }
.modal-title { display: inline-flex; align-items: center; gap: 8px; }
.modal-lead { margin: 0 0 12px; }
.modal-points { margin: 0; padding-left: 20px; color: var(--kal-muted); font-size: 12.5px; line-height: 1.9; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
