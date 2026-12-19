<script setup lang="ts">
/**
 * 一次账号刷新任务的逐个账号结果。密钥刷新与用量积分刷新分两列展示，
 * 两步可能一成一败（例如密钥刷新失败、用量查询自己续期后成功）。
 *
 * 由 refreshLog store 的 detailId 控制开关：任务管理里点「查看」、
 * 标题栏点进度都打开它，全局只挂一份（在标题栏组件里）。
 */
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { DownloadOutlined, ProfileOutlined } from '@ant-design/icons-vue'
import { DETAIL_PAGE_SIZE, kindSteps, useRefreshLogStore } from '@/stores/refreshLog'
import { usePrivacy } from '@/composables/usePrivacy'
import { formatDateTime } from '@/utils/format'
import { displayEmail, displayKey } from '@/utils/display'
import { exportStamp } from '@/utils/transfer'
import { t } from '@/i18n'
import {
  REFRESH_KIND_TEXT,
  REFRESH_STATUS_META,
  REFRESH_TABLE_BODY_STYLE
} from '@/components/accounts/refreshTaskMeta'
import type { RefreshStepResult, RefreshTaskItem, XlsxSheet } from '@shared/types'

const logStore = useRefreshLogStore()
const { maskAccount, maskKey } = usePrivacy()

/** 账号刷新按账号邮箱打码；API Key 刷新的标签可能是邮箱，也可能是 Key 本身 */
function displayLabel(label: string): string {
  if (detail.value?.kind !== 'apikey') return displayEmail(label, maskAccount('email'))
  if (label.includes('@')) return displayEmail(label, maskKey('email'))
  return displayKey(label, maskKey('apiKey'))
}

/** 进行中的任务会实时追加结果。历史摘要不参与展示或导出。 */
const detail = computed(() => logStore.detail)
const steps = computed(() => (detail.value ? kindSteps(detail.value.kind) : { key: true, usage: true }))

const search = ref('')
const resultFilter = ref<'all' | 'ok' | 'fail'>('all')

const keyword = computed(() => search.value.trim().toLowerCase())
const localPage = ref(1)
const remote = computed(() => detail.value?.detailPage)

// 历史分页只保留本次结果，换任务或重试时不沿用上一次的筛选。
watch(detail, log => {
  if (log) return
  search.value = ''
  resultFilter.value = 'all'
  localPage.value = 1
}, { flush: 'sync' })

function changePage(page: number): void {
  if (remote.value) {
    void logStore.loadDetailPage({ page, filter: resultFilter.value, keyword: keyword.value })
  } else {
    localPage.value = page
  }
}
watch([keyword, resultFilter], () => changePage(1), { flush: 'sync' })

// 进行中的任务与旧主机仍在本地筛选。无筛选时用倒序下标直接寻址，
// 追加一项不再重建全部行对象。仅筛选时建立命中下标。
const localMatches = computed(() => {
  const log = detail.value
  const filter = resultFilter.value
  const needle = keyword.value
  if (!log || remote.value || (filter === 'all' && !needle)) return null
  const indices: number[] = []
  for (let i = log.items.length - 1; i >= 0; i--) {
    const item = log.items[i]
    if ((filter === 'ok' && !item.ok) || (filter === 'fail' && item.ok)) continue
    if (!needle || item.email.toLowerCase().includes(needle)) indices.push(i)
  }
  return indices
})
const total = computed(() => remote.value?.total ?? detail.value?.items.length ?? 0)
const okCount = computed(() => {
  const log = detail.value
  if (!log) return 0
  if (log.detailPage) return log.detailPage.okCount
  if (log.status === 'running') return log.success
  return log.items.reduce((count, row) => count + Number(row.ok), 0)
})
const matched = computed(() => remote.value?.matched ?? localMatches.value?.length ?? total.value)
const currentPage = computed(() => remote.value?.page ??
  Math.min(localPage.value, Math.max(1, Math.ceil(matched.value / DETAIL_PAGE_SIZE))))
function localIndex(position: number): number {
  return localMatches.value?.[position] ?? total.value - 1 - position
}

