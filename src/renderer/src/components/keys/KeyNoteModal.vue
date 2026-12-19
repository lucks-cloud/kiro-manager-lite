<script setup lang="ts">
// 仅单项编辑备注时需要多行输入框及其自动测高逻辑。
const open = defineModel<boolean>('open', { required: true })
const note = defineModel<string>('note', { required: true })
const emit = defineEmits<{ ok: [] }>()
</script>

<template>
  <a-modal v-model:open="open" :title="$t('keys.editNoteTitle')" @ok="emit('ok')">
    <a-textarea v-model:value="note" :rows="3" :placeholder="$t('keys.notePlaceholder')" allow-clear />
  </a-modal>
</template>
