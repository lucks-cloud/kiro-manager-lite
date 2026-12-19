<script setup lang="ts">
// 仅用于列表上有图标的普通按钮。带加载态、危险操作和按钮组继续使用 AButton。
import { computed, inject } from 'vue'
import { useConfigContextInject } from 'ant-design-vue/es/config-provider/context'
import { useInjectSize } from 'ant-design-vue/es/config-provider/SizeContext'
import { useInjectDisabled } from 'ant-design-vue/es/config-provider/DisabledContext'
import useWave from 'ant-design-vue/es/_util/wave/useWave'
import isVisible from 'ant-design-vue/es/vc-util/Dom/isVisible'
import { toolbarTheme } from './listToolbar'

const props = defineProps<{
  type?: 'default' | 'primary'
  size?: 'small' | 'middle' | 'large'
  disabled?: boolean
}>()
const { hash, waveClass } = inject(toolbarTheme)!
const { direction, wave } = useConfigContextInject()
const defaultSize = useInjectSize()
const size = computed(() => props.size || defaultSize.value)
const disabledContext = useInjectDisabled()
const disabled = computed(() => props.disabled || disabledContext.value)
const showWave = useWave(waveClass, wave)

function onClick(event: MouseEvent): void {
  if (disabled.value) {
    event.preventDefault()
    return
  }
  if (isVisible(event.target as HTMLElement)) showWave()
  emit('click', event)
}
const emit = defineEmits<{ click: [event: MouseEvent] }>()
</script>

<template>
  <button
    type="button"
    class="ant-btn"
    :class="[hash, 'ant-btn-' + (type || 'default'), {
      'ant-btn-lg': size === 'large',
      'ant-btn-sm': size === 'small',
      'ant-btn-rtl': direction === 'rtl',
      'ant-btn-icon-only': !$slots.default
    }]"
    :disabled="disabled || undefined"
    @click="onClick"
  >
    <slot name="icon" />
    <span v-if="$slots.default"><slot /></span>
    <slot name="suffix" />
  </button>
</template>
