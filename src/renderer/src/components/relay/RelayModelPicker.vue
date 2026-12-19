<script setup lang="ts">
/**
 * 「选择模型」弹窗：列出从供应商取到的模型，勾选的加入模型列表，取消勾选的从列表移除。
 * 照 cc-switch 的 FetchedModelPicker：搜索（按 id 与 owned_by）、全选 / 全不选（只作用于当前看得到的）、
 * 只看已选、已选 N / 共 M、重新获取；每行右侧是查到的资料摘要「1M · 推理 · 图片」和 owned_by。
 * 列表里已有、但供应商这次没返回的模型单独排在最前面，免得一点「应用」就被悄悄删掉而用户没注意。
 *
 * 草稿在每次打开时按当前模型列表重建，取消不改任何东西。
 */
import { computed, nextTick, ref, watch } from 'vue'
import { LoadingOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons-vue'
import { metaDetail, metaSummary } from './relayModelRows'
import type { RelayFetchedModel, RelayModelMeta } from '@shared/types'

const props = defineProps<{
  open: boolean
  models: RelayFetchedModel[]
  /** 模型列表里现有的实际请求模型 */
  configuredIds: string[]
  fetching: boolean
  metadata: Record<string, RelayModelMeta>
  /** 正在查模型资料 */
  metaLoading: boolean
  /** models.dev 没拿到时的说明（用的是旧资料或只有本机 Kiro 列表） */
  metaNote: string
}>()
const emit = defineEmits<{
  'update:open': [boolean]
  apply: [selection: { add: string[]; remove: string[] }]
  refresh: []
}>()

const query = ref('')
const onlySelected = ref(false)
const draft = ref(new Set<string>())
const searchRef = ref<{ focus: () => void } | null>(null)

const configured = computed(() => [...new Set(props.configuredIds.map((id) => id.trim()).filter(Boolean))])
const fetchedIds = computed(() => props.models.map((m) => m.id))
/** 列表里有、供应商这次没返回的 */
const extraIds = computed(() => {
  const fetched = new Set(fetchedIds.value)
  return configured.value.filter((id) => !fetched.has(id))
})
const nameOf = computed(() => new Map(props.models.map(m => [m.id, m.name ?? ''])))
const ownerOf = computed(() => new Map(props.models.map((m) => [m.id, m.ownedBy ?? ''])))
/** 有一个模型带 owned_by 才显示这一列，全都没有就不占地方 */
const showOwner = computed(() => props.models.some((m) => m.ownedBy))

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    draft.value = new Set(configured.value)
    query.value = ''
    onlySelected.value = false
    await nextTick()
    searchRef.value?.focus()
  },
  { immediate: true }
)

function matches(id: string): boolean {
  if (onlySelected.value && !draft.value.has(id)) return false
  const q = query.value.trim().toLowerCase()
  if (!q) return true
  return id.toLowerCase().includes(q) || nameOf.value.get(id)?.toLowerCase().includes(q) || (ownerOf.value.get(id) ?? '').toLowerCase().includes(q)
}

const visibleExtra = computed(() => extraIds.value.filter(matches))
const visibleFetched = computed(() => fetchedIds.value.filter(matches))
const visibleIds = computed(() => [...visibleExtra.value, ...visibleFetched.value])
const total = computed(() => extraIds.value.length + fetchedIds.value.length)

function toggle(id: string, checked: boolean): void {
  const next = new Set(draft.value)
  if (checked) next.add(id)
  else next.delete(id)
  draft.value = next
}

/** 全选 / 全不选只动当前看得到的那些：先搜「claude」再全选，就是只加 claude 系 */
function setVisible(checked: boolean): void {
  const next = new Set(draft.value)
  for (const id of visibleIds.value) {
    if (checked) next.add(id)
    else next.delete(id)
  }
  draft.value = next
}

function close(): void {
  emit('update:open', false)
}

/** 没有增删也要同步供应商补充的显示名。 */
function apply(): void {
  const current = new Set(configured.value)
  const add = fetchedIds.value.filter((id) => draft.value.has(id) && !current.has(id))
  const remove = configured.value.filter((id) => !draft.value.has(id))
  emit('apply', { add, remove })
  close()
}
</script>

