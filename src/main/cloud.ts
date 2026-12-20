import { AsyncLocalStorage } from 'node:async_hooks'
import type { Socket } from 'node:net'
import type { buildConnector, Dispatcher } from 'undici'
import { CLOUD_PROTOCOL, DIRECT_MODE, DIRECT_PROTOCOL } from '../shared/cloud'
import { createClientChannel } from './directChannel'
import { undici } from './netTransport'
import { recordOutbound } from './outboundLog'
import { t } from './i18n'

/** 连接时已解析出的地址模式与（直连所需的）后端公钥。 */
export type CloudInfo = { mode: 'relay' } | { mode: 'direct'; key: Buffer }

export class CloudConnectionError extends Error {}

export type CloudOperation = 'login' | 'import' | 'models' | 'chat'

// 添加和导入需要用刷新、用量接口校验凭据。作用域仅覆盖该次验证，不影响并发的定时刷新。
const importScope = new AsyncLocalStorage<'import'>()
export function withCloudImport<T>(task: () => T): T {
  return importScope.run('import', task)
}

export function importOperation(): 'import' | undefined {
  return importScope.getStore()
}

// 隧道地址只包含服务和区域代号。
export function cloudRoute(hostname: string): string | undefined {
  if (hostname === 'app.kiro.dev') return 'portal'
  if (hostname === 'prod.us-east-1.auth.desktop.kiro.dev') return 'auth'
  const match = /^(oidc|q|codewhisperer)\.([a-z]{2}-[a-z]+-\d)\.amazonaws\.com$/.exec(hostname)
    ?? /^(management|runtime)\.([a-z]{2}-[a-z]+-\d)\.kiro\.dev$/.exec(hostname)
  return match ? `${match[1]}/${match[2]}` : undefined
}

// 每条业务请求使用独立隧道。仅复用同一出口与中继的 TLS 会话缓存，由连接器按上游主机隔离。
const relayConnectors = new WeakMap<Dispatcher, Map<string, buildConnector.connector>>()
function relayConnector(transport: Dispatcher, origin: string): buildConnector.connector {
  let byOrigin = relayConnectors.get(transport)
  if (!byOrigin) {
    byOrigin = new Map()
    relayConnectors.set(transport, byOrigin)
  }
  const existing = byOrigin.get(origin)
  if (existing) return existing
  const connect = undici().buildConnector({
    allowH2: false, rejectUnauthorized: true, timeout: 10_000, maxCachedSessions: 32
  })
  if (byOrigin.size >= 24) byOrigin.delete(byOrigin.keys().next().value!)
  byOrigin.set(origin, connect)
  return connect
}

// 取消内层 TLS 时主动通知调用方。仅关闭外层 socket 不保证连接器会回调。
function establishRelay(
  transport: Dispatcher, origin: string, tunnel: Socket, hostname: string,
  callback: buildConnector.Callback, signal?: AbortSignal
): void {
  const cancel = (): void => {
    tunnel.destroy()
    callback(signal?.reason instanceof Error ? signal.reason : new Error('Request aborted'), null)
  }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    relayConnector(transport, origin)({
      hostname, servername: hostname, port: '443', protocol: 'https:', httpSocket: tunnel
    }, (error, connection) => {
      signal?.removeEventListener('abort', cancel)
      if (signal?.aborted) connection?.destroy()
      else if (error) callback(error, null)
      else callback(null, connection)
    })
  } catch (error) {
    signal?.removeEventListener('abort', cancel)
    tunnel.destroy()
    throw error
  }
}

/**
 * 按地址模式建立到 Kiro 的「socket」。
 * - 中继：双层 TLS。隧道内由本机与 Kiro 再做一层 TLS，中继只转发加密字节。
 * - 直连：隧道内用后端公钥协商出 AES-256-GCM 会话密钥建立加密通道，由后端经 TLS 转发给 Kiro。
 * undici 与 node https 都把返回的 socket 当作 HTTP 字节出口，因此仅此处区分传输形态。
 */
export function cloudConnector(
  origin: string, transport: Dispatcher, operation: CloudOperation | 'test', info: CloudInfo, signal?: AbortSignal
): buildConnector.connector {
  const { upgrade } = undici()
  const direct = info.mode === 'direct'
  const tunnelProtocol = direct ? DIRECT_PROTOCOL : CLOUD_PROTOCOL
  const requestHeaders: Record<string, string> = { 'x-kiro-operation': operation }
  if (direct) requestHeaders['x-kiro-cloud-mode'] = DIRECT_MODE
  return (options, callback) => {
    const { hostname, protocol: scheme, port } = options
    const route = cloudRoute(hostname)
    if (!route || scheme !== 'https:' || (port && port !== '443')) {
      callback(new Error('Unsupported Kiro endpoint'), null)
      return
    }
    const url = `${origin}/v1/tunnel/${route}`
    recordOutbound(url)
    // 握手失败不重发请求，尤其不能重放轮换令牌或已经计费的对话。
    const timeout = AbortSignal.timeout(12_000)
    void upgrade(url, {
      dispatcher: transport, protocol: tunnelProtocol, headers: requestHeaders,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    })
      .then(({ socket, headers }) => {
        if (signal?.aborted) {
          socket.destroy()
          throw signal.reason
        }
        // 地址模式与对端标记不符时，在发送内层请求前停止，避免把凭据发往错误形态的后端。
        const actualMode = headers['x-kiro-cloud-mode']
        if (headers.upgrade !== tunnelProtocol ||
            (direct && actualMode !== DIRECT_MODE) ||
            (!direct && actualMode !== undefined)) {
          socket.destroy()
          throw new Error('Unexpected relay protocol')
        }
        if (direct) {
          if (!info.key) {
            socket.destroy()
            throw new Error('Missing direct key')
          }
          try {
            callback(null, createClientChannel(socket as Socket, info.key) as unknown as Socket)
          } catch (error) {
            socket.destroy()
            throw error
          }
        } else {
          establishRelay(transport, origin, socket as Socket, hostname, callback, signal)
        }
      })
      .catch((cause) => callback(new CloudConnectionError(t('app.cloudUnavailable', { origin }), { cause }), null))
  }
}
