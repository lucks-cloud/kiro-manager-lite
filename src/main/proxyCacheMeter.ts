// 上游缺少缓存统计时，按账号和实际模型估算提示缓存的读写量。
// 只保存消息边界的前缀指纹，命中时续期。短提示不参与估算，真实用量优先。
import { createHash } from 'crypto'
import type { NormalizedRequest } from './proxyConvert'

/** 缓存多久没用就过期：Anthropic 提示缓存的默认 TTL */
const TTL_MS = 5 * 60 * 1000
/** 能进缓存的最短提示 */
const MIN_CACHEABLE_TOKENS = 1024
/** 最多记多少段前缀，超过时先丢最久没用的：每段只有一个 40 字节的指纹，几万段也不占地方 */
const MAX_ENTRIES = 20_000

interface CacheEstimate {
  readTokens: number
  writeTokens: number
}

/** 一次请求的前缀指纹：每条消息边界一个 */
interface PromptPrefixes {
  hashes: string[]
}

/**
 * 指纹 → 最后一次用到的时间与那段提示的 token 数（写入它的那次请求上游给的真实输入数）。
 * Map 按插入顺序，删了再插就挪到末尾，最前面的就是最久没用的。
 */
const entries = new Map<string, { at: number; tokens: number }>()

/** 边界指纹累积整段前缀，任意位置的修改都会影响其后的匹配结果。 */
export function promptPrefixes(request: Pick<NormalizedRequest, 'system' | 'tools' | 'messages'>): PromptPrefixes {
  const hashes: string[] = []
  let hash = ''
  const append = (block: string): void => {
    hash = createHash('sha1').update(hash).update('\u0000').update(block).digest('hex')
    hashes.push(hash)
  }
  append(request.system + '\n' + JSON.stringify(request.tools))
  for (const message of request.messages) append(JSON.stringify(message))
  return { hashes }
}

function keyOf(scope: string, hash: string): string {
  return `${scope}\u0000${hash}`
}

function touch(key: string, now: number, tokens: number): void {
  entries.delete(key)
  entries.set(key, { at: now, tokens })
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest === undefined) break
    entries.delete(oldest)
  }
}

/**
 * 估算这次请求的缓存读写，并把这次的整段提示记进缓存（只在请求成功后调用：失败的请求上游没处理完，不会留下缓存）。
 *
 * totalInputTokens 是上游换算出的真实输入（contextUsageEvent）。命中的那段前缀按写入它时上游给的真实数计读取，
 * 不用本地估算的绝对值：本地按字数估的 token 和上游有出入。
 */
export function meterPromptCache(
  scope: string,
  prefixes: PromptPrefixes,
  totalInputTokens: number,
  now = Date.now()
): CacheEstimate {
  const hashes = prefixes.hashes
  const last = hashes.at(-1)
  if (last === undefined || totalInputTokens <= 0) return { readTokens: 0, writeTokens: 0 }

  // 最长的、还没过期的已缓存前缀
  let readTokens = 0
  for (let i = hashes.length - 1; i >= 0; i--) {
    const hash = hashes[i]
    if (hash === undefined) continue
    const key = keyOf(scope, hash)
    const hit = entries.get(key)
    if (!hit) continue
    if (now - hit.at > TTL_MS) {
      entries.delete(key)
      continue
    }
    readTokens = Math.min(totalInputTokens, hit.tokens)
    touch(key, now, hit.tokens)
    break
  }

  if (totalInputTokens < MIN_CACHEABLE_TOKENS) return { readTokens, writeTokens: 0 }
  touch(keyOf(scope, last), now, totalInputTokens)
  return { readTokens, writeTokens: Math.max(0, totalInputTokens - readTokens) }
}
