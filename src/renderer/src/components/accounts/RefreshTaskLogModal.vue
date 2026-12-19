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
import { now, useClock } from '@/utils/now'
import { t } from '@/i18n'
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
useClock(() => open.value && scopeLogs.value.some(log => log.status === 'running') ? 'countdown' : false)
const titleText = computed(() =>
  isKeyScope.value ? t('accountTasks.taskScopeApiKey') : t('accountTasks.taskScopeAccount')
)

/** 这一类当前是否有可终止的任务 */
const canAbort = computed(() =>
  isKeyScope.value ? keysStore.syncRunning : accountsStore.refreshTaskRunning
)
const aborting = computed(() =>
  isKeyScope.value ? keysStore.refreshAborting : accountsStore.refreshAborting
)

const loading = ref(false)

async function reload(force = true): Promise<void> {
  loading.value = true
  try {
    if (!(await logStore.load(force)) && open.value) message.error(t('logs.loadFailed'))
  } finally {
    loading.value = false
  }
}

watch(open, (value) => {
  if (value) void reload(false)
}, { immediate: true })

function durationText(log: RefreshTaskLog): string {
  const end = log.finishedAt ?? (log.status === 'running' ? now.value : undefined)
  if (!end) return '-'
  const seconds = Math.max(0, Math.round((end - log.startedAt) / 1000))
  if (seconds < 60) return t('accountTasks.durationSeconds', { seconds })
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t('accountTasks.durationMinutes', { minutes, seconds: seconds % 60 })
  return t('accountTasks.durationHours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
}

/** API Key 只有用量积分这一步，不显示密钥刷新列 */
const columns = computed(() => [
  { title: t('accountTasks.colStartedAt'), key: 'startedAt', width: 170 },
  { title: t('accountTasks.colKind'), key: 'kind', width: 180 },
  { title: t('accountTasks.colTrigger'), key: 'trigger', width: 70 },
  {
    title: isKeyScope.value ? t('accountTasks.colKeyTotal') : t('accountTasks.colAccountTotal'),
    key: 'total',
    width: 80,
    align: 'right' as const
  },
  ...(isKeyScope.value
    ? []
    : [{ title: t('accountTasks.keyStep'), key: 'keyStep', width: 120, align: 'center' as const }]),
  { title: t('accountTasks.usageStep'), key: 'usageStep', width: 120, align: 'center' as const },
  { title: t('accountTasks.colDuration'), key: 'duration', width: 120 },
  { title: t('common.status'), key: 'status', width: 130 },
  { title: t('accountTasks.colActions'), key: 'action', width: 140, fixed: 'right' as const }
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
  message.info(t('accountTasks.abortRequested'))
}

async function clearAll(): Promise<void> {
  const cleared = await logStore.clear(props.scope)
  if (cleared === null) return void message.error(t('accountTasks.clearFailed'))
  message.success(t('accountTasks.clearedTaskLogs', { count: cleared }))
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
        {{ $t('accountTasks.taskLogTitle') }}
        <span class="muted subtitle">{{ $t('accountTasks.taskLogSubtitle', { name: titleText }) }}</span>
      </span>
    </template>

    <div class="toolbar">
      <span class="muted">{{ $t('accountTasks.taskLogTotal', { count: scopeLogs.length }) }}</span>
      <a-space>
        <a-tooltip :title="$t('accountTasks.reload')">
          <a-button size="middle" :loading="loading" @click="reload()">
            <template #icon><SyncOutlined /></template>
          </a-button>
        </a-tooltip>
        <a-popconfirm
          :title="$t('accountTasks.clearTaskLogsConfirm')"
          :ok-text="$t('common.clear')"
          :cancel-text="$t('common.cancel')"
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
              {{ record.trigger === 'auto' ? $t('accountTasks.triggerAuto') : $t('accountTasks.triggerManual') }}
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
                {{ $t('common.view') }}
              </a-button>
              <template v-if="record.status === 'running' && canAbort">
                <span v-if="aborting" class="muted aborting">{{ $t('accountTasks.aborting') }}</span>
                <a-popconfirm
                  v-else
                  :title="$t('accountTasks.abortConfirm')"
                  :ok-text="$t('accountTasks.abortOk')"
                  :cancel-text="$t('common.cancel')"
                  :ok-button-props="{ danger: true }"
                  @confirm="abortTask(record)"
                >
                  <a-button type="link" size="middle" danger>{{ $t('accountTasks.abort') }}</a-button>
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
