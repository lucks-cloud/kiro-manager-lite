/**
 * 只扫描新到的字节。透传时先交给客户端，需过滤用量时逐事件决定是否转发。
 * 跨块事件才分配暂存区。超大事件跳过统计、原样转发，遇到下一条事件恢复解析。
 */
export class RelaySse {
  private partial?: Buffer
  private size = 0
  private emptyLine = true
  private overflow = false

  constructor(
    private readonly filter: boolean,
    private readonly maxBytes: number,
    private readonly inspect: (event: string) => boolean
  ) {}

  *push(chunk: Uint8Array): Generator<Uint8Array> {
    if (!this.filter) yield chunk
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)
    let start = 0
    let offset = 0
    while (offset < bytes.length) {
      const lf = bytes.indexOf(10, offset)
      const end = lf < 0 ? bytes.length : lf
      // CR 和 LF 可以落在不同的网络块。
      if (end > offset && !(end === offset + 1 && bytes[offset] === 13)) this.emptyLine = false
      if (lf < 0) break
      offset = lf + 1
      if (this.emptyLine) {
        const part = start === 0 && offset === bytes.length ? bytes : bytes.subarray(start, offset)
        const visible = this.take(part, true)
        if (visible) yield visible
        start = offset
      }
      this.emptyLine = true
    }
    if (start < bytes.length) {
      const visible = this.take(bytes.subarray(start), false)
      if (visible) yield visible
    }
  }

  /** 包括无结尾空行的最后一条用量事件。 */
  finish(): Buffer | undefined {
    return this.size ? this.take(Buffer.alloc(0), true) : undefined
  }

  private take(part: Buffer, complete: boolean): Buffer | undefined {
    const total = this.size + part.length
    if (this.overflow || total > this.maxBytes) {
      this.overflow = !complete
      const pending = this.partial?.subarray(0, this.size)
      this.partial = undefined
      this.size = 0
      if (this.filter) return pending ? Buffer.concat([pending, part], total) : part
      return
    }

    let raw = part
    if (!complete || this.partial) {
      if (!this.partial || this.partial.length < total) {
        const capacity = Math.min(this.maxBytes, Math.max(256, total, this.size * 2))
        const buffer = Buffer.allocUnsafe(capacity)
        this.partial?.copy(buffer, 0, 0, this.size)
        this.partial = buffer
      }
      part.copy(this.partial, this.size)
      this.size = total
      if (!complete) return
      raw = this.partial.subarray(0, total)
      this.partial = undefined
      this.size = 0
    }
    const hide = this.inspect(raw.toString('utf8'))
    return this.filter && !hide ? raw : undefined
  }
}
