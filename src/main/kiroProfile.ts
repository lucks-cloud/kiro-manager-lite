// 让 Kiro IDE 在切号后立刻刷新状态栏的用量
//
// kiroAgent 监视着它自己 globalStorage 下的 profile.json（VS Code FileSystemWatcher，300ms 防抖），
// 文件一变就重新拉可用模型与用量（kiro.usageLimits.getUsageLimits）。
// 切号写完 token 文件后重写这个文件，IDE 右下角的积分就不用等它自己的轮询。
//
// 时序：IDE 对 token 文件用的是 fs.watchFile 轮询（约 5 秒一次），内存里的 token 缓存要等轮询到才会换；
// 轮询到之前碰 profile.json，IDE 拿旧账号的 token 去查，刷出来的还是旧账号。
// 状态栏的内容没法从外部读到，不知道哪一次才拿到新 token，所以在前 10 秒内按固定节奏碰几次：
// 早的几次让轮询恰好先到的情况立刻生效，晚的几次兜底。多拉几次用量的代价很小。
import { existsSync, readFileSync } from 'fs'
import * as path from 'path'
import { kiroUserDataDir } from './kiroSettings'
import { writeFileAtomic } from './utils'
import { log } from './logger'

/** 切号后碰 profile.json 的时刻（毫秒）；fs.watchFile 默认 5007ms 一轮，7 秒与 10 秒两次保证轮询到之后至少有一次 */
const TOUCH_DELAYS_MS = [1000, 3000, 5000, 7000, 10000]

interface KiroProfile {
  arn: string
  name: string
}

function profilePath(): string {
  // 扩展 id 是 kiro.kiroAgent，globalStorage 目录名按小写
  return path.join(kiroUserDataDir(), 'User', 'globalStorage', 'kiro.kiroagent', 'profile.json')
}

function readProfile(file: string): KiroProfile | null {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf-8')) as Partial<KiroProfile>
    return typeof raw?.arn === 'string' && typeof raw.name === 'string' && raw.arn && raw.name
      ? { arn: raw.arn, name: raw.name }
      : null
  } catch {
    return null
  }
}

let pending: NodeJS.Timeout[] = []

/**
 * 切号后安排几次 IDE 用量刷新：按 TOUCH_DELAYS_MS 逐次重写 profile.json。
 *
 * 文件内容写成本次切号实测通过的 profileArn（IDE 的 ProfileArnGuard 也读它决定请求带哪个 ARN），
 * 没有实测值时沿用文件里原来的；文件不存在且没有可写的 ARN 时不创建，避免给 IDE 一个错的 profile。
 * 连续切号时取消上一次还没发出的，只按最后一次的来。
 */
export function scheduleIdeUsageRefresh(profileArn: string | undefined, provider: string): void {
  for (const timer of pending) clearTimeout(timer)
  pending = TOUCH_DELAYS_MS.map((delay) => {
    const timer = setTimeout(() => {
      pending = pending.filter((t) => t !== timer)
      void touchProfile(profileArn, provider)
    }, delay)
    timer.unref?.()
    return timer
  })
}

async function touchProfile(profileArn: string | undefined, provider: string): Promise<void> {
  const file = profilePath()
  const existing = existsSync(file) ? readProfile(file) : null
  const arn = profileArn || existing?.arn
  if (!arn) return
  const profile: KiroProfile = { arn, name: existing?.name && !profileArn ? existing.name : provider }
  try {
    await writeFileAtomic(file, JSON.stringify(profile, null, 2) + '\n')
    log('debug', `[KiroProfile] 已重写 profile.json 触发 IDE 刷新用量（${profile.name}）`)
  } catch (error) {
    log('warn', `[KiroProfile] 重写 profile.json 失败：${error instanceof Error ? error.message : String(error)}`)
  }
}
