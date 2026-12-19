// 合并连续写入，显式保存时同步落盘，写入失败后按退避时间重试最新状态。
export function bufferedWrite(write: () => void) {
  let timer: NodeJS.Timeout | undefined
  let retry = 0

  function arm(delay: number): void {
    if (timer) return
    timer = setTimeout(() => {
      try {
        flush()
      } catch {
        console.error('[Store] Could not save activity. Retrying in ' + retry + ' ms')
      }
    }, delay)
    timer.unref?.()
  }

  function flush(changed = false): void {
    if (!timer && !changed) return
    if (timer) clearTimeout(timer)
    timer = undefined
    try {
      write()
    } catch (error) {
      retry = Math.min(30000, retry ? retry * 2 : 1500)
      arm(retry)
      throw error
    }
    retry = 0
  }
  return { flush, schedule: () => arm(1500) }
}
