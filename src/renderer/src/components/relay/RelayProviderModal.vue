<script setup lang="ts">
/**
 * 新建 / 编辑 API反代供应商。
 *
 * 字段与 cc-switch 的自定义供应商表单对齐（名称、备注、官网、API Key、请求地址、协议、模型列表），
 * 用过那边的人不用重新认一遍。请求地址旁边能直接测速、模型能直接从供应商拉，
 * 都是拿表单里正在填的值去试，不用先保存。
 *
 * 模型列表是一张可拖动排序的表（见 RelayModelTable），弹窗因此做宽，
 * 上面的短字段两两并排；内容超出窗口高度时只滚动表单，标题与底部按钮始终看得见。
 * 取到模型后弹出「选择模型」（RelayModelPicker），上下文、档位等按 models.dev 与本机 Kiro 列表补空格，
 * 整套流程照 cc-switch 的 Codex 供应商表单。
 */
import { computed, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { ThunderboltOutlined } from '@ant-design/icons-vue'
import { locale, t } from '@/i18n'
import { useRelayStore } from '@/stores/relay'
import { RELAY_PROTOCOLS } from '@shared/relayModels'
import { RELAY_PROTOCOL_LABEL } from '@/components/proxy/clientMeta'
import RelayModelTable from './RelayModelTable.vue'
import RelayModelPicker from './RelayModelPicker.vue'
import { isHttpUrl, latencyDetail, latencyLevel, latencyText } from './relayFormat'
import {
  fillRowFromMeta,
  findRowProblem,
  isBlankRow,
  modelsFromRows,
  newRow,
  rowsFromModels,
  type ModelRow
} from './relayModelRows'
import type {
  RelayFetchedModel,
  RelayLatencyResult,
  RelayModelMeta,
  RelayModelMetaResult,
  RelayProtocol,
  RelayProvider,
  RelayProviderInput
} from '@shared/types'

/** provider 为 null 表示新建 */
const props = defineProps<{ provider: RelayProvider | null }>()
const emit = defineEmits<{ close: []; saved: [id: string] }>()

const relayStore = useRelayStore()
const editing = computed(() => !!props.provider)

const form = reactive({
  name: props.provider?.name ?? '',
  note: props.provider?.note ?? '',
  websiteUrl: props.provider?.websiteUrl ?? '',
  apiKey: props.provider?.apiKey ?? '',
  baseUrl: props.provider?.baseUrl ?? '',
  // 新建时默认全选：绝大多数中转站三种协议都支持，少勾一个反而会把能用的客户端挡在外面
  protocols: (props.provider?.protocols.length ? [...props.provider.protocols] : [...RELAY_PROTOCOLS]) as RelayProtocol[]
})

/** 模型列表的行；每次改动都整份换掉（见 RelayModelTable 的 patch） */
const rows = ref<ModelRow[]>(rowsFromModels(props.provider?.models ?? []))

/**
 * 默认模型记的是行（key）而不是模型 id：改这一行的实际请求模型时默认模型跟着走，
 * 不会因为 id 变了就被清掉；保存时再换成这一行的 id。
 */
const defaultKey = ref<string | undefined>(
  rows.value.find((row) => row.id === props.provider?.defaultModel)?.key
)

/** 请求地址的测速：拿表单里正在填的地址去试 */
const testingUrl = ref(false)
const urlLatency = ref<RelayLatencyResult | null>(null)

/** 各字段的校验错误，提交时统一算；用户改了对应字段就清掉，不让红字一直挂着 */
const errors = reactive<Record<'name' | 'apiKey' | 'baseUrl' | 'websiteUrl' | 'protocols', string>>({
  name: '',
  apiKey: '',
  baseUrl: '',
  websiteUrl: '',
  protocols: ''
})
/** 模型列表里没过校验的那一行 */
const modelError = ref<{ key: string; text: string } | null>(null)

watch(() => form.name, () => (errors.name = ''))
watch(() => form.apiKey, () => (errors.apiKey = ''))
watch(() => form.websiteUrl, () => (errors.websiteUrl = ''))
watch(() => form.protocols.length, () => (errors.protocols = ''))
watch(
  () => form.baseUrl,
  () => {
    errors.baseUrl = ''
    // 地址改了，上一次的测速结果就不是这个地址的了
    urlLatency.value = null
  }
)
watch(rows, (list) => {
  modelError.value = null
  // 默认模型那一行被删掉了：清空，保存时主进程会退回列表第一个
  if (defaultKey.value && !list.some((row) => row.key === defaultKey.value)) defaultKey.value = undefined
})

const protocolOptions = computed(() =>
  RELAY_PROTOCOLS.map((value) => ({ value, label: RELAY_PROTOCOL_LABEL[value] }))
)

/** 默认模型下拉：列出填了实际请求模型的行，起了显示名的把名字也带上，方便认 */
const defaultOptions = computed(() =>
  rows.value
    .filter((row) => row.id.trim())
    .map((row) => {
      const id = row.id.trim()
      const name = row.name.trim()
      return { value: row.key, label: name && name !== id ? `${name} (${id})` : id }
    })
)
const firstModelId = computed(() => rows.value.find((row) => row.id.trim())?.id.trim() ?? '')
/** 默认模型那一行的实际请求模型被清空时下拉里没有它，按没选显示，不把行 key 露出来 */
const defaultSelect = computed({
  get: () => (defaultOptions.value.some((o) => o.value === defaultKey.value) ? defaultKey.value : undefined),
  set: (key: string | undefined) => (defaultKey.value = key)
})

function checkBaseUrl(): string {
  const baseUrl = form.baseUrl.trim()
  if (!baseUrl) return t('relay.baseUrlRequired')
  if (!isHttpUrl(baseUrl)) return t('relay.baseUrlInvalid')
  return ''
}

/** 校验模型列表：只报第一处问题，把那一行滚到看得见的地方并标红 */
const tableRef = ref<InstanceType<typeof RelayModelTable> | null>(null)
function checkModels(): boolean {
  const problem = findRowProblem(rows.value)
  if (!problem) return true
  modelError.value = {
    key: problem.key,
    text:
      problem.kind === 'missing'
        ? t('relay.modelRowMissingId', { row: problem.row })
        : t('relay.modelRowDuplicate', { row: problem.row, model: problem.id })
  }
  tableRef.value?.reveal(problem.key)
  return false
}

function validate(): boolean {
  errors.name = form.name.trim() ? '' : t('relay.nameRequired')
  errors.apiKey = form.apiKey.trim() ? '' : t('relay.apiKeyRequired')
  errors.baseUrl = checkBaseUrl()
  const site = form.websiteUrl.trim()
  errors.websiteUrl = site && !isHttpUrl(site) ? t('relay.websiteInvalid') : ''
  errors.protocols = form.protocols.length ? '' : t('relay.protocolsRequired')
  const modelsOk = checkModels()
  return modelsOk && !Object.values(errors).some(Boolean)
}

// ============ 测速 ============

async function testUrl(): Promise<void> {
  errors.baseUrl = checkBaseUrl()
  if (errors.baseUrl) return
  testingUrl.value = true
  try {
    urlLatency.value = await relayStore.testUrl(form.baseUrl.trim())
  } finally {
    testingUrl.value = false
  }
}

// ============ 获取模型、选择模型、补全参数 ============
const fetching = ref(false)
/** 上一次获取 / 选择的结果，显示在模型列表标题下面；失败时原样给出原因 */
const fetchNote = ref<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null)
/** 这次打开表单后从供应商取到的模型；null 表示还没取过 */
const fetched = ref<RelayFetchedModel[] | null>(null)
const pickerOpen = ref(false)

