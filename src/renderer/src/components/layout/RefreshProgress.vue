<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { LoadingOutlined } from '@ant-design/icons-vue'
import { visibleInterval } from '@/utils/visibleInterval'
import { useRefreshLogStore } from '@/stores/refreshLog'
import { confirmDanger } from '@/utils/ui'
import { t } from '@/i18n'
import {
  useAccountsStore,
  type AccountTaskLane,
  type AccountTaskState,
  type AccountTaskType
} from '@/stores/accounts'
import { useKeysStore } from '@/stores/keys'

const accountsStore = useAccountsStore()
const keysStore = useKeysStore()
const accountTaskLabels = computed<Record<AccountTaskType, string>>(() => ({
  'import-validation': t('app.taskImportValidation'),
  'account-key-refresh': t('app.taskKeyRefresh'),
  'account-usage-refresh': t('app.taskUsageRefresh'),
  'account-full-refresh': t('app.taskFullRefresh')
}))
/** 正在跑的账号任务，按通道各一块：导入校验、密钥刷新、用量刷新可以同时进行 */
const runningAccountTasks = computed(() =>
  (Object.entries(accountsStore.tasks) as [AccountTaskLane, AccountTaskState][]).filter(
    ([, task]) => task.running
  )
)

const refreshLog = useRefreshLogStore()

const keyRunningLogId = computed(() =>
  keysStore.syncRunning ? (refreshLog.runningApiKeyLog?.id ?? null) : null
)

function openDetail(id: string | null): void {
  if (id) refreshLog.openDetail(id)
}

/** 终止某条通道的账号刷新：已发出的请求会等它返回，之后不再开始新的账号 */
function confirmAbort(lane: AccountTaskLane, task: AccountTaskState): void {
  if (lane === 'import') return
  confirmDanger({
    title: t('app.abortRefreshTitle'),
    content: t('app.abortRefreshContent', {
      task: accountTaskLabels.value[task.type],
      done: task.done,
      total: task.total
    }),
    okText: t('app.taskAbort'),
    onOk: () => accountsStore.abortRefresh(lane)
  })
}

function confirmKeyAbort(): void {
  confirmDanger({
    title: t('app.abortKeyRefreshTitle'),
    content: t('app.abortKeyRefreshContent', {
      done: keysStore.usageTask.done,
      total: keysStore.usageTask.total
    }),
    okText: t('app.taskAbort'),
    onOk: () => keysStore.abortRefresh()
  })
}

/*
 * 频率限制暂停的倒计时要逐秒走：全局 now 5 秒才跳一次，这里只在有暂停时开一个秒级定时器，
 * 两边都不在暂停或组件卸载就停掉，平时不额外占用。
 */
const throttleNow = ref(Date.now())
let throttleTimer: (() => void) | null = null

function stopThrottleTimer(): void {
  throttleTimer?.()
  throttleTimer = null
}

watch(
  () => [
    accountsStore.tasks.key.throttleUntil,
    accountsStore.tasks.usage.throttleUntil,
    keysStore.throttleUntil
  ],
  (untils) => {
    stopThrottleTimer()
    if (untils.every((until) => !until)) return
    throttleTimer = visibleInterval(() => (throttleNow.value = Date.now()), 1000)
  },
  { immediate: true }
)
onUnmounted(stopThrottleTimer)

function countdown(until: number | null): string {
  if (!until) return ''
  return `${Math.max(0, Math.ceil((until - throttleNow.value) / 1000))}s`
}

const keyThrottleText = computed(() => countdown(keysStore.throttleUntil))
</script>

<template>
  <!-- 账号任务按通道各一块（导入校验 / 密钥刷新 / 用量刷新可同时进行） -->
  <div v-for="[lane, task] in runningAccountTasks" :key="lane" class="task">
    <!-- 进度条、文字、倒计时整块可点：打开本轮的刷新结果；「终止」在外面，不受影响 -->
    <a-tooltip :title="task.logId ? $t('app.taskViewResult') : undefined">
      <div
        class="task-main"
        :class="{ clickable: !!task.logId }"
        :role="task.logId ? 'button' : undefined"
        @click="openDetail(task.logId)"
      >
        <a-progress
          :percent="Math.round((task.done / Math.max(1, task.total)) * 100)"
          :show-info="false"
          size="small"
          class="task-bar"
        />
        <span class="muted task-text">
          {{ accountTaskLabels[task.type] }} {{ task.done }}/{{ task.total }}
          <span v-if="countdown(task.throttleUntil)" class="freeze throttle">
            <LoadingOutlined />
            {{ countdown(task.throttleUntil) }}
          </span>
        </span>
      </div>
    </a-tooltip>
    <template v-if="lane !== 'import'">
      <span v-if="task.aborting" class="muted task-text">{{ $t('app.taskAborting') }}</span>
      <a v-else class="stop-link" role="button" @click="confirmAbort(lane, task)">{{ $t('app.taskAbort') }}</a>
    </template>
  </div>

  <div v-if="keysStore.usageTask.running" class="task">
    <a-tooltip :title="keyRunningLogId ? $t('app.taskViewResult') : undefined">
      <div
        class="task-main"
        :class="{ clickable: !!keyRunningLogId }"
        :role="keyRunningLogId ? 'button' : undefined"
        @click="openDetail(keyRunningLogId)"
      >
        <a-progress
          :percent="Math.round((keysStore.usageTask.done / Math.max(1, keysStore.usageTask.total)) * 100)"
          :show-info="false"
          size="small"
          class="task-bar"
        />
        <span class="muted task-text">
          {{ $t('app.taskApiKeyUsageRefresh') }} {{ keysStore.usageTask.done }}/{{ keysStore.usageTask.total }}
          <span v-if="keyThrottleText" class="freeze throttle">
            <LoadingOutlined />
            {{ keyThrottleText }}
          </span>
        </span>
      </div>
    </a-tooltip>
    <span v-if="keysStore.refreshAborting" class="muted task-text">{{ $t('app.taskAborting') }}</span>
    <a v-else class="stop-link" role="button" @click="confirmKeyAbort">{{ $t('app.taskAbort') }}</a>
  </div>
</template>

<style scoped>
/*
 * 进度条、文字、倒计时、终止统一按中线对齐：子项都用 flex 居中、行高 1，
 * 避免 a-progress 自带的行高和行内元素的基线把它们错开。
 */
.task {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  line-height: 1;
}
.task-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 6px;
  margin: -4px -6px;
  border-radius: 6px;
  line-height: 1;
}
.task-main.clickable {
  cursor: pointer;
  transition: background-color 0.2s;
}
.task-main.clickable:hover {
  background: var(--kal-block-bg, rgba(0, 0, 0, 0.04));
}
.task-bar {
  display: flex;
  align-items: center;
  width: 90px;
  margin: 0;
  line-height: 1;
}
.task-bar :deep(.ant-progress-outer) {
  display: flex;
  align-items: center;
}
.task-text {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}
.throttle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 4px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.throttle :deep(.anticon) {
  display: inline-flex;
  font-size: 12px;
}
.stop-link {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  color: #ff4d4f;
  cursor: pointer;
}
.stop-link:hover {
  color: #ff7875;
}
/* 频率限制的等待是预期内的，用警示色而不是红色 */
.freeze {
  color: #faad14;
}
</style>
