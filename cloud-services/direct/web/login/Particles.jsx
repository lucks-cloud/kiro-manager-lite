import { useEffect, useRef } from 'react'

const motion = matchMedia('(prefers-reduced-motion: reduce)')
const tau = Math.PI * 2
const clamp = n => Math.min(1, Math.max(0, n))
const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n))
const palette = [
  '#346eff', '#365fff', '#5c54ef', '#9253cc', '#da466e', '#ff5f37', '#ffa016', '#ff7240',
  '#e54568', '#a048a9', '#7655de', '#565de6', '#7554d2', '#b54aa2', '#ee4765', '#ff7a23',
  '#f04b61', '#ad4fae', '#675be4', '#465eff', '#3267ff', '#377aff', '#316bff', '#2855ea'
]

// Distribute particles over the area of the disc, with a small jitter to break up regular rows.
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
function field(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) return
  const form = document.getElementById('signin')
  const particles = Array.from({ length: 900 }, (_, i) => ({
    angle: i * goldenAngle, phase: Math.random() * tau,
    size: .35 + Math.random() * .65,
    color: palette[Math.floor((i * goldenAngle % tau) / tau * palette.length)]
  }))
  let w, h, count, radius, spacing, scale, innerX, innerY, elapsed = 0, last = 0, frame
  let dx = 0, dy = 0, targetX = 0, targetY = 0
  function resize() {
    const ratio = Math.min(devicePixelRatio, 2)
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      dx = dy = 0
      reset()
    }
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.lineCap = 'round'
    radius = Math.min(Math.hypot(w, h) * .53, Math.min(w, h) * 1.06)
    spacing = Math.max(46, Math.min(86, radius * .076))
    scale = Math.min(1.18, .64 + spacing / 180)
    count = Math.min(particles.length, Math.round(Math.PI * (radius / spacing) ** 2))
    innerX = Math.min(214, form.clientWidth * .48)
    innerY = form.clientHeight / 2 - 62
    draw()
  }
  function draw() {
    ctx.clearRect(0, 0, w, h)
    for (let i = 0; i < count; i++) {
      const p = particles[i]
      const depth = Math.sqrt((i / count + elapsed * .033) % 1)
      const wave = p.phase + elapsed * .32
      const r = radius * depth + spacing * .24 * Math.sin(wave)
      const a = p.angle + elapsed * .035 + depth * .5 + .12 * Math.sin(2 * p.angle + elapsed * .17)
      // The inner and outer layers follow at different distances, bending the rays as the pointer moves.
      const follow = 1 - .27 * depth
      const x = r * Math.cos(a) + dx * follow + spacing * .2 * Math.cos(wave)
      const y = r * Math.sin(a) + dy * follow
      if (Math.abs(x) > w / 2 + 10 || Math.abs(y) > h / 2 + 10) continue
      const space = Math.hypot(Math.max(0, Math.abs(x) - innerX), Math.max(0, Math.abs(y) - innerY))
      const clearance = smooth(space / (w < 600 ? 45 : 96))
      if (!clearance || (y > h / 2 - 74 && Math.abs(x) < 126)) continue
      const fade = smooth(depth * 3) * smooth((1 - depth) * 3.4)
      const size = p.size * fade * scale
      const direction = Math.atan2(y - dy, x - dx) + .24 * Math.sin(a * 2 + elapsed * .22)
      const len = size * 4.9
      ctx.strokeStyle = p.color
      ctx.globalAlpha = clearance * (.68 + .32 * p.size) * Math.min(1, fade * 3)
      ctx.lineWidth = Math.max(.55, size * 2.7)
      ctx.beginPath()
      ctx.moveTo(w / 2 + x, h / 2 + y)
      ctx.lineTo(w / 2 + x + Math.cos(direction) * len, h / 2 + y + Math.sin(direction) * len)
      ctx.stroke()
    }
  }
  function tick(now) {
    const dt = Math.min(64, now - last)
    const moving = Math.abs(targetX - dx) + Math.abs(targetY - dy) > .5
    if (dt >= (moving ? 14 : 30)) {
      elapsed += dt / 1000
      last = now
      const ease = 1 - Math.exp(-dt / 165)
      dx += (targetX - dx) * ease
      dy += (targetY - dy) * ease
      draw()
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    last = performance.now()
    if (!motion.matches && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function move(e) {
    if (e.pointerType === 'touch' || motion.matches) return
    targetX = e.clientX - w / 2
    targetY = e.clientY - h / 2
  }
  function reset() {
    targetX = targetY = 0
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(form)
  window.addEventListener('pointermove', move, { passive: true })
  document.documentElement.addEventListener('pointerleave', reset)
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  sync()
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    window.removeEventListener('pointermove', move)
    document.documentElement.removeEventListener('pointerleave', reset)
    window.removeEventListener('blur', reset)
    document.removeEventListener('visibilitychange', sync)
    motion.removeEventListener('change', sync)
  }
}

export default function Particles() {
  const canvas = useRef(null)
  useEffect(() => field(canvas.current), [])
  return <canvas ref={canvas} aria-hidden="true" />
}