/**
 * 查到的模型资料，按 id。中转站的 /v1/models 只给 id，上下文、档位这些由主进程查 models.dev 与本机 Kiro 列表。
 * 选择器展示的摘要和应用选择时自动填充的参数都来自这里。
 */
const metadata = ref<Record<string, RelayModelMeta>>({})
const metaLoading = ref(false)
/** models.dev 这次没拿到时的说明 */
const metaNote = ref('')
/** 正在进行的资料查询：「应用」要等它查完再补空格 */
let metaPending: Promise<void> | null = null
const applyingMeta = ref(false)

/* 换了请求地址，按地址认出的供应商可能就不同了，之前查到的资料作废 */
watch(
  () => form.baseUrl,
  () => {
    metadata.value = {}
  }
)

function devNote(result: RelayModelMetaResult): string {
  if (!result.modelsDevError) return ''
  return result.modelsDevAt
    ? t('relay.metaDevStale', {
        error: result.modelsDevError,
        at: new Date(result.modelsDevAt).toLocaleString(locale.value)
      })
    : t('relay.metaDevMissing', { error: result.modelsDevError })
}

/** 查还没查过的那些 id；查不到的不记，下次再查（主进程有缓存，很快） */
async function lookup(ids: string[]): Promise<void> {
  const want = [...new Set(ids.map((id) => id.trim()).filter((id) => id && !(id in metadata.value)))]
  if (!want.length) return
  metaLoading.value = true
  try {
    const result = await relayStore.modelMetadata({ baseUrl: form.baseUrl.trim(), ids: want })
    metadata.value = { ...metadata.value, ...result.metadata }
    metaNote.value = devNote(result)
  } finally {
    metaLoading.value = false
  }
}

