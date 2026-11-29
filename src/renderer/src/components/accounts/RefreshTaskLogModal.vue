<script setup lang="ts">
/**
 * 刷新任务管理：列出最近 30 次手动 / 自动刷新任务。
 * scope 为 account 时是账号刷新（密钥、用量积分各占一列），为 apikey 时是 API Key 的用量刷新。
 * 列里绿色为成功数、红色为失败数；点「查看」打开逐条结果
 * （RefreshTaskDetailModal，全局挂在标题栏组件里）。
 */
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { DeleteOutlined, ProfileOutlined, SyncOutlined } from '@ant-design/icons-vue'
import { kindSteps, useRefreshLogStore } from '@/stores/refreshLog'
import { useAccountsStore } from '@/stores/accounts'
import { useKeysStore } from '@/stores/keys'
import { formatDateTime } from '@/utils/format'
import { now } from '@/utils/now'
import {
  REFRESH_KIND_TEXT,
  REFRESH_STATUS_META,
  REFRESH_TABLE_BODY_STYLE
} from '@/components/accounts/refreshTaskMeta'
import type { RefreshStepCount, RefreshTaskLog, RefreshTaskScope } from '@shared/types'

const props = withDefaults(defineProps<{ scope?: RefreshTaskScope }>(), { scope: 'account' })
const open = defineModel<boolean>('open', { default: false })

const logStore = useRefreshLogStore()
const accountsStore = useAccountsStore()
const keysStore = useKeysStore()

const isKeyScope = computed(() => props.scope === 'apikey')
const scopeLogs = computed(() => logStore.logsOf(props.scope))
const titleText = computed(() => (isKeyScope.value ? 'API Key 刷新任务' : '账号刷新任务'))

/** 这一类当前是否有可终止的任务 */
const canAbort = computed(() =>
  isKeyScope.value ? keysStore.syncRunning : accountsStore.refreshTaskRunning
)
const aborting = computed(() =>
  isKeyScope.value ? keysStore.refreshAborting : accountsStore.refreshAborting
)

const loading = ref(false)

async function reload(): Promise<void> {
  loading.value = true
  try {
    await logStore.load(true)
  } finally {
    loading.value = false
  }
}

watch(open, (value) => {
  if (value) void reload()
})

