<script setup lang="ts">
/**
 * 批量查询：搜索框一次只能查一个关键字，这里一行一个、一次查多个。
 * 每个关键字按搜索字段模糊匹配，命中任意一个就显示（关键字之间是「或」）。
 * 账号列表与 API Key 列表共用；查询结果和上方的搜索、状态、分组等筛选同时生效。
 */
import { computed, ref } from 'vue'
import { message } from 'ant-design-vue'
import { SnippetsOutlined } from '@ant-design/icons-vue'
import { BATCH_QUERY_LIMIT, parseBatchQuery } from '@/utils/batchQuery'
import { I18nT, t } from '@/i18n'

const props = defineProps<{
  /** 参与匹配的字段，写进说明里，如「邮箱、昵称、备注」 */
  fields: string
  /** 再次打开时带上当前正在查的值，方便在原基础上增删 */
  initial: string[]
  placeholder?: string
}>()

const emit = defineEmits<{ submit: [values: string[]]; close: [] }>()

const text = ref(props.initial.join('\n'))
const parsed = computed(() => parseBatchQuery(text.value))

async function paste(): Promise<void> {
  const res = await window.api.readClipboard()
  if (!res.success) return void message.error(res.error || t('components.batchQueryReadClipboardFailed'))
  const content = (res.data ?? '').trim()
  if (!content) return void message.info(t('components.batchQueryClipboardEmpty'))
  // 已有内容时追加到末尾，不覆盖用户已经填好的
  text.value = text.value.trim() ? `${text.value.trimEnd()}\n${content}` : content
}

/** 没有关键字时也能提交：等于清空批量查询 */
function submit(): void {
  if (parsed.value.overflow) {
    message.warning(
      t('components.batchQueryOverflowWarning', { limit: BATCH_QUERY_LIMIT, count: parsed.value.overflow })
    )
  }
  emit('submit', parsed.value.values)
}
</script>

<template>
  <a-modal :open="true" :title="$t('components.batchQueryTitle')" centered width="560px" @cancel="emit('close')">
    <p class="muted tip">
      {{ $t('components.batchQueryTip', { fields: props.fields, limit: BATCH_QUERY_LIMIT }) }}
    </p>
    <a-textarea
      v-model:value="text"
      class="query-input"
      :rows="10"
      :placeholder="props.placeholder ?? $t('components.batchQueryPlaceholder')"
    />
    <!-- 两段之间的空格与原先换行渲染出的空格一致，所以 I18nT 与 span 写在同一行 -->
    <p class="muted count">
      <I18nT keypath="components.batchQueryRecognized">
        <template #count><b>{{ parsed.values.length }}</b></template>
      </I18nT> <span v-if="parsed.overflow" class="overflow">{{ $t('components.batchQueryOverflow', { count: parsed.overflow }) }}</span>
    </p>

    <template #footer>
      <div class="query-footer">
        <a-button @click="paste">
          <template #icon><SnippetsOutlined /></template>
          {{ $t('components.batchQueryPaste') }}
        </a-button>
        <span class="spacer" />
        <a-button @click="emit('close')">{{ $t('common.cancel') }}</a-button>
        <a-button type="primary" @click="submit">
          {{
            parsed.values.length
              ? $t('components.batchQuerySubmitCount', { count: parsed.values.length })
              : $t('components.batchQuerySubmit')
          }}
        </a-button>
      </div>
    </template>
  </a-modal>
</template>

<style scoped>
.tip {
  margin: 0 0 12px;
  line-height: 1.7;
}

.query-input :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.count {
  margin: 10px 0 0;
}

.overflow {
  color: var(--ant-color-warning, #faad14);
}

.query-footer {
  display: flex;
  align-items: center;
  gap: 8px;
}

.spacer {
  flex: 1;
}
</style>
