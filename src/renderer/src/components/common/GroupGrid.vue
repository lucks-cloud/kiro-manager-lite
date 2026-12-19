<script setup lang="ts">
/**
 * 分组网格，每排三个。
 *
 * 筛选面板、「批量设置分组」与「管理分组」三处共用：
 *  - editable：只有管理分组打开，此时可长按拖动排序、右键或右侧三点改名 / 删除；
 *    其余两处只做选择，不显示拖动手柄与三点，也不响应长按和右键。
 *  - multiple：选中语义，筛选与管理是多选，批量设置是单选。
 */
import { computed, onBeforeUnmount, nextTick, ref, type FunctionalComponent } from 'vue'
import { Dropdown } from 'ant-design-vue'
import { EditOutlined, DeleteOutlined, HolderOutlined, MoreOutlined } from '@ant-design/icons-vue'
import type { AccountGroup } from '@shared/types'

const props = defineProps<{
  groups: AccountGroup[]
  /** 已选中的分组 id 集合（多选）或单个 id（单选） */
  selected: string[]
  /** 各分组的账号数，可选；给了就在名字后面显示计数 */
  counts?: Record<string, number>
  multiple?: boolean
  /** 两个弹窗固定显示十排，筛选面板随内容收缩。 */
  fixedHeight?: boolean
  /** 可拖动排序、改名、删除 */
  editable?: boolean
  /** 删除气泡确认里的说明，按分组生成（如其下有多少条目） */
  removeText?: (group: AccountGroup) => string
}>()

const emit = defineEmits<{
  select: [id: string]
  rename: [group: AccountGroup]
  /** 已在气泡里确认过的删除 */
  remove: [group: AccountGroup]
  reorder: [orderedIds: string[]]
}>()

/** 选中判断每个格子都要做一次，先转成 Set */
const selectedSet = computed(() => new Set(props.selected))

/** 哪个分组的菜单是打开的：右键与三点两条入口共用 */
const menuOpenId = ref('')

/**
 * 只读模式下格子外面不需要下拉菜单：原样渲染子节点的空壳，代替一个永远打不开的 a-dropdown。
 * a-dropdown 本身也只是克隆子节点、不产生额外元素，两种模式下格子的元素结构一致。
 */
const Passthrough: FunctionalComponent = (_props, { slots }) => slots.default?.()

/** 可编辑时包在格子外的下拉菜单：右键唤出，开关受 menuOpenId 控制 */
function menuProps(group: AccountGroup): Record<string, unknown> {
  return {
    trigger: ['contextmenu'],
    placement: 'bottomRight',
    open: menuOpenId.value === group.id,
    onOpenChange: (v: boolean) => (menuOpenId.value = v ? group.id : '')
  }
}
/**
 * 哪个分组的删除气泡是打开的。菜单点「删除分组」后菜单收起，再由这里弹出气泡，
 * 气泡挂在该分组的三点上：右键和三点两条入口都从同一位置弹出确认。
 */
const confirmId = ref('')

function askRemove(group: AccountGroup): void {
  menuOpenId.value = ''
  confirmId.value = group.id
}

// ---- 长按拖拽排序 ----
/**
 * 全程用指针事件实现，不用 HTML5 的 draggable。
 *
 * 「长按后把 :draggable 置 true」的做法行不通：Chromium 在 mousedown
 * 那一刻就决定了这次手势是不是拖拽，等 220ms 之后再改属性，dragstart 根本不触发。
 * 所以这里自己记录按下位置、超时进入拖拽态，位移全部交给 transform。
 *
 * 与横向标签栏的区别只有一处：网格是二维的，让位位移要算 x 和 y 两个方向。
 */
const LONG_PRESS_MS = 220
/** 删除气泡要压过所在弹窗（管理分组抬到了 1050） */
const POPUP_Z_INDEX = 1100
/** 松手后归位动画的时长，和同伴让位的过渡保持一致 */
const SETTLE_MS = 180

/** 网格根元素；两个实例（筛选面板 / 批量弹窗）可能同时挂载，不能用全局选择器 */
const gridRef = ref<HTMLElement | null>(null)

