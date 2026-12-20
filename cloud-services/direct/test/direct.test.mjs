import assert from 'node:assert/strict'
import { test } from 'node:test'
import { once } from 'node:events'
import { PassThrough } from 'node:stream'
import { setImmediate as tick, setTimeout as delay } from 'node:timers/promises'
import { createServer as createHttpServer, request } from 'node:http'
import { connect } from 'node:net'
import { createCipheriv, createDecipheriv, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDirectService } from '../src/direct.mjs'
import { loadKeyPair, parseRefresh, tokenRejected, REFRESH_HEADER, RENEWED_HEADER } from '../src/directChannel.mjs'
import { target } from '../src/server.mjs'

const INFO = Buffer.from('kiro-direct-v1 handshake')

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}

function nonce(counter) {
  const buf = Buffer.alloc(12)
  buf.writeBigUInt64BE(counter, 4)
  return buf
}

// 测试用客户端：按 directChannel 的握手与分帧实现客户端一侧，用后端公钥协商 AES-256-GCM 会话密钥，
// 验证经加密通道发出的请求能被后端处理并转发到上游。
function clientChannel(serverRaw) {
  const eph = generateKeyPairSync('x25519')
  const ephRaw = Buffer.from(eph.publicKey.export({ format: 'jwk' }).x, 'base64url')
  const peer = createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: serverRaw.toString('base64url') }, format: 'jwk' })
  const okm = Buffer.from(hkdfSync('sha256', diffieHellman({ privateKey: eph.privateKey, publicKey: peer }), Buffer.alloc(0), INFO, 64))
  const c2s = okm.subarray(0, 32)
  const s2c = okm.subarray(32, 64)
  let sendCounter = 0n
  let recvCounter = 0n
  let pending = Buffer.alloc(0)
  return {
    ephRaw,
    seal(data) {
      const cipher = createCipheriv('aes-256-gcm', c2s, nonce(sendCounter++))
      const body = Buffer.concat([cipher.update(data), cipher.final()])
      const tag = cipher.getAuthTag()
      const length = Buffer.alloc(4)
      length.writeUInt32BE(body.length + 16)
      return Buffer.concat([length, body, tag])
    },
    open(chunk) {
      pending = Buffer.concat([pending, chunk])
      const out = []
      while (pending.length >= 4) {
        const length = pending.readUInt32BE(0)
        if (pending.length < 4 + length) break
        const frame = pending.subarray(4, 4 + length)
        const decipher = createDecipheriv('aes-256-gcm', s2c, nonce(recvCounter++))
        decipher.setAuthTag(frame.subarray(length - 16))
        out.push(Buffer.concat([decipher.update(frame.subarray(0, length - 16)), decipher.final()]))
        pending = pending.subarray(4 + length)
      }
      return Buffer.concat(out)
    }
  }
}

function keyPair() {
  const dir = mkdtempSync(join(tmpdir(), 'direct-'))
  return loadKeyPair(join(dir, 'direct.key'))
}

test('direct host list must be explicit domain names', () => {
  const keys = keyPair()
  for (const value of [undefined, '', 'https://example.org', '*.example.org', 'a.example,', 'a.example/path']) {
    assert.throws(() => createDirectService(null, value, { keys }), /Invalid direct domain/)
  }
})

test('exposes mode and public key, and rejects wrong host, mode or operation before connecting', async t => {
  const keys = keyPair()
  let upstreams = 0
  const relay = createRelayStub()
  const service = createDirectService(relay, 'direct.example.org,direct.example.net,private.example.org', {
    admin: relay.admin, target, keys,
    makeUpstream: async () => { upstreams++; throw new Error("must not connect") }
  })
  const port = await listen(service)
  t.after(() => { service.interrupt(); service.close() })

  const health = await (await fetch('http://127.0.0.1:' + port + '/healthz')).json()
  assert.deepEqual(health, { ok: true, protocol: 'kiro-direct-v1', mode: 'direct-v1' })
  const mode = await (await fetch('http://127.0.0.1:' + port + '/v1/mode')).json()
  assert.equal(mode.mode, 'direct')
  assert.equal(mode.protocol, 'kiro-direct-v1')
  assert.equal(Buffer.from(mode.key, 'base64url').length, 32)

  // 非白名单域名、未带 operation、非法隧道路径都应在建立上游前被拒。
  assert.equal(await upgradeStatus(port, 'unlisted.example.com', 'models'), 400)
  assert.equal(await upgradeStatus(port, 'direct.example.org', undefined), 400)
  assert.equal(await upgradeStatus(port, 'direct.example.org', 'models', '/v1/tunnel/bogus'), 400)
  assert.equal(await upgradeStatus(port, 'direct.example.org', 'models', '/v1/tunnel/management/us-east-1', 'kiro-tls-v1'), 400)
  assert.equal(upstreams, 0)
})

