<script setup lang="ts">
// 首页仅展示 10px 单色直线，沿用 Ant 的进度样式，不加载圆形、仪表盘和分步组件。
import { computed, ref } from 'vue'
import { useConfigContextInject } from 'ant-design-vue/es/config-provider/context'
import useProgressStyle from 'ant-design-vue/es/progress/style'

const props = defineProps<{ percent: number; color: string }>()
const { direction } = useConfigContextInject()
const [, theme] = useProgressStyle(ref('ant-progress'))
const value = computed(() => Math.min(100, Math.max(0, props.percent || 0)))
</script>

<template>
  <div
    role="progressbar" :aria-valuenow="value"
    class="ant-progress ant-progress-line ant-progress-default"
    :class="[theme, value === 100 ? 'ant-progress-status-success' : 'ant-progress-status-normal',
             { 'ant-progress-rtl': direction === 'rtl' }]"
  >
    <div class="ant-progress-outer" style="width: 100%; height: 10px">
      <div class="ant-progress-inner">
        <div class="ant-progress-bg" :style="{ width: value + '%', height: '10px', backgroundColor: color }" />
      </div>
    </div>
  </div>
</template>
