<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  CheckCircleFilled,
  ExclamationCircleOutlined,
  LoadingOutlined
} from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import {
  useAccountsStore,
  type AccountTaskLane,
  type AccountTaskState,
  type AccountTaskType
} from '@/stores/accounts'
import { useKeysStore } from '@/stores/keys'
import { useSettingsStore } from '@/stores/settings'
import { displayEmail, displayKey, displayNote } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { confirmDanger } from '@/utils/ui'
import { useRefreshLogStore } from '@/stores/refreshLog'
import RefreshTaskDetailModal from '@/components/accounts/RefreshTaskDetailModal.vue'

const route = useRoute()
const accountsStore = useAccountsStore()
const keysStore = useKeysStore()
const settingsStore = useSettingsStore()
const { maskAccount, maskKey } = usePrivacy()

const title = computed(() => (route.meta.title as string) || '主页')

const accountTaskLabels: Record<AccountTaskType, string> = {
  'import-validation': '批量导入校验中',
  'account-key-refresh': '正在刷新账户密钥',
  'account-usage-refresh': '正在刷新账户用量与积分',
  'account-full-refresh': '正在刷新账户密钥与积分'
}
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
    title: '终止本轮刷新？',
    content: `${accountTaskLabels[task.type]}，已完成 ${task.done}/${task.total}。终止后剩下的账号本轮不再刷新，已刷新的结果会保留。`,
    okText: '终止',
    onOk: () => accountsStore.abortRefresh(lane)
  })
}

function confirmKeyAbort(): void {
  confirmDanger({
    title: '终止本轮 API Key 刷新？',
    content: `已完成 ${keysStore.usageTask.done}/${keysStore.usageTask.total}。终止后剩下的 API Key 本轮不再刷新，已刷新的结果会保留。`,
    okText: '终止',
    onOk: () => keysStore.abortRefresh()
  })
}

/*
 * 频率限制暂停的倒计时要逐秒走：全局 now 5 秒才跳一次，这里只在有暂停时开一个秒级定时器，
 * 两边都不在暂停或组件卸载就停掉，平时不额外占用。
 */
const throttleNow = ref(Date.now())
let throttleTimer: ReturnType<typeof setInterval> | null = null

function stopThrottleTimer(): void {
  if (throttleTimer) clearInterval(throttleTimer)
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
    throttleNow.value = Date.now()
    throttleTimer = setInterval(() => (throttleNow.value = Date.now()), 1000)
  },
  { immediate: true }
)
onUnmounted(stopThrottleTimer)

function countdown(until: number | null): string {
  if (!until) return ''
  return `${Math.max(0, Math.ceil((until - throttleNow.value) / 1000))}s`
}

const keyThrottleText = computed(() => countdown(keysStore.throttleUntil))

/** IDE 当前账号只在账户管理页展示，其他页面保持页头干净 */
const showIdeStatus = computed(() => route.name === 'accounts')
const showApiKeyStatus = computed(() => route.name === 'keys')

function keyLabel(entry: { key: string; note?: string }): string {
  const shownKey = displayKey(entry.key, maskKey('apiKey'))
  // 备注与 Key 一起受隐私打码约束，否则页头会把卡片上遮住的备注露出来
  const note = displayNote(entry.note, maskKey('note'))
  return note ? `${note} · ${shownKey}` : shownKey
}

const effectiveKeyLabel = computed(() => {
  const entry = keysStore.effectiveKey
  return entry ? keyLabel(entry) : null
})
const selectedKeyLabel = computed(() => {
  const entry = keysStore.activeKey
  return entry ? keyLabel(entry) : null
})
const gatewayStatusLoaded = computed(() => keysStore.status !== null)
const gatewayEnabled = computed(() => keysStore.status?.enabled ?? keysStore.data.enabled)
/**
 * 接管判定统一用 ideTakenOver：只看 endpointsBound 会在 Kiro IDE 回写清空 settings.json 后
 * 把正常转发误报成异常（IDE 内存里仍持有本地端点，请求照旧走网关）。
 */
const gatewayOwnsIde = computed(() => keysStore.status?.ideTakenOver === true)

async function detectCurrentApiKey(): Promise<void> {
  const error = await keysStore.detectCurrentApiKey()
  if (error) message.error(error)
}

/** 账号展示名：昵称被打码时不显示昵称，邮箱按设置打码 */
function accountLabel(account: { email: string; nickname?: string }): string {
  const email = displayEmail(account.email, maskAccount('email'))
  if (!account.nickname || maskAccount('nickname')) return email
  return `${account.nickname} · ${email}`
}

const activeLabel = computed(() => {
  const account = accountsStore.activeAccount
  return account ? accountLabel(account) : null
})

const activeCliLabel = computed(() => {
  const account = accountsStore.activeAccountCli
  return account ? accountLabel(account) : null
})

const detecting = ref(false)

