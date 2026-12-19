// 批量查询：搜索框一次只能查一个关键字，这里一次查多个。
//
// 规则：
//  - 一行就是一个关键字，行内的空格、逗号都算关键字的一部分（备注里常带空格）
//  - 模糊匹配：和搜索框一样按「包含」判断，不区分大小写
//  - 多个关键字之间是「或」：命中任意一个就显示
// 统一转小写并去重。
import { message } from 'ant-design-vue'
import { t } from '@/i18n'

/** 一次最多查这么多个：再多就不是「查询」而是整表导入了，界面也会卡 */
export const BATCH_QUERY_LIMIT = 1000

interface ParsedBatchQuery {
  /** 去重后的关键字（小写），最多 BATCH_QUERY_LIMIT 个 */
  values: string[]
  /** 超出上限被丢掉的个数 */
  overflow: number
}

export function parseBatchQuery(text: string): ParsedBatchQuery {
  const seen = new Set<string>()
  for (const rawLine of text.split(/\r?\n/)) {
    // 整行（去掉首尾空白）就是一个关键字，不做任何拆分
    const value = rawLine.trim().toLowerCase()
    if (value) seen.add(value)
  }
  const all = [...seen]
  return { values: all.slice(0, BATCH_QUERY_LIMIT), overflow: Math.max(0, all.length - BATCH_QUERY_LIMIT) }
}

/** 没在批量查询时给界面的占位结果，省掉每个页面各写一份 */
export const NO_BATCH_QUERY_HITS: { hits: number; missing: string[] } = { hits: 0, missing: [] }

/**
 * 提交批量查询后的结果提示，账号与 API Key 两页共用同一句文案。
 * 有未找到的关键字时用 warning，全部有结果时用 success。
 */
export function notifyBatchQueryResult(
  count: number,
  result: { hits: number; missing: readonly string[] }
): void {
  // 0 个关键字是清空批量查询，不需要结果提示
  if (!count) return
  const { hits, missing } = result
  const text = missing.length
    ? t('app.batchQueryResultMissing', { count, hits, missing: missing.length })
    : t('app.batchQueryResult', { count, hits })
  missing.length ? message.warning(text) : message.success(text)
}

export interface BatchQueryResult {
  /** 命中任意一个关键字的条目 id */
  matched: ReadonlySet<string>
  /** 至少命中一个条目的关键字个数 */
  hits: number
  /** 一个条目都没命中的关键字（按输入顺序） */
  missing: string[]
}

// 每个长词只登记一个连续的三码元片段，按 UTF-16 与 includes 对齐。
// 哈希只用来缩小范围，碰撞和多词重叠都由完整字符串判断。
function trigram(text: string, i: number): number {
  return (text.charCodeAt(i) * 131 + text.charCodeAt(i + 1)) * 131 + text.charCodeAt(i + 2)
}

function batchIndex(words: string[], rowCount: number) {
  // 小批量直接查找。大批量的索引只保留词序号，随本次查询释放。
  const buckets = words.length >= 64 && rowCount >= 100
    ? new Map<number, { indices: number[]; row: number }>()
    : null
  const direct: number[] = []
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (!buckets || word.length < 3) {
      direct.push(i)
      continue
    }
    // 共用前缀很常见。在词首最多试 32 处，优先选候选词最少的片段。
    let key = trigram(word, 0)
    let used = buckets.get(key)?.indices.length ?? 0
    for (let j = 1; used && j < word.length - 2 && j < 32; j++) {
      const other = trigram(word, j)
      const count = buckets.get(other)?.indices.length ?? 0
      if (count < used) {
        key = other
        used = count
      }
    }
    const bucket = buckets.get(key)
    if (bucket) bucket.indices.push(i)
    else buckets.set(key, { indices: [i], row: -1 })
  }
  return { buckets, direct }
}

/**
 * 对一批条目跑批量查询。items 应当只包含当前所在的一边（正常列表或回收站），
 * 不要先套其它筛选：「未找到」的意思是这里根本没有，而不是被筛选挡住了。
 *
 * textOf 返回该条目可被搜索的小写文本（调用方自行缓存）。
 */
export function runBatchQuery<T extends { id: string }>(
  items: readonly T[],
  textOf: (item: T) => string,
  queries: readonly string[]
): BatchQueryResult {
  // 调用方传入 Vue 响应式数组。一次读取全部查询词，避免逐行访问代理。
  const words = Array.from(queries)
  const matched = new Set<string>()
  const hit = new Uint8Array(words.length)
  const { buckets, direct } = batchIndex(words, items.length)
  let hits = 0

  function check(text: string, indices: number[], found: boolean): boolean {
    for (const i of indices) {
      // 行命中后仍需统计其它尚未命中的词。
      if ((found && hit[i]) || !text.includes(words[i])) continue
      found = true
      if (!hit[i]) {
        hit[i] = 1
        hits++
      }
      if (hits === words.length) break
    }
    return found
  }

  for (let row = 0; row < items.length; row++) {
    const item = items[row]
    const text = textOf(item)
    let found = check(text, direct, false)
    if (buckets && buckets.size) {
      for (let j = 0; j < text.length - 2; j++) {
        if (found && hits === words.length) break
        // 同一片段在本行多次出现，也只检查一次对应的查询词。
        const bucket = buckets.get(trigram(text, j))
        if (!bucket || bucket.row === row) continue
        bucket.row = row
        found = check(text, bucket.indices, found)
      }
    }
    if (found) matched.add(item.id)
  }
  const missing = words.filter((_, i) => !hit[i])
  return { matched, hits, missing }
}
