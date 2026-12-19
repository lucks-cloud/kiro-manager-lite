<script setup lang="ts" generic="T">
import GridCells from './GridCells'
import { gridLayout, pruneMeasurements, RowOffsets, visibleRows } from '@/utils/rowOffsets'
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch, type ObjectDirective, type VNode } from 'vue'

const slots = defineSlots<{ default(props: { item: T; index: number }): VNode[] }>()

const props = withDefaults(defineProps<{
  items: T[]
  estimatedHeight?: number
  minColumnWidth?: number
  singleColumn?: boolean
  gap?: number
  bufferRows?: number
  itemKey?: (item: T, index: number) => string | number
  /** 未挂载行的额外高度估值。挂载后以该行实际尺寸为准。 */
  itemExtra?: (item: T) => number
}>(), { estimatedHeight: 320, minColumnWidth: 320, gap: 14, bufferRows: 1 })

const viewport = ref<HTMLElement>()
const width = ref(0)
const height = ref(0)
const top = ref(0)
const columns = computed(() => {
  const w = width.value
  if (!w) return 0
  return props.singleColumn ? 1 : Math.max(1, Math.floor((w + props.gap) / (props.minColumnWidth + props.gap)))
})
// 每行独立布局、独立测量。排序、换列后按整行的成员和状态匹配，绝不从某行推高全表。
const sizes = new Map<string, number>()
const layout = computed<ReturnType<typeof gridLayout> | undefined>(previous => {
  // A fractional correction to clientWidth or a same-column resize cannot
  // change row membership. Only actual measurements depend on the width.
  const count = columns.value
  if (!count) return undefined
  return gridLayout(previous, props.items, count, props.itemKey, props.itemExtra, sizes)
})
const rows = computed(() => layout.value?.rows ?? [])
const revision = ref(0)
const measurementReset = ref(0)
watch(width, () => {
  if (!sizes.size) return
  sizes.clear()
  measurementReset.value++
}, { flush: 'sync' })
watch(width, () => {
  // Newly mounted or recycled rows already await a first report. Restart
  // only previous observations, including rows whose height stays the same.
  for (const el of reported.keys()) {
    observer.unobserve(el)
    observer.observe(el)
  }
  reported.clear()
  observed.clear()
}, { flush: 'post' })
watch(rows, list => pruneMeasurements(list, sizes))
const offsets = computed(() => {
  void measurementReset.value
  const list = rows.value
  const { estimatedHeight, gap } = props
  if (!sizes.size) return new RowOffsets(list.length, i => estimatedHeight + list[i].extra + gap)
  return new RowOffsets(list.length, i => (sizes.get(list[i].id) ?? estimatedHeight + list[i].extra) + gap)
})
function rowAt(y: number): number {
  void revision.value
  return offsets.value.rowAt(y)
}
// 滚动像素发生变化但首尾行不变时不更新插槽。
const firstRow = computed(() => rowAt(top.value))
const lastRow = computed(() => rowAt(top.value + height.value))
// 将相邻视口的行映射到固定数量的槽。跨屏时更新整张卡片的 props，
// 不为每个账号重新挂载复选框、菜单、标签和操作按钮。
const rowStyle = computed(() => ({
  gridTemplateColumns: 'repeat(' + columns.value + ', minmax(0, 1fr))',
  columnGap: props.gap + 'px'
}))
const rendered = computed<ReturnType<typeof visibleRows<T>>>(previous => {
  const grid = layout.value
  if (!grid || !height.value) return []
  const total = grid.rows.length
  const visible = Math.max(
    Math.ceil(height.value / (props.estimatedHeight + props.gap)) + 1,
    lastRow.value - firstRow.value + 1
  )
  const capacity = Math.min(total, visible + 2 * props.bufferRows)
  const start = Math.max(0, Math.min(firstRow.value - props.bufferRows, total - capacity))
  return visibleRows(previous, grid, props.items, start, capacity)
})

// 只用估值撑开视口外的空间。已挂载的行交给正常文档流排列，首次测量前也不会重叠或留白。
const canvasStyle = computed<{ paddingTop: string; paddingBottom: string; rowGap: string }>(previous => {
  void revision.value
  const start = rendered.value[0]?.index ?? 0
  const end = start + rendered.value.length
  const paddingTop = offsets.value.offset(start) + 'px'
  const paddingBottom = offsets.value.offset(rows.value.length) - offsets.value.offset(end) + 'px'
  const rowGap = props.gap + 'px'
  // Measuring a visible row usually changes neither spacer. Reuse the
  // same style object so Vue can skip patching the canvas on that frame.
  return previous && previous.paddingTop === paddingTop && previous.paddingBottom === paddingBottom &&
    previous.rowGap === rowGap ? previous : { paddingTop, paddingBottom, rowGap }
})

function onScroll(): void {
  // 切换筛选时视口可能已卸载，浏览器仍会派发最后一个滚动事件。
  if (viewport.value) top.value = viewport.value.scrollTop
}

