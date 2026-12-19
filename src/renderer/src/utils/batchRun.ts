/** 在并发上限内按列表顺序启动任务，重试时跳过成功项。 */
import { useLayoutEffect, useRef, useState } from 'react'
import { createBatchRows, type BatchRow, type BatchTable } from './batchRows'
import type { BatchListHandle } from '@/components/common/BatchList'
import { useCell, useDerived } from '@/state/hooks'
import { afterRender } from './afterRender'
import { message } from 'antd'
import { errorMessage } from '@shared/errors'
import { t } from '@/i18n'
import { runPool } from '@/utils/format'

export function useBatchRows<T extends BatchRow>(create: () => T[]): BatchTable<T> {
  return useState(() => createBatchRows(create()))[0]
}

export function useBatchRun<R extends BatchRow>(options: {
  batch: BatchTable<R>
  /** 中止提示的 message key，各弹窗各用一个 */
  messageKey: string
  /** 执行一行：成功时把 state 设为 ok，失败设为 fail 并写 error；抛错按失败处理 */
  runOne: (row: R) => Promise<void>
  /** 同时执行的行数，在点「开始」时读取 */
  concurrency: () => number
}) {
  const { batch, messageKey, runOne, concurrency } = options
  const { stat, setState } = batch
  const listRef = useRef<BatchListHandle>(null)
  const running = useCell(false)
  const aborted = useCell(false)
  /** 弹窗关闭时静默停止。 */
  const silent = useRef(false)

  const started = useDerived(() => stat.ok + stat.fail > 0)

  useLayoutEffect(() => stopSilently, [running, aborted, messageKey])

  async function start(): Promise<void> {
    if (running.value) return
    running.value = true
    aborted.value = false
    silent.current = false
    try {
      await runPool(
        batch.rows,
        concurrency(),
        async (row, index) => {
          if (row.state === 'ok') return
          const previous = row.state
          setState(row, 'running')
          await afterRender()
          if (aborted.value) {
            setState(row, previous)
            return
          }
          listRef.current?.reveal(Math.min(index + 2, batch.rows.length - 1))
          row.error = undefined
          try {
            await runOne(row)
          } catch (cause) {
            row.error = errorMessage(cause)
            setState(row, 'fail')
          }
        },
        { staggerMs: 300, shouldStop: () => aborted.value }
      )
    } finally {
      running.value = false
      if (aborted.value && !silent.current) {
        message.success({ content: t('app.batchAborted'), key: messageKey, duration: 2 })
      }
    }
  }

  function abort(): void {
    if (aborted.value || !running.value) return
    aborted.value = true
    message.loading({ content: t('app.batchAborting'), key: messageKey, duration: 0 })
  }

  /** 关弹窗时调用：还在跑就静默停下 */
  function stopSilently(): void {
    if (!running.value || silent.current) return
    silent.current = true
    aborted.value = true
    message.destroy(messageKey)
  }

  return { listRef, running, aborted, started, start, abort, stopSilently }
}
