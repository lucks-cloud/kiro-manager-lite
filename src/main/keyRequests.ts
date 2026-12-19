import { createHash } from 'crypto'
import { networkRevision } from './net'

/** 按密钥、区域和实际请求用途区分。缓存索引不保留密钥明文。 */
export function keyRequestId(key: string, region: string, ...scope: (string | boolean)[]): string {
  const digest = createHash('sha256').update(key).digest('hex')
  return JSON.stringify([digest, region, networkRevision, ...scope])
}

/** 每类只读查询使用独立的表，成功或失败都立即释放。对话请求不合并。 */
export function sharePendingQueries<T>() {
  const pending = new Map<string, Promise<T>>()
  return (id: string, query: () => Promise<T>): Promise<T> => {
    const running = pending.get(id)
    if (running) return running
    const task = query().finally(() => pending.delete(id))
    pending.set(id, task)
    return task
  }
}