let frame = 0
function measure(entries: Iterable<readonly [HTMLElement, number]>): void {
  const anchor = rowAt(top.value)
  const previous = offsets.value.offset(anchor)
  let changed = false
  for (const [el, size] of entries) {
    const id = el.dataset.row
    if (!el.isConnected || !id || !size || sizes.get(id) === size) continue
    const index = Number(el.dataset.index)
    const row = rows.value[index]
    if (!row || row.id !== id) continue
    const prior = sizes.get(id) ?? props.estimatedHeight + row.extra
    sizes.set(id, size)
    if (prior === size) continue
    offsets.value.add(index, size - prior)
    changed = true
  }
  if (!changed) return
  revision.value++
  // 锚点以前的卡片伸缩时让当前内容停在原处。
  const delta = offsets.value.offset(anchor) - previous
  if (delta && viewport.value) {
    const old = viewport.value.scrollTop
    const adjusted = Math.max(0, old + delta)
    top.value = adjusted
    void nextTick(() => {
      if (viewport.value && viewport.value.scrollTop === old && top.value === adjusted) viewport.value.scrollTop = adjusted
    })
  }
}
// 延后写布局，避免在 ResizeObserver 的同一轮内触发新的测量。
// A fresh observation already targets the next layout. Several slot changes
// before that callback need only one subscription, even for equal-height rows.
const reported = new Map<HTMLElement, number>()
const observed = new Map<HTMLElement, number>()
const observer = new ResizeObserver(entries => {
  for (const entry of entries) {
    const el = entry.target as HTMLElement
    const size = entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height
    reported.set(el, size)
    observed.set(el, size)
  }
  if (!frame) frame = requestAnimationFrame(measureObserved)
})
function measureObserved(): void {
  frame = 0
  if (observed.size) measure(observed)
  observed.clear()
}
// 复用的行即使高度未变也需要登记新成员的实测值。切换数据时关闭
// 过渡，避免新卡片的用量条、选中状态从上一张卡片渐变过来。
const settling = new Set<HTMLElement>()
let settleTimer: ReturnType<typeof setTimeout> | undefined
function restoreTransitions(): void {
  for (const row of settling) row.classList.remove('vg-recycled')
  settling.clear()
  settleTimer = undefined
}
// Only reset the timer once for a render, even on a full viewport jump.
let reused = false
onUpdated(() => {
  if (!reused) return
  reused = false
  clearTimeout(settleTimer)
  settleTimer = setTimeout(restoreTransitions, 100)
})
const vMeasure: ObjectDirective<HTMLElement, string> = {
  mounted(el) { observer.observe(el) },
  beforeUpdate(el, binding) {
    if (binding.value === binding.oldValue) return
    if (el.contains(document.activeElement)) (document.activeElement as HTMLElement)?.blur()
    if (!settling.has(el)) {
      el.classList.add('vg-recycled')
      settling.add(el)
    }
    // scroll 事件和 rAF 可能在同一次绘制以前触发。等滚动停稳再恢复过渡。
    reused = true
  },
  updated(el, binding) {
    if (binding.value === binding.oldValue) return
    const last = reported.get(el)
    if (last === undefined) return
    observed.delete(el)
    // A previously measured row of exactly the same height already has
    // the correct offset. Keep its observer for any later size changes.
    if (last > 0 && sizes.get(binding.value) === last) return
    reported.delete(el)
    // An unseen row needs an initial report even if its height is unchanged.
    observer.unobserve(el)
    observer.observe(el)
  },
  beforeUnmount(el) { observer.unobserve(el); reported.delete(el); observed.delete(el); settling.delete(el) }
}
let resizeFrame = 0
const container = new ResizeObserver(([entry]) => {
  // WebKit 在长列表的大偏移量下，视口高度会来回浮动约 1/32 像素。
  // 与首次 clientHeight 的精度保持一致。行高仍保留小数，避免累积误差。
  const w = entry.contentRect.width
  const h = Math.round(entry.contentRect.height)
  cancelAnimationFrame(resizeFrame)
  if (w === width.value && h === height.value) return
  resizeFrame = requestAnimationFrame(() => {
    width.value = w
    height.value = h
  })
})
onMounted(() => {
  const el = viewport.value!
  const css = getComputedStyle(el)
  width.value = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
  height.value = el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)
  container.observe(el)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(resizeFrame)
  cancelAnimationFrame(frame)
  reported.clear()
  observed.clear()
  container.disconnect()
  observer.disconnect()
  clearTimeout(settleTimer)
  settling.clear()
})
function scrollToTop(): void {
  if (viewport.value) viewport.value.scrollTop = 0
  top.value = 0
}
defineExpose({ scrollToTop })
</script>

<template>
  <div ref="viewport" class="vg-viewport" @scroll.passive="onScroll">
    <div class="vg-canvas" :class="{ 'vg-list': singleColumn }" :style="canvasStyle">
      <GridCells
        v-for="row in rendered" :key="row.slot"
        :row="row" :row-style="rowStyle" :measure="vMeasure" :cell="slots.default"
      />
    </div>
  </div>
</template>

<style scoped>
.vg-viewport {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overflow-anchor: none;
  padding: 3px 3px 8px;
}
/* 卡片视口由外层 flex 分配宽高。只隔离滚动容器，保留每行的自然高度和测量。 */
.vg-viewport.vg-cards { contain: strict; }
.vg-canvas { display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; }
.vg-row { display: grid; contain: layout style; }
/* 只有单列列表需要按可用宽度调整布局。整列共享一个查询容器。 */
.vg-list { container-type: inline-size; }
.vg-row > :deep(.vg-cell) { display: flex; min-width: 0; }
/* 卡片直接参与行网格布局，保留复用槽的 DOM 与 key。 */
.vg-cards .vg-row > :deep(.vg-cell) { display: contents; }
.vg-row > :deep(.vg-cell > *) { flex: 1 1 auto; min-width: 0; }
.vg-recycled :deep(.account-card), .vg-recycled :deep(.key-card), .vg-recycled :deep(.ant-tag) { transition: none; }
</style>
