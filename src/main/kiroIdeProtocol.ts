// Kiro Runtime (AWS JSON 1.0) ⇄ the three streaming APIs already served by the manager.
// Only message data crosses the boundary. IDE headers, account identifiers and profileArn stay out.
import { randomUUID } from 'node:crypto'
import { crc32 } from 'node:zlib'
import type { RelayProtocol } from '../shared/types'
import type { KiroImage, NormToolResult, NormToolUse } from './proxyConvert'

interface UserInput {
  content?: string
  modelId?: string
  images?: KiroImage[]
  userInputMessageContext?: {
    tools?: { toolSpecification?: { name: string; description?: string; inputSchema?: { json?: object } } }[]
    toolResults?: NormToolResult[]
  }
}
interface Turn {
  userInputMessage?: UserInput
  assistantResponseMessage?: { content?: string; toolUses?: NormToolUse[] }
}
export interface IdeRequest {
  conversationState: { conversationId?: string; currentMessage: Turn; history?: Turn[] }
  additionalModelRequestFields?: { output_config?: { effort?: string }; reasoning?: { effort?: string } }
}

export function convertIdeRequest(
  body: IdeRequest, protocol: RelayProtocol, model: string, maxTokens: number, local: boolean, efforts?: string[]
): Record<string, unknown> {
  const state = body.conversationState
  const current = state.currentMessage.userInputMessage!
  const anthropic = protocol === 'anthropic'
  const responses = protocol === 'responses'
  const messages: object[] = []
  const tools: object[] = []
  for (const item of current.userInputMessageContext?.tools ?? []) {
    const spec = item.toolSpecification
    if (!spec?.name) continue
    const { name, description = '' } = spec
    const parameters = spec.inputSchema?.json ?? { type: 'object', properties: {} }
    const fn = { name, description, parameters }
    tools.push(anthropic ? { name, description, input_schema: parameters }
      : responses ? { type: 'function', ...fn } : { type: 'function', function: fn })
  }
  for (const turn of [...(state.history ?? []), state.currentMessage]) {
    const assistant = turn.assistantResponseMessage
    if (assistant) {
      const text = assistant.content || ''
      const uses = assistant.toolUses ?? []
      if (anthropic) {
        const content: object[] = text ? [{ type: 'text', text }] : []
        for (const use of uses) {
          content.push({ type: 'tool_use', id: use.toolUseId, name: use.name, input: use.input ?? {} })
        }
        if (content.length) messages.push({ role: 'assistant', content })
      } else if (responses) {
        if (text) messages.push({ role: 'assistant', content: text })
        for (const use of uses) {
          messages.push({ type: 'function_call', call_id: use.toolUseId, name: use.name, arguments: JSON.stringify(use.input ?? {}) })
        }
      } else if (uses.length) {
        messages.push({ role: 'assistant', content: text || null, tool_calls: uses.map(use => ({
          type: 'function', id: use.toolUseId, function: { name: use.name, arguments: JSON.stringify(use.input ?? {}) }
        })) })
      } else if (text) messages.push({ role: 'assistant', content: text })
      continue
    }
    const user = turn.userInputMessage
    if (!user) continue
    const content: object[] = []
    for (const result of user.userInputMessageContext?.toolResults ?? []) {
      const id = result.toolUseId
      const output = result.content.map(part => 'text' in part ? part.text : JSON.stringify(part)).join('\n')
      if (anthropic) content.push({ type: 'tool_result', tool_use_id: id, content: output, is_error: result.status === 'error' })
      else if (responses) messages.push({ type: 'function_call_output', call_id: id, output })
      else messages.push({ role: 'tool', tool_call_id: id, content: output })
    }
    if (user.content) content.push({ type: responses ? 'input_text' : 'text', text: user.content })
    for (const img of user.images ?? []) {
      const data = img.source.bytes
      const mime = 'image/' + (img.format === 'jpg' ? 'jpeg' : img.format)
      const url = 'data:' + mime + ';base64,' + data
      content.push(anthropic ? { type: 'image', source: { type: 'base64', media_type: mime, data } }
        : responses ? { type: 'input_image', image_url: url } : { type: 'image_url', image_url: { url } })
    }
    if (content.length) messages.push({ role: 'user', content })
  }
  if (!messages.length) throw new Error('Empty Kiro conversation')
  const request: Record<string, unknown> = { model, stream: true, [responses ? 'input' : 'messages']: messages }
  if (tools.length) request.tools = tools
  if (anthropic) request.max_tokens = maxTokens || 8192
  if (responses) request.store = false
  if (protocol === 'openai') request.stream_options = { include_usage: true }
  const fields = body.additionalModelRequestFields
  const effort = fields?.output_config?.effort ?? fields?.reasoning?.effort
  if (!local && effort && efforts?.includes(effort)) {
    if (anthropic) request.output_config = { effort }
    else if (responses) request.reasoning = { effort }
    else request.reasoning_effort = effort
  }
  if (local) {
    if (effort) request.output_config = { effort }
    request.thinking = { type: 'adaptive' }
    if (state.conversationId) request.metadata = { user_id: JSON.stringify({ session_id: state.conversationId }) }
  }
  return request
}