test('a stopped service refuses tunnels with 503 and closes open ones, while health and mode stay available', async t => {
  const keys = keyPair()
  let upstreams = 0
  let running = true
  const stops = new Set()
  const relay = createRelayStub()
  Object.defineProperty(relay.admin, 'running', { get: () => running })
  relay.admin.onStop = callback => { stops.add(callback); return () => stops.delete(callback) }
  const service = createDirectService(relay, 'direct.example.org', {
    admin: relay.admin, target, keys,
    makeUpstream: async () => { upstreams++; throw new Error('must not connect') }
  })
  const port = await listen(service)
  t.after(() => { service.interrupt(); service.close() })

  const open = await upgrade(port, 'direct.example.org', 'models')
  const closed = once(open, 'close')
  open.resume()
  running = false
  for (const stop of stops) stop()
  await closed

  const refused = await new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: '/v1/tunnel/management/us-east-1',
      headers: { Host: 'direct.example.org', Connection: 'Upgrade', Upgrade: 'kiro-direct-v1', 'X-Kiro-Operation': 'models' } })
    req.on('error', reject)
    req.on('response', res => { res.resume(); resolve(res) })
    req.on('upgrade', () => reject(new Error('expected 503')))
    req.end()
  })
  assert.equal(refused.statusCode, 503)
  assert.equal(refused.headers['x-kiro-service'], 'stopped')
  assert.equal((await fetch('http://127.0.0.1:' + port + '/healthz')).status, 200)
  assert.equal((await (await fetch('http://127.0.0.1:' + port + '/v1/mode')).json()).mode, 'direct')

  running = true
  assert.equal(await upgradeStatus(port, 'direct.example.org', 'models'), 101)
  assert.equal(upstreams, 0)
  // 关闭服务后取消订阅，后台再停止也不会回调已关闭的实例。
  service.closeAllConnections()
  await new Promise(resolve => service.close(resolve))
  assert.equal(stops.size, 0)
})

test('a v1 connection test waits for the target and opens it only once', { timeout: 5000 }, async t => {
  const keys = keyPair()
  const relay = createRelayStub()
  const started = Promise.withResolvers()
  const handshake = Promise.withResolvers()
  const ready = Promise.withResolvers()
  const targetSocket = new PassThrough()
  let dials = 0
  const service = createDirectService(relay, 'direct.example.org', {
    target, keys, admin: { begin: () => ({ ready: ready.resolve, end() {} }) },
    async makeUpstream() {
      dials++
      if (dials === 1) {
        started.resolve('dial')
        return handshake.promise
      }
      return targetSocket
    }
  })
  const port = await listen(service)
  t.after(() => { service.interrupt(); service.close() })

  const result = upgradeStatus(port, 'direct.example.org', 'test')
  assert.equal(await Promise.race([started.promise, result]), 'dial')
  handshake.reject(new Error('upstream unavailable'))
  assert.equal(await result, 502)
  const socket = await upgrade(port, 'direct.example.org', 'test')
  t.after(() => socket.destroy())
  assert.equal(dials, 2)
  socket.write(clientChannel(keys.raw).ephRaw)
  await ready.promise
  assert.equal(dials, 2)
  assert.equal(targetSocket.readableLength, 0)
  const closed = once(targetSocket, 'close')
  socket.destroy()
  await closed
})