/**
 * 用表单里的地址、Key、协议向供应商取模型列表，取到就弹出「选择模型」（照 cc-switch）：
 * 勾选的加入列表、取消勾选的移出，列表里原有的行（填过的显示名、上下文等）不受影响。
 * 同时在后台查这些模型的资料，选择器里边查边显示。
 */
async function fetchModels(): Promise<void> {
  errors.baseUrl = checkBaseUrl()
  errors.apiKey = form.apiKey.trim() ? '' : t('relay.apiKeyRequired')
  errors.protocols = form.protocols.length ? '' : t('relay.protocolsRequired')
  if (errors.baseUrl || errors.apiKey || errors.protocols) return
  fetching.value = true
  fetchNote.value = null
  try {
    const { data, error } = await relayStore.fetchModels({
      baseUrl: form.baseUrl.trim(),
      apiKey: form.apiKey.trim(),
      protocols: RELAY_PROTOCOLS.filter((p) => form.protocols.includes(p))
    })
    if (!data) {
      fetchNote.value = { type: 'error', text: t('relay.fetchModelsError', { error: error ?? '' }) }
      return
    }
    if (!data.models.length) {
      fetchNote.value = { type: 'warning', text: t('relay.fetchModelsEmpty') }
      return
    }
    fetched.value = data.models
    fetchNote.value = { type: 'success', text: t('relay.fetchModelsResult', { count: data.models.length }) }
    pickerOpen.value = true
    metaPending = lookup([...data.models.map((m) => m.id), ...rows.value.map((row) => row.id)])
  } finally {
    fetching.value = false
  }
}

