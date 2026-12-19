import { useLayoutEffect, useRef, useState } from 'react'

/**
 * 整页卡片共享同一组事件。回调引用保持不变，执行时使用最近一次提交的处理器，
 * 避免工具栏或选择状态的更新让所有可见卡片重新渲染。
 */
export function useCardActions<T extends Record<string, (...args: never[]) => unknown>>(handlers: T): T {
  const current = useRef(handlers)
  useLayoutEffect(() => {
    current.current = handlers
  })
  const [actions] = useState(
    () =>
      Object.fromEntries(
        Object.keys(handlers).map((key) => [key, (...args: never[]) => current.current[key]?.(...args)])
      ) as T
  )
  return actions
}