test('closing the client cancels an upstream handshake even with a queued request', { timeout: 5000 }, async t => {
  const keys = keyPair()
  const started = Promise.withResolvers()
  const service = createDirectService(createRelayStub(), 'direct.example.org', {
    target, keys,
    async makeUpstream(_host, _proxy, signal) {
      started.resolve(signal)
      await once(signal, 'abort')
      signal.throwIfAborted()
    }
  })
  const port = await listen(service)
  t.after(() => { service.interrupt(); service.close() })
  const socket = await upgrade(port, 'direct.example.org', 'models')
  t.after(() => socket.destroy())
  const client = clientChannel(keys.raw)
  socket.write(Buffer.concat([client.ephRaw, client.seal(Buffer.from('GET /fixture HTTP/1.1\r\nHost: example.org\r\n\r\n'))]))
  const signal = await started.promise
  const aborted = once(signal, 'abort')
  socket.destroy()
  await aborted
})

test('a split key, a split length and coalesced v1 frames preserve the body', { timeout: 5000 }, async t => {
  const { port, upstream, keys } = await setup(t)
  const client = clientChannel(keys.raw)
  const socket = await upgrade(port, 'direct.example.org', 'import')
  t.after(() => socket.destroy())
  const body = '0123456789ABCDEF'.repeat(4096)
  const header = client.seal(Buffer.from('POST /echo HTTP/1.1\r\nHost: example.org\r\nContent-Length: ' + body.length + '\r\n\r\n'))
  const packet = Buffer.concat([client.ephRaw, header, client.seal(Buffer.from(body))])
  let offset = 0
  for (const next of [7, 34, 35, 620, 16384, packet.length - 1, packet.length]) {
    socket.write(packet.subarray(offset, next))
    offset = next
    await tick()
  }
  let reply = ''
  for await (const chunk of socket) {
    reply += client.open(chunk)
    if (reply.endsWith('\r\n\r\nok')) break
  }
  assert.match(reply, /^HTTP\/1\.1 200/)
  assert.equal(upstream.calls.length, 1)
  assert.equal(upstream.calls[0].body, body)
})

test('a length-delimited v1 reply allows a slow client to drain, then releases a silent client', { timeout: 5000 }, async t => {
  const { port, keys } = await setup(t)
  const client = clientChannel(keys.raw)
  const socket = await upgrade(port, 'direct.example.org', 'models')
  t.after(() => socket.destroy())
  const received = Promise.withResolvers()
  const closed = once(socket, 'close')
  let reply = ''
  socket.on('data', chunk => {
    reply += client.open(chunk)
    if (reply.endsWith('\r\n\r\nok')) received.resolve()
  })
  socket.write(client.ephRaw)
  socket.write(client.seal(Buffer.from('GET /echo HTTP/1.1\r\nHost: example.org\r\nConnection: close\r\n\r\n')))
  await received.promise
  await delay(20)
  assert.equal(socket.readableEnded, false)
  await closed
})

test('an interrupted upstream body closes the downstream without replay', { timeout: 5000 }, async t => {
  const { port, upstream, keys } = await setup(t)
  const client = clientChannel(keys.raw)
  const socket = await upgrade(port, 'direct.example.org', 'chat')
  t.after(() => socket.destroy())
  socket.write(client.ephRaw)
  socket.write(client.seal(Buffer.from('GET /partial HTTP/1.1\r\nHost: example.org\r\n\r\n')))
  const closed = once(socket, 'close')
  const first = Promise.withResolvers()
  let reply = ''
  socket.on('data', chunk => {
    reply += client.open(chunk)
    if (reply.endsWith('first')) first.resolve()
  })
  await first.promise
  assert.match(reply, /^HTTP\/1\.1 200/)
  upstream.interrupt()
  await closed
  assert.equal(upstream.calls.length, 1)
})

