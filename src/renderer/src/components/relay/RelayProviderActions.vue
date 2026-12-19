<script setup lang="ts">
import { computed } from 'vue'
import { DeleteOutlined, EditOutlined, PoweroffOutlined, SwapOutlined, ThunderboltOutlined } from '@ant-design/icons-vue'
import { useRelayStore } from '@/stores/relay'
import type { RelayProvider } from '@shared/types'

const props = defineProps<{ provider: RelayProvider; compact?: boolean }>()
const emit = defineEmits<{
  select: [provider: RelayProvider]
  turnOff: []
  edit: [provider: RelayProvider]
  remove: [provider: RelayProvider]
}>()

const relay = useRelayStore()
const active = computed(() => props.provider.id === relay.currentId && !relay.server.disabled)
const buttonType = computed(() => props.compact ? 'link' : 'default')
const size = computed(() => props.compact ? 'small' : undefined)
const testing = computed(() => relay.testing.includes(props.provider.id))
</script>

<template>
  <div :class="compact ? 'pv-actions' : 'provider-footer'">
    <a-button
      v-if="active"
      :type="buttonType"
      :size="size"
      danger
      :disabled="!!relay.busy && relay.busy !== 'close'"
      :loading="relay.busy === 'close'"
      @click.stop="emit('turnOff')"
    >
      <template v-if="!compact" #icon><PoweroffOutlined /></template>
      {{ $t('relay.closeRelay') }}
    </a-button>
    <a-button
      v-else
      :type="compact ? 'link' : 'primary'"
      :size="size"
      :disabled="!!relay.busy"
      :loading="relay.busy === 'current:' + provider.id"
      @click.stop="emit('select', provider)"
    >
      <template v-if="!compact" #icon><SwapOutlined /></template>
      {{ $t('relay.setCurrent') }}
    </a-button>
    <div class="secondary-actions">
      <a-button :type="buttonType" :size="size" :loading="testing" :disabled="!!relay.busy" @click.stop="relay.testProvider(provider)">
        <template v-if="!compact" #icon><ThunderboltOutlined /></template>
        {{ $t('relay.testLatency') }}
      </a-button>
      <a-button :type="buttonType" :size="size" :disabled="!!relay.busy" @click.stop="emit('edit', provider)">
        <template v-if="!compact" #icon><EditOutlined /></template>
        {{ $t('common.edit') }}
      </a-button>
      <a-button
        :type="buttonType"
        :size="size"
        danger
        :disabled="!!relay.busy"
        :loading="relay.busy === 'delete:' + provider.id"
        @click.stop="emit('remove', provider)"
      >
        <template v-if="!compact" #icon><DeleteOutlined /></template>
        {{ $t('common.delete') }}
      </a-button>
    </div>
  </div>
</template>

<style scoped>
.provider-footer, .pv-actions, .secondary-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.secondary-actions { margin-left: auto; justify-content: flex-end; }
.pv-actions {
  gap: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--kal-border);
}
.pv-actions .secondary-actions { display: contents; }
.pv-actions > :first-child { margin-right: auto; }
.pv-actions :deep(.ant-btn) { padding: 0; height: auto; }
</style>
