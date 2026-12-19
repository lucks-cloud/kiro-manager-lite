<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import { ExportOutlined, RedoOutlined } from '@ant-design/icons-vue'
import { DEFAULT_REGION } from '@shared/regions'
import { errorMessage } from '@shared/errors'
import type { AccountImportItem } from '@shared/types'
import BatchImportProgress from '@/components/common/BatchImportProgress.vue'
import { useAccountsStore } from '@/stores/accounts'
import { failUnfinished, type ImportReporter, type ImportRow } from '@/utils/importProgress'
import { buildImportItemsJson, failedItemsFilename, type ParsedImport } from '@/utils/transfer'
import { t } from '@/i18n'

const props = defineProps<{ batches: ParsedImport[] }>()
const running = defineModel<boolean>('running', { required: true })
defineEmits<{ close: [] }>()
const store = useAccountsStore()
const exporting = ref(false)

// 每个文件占据一段固定行号。凭证只留给导入、重试、导出，不传给列表。
const rows = ref<ImportRow[]>([])
const credentials = new Map<number, AccountImportItem>()
const jobs = props.batches.map(batch => {
  const start = rows.value.length
  if (batch.fullData) {
    for (const account of batch.fullData.accounts) {
      rows.value.push({
        index: rows.value.length,
        state: 'pending',
        email: typeof account?.email === 'string' ? account.email : '',
        provider: typeof account?.idp === 'string' ? account.idp : undefined,
        region: typeof account?.credentials?.region === 'string' ? account.credentials.region : DEFAULT_REGION,
        tier: typeof account?.subscription?.title === 'string' ? account.subscription.title : undefined
      })
    }
  } else {
    for (const item of batch.items) {
      const index = rows.value.length
      if (item.refreshToken) credentials.set(index, item)
      rows.value.push({
        index, state: 'pending', email: item.email, provider: item.provider,
        region: item.region || DEFAULT_REGION
      })
    }
  }
  return { batch, start, end: rows.value.length }
})

const failed = computed(() => rows.value.flatMap(row => {
  const item = row.state === 'fail' && credentials.get(row.index)
  return item ? [{ row, item }] : []
}))

async function importBatch(batch: ParsedImport, targets: ImportRow[]): Promise<void> {
  const report: ImportReporter = (index, update) => Object.assign(targets[index], update)
  try {
    if (batch.fullData) store.importFullData(batch.fullData, report)
    else await store.importItems(batch.items, report)
  } catch (e) {
    failUnfinished(targets, errorMessage(e))
  }
}

onMounted(async () => {
  try {
    for (const { batch, start, end } of jobs) {
      await importBatch(batch, rows.value.slice(start, end))
    }
  } finally {
    running.value = false
  }
})

async function retryFailed(): Promise<void> {
  const retry = failed.value
  if (running.value || exporting.value || !retry.length) return
  running.value = true
  try {
    for (const { row } of retry) {
      row.state = 'pending'
      row.error = undefined
    }
    await importBatch({ items: retry.map(({ item }) => item) }, retry.map(({ row }) => row))
  } finally {
    running.value = false
  }
}

async function exportFailed(): Promise<void> {
  const items = failed.value.map(({ item }) => item)
  if (!items.length || exporting.value || running.value) return
  exporting.value = true
  try {
    const res = await window.api.exportToFile(buildImportItemsJson(items), failedItemsFilename(items.length))
    if (!res.success) return void message.error(res.error || t('accountIo.exportFailed'))
    if (res.data?.saved) message.success(t('accountIo.failedExported', { count: items.length }))
  } catch (e) {
    message.error(errorMessage(e))
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <BatchImportProgress :rows="rows" :running="running" @close="$emit('close')">
    <template v-if="failed.length">
      <a-button :loading="exporting" @click="exportFailed">
        <template #icon><ExportOutlined /></template>
        {{ $t('accountIo.exportFailedJson') }}
      </a-button>
      <a-button type="primary" :disabled="exporting" @click="retryFailed">
        <template #icon><RedoOutlined /></template>
        {{ $t('components.labelCount', { label: $t('accountIo.retryFailed'), count: failed.length }) }}
      </a-button>
    </template>
  </BatchImportProgress>
</template>
