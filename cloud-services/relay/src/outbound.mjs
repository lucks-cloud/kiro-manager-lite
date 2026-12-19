import net from 'node:net'
import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import { once } from 'node:events'
import { domainToASCII } from 'node:url'

export function proxyInput(body, current) {
  const { type, host, port, username = '', password = '', keep = false } = body
  if (!['http', 'https', 'socks5'].includes(type) || !Number.isInteger(port) || port < 1 || port > 65535 ||
      typeof host !== 'string' || host.length > 253 || !/^[a-z0-9.:-]+$/i.test(host)) throw new Error('invalid')
  const name = net.isIP(host) ? host : domainToASCII(host)
  if (!name || (!net.isIP(name) && !name.split('.').every(part =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part)))) throw new Error('invalid')
  if (keep === true) {
    if (!current || current.type !== type || current.host !== name || current.port !== port) throw new Error('invalid')
    return { ...current }
  }
  if ([username, password].some(v => typeof v !== 'string' || /[\x00-\x1f\x7f]/.test(v) ||
      Buffer.byteLength(v) > 255) || username.includes(':') || (!!username !== !!password)) throw new Error('invalid')
  return { type, host: name, port, username, password }
}

function httpConnect(proxy, host, signal) {
  const address = host + ':443'
  const headers = { Host: address }
  if (proxy.username) {
    headers['Proxy-Authorization'] = 'Basic ' + Buffer.from(proxy.username + ':' + proxy.password).toString('base64')
  }
  const transport = proxy.type === 'https' ? https : http
  return new Promise((resolve, reject) => {
    const request = transport.request({
      hostname: proxy.host, port: proxy.port, method: 'CONNECT', path: address, headers,
      agent: false, signal, maxHeaderSize: 8192
    })
    request.on('error', reject)
    request.once('connect', (response, socket, head) => {
      if (response.statusCode !== 200 || head.length || signal.aborted) {
        socket.destroy()
        reject(new Error('proxy refused'))
      } else resolve(socket)
    })
    request.end()
  })
}

// 按协议读取固定长度的握手字段，目标域名交给代理解析。
function read(socket, size) {
  return new Promise((resolve, reject) => {
    function cleanup() {
      socket.off('readable', next)
      socket.off('close', closed)
      socket.off('end', closed)
    }
    function closed() { cleanup(); reject(new Error('proxy closed')) }
    function next() {
      const bytes = socket.read(size)
      if (bytes) { cleanup(); resolve(bytes) }
      else if (socket.destroyed || socket.readableEnded) closed()
    }
    socket.on('readable', next).once('close', closed).once('end', closed)
    next()
  })
}

async function socksConnect(proxy, host, signal) {
  const socket = net.createConnection({ host: proxy.host, port: proxy.port, signal })
  socket.on('error', () => socket.destroy())
  try {
    await once(socket, 'connect', { signal })
    const method = proxy.username ? 2 : 0
    socket.write(Buffer.from([5, 1, method]))
    const reply = await read(socket, 2)
    if (reply[0] !== 5 || reply[1] !== method) throw new Error('proxy refused')
    if (method === 2) {
      const user = Buffer.from(proxy.username)
      const pass = Buffer.from(proxy.password)
      socket.write(Buffer.concat([Buffer.from([1, user.length]), user, Buffer.from([pass.length]), pass]))
      const auth = await read(socket, 2)
      if (auth[0] !== 1 || auth[1] !== 0) throw new Error('proxy refused')
    }
    const name = Buffer.from(host)
    socket.write(Buffer.concat([Buffer.from([5, 1, 0, 3, name.length]), name, Buffer.from([1, 187])]))
    const result = await read(socket, 4)
    if (result[0] !== 5 || result[1] !== 0) throw new Error('proxy refused')
    const len = result[3] === 1 ? 4 : result[3] === 4 ? 16 : result[3] === 3 ? (await read(socket, 1))[0] : 0
    if (!len) throw new Error('bad address')
    await read(socket, len + 2)
    return socket
  } catch (e) {
    socket.destroy()
    throw e
  }
}

export async function dialProxy(proxy, host, signal) {
  signal.throwIfAborted()
  return proxy.type === 'socks5' ? socksConnect(proxy, host, signal) : httpConnect(proxy, host, signal)
}

// 仅验证真实业务使用的固定管理服务，管理端不能指定探测目标。
export async function testProxy(proxy) {
  const signal = AbortSignal.timeout(12000)
  const start = Date.now()
  const host = 'management.us-east-1.kiro.dev'
  const raw = await dialProxy(proxy, host, signal)
  let socket
  try {
    socket = tls.connect({ socket: raw, servername: host, rejectUnauthorized: true })
    socket.on('error', () => socket.destroy())
    await once(socket, 'secureConnect', { signal })
    return Date.now() - start
  } finally {
    socket?.destroy()
    raw.destroy()
  }
}
