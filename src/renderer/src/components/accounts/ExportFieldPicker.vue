<script setup lang="ts">
/**
 * 导出字段选择：可勾选的字段块分两排，上排是默认的凭证字段，下排是其余字段，中间一条分割线；
 * 长按拖动可在两排之间任意调整顺序，导出按这里的顺序与勾选拼每一行。
 *
 * 拖动与分组网格（GroupGrid）同一套做法：指针事件 + 冻结几何快照 + transform 位移，
 * 不用 HTML5 draggable。两排在同一个流式容器里，分割线只是视觉上的一道，不参与排序。
 */
import { computed, onBeforeUnmount, nextTick, ref } from 'vue'
import { HolderOutlined } from '@ant-design/icons-vue'
import {
  DEFAULT_EXPORT_FIELD_KEYS,
  EXPORT_FIELD_META,
  defaultExportFields,
  type ExportFieldKey,
  type ExportFieldSelection,
  type FieldExportFormat
} from '@shared/exportFields'

const props = defineProps<{
  fields: ExportFieldSelection[]
  format: FieldExportFormat
  /** 不能导回的字段（订阅、积分、状态）标灰色说明 */
  showImportHint?: boolean
}>()
const emit = defineEmits<{ 'update:fields': [ExportFieldSelection[]] }>()

const labelOf = (key: ExportFieldKey): string => EXPORT_FIELD_META[key].label
const importable = (key: ExportFieldKey): boolean => EXPORT_FIELD_META[key].importable
const noteOf = (key: ExportFieldKey): string | undefined => EXPORT_FIELD_META[key].note

const checkedCount = computed(() => props.fields.filter((f) => f.on).length)

/** 分割线画在默认凭证字段数量的位置：第一排是默认那几项，第二排是其余 */
const DIVIDER_AT = DEFAULT_EXPORT_FIELD_KEYS.length

/** 与默认完全一致（顺序与勾选）时不显示「恢复默认」 */
const isDefault = computed(() => {
  const def = defaultExportFields(props.format)
  return (
    props.fields.length === def.length &&
    props.fields.every((f, i) => f.key === def[i].key && f.on === def[i].on)
  )
})

function resetDefault(): void {
  emit('update:fields', defaultExportFields(props.format))
}

function toggle(key: ExportFieldKey): void {
  emit(
    'update:fields',
    props.fields.map((f) => (f.key === key ? { ...f, on: !f.on } : f))
  )
}

// ---- 长按拖拽排序 ----
const LONG_PRESS_MS = 220
const SETTLE_MS = 180

const rootRef = ref<HTMLElement | null>(null)
const dragKey = ref('')
const dragDx = ref(0)
const dragDy = ref(0)
const settling = ref(false)
const dropIndex = ref(-1)
const shifts = ref<Record<string, { x: number; y: number }>>({})
const noAnim = ref(false)

interface CellGeom {
  key: string
  left: number
  top: number
  width: number
  height: number
}

/** 块之间的间距，与样式里 .field-chips 的 gap 一致 */
const GAP = 8
/** 分割线占的高度（含上下间距），与样式里 .field-divider 一致：1px 线 + 上下各 GAP 的外边距再减掉行间 gap */
const DIVIDER_HEIGHT = 1 + GAP

/**
 * 按给定顺序模拟一次流式布局（flex-wrap + gap），算出每个块的起点。
 * 拖动期间 DOM 顺序不变，让位量 = 新顺序下的起点 − 快照里的起点。
 * 块宽各不相同，没法像等宽网格那样直接互换格位，所以要重新铺一遍。
 */
function layout(order: CellGeom[]): Map<string, { left: number; top: number }> {
  const width = rootRef.value?.clientWidth ?? Number.POSITIVE_INFINITY
  const rowHeight = (order[0]?.height ?? 32) + GAP
  const out = new Map<string, { left: number; top: number }>()
  let x = 0
  let y = 0
  order.forEach((cell, index) => {
    // 分割线：第 DIVIDER_AT 个块之后另起一行，并留出分割线自身的高度
    if (index === DIVIDER_AT && index > 0) {
      x = 0
      y += rowHeight + DIVIDER_HEIGHT
    } else if (x > 0 && x + cell.width > width) {
      x = 0
      y += rowHeight
    }
    out.set(cell.key, { left: x, top: y })
    x += cell.width + GAP
  })
  return out
}

