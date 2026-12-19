<script setup lang="ts">
/**
 * 列表工具栏上的「隐私打码」开关，账号与 API Key 两页共用。
 * 与设置页的「隐私打码」是同一个开关，这里切换会一起持久化。
 *
 * 右侧的设置图标打开打码范围面板（与「筛选」同一种弹层），按页面分别勾选要遮住的字段。
 */
import { computed, ref } from 'vue'
import { EyeInvisibleOutlined, EyeOutlined, SettingOutlined } from '@ant-design/icons-vue'
import { useSettingsStore } from '@/stores/settings'
import { bodyPopupContainer } from '@/utils/ui'
import {
  ACCOUNT_PRIVACY_OPTIONS,
  DEFAULT_ACCOUNT_PRIVACY_FIELDS,
  DEFAULT_KEY_PRIVACY_FIELDS,
  KEY_PRIVACY_OPTIONS
} from '@shared/privacyFields'
import { useToolbarPopup } from './useToolbarPopup'

const props = withDefaults(
  defineProps<{ size?: 'small' | 'middle' | 'large'; scope?: 'account' | 'key' }>(),
  { scope: 'account' }
)

const settingsStore = useSettingsStore()
const privacyMode = computed(() => settingsStore.settings.privacyMode)

function togglePrivacy(): void {
  void settingsStore.update({ privacyMode: !privacyMode.value })
}

// ============ 打码范围 ============
const settingsOpen = ref(false)
const { ready, triggerClass, triggerEvents, PopupAnchor } = useToolbarPopup('popover')
const isAccount = computed(() => props.scope === 'account')
const options = computed(() => (isAccount.value ? ACCOUNT_PRIVACY_OPTIONS : KEY_PRIVACY_OPTIONS))
const defaults = computed<string[]>(() =>
  isAccount.value ? DEFAULT_ACCOUNT_PRIVACY_FIELDS : DEFAULT_KEY_PRIVACY_FIELDS
)
/** 每一项都可自由勾选或取消，包括账号的邮箱与 API Key 的 Key */
const selected = computed<string[]>(() => {
  const s = settingsStore.settings
  return [...((isAccount.value ? s.accountPrivacyFields : s.keyPrivacyFields) ?? defaults.value)]
})
const isDefault = computed(
  () =>
    selected.value.length === defaults.value.length &&
    defaults.value.every((f) => selected.value.includes(f))
)

/** 写回时按选项顺序排好，存下来的值稳定，便于比较 */
function save(next: string[]): void {
  const wanted = new Set(next)
  const ordered = options.value.map((o) => o.value).filter((v) => wanted.has(v))
  void settingsStore.update(
    isAccount.value
      ? { accountPrivacyFields: ordered as typeof DEFAULT_ACCOUNT_PRIVACY_FIELDS }
      : { keyPrivacyFields: ordered as typeof DEFAULT_KEY_PRIVACY_FIELDS }
  )
}
</script>

<template>
  <a-button-group :size="size">
    <a-button :size="size" :type="privacyMode ? 'primary' : 'default'" @click="togglePrivacy">
      <template #icon>
        <EyeInvisibleOutlined v-if="privacyMode" />
        <EyeOutlined v-else />
      </template>
      {{ privacyMode ? $t('components.privacyOn') : $t('components.privacyOff') }}
    </a-button>
    <a-button
      :size="size"
      :type="privacyMode ? 'primary' : 'default'"
      :title="$t('components.privacySettings')"
      :aria-label="$t('components.privacySettings')"
      :class="triggerClass"
      v-bind="triggerEvents"
    >
      <template #icon><SettingOutlined /></template>
    </a-button>
    <a-popover
      v-if="ready"
      v-model:open="settingsOpen"
      trigger="click"
      placement="bottomRight"
      :get-popup-container="bodyPopupContainer"
    >
      <template #title>
        <div class="privacy-title">
          <span>{{ $t('components.privacyFields') }}</span>
          <a-button type="link" size="small" :disabled="isDefault" @click="save(defaults)">
            {{ $t('components.privacyRestoreDefault') }}
          </a-button>
        </div>
      </template>
      <template #content>
        <div class="privacy-panel">
          <a-checkbox-group
            class="privacy-options"
            :value="selected"
            @change="(v: any) => save(v as string[])"
          >
            <a-checkbox v-for="o in options" :key="o.value" :value="o.value">
              {{ o.label }}
            </a-checkbox>
          </a-checkbox-group>
        </div>
      </template>
      <PopupAnchor />
    </a-popover>
  </a-button-group>
</template>

<style scoped>
.privacy-panel { width: 180px; }
/* 纵向排列，每项一行 */
.privacy-options { display: flex; flex-direction: column; gap: 10px; }
.privacy-options :deep(.ant-checkbox-wrapper) { margin-inline-start: 0; }
.privacy-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.privacy-title :deep(.ant-btn-link) { padding: 0 4px; }
</style>