test('handles a request sent over the encrypted channel, forwards it upstream and records the key fingerprint', async t => {
  const { port, seen, upstream } = await setup(t)
  const reply = await roundTrip(port, 'models', '/v1/tunnel/management/us-east-1', [
    'GET /List-Available-Models HTTP/1.1',
    'Host: management.us-east-1.kiro.dev',
    'Authorization: Bearer ksk_test1234wxyz',
    'Tokentype: API_KEY'
  ])
  assert.equal(reply.status, 200)
  assert.equal(reply.body, 'ok')
  assert.equal(upstream.calls.length, 1)
  const [call] = upstream.calls
  assert.equal(call.host, 'management.us-east-1.kiro.dev')
  assert.equal(call.method, 'GET')
  assert.equal(call.url, '/List-Available-Models')
  assert.equal(call.headers.authorization, 'Bearer ksk_test1234wxyz')
  assert.equal(call.headers.tokentype, 'API_KEY')
  assert.equal(seen.operation, 'models')
  assert.match(seen.principals[0], /^apikey …wxyz \([0-9a-f]{16}\)$/)
})

const idcRefresh = { refreshToken: 'rt-old', clientId: 'cid', clientSecret: 'secret', region: 'us-east-1', authMethod: 'IdC' }
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')

test('rejections larger than the inspection limit are returned intact without replay', async t => {
  const { port, upstream } = await setup(t)
  const reply = await roundTrip(port, 'models', '/v1/tunnel/management/us-east-1', [
    'GET /large-rejection HTTP/1.1',
    'Host: management.us-east-1.kiro.dev',
    REFRESH_HEADER + ': ' + encode(idcRefresh)
  ])
  assert.equal(reply.status, 403)
  assert.equal(reply.body, 'x'.repeat(96 * 1024))
  assert.equal(upstream.calls.length, 1)
})

test('refreshes once when the token is rejected, retries the same request and returns the new tokens', async t => {
  const { port, seen, upstream } = await setup(t)
  const reply = await roundTrip(port, 'chat', '/v1/tunnel/q/us-east-1', [
    'POST /generateAssistantResponse HTTP/1.1',
    'Host: q.us-east-1.amazonaws.com',
    'Authorization: Bearer at-old',
    'Content-Type: application/json',
    REFRESH_HEADER + ': ' + encode(idcRefresh)
  ], '{"conversationState":{}}')

  assert.equal(reply.status, 200)
  assert.equal(reply.body, 'answer')
  assert.deepEqual(JSON.parse(Buffer.from(reply.headers[RENEWED_HEADER], 'base64url')), {
    accessToken: 'at-new', refreshToken: 'rt-new', expiresIn: 1800
  })
  // 原请求、刷新、重发，各一次；刷新凭据从不发往 Kiro / AWS。
  assert.deepEqual(upstream.calls.map(c => c.host + ' ' + c.url), [
    'q.us-east-1.amazonaws.com /generateAssistantResponse',
    'oidc.us-east-1.amazonaws.com /token',
    'q.us-east-1.amazonaws.com /generateAssistantResponse'
  ])
  assert.deepEqual(JSON.parse(upstream.calls[1].body), {
    clientId: 'cid', clientSecret: 'secret', refreshToken: 'rt-old', grantType: 'refresh_token'
  })
  assert.equal(upstream.calls[2].headers.authorization, 'Bearer at-new')
  assert.equal(upstream.calls[2].body, '{"conversationState":{}}')
  for (const call of upstream.calls) assert.equal(call.headers[REFRESH_HEADER], undefined)
  assert.equal(seen.principals.length, 2)
  assert.match(seen.principals[1], /^token \([0-9a-f]{16}\) · renewed$/)
})

test('social accounts refresh through the Kiro auth service', async t => {
  const { port, upstream } = await setup(t)
  const reply = await roundTrip(port, 'models', '/v1/tunnel/q/us-east-1', [
    'GET /ListAvailableModels HTTP/1.1',
    'Host: q.us-east-1.amazonaws.com',
    'Authorization: Bearer at-old',
    REFRESH_HEADER + ': ' + encode({ refreshToken: 'rt-social', authMethod: 'social', userAgent: 'fixture-ua' })
  ])
  assert.equal(reply.status, 200)
  assert.equal(upstream.calls[1].host, 'prod.us-east-1.auth.desktop.kiro.dev')
  assert.equal(upstream.calls[1].url, '/refreshToken')
  assert.equal(upstream.calls[1].headers['user-agent'], 'fixture-ua')
  assert.deepEqual(JSON.parse(upstream.calls[1].body), { refreshToken: 'rt-social' })
})

