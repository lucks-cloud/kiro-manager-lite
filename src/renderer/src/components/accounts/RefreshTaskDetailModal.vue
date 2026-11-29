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
import { kindSteps, useRefreshLogStore, type RefreshSteps } from '@/stores/refreshLog'
import { usePrivacy } from '@/composables/usePrivacy'
import { formatDateTime } from '@/utils/format'
import { displayEmail, displayKey } from '@/utils/display'
import { exportStamp } from '@/utils/transfer'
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

/** 从 store 里取，进行中的任务会实时追加结果 */
const detail = computed(
  () => logStore.logs.find((log) => log.id === logStore.detailId) ?? null
)
const steps = computed(() => (detail.value ? kindSteps(detail.value.kind) : { key: true, usage: true }))

const search = ref('')
const resultFilter = ref<'all' | 'ok' | 'fail'>('all')

// 每次打开新的任务都从「全部」开始
watch(
  () => logStore.detailId,
  () => {
    search.value = ''
    resultFilter.value = 'all'
  }
)

/** 条目自带的 key 字段是密钥刷新结果，表格行 id 另用 rowId */
type Row = RefreshTaskItem & { rowId: string; steps: RefreshSteps }

const rows = computed<Row[]>(() => {
  const log = detail.value
  if (!log) return []
  // 最新的在最上面；rowId 用原始下标，进行中追加新结果时已有行的 id 不变
  const result: Row[] = []
  for (let index = log.items.length - 1; index >= 0; index--) {
    const item = log.items[index]
    result.push({ ...item, rowId: `${index}`, steps: { key: item.key, usage: item.usage } })
  }
  return result
})

const okCount = computed(() => rows.value.filter((row) => row.ok).length)

const filteredRows = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  return rows.value.filter((row) => {
    if (resultFilter.value === 'ok' && !row.ok) return false
    if (resultFilter.value === 'fail' && row.ok) return false
    return !keyword || row.email.toLowerCase().includes(keyword)
  })
})

const columns = computed(() => [
  { title: '时间', key: 'at', width: 170 },
  {
    title: detail.value?.kind === 'apikey' ? '邮箱 / API Key' : '邮箱',
    key: 'email',
    width: 260,
    ellipsis: true
  },
  ...(steps.value.key ? [{ title: '密钥刷新', key: 'keyStep' }] : []),
  ...(steps.value.usage ? [{ title: '用量积分刷新', key: 'usageStep' }] : [])
])

const title = computed(() => {
  const log = detail.value
  if (!log) return ''
  return `${REFRESH_KIND_TEXT[log.kind]} · ${log.trigger === 'auto' ? '自动' : '手动'} · ${formatDateTime(log.startedAt)}`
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
  return columnKey === 'keyStep' ? row.steps.key : row.steps.usage
}

const exporting = ref(false)

function stepText(step?: RefreshStepResult): string {
  if (!step) return '-'
  return step.ok ? '成功' : '失败'
}

/** 导出当前筛选结果；邮箱按原文导出，不受隐私打码影响 */
async function exportRows(): Promise<void> {
  const log = detail.value
  if (!log || !filteredRows.value.length || exporting.value) return
  const sheet: XlsxSheet = {
    name: '刷新结果',
    columns: [
      { title: '时间', width: 21, format: 'datetime' },
      { title: '邮箱', width: 36 },
      ...(steps.value.key
        ? [
            { title: '密钥刷新', width: 10 },
            { title: '密钥刷新失败原因', width: 60 }
          ]
        : []),
      ...(steps.value.usage
        ? [
            { title: '用量积分刷新', width: 12 },
            { title: '用量积分刷新失败原因', width: 60 }
          ]
        : [])
    ],
    rows: filteredRows.value.map((row) => [
      row.at,
      row.email,
      ...(steps.value.key ? [stepText(row.steps.key), row.steps.key?.error ?? ''] : []),
      ...(steps.value.usage ? [stepText(row.steps.usage), row.steps.usage?.error ?? ''] : [])
    ])
  }
  exporting.value = true
  try {
    const res = await window.api.exportToXlsx(
      sheet,
      `kiro-refresh-${log.kind}-${exportStamp(new Date(log.startedAt))}.xlsx`
    )
    if (!res.success) return void message.error(res.error || '导出失败')
    if (res.data?.saved) message.success(`已导出 ${sheet.rows.length} 条结果`)
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <!-- 层级略高于任务管理弹窗：从任务管理里打开时要盖在它上面 -->
  <a-modal
    :open="!!detail"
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
        刷新结果
        <span class="muted subtitle">{{ title }}</span>
      </span>
    </template>

    <template v-if="detail">
      <div class="toolbar">
        <a-space wrap>
          <a-input-search
            v-model:value="search"
            placeholder="搜索邮箱"
            allow-clear
            size="middle"
            style="width: 240px"
          />
          <a-radio-group v-model:value="resultFilter" size="middle" button-style="solid">
            <a-radio-button value="all">全部 {{ rows.length }}</a-radio-button>
            <a-radio-button value="ok">成功 {{ okCount }}</a-radio-button>
            <a-radio-button value="fail">失败 {{ rows.length - okCount }}</a-radio-button>
          </a-radio-group>
          <a-tag :color="REFRESH_STATUS_META[detail.status].color" :bordered="false">
            {{ REFRESH_STATUS_META[detail.status].text }}
          </a-tag>
          <span class="muted">计划 {{ detail.total }} 个</span>
        </a-space>
        <a-tooltip title="导出当前筛选结果为 Excel">
          <a-button
            size="middle"
            :loading="exporting"
            :disabled="!filteredRows.length"
            @click="exportRows"
          >
            <template #icon><DownloadOutlined /></template>
            导出
          </a-button>
        </a-tooltip>
      </div>

      <div class="table-box">
        <a-table
          :columns="columns"
          :data-source="filteredRows"
          row-key="rowId"
          size="middle"
          :pagination="{ pageSize: 50, size: 'small', showSizeChanger: false, hideOnSinglePage: true }"
          :scroll="{ x: 900, y: '100%' }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'at'">{{ formatDateTime(record.at) }}</template>
            <template v-else-if="column.key === 'email'">
              {{ displayLabel(record.email) }}
            </template>
            <template v-else-if="column.key === 'keyStep' || column.key === 'usageStep'">
              <span v-if="!stepOf(record as Row, column.key)" class="muted">-</span>
              <span v-else-if="stepOf(record as Row, column.key)!.ok" class="ok">成功</span>
              <!-- 报错可能是整页 HTML：最多显示两行，点击用 tooltip 看完整内容 -->
              <a-tooltip
                v-else
                trigger="click"
                placement="topLeft"
                :overlay-style="ERROR_TOOLTIP_OUTER_STYLE"
                :overlay-inner-style="ERROR_TOOLTIP_STYLE"
              >
                <template #title>
                  <div class="error-full">{{ stepOf(record as Row, column.key)!.error || '失败' }}</div>
                </template>
                <!-- 插值与标签写在同一行：pre-wrap 下换行缩进会被当成内容显示出来 -->
                <span class="fail error-text clamp-2" title="点击查看完整内容">{{ stepOf(record as Row, column.key)!.error || '失败' }}</span>
              </a-tooltip>
            </template>
          </template>
        </a-table>
      </div>
    </template>
  </a-modal>
</template>

<style scoped src="./refreshTaskTable.css"></style>
