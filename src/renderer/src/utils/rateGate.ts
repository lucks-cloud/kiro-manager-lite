/**
 * 批量刷新的频率限制：每放行 every 个任务，等手上的请求全部返回后暂停 waitMs 再继续。
 *
 * 与并发池配合使用：每个任务开始前 enter()，结束后 leave()。
 * 到达边界时先等在途请求清空再开始计时，这样暂停期间确实没有请求发出，
 * 也不会因为并发而让一段里多刷几个。every < 1 或 waitMs <= 0 时不限制。
 */
export interface RateGate {
  /** 任务开始前调用；返回 false 表示等待中被中断，调用方应放弃该任务 */
  enter(): Promise<boolean>
  /** 任务结束后调用（无论成败） */
  leave(): void
}

export interface RateGateOptions {
  every: number
  waitMs: number
  /** 返回 true 时尽快退出等待 */
  shouldAbort?: () => boolean
  /** 暂停开始时传入恢复时间，结束时传入 null，供界面展示倒计时 */
  onPause?: (until: number | null) => void
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

export function createRateGate(options: RateGateOptions): RateGate {
  const every = Math.floor(options.every)
  const waitMs = Math.max(0, options.waitMs)
  const enabled = every >= 1 && waitMs > 0
  const aborted = (): boolean => options.shouldAbort?.() ?? false

  let started = 0
  let inFlight = 0
  let nextPauseAt = every
  let pausing: Promise<void> | null = null

  async function pause(): Promise<void> {
    while (inFlight > 0 && !aborted()) await sleep(200)
    if (aborted()) return
    const until = Date.now() + waitMs
    options.onPause?.(until)
    try {
      // 切成小段睡，便于中途响应中断
      while (!aborted()) {
        const left = until - Date.now()
        if (left <= 0) break
        await sleep(Math.min(1000, left))
      }
    } finally {
      options.onPause?.(null)
    }
  }

  async function enter(): Promise<boolean> {
    if (enabled) {
      // JS 单线程：判断与登记之间没有 await，多个通道同时到达边界时只会触发一次暂停
      for (;;) {
        if (aborted()) return false
        if (pausing) {
          await pausing
          continue
        }
        if (started < nextPauseAt) break
        nextPauseAt += every
        pausing = pause().finally(() => {
          pausing = null
        })
      }
    }
    if (aborted()) return false
    started++
    inFlight++
    return true
  }

  function leave(): void {
    inFlight = Math.max(0, inFlight - 1)
  }

  return { enter, leave }
}
