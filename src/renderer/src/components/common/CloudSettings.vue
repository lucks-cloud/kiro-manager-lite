<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { message } from 'ant-design-vue'
import { CLOUD_TEST_FAILED, cloudMode, type CloudConfirmation } from '@shared/cloud'
import { useSettingsStore } from '@/stores/settings'
import { t } from '@/i18n'
import CloudAddressSelect from './CloudAddressSelect.vue'

const store = useSettingsStore()
const pending = shallowRef<CloudConfirmation>()
const direct = computed(() => {
  const origin = pending.value?.origin
  if (!origin) return false
  const preset = cloudMode(origin)
  return preset === 'direct' || (preset === 'custom' && store.settings.cloudCustomModes?.[origin] === 'direct')
})
const saving = ref(false)
const failure = ref('')

watch([() => store.settings.cloudUrl, () => store.settings.cloudEnabled], () => { pending.value = undefined })

function ask(origin: string): void {
  if (saving.value || pending.value) return
  // 重新选中已启用的当前地址不改变任何设置，无需再次确认。
  if (store.settings.cloudEnabled && origin === store.settings.cloudUrl) return
  failure.value = ''
  pending.value = { origin, previous: store.settings.cloudUrl, wasEnabled: store.settings.cloudEnabled }
}

function toggle(checked: unknown): void {
  if (checked) ask(store.settings.cloudUrl)
  else if (!pending.value) void save(null)
}

async function save(confirmation: typeof pending.value | null): Promise<void> {
  if (saving.value || confirmation === undefined) return
  saving.value = true
  failure.value = ''
  try {
    await store.setCloudEnabled(confirmation)
    pending.value = undefined
  } catch (error) {
    const reason = error instanceof Error && error.message === CLOUD_TEST_FAILED
      ? t('settings.cloudFailed') : t('settings.cloudToggleFailed')
    if (pending.value) failure.value = reason
    else message.error(reason)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <a-form-item :label="$t('settings.cloudEnabled')">
    <a-switch
      class="cloud-enable"
      :aria-label="$t('settings.cloudEnabled')"
      :checked="store.settings.cloudEnabled"
      :loading="saving"
      @change="toggle"
    />
  </a-form-item>
  <a-form-item :label="$t('settings.cloudUrl')">
    <CloudAddressSelect :disabled="saving" @select="ask" />
  </a-form-item>

  <a-modal
    :open="!!pending"
    :title="$t('settings.cloudConfirmTitle')"
    :ok-text="$t('settings.cloudAcknowledge')"
    :ok-button-props="{ danger: true }"
    :cancel-text="$t('common.cancel')"
    :confirm-loading="saving"
    :cancel-button-props="{ disabled: saving }"
    :closable="!saving"
    :keyboard="!saving"
    :mask-closable="!saving"
    :focus-trigger-after-close="false"
    :width="560"
    centered
    destroy-on-close
    @cancel="pending = undefined"
    @ok="save(pending)"
  >
    <div v-if="pending" class="cloud-consent">
      <div>{{ $t('settings.cloudScope') }}</div>
      <div class="cloud-destination">
        <strong dir="ltr">{{ pending.origin }}</strong>
        <a-tag :color="direct ? 'purple' : 'blue'">
          {{ direct ? $t('settings.cloudDirect') : $t('settings.cloudRelay') }}
        </a-tag>
      </div>
      <div class="cloud-mode-description">
        {{ direct ? $t('settings.cloudDirectHint') : $t('settings.cloudRelayHint') }}
      </div>
      <a-alert v-if="failure" type="error" show-icon :message="failure" />
    </div>
  </a-modal>
</template>

<style scoped>
.cloud-consent {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  line-height: 1.65;
}
.cloud-destination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--kal-block-bg);
  overflow-wrap: anywhere;
}
.cloud-destination .ant-tag {
  margin-inline-end: 0;
}
</style>