/** 长按到位、进入拖拽态的分组 */
const dragId = ref('')
/** 被拖分组跟随光标的位移 */
const dragDx = ref(0)
const dragDy = ref(0)
/** 归位阶段：已松手、正在滑向最终格子，此时允许过渡 */
const settling = ref(false)
/** 落点：在「其余分组」里的插入位 */
const dropIndex = ref(-1)
/** 其余分组各自的让位位移 */
const shifts = ref<Record<string, { x: number; y: number }>>({})
/**
 * 提交顺序的那一两帧里禁掉所有格子的过渡。
 *
 * 提交时 Vue 按 key 把 DOM 节点移到新位置（瞬时、无动画），而同一帧
 * transform 要从让位值变回 0 —— 这个变化会被 transition 接管，
 * 于是格子先跳到「新位置 − 让位值」再滑回来，看起来就是「其余分组又动了一下」。
 */
const noAnim = ref(false)

/** 拖拽开始时冻结的几何快照；坐标取自 offsetLeft/Top，与容器滚动无关 */
interface CellGeom {
  id: string
  left: number
  top: number
}

let snapshot: CellGeom[] = []
/** id → 快照下标，避免每帧再 findIndex 扫一遍 */
let snapshotIndex = new Map<string, number>()
/** 被拖分组在快照里的下标 */
let dragFrom = -1
/** 网格行高（含间距），用于判断两个格子是否同一行 */
let rowTol = 20
let startX = 0
let startY = 0
/** 进入拖拽那一刻的滚动位置：分组多到列表自己滚动时，要用滚动增量校正位移 */
let startScrollTop = 0

let pressTimer: ReturnType<typeof setTimeout> | undefined
let settleTimer: ReturnType<typeof setTimeout> | undefined
let pressPoint = { x: 0, y: 0 }
/** 本次手势是否已经进入过拖拽：用于抑制 mouseup 后紧跟的那次 click */
let dragSession = false
/** 待提交的新顺序，归位动画结束（或被打断）时由 endDrag 落盘 */
let pendingOrder: string[] | null = null

/**
 * 冻结几何快照。
 *
 * 用 offsetLeft / offsetTop 而不是 getBoundingClientRect：前者相对内容盒，
 * 面板滚动时不会变；拖拽期间 DOM 顺序保持不变，所以这份快照始终有效。
 */
function takeSnapshot(): void {
  const cells = gridRef.value
    ? [...gridRef.value.querySelectorAll<HTMLElement>('.group-cell')]
    : []
  snapshot = cells.map((el) => ({
    id: el.dataset.id ?? '',
    left: el.offsetLeft,
    top: el.offsetTop
  }))
  snapshotIndex = new Map(snapshot.map((s, i) => [s.id, i]))
  // 同行的两个格子 top 相同，跨行差一个行高；取半个行高做同行判定的容差
  const height = cells[0]?.offsetHeight ?? 34
  rowTol = height / 2
}

/**
 * 依据快照重算：被拖分组的位移、落点、其余分组的让位量。
 *
 * 全程只读快照、不读实时 DOM —— 这是这套实现的关键。
 * 一边改 DOM 顺序一边用实时坐标算落点会形成反馈环：每次换位后坐标全变，
 * 下一帧拿新布局再算，于是抖动、脱节。快照冻结后落点是拖拽位置的单调函数。
 */
function updateDrag(clientX: number, clientY: number): void {
  if (dragFrom < 0) return
  dragDx.value = clientX - startX
  // 快照坐标不随滚动变化，但光标是屏幕坐标：中途滚动了就要把增量补回来
  dragDy.value = clientY - startY + ((gridRef.value?.scrollTop ?? 0) - startScrollTop)

  const dragged = snapshot[dragFrom]
  const cx = dragged.left + dragDx.value
  const cy = dragged.top + dragDy.value
  const others = snapshot.filter((_, i) => i !== dragFrom)

  /*
   * 越过几个其他格子，就插到第几位。
   * 网格按「先行后列」阅读顺序比较：不同行看 y，同一行才看 x。
   * others 本身是阅读顺序，谓词单调，扫前缀即可，不会震荡。
   */
  let to = 0
  while (to < others.length && isBefore(others[to], cx, cy)) to++
  dropIndex.value = to

  // 让位量 = 新格子位置 − 原格子位置，网格里两格等宽等高，格位可以互换
  const next: Record<string, { x: number; y: number }> = {}
  others.forEach((cell, j) => {
    const from = snapshotIndex.get(cell.id) ?? j
    const slot = snapshot[j < to ? j : j + 1] ?? snapshot[from]
    next[cell.id] = { x: slot.left - snapshot[from].left, y: slot.top - snapshot[from].top }
  })
  shifts.value = next
}

