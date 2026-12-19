/**
 * 手写 SVG 曲线的公共框架：积分变化（UsageHistoryModal）与网关调用历史（GatewayHistoryModal）共用。
 *
 * 这里管：量容器宽度、悬停命中最近的点、浮层定位，以及 x 轴时间刻度、y 轴等分刻度的生成。
 * 曲线怎么取值、怎么上色、刻度标签怎么格式化由各弹窗自己决定；平滑路径见 utils/chart。
 */
import { useCallback, useMemo, type MouseEvent } from 'react'
import { useCell } from '@/state/hooks'

/** 图表固定高度；宽度跟着容器走 */
export const CHART_HEIGHT = 220

/** 绘图区四周留给坐标轴标签的边距 */
interface ChartPad {
  top: number
  right: number
  bottom: number
  left: number
}

// 将 chartBox 作为容器的 ref，卸载时断开尺寸监听。
export function useChartFrame(initialWidth = 760) {
  const chartWidth = useCell(initialWidth)
  const chartBox = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return
      const observer = new ResizeObserver(([entry]) => {
        if (entry?.contentRect.width) chartWidth.value = entry.contentRect.width
      })
      observer.observe(el)
      return () => observer.disconnect()
    },
    [chartWidth]
  )

  return { chartBox, chartWidth }
}

/** 使用这一轮绘制的坐标，切换数据或调整宽度后同步更新命中点和提示框。 */
export function useChartHover<P extends { x: number; y: number }>(points: readonly P[], width: number) {
  const hoverIndex = useCell<number | null>(null)
  const hoverPoint = hoverIndex.value === null ? null : (points[hoverIndex.value] ?? null)

  // 每轮绘制只检查一次顺序。有重复或乱序采样时保留首个最近点的选择规则。
  const ordered = useMemo(() => {
    let previous = -Infinity
    for (const point of points) {
      if (point.x <= previous) return false
      previous = point.x
    }
    return true
  }, [points])

  function onMove(event: MouseEvent<SVGSVGElement>): void {
    if (!points.length) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    const x = ((event.clientX - rect.left) / rect.width) * width
    let best = 0
    if (ordered) {
      let end = points.length - 1
      while (best < end) {
        const mid = Math.floor((best + end) / 2)
        // mid 和 mid + 1 均位于闭区间 [best, end]，距离相同时选左侧。
        if (x - points[mid]!.x <= points[mid + 1]!.x - x) end = mid
        else best = mid + 1
      }
    } else {
      let distance = Infinity
      points.forEach((point, index) => {
        const d = Math.abs(point.x - x)
        if (d < distance) {
          distance = d
          best = index
        }
      })
    }
    hoverIndex.value = best
  }

  const tooltipStyle = hoverPoint
    ? {
        left: hoverPoint.x,
        top: Math.max(0, hoverPoint.y - 12),
        transform: hoverPoint.x > width * 0.6 ? 'translate(calc(-100% - 10px), -100%)' : 'translate(10px, -100%)'
      }
    : undefined
  return { hoverIndex, hoverPoint, onMove, tooltipStyle }
}

/** y 轴 5 条等分刻度，从底到顶；top 是纵轴上界，标签由调用方格式化 */
export function valueTicks(
  top: number,
  pad: ChartPad,
  innerH: number,
  format: (value: number) => string
): { y: number; label: string }[] {
  return Array.from({ length: 5 }, (_, i) => {
    const ratio = i / 4
    return { y: pad.top + innerH - ratio * innerH, label: format(top * ratio) }
  })
}

/** x 轴时间刻度：最多 5 个，在 [minTime, minTime + span] 上等分；count 为数据点个数 */
export function timeTicks(
  minTime: number,
  span: number,
  count: number,
  pad: ChartPad,
  innerW: number
): { x: number; anchor: 'start' | 'middle' | 'end'; label: string }[] {
  const tickCount = Math.min(5, count)
  return Array.from({ length: tickCount }, (_, i) => {
    // 只有一个刻度时放在正中间；首尾标签朝绘图区内侧展开，避免完整时间被 SVG 边缘裁切。
    const ratio = tickCount === 1 ? 0.5 : i / (tickCount - 1)
    const at = minTime + span * ratio
    return {
      x: pad.left + ratio * innerW,
      anchor: tickCount === 1 ? 'middle' : i === 0 ? 'start' : i === tickCount - 1 ? 'end' : 'middle',
      label: new Date(at).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    }
  })
}
