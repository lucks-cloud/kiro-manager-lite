<script lang="ts">
import { endpointName } from '@/utils/display'
import { RightOutlined } from '@ant-design/icons-vue'
import { t } from '@/i18n'
import type { ChatRawAttempt } from '@shared/types'

/** profileArn 只显示末段 */
function arnLabel(arn: string | null | undefined): string {
  if (arn === undefined) return ''
  if (arn === null) return t('components.attemptNoProfileArn')
  return `profile/${arn.split('/').pop() ?? arn}`
}

const OUTCOME = {
  success: { color: 'success', label: 'common.success' },
  error: { color: 'error', label: 'common.failed' },
  cancelled: { color: 'default', label: 'components.attemptCancelled' }
} as const
</script>

<script setup lang="ts">
defineProps<{ attempt: ChatRawAttempt; index: number; list?: boolean }>()
</script>

<template>
  <div class="attempt-head">
    <span class="attempt-no">{{ $t('components.attemptNo', { n: index + 1 }) }}</span>
    <a-tag :color="OUTCOME[attempt.outcome].color">{{ $t(OUTCOME[attempt.outcome].label) }}</a-tag>
    <span>{{ endpointName(attempt.url) }}</span>
    <template v-if="list">
      <span v-if="attempt.profileArn !== undefined" class="mono muted">{{ arnLabel(attempt.profileArn) }}</span>
    </template>
    <a-tooltip v-else-if="attempt.profileArn" :title="attempt.profileArn">
      <span class="mono muted">{{ arnLabel(attempt.profileArn) }}</span>
    </a-tooltip>
    <span v-else-if="attempt.profileArn === null" class="muted">{{ arnLabel(null) }}</span>
    <span class="mono muted">{{ attempt.status ? `HTTP ${attempt.status}` : $t('components.attemptNoResponse') }}</span>
    <span class="mono muted">{{ attempt.durationMs }}ms</span>
    <RightOutlined v-if="list" class="attempt-arrow" />
  </div>
</template>

<style scoped>
.attempt-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 13px;
}
.attempt-head :deep(.ant-tag) {
  margin-inline-end: 0;
}
.attempt-no {
  font-weight: 600;
}
.attempt-arrow {
  margin-left: auto;
  font-size: 11px;
  color: var(--kal-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.muted {
  color: var(--kal-muted);
}
</style>