/** 格子 cell 是否排在拖拽点 (x, y) 之前 */
function isBefore(cell: CellGeom, x: number, y: number): boolean {
  if (cell.top < y - rowTol) return true
  if (cell.top > y + rowTol) return false
  return cell.left < x
}

/** 拖拽中每个格子的样式：被拖的跟手，其余的让位 */
function cellStyle(id: string): Record<string, string> | undefined {
  if (!dragId.value) return undefined
  if (id === dragId.value) {
    const transform = `translate(${dragDx.value}px, ${dragDy.value}px)`
    // 跟手阶段必须关掉过渡，否则会落在光标后面；归位阶段反过来要有过渡
    return settling.value ? { transform } : { transform, transition: 'none' }
  }
  const s = shifts.value[id]
  return { transform: `translate(${s?.x ?? 0}px, ${s?.y ?? 0}px)` }
}

/**
 * 拖到列表上下边缘时自动滚动。
 * 列表限了高，分组多的时候目标位置可能在视口外，没有这个就够不着。
 * 只在 mousemove 里推进，和跟手位移同一节奏。
 */
function autoScroll(clientY: number): void {
  const el = gridRef.value
  if (!el || el.scrollHeight <= el.clientHeight) return
  const rect = el.getBoundingClientRect()
  const EDGE = 28
  const STEP = 10
  if (clientY < rect.top + EDGE) el.scrollTop -= STEP
  else if (clientY > rect.bottom - EDGE) el.scrollTop += STEP
}

function onDragMove(e: MouseEvent): void {
  if (!dragId.value) return
  autoScroll(e.clientY)
  updateDrag(e.clientX, e.clientY)
}

/**
 * 松手：先把被拖的格子滑回它最终该待的位置，落稳后才提交顺序。
 *
 * 不能松手就直接提交 —— 那一刻格子停在光标处而不是目标格位，
 * 提交顺序与清除 transform 同时发生，格子会从光标弹到格位里，看起来就是闪一下。
 * 分两步之后：归位动画结束时带 transform 的视觉布局与重排后的布局逐像素一致，
 * 于是同一帧提交顺序 + 清掉 transform，画面完全不变。
 */
function finishDrag(): void {
  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', finishDrag)

  if (dragFrom < 0 || dropIndex.value < 0) return endDrag()

  const dragged = snapshot[dragFrom]
  const others = snapshot.filter((_, i) => i !== dragFrom)
  const at = Math.min(dropIndex.value, others.length)
  const slot = snapshot[at] ?? dragged

  pendingOrder = [
    ...others.slice(0, at).map((o) => o.id),
    dragged.id,
    ...others.slice(at).map((o) => o.id)
  ]
  settling.value = true
  dragDx.value = slot.left - dragged.left
  dragDy.value = slot.top - dragged.top
  /*
   * 顺序先存起来由 endDrag 统一提交：归位动画期间用户可能点别处，
   * 那会走到 endDrag 并清掉定时器 —— 放在 endDrag 里，无论从哪条路径结束都不丢排序。
   */
  settleTimer = setTimeout(endDrag, SETTLE_MS)
}