// Each AWS frame has two independent CRCs. Header strings have type code 7.
export function ideFrame(event: string, data: object, exception = false): Buffer {
  const fields: [string, string][] = [
    [exception ? ':exception-type' : ':event-type', event],
    [':content-type', event === 'initial-response' ? 'application/x-amz-json-1.0' : 'application/json'],
    [':message-type', exception ? 'exception' : 'event']
  ]
  const headers = Buffer.concat(fields.map(([key, value]) => Buffer.concat([
    Buffer.from([key.length]), Buffer.from(key), Buffer.from([7, 0, value.length]), Buffer.from(value)
  ])))
  const payload = Buffer.from(JSON.stringify(data))
  const frame = Buffer.alloc(16 + headers.length + payload.length)
  frame.writeUInt32BE(frame.length, 0)
  frame.writeUInt32BE(headers.length, 4)
  frame.writeUInt32BE(crc32(frame.subarray(0, 8)), 8)
  headers.copy(frame, 12)
  payload.copy(frame, 12 + headers.length)
  frame.writeUInt32BE(crc32(frame.subarray(0, -4)), frame.length - 4)
  return frame
}

interface Tool { id: string; name: string; args: string }
interface ApiEvent {
  type?: string
  error?: unknown
  index?: number
  output_index?: number
  delta?: { text?: string; thinking?: string; partial_json?: string; stop_reason?: string } | string
  content_block?: { type: string; id: string; name: string; input?: object; text?: string }
  item?: { type: string; call_id: string; name: string; arguments?: string }
  choices?: { finish_reason?: string; delta?: {
    content?: string; reasoning_content?: string
    tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[]
  } }[]
  usage?: Usage
  message?: { usage?: Usage }
  response?: { usage?: Usage; incomplete_details?: { reason?: string } }
}
interface Usage {
  prompt_tokens?: number; input_tokens?: number; cache_read_input_tokens?: number
  cache_creation_input_tokens?: number; completion_tokens?: number; output_tokens?: number
}

// SSE records may span network packets, UTF-8 boundaries and multiple data lines.
async function* records(stream: AsyncIterable<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder()
  let pending = ''
  for await (const chunk of stream) {
    pending += decoder.decode(chunk, { stream: true })
    const parts = pending.split(/\r?\n\r?\n/)
    pending = parts.pop()!
    if (pending.length > 16 * 1024 * 1024) throw new Error('Oversized SSE record')
    for (const part of parts) {
      const data = part.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart())
      if (data.length) yield data.join('\n')
    }
  }
  if (pending.trim().startsWith('data:')) yield pending.trim().slice(5).trimStart()
}

