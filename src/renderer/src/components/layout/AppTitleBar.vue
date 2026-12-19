<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { useRoute } from 'vue-router'
import { CheckCircleFilled, ExclamationCircleOutlined } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import { useAccountsStore } from '@/stores/accounts'
import { useKeysStore } from '@/stores/keys'
import { displayEmail, displayKey, displayNote } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { useRefreshLogStore } from '@/stores/refreshLog'
import { findTool } from '@/components/tools/registry'
import { t } from '@/i18n'

const RefreshTaskDetailModal = defineAsyncComponent(() => import('@/components/accounts/RefreshTaskDetailModal.vue'))
const route = useRoute()
const accountsStore = useAccountsStore()
const keysStore = useKeysStore()
const { maskAccount, maskKey } = usePrivacy()

const title = computed(() => {
  const { titleKey, toolId } = route.meta
  if (titleKey) return t(titleKey)
  return findTool(toolId)?.title || t('app.navHome')
})

const refreshLog = useRefreshLogStore()
const RefreshProgress = defineAsyncComponent(() => import('./RefreshProgress.vue'))
const hasProgress = computed(() =>
  keysStore.usageTask.running || Object.values(accountsStore.tasks).some(task => task.running)
)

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

    <RefreshProgress v-if="hasProgress" />

    <span class="toolbar-spacer" />

    <template v-if="showIdeStatus">
      <!-- 匹配到账号的标签可点击，打开对应账号的详情 -->
      <a-tag
        v-if="activeLabel"
        color="green"
        style="margin: 0; cursor: pointer"
        :title="$t('app.viewAccountDetail')"
        @click="openActiveDetail(accountsStore.activeAccount)"
      >
        <CheckCircleFilled /> {{ $t('app.ideAccount', { account: activeLabel }) }}
      </a-tag>
      <a-tag v-else style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.ideNoMatch') }}
      </a-tag>
      <a-tag
        v-if="activeCliLabel"
        color="blue"
        style="margin: 0; cursor: pointer"
        :title="$t('app.viewAccountDetail')"
        @click="openActiveDetail(accountsStore.activeAccountCli)"
      >
        <CheckCircleFilled /> {{ $t('app.cliAccount', { account: activeCliLabel }) }}
      </a-tag>
      <a-tag v-else style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.cliNoMatch') }}
      </a-tag>
      <a-button size="small" :loading="detecting" @click="detectActiveAccounts">{{ $t('app.redetect') }}</a-button>
    </template>

    <template v-if="showApiKeyStatus">
      <a-tag v-if="effectiveKeyLabel" color="green" style="margin: 0">
        <CheckCircleFilled /> {{ $t('app.currentApiKey', { key: effectiveKeyLabel }) }}
      </a-tag>
      <a-tag v-else-if="!gatewayStatusLoaded" style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.gatewayDetecting') }}
      </a-tag>
      <a-tag v-else-if="gatewayOwnsIde && selectedKeyLabel" color="gold" style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.currentApiKeyPending', { key: selectedKeyLabel }) }}
      </a-tag>
      <a-tag v-else-if="gatewayOwnsIde" color="gold" style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.gatewayNoKey') }}
      </a-tag>
      <a-tag v-else-if="gatewayEnabled && selectedKeyLabel" color="orange" style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.selectedKeyTakeoverError', { key: selectedKeyLabel }) }}
      </a-tag>
      <a-tag v-else-if="gatewayEnabled" color="orange" style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.gatewayNotTakenOver') }}
      </a-tag>
      <a-tag v-else style="margin: 0">
        <ExclamationCircleOutlined /> {{ $t('app.gatewayOff') }}
      </a-tag>
      <a-button size="small" :loading="keysStore.detecting" @click="detectCurrentApiKey">
        {{ $t('app.redetect') }}
      </a-button>
    </template>

    <!-- 刷新结果弹窗全局只挂这一份，任务管理里的「查看」也打开它 -->
    <RefreshTaskDetailModal v-if="refreshLog.detailId" />
  </header>
</template>
