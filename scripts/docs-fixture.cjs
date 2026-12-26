// Only synthetic IPC responses. Nothing here imports the real main process or opens a profile.
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const vm = require('node:vm')
const modules = new Map()
function shared(name, from = path.resolve(__dirname, '../src/shared')) {
  if (!name.startsWith('.')) return require(name)
  const full = path.resolve(from, name)
  if (name.endsWith('.json')) return require(full)
  const file = fs.existsSync(full + '.ts') ? full + '.ts' : path.join(full, 'index.ts')
  if (modules.has(file)) return modules.get(file)
  const exports = {}
  modules.set(file, exports)
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText
  vm.compileFunction(js, ['require', 'exports'], { filename: file })(id => shared(id, path.dirname(file)), exports)
  return exports
}
const types = shared('./types')
module.exports = function fixture(language, count = 28, mode = 'card') {
  const now = Date.now()
  const list = fn => Array.from({ length: count }, (_, i) => fn(i))
  const region = 'us-east-1'
  const settings = {
    ...types.DEFAULT_SETTINGS, language, themeMode: 'light', privacyMode: true,
    accountPrivacyFields: ['email', 'nickname', 'note', 'group'],
    keyPrivacyFields: ['apiKey', 'email', 'note', 'group'],
    accountDisplayMode: mode, keyDisplayMode: mode,
    autoRefresh: false, autoRefreshUsage: false, autoRefreshApiKeyUsage: false
  }
  const accounts = list(i => {
    const type = ['Pro', 'Pro_Plus', 'Free', 'Pro', 'Power'][i % 5]
    const limit = [1000, 2000, 50, 1000, 10000][i % 5]
    const current = Math.floor((36 + i * 29) % 99 * limit / 100)
    return {
      id: 'a' + i, email: 'user' + (100 + i) + '@example.invalid', idp: ['Github', 'Google', 'BuilderId'][i % 3],
      credentials: { region, accessToken: 'example', refreshToken: 'demo' + i, expiresAt: now + 3200000 },
      subscription: { type, title: 'Kiro ' + type.replace('_Plus', '+'), daysRemaining: 21 - i % 20 },
      usage: { current, limit, percentUsed: current / limit, baseCurrent: current, baseLimit: limit, lastUpdated: now - 65000 },
      createdAt: now - 86400000 * (i + 1), lastUsedAt: now - i * 60000, lastCheckedAt: now - 65000,
      status: 'active', isActive: i === 0, isActiveCli: i === 1, lastError: count > 1000 && i === 4 ? 'Demo error' : undefined
    }
  })
  const keys = accounts.map((a, i) => ({
    id: 'k' + i, region, key: 'ksk_demo_placeholder_' + String(i + 12345678), email: a.email,
    subscription: a.subscription.title, lastCheckedAt: a.lastCheckedAt, createdAt: a.createdAt,
    nextResetAt: now + 86400000 * a.subscription.daysRemaining, lastError: a.lastError,
    usedCredits: a.usage.current, totalCredits: a.usage.limit,
    baseUsedCredits: a.usage.current, baseTotalCredits: a.usage.limit
  }))
  const models = [
    { modelId: 'claude-sonnet-4.5', modelName: 'Claude Sonnet 4.5' },
    { modelId: 'claude-opus-4.5', modelName: 'Claude Opus 4.5' },
    { modelId: 'claude-haiku-4.5', modelName: 'Claude Haiku 4.5' }
  ]
  const providers = ['Northwind', 'Atlas', 'Aurora', 'Meridian'].map((name, i) => ({
    id: 'p' + i, name, baseUrl: 'https://' + name.toLowerCase() + '.example.invalid/v1',
    protocols: [['anthropic', 'openai', 'responses'], ['anthropic'], ['openai', 'responses'], ['openai']][i],
    apiKey: 'fixture-only', models: models.map(m => ({ id: m.modelId, name: m.modelName })),
    defaultModel: models[i % 3].modelId, createdAt: now, updatedAt: now
  }))
  const stats = { requests: 128, succeeded: 128, failed: 0, inputTokens: 527416, outputTokens: 42512,
    cacheReadTokens: 177122, cacheCreationTokens: 3452, credits: 18.92 }
  const logs = Array.from({ length: 18 }, (_, i) => ({
    id: 100 - i, at: now - (i + 1) * 54000, state: 'success', stream: true, method: 'POST', attempts: 1, retries: [],
    protocol: i % 2 ? 'responses' : 'anthropic', client: i % 2 ? 'codex' : 'kiroIde',
    path: i % 2 ? '/v1/responses' : '/v1/messages', model: models[i % 3].modelId, kiroModel: models[i % 3].modelId,
    providerId: 'p0', providerName: providers[0].name, accountEmail: accounts[i % 3].email,
    inputTokens: 3750 + i * 81, outputTokens: 429 + i * 7, cacheReadTokens: 1726 + 29 * i,
    cacheCreationTokens: 312, httpStatus: 200, status: 200, durationMs: 4925 + 65 * i,
    firstByteMs: 873 + 31 * i, firstTokenMs: 873 + 31 * i, credits: 0.12 + i * 0.01
  }))
  const entries = Array.from({ length: 54 }, (_, i) => ({
    id: i + 1, at: now - (55 - i) * 41000, level: i % 4 ? 'info' : 'debug',
    category: ['Proxy', 'KiroApi', 'AutoRefresh'][i % 3],
    message: ['POST /v1/messages  200  ' + (4925 + i * 65) + 'ms', 'ListAvailableModels  200  ' + (329 + i) + 'ms',
      'Usage  ' + accounts[i % 3].usage.current + ' / ' + accounts[i % 3].usage.limit][i % 3]
  }))
  const { version } = require('../package.json')
  const data = {
    'app:info': { ...process.versions, version, systemLanguage: language,
      platform: process.platform, storePath: '~/Kiro Manager Lite/config.json', dataDir: '~/Kiro Manager Lite', backupDir: '~/Backups' },
    'app:check-update': { current: version, latest: version, hasUpdate: false, releaseUrl: '', name: version, notes: '', publishedAt: '' },
    'backup:status': { lastAt: null, lastError: null, nextAt: null, count: 0 },
    'tray:sync': undefined, 'app:open-external': undefined, 'usage:record': { recorded: true },
    'settings:get': settings, 'settings:save': settings,
    'accounts:load': { version: 1, accounts, activeAccountId: 'a0' },
    'kiro:get-active-token': accounts[0].credentials, 'kiro:cli-active': accounts[1].credentials,
    'kiro:crew-active': { mode: 'independent', usesCli: false },
    'kiro:tools-install': { platform: process.platform, kiroCli: { installed: true, dbExists: true }, crew: { installed: false } },
    'kiro:list-models': models, 'kiro:chat-test': { endpoint: 'codewhisperer.us-east-1.amazonaws.com', credits: 0.2316,
      text: 'Claude Sonnet 4.5', firstByteMs: 804, totalMs: 1186, modelId: models[0].modelId },
    'kiro:switch': { ...accounts[1].credentials, expiresIn: 3600, tokenPath: '~/.aws/sso/cache/kiro-auth-token.json', verified: true },
    'accounts:list-api-keys': { region, keys: keys.slice(0, 3).map((k, i) => ({
      keyId: k.id, label: ['Studio', 'Terminal', 'Workspace'][i], keyPrefix: 'ksk_demo' + i, createdAt: k.createdAt
    })) },
    'keys:load': { ...types.DEFAULT_KEY_GATEWAY_DATA, keys, activeKeyId: 'k0' },
    'key-gateway:status': { ...types.DEFAULT_KEY_GATEWAY_DATA, running: false, activeKeyId: 'k0' },
    'key-gateway:inspect-conflict': null, 'key-gateway:stats': {},
    'key-gateway:capability': { supportsKeyGateway: true, version: settings.kiroIdeVersion },
    'proxy:keys': [], 'proxy:usage': [],
    'proxy:state': {
      config: { ...types.DEFAULT_PROXY_CONFIG, apiKey: 'sk-demo_placeholder_12345678', defaultKeyName: 'Studio' },
      status: { ...stats, running: true, port: 8990, baseUrl: 'http://127.0.0.1:8990', startedAt: now - 3720000 },
      logs, usage: [], extraKeyCount: 0, models: { fetchedAt: now, accountId: 'a0', accountEmail: accounts[0].email, models }
    },
    'proxy:client-states': types.PROXY_CLIENT_TARGETS.map((target, i) => ({
      target, paths: [], installed: true, applied: i % 3 !== 1, hasBackup: i % 3 !== 1, relaySupported: true,
      connectedTo: i % 3 === 1 ? undefined : i % 3 ? { kind: 'relay', providerId: 'p0', providerName: 'Northwind' } : { kind: 'local' }
    })),
    'relay:state': { providers, currentId: 'p0' }, 'relay:logs': { logs, stats },
    'relay:server-status': { running: true, port: 8991, baseUrl: 'http://127.0.0.1:8991' },
    'log:query': { entries, matched: entries.length, total: entries.length, categories: ['Proxy', 'KiroApi', 'AutoRefresh'],
      counts: { info: 40, debug: 14, warn: 0, error: 0 } },
    'usage:recent': {}, 'refresh-log:list': [], 'refresh-log:abort-stale': 0, 'accounts:save': true
  }
  return data
}

module.exports.initialKeys = shared('./overview').initialKeys
module.exports.initialAccounts = shared('./overview').initialAccounts
