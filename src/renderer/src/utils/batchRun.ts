/**
 * 账号批量任务（批量获取模型、批量生成 API Key、批量生成订阅链接）共用的执行框架：
 *  - 按列表顺序取行，同时最多执行 concurrency 行，跳过已成功的行，重试时只跑失败和没跑到的
 *  - 一行失败只记在它自己身上，不影响后续
 *  - 刚开始执行的行滚进视野，并多露出两行后续项
 *  - 中止后不再取新行，要等手上进行中的请求回来才停下，期间提示「正在中止」；关弹窗时静默停下
 * 并发数由弹窗底部的输入框设置（默认 3）。并发过高时上游容易判为异常活动或限流。
 */
import { computed, nextTick, ref, type Ref } from 'vue'
import { message } from 'ant-design-vue'
import { errorMessage } from '@shared/errors'
import { t } from '@/i18n'
import { runPool } from '@/utils/format'

type BatchRowState = 'pending' | 'running' | 'ok' | 'fail'

export interface BatchRow {
  state: BatchRowState
  error?: string
}

export function useBatchRun<R extends BatchRow>(options: {
  rows: Ref<R[]>
  /** 行列表容器，行元素带 data-row-index */
  listRef: Ref<HTMLElement | null>
  /** 中止提示的 message key，各弹窗各用一个 */
  messageKey: string
  /** 执行一行：成功时把 state 设为 ok，失败设为 fail 并写 error；抛错按失败处理 */
  runOne: (row: R) => Promise<void>
  /** 同时执行的行数，在点「开始」时读取 */
  concurrency: () => number
}) {
  const { rows, listRef, messageKey, runOne, concurrency } = options
  const running = ref(false)
  const aborted = ref(false)
  /** 因关闭弹窗而停下，不再弹提示 */
  let silent = false

  const stat = computed(() => {
    let ok = 0
    let fail = 0
    let pending = 0
    for (const row of rows.value) {
      if (row.state === 'ok') ok++
      else if (row.state === 'fail') fail++
      else if (row.state === 'pending') pending++
    }
    return { total: rows.value.length, ok, fail, pending }
  })
  const started = computed(() => stat.value.ok + stat.value.fail > 0)

  function revealRow(index: number): void {
    const target = listRef.value?.querySelector<HTMLElement>(
      `[data-row-index="${Math.min(index + 2, rows.value.length - 1)}"]`
    )
    // block: 'nearest' 只滚动列表容器自身，不会带动整个弹窗
    target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  async function start(): Promise<void> {
    if (running.value) return
    running.value = true
    aborted.value = false
    silent = false
    const todo: number[] = []
    rows.value.forEach((row, index) => {
      if (row.state !== 'ok') todo.push(index)
    })
    // 错峰起跑，避免同一帧打出全部并发请求
    await runPool(
      todo,
      concurrency(),
      async (index) => {
        if (aborted.value) return
        const row = rows.value[index]
        row.state = 'running'
        row.error = undefined
        await nextTick()
        revealRow(index)
        try {
          await runOne(row)
        } catch (cause) {
          row.state = 'fail'
          row.error = errorMessage(cause)
        }
      },
      { staggerMs: 300 }
    )
    running.value = false
    if (aborted.value && !silent) message.success({ content: t('app.batchAborted'), key: messageKey, duration: 2 })
  }

  function abort(): void {
    if (aborted.value || !running.value) return
    aborted.value = true
    message.loading({ content: t('app.batchAborting'), key: messageKey, duration: 0 })
  }

  /** 关弹窗时调用：还在跑就静默停下 */
  function stopSilently(): void {
    if (!running.value) return
    silent = true
    aborted.value = true
    message.destroy(messageKey)
  }

  return { running, aborted, stat, started, start, abort, stopSilently }
}
