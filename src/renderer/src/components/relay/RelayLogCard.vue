<script setup lang="ts">
/**
 * API反代的请求日志。
 *
 * 所有客户端的请求都经本机转发服务发给供应商，转发服务每转发一个记一条：状态码、耗时、
 * 输入 / 输出 / 缓存读取 / 缓存写入，进行中的也看得到（主进程实时推送，不用轮询）。
 * token 统一成 Anthropic 的口径：输入是未命中缓存的部分，OpenAI 系给的 prompt_tokens 已减掉缓存。
 */
import { computed, onMounted, ref } from 'vue'
import { DeleteOutlined } from '@ant-design/icons-vue'
import { theme } from 'ant-design-vue'
import { t } from '@/i18n'
import { useRelayStore } from '@/stores/relay'
import { useSettingsStore } from '@/stores/settings'
import { confirmDanger } from '@/utils/ui'
import { formatLogTime } from '@/utils/format'
import { LogDrawer, typedLogTable, useLogTable } from '@/components/proxy/deferredLog'
import ClientIcon from '@/components/proxy/ClientIcon.vue'
import { CLIENT_META } from '@/components/proxy/clientMeta'
import { useLogDrawerLabelStyle, useLogDrawerWidth } from '@/components/proxy/logDrawer'
import { compactTokens, tokenCell, type TokenField } from '@/utils/logTokens'
import type { RelayLogEntry, RelayLogProtocol } from '@shared/types'

const relayStore = useRelayStore()
const settingsStore = useSettingsStore()
const LogTable = typedLogTable<RelayLogEntry>()
const showLogTable = useLogTable(() => relayStore.logsLoading || relayStore.loading)
/** 卡片标题栏的按钮组跟随设置里的控件尺寸，口径与本地反代的日志卡片一致 */
const toolbarSize = computed(() => settingsStore.toolbarSize)

// 新日志由页面（RelayView）订阅的主进程推送接上，这里只在挂载时读一次已有的
onMounted(() => {
  void relayStore.loadLogs()
})

function clearLogs(): void {
  confirmDanger({
    title: t('relay.logsClearConfirmTitle'),
    content: t('relay.logsClearConfirmContent'),
    okText: t('common.clear'),
    onOk: () => relayStore.clearLogs()
  })
}

// ============ 统计 ============

/** 缓存命中率 = 缓存读取 / 全部输入（未命中 + 缓存读取 + 缓存写入） */
function hitRate(input = 0, cacheRead = 0, cacheCreation = 0): number | null {
  const total = input + cacheRead + cacheCreation
  return total ? (cacheRead / total) * 100 : null
}

const statHitRate = computed(() => {
  const s = relayStore.stats
  return hitRate(s.inputTokens, s.cacheReadTokens, s.cacheCreationTokens)
})

/** 成功率只看已结束的请求 */
const successRate = computed(() => {
  const { succeeded, failed } = relayStore.stats
  const done = succeeded + failed
  return done ? (succeeded / done) * 100 : null
})

// ============ 表格 ============

const STATE_META: Record<RelayLogEntry['state'], { color: string; text: () => string }> = {
  pending: { color: 'default', text: () => t('proxy.stateQueued') },
  streaming: { color: 'processing', text: () => t('proxy.stateStreaming') },
  success: { color: 'success', text: () => t('common.success') },
  error: { color: 'error', text: () => t('common.failed') }
}

const PROTOCOL_LABEL: Record<RelayLogProtocol, () => string> = {
  anthropic: () => 'Anthropic',
  openai: () => 'OpenAI Chat',
  responses: () => 'Responses',
  models: () => t('relay.protocolModels'),
  other: () => t('relay.protocolOther')
}

/*
 * 表格配置提成常量：写在模板里每次渲染都会生成新对象，a-table 会当成 props 变化重新处理一遍。
 * 与本地反代的日志表同一套分页口径。
 */
const LOG_PAGINATION = { pageSize: 20, size: 'small', showSizeChanger: false, hideOnSinglePage: true } as const
// x 等于各列宽之和：小于它时列会被挤压换行
const LOG_SCROLL = { x: 1530, y: 420 }

