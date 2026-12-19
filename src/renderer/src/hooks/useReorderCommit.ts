import { useLayoutEffect } from 'react'
import { useCell } from '@/state/hooks'

/** 归位时在同一次绘制内提交顺序并清除位移，下一帧恢复过渡。 */
export function useReorderCommit() {
  const noAnim = useCell(false)
  const pending = noAnim.value
  useLayoutEffect(() => {
    if (!pending) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => (noAnim.value = false))
    })
    return () => cancelAnimationFrame(frame)
  }, [pending, noAnim])
  return noAnim
}
