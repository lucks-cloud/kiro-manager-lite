import { requestPath } from './utils'
import * as http from 'node:http'
import * as https from 'node:https'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { RelayProtocol } from '../shared/types'
import { localCatalog, type Catalog } from './kiroIdeModels'
import { convertIdeRequest, ideEvents, ideFrame, type IdeRequest } from './kiroIdeProtocol'

export interface IdeDestination {
  key: string
  protocol: RelayProtocol
  model: string
  maxOutput?: number
  contextWindow?: number
  local: boolean
  efforts?: string[]
}

const paths: Record<RelayProtocol, string> = {
  anthropic: '/v1/messages', openai: '/v1/chat/completions', responses: '/v1/responses'
}

function fail(res: http.ServerResponse, status: number, message: string): void {
  if (res.destroyed || res.writableEnded) return
  if (res.headersSent) {
    res.end(ideFrame('internalServerException', { message }, true))
    return
  }
  const type = status === 429 ? 'ThrottlingException' : status < 500 ? 'ValidationException' : 'InternalServerException'
  res.writeHead(status, { 'content-type': 'application/x-amz-json-1.0', 'x-amzn-errortype': type })
  res.end(JSON.stringify({ __type: type, message }))
}

// Use a fresh request to the bound local service, never forward the IDE's HTTP headers.
// Both existing listeners retain their normal key checks, routing, statistics and cancellation.
async function chat(
  req: http.IncomingMessage, res: http.ServerResponse, resolve: (model: string) => IdeDestination | undefined
): Promise<void> {
  const abort = new AbortController()
  res.once('close', () => abort.abort())
  const parts: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 32 * 1024 * 1024) return fail(res, 413, 'Kiro request too large')
    parts.push(chunk)
  }
  let dest: IdeDestination | undefined
  let body: string
  let conversationId: string
  try {
    const input: IdeRequest = JSON.parse(Buffer.concat(parts).toString('utf8'))
    const state = input.conversationState
    const user = state.currentMessage.userInputMessage
    if (!user) throw new Error()
    conversationId = state.conversationId || randomUUID()
    dest = resolve(user.modelId || '')
    if (!dest?.key || !dest.model) return fail(res, 503, 'Kiro IDE proxy destination unavailable')
    body = JSON.stringify(convertIdeRequest(input, dest.protocol, dest.model, dest.maxOutput ?? 0, dest.local, dest.efforts))
  } catch {
    return fail(res, 400, 'Invalid Kiro conversation')
  }
  const protocol = dest.protocol
  const auth: Record<string, string> = protocol === 'anthropic'
    ? { 'x-api-key': dest.key, 'anthropic-version': '2023-06-01' }
    : { authorization: 'Bearer ' + dest.key }
  const upstream = await new Promise<http.IncomingMessage>((accept, reject) => {
    const request = http.request({
      host: '127.0.0.1', port: req.socket.localPort, path: paths[protocol], method: 'POST',
      agent: false, signal: abort.signal,
      headers: { ...auth, 'content-type': 'application/json', accept: 'text/event-stream', 'content-length': Buffer.byteLength(body) }
    }, accept)
    request.on('error', reject)
    request.setTimeout(300_000, () => request.destroy(new Error('Kiro upstream timeout')))
    request.end(body)
  })
  const status = upstream.statusCode ?? 502
  if (status !== 200 || !upstream.headers['content-type']?.includes('text/event-stream')) {
    upstream.destroy()
    return fail(res, status >= 400 ? status : 502, 'Kiro IDE proxy expected a stream. Upstream HTTP ' + status)
  }
  res.writeHead(200, { 'content-type': 'application/vnd.amazon.eventstream', 'x-amzn-requestid': randomUUID() })
  res.write(ideFrame('initial-response', { conversationId }))
  for await (const frame of ideEvents(upstream, protocol, dest.contextWindow ?? 0)) {
    if (!res.write(frame)) await once(res, 'drain', { signal: abort.signal })
  }
  res.end()
}

type ReadCatalog = () => Catalog | undefined

function sendModels(res: http.ServerResponse, catalog: Catalog | undefined, rpc: boolean): void {
  if (res.destroyed || res.writableEnded) return
  if (!catalog) return fail(res, 503, 'Kiro IDE model list unavailable')
  res.writeHead(200, {
    'content-type': rpc ? 'application/x-amz-json-1.0' : 'application/json',
    'cache-control': 'no-store'
  })
  res.end(JSON.stringify(catalog))
}

async function renameModels(response: http.IncomingMessage): Promise<Catalog> {
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of response) {
    bytes += chunk.length
    if (bytes > 8 * 1024 * 1024) throw new Error('Model list too large')
    chunks.push(chunk)
  }
  return localCatalog(JSON.parse(Buffer.concat(chunks).toString('utf8')))
}

