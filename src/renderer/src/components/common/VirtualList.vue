<script setup lang="ts" generic="T">
// 按日志 ID 缓存换行后的实测高度。未测量的行使用 rowHeight 估算。
import { RowOffsets } from '@/utils/rowOffsets'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  items: T[]
  rowHeight: number
  itemKey: (item: T, index: number) => string | number
}>()

const BUFFER_ROWS = 8

const emit = defineEmits<{
  /** 滚动位置变化：父组件据此判断要不要跟随新内容、要不要显示回底按钮 */
  'scroll-state': [state: { distanceToBottom: number }]
}>()

const viewport = ref<HTMLElement | null>(null)
const viewportHeight = ref(0)
const scrollTop = ref(0)

/** 实测行高缓存，key 取 itemKey；测量结果变化时 bump version 触发重算 */
const measured = new Map<string, number>()
const version = ref(0)

function keyOf(item: T, index: number): string {
  return String(props.itemKey(item, index))
}

function heightAt(item: T, index: number): number {
  return measured.get(keyOf(item, index)) ?? props.rowHeight
}

// 重建只发生在数据集或预估值变化时。测量修正只更新树上的祖先。
const offsets = computed(() => {
  const list = props.items
  return new RowOffsets(list.length, i => heightAt(list[i], i))
})

function offsetAt(index: number): number {
  void version.value
  return offsets.value.offset(index)
}
const totalHeight = computed(() => offsetAt(props.items.length))
function rowAt(offset: number): number {
  void version.value
  return offsets.value.rowAt(offset)
}

const startIndex = computed(() => Math.max(0, rowAt(scrollTop.value) - BUFFER_ROWS))

const endIndex = computed(() => {
  const count = props.items.length
  const bottom = scrollTop.value + viewportHeight.value
  const last = rowAt(bottom)
  return Math.min(count, last + Number(offsetAt(last) < bottom) + BUFFER_ROWS)
})

const visibleItems = computed(() => props.items.slice(startIndex.value, endIndex.value))

const offsetStyle = computed(() => {
  const top = offsetAt(startIndex.value)
  return { transform: `translateY(${top}px)` }
})

// 滚动和内容变化都可能改变剩余距离，由日志页决定是否跟随新内容。
function measureDistance(): void {
  const el = viewport.value
  if (!el) return
  emit('scroll-state', { distanceToBottom: Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight) })
}

let ticking = false
function onScroll(): void {
  if (ticking) return
  ticking = true
  // 合并到一帧，滚动时最多算一次可见区间
  requestAnimationFrame(() => {
    scrollTop.value = viewport.value?.scrollTop ?? 0
    measureDistance()
    ticking = false
  })
}

/** smooth 用于「回到底部」按钮，自动跟随时用瞬时滚动免得追不上新内容 */
function scrollToBottom(smooth = false): void {
  const el = viewport.value
  if (!el) return
  if (smooth) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  else el.scrollTop = el.scrollHeight
  scrollTop.value = el.scrollTop
  // 平滑滚动是异步的，等动画结束再量一次，否则按钮不会及时隐藏
  if (smooth) setTimeout(measureDistance, 320)
  else measureDistance()
}

defineExpose({ scrollToBottom })

// ============ 尺寸观察 ============

let viewportObserver: ResizeObserver | null = null
let rowObserver: ResizeObserver | null = null
/** 正在被 rowObserver 观察的行元素；行滚出视口被卸载后要及时 unobserve，否则只增不减 */
const observedRows = new Set<HTMLElement>()
let sweepQueued = false

/** 摘掉已经从文档里移除的行：ref 置空时元素还在文档里，要等这一轮卸载做完再查 */
function sweepRows(): void {
  sweepQueued = false
  for (const el of observedRows) {
    if (el.isConnected) continue
    rowObserver?.unobserve(el)
    observedRows.delete(el)
  }
}

/** 收集当前渲染出来的行，交给 ResizeObserver 实测高度 */
function observeRow(el: unknown): void {
  if (!rowObserver) return
  if (el instanceof HTMLElement) {
    // 同一行每次重渲染都会回调一次，已在观察中的不必重复 observe
    if (observedRows.has(el)) return
    rowObserver.observe(el)
    observedRows.add(el)
  } else if (!sweepQueued) {
    // 行卸载时回调 null，此刻拿不到是哪个元素，统一在本轮结束后扫一遍
    sweepQueued = true
    queueMicrotask(sweepRows)
  }
}

onMounted(() => {
  const el = viewport.value
  if (!el) return
  viewportObserver = new ResizeObserver(() => {
    viewportHeight.value = el.clientHeight
  })
  viewportObserver.observe(el)
  viewportHeight.value = el.clientHeight

  rowObserver = new ResizeObserver((entries) => {
    let changed = false
    for (const entry of entries) {
      const el = entry.target as HTMLElement
      const key = el.dataset.vlKey
      const index = Number(el.dataset.index)
      if (!key || !el.isConnected || index >= props.items.length || keyOf(props.items[index], index) !== key) continue
      const height = Math.ceil(entry.contentRect.height)
      if (height > 0 && Math.abs((measured.get(key) ?? -1) - height) > 0.5) {
        const delta = height - heightAt(props.items[index], index)
        offsets.value.add(index, delta)
        measured.set(key, height)
        if (!delta) continue
        changed = true
      }
    }
    if (changed) version.value++
  })
  // Function refs run before onMounted and may already have missed the first rows.
  el.querySelectorAll('.vl-row').forEach(observeRow)
})

/*
 * 列表整体替换时清掉已不在列表里的条目的实测高度，否则日志这类不断滚动更新的列表
 * 会让缓存只增不减。留下的那些（含当前可见行）照常命中；被移出的条目日后再出现时
 * 先按估算高度排布，渲染出来后照常实测。前缀和只读当前条目的高度，删掉的不影响它，不必 bump version。
 *
 * 缓存条数不超过列表长度时不清：此时占用与列表本身同一量级，
 * 不值得为它在每次更新（日志可达上万行）时都遍历整表。
 */
watch(
  () => props.items,
  (list) => {
    if (measured.size <= list.length) return
    const alive = new Set<string>()
    for (let i = 0; i < list.length; i++) alive.add(keyOf(list[i], i))
    for (const key of measured.keys()) {
      if (!alive.has(key)) measured.delete(key)
    }
  }
)

/**
 * 内容或总高变化后要重新量一次离底距离：
 * 日志追加会让 scrollHeight 变大，用户原地不动也等于「离底更远了」，
 * 不重新量的话回底按钮不会出现。
 */
watch([() => props.items.length, totalHeight], () => {
  requestAnimationFrame(measureDistance)
})

onBeforeUnmount(() => {
  viewportObserver?.disconnect()
  rowObserver?.disconnect()
  observedRows.clear()
})
</script>

<template>
  <div ref="viewport" class="vl-viewport" @scroll.passive="onScroll">
    <div class="vl-canvas" :style="{ height: `${totalHeight}px` }">
      <div class="vl-window" :style="offsetStyle">
        <div
          v-for="(item, i) in visibleItems"
          :key="keyOf(item, startIndex + i)"
          :ref="observeRow"
          :data-index="startIndex + i"
          :data-vl-key="keyOf(item, startIndex + i)"
          class="vl-row"
        >
          <slot :item="item" :index="startIndex + i" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.vl-viewport {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.vl-canvas {
  position: relative;
  width: 100%;
}

.vl-window {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  will-change: transform;
}

.vl-row {
  display: flex;
  align-items: flex-start;
  white-space: normal;
}
</style>
