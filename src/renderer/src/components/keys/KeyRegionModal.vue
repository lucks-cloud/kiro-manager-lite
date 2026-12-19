<script setup lang="ts">
import RegionSelect from '@/components/common/RegionSelect.vue'

defineProps<{ display: string; saving: boolean }>()
defineEmits<{ ok: []; cancel: [] }>()
const region = defineModel<string>('region', { required: true })
</script>

<template>
  <a-modal
    :open="true"
    :title="$t('keys.regionTitle')"
    centered
    :confirm-loading="saving"
    @ok="$emit('ok')"
    @cancel="$emit('cancel')"
  >
    <a-form layout="vertical">
      <a-form-item label="API Key">
        <div class="token-box mono">{{ display }}</div>
      </a-form-item>
      <a-form-item :label="$t('keys.region')" required>
        <RegionSelect v-model:value="region" />
      </a-form-item>
    </a-form>
    <a-alert
      type="warning"
      show-icon
      :message="$t('keys.regionChangeWarning')"
    />
  </a-modal>
</template>
