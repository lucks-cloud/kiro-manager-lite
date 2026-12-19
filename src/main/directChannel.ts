// 直连客户端通道：加密传输。
//
// 用后端静态 X25519 公钥（经 /v1/mode 获取、由后端域名的 TLS 证书背书）做临时 ECDH，
// 每次连接协商出 AES-256-GCM 会话密钥（两个方向各一把），对发往 Kiro 的 HTTP 请求和回传的
// 响应分帧加密，线路上只有密文。公共客户端里不内置共享密钥，每次连接的会话密钥都是临时协商的。
// 连接器把本通道当作「到 Kiro 的 socket」交给 undici / node https：它们写入的 HTTP 请求
// 由本通道加密后发往后端，后端加密回传的响应在此解密后再交给它们。
import { Duplex } from 'node:stream'
import type { Socket } from 'node:net'
import { createCipheriv, createDecipheriv, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync } from 'node:crypto'

const INFO = Buffer.from('kiro-direct-v1 handshake')
const MAX_FRAME = 1 << 20

function importPublic(raw: Buffer): ReturnType<typeof createPublicKey> {
  if (raw.length !== 32) throw new Error('Invalid server key')
  return createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: raw.toString('base64url') }, format: 'jwk' })
}

function nonce(counter: bigint): Buffer {
  const buf = Buffer.alloc(12)
  buf.writeBigUInt64BE(counter, 4)
  return buf
}

/** 解析后端经 /v1/mode 返回的 base64url 公钥。无效时抛错，调用方据此判定不可用。 */
export function parseServerKey(value: unknown): Buffer {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) throw new Error('Invalid direct key')
  const raw = Buffer.from(value, 'base64url')
  if (raw.length !== 32) throw new Error('Invalid direct key')
  return raw
}

/**
 * 在已完成 101 的直连隧道之上建立加密 Duplex。先发送客户端临时公钥，随后双向分帧加解密。
 * 返回值被当作普通 socket：写入的 HTTP 请求加密后发往后端，读到的是后端加密回传、在此解密后的响应。
 */
export function createClientChannel(tunnel: Socket, serverRaw: Buffer): Duplex {
  const eph = generateKeyPairSync('x25519')
  const ephRaw = Buffer.from((eph.publicKey.export({ format: 'jwk' }) as { x: string }).x, 'base64url')
  const shared = diffieHellman({ privateKey: eph.privateKey, publicKey: importPublic(serverRaw) })
  const okm = Buffer.from(hkdfSync('sha256', shared, Buffer.alloc(0), INFO, 64))
  const c2s = okm.subarray(0, 32)
  const s2c = okm.subarray(32, 64)

  let sendCounter = 0n
  let recvCounter = 0n
  let pending: Buffer = Buffer.alloc(0)

  const channel = new Duplex({
    write(chunk: Buffer, _enc, callback) {
      try {
        let flushed = true
        for (let offset = 0; offset < chunk.length || (offset === 0 && chunk.length === 0); offset += 65536) {
          const slice = chunk.subarray(offset, offset + 65536)
          const cipher = createCipheriv('aes-256-gcm', c2s, nonce(sendCounter++))
          const body = Buffer.concat([cipher.update(slice), cipher.final()])
          const tag = cipher.getAuthTag()
          const frame = Buffer.allocUnsafe(4 + body.length + 16)
          frame.writeUInt32BE(body.length + 16, 0)
          body.copy(frame, 4)
          tag.copy(frame, 4 + body.length)
          flushed = tunnel.write(frame)
          if (chunk.length === 0) break
        }
        if (flushed) callback()
        else tunnel.once('drain', () => callback())
      } catch (error) {
        callback(error as Error)
      }
    },
    read() {
      tunnel.resume()
    },
    final(callback) {
      tunnel.end()
      callback()
    },
    destroy(error, callback) {
      tunnel.destroy(error ?? undefined)
      callback(error)
    }
  }) as Duplex & Record<string, unknown>

  tunnel.on('data', (chunk: Buffer) => {
    pending = pending.length ? Buffer.concat([pending, chunk]) : chunk
    try {
      while (pending.length >= 4) {
        const length = pending.readUInt32BE(0)
        if (length < 16 || length > MAX_FRAME) throw new Error('Bad frame length')
        if (pending.length < 4 + length) break
        const frame = pending.subarray(4, 4 + length)
        const decipher = createDecipheriv('aes-256-gcm', s2c, nonce(recvCounter++))
        decipher.setAuthTag(frame.subarray(length - 16))
        const plain = Buffer.concat([decipher.update(frame.subarray(0, length - 16)), decipher.final()])
        pending = pending.subarray(4 + length)
        if (!channel.push(plain)) tunnel.pause()
      }
    } catch (error) {
      channel.destroy(error as Error)
    }
  })
  tunnel.once('end', () => channel.push(null))
  tunnel.once('error', (error: Error) => channel.destroy(error))
  tunnel.once('close', () => { if (!channel.destroyed) channel.destroy() })

  // undici / node https 期望 socket 具备这些方法；全部代理给底层隧道。
  channel.setTimeout = (ms: number, fn?: () => void) => { tunnel.setTimeout(ms, fn); return channel }
  channel.setNoDelay = () => { tunnel.setNoDelay?.(true); return channel }
  channel.setKeepAlive = () => channel
  channel.ref = () => { tunnel.ref(); return channel }
  channel.unref = () => { tunnel.unref(); return channel }

  // 先送临时公钥，后端据此与自身私钥协商同一会话密钥。
  tunnel.write(ephRaw)
  return channel
}
