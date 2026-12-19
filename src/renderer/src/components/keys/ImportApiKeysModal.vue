<script setup lang="ts">
import { computed, ref } from 'vue'
import { ImportOutlined, RedoOutlined } from '@ant-design/icons-vue'
import { DEFAULT_REGION } from '@shared/regions'
import { errorMessage } from '@shared/errors'
import type { KeyEntry } from '@shared/types'
import BatchImportProgress from '@/components/common/BatchImportProgress.vue'
import RegionSelect from '@/components/common/RegionSelect.vue'
import { useKeysStore } from '@/stores/keys'
import { failUnfinished, type ImportRow } from '@/utils/importProgress'
import { t } from '@/i18n'

const props = defineProps<{
  initialText?: string
  initialRegion?: string
  /** 从别的弹窗里打开时要压在它上面 */
  zIndex?: number
}>()
const emit = defineEmits<{ close: []; imported: [added: number] }>()

const store = useKeysStore()
const text = ref(props.initialText ?? '')
const region = ref(props.initialRegion || store.data.region || DEFAULT_REGION)
const importing = ref(false)
const rows = ref<ImportRow[]>([])
// 只校验本次新增的 ID。重试时按 ID 重新校验，避免再次写入被当成重复项。
const added = new Map<string, ImportRow>()
const failedIds = computed(() =>
  [...added].filter(([, row]) => row.state === 'fail').map(([id]) => id)
)

function close(): void {
  if (!importing.value) emit('close')
}

async function verify(ids: string[]): Promise<void> {
  if (!ids.length) return
  for (const id of ids) {
    Object.assign(added.get(id)!, { state: 'pending', error: undefined })
  }
  const savedError = (error: string): string => t('keysUi.addVerifyFailed', { error })
  try {
    const result = await store.syncMany(ids, (id, update) => {
      if (update.state === 'fail') update.error = savedError(update.error || t('keys.syncFailed'))
      Object.assign(added.get(id)!, update)
    })
    if (result.error || result.aborted) {
      failUnfinished(rows.value, savedError(result.error || t('keys.syncFailed')))
    }
  } catch (e) {
    failUnfinished(rows.value, savedError(errorMessage(e)))
  }
}

async function retryFailed(): Promise<void> {
  if (importing.value) return
  importing.value = true
  try {
    await verify(failedIds.value)
  } finally {
    importing.value = false
  }
}

async function submit(): Promise<void> {
  if (importing.value || rows.value.length || !text.value.trim()) return
  importing.value = true
  rows.value = text.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    .map((apiKey, index) => ({ apiKey, index, state: 'pending' }))
  try {
    const result = await store.importText(text.value, region.value)
    if ('error' in result) return failUnfinished(rows.value, result.error)
    const entries = new Map<string, KeyEntry | undefined>()
    for (const outcome of result.outcomes) {
      if (outcome.status === 'skipped') entries.set(outcome.id, undefined)
    }
    if (entries.size) {
      for (const entry of result.data.keys) if (entries.has(entry.id)) entries.set(entry.id, entry)
    }
    result.outcomes.forEach((outcome, index) => {
      const row = rows.value[index]
      if (outcome.status === 'invalid') {
        row.state = 'fail'
        row.error = outcome.error
      } else if (outcome.status === 'skipped') {
        const entry = entries.get(outcome.id)
        row.state = 'skipped'
        row.email = entry?.email
        row.tier = entry?.subscription
      } else {
        added.set(outcome.id, row)
      }
    })
    await verify([...added.keys()])
    emit('imported', result.added)
  } catch (e) {
    failUnfinished(rows.value, errorMessage(e))
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <a-modal
    :open="true"
    :title="$t('keysUi.importTitle')"
    centered
    :z-index="props.zIndex"
    :width="rows.length ? 820 : 520"
    :footer="null"
    :mask-closable="!importing"
    :closable="!importing"
    :keyboard="!importing"
    @cancel="close"
  >
    <BatchImportProgress v-if="rows.length" :rows="rows" :running="importing" @close="close">
      <a-button v-if="failedIds.length" type="primary" @click="retryFailed">
        <template #icon><RedoOutlined /></template>
        {{ $t('components.labelCount', { label: $t('accountIo.retryFailed'), count: failedIds.length }) }}
      </a-button>
    </BatchImportProgress>
    <template v-else>
      <a-form layout="vertical">
        <a-form-item :label="$t('keysUi.region')" required>
          <RegionSelect v-model:value="region" />
          <div class="field-hint">{{ $t('keysUi.importRegionHint') }}</div>
        </a-form-item>
        <a-form-item label="API Key" required>
          <a-textarea
            v-model:value="text"
            :rows="9"
            :placeholder="$t('keysUi.importPlaceholder')"
          />
        </a-form-item>
      </a-form>
      <div class="kal-batch-footer" style="justify-content: space-between">
        <a-button @click="close">{{ $t('common.close') }}</a-button>
        <a-button type="primary" :disabled="!text.trim()" @click="submit">
          <template #icon><ImportOutlined /></template>
          {{ $t('accountIo.startImport') }}
        </a-button>
      </div>
    </template>
  </a-modal>
</template>

<style scoped>
.field-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--kal-muted);
}
</style>
