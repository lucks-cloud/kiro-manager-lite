<script setup lang="ts">
/**
 * 供应商表单里的「模型列表」：标题行（获取模型列表 / 选择模型、手动添加），下面每行一个模型，
 * 依次是拖动手柄、显示名、实际请求模型、上下文窗口、输出上限、思考等级、图片、删除。
 * 布局照 cc-switch 的 Codex 模型列表，多出输出上限与图片两列：这张表要写进十来种客户端，它们大多要这两项。
 * 行的顺序就是写进客户端模型菜单的顺序。获取、选择、补全由父组件（RelayProviderModal）做，这里只发事件。
 *
 * 拖动排序与 ExportFieldPicker / GroupGrid 同一套做法：鼠标事件 + 冻结几何快照 + transform 位移，
 * 不用 HTML5 draggable。这里有专门的手柄，按下即拖，不用长按；手柄有焦点时上下方向键也能挪动这一行。
 * 列表放在弹窗的滚动区里，拖到滚动区上下边缘会自动滚动，长列表也能拖到看不见的位置。
 */
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import {
  CheckSquareOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  HolderOutlined,
  PlusOutlined
} from '@ant-design/icons-vue'
import {
  GPT_CONTEXT_WINDOW_CAP,
  RELAY_CONTEXT_WINDOW_MAX,
  RELAY_EFFORT_LEVELS,
  RELAY_MODEL_NAME_MAX,
  cleanEffortLevels,
  formatEffortLevels,
  isGptModelId
} from '@shared/relayModels'
import { isBlankRow, newRow, type ModelRow } from './relayModelRows'

const props = defineProps<{
  fetching: boolean
  /** 这次打开表单后取到过模型：按钮变成「选择模型」，直接打开选择器（里面可以重新获取） */
  fetched: boolean
  /** 上一次获取的结果，显示在标题行下面 */
  fetchNote: { type: 'success' | 'warning' | 'error'; text: string } | null
  /** 校验没过的那一行（实际请求模型标红）与原因 */
  error: { key: string; text: string } | null
}>()
const emit = defineEmits<{ fetch: []; pick: [] }>()
const rows = defineModel<ModelRow[]>('rows', { required: true })

/** 填了内容的行数：刚点「手动添加」还没填的空行不算 */
const filledCount = computed(() => rows.value.filter((row) => !isBlankRow(row)).length)

const effortOptions = RELAY_EFFORT_LEVELS.map((value) => ({ value, label: value }))

/** 思考等级下拉框里显示的简写：所有选中项都收进这一个占位里，写成「low → max」 */
function effortsLabel(omitted: { value?: unknown }[]): string {
  return formatEffortLevels(cleanEffortLevels(omitted.map((o) => o.value)))
}

// ============ 编辑 ============

/** 每次改动都换一份新数组，父组件 watch 一下就知道列表变了（用来清掉校验提示） */
function patch(key: string, changes: Partial<ModelRow>): void {
  rows.value = rows.value.map((row) => (row.key === key ? { ...row, ...changes } : row))
}

/** 显示名还和旧 id 一样（没单独起过名）就跟着 id 变，免得改了模型、菜单里还是旧名字 */
function setId(row: ModelRow, id: string): void {
  patch(row.key, row.name === row.id ? { id, name: id } : { id })
}

function setContextWindow(key: string, value: unknown): void {
  patch(key, { contextWindow: typeof value === 'number' && value > 0 ? value : null })
}

function setMaxOutput(key: string, value: unknown): void {
  patch(key, { maxOutputTokens: typeof value === 'number' && value > 0 ? value : null })
}

/** 图片：没填（null）时显示为勾选，点一下就成了明确的「不收图片」 */
function setImages(key: string, checked: boolean): void {
  patch(key, { images: checked })
}

/**
 * 中转站的 GPT 多来自 ChatGPT 订阅，窗口只有 272K：填得比这大时在这一行下面提醒一句（照 cc-switch 的
 * GptContextWindowHint），不拦着，确认供应商支持更大窗口的照样可以这样填。
 */
