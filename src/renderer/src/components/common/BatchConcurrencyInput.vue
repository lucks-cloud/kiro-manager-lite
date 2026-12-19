<script setup lang="ts">
/**
 * 批量弹窗底部的「并发」输入框：批量获取模型、批量生成 API Key、批量生成订阅链接共用一个值，
 * 存在 settings store（batchConcurrency，默认 3），经 saveSettings 持久化，下次打开沿用。
 * 执行中禁用，改动从下一次点「开始」起生效。
 */
import { ref, watch } from 'vue'
import { DEFAULT_SETTINGS } from '@shared/types'
import { useSettingsStore } from '@/stores/settings'

defineProps<{ disabled?: boolean }>()

const MIN = 1
const MAX = 20

const settingsStore = useSettingsStore()
const stored = (): number => settingsStore.settings.batchConcurrency || DEFAULT_SETTINGS.batchConcurrency
// 输入过程中允许暂时清空，失焦时回到已保存的值
const draft = ref<number | null>(stored())
watch(stored, (value) => (draft.value = value))

function onChange(value: unknown): void {
  draft.value = typeof value === 'number' ? value : null
  if (typeof value !== 'number' || !Number.isFinite(value)) return
  const next = Math.min(MAX, Math.max(MIN, Math.round(value)))
  // 保存失败时 store 会回滚，输入框随 watch 回到原值
  if (next !== stored()) settingsStore.update({ batchConcurrency: next }).catch(() => {})
}
</script>

<template>
  <a-input-number
    :value="draft"
    :min="MIN"
    :max="MAX"
    :precision="0"
    :disabled="disabled"
    :addon-before="$t('components.batchConcurrency')"
    class="batch-concurrency"
    @change="onChange"
    @blur="draft = stored()"
  />
</template>

<style scoped>
.batch-concurrency { width: 120px; }
</style>
