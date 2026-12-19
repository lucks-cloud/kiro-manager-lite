<script lang="ts">
export type FrameView = 'brief' | 'all' | 'json'
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import type { ChatRawAttempt } from '@shared/types'

const props = defineProps<{ frames: ChatRawAttempt['frames'][number][]; truncated: boolean }>()
const view = defineModel<FrameView>({ required: true })
const KEEP_TEXT_FRAMES = 3
const TEXT_TYPE = 'assistantResponseEvent'

// 计数和精简视图共用同一份统计，切换显示方式无需重新统计。
const counts = computed(() => {
  const map = new Map<string, number>()
  for (const { type } of props.frames) map.set(type, (map.get(type) ?? 0) + 1)
  return map
})
const folded = computed(() => (counts.value.get(TEXT_TYPE) ?? 0) - KEEP_TEXT_FRAMES)
const mode = computed(() => view.value === 'brief' && folded.value <= 0 ? 'all' : view.value)
const options = computed(() => {
  const items: { label: string; value: FrameView }[] = []
  if (folded.value > 0) items.push({ label: t('components.testViewBrief'), value: 'brief' })
  items.push({ label: t('components.testViewAll'), value: 'all' }, { label: 'JSON', value: 'json' })
  return items
})

interface Row {
  /** 在原始事件流里的序号（从 1 开始）；省略行没有 */
  index?: number
  type: string
  text: string
}

const toLine = (payload: unknown): string =>
  typeof payload === 'string' ? payload : JSON.stringify(payload)

// 展开时只保留当前视图。省略标记位于第一条被折叠的文本帧，其他类型仍按原顺序显示。
const content = computed(() => {
  const frames = props.frames
  if (mode.value === 'json') return { json: JSON.stringify(frames, null, 2) }
  const rows: Row[] = []
  const keys = mode.value === 'brief' ? new Set<string>() : null
  let shown = 0
  let omitted: Row | undefined
  frames.forEach(({ type, payload }, i) => {
    if (keys && type === TEXT_TYPE) {
      if (payload && typeof payload === 'object') {
        for (const name of Object.keys(payload)) keys.add(name)
      }
      if (shown++ >= KEEP_TEXT_FRAMES) {
        if (!omitted) {
          omitted = { type: '…', text: '' }
          rows.push(omitted)
        }
        return
      }
    }
    rows.push({ index: i + 1, type, text: toLine(payload) })
  })
  if (omitted && keys) {
    omitted.text = t('components.testOmittedFrames', {
      count: folded.value,
      type: TEXT_TYPE,
      fields: [...keys].join(t('components.listSeparator')) || t('common.none')
    })
  }
  return { rows }
})
</script>

<template>
  <div class="raw-section frames-head">
    <span>{{
      $t(truncated ? 'components.testFramesTruncated' : 'components.testFrames', {
        count: frames.length
      })
    }}</span>
    <a-segmented
      v-if="frames.length"
      :value="mode"
      size="small"
      :options="options"
      @change="(v: FrameView) => (view = v)"
    />
  </div>
  <div v-if="frames.length" class="raw-counts">
    <a-tag v-for="[type, n] in counts" :key="type">{{ type }} × {{ n }}</a-tag>
  </div>
  <pre v-if="frames.length && content.json !== undefined" class="raw-pre mono">{{ content.json }}</pre>
  <div v-else-if="frames.length" class="raw-frames mono">
    <div
      v-for="(row, r) in content.rows"
      :key="r"
      class="raw-row"
      :class="{ omitted: row.index === undefined }"
    >
      <span class="raw-index">{{ row.index ?? '' }}</span>
      <span class="raw-type">{{ row.type }}</span>
      <span class="raw-text">{{ row.text }}</span>
    </div>
  </div>
  <div v-else class="muted raw-note">{{ $t('components.testNoFrames') }}</div>
  <div v-if="truncated" class="muted raw-note">
    {{ $t('components.testTruncatedNote') }}
  </div>
</template>

<style scoped>
.frames-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.raw-counts { margin-bottom: 6px; }
.raw-frames { border-radius: 8px; background: var(--kal-block-bg); padding: 6px 10px; font-size: 12px; line-height: 1.7; }
.raw-row { display: flex; gap: 10px; padding: 1px 0; }
.raw-row.omitted { color: var(--kal-muted); font-style: italic; }
.raw-index { flex: 0 0 34px; text-align: right; color: var(--kal-muted); }
.raw-type { flex: 0 0 170px; color: var(--kal-primary); word-break: break-all; }
.raw-text { flex: 1 1 auto; min-width: 0; white-space: pre-wrap; word-break: break-all; }
.raw-note { margin-top: 8px; font-size: 12px; }
.raw-section { margin: 12px 0 6px; font-weight: 600; }
.raw-pre {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--kal-block-bg);
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-all;
}
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
</style>
