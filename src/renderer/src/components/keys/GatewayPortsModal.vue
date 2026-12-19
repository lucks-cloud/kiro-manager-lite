<script setup lang="ts">
defineProps<{ saving: boolean }>()
defineEmits<{ ok: []; cancel: [] }>()
const krs = defineModel<number>('krs', { required: true })
const cps = defineModel<number>('cps', { required: true })
</script>

<template>
  <a-modal
    :open="true"
    @cancel="$emit('cancel')"
    :title="$t('keys.configTitle')"
    centered
    :confirm-loading="saving"
    @ok="$emit('ok')"
  >
    <a-form layout="vertical">
      <div class="port-row">
        <a-form-item :label="$t('keys.krsPort')" required>
          <a-input-number v-model:value="krs" :min="1024" :max="65535" />
        </a-form-item>
        <a-form-item :label="$t('keys.cpsPort')" required>
          <a-input-number v-model:value="cps" :min="1024" :max="65535" />
        </a-form-item>
      </div>
    </a-form>
    <a-alert
      :message="$t('keys.portHint')"
      type="info"
      show-icon
    />
  </a-modal>
</template>

<style scoped>
.port-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.port-row :deep(.ant-input-number) { width: 100%; }
</style>
