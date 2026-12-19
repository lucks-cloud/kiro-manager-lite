// Keep the edge in the two-pixel gap between segments. The mask is unchanged
// for a given display mode, so scrolling only resizes the solid foreground.
export function usageBarStyle(color: string, segments: number, filled: number) {
  const width = filled <= 0 ? '0px' : filled >= segments ? '100%'
    : `calc((100% + 2px) / ${segments} * ${filled} - 1px)`
  return { '--segments': segments, color, backgroundSize: width + ' 100%' }
}