/** 选择器的「应用」：移除取消勾选的，新勾选的按供应商返回的顺序接在末尾，再按查到的资料补空格 */
async function applyPick(selection: { add: string[]; remove: string[] }): Promise<void> {
  const removed = new Set(selection.remove)
  const names = new Map(fetched.value?.map(m => [m.id, m.name]))
  const added = selection.add.map(id => newRow({ id, name: names.get(id) }))
  const retained = rows.value.filter(row => !isBlankRow(row) && !removed.has(row.id.trim()))
  rows.value = [...retained.map(row => {
    // 旧版拉取时把 id 填入了显示名。只补缺省值，保留用户改过的名字。
    const name = names.get(row.id.trim())
    return name && (!row.name.trim() || row.name.trim() === row.id.trim()) ? { ...row, name } : row
  }), ...added]
  fetchNote.value = {
    type: 'success',
    text: t('relay.pickApplied', { added: selection.add.length, removed: selection.remove.length })
  }
  if (!rows.value.length) return
  // 应用时也补齐已选模型的缺失参数。资料查询未结束时可以继续编辑，保存前等待本次补齐。
  const selected = new Map(rows.value.map(row => [row.key, row.id.trim()]))
  applyingMeta.value = true
  try {
    await metaPending
    rows.value = rows.value.map(row => {
      const id = row.id.trim()
      return selected.get(row.key) === id ? fillRowFromMeta(row, metadata.value[id]) : row
    })
  } finally {
    applyingMeta.value = false
  }
}

// ============ 保存 ============

async function submit(): Promise<void> {
  if (!validate()) return
  const models = modelsFromRows(rows.value)
  const defaultRow = rows.value.find((row) => row.key === defaultKey.value)
  const defaultModel = defaultRow?.id.trim()
  const input: RelayProviderInput = {
    name: form.name.trim(),
    note: form.note.trim() || undefined,
    websiteUrl: form.websiteUrl.trim() || undefined,
    apiKey: form.apiKey.trim(),
    baseUrl: form.baseUrl.trim(),
    // 按固定顺序存，供应商卡片上的协议标签顺序才稳定
    protocols: RELAY_PROTOCOLS.filter((p) => form.protocols.includes(p)),
    models,
    defaultModel: defaultModel && models.some((m) => m.id === defaultModel) ? defaultModel : undefined
  }
  if (props.provider) input.id = props.provider.id
  const id = await relayStore.saveProvider(input)
  if (!id) return
  message.success(
    editing.value ? t('relay.providerSaved', { name: input.name }) : t('relay.providerAdded', { name: input.name })
  )
  emit('saved', id)
  emit('close')
}
</script>