function endDrag(): void {
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = undefined
  if (settleTimer) clearTimeout(settleTimer)
  settleTimer = undefined
  settling.value = false

  /*
   * 提交顺序和清掉 transform 必须在同一个同步块里，Vue 会合成一次渲染。
   * 此时归位动画已经让视觉布局等于重排后的布局，所以这一帧画面不变 ——
   * 前提是 transform 归零不带过渡，靠 noAnim 保证。
   */
  if (pendingOrder) {
    noAnim.value = true
    emit('reorder', pendingOrder)
    pendingOrder = null
    void nextTick(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => (noAnim.value = false)))
    })
  }

  dragId.value = ''
  dropIndex.value = -1
  dragDx.value = 0
  dragDy.value = 0
  shifts.value = {}
  snapshot = []
  snapshotIndex.clear()
  dragFrom = -1
  document.removeEventListener('mousemove', onPressMove)
  document.removeEventListener('mousemove', onDragMove)
  document.removeEventListener('mouseup', finishDrag)
}

/**
 * 长按判定期间鼠标移动超过阈值就取消长按。
 * 不加这一步的话，想滚动面板或轻微抖手也会被判成拖拽。
 */
function onPressMove(e: MouseEvent): void {
  if (dragId.value) return
  if (Math.hypot(e.clientX - pressPoint.x, e.clientY - pressPoint.y) > 6) endDrag()
}

function startPress(id: string, e: MouseEvent): void {
  // 只读模式不拖动；只响应左键，右键要留给上下文菜单
  if (!props.editable || e.button !== 0) return
  endDrag()
  dragSession = false
  pressPoint = { x: e.clientX, y: e.clientY }
  document.addEventListener('mousemove', onPressMove)

  pressTimer = setTimeout(() => {
    dragSession = true
    // 先冻结快照再进入拖拽态：此刻 DOM 还是原始顺序，量到的就是基准布局
    takeSnapshot()
    dragFrom = snapshot.findIndex((s) => s.id === id)
    startX = e.clientX
    startY = e.clientY
    startScrollTop = gridRef.value?.scrollTop ?? 0
    dragDx.value = 0
    dragDy.value = 0
    dragId.value = id
    updateDrag(e.clientX, e.clientY)

    document.removeEventListener('mousemove', onPressMove)
    // 监听挂在 document 上：鼠标滑出网格时也要继续跟手
    document.addEventListener('mousemove', onDragMove)
    document.addEventListener('mouseup', finishDrag)
  }, LONG_PRESS_MS)
}

function onCellClick(id: string): void {
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = undefined
  }
  document.removeEventListener('mousemove', onPressMove)
  // 拖动过就不要再当成一次「点击选中」
  if (dragSession) {
    dragSession = false
    return
  }
  emit('select', id)
}

// 拖拽途中面板被关掉时，document 上的监听要收掉
onBeforeUnmount(endDrag)
</script>

<template>
  <div
    ref="gridRef"
    class="group-grid"
    :class="{ 'no-anim': noAnim, fixed: props.fixedHeight }"
  >
    <!--
      整格支持右键唤出菜单，三点图标点击复用同一个浮层（把 menuOpenId 置为该分组），
      这样右键与三点两条入口共用一份菜单定义，不会出现两处菜单项走样。
      拖拽期间 DOM 顺序保持不变，位移全交给 transform，松手才提交真实顺序。
      只读模式不会打开菜单，格子外面不包 a-dropdown（见 Passthrough）。
    -->
    <component
      :is="props.editable ? Dropdown : Passthrough"
      v-for="group in props.groups"
      :key="group.id"
      v-bind="props.editable ? menuProps(group) : {}"
    >
      <div
        class="group-cell"
        :data-id="group.id"
        :style="cellStyle(group.id)"
        :class="{
          on: selectedSet.has(group.id),
          dragging: dragId === group.id && !settling,
          settling: dragId === group.id && settling
        }"
        @mousedown="startPress(group.id, $event)"
        @click="onCellClick(group.id)"
      >
        <HolderOutlined v-if="props.editable" class="grip" />
        <span class="group-name" :title="group.name">{{ group.name }}</span>
        <span v-if="props.counts" class="group-count muted">{{ props.counts[group.id] ?? 0 }}</span>

        <!-- 阻止冒泡：点三点不应该连带切换选中，也不该触发长按计时 -->
        <!-- 气泡只受 confirmId 控制，不响应点击：三点本身的点击是开菜单 -->
        <a-popconfirm
          v-if="props.editable"
          :open="confirmId === group.id"
          :trigger="[]"
          placement="bottomRight"
          :title="$t('components.groupDelete')"
          :description="props.removeText?.(group) ?? $t('components.groupDeleteConfirm', { name: group.name })"
          :ok-text="$t('components.confirmDelete')"
          :cancel-text="$t('common.cancel')"
          :ok-button-props="{ danger: true }"
          :overlay-style="{ zIndex: POPUP_Z_INDEX, maxWidth: '320px' }"
          @confirm="(confirmId = ''), emit('remove', group)"
          @cancel="confirmId = ''"
          @open-change="(v: boolean) => !v && (confirmId = '')"
        >
          <span
            class="group-more"
            :title="$t('common.more')"
            @click.stop="menuOpenId = menuOpenId === group.id ? '' : group.id"
            @mousedown.stop
          >
            <MoreOutlined />
          </span>
        </a-popconfirm>
      </div>

      <template #overlay>
        <a-menu>
          <a-menu-item key="rename" @click="emit('rename', group)">
            <EditOutlined />
            {{ $t('components.groupRename') }}
          </a-menu-item>
          <a-menu-item key="remove" danger @click="askRemove(group)">
            <DeleteOutlined />
            {{ $t('components.groupDelete') }}
          </a-menu-item>
        </a-menu>
      </template>
    </component>
  </div>