let snapshot: CellGeom[] = []
let dragFrom = -1
let rowTol = 16
let startX = 0
let startY = 0
let pressTimer: ReturnType<typeof setTimeout> | undefined
let settleTimer: ReturnType<typeof setTimeout> | undefined
let pressPoint = { x: 0, y: 0 }
let dragSession = false
let pendingOrder: string[] | null = null

function takeSnapshot(): void {
  const cells = rootRef.value ? [...rootRef.value.querySelectorAll<HTMLElement>('.field-chip')] : []
  snapshot = cells.map((el) => ({
    key: el.dataset.key ?? '',
    left: el.offsetLeft,
    top: el.offsetTop,
    width: el.offsetWidth,
    height: el.offsetHeight
  }))
  rowTol = (cells[0]?.offsetHeight ?? 32) / 2
}

/** 格子 cell 是否排在拖拽点 (x, y) 之前：不同行看 y，同一行看中线 x */
function isBefore(cell: CellGeom, x: number, y: number): boolean {
  if (cell.top < y - rowTol) return true
  if (cell.top > y + rowTol) return false
  return cell.left + cell.width / 2 < x
}

/**
 * 依据快照重算：被拖块的位移、落点、其余块的让位量。
 * 块宽不等，让位量按「新顺序下该块的起点 − 原起点」算：
 * 同一行里，被拖块经过的那些块整体平移一个被拖块的宽度（含间距）。
 */
function updateDrag(clientX: number, clientY: number): void {
  if (dragFrom < 0) return
  dragDx.value = clientX - startX
  dragDy.value = clientY - startY

  const dragged = snapshot[dragFrom]
  const cx = dragged.left + dragged.width / 2 + dragDx.value
  const cy = dragged.top + dragDy.value
  const others = snapshot.filter((_, i) => i !== dragFrom)

  let to = 0
  while (to < others.length && isBefore(others[to], cx, cy)) to++
  dropIndex.value = to

  const placed = layout([...others.slice(0, to), dragged, ...others.slice(to)])
  const next: Record<string, { x: number; y: number }> = {}
  for (const cell of others) {
    const pos = placed.get(cell.key)
    if (pos) next[cell.key] = { x: pos.left - cell.left, y: pos.top - cell.top }
  }
  shifts.value = next
}

function chipStyle(key: string): Record<string, string> | undefined {
  if (!dragKey.value) return undefined
  if (key === dragKey.value) {
    const transform = `translate(${dragDx.value}px, ${dragDy.value}px)`
    return settling.value ? { transform } : { transform, transition: 'none' }
  }
  const s = shifts.value[key]
  return { transform: `translate(${s?.x ?? 0}px, ${s?.y ?? 0}px)` }
}

function onDragMove(e: MouseEvent): void {
  if (!dragKey.value) return
  updateDrag(e.clientX, e.clientY)
}

function finishDrag(): void {
  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', finishDrag)
  if (dragFrom < 0 || dropIndex.value < 0) return endDrag()

  const dragged = snapshot[dragFrom]
  const others = snapshot.filter((_, i) => i !== dragFrom)
  const at = Math.min(dropIndex.value, others.length)
  pendingOrder = [...others.slice(0, at).map((o) => o.key), dragged.key, ...others.slice(at).map((o) => o.key)]

  // 归位：被拖块滑到它在新顺序里的起点
  const target = layout([...others.slice(0, at), dragged, ...others.slice(at)]).get(dragged.key)
  settling.value = true
  dragDx.value = (target?.left ?? dragged.left) - dragged.left
  dragDy.value = (target?.top ?? dragged.top) - dragged.top
  settleTimer = setTimeout(endDrag, SETTLE_MS)
}

function endDrag(): void {
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = undefined
  if (settleTimer) clearTimeout(settleTimer)
  settleTimer = undefined
  settling.value = false

  if (pendingOrder) {
    const byKey = new Map(props.fields.map((f) => [f.key, f]))
    const next = pendingOrder
      .map((key) => byKey.get(key as ExportFieldKey))
      .filter((f): f is ExportFieldSelection => !!f)
    noAnim.value = true
    emit('update:fields', next)
    pendingOrder = null
    void nextTick(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => (noAnim.value = false)))
    })
  }

  dragKey.value = ''
  dropIndex.value = -1
  dragDx.value = 0
  dragDy.value = 0
  shifts.value = {}
  snapshot = []
  dragFrom = -1
  document.removeEventListener('mousemove', onPressMove)
  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', finishDrag)
}

