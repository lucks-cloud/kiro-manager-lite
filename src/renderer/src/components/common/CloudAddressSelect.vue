<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons-vue'
import { CLOUD_PRESETS, CLOUD_TEST_FAILED, type CloudMode, cloudMode, cloudOrigin } from '@shared/cloud'
import { useSettingsStore } from '@/stores/settings'
import { bodyPopupContainer } from '@/utils/ui'
import { t } from '@/i18n'

const store = useSettingsStore()

// 预设地址模式已知；自定义地址用加入时探测并持久化的模式，缺失时按中继显示。
function modeOf(value: string): CloudMode {
  const preset = cloudMode(value)
  if (preset !== 'custom') return preset
  return store.settings.cloudCustomModes?.[value] === 'direct' ? 'direct' : 'relay'
}
const props = defineProps<{ disabled: boolean }>()
const emit = defineEmits<{ select: [origin: string] }>()
const dropdownOpen = ref(false)
type DialogMode = 'add' | 'edit' | 'delete'
const modalOpen = ref(false)
const mode = ref<DialogMode>('add')
const original = ref('')
const deleting = computed(() => mode.value === 'delete')
const modalTitle = computed(() => {
  if (deleting.value) return t('settings.cloudDelete')
  return mode.value === 'edit' ? t('settings.cloudEdit') : t('settings.cloudAdd')
})
const addressInput = ref<{ focus(): void }>()
const draft = ref('')
const saving = ref(false)
const testing = ref(false)
const saveError = ref('')
const options = computed(() => [
  {
    key: 'official',
    label: t('settings.cloudOfficial'),
    options: CLOUD_PRESETS.map(value => ({ value, label: value }))
  },
  {
    key: 'custom',
    label: t('settings.cloudCustom'),
    options: store.settings.cloudCustomUrls.map(value => ({ value, label: value }))
  }
])

const origin = computed(() => cloudOrigin(draft.value))
const inputError = computed(() => {
  if (!draft.value) return ''
  if (!origin.value) return t('settings.cloudInvalid')
  if (origin.value === original.value) return ''
  if (CLOUD_PRESETS.includes(origin.value) || store.settings.cloudCustomUrls.includes(origin.value)) {
    return t('settings.cloudDuplicate')
  }
  return ''
})

const canSubmit = computed(() =>
  deleting.value || (!!origin.value && origin.value !== original.value && !inputError.value)
)

watch(addressInput, input => input?.focus(), { flush: 'post' })

function openDialog(action: DialogMode, url = ''): void {
  dropdownOpen.value = false
  mode.value = action
  original.value = url
  draft.value = url
  saveError.value = ''
  modalOpen.value = true
}

// select 在重新选中当前地址时也会触发。确认前不改变选择框显示的生效地址。
function select(url: unknown): void {
  dropdownOpen.value = false
  if (typeof url === 'string' && !props.disabled && !saving.value && !testing.value && !modalOpen.value) {
    emit('select', url)
  }
}

async function save(): Promise<void> {
  if (saving.value || !modalOpen.value || !canSubmit.value) return
  const action = mode.value
  saveError.value = ''
  saving.value = true
  try {
    if (action === 'delete') await store.saveCloudUrl({ action, url: original.value })
    else if (action === 'edit') await store.saveCloudUrl({ action, url: original.value, replacement: origin.value! })
    else await store.saveCloudUrl({ action, url: origin.value! })
    modalOpen.value = false
    message.success(action === 'delete' ? t('settings.cloudDeleted') : t('settings.cloudSaved'))
  } catch (error) {
    const reason = error instanceof Error && error.message === CLOUD_TEST_FAILED
      ? t('settings.cloudFailed')
      : action === 'delete' ? t('settings.cloudDeleteFailed') : t('settings.cloudSaveFailed')
    saveError.value = reason
  } finally {
    saving.value = false
  }
}