</template>

<style scoped>
/*
 * 最多约五行高，超出自己滚动 ——
 * 几十上百个分组时不能把面板 / 弹窗一路撑到屏幕外。
 *
 * position: relative 让它成为格子的 offsetParent：拖拽的几何快照用的是
 * offsetTop / offsetLeft，相对内容盒取值，滚动时不会变，快照因此始终有效。
 */
.group-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  max-height: 232px;
  overflow-y: auto;
  /* 滚动条占位，避免出现滚动条时格子宽度突变 */
  scrollbar-gutter: stable;
}

/*
 * 固定排数：行高取格子的实际高度（上下内边距 7 + 内容 20 + 边框 2 = 36），
 * 总高 = 排数 × 行高 + 间距。align-content: start 让行贴顶，不被拉伸撑满；
 * 超出这个高度由 overflow-y: auto 在内部滚动，弹窗不会跟着无限增高。
 */
.group-grid.fixed {
  --rows: 10;
  --row: 36px;
  grid-auto-rows: var(--row);
  align-content: start;
  height: calc(var(--row) * var(--rows) + 8px * (var(--rows) - 1));
  max-height: none;
}

/*
 * 提交顺序那一帧要把过渡整体关掉，用 !important 是因为跟手阶段的
 * transition: none 写在行内，类选择器的优先级压不过行内。
 */
.group-grid.no-anim .group-cell {
  transition: none !important;
}

.group-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 7px 8px 7px 6px;
  border: 1px solid var(--kal-border);
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  /* 长按拖动会选中文字，禁掉更像在拖一个块 */
  user-select: none;
  transition: transform 0.18s ease, border-color 0.15s ease, background 0.15s ease;
}

.group-cell:hover {
  border-color: var(--kal-primary);
}

/* 选中态：主题色描边 + 带透明度的主题色底，文字跟着变主色（与常用工具里状态码选中一致） */
.group-cell.on {
  border-color: var(--kal-primary);
  background: color-mix(in srgb, var(--kal-primary) 12%, transparent);
  color: var(--kal-primary);
}

/* 被拖起来的那个：虚线 + 底色，浮在同伴之上跟着光标走 */
.group-cell.dragging,
.group-cell.dragging:hover {
  position: relative;
  z-index: 5;
  border: 1px dashed var(--kal-primary);
  background: rgba(124, 58, 237, 0.12);
  cursor: grabbing;
}

/* 归位途中层级保持抬高，滑动时不会被相邻格子压住 */
.group-cell.settling {
  position: relative;
  z-index: 5;
}

.grip {
  flex: 0 0 auto;
  color: var(--kal-muted);
  font-size: 12px;
}

.group-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.group-count {
  flex: 0 0 auto;
  font-size: 12px;
}

.group-more {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  color: var(--kal-muted);
}

.group-more:hover {
  background: rgba(0, 0, 0, 0.06);
  color: var(--kal-text);
}
</style>
