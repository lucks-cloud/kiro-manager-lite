<script setup lang="ts">
import { reactive, watch } from 'vue'
import { message } from 'ant-design-vue'
import RegionSelect from '@/components/common/RegionSelect.vue'
import { t } from '@/i18n'
import { useAccountsStore } from '@/stores/accounts'
import { DEFAULT_REGION } from '@shared/regions'
import type { Account } from '@shared/types'

const props = defineProps<{ account: Account | null }>()
const emit = defineEmits<{ close: [] }>()

const accountsStore = useAccountsStore()

const form = reactive({
  nickname: '',
  note: '',
  password: '',
  refreshToken: '',
  clientId: '',
  clientSecret: '',
  region: DEFAULT_REGION
})

watch(
  () => props.account,
  (account) => {
    if (!account) return
    form.nickname = account.nickname ?? ''
    form.note = account.note ?? ''
    form.password = account.password ?? ''
    form.refreshToken = account.credentials.refreshToken ?? ''
    form.clientId = account.credentials.clientId ?? ''
    form.clientSecret = account.credentials.clientSecret ?? ''
    form.region = account.credentials.region ?? DEFAULT_REGION
  },
  { immediate: true }
)

function submit(): void {
  const account = props.account
  if (!account) return
  if (!form.refreshToken.trim()) return void message.warning(t('accountForms.editRefreshTokenRequired'))

  accountsStore.updateAccount(account.id, {
    nickname: form.nickname.trim() || undefined,
    note: form.note.trim() || undefined,
    password: form.password.trim() || undefined,
    credentials: {
      ...account.credentials,
      refreshToken: form.refreshToken.trim(),
      clientId: form.clientId.trim() || undefined,
      clientSecret: form.clientSecret.trim() || undefined,
      region: form.region.trim() || DEFAULT_REGION
    }
  })
  message.success(t('accountForms.editSaved'))
  emit('close')
}
</script>

<template>
  <a-modal
    :open="!!props.account"
    :title="$t('accountForms.editTitle')"
    width="580px"
    :ok-text="$t('common.save')"
    :cancel-text="$t('common.cancel')"
    @ok="submit"
    @cancel="emit('close')"
  >
    <a-form layout="vertical">
      <a-form-item :label="$t('common.email')">
        <a-input :value="props.account?.email" disabled />
      </a-form-item>
      <a-row :gutter="12">
        <a-col :span="12">
          <a-form-item :label="$t('accountForms.nickname')">
            <a-input v-model:value="form.nickname" allow-clear />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item :label="$t('accountForms.registerPassword')">
            <a-input v-model:value="form.password" allow-clear />
          </a-form-item>
        </a-col>
      </a-row>
      <a-form-item :label="$t('common.note')">
        <a-textarea v-model:value="form.note" :rows="2" allow-clear />
      </a-form-item>
      <a-form-item label="Refresh Token">
        <a-textarea v-model:value="form.refreshToken" :rows="3" />
      </a-form-item>
      <a-row :gutter="12">
        <a-col :span="12">
          <a-form-item label="Client ID">
            <a-input v-model:value="form.clientId" allow-clear />
          </a-form-item>
        </a-col>
        <a-col :span="12">
          <a-form-item label="Client Secret">
            <a-input-password v-model:value="form.clientSecret" allow-clear />
          </a-form-item>
        </a-col>
      </a-row>
      <a-form-item :label="$t('accountForms.region')">
        <RegionSelect v-model:value="form.region" />
      </a-form-item>
    </a-form>
  </a-modal>
</template>
