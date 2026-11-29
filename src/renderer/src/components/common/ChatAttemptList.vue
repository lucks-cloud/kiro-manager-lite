<script setup lang="ts">
/**
 * 测活失败时逐次列出向官方发出的请求与各自的结果，点任意一行打开该次的完整返回
 * （请求地址、响应头、响应体）。账号测活会换 profileArn、换端点多试几次，
 * 只给最后一次的错误看不出前几次是怎么失败的。
 */
import { RightOutlined } from '@ant-design/icons-vue'
import { endpointName } from '@/utils/display'
import type { ChatRawAttempt } from '@shared/types'

defineProps<{ attempts: ChatRawAttempt[] }>()
const emit = defineEmits<{ select: [index: number] }>()

/** profileArn 只显示末段 */
function arnLabel(arn: string | null | undefined): string {
  if (arn === undefined) return ''
  if (arn === null) return '不带 profileArn'
  return `profile/${arn.split('/').pop() ?? arn}`
}

const OUTCOME: Record<ChatRawAttempt['outcome'], { color: string; text: string }> = {
  success: { color: 'success', text: '成功' },
  error: { color: 'error', text: '失败' },
  cancelled: { color: 'default', text: '已中止' }
}
</script>

<template>
  <div class="attempts">
    <button
      v-for="(attempt, i) in attempts"
      :key="i"
      type="button"
      class="attempt"
      :class="{ ok: attempt.outcome !== 'error' }"
      :title="`查看第 ${i + 1} 次请求的完整返回`"
      @click="emit('select', i)"
    >
      <div class="attempt-head">
        <span class="attempt-no">第 {{ i + 1 }} 次</span>
        <a-tag :color="OUTCOME[attempt.outcome].color">{{ OUTCOME[attempt.outcome].text }}</a-tag>
        <span>{{ endpointName(attempt.url) }}</span>
        <span v-if="attempt.profileArn !== undefined" class="mono muted">
          {{ arnLabel(attempt.profileArn) }}
        </span>
        <span class="mono muted">{{ attempt.status ? `HTTP ${attempt.status}` : '无响应' }}</span>
        <span class="mono muted">{{ attempt.durationMs }}ms</span>
        <RightOutlined class="attempt-arrow" />
      </div>
      <div v-if="attempt.error" class="attempt-error">{{ attempt.error }}</div>
    </button>
  </div>
</template>

<style scoped>
.attempts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.attempt {
  display: block;
  width: 100%;
  padding: 6px 10px;
  border: 1px solid #ffccc7;
  border-radius: 8px;
  background: #fff2f0;
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.2s;
}
.attempt:hover {
  border-color: #ff7875;
}
/* 成功 / 中止的那一次不用红底 */
.attempt.ok {
  border-color: var(--kal-border);
  background: var(--kal-block-bg);
}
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
.attempt-error {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: #cf1322;
  word-break: break-all;
  /* 只给两行，完整内容点进去看 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.muted {
  color: var(--kal-muted);
}
</style>
