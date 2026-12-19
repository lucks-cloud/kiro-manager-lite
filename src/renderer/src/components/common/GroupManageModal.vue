<script setup lang="ts">
/**
 * 分组管理弹窗：新建、改名、删除、排序都集中在这里。
 * 从分组筛选浮层标题右侧的「管理」或批量设置分组弹窗的「管理分组」打开。
 *
 * 点分组是勾选 / 取消勾选，配合全选、反选做批量删除；长按拖动排序，右键或三点改名、删除。
 * 账号列表与 API Key 列表共用，读写全部走 GroupApi。
 */
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons-vue'
import GroupGrid from '@/components/common/GroupGrid.vue'
import GroupEmpty from '@/components/common/GroupEmpty.vue'
import type { GroupApi } from '@/utils/groupApi'
import { t } from '@/i18n'
import type { AccountGroup } from '@shared/types'

const props = defineProps<{
  api: GroupApi
  /** 条目名称，用于文案：账号 / Key */
  entity: string
}>()

const emit = defineEmits<{ close: [] }>()

const groups = computed(() => props.api.groups)
const counts = computed(() => props.api.counts)

const checked = ref<string[]>([])
const newName = ref('')
const saving = ref(false)
const deleting = ref(false)
const renaming = ref<AccountGroup | null>(null)
const renameValue = ref('')
/** 改名的校验错误，显示在输入框下方；改动输入后清掉 */
const renameError = ref('')
watch(renameValue, () => (renameError.value = ''))

// 分组被删掉（这里或别处）后，勾选里不能留下已经不存在的 id
watch(groups, (list) => {
  const alive = new Set(list.map((g) => g.id))
  checked.value = checked.value.filter((id) => alive.has(id))
})

const allChecked = computed(
  () => groups.value.length > 0 && checked.value.length === groups.value.length
)
/** 勾选的分组下共有多少条目，工具栏里提示 */
const checkedItems = computed(() =>
  checked.value.reduce((sum, id) => sum + (counts.value[id] ?? 0), 0)
)

function toggle(id: string): void {
  checked.value = checked.value.includes(id)
    ? checked.value.filter((v) => v !== id)
    : [...checked.value, id]
}

function checkAll(): void {
  checked.value = allChecked.value ? [] : groups.value.map((g) => g.id)
}

function invert(): void {
  const set = new Set(checked.value)
  checked.value = groups.value.filter((g) => !set.has(g.id)).map((g) => g.id)
}

async function submitNew(): Promise<void> {
  const name = newName.value.trim()
  if (!name || saving.value) return
  saving.value = true
  try {
    const res = await props.api.add(name)
    if (res.error) return void message.error(res.error)
    newName.value = ''
    // 同名会复用已有分组，什么也没新建，用警告提示
    if (res.created) message.success(t('components.groupAdded', { name: `${res.group?.name}` }))
    else message.warning(t('components.groupExists', { name: `${res.group?.name}` }))
  } finally {
    saving.value = false
  }
}

/** 删除气泡里的说明：其下有条目时提醒会变为未分组，条目本身不删 */
function removeText(ids: string[], label: string): string {
  const items = ids.reduce((sum, id) => sum + (counts.value[id] ?? 0), 0)
  return items
    ? t('components.groupRemoveConfirmItems', { label, count: items, entity: props.entity })
    : t('components.groupRemoveConfirm', { label })
}

const batchRemoveText = computed(() =>
  removeText(checked.value, t('components.groupSelectedLabel', { count: checked.value.length }))
)

function groupRemoveText(group: AccountGroup): string {
  return removeText([group.id], t('components.groupNamedLabel', { name: group.name }))
}

/** 气泡里确认后执行；GroupApi 只有单个删除，逐个删 */
async function removeIds(ids: string[]): Promise<void> {
  deleting.value = true
  try {
    for (const id of ids) {
      const error = await props.api.remove(id)
      if (error) return void message.error(error)
    }
    message.success(t('components.groupDeleted', { count: ids.length }))
  } finally {
    deleting.value = false
  }
}