// The original request stays on the corresponding official regional service.
// No redirects, provider lookup, inherited host or arbitrary destination.
function official(
  req: http.IncomingMessage, res: http.ServerResponse, region: string, path: string,
  service: 'runtime' | 'management', fallback?: ReadCatalog
): void {
  const rpc = !!req.headers['x-amz-target']
  const unavailable = (): void => {
    if (res.destroyed || res.writableEnded) return
    if (res.headersSent) return void res.destroy()
    if (fallback) return sendModels(res, fallback(), rpc)
    fail(res, 502, 'Kiro service unavailable')
  }
  const headers: http.OutgoingHttpHeaders = {}
  for (const name of ['authorization', 'content-type', 'accept', 'user-agent', 'x-amz-user-agent',
    'x-amz-target', 'x-amz-date', 'x-amz-content-sha256', 'tokentype', 'content-length']) {
    if (req.headers[name] !== undefined) headers[name] = req.headers[name]
  }
  if (fallback) headers['accept-encoding'] = 'identity'
  const upstream = https.request({ hostname: service + '.' + region + '.kiro.dev', method: req.method, path, headers }, response => {
    const status = response.statusCode ?? 502
    if (fallback && status === 200) {
      void renameModels(response).then(models => sendModels(res, models, rpc)).catch(unavailable)
      return
    }
    if (fallback && status >= 500) {
      response.resume()
      return unavailable()
    }
    const reply: http.OutgoingHttpHeaders = {}
    for (const key of ['content-type', 'content-encoding', 'x-amzn-errortype', 'x-amzn-requestid']) {
      if (response.headers[key]) reply[key] = response.headers[key]
    }
    res.writeHead(status, reply)
    response.on('error', () => res.destroy())
    response.pipe(res)
  })
  upstream.setTimeout(fallback ? 15000 : 120000, () => upstream.destroy(new Error('Runtime timeout')))
  upstream.on('error', unavailable)
  res.once('close', () => upstream.destroy())
  req.on('error', () => upstream.destroy())
  req.pipe(upstream)
}

export function handleIdeRequest(
  req: http.IncomingMessage, res: http.ServerResponse, route: string, region: string,
  control: 'local' | 'relay' | undefined, catalog: ReadCatalog,
  resolve: (model: string) => IdeDestination | undefined
): void {
  const url = requestPath(req.url || '').replace(/\/+$/, '')
  const operation = String(req.headers['x-amz-target'] || '')
  if (!['us-east-1', 'eu-central-1'].includes(region) ||
      req.socket.remoteAddress !== '127.0.0.1' || req.headers.origin ||
      req.headers.host !== '127.0.0.1:' + req.socket.localPort) {
    return fail(res, 403, 'Kiro IDE route unavailable')
  }
  const path = url.slice(route.length) || '/'
  if (control) {
    const rpc = req.method === 'POST' && path === '/' && /^KiroControlPlane(?:Bearer)?Service\.\w+$/.test(operation)
    const rest = !operation && req.method === 'GET'
    const query = (req.url ?? '').includes('?') ? req.url!.slice(req.url!.indexOf('?')) : ''
    const models = (rpc && operation.endsWith('.ListAvailableModels')) ||
      (rest && /^\/List-?Available-?Models$/i.test(path))
    if (models && control === 'relay') {
      req.resume()
      return sendModels(res, catalog(), rpc)
    }
    // Route account requests (including usage with its original query) only to Kiro.
    if (rpc || (rest && /^\/(Get-?Usage-?Limits|Get-?Profile|List-?Available-?Models)$/i.test(path))) {
      return official(req, res, region, path + query, 'management', models ? catalog : undefined)
    }
    return fail(res, 400, 'Unsupported Kiro control operation')
  }
  if (req.method === 'POST' && path === '/' &&
      /^KiroRuntimeService\.(GetFeatureConfiguration|InvokeMCP|InvokeMCPStream)$/.test(operation)) {
    return official(req, res, region, '/', 'runtime')
  }
  if (!operation && ((req.method === 'POST' && ['/mcp', '/mcp/stream'].includes(path)) ||
      (req.method === 'GET' && path === '/featureConfiguration'))) {
    return official(req, res, region, path, 'runtime')
  }
  if (req.method !== 'POST' || !(path === '/generateAssistantResponse' ||
      (path === '/' && /\.GenerateAssistantResponse$/i.test(operation)))) {
    return fail(res, 400, 'Unsupported Kiro Runtime operation')
  }
  void chat(req, res, resolve).catch(() => fail(res, 502, 'Kiro IDE proxy stream interrupted'))
}
