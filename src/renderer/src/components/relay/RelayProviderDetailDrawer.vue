<script setup lang="ts">
import { computed } from 'vue'
import { GlobalOutlined } from '@ant-design/icons-vue'
import { useRelayStore } from '@/stores/relay'
import { useProxyStore } from '@/stores/proxy'
import { formatDateTime } from '@/utils/format'
import ModelCardGrid from '@/components/common/ModelCardGrid.vue'
import ClientIcon from '@/components/proxy/ClientIcon.vue'
import { CLIENT_META } from '@/components/proxy/clientMeta'
import { latencyDetail, latencyLevel, latencyText } from './relayFormat'
import type { RelayProvider } from '@shared/types'

const props = defineProps<{ provider?: RelayProvider; protocols: string[]; note: string }>()
const emit = defineEmits<{ close: []; website: [url: string] }>()
const relay = useRelayStore()
const proxy = useProxyStore()
const latency = computed(() => props.provider && relay.latency[props.provider.id])
// 已写入的客户端不会随当前供应商一起切换，按各自的实际绑定分组。
const clients = computed(() => proxy.clients.filter(client =>
  client.connectedTo?.kind === 'relay' && client.connectedTo.providerId === props.provider?.id
))
</script>

<template>
  <a-drawer
    :open="!!provider"
    placement="right"
    width="min(92vw, 720px)"
    destroy-on-close
    @close="emit('close')"
  >
    <template #title><span class="provider-name">{{ provider?.name }}</span></template>
    <template v-if="provider && relay.currentId === provider.id" #extra>
      <a-tag color="success" :bordered="false">{{ $t('relay.currentBadge') }}</a-tag>
    </template>
    <template v-if="provider" #footer><slot name="footer" /></template>

    <div v-if="provider" class="provider-detail">
      <section>
        <a-descriptions class="provider-info" bordered :column="1" size="small">
          <a-descriptions-item :label="$t('relay.fieldBaseUrl')">
            <span class="url">{{ provider.baseUrl }}</span>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('relay.fieldProtocols')">
            <div class="protocols">
              <a-tag v-for="label in protocols" :key="label" :bordered="false">{{ label }}</a-tag>
            </div>
          </a-descriptions-item>
          <a-descriptions-item v-if="provider.websiteUrl" :label="$t('relay.fieldWebsite')">
            <a class="website" :href="provider.websiteUrl" @click.prevent="emit('website', provider.websiteUrl)">
              <GlobalOutlined /> {{ provider.websiteUrl }}
            </a>
          </a-descriptions-item>
          <a-descriptions-item :label="$t('relay.latencyResult')">
            <a-spin v-if="relay.testing.includes(provider.id)" size="small" />
            <span v-else-if="latency" class="latency" :class="latencyLevel(latency)" :title="latencyDetail(latency)">
              {{ latencyText(latency) }}
              <span v-if="!latency.ok && latency.error">{{ latency.error }}</span>
            </span>
            <span v-else class="muted">{{ $t('relay.untested') }}</span>
          </a-descriptions-item>
          <a-descriptions-item v-if="note" :label="$t('common.note')">{{ note }}</a-descriptions-item>
          <a-descriptions-item :label="$t('relay.updatedAt')">{{ formatDateTime(provider.updatedAt) }}</a-descriptions-item>
        </a-descriptions>
      </section>

      <section>
        <div class="section-title">{{ $t('relay.connectedClients') }} <span class="muted">{{ clients.length }}</span></div>
        <div v-if="clients.length" class="clients">
          <span v-for="{ target } in clients" :key="target" class="client">
            <ClientIcon :target="target" :size="18" />
            {{ CLIENT_META[target]?.name ?? target }}
          </span>
        </div>
        <span v-else class="muted">{{ $t('common.none') }}</span>
      </section>

      <section>
        <div class="section-title">{{ $t('components.modelListTitle') }} <span class="muted">{{ provider.models.length }}</span></div>
        <ModelCardGrid v-if="provider.models.length" :key="provider.id" :models="provider.models" provider in-drawer />
        <span v-else class="muted">{{ $t('relay.noModels') }}</span>
      </section>
    </div>
  </a-drawer>
</template>

<style scoped>
.provider-detail { display: flex; flex-direction: column; gap: 24px; overflow-wrap: anywhere; }
.protocols, .clients, .client, .section-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.provider-name { overflow-wrap: anywhere; }
.website { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; font-size: 13px; }
.provider-info :deep(.ant-descriptions-item-label) { width: 24%; }
.provider-detail :deep(.ant-tag) { margin: 0; }
.url { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; }
.latency { font-weight: 600; font-variant-numeric: tabular-nums; }
.latency.good { color: #52c41a; }
.latency.slow { color: #d48806; }
.latency.bad { color: #ff4d4f; }
.latency span { margin-left: 6px; font-weight: 400; }
.section-title { margin-bottom: 10px; font-size: 15px; font-weight: 600; }
.muted { font-size: 13px; font-weight: 400; color: var(--kal-muted); }
.client { padding: 6px 10px; font-size: 13px; border: 1px solid var(--kal-border); border-radius: 8px; }
</style>
