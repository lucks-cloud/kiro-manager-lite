// KRS handles chat. CPS supplies the model picker and keeps account operations on Kiro.
import type * as http from 'node:http'
import { isDeepStrictEqual as same } from 'node:util'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { applyEdits, modify, parse, type ParseError } from 'jsonc-parser'
import { t } from './i18n'
import { log } from './logger'
import { kiroSettingsPath } from './kiroSettings'
import { requestPath, writeFileAtomicSync } from './utils'
import { handleIdeRequest, type IdeDestination } from './kiroIdeBridge'
import { cachedCatalog, ideProtocols, relayCatalog } from './kiroIdeModels'
import { clientProxyKey } from './proxyKeys'
import {
  flushStore, getProxyClientBackup, getProxyClientConnection, getProxyConfig, getProxyModels,
  getRelayProvider, peekRelayClientKey, setProxyClientBackup, viewKeyData
} from './store'

type Mode = 'local' | 'relay'
const target = 'kiroIde'
const krs = 'codewhisperer.config.krsEndpoints'
const cps = 'codewhisperer.config.cpsEndpoints'
const ports = new Map<Mode, number>()
const prefix = '/kiro-ide/'
interface Entry { region: string; endpoint: string }
interface Override { original?: Entry[]; applied: Entry[] }
// Older backups have only the runtime pair at the top level.
interface Snapshot extends Override { control?: Override }

function settings(file: string) {
  const raw = existsSync(file) ? readFileSync(file, 'utf8') : '{}'
  const errors: ParseError[] = []
  const text = raw.replace(/^\uFEFF/, '') || '{}'
  const obj = parse(text, errors, { allowTrailingComma: true })
  if (errors.length || !obj || typeof obj !== 'object' || Array.isArray(obj) ||
    [krs, cps].some(key => key in obj && !Array.isArray(obj[key]))) {
    throw new Error(t('kiro.endpointVerifyFailed', { file }))
  }
  return { text, raw, obj }
}

function writeEndpoints(file: string, doc: ReturnType<typeof settings>, changes: Record<string, Entry[] | undefined>): void {
  let text = doc.text
  for (const [key, value] of Object.entries(changes)) {
    if (!same(doc.obj[key], value)) text = applyEdits(text, modify(text, [key], value, {}))
  }
  if (text === doc.text) return
  const next = (doc.raw.startsWith('\uFEFF') ? '\uFEFF' : '') + text
  if (existsSync(file) && readFileSync(file, 'utf8') !== doc.raw) throw new Error(t('kiro.endpointVerifyFailed', { file }))
  writeFileAtomicSync(file, next)
  try {
    const verified = settings(file).obj
    if (Object.entries(changes).some(([key, value]) => !same(verified[key], value))) {
      throw new Error(t('kiro.endpointVerifyFailed', { file }))
    }
  } catch (error) {
    if (readFileSync(file, 'utf8') === next) writeFileAtomicSync(file, doc.raw)
    throw error
  }
}

function saved() {
  const backup = getProxyClientBackup(target)
  const file = backup?.files[0]
  if (!file || file.path !== kiroSettingsPath()) return
  const snapshot: Snapshot = JSON.parse(file.content)
  if (!Array.isArray(snapshot.applied) || !snapshot.applied.length) return
  return { file, snapshot }
}

export function assertIdeFree(): void {
  if (getProxyClientBackup(target)) {
    throw new Error(t('kiro.gatewayTakenOver', { endpoints: 'Kiro Manager Lite · Kiro IDE' }))
  }
}

export function applyIde(mode: Mode, resume = false): void {
  const port = ports.get(mode)
  if (!port) throw new Error(t('kiro.endpointVerifyFailed', { file: kiroSettingsPath() }))
  const file = kiroSettingsPath()
  const doc = settings(file)
  const before = getProxyClientBackup(target)
  const previous = saved()
  const regions = ['us-east-1', 'eu-central-1']
  const base = 'http://127.0.0.1:' + port + prefix
  function override(key: string, saved?: Override): Override {
    const owns = saved && same(doc.obj[key], saved.applied)
    const original: Entry[] | undefined = owns ? saved.original : doc.obj[key]
    if (original?.some(e => /^https?:\/\/(127\.|localhost\b|\[::1\])/i.test(e?.endpoint))) {
      throw new Error(t('kiro.gatewayTakenOver', { endpoints: 'Kiro IDE' }))
    }
    const applied = regions.map(region => {
      const old = resume && saved?.applied.find(entry => entry.region === region)?.endpoint
      const endpoint = old && old.startsWith(base) ? old : base + randomBytes(24).toString('hex')
      return { region, endpoint }
    })
    for (const entry of original ?? []) {
      if (!regions.includes(entry.region)) applied.push(entry)
    }
    return { original, applied }
  }
  if (viewKeyData().enabled || (before && !previous)) {
    throw new Error(t('kiro.gatewayTakenOver', { endpoints: 'Kiro IDE' }))
  }
  const runtime = override(krs, previous?.snapshot)
  const control = override(cps, previous?.snapshot.control)
  const content = JSON.stringify({ ...runtime, control })
  setProxyClientBackup(target, {
    savedAt: before?.savedAt ?? Date.now(),
    files: [{ path: file, existed: previous?.file.existed ?? existsSync(file), content }]
  })
  try {
    flushStore()
    writeEndpoints(file, doc, { [krs]: runtime.applied, [cps]: control.applied })
  } catch (error) {
    setProxyClientBackup(target, before)
    throw error
  }
}

