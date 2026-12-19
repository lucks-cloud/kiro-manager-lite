<script setup lang="ts">
/**
 * 点窗口关闭按钮、且「关闭按钮行为」为「每次询问」时的确认框。
 *
 * 主进程拦下 close 后发 app:confirm-close 过来，这里选完再把结果交回去（closeWindowChoice），
 * 由主进程执行最小化到托盘或退出。取消、按 Esc、点蒙层都等于不关。
 */
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { message } from 'ant-design-vue'

const Dialog = shallowRef<typeof import('ant-design-vue/es/modal').default>()
const open = ref(false)
let off: (() => void) | undefined

// 先订阅窗口事件。首次关闭才加载弹窗，保留组件以便执行关闭动画。
async function show(): Promise<void> {
  if (open.value) return
  open.value = true
  try {
    Dialog.value ??= (await import('ant-design-vue/es/modal')).default
  } catch (error) {
    if (!off) return
    choose('cancel')
    message.error((error as Error).message)
  }
}

onMounted(() => {
  off = window.api.onConfirmClose(show)
})
onUnmounted(() => {
  off?.()
  off = undefined
})

function choose(choice: 'minimize' | 'quit' | 'cancel'): void {
  open.value = false
  void window.api.closeWindowChoice(choice)
}
</script>

<template>
  <Dialog
    v-if="Dialog"
    :open="open"
    :title="$t('components.closeTitle')"
    centered
    :width="420"
    @cancel="choose('cancel')"
  >
    <p class="close-question">{{ $t('components.closeQuestion') }}</p>
    <p class="close-hint">{{ $t('components.closeHint') }}</p>
    <template #footer>
      <a-button @click="choose('cancel')">{{ $t('common.cancel') }}</a-button>
      <a-button type="primary" danger @click="choose('quit')">{{ $t('components.closeQuit') }}</a-button>
      <a-button type="primary" @click="choose('minimize')">{{ $t('components.closeMinimize') }}</a-button>
    </template>
  </Dialog>
</template>

<style scoped>
.close-question {
  margin: 0 0 6px;
}

.close-hint {
  margin: 0;
  font-size: 12px;
  color: var(--kal-muted);
}
</style>
