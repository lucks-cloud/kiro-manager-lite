// 网关调用统计：按 Key 汇总真实请求数、成功率、RPM 与积分消耗
//
// 数据来源分两类：
//  1. 转发层计数——请求数、状态码，零解析成本
//  2. 响应流解析——积分消耗，来自 generateAssistantResponse 的 event-stream：
//       MeteringEvent → usage / unit / unitPlural（Kiro 的计费口径，服务端权威值）
//     Kiro 1.x 的 /v1/responses 是 SSE，积分在 response.completed 的
//       response.usage["kiro:credits"] → value / unit / unit_plural
//
// 不统计 token：实测 CodeWhisperer 的响应流里只有 meteringEvent，
// 没有携带 tokenUsage 的 metadataEvent，token 恒为 0 拿不到有效数据。
// 而 Kiro 本身就是按积分计费的，积分才是有意义的口径。
//
// 累计值与时间序列都持久化（见 gatewayHistory）：这些数字是用户关心的长期用量，
// 不能因为重启应用或重开网关就归零。RPM 是个例外——它只有"最近一分钟"的含义，
// 留在内存里即可，重启后自然为 0。
import { StringDecoder } from 'string_decoder'
import { jsonOf, takeFrames, type EventFrame } from './eventStream'
import { log } from './logger'
import { applyMetering, discardedKeys, logCollected, type MeteringReading } from './gatewayCounter'
export { recordRequest, recordResponse, clearRpmWindows, discardGatewayStats, discardGatewayStatsBatch } from './gatewayCounter'

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

/**
 * 从响应流的一帧里提取积分消耗。
 * 只认 meteringEvent，其余帧（正文增量、工具调用等）直接忽略。
 */
function frameReading(frame: EventFrame): MeteringReading | undefined {
  const body = jsonOf(frame.payload)
  const usage = num(body.usage)
  if (usage === undefined) return
  const unit = body.unitPlural ?? body.unit
  return { usage, unit: typeof unit === 'string' ? unit.trim() || undefined : undefined }
}

/** 对话响应流的两种格式 */
type ChatStreamFormat = 'event-stream' | 'sse'

interface UsageCollector {
  feed: (chunk: Buffer) => void
  finish: () => void
  noteEncoding: (encoding: string) => void
}

/**
 * 从 /v1/responses SSE 的一条 data 里取积分。
 *
 * 规则读自 kiro-agent 的 CreateResponse SSE 解析（Kiro 1.2.56、1.6.8 相同）：
 * 只有 response.completed / response.incomplete 带用量，位置是
 * response.usage["kiro:credits"] = { value, unit, unit_plural }，
 * kiro-agent 再把它转成和旧接口一样的 meteringEvent { usage, unit, unitPlural }。
 */
function sseMetering(event: Record<string, unknown>): MeteringReading | undefined {
  const type = event.type
  if (type !== 'response.completed' && type !== 'response.incomplete') return undefined
  const response = event.response as Record<string, unknown> | undefined
  const usage = response?.usage as Record<string, unknown> | undefined
  const credits = usage?.['kiro:credits'] as Record<string, unknown> | undefined
  const value = num(credits?.value)
  if (value === undefined) return undefined
  const unit = credits?.unit_plural ?? credits?.unit
  return { usage: value, unit: typeof unit === 'string' && unit.trim() ? unit.trim() : undefined }
}

/**
 * SSE 单行最多缓存这么长；超了放弃解析，免得把整条响应攒在内存里。
 * 与 kiro-agent 自己的上限相同（1.6.8 里是 4*1024*1024，超了它直接报错结束这一轮），
 * 所以正常能完成的对话不会因为这个上限漏记积分。
 */
const MAX_SSE_LINE = 4 * 1024 * 1024

/**
 * /v1/responses 的 SSE 用量收集器。
 * 按行切分，只解析 data: 行；跨 chunk 的半行留到下一次。kiro-agent 也是按行读的。
 */
