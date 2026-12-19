import { Button, Input, InputNumber, Select, Checkbox, Tooltip } from 'antd'
import { useRef, useImperativeHandle, useLayoutEffect, useEffectEvent, type Ref } from 'react'
import { useDerived, useCell } from '@/state/hooks'
import { useReorderCommit } from '@/hooks/useReorderCommit'
import { observer } from 'mobx-react-lite'
import { afterRender } from '@/utils/afterRender'
import { t } from '@/i18n'
import clsx from 'clsx'
import './RelayModelTable.css'
import {
  CheckSquareOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  HolderOutlined,
  PlusOutlined
} from '@ant-design/icons'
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
interface RowGeom {
  key: string
  top: number
  height: number
}

/** 按下时各行的位置（相对列表），拖动期间 DOM 不动，全按它算 */

type Props = {
  fetching: boolean

  /** 这次打开表单后取到过模型：按钮变成「选择模型」，直接打开选择器（里面可以重新获取） */
  fetched: boolean

  /** 上一次获取的结果，显示在标题行下面 */
  fetchNote: {
    type: 'success' | 'warning' | 'error'
    text: string
  } | null

  /** 校验没过的那一行（实际请求模型标红）与原因 */
  error: {
    key: string
    text: string
  } | null

  onFetch: () => void
  onPick: () => void
  rows: ModelRow[]
  onRowsChange: (value: ModelRow[]) => void
  ref?: Ref<{ reveal(key: string): void }>
}

/** 松手后被拖的行滑到落点的时长，与样式里 .model-row 的 transition 一致 */
const SETTLE_MS = 160

/** 指针离滚动区上下边缘多近开始自动滚动，以及每帧最多滚多少 */
const EDGE_PX = 48

const MAX_SCROLL_STEP = 18