function openRename(group: AccountGroup): void {
  renaming.value = group
  renameValue.value = group.name
  renameError.value = ''
}

async function submitRename(): Promise<void> {
  const target = renaming.value
  if (!target) return
  const error = await props.api.rename(target.id, renameValue.value)
  if (error) return void (renameError.value = error)
  renaming.value = null
  message.success(t('components.groupRenamed'))
}

async function reorder(orderedIds: string[]): Promise<void> {
  const error = await props.api.reorder(orderedIds)
  if (error) message.error(error)
}
</script>

<template>
  <a-modal
    :open="true"
    :title="$t('components.groupManage')"
    centered
    width="760px"
    :z-index="1050"
    :footer="null"
    @cancel="emit('close')"
  >
    <div class="manage">
      <!-- 输入框与按钮做成一组；不写 size，跟随全局组件尺寸设置 -->
      <a-space-compact block>
        <a-input
          v-model:value="newName"
          :placeholder="$t('components.groupNewPlaceholder')"
          :maxlength="30"
          allow-clear
          @press-enter="submitNew"
        />
        <a-button type="primary" :disabled="!newName.trim()" :loading="saving" @click="submitNew">
          <template #icon><PlusOutlined /></template>
          {{ $t('common.add') }}
        </a-button>
      </a-space-compact>

      <div class="toolbar">
        <span class="muted">
          {{
            checked.length
              ? $t('components.groupCheckedSummary', { count: checked.length, items: checkedItems, entity: props.entity })
              : $t('components.groupManageHint')
          }}
        </span>
        <a-space :size="4">
          <a-button size="small" :disabled="!groups.length" @click="checkAll">
            {{ allChecked ? $t('common.deselectAll') : $t('common.selectAll') }}
          </a-button>
          <a-button size="small" :disabled="!groups.length" @click="invert">{{ $t('components.groupInvert') }}</a-button>
          <a-popconfirm
            :disabled="!checked.length"
            placement="bottomRight"
            :title="$t('components.groupBatchDeleteTitle')"
            :description="batchRemoveText"
            :ok-text="$t('components.confirmDelete')"
            :cancel-text="$t('common.cancel')"
            :ok-button-props="{ danger: true }"
            :overlay-style="{ zIndex: 1100, maxWidth: '320px' }"
            @confirm="removeIds([...checked])"
          >
            <a-button size="small" danger :disabled="!checked.length" :loading="deleting">
              <template #icon><DeleteOutlined /></template>
              {{ $t('components.groupBatchDelete') }}
            </a-button>
          </a-popconfirm>
        </a-space>
      </div>

      <GroupGrid
        v-if="groups.length"
        :groups="groups"
        :selected="checked"
        :counts="counts"
        fixed-height
        multiple
        editable
        :remove-text="groupRemoveText"
        @select="toggle"
        @rename="openRename"
        @remove="(group) => removeIds([group.id])"
        @reorder="reorder"
      />
      <GroupEmpty v-else :text="$t('components.groupEmptyManage')" height="432px" />
    </div>

    <a-modal
      v-if="renaming"
      :open="true"
      :title="$t('components.groupRename')"
      centered
      width="420px"
      :z-index="1100"
      :ok-text="$t('common.save')"
      :cancel-text="$t('common.cancel')"
      @ok="submitRename"
      @cancel="renaming = null"
    >
      <a-form-item
        :validate-status="renameError ? 'error' : ''"
        :help="renameError || undefined"
        style="margin: 0"
      >
        <a-input
          v-model:value="renameValue"
          :placeholder="$t('components.groupNamePlaceholder')"
          :maxlength="30"
          allow-clear
          @press-enter="submitRename"
        />
      </a-form-item>
    </a-modal>
  </a-modal>
</template>

<style scoped>
.manage {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 输入框吃掉剩余宽度，按钮按内容宽 */
.manage :deep(.ant-space-compact .ant-input-affix-wrapper),
.manage :deep(.ant-space-compact .ant-input) {
  flex: 1;
  min-width: 0;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
}


.muted {
  color: var(--kal-muted);
}
</style>