function createSseCollector(keyId: string, label: string, startedAt?: number): UsageCollector {
  let pending = ''
  const decoder = new StringDecoder('utf8')
  let hit = false
  let eventCount = 0
  let byteCount = 0
  let encoding = ''
  let gaveUp = false
  const seen = new Set<string>()

  const handleLines = (lines: string[]): void => {
    const readings: MeteringReading[] = []
    for (const raw of lines) {
      const line = raw.trimEnd()
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      let event: Record<string, unknown>
      try {
        event = JSON.parse(data) as Record<string, unknown>
      } catch {
        continue
      }
      eventCount++
      if (typeof event.type === 'string') seen.add(event.type)
      const reading = sseMetering(event)
      if (reading) readings.push(reading)
    }
    // 正文增量不改累计值，不必读改写，避免流式期间每个 chunk 都触发落盘
    if (!readings.length) return
    hit = true
    applyMetering(keyId, readings, startedAt)
  }

  return {
    noteEncoding(value: string): void {
      encoding = value
    },
    feed(chunk: Buffer): void {
      if (gaveUp || discardedKeys.has(keyId)) return
      try {
        byteCount += chunk.length
        const text = decoder.write(chunk)
        // 只在新到的这段里找换行：response.completed 带着整份输出，一行可能有几 MB，
        // 每个 chunk 都把攒下的半行重新 split 一遍，扫描量会随行长平方增长
        const lastNewline = text.lastIndexOf('\n')
        if (lastNewline < 0) {
          pending += text
        } else {
          const lines = (pending + text.slice(0, lastNewline)).split('\n')
          pending = text.slice(lastNewline + 1)
          handleLines(lines)
        }
        if (pending.length > MAX_SSE_LINE) {
          gaveUp = true
          pending = ''
        }
      } catch {
        // 解析失败绝不能影响转发：统计是附加功能
        pending = ''
      }
    },
    finish(): void {
      if (discardedKeys.has(keyId)) return
      try {
        if (!gaveUp) {
          pending += decoder.end()
          if (pending) handleLines([pending])
        }
      } catch {
        /* ignore */
      }
      pending = ''
      if (hit) return logCollected(keyId, label)
      log(
        'warn',
        `[GatewayStats] [${label}] 未解析到积分计费事件（SSE，收到 ${byteCount} 字节 / ${eventCount} 个事件` + // i18n-ignore：日志续行
          `${encoding ? ` / content-encoding=${encoding}` : ''}` +
          `${seen.size ? ` / 事件类型 ${[...seen].slice(0, 12).join(',')}` : ''}）` // i18n-ignore：日志续行
      )
    }
  }
}

/**
 * 创建一个流式用量收集器。
 *
 * 网关把上游响应同时喂给 IDE 和这里：feed 只做帧切分与数值累加，
 * 不缓存正文，长会话也不会涨内存。跨 chunk 的半个帧留在 rest 里等下一次。
 *
 * format 区分两种对话接口：旧的 generateAssistantResponse 是 AWS event-stream，
 * Kiro 1.x 的 /v1/responses 是 SSE。
 */
export function createUsageCollector(
  keyId: string,
  label: string,
  /** 该次请求发起的时间，积分要和请求归到同一个分钟桶 */
  startedAt?: number,
  format: ChatStreamFormat = 'event-stream'
): UsageCollector {
  if (format === 'sse') return createSseCollector(keyId, label, startedAt)
  let buffer: Buffer = Buffer.alloc(0)
  let hit = false
  let frameCount = 0
  let byteCount = 0
  let encoding = ''
  /** 见到过哪些事件类型，解析不出用量时用于定位是"没有该事件"还是"解析失败" */
  const seen = new Set<string>()

  return {
    noteEncoding(value: string): void {
      encoding = value
    },
    feed(chunk: Buffer): void {
      if (discardedKeys.has(keyId)) return
      try {
        byteCount += chunk.length
        buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk
        const { frames, rest } = takeFrames(buffer)
        buffer = rest
        if (!frames.length) return
        frameCount += frames.length
        const readings: MeteringReading[] = []
        for (const frame of frames) {
          const type = frame.headers[':event-type']
          if (type) seen.add(type)
          if (type !== 'meteringEvent') continue
          const reading = frameReading(frame)
          if (reading) readings.push(reading)
        }
        if (readings.length) {
          hit = true
          applyMetering(keyId, readings, startedAt)
        }
      } catch {
        // 解析失败绝不能影响转发：统计是附加功能，丢一帧无所谓
        buffer = Buffer.alloc(0)
      }
    },
    finish(): void {
      if (discardedKeys.has(keyId)) return
      if (hit) return logCollected(keyId, label)
      // 没解析出积分：把线索留在日志里，便于判断是压缩没解开、
      // 还是这条响应里确实不带 meteringEvent
      log(
        'warn',
        `[GatewayStats] [${label}] 未解析到积分计费事件（收到 ${byteCount} 字节 / ${frameCount} 帧` + // i18n-ignore：日志续行
          `${encoding ? ` / content-encoding=${encoding}` : ''}` +
          `${seen.size ? ` / 事件类型 ${[...seen].join(',')}` : ''}）` // i18n-ignore：日志续行
      )
    }
  }
}
