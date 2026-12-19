import { useEffect } from 'react'

/**
 * 每次只执行一个读取任务。返回毫秒数时继续轮询，结束或卸载时释放定时器和请求。
 * @param {(signal: AbortSignal, initial: boolean) => Promise<number | void>} read
 * @param {import('react').DependencyList} dependencies
 */
export function useReadTask(read, dependencies) {
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let timer
    async function tick(initial = false) {
      if (signal.aborted) return
      const delay = await read(signal, initial)
      if (delay !== undefined && !signal.aborted) timer = setTimeout(tick, delay)
    }
    // 等待当前提交完成，跳过 StrictMode 挂载检查中已清理的读取。
    queueMicrotask(() => tick(true))
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, dependencies)
}