export default observer(function RelayModelTable(props: Props) {
  /** 填了内容的行数：刚点「手动添加」还没填的空行不算 */
  const filledCount = useDerived(() => props.rows.filter((row) => !isBlankRow(row)).length, [props.rows])
  const effortOptions = RELAY_EFFORT_LEVELS.map((value) => ({
    value,
    label: value
  }))

  /** 思考等级下拉框里显示的简写：所有选中项都收进这一个占位里，写成「low → max」 */
  function effortsLabel(
    omitted: {
      value?: unknown
    }[]
  ): string {
    return formatEffortLevels(cleanEffortLevels(omitted.map((o) => o.value)))
  }

  // 编辑

  /** 每次改动都换一份新数组，父组件收到新的列表时清掉校验提示 */
  function patch(key: string, changes: Partial<ModelRow>): void {
    props.onRowsChange(
      props.rows.map((row) =>
        row.key === key
          ? {
              ...row,
              ...changes
            }
          : row
      )
    )
  }

  /** 显示名还和旧 id 一样（没单独起过名）就跟着 id 变，免得改了模型、菜单里还是旧名字 */
  function setId(row: ModelRow, id: string): void {
    patch(
      row.key,
      row.name === row.id
        ? {
            id,
            name: id
          }
        : {
            id
          }
    )
  }
  function setContextWindow(key: string, value: unknown): void {
    patch(key, {
      contextWindow: typeof value === 'number' && value > 0 ? value : null
    })
  }
  function setMaxOutput(key: string, value: unknown): void {
    patch(key, {
      maxOutputTokens: typeof value === 'number' && value > 0 ? value : null
    })
  }

  /** 图片：没填（null）时显示为勾选，点一下就成了明确的「不收图片」 */
  function setImages(key: string, checked: boolean): void {
    patch(key, {
      images: checked
    })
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
    patch(key, {
      efforts: cleanEffortLevels(value)
    })
  }
  function remove(key: string): void {
    props.onRowsChange(props.rows.filter((row) => row.key !== key))
  }
  const listRef = useRef<HTMLDivElement | null>(null)
  function rowEl(key: string): HTMLElement | null {
    return listRef.current?.querySelector<HTMLElement>(`.model-row[data-key="${key}"]`) ?? null
  }

  /** 加一行空的并把光标放进它的「实际请求模型」：这一格是必填的 */
  async function addRow(): Promise<void> {
    const row = newRow()
    props.onRowsChange([...props.rows, row])
    await afterRender()
    const el = rowEl(row.key)
    el?.scrollIntoView({
      block: 'nearest'
    })
    el?.querySelector<HTMLInputElement>('.row-id input, input.row-id')?.focus()
  }

  /** 把某一行滚到看得见的地方（校验没过时用） */
  function reveal(key: string): void {
    rowEl(key)?.scrollIntoView({
      block: 'nearest',
      behavior: 'smooth'
    })
  }
  useImperativeHandle(props.ref, () => ({
    reveal
  }))

  // 拖动排序

  const dragKey = useCell('')
  const dragDy = useCell(0)
  const dropIndex = useCell(-1)
  const settling = useCell(false)
  const noAnim = useReorderCommit()

  const geoms = useRef<RowGeom[]>([])
  const from = useRef(-1)
  /** 一行让位时挪动的距离：行高 + 行间距 */
  const step = useRef(0)
  /** 按下点到被拖行顶边的距离，拖动时保持不变 */
  const grab = useRef(0)
  const pointerY = useRef(0)
  const frame = useRef(0)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const session = useRef<AbortController | null>(null)
  const scroller = useRef<HTMLElement | null>(null)
  function listTop(): number {
    return listRef.current?.getBoundingClientRect().top ?? 0
  }

  /** 往上找第一个真的能滚动的祖先（弹窗里的滚动区） */
  function findScroller(el: HTMLElement | null): HTMLElement | null {
    for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
      const { overflowY } = getComputedStyle(node)
      if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
    }
    return null
  }
  function startDrag(key: string, e: React.MouseEvent): void {
    if (e.button !== 0 || props.rows.length < 2 || settling.value || session.current) return
    // 不让按下的动作去选中文字
    e.preventDefault()
    const els = listRef.current ? [...listRef.current.querySelectorAll<HTMLElement>('.model-row')] : []
    geoms.current = els.map((el) => ({
      key: el.dataset.key ?? '',
      top: el.offsetTop,
      height: el.offsetHeight
    }))
    from.current = geoms.current.findIndex((g) => g.key === key)
    const dragged = geoms.current[from.current]
    if (!dragged) return
    const [first, second] = geoms.current
    const gap = first && second ? second.top - first.top - first.height : 0
    step.current = dragged.height + gap
    pointerY.current = e.clientY
    grab.current = pointerY.current - listTop() - dragged.top
    scroller.current = findScroller(listRef.current)
    dragKey.value = key
    dropIndex.value = from.current
    dragDy.value = 0
    session.current = new AbortController()
    const { signal } = session.current
    document.addEventListener('mousemove', onMove, { signal })
    document.addEventListener('mouseup', finishDrag, { signal })
    window.addEventListener('blur', cancelDrag, { signal })
    frame.current = requestAnimationFrame(tick)
  }
  function onMove(e: MouseEvent): void {
    pointerY.current = e.clientY
  }

  /** 按指针位置算被拖行的位移与落点；列表滚动时同样要重算，所以每帧都算一次 */
  function update(): void {
    const dragged = geoms.current[from.current]
    const last = geoms.current.at(-1)
    if (!dragged || !last) return
    const top = Math.min(
      Math.max(pointerY.current - listTop() - grab.current, 0),
      last.top + last.height - dragged.height
    )
    dragDy.value = top - dragged.top
    const center = top + dragged.height / 2
    let index = 0
    for (const row of geoms.current) {
      if (row.top + row.height / 2 >= center) break
      if (row !== dragged) index++
    }
    dropIndex.value = index
  }
  function tick(): void {
    if (scroller.current) {
      const rect = scroller.current.getBoundingClientRect()
      let delta = 0
      if (pointerY.current < rect.top + EDGE_PX) delta = -(rect.top + EDGE_PX - pointerY.current) / 3
      else if (pointerY.current > rect.bottom - EDGE_PX) delta = (pointerY.current - rect.bottom + EDGE_PX) / 3
      if (delta) scroller.current.scrollTop += Math.max(-MAX_SCROLL_STEP, Math.min(MAX_SCROLL_STEP, delta))
    }
    update()
    frame.current = requestAnimationFrame(tick)
  }
  function detach(): void {
    cancelAnimationFrame(frame.current)
    session.current?.abort()
    session.current = null
  }
  function resetDrag(): void {
    if (settleTimer.current) clearTimeout(settleTimer.current)
    settleTimer.current = undefined
    settling.value = false
    dragKey.value = ''
    dragDy.value = 0
    dropIndex.value = -1
    geoms.current = []
    from.current = -1
    scroller.current = null
  }

  /** 窗口失去焦点（切到别的程序）时松手事件收不到，直接放弃这次拖动，各行滑回原位 */
  function cancelDrag(): void {
    detach()
    resetDrag()
  }
  function finishDrag(): void {
    detach()
    const to = dropIndex.value
    if (from.current < 0 || to < 0 || to === from.current) return resetDrag()
    // 被拖的行先滑到落点（往下拖时对齐落点那行的底边），再换 DOM 顺序
    const dragged = geoms.current[from.current]
    const slot = geoms.current[to]
    if (!dragged || !slot) return resetDrag()
    const target = to > from.current ? slot.top + slot.height - dragged.height : slot.top
    settling.value = true
    dragDy.value = target - dragged.top
    const fromIndex = from.current
    settleTimer.current = setTimeout(() => {
      noAnim.value = true
      resetDrag()
      move(fromIndex, to)
    }, SETTLE_MS)
  }
  function move(fromIndex: number, to: number): void {
    const next = [...props.rows]
    const [row] = next.splice(fromIndex, 1)
    if (!row) return
    next.splice(to, 0, row)
    props.onRowsChange(next)
  }

  /** 键盘：手柄有焦点时上下方向键挪一行，挪完焦点留在这一行的手柄上，可以连着按 */
  async function moveBy(index: number, delta: number): Promise<void> {
    const to = index + delta
    if (dragKey.value || to < 0 || to >= props.rows.length) return
    const key = props.rows[index]?.key
    if (key === undefined) return
    move(index, to)
    await afterRender()
    rowEl(key)?.querySelector<HTMLElement>('.row-handle')?.focus()
  }
  function rowStyle(key: string, index: number): Record<string, string> | undefined {
    if (!dragKey.value) return undefined
    if (key === dragKey.value) {
      const transform = `translateY(${dragDy.value}px)`
      return settling.value
        ? {
            transform
          }
        : {
            transform,
            transition: 'none'
          }
    }
    const to = dropIndex.value
    let shift = 0
    if (from.current < to && index > from.current && index <= to) shift = -step.current
    else if (from.current > to && index >= to && index < from.current) shift = step.current
    return shift
      ? {
          transform: `translateY(${shift}px)`
        }
      : undefined
  }
  const endSession = useEffectEvent(cancelDrag)
  useLayoutEffect(
    () => () => {
      endSession()
    },
    []
  )
  return (
    <div className="model-section">
      <div className="model-head">
        <span className="model-title">
          {t('relay.fieldModels')}{' '}
          <span className="muted model-count">
            {t('relay.modelCount', {
              count: filledCount.value
            })}
          </span>
        </span>
        <span className="model-actions">
          {props.fetched ? (
            <Button
              loading={props.fetching}
              icon={<CheckSquareOutlined />}
              onClick={() => {
                props.onPick()
              }}
            >
              {t('relay.pickerTitle')}
            </Button>
          ) : (
            <Button
              loading={props.fetching}
              icon={<CloudDownloadOutlined />}
              onClick={() => {
                props.onFetch()
              }}
            >
              {t('relay.fetchModels')}
            </Button>
          )}
          <Button icon={<PlusOutlined />} onClick={() => addRow()}>
            {t('relay.addModel')}
          </Button>
        </span>
      </div>
      <div className="model-hint muted">
        {props.fetchNote ? (
          <span className={clsx('fetch-note', props.fetchNote.type)}>{props.fetchNote.text}</span>
        ) : (
          <span>{t('relay.modelsHint')}</span>
        )}
      </div>
      {!props.rows.length ? (
        <div className="model-empty muted">{t('relay.modelsEmpty')}</div>
      ) : (
        <>
          <div className="model-grid model-columns">
            <span />
            <span>{t('relay.colDisplayName')}</span>
            <span className="required">{t('relay.colModelId')}</span>
            <span>{t('relay.colContextWindow')}</span>
            <span>{t('relay.colMaxOutput')}</span>
            <span>{t('relay.colEfforts')}</span>
            <span className="center">{t('relay.colImages')}</span>
            <span />
          </div>
          <div
            ref={listRef}
            className={clsx('model-list', {
              dragging: !!dragKey.value,
              'no-anim': noAnim.value
            })}
          >
            {props.rows.map((row, index) => (
              <div
                key={row.key}
                data-key={row.key}
                className={clsx('model-grid model-row', {
                  lifted: dragKey.value === row.key
                })}
                style={rowStyle(row.key, index)}
              >
                <button
                  type="button"
                  title={t('relay.dragToSort')}
                  aria-label={t('relay.dragToSort')}
                  disabled={props.rows.length < 2}
                  className="row-handle"
                  onMouseDown={(event) => {
                    startDrag(row.key, event)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowDown') return
                    event.preventDefault()
                    moveBy(index, 1)
                  }}
                >
                  <HolderOutlined />
                </button>
                <Input
                  value={row.name}
                  maxLength={RELAY_MODEL_NAME_MAX}
                  placeholder={row.id || t('relay.displayNamePlaceholder')}
                  aria-label={t('relay.colDisplayName')}
                  onChange={(event) =>
                    ((v: string) =>
                      patch(row.key, {
                        name: v
                      }))(event.target.value)
                  }
                />
                <Input
                  value={row.id}
                  status={props.error?.key === row.key ? 'error' : ''}
                  placeholder={t('relay.modelIdPlaceholder')}
                  aria-label={t('relay.colModelId')}
                  className="row-id"
                  onChange={(event) => ((v: string) => setId(row, v))(event.target.value)}
                />
                <InputNumber
                  value={row.contextWindow}
                  min={1}
                  max={RELAY_CONTEXT_WINDOW_MAX}
                  precision={0}
                  step={1000}
                  controls={false}
                  placeholder={t('relay.contextWindowPlaceholder')}
                  aria-label={t('relay.colContextWindow')}
                  className="row-context"
                  onChange={(v) => setContextWindow(row.key, v)}
                />
                <InputNumber
                  value={row.maxOutputTokens}
                  min={1}
                  max={RELAY_CONTEXT_WINDOW_MAX}
                  precision={0}
                  step={1000}
                  controls={false}
                  placeholder={t('relay.maxOutputPlaceholder')}
                  aria-label={t('relay.colMaxOutput')}
                  className="row-context"
                  onChange={(v) => setMaxOutput(row.key, v)}
                />
                <Select
                  value={row.efforts}
                  mode="multiple"
                  options={effortOptions}
                  maxTagCount={0}
                  maxTagPlaceholder={effortsLabel}
                  showSearch={false}
                  placeholder={t('relay.effortsNotSet')}
                  title={row.efforts.join(', ')}
                  aria-label={t('relay.colEfforts')}
                  className="row-efforts"
                  onChange={(v) => setEfforts(row.key, v)}
                />
                <span className="center">
                  <Checkbox
                    checked={row.images !== false}
                    aria-label={t('relay.colImages')}
                    onChange={(event) => ((v: boolean) => setImages(row.key, v))(event.target.checked)}
                  />
                </span>
                <Tooltip title={t('common.delete')}>
                  <Button
                    type="text"
                    aria-label={t('common.delete')}
                    icon={<DeleteOutlined />}
                    className="row-delete"
                    onClick={() => {
                      remove(row.key)
                    }}
                  />
                </Tooltip>
                {gptWindowTooLarge(row) ? <div className="row-hint">{t('relay.gptWindowHint')}</div> : null}
              </div>
            ))}
          </div>
        </>
      )}
      {props.error ? <div className="model-error">{props.error.text}</div> : null}
    </div>
  )
})
