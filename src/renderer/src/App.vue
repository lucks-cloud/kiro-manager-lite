<script setup lang="ts">
import { defineAsyncComponent, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { antdLocale, t } from '@/i18n'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import AppTitleBar from '@/components/layout/AppTitleBar.vue'
import AppTopNav from '@/components/layout/AppTopNav.vue'
import CloseConfirmModal from '@/components/common/CloseConfirmModal.vue'
import { useSettingsStore } from '@/stores/settings'
import { useAccountsStore } from '@/stores/accounts'
import { useKeysStore } from '@/stores/keys'
import { useUpdateStore } from '@/stores/update'
import { setHostVisible } from '@/utils/visibleInterval'
import { useTrayBridge } from '@/utils/tray'

const UpdateAvailableModal = defineAsyncComponent(() => import('@/components/common/UpdateAvailableModal.vue'))
const settingsStore = useSettingsStore()
const accountsStore = useAccountsStore()
const keysStore = useKeysStore()
const updateStore = useUpdateStore()
const router = useRouter()

useTrayBridge()
const offVisibility = window.api.onWindowVisibility(setHostVisible)

// kiro-manager-lite://accounts 之类的协议唤起，跳到对应页面
let offNavigate: (() => void) | undefined
// 托盘「退出程序」的确认框，避免连点托盘菜单弹出多个
let offConfirmQuit: (() => void) | undefined
let quitConfirmOpen = false

async function confirmQuit(): Promise<void> {
  if (quitConfirmOpen) return
  quitConfirmOpen = true
  try {
    const { default: Modal } = await import('ant-design-vue/es/modal')
    if (!offConfirmQuit) return
    Modal.confirm({
      title: t('app.quitTitle'),
      content: t('app.quitContent'),
      okText: t('app.quitOk'),
      okButtonProps: { type: 'primary', danger: true },
      cancelText: t('common.cancel'),
      centered: true,
      onOk: () => void window.api.quitApp(),
      afterClose: () => {
        quitConfirmOpen = false
      }
    })
  } catch (error) {
    quitConfirmOpen = false
    message.error((error as Error).message)
  }
}

onMounted(() => {
  offNavigate = window.api.onAppNavigate((target) => {
    if (router.hasRoute(target)) void router.push({ name: target })
  })
  offConfirmQuit = window.api.onConfirmQuit(confirmQuit)
  // 冷启动静默检查：缓存命中时不请求；失败不打扰用户。
  void updateStore.initialize(settingsStore.appInfo?.version ?? '')
})
onUnmounted(() => {
  offVisibility()
  offNavigate?.()
  offConfirmQuit?.()
  offConfirmQuit = undefined
  accountsStore.stopAutoRefresh()
  keysStore.stopAutoRefresh()
})

// 开关或间隔改动后重新对齐自动刷新；startAutoRefresh 是幂等的，
// 设置对象整体替换带来的无关触发不会把正在跑的倒计时清零
watch(
  () => [
    settingsStore.settings.autoRefresh,
    settingsStore.settings.autoRefreshUsage,
    settingsStore.settings.keyRefreshInterval,
    settingsStore.settings.usageRefreshInterval
  ],
  () => accountsStore.startAutoRefresh()
)

watch(
  () => [
    settingsStore.settings.autoRefreshApiKeyUsage,
    settingsStore.settings.apiKeyUsageRefreshInterval
  ],
  () => keysStore.startAutoRefresh()
)

// 原生窗口标题：带上当前版本号
watch(
  () => settingsStore.appInfo?.version,
  (version) => {
    document.title = version ? `Kiro Manager Lite v${version}` : 'Kiro Manager Lite'
  },
  { immediate: true }
)
</script>

<template>
  <a-config-provider
    :theme="settingsStore.themeConfig"
    :locale="antdLocale"
    :component-size="settingsStore.settings.componentSize"
  >
    <!-- 左右布局：侧栏 + 内容并排；上下布局：顶部导航栏在上、内容在下 -->
    <div class="app-shell" :class="{ 'layout-top': settingsStore.settings.layoutMode === 'top' }">
      <AppTopNav v-if="settingsStore.settings.layoutMode === 'top'" />
      <AppSidebar v-else />
      <div class="app-body">
        <AppTitleBar />
        <main class="app-content">
          <!-- 不使用 out-in 淡出：旧页面先消失会放大重型页面挂载时的白屏感。 -->
          <router-view />
        </main>
      </div>
    </div>
    <UpdateAvailableModal v-if="updateStore.modalOpen || updateStore.overlayOpen" />
    <CloseConfirmModal />
  </a-config-provider>
</template>
