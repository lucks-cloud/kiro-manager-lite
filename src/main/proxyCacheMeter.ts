// 本地反代：估算每次请求的提示缓存读取 / 写入
//
// Kiro 的响应流里没有缓存用量：协议里定义了 metadataEvent.tokenUsage（cacheReadInputTokens /
// cacheWriteInputTokens），但 kiro.rs、Kiro-Go 和本项目实测都没收到过（收到了就直接用真实值，见 proxyUpstream）。
// 两个参考项目都是在本地估算，这里的做法与 Kiro-Go 的 promptCacheTracker 同一思路，简化成提示缓存最基本的规则：
//  - 缓存按「账号 + 实际模型」隔离：换了号或换了模型，之前的缓存都用不上（这也是会话粘连要省的那部分钱）；
//  - 一次请求把整段提示（系统提示 + 工具 + 全部消息）写进缓存，5 分钟没再用就过期，每命中一次续期；
//  - 下一次请求的提示若以某次缓存过的整段提示开头（只追加不改写的历史正是这样），这一段就算读取，
//    其余部分算写入；提示太短（不足 1024 token）不进缓存，与 Anthropic 的最小缓存长度一致。
// 只比较消息边界上的前缀指纹，不存原文。估出的是「按提示前缀能省多少」的参考值，不是 Kiro 的计费数。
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

/**
 * 把请求切成边界块：第一块是系统提示与工具定义（客户端每轮原样发，最适合缓存），之后每条消息一块，
 * 指纹逐块累积：每个边界的指纹都包含它之前的全部内容，所以前缀里任何一处改写都会让后面的指纹全变。
 */
export function promptPrefixes(request: Pick<NormalizedRequest, 'system' | 'tools' | 'messages'>): PromptPrefixes {
  const blocks = [
    `${request.system}\n${JSON.stringify(request.tools ?? [])}`,
    ...request.messages.map((m) => JSON.stringify(m))
  ]
  const hashes: string[] = []
  let hash = ''
  for (const block of blocks) {
    hash = createHash('sha1').update(hash).update('\u0000').update(block).digest('hex')
    hashes.push(hash)
  }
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
  const count = prefixes.hashes.length
  if (!count || totalInputTokens <= 0) return { readTokens: 0, writeTokens: 0 }

  // 最长的、还没过期的已缓存前缀
  let readTokens = 0
  for (let i = count - 1; i >= 0; i--) {
    const key = keyOf(scope, prefixes.hashes[i])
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
  touch(keyOf(scope, prefixes.hashes[count - 1]), now, totalInputTokens)
  return { readTokens, writeTokens: Math.max(0, totalInputTokens - readTokens) }
}
