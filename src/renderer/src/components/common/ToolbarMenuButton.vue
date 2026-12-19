<script setup lang="ts">
import ListAction from './ListAction.vue'
import { vCardIcon } from './cardIcons'
import DownOutlined from '@ant-design/icons-svg/es/asn/DownOutlined'
import { useToolbarPopup } from './useToolbarPopup'

defineProps<{ size?: 'small' | 'middle' }>()
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('dropdown')
</script>

<template>
  <ListAction :size="size" :class="triggerClass" v-bind="triggerEvents">
    <template #icon><slot name="icon" /></template>
    <slot />
    <template #suffix><span v-card-icon="DownOutlined" /></template>
  </ListAction>
  <a-dropdown v-if="ready">
    <PopupAnchor />
    <template #overlay><slot name="overlay" /></template>
  </a-dropdown>
</template>
