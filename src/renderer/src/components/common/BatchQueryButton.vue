<script setup lang="ts">
import ListAction from './ListAction.vue'
import { vCardIcon } from './cardIcons'
import FileSearchOutlined from '@ant-design/icons-svg/es/asn/FileSearchOutlined'
import { useToolbarPopup } from './useToolbarPopup'

defineProps<{ count: number; label: string }>()
const emit = defineEmits<{ click: [] }>()
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('tooltip')
</script>

<template>
  <ListAction
    :type="count ? 'primary' : 'default'"
    :aria-label="label"
    :class="triggerClass"
    v-bind="triggerEvents"
    @click="emit('click')"
  >
    <template #icon><span v-card-icon="FileSearchOutlined" /></template>
  </ListAction>
  <a-tooltip v-if="ready" :title="label">
    <PopupAnchor />
  </a-tooltip>
</template>