/** 「重新检测」同时刷新 IDE 与 Kiro CLI 两端的使用中账号 */
async function detectActiveAccounts(): Promise<void> {
  detecting.value = true
  try {
    await Promise.all([accountsStore.syncActiveFromIde(), accountsStore.syncActiveFromCli()])
  } finally {
    detecting.value = false
  }
}

/** 点检测标签：打开对应账号的详情（由 AccountsView 监听打开抽屉） */
function openActiveDetail(account: { id: string } | null): void {
  if (account) accountsStore.requestAccountDetail(account.id)
}
</script>

<template>
  <header class="app-titlebar">
    <strong>{{ title }}</strong>

    <!-- 账号任务按通道各一块（导入校验 / 密钥刷新 / 用量刷新可同时进行） -->
    <div v-for="[lane, task] in runningAccountTasks" :key="lane" class="task">
      <!-- 进度条、文字、倒计时整块可点：打开本轮的刷新结果；「终止」在外面，不受影响 -->
      <a-tooltip :title="task.logId ? '查看本轮刷新结果' : undefined">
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
        <span v-if="task.aborting" class="muted task-text">正在终止…</span>
        <a v-else class="stop-link" role="button" @click="confirmAbort(lane, task)">终止</a>
      </template>
    </div>

    <div v-if="keysStore.usageTask.running" class="task">
      <a-tooltip :title="keyRunningLogId ? '查看本轮刷新结果' : undefined">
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
            正在刷新API Key用量 {{ keysStore.usageTask.done }}/{{ keysStore.usageTask.total }}
            <span v-if="keyThrottleText" class="freeze throttle">
              <LoadingOutlined />
              {{ keyThrottleText }}
            </span>
          </span>
        </div>
      </a-tooltip>
      <span v-if="keysStore.refreshAborting" class="muted task-text">正在终止…</span>
      <a v-else class="stop-link" role="button" @click="confirmKeyAbort">终止</a>
    </div>

    <span class="toolbar-spacer" />

    <template v-if="showIdeStatus">
      <!-- 匹配到账号的标签可点击，打开对应账号的详情 -->
      <a-tag
        v-if="activeLabel"
        color="green"
        style="margin: 0; cursor: pointer"
        title="点击查看该账号详情"
        @click="openActiveDetail(accountsStore.activeAccount)"
      >
        <CheckCircleFilled /> IDE：{{ activeLabel }}
      </a-tag>
      <a-tag v-else style="margin: 0">
        <ExclamationCircleOutlined /> IDE 未匹配到账号
      </a-tag>
      <a-tag
        v-if="activeCliLabel"
        color="blue"
        style="margin: 0; cursor: pointer"
        title="点击查看该账号详情"
        @click="openActiveDetail(accountsStore.activeAccountCli)"
      >
        <CheckCircleFilled /> Kiro CLI：{{ activeCliLabel }}
      </a-tag>
      <a-tag v-else style="margin: 0">
        <ExclamationCircleOutlined /> Kiro CLI 未匹配到账号
      </a-tag>
      <a-button size="small" :loading="detecting" @click="detectActiveAccounts">重新检测</a-button>
    </template>

    <template v-if="showApiKeyStatus">
      <a-tag v-if="effectiveKeyLabel" color="green" style="margin: 0">
        <CheckCircleFilled /> 当前 API Key：{{ effectiveKeyLabel }}
      </a-tag>
      <a-tag v-else-if="!gatewayStatusLoaded" style="margin: 0">
        <ExclamationCircleOutlined /> 正在检测 API Key 网关
      </a-tag>
      <a-tag v-else-if="gatewayOwnsIde && selectedKeyLabel" color="gold" style="margin: 0">
        <ExclamationCircleOutlined /> 当前 API Key：{{ selectedKeyLabel }}（等待 IDE 请求确认）
      </a-tag>
      <a-tag v-else-if="gatewayOwnsIde" color="gold" style="margin: 0">
        <ExclamationCircleOutlined /> 网关已接管 IDE，但尚未选择 API Key
      </a-tag>
      <a-tag v-else-if="gatewayEnabled && selectedKeyLabel" color="orange" style="margin: 0">
        <ExclamationCircleOutlined /> 已选择 API Key：{{ selectedKeyLabel }}；IDE 接管状态异常
      </a-tag>
      <a-tag v-else-if="gatewayEnabled" color="orange" style="margin: 0">
        <ExclamationCircleOutlined /> API Key 网关已开启，但 IDE 端点未接管
      </a-tag>
      <a-tag v-else style="margin: 0">
        <ExclamationCircleOutlined /> API Key 网关未开启
      </a-tag>
      <a-button size="small" :loading="keysStore.detecting" @click="detectCurrentApiKey">
        重新检测
      </a-button>
    </template>

    <!-- 刷新结果弹窗全局只挂这一份，任务管理里的「查看」也打开它 -->
    <RefreshTaskDetailModal />
  </header>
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
