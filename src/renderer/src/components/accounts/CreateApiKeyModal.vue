<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { message } from 'ant-design-vue'
import { CopyOutlined, DeleteOutlined, KeyOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import AddApiKeyModal from '@/components/keys/AddApiKeyModal.vue'
import { t } from '@/i18n'
import { displayEmail } from '@/utils/display'
import { usePrivacy } from '@/composables/usePrivacy'
import { formatFullDateTime } from '@/utils/format'
import { toPlain } from '@/utils/ipc'
import { applyControlResult, randomKeyName } from '@/utils/accountApiKey'
import { freshAccount } from '@/utils/freshAccount'
import { confirmDanger, copyText } from '@/utils/ui'
import { errorMessage } from '@shared/errors'
import type { Account, AccountApiKeyItem, CreateApiKeyResult } from '@shared/types'

const props = defineProps<{ account: Account }>()
const emit = defineEmits<{ close: [] }>()


const { maskAccount } = usePrivacy()

const label = ref('')
const creating = ref(false)
const loading = ref(false)
/** 是否已成功加载过一次：首次加载只显示加载态，加载成功后才显示标题与表格 */
const loaded = ref(false)
const listError = ref('')
const keys = ref<AccountApiKeyItem[]>([])
/**
 * 刚生成的 Key，完整明文只存在这里。
 * 它对应的弹窗一关就置空，之后列表里只剩前缀，与上游「只给一次」的行为一致。
 */
const freshKey = ref<CreateApiKeyResult | null>(null)
/** 「添加到 API Key 管理」弹窗 */
const addOpen = ref(false)

/** 明文弹窗要压在管理弹窗之上，添加弹窗再压在它之上 */
const FRESH_MODAL_Z_INDEX = 1100

const email = computed(() => displayEmail(props.account.email, maskAccount('email')))

const columns = computed(() => [
  { title: t('accountForms.name'), dataIndex: 'label', key: 'label', width: 130, ellipsis: true },
  { title: t('accountForms.apiKeyPrefixColumn'), key: 'key' },
  { title: t('accountForms.createdAt'), key: 'createdAt', width: 160 },
  { title: t('accountForms.apiKeyActions'), key: 'action', width: 64, align: 'center' as const }
])

/** 正在删除的 keyId，用于该行按钮的加载态 */
const deletingId = ref('')

/** 正在为账号续期 Token，首次加载的文案据此切换 */
const refreshingToken = ref(false)

/**
 * 控制面要未过期的 accessToken，过期时上游回 400 AccessDeniedException "Invalid token"。
 * 和测活弹窗一样，每次请求前按需续期一次（见 utils/freshAccount），续期失败按错误抛出。
 */
function freshTarget(): Promise<Account> {
  return freshAccount(props.account, (refreshing) => (refreshingToken.value = refreshing))
}

async function loadList(): Promise<void> {
  if (loading.value) return
  loading.value = true
  try {
    const account = await freshTarget()
    const res = await window.api.listAccountApiKeys(toPlain(account))
    if (!res.success || !res.data) {
      listError.value = res.error || t('accountForms.apiKeyListFailed')
      return
    }
    listError.value = ''
    keys.value = res.data.keys
    loaded.value = true
    applyControlResult(account, res.data)
  } catch (cause) {
    listError.value = errorMessage(cause)
  } finally {
    loading.value = false
  }
}

async function submit(): Promise<void> {
  if (creating.value || deletingId.value || loading.value) return
  // 名称非必填：留空则用时间戳随机名提交
  const name = label.value.trim() || randomKeyName()

  creating.value = true
  try {
    // 响应式代理无法结构化克隆，过 IPC 前先剥成普通对象
    const account = await freshTarget()
    const res = await window.api.createAccountApiKey(toPlain(account), name)
    if (!res.success || !res.data) return void message.error(res.error || t('accountForms.apiKeyCreateFailed'))

    const data = res.data
    applyControlResult(account, data)
    label.value = ''
    freshKey.value = data

    // 响应已有完整行时直接插入，缺少可删除的 ID 或原列表未加载才补查。
    const rowId = data.apiKeyId
    if (!rowId || !loaded.value || listError.value) {
      await loadList()
      return
    }
    keys.value = [
      {
        keyId: rowId,
        label: data.label,
        keyPrefix: data.keyPrefix || data.apiKey.slice(0, 12),
        createdAt: data.createdAt
      },
      ...keys.value.filter((item) => item.keyId !== rowId)
    ]
  } catch (cause) {
    message.error(errorMessage(cause))
  } finally {
    creating.value = false
  }
}

/** 删除成功后只移除对应行 */
function removeKey(record: AccountApiKeyItem): void {
  confirmDanger({
    title: t('accountForms.apiKeyDeleteTitle'),
    content: t('accountForms.apiKeyDeleteConfirm', { name: record.label || record.keyPrefix }),
    okText: t('accountForms.apiKeyDeleteOk'),
    okButtonProps: { type: 'primary', danger: true },
    onOk: async () => {
      if (creating.value || deletingId.value || loading.value) return
      deletingId.value = record.keyId
      try {
        const account = await freshTarget()
        const res = await window.api.deleteAccountApiKey(toPlain(account), record.keyId)
        if (!res.success) return void message.error(res.error || t('accountForms.apiKeyDeleteFailed'))
        if (res.data) applyControlResult(account, res.data)
        keys.value = keys.value.filter(item => item.keyId !== record.keyId)
        message.success(t('accountForms.apiKeyDeleted'))
      } catch (cause) {
        message.error(errorMessage(cause))
      } finally {
        deletingId.value = ''
      }
    }
  })
}

function copyFresh(): void {
  if (!freshKey.value) return
  copyText(freshKey.value.apiKey, t('accountForms.apiKeyFullCopied'))
}

/** 关闭明文弹窗即丢弃完整 Key（顶部提示已说明只显示这一次） */
function closeFresh(): void {
  freshKey.value = null
}

onMounted(loadList)
</script>

<template>
  <a-modal
    :open="true"
    :title="$t('accountForms.apiKeyTitle', { email })"
    centered
    width="780px"
    :footer="null"
    wrap-class-name="api-key-modal"
    @cancel="emit('close')"
  >
    <div class="modal-body">
      <a-form layout="vertical" class="create-form">
        <a-row :gutter="12" align="bottom">
          <a-col :span="18">
            <a-form-item :label="$t('accountForms.apiKeyNameLabel')">
              <a-input
                v-model:value="label"
                :placeholder="$t('accountForms.apiKeyNamePlaceholder')"
                :maxlength="64"
                allow-clear
                @press-enter="submit"
              />
            </a-form-item>
          </a-col>
          <a-col :span="6">
            <a-form-item label=" ">
              <a-button type="primary" block :loading="creating" :disabled="loading || !!deletingId" @click="submit">
                {{ $t('accountForms.apiKeyCreate') }}
              </a-button>
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>

      <!-- 出错时整块换成结果页：标题栏、计数与表格都不显示，避免「0 个 / 暂无数据」
           这类会被误读成「该账号没有 Key」的信息 -->
      <template v-if="listError">
        <div class="table-area table-area-error">
          <a-result status="error" :title="$t('accountForms.apiKeyListFailed')" :sub-title="listError">
            <template #extra>
              <a-button type="primary" :loading="loading" :disabled="creating || !!deletingId" @click="loadList">
                <template #icon><ReloadOutlined /></template>
                {{ $t('common.retry') }}
              </a-button>
            </template>
          </a-result>
        </div>
      </template>

      <!-- 首次加载还没出结果：只显示加载态，不先把标题和空表格摆出来 -->
      <template v-else-if="!loaded">
        <div class="table-area table-area-error">
          <a-spin
            :spinning="true"
            :tip="refreshingToken ? $t('accountForms.renewingToken') : $t('accountForms.loadingDots')"
          />
        </div>
      </template>

      <template v-else>
        <div class="list-head">
          <span class="list-title">{{ $t('accountForms.apiKeyListTitle', { count: keys.length }) }}</span>
          <a-button type="text" size="small" :loading="loading" :disabled="creating || !!deletingId" @click="loadList">
            <template #icon><ReloadOutlined /></template>
            {{ $t('common.refresh') }}
          </a-button>
        </div>

        <!-- 表格区域按剩余高度撑满：空列表时同样保留这块高度，弹窗不会忽高忽低 -->
        <div class="table-area">
          <a-table
            :columns="columns"
            :data-source="keys"
            row-key="keyId"
            size="small"
            :loading="loading"
            :pagination="false"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'label'">
                <span :title="record.label">{{ record.label || '-' }}</span>
              </template>
              <template v-else-if="column.key === 'key'">
                <span class="mono key-text">{{ record.keyPrefix }}…</span>
              </template>
              <template v-else-if="column.key === 'createdAt'">
                <span class="muted mono">{{ formatFullDateTime(record.createdAt) }}</span>
              </template>
              <template v-else-if="column.key === 'action'">
                <a-button
                  type="text"
                  size="small"
                  danger
                  :loading="deletingId === record.keyId"
                  :disabled="creating || loading || (!!deletingId && deletingId !== record.keyId)"
                  :title="$t('common.delete')"
                  @click="removeKey(record)"
                >
                  <template #icon><DeleteOutlined /></template>
                </a-button>
              </template>
            </template>
            <template #emptyText>
              <span class="muted">{{ loading ? $t('accountForms.loadingDots') : $t('accountForms.apiKeyEmpty') }}</span>
            </template>
          </a-table>
        </div>
      </template>

      <div class="modal-foot">
        <a-button type="primary" @click="emit('close')">{{ $t('common.done') }}</a-button>
      </div>
    </div>
  </a-modal>

  <!-- 明文只在这个弹窗里出现一次，关掉就只剩前缀 -->
  <a-modal
    v-if="freshKey"
    :open="true"
    :title="$t('accountForms.apiKeyCreatedTitle')"
    centered
    width="560px"
    :z-index="FRESH_MODAL_Z_INDEX"
    @cancel="closeFresh"
  >
    <a-alert
      type="warning"
      show-icon
      :description="$t('accountForms.apiKeyShowOnce')"
    />
    <div class="fresh-rows">
      <div class="fresh-row">
        <span class="fresh-label muted">{{ $t('accountForms.name') }}</span>
        <span class="fresh-value">{{ freshKey.label || '-' }}</span>
      </div>
      <div class="fresh-row">
        <span class="fresh-label muted">{{ $t('accountForms.createdAt') }}</span>
        <span class="fresh-value mono">{{ formatFullDateTime(freshKey.createdAt) }}</span>
      </div>
      <div class="fresh-row">
        <span class="fresh-label muted">{{ $t('accountForms.region') }}</span>
        <span class="fresh-value mono">{{ freshKey.region }}</span>
      </div>
      <div class="fresh-row">
        <span class="fresh-label muted">API Key</span>
        <div class="key-box mono">{{ freshKey.apiKey }}</div>
      </div>
    </div>
    <!-- 左侧存进 API Key 管理，右侧关闭与复制 -->
    <template #footer>
      <div class="fresh-footer">
        <a-button @click="addOpen = true">
          <template #icon><KeyOutlined /></template>
          {{ $t('accountForms.apiKeyAddToManager') }}
        </a-button>
        <span class="footer-spacer" />
        <a-button @click="closeFresh">{{ $t('common.close') }}</a-button>
        <a-button type="primary" @click="copyFresh">
          <template #icon><CopyOutlined /></template>
          {{ $t('accountForms.apiKeyCopy') }}
        </a-button>
      </div>
    </template>
  </a-modal>

  <!-- 预填刚生成的 Key 与它的区域，压在明文弹窗之上 -->
  <AddApiKeyModal
    v-if="addOpen && freshKey"
    :initial-key="freshKey.apiKey"
    :initial-region="freshKey.region"
    :z-index="FRESH_MODAL_Z_INDEX + 100"
    @close="addOpen = false"
  />
</template>

<style scoped>
/*
 * 弹窗按视口高度固定成 80%：表格行数从 0 到几十条都不会改变弹窗尺寸，
 * 内部只让表格区域滚动，头部表单与底部按钮始终可见。
 */
.modal-body {
  display: flex;
  flex-direction: column;
  height: calc(80vh - 108px);
}

.create-form :deep(.ant-form-item) {
  margin-bottom: 0;
}

.list-head {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 8px;
}

.list-title {
  font-weight: 500;
}

/* min-height: 0 是 flex 子项能正常滚动的前提，否则内容会把容器顶高 */
.table-area {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
}

.key-text {
  color: var(--kal-muted);
  word-break: break-all;
}

/* 出错占位：与表格区域同高、居中显示结果页，撑住高度让弹窗尺寸稳定；
   顶掉表格区域的边框与滚动 */
.table-area-error {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  margin-top: 16px;
  border: none;
}

.modal-foot {
  display: flex;
  flex: 0 0 auto;
  justify-content: flex-end;
  margin-top: 16px;
}

.fresh-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
}

.fresh-row {
  display: flex;
  align-items: center;
  gap: 8px;
}


.fresh-label {
  flex: 0 0 68px;
  font-size: 12px;
}

.fresh-value {
  flex: 1;
  word-break: break-all;
}

/* 完整 Key 很长且没有空格，必须按字符换行，否则会把弹窗顶宽 */
.key-box {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
  background: var(--kal-code-bg);
  font-size: 12px;
  line-height: 1.6;
  word-break: break-all;
}

.fresh-footer {
  display: flex;
  align-items: center;
  gap: 8px;
}

.footer-spacer {
  flex: 1 1 auto;
}
</style>

<style>
/* 表头吸顶：滚动长列表时列名不跟着走 */
.api-key-modal .table-area .ant-table-thead > tr > th {
  position: sticky;
  top: 0;
  z-index: 1;
}
</style>