test('passes the original rejection through without credentials, on non-token errors or when refresh fails', async t => {
  const { port, upstream } = await setup(t)
  const chat = extra => roundTrip(port, 'chat', '/v1/tunnel/q/us-east-1', [
    'POST /generateAssistantResponse HTTP/1.1',
    'Host: q.us-east-1.amazonaws.com',
    ...extra
  ], '{}')

  const plain = await chat(['Authorization: Bearer at-old'])
  assert.equal(plain.status, 403)
  assert.match(plain.body, /bearer token/)

  const profile = await chat(['Authorization: Bearer at-profile', REFRESH_HEADER + ': ' + encode(idcRefresh)])
  assert.equal(profile.status, 403)
  assert.match(profile.body, /not authorized/)

  const revoked = await chat(['Authorization: Bearer at-old', REFRESH_HEADER + ': ' + encode({ ...idcRefresh, refreshToken: 'rt-revoked' })])
  assert.equal(revoked.status, 403)
  assert.equal(revoked.headers[RENEWED_HEADER], undefined)

  assert.deepEqual(upstream.calls.map(c => c.url), [
    '/generateAssistantResponse', '/generateAssistantResponse', '/generateAssistantResponse', '/token'
  ])
})

test('refresh credentials and rejection patterns are strictly validated', () => {
  assert.equal(parseRefresh(undefined), null)
  assert.equal(parseRefresh('not-base64-json'), null)
  assert.equal(parseRefresh(encode({ refreshToken: '' })), null)
  assert.equal(parseRefresh(encode({ refreshToken: 'x', region: 'us-east-1.evil' })), null)
  assert.deepEqual(parseRefresh(encode({ refreshToken: 'x' })), {
    refreshToken: 'x', clientId: undefined, clientSecret: undefined, region: 'us-east-1', authMethod: undefined, userAgent: undefined
  })
  assert.equal(tokenRejected(401, ''), true)
  assert.equal(tokenRejected(403, '{"message":"The bearer token included in the request is invalid."}'), true)
  assert.equal(tokenRejected(400, '{"message":"Invalid token"}'), true)
  assert.equal(tokenRejected(403, '{"message":"Token has expired"}'), true)
  assert.equal(tokenRejected(403, '{"message":"User is not authorized"}'), false)
  assert.equal(tokenRejected(403, '{"reason":"account suspended, token invalid"}'), false)
  assert.equal(tokenRejected(429, 'expired'), false)
})

// 端到端辅助

// 假上游：按 Host 分发，模拟业务接口与两个刷新端点。所有连接都打到同一个本地 HTTP 服务。
async function setup(t) {
  const calls = []
  let interrupt
  const upstream = createHttpServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks).toString()
    const host = req.headers.host
    calls.push({ host, method: req.method, url: req.url, headers: req.headers, body })
    if (req.url === '/partial') {
      interrupt = () => res.destroy()
      res.writeHead(200, { 'Content-Length': 1024 }).write('first')
      return
    }
    const reply = (status, text) => res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) }).end(text)
    if (req.url === '/large-rejection') return reply(403, 'x'.repeat(96 * 1024))
    if (host.startsWith('oidc.') && req.url === '/token') {
      const { refreshToken } = JSON.parse(body)
      return refreshToken === 'rt-old'
        ? reply(200, JSON.stringify({ accessToken: 'at-new', refreshToken: 'rt-new', expiresIn: 1800 }))
        : reply(400, '{"error":"invalid_grant"}')
    }
    if (host === 'prod.us-east-1.auth.desktop.kiro.dev' && req.url === '/refreshToken') {
      return reply(200, JSON.stringify({ accessToken: 'at-new', expiresIn: 3600 }))
    }
    const auth = req.headers.authorization
    if (auth === 'Bearer at-old') return reply(403, '{"message":"The bearer token included in the request is invalid."}')
    if (auth === 'Bearer at-profile') return reply(403, '{"message":"User is not authorized to make this call."}')
    return reply(200, req.url === '/generateAssistantResponse' ? 'answer' : 'ok')
  })
  const upstreamPort = await listen(upstream)
  const keys = keyPair()
  const seen = { principals: [] }
  const relay = createRelayStub(seen)
  const service = createDirectService(relay, 'direct.example.org', {
    admin: relay.admin, target, keys,
    makeUpstream: async () => connect(upstreamPort, '127.0.0.1')
  })
  const port = await listen(service)
  t.after(() => {
    service.interrupt()
    service.close()
    upstream.closeAllConnections()
    upstream.close()
  })
  return { port, seen, keys, upstream: { calls, interrupt: () => interrupt() } }
}

