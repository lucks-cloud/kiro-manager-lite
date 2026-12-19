<script setup lang="ts">
/**
 * 从文件导入账号：拖拽 / 点击选择，支持一次选多个文件并按列表顺序依次导入。
 *
 * 文件内容在渲染进程直接用 File.text() 读，不走主进程的单选对话框，
 * 这样才能一次拿到多个文件；解析沿用与文本导入相同的 parseImportContent。
 */
import { computed, ref, shallowRef, toRaw, watch } from 'vue'
import { message } from 'ant-design-vue'
import { DeleteOutlined, ImportOutlined, InboxOutlined, LoadingOutlined } from '@ant-design/icons-vue'
import { useSettingsStore } from '@/stores/settings'
import AccountImportProgress from './AccountImportProgress.vue'
import { formatBytes } from '@/utils/format'
import { parseImportContent, type ParsedImport } from '@/utils/transfer'
import { t } from '@/i18n'
import { DEFAULT_SETTINGS } from '@shared/types'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [boolean] }>()

const settingsStore = useSettingsStore()

interface Entry {
  /** 列表内唯一 key，同名文件也能各自删除 */
  uid: string
  name: string
  size: number
  parsed?: ParsedImport
  /** 读取或解析失败的原因；有值时该文件不参与导入 */
  error?: string
}

const entries = ref<Entry[]>([])
const importing = ref(false)
const batches = shallowRef<ParsedImport[]>([])

const importConcurrency = computed(
  () => settingsStore.settings.importConcurrency || DEFAULT_SETTINGS.importConcurrency
)

/** 可导入的文件（排除解析失败的） */
const usable = computed(() => entries.value.filter((e) => !e.error && e.parsed))

/** 还在读取中的文件：此时不能开始导入，否则它们会被漏掉 */
const pendingCount = computed(
  () => entries.value.filter((e) => !e.error && !e.parsed).length
)

const totalCount = computed(() => usable.value.reduce((sum, e) => sum + entryCount(e), 0))

/** 是否存在需要联网校验的凭证条目 */
const hasCredentialItems = computed(() =>
  usable.value.some((e) => !e.parsed?.fullData && (e.parsed?.items.length ?? 0) > 0)
)

function entryCount(entry: Entry): number {
  const parsed = entry.parsed
  if (!parsed) return 0
  return parsed.fullData ? (parsed.fullData.accounts?.length ?? 0) : parsed.items.length
}

function entryKind(entry: Entry): string {
  if (entry.error) return t('accountIo.kindUnparsable')
  return entry.parsed?.fullData ? t('accountIo.kindFullBackup') : t('accountIo.kindCredentialItems')
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      entries.value = []
      batches.value = []
    }
  }
)

/**
 * a-upload 的钩子：必须同步返回 false 才能稳定阻止它自己发起上传
 * （返回 Promise 会被当成 transformFile 的结果处理）。读文件在后台异步进行。
 * 多选时该钩子会对每个文件各调用一次，加入顺序即为后续导入顺序。
 */
function beforeUpload(file: File): boolean {
  void addFile(file)
  return false
}

async function addFile(file: File): Promise<void> {
  // 同名同大小视为重复选择，避免同一个文件被导入两次
  if (entries.value.some((e) => e.name === file.name && e.size === file.size)) {
    message.info(t('accountIo.fileAlreadyAdded', { name: file.name }))
    return
  }

  const entry: Entry = {
    uid: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    size: file.size
  }
  entries.value = [...entries.value, entry]

  try {
    // 去掉 BOM：带 BOM 的 JSON 会让 JSON.parse 直接抛错
    const text = (await file.text()).replace(/^\ufeff/, '')
    if (!text.trim()) throw new Error(t('accountIo.fileEmpty'))
    const parsed = parseImportContent(text)
    const count = parsed.fullData ? (parsed.fullData.accounts?.length ?? 0) : parsed.items.length
    if (count === 0) throw new Error(t('accountIo.noValidCredentials'))
    update(entry.uid, { parsed })
  } catch (e) {
    update(entry.uid, { error: e instanceof Error ? e.message : String(e) })
  }
}

function update(uid: string, patch: Partial<Entry>): void {
  entries.value = entries.value.map((e) => (e.uid === uid ? { ...e, ...patch } : e))
}

function remove(uid: string): void {
  entries.value = entries.value.filter((e) => e.uid !== uid)
}

function close(): void {
  if (!importing.value) emit('update:open', false)
}

function submit(): void {
  if (importing.value || batches.value.length) return
  if (pendingCount.value) return void message.warning(t('accountIo.filesStillReading'))
  if (!usable.value.length) return void message.warning(t('accountIo.addFilesFirst'))
  batches.value = usable.value.map(entry => toRaw(entry.parsed!))
  importing.value = true
}
</script>

