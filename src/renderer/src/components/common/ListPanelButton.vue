<script setup lang="ts">
import ListAction from './ListAction.vue'
// 角标是 Ant 原本用来定位的元素。首次点击只挂载浮层，保留角标和按钮本身。
import { bodyPopupContainer } from '@/utils/ui'
import { useToolbarPopup } from './useToolbarPopup'

defineProps<{
  size: 'small' | 'middle'
  count: number
  label: string
  title?: string
}>()
const open = defineModel<boolean>('open', { required: true })
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('popover')
</script>

<template>
  <a-badge :count="count" :offset="[-4, 4]" :class="triggerClass" v-bind="triggerEvents">
    <ListAction :size="size" :type="count ? 'primary' : 'default'">
      <template #icon><slot name="icon" /></template>
      {{ label }}
    </ListAction>
  </a-badge>
  <a-popover
    v-if="ready"
    v-model:open="open"
    trigger="click"
    placement="bottomRight"
    :get-popup-container="bodyPopupContainer"
  >
    <template v-if="title" #title><span>{{ title }}</span></template>
    <template #content><slot v-if="open" /></template>
    <PopupAnchor />
  </a-popover>
</template>
