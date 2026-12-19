<script setup lang="ts">
// 账号和 API Key 按需加载官方模型，API 反代直接展示供应商已配置的模型。
import { computed, onMounted, ref } from 'vue'
import { BranchesOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import ModelCardGrid from './ModelCardGrid.vue'
import { t } from '@/i18n'
import { errorMessage } from '@shared/errors'
import type { KiroModelInfo, RelayModel } from '@shared/types'

const props = defineProps<
  | { subject: string; load: () => Promise<KiroModelInfo[]>; relayModels?: never }
  | { subject: string; relayModels: RelayModel[]; load?: never }
>()

const emit = defineEmits<{ close: [] }>()

const fetched = ref<KiroModelInfo[]>([])
const models = computed(() => props.relayModels ?? fetched.value)
const loading = ref(!!props.load)
const error = ref('')

async function fetchModels(): Promise<void> {
  if (!props.load) return
  loading.value = true
  error.value = ''
  try {
    fetched.value = await props.load()
    if (!fetched.value.length) error.value = t('components.noModelsReturned')
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    loading.value = false
  }
}

if (props.load) onMounted(fetchModels)

// 供应商不足六个模型时按卡片数量收窄弹窗，搜索过程中宽度保持不变。
const width = computed(() => props.relayModels
  ? Math.min(1320, Math.max(416, props.relayModels.length * 210 + 60))
  : 1320
)
</script>

<template>
  <!-- 1320px 一排放 6 张卡片；窗口更窄时 antd 会把弹窗收到视口宽度以内，网格随之减列 -->
  <a-modal :open="true" :width="width" centered @cancel="emit('close')">
    <template #title>
      <span class="title">
        <BranchesOutlined />
        {{ $t('components.modelListTitle') }}
        <span class="muted subject" :title="props.subject">{{ props.subject }}</span>
        <a-tag v-if="!loading && !error" color="blue" :bordered="false">{{ $t('components.modelListCount', { count: models.length }) }}</a-tag>
      </span>
    </template>

    <div v-if="loading" class="stage">
      <a-spin size="large" />
      <span class="muted">{{ $t('components.modelListLoading') }}</span>
    </div>
    <!-- 出错时只说明原因，重试按钮统一放在底部 footer -->
    <div v-else-if="error" class="stage">
      <a-result status="error" :title="$t('components.modelListFailed')" :sub-title="error" />
    </div>
    <ModelCardGrid v-else :models="models" :provider="!!props.relayModels" />

    <template #footer>
      <a-button @click="emit('close')">{{ $t('common.close') }}</a-button>
      <a-button v-if="props.load" type="primary" :loading="loading" @click="fetchModels">
        <template v-if="!loading" #icon><ReloadOutlined /></template>
        {{ $t('components.refetch') }}
      </a-button>
    </template>
  </a-modal>
</template>

<style scoped>
.title { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; }
.title :deep(.ant-tag) { margin: 0; }
.subject { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; font-size: 13px; }
.stage { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; min-height: 360px; font-size: 13px; }
.muted { color: var(--kal-muted); }
</style>
