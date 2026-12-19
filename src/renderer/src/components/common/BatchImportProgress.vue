<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  LoadingOutlined,
  MinusCircleFilled
} from '@ant-design/icons-vue'
import { usePrivacy } from '@/composables/usePrivacy'
import { displayEmail, displayKey } from '@/utils/display'
import type { ImportRow } from '@/utils/importProgress'
import VirtualGrid from './VirtualGrid.vue'

const props = defineProps<{ rows: ImportRow[]; running: boolean }>()
defineEmits<{ close: [] }>()
const { maskAccount, maskKey } = usePrivacy()
const filters = {
  all: 'common.all',
  ok: 'common.success',
  skipped: 'accountIo.skipTag',
  fail: 'common.failed'
} as const
const filter = ref<keyof typeof filters>('all')
watch(() => props.running, (running) => {
  if (running) filter.value = 'all'
})

const stats = computed(() => {
  const counts = { all: props.rows.length, ok: 0, skipped: 0, fail: 0 }
  for (const { state } of props.rows) {
    if (state === 'ok' || state === 'skipped' || state === 'fail') counts[state]++
  }
  const done = counts.ok + counts.skipped + counts.fail
  return { ...counts, done }
})
const visibleRows = computed(() =>
  filter.value === 'all' ? props.rows : props.rows.filter(row => row.state === filter.value)
)

function emailText(row: ImportRow): string {
  return displayEmail(row.email || '', row.apiKey ? maskKey('email') : maskAccount('email'))
}

function failureText(row: ImportRow): string {
  let text = row.error || ''
  if (row.apiKey?.startsWith('ksk_') && row.apiKey.length > 4) {
    text = text.replaceAll(row.apiKey, displayKey(row.apiKey, true))
  }
  if (row.email) text = text.replaceAll(row.email, emailText(row))
  return text
}
</script>

<template>
  <div class="import-progress" :style="{ '--list-height': (rows.length * 68 + 4) + 'px' }">
    <div class="summary">
      <a-radio-group v-model:value="filter" size="small" button-style="solid">
        <a-radio-button v-for="(label, value) in filters" :key="value" :value="value">
          {{ $t('components.labelCount', { label: $t(label), count: stats[value] }) }}
        </a-radio-button>
      </a-radio-group>
      <span class="count muted" aria-live="polite">
        {{ running ? $t('accountIo.rowImporting') : $t('accountIo.importFinished') }}
        {{ stats.done }} / {{ stats.all }}
      </span>
    </div>
    <VirtualGrid
      v-if="visibleRows.length"
      :key="filter"
      class="import-list"
      :items="visibleRows"
      :item-key="row => row.index"
      :min-column-width="1500"
      :estimated-height="58"
      :gap="8"
    >
      <template #default="{ item: row }">
        <div class="import-row" :class="row.state">
          <span class="index muted">{{ row.index + 1 }}</span>
          <div class="identity">
            <template v-if="row.apiKey">
              <div class="ellipsis mono">{{ displayKey(row.apiKey, maskKey('apiKey')) }}</div>
              <div v-if="row.email" class="ellipsis secondary muted">{{ emailText(row) }}</div>
            </template>
            <template v-else>
              <div class="ellipsis">{{ emailText(row) || $t('accountIo.noEmail') }}</div>
              <div class="ellipsis secondary muted">{{ [row.provider, row.region].filter(Boolean).join(' · ') }}</div>
            </template>
          </div>
          <a-tag v-if="row.tier" class="kal-batch-tier-tag ellipsis">{{ row.tier }}</a-tag>
          <div class="kal-batch-row-state">
            <span v-if="row.state === 'pending'" class="muted">{{ $t('accountIo.rowWaiting') }}</span>
            <template v-else-if="row.state === 'running'">
              <LoadingOutlined /> {{ $t('accountIo.rowImporting') }}
            </template>
            <template v-else-if="row.state === 'ok'">
              <CheckCircleFilled /> {{ $t('accountIo.rowImported') }}
            </template>
            <template v-else-if="row.state === 'skipped'">
              <MinusCircleFilled /> {{ $t('accountIo.rowSkipped') }}
            </template>
            <template v-else>
              <CloseCircleFilled />
              <span class="kal-batch-fail-text" :title="failureText(row)">{{ failureText(row) || $t('common.failed') }}</span>
            </template>
          </div>
        </div>
      </template>
    </VirtualGrid>
    <div v-else class="import-list empty muted">{{ $t('accountIo.importEmpty') }}</div>
    <div class="kal-batch-footer">
      <a-button :disabled="running" @click="$emit('close')">{{ $t('common.close') }}</a-button>
      <div class="spacer" />
      <slot v-if="!running" />
    </div>
  </div>
</template>

<style scoped>
.summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding-top: 4px;
  margin-bottom: 10px;
}

.count, .index {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.import-list {
  height: min(46vh, var(--list-height));
  scrollbar-gutter: stable;
}

.empty {
  display: grid;
  place-items: center;
}

.import-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: var(--kal-block-bg);
  font-size: 13px;
}

.index {
  flex: none;
  min-width: 20px;
  text-align: center;
}

.identity, .spacer {
  flex: 1;
  min-width: 0;
}

.secondary {
  margin-top: 1px;
  font-size: 12px;
}

.ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kal-batch-tier-tag { max-width: 20%; }
.kal-batch-fail-text {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  white-space: normal;
  overflow-wrap: anywhere;
}
.muted, .skipped .kal-batch-row-state { color: var(--kal-muted); }
.running { border-color: var(--kal-primary); }
.running .kal-batch-row-state { color: var(--kal-primary); }
.ok { border-color: #52c41a33; }
.ok .kal-batch-row-state { color: #389e0d; }
.fail { border-color: #ff4d4f33; }
.fail .kal-batch-row-state { color: #ff4d4f; }
</style>
