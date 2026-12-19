<script setup lang="ts">
/**
 * 大模型网关 · API反代页。
 *
 * 客户端里写的是本机转发服务的地址和各自的本机 Key，请求经本应用原样转给供应商（第三方模型中转站），
 * 所以每个请求都有日志。这一页有四块：供应商管理与本机转发服务的状态、一键接入（与本地反代共用面板）、
 * 请求日志。本地反代的参数卡片、按账号消耗在这里都没有意义，不放。
 */
import { computed, defineAsyncComponent, onBeforeMount, onMounted, onUnmounted, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { HolderOutlined, PoweroffOutlined, ApiOutlined, GlobalOutlined, PlusOutlined } from '@ant-design/icons-vue'
import { t } from '@/i18n'
import { useRelayStore } from '@/stores/relay'
import { useProxyStore } from '@/stores/proxy'
import { usePrivacy } from '@/composables/usePrivacy'
import { displayNote } from '@/utils/display'
import { useCardOrder } from '@/composables/useCardOrder'
import { confirmDanger, confirmDelete } from '@/utils/ui'
import { useNearby } from '@/components/proxy/deferredLog'
import RelayProviderActions from '@/components/relay/RelayProviderActions.vue'
import RelayLogCard from '@/components/relay/RelayLogCard.vue'
import { RELAY_PROTOCOLS } from '@shared/relayModels'
import { RELAY_PROTOCOL_LABEL } from '@/components/proxy/clientMeta'
import { latencyDetail, latencyLevel, latencyText, siteLabel } from '@/components/relay/relayFormat'
import type { RelayProvider } from '@shared/types'

const ClientSetupPanel = defineAsyncComponent(() => import('@/components/proxy/ClientSetupPanel.vue'))
const RelayProviderDetailDrawer = defineAsyncComponent(() => import('@/components/relay/RelayProviderDetailDrawer.vue'))
const ModelListModal = defineAsyncComponent(() => import('@/components/common/ModelListModal.vue'))
const RelayProviderModal = defineAsyncComponent(() => import('@/components/relay/RelayProviderModal.vue'))

const relayStore = useRelayStore()
const proxyStore = useProxyStore()
// Wait for the provider list to determine the panel's position first.
const showClients = useNearby('clientAnchor', () => relayStore.loading)
/** 备注里常写用途、购买渠道，与 API Key 的备注同一套打码范围 */
const { maskKey } = usePrivacy()

const { press, dragging, guardClick } = useCardOrder(ids => relayStore.reorder(ids))

function confirmClose(): void {
  confirmDanger({
    title: t('relay.closeRelay'),
    content: t('relay.closeConfirm'),
    okText: t('relay.closeRelay'),
    onOk: relayStore.closeRelay,
    okButtonProps: { type: 'primary', danger: true }
  })
}

const providers = computed(() => relayStore.providers)
// 只保存 ID，编辑、切换和删除后始终读取最新状态。
const detailProviderId = ref<string | null>(null)
// Provider details also show the connected-client list. Opening a drawer
// must work before the user has reached the client panel.
watch(detailProviderId, id => {
  if (id && !showClients.value) void proxyStore.ensureClients()
})
const detailProvider = computed(() => providers.value.find(p => p.id === detailProviderId.value))
const providerActions = { select: makeCurrent, turnOff: confirmClose, edit: openEdit, remove: removeProvider }
const modelProviderId = ref<string | null>(null)
const modelProvider = computed(() => providers.value.find(p => p.id === modelProviderId.value))

let stopSubscribe: (() => void) | undefined
onBeforeMount(() => {
  // 转发服务的状态与新日志都是主进程推过来的，页面开着就一直接着
  stopSubscribe = relayStore.subscribe()
})
let disposed = false
onMounted(async () => {
  await Promise.all([relayStore.load(), relayStore.loadServer()])
  // If no provider is selected and the listener is down, the Close button
  // depends on an existing connection even while the panel is out of view.
  if (!disposed && !showClients.value && providers.value.length && !relayStore.current &&
      !relayStore.server.disabled && !relayStore.server.running) {
    await proxyStore.ensureClients()
  }
})
onUnmounted(() => {
  disposed = true
  stopSubscribe?.()
})

// ============ 本机转发服务 ============

/** 还没有供应商时服务不起（不白占端口），这时不算出错 */
const serverBadge = computed(() => {
  const server = relayStore.server
  if (server.running) return { status: 'success' as const, text: t('relay.serverRunning') }
  if (server.disabled) return { status: 'default' as const, text: t('relay.serverStopped') }
  if (server.error) return { status: 'error' as const, text: t('relay.serverStopped') }
  return { status: 'default' as const, text: t('relay.serverIdle') }
})

/** 接着 API反代的客户端：改端口后它们要重新写入 */
const relayClientCount = computed(() => proxyStore.clients.filter((c) => c.connectedTo?.kind === 'relay').length)

const portOpen = ref(false)
const portValue = ref<number | null>(null)

const checkingPort = ref(false)
async function openPort(): Promise<void> {
  if (checkingPort.value) return
  // Changing the port may invalidate clients even before the panel appears.
  checkingPort.value = true
  try {
    await proxyStore.ensureClients()
  } finally {
    checkingPort.value = false
  }
  if (disposed) return
  portValue.value = relayStore.server.port
  portOpen.value = true
}

async function savePort(): Promise<void> {
  const port = portValue.value
  if (!port) return
  if (port === relayStore.server.port && relayStore.server.running) {
    portOpen.value = false
    return
  }
  if (!(await relayStore.setPort(port))) return
  portOpen.value = false
  if (relayClientCount.value) message.warning(t('relay.portSavedReapply', { port, count: relayClientCount.value }))
  else message.success(t('relay.portSaved', { port }))
}

/** 协议标签按固定顺序排，和表单里的勾选框一致 */
function protocolsOf(provider: RelayProvider): string[] {
  return RELAY_PROTOCOLS.filter((p) => provider.protocols.includes(p)).map((p) => RELAY_PROTOCOL_LABEL[p])
}

function noteOf(provider: RelayProvider): string {
  return displayNote(provider.note, maskKey('note'))
}

function openSite(url: string): void {
  void window.api.openExternal(url)
}

// ============ 新建 / 编辑 ============
const formOpen = ref(false)
const editing = ref<RelayProvider | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(provider: RelayProvider): void {
  editing.value = provider
  formOpen.value = true
}

// ============ 设为当前 / 删除 ============

/**
 * 换当前供应商只改「一键写入写谁」，不动任何客户端的配置；
 * 有客户端接的是别的供应商时要提醒一句，否则用户会以为切过去就生效了。
 */
async function makeCurrent(provider: RelayProvider): Promise<void> {
  if (relayStore.server.disabled && !(await relayStore.startServer())) return
  if (!(await relayStore.setCurrent(provider.id))) return
  const stale = proxyStore.clients.some(
    (c) => c.connectedTo?.kind === 'relay' && c.connectedTo.providerId !== provider.id
  )
  if (stale) message.info(t('relay.currentSetReapply', { name: provider.name }))
  else message.success(t('relay.currentSet', { name: provider.name }))
}

function removeProvider(provider: RelayProvider): void {
  confirmDelete({
    title: t('relay.deleteConfirmTitle', { name: provider.name }),
    content: t('relay.deleteConfirmContent'),
    onOk: async () => {
      if (!(await relayStore.deleteProvider(provider.id))) return
      if (detailProviderId.value === provider.id) detailProviderId.value = null
      message.success(t('relay.providerDeleted', { name: provider.name }))
    }
  })
}
</script>

<template>
  <div class="relay-page">
    <!-- 供应商：标题行 + 一句话说明这条路怎么走，下面是供应商列表 -->
    <a-card class="tool-card" :bordered="false">
      <div class="tool-row">
        <div class="tool-main">
          <div class="tool-title">
            <ApiOutlined />
            <strong>{{ $t('relay.title') }}</strong>
            <a-tag v-if="relayStore.current" :bordered="false" color="processing">
              {{ $t('relay.currentProviderTag', { name: relayStore.current.name }) }}
            </a-tag>
          </div>
          <div class="tool-desc">{{ $t('relay.intro') }}</div>
          <!-- 本机转发服务：客户端连的就是它，没在跑时所有接 API反代的客户端都连不上 -->
          <div class="server-row">
            <span class="muted">{{ $t('relay.serverLabel') }}</span>
            <a-badge :status="serverBadge.status" :text="serverBadge.text" />
            <span class="mono server-url">{{ relayStore.server.baseUrl }}</span>
            <span class="text-actions">
              <a-button type="link" size="small" :loading="checkingPort" @click="openPort">{{ $t('relay.changePort') }}</a-button>
              <a-button
                v-if="!relayStore.server.running && providers.length"
                type="link"
                size="small"
                :loading="relayStore.busy === 'server'"
                @click="relayStore.startServer()"
              >
                {{ $t('relay.serverStart') }}
              </a-button>
            </span>
          </div>
          <div v-if="relayStore.server.error" class="server-error">{{ relayStore.server.error }}</div>
        </div>
        <a-button
          v-if="!relayStore.server.disabled && (relayStore.server.running || relayStore.current || relayClientCount)"
          danger :loading="relayStore.busy === 'close'" @click="confirmClose"
        >
          <template #icon><PoweroffOutlined /></template>
          {{ $t('relay.closeRelay') }}
        </a-button>
        <!-- 不写 size，跟随全局控件尺寸，和本地反代的「启动反代」同一级别的主操作 -->
        <a-button v-if="providers.length" type="primary" @click="openCreate">
          <template #icon><PlusOutlined /></template>
          {{ $t('relay.addProvider') }}
        </a-button>
      </div>

      <a-spin :spinning="relayStore.loading && !relayStore.loaded">
        <!-- 还没有供应商：引导先加一个，按钮放在空状态里，免得右上角和这里两个同样的按钮 -->
        <div v-if="!providers.length" class="provider-empty">
          <a-empty v-if="relayStore.loaded" :description="$t('relay.emptyProviders')">
            <a-button type="primary" @click="openCreate">
              <template #icon><PlusOutlined /></template>
              {{ $t('relay.addProvider') }}
            </a-button>
          </a-empty>
        </div>

        <div v-else class="provider-list" :class="{ ordering: dragging }">
          <div
            v-for="provider in providers"
            :key="provider.id"
            class="provider-item"
            :class="{ current: provider.id === relayStore.currentId, dragging: dragging === provider.id }"
            :data-id="provider.id"
            @pointerdown="!relayStore.busy && press($event, provider.id)"
            @click.capture="guardClick"
            @click="detailProviderId = provider.id"
          >
            <div class="pv-main">
              <div class="pv-head">
                <HolderOutlined v-if="providers.length > 1" class="muted" />
                <strong
                  class="pv-name"
                  :title="provider.name"
                  role="button"
                  aria-haspopup="dialog"
                  tabindex="0"
                  @keydown.enter.prevent="detailProviderId = provider.id"
                  @keydown.space.prevent="detailProviderId = provider.id"
                >{{ provider.name }}</strong>
                <a-tag v-if="provider.id === relayStore.currentId" :bordered="false" color="success" class="mini-tag">
                  {{ $t('relay.currentBadge') }}
                </a-tag>
              </div>
              <div class="pv-head">
                <a-tag v-for="label in protocolsOf(provider)" :key="label" :bordered="false" class="mini-tag">
                  {{ label }}
                </a-tag>
                <span v-if="noteOf(provider)" class="muted pv-note">{{ noteOf(provider) }}</span>
              </div>
              <span class="mono pv-url" :title="provider.baseUrl">{{ provider.baseUrl }}</span>
              <div class="pv-meta">
                <button
                  v-if="provider.models.length"
                  type="button"
                  class="pv-model-count"
                  aria-haspopup="dialog"
                  @click.stop="modelProviderId = provider.id"
                >
                  {{ $t('relay.modelCount', { count: provider.models.length }) }}
                </button>
                <span v-else class="muted">{{ $t('relay.noModels') }}</span>
                <a
                  v-if="provider.websiteUrl"
                  class="pv-site"
                  :title="provider.websiteUrl"
                  :href="provider.websiteUrl"
                  @click.stop.prevent="openSite(provider.websiteUrl)"
                >
                  <GlobalOutlined />
                  {{ siteLabel(provider.websiteUrl) }}
                </a>
                <a-tooltip v-if="relayStore.latency[provider.id]" :title="latencyDetail(relayStore.latency[provider.id])">
                  <span :class="['pv-latency', latencyLevel(relayStore.latency[provider.id])]">
                    {{ latencyText(relayStore.latency[provider.id]) }}
                  </span>
                </a-tooltip>
              </div>
            </div>
            <RelayProviderActions :provider="provider" compact v-on="providerActions" />
          </div>
        </div>
      </a-spin>
    </a-card>

    <!-- 一键接入：与本地反代页 同一个面板，写入的是当前供应商 -->
    <ClientSetupPanel v-if="showClients" gateway="relay" />
    <div v-else ref="clientAnchor" class="client-placeholder" aria-hidden="true" />

    <RelayLogCard />

    <RelayProviderDetailDrawer
      v-if="detailProvider"
      :provider="detailProvider"
      :protocols="detailProvider ? protocolsOf(detailProvider) : []"
      :note="detailProvider ? noteOf(detailProvider) : ''"
      @website="openSite"
      @close="detailProviderId = null"
    >
      <template #footer>
        <RelayProviderActions v-if="detailProvider" :provider="detailProvider" v-on="providerActions" />
      </template>
    </RelayProviderDetailDrawer>

    <RelayProviderModal v-if="formOpen" :provider="editing" @close="formOpen = false" />

    <ModelListModal
      v-if="modelProvider"
      :key="modelProvider.id"
      :subject="modelProvider.name"
      :relay-models="modelProvider.models"
      @close="modelProviderId = null"
    />

    <a-modal
      v-if="portOpen"
      v-model:open="portOpen"
      :title="$t('relay.changePortTitle')"
      :width="440"
      :ok-text="$t('common.save')"
      :cancel-text="$t('common.cancel')"
      :confirm-loading="relayStore.busy === 'port'"
      @ok="savePort"
    >
      <a-form layout="vertical" class="port-form">
        <a-form-item :label="$t('relay.portLabel')" :extra="$t('relay.portHint')">
          <a-input-number v-model:value="portValue" :min="1024" :max="65535" :precision="0" class="port-input" />
        </a-form-item>
      </a-form>
      <a-alert
        v-if="relayClientCount && portValue !== relayStore.server.port"
        type="warning"
        show-icon
        :message="$t('relay.portChangedWarn', { count: relayClientCount })"
      />
    </a-modal>
  </div>
</template>

<style scoped>
/* 卡片外观与 ProxyView 一致：两个页面 来回切，卡片、标题、说明文字的样子不变 */
.relay-page { display: flex; flex-direction: column; gap: 16px; }
/* 无边框 a-card 默认带一层阴影，这里去掉，只保留描边 */
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
.tool-row { display: flex; align-items: flex-start; gap: 16px; }
.tool-main { flex: 1 1 auto; min-width: 0; }
.tool-title { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; font-size: 16px; }
.tool-title :deep(.ant-tag) { margin: 0; }
.tool-desc { margin-top: 8px; font-size: 13px; }
.mini-tag { margin: 0; font-size: 11px; line-height: 17px; }

.client-placeholder { min-height: 300px; }
.provider-empty { min-height: 40px; }
.provider-empty :deep(.ant-empty) { margin: 20px 0 8px; }

.provider-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 350px), 1fr));
  gap: 12px;
  margin-top: 12px;
}
.provider-item {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px 16px 12px;
  border: 1px solid var(--kal-border);
  border-radius: 16px;
  background: var(--kal-card-bg);
  cursor: pointer;
  user-select: none;
  transition: border-color .16s;
}
.provider-item.current { border-color: #52c41a; }
.provider-item:hover { border-color: var(--kal-primary); }
.provider-item:hover .pv-name, .pv-name:focus-visible { color: var(--kal-primary); }
.ordering .provider-item { transition: transform .15s ease; }
.ordering .dragging { z-index: 4; border-color: var(--kal-primary); transition: none; cursor: grabbing; }
.pv-main { display: flex; flex: 1 1 auto; flex-direction: column; gap: 9px; min-width: 0; }
.pv-url, .pv-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pv-model-count {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--kal-muted);
  font: inherit;
  cursor: pointer;
  transition: color 0.15s ease;
}
.pv-model-count:is(:hover, :focus-visible) { color: var(--kal-primary); }
.pv-url { color: var(--kal-muted); font-size: 12px; }
.pv-meta { margin-top: auto; }
.pv-head { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.pv-name { font-size: 15px; flex: 1; }
.pv-note { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.pv-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px 14px;
  min-width: 0;
  font-size: 12px;
}
.pv-url { min-width: 0; font-weight: 600; word-break: break-all; }
/* 官网链接：沿用说明文字的颜色，悬停才显示为链接，和本地反代里可点的说明文字同一种观感 */
.pv-site {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--kal-muted);
  cursor: pointer;
}
.pv-site:hover { color: var(--kal-primary); }
.pv-latency { font-weight: 600; font-variant-numeric: tabular-nums; cursor: help; }
.pv-latency.good { color: #52c41a; }
.pv-latency.slow { color: #d48806; }
.pv-latency.bad { color: #ff4d4f; }
/* 文字按钮：去掉 link 按钮的内边距，按钮之间用 gap 隔开 */
.text-actions { display: inline-flex; align-items: center; gap: 12px; }
.text-actions :deep(.ant-btn) { padding: 0; height: auto; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
/* 本机转发服务那一行：标签、状态点、地址、文字按钮排一行，和说明文字同一字号 */
.server-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 8px;
  font-size: 13px;
}
.server-row :deep(.ant-badge-status-text) { font-size: 13px; }
.server-url { font-weight: 600; }
.server-error { margin-top: 4px; color: #ff4d4f; font-size: 12px; }
.port-form { margin-top: 8px; }
.port-input { width: 160px; }
.muted { color: var(--kal-muted); }
</style>