<template>
  <a-modal
    :open="true"
    centered
    :width="1100"
    :title="editing ? $t('relay.editProviderTitle', { name: props.provider?.name ?? '' }) : $t('relay.addProviderTitle')"
    :ok-text="$t('common.save')"
    :cancel-text="$t('common.cancel')"
    :confirm-loading="applyingMeta || relayStore.busy === 'save'"
    :mask-closable="false"
    @ok="submit"
    @cancel="emit('close')"
  >
    <!--
      表单固定用默认尺寸，不跟随设置里的「控件尺寸」：模型表一行八列，放大后挤得看不清，
      和 cc-switch 的同一张表也对得上。选择模型的弹窗同理（见 RelayModelPicker）。
    -->
    <a-config-provider component-size="middle">
    <div class="provider-scroll">
      <a-form layout="vertical" class="provider-form">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item
              :label="$t('relay.fieldName')"
              required
              :validate-status="errors.name ? 'error' : ''"
              :help="errors.name || undefined"
            >
              <a-input v-model:value="form.name" :maxlength="40" :placeholder="$t('relay.namePlaceholder')" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item :label="$t('common.note')">
              <a-input v-model:value="form.note" :maxlength="80" :placeholder="$t('relay.notePlaceholder')" />
            </a-form-item>
          </a-col>
        </a-row>

        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item
              :label="$t('relay.fieldWebsite')"
              :validate-status="errors.websiteUrl ? 'error' : ''"
              :help="errors.websiteUrl || undefined"
            >
              <a-input v-model:value="form.websiteUrl" :placeholder="$t('relay.websitePlaceholder')" />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <!-- 密码框默认遮住，右侧小眼睛可看明文：Key 是这张表单里唯一要防截图的东西 -->
            <a-form-item
              label="API Key"
              required
              :validate-status="errors.apiKey ? 'error' : ''"
              :help="errors.apiKey || undefined"
            >
              <a-input-password
                v-model:value="form.apiKey"
                :placeholder="$t('relay.apiKeyPlaceholder')"
                autocomplete="off"
              />
            </a-form-item>
          </a-col>
        </a-row>

        <a-form-item
          :label="$t('relay.fieldBaseUrl')"
          required
          :validate-status="errors.baseUrl ? 'error' : ''"
          :help="errors.baseUrl || undefined"
        >
          <div class="inline-row">
            <a-input v-model:value="form.baseUrl" placeholder="https://your-api-endpoint.com" />
            <a-button :loading="testingUrl" @click="testUrl">
              <template #icon><ThunderboltOutlined /></template>
              {{ $t('relay.testLatency') }}
            </a-button>
          </div>
          <template #extra>
            <span v-if="urlLatency" :class="['latency', latencyLevel(urlLatency)]">
              {{ latencyText(urlLatency) }}
              <span class="muted">· {{ latencyDetail(urlLatency) }}</span>
            </span>
            <span v-else>{{ $t('relay.baseUrlHint') }}</span>
          </template>
        </a-form-item>

        <a-form-item
          :label="$t('relay.fieldProtocols')"
          :validate-status="errors.protocols ? 'error' : ''"
          :help="errors.protocols || undefined"
          :extra="errors.protocols ? undefined : $t('relay.protocolsHint')"
        >
          <a-checkbox-group v-model:value="form.protocols" :options="protocolOptions" />
        </a-form-item>

        <RelayModelTable
          ref="tableRef"
          v-model:rows="rows"
          :fetching="fetching || applyingMeta"
          :fetched="!!fetched"
          :fetch-note="fetchNote"
          :error="modelError"
          @fetch="fetchModels"
          @pick="pickerOpen = true"
        />

        <a-form-item :label="$t('relay.fieldDefaultModel')" :extra="$t('relay.defaultModelHint')" class="last-item">
          <a-select
            v-model:value="defaultSelect"
            :options="defaultOptions"
            show-search
            option-filter-prop="label"
            allow-clear
            :placeholder="firstModelId ? $t('relay.defaultModelPlaceholder', { model: firstModelId }) : $t('relay.noModels')"
            :disabled="!defaultOptions.length"
          />
        </a-form-item>
      </a-form>
    </div>
    </a-config-provider>

    <RelayModelPicker
      v-model:open="pickerOpen"
      :models="fetched ?? []"
      :configured-ids="rows.map((row) => row.id)"
      :fetching="fetching"
      :metadata="metadata"
      :meta-loading="metaLoading"
      :meta-note="metaNote"
      @apply="applyPick"
      @refresh="fetchModels"
    />
  </a-modal>
</template>

<style scoped>
/*
 * 只滚动表单：标题与底部按钮留在原处。左右用负外边距贴到弹窗内边距的边上，
 * 滚动条落在弹窗右边缘，内容区仍与标题对齐。高度扣掉标题、底部按钮与上下留白。
 */
.provider-scroll {
  max-height: calc(100vh - 200px);
  margin: 0 -24px;
  padding: 0 24px;
  overflow-y: auto;
}
.provider-form { margin-top: 8px; }
.last-item { margin-bottom: 4px; }
/* 输入框占满剩余宽度，右侧按钮按文字宽度 */
.inline-row { display: flex; align-items: flex-start; gap: 8px; }
.inline-row > :first-child { flex: 1 1 auto; min-width: 0; }
.inline-row > .ant-btn { flex: 0 0 auto; }
.latency { font-variant-numeric: tabular-nums; word-break: break-all; }
.latency.good { color: #52c41a; }
.latency.slow { color: #d48806; }
.latency.bad { color: #ff4d4f; }
.muted { color: var(--kal-muted); }
</style>
