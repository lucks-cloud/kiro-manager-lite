<script setup lang="ts">
import { visibleInterval } from '@/utils/visibleInterval'
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { message } from 'ant-design-vue'
import {
  DeleteOutlined,
  DownloadOutlined,
  GlobalOutlined,
  ProfileOutlined
} from '@ant-design/icons-vue'
import { formatDateTime } from '@/utils/format'
import { copyText } from '@/utils/ui'
import type { OutboundDomainEntry, OutboundRequestEvent } from '@shared/types'
import { t } from '@/i18n'

const list = shallowRef<OutboundDomainEntry[]>([])
let stop: (() => void) | undefined
let current: ReturnType<typeof window.api.getOutboundDomains> | undefined

function invalidate(): void {
  current = undefined
}

async function load(): Promise<boolean | undefined> {
  if (current) return
  const request = window.api.getOutboundDomains()
  current = request
  try {
    const res = await request
    if (current !== request) return
    if (!res.success || !res.data) return false
    // 首次出现时间相同时沿用后台顺序，避免更新访问次数时条目来回跳动。
    const next = res.data.sort((a, b) => a.firstAt - b.firstAt)
    const old = list.value
    if (old.length !== next.length || next.some((d, i) => {
      const prev = old[i]
      return d.host !== prev.host || d.count !== prev.count || d.firstAt !== prev.firstAt ||
        d.lastAt !== prev.lastAt || d.sample !== prev.sample || d.apex !== prev.apex
    })) list.value = next
    return true
  } catch {
    return false
  } finally {
    if (current === request) invalidate()
  }
}

async function clear(): Promise<void> {
  const res = await window.api.clearOutboundDomains()
  if (!res.success) return void message.error(res.error || t('tools.outboundClearFailed'))
  invalidate()
  list.value = []
  message.success(t('tools.outboundCleared'))
}

const totalHosts = computed(() => list.value.length)
const totalRequests = computed(() => list.value.reduce((sum, h) => sum + h.count, 0))

// ============ 明细弹窗 ============
const detailOpen = ref(false)
const detailHost = ref<string>('') // 空串表示查看全部域名
const detailLoading = ref(false)
const events = ref<OutboundRequestEvent[]>([])

async function openDetail(host?: string): Promise<void> {
  detailHost.value = host || ''
  detailOpen.value = true
  detailLoading.value = true
  try {
    const res = await window.api.getOutboundEvents(host)
    events.value = res.success && res.data ? res.data : []
  } finally {
    detailLoading.value = false
  }
}

const detailTitle = computed(() =>
  detailHost.value
    ? t('tools.outboundDetailTitleHost', { host: detailHost.value })
    : t('tools.outboundDetailTitleAll')
)