// 经加密隧道发送一个原始 HTTP 请求，返回解密后解析出的响应。
async function roundTrip(port, operation, path, lines, body = '') {
  const serverRaw = Buffer.from((await (await fetch('http://127.0.0.1:' + port + '/v1/mode')).json()).key, 'base64url')
  const client = clientChannel(serverRaw)
  const socket = await upgrade(port, 'direct.example.org', operation, path)
  socket.write(client.ephRaw)
  const head = [...lines, ...(body ? ['Content-Length: ' + Buffer.byteLength(body)] : [])].join('\r\n')
  socket.write(client.seal(Buffer.from(head + '\r\n\r\n' + body)))
  try {
    return await new Promise((resolve, reject) => {
      let all = Buffer.alloc(0)
      socket.on('data', chunk => {
        all = Buffer.concat([all, client.open(chunk)])
        const end = all.indexOf('\r\n\r\n')
        if (end < 0) return
        const [status, ...rows] = all.subarray(0, end).toString().split('\r\n')
        const headers = Object.fromEntries(rows.map(row => {
          const at = row.indexOf(':')
          return [row.slice(0, at).toLowerCase(), row.slice(at + 1).trim()]
        }))
        const length = Number(headers['content-length'] ?? 0)
        if (all.length - end - 4 < length) return
        resolve({ status: Number(status.split(' ')[1]), headers, body: all.subarray(end + 4, end + 4 + length).toString() })
      })
      socket.on('error', reject)
      socket.setTimeout(5000, () => reject(new Error('timeout')))
    })
  } finally {
    socket.destroy()
  }
}

// 测试替身


function createRelayStub(seen = {}) {
  const admin = {
    proxy: null,
    begin(_domain, _path, _route, operation) {
      seen.operation = operation
      return {
        ready() {}, progress() {},
        principal(value) { seen.principal = value; seen.principals?.push(value) },
        end() {}
      }
    }
  }
  // 直连自行处理 healthz/mode/隧道，管理后台存根仅承接可能的 request/connect 与 close。
  return {
    admin, maxConnections: 512,
    emit(event, _req, res) { if (event === 'request' && res) res.writeHead(404).end() },
    close() {}
  }
}

function upgrade(port, host, operation, path = '/v1/tunnel/management/us-east-1', protocol = 'kiro-direct-v1') {
  const headers = { Host: host, Connection: 'Upgrade', Upgrade: protocol }
  if (operation) headers['X-Kiro-Operation'] = operation
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, headers })
    req.on('error', reject)
    req.on('response', res => reject(new Error('expected upgrade, got ' + res.statusCode)))
    req.on('upgrade', (res, socket) => {
      assert.equal(res.headers['x-kiro-cloud-mode'], 'direct-v1')
      resolve(socket)
    })
    req.end()
  })
}

function upgradeStatus(port, host, operation, path, protocol) {
  return new Promise((resolve, reject) => {
    const headers = { Host: host, Connection: 'Upgrade', Upgrade: protocol || 'kiro-direct-v1' }
    if (operation) headers['X-Kiro-Operation'] = operation
    const req = request({ host: '127.0.0.1', port, path: path || '/v1/tunnel/management/us-east-1', headers })
    req.on('error', reject)
    req.on('response', res => { res.resume(); resolve(res.statusCode) })
    req.on('upgrade', (res, socket) => { socket.destroy(); resolve(res.statusCode) })
    req.end()
  })
}
