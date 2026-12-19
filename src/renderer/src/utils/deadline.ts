import { reaction } from 'mobx'
import type { Cell } from '@/state/cell'

type Deadline = Cell<number | null>
type Task = { deadlines: Deadline[]; run: () => void }

// 三个自动任务共用最近一次到期时间。轮次是否跳过、补跑仍由各自的 store 判定。
const tasks = new Set<Task>()
let timer: ReturnType<typeof setTimeout> | undefined
let scheduled: number | null = null

function next(task: Task): number {
  let value = Infinity
  for (const deadline of task.deadlines) {
    const at = deadline.value
    if (at !== null && Number.isFinite(at)) value = Math.min(value, at)
  }
  return value
}

function deadlineDelay(at: number, now: number): number {
  // 长眠唤醒后只按绝对时间补一次。任务正在忙、到期时间没动时最多每秒重试。
  return Math.min(30_000, Math.max(1_000, at - now))
}

function schedule(): void {
  let at = Infinity
  for (const task of tasks) at = Math.min(at, next(task))
  const due = Number.isFinite(at) ? at : null
  if (due === scheduled) return
  scheduled = due
  clearTimeout(timer)
  if (due !== null) timer = setTimeout(wake, deadlineDelay(due, Date.now()))
}

function wake(): void {
  scheduled = null
  clearTimeout(timer)
  try {
    const now = Date.now()
    for (const task of tasks) if (next(task) <= now) task.run()
  } finally {
    schedule()
  }
}

export function deadlineTimer(deadlines: Deadline[], run: () => void) {
  const task = { deadlines, run }
  let unwatch: (() => void) | undefined
  function start(): void {
    if (unwatch) return
    tasks.add(task)
    if (tasks.size === 1) window.addEventListener('focus', wake)
    unwatch = reaction(() => deadlines.map(deadline => deadline.value), schedule)
    schedule()
  }
  function stop(): void {
    unwatch?.()
    unwatch = undefined
    tasks.delete(task)
    if (!tasks.size) window.removeEventListener('focus', wake)
    schedule()
  }
  return { start, stop }
}