type Row = RefreshTaskItem & { rowId: string }
const rows = computed<Row[]>(() => {
  const log = detail.value
  if (!log) return []
  if (log.detailPage) {
    const { indices } = log.detailPage
    return log.items.map((item, i) => ({ ...item, rowId: String(indices[i]) }))
  }
  const start = (currentPage.value - 1) * DETAIL_PAGE_SIZE
  return Array.from({ length: Math.min(DETAIL_PAGE_SIZE, matched.value - start) }, (_, i) => {
    const index = localIndex(start + i)
    return { ...log.items[index], rowId: String(index) }
  })
})

const columns = computed(() => [
  { title: t('accountTasks.time'), key: 'at', width: 170 },
  {
    title: detail.value?.kind === 'apikey' ? t('accountTasks.colEmailOrApiKey') : t('common.email'),
    key: 'email',
    width: 260,
    ellipsis: true
  },
  ...(steps.value.key ? [{ title: t('accountTasks.keyStep'), key: 'keyStep' }] : []),
  ...(steps.value.usage ? [{ title: t('accountTasks.usageStep'), key: 'usageStep' }] : [])
])

const title = computed(() => {
  const log = detail.value
  if (!log) return ''
  const trigger = log.trigger === 'auto' ? t('accountTasks.triggerAuto') : t('accountTasks.triggerManual')
  return `${REFRESH_KIND_TEXT[log.kind]} · ${trigger} · ${formatDateTime(log.startedAt)}`
})

/**
 * 完整报错的浮层：限宽限高，内容过长时在浮层里滚动。
 * antd 的 tooltip 外层自带 max-width: 250px，只放宽内层不生效，外层要一起放开。
 */
const ERROR_TOOLTIP_OUTER_STYLE = { maxWidth: 'min(640px, calc(100vw - 48px))' } as const
const ERROR_TOOLTIP_STYLE = {
  maxWidth: 'min(640px, calc(100vw - 48px))',
  maxHeight: '360px',
  overflow: 'auto'
} as const

function stepOf(row: Row, columnKey: unknown): RefreshStepResult | undefined {
  return columnKey === 'keyStep' ? row.key : row.usage
}

const exporting = ref(false)

function stepText(step?: RefreshStepResult): string {
  if (!step) return '-'
  return step.ok ? t('common.success') : t('common.failed')
}

