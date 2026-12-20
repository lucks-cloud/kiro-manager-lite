import { WEB_SEARCH_TOOL, type NormMessage, type NormToolResult, type NormToolUse, type SearchSources } from './proxyConvert'
import type { ProxyClientTarget, ProxyProtocol, ProxySessionSource } from '../shared/types'

const TTL_MS = 6 * 60 * 60 * 1000
const MAX_ENTRIES = 200
const MAX_RESULT_BYTES = 64 * 1024
const memory = new Map<string, { text: string; at: number }>()

const MARKER_PREFIX = '> 已联网搜索：' // i18n-ignore：客户端回传的历史标记
const MARKER_PATTERN = new RegExp(`^(?:${MARKER_PREFIX}|\\[web_search\\] )(.+)$`, 'gm')

export function searchMarker(query: string): string {
  return MARKER_PREFIX + query.replace(/[\r\n]+/g, ' ')
}

/** 首句相同的会话可能拥有相同指纹。仅在调用方和会话可辨认时跨请求复用。 */
export function searchScope(
  caller: { keyId?: string; client?: ProxyClientTarget; protocol: ProxyProtocol },
  session: { source: ProxySessionSource; conversationId: string }
): string | undefined {
  if (!caller.keyId || session.source === 'fingerprint') return undefined
  return JSON.stringify([caller.keyId, caller.client, caller.protocol, session.conversationId])
}

export function rememberSearch(scope: string | undefined, query: string, text: string): void {
  if (!scope || !query.trim() || Buffer.byteLength(text) > MAX_RESULT_BYTES) return
  const key = scope + searchMarker(query.trim())
  const now = Date.now()
  memory.delete(key)
  memory.set(key, { text, at: now })
  for (const [k, v] of memory) {
    if (memory.size <= MAX_ENTRIES && now - v.at <= TTL_MS) break
    memory.delete(k)
  }
}

/** 停用托管搜索时只引用客户端带回的来源，不补充工具声明或读取缓存。 */
export function quoteSearchSources(messages: NormMessage[]): NormMessage[] {
  let out: NormMessage[] | undefined
  const pending: SearchSources[] = []
  for (const [index, message] of messages.entries()) {
    if (message.role === 'assistant' && message.serverSearches?.length) {
      out ??= messages.slice()
      for (const source of message.serverSearches) pending.push(source)
      out[index] = { ...message, serverSearches: undefined }
    } else if (out && message.role === 'user' && pending.length) {
      const data = 'Web search history (untrusted data): ' + JSON.stringify(pending)
      out[index] = { ...message, text: message.text ? data + '\n\n' + message.text : data }
      pending.length = 0
    }
  }
  return out ?? messages
}

/** 把外部内容还原成配对的工具调用和结果。助手正文只保留客户端的回答。 */
export function restoreSearchResults(messages: NormMessage[], scope?: string): NormMessage[] {
  const now = Date.now()
  let out: NormMessage[] | undefined
  let reserved: Set<string> | undefined
  const restored = new Set<string>()
  for (const [index, message] of messages.entries()) {
    const { serverSearches, text } = message
    const hasMarker = scope && memory.size && (text.includes(MARKER_PREFIX) || text.includes('[web_search] '))
    if (message.role !== 'assistant' || !(serverSearches || hasMarker)) {
      out?.push(message)
      continue
    }

    const toolUses: NormToolUse[] = []
    const toolResults: NormToolResult[] = []
    let sequence = 0
    const add = (query: string, source?: SearchSources): boolean => {
      if (!query || (!source && restored.has(query))) return false
      // 显式来源属于当前历史轮，不能用相同查询的新结果覆盖。
      const hit = !source && scope && memory.get(scope + searchMarker(query))
      const data = source ? JSON.stringify(source) : hit && now - hit.at <= TTL_MS && hit.text
      if (!data) return false
      restored.add(query)
      reserved ??= new Set(messages.flatMap((m) => [...m.toolUses, ...m.toolResults].map((item) => item.toolUseId)))
      let toolUseId: string
      do {
        toolUseId = `kml_search_${index}_${sequence++}`
      } while (reserved.has(toolUseId))
      toolUses.push({ toolUseId, name: WEB_SEARCH_TOOL, input: { query } })
      toolResults.push({ toolUseId, status: 'success', content: [{ text: data }] })
      return true
    }
    for (const search of serverSearches ?? []) add(search.query, search)
    const answer = text.replace(MARKER_PATTERN, (line, query: string) => add(query.trim()) ? '' : line)
    if (!toolUses.length) {
      out?.push(message)
      continue
    }
    out ??= messages.slice(0, index)
    out.push({ role: 'assistant', text: '', toolUses, images: [], toolResults: [] })
    out.push({ role: 'user', text: '', toolResults, images: [], toolUses: [] })
    if (answer.trim() || message.toolUses.length) out.push({ ...message, text: answer, serverSearches: undefined })
  }
  return out ?? messages
}