function durationText(log: RefreshTaskLog): string {
  const end = log.finishedAt ?? (log.status === 'running' ? now.value : undefined)
  if (!end) return '-'
  const seconds = Math.max(0, Math.round((end - log.startedAt) / 1000))
  if (seconds < 60) return `${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} 分 ${seconds % 60} 秒`
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`
}

/** API Key 只有用量积分这一步，不显示密钥刷新列 */
const columns = computed(() => [
  { title: '开始时间', key: 'startedAt', width: 170 },
  { title: '刷新类型', key: 'kind', width: 180 },
  { title: '触发', key: 'trigger', width: 70 },
  {
    title: isKeyScope.value ? 'Key 数' : '账号数',
    key: 'total',
    width: 80,
    align: 'right' as const
  },
  ...(isKeyScope.value
    ? []
    : [{ title: '密钥刷新', key: 'keyStep', width: 120, align: 'center' as const }]),
  { title: '用量积分刷新', key: 'usageStep', width: 120, align: 'center' as const },
  { title: '耗时', key: 'duration', width: 120 },
  { title: '状态', key: 'status', width: 130 },
  { title: '操作', key: 'action', width: 140, fixed: 'right' as const }
])

/** 某一步的成功 / 失败数；这类任务不含这一步时返回 null，显示为「-」 */
function stepCell(log: RefreshTaskLog, columnKey: unknown): RefreshStepCount | null {
  const step = columnKey === 'keyStep' ? 'key' : 'usage'
  return kindSteps(log.kind)[step] ? log[`${step}Count`] : null
}

/**
 * 终止这条「进行中」日志对应的任务：账号刷新按日志类型找到它所在的通道（密钥 / 用量各一条）。
 * 关闭软件或重新加载页面留下的残留已在加载时改成「已中止」，不会出现在这里。
 */
function abortTask(log: RefreshTaskLog): void {
  if (isKeyScope.value) keysStore.abortRefresh()
  else accountsStore.abortRefresh(log.kind === 'usage' ? 'usage' : 'key')
  message.info('已请求终止，等手上的请求返回后停止')
}

async function clearAll(): Promise<void> {
  const cleared = await logStore.clear(props.scope)
  message.success(`已清空 ${cleared} 条任务日志`)
}
</script>

<template>
  <a-modal
    v-model:open="open"
    width="min(1240px, calc(100vw - 48px))"
    :footer="null"
    centered
    :body-style="REFRESH_TABLE_BODY_STYLE"
  >
    <template #title>
      <span class="title">
        <ProfileOutlined />
        任务管理
        <span class="muted subtitle">保留最近 30 次{{ titleText }}</span>
      </span>
    </template>

    <div class="toolbar">
      <span class="muted">共 {{ scopeLogs.length }} 条</span>
      <a-space>
        <a-tooltip title="重新读取">
          <a-button size="middle" :loading="loading" @click="reload">
            <template #icon><SyncOutlined /></template>
          </a-button>
        </a-tooltip>
        <a-popconfirm
          title="清空全部任务日志？进行中的任务会保留。"
          ok-text="清空"
          cancel-text="取消"
          @confirm="clearAll"
        >
          <a-button size="middle" danger :disabled="!scopeLogs.length">
            <template #icon><DeleteOutlined /></template>
          </a-button>
        </a-popconfirm>
      </a-space>
    </div>

    <div class="table-box">
      <a-table
        :columns="columns"
        :data-source="scopeLogs"
        :loading="loading"
        row-key="id"
        size="middle"
        :pagination="false"
        :scroll="{ x: 1100, y: '100%' }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'startedAt'">{{ formatDateTime(record.startedAt) }}</template>
          <template v-else-if="column.key === 'kind'">
            {{ REFRESH_KIND_TEXT[(record as RefreshTaskLog).kind] }}
          </template>
          <template v-else-if="column.key === 'trigger'">
            <a-tag :color="record.trigger === 'auto' ? 'blue' : 'purple'" :bordered="false">
              {{ record.trigger === 'auto' ? '自动' : '手动' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'total'">{{ record.total }}</template>
          <template v-else-if="column.key === 'keyStep' || column.key === 'usageStep'">
            <span v-if="!stepCell(record as RefreshTaskLog, column.key)" class="muted">-</span>
            <span v-else>
              <span class="ok">{{ stepCell(record as RefreshTaskLog, column.key)!.ok }}</span>
              <span class="sep">/</span>
              <span class="fail">{{ stepCell(record as RefreshTaskLog, column.key)!.fail }}</span>
            </span>
          </template>
          <template v-else-if="column.key === 'duration'">
            {{ durationText(record as RefreshTaskLog) }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag
              :color="REFRESH_STATUS_META[(record as RefreshTaskLog).status].color"
              :bordered="false"
            >
              {{ REFRESH_STATUS_META[(record as RefreshTaskLog).status].text }}
              <template v-if="record.status === 'running'">
                {{ record.success + record.failed }}/{{ record.total }}
              </template>
            </a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="middle" @click="logStore.openDetail(record.id)">
                查看
              </a-button>
              <template v-if="record.status === 'running' && canAbort">
                <span v-if="aborting" class="muted aborting">正在终止…</span>
                <a-popconfirm
                  v-else
                  title="终止本轮刷新？剩下的账号本轮不再刷新。"
                  ok-text="终止"
                  cancel-text="取消"
                  :ok-button-props="{ danger: true }"
                  @confirm="abortTask(record)"
                >
                  <a-button type="link" size="middle" danger>中止</a-button>
                </a-popconfirm>
              </template>
            </a-space>
          </template>
        </template>
      </a-table>
    </div>
  </a-modal>
</template>

<style scoped src="./refreshTaskTable.css"></style>