<template>
  <a-modal
    :open="props.open"
    :width="560"
    centered
    :title="$t('relay.pickerTitle')"
    :ok-text="$t('relay.pickerApply')"
    :cancel-text="$t('common.cancel')"
    :ok-button-props="{ disabled: props.fetching }"
    @ok="apply"
    @cancel="close"
  >
    <!-- 搜索框与全选 / 全不选固定默认尺寸，不跟随设置里的「控件尺寸」 -->
    <a-config-provider component-size="middle">
    <div class="picker">
      <div class="picker-lead">
        <span class="muted">{{ $t('relay.pickerLead') }}</span>
        <a-tooltip :title="$t('relay.pickerRefresh')">
          <a-button type="text" size="small" :aria-label="$t('relay.pickerRefresh')" @click="emit('refresh')">
            <template #icon><ReloadOutlined :spin="props.fetching" /></template>
          </a-button>
        </a-tooltip>
      </div>

      <div class="picker-tools">
        <a-input
          ref="searchRef"
          v-model:value="query"
          allow-clear
          :placeholder="$t('relay.pickerSearch')"
          @press-enter.prevent
        >
          <template #prefix><SearchOutlined class="muted" /></template>
        </a-input>
        <a-button type="text" :disabled="!visibleIds.length" @click="setVisible(true)">{{ $t('relay.pickerSelectAll') }}</a-button>
        <a-button type="text" :disabled="!visibleIds.length" @click="setVisible(false)">{{ $t('relay.pickerSelectNone') }}</a-button>
      </div>

      <div class="picker-count">
        <span class="muted">
          {{ $t('relay.pickerCount', { selected: draft.size, total }) }}
          <template v-if="props.metaLoading">
            · <LoadingOutlined /> {{ $t('relay.pickerMetaLoading') }}
          </template>
        </span>
        <a-checkbox v-model:checked="onlySelected">{{ $t('relay.pickerOnlySelected') }}</a-checkbox>
      </div>
      <div v-if="props.metaNote" class="picker-note">{{ props.metaNote }}</div>

      <div class="picker-list">
        <div v-if="props.fetching" class="picker-empty muted"><LoadingOutlined /> {{ $t('relay.pickerFetching') }}</div>
        <div v-else-if="!visibleIds.length" class="picker-empty muted">{{ $t('relay.pickerNoMatch') }}</div>
        <template v-else>
          <template v-if="visibleExtra.length">
            <div class="picker-group">{{ $t('relay.pickerNotInProvider') }}</div>
            <div
              v-for="id in visibleExtra"
              :key="`x-${id}`"
              class="picker-row"
              role="checkbox"
              tabindex="0"
              :aria-checked="draft.has(id)"
              @click="toggle(id, !draft.has(id))"
              @keydown.space.prevent="toggle(id, !draft.has(id))"
            >
              <a-checkbox :checked="draft.has(id)" class="row-check" tabindex="-1" />
              <span class="row-id" :title="id">{{ id }}</span>
              <span class="row-meta" :title="metaDetail(props.metadata[id])">{{ metaSummary(props.metadata[id]) }}</span>
              <span v-if="showOwner" class="row-owner" />
            </div>
            <div v-if="visibleFetched.length" class="picker-group">{{ $t('relay.pickerFromProvider') }}</div>
          </template>
          <!-- 整行可点：复选框本身不接收点击（pointer-events: none），免得点在框上触发两次 -->
          <div
            v-for="id in visibleFetched"
            :key="id"
            class="picker-row"
            role="checkbox"
            tabindex="0"
            :aria-checked="draft.has(id)"
            @click="toggle(id, !draft.has(id))"
            @keydown.space.prevent="toggle(id, !draft.has(id))"
          >
            <a-checkbox :checked="draft.has(id)" class="row-check" tabindex="-1" />
            <span class="row-id" :title="nameOf.get(id) || id">{{ id }}{{ nameOf.get(id) && nameOf.get(id) !== id ? ' · ' + nameOf.get(id) : '' }}</span>
            <span class="row-meta" :title="metaDetail(props.metadata[id])">{{ metaSummary(props.metadata[id]) }}</span>
            <span v-if="showOwner" class="row-owner" :title="ownerOf.get(id)">{{ ownerOf.get(id) }}</span>
          </div>
        </template>
      </div>
    </div>
    </a-config-provider>
  </a-modal>
</template>

<style scoped>
.picker { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
.picker-lead { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
.picker-tools { display: flex; align-items: center; gap: 4px; }
.picker-tools > :first-child { flex: 1 1 auto; min-width: 0; margin-inline-end: 4px; }
.picker-count { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
.picker-note { color: #d48806; font-size: 12px; word-break: break-word; }
.picker-list {
  height: 420px;
  max-height: calc(100vh - 360px);
  min-height: 160px;
  overflow-y: auto;
  border: 1px solid var(--kal-border);
  border-radius: 10px;
}
.picker-empty { display: flex; align-items: center; justify-content: center; gap: 6px; height: 100%; font-size: 13px; }
.picker-group {
  padding: 8px 14px 4px;
  color: var(--kal-muted);
  font-size: 12px;
  font-weight: 600;
}
.picker-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--kal-border);
  cursor: pointer;
}
.picker-row:last-child { border-bottom: 0; }
.picker-row:hover { background: var(--kal-block-bg); }
.picker-row:focus-visible { outline: 2px solid var(--kal-primary); outline-offset: -2px; }
.row-check { pointer-events: none; }
.row-id { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row-meta { flex: 0 0 auto; color: var(--kal-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.row-owner {
  flex: 0 0 80px;
  overflow: hidden;
  color: var(--kal-muted);
  font-size: 12px;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted { color: var(--kal-muted); }
</style>
