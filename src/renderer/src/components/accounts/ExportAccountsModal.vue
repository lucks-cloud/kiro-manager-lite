<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { message } from 'ant-design-vue'
import {
  CodeOutlined,
  CopyOutlined,
  DownOutlined,
  UploadOutlined,
  FileOutlined,
  FileTextOutlined,
  FileZipOutlined,
  KeyOutlined,
  SnippetsOutlined,
  TableOutlined
} from '@ant-design/icons-vue'
import { useAccountsStore } from '@/stores/accounts'
import { useSettingsStore } from '@/stores/settings'
import {
  buildExportContent,
  buildSplitBundle,
  bundleFilename,
  exportFilename,
  type ExportFormat
} from '@/utils/transfer'
import { toPlain } from '@/utils/ipc'
import ExportFieldPicker from './ExportFieldPicker.vue'
import {
  EXPORT_FIELD_META,
  EXPORT_FIELD_SEPARATOR,
  isFieldExportFormat,
  normalizeExportFields,
  type ExportFieldSelection,
  type FieldExportFormat
} from '@shared/exportFields'
import { copyText } from '@/utils/ui'
import { t } from '@/i18n'
import type { ExportBundle } from '@shared/types'

/**
 * selectedIds 为调用方当前勾选的账号。
 * 导出范围不给用户选：有勾选就导出勾选的，没勾选就导出全部。
 * 详情抽屉这类单账号入口只要传入该账号的 id，走的是同一条规则。
 */
const props = defineProps<{ open: boolean; selectedIds?: string[] }>()
const emit = defineEmits<{ 'update:open': [boolean] }>()

const accountsStore = useAccountsStore()
const settingsStore = useSettingsStore()

const format = ref<ExportFormat>('json')

/** 四种按字段导出的格式各自的字段配置，打开弹窗时从设置读入，改动立即写回 */
const fieldConfig = ref<Record<FieldExportFormat, ExportFieldSelection[]>>(readFieldConfig())

function readFieldConfig(): Record<FieldExportFormat, ExportFieldSelection[]> {
  const saved = settingsStore.settings.accountExportFields ?? {}
  return {
    kami: normalizeExportFields('kami', saved.kami),
    txt: normalizeExportFields('txt', saved.txt),
    csv: normalizeExportFields('csv', saved.csv),
    clipboard: normalizeExportFields('clipboard', saved.clipboard)
  }
}

/** 当前格式的字段配置；非字段类格式为 null */
const currentFields = computed<ExportFieldSelection[] | null>(() =>
  isFieldExportFormat(format.value) ? fieldConfig.value[format.value] : null
)

function setFields(next: ExportFieldSelection[]): void {
  if (!isFieldExportFormat(format.value)) return
  fieldConfig.value = { ...fieldConfig.value, [format.value]: next }
  void settingsStore.update({
    accountExportFields: { ...settingsStore.settings.accountExportFields, [format.value]: toPlain(next) }
  })
}

/** 当前已勾选的字段，按顺序 */
const checkedFields = computed(() => currentFields.value?.filter((f) => f.on) ?? [])

/** 卡片上的说明：按当前字段配置拼成的一行示例，如「邮箱----密码----RefreshToken----登录方式」 */
function fieldDesc(target: FieldExportFormat): string {
  const parts = fieldConfig.value[target].filter((f) => f.on).map((f) => EXPORT_FIELD_META[f.key].label)
  if (!parts.length) return t('accountIo.noFieldsChecked')
  return parts.join(EXPORT_FIELD_SEPARATOR[target])
}
const includeCredentials = ref(true)
/** 打包导出进行中：账号多时生成 zip 要一会儿，按钮要有反馈 */
const zipping = ref(false)

/** 勾选集合，账号上千时用 Set 过滤 */
const selectedSet = computed(() => new Set(props.selectedIds ?? []))

/** 勾选可能包含已被删除的 id，按现有账号过滤后才是真实要导出的那批 */
const selected = computed(() => accountsStore.accounts.filter((a) => selectedSet.value.has(a.id)))

/** 有勾选导勾选的，没勾选导全部 */
const targets = computed(() => (selected.value.length ? selected.value : accountsStore.accounts))

/** 按钮上的数量：多个时显示「（x个）」，单个导出不显示 */
const copyButtonText = computed(() =>
  targets.value.length > 1
    ? t('accountIo.copyToClipboardCount', { count: targets.value.length })
    : t('accountIo.copyToClipboard')
)
const exportButtonText = computed(() =>
  targets.value.length > 1
    ? t('accountIo.exportCount', { count: targets.value.length })
    : t('common.export')
)