/** 时间戳（yyyymmdd-hhmmss），用于导出文件名 */
function stamp(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

/** 下载当前明细为 xlsx（时间 / 域名 / 完整地址三列） */
async function downloadDetail(): Promise<void> {
  if (!events.value.length) return
  const sheet = {
    name: t('tools.outboundSheetName'),
    columns: [
      { title: t('tools.outboundColTime'), width: 22, format: 'datetime' as const },
      { title: t('tools.outboundColHost'), width: 34 },
      { title: t('tools.outboundColUrl'), width: 90, format: 'link' as const }
    ],
    rows: events.value.map((e) => [e.at, e.host, e.url])
  }
  const scope = detailHost.value ? detailHost.value.replace(/[^\w.-]/g, '_') : 'all'
  const res = await window.api.exportToXlsx(sheet, `outbound-${scope}-${stamp()}.xlsx`)
  if (!res.success) message.error(res.error || t('tools.outboundExportFailed'))
  else if (res.data?.saved) message.success(t('tools.outboundExported'))
}

onMounted(() => {
  stop = visibleInterval(load, 2000)
})
onUnmounted(() => {
  stop?.()
  stop = undefined
  invalidate()
})
</script>

<template>
  <a-card class="tool-card" :bordered="false">
    <div class="kal-tool-row">
      <div class="kal-tool-main">
        <div class="kal-tool-title">
          <GlobalOutlined />
          <strong>{{ $t('tools.outboundTitle') }}</strong>
          <a-tag color="blue">{{ $t('tools.outboundHostCount', { count: totalHosts }) }}</a-tag>
        </div>
        <div class="kal-tool-desc">
          {{ $t('tools.outboundCardDesc') }}
        </div>
        <div class="kal-tool-hint">
          {{ $t('tools.outboundHint') }}
        </div>
      </div>
      <a-space>
        <a-button size="small" :disabled="!totalRequests" @click="openDetail()">
          <template #icon><ProfileOutlined /></template>
          {{ $t('tools.outboundDetail') }}
        </a-button>
        <a-button size="small" danger :disabled="!totalHosts" @click="clear">
          <template #icon><DeleteOutlined /></template>
          {{ $t('common.clear') }}
        </a-button>
      </a-space>
    </div>

    <div v-if="totalHosts" class="summary muted">
      {{ $t('tools.outboundSummary', { hosts: totalHosts, requests: totalRequests }) }}
    </div>

    <!-- 一个域名一个标签 -->
    <div v-if="totalHosts" class="domain-tags">
      <span v-for="d in list" :key="d.host" class="domain-tag">
        <a
          class="dt-host mono"
          role="button"
          tabindex="0"
          :title="$t('tools.outboundHostTip', { sample: d.sample })"
          @click="openDetail(d.host)"
          @keydown.enter="openDetail(d.host)"
        >{{ d.host }}</a>
        <span class="dt-count">{{ d.count }}</span>
      </span>
    </div>

    <div v-else class="empty muted">{{ $t('tools.outboundEmpty') }}</div>

    <a-modal
      v-model:open="detailOpen"
      :title="detailTitle"
      :width="760"
      centered
    >
      <a-spin :spinning="detailLoading">
        <div class="detail-body">
          <div class="detail-meta muted">
            {{ $t('tools.outboundDetailCount', { count: events.length }) }}
          </div>
          <div class="detail-list">
            <div v-for="(ev, i) in events" :key="i" class="detail-row">
              <span class="ev-time muted">{{ formatDateTime(ev.at) }}</span>
              <a
                class="ev-url mono"
                role="button"
                tabindex="0"
                :title="$t('tools.outboundUrlTip', { url: ev.url })"
                @click="copyText(ev.url, $t('tools.outboundUrlCopied'))"
              >{{ ev.url }}</a>
            </div>
            <div v-if="!detailLoading && !events.length" class="empty muted">{{ $t('tools.outboundNoDetail') }}</div>
          </div>
        </div>
      </a-spin>

      <template #footer>
        <a-button @click="detailOpen = false">{{ $t('common.close') }}</a-button>
        <a-button type="primary" :disabled="!events.length" @click="downloadDetail">
          <template #icon><DownloadOutlined /></template>
          {{ $t('tools.outboundDownload') }}
        </a-button>
      </template>
    </a-modal>
  </a-card>
</template>

<style scoped>
.tool-card { border: 1px solid var(--kal-border); box-shadow: none; }
/* 标题区（.kal-tool-row / -main / -title / -desc / -hint）与其它工具卡共用，在 assets/styles.css */

.summary { margin-top: 14px; font-size: 12px; }

/* 一个域名一个标签：圆角 chip，内含主机名与次数徽标；点主机名打开该域名的出站明细 */
.domain-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.domain-tag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding: 4px 8px 4px 10px;
  border: 1px solid var(--kal-border);
  border-radius: 999px;
  background: var(--kal-block-bg);
  font-size: 12.5px;
}
/* a 标签默认是链接色，这里先跟随正文，悬停 / 键盘聚焦时再变主题色 */
.dt-host {
  max-width: 420px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
  cursor: pointer;
  transition: color 0.15s;
}
.dt-host:hover,
.dt-host:focus-visible {
  color: var(--kal-primary);
  outline: none;
}
.dt-count {
  flex: 0 0 auto;
  min-width: 18px;
  padding: 0 6px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: color-mix(in srgb, var(--kal-primary) 14%, transparent);
  color: var(--kal-primary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.empty { margin-top: 16px; font-size: 12px; }

/* 内容区设最小高度：记录很少时弹窗也不会缩成一条 */
.detail-body { min-height: 280px; }
.detail-meta { font-size: 12px; margin-bottom: 8px; }
.detail-list { max-height: 60vh; overflow: auto; }
.detail-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 6px 4px;
  font-size: 12.5px;
}
.detail-row + .detail-row { border-top: 1px dashed var(--kal-border); }
.ev-time { flex: 0 0 auto; font-size: 11.5px; white-space: nowrap; }
/* 超出一行省略；整行可点，悬停高亮提示可复制 */
.ev-url {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
  cursor: pointer;
  border-radius: 4px;
  padding: 1px 4px;
  transition: background 0.15s, color 0.15s;
}
.ev-url:hover,
.ev-url:focus-visible {
  background: color-mix(in srgb, var(--kal-primary) 12%, transparent);
  color: var(--kal-primary);
  outline: none;
}

.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.muted { color: var(--kal-muted); }
</style>