export async function* ideEvents(stream: AsyncIterable<Uint8Array>, protocol: RelayProtocol, contextWindow: number) {
  const calls = new Map<number, Tool>()
  let stop = ''
  let complete = false
  let input = 0
  let cacheRead = 0
  let cacheWrite = 0
  let output = 0
  let emitted = false
  const append = (index: number, id = '', name = '', args = ''): void => {
    const tool = calls.get(index) ?? { id: '', name: '', args: '' }
    if (id) tool.id = id
    if (name) tool.name = name
    tool.args += args
    if (tool.args.length > 16 * 1024 * 1024) throw new Error('Oversized tool input')
    calls.set(index, tool)
  }
  for await (const line of records(stream)) {
    if (line === '[DONE]') {
      complete = true
      break
    }
    const e: ApiEvent = JSON.parse(line)
    if (e.error || e.type === 'error' || e.type === 'response.failed') throw new Error('Upstream stream failed')
    const usage = e.usage ?? e.message?.usage ?? e.response?.usage
    if (usage) {
      if (usage.input_tokens != null || usage.prompt_tokens != null) {
        cacheRead = usage.cache_read_input_tokens ?? 0
        cacheWrite = usage.cache_creation_input_tokens ?? 0
        input = (usage.input_tokens ?? usage.prompt_tokens ?? 0) + cacheRead + cacheWrite
      }
      output = usage.output_tokens ?? usage.completion_tokens ?? output
    }
    let text: string | undefined
    let thought: string | undefined
    if (protocol === 'anthropic') {
      const block = e.content_block
      if (block?.type === 'tool_use') {
        append(e.index ?? 0, block.id, block.name, block.input && Object.keys(block.input).length ? JSON.stringify(block.input) : '')
      }
      if (block?.type === 'text') text = block.text
      if (e.delta && typeof e.delta === 'object') {
        text = e.delta.text
        thought = e.delta.thinking
        if (e.delta.partial_json) append(e.index ?? 0, '', '', e.delta.partial_json)
        if (e.delta.stop_reason) stop = e.delta.stop_reason
      }
      if (e.type === 'message_stop') complete = true
    } else if (protocol === 'openai') {
      const choice = e.choices?.[0]
      text = choice?.delta?.content
      thought = choice?.delta?.reasoning_content
      for (const call of choice?.delta?.tool_calls ?? []) {
        append(call.index ?? 0, call.id, call.function?.name, call.function?.arguments)
      }
      if (choice?.finish_reason) {
        stop = choice.finish_reason
        complete = true
      }
    } else {
      const index = e.output_index ?? 0
      if (e.type === 'response.output_text.delta' && typeof e.delta === 'string') text = e.delta
      if (e.type === 'response.reasoning_summary_text.delta' && typeof e.delta === 'string') thought = e.delta
      if (e.item?.type === 'function_call') {
        append(index, e.item.call_id, e.item.name)
        if (e.item.arguments) calls.get(index)!.args = e.item.arguments
      }
      if (e.type === 'response.function_call_arguments.delta' && typeof e.delta === 'string') append(index, '', '', e.delta)
      if (e.type === 'response.completed' || e.type === 'response.incomplete') {
        stop = e.response?.incomplete_details?.reason ?? ''
        complete = true
      }
    }
    if (typeof thought === 'string' && thought) yield ideFrame('reasoningContentEvent', { text: thought })
    if (typeof text === 'string' && text) {
      emitted = true
      yield ideFrame('assistantResponseEvent', { content: text })
    }
  }
  if (stop === 'content_filter' || stop === 'refusal') throw new Error('Generation blocked')
  if (!complete || (!emitted && !calls.size)) throw new Error('Incomplete upstream stream')
  // Never hand the IDE partial tool inputs from a failed or truncated generation.
  const limited = ['length', 'max_tokens', 'max_output_tokens'].includes(stop)
  if (!limited) {
    for (const tool of calls.values()) {
      const args = JSON.parse(tool.args || '{}')
      if (!tool.name || !args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Invalid tool call')
    }
    for (const tool of calls.values()) {
      const toolUseId = tool.id || randomUUID()
      yield ideFrame('toolUseEvent', { toolUseId, name: tool.name, input: tool.args || '{}', stop: false })
      yield ideFrame('toolUseEvent', { toolUseId, name: tool.name, stop: true })
    }
  }
  yield ideFrame('metadataEvent', {
    stopReason: limited ? 'MAX_TOKENS' : calls.size ? 'TOOL_USE' : 'END_TURN',
    ...(input || output ? { tokenUsage: {
      uncachedInputTokens: input - cacheRead - cacheWrite, outputTokens: output,
      cacheReadInputTokens: cacheRead, cacheWriteInputTokens: cacheWrite, totalTokens: input + output
    } } : {})
  })
  if (input && contextWindow) {
    yield ideFrame('contextUsageEvent', { contextUsagePercentage: Math.min(100, input * 100 / contextWindow) })
  }
}
