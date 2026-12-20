import type { EventFrame } from './eventStream'
import { t } from './i18n'

export type KiroRefusalCode = 'model_temporarily_restricted' | 'content_filter'

/** Kiro 在成功建立的事件流中明确拒绝了请求，重发或更换凭据都不适用。 */
export class KiroChatRefusal extends Error {
  constructor(readonly code: KiroRefusalCode) {
    super(code === 'model_temporarily_restricted' ? t('kiro.chatModelRestricted') : t('kiro.chatContentFiltered'))
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

/** 提取对话帧内容。拒绝原因只用于本地分类，不把自由文本转发给客户端或写入代理日志。 */
export function decodeChatEvent(frame: EventFrame, raw: Record<string, unknown>): Record<string, unknown> | Error {
  const headers = frame.headers
  const type = headers[':event-type']
  const nested = type && record(raw[type])
  const data = nested ? { ...raw, ...nested } : raw
  if (headers[':message-type'] === 'exception' || headers[':exception-type']) {
    const kind = headers[':exception-type'] || 'Exception'
    const detail = typeof data.message === 'string' ? data.message : ''
    return new Error(`${kind}${detail ? `: ${detail}` : ''}`)
  }
  if (headers[':message-type'] === 'error' || headers[':error-code']) {
    const code = headers[':error-code'] ?? ''
    return new Error(/^[A-Za-z][\w.:-]{0,79}$/.test(code) ? code : 'EventStreamError')
  }
  if (type === 'metadataEvent' || type === 'messageMetadataEvent') {
    const explanation = record(record(data.stopDetails)?.refusal)?.explanation
    const stop = typeof data.stopReason === 'string' ? data.stopReason.trim().toUpperCase() : ''
    if (stop === 'CONTENT_FILTERED' || stop === 'CONTENT_FILTER' || stop === 'REFUSAL' || (!stop && explanation)) {
      const restricted = typeof explanation === 'string' &&
        /temporarily restricted/i.test(explanation) && /excessive content refusals/i.test(explanation)
      return new KiroChatRefusal(restricted ? 'model_temporarily_restricted' : 'content_filter')
    }
  }
  return data
}
