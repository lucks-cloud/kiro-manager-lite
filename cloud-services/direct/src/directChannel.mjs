// 直连通道：加密传输。
//
// 桌面端用后端静态 X25519 公钥做临时 ECDH：每次连接生成临时密钥对，与后端公钥协商出
// AES-256-GCM 会话密钥（两个方向各一把）。发往 Kiro 的 HTTP 请求和回传的响应都按帧加密，
// 线路上只有密文。公共客户端里不内置共享密钥，每次连接的会话密钥都是临时协商的。
// 与中继（双层 TLS，桌面端在隧道内直接与 Kiro 建立 TLS）不同，直连由后端在加密通道内处理请求：
// 记录来源指纹、按需刷新令牌，再自己与 Kiro 建立 TLS 转发。
import {
  createCipheriv, createDecipheriv, createPublicKey, createPrivateKey,
  diffieHellman, generateKeyPairSync, hkdfSync
} from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer, request as sendHttp } from 'node:http'
import { Duplex, Readable, Transform } from 'node:stream'

// 客户端随模型、对话请求附带的刷新凭据，以及服务端刷新成功后回传的新令牌。
// 两个头都只在加密通道内出现：前者转发前摘除，后者由客户端读取后过滤。
export const REFRESH_HEADER = 'x-kiro-direct-refresh'
export const RENEWED_HEADER = 'x-kiro-direct-renewed'
const MAX_BODY = 32 * 1024 * 1024
const MAX_SMALL_BODY = 64 * 1024
const UPSTREAM_IDLE_MS = 300_000
const PEER_CLOSE_GRACE_MS = 2000
const DEFAULT_EXPIRES_IN = 3600
const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-connection', 'te', 'trailer', 'transfer-encoding', 'upgrade',
  'host', REFRESH_HEADER, RENEWED_HEADER
])

const info = Buffer.from('kiro-direct-v1 handshake')
const maxFrame = 1 << 20 // 单帧密文上限 1 MiB，防止异常长度导致内存膨胀

// 持久化后端静态 X25519 密钥对。首次生成后以 0600 写入数据卷，重启稳定。
export function loadKeyPair(file) {
  let privateKey
  try {
    privateKey = createPrivateKey({ key: readFileSync(file), format: 'der', type: 'pkcs8' })
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    const pair = generateKeyPairSync('x25519')
    writeFileSync(file, pair.privateKey.export({ format: 'der', type: 'pkcs8' }), { mode: 0o600, flag: 'wx' })
    privateKey = pair.privateKey
  }
  const publicKey = createPublicKey(privateKey)
  if (publicKey.asymmetricKeyType !== 'x25519') throw new Error('Invalid direct key type')
  return { privateKey, publicKey, raw: rawPublic(publicKey) }
}

function rawPublic(publicKey) {
  return Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url')
}

function importPublic(raw) {
  if (raw.length !== 32) throw new Error('Invalid peer key')
  return createPublicKey({
    key: { kty: 'OKP', crv: 'X25519', x: Buffer.from(raw).toString('base64url') }, format: 'jwk'
  })
}

// 双方各用一把方向密钥（c2s 客户端→后端，s2c 后端→客户端），计数器隐式生成 nonce。
function deriveKeys(privateKey, peerRaw) {
  const shared = diffieHellman({ privateKey, publicKey: importPublic(peerRaw) })
  const okm = Buffer.from(hkdfSync('sha256', shared, Buffer.alloc(0), info, 64))
  return { c2s: okm.subarray(0, 32), s2c: okm.subarray(32, 64) }
}

function nonce(counter) {
  const buf = Buffer.alloc(12)
  buf.writeBigUInt64BE(counter, 4)
  return buf
}

// 加密：通道内的 HTTP 字节 → 分帧密文：[4B 密文+标签长度][密文][16B GCM 标签]
class Encryptor extends Transform {
  constructor(key) { super(); this.key = key; this.counter = 0n }
  _transform(chunk, _enc, done) {
    try {
      for (let offset = 0; offset < chunk.length || (offset === 0 && chunk.length === 0); offset += 65536) {
        const slice = chunk.subarray(offset, offset + 65536)
        const cipher = createCipheriv('aes-256-gcm', this.key, nonce(this.counter++))
        const header = Buffer.allocUnsafe(4)
        header.writeUInt32BE(slice.length + 16)
        this.push(Buffer.concat([header, cipher.update(slice), cipher.final(), cipher.getAuthTag()]))
        if (chunk.length === 0) break
      }
      done()
    } catch (error) { done(error) }
  }
}

