import { useLayoutEffect, useState, type ComponentType, type PointerEvent } from 'react'

/** 弹窗和局部面板在模块就绪后直接挂载，避免 Suspense 的回退等待延迟入场动画。 */
export function lazyComponent<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  type Ready = { View: ComponentType<P> }
  type Result = Ready | { error: unknown }
  type Listener = (result: Result) => void
  let ready: Ready | undefined
  let pending: Set<Listener> | undefined

  async function request(notify?: Listener): Promise<void> {
    if (ready) {
      notify?.(ready)
      return
    }
    if (pending) {
      if (notify) pending.add(notify)
      return
    }

    const listeners = new Set(notify ? [notify] : [])
    pending = listeners
    let result: Result
    try {
      const { default: View } = await load()
      ready = { View }
      result = ready
    } catch (error) {
      result = { error }
    }
    pending = undefined
    listeners.forEach((publish) => publish(result))
  }

  function Deferred(props: P) {
    const [result, setResult] = useState<Result | undefined>(() => ready)
    useLayoutEffect(() => {
      if (result) return
      void request(setResult)
      return () => { pending?.delete(setResult) }
    }, [result])

    if (!result) return null
    if ('error' in result) throw result.error
    return <result.View {...props} />
  }

  // 主键按下时只预读组件代码，实际点击后才挂载和读取数据。
  function preloadOnPress(event: PointerEvent): void {
    if (event.button === 0 && !ready && !pending) void request()
  }
  return Object.assign(Deferred, { preloadOnPress })
}