/** 标题上只说明这次会导出什么，不提供切换 */
const scopeText = computed(() =>
  t(selected.value.length ? 'accountIo.scopeSelected' : 'accountIo.scopeAll', {
    count: targets.value.length
  })
)

const formats = computed<{ value: ExportFormat; label: string; icon: Component; desc: string }[]>(() => [
  { value: 'json', label: 'JSON', icon: FileOutlined, desc: t('accountIo.formatJsonDesc') },
  {
    value: 'oidc',
    label: t('accountIo.formatOidc'),
    icon: CodeOutlined,
    desc: t('accountIo.formatOidcDesc')
  },
  { value: 'kami', label: t('accountIo.formatKami'), icon: KeyOutlined, desc: fieldDesc('kami') },
  { value: 'txt', label: 'TXT', icon: FileTextOutlined, desc: fieldDesc('txt') },
  { value: 'csv', label: 'CSV', icon: TableOutlined, desc: t('accountIo.formatCsvDesc', { fields: fieldDesc('csv') }) },
  { value: 'clipboard', label: t('accountIo.formatClipboard'), icon: SnippetsOutlined, desc: fieldDesc('clipboard') }
])

/** 卡密 / TXT / CSV / 剪贴板只有 JSON 才有「是否带凭证」的开关，其余按字段决定 */
const supportsCredentialToggle = computed(() => format.value === 'json')

const effectiveCredentials = computed(() =>
  supportsCredentialToggle.value ? includeCredentials.value : true
)

/** 剪贴板本身就是复制，不需要额外的复制按钮 */
const showCopyButton = computed(() => format.value !== 'clipboard')

/**
 * 打包相关的入口只在「多个账号 + 落盘格式」时出现：
 * 单个账号打包没有意义，剪贴板格式压根不产生文件。
 */
const canBundle = computed(() => targets.value.length > 1 && format.value !== 'clipboard')

/** 记住上次选的格式；设置里没有或已不再支持（旧版本遗留）时回落到第一项 */
function initialFormat(): ExportFormat {
  const saved = settingsStore.settings.accountExportFormat
  return formats.value.some((item) => item.value === saved) ? saved : formats.value[0].value
}

function pickFormat(value: ExportFormat): void {
  if (value === format.value) return
  format.value = value
  void settingsStore.update({ accountExportFormat: value })
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      format.value = initialFormat()
      includeCredentials.value = true
      fieldConfig.value = readFieldConfig()
    }
  },
  { immediate: true }
)

function content(): string {
  return buildExportContent(format.value, targets.value, {
    includeCredentials: effectiveCredentials.value,
    appVersion: settingsStore.appInfo?.version ?? '1.0.0',
    groups: accountsStore.groups,
    fields: currentFields.value ?? undefined
  })
}

function close(): void {
  emit('update:open', false)
}

/** 字段类格式至少要勾一个字段，否则导出的全是空行 */
function ensureFields(): boolean {
  if (currentFields.value && !checkedFields.value.length) {
    message.warning(t('accountIo.checkAtLeastOneField'))
    return false
  }
  return true
}

function copy(): void {
  if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
  if (!ensureFields()) return
  copyText(content(), t('accountIo.copiedAccounts', { count: targets.value.length }))
  close()
}

async function saveFile(): Promise<void> {
  if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
  if (!ensureFields()) return
  const filename = exportFilename(format.value, targets.value)
  const res = await window.api.exportToFile(content(), filename)
  if (!res.success) return void message.error(res.error || t('accountIo.exportFailed'))
  if (!res.data?.saved) return
  message.success(t('accountIo.exportedAccounts', { count: targets.value.length }))
  close()
}

/** 多账号时才有意义：把当前格式的单个文件压成 zip */
async function saveZip(): Promise<void> {
  if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
  if (!ensureFields()) return
  const bundle: ExportBundle = {
    files: [{ name: exportFilename(format.value, targets.value), content: content() }]
  }
  await sendZip(bundle, t('accountIo.zipExported', { count: targets.value.length }))
}

/** 逐个分割：每账号一个 JSON，再加 all.json / all.txt / all.xlsx，一起压成 zip */
async function saveSplitZip(): Promise<void> {
  if (targets.value.length === 0) return void message.warning(t('accountIo.noAccountsToExport'))
  if (!ensureFields()) return
  const bundle = buildSplitBundle(format.value, targets.value, {
    includeCredentials: effectiveCredentials.value,
    appVersion: settingsStore.appInfo?.version ?? '1.0.0',
    groups: accountsStore.groups,
    fields: currentFields.value ?? undefined
  })
  await sendZip(bundle, t('accountIo.splitExported', { count: targets.value.length }))
}

