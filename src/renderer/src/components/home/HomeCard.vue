<script setup lang="ts">
import type { CSSProperties } from 'vue'
import { useConfigContextInject } from 'ant-design-vue/es/config-provider/context'
import { useCardTheme } from '@/composables/useCardStyles'

// 首页只需 small 卡片的外壳，沿用 Ant 的主题和布局，不加载 Tabs 和 Skeleton。
defineProps<{ hoverable?: boolean; bodyStyle?: CSSProperties }>()
const cardTheme = useCardTheme()
const { direction } = useConfigContextInject()
</script>

<template>
  <div
    class="ant-card ant-card-bordered ant-card-small"
    :class="[cardTheme, { 'ant-card-hoverable': hoverable, 'ant-card-rtl': direction === 'rtl' }]"
  >
    <div v-if="$slots.title || $slots.extra" class="ant-card-head">
      <div class="ant-card-head-wrapper">
        <div v-if="$slots.title" class="ant-card-head-title"><slot name="title" /></div>
        <div v-if="$slots.extra" class="ant-card-extra"><slot name="extra" /></div>
      </div>
    </div>
    <div class="ant-card-body" :style="bodyStyle"><slot /></div>
  </div>
</template>