function gptWindowTooLarge(row: ModelRow): boolean {
  return !!row.contextWindow && row.contextWindow > GPT_CONTEXT_WINDOW_CAP && isGptModelId(row.id)
}

function setEfforts(key: string, value: unknown): void {
  // 按由浅到深存，不按点选的先后：客户端的档位菜单照数组顺序排
  patch(key, { efforts: cleanEffortLevels(value) })
}

function remove(key: string): void {
  rows.value = rows.value.filter((row) => row.key !== key)
}

const listRef = ref<HTMLElement | null>(null)

function rowEl(key: string): HTMLElement | null {
  return listRef.value?.querySelector<HTMLElement>(`.model-row[data-key="${key}"]`) ?? null
}

/** 加一行空的并把光标放进它的「实际请求模型」：这一格是必填的 */
async function addRow(): Promise<void> {
  const row = newRow()
  rows.value = [...rows.value, row]
  await nextTick()
  const el = rowEl(row.key)
  el?.scrollIntoView({ block: 'nearest' })
  el?.querySelector<HTMLInputElement>('.row-id input, input.row-id')?.focus()
}

/** 把某一行滚到看得见的地方（校验没过时用） */
function reveal(key: string): void {
  rowEl(key)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

defineExpose({ reveal })

// ============ 拖动排序 ============

/** 松手后被拖的行滑到落点的时长，与样式里 .model-row 的 transition 一致 */
const SETTLE_MS = 160
/** 指针离滚动区上下边缘多近开始自动滚动，以及每帧最多滚多少 */
const EDGE_PX = 48
const MAX_SCROLL_STEP = 18

const dragKey = ref('')
const dragDy = ref(0)
const dropIndex = ref(-1)
const settling = ref(false)
/** 落位那一刻关掉过渡：DOM 顺序已换、位移归零，不关的话各行会从旧位移再滑一次 */
const noAnim = ref(false)

interface RowGeom {
  key: string
  top: number
  height: number
}

/** 按下时各行的位置（相对列表），拖动期间 DOM 不动，全按它算 */
let geoms: RowGeom[] = []
let from = -1
/** 一行让位时挪动的距离：行高 + 行间距 */
let step = 0
/** 按下点到被拖行顶边的距离，拖动时保持不变 */
let grab = 0
let pointerY = 0
let frame = 0
let settleTimer: ReturnType<typeof setTimeout> | undefined
let scroller: HTMLElement | null = null

function listTop(): number {
  return listRef.value?.getBoundingClientRect().top ?? 0
}

/** 往上找第一个真的能滚动的祖先（弹窗里的滚动区） */
function findScroller(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

function startDrag(key: string, e: MouseEvent): void {
  if (e.button !== 0 || rows.value.length < 2 || settling.value) return
  // 不让按下的动作去选中文字
  e.preventDefault()
  const els = listRef.value ? [...listRef.value.querySelectorAll<HTMLElement>('.model-row')] : []
  geoms = els.map((el) => ({ key: el.dataset.key ?? '', top: el.offsetTop, height: el.offsetHeight }))
  from = geoms.findIndex((g) => g.key === key)
  if (from < 0) return
  const gap = geoms.length > 1 ? geoms[1].top - geoms[0].top - geoms[0].height : 0
  step = geoms[from].height + gap
  pointerY = e.clientY
  grab = pointerY - listTop() - geoms[from].top
  scroller = findScroller(listRef.value)
  dragKey.value = key
  dropIndex.value = from
  dragDy.value = 0
  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', finishDrag)
  window.addEventListener('blur', cancelDrag)
  frame = requestAnimationFrame(tick)
}

function onMove(e: MouseEvent): void {
  pointerY = e.clientY
}

/** 按指针位置算被拖行的位移与落点；列表滚动时同样要重算，所以每帧都算一次 */
function update(): void {
  const dragged = geoms[from]
  const last = geoms[geoms.length - 1]
  const top = Math.min(Math.max(pointerY - listTop() - grab, 0), last.top + last.height - dragged.height)
  dragDy.value = top - dragged.top
  const center = top + dragged.height / 2
  dropIndex.value = geoms.filter((g, i) => i !== from && g.top + g.height / 2 < center).length
}

function tick(): void {
  if (scroller) {
    const rect = scroller.getBoundingClientRect()
    let delta = 0
    if (pointerY < rect.top + EDGE_PX) delta = -(rect.top + EDGE_PX - pointerY) / 3
    else if (pointerY > rect.bottom - EDGE_PX) delta = (pointerY - rect.bottom + EDGE_PX) / 3
    if (delta) scroller.scrollTop += Math.max(-MAX_SCROLL_STEP, Math.min(MAX_SCROLL_STEP, delta))
  }
  update()
  frame = requestAnimationFrame(tick)
}

function detach(): void {
  cancelAnimationFrame(frame)
  document.removeEventListener('mousemove', onMove)
  document.removeEventListener('mouseup', finishDrag)
  window.removeEventListener('blur', cancelDrag)
}

function resetDrag(): void {
  if (settleTimer) clearTimeout(settleTimer)
  settleTimer = undefined
  settling.value = false
  dragKey.value = ''
  dragDy.value = 0
  dropIndex.value = -1
  geoms = []
  from = -1
  scroller = null
}

/** 窗口失去焦点（切到别的程序）时松手事件收不到，直接放弃这次拖动，各行滑回原位 */
function cancelDrag(): void {
  detach()
  resetDrag()
}

function finishDrag(): void {
  detach()
  const to = dropIndex.value
  if (from < 0 || to < 0 || to === from) return resetDrag()
  // 被拖的行先滑到落点（往下拖时对齐落点那行的底边），再换 DOM 顺序
  const dragged = geoms[from]
  const target = to > from ? geoms[to].top + geoms[to].height - dragged.height : geoms[to].top
  settling.value = true
  dragDy.value = target - dragged.top
  const fromIndex = from
  settleTimer = setTimeout(() => {
    noAnim.value = true
    resetDrag()
    move(fromIndex, to)
    void nextTick(() => requestAnimationFrame(() => requestAnimationFrame(() => (noAnim.value = false))))
  }, SETTLE_MS)
}

function move(fromIndex: number, to: number): void {
  const next = [...rows.value]
  const [row] = next.splice(fromIndex, 1)
  next.splice(to, 0, row)
  rows.value = next
}

/** 键盘：手柄有焦点时上下方向键挪一行，挪完焦点留在这一行的手柄上，可以连着按 */
async function moveBy(index: number, delta: number): Promise<void> {
  const to = index + delta
  if (dragKey.value || to < 0 || to >= rows.value.length) return
  const key = rows.value[index].key
  move(index, to)
  await nextTick()
  rowEl(key)?.querySelector<HTMLElement>('.row-handle')?.focus()
}

function rowStyle(key: string, index: number): Record<string, string> | undefined {
  if (!dragKey.value) return undefined
  if (key === dragKey.value) {
    const transform = `translateY(${dragDy.value}px)`
    return settling.value ? { transform } : { transform, transition: 'none' }
  }
  const to = dropIndex.value
  let shift = 0
  if (from < to && index > from && index <= to) shift = -step
  else if (from > to && index >= to && index < from) shift = step
  return shift ? { transform: `translateY(${shift}px)` } : undefined
}

onBeforeUnmount(() => {
  detach()
  resetDrag()
})
</script>

<template>
  <div class="model-section">
    <div class="model-head">
      <span class="model-title">
        {{ $t('relay.fieldModels') }}
        <span class="muted model-count">{{ $t('relay.modelCount', { count: filledCount }) }}</span>
      </span>
      <span class="model-actions">
        <a-button v-if="props.fetched" :loading="props.fetching" @click="emit('pick')">
          <template #icon><CheckSquareOutlined /></template>
          {{ $t('relay.pickerTitle') }}
        </a-button>
        <a-button v-else :loading="props.fetching" @click="emit('fetch')">
          <template #icon><CloudDownloadOutlined /></template>
          {{ $t('relay.fetchModels') }}
        </a-button>
        <a-button @click="addRow">
          <template #icon><PlusOutlined /></template>
          {{ $t('relay.addModel') }}
        </a-button>
      </span>
    </div>
    <div class="model-hint muted">
      <span v-if="props.fetchNote" :class="['fetch-note', props.fetchNote.type]">{{ props.fetchNote.text }}</span>
      <span v-else>{{ $t('relay.modelsHint') }}</span>
    </div>

    <div v-if="!rows.length" class="model-empty muted">{{ $t('relay.modelsEmpty') }}</div>
    <template v-else>
      <div class="model-grid model-columns">
        <span />
        <span>{{ $t('relay.colDisplayName') }}</span>
        <span class="required">{{ $t('relay.colModelId') }}</span>
        <span>{{ $t('relay.colContextWindow') }}</span>
        <span>{{ $t('relay.colMaxOutput') }}</span>
        <span>{{ $t('relay.colEfforts') }}</span>
        <span class="center">{{ $t('relay.colImages') }}</span>
        <span />
      </div>
      <div ref="listRef" class="model-list" :class="{ dragging: !!dragKey, 'no-anim': noAnim }">
        <div
          v-for="(row, index) in rows"
          :key="row.key"
          class="model-grid model-row"
          :class="{ lifted: dragKey === row.key }"
          :data-key="row.key"
          :style="rowStyle(row.key, index)"
        >
          <button
            type="button"
            class="row-handle"
            :title="$t('relay.dragToSort')"
            :aria-label="$t('relay.dragToSort')"
            :disabled="rows.length < 2"
            @mousedown="startDrag(row.key, $event)"
            @keydown.up.prevent="moveBy(index, -1)"
            @keydown.down.prevent="moveBy(index, 1)"
          >
            <HolderOutlined />
          </button>
          <a-input
            :value="row.name"
            :maxlength="RELAY_MODEL_NAME_MAX"
            :placeholder="row.id || $t('relay.displayNamePlaceholder')"
            :aria-label="$t('relay.colDisplayName')"
            @update:value="(v: string) => patch(row.key, { name: v })"
          />
          <a-input
            :value="row.id"
            class="row-id"
            :status="props.error?.key === row.key ? 'error' : ''"
            :placeholder="$t('relay.modelIdPlaceholder')"
            :aria-label="$t('relay.colModelId')"
            @update:value="(v: string) => setId(row, v)"
          />
          <a-input-number
            :value="row.contextWindow"
            class="row-context"
            :min="1"
            :max="RELAY_CONTEXT_WINDOW_MAX"
            :precision="0"
            :step="1000"
            :controls="false"
            :placeholder="$t('relay.contextWindowPlaceholder')"
            :aria-label="$t('relay.colContextWindow')"
            @update:value="(v: unknown) => setContextWindow(row.key, v)"
          />
          <a-input-number
            :value="row.maxOutputTokens"
            class="row-context"
            :min="1"
            :max="RELAY_CONTEXT_WINDOW_MAX"
            :precision="0"
            :step="1000"
            :controls="false"
            :placeholder="$t('relay.maxOutputPlaceholder')"
            :aria-label="$t('relay.colMaxOutput')"
            @update:value="(v: unknown) => setMaxOutput(row.key, v)"
          />
          <!-- 选中项不逐个显示成标签：全收进 max-tag-placeholder，写成「low → max」这样的简写 -->
          <a-select
            :value="row.efforts"
            mode="multiple"
            class="row-efforts"
            :options="effortOptions"
            :max-tag-count="0"
            :max-tag-placeholder="effortsLabel"
            :show-search="false"
            :placeholder="$t('relay.effortsNotSet')"
            :title="row.efforts.join(', ')"
            :aria-label="$t('relay.colEfforts')"
            @update:value="(v: unknown) => setEfforts(row.key, v)"
          />
          <span class="center">
            <a-checkbox
              :checked="row.images !== false"
              :aria-label="$t('relay.colImages')"
              @update:checked="(v: boolean) => setImages(row.key, v)"
            />
          </span>
          <a-tooltip :title="$t('common.delete')">
            <a-button type="text" class="row-delete" :aria-label="$t('common.delete')" @click="remove(row.key)">
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </a-tooltip>
          <div v-if="gptWindowTooLarge(row)" class="row-hint">{{ $t('relay.gptWindowHint') }}</div>
        </div>
      </div>
    </template>
    <div v-if="props.error" class="model-error">{{ props.error.text }}</div>
  </div>
</template>

<style scoped>
.model-section { margin-bottom: 24px; }
.model-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
}
/* 与表单其他项的标签同一观感 */
.model-title { display: inline-flex; align-items: baseline; gap: 8px; font-size: 14px; }
.model-count { font-size: 12px; }
.model-actions { display: inline-flex; flex: 0 0 auto; gap: 8px; }
.model-hint { margin: -2px 0 10px; font-size: 12px; }
.fetch-note.success { color: #52c41a; }
.fetch-note.warning { color: #d48806; }
.fetch-note.error { color: #ff4d4f; word-break: break-word; }

.model-empty {
  padding: 18px 12px;
  border: 1px dashed var(--kal-border);
  border-radius: 8px;
  font-size: 13px;
  text-align: center;
}

/* 列：手柄 | 显示名 | 实际请求模型 | 上下文窗口 | 输出上限 | 思考等级 | 图片 | 删除，列头与各行共用 */
.model-grid {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) minmax(0, 1fr) 130px 130px minmax(0, 0.9fr) 36px 32px;
  align-items: center;
  gap: 8px;
}
.model-columns { padding-bottom: 6px; font-size: 12px; color: var(--kal-muted); }
.model-columns .required::before { content: '*'; margin-inline-end: 4px; color: #ff4d4f; }
.center { display: flex; justify-content: center; }
/* GPT 窗口提醒：从显示名那一列排到图片那一列，单独一行 */
.row-hint { grid-column: 2 / -2; margin-top: -2px; color: #d48806; font-size: 12px; line-height: 1.5; }

/* position: relative 让各行的 offsetTop 以列表为准，拖动的位移都按它算 */
.model-list { position: relative; display: flex; flex-direction: column; gap: 8px; }
.model-list.dragging { cursor: grabbing; user-select: none; }
.model-row {
  position: relative;
  border-radius: 8px;
  transition: transform 0.16s ease, box-shadow 0.16s;
}
/* 只给拖起来的那行垫底色：它盖在别的行上面，输入框之间的空隙不能透出下面那行 */
.model-row.lifted {
  z-index: 2;
  background: var(--kal-card-bg);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
}
.model-list.no-anim .model-row { transition: none; }

.row-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--kal-muted);
  cursor: grab;
}
.row-handle:hover:not(:disabled) { color: var(--kal-primary); background: var(--kal-block-bg); }
.row-handle:focus-visible { outline: 2px solid var(--kal-primary); outline-offset: 1px; }
.row-handle:disabled { cursor: default; opacity: 0.4; }
.model-list.dragging .row-handle { cursor: grabbing; }

/* 不要上下箭头：两列数字框窄，箭头会把「例如：128000」的占位挤掉一半；数值都是直接输入的 */
.row-context { width: 100%; }
/* 思考等级的简写不要标签底色，看起来和普通下拉框的文字一样 */
.row-efforts :deep(.ant-select-selection-overflow-item-rest .ant-select-selection-item) {
  margin: 0;
  /* 与没选时的「未设置」占位文字左边对齐：占位离边框 11px，选择区自带 4px 内边距 */
  padding-inline: 7px 0;
  border: 0;
  background: transparent;
}
.row-delete { color: var(--kal-muted); }
.row-delete:hover { color: #ff4d4f; }

.model-error { margin-top: 8px; color: #ff4d4f; font-size: 13px; }
.muted { color: var(--kal-muted); }
</style>
