import type { IncomingMessage } from 'http'

/** 本地反代与 API 反代分别指定请求上限和错误文案。 */
export function readProxyBody(req: IncomingMessage, limit: number, tooLarge: () => string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const receive = (chunk: Buffer): void => {
      size += chunk.length
      if (size > limit) {
        req.off('data', receive)
        chunks.length = 0
        reject(new Error(tooLarge()))
        req.resume()
        return
      }
      chunks.push(chunk)
    }
    req.on('data', receive)
    req.once('end', () => {
      req.off('data', receive)
      if (size > limit) return
      resolve(chunks.length === 1 && chunks[0] ? chunks[0] : Buffer.concat(chunks, size))
      chunks.length = 0
    })
    req.once('error', reject)
  })
}