<template>
  <a-modal
    :open="props.open"
    width="820px"
    centered
    :footer="null"
    :mask-closable="!importing"
    :closable="!importing"
    :keyboard="!importing"
    @cancel="close"
  >
    <template #title>
      <span class="modal-title">
        <ImportOutlined />
        {{ $t('accountIo.importFileTitle') }}
        <a-tag v-if="!batches.length && usable.length" color="blue" style="margin: 0">
          {{ $t('accountIo.fileCountTag', { files: usable.length, count: totalCount }) }}
        </a-tag>
      </span>
    </template>

    <AccountImportProgress
      v-if="batches.length"
      v-model:running="importing"
      :batches="batches"
      @close="close"
    />
    <template v-else>
      <a-upload-dragger
        class="tool-dragger"
        :multiple="true"
        :show-upload-list="false"
        accept=".json,.txt,.csv"
        :before-upload="beforeUpload"
      >
        <!-- 自己包一层做撑高与居中，不去改 ant 内部元素的 display -->
        <div class="drop-inner">
          <p class="drop-icon"><InboxOutlined /></p>
          <p class="drop-title">{{ $t('accountIo.dropTitle') }}</p>
          <p class="drop-hint">
            {{ $t('accountIo.dropHint') }}
          </p>
        </div>
      </a-upload-dragger>

      <div v-if="entries.length" class="file-list">
        <div v-for="(entry, index) in entries" :key="entry.uid" class="file-row">
          <span class="file-index">{{ index + 1 }}</span>
          <div class="file-body">
            <div class="file-name">{{ entry.name }}</div>
            <div class="file-meta muted">
              <template v-if="entry.error">
                <span class="file-error">{{ entry.error }}</span>
              </template>
              <template v-else-if="entry.parsed">
                {{
                  $t('accountIo.fileMeta', {
                    kind: entryKind(entry),
                    count: entryCount(entry),
                    size: formatBytes(entry.size)
                  })
                }}
              </template>
              <template v-else>
                <LoadingOutlined /> {{ $t('accountIo.reading') }}
              </template>
            </div>
          </div>
          <a-tag v-if="entry.error" color="red" style="margin: 0">{{ $t('accountIo.skipTag') }}</a-tag>
          <a-button type="text" size="small" danger @click="remove(entry.uid)">
            <template #icon><DeleteOutlined /></template>
          </a-button>
        </div>
      </div>

      <div v-if="hasCredentialItems" class="hint-line muted">
        {{ $t('accountIo.fileCredentialHint', { concurrency: importConcurrency }) }}
      </div>

      <div class="footer-bar">
        <a-button @click="close">{{ $t('common.close') }}</a-button>
        <a-button
          type="primary"
          :loading="pendingCount > 0"
          :disabled="usable.length === 0 || pendingCount > 0"
          @click="submit"
        >
          <template #icon><ImportOutlined /></template>
          {{
            usable.length
              ? $t('accountIo.startImportFiles', { count: usable.length })
              : $t('accountIo.startImport')
          }}
        </a-button>
      </div>
    </template>
  </a-modal>
</template>

<style scoped>
.footer-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 16px;
}

.modal-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

/*
 * 拖拽区加高。ant 的 .ant-upload-wrapper 是 span 且没设 display，
 * dragger 的 height prop 只是往它上面写 inline height，对 inline 元素无效，
 * 所以高度只能由这里的 min-height 撑出来。
 */
.tool-dragger {
  display: block;
}

.tool-dragger :deep(.ant-upload-drag) {
  min-height: 220px;
}

/*
 * 垂直居中交给自己的包裹层：ant 内部是 table + table-cell 布局，
 * 一旦把 .ant-upload-btn 改成 flex，slot 里的元素会变成 flex item 横向排开。
 */
.drop-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 190px;
}

.drop-icon {
  margin: 0 0 12px;
  font-size: 56px;
  line-height: 1;
  color: var(--kal-primary);
}

.drop-title {
  margin: 0 0 6px;
  font-size: 16px;
}

.drop-hint {
  margin: 0 auto;
  max-width: 440px;
  color: var(--kal-muted);
  font-size: 12.5px;
  line-height: 1.8;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 240px;
  overflow-y: auto;
  margin-top: 14px;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--kal-block-bg);
}

.file-index {
  flex: 0 0 auto;
  width: 20px;
  text-align: center;
  color: var(--kal-muted);
  font-size: 12px;
}

.file-body {
  flex: 1 1 auto;
  min-width: 0;
}

.file-name {
  font-size: 13px;
  word-break: break-all;
}

.file-meta {
  margin-top: 1px;
  font-size: 12px;
}

.file-error {
  color: #cf1322;
}

.hint-line {
  margin-top: 10px;
  font-size: 12px;
}
</style>
