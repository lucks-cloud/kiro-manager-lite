<script setup lang="ts">
import { CheckCircleFilled, ExclamationCircleFilled, PoweroffOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import type { KeyGatewayConflict, KeyGatewayData } from '@shared/types'

defineProps<{
  restartPrompt: { reason: string; needRestart: boolean } | null
  restartPromptTitle: string
  restartPromptMessage: string
  restartingIde: boolean
  conflict?: KeyGatewayConflict
  ports: KeyGatewayData['ports']
  forcingTakeover: boolean
}>()

const emit = defineEmits<{
  dismissRestart: []
  confirmRestart: []
  dismissConflict: []
  forceTakeover: []
}>()
</script>

<template>
  <a-modal
    v-if="restartPrompt"
    :open="true"
    width="520px"
    :footer="null"
    :mask-closable="false"
    :closable="!restartingIde"
    @cancel="emit('dismissRestart')"
  >
    <template #title>
      <span class="restart-title">
        <CheckCircleFilled style="color: #52c41a" />
        {{ restartPromptTitle }}
      </span>
    </template>

    <p v-if="restartPrompt?.reason === 'key-selected'" class="restart-lead">
      {{ $t('keys.restartLeadKey') }}
    </p>
    <p v-else-if="restartPrompt?.reason === 'gateway-disabled'" class="restart-lead">
      {{ $t('keys.restartLeadDisabled') }}
    </p>
    <p v-else class="restart-lead">
      {{ $t('keys.restartLeadEnabled') }}
    </p>

    <a-alert
      :type="restartPrompt?.needRestart ? 'warning' : 'success'"
      show-icon
      :message="restartPromptMessage"
      style="margin-bottom: 14px"
    />

    <p class="muted restart-tip">
      {{
        restartPrompt?.reason === 'key-selected'
          ? $t('keys.restartTipKey')
          : $t('keys.restartTipGateway')
      }}
    </p>

    <a-space style="width: 100%; justify-content: flex-end">
      <a-button :disabled="restartingIde" @click="emit('dismissRestart')">{{ $t('keys.restartLater') }}</a-button>
      <a-button type="primary" :loading="restartingIde" @click="emit('confirmRestart')">
        <template #icon><ReloadOutlined /></template>
        {{ $t('keys.restartNow') }}
      </a-button>
    </a-space>
  </a-modal>

  <a-modal
    v-if="conflict"
    :open="true"
    width="560px"
    :footer="null"
    :mask-closable="false"
    :closable="!forcingTakeover"
    @cancel="emit('dismissConflict')"
  >
    <template #title>
      <span class="restart-title">
        <ExclamationCircleFilled style="color: #faad14" />
        {{ $t('keys.conflictTitle') }}
      </span>
    </template>

    <p class="restart-lead">
      {{ $t('keys.conflictLead') }}
    </p>
    <div class="conflict-endpoints">
      <span
        v-for="endpoint in conflict.endpoints || []"
        :key="endpoint"
        class="mono conflict-endpoint"
      >{{ endpoint }}</span>
    </div>

    <a-alert
      type="warning"
      show-icon
      style="margin-bottom: 14px"
      :message="$t('keys.conflictWarning')"
      :description="$t('keys.conflictWarningDesc')"
    />

    <p class="muted restart-tip">
      {{
        $t('keys.conflictPorts', {
          ports:
            (conflict.ports || []).join($t('keys.listSeparator')) ||
            $t('keys.unrecognized')
        })
      }}
      · {{ $t('keys.appGatewayPorts', { krs: ports.krs, cps: ports.cps }) }}
    </p>

    <a-space style="width: 100%; justify-content: flex-end">
      <a-button :disabled="forcingTakeover" @click="emit('dismissConflict')">{{ $t('common.cancel') }}</a-button>
      <a-button type="primary" danger :loading="forcingTakeover" @click="emit('forceTakeover')">
        <template #icon><PoweroffOutlined /></template>
        {{ $t('keys.forceTakeover') }}
      </a-button>
    </a-space>
  </a-modal>
</template>

<style scoped>
.restart-title { display: inline-flex; align-items: center; gap: 8px; }
.restart-lead { margin: 0 0 12px; }
.restart-tip { margin: 0 0 14px; font-size: 12px; }
.conflict-endpoints { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
.conflict-endpoint { padding: 3px 8px; border-radius: 6px; background: var(--kal-block-bg); font-size: 12px; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
</style>