/*
 * 卡片的真实底色（深色下是 ant 的 colorBgContainer，和 --kal-card-bg 不是一个色）。
 * 表头与失败行叠在它上面画成不透明，横向滚动时固定在右边的列才不会透出底下的字，见样式里的说明。
 */
const { token } = theme.useToken()
const tableVars = computed(() => ({ '--log-base-bg': token.value.colorBgContainer }))

/*
 * 详情抽屉按 id 取当前这一条：进行中的请求每次推送都会换成新对象，
 * 按 id 从列表里取，抽屉开着时耗时、用量也跟着刷新；这条被挤出列表（或日志清空）时抽屉自动关上。
 */
const logDetailId = ref<number | null>(null)
const logDetail = computed(() =>
  logDetailId.value == null ? null : (relayStore.logs.find((item) => item.id === logDetailId.value) ?? null)
)
const drawerWidth = useLogDrawerWidth()
const logDrawerLabelStyle = useLogDrawerLabelStyle()

function logRowProps(record: RelayLogEntry): { onClick: () => void } {
  return { onClick: () => (logDetailId.value = record.id) }
}

function logRowClass(record: RelayLogEntry): string {
  return `log-tr ${record.state}`
}

const logColumns = computed(() => [
  // 时间是 MM-DD HH:mm:ss.SSS 共 18 个等宽字符，窄了会被截成省略号
  { title: t('proxy.time'), key: 'at', width: 160 },
  { title: t('common.status'), key: 'state', width: 90 },
  { title: t('relay.colClient'), key: 'client', width: 170 },
  { title: t('relay.colProvider'), key: 'provider', width: 140, ellipsis: true },
  { title: t('proxy.model'), key: 'model', width: 220, ellipsis: true },
  { title: t('proxy.colInputTokens'), key: 'inputTokens', width: 105, align: 'right' as const },
  { title: t('proxy.colOutputTokens'), key: 'outputTokens', width: 105, align: 'right' as const },
  { title: t('relay.colCacheRead'), key: 'cacheReadTokens', width: 105, align: 'right' as const },
  { title: t('relay.colCacheWrite'), key: 'cacheCreationTokens', width: 105, align: 'right' as const },
  // 「7825ms（首字 5796ms）」约 20 个字符，单元格禁止换行
  { title: t('proxy.duration'), key: 'duration', width: 200, className: 'log-duration' },
  { title: 'HTTP', key: 'status', width: 70, align: 'right' as const, fixed: 'right' as const }
])

function formatRate(rate: number | null): string {
  return rate == null ? '-' : `${rate.toFixed(1)}%`
}

function formatBytes(bytes: number | undefined): string {
  if (bytes == null) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}
</script>

