type Point = { x: number; y: number }

function coordinate({ x, y }: Point): string {
  return `${x.toFixed(2)},${y.toFixed(2)}`
}

/** 单调三次插值只需相邻两段的斜率。重复或乱序的时间点按输入顺序连成折线。 */
function smoothLinePath(points: readonly Point[], first: Point): string {
  const straight = () => points.map((point, index) => (index ? 'L' : 'M') + coordinate(point)).join(' ')
  let path = 'M' + coordinate(first)
  let current = first
  let tangent = 0
  let slope = 0
  for (let i = 1; i < points.length; i++) {
    const next = points[i]
    if (!next) continue
    const width = next.x - current.x
    if (width <= 0) return straight()
    if (i === 1) tangent = slope = (next.y - current.y) / width
    const following = points[i + 1]
    let endTangent = slope
    if (following) {
      const nextWidth = following.x - next.x
      if (nextWidth <= 0) return straight()
      const nextSlope = (following.y - next.y) / nextWidth
      // 相邻斜率反向时切线归零，避免曲线越过局部极值。
      if (!slope || !nextSlope || Math.sign(slope) !== Math.sign(nextSlope)) {
        endTangent = 0
      } else {
        const a = 2 * nextWidth + width
        const b = nextWidth + 2 * width
        endTangent = (a + b) / (a / slope + b / nextSlope)
      }
      slope = nextSlope
    }
    const third = width / 3
    path += ` C${(current.x + third).toFixed(2)},${(current.y + tangent * third).toFixed(2)} ` +
      `${(next.x - third).toFixed(2)},${(next.y - endTangent * third).toFixed(2)} ${coordinate(next)}`
    tangent = endTangent
    current = next
  }
  return path
}

export function chartPaths(points: readonly Point[], baseY: number) {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return { line: '', area: '' }
  const line = smoothLinePath(points, first)
  const area = `${line} L${last.x.toFixed(2)},${baseY} L${first.x.toFixed(2)},${baseY} Z`
  return { line, area }
}
