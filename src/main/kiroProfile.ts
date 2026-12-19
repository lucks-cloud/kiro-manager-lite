// 切换账号后按间隔触发 profile.json 更新，让 IDE 在轮询到新凭证后刷新状态栏用量。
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

/** 优先使用实测 ARN，其次读取文件中的值。没有可用 ARN 时跳过创建。 */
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
