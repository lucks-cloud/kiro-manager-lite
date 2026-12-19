<script setup lang="ts">
import { useToolbarPopup } from './useToolbarPopup'

defineProps<{ text: string }>()
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('tooltip')
</script>

<template>
  <div class="error-line" :class="triggerClass" v-bind="triggerEvents">
    {{ text }}<a-tooltip v-if="ready" placement="topLeft">
      <template #title>
        <span class="error-tip">{{ text }}</span>
      </template>
      <PopupAnchor />
    </a-tooltip>
  </div>
</template>

<style scoped>
.error-tip {
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