function onPressMove(e: MouseEvent): void {
  if (dragKey.value) return
  if (Math.hypot(e.clientX - pressPoint.x, e.clientY - pressPoint.y) > 6) endDrag()
}

function startPress(key: string, e: MouseEvent): void {
  if (e.button !== 0) return
  endDrag()
  dragSession = false
  pressPoint = { x: e.clientX, y: e.clientY }
  document.addEventListener('mousemove', onPressMove)
  pressTimer = setTimeout(() => {
    dragSession = true
    takeSnapshot()
    dragFrom = snapshot.findIndex((s) => s.key === key)
    startX = e.clientX
    startY = e.clientY
    dragKey.value = key
    updateDrag(e.clientX, e.clientY)
    document.removeEventListener('mousemove', onPressMove)
    document.addEventListener('mousemove', onDragMove)
    document.addEventListener('mouseup', finishDrag)
  }, LONG_PRESS_MS)
}

function onChipClick(key: ExportFieldKey): void {
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = undefined
  document.removeEventListener('mousemove', onPressMove)
  // 拖动过就不当成一次点击
  if (dragSession) {
    dragSession = false
    return
  }
  toggle(key)
}

onBeforeUnmount(endDrag)
</script>

<template>
  <div class="field-picker">
    <div class="field-head">
      <span class="field-title">{{ $t('accountIo.fieldsTitle') }}</span>
      <span class="field-actions">
        <span class="muted">{{ $t('accountIo.fieldsHint', { count: checkedCount }) }}</span>
        <a-button v-if="!isDefault" type="link" size="small" class="reset-link" @click="resetDefault">
          {{ $t('accountIo.restoreDefault') }}
        </a-button>
      </span>
    </div>
    <div ref="rootRef" class="field-chips" :class="{ dragging: !!dragKey, 'no-anim': noAnim }">
      <template v-for="(field, index) in fields" :key="field.key">
      <!-- 第一排与第二排之间的分割线：flex 子项占满一行 -->
      <div v-if="index === DIVIDER_AT" class="field-divider" />
      <button
        type="button"
        class="field-chip"
        :class="{ on: field.on, lifted: dragKey === field.key }"
        :data-key="field.key"
        :style="chipStyle(field.key)"
        :title="noteOf(field.key) ?? (showImportHint && !importable(field.key) ? $t('accountIo.fieldViewOnlyTip') : undefined)"
        @mousedown="startPress(field.key, $event)"
        @click="onChipClick(field.key)"
      >
        <HolderOutlined class="chip-handle" />
        <a-checkbox :checked="field.on" class="chip-check" tabindex="-1" @click.prevent />
        <span class="chip-label">{{ labelOf(field.key) }}</span>
        <span v-if="showImportHint && !importable(field.key)" class="chip-note">{{ $t('accountIo.fieldViewOnly') }}</span>
      </button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.field-picker {
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid var(--kal-border);
  border-radius: 10px;
  background: var(--kal-block-bg);
}
.field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  font-size: 12px;
}
.field-title {
  font-weight: 600;
  font-size: 13px;
}
.field-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
/* 与左侧说明文字同一字号、同一行高 */
.reset-link {
  padding: 0;
  height: auto;
  font-size: 12px;
  line-height: inherit;
}
/* 分割线占满整行；上下外边距抵掉行间 gap 后净占 1px + GAP，与脚本里 DIVIDER_HEIGHT 一致 */
.field-divider {
  flex: 0 0 100%;
  height: 1px;
  margin: 0;
  background: var(--kal-border);
}
.muted {
  color: var(--kal-muted);
}
.field-chips {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  user-select: none;
}
.field-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 6px;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
  background: var(--kal-card-bg);
  color: inherit;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.2s, background-color 0.2s;
}
.field-chip:hover {
  border-color: var(--kal-primary);
}
.field-chip.on {
  border-color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 8%, transparent);
}
.field-chip.lifted {
  z-index: 2;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
  cursor: grabbing;
}
.field-chips.no-anim .field-chip {
  transition: none;
}
.chip-handle {
  font-size: 12px;
  color: var(--kal-muted);
  cursor: grab;
}
.chip-check {
  pointer-events: none;
}
.chip-check :deep(.ant-checkbox + span) {
  display: none;
}
.chip-note {
  font-size: 11px;
  color: var(--kal-muted);
}
</style>