/** 导出当前筛选结果；邮箱按原文导出，不受隐私打码影响 */
async function exportRows(): Promise<void> {
  const log = detail.value
  const count = matched.value
  if (!log || !count || exporting.value || logStore.detailLoading) return
  const sheet: XlsxSheet = {
    name: t('accountTasks.refreshResultTitle'),
    columns: [
      { title: t('accountTasks.time'), width: 21, format: 'datetime' },
      { title: t('common.email'), width: 36 },
      ...(steps.value.key
        ? [
            { title: t('accountTasks.keyStep'), width: 10 },
            { title: t('accountTasks.keyStepFailReason'), width: 60 }
          ]
        : []),
      ...(steps.value.usage
        ? [
            { title: t('accountTasks.usageStep'), width: 12 },
            { title: t('accountTasks.usageStepFailReason'), width: 60 }
          ]
        : [])
    ],
    rows: []
  }
  if (log.detailPage) {
    sheet.refresh = {
      id: log.id, version: log.detailPage.version, matched: count,
      filter: resultFilter.value, keyword: keyword.value,
      successLabel: t('common.success'), failedLabel: t('common.failed')
    }
  } else {
    for (let i = 0; i < count; i++) {
      const row = log.items[localIndex(i)]
      sheet.rows.push([
        row.at,
        row.email,
        ...(steps.value.key ? [stepText(row.key), row.key?.error ?? ''] : []),
        ...(steps.value.usage ? [stepText(row.usage), row.usage?.error ?? ''] : [])
      ])
    }
  }
  exporting.value = true
  try {
    const res = await window.api.exportToXlsx(
      sheet,
      `kiro-refresh-${log.kind}-${exportStamp(new Date(log.startedAt))}.xlsx`
    )
    if (!res.success) return void message.error(res.error || t('accountTasks.exportFailed'))
    if (res.data?.saved) message.success(t('accountTasks.exportedResults', { count }))
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <!-- 层级略高于任务管理弹窗：从任务管理里打开时要盖在它上面 -->
  <a-modal
    :open="!!logStore.detailId"
    width="min(1200px, calc(100vw - 64px))"
    :footer="null"
    centered
    :z-index="1010"
    :body-style="REFRESH_TABLE_BODY_STYLE"
    @cancel="logStore.closeDetail()"
  >
    <template #title>
      <span class="title">
        <ProfileOutlined />
        {{ $t('accountTasks.refreshResultTitle') }}
        <span class="muted subtitle">{{ title }}</span>
      </span>
    </template>

    <template v-if="detail">
      <div class="toolbar">
        <a-space wrap>
          <a-input-search
            v-model:value="search"
            :placeholder="$t('accountTasks.searchEmail')"
            allow-clear
            size="middle"
            style="width: 240px"
          />
          <a-radio-group v-model:value="resultFilter" size="middle" button-style="solid">
            <a-radio-button value="all">{{ $t('common.all') }} {{ total }}</a-radio-button>
            <a-radio-button value="ok">{{ $t('common.success') }} {{ okCount }}</a-radio-button>
            <a-radio-button value="fail">{{ $t('common.failed') }} {{ total - okCount }}</a-radio-button>
          </a-radio-group>
          <a-tag :color="REFRESH_STATUS_META[detail.status].color" :bordered="false">
            {{ REFRESH_STATUS_META[detail.status].text }}
          </a-tag>
          <span class="muted">{{ $t('accountTasks.plannedCount', { count: detail.total }) }}</span>
        </a-space>
        <a-tooltip :title="$t('accountTasks.exportFilteredTooltip')">
          <a-button
            size="middle"
            :loading="exporting"
            :disabled="!matched || logStore.detailLoading"
            @click="exportRows"
          >
            <template #icon><DownloadOutlined /></template>
            {{ $t('common.export') }}
          </a-button>
        </a-tooltip>
      </div>

      <div class="table-box">
        <a-table
          :columns="columns"
          :data-source="rows"
          :loading="logStore.detailLoading"
          row-key="rowId"
          size="middle"
          :pagination="{
            current: currentPage, total: matched, pageSize: DETAIL_PAGE_SIZE,
            size: 'small', showSizeChanger: false, hideOnSinglePage: true, onChange: changePage
          }"
          :scroll="{ x: 900, y: '100%' }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'at'">{{ formatDateTime(record.at) }}</template>
            <template v-else-if="column.key === 'email'">
              {{ displayLabel(record.email) }}
            </template>
            <template v-else-if="column.key === 'keyStep' || column.key === 'usageStep'">
              <span v-if="!stepOf(record as Row, column.key)" class="muted">-</span>
              <span v-else-if="stepOf(record as Row, column.key)!.ok" class="ok">{{ $t('common.success') }}</span>
              <!-- 报错可能是整页 HTML：最多显示两行，点击用 tooltip 看完整内容 -->
              <a-tooltip
                v-else
                trigger="click"
                placement="topLeft"
                :overlay-style="ERROR_TOOLTIP_OUTER_STYLE"
                :overlay-inner-style="ERROR_TOOLTIP_STYLE"
              >
                <template #title>
                  <div class="error-full">{{ stepOf(record as Row, column.key)!.error || $t('common.failed') }}</div>
                </template>
                <!-- 插值与标签写在同一行：pre-wrap 下换行缩进会被当成内容显示出来 -->
                <span class="fail error-text clamp-2" :title="$t('accountTasks.clickToViewFull')">{{ stepOf(record as Row, column.key)!.error || $t('common.failed') }}</span>
              </a-tooltip>
            </template>
          </template>
        </a-table>
      </div>
    </template>
    <div v-else-if="logStore.detailError" role="alert">
      {{ $t('logs.loadFailed') }}
      <a-button type="link" @click="logStore.detailId && logStore.openDetail(logStore.detailId)">
        {{ $t('common.retry') }}
      </a-button>
    </div>
    <a-space v-else role="status"><a-spin />{{ $t('common.loading') }}</a-space>
  </a-modal>
</template>

<style scoped src="./refreshTaskTable.css"></style>
