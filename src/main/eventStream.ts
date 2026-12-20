// 对话测活、本地反代与网关统计共用 AWS event-stream 二进制帧解析。

/** 头部值的字节长度，用于跳过我们不关心的类型 */
function headerValueSize(buf: Buffer, offset: number, type: number): number {
  switch (type) {
    case 0:
    case 1:
      return 0
    case 2:
      return 1
    case 3:
      return 2
    case 4:
      return 4
    case 5:
    case 8:
      return 8
    case 6:
    case 7:
      return 2 + buf.readUInt16BE(offset)
    case 9:
      return 16
    default:
      return 0
  }
}

function parseHeaders(buf: Buffer): Record<string, string> {
  const out: Record<string, string> = {}
  let i = 0
  while (i < buf.length) {
    const nameLen = buf.readUInt8(i++)
    if (i + nameLen >= buf.length) break
    const name = buf.toString('utf8', i, i + nameLen)
    i += nameLen
    const type = buf.readUInt8(i++)
    if ((type === 6 || type === 7) && i + 2 > buf.length) break
    const size = headerValueSize(buf, i, type)
    if (i + size > buf.length) break
    // 仅读取字符串头（:event-type / :exception-type 等）。
    if (type === 7) out[name] = buf.toString('utf8', i + 2, i + size)
    i += size
  }
  return out
}

export interface EventFrame {
  headers: Record<string, string>
  payload: Buffer
}

const EMPTY_BUFFER = Buffer.alloc(0)

/** 整帧直接读网络块，跨块帧按已收到的字节扩容，不按远端声明的帧长预分配。 */
export class EventStreamDecoder {
  private buffer: Buffer = EMPTY_BUFFER
  private size = 0

  constructor(private readonly invalid: () => Error = () => new Error('Invalid event stream')) {}

  get incomplete(): boolean {
    return this.size !== 0
  }

  push(chunk: Uint8Array): EventFrame[] {
    const size = this.size + chunk.byteLength
    let bytes: Buffer
    if (!this.size) {
      bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)
    } else {
      bytes = this.buffer
      if (size > bytes.length) {
        bytes = Buffer.allocUnsafe(Math.max(256, size, this.size * 2))
        this.buffer.copy(bytes, 0, 0, this.size)
      }
      bytes.set(chunk, this.size)
    }

    // 总长、头部长、前导 CRC 各占 4 字节，尾部为 4 字节消息 CRC。
    const frames: EventFrame[] = []
    let offset = 0
    while (size - offset >= 16) {
      const total = bytes.readUInt32BE(offset)
      if (total < 16) throw this.invalid()
      const headersLen = bytes.readUInt32BE(offset + 4)
      if (headersLen > total - 16) throw this.invalid()
      if (size - offset < total) break
      const headersStart = offset + 12
      const payloadStart = headersStart + headersLen
      const payloadEnd = offset + total - 4
      frames.push({
        headers: headersLen ? parseHeaders(bytes.subarray(headersStart, payloadStart)) : {},
        payload: bytes.subarray(payloadStart, payloadEnd)
      })
      offset += total
    }

    // 已交给调用方的帧持有字节视图，后续写入不能覆盖。
    this.size = size - offset
    this.buffer = !this.size ? EMPTY_BUFFER : offset ? bytes.subarray(offset, size) : bytes
    return frames
  }
}

/** 按网络块读取，逐帧同步分发。解码或业务回调失败时取消上游读取。 */
export async function readEventStream(
  body: ReadableStream<Uint8Array>,
  invalid: () => Error,
  onFrame: (frame: EventFrame) => void
): Promise<void> {
  const reader = body.getReader()
  const decoder = new EventStreamDecoder(invalid)
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      for (const frame of decoder.push(value)) onFrame(frame)
    }
    if (decoder.incomplete) throw invalid()
  } catch (error) {
    await reader.cancel().catch(() => undefined)
    throw error
  } finally {
    reader.releaseLock()
  }
}

export function jsonOf(payload: Buffer): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(payload.toString('utf8'))
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}
