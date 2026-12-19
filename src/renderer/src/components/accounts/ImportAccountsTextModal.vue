<script setup lang="ts">
/**
 * 粘贴文本导入账号：JSON / 卡密 / CSV / TXT 任选一种，格式自动识别。
 * 从文件导入走 ImportAccountsFileModal，两者共用 parseImportContent 与 store 的导入 action。
 */
import { computed, ref, shallowRef, watch } from 'vue'
import { message } from 'ant-design-vue'
import { CodeOutlined, ImportOutlined } from '@ant-design/icons-vue'
import { useSettingsStore } from '@/stores/settings'
import AccountImportProgress from './AccountImportProgress.vue'
import { parseImportContent, type ParsedImport } from '@/utils/transfer'
import { t } from '@/i18n'
import { DEFAULT_SETTINGS } from '@shared/types'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [boolean] }>()

const settingsStore = useSettingsStore()

const text = ref('')
const importing = ref(false)
const batches = shallowRef<ParsedImport[]>([])

/**
 * 解析结果只算一次：预览与提交共用同一个 computed 缓存。
 * 粘贴几千行时，每次按键重新全量解析两遍的开销很可观。
 */
const parsed = computed(() => (text.value.trim() ? parseImportContent(text.value) : null))

const preview = computed(() => {
  const data = parsed.value
  if (!data) return null
  if (data.fullData) {
    return { full: true, kind: t('accountIo.kindFullBackup'), count: data.fullData.accounts?.length ?? 0 }
  }
  return { full: false, kind: t('accountIo.kindCredentialItems'), count: data.items.length }
})

const importConcurrency = computed(
  () => settingsStore.settings.importConcurrency || DEFAULT_SETTINGS.importConcurrency
)

watch(() => props.open, open => {
  if (open) {
    text.value = ''
    batches.value = []
  }
})

function close(): void {
  if (!importing.value) emit('update:open', false)
}

function submit(): void {
  if (importing.value || batches.value.length) return
  if (!parsed.value) return void message.warning(t('accountIo.pasteFirst'))
  if (!preview.value?.count) return void message.warning(t('accountIo.noValidCredentials'))
  batches.value = [parsed.value]
  importing.value = true
}
</script>

<template>
  <a-modal
    :open="props.open"
    :width="batches.length ? 820 : 700"
    centered
    :footer="null"
    :mask-closable="!importing"
    :closable="!importing"
    :keyboard="!importing"
    @cancel="close"
  >
    <template #title>
      <span class="modal-title">
        <CodeOutlined />
        {{ $t('accountIo.importTextTitle') }}
      </span>
    </template>

    <AccountImportProgress
      v-if="batches.length"
      v-model:running="importing"
      :batches="batches"
      @close="close"
    />
    <template v-else>
      <a-textarea v-model:value="text" :rows="12" :placeholder="$t('accountIo.textPlaceholder')" />

      <div v-if="preview" style="margin-top: 10px">
        <a-tag color="blue">{{ $t('accountIo.detectedAs', { kind: preview.kind }) }}</a-tag>
        <span class="muted">{{ $t('accountIo.itemCount', { count: preview.count }) }}</span>
        <span v-if="!preview.full" class="muted">
          {{ $t('accountIo.textCredentialHint', { concurrency: importConcurrency }) }}
        </span>
      </div>

      <div class="footer-bar">
        <a-button @click="close">{{ $t('common.close') }}</a-button>
        <a-button type="primary" :disabled="!parsed" @click="submit">
          <template #icon><ImportOutlined /></template>
          {{ $t('accountIo.startImport') }}
        </a-button>
      </div>
    </template>
  </a-modal>
</template>

<style scoped>
.modal-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.footer-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 16px;
}
</style>