<template>
  <a-card class="tool-card log-card" :bordered="false">
    <template #title>
      <span class="card-title">
        {{ $t('proxy.logTitle') }}
        <span class="muted">{{ $t('relay.logCount', { count: relayStore.logs.length }) }}</span>
      </span>
    </template>
    <template #extra>
      <a-button :size="toolbarSize" :disabled="!relayStore.logs.length" @click="clearLogs">
        <template #icon><DeleteOutlined /></template>
        {{ $t('proxy.clearLogs') }}
      </a-button>
    </template>

    <div class="stat-grid">
      <div class="stat-cell">
        <span class="stat-num">{{ relayStore.stats.requests }}</span>
        <span class="muted">{{ $t('proxy.statRequests') }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-num">
          <template v-if="successRate != null">{{ successRate.toFixed(1) }}<small>%</small></template>
          <template v-else>-</template>
        </span>
        <span class="muted">{{ $t('proxy.successRate') }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-num">{{ compactTokens(relayStore.stats.inputTokens) }}</span>
        <span class="muted">{{ $t('proxy.colInputTokens') }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-num">{{ compactTokens(relayStore.stats.outputTokens) }}</span>
        <span class="muted">{{ $t('proxy.colOutputTokens') }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-num">{{ compactTokens(relayStore.stats.cacheReadTokens) }}</span>
        <span class="muted">{{ $t('relay.colCacheRead') }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-num">{{ compactTokens(relayStore.stats.cacheCreationTokens) }}</span>
        <span class="muted">{{ $t('relay.colCacheWrite') }}</span>
      </div>
      <div class="stat-cell">
        <span class="stat-num">
          <template v-if="statHitRate != null">{{ statHitRate.toFixed(1) }}<small>%</small></template>
          <template v-else>-</template>
        </span>
        <span class="muted">{{ $t('relay.cacheHitRate') }}</span>
      </div>
    </div>

    <div v-if="!showLogTable" ref="logTableAnchor" style="height: 160px" aria-hidden="true" />
    <LogTable
      v-else
      class="log-table"
      :style="tableVars"
      :columns="logColumns"
      :data-source="relayStore.logs"
      :bordered="false"
      row-key="id"
      size="small"
      :pagination="LOG_PAGINATION"
      :scroll="LOG_SCROLL"
      :custom-row="logRowProps"
      :row-class-name="logRowClass"
    >
      <template #emptyText>
        <div class="empty muted">{{ $t('relay.noLogs') }}</div>
      </template>
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'at'">
          <span class="mono muted">{{ formatLogTime(record.at) }}</span>
        </template>
        <template v-else-if="column.key === 'state'">
          <a-tag :color="STATE_META[record.state as RelayLogEntry['state']].color" :bordered="false">
            {{ STATE_META[record.state as RelayLogEntry['state']].text() }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'client'">
          <span class="client-cell">
            <ClientIcon :target="record.client" :size="14" />
            <span class="client-name">{{ CLIENT_META[record.client as RelayLogEntry['client']]?.name ?? record.client }}</span>
          </span>
        </template>
        <template v-else-if="column.key === 'provider'">
          <span v-if="record.providerName">{{ record.providerName }}</span>
          <span v-else class="muted">-</span>
        </template>
        <template v-else-if="column.key === 'model'">
          <template v-if="record.model">
            <span class="mono log-model">{{ record.model }}</span>
            <!-- 供应商报回的模型和请求的不一样（改名、自动路由）时跟在后面 -->
            <span v-if="record.upstreamModel" class="mono muted"> → {{ record.upstreamModel }}</span>
          </template>
          <!-- 取模型列表之类不带模型的请求：只写是哪种接口 -->
          <span v-else class="muted">{{ PROTOCOL_LABEL[record.protocol as RelayLogProtocol]() }}</span>
        </template>
        <template
          v-else-if="
            column.key === 'inputTokens' ||
            column.key === 'outputTokens' ||
            column.key === 'cacheReadTokens' ||
            column.key === 'cacheCreationTokens'
          "
        >
          <span class="num">{{ tokenCell(record as RelayLogEntry, column.key as TokenField) }}</span>
        </template>
        <template v-else-if="column.key === 'duration'">
          <span class="num">{{ record.durationMs != null ? `${record.durationMs}ms` : '…' }}</span>
          <span v-if="record.firstByteMs != null && record.stream" class="muted num">
            {{ ' ' }}{{ $t('relay.firstByteInline', { ms: record.firstByteMs }) }}
          </span>
        </template>
        <template v-else-if="column.key === 'status'">
          <span :class="['num', record.status && record.status >= 400 ? 'bad' : 'muted']">{{ record.status ?? '-' }}</span>
        </template>
      </template>
    </LogTable>

    <div class="tool-hint">{{ $t('relay.logsHint') }}</div>
  </a-card>

  <!-- 请求详情：按「概览 / 请求与模型 / 耗时 / 用量」分组，失败原因放最上面 -->
  <LogDrawer
    v-if="logDetail"
    :open="true"
    :title="$t('proxy.logDetailTitle')"
    :width="drawerWidth"
    placement="right"
    @close="logDetailId = null"
  >
    <template v-if="logDetail">
      <a-alert v-if="logDetail.error" class="detail-alert" type="error" show-icon :message="logDetail.error" />

      <div class="section-title">{{ $t('proxy.logSectionOverview') }}</div>
      <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
        <a-descriptions-item :label="$t('proxy.time')">
          <span class="num">{{ formatLogTime(logDetail.at) }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('common.status')">
          <a-tag :color="STATE_META[logDetail.state].color" :bordered="false">{{ STATE_META[logDetail.state].text() }}</a-tag>
          <span v-if="logDetail.status" :class="['num', logDetail.status >= 400 ? 'bad' : '']">HTTP {{ logDetail.status }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.colClient')">
          <span class="client-cell">
            <ClientIcon :target="logDetail.client" :size="16" />
            <span class="client-name">{{ CLIENT_META[logDetail.client]?.name ?? logDetail.client }}</span>
          </span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.colProvider')">{{ logDetail.providerName || '-' }}</a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('proxy.logSectionRequest') }}</div>
      <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
        <a-descriptions-item :label="$t('proxy.protocol')">
          {{ PROTOCOL_LABEL[logDetail.protocol]() }}
          <span class="muted"> · {{ logDetail.stream ? $t('relay.streamYes') : $t('relay.streamNo') }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.transferSize')">
          <span class="num">↑ {{ formatBytes(logDetail.requestBytes) }} · ↓ {{ formatBytes(logDetail.responseBytes) }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('proxy.model')" :span="2">
          <span class="mono">{{ logDetail.model || '-' }}</span>
          <!-- 供应商报回的模型和请求的不一样（改名、自动路由）时跟在后面 -->
          <span v-if="logDetail.upstreamModel" class="mono muted"> → {{ logDetail.upstreamModel }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.colRequest')" :span="2">
          <span class="mono">{{ logDetail.method }} {{ logDetail.path }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('proxy.logUpstreamUrl')" :span="2">
          <span v-if="logDetail.upstreamUrl" class="mono">{{ logDetail.upstreamUrl }}</span>
          <span v-else class="muted">-</span>
        </a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('proxy.logSectionTiming') }}</div>
      <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
        <a-descriptions-item :label="$t('proxy.duration')">
          <span class="num">{{ logDetail.durationMs != null ? `${logDetail.durationMs}ms` : '…' }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.firstByte')">
          <span class="num">{{ logDetail.firstByteMs != null ? `${logDetail.firstByteMs}ms` : '-' }}</span>
        </a-descriptions-item>
      </a-descriptions>

      <div class="section-title">{{ $t('proxy.logSectionUsage') }}</div>
      <a-descriptions class="detail-desc" :column="2" size="small" bordered :label-style="logDrawerLabelStyle">
        <a-descriptions-item :label="$t('proxy.colInputTokens')">
          <span class="num">{{ tokenCell(logDetail, 'inputTokens') }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('proxy.colOutputTokens')">
          <span class="num">{{ tokenCell(logDetail, 'outputTokens') }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.colCacheRead')">
          <span class="num">{{ tokenCell(logDetail, 'cacheReadTokens') }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.colCacheWrite')">
          <span class="num">{{ tokenCell(logDetail, 'cacheCreationTokens') }}</span>
        </a-descriptions-item>
        <a-descriptions-item :label="$t('relay.cacheHitRate')" :span="2">
          <span class="num">
            {{ formatRate(hitRate(logDetail.inputTokens, logDetail.cacheReadTokens, logDetail.cacheCreationTokens)) }}
          </span>
        </a-descriptions-item>
        <a-descriptions-item v-if="logDetail.usageMissing" :label="$t('relay.usageLabel')" :span="2">
          <span class="muted">{{ $t('relay.usageMissing') }}</span>
        </a-descriptions-item>
      </a-descriptions>
    </template>
  </LogDrawer>
</template>

<style scoped>
/* 与本地反代的日志卡片同一套样式（ProxyView），两个页面 切换时看着是同一种卡片 */
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
.tool-hint { margin-top: 10px; color: var(--kal-muted); font-size: 12px; line-height: 1.7; }
.card-title { font-size: 15px; }
.card-title .muted { font-size: 12px; font-weight: 400; }

.stat-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
/* 窄窗口下排成两排，一排七个会把数字挤到换行 */
@media (max-width: 1100px) {
  .stat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>
<style scoped src="../common/requestLog.css"></style>
<style scoped>
.num { font-variant-numeric: tabular-nums; }
.bad { color: #ff4d4f; }

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
