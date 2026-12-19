import { useLayoutEffect, useRef } from 'react'

type Gesture = {
  start(id: string, event: MouseEvent): void
  move(event: MouseEvent): void
  finish(): void
  reset(): void
}

/** 分组和导出字段共用长按判定。监听器跟随这一轮手势，回调读取最近一次提交的状态。 */
export function useLongPressDrag(handlers: Gesture) {
  const current = useRef(handlers)
  const session = useRef<AbortController | null>(null)
  const dragged = useRef(false)
  useLayoutEffect(() => {
    current.current = handlers
  })
  useLayoutEffect(
    () => () => {
      session.current?.abort()
      current.current.reset()
    },
    []
  )

  function press(id: string, event: MouseEvent) {
    if (event.button !== 0) return
    session.current?.abort()
    current.current.reset()
    dragged.current = false
    const controller = new AbortController()
    session.current = controller
    const { signal } = controller
    const timer = setTimeout(() => {
      dragged.current = true
      current.current.start(id, event)
    }, 220)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        session.current = null
      },
      { once: true }
    )

    document.addEventListener(
      'mousemove',
      (e) => {
        if (dragged.current) current.current.move(e)
        else if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > 6) controller.abort()
      },
      { signal }
    )
    document.addEventListener(
      'mouseup',
      () => {
        controller.abort()
        if (dragged.current) current.current.finish()
      },
      { signal }
    )
    window.addEventListener(
      'blur',
      () => {
        controller.abort()
        current.current.reset()
      },
      { signal }
    )
  }

  function consumeClick() {
    const suppress = dragged.current
    dragged.current = false
    return suppress
  }
  return { press, consumeClick }
}
