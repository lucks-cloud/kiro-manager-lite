// Background jobs stay enabled when the window is in the tray. With background
// throttling disabled, document.hidden alone can miss a native hide or minimize.
let hostVisible = true
const listeners = new Set<() => void>()

export function uiVisible(): boolean {
  return hostVisible && !document.hidden
}

let previous = uiVisible()
function update(): void {
  const next = uiVisible()
  if (previous === next) return
  previous = next
  for (const run of listeners) run()
}

export function setHostVisible(visible: boolean): void {
  hostVisible = visible
  update()
}

function onVisibilityChange(run: () => void): () => void {
  if (!listeners.size) {
    previous = uiVisible()
    document.addEventListener('visibilitychange', update)
  }
  listeners.add(run)
  return () => {
    listeners.delete(run)
    if (!listeners.size) document.removeEventListener('visibilitychange', update)
  }
}

export function visibleInterval(run: () => void, ms: number): () => void {
  let timer: ReturnType<typeof setInterval> | undefined
  function sync(): void {
    clearInterval(timer)
    if (uiVisible()) {
      timer = setInterval(run, ms)
      run()
    }
  }
  const off = onVisibilityChange(sync)
  sync()
  return () => {
    off()
    clearInterval(timer)
  }
}

// Only use this for feeds backed by a full snapshot. Register the listener
// before reading again, including when the window was hidden at mount.
export function visibleSubscription(
  attach: () => () => void,
  resume: () => void
): () => void {
  let detach = uiVisible() ? attach() : undefined
  const off = onVisibilityChange(() => {
    if (uiVisible()) {
      detach = attach()
      resume()
    } else {
      detach?.()
      detach = undefined
    }
  })
  return () => {
    off()
    detach?.()
    detach = undefined
  }
}