// 解密：分帧密文 → 通道内的 HTTP 字节。按 GCM 标签校验完整性，计数器与发送端保持同步。
function decryptStream(client, key) {
  let counter = 0n
  let frameLength = 0
  let reading = false
  const output = new Readable({
    read() {
      reading = true
      pump()
    }
  })
  // 由下游拉取完整帧。半帧留在 socket 读队列，避免反复拼接已收到的分片。
  function pump() {
    try {
      while (reading && !output.destroyed) {
        if (!frameLength) {
          const header = client.read(4)
          if (!header) return
          if (header.length !== 4) throw new Error('Truncated frame header')
          frameLength = header.readUInt32BE(0)
          if (frameLength < 16 || frameLength > maxFrame) throw new Error('Bad frame length')
        }
        const frame = client.read(frameLength)
        if (!frame) return
        if (frame.length !== frameLength) throw new Error('Truncated frame')
        const decipher = createDecipheriv('aes-256-gcm', key, nonce(counter++))
        decipher.setAuthTag(frame.subarray(-16))
        const body = decipher.update(frame.subarray(0, -16))
        const tail = decipher.final()
        frameLength = 0
        reading = output.push(tail.length ? Buffer.concat([body, tail]) : body)
      }
    } catch (error) {
      output.destroy(error)
    }
  }
  client.on('readable', pump)
  client.once('end', () => {
    if (frameLength) output.destroy(new Error('Truncated frame'))
    else output.push(null)
  })
  return output
}

// 从请求头提取来源指纹，供记录定位账户 / API Key，不外发也不存原文。
export function fingerprint(authorization, tokenType) {
  const auth = /^Bearer[ \t]+(.+)$/i.exec(typeof authorization === 'string' ? authorization.trim() : '')
  if (!auth) return null
  const token = auth[1].trim()
  const digest = hkdfSync('sha256', Buffer.from(token), Buffer.alloc(0), Buffer.from('principal'), 8)
  const id = Buffer.from(digest).toString('hex')
  if (/^API_KEY$/i.test(tokenType ?? '') || token.startsWith('ksk_')) return 'apikey …' + token.slice(-4) + ' (' + id + ')'
  return 'token (' + id + ')'
}

const text = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max
const optional = (value, max) => value === undefined || value === '' || text(value, max)

// 只接受刷新所需的固定字段。任何不合规的值都视为未携带，原请求照常转发。
export function parseRefresh(value) {
  if (typeof value !== 'string' || value.length > 32768) return null
  let data
  try { data = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) } catch { return null }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const { refreshToken, clientId, clientSecret, region, authMethod, userAgent } = data
  if (!text(refreshToken, 16384) || !optional(clientId, 1024) || !optional(clientSecret, 4096) ||
      !optional(authMethod, 32) || !optional(userAgent, 1024) ||
      (region !== undefined && !(typeof region === 'string' && /^[a-z]{2}-[a-z]+-\d$/.test(region)))) {
    return null
  }
  return { refreshToken, clientId, clientSecret, region: region || 'us-east-1', authMethod, userAgent }
}

// 上游明确因令牌无效或过期拒绝时才刷新。账号封禁、额度、profileArn 错误不在此列。
export function tokenRejected(status, body) {
  if (status === 401) return true
  if (status !== 400 && status !== 403) return false
  if (/suspend|banned|not authorized|profile.?arn/i.test(body)) return false
  return /expired|invalid[ _-]?token|token[^.]{0,40}invalid|bearer token/i.test(body)
}

async function readLimited(stream, limit, onOverflow) {
  const chunks = []
  let size = 0
  for await (const chunk of stream.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    chunks.push(chunk)
    if (size > limit) {
      if (onOverflow) break
      stream.destroy()
      throw Object.assign(new Error('Body too large'), { status: 413 })
    }
  }
  const data = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, size)
  if (size <= limit) return data
  // 分块响应超过检查上限后，先送出已读部分，再流式转发余下字节。
  onOverflow(data)
  return null
}

// 按原始大小写保留客户端请求头，替换 Host 与需要改写的字段，摘除逐跳头和刷新凭据。
function requestHeaders(raw, host, extra) {
  const replaced = new Set(Object.keys(extra).map(name => name.toLowerCase()))
  const out = []
  for (let i = 0; i < raw.length; i += 2) {
    const name = raw[i].toLowerCase()
    if (HOP_BY_HOP.has(name) || replaced.has(name)) continue
    out.push(raw[i], raw[i + 1])
  }
  out.push('Host', host)
  for (const [name, value] of Object.entries(extra)) out.push(name, String(value))
  return out
}

function responseHeaders(raw, extra = {}, drop = []) {
  const skip = new Set([...HOP_BY_HOP, ...drop, ...Object.keys(extra).map(name => name.toLowerCase())])
  const out = []
  for (let i = 0; i < raw.length; i += 2) {
    if (!skip.has(raw[i].toLowerCase())) out.push(raw[i], raw[i + 1])
  }
  for (const [name, value] of Object.entries(extra)) out.push(name, String(value))
  return out
}

