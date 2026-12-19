<script setup lang="ts">
/**
 * 批量设置备注：覆盖式改写所选条目的备注，留空即清空。
 *
 * 账号列表与 API Key 列表共用这一份。落盘方式两边不同（一个同步写、一个走 IPC），
 * 所以这里只负责收集输入并 emit，具体怎么存、提示什么由调用方决定。
 */
import { computed, ref } from 'vue'
import { message } from 'ant-design-vue'
import { t } from '@/i18n'

const props = defineProps<{
  ids: string[]
  /** 条目名称，用于文案：账号 / Key */
  entity: string
  /** 输入框占位示例 */
  placeholder?: string
  /** 调用方正在保存 */
  saving?: boolean
  /** 预填的备注：只改一个条目（右键「设置备注」）时带上它当前的备注 */
  initial?: string
}>()

const emit = defineEmits<{ submit: [note: string]; close: [] }>()

const note = ref(props.initial ?? '')
const single = computed(() => props.ids.length === 1)

function submit(): void {
  if (!props.ids.length) return void message.info(t('components.noSelection', { entity: props.entity }))
  emit('submit', note.value)
}
</script>

<template>
  <a-modal
    :open="true"
    :title="single ? $t('components.noteSet') : $t('components.noteBatchSet')"
    centered
    width="520px"
    :ok-text="$t('common.save')"
    :cancel-text="$t('common.cancel')"
    :confirm-loading="props.saving"
    @ok="submit"
    @cancel="emit('close')"
  >
    <p class="muted tip">
      <template v-if="single">{{ $t('components.noteSingleTip', { entity: props.entity }) }}</template>
      <template v-else>
        {{ $t('components.noteBatchTip', { count: props.ids.length, entity: props.entity }) }}
      </template>
    </p>
    <a-textarea
      v-model:value="note"
      :rows="3"
      :placeholder="props.placeholder ?? $t('components.notePlaceholder')"
      allow-clear
      @press-enter="submit"
    />
  </a-modal>
</template>

<style scoped>
.tip {
  margin: 0 0 12px;
  font-size: 12px;
}

.muted {
  color: var(--kal-muted);
}
</style>