async function sendZip(bundle: ExportBundle, successText: string): Promise<void> {
  zipping.value = true
  try {
    // 响应式代理无法结构化克隆，过 IPC 前先剥成普通对象
    const res = await window.api.exportToZip(toPlain(bundle), bundleFilename(targets.value))
    if (!res.success) return void message.error(res.error || t('accountIo.exportFailed'))
    if (!res.data?.saved) return
    message.success(t('accountIo.zipDoneWithFiles', { text: successText, count: res.data.count ?? 0 }))
    close()
  } finally {
    zipping.value = false
  }
}

function submit(): void {
  if (format.value === 'clipboard') return copy()
  void saveFile()
}
</script>

<template>
  <a-modal :open="props.open" width="640px" :footer="null" @cancel="close">
    <template #title>
      <span class="kal-export-title">
        <UploadOutlined />
        {{ $t('accountIo.exportTitle') }}
        <a-tag style="margin: 0">{{ scopeText }}</a-tag>
      </span>
    </template>

    <div class="kal-export-formats">
      <button
        v-for="item in formats"
        :key="item.value"
        class="kal-export-format"
        :class="{ selected: format === item.value }"
        @click="pickFormat(item.value)"
      >
        <span class="kal-export-format-head">
          <component :is="item.icon" />
          {{ item.label }}
        </span>
        <span class="kal-export-format-desc muted">{{ item.desc }}</span>
      </button>
    </div>

    <!-- 卡密 / TXT / CSV / 剪贴板：按字段勾选与排序；JSON 只有「是否带凭证」；精简 JSON 固定带 -->
    <ExportFieldPicker
      v-if="currentFields && isFieldExportFormat(format)"
      :fields="currentFields"
      :format="format"
      show-import-hint
      @update:fields="setFields"
    />
    <div v-else-if="supportsCredentialToggle" class="kal-export-credential">
      <a-checkbox v-model:checked="includeCredentials">
        <span class="credential-title">{{ $t('accountIo.includeCredentials') }}</span>
        <div class="muted" style="font-size: 12px">
          {{ $t('accountIo.includeCredentialsHint') }}
        </div>
      </a-checkbox>
    </div>
    <div v-else class="kal-export-credential muted" style="font-size: 12px">
      {{ $t('accountIo.fixedCredentialsWarning') }}
    </div>

    <a-space style="width: 100%; justify-content: flex-end; margin-top: 16px">
      <a-button @click="close">{{ $t('common.cancel') }}</a-button>
      <a-button v-if="showCopyButton" @click="copy">
        <template #icon><CopyOutlined /></template>
        {{ copyButtonText }}
      </a-button>
      <!-- 多账号时导出按钮右侧挂一个下拉，提供打包与分割两种方式 -->
      <a-button-group v-if="canBundle">
        <a-button type="primary" :loading="zipping" @click="submit">
          <template #icon><UploadOutlined /></template>
          {{ exportButtonText }}
        </a-button>
        <a-dropdown placement="topRight">
          <a-button type="primary" :loading="zipping">
            <DownOutlined />
          </a-button>
          <template #overlay>
            <a-menu>
              <a-menu-item key="zip" @click="saveZip">
                <FileZipOutlined />
                {{ $t('accountIo.exportAsZip') }}
              </a-menu-item>
              <a-menu-item key="split" @click="saveSplitZip">
                <SnippetsOutlined />
                {{ $t('accountIo.splitExport') }}
              </a-menu-item>
            </a-menu>
          </template>
        </a-dropdown>
      </a-button-group>

      <a-button v-else type="primary" @click="submit">
        <template #icon>
          <SnippetsOutlined v-if="format === 'clipboard'" />
          <UploadOutlined v-else />
        </template>
        {{ format === 'clipboard' ? copyButtonText : exportButtonText }}
      </a-button>
    </a-space>
  </a-modal>
</template>

<!-- 格式卡片、说明块等与导出 API Key 共用的样式在 assets/styles.css 的 .kal-export-* 段 -->
<style scoped>
/* 选中态用很浅的主题色底，跟着 primaryColor 变 */
.kal-export-format.selected {
  border-color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 8%, transparent);
}

.credential-title {
  font-weight: 600;
}
</style>