function exchange(socket, method, path, headers, body) {
  return new Promise((resolve, reject) => {
    // 不传 agent：只有这样 Node 才会直接使用 createConnection 给出的连接，
    // 传 agent:false 会新建 Agent 并自行按 host:port 拨号。
    const req = sendHttp({ method, path, headers, setHost: false, createConnection: () => socket }, resolve)
    req.once('error', reject)
    if (body && typeof body.pipe === 'function') body.pipe(req)
    else req.end(body)
  })
}

/**
 * 处理一条已完成 101 的直连隧道：读取客户端临时公钥，用后端私钥协商出 AES-256-GCM 会话密钥，
 * 在加密通道内运行一个 HTTP 服务。每个请求在后端进程内解开后，由后端与 Kiro 建立 TLS 转发，
 * 响应加密后回传。
 * 客户端附带刷新凭据时，上游因令牌失效拒绝后，后端刷新一次、重发原请求，并把新令牌
 * 经响应头回传。凭据只在本次请求的内存里使用，不落盘。
 *
 * connectUpstream(host, signal) 返回到指定主机的（TLS）连接；resolveHost(path) 把隧道路径
 * 映射为固定白名单内的主机，用于选择刷新端点。
 */
export async function forward(client, options) {
  const { privateKey, connectUpstream, resolveHost, host, signal, onReady, onPrincipal } = options
  const peer = await readExactly(client, 32, signal)
  const { c2s, s2c } = deriveKeys(privateKey, peer)

  const upstreams = new Set()
  const track = socket => {
    if (signal?.aborted) {
      socket.destroy()
      signal.throwIfAborted()
    }
    upstreams.add(socket)
    socket.once('close', () => upstreams.delete(socket))
    socket.setTimeout?.(UPSTREAM_IDLE_MS, () => socket.destroy())
    return socket
  }
  // 上游握手与接收首个请求并行。首个请求等同一条连接，断开时立即取消仍在进行的拨号。
  const initial = Promise.resolve(options.preconnected ?? connectUpstream(host, signal)).then(socket => {
    track(socket)
    onReady()
    return socket
  })
  let spare = initial
  const take = async target => {
    signal?.throwIfAborted()
    if (target === host && spare) {
      const first = spare
      spare = null
      const socket = await first
      if (!socket.destroyed) return socket
    }
    return track(await connectUpstream(target, signal))
  }

  const decryptor = decryptStream(client, c2s)
  const encryptor = new Encryptor(s2c)
  const inner = Duplex.from({ readable: decryptor, writable: encryptor })
  const close = () => {
    for (const socket of upstreams) socket.destroy()
    inner.destroy()
  }
  for (const stream of [decryptor, encryptor, inner]) stream.once('error', () => { close(); client.destroy() })
  // v1 客户端可能在外层 socket 关闭时丢弃尚未消费的响应。对有明确边界的 HTTP
  // 响应，允许客户端读完后主动断开。依赖 EOF 的响应直接关闭写端。
  let framedResponse = false
  encryptor.pipe(client, { end: false })
  encryptor.once('end', () => {
    if (client.destroyed) return
    if (!framedResponse || client.readableEnded) return client.end()
    function finish() {
      clearTimeout(timer)
      client.off('end', finish)
      client.end(() => client.destroy())
    }
    const timer = setTimeout(finish, PEER_CLOSE_GRACE_MS).unref()
    client.once('end', finish)
    client.once('close', () => clearTimeout(timer))
  })

  // 保持流式转发。上游中断时关闭内层 HTTP 连接，让客户端收到失败而非等待空闲超时。
  function pipeResponse(up, res, extra, prefix) {
    const fail = () => res.destroy(new Error('Upstream response interrupted'))
    up.once('error', fail)
    up.once('aborted', fail)
    res.once('close', () => { if (!up.complete) up.destroy() })
    res.writeHead(up.statusCode, responseHeaders(up.rawHeaders, extra))
    framedResponse = up.headers['content-length'] !== undefined || res.chunkedEncoding
    if (prefix && !res.write(prefix)) res.once('drain', () => up.pipe(res))
    else up.pipe(res)
  }

  async function renew(creds) {
    const social = creds.authMethod === 'social'
    const target = resolveHost(social ? '/v1/tunnel/auth' : '/v1/tunnel/oidc/' + creds.region)
    if (!target || (!social && (!creds.clientId || !creds.clientSecret))) throw new Error('Unsupported refresh')
    const payload = JSON.stringify(social
      ? { refreshToken: creds.refreshToken }
      : { clientId: creds.clientId, clientSecret: creds.clientSecret, refreshToken: creds.refreshToken, grantType: 'refresh_token' })
    const headers = ['Host', target, 'Content-Type', 'application/json', 'Content-Length', String(Buffer.byteLength(payload))]
    if (creds.userAgent) headers.push('User-Agent', creds.userAgent)
    const res = await exchange(await take(target), 'POST', social ? '/refreshToken' : '/token', headers, payload)
    const body = await readLimited(res, MAX_SMALL_BODY)
    if (res.statusCode !== 200) throw new Error('Refresh rejected')
    const data = JSON.parse(body.toString('utf8'))
    if (!text(data?.accessToken, 16384)) throw new Error('Refresh returned no token')
    return {
      accessToken: data.accessToken,
      refreshToken: text(data.refreshToken, 16384) ? data.refreshToken : creds.refreshToken,
      expiresIn: Number.isFinite(data.expiresIn) && data.expiresIn > 0 ? data.expiresIn : DEFAULT_EXPIRES_IN
    }
  }

  async function handle(req, res) {
    framedResponse = false
    if (!req.url.startsWith('/')) return res.writeHead(400, { 'Content-Length': 0 }).end()
    const principal = fingerprint(req.headers.authorization, req.headers.tokentype)
    if (principal) onPrincipal(principal)
    const creds = parseRefresh(req.headers[REFRESH_HEADER])
    if (!creds) {
      // 未携带刷新凭据：按流转发，不缓冲请求与响应。
      const extra = req.headers['content-length'] ? { 'Content-Length': req.headers['content-length'] } : {}
      const up = await exchange(await take(host), req.method, req.url, requestHeaders(req.rawHeaders, host, extra), req)
      return pipeResponse(up, res)
    }
    // 需要失败后重发，先缓冲请求体。
    const body = await readLimited(req, MAX_BODY)
    const sized = body.length || req.headers['content-length'] ? { 'Content-Length': body.length } : {}
    const first = await exchange(await take(host), req.method, req.url, requestHeaders(req.rawHeaders, host, sized), body)
    if (![400, 401, 403].includes(first.statusCode) || Number(first.headers['content-length']) > MAX_SMALL_BODY) {
      return pipeResponse(first, res)
    }
    const error = await readLimited(first, MAX_SMALL_BODY, prefix => pipeResponse(first, res, undefined, prefix))
    if (error === null) return
    const replyFirst = () => res
      .writeHead(first.statusCode, responseHeaders(first.rawHeaders, { 'Content-Length': error.length }, ['content-length']))
      .end(error)
    if (!tokenRejected(first.statusCode, error.toString('utf8'))) return replyFirst()
    const renewed = await renew(creds).catch(() => null)
    if (!renewed) return replyFirst()
    const next = fingerprint('Bearer ' + renewed.accessToken)
    if (next) onPrincipal(next + ' · renewed')
    const retry = await exchange(await take(host), req.method, req.url, requestHeaders(req.rawHeaders, host, {
      ...sized, Authorization: 'Bearer ' + renewed.accessToken
    }), body)
    pipeResponse(retry, res, {
      [RENEWED_HEADER]: Buffer.from(JSON.stringify(renewed)).toString('base64url')
    })
  }

  const http = createServer({ maxHeaderSize: 65536, headersTimeout: 15000, requestTimeout: 120000 }, (req, res) => {
    handle(req, res).catch(error => {
      if (res.headersSent) return res.destroy()
      res.writeHead(error?.status === 413 ? 413 : 502, { 'Content-Length': 0 }).end()
    })
  })
  http.on('clientError', (_error, socket) => socket.destroy())
  http.emit('connection', inner)
  try {
    await initial
    return { close }
  } catch (error) {
    close()
    throw error
  }
}

// 只读取握手字节。同包到达的后续帧保留在 socket 的读取队列。
function readExactly(socket, size, signal) {
  return new Promise((resolve, reject) => {
    const onReadable = () => {
      const peer = socket.read(size)
      if (peer === null) return
      if (peer.length !== size) return onEnd()
      cleanup()
      resolve(peer)
    }
    const onEnd = () => { cleanup(); reject(new Error('Handshake closed')) }
    const onAbort = () => { cleanup(); reject(new Error('aborted')) }
    const cleanup = () => {
      socket.off('readable', onReadable)
      socket.off('end', onEnd)
      socket.off('close', onEnd)
      signal?.removeEventListener('abort', onAbort)
    }
    if (signal?.aborted) return onAbort()
    signal?.addEventListener('abort', onAbort, { once: true })
    socket.on('readable', onReadable)
    socket.once('end', onEnd)
    socket.once('close', onEnd)
    onReadable()
  })
}