export function restoreIde(): void {
  const record = saved()
  if (!record || !existsSync(record.file.path)) return
  const { file, snapshot } = record
  const doc = settings(file.path)
  // Remove only our routes when a user has edited either array since connection.
  const changes: Record<string, Entry[] | undefined> = {}
  function restore(key: string, pair?: Override): void {
    if (!pair) return
    if (same(doc.obj[key], pair.applied)) {
      changes[key] = pair.original
      return
    }
    const current: Entry[] = doc.obj[key] ?? []
    const owned = pair.applied.filter(entry => /^http:\/\/127\.0\.0\.1:\d+\/kiro-ide\/[a-f0-9]{48}$/.test(entry.endpoint))
    const remaining = current.filter(entry => !owned.some(ours => ours.endpoint === entry?.endpoint))
    if (remaining.length === current.length) return
    for (const entry of pair.original ?? []) {
      if (current.some(e => e?.region === entry.region && owned.some(o => o.endpoint === e.endpoint)) &&
          !remaining.some(e => e?.region === entry.region)) remaining.push(entry)
    }
    changes[key] = remaining
  }
  restore(krs, snapshot)
  restore(cps, snapshot.control)
  if (!file.existed && Object.keys(doc.obj).length && Object.keys(doc.obj).every(key => key in changes && changes[key] === undefined)) {
    unlinkSync(file.path)
  } else writeEndpoints(file.path, doc, changes)
}

export async function ideApplied(info: { gateway: Mode; baseUrl: string }): Promise<boolean> {
  if (getProxyClientConnection(target)?.kind !== info.gateway) return false
  const record = saved()
  if (!record?.snapshot.control) return false
  const current = settings(record.file.path).obj
  const matches = (key: string, pair: Override) =>
    pair.applied[0]?.endpoint.startsWith(info.baseUrl + prefix) === true && same(current[key], pair.applied)
  return matches(krs, record.snapshot) && matches(cps, record.snapshot.control)
}

// On shutdown or a failed start keep the association, but never leave an inactive endpoint on disk.
export function pauseIde(mode?: Mode): void {
  if (mode) ports.delete(mode)
  if (mode && getProxyClientConnection(target)?.kind !== mode) return
  try {
    restoreIde()
  } catch {
    log('warn', '[Kiro IDE] Could not restore runtime endpoint')
  }
}

export function ideListening(mode: Mode, port: number): void {
  ports.set(mode, port)
  if (getProxyClientConnection(target)?.kind !== mode || viewKeyData().enabled) return
  try {
    const record = saved()
    if (!record) return
    const current = settings(record.file.path).obj
    const changed = (key: string, pair: Override) =>
      !same(current[key], pair.original) && !same(current[key], pair.applied)
    if (changed(krs, record.snapshot) || (record.snapshot.control && changed(cps, record.snapshot.control))) return
    if (mode === 'relay' && !destination(mode, '')) return
    applyIde(mode, true)
  } catch {
    log('warn', '[Kiro IDE] Could not reconnect runtime endpoint')
  }
}

function destination(mode: Mode, requested: string): IdeDestination | undefined {
  const connection = getProxyClientConnection(target)
  if (!connection || connection.kind !== mode) return
  if (connection.kind === 'local') {
    const cfg = getProxyConfig()
    const model = requested || cfg.defaultModel || 'auto'
    const meta = getProxyModels()?.models.find(m => m.modelId === model)
    return { local: true, protocol: 'anthropic', model, key: clientProxyKey(cfg.apiKey, target),
      maxOutput: meta?.maxOutputTokens, contextWindow: meta?.maxInputTokens }
  }
  const provider = getRelayProvider(connection.providerId)
  if (!provider) return
  const model = provider.models.find(m => m.id === requested) ??
    provider.models.find(m => m.id === provider.defaultModel) ?? provider.models[0]
  if (!model) return
  const protocol = ideProtocols.find(p => provider.protocols.includes(p))
  if (!protocol) return
  return { local: false, protocol, key: peekRelayClientKey(target), model: model.id,
    maxOutput: model.maxOutputTokens ?? 64000, contextWindow: model.contextWindow ?? 200000, efforts: model.efforts }
}

function catalog(mode: Mode) {
  const connection = getProxyClientConnection(target)
  if (!connection || connection.kind !== mode) return
  if (connection.kind === 'local') {
    return cachedCatalog(getProxyModels()?.models ?? [], getProxyConfig().defaultModel)
  }
  const provider = getRelayProvider(connection.providerId)
  return provider && relayCatalog(provider)
}

export function routeIde(mode: Mode, req: http.IncomingMessage, res: http.ServerResponse): boolean {
  if (!req.url?.startsWith(prefix)) return false
  try {
    const base = 'http://127.0.0.1:' + ports.get(mode)
    const route = requestPath(req.url).split('/').slice(0, 3).join('/')
    const control = !!saved()?.snapshot.control?.applied.some(entry => entry.endpoint === base + route)
    const active = (): Entry | undefined => {
      const snapshot = saved()?.snapshot
      return (control ? snapshot?.control : snapshot)?.applied.find(entry => entry.endpoint === base + route)
    }
    const entry = active()
    if (!entry || getProxyClientConnection(target)?.kind !== mode) {
      res.writeHead(403).end()
      return true
    }
    handleIdeRequest(req, res, route, entry.region, control ? mode : undefined,
      () => active() ? catalog(mode) : undefined,
      model => active() ? destination(mode, model) : undefined)
  } catch {
    res.writeHead(503).end()
  }
  return true
}