async function test(): Promise<void> {
  if (testing.value || saving.value) return
  testing.value = true
  try {
    const res = await window.api.testCloud(store.settings.cloudUrl)
    if (res.success) message.success(t('settings.cloudConnected', { ms: res.data ?? 0 }))
    else message.error(t('settings.cloudFailed'))
  } catch {
    message.error(t('settings.cloudFailed'))
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <div class="cloud-controls">
    <a-select
      :value="store.settings.cloudUrl"
      :open="dropdownOpen && !modalOpen && !disabled"
      :options="options"
      :show-search="false"
      :show-action="['focus']"
      :virtual="false"
      :get-popup-container="bodyPopupContainer"
      :disabled="disabled || saving || testing"
      style="width: 320px; max-width: 100%"
      @select="select"
      @dropdown-visible-change="dropdownOpen = $event"
    >
      <template #option="{ key, label, value }">
        <div v-if="key === 'custom'" class="cloud-custom-group">
          <span>{{ label }}</span>
          <a-button
            type="link"
            size="small"
            class="cloud-add"
            @mousedown.prevent.stop
            @click.stop="openDialog('add')"
          >
            <template #icon><PlusOutlined /></template>
            {{ $t('common.add') }}
          </a-button>
        </div>
        <div v-else-if="value" class="cloud-option">
          <span class="cloud-option-url" :title="value">{{ label }}</span>
          <a-tag v-if="modeOf(value) === 'direct'" color="purple">{{ $t('settings.cloudDirect') }}</a-tag>
          <a-tag v-else color="blue">{{ $t('settings.cloudRelay') }}</a-tag>
          <div v-if="!CLOUD_PRESETS.includes(value)" class="cloud-actions" @mousedown.prevent.stop @click.stop @keydown.stop>
            <a-button
              type="text"
              size="small"
              class="cloud-edit"
              :title="$t('common.edit')"
              :aria-label="$t('common.edit')"
              @click.stop="openDialog('edit', value)"
            >
              <template #icon><EditOutlined /></template>
            </a-button>
            <a-button
              type="text"
              size="small"
              danger
              class="cloud-delete"
              :title="$t('common.delete')"
              :aria-label="$t('common.delete')"
              @click.stop="openDialog('delete', value)"
            >
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </div>
        </div>
        <template v-else>{{ label }}</template>
      </template>
    </a-select>
    <a-button :disabled="disabled || saving" :loading="testing" @click="test">
      {{ $t('settings.cloudTest') }}
    </a-button>
  </div>

  <a-modal
    v-model:open="modalOpen"
    centered
    destroy-on-close
    :focus-trigger-after-close="false"
    :title="modalTitle"
    :ok-text="deleting ? $t('common.delete') : saving ? $t('settings.cloudTesting') : $t('common.save')"
    :confirm-loading="saving"
    :ok-button-props="{ danger: deleting, disabled: !canSubmit }"
    :cancel-button-props="{ disabled: saving }"
    :closable="!saving"
    :keyboard="!saving"
    :mask-closable="!saving"
    @ok="save"
  >
    <div v-if="deleting" class="cloud-delete-confirm">
      <p>{{ $t('settings.cloudDeleteConfirm', { url: original }) }}</p>
      <p v-if="original === store.settings.cloudUrl">
        {{ $t('settings.cloudDeleteActive', { url: CLOUD_PRESETS[0] }) }}
      </p>
      <a-alert v-if="saveError" type="error" :message="saveError" />
    </div>
    <a-form v-else layout="vertical" @submit.prevent>
      <a-form-item
        :label="$t('settings.cloudUrl')"
        :validate-status="inputError || saveError ? 'error' : undefined"
        :help="inputError || saveError || (mode === 'edit' ? $t('settings.cloudEditHint') : $t('settings.cloudAddHint'))"
      >
        <a-input
          ref="addressInput"
          v-model:value="draft"
          class="cloud-url-input"
          placeholder="https://relay.example.org"
          autocomplete="off"
          :disabled="saving"
          @update:value="saveError = ''"
          @press-enter.prevent="save"
        />
      </a-form-item>
    </a-form>
  </a-modal>
</template>

<style scoped>
.cloud-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.cloud-custom-group,
.cloud-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cloud-option-url {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cloud-option .ant-tag {
  margin-inline-end: 0;
}

.cloud-actions {
  flex: none;
  display: flex;
  gap: 4px;
}

.cloud-edit {
  color: var(--kal-primary);
}

.cloud-url-input {
  margin-bottom: 8px;
}

.cloud-delete-confirm {
  overflow-wrap: anywhere;
}

.cloud-add {
  padding-inline: 4px;
  font-size: 13px;
}
</style>
