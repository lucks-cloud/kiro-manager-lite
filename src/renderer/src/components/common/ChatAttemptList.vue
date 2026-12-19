<script setup lang="ts">
/**
 * 测活失败时逐次列出向官方发出的请求与各自的结果，点任意一行打开该次的完整返回
 * （请求地址、响应头、响应体）。账号测活会换 profileArn、换端点多试几次，
 * 只给最后一次的错误看不出前几次是怎么失败的。
 */
import ChatAttemptHeader from './ChatAttemptHeader.vue'
import type { ChatRawAttempt } from '@shared/types'

defineProps<{ attempts: ChatRawAttempt[] }>()
const emit = defineEmits<{ select: [index: number] }>()
</script>

<template>
  <div class="attempts">
    <button
      v-for="(attempt, i) in attempts"
      :key="i"
      type="button"
      class="attempt"
      :class="{ ok: attempt.outcome !== 'error' }"
      :title="$t('components.attemptViewTip', { n: i + 1 })"
      @click="emit('select', i)"
    >
      <ChatAttemptHeader :attempt="attempt" :index="i" list />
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
</style>
