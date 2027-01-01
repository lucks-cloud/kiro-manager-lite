// npm run build && npm run docs:screenshots [-- --lang=en --only=proxy --output=/tmp/docs]
// Production renderer + production preload. This process never loads the application backend.
const { app, BrowserWindow, ipcMain, session } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const fixture = require('./docs-fixture.cjs')
const root = path.resolve(__dirname, '..')

// 官方预设地址只有一个真实来源 src/shared/cloud.ts；这里转译读取，避免在脚本里写死官方域名。
const CLOUD_PRESETS = (() => {
  const vm = require('node:vm')
  const ts = require('typescript')
  const file = path.join(root, 'src/shared/cloud.ts')
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const exports = {}
  vm.compileFunction(js, ['require', 'exports'], { filename: file })(require, exports)
  return exports.CLOUD_PRESETS
})()
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kml-docs-'))
app.setPath('userData', profile)

const option = name => process.argv.find(arg => arg.startsWith('--' + name + '='))?.split('=')[1]
const gridHeap = process.argv.includes('--grid-heap')
const overlayBenchmark = process.argv.includes('--benchmark-overlays')
const checkBatch = process.argv.includes('--check-batch')
const batchSize = 1000
const benchmark = gridHeap || overlayBenchmark || checkBatch || process.argv.includes('--benchmark')
const benchmarkRows = Number(option('rows') ?? 2000)
const checkCloud = process.argv.includes('--check-cloud')
const checkChangelog = process.argv.includes('--check-changelog')
const checkImport = process.argv.includes('--check-import')
const checkSort = process.argv.includes('--check-sort')
const checkDeferred = overlayBenchmark || process.argv.includes('--check-deferred')
const checkRenderer = process.argv.includes('--check-renderer')
const checkLogins = process.argv.includes('--check-logins')
const checkRelay = process.argv.includes('--check-relay')
const only = option('only')?.split(',')
const output = path.resolve(option('output') ?? path.join(root, 'docs'))
const languages = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'vi']
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
let data
let activity = []
let snapshotReads = 0
let clientScans = 0
let keyListReads = 0
const proxyKeyReads = []
let usageReads = 0
let gatewayStatsReads = 0
let keyReads = []
let accountReads = []
let win
const run = js => win.webContents.executeJavaScript(js)
const errors = []
async function until(expr, timeout = 6500) {
  const end = Date.now() + timeout
  const ready = typeof expr === 'function' ? expr : () => run('Boolean(' + expr + ')')
  while (!await ready()) {
    if (Date.now() > end) throw Error('Timeout: ' + expr + '  ' + await run('document.body.innerText.slice(-240)'))
    await wait(50)
  }
}
const selector = (css, i = 0) => 'document.querySelectorAll(' + JSON.stringify(css) + ')[' + i + ']'
async function click(css, i = 0) {
  const el = selector(css, i)
  await until(el + '?.offsetWidth')
  await run(el + '.click()')
  await wait(300)
}
// React 会跟踪控件的 value。用原型上的原生 setter 模拟用户编辑，再发出 input。
async function typeInto(target, value) {
  // A lazy form can mount after the preceding click has completed.
  await until('(' + target + ')?.offsetWidth')
  await run(`((el) => {
    const prototype = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    el.focus()
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(el, ${JSON.stringify(String(value))})
    el.dispatchEvent(new Event("input", {bubbles:true}))
  })(${target})`)
}
const modal = '.ant-modal-container'
const tasks = {
  home: ['/home'],
  account: ['/accounts'],
  'account-add': ['/accounts', async () => click('.toolbar .ant-btn-primary')],
  'account-add-online-login': ['/accounts', async () => {
    await click('.toolbar .ant-btn-primary')
    await click('.option-list .option')
    await until(selector('.private-row'))
  }],
  'account-change': ['/accounts', async () => {
    const el = selector('.account-card .action-row button[aria-haspopup="menu"]', 2)
    await run(el + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
    await click('.ant-dropdown-menu-item')
  }],
  'account-apikey-manager': ['/accounts', async () => click('.account-card .action-row .anticon-key')],
  'account-online-test': ['/accounts', async () => {
    await click('.account-card .action-row .anticon-thunderbolt')
    await click(modal + ' .ant-btn-primary')
    await until(selector('.ant-modal-container .ant-alert-success'))
  }],
  apikey: ['/keys'],
  'apikey-gateway': ['/keys', async () => click('.gateway-row .anticon-poweroff')],
  proxy: ['/proxy/local'],
  relay: ['/proxy/relay'],
  tool: ['/tools'],
  'system-log': ['/logs'],
  setting: ['/settings'],
  about: ['/about']
}
async function render(lang, name, mode, layout, settings = {}) {
  const [route, action] = tasks[name]
  keyReads = []
  accountReads = []
  const largeHome = (checkDeferred || checkImport || checkLogins) && name === 'home'
  data = fixture(lang, benchmark ? benchmarkRows : largeHome ? 256 : 28, mode)
  Object.assign(data['settings:get'], settings)
  if (checkLogins) {
    data['settings:get'].privacyMode = settings.privacyMode ?? false
    data['accounts:load'].accounts[2].crewSession = 'fixture-session'
    data['kiro:crew-active'] = {mode:'independent',signedIn:true,accountId:'a2',session:'fixture-session'}
    data['kiro:tools-install'].crew.installed = true
    data['keys:load'].enabled = data['key-gateway:status'].enabled = true
  }
  if (checkBatch) {
    const rows = name === 'apikey' ? data['keys:load'].keys : data['accounts:load'].accounts
    for (let i = 0; i < batchSize; i++) rows[i].note = 'batchfixture'
  }
  if (layout) data['settings:get'].layoutMode = layout
  if (checkDeferred) {
    data['proxy:state'].extraKeyCount = 3
    data['proxy:usage'] = Array.from({ length: 2000 }, (_, i) => ({
      accountId: 'id' + i, email: 'usage' + i + '@example.invalid',
      requests: i + 1, failed: i % 3, credits: i
    }))
  }
  if (checkDeferred && name === 'home' && layout === 'side') {
    const table = data['accounts:load']
    table.activeAccountId = data['kiro:get-active-token'] = data['kiro:cli-active'] = null
    for (const row of table.accounts) row.isActive = row.isActiveCli = false
  }
  if (largeHome && layout === 'top') {
    data['keys:load'].enabled = data['key-gateway:status'].enabled = true
    data['accounts:load'].accounts[0].modelCount = 3
    data['accounts:load'].accounts[1].modelCount = 0
    data['keys:load'].keys[0].modelCount = 3
  }
  if (checkDeferred && name === 'proxy') {
    const total = {requests:41,failed:0,credits:4.1,inputTokens:82,outputTokens:123}
    data['proxy:keys'] = [{
      id:'sample',name:'Sample',key:'synthetic-only',enabled:true,createdAt:1,creditLimit:0,total
    }]
    data['proxy:key-usage'] = {
      keyId:'sample', total, byDay:{}, byModel:{example:total},
      recent:Array.from({length:41},(_,i)=>({
        at:1700000000000-i, model:'example-'+i, protocol:'openai',ok:true,
        credits:.1,inputTokens:2,outputTokens:3,durationMs:10
      }))
    }
  }
  if (checkDeferred && name === 'relay') {
    const providers = data['relay:state'].providers
    for (let i=4; i<32; i++) providers.push({ ...providers[0], id:'p'+i, name:'Local fixture '+i })
  }
  if (checkRelay) {
    data['relay:fetch-models'] = { models: [
      { id: 'atlas-custom', name: 'Catalog name' }, { id: 'atlas-chat' }, { id: 'atlas-new', name: 'Atlas New' }
    ] }
    data['relay:model-metadata'] = { metadata: {
      'atlas-custom': { contextWindow: 96000, maxOutputTokens: 16000, efforts: ['medium'], sources: ['kiro'] },
      'atlas-chat': { contextWindow: 128000, maxOutputTokens: 32000, images: false, sources: ['models.dev'] },
      'atlas-new': { contextWindow: 64000, maxOutputTokens: 8000, efforts: ['high'], sources: ['kiro'] }
    } }
    data['relay:state'].providers[1].note = 'private-demo-note'
    data['relay:state'].providers[1].websiteUrl = 'https://atlas.example.invalid'
    data['relay:state'].providers[1].models = [
      { id: 'atlas-custom', name: 'Atlas Model', contextWindow: 32000, maxOutputTokens: 8000, efforts: ['low', 'high'] },
      { id: 'atlas-chat', name: 'Chat' }
    ]
  }
  if (checkSort) {
    const table = name === 'account' ? data['accounts:load'] : data['keys:load']
    table.groups = Array.from({ length: name === 'account' ? 10 : 11 }, (_, i) => ({
      id: 'group-' + i, name: 'Group ' + i, order: i
    }))
    const rows = name === 'account' ? data['accounts:load'].accounts : data['keys:load'].keys
    for (const [i, count] of [24, 5, 11, 8, 5, 0].entries()) rows[i].modelCount = count
    for (const prefix of ['a', 'key:k']) {
      for (const i of [2, 3, 4]) data['usage:recent'][prefix + i] = { m30: 1, m60: i, h24: [9, 24, 12][i - 2] }
    }
  }
  const [width, height] = ['proxy','relay'].includes(name) && checkDeferred ? [1200, 670] : name === 'proxy' ? [2560, 2100] : name === 'relay' ? [2130, 1590] :
    name === 'home' ? [2102, 1385] : route === '/keys' ? [1600, 1200] : [1933, 1313]
  const wc = win.webContents
  // main() already created the first blank document before debugger.attach().
  // Avoid replacing it during the initial WidgetHost handshake.
  if (wc.getURL() !== 'about:blank') await win.loadURL('about:blank')
  await wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  // Let the blank document finish resizing before navigating away from it.
  // The debugger acknowledges the command before Chromium commits a frame.
  await run('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))')
  if (process.argv.includes('--verbose')) console.log('Loading', route)
  await win.loadFile(path.join(root, 'out/renderer/index.html'), { hash: route, query: { lang, name, mode: mode || 'card' } })
  await until("document.querySelector('.app-content')?.innerText.length > 40")
  if (route === '/accounts' || route === '/keys') await until(selector('.vg-cell'))
  await wait(350)
  assert.deepEqual(await run('[innerWidth, innerHeight]'), [width, height])
  assert.equal(await run('document.documentElement.lang'), lang)
  if (checkDeferred || benchmark || checkRelay || checkSort || checkImport || checkCloud || checkChangelog || checkRenderer || checkLogins) return
  if (['proxy', 'relay', 'home'].includes(name)) {
    const full = await run("document.querySelector('.app-content').scrollHeight + 44")
    if (full > height) {
      await wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width, height: full, deviceScaleFactor: 1, mobile: false })
      await wait(250)
    }
  }
  if (action) {
    await action()
    await until(selector(modal) + '?.offsetWidth')
    await wait(350)
    assert.equal(await run('document.querySelectorAll(".ant-modal-container").length'), 1, name)
  }
  await run('document.fonts.ready.then(()=>true)')
  const text = await run('document.body.innerText')
  assert(!/user\d+@example\.invalid|ksk_demo_placeholder_|sk-demo_placeholder_|fixture-only/.test(text), 'Privacy check failed: ' + name)
  if (route === '/accounts' || route === '/keys') {
    const masked = await run('Array.from(document.querySelectorAll(".vg-cell .email, .vg-cell .key-value"), el => el.innerText)')
    assert(masked.length && masked.every(label => label.includes('*')), 'Unmasked card: ' + name)
  }
  assert(!await run('!!document.querySelector(".ant-message-error")'), 'Error notice on ' + name)
  assert.equal(errors.length, 0, errors.join('\n'))
  const dir = path.join(output, lang, 'screenshots')
  fs.mkdirSync(dir, { recursive: true })
  // Emulation already covers the entire scene. Capturing beyond it can omit the
  // composited virtual grid behind an open dialog in a hidden Electron window.
  const png = await wc.debugger.sendCommand('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(png.data, 'base64'))
  console.log(lang, name, await run('document.querySelector(".app-content").scrollHeight'), text.slice(0, 24).replaceAll('\n',' '))
}
async function main() {
  await app.whenReady()
  app.dock?.hide()
  console.log('Ready')
  if (option('rows') !== undefined) {
    assert(benchmark, '--rows requires --benchmark, --benchmark-overlays, --grid-heap or --check-batch')
    assert(Number.isSafeInteger(benchmarkRows) && benchmarkRows > 1000 && benchmarkRows <= 100000,
      'Use 1001 to 100000 rows to include the error-row fixture')
    console.log('Rows per table:', benchmarkRows)
  }
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_, finish) => finish({ cancel: true }))
  const preload = fs.readFileSync(path.join(root, 'src/preload/api.ts'), 'utf8')
  for (const channel of new Set([...preload.matchAll(/invoke\('([^']+)'/g)].map(m => m[1]))) {
    ipcMain.handle(channel, (event, arg, ...rest) => {
      if (checkDeferred && ['proxy:state', 'relay:logs', 'log:query'].includes(channel)) {
        snapshotReads++
        const required = {'proxy:state':'proxy:log','relay:logs':'relay:log','log:query':'log:appended'}[channel]
        if (!activity.includes(required)) errors.push(channel + ' before subscription')
      }
      if (channel === 'accounts:load') {
        accountReads.push(arg)
        if (arg === 'overview') {
          const result = fixture.initialAccounts(data[channel])
          if (checkDeferred && data[channel].accounts.length === 256) {
            assert.equal(result.kind, 'accountOverview')
            assert.equal(result.activeRows?.length ?? 0, data[channel].activeAccountId ? 2 : 0)
          }
          return {success:true,data:result}
        }
      }
      if (channel === 'keys:load') {
        keyReads.push(arg)
        if (arg === 'overview') {
          const result = fixture.initialKeys(data[channel])
          if (checkDeferred && data[channel].keys.length === 256) {
            assert.equal(result.kind, 'keyOverview')
            assert.equal(result.activeKey?.id, data[channel].enabled ? 'k0' : undefined)
          }
          return {success:true,data:result}
        }
      }
      if (checkDeferred && channel === 'proxy:client-states') clientScans++
      if (checkDeferred && channel === 'proxy:usage') usageReads++
      if (checkDeferred && channel === 'proxy:state') {
        const partial = arg?.activity === true
        const include = (partial ? arg.includeUsage : arg) !== false
        if (include && !usageReads) errors.push('Unneeded usage read')
        if (partial) {
          const { status, logs } = data[channel]
          return { success: true, data: { status, logs, usage: include ? data['proxy:usage'] : [] } }
        }
      }
      if (checkDeferred && channel === 'proxy:keys') keyListReads++
      if (checkDeferred && channel === 'proxy:key-usage') {
        proxyKeyReads.push(arg)
        const usage = data[channel]
        const { recent } = usage
        if (arg.mode === 'summary') return {success:true,data:{
          ...usage, recentCount:recent.length, recent:recent.slice(0,20)
        }}
        if (arg.mode === 'page') return {success:true,data:{
          rows:recent.slice(arg.offset,arg.offset+20),stale:false
        }}
      }
      if (checkDeferred && channel === 'proxy:key-reset-usage') {
        const usage = data['proxy:key-usage']
        Object.assign(usage.total,{requests:0,credits:0,inputTokens:0,outputTokens:0})
        usage.recent = []
        usage.byModel = {}
        return {success:true,data:data['proxy:keys']}
      }
      if (benchmark && channel === 'key-gateway:stats') gatewayStatsReads++
      if (checkDeferred && channel === 'key-gateway:stats') {
        gatewayStatsReads++
        const partial = arg === 41
        const rows = data['keys:load'].keys
        const requests = partial ? 89 : 37
        const stats = { requests, succeeded: requests, failed:0, auxRequests:0, auxFailed:0, rpm:0, metered:0 }
        const visible = partial ? rows.filter((_, i) => i % 2 === 0) : rows
        return { success:true, revision:partial ? 42 : 41, partial,
          data:Object.fromEntries(visible.map(row => [row.id, stats])) }
      }
      if (checkRenderer && rendererMocks[channel]) return rendererMocks[channel](arg, ...rest)
      if (checkRenderer && channel === 'settings:save') {
        return { success: true, data: Object.assign(data['settings:get'], arg) }
      }
      if (checkCloud && cloudMocks[channel]) return cloudMocks[channel](arg)
      if ((checkImport || checkBatch || checkLogins) && taskMocks[channel]) return taskMocks[channel](arg, ...rest)
      if (checkRelay && channel === 'relay:server-start') {
        const status = data['relay:server-status']
        Object.assign(status, { running: true, disabled: false })
        return { success: true, data: status }
      }
      if (checkRelay && channel === 'relay:test-latency') {
        return { success: true, data: { ok: true, url: arg, latencyMs: 191, status: 200 } }
      }
      if (checkRelay && ['relay:set-current', 'relay:delete', 'relay:save'].includes(channel)) {
        const state = data['relay:state']
        if (channel === 'relay:set-current') state.currentId = arg
        if (channel === 'relay:delete') state.providers = state.providers.filter(p => p.id !== arg)
        if (channel === 'relay:save') Object.assign(state.providers.find(p => p.id === arg.id), arg)
        return { success: true, data: state }
      }
      if (checkRelay && channel === 'relay:reorder') {
        const state = data['relay:state']
        state.providers = arg.map(id => state.providers.find(p => p.id === id))
        return { success: true, data: state }
      }
      if (checkRelay && channel === 'relay:close') {
        data['relay:state'].currentId = null
        Object.assign(data['relay:server-status'], { running: false, disabled: true })
        const restored = data['proxy:client-states'].filter(c => c.connectedTo?.kind === 'relay')
        for (const client of restored) Object.assign(client, { connectedTo: undefined, hasBackup: false, applied: false })
        return { success: true, data: { restored: restored.map(c => c.target), failures: [] } }
      }
      if (channel === 'kiro:chat-test') event.sender.send('kiro:chat-chunk', { requestId: arg, delta: data[channel].text })
      if (Object.hasOwn(data, channel)) return { success: true, data: data[channel] }
      if (process.argv.includes('--verbose')) console.log('Unmocked', channel)
      return { success: false }
    })
  }
  win = new BrowserWindow({ show: false, width: 1400, height: 900,
    webPreferences: { preload: path.join(root, 'out/preload/index.js'), sandbox: false, contextIsolation: true, backgroundThrottling: false } })
  win.webContents.ipc.on('app:activity', (event, names) => {
    assert.equal(event.senderFrame, win.webContents.mainFrame)
    activity = [...names].sort()
  })
  win.webContents.on('did-start-navigation', event => {
    if (event.isMainFrame && !event.isSameDocument) activity = []
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('console-message', details => {
    if (details.level === 'error' && !details.message.startsWith('ResizeObserver loop completed')) errors.push(details.message.slice(0, 250))
    if (process.argv.includes('--verbose')) console.log(details.level, details.message.slice(0, 250))
  })
  await win.loadURL('about:blank')
  win.webContents.debugger.attach()
  console.log('Attached')
  if (checkRenderer) return verifyRenderer()
  if (checkLogins) return verifyLogins()
  if (checkChangelog) return verifyChangelog()
  if (checkCloud) return verifyCloud()
  if (checkImport) return verifyImport()
  if (checkBatch) return verifyBatch()
  if (overlayBenchmark) return measureOverlays()
  if (gridHeap) return measureGridHeap()
  if (benchmark) return measureGrid()
  if (checkDeferred) return verifyDeferred()
  if (checkRelay) return verifyRelay()
  if (checkSort) return verifySort()
  if (only) for (const name of only) assert(Object.hasOwn(tasks, name), 'Unknown scene ' + name)
  for (const lang of option('lang') ? [option('lang')] : languages) {
    assert(languages.includes(lang))
    for (const name of only ?? Object.keys(tasks)) {
      if (name !== option('skip')) await render(lang, name)
    }
  }
}
main().then(() => app.exit(0), e => { console.error(e); app.exit(1) })
app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }))

// Run in the renderer, with a real scroll event and layout on each animation frame.
async function exercise() {
  const grid = document.querySelector('.vg-viewport')
  const next = () => new Promise(resolve => requestAnimationFrame(resolve))
  const selection = grid.querySelector('.card-selection input')
  const card = selection?.closest('.account-card, .key-card')
  if (!card || !selection.getAttribute('aria-label')) throw Error('Missing card selection')
  const glyphs = [...card.querySelectorAll('.card-action-icon .anticon svg')]
  if (glyphs.length < 5 || glyphs.some(el => !el.querySelector('path') || !el.getBoundingClientRect().width)) {
    throw Error('Incomplete card action icons')
  }
  const checked = () => card.matches('.selected, .is-selected') && selection.checked
  if (selection.checked) throw Error('Unexpected initial selection')
  selection.click()
  await next()
  if (!checked()) throw Error('Checkbox did not select the card')
  card.click()
  await next()
  if (selection.checked || card.matches('.selected, .is-selected')) throw Error('Selection did not clear')
  const heights = () => Array.from(grid.querySelectorAll('.vg-row'), row => row.clientHeight)
  const error = grid.querySelector('.error-line')
  if (!error) throw Error('Missing error case')
  const index = Array.from(grid.querySelectorAll('.vg-row')).indexOf(error.closest('.vg-row'))
  const original = heights()
  error.style.display = 'none'
  await next()
  await next()
  const smaller = heights()
  error.style.removeProperty('display')
  await next()
  await next()
  const recovered = heights()
  const timings = []
  let empty = 0
  let peak = 0
  const rect = grid.getBoundingClientRect()
  let time = await next()
  for (let i = 0; i < 120; i++) {
    grid.scrollTop = (grid.scrollHeight - grid.clientHeight) * (i * 37 % 121) / 120
    const current = await next()
    timings.push(current - time)
    time = current
    const visible = Array.from(grid.querySelectorAll('.vg-row'), el => el.getBoundingClientRect())
    if (!visible.length || visible[0].top > rect.top + 16 || visible.at(-1).bottom < rect.bottom - 16 ||
        visible.some((row, n) => n && row.top - visible[n - 1].bottom > 16)) empty++
    for (const row of grid.querySelectorAll('.vg-row')) {
      const ids = JSON.parse(row.dataset.row).slice(0,-1)
      for (const [index, id] of ids.entries()) {
        if (id === '__add__') {
          if (!row.children[index].querySelector('button.add-card')) throw Error('Missing add tile')
          continue
        }
        const i = Number(id.slice(1))
        const limit = [1000, 2000, 50, 1000, 10000][i % 5]
        const current = Math.floor((36 + i * 29) % 99 * limit / 100)
        const bar = row.children[index].querySelector('[role=progressbar]')
        const active = row.children[index].querySelector('.is-active, .is-active-cli')
        if (id.startsWith('a') && Boolean(active) !== (i < 2)) throw Error('Stale account badge for ' + id)
        if (bar?.getAttribute('aria-valuenow') !== String(Math.round(current / limit * 100))) {
          throw Error('Usage does not match ' + id)
        }
      }
    }
    const cells = grid.querySelectorAll('.vg-cell')
    if (grid.querySelectorAll('.account-card .action-row, .key-card .action-row, .add-card').length !== cells.length) {
      throw Error('Incomplete cards during scroll')
    }
    peak = Math.max(peak, cells.length)
  }
  // Check the actual last slot after recycling. A null add tile must not
  // display a previous account, and Key lists have no such synthetic row.
  const accountView = card.classList.contains('account-card')
  for (let i=0; i<3; i++) {
    grid.scrollTop = grid.scrollHeight
    await next()
  }
  const additions = grid.querySelectorAll('button.add-card')
  if (additions.length !== Number(accountView) || (accountView &&
      grid.querySelector('.vg-row:last-child .vg-cell:last-child button.add-card') !== additions[0])) {
    throw Error('Incorrect final tile after scrolling')
  }
  // Check recycled action glyphs outside the timed scroll loop. The first
  // two accounts are active and all accounts at the bottom are inactive.
  const checkIcons = () => {
    const cards = grid.querySelectorAll('.account-card, .key-card')
    if (!cards.length) throw Error('Missing cards after scrolling')
    for (const cell of cards) {
      const buttons = cell.querySelectorAll('.action-row .card-action-icon')
      if (buttons.length !== (accountView ? 8 : 6)) throw Error('Incorrect action count')
      for (const button of buttons) {
        const icon = button.querySelector('.anticon')
        if (!button.title || button.title !== button.getAttribute('aria-label') ||
            !icon?.querySelector('svg[fill="currentColor"] path') || icon.childElementCount !== 1 ||
            !icon.classList.contains('anticon-' + icon.getAttribute('aria-label'))) {
          throw Error('Missing or stale action icon')
        }
      }
      if (accountView) {
        const active = cell.matches('.is-active, .is-active-cli')
        const icon = buttons[0].querySelector('.anticon')
        if (icon.classList.contains('anticon-login') === active ||
            icon.classList.contains('anticon-logout') !== active) throw Error('Stale account action')
      }
    }
  }
  checkIcons()
  grid.scrollTop = 0
  await next()
  await next()
  checkIcons()
  // Outside the timed loop, retain the DOM references AND the old row
  // signatures. Reading the dataset again after recycling would test the
  // new contents against themselves.
  const snapshot = () => Array.from(grid.querySelectorAll('.vg-row'), node => ({
    node, id: node.dataset.row, index: Number(node.dataset.index)
  }))
  const jump = async top => {
    grid.scrollTop = top
    await next()
    await next()
    return snapshot()
  }
  const first = snapshot()
  // Compact/list have an extra buffer row. Cross one measured boundary
  // at a time until the rendered range advances by exactly one row.
  const origin = first[0].node.getBoundingClientRect().top
  const offsets = first.slice(1, 3).map(row => row.node.getBoundingClientRect().top - origin)
  let adjacent = first
  for (const offset of offsets) {
    adjacent = await jump(offset + 4)
    if (adjacent[0].index !== first[0].index) break
  }
  if (first.length < 2 || adjacent.length !== first.length || adjacent[0].index !== first[0].index + 1) {
    throw Error('Missing adjacent equal-capacity grid windows')
  }
  for (let i = 1; i < first.length; i++) {
    if (first[i].id !== adjacent[i - 1].id || first[i].node !== adjacent[i - 1].node) {
      throw Error('Overlapping row lost its DOM node at index ' + first[i].index)
    }
  }
  // Jump in both directions. Because the two starting ranges differ by
  // one, at least one jump is not a multiple of the number of slots.
  const tail = await jump(grid.scrollHeight)
  const back = await jump(0)
  for (const [before, after] of [[adjacent, tail], [tail, back]]) {
    if (before.length !== after.length || Math.abs(before[0].index - after[0].index) < before.length) {
      throw Error('Missing disjoint equal-capacity grid windows')
    }
    for (let i = 0; i < before.length; i++) {
      if (before[i].node !== after[i].node) throw Error('Disjoint jump moved grid slot ' + i)
    }
  }
  timings.sort((a,b) => a-b)
  return { index, original, smaller, recovered, empty, peak, p50: Math.round(timings[60]), p95: Math.round(timings[114]) }
}
function checkCardLayout(mode) {
  const grid = document.querySelector('.vg-viewport')
  const rows = [...grid.querySelectorAll('.vg-row')]
  if (!rows.length || grid.scrollWidth > grid.clientWidth + 1) return 'Grid width'
  if (mode === 'list' && rows.some(row => row.children.length !== 1)) return 'Multiple list columns'
  const cards = grid.querySelectorAll('.account-card, .key-card')
  if (!cards.length) return 'Missing cards'
  for (const card of cards) {
    const { left, top, right, bottom } = card.getBoundingClientRect()
    const sections = card.querySelectorAll('.tag-row, .usage-block, .action-row, .stat-cell')
    if (sections.length < 3) return 'Incomplete card'
    for (const section of sections) {
      const box = section.getBoundingClientRect()
      if (!box.width || !box.height || box.left < left - 1 || box.right > right + 1 ||
          box.top < top - 1 || box.bottom > bottom + 1) return 'Clipped ' + section.className
    }
    const parts = ['.tag-row', '.usage-block', '.action-row'].map(css => card.querySelector(css).getBoundingClientRect())
    for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) return 'Overlapping card sections'
    }
  }
  return null
}

// Keep forced garbage collection out of scroll timings. Sample only this
// isolated renderer's V8 heap, after the rows and their fonts have settled.
async function measureGridHeap() {
  const result = []
  const dev = win.webContents.debugger
  for (const mode of ['card', 'compact', 'list']) for (const name of ['account', 'apikey']) {
    const before = gatewayStatsReads
    await render('zh-CN', name, mode)
    await run('document.fonts.ready.then(() => true)')
    const cells = await run('document.querySelectorAll(".vg-cell").length')
    assert(cells > 0 && cells < 150)
    await dev.sendCommand('HeapProfiler.collectGarbage')
    const { usedSize } = await dev.sendCommand('Runtime.getHeapUsage')
    assert(Number.isSafeInteger(usedSize) && usedSize > 0)
    result.push({ name, mode, cells, usedSize, statsReads: gatewayStatsReads - before })
  }
  assert.deepEqual(errors, [])
  console.log('GRID_HEAP ' + JSON.stringify(result))
}

const loginMenus = {
  none: ['登录 Kiro IDE', '登录 Kiro CLI', '登录 Kiro Crew', '全部登录'],
  ide: ['退出 Kiro IDE', '登录 Kiro CLI', '登录 Kiro Crew', '全部登录'],
  cli: ['登录 Kiro IDE', '退出 Kiro CLI', '登录 Kiro Crew', '全部登录'],
  crew: ['登录 Kiro IDE', '登录 Kiro CLI', '退出 Kiro Crew', '全部登录'],
  ideCli: ['退出 Kiro IDE', '退出 Kiro CLI', '登录 Kiro Crew', '全部登录'],
  ideCrew: ['退出 Kiro IDE', '登录 Kiro CLI', '退出 Kiro Crew', '全部登录'],
  cliCrew: ['登录 Kiro IDE', '退出 Kiro CLI', '退出 Kiro Crew', '全部登录'],
  all: ['退出 Kiro IDE', '退出 Kiro CLI', '退出 Kiro Crew'],
  sharedCli: ['登录 Kiro IDE', '退出 Kiro CLI', '全部登录']
}

// npm run docs:screenshots -- --check-logins
async function verifyLogins() {
  const mutations = []
  const cliDb = '/Users/demo/Library/Application Support/kiro-cli/data.sqlite3'
  const cliBackup = '/Users/demo/Library/Application Support/kiro-cli/kml-cli-backup-20261226050000.json'
  const crewDb = '/Users/demo/.kiro/crew/kas/.vault/secrets.enc'
  const revealed = []
  const ok = data => ({success:true,data})
  const result = '.kiro-tools-check-modal .result'
  const menu = '.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item'
  const labels = 'Array.from(document.querySelectorAll(' + JSON.stringify(menu) + '), e => e.textContent.trim())'
  const checkMenu = async expected => {
    await until(labels + '.length === ' + expected.length)
    assert.deepEqual(await run(labels), expected)
    assert.equal(await run(selector(menu + '.ant-dropdown-menu-item-disabled') + ' != null'), false)
  }
  const restarts = []
  let finishRestart
  for (const target of ['ide','crew']) {
    taskMocks['kiro:restart-' + target] = arg => {
      assert.equal(arg, undefined)
      restarts.push(target)
      return new Promise(resolve => {
        finishRestart = started => {
          finishRestart = undefined
          resolve(ok({quit:started,started,message:started?'重启成功':'暂时无法退出'}))
        }
      })
    }
  }
  const checkRestart = async (container, target, mode) => {
    const primary = container + ' .ant-btn-primary'
    const secondary = container + ' .ant-btn-default'
    assert.equal(await run(selector(primary)+'.textContent.replaceAll(" ","")'),'重启')
    assert.equal(await run(selector(secondary)+'.textContent.replaceAll(" ","")'),'关闭')
    if (mode === 'all') {
      await click(primary)
      await checkMenu(['重启 Kiro IDE','重启 Kiro Crew'])
      assert.deepEqual(restarts,[])
      await click(menu,target === 'ide' ? 0 : 1)
    } else {
      await run('(()=>{const b='+selector(primary)+'; b.click(); b.click()})()')
    }
    await until(() => !!finishRestart)
    await until(selector(primary+'.ant-btn-loading')+'?.offsetWidth')
    assert.equal(await run(selector(secondary)+'.disabled'),true)
    assert.deepEqual(restarts.splice(0),[target])
    finishRestart(mode !== 'fail')
    if (mode === 'fail') {
      await until(selector(secondary)+'?.disabled === false')
      assert.equal(await run(selector(primary)+'.classList.contains("ant-btn-loading")'),false)
    } else {
      await until('!'+selector(container))
    }
  }
  const account = id => data['accounts:load'].accounts.find(row => row.id === id)
  for (const [channel, field] of [['kiro:switch','kiro:get-active-token'], ['kiro:cli-login','kiro:cli-active']]) {
    taskMocks[channel] = ({accountId,reuseIdeLogin}) => {
      if (channel === 'kiro:cli-login') assert.equal(reuseIdeLogin, mutations.at(-1)?.[0] === 'kiro:switch')
      mutations.push([channel, accountId])
      data[field] = account(accountId).credentials
      return ok({...data[field],expiresIn:3600,verified:true,dbPath:cliDb,backupPath:cliBackup,tokenPath:'fixture'})
    }
  }
  taskMocks['kiro:tools-install'] = (_, mode) => {
    const info = data['kiro:tools-install']
    return ok({...info,...(mode === 'crew' ? {kiroCli:{installed:false,dbExists:false}} : {})})
  }
  taskMocks['kiro:crew-sync'] = (id, ...extra) => {
    assert.equal(extra.length, 0)
    mutations.push(['kiro:crew-sync',id])
    data['kiro:crew-active'] = {mode:'independent',signedIn:true,accountId:id,session:'test-' + id}
    return ok({status:'synced',session:'test-' + id,credentialPath:crewDb})
  }
  taskMocks['kiro:crew-reveal'] = arg => {
    assert.equal(arg, undefined)
    revealed.push(crewDb)
    return ok()
  }
  taskMocks['kiro:cli-reveal'] = file => {
    revealed.push(file)
    return ok()
  }
  taskMocks['kiro:crew-logout'] = (id, session) => {
    assert.equal(session, 'test-' + id)
    mutations.push(['kiro:crew-logout',id])
    data['kiro:crew-active'] = {mode:'independent',usesCli:false}
    return ok('signedOut')
  }
  for (const [channel, field] of [['kiro:logout','kiro:get-active-token'], ['kiro:cli-logout','kiro:cli-active']]) {
    taskMocks[channel] = () => {
      mutations.push([channel])
      data[field] = null
      return ok({deleted:1,cleared:true})
    }
  }
  const gap = async (selector, count) => {
    const boxes = 'Array.from(document.querySelectorAll(' + JSON.stringify(selector) + '), e => e.getBoundingClientRect().toJSON())'
    await until(boxes + '.length === ' + count)
    const list = await run(boxes)
    for (let i = 1; i < list.length; i++) {
      const dx = list[i].left - list[i-1].right
      const dy = list[i].top - list[i-1].bottom
      assert.ok(Math.abs(Math.max(dx,dy) - 6) < 1, selector + ' gap: ' + [dx,dy])
    }
  }
  await render('zh-CN','home',undefined,'top')
  assert.deepEqual(accountReads,['overview'])
  assert.deepEqual(await run("Array.from(document.querySelectorAll('.active-grid .source-title'),e => e.textContent)"),
    ['Kiro IDE','Kiro CLI','Kiro Crew','Kiro API Key 网关'])
  assert.deepEqual(await run("Array.from(document.querySelectorAll('.active-grid .primary'),e => e.textContent)"),
    [account('a0').email, account('a1').email, account('a2').email, data['keys:load'].keys[0].key])
  for (const [width, cols] of [[1920,4],[960,2],[740,1],[1440,4]]) {
    await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false})
    await until("new Set(Array.from(document.querySelectorAll('.active-grid .home-card'),e=>e.offsetLeft)).size === " + cols)
    assert.equal(await run("document.querySelector('.active-grid').scrollWidth > document.querySelector('.active-grid').clientWidth"), false)
  }
  await click('.active-grid .home-card',2)
  const drawer = '.account-detail-drawer'
  await until(selector(drawer+' .ant-drawer-title') + '?.textContent.includes("user102")')
  await gap(drawer+' .ant-descriptions-item-content .ant-space:has(.ant-tag-cyan) .ant-tag',2)
  await click(drawer+' .drawer-footer .ant-dropdown-trigger')
  await checkMenu(loginMenus.crew)
  await click(drawer+' .ant-drawer-close')
  await click('.active-grid .home-card',1)
  await until(selector(drawer+' .ant-drawer-title') + '?.textContent.includes("user101")')
  await click(drawer+' .drawer-footer .ant-dropdown-trigger')
  await checkMenu(loginMenus.cli)
  await click(drawer+' .ant-drawer-close')
  await click('.active-grid .home-card',3)
  await gap('.api-key-detail-drawer .ant-descriptions-item-content .ant-space .ant-tag',2)
  await click('.api-key-detail-drawer .ant-drawer-close')
  for (const [state, text] of [
    [{mode:'unavailable'}, '无法检测 Kiro Crew 登录状态'],
    [{mode:'independent',signedIn:true}, 'Kiro Crew 未匹配到账号'],
    [{mode:'independent',usesCli:false}, 'Kiro Crew 未登录已管理的账号'],
    [{mode:'independent',usesCli:true}, 'Crew 复用 CLI']
  ]) {
    data['kiro:crew-active'] = state
    const button = "document.querySelector('.active-grid').closest('.section-card').querySelector('button')"
    await until("!" + button + ".classList.contains('ant-btn-loading')")
    await run(button + '.click()')
    await until(selector('.active-grid .home-card',2)+'.textContent.includes(' + JSON.stringify(text) + ')')
  }
  assert.equal(await run(selector('.active-grid .primary',2)+'.textContent'),account('a1').email)
  assert.deepEqual(mutations,[])
  await render('zh-CN','account','compact','top')
  const cardMenu = async (card, expected, action) => {
    await run(selector(card+' .menu-button') + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
    await checkMenu(expected)
    if (!action) return
    const index = expected.indexOf(action)
    assert.notEqual(index, -1)
    await click(menu, index)
  }
  const finish = async (mode, restartTarget) => {
    await until(selector(result+' .ant-alert-success')+'?.offsetWidth')
    assert.equal(await run(selector(result+' .ant-btn-dangerous')+' != null'),false)
    assert.equal(await run(selector('.ant-modal-confirm-btns')+' != null'),false)
    assert.equal(await run(selector(result+' .lead strong')+'.textContent'),account(mutations.at(-1)[1]).email)
    const paths = mode === 'crew' ? [crewDb] : mode === 'all' ? [cliDb,cliBackup,crewDb] : [cliDb,cliBackup]
    const pathSelector = result + ' .path-link'
    assert.deepEqual(await run('Array.from(document.querySelectorAll("'+pathSelector+'"), el => el.textContent)'),paths)
    const lead = await run(selector(result+' .lead')+'.textContent')
    const tip = await run(selector(result+' .result-tip')+'.textContent')
    assert.equal(lead.includes('Kiro Crew'),mode !== 'cli')
    assert.equal(lead.includes('kiro-cli'),mode !== 'crew')
    assert.equal(tip.includes('30 秒') && tip.includes('重启 Kiro Crew'),mode !== 'cli')
    if (mode === 'crew') {
      assert.match(await run(selector(result+' .ant-alert-success')+'.textContent'),/Kiro Crew 本地凭证.*GitHub/)
    }
    if (mode === 'all') {
      assert.match(await run(selector(result+' .detail')+'.textContent'),/CLI 凭证库.*CLI 原凭证备份.*Crew 凭证库/)
    }
    const index = paths.length - 1
    await click(pathSelector,index)
    await checkMenu(['复制路径','打开所在目录'])
    await click(menu,1)
    assert.deepEqual(revealed.splice(0),[paths[index]])
    if (mode === 'crew') {
      await checkRestart(result,'crew','fail')
      await checkRestart(result,'crew','retry')
    } else if (mode === 'all' && restartTarget) {
      await checkRestart(result,restartTarget,'all')
    } else {
      await click(result+(mode === 'cli' ? ' .ant-btn-primary' : ' .ant-btn-default'))
      assert.deepEqual(restarts,[])
    }
    await until('!'+selector(result))
  }
  const confirm = async () => {
    await click('.ant-modal-confirm-btns button',1)
    await until(() => mutations.length > 0)
    await until('!document.querySelector(".ant-modal-confirm-btns")')
  }
  await gap('.account-card.is-active .head-tags .ant-tag',2)
  assert.equal(data['kiro:crew-active'].accountId,'a2')
  await cardMenu('.account-card.is-active', loginMenus.ide, '登录 Kiro Crew')
  await finish('crew')
  assert.deepEqual(mutations.splice(0),[['kiro:crew-sync','a0']])
  assert.equal(data['kiro:crew-active'].accountId,'a0')
  await gap('.account-card.is-active.is-active-crew .head-tags .ant-tag',3)
  await cardMenu('.account-card.is-active-crew', loginMenus.ideCrew, '登录 Kiro CLI')
  await finish('cli')
  assert.deepEqual(mutations.splice(0),[['kiro:cli-login','a0']])
  await gap('.account-card.is-active.is-active-cli.is-active-crew .head-tags .ant-tag',4)
  for (const [expected,label,action] of [
    [loginMenus.all, '退出 Kiro Crew', ['kiro:crew-logout','a0']],
    [loginMenus.ideCli, '退出 Kiro CLI', ['kiro:cli-logout']],
    [loginMenus.ide, '退出 Kiro IDE', ['kiro:logout']]
  ]) {
    await cardMenu('.account-card.is-active', expected, label)
    await confirm()
    assert.deepEqual(mutations.splice(0),[action])
  }
  for (const card of ['.account-card', '.account-card:not(.is-active)']) {
    const previous = data['kiro:crew-active'].accountId
    await cardMenu(card, loginMenus.none, '全部登录')
    await finish('all',previous ? 'crew' : undefined)
    const id = data['kiro:crew-active'].accountId
    assert.notEqual(id,previous)
    assert.deepEqual(mutations.splice(0),[['kiro:switch',id],['kiro:cli-login',id],['kiro:crew-sync',id]])
    await gap('.account-card.is-active.is-active-cli.is-active-crew .head-tags .ant-tag',4)
  }
  const id = data['kiro:crew-active'].accountId
  await cardMenu('.account-card:not(.is-active)', loginMenus.none, '登录 Kiro IDE')
  await until(selector('.switch-result-modal')+'?.offsetWidth')
  assert.equal(mutations.length,1)
  assert.equal(mutations[0][0],'kiro:switch')
  assert.notEqual(mutations[0][1],id)
  await gap('.account-card.is-active-cli.is-active-crew:not(.is-active) .head-tags .ant-tag',3)
  await checkRestart('.switch-result-modal','ide','direct')
  await cardMenu('.account-card.is-active-cli.is-active-crew', loginMenus.cliCrew)
  data['kiro:crew-active'] = {mode:'shared',usesCli:true}
  await click('.app-titlebar-status button')
  await until(selector('.account-card.is-active-cli')+'.textContent.includes("Crew 复用 CLI")')
  await cardMenu('.account-card.is-active-cli', loginMenus.sharedCli)
  assert.match(await run(selector(menu,loginMenus.sharedCli.indexOf('退出 Kiro CLI'))+'.title'),/共用登录/)
  await verifyTrayNavigation()
  assert.deepEqual(errors,[])
  console.log('Home, login menus, credential paths, independent sign-outs, restart targets, retry and duplicate click checks passed')
}

// Exercise the shipped tray preload and local page without installing a system tray icon.
async function verifyTrayPanel(emails, { gateway, quotas }) {
  const panel = new BrowserWindow({
    width: 360, height: 820, frame: false, show: false, transparent: true, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(root, 'out/preload/trayPanel.js'), sandbox: true, contextIsolation: true }
  })
  const web = panel.webContents
  const shortcuts = ['accounts','keys','proxy','relay','tools','logs']
  const controls = [...shortcuts,'settings','open','about']
  const version = require('../package.json').version
  const labels = Object.fromEntries(controls.map(key => [key,'label-' + key]))
  const selected = []
  const heights = []
  let dismissed = false
  web.ipc.on('tray:layout', (_, revision, height) => { heights[revision] = height })
  web.ipc.on('tray:select', (_, action) => selected.push(action))
  web.ipc.on('tray:dismiss', () => { dismissed = true })
  try {
    await panel.loadFile(path.join(root, 'resources/tray/panel.html'))
    const icons = await web.executeJavaScript(`[...document.querySelectorAll('.accounts img')].map(img => [
      img.closest('button').dataset.platform, img.naturalWidth > 0 && img.getAttribute('src')
    ])`)
    assert.deepEqual(icons, [['ide','ide.png'], ['cli','cli.svg'], ['crew','crew.png'], ['gateway','apikey.svg']])
    const accounts = {ide:emails[0],cli:emails[1],crew:emails[2],gateway:gateway.label}
    const mixed = {
      ide:'a@example.com', cli:'long-address-'.repeat(5)+'@example.com',
      crew:'studio@example.com', gateway:'ksk_'+'*'.repeat(50)+'1234'
    }
    const rows = [{}, {gateway:gateway.label}, accounts, {}, mixed, accounts]
    for (const [revision, current] of rows.entries()) {
      const maxHeight = revision === rows.length - 1 ? 500 : 820
      const state = {
        version, language: 'zh-CN', accent: '#1677ff', labels, identities: current, arrowX: 180, above: false,
        gatewayTitle:gateway.title, quotas, maxHeight, opening:true
      }
      web.send('tray:render', state, revision)
      await until(() => heights[revision] > 0)
      const view = await web.executeJavaScript(`({
        accounts: [...document.querySelectorAll('.accounts button')].filter(b => b.offsetWidth)
          .map(b => [b.dataset.platform, b.querySelector('bdi').textContent]),
        labels: [...document.querySelectorAll('main button,footer button')].map(b => b.textContent.trim() || b.title),
        columns: new Set([...document.querySelectorAll('main button')].map(b => b.offsetLeft)).size,
        gateway: document.querySelector('[data-platform="gateway"] span').textContent,
        gatewayHint: document.querySelector('[data-platform="gateway"]').title,
        groups: [...document.querySelectorAll('[data-quota]')].map(group => ({
          title: group.querySelector('h2 span').textContent,
          hint: group.querySelector('small').textContent,
          labels: [...group.querySelectorAll('dt span')].map(el => el.textContent),
          values: [...group.querySelectorAll('dd')].map(el => el.textContent),
          columns: new Set([...group.querySelectorAll('dd')].map(el => el.offsetLeft)).size,
          rows: new Set([...group.querySelectorAll('dd')].map(el => el.offsetTop)).size
        })),
        progress: !!document.querySelector('progress, [role=progressbar]'),
        scroll: document.querySelector('.panel-content').scrollHeight > document.querySelector('.panel-content').clientHeight,
        footerVisible: document.querySelector('footer').getBoundingClientRect().bottom <= ${maxHeight},
        hidden: !document.querySelector('.accounts').offsetHeight,
        isolated: !window.api && !window.require,
        logo: document.images[0].naturalWidth > 0,
        version: document.querySelector('#version').textContent
      })`)
      assert.deepEqual(view, {
        accounts: Object.entries(current), labels: Object.values(labels), columns: 2,
        gateway: gateway.title, gatewayHint: current.gateway ?? '',
        groups: [quotas.accounts,quotas.keys].map(group => ({
          title:group.title, hint:group.hint, labels:Object.values(quotas.labels), values:Object.values(group.values),
          columns:2, rows:2
        })),
        progress:false, scroll:maxHeight === 500, footerVisible:true,
        hidden: !Object.keys(current).length, isolated: true, logo: true, version: 'v' + version
      })
      if (current === mixed) {
        const fields = await web.executeJavaScript(`[...document.querySelectorAll('.accounts bdi')].map(el => {
          const box = el.getBoundingClientRect()
          const style = getComputedStyle(el)
          const range = document.createRange()
          range.selectNodeContents(el)
          const clipped = el.scrollWidth > el.clientWidth
          return {
            right: clipped ? box.right : range.getBoundingClientRect().right,
            clipped, ellipsis: style.textOverflow === 'ellipsis' && style.overflow === 'hidden',
            singleLine: box.height <= Math.ceil(parseFloat(style.lineHeight))
          }
        })`)
        assert.deepEqual(fields.map(f => f.clipped), [false, true, false, true])
        assert(fields.every(f => f.ellipsis && f.singleLine && Math.abs(f.right-fields[0].right) < 1))
      }
      if (current === accounts && maxHeight === 820) {
        const expected = [...Object.keys(accounts), ...controls]
        await web.executeJavaScript("document.querySelectorAll('button').forEach(b => b.click())")
        await until(() => selected.length >= expected.length)
        assert.deepEqual(selected, expected)
      }
      if (maxHeight === 500) {
        const scroll = "document.querySelector('.panel-content').scrollTop"
        await web.executeJavaScript(scroll+' = 60')
        web.send('tray:render', { ...state, opening:false }, revision+1)
        await until(() => heights[revision+1] > 0)
        assert.equal(await web.executeJavaScript(scroll),60)
        web.send('tray:render', state, revision+2)
        await until(() => heights[revision+2] > 0)
        assert.equal(await web.executeJavaScript(scroll),0)
      }
    }
    assert(heights[2] > heights[1] && heights[1] > heights[0])
    assert.equal(heights[3], heights[0])
    assert.equal(heights[4], heights[2])
    assert.equal(heights[5], 500)
    await web.executeJavaScript("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
    await until(() => dismissed)
  } finally {
    panel.destroy()
  }
}

async function verifyTrayNavigation() {
  let snapshot
  taskMocks['tray:sync'] = value => {
    snapshot = value
    return { success: true }
  }
  const action = key => win.webContents.send('tray:action',key)
  const drawer = '.account-detail-drawer'
  const title = selector(drawer+' .ant-drawer-title')
  const close = async () => {
    await click(drawer+' .ant-drawer-close')
    await until('!'+selector(drawer))
  }
  await render('zh-CN','home',undefined,'top')
  await until(() => snapshot?.crewEmail && snapshot.cliEmail && snapshot.gateway)
  const emails = data['accounts:load'].accounts.slice(0,3).map(a => a.email)
  const key = data['keys:load'].keys[0]
  assert.deepEqual([snapshot.email,snapshot.cliEmail,snapshot.crewEmail],emails)
  assert.equal(snapshot.gateway.label, 'ksk_demo…5678')
  assert(!JSON.stringify(snapshot.gateway).includes(key.email))
  assert(!JSON.stringify(snapshot).includes(key.key))
  assert.equal(snapshot.quotas,undefined)
  win.webContents.send('tray:panel-visibility',true)
  await until(() => snapshot?.quotas)
  assert(!JSON.stringify(snapshot).includes(key.key))
  const homeValues = await run("[...document.querySelectorAll('.quota-card .tile-value')].map(el => el.textContent)")
  assert.deepEqual([...Object.values(snapshot.quotas.accounts.values), ...Object.values(snapshot.quotas.keys.values)],homeValues)
  await verifyTrayPanel(emails,snapshot)
  win.webContents.send('tray:panel-visibility',false)
  await until(() => !snapshot.quotas)
  assert.deepEqual(accountReads,['overview'])
  assert.deepEqual(keyReads,['overview'])
  // A focused menu item can keep Ant's active class after the drawer takes focus.
  const underlines = `Array.from(document.querySelectorAll('.topnav-menu > [data-nav-key]'))
    .filter(item => getComputedStyle(item, '::after').borderBottomColor !== 'rgba(0, 0, 0, 0)')
    .map(item => item.dataset.navKey)`
  const checkUnderline = async (page = 'accounts') => {
    await until("!document.querySelector('.topnav-menu').getAnimations({subtree:true}).length")
    assert.deepEqual(await run(underlines), [page])
    assert.equal(await run('!!'+selector('.topnav-menu > .ant-menu-submenu-open')), false)
  }
  const toggle = drawer+' .section-title button'
  const openAccount = async (platform,email) => {
    action(platform)
    await until('location.hash === "#/accounts" && '+title+'?.textContent.includes('+JSON.stringify(email)+')')
    await until(selector(toggle+' .anticon-eye')+'?.offsetWidth')
    await checkUnderline()
  }
  const dev = win.webContents.debugger
  await dev.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true })
  // Focus on the whole menu must leave only the current page underlined.
  await run(selector('.topnav-menu') + '.focus({focusVisible:true})')
  await until(selector('.topnav-menu:focus-visible'))
  assert.equal(await run('getComputedStyle(document.activeElement).outlineStyle'), 'none')
  await checkUnderline('home')
  await run(selector('.topnav-menu > [data-nav-key="home"]') + '.focus()')
  await until(selector('.topnav-menu > [data-nav-key="home"]:focus'))
  await openAccount('crew',emails[2])
  await click(toggle)
  await until(selector(toggle+' .anticon-eye-invisible')+'?.offsetWidth')
  await openAccount('ide',emails[0])
  await close()
  await checkUnderline()
  // Keyboard-opened menus do not get a pointer leave when the tray takes over.
  action('proxy')
  const gateway = '.topnav-menu > [data-nav-key="gateway"]'
  await until(selector(gateway+'.ant-menu-submenu-selected'))
  await run(selector(gateway+' .ant-menu-submenu-title')+'.focus()')
  await until(selector(gateway+'.ant-menu-submenu-active'))
  for (const type of ['keyDown','keyUp']) {
    await dev.sendCommand('Input.dispatchKeyEvent', { type, key:'ArrowDown', code:'ArrowDown', windowsVirtualKeyCode:40 })
  }
  await until(selector('.ant-menu-submenu-popup [data-nav-key="proxy"]:focus'))
  for (let i = 0; i < 2; i++) {
    await openAccount('cli',emails[1])
    await close()
    await checkUnderline()
  }
  const keyDrawer = '.api-key-detail-drawer'
  for (let i = 0; i < 2; i++) {
    action('gateway')
    await until('location.hash === "#/keys" && '+selector(keyDrawer+' .cell-key')+'?.textContent === '+JSON.stringify(key.key))
    await checkUnderline('keys')
    await click(keyDrawer+' .ant-drawer-close')
    await until('!'+selector(keyDrawer))
  }
  assert.deepEqual(keyReads,['overview','rows'])
  const changeGateway = activeKeyId => win.webContents.send('key-gateway:changed', {
    ...data['key-gateway:status'], enabled:!!activeKeyId, activeKeyId
  })
  changeGateway(null)
  await until(() => !snapshot.gateway)
  const otherKey = data['keys:load'].keys[1]
  changeGateway(otherKey.id)
  await until(() => snapshot.gateway?.label === 'ksk_demo…5679')
  assert(!JSON.stringify(snapshot).includes(otherKey.key))
  action('gateway')
  await until(selector(keyDrawer+' .cell-key')+'?.textContent === '+JSON.stringify(otherKey.key))
  await click(keyDrawer+' .ant-drawer-close')
  await until('!'+selector(keyDrawer))
  await dev.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: false })
  for (const [key,path] of [
    ['keys','keys'],['proxy','proxy/local'],['relay','proxy/relay'],['tools','tools'],
    ['logs','logs'],['settings','settings'],['about','about'],['accounts','accounts']
  ]) {
    action(key)
    await until('location.hash === "#/'+path+'" && !!document.querySelector(".app-content")')
  }
  await until(selector('.account-card')+'?.offsetWidth')
  assert.equal(await run('!!'+selector(drawer)),false)
  snapshot = undefined
  await render('zh-CN','home',undefined,'top',{privacyMode:true})
  await until(() => snapshot?.crewEmail && snapshot.cliEmail && snapshot.gateway)
  for (const field of ['email','cliEmail','crewEmail']) assert.match(snapshot[field],/\*/)
  assert.equal(snapshot.gateway.label, 'ksk_****5678')
  for (const email of [...emails,key.email,key.key]) assert(!JSON.stringify(snapshot).includes(email))
  assert(!/credentials|accessToken|refreshToken|crewSession|apiKey/i.test(JSON.stringify(snapshot)))
  assert.deepEqual(accountReads,['overview'])
  // Leaving for another page during the first rows load must cancel the pending drawer.
  let releaseRows
  taskMocks['accounts:load'] = () => new Promise(resolve => {
    releaseRows = () => resolve({ success: true, data: data['accounts:load'] })
  })
  action('ide')
  await until(() => releaseRows)
  action('tools')
  await until('location.hash === "#/tools"')
  releaseRows()
  delete taskMocks['accounts:load']
  action('accounts')
  await until(selector('.account-card')+'?.offsetWidth')
  await wait(250)
  assert.equal(await run('!!'+selector(drawer)),false)
  let releaseKeys
  taskMocks['keys:load'] = () => new Promise(resolve => {
    releaseKeys = () => resolve({success:true,data:data['keys:load']})
  })
  action('gateway')
  await until(() => releaseKeys)
  action('tools')
  await until('location.hash === "#/tools"')
  releaseKeys()
  delete taskMocks['keys:load']
  action('keys')
  await until(selector('.key-card')+'?.offsetWidth')
  await wait(250)
  assert.equal(await run('!!'+selector(keyDrawer)),false)
  delete taskMocks['tray:sync']
  console.log('Tray shortcuts, account and gateway drawers, quota grids, overview reads and privacy masks passed')
}

async function verifyCardActions(name) {
  const move = (x, y) => win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  const hover = async (css, index = 0) => {
    const rect = await run(selector(css, index) + '.getBoundingClientRect().toJSON()')
    assert.ok(rect.width && rect.height)
    await move(rect.x + rect.width / 2, rect.y + rect.height / 2)
  }
  const actions = '.action-row button:not(.menu-button)'
  const tag = name === 'account' ? '.subscription-tag' : '.region-chip'
  const tips = 'Array.from(document.querySelectorAll(".ant-tooltip:not(.ant-tooltip-hidden)"))' +
    '.filter(el => el.offsetWidth && getComputedStyle(el).opacity === "1").map(el => el.textContent)'
  const checkTip = async (css, index = 0) => {
    const el = selector(css, index)
    const title = await run(el + '.title')
    assert.ok(title)
    await hover(css, index)
    await until(tips + '.includes(' + JSON.stringify(title) + ')', 2000)
    assert.deepEqual(await run(tips), [title])
    assert.equal(await run(el + '.title'), '', 'Native and Ant Design tooltips must not overlap')
  }
  await checkTip(tag)
  for (let i = 0; i < 6; i++) await checkTip(actions, i)
  // Keyboard focus and pointer hover can be on different controls.
  for (const type of ['keyDown', 'keyUp']) {
    await win.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
      type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9
    })
  }
  const first = selector(actions)
  const label = await run(first + '.getAttribute("aria-label")')
  await run(first + '.focus()')
  await until(tips + '.includes(' + JSON.stringify(label) + ')')
  assert.deepEqual(await run(tips), [label])
  await checkTip(actions, 1)
  await run(first + '.blur()')
  await move(1, 1)
  await until(tips + '.length === 0')
  if (name !== 'account') return

  const button = '.account-card.is-active .menu-button'
  const loginActions = loginMenus.ide
  const popup = '.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item'
  const visible = 'Array.from(document.querySelectorAll(' + JSON.stringify(popup) + ')).filter(el => el.offsetWidth)'
  const menu = visible + '.map(el => el.textContent.trim())'
  await until(selector(button) + '?.offsetWidth')
  await hover(button)
  await until(visible + '.length === ' + loginActions.length, 2500)
  assert.deepEqual(await run(menu), loginActions)
  await wait(250)
  await hover(popup, 1)
  await wait(250)
  assert.equal(await run(visible + '.length'), loginActions.length, 'Menu closed while crossing to a menu item')
  await move(1, 1)
  await until(visible + '.length === 0', 2000)
  await hover(button, 1)
  await until(visible + '.length === 2', 2500)
  assert.deepEqual(await run(menu), ['刷新密钥', '刷新用量与积分'])
  await move(1, 1)
  await until(visible + '.length === 0', 2000)
  await hover(button)
  await until(visible + '.length === ' + loginActions.length, 2500)
  await run('document.querySelector(".vg-viewport").scrollTop = 1e7')
  await move(1, 1)
  await until(visible + '.length === 0 && !document.querySelector(".account-card.is-active")', 2000)
  await run('document.querySelector(".vg-viewport").scrollTop = 0')
  await until(selector(button) + '?.offsetWidth')
  await hover(button)
  await move(1, 1)
  await wait(240)
  assert.equal(await run(visible + '.length'), 0, 'A cancelled hover opened a menu')
  // Keep the actual pointer away. Recycling the row itself must cancel
  // the pending hover, even if the browser sends no mouseleave event.
  await run(selector(button) + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}));' +
    'document.querySelector(".vg-viewport").scrollTop = 1e7')
  await until('!document.querySelector(".account-card.is-active")')
  await wait(240)
  assert.equal(await run(visible + '.length'), 0, 'A recycled card opened the previous account menu')
  assert.equal(await run('document.querySelectorAll(".menu-button[aria-expanded=true]").length'), 0)
  await run('document.querySelector(".vg-viewport").scrollTop = 0')
  await until(selector(button) + '?.querySelector(".anticon-logout")')
}

function keyListPosition() {
  const grid = document.querySelector('.vg-viewport')
  const top = grid.getBoundingClientRect().top + parseFloat(getComputedStyle(grid).paddingTop)
  const first = [...grid.querySelectorAll('.vg-row')].find(row => row.getBoundingClientRect().bottom > top)
  return { first: Number(first?.dataset.index), remaining: grid.scrollHeight - grid.clientHeight - grid.scrollTop }
}

async function measureGrid() {
  for (const mode of ['card', 'compact', 'list']) for (const name of ['account', 'apikey']) {
    const initialReads = gatewayStatsReads
    // The wide key list puts all sections on one line. Cover the sidebar layout in the second pass.
    const keyList = name === 'apikey' && mode === 'list'
    await render('zh-CN', name, mode, keyList ? 'top' : undefined)
    const result = await run('(' + exercise.toString() + ')()')
    await verifyCardActions(name)
    const expected = Number(name === 'apikey' && mode === 'card')
    assert.equal(gatewayStatsReads - initialReads, expected, name + ' ' + mode + ' statistics reads')
    const { index, original, smaller, recovered, empty, peak, p50, p95 } = result
    console.log(name, mode, { empty, peak, p50, p95, error: original[index], normal: smaller[index] })
    assert.equal(empty, 0)
    assert(peak < 150)
    assert(original[index] > smaller[index])
    assert.deepEqual(original, recovered)
    assert(original.every((h, i) => i === index || h === smaller[i]))
    assert(!await run('document.querySelector(".vg-preview") !== null'))
    assert(await run('document.querySelectorAll(".vg-cell").length > 0'))
    await run('document.querySelector(".vg-viewport").scrollTop = 0')
    for (const lang of ['zh-CN', 'en']) {
      if (lang !== 'zh-CN') await render(lang, name, mode)
      // Check both a partially visible row and the end of the list across container breakpoints.
      const atEnd = lang === 'en'
      const position = () => run('(' + keyListPosition.toString() + ')()')
      let anchor
      if (keyList) {
        const grid = selector('.vg-viewport')
        await run(grid + '.scrollTop = ' + grid + '.scrollHeight * ' + (atEnd ? 1 : 0.48))
        await wait(125)
        anchor = await position()
      }
      // Exercise all list breakpoints, including growing back to a wide window.
      for (const width of [1850, 1600, 1310, 975, 1670]) {
        await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride', {
          width, height: 1070, deviceScaleFactor: 1, mobile: false
        })
        await wait(125)
        const issue = await run('(' + checkCardLayout.toString() + ')(' + JSON.stringify(mode) + ')')
        assert.equal(issue, null, [lang, name, mode, width, issue].join(' '))
        if (anchor) {
          const { first, remaining } = await position()
          if (atEnd) assert(remaining <= 3, 'Key list left the bottom at width ' + width + ' by ' + remaining + 'px')
          else assert(Math.abs(first - anchor.first) <= 1, 'Key list lost its visible row at width ' + width)
        }
      }
    }
  }
  assert.deepEqual(errors, [])
}

async function verifyProviderDrawer() {
  const drawer = '.provider-detail'
  const footer = '.ant-drawer-footer .provider-footer'
  const action = index => click(footer + ' button', index)
  const text = css => run(selector(css) + '.innerText')
  const mouse = (type, x, y) => win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', {
    type, x, y, button: 'left', clickCount: 1
  })
  const box = await run(selector('.provider-item', 1) + '.getBoundingClientRect().toJSON()')
  const gesture = async hold => {
    await mouse('mousePressed', box.x + 18, box.y + 12)
    if (hold) await wait(300)
    await mouse('mouseReleased', box.x + 18, box.y + 12)
    await wait(350)
  }
  await gesture(true)
  assert.equal(await run('!!document.querySelector(".provider-detail")'), false, 'hold must suppress native click')
  await gesture(false)
  await until(selector(footer))
  assert.equal(await text('.ant-drawer-title'), 'Atlas')
  assert.equal(await run('document.querySelector(".provider-detail .protocols").closest("tr").nextElementSibling.querySelector(".website").getAttribute("href")'),
    'https://atlas.example.invalid')
  assert.equal(await run('document.querySelectorAll(".provider-detail .provider-name").length'), 0)
  assert.doesNotMatch(await text(drawer), /private-demo-note|fixture-only/)
  assert.equal(await run('document.querySelectorAll(".provider-detail .client").length'), 0)
  assert.equal(await run('document.querySelectorAll(".provider-detail .provider-models .card").length'), 2)
  assert.match(await text(footer), /设为当前/)
  await action(1)
  assert.match(await text('.provider-detail .latency'), /191ms/)
  assert.match(await text('.provider-item[data-id="p1"] .pv-latency'), /191ms/)
  await action(2)
  await until(selector('.provider-form'))
  assert.equal(await run('document.querySelectorAll(".model-actions button").length'), 2)
  assert.doesNotMatch(await text('.model-section'), /补全参数/)
  const input = selector('.provider-form input')
  await typeInto(input, 'Atlas Studio')
  const url = selector('.provider-form .inline-row input')
  await typeInto(url, 'https://edit.example.invalid/v1')
  await click('.model-actions button')
  await until(selector('.picker-row', 2))
  await click('.picker-row', 2)
  await click('.ant-modal-container:has(.picker) .ant-modal-footer .ant-btn-default')
  assert.equal(await run('document.querySelectorAll(".model-row").length'), 2)
  assert.equal(await run('document.querySelector(".model-row:last-child .row-context input").value'), '')
  await click('.model-actions button')
  await click('.picker-row', 2)
  await click('.ant-modal-container:has(.picker) .ant-modal-footer .ant-btn-primary')
  await until('document.querySelector(".model-row:last-child .row-context input")?.value === "64000"')
  await click('.ant-modal-footer .ant-btn-primary')
  await until('document.querySelector(".ant-drawer-title")?.textContent === "Atlas Studio"')
  const [custom, chat, added] = data['relay:state'].providers[1].models
  assert.deepEqual([custom.name, custom.contextWindow, custom.maxOutputTokens, custom.efforts], ['Atlas Model', 32000, 8000, ['low', 'high']])
  assert.deepEqual([chat.contextWindow, chat.maxOutputTokens, chat.images], [128000, 32000, false])
  assert.deepEqual([added.id, added.contextWindow, added.efforts], ['atlas-new', 64000, ['high']])
  assert.equal(await text('.provider-item[data-id="p1"] .pv-name'), 'Atlas Studio')
  assert.equal(await text('.provider-detail .url'), 'https://edit.example.invalid/v1')
  assert.equal(await run('!!document.querySelector(".provider-detail .latency, .pv-latency")'), false)
  await action(0)
  assert.equal(data['relay:state'].currentId, 'p1')
  assert.match(await text(footer), /关闭 API 反代/)
  assert.equal(await run('document.querySelectorAll(".provider-detail .client").length'), 0)
  await action(0)
  assert.equal(data['relay:state'].currentId, 'p1')
  await click('.ant-modal-confirm-btns .ant-btn')
  await click('.ant-drawer-close')
  await click('.provider-item[data-id="p0"] .pv-url')
  assert.equal(await text('.ant-drawer-title'), 'Northwind')
  assert.equal(await run('!!document.querySelector(".provider-info .website")'), false)
  assert.equal(await run('document.querySelectorAll(".provider-detail .client").length'),
    data['proxy:client-states'].filter(c => c.connectedTo?.providerId === 'p0').length)
  await action(0)
  assert.equal(data['relay:state'].currentId, 'p0')
  await action(0)
  await click('.ant-modal-confirm-btns .ant-btn-primary')
  await until('document.querySelector(".provider-footer").innerText.includes("设为当前")')
  assert.equal(data['relay:server-status'].disabled, true)
  assert.equal(await run('document.querySelectorAll(".provider-detail .client").length'), 0)
  await action(0)
  assert.equal(data['relay:server-status'].running, true)
  assert.equal(data['relay:state'].currentId, 'p0')
  await click('.ant-drawer-close')
}

async function verifyMenuLoading(layout) {
  await render('zh-CN', 'home', undefined, layout)
  const nav = layout === 'top' ? '.app-topnav' : '.app-sidebar'
  const item = selector(nav + ' [data-nav-key="keys"]')
  await until(item + '?.offsetWidth')
  const reads = gatewayStatsReads
  assert.deepEqual(keyReads,['overview'])
  assert.deepEqual(await run("Array.from(document.querySelectorAll('.home .stat-value'), el => Number(el.innerText)).slice(0,3)"), [512,256,256])
  // Electron does not expose file: loads in the resource timing buffer.
  const requested = '!!' + selector('link[href*="KeysView-"][href$=".js"]')
  assert.equal(await run(requested), false, 'Opening home should not fetch the Key page')
  const press = button => run(item + '.dispatchEvent(new PointerEvent("pointerdown", { bubbles:true, button:' + button + ' }))')
  await press(2)
  await wait(100)
  assert.equal(await run(requested), false, 'Secondary click must not load a page')
  assert.deepEqual(keyReads,['overview'])
  await press(0)
  await until(requested)
  await wait(100)
  assert.equal(await run('location.hash'), '#/home')
  assert.equal(gatewayStatsReads, reads, 'Pressing without a click must not mount the destination')
  await run(item + '.click()')
  await until(selector('.keys-page .vg-cell > *') + '?.offsetWidth')
  assert.equal(gatewayStatsReads, reads + 1)
  const values = "Array.from(document.querySelectorAll('.key-card .stat-cell:first-child .stat-value'), n => n.innerText)"
  await until(values + ".includes('37')")
  assert.deepEqual(keyReads,['overview','rows'])
  await run("location.hash = '#/home'")
  await until(selector('.home .stat-value'))
  assert.equal(await run("Number(document.querySelector('.home .stat-value').innerText)"),512)
  await run("location.hash = '#/keys'")
  await until(selector('.keys-page .vg-cell > *') + '?.offsetWidth')
  await until(values + ".includes('89')")
  assert.ok(await run(values + ".includes('37')"), 'A delta must retain unchanged card counters')
  assert.deepEqual(keyReads,['overview','rows'])
  assert.deepEqual(accountReads,['overview'])
  const accounts = selector(nav + ' [data-nav-key="accounts"]')
  await run(accounts + '.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true,button:2}))')
  await wait(100)
  assert.deepEqual(accountReads,['overview'])
  await run(accounts + '.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true,button:0}))')
  await wait(100)
  assert.deepEqual(accountReads,['overview','rows'])
  assert.equal(await run('location.hash'), '#/keys')
  await run(accounts + '.click()')
  await until(selector('.account-card .action-row') + '?.offsetWidth')
  await run("location.hash = '#/home'")
  await until(selector('.home .stat-value'))
  assert.equal(await run("Number(document.querySelector('.home .stat-value').innerText)"),512)
  await run("location.hash = '#/accounts'")
  await until(selector('.account-card .action-row') + '?.offsetWidth')
  assert.deepEqual(accountReads,['overview','rows'])
}

async function verifyActivity(feeds) {
  assert.deepEqual(activity, feeds)
  const reads = snapshotReads
  const clients = clientScans
  win.webContents.send('app:visibility', false)
  await wait(80)
  assert.deepEqual(activity, [])
  win.webContents.send('app:visibility', true)
  win.webContents.send('app:visibility', true)
  await wait(180)
  assert.deepEqual(activity, feeds)
  assert.equal(snapshotReads, reads + 1, 'Exactly one snapshot after a visibility change')
  assert.equal(clientScans, clients, 'Restoring activity should not scan clients')
}

async function verifySearchScope() {
  for (const [page, themeMode, componentSize, height, scopes] of [
    ['account','light','default',32,['Smart search','Email','Nickname','Note']],
    ['apikey','dark','large',40,['Smart search','API Key','Email','Note']]
  ]) {
    await render('en', page, 'card', 'side', {themeMode,componentSize})
    const select = selector('.search-group .ant-select.scope-select')
    const combo = selector('.search-group [role="combobox"]')
    const input = selector('.search-group .search-input input')
    const option = '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option'
    const visible = 'document.querySelectorAll(".account-card,.key-card").length'
    const dimensions = await run(`(function(select,box){
      const a = select.getBoundingClientRect(), b = box.getBoundingClientRect()
      const style = getComputedStyle(select)
      return { width:a.width, height:a.height, align:a.top===b.top && a.bottom===b.bottom,
        gap:b.left-a.right, dark:document.documentElement.classList.contains('dark'),
        background:style.backgroundColor, color:style.color }
    })(${select}, ${selector('.search-group .search-input')})`)
    assert.equal(dimensions.width,148)
    assert.equal(dimensions.height,height)
    assert.equal(dimensions.align,true)
    assert.equal(dimensions.gap,-1)
    assert.equal(dimensions.dark,themeMode === 'dark')
    assert.notEqual(dimensions.background, dimensions.color)
    const initial = await run(input+'.placeholder')
    assert.ok(initial && await run(combo+'.getAttribute("aria-label")'))
    const open = async () => {
      await run(select+'.dispatchEvent(new MouseEvent("mousedown",{bubbles:true,button:0}))')
      await until(selector(option)+'?.offsetWidth')
    }
    await open()
    assert.deepEqual(await run('Array.from(document.querySelectorAll('+JSON.stringify(option)+'),o=>o.textContent)'),scopes)
    await click(option, scopes.indexOf('Email'))
    await until(input+'.placeholder !== '+JSON.stringify(initial))
    await typeInto(input, 'USER103@example.invalid')
    await until(visible+' === 1')
    await open()
    await click(option, scopes.indexOf('Note'))
    await until(visible+' === 0')
    await click('.search-group .ant-input-clear-icon')
    await until(visible+' > 1')
    assert.equal(await run(input+'.value'),'')
    assert.equal(await run(select+'.textContent'),'Note')
  }
}

async function verifyProxyUsagePages() {
  const root = '.proxy-keys-modal '
  const recent = root + '[data-box="recent"] '
  const count = 'document.querySelectorAll(' + JSON.stringify(recent + 'tr.ant-table-row') + ').length'
  await click('.addr-grid .key-block:last-child .text-actions button',2)
  await until(selector(root + '.key-text') + '?.textContent')
  const text = selector(root + '.key-text') + '.textContent'
  const masked = await run(text)
  assert.notEqual(masked, 'synthetic-only')
  await click(root + '.key-cell button')
  await until(text + ' === "synthetic-only"')
  await click(root + '.key-cell button')
  await until(text + ' === ' + JSON.stringify(masked))
  await click(root + '.row-actions button')
  await click(root + '.detail-tabs .ant-tabs-tab',1)
  await until(selector(root + '[data-box="model"] tr.ant-table-row') + '?.textContent.includes("example")')
  await click(root + '.detail-tabs .ant-tabs-tab',2)
  await until(count + ' === 20')
  // A tab that grows with its table pushes pagination outside the modal.
  await until(selector(recent + '.ant-pagination') + '?.offsetWidth')
  const box = selector(recent.trim())
  const height = await run(box + '.clientHeight')
  await run('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))')
  assert.equal(await run(box + '.clientHeight'), height)
  assert.ok(await run(selector(recent + '.ant-pagination') + '.getBoundingClientRect().bottom <= ' +
    selector(root + '.modal-body') + '.getBoundingClientRect().bottom + 1'))
  const summary = { id:'sample',mode:'summary' }
  const last = { id:'sample',mode:'page',offset:40,baseCount:41,firstAt:1700000000000 }
  assert.deepEqual(proxyKeyReads,[summary])
  await click(recent + '.ant-pagination-item-3 [aria-label]')
  await until(count + ' === 1')
  assert.match(await run(selector(recent + 'tr.ant-table-row') + '.textContent'),/example-40/)
  await click(root + '.detail-top .anticon-reload')
  await until(count + ' === 1')
  assert.deepEqual(proxyKeyReads,[summary,last,summary,last])
  await click(root + '.detail-top .ant-btn-dangerous')
  await click('.ant-modal-confirm-btns button',1)
  await until(count + ' === 0')
  assert.deepEqual(proxyKeyReads,[summary,last,summary,last,summary])
  await click(root + '.ant-modal-close')
}

// 首开与重开共用文档。主键预读另用新文档，避免复用已加载的模块。
async function measureOverlays() {
  const cases = [
    ['account', '.account-card .identity', 0, '.account-detail-drawer'],
    ['apikey', '.key-card .key-identity', 0, '.api-key-detail-drawer'],
    ['proxy', '.addr-grid .key-block:first-child .text-actions button', 0, '.proxy-endpoints-modal'],
    ['proxy', '.addr-grid .key-block:last-child .text-actions button', 2, '.proxy-keys-modal-content']
  ]
  for (const [page, trigger, index, target] of cases) {
    const button = selector(trigger, index)
    const overlay = selector(target)
    const times = {}
    for (const mode of ['first', 'repeat', 'press']) {
      if (mode !== 'repeat') await render('zh-CN', page, 'card', 'top')
      await until(button + '?.offsetWidth')
      if (mode === 'press') {
        const reads = keyListReads
        await run(button + '.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }))')
        await wait(75)
        assert.equal(await run('!!' + overlay), false, 'Press without a click opened ' + target)
        assert.equal(keyListReads, reads, 'Preloading read the proxy key list')
      }
      const timing = await run(`(async () => {
        const start = performance.now()
        ${button}.click()
        let layoutMs
        while (performance.now() - start < 6000) {
          await new Promise(requestAnimationFrame)
          const el = ${overlay}
          if (!el?.offsetHeight) continue
          layoutMs ??= Math.round(performance.now() - start)
          const box = el.getBoundingClientRect()
          if (box.left < innerWidth && box.right > 0 && box.top < innerHeight && box.bottom > 0 &&
              el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
            return { layoutMs, visibleMs: Math.round(performance.now() - start) }
          }
        }
      })()`)
      assert.ok(timing, target + ' did not appear')
      times[mode] = timing
      await click(target + ' :is(.ant-drawer-close, .ant-modal-close)')
      await until('!' + overlay + '?.offsetHeight')
    }
    console.log('OVERLAY', target, times)
  }
  assert.deepEqual(errors, [])
}

async function verifyDeferred() {
  // 界面可先展示已缓存的客户端，挂载后的扫描在 React 提交后启动。
  async function showClients(expected) {
    await run("document.querySelector('.client-placeholder').scrollIntoView({block:'center'})")
    await until(selector('.client-tile') + '?.offsetWidth')
    await until(() => clientScans >= expected)
    assert.equal(clientScans, expected)
  }
  await verifyMenuLoading('side')
  await verifyMenuLoading('top')
  await verifySearchScope()
  await render('zh-CN', 'apikey')
  await click('.key-card .region-chip')
  await until(selector(modal + ' .token-box') + '?.offsetWidth')
  await click(modal + ' .ant-modal-close')
  await click('.gateway-row .anticon-setting')
  await until(selector(modal + ' .port-row input', 1) + '?.offsetWidth')
  await click(modal + ' .ant-modal-close')
  for (const page of ['proxy', 'relay']) {
    await render('zh-CN', page)
    if (page === 'proxy') {
      assert.equal(clientScans,0,'Opening settings should not enumerate client installations')
      await until(selector('.model-picker .ant-select') + '?.offsetWidth')
      assert.equal(keyListReads,0)
      assert.equal(usageReads,0)
      await run("document.querySelector('.model-picker').scrollIntoView()")
      await until(selector('.form-grid .ant-input-number input') + '?.offsetWidth')
      assert.match(await run(selector('.addr-grid .key-count') + '.textContent'), /3/)
      await click('.addr-grid .key-block:last-child .text-actions button',1)
      await until(selector('.ant-modal-confirm-content') + '?.offsetWidth')
      assert.equal(clientScans,1,'Key replacement needs an up-to-date warning')
      assert.match(await run(selector('.ant-modal-confirm-content') + '.textContent'), /Claude|Codex|Cursor/i)
      await click('.ant-modal-confirm-btns button',0)
      await showClients(2)
      await verifyProxyUsagePages()
    } else {
      assert.equal(await run('document.querySelectorAll(".provider-item").length'),32)
      assert.equal(clientScans,2,'Browsing a large provider list should not start a client scan')
      assert.equal(await run('document.querySelectorAll(".client-tile").length'),0)
      await click('.provider-item[data-id="p0"] .pv-name')
      await until('document.querySelectorAll(".provider-detail .client").length === 4')
      assert.equal(clientScans,3,'Provider details need connected clients before the panel is visible')
      await click('.ant-drawer-close')
      await until('!' + selector('.provider-detail') + '?.offsetWidth')
      await click('.server-row .text-actions button')
      await until(selector('.port-form input') + '?.offsetWidth')
      assert.equal(clientScans,4,'Changing ports needs current client state even with the panel offscreen')
      await typeInto(selector('.port-form input'), '8992')
      await until(selector('.ant-modal-container .ant-alert-warning') + '?.offsetWidth')
      assert.match(await run(selector('.ant-modal-container .ant-alert-warning') + '.textContent'), /4/)
      await click(modal + ' .ant-modal-close')
      await showClients(5)
    }
    await verifyActivity(page === 'proxy' ? ['proxy:log', 'proxy:status'] : ['relay:log'])
    await run("document.querySelector('.app-content').scrollTop=100000")
    if (page === 'proxy') {
      // The log table expands once its code has loaded and can move
      // the first account below the window. Navigate to the actual list.
      await until(selector('.log-table tr.log-tr') + '?.offsetWidth')
      await run("document.querySelector('.app-content').scrollTop=100000")
      await until(selector('.usage-list') + '?.offsetWidth')
      await run("document.querySelector('.usage-list').scrollIntoView()")
      await until(selector('.usage-row') + '?.offsetWidth')
      assert.equal(usageReads,1)
      const count = 'document.querySelectorAll(".usage-list .usage-row").length'
      assert.ok(await run(count) < 200)
      await run("document.querySelector('.app-content').scrollTop=100000")
      await until(selector('.usage-block:last-child .usage-row:last-child') + '?.offsetWidth')
      assert.match(await run(selector('.usage-block:last-child .usage-row:last-child') + '.textContent'), /1999|1,999|2000|2,000/)
      assert.ok(await run(count) < 200)
      await run('document.dispatchEvent(new KeyboardEvent("keydown",{ctrlKey:true,key:"f"}))')
      await until(count + ' === 2000')
      assert.equal(usageReads,1)
      await run("document.querySelector('.log-table').scrollIntoView()")
    }
    await click('.log-table tr.log-tr')
    await until(selector('.ant-drawer .detail-desc') + '?.offsetWidth')
    await click('.ant-drawer-close')
    await until('!' + selector('.ant-drawer .detail-desc') + '?.offsetWidth')
  }
  await run('location.hash = "#/logs"')
  await until(selector('.logs-page') + '?.offsetWidth')
  await wait(150)
  await verifyActivity(['log:appended'])
  await run('location.hash = "#/home"')
  await until(selector('.home') + '?.offsetWidth')
  await wait(100)
  assert.deepEqual(activity, [])
  assert.deepEqual(errors, [])
  console.log('Menus, lazy forms, log tables, activity suspension, restoration and drawers passed')
}

async function verifyRelay() {
  await render('zh-CN', 'relay')
  await verifyHover('.provider-item.current', '.pv-name')
  await verifyHover('.client-tile.applied', '.tile-name')
  assert.equal(await run('document.querySelectorAll(".provider-item .pv-model,.order-hint").length'), 0)
  const move = (x, y) => win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  const count = selector('.pv-model-count', 1)
  const color = el => run('getComputedStyle(' + el + ').color')
  const normal = await color(count)
  assert.equal(normal, await color(selector('.pv-url', 1)))
  const rect = await run(count + '.getBoundingClientRect().toJSON()')
  await move(rect.x + 5, rect.y + 5)
  await wait(230)
  assert.notEqual(await color(count), normal)
  assert.equal(await color(count), await color(selector('.pv-name', 1)))
  await move(rect.right + 12, rect.y + 5)
  await wait(230)
  assert.equal(await color(count), normal)

  await click('.pv-site')
  assert.equal(await run('!!document.querySelector(".provider-detail")'), false)
  await click('.pv-model-count', 1)
  assert.equal(await run('!!document.querySelector(".provider-detail")'), false)
  assert.match(await run('document.querySelector(".ant-modal-title").textContent'), /Atlas/)
  const cards = '.provider-models .card'
  assert.equal(await run('document.querySelectorAll("' + cards + '").length'), 2)
  assert.deepEqual(await run('Array.from(document.querySelectorAll(".provider-models .card-id"), e => e.textContent)'), ['atlas-custom', 'atlas-chat'])
  assert.deepEqual(await run('Array.from(document.querySelectorAll(".provider-models .card:first-child .spec-value"), e => e.textContent)'), ['32K', '8K'])
  assert.equal(await run('document.querySelectorAll(".provider-models .rate, .ant-modal-footer .ant-btn-primary").length'), 0)
  await verifyHover(cards, '.card-name')
  await run(selector('.effort-count') + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
  await until('document.querySelectorAll(".effort-item").length === 2')
  assert.deepEqual(await run('Array.from(document.querySelectorAll(".effort-item"), el => el.textContent.trim())'), ['low', 'high'])
  const search = async text => {
    await typeInto(selector(modal + ' input'), text)
  }
  await search('MODEL')
  await until('document.querySelectorAll(".provider-models .card").length === 1')
  assert.equal(await run(selector('.card-id') + '.textContent'), 'atlas-custom')
  await search('atlas-chat')
  await until('document.querySelector(".provider-models .card-id")?.textContent === "atlas-chat"')
  await search('missing')
  await until(selector('.ant-modal-container .ant-empty'))
  await click('.ant-modal-close')
  await click('.pv-model-count', 0)
  assert.equal(await run('document.querySelectorAll(".provider-models .card").length'), 3)
  await click('.ant-modal-close')
  await click('.tool-row .ant-btn-primary')
  await until(selector('.provider-form'))
  assert.equal(await run('document.querySelectorAll(".model-actions button").length'), 2)
  assert.doesNotMatch(await run('document.querySelector(".model-section").innerText'), /补全参数/)
  await click('.ant-modal-close')
  await verifyProviderDrawer()
  const order = () => run('Array.from(document.querySelectorAll(".provider-item"), el => el.dataset.id)')
  const start = await order()
  assert.deepEqual(start, ['p0', 'p1', 'p2', 'p3'])
  async function drag(hold, cancel = false) {
    const pointer = (type, index) => run('(' + ((type, index) => {
      const el = document.querySelectorAll('.provider-item')[index]
      const box = el.getBoundingClientRect()
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true,
        clientX: box.x + 20, clientY: box.y + 20, button: 0 }))
    }).toString() + ')(' + JSON.stringify(type) + ',' + index + ')')
    await pointer('pointerdown', 0)
    if (hold) await wait(300)
    await pointer('pointermove', 2)
    if (cancel) await run('window.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape"}))')
    await pointer('pointerup', 2)
    await wait(200)
  }
  await drag(false)
  assert.deepEqual(await order(), start)
  await drag(true, true)
  assert.deepEqual(await order(), start)
  await drag(true)
  const expected = ['p1', 'p2', 'p0', 'p3']
  assert.deepEqual(await order(), expected)
  assert.deepEqual(data['relay:state'].providers.map(p => p.id), expected)
  assert.equal(await run('document.querySelector(".provider-item.current").dataset.id'), 'p0')
  await click('.provider-item.current .pv-actions button')
  assert.equal(await run('!!document.querySelector(".provider-detail")'), false)
  assert.equal(data['relay:state'].currentId, 'p0')
  await click('.ant-modal-confirm-btns .ant-btn-primary')
  await until('!document.querySelector(".provider-item.current")')
  assert.equal(data['relay:server-status'].disabled, true)
  assert.deepEqual(await order(), expected)
  await click('.provider-item[data-id="p1"]')
  await click('.provider-footer button', 3)
  assert.equal(data['relay:state'].providers.length, 4)
  await click('.ant-modal-confirm-btns .ant-btn-primary')
  await until('!document.querySelector(".provider-detail")')
  assert.equal(data['relay:state'].providers.length, 3)
  assert.deepEqual(errors, [])
  await render('zh-CN', 'proxy')
  await verifyHover('.client-tile.applied', '.tile-name')
  console.log('Relay UI checks passed')
}

async function verifyHover(card, title) {
  const el = selector(card)
  await until(el)
  const { x, y } = await run('(' + el + ').getBoundingClientRect().toJSON()')
  const move = (x, y) => win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await move(x + 25, y + 25)
  await wait(220)
  const style = await run('(' + ((card, title) => {
    const el = document.querySelector(card)
    const styles = getComputedStyle(el)
    return [el.matches(':hover'), styles.transform, styles.boxShadow, styles.borderColor, getComputedStyle(el.querySelector(title)).color]
  }).toString() + ')(' + JSON.stringify(card) + ',' + JSON.stringify(title) + ')')
  assert.deepEqual(style.slice(0, 3), [true, 'none', 'none'], card)
  assert.equal(style[3], style[4])
  await move(1, 1)
}

async function verifyDropdownSpacing(count) {
  const rows = 'Array.from(document.querySelectorAll(".ant-dropdown-menu-item")).filter(row => row.offsetWidth)'
  await until(rows + '.length === ' + count)
  const gaps = await run(rows + `.map(row => {
    const icon = row.querySelector(':scope > .ant-dropdown-menu-item-icon')
    const label = row.querySelector(':scope > .ant-dropdown-menu-title-content')
    return icon && label ? label.offsetLeft - icon.offsetLeft - icon.offsetWidth : null
  })`)
  assert.deepEqual(gaps, Array(count).fill(4), 'Dropdown icon-to-label spacing')
}

// Exercise the first popup with a real DOM node. A replacement button can
// look identical but lose keyboard focus or anchor the portal to a comment.
async function verifyToolbar() {
  const privacy = 'document.querySelector(".meta-bar .anticon-setting").closest("button")'
  const panel = selector('.privacy-panel input[type=checkbox]')
  await run('window.toolbarButton = ' + privacy + '; window.toolbarButton.focus(); window.toolbarButton.click()')
  await until(panel + '?.offsetWidth')
  assert.ok(await run(privacy + ' === window.toolbarButton && document.activeElement === window.toolbarButton'))
  await run('window.toolbarButton.click()')
  await until('!' + panel + '?.offsetWidth')
  await run('window.toolbarButton.click()')
  await until(panel + '?.offsetWidth')
  await run('document.body.dispatchEvent(new MouseEvent("mousedown", {bubbles:true})); delete window.toolbarButton')
  await until('!' + panel + '?.offsetWidth')

  const mode = 'document.querySelector(".meta-bar .ant-dropdown-trigger .anticon-appstore").closest("button")'
  const items = 'document.querySelectorAll(".ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item")'
  await run(mode + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
  await verifyDropdownSpacing(3)
  assert.ok(await run(mode + '.classList.contains("ant-dropdown-open")'))
  await run(mode + '.dispatchEvent(new MouseEvent("mouseout",{bubbles:true}))')
  // Ant retains the menu DOM and hides it when the transition finishes.
  await until('!' + mode + '.classList.contains("ant-dropdown-open") && !' + items + '[0]?.offsetWidth')
}

async function verifySort() {
  for (const name of ['account', 'apikey']) {
    await render('zh-CN', name)
    if (name === 'account') {
      assert.equal(await run(selector('.account-card .subscription-tag') + '.textContent'), 'Pro')
      assert(!await run(selector('.account-card .subscription-tag svg')))
    }
    await verifyToolbar()
    const button = 'document.querySelector(".anticon-sort-descending").closest("button")'
    await run(button + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
    await until(selector('.ant-dropdown-menu-submenu-title'))
    const fields = await run('Array.from(document.querySelectorAll(".ant-dropdown-menu-submenu-title"), el => el.textContent.trim())')
    const at = fields.indexOf('近1天积分用量')
    assert(at > 0 && fields[at - 1] === '近1小时积分用量', JSON.stringify(fields))
    await click('.ant-dropdown-menu-submenu-title', at)
    const ids = await run('Array.from(document.querySelectorAll(".vg-row"), el => JSON.parse(el.dataset.row).slice(0,-1)).flat()')
    const sorted = name === 'account' ? ['a0', 'a1', 'a3', 'a4', 'a2'] : ['k3', 'k4', 'k2', 'k0']
    assert.deepEqual(ids.slice(0, sorted.length), sorted)
    // The test gateway is off, so no Key is pinned. Accounts still pin the IDE and CLI.
    await run(button + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
    const parent = selector('.ant-dropdown-menu-submenu-title', at)
    await until(parent + '.offsetWidth')
    await wait(300)
    const { x, y } = await run(parent + '.getBoundingClientRect().toJSON()')
    await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 12, y: y + 12 })
    await until('Array.from(document.querySelectorAll(".ant-dropdown-menu-item")).some(el => el.offsetWidth && el.textContent.includes("升序"))')
    await verifyDropdownSpacing(2)
    await run('Array.from(document.querySelectorAll(".ant-dropdown-menu-item")).find(el => el.offsetWidth && el.textContent.includes("升序")).click()')
    await wait(200)
    const asc = await run('Array.from(document.querySelectorAll(".vg-row"), el => JSON.parse(el.dataset.row).slice(0,-1)).flat()')
    const expected = name === 'account' ? ['a0', 'a1', 'a2', 'a4', 'a3'] : ['k2', 'k4', 'k3', 'k0']
    assert.deepEqual(asc.slice(0, expected.length), expected)
    for (const [icon, panel] of [['filter','filter'], ['appstore','group']]) {
      const trigger = 'document.querySelector(".meta-bar .ant-badge .anticon-' + icon + '").closest("button")'
      await run(trigger + '.click()')
      await until(selector('.' + panel + '-panel') + '?.offsetWidth')
      if (panel === 'filter') {
        assert.equal(await run(selector('.filter-panel') + '.offsetWidth'), 720)
        // Both fixtures have exactly one row at two days and six with a
        // 50-credit limit. The account grid also includes a synthetic add tile.
        const prefix = name === 'account' ? 'a' : 'k'
        const visible = 'Array.from(document.querySelectorAll(".vg-row"), row => JSON.parse(row.dataset.row).slice(0,-1)).flat().filter(id => id !== "__add__")'
        const setMax = async (index, value) => {
          const field = selector('.filter-panel input[placeholder="max"]', index)
          await typeInto(field, value)
        }
        const chips = '.filter-panel .model-count-chips .chip'
        assert.deepEqual(await run('Array.from(document.querySelectorAll("' + chips + '"), el => el.textContent)'),
          ['未获取(22)', '0 个(1)', '5 个(2)', '8 个(1)', '11 个(1)', '24 个(1)'])
        const matched = () => run(selector('.filter-footer .muted') + '.textContent')
        await click(chips, 0)
        assert.match(await matched(), /^命中 22 个/)
        await click(chips, 1)
        assert.match(await matched(), /^命中 23 个/)
        await click(chips, 0)
        assert.deepEqual(await run(visible), [prefix + '5'])
        await click('.filter-footer button')
        await click(chips, 2)
        assert.deepEqual(await run(visible + '.sort()'), [prefix + '1', prefix + '4'])
        await click(chips, 4)
        assert.deepEqual(await run(visible + '.sort()'), [prefix + '1', prefix + '2', prefix + '4'])
        await setMax(1, '50')
        await until(visible + '.length === 1')
        assert.deepEqual(await run(visible), [prefix + '2'])
        await click('.filter-footer button')
        assert.equal(await run('document.querySelectorAll("' + chips + '.on").length'), 0)
        await setMax(3, '2')
        await until(visible + '.length === 1')
        assert.deepEqual(await run(visible), [prefix + '19'])
        await setMax(3, '')
        await until(visible + '.length > 1')
        await setMax(1, '50')
        await until(visible + '.length === 6')
        assert.deepEqual(await run(visible), [2, 7, 12, 17, 22, 27].map(i => prefix + i))
        await click('.filter-footer button')
        assert.deepEqual(await run(visible + '.slice(0,' + expected.length + ')'), expected)
      } else {
        const columns = await run('getComputedStyle(' + selector('.group-panel .group-grid') + ').gridTemplateColumns.split(" ").length')
        assert.equal(columns, name === 'account' ? 3 : 4)
        assert.equal(await run(selector('.group-panel') + '.offsetWidth'), name === 'account' ? 540 : 720)
      }
      await run(trigger + '.click()')
      await until('!' + selector('.' + panel + '-panel') + '?.offsetWidth')
    }
    if (name === 'account') {
      const menu = selector('.account-card .action-row button[aria-haspopup="menu"]')
      await run(menu + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
      await until(menu + '.getAttribute("aria-expanded") === "true"')
      // Earlier toolbar menus may remain mounted with display:none.
      await until('Array.from(document.querySelectorAll(".ant-dropdown-menu-item")).some(item => item.offsetWidth)')
    } else {
      assert.ok(await run('document.querySelector(".switch-key-btn:enabled")?.offsetWidth'))
    }
    console.log(name, 'toolbar popups, focus, 24-hour sort, filters, groups and card controls passed')
  }
  assert.deepEqual(errors, [])
}

// npm run docs:screenshots -- --check-import
const taskMocks = Object.create(null)

// 只勾选筛选结果。恢复全表后滚动并刷新勾选项，检查实际请求范围和可见行的用量。
async function verifyBatch() {
  const trigger = `[...document.querySelectorAll('.app-content button')].find(b => b.querySelector('.anticon-sync') && !b.closest('.vg-cell') && /刷新/.test(b.innerText))`
  const input = selector('.search-group .search-input input')
  const waitForCount = count => until(
    `Number(${selector('.app-content .meta-bar .count-text')}?.innerText.replace(/[^0-9]/g, '')) === ${count}`
  )
  for (const name of ['apikey', 'account']) {
    const keys = name === 'apikey'
    const calls = []
    const done = Promise.withResolvers()
    taskMocks['refresh-log:upsert'] = log => {
      if (log.status !== 'running') done.resolve(log)
      return { success: true, data: { savedItems: log.success + log.failed } }
    }
    taskMocks['usage:record'] = () => ({ success: true, data: { recorded: true } })
    taskMocks['accounts:save'] = () => ({ success: true })
    taskMocks[keys ? 'keys:sync-entry' : 'accounts:check-status'] = arg => {
      calls.push(keys ? arg : arg.id)
      if (!keys) return { success: true, data: {
        ...arg, usage: { ...arg.usage, limit: 1000, current: 230, percentUsed: 0.23 }
      }}
      const row = data['keys:load'].keys[Number(arg.slice(1))]
      return { success: true, data: { ok: true, entry: {
        ...row, totalCredits: 1000, usedCredits: 230, lastCheckedAt: Date.now(), lastError: undefined
      }}}
    }
    await render('zh-CN', name, 'list', undefined, {
      refreshThrottleEvery: 0, apiKeyThrottleEvery: 0, concurrency: 10, apiKeyRefreshConcurrency: 10
    })
    await waitForCount(benchmarkRows)
    await typeInto(input, 'batchfixture')
    await waitForCount(batchSize)
    await click('.app-content .ant-checkbox-input')
    await until(trigger + '?.innerText.includes("（' + batchSize + '个）")')
    await typeInto(input, '')
    await waitForCount(benchmarkRows)
    assert(await run(trigger + '.innerText.includes("（' + batchSize + '个）")'))
    let start = trigger
    if (!keys) {
      await run(trigger + '.dispatchEvent(new MouseEvent("mouseover", {bubbles:true}))')
      start = `document.querySelector('.ant-dropdown-menu-item .anticon-sync')?.closest('li')`
      await until(start + '?.offsetWidth')
    }
    await run(`(() => {
      const viewport = document.querySelector('.vg-viewport')
      const frames = []
      let empty = 0, prev = performance.now(), raf
      function scroll() {
        const now = performance.now()
        frames.push(now - prev)
        prev = now
        if (!viewport.querySelector('.vg-row')) empty++
        viewport.scrollTop += 36
        raf = requestAnimationFrame(scroll)
      }
      raf = requestAnimationFrame(scroll)
      window.finishBatchScroll = () => {
        cancelAnimationFrame(raf)
        viewport.scrollTop = 0
        frames.sort((a, b) => a - b)
        return { empty, frames: frames.length, p95: Math.round(frames[Math.floor(frames.length * 0.95)]) }
      }
      (${start}).click()
    })()`)
    const timeout = setTimeout(() => done.reject(Error('Batch timed out: ' + calls.length)), 45000)
    const result = await done.promise.finally(() => clearTimeout(timeout))
    assert.equal(result.status, 'done')
    assert.equal(result.success, batchSize)
    assert.equal(result.failed, 0)
    assert.equal(calls.length, batchSize)
    assert.deepEqual(new Set(calls), new Set(Array.from({ length: batchSize }, (_, i) => (keys ? 'k' : 'a') + i)))
    await wait(300)
    const timings = await run('window.finishBatchScroll()')
    assert.equal(timings.empty, 0)
    assert(timings.frames > 0)
    await until(`[...document.querySelectorAll('.vg-cell [role=progressbar]')].slice(0,4)
      .map(el => el.getAttribute('aria-valuenow')).join(',') === '23,23,23,23'`)
    console.log('BATCH', name, calls.length, timings)
  }
  assert.deepEqual(errors, [])
}
async function verifyImport() {
  const states = () => run('Array.from(document.querySelectorAll(".import-row"), el => el.classList[1])')
  const start = async () => {
    await click(modal + ' .ant-btn-primary')
    await until(selector('.import-progress'))
    assert(!await run('document.querySelector(".ant-modal-container").querySelector("textarea, input[type=file], .ant-select, .file-list, .log-head")'))
  }
  const finish = () => until(selector('.import-progress .count') + '.innerText.includes("完成")')
  const type = text => typeInto(selector(modal + ' textarea'), text)
  const filter = i => click('.import-progress .ant-radio-button-wrapper', i)
  const close = async () => {
    await click('.import-progress .kal-batch-footer button')
    await until('!' + selector('.import-progress'))
  }
  const trigger = 'Array.from(document.querySelectorAll(".toolbar button")).find(el => el.innerText.replace(/\\s+/g,"")==="导入")'
  const openAccount = async i => {
    await run(trigger + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
    await verifyDropdownSpacing(2)
    await click('.ant-dropdown-menu-item', i)
  }
  const models = count => ({
    success: true, data: Array.from({ length: count }, (_, i) => ({ modelId: 'example-model-' + i }))
  })
  const checkTag = async card => {
    const tag = card + ' .card-model-count'
    const modal = '.model-list-modal'
    const total = 'document.querySelectorAll(".model-list-modal .model-card-grid .card").length'
    const selected = 'document.querySelectorAll(".card-selection input:checked").length'
    const label = selector(tag) + '?.textContent.trim()'
    await until(label + ' === "3 个模型"')
    const before = await run(selected)
    await click(tag)
    await until(total + ' === 4')
    await until(label + ' === "4 个模型"')
    assert(!await run(selector('.ant-drawer-open')))
    await click(modal + ' .ant-modal-footer .ant-btn-primary')
    await until(total + ' === 5')
    await click(modal + ' .ant-modal-footer .ant-btn-default')
    await until('!' + selector(modal))
    assert.equal(await run(label), '5 个模型')
    assert.equal(await run(selected), before)
  }
  const checkMenuQueries = async (card, channel) => {
    const legacy = card + ':not(:has(.card-model-count))'
    const queried = []
    taskMocks[channel] = input => {
      queried.push(typeof input === 'string' ? input : input.accountId)
      return models(queried.length === 1 ? 6 : 7)
    }
    const pickMenu = async label => {
      const item = '[...document.querySelectorAll(".ant-dropdown-menu-item")].find(el => el.offsetWidth && el.innerText.trim() === ' + JSON.stringify(label) + ')'
      await until(item)
      await run(item + '.click()')
    }
    await run(selector(legacy) + '.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true, clientX:260, clientY:250}))')
    await pickMenu('查询可用模型')
    await until('document.querySelectorAll(".model-list-modal .model-card-grid .card").length === 6')
    await click('.model-list-modal .ant-modal-footer .ant-btn-default')
    const updated = card + ':has(.card-model-count)'
    const countLabels = n => '[...document.querySelectorAll(".card-model-count")].filter(el => el.textContent.trim() === "' + n + ' 个模型").length'
    await until(countLabels(6) + ' === 1')
    await click(updated + ' .card-selection input')
    await click(legacy + ' .card-selection input')
    const batch = 'Array.from(document.querySelectorAll(".app-content button")).find(el => el.innerText.includes("批量操作（2个）"))'
    await until(batch)
    await run(batch + '.dispatchEvent(new MouseEvent("mouseover",{bubbles:true}))')
    await pickMenu('批量查询可用模型')
    await click('.batch-models-modal-base-dialog .kal-batch-footer .ant-btn-primary')
    await until(countLabels(7) + ' === 2')
    assert.equal(queried.length, 3)
    assert(queried.every(Boolean) && queried[1] !== queried[2])
    await click('.batch-models-modal-base-dialog .ant-modal-close')
    await until('!' + selector('.batch-models-modal-base-dialog'))
  }

  // Hold one response so filtering during a batch is deterministic.
  const pending = Promise.withResolvers()
  let attempts = 0
  const validated = []
  let manual = 3
  taskMocks['kiro:list-models'] = input => {
    if (input.accountId) return models(++manual)
    validated.push(input.accessToken)
    assert(!input.refreshToken && !input.clientSecret)
    return models(3)
  }
  taskMocks['accounts:save'] = () => ({ success: true })
  taskMocks['accounts:verify'] = async input => {
    if (input.refreshToken === 'delay') await pending.promise
    if (input.refreshToken === 'retry' && !attempts++) return { success: false, error: 'Fixture timeout' }
    const base = data['accounts:load'].accounts[0]
    return { success: true, data: { ...base, ...base.credentials, email: input.refreshToken + '@example.invalid',
      userId: input.refreshToken, accessToken: 'verified-' + input.refreshToken, refreshToken: input.refreshToken } }
  }
  await render('zh-CN', 'account')
  assert(!await run(selector('.card-model-count')))
  await openAccount(0)
  await until(selector('input[type=file]'))
  const files = [
    [{ refreshToken: 'delay' }, { refreshToken: 'retry' }, { email: 'missing@example.invalid' }],
    { accounts: [data['accounts:load'].accounts[0]] }
  ]
  await run('((input) => {const dt = new DataTransfer();' + JSON.stringify(files) +
    '.forEach((v,i) => dt.items.add(new File([JSON.stringify(v)], i+".json", {type:"application/json"})));' +
    'input.files=dt.files; input.dispatchEvent(new Event("change",{bubbles:true}))})(' + selector('input[type=file]') + ')')
  await until('document.querySelectorAll(".file-row").length === 2 && !document.querySelector(".ant-modal-container .ant-btn-primary").disabled')
  await start()
  await until('document.querySelectorAll(".import-row.fail").length === 2')
  assert.deepEqual(await states(), ['running', 'fail', 'fail', 'pending'])
  await filter(3)
  assert.deepEqual(await states(), ['fail', 'fail'])
  pending.resolve()
  await finish()
  await filter(2)
  assert.deepEqual(await states(), ['skipped'])
  await filter(1)
  assert.deepEqual(await states(), ['ok'])
  await filter(0)
  await click('.import-progress .ant-btn-primary')
  await finish()
  assert.deepEqual(await states(), ['ok', 'ok', 'fail', 'skipped'])
  await close()
  assert.deepEqual(validated, ['verified-delay', 'verified-retry'])
  await checkTag('.account-card')

  await openAccount(1)
  await type(JSON.stringify([{ refreshToken: 'text' }, { refreshToken: 'delay' }]))
  await start()
  await finish()
  assert.deepEqual(await states(), ['ok', 'skipped'])
  assert.deepEqual(validated, ['verified-delay', 'verified-retry', 'verified-text'])
  await close()

  await openAccount(1)
  await type(JSON.stringify(Array(2000).fill(null)))
  await start()
  await finish()
  assert((await states()).length < 40)
  await run('document.querySelector(".import-list").scrollTop = 9999999')
  await until('Array.from(document.querySelectorAll(".import-row .index")).some(n => n.innerText === "2000")')
  await filter(3)
  assert.equal(await run(selector('.import-row .index') + '.innerText'), '1')
  await close()
  await checkMenuQueries('.account-card', 'kiro:list-models')

  const calls = []
  const key = 'ksk_import_fixture_abcdefgh12345678'
  taskMocks['keys:import'] = () => {
    const current = data['keys:load']
    current.keys.push({ key, id: 'new', createdAt: Date.now(), region: current.region })
    return { success: true, data: { data: current, added: 1, skipped: 1, invalid: 1, outcomes: [
      { status: 'added', id: 'new' }, { status: 'invalid', error: 'Bad format' }, { status: 'skipped', id: 'new' }
    ] } }
  }
  taskMocks['keys:sync-entry'] = id => {
    calls.push(id)
    const entry = data['keys:load'].keys.find(row => row.id === id)
    return { success: true, data: calls.length === 1 ? { ok: false, error: 'Fixture timeout' } :
      { ok: true, entry: { ...entry, lastCheckedAt: Date.now(), modelCount: 3 } } }
  }
  let keyCount = 3
  taskMocks['keys:model-details'] = id => {
    assert.equal(id, 'new')
    return models(++keyCount)
  }
  await render('zh-CN', 'apikey')
  assert(!await run(selector('.card-model-count')))
  await run(trigger + '.click()')
  await type([key, '', 'invalid', key].join('\n'))
  await start()
  await finish()
  assert.deepEqual(await states(), ['fail', 'fail', 'skipped'])
  assert(!await run(selector('.import-progress') + '.innerText.includes(' + JSON.stringify(key) + ')'))
  await click('.import-progress .ant-btn-primary')
  await finish()
  assert.deepEqual(await states(), ['ok', 'fail', 'skipped'])
  assert.deepEqual(calls, ['new', 'new'])
  await close()
  await checkTag('.key-card')
  await checkMenuQueries('.key-card', 'keys:model-details')

  const homeQueries = []
  const queryHome = id => {
    homeQueries.push(id)
    return models(3 + homeQueries.filter(queried => queried === id).length)
  }
  taskMocks['kiro:list-models'] = ({ accountId }) => queryHome(accountId)
  taskMocks['keys:model-details'] = queryHome
  await render('zh-CN', 'home', undefined, 'top')
  assert.deepEqual(homeQueries, [])
  assert.deepEqual(accountReads, ['overview'])
  assert.deepEqual(keyReads, ['overview'])
  assert.deepEqual(await run(`Array.from(document.querySelectorAll('.home-card .tag-row'), row => [
    getComputedStyle(row).gap, row.querySelector('.card-model-count')?.textContent.trim() ?? ''
  ])`), [['6px', '3 个模型'], ['6px', ''], ['6px', '3 个模型']])
  await checkTag('.home-card:first-child')
  assert.deepEqual(accountReads, ['overview', 'rows'])
  assert.deepEqual(keyReads, ['overview'])
  await checkTag('.home-card:last-child')
  assert.deepEqual(keyReads, ['overview', 'rows'])
  assert.deepEqual(homeQueries, ['a0', 'a0', 'k0', 'k0'])
  assert.deepEqual(errors, [])
  console.log('File, text and API Key imports, model tags, context menus, batch queries and reloads passed')
}

// npm run build && npm run docs:screenshots -- --check-changelog
async function verifyChangelog() {
  const log = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
  const versions = [...log.matchAll(/^## \[([^\]]+)\]/gm)].map(match => match[1])
  const links = []
  ipcMain.removeHandler('app:open-external')
  ipcMain.handle('app:open-external', (_, url) => { links.push(url); return { success: true } })
  await render('zh-CN', 'about')
  const trigger = '.hero button:has(.anticon-history)'
  const article = selector('.ant-modal article.changelog')
  assert.equal(await run(selector(trigger) + '.innerText.trim()'), '更新日志')
  assert.equal(await run('performance.getEntriesByType("resource").some(e => e.name.includes("/CHANGELOG-"))'), false)
  await click(trigger)
  await until(article + '?.querySelector("h2")')
  const headings = await run('Array.from(' + article + '.querySelectorAll("h2"), h => h.textContent)')
  assert.deepEqual(headings.map(text => text.match(/\d+\.\d+\.\d+/)[0]), versions)
  assert(await run(article + '.querySelector("li strong") !== null'))
  await click('.changelog a[href="./INSTALL.md"]')
  assert.deepEqual(links, ['https://github.com/lucks-cloud/kiro-manager-lite/blob/main/INSTALL.md'])
  const input = selector('.version-jump input')
  await typeInto(input, versions.at(-1))
  await click('.ant-select-item-option')
  await until(article + '.scrollTop > 0')
  assert(await run('Math.abs(' + article + '.querySelector("h2:last-of-type").offsetTop - ' + article + '.scrollTop) < 2'))
  await click('.ant-modal-close')
  await until('!' + article)
  await click(trigger)
  await until(article + '?.querySelector("h2")')
  assert.equal(await run(article + '.scrollTop'), 0)
  assert.deepEqual(errors, [])
  console.log('Offline changelog, version navigation and external links passed')
}

// npm run docs:screenshots -- --check-cloud
const cloudMocks = Object.create(null)
async function verifyCloud() {
  const [life, mom, bar] = CLOUD_PRESETS
  const custom = 'https://relay.example.org:8443'
  const replacement = 'https://second.example.org'
  const saved = [], tested = [], confirmations = [], changes = []
  const firstConfirmation = Promise.withResolvers()
  const firstAddition = Promise.withResolvers()
  const saveCloud = patch => ({ success: true, data: Object.assign(data['settings:get'], patch) })
  cloudMocks['settings:confirm-cloud'] = request => {
    confirmations.push(request)
    assert.equal(request.previous, data['settings:get'].cloudUrl)
    assert.equal(request.wasEnabled, data['settings:get'].cloudEnabled)
    if (confirmations.length === 1) return firstConfirmation.promise
    return saveCloud({ cloudUrl: request.origin, cloudEnabled: true })
  }
  cloudMocks['settings:save'] = patch => {
    saved.push(patch)
    assert.deepEqual(patch, { cloudEnabled: false })
    return saveCloud(patch)
  }
  cloudMocks['settings:test-cloud'] = url => { tested.push(url); return { success: true, data: 25 } }
  cloudMocks['settings:change-custom-cloud'] = change => {
    changes.push(change)
    const settings = data['settings:get']
    const urls = settings.cloudCustomUrls.slice()
    if (change.action === 'add') {
      if (changes.length === 1) return firstAddition.promise
      return saveCloud({ cloudCustomUrls: [change.url, ...urls] })
    }
    if (changes.length === 3) return { success: false, error: 'CLOUD_TEST_FAILED' }
    const index = urls.indexOf(change.url)
    assert.notEqual(index, -1)
    if (change.action === 'edit') urls[index] = change.replacement
    else urls.splice(index, 1)
    const patch = settings.cloudUrl === change.url ? { cloudUrl: change.replacement ?? life, cloudEnabled: false } : {}
    return saveCloud({ ...patch, cloudCustomUrls: urls })
  }

  await render('zh-CN', 'setting', undefined, undefined, { cloudEnabled: false })
  const page = await run('document.body.innerText')
  assert.match(page, /云端查询可用模型与测活对话/)
  assert.match(page, /在线登录、凭据校验、日常令牌刷新和用量查询均使用本机网络/)
  assert.match(page, /外部客户端的对话始终走本机/)
  const pick = '.cloud-controls .ant-select'
  const input = selector('input.cloud-url-input')
  const submit = '.ant-modal-footer .ant-btn-primary'
  const toggle = selector('.cloud-enable')
  const consent = selector('.cloud-consent')
  const check = async (url, enabled) => {
    assert.equal(await run(selector('.cloud-controls .ant-select-content') + '.textContent'), url)
    assert.equal(await run(toggle + '.getAttribute("aria-checked")'), String(enabled))
    assert.equal(data['settings:get'].cloudUrl, url)
    assert.equal(data['settings:get'].cloudEnabled, enabled)
  }
  const tap = async css => {
    const rect = await run(selector(css) + '.getBoundingClientRect().toJSON()')
    const pos = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, button: 'left', clickCount: 1 }
    for (const type of ['mousePressed', 'mouseReleased']) {
      await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type, ...pos })
    }
    await wait(300)
  }
  const set = async value => {
    await typeInto(input, value)
    await wait(100)
  }
  const checkAddressError = async () => {
    const error = selector('.ant-modal .ant-form-item-explain-error')
    await until(error + '?.textContent.includes("正确部署云端中继或直连服务")')
    const gap = await run(selector(submit) + '.getBoundingClientRect().top - ' +
      selector('.ant-modal .ant-form-item-explain') + '.getBoundingClientRect().bottom')
    assert.ok(gap >= 10, 'Cloud address hint too close to the buttons: ' + gap)
  }
  const openConsent = async (origin, index) => {
    const count = confirmations.length
    const { cloudUrl: previous, cloudEnabled: wasEnabled } = data['settings:get']
    if (index === undefined) await click('.cloud-enable')
    else {
      await tap(pick)
      await click('.ant-select-item-option', index)
    }
    await until(consent + '?.offsetWidth')
    assert.equal(await run(selector('.ant-modal-title') + '.textContent.trim()'), '温馨提示')
    const scope = await run(consent + '.innerText')
    assert.match(scope, /仅获取可用模型和应用内测活弹窗的对话/)
    assert.match(scope, /本机通过校验后，会自动查询可用模型/)
    assert.equal(await run(selector('.cloud-consent strong') + '.textContent'), origin)
    const direct = [mom, bar].includes(origin)
    assert.equal(await run(selector('.cloud-consent .ant-tag') + '.textContent.trim()'), direct ? '直连' : '中继')
    const description = await run(selector('.cloud-mode-description') + '.innerText')
    assert.match(description, direct ? /AES-256-GCM.*可以解密请求/ : /双层 TLS/)
    assert.match(description, /HTTPS/)
    assert.equal(await run(selector(submit) + '.textContent.trim()'), '确认启用')
    assert(await run(selector(submit) + '.classList.contains("ant-btn-dangerous")'))
    assert.equal(confirmations.length, count)
    await check(previous, wasEnabled)
  }
  const cancel = async () => {
    await click('.ant-modal-footer .ant-btn-default')
    await until('!' + consent)
  }
  const approve = async origin => {
    const count = confirmations.length
    const { cloudUrl: previous, cloudEnabled: wasEnabled } = data['settings:get']
    await click(submit)
    await until('!' + consent)
    assert.deepEqual(confirmations.slice(count), [{ origin, previous, wasEnabled }])
    await check(origin, true)
  }

  await run(selector(pick) + '.scrollIntoView({block:"center"})')
  await wait(300)
  await check(life, false)
  assert.equal(await run('document.querySelectorAll(".cloud-controls .ant-btn").length'), 1)
  await openConsent(life)
  await cancel()
  await openConsent(life, 0)
  await cancel()
  await check(life, false)
  assert.deepEqual(confirmations, [])
  assert.deepEqual(saved, [])

  await tap(pick)
  await until(selector('.cloud-add') + '?.offsetWidth')
  assert(await run(selector('.cloud-controls input') + '.readOnly'))
  assert.equal(await run('document.querySelectorAll(".ant-select-item-group").length'), 2)
  assert.equal(await run(selector('.ant-select-item-group') + '.textContent.trim()'), '官方')
  assert.deepEqual(await run(`Array.from(document.querySelectorAll('.ant-select-item-option'), option => [
    option.querySelector('.cloud-option-url')?.textContent, option.querySelector('.ant-tag')?.textContent
  ])`), [[life, '中继'], [mom, '直连'], [bar, '直连']])

  await tap('.cloud-add')
  await until(input + '?.offsetWidth')
  await until('document.activeElement === ' + input)
  for (const value of ['hello', 'http://example.org', 'https://KIRO.life/']) {
    await set(value)
    assert(await run(selector(submit) + '.disabled'))
  }
  await set(' https://RELAY.example.org:8443/ ')
  await click(submit)
  assert(await run(input + '.disabled'))
  await check(life, false)
  firstAddition.resolve({ success: false, error: 'CLOUD_TEST_FAILED' })
  await checkAddressError()
  assert.deepEqual(data['settings:get'].cloudCustomUrls, [])
  await click(submit)
  await until('!' + input)
  assert.deepEqual(changes, [{ action: 'add', url: custom }, { action: 'add', url: custom }])
  await check(life, false)
  assert.deepEqual(data['settings:get'].cloudCustomUrls, [custom])
  assert.equal(await run(selector('.cloud-controls input') + '.getAttribute("aria-expanded")'), 'false')
  await tap(pick)
  await until('document.querySelectorAll(".ant-select-item-option").length === 4')
  assert.equal(await run(selector('.ant-select-item-option', 3) + '.querySelector(".ant-tag").textContent'), '中继')
  await tap('.cloud-add')
  await until(input + '?.offsetWidth')
  await set(custom + '/')
  assert(await run(selector(submit) + '.disabled'))
  await cancel()
  await until('!' + input)

  // A failed selection never replaces the active address or toggles the switch.
  await openConsent(mom, 1)
  await click(submit)
  assert.deepEqual(confirmations, [{ origin: mom, previous: life, wasEnabled: false }])
  assert(await run(toggle + '.disabled'))
  await check(life, false)
  firstConfirmation.resolve({ success: false, error: 'CLOUD_TEST_FAILED' })
  await until(selector('.cloud-consent .ant-alert-error') + '?.offsetWidth')
  await check(life, false)
  await approve(mom)
  await click('.cloud-controls .ant-btn-default')
  assert.deepEqual(tested, [mom])
  await openConsent(bar, 2)
  await cancel()
  await check(mom, true)
  await openConsent(bar, 2)
  await approve(bar)
  await click('.cloud-enable')
  assert(!await run(consent))
  assert.deepEqual(saved, [{ cloudEnabled: false }])
  await check(bar, false)
  await openConsent(bar)
  await approve(bar)

  // Editing a different URL must not select it or change the active connection.
  await tap(pick)
  await tap('.cloud-edit')
  await until(input + '?.offsetWidth')
  assert.equal(await run(input + '.value'), custom)
  assert(await run(selector(submit) + '.disabled'))
  await set(bar + '/')
  assert(await run(selector(submit) + '.disabled'))
  await set(replacement + '/')
  await click(submit)
  await checkAddressError()
  assert.deepEqual(data['settings:get'].cloudCustomUrls, [custom])
  await click(submit)
  await until('!' + input)
  await check(bar, true)
  assert.deepEqual(data['settings:get'].cloudCustomUrls, [replacement])
  await tap(pick)
  await tap('.cloud-delete')
  await until(selector('.cloud-delete-confirm') + '?.offsetWidth')
  assert(!await run(selector('.cloud-delete-confirm') + '.innerText.includes(' + JSON.stringify(life) + ')'))
  await cancel()
  await check(bar, true)
  assert.equal(changes.length, 4)

  await openConsent(replacement, 3)
  await cancel()
  await check(bar, true)
  await openConsent(replacement, 3)
  await approve(replacement)
  await tap(pick)
  await tap('.cloud-edit')
  await until(input + '?.offsetWidth')
  await set(custom)
  await click(submit)
  await until('!' + input)
  await check(custom, false)
  await openConsent(custom, 3)
  await approve(custom)
  await tap(pick)
  await tap('.cloud-delete')
  await until(selector('.cloud-delete-confirm') + '?.innerText.includes(' + JSON.stringify(life) + ')')
  await click(submit)
  await until('!' + selector('.cloud-delete-confirm'))
  assert.deepEqual(changes.at(-1), { action: 'delete', url: custom })
  await check(life, false)
  await tap(pick)
  assert(!await run('document.querySelector(".cloud-actions")'))
  assert(await run(selector('.cloud-add') + '?.offsetWidth'))
  assert.deepEqual(errors, [])
  console.log('Cloud selection, atomic consent, retry, validation, editing and deletion passed')
}

// npm run docs:screenshots -- --check-renderer
const rendererMocks = Object.create(null)
async function verifyRouteTransitions() {
  const go = path => run('location.hash = ' + JSON.stringify(path))
  const pending = Promise.withResolvers()
  let calls = 0
  rendererMocks['proxy:state'] = () => {
    calls++
    assert.ok(activity.includes('proxy:log'))
    return calls === 1 ? pending.promise : { success: false, error: 'Route fixture unavailable' }
  }
  await go('/proxy')
  for (let i = 0; i < 160 && !calls; i++) await wait(40)
  assert.equal(calls, 1)
  await go('/settings')
  await until(selector('.settings-view') + '?.offsetWidth')
  pending.resolve({ success: false, error: 'Obsolete navigation' })
  await wait(200)
  assert.deepEqual(activity, [])
  assert.equal(await run('document.body.innerText.includes("Obsolete navigation")'), false)
  await go('/proxy/local')
  await until('location.hash === "#/settings" && document.body.innerText.includes("Route fixture unavailable")')
  assert.equal(calls, 2)
  assert.deepEqual(activity, [])

  delete rendererMocks['proxy:state']
  for (const [link, expected, page] of [
    ['/proxy', '/proxy/local', '.proxy-page'],
    ['/proxy?tab=relay', '/proxy/relay', '.relay-page'],
    ['/unknown-route', '/home', '.home']
  ]) {
    await go(link)
    await until('location.hash === ' + JSON.stringify('#' + expected) + ' && ' + selector(page) + '?.offsetWidth')
  }
  await wait(100)
  assert.deepEqual(activity, [])
}

async function verifyChartHover() {
  for (const [page, trigger, channel] of [
    ['account', '.account-card .usage-block', 'usage:history'],
    ['apikey', '.key-card .usage-block', 'usage:history'],
    ['apikey', '.key-card .stat-cell.clickable', 'key-gateway:history']
  ]) {
    await render('zh-CN', page)
    const now = Date.now()
    // Multiple samples in one second can share a formatted axis label.
    const interval = page === 'account' ? 10 : 60000
    data[channel] = Array.from({ length: 30 }, (_, i) => ({
      at: now - (30 - i) * interval,
      current: i * 2, limit: 100, percentUsed: i * 0.02, delta: i ? 2 : 0,
      requests: i + 1, succeeded: i, credits: i * 1.5
    }))
    await click(trigger)
    const chart = selector('.ant-modal .chart-box svg.chart')
    const tip = selector('.chart-box .tooltip, .chart-box .chart-tip')
    await until(chart + '?.clientWidth')
    for (const [position, value] of [[0, 0], [1, 29]]) {
      await run(`((chart) => {
        const rect = chart.getBoundingClientRect()
        chart.dispatchEvent(new MouseEvent('mousemove', { bubbles: true,
          clientX: rect.x + rect.width * ${position}, clientY: rect.y + rect.height / 2 }))
      })(${chart})`)
      const expected = channel === 'usage:history' ? (value * 2) + ' / 100' : '请求 ' + (value + 1)
      await until(tip + '?.innerText.includes(' + JSON.stringify(expected) + ')')
    }
    await run(chart + '.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }))')
    await until('!' + tip)
  }
}

async function verifyWindowDialogs() {
  const choices = []
  rendererMocks['app:quit'] = () => { choices.push('app:quit'); return { success: true } }
  rendererMocks['app:close-choice'] = choice => { choices.push(choice); return { success: true } }
  await render('zh-CN', 'home')
  for (const index of [0, 1]) {
    win.webContents.send('app:confirm-quit')
    win.webContents.send('app:confirm-quit')
    const buttons = '.ant-modal-confirm-btns'
    await until(selector(buttons) + '?.offsetWidth')
    assert.equal(await run('document.querySelectorAll("' + buttons + '").length'), 1)
    await click(buttons + ' button', index)
    await until('!' + selector(buttons))
  }
  assert.deepEqual(choices, ['app:quit'])
  for (const index of [0, 1, 2]) {
    win.webContents.send('app:confirm-close')
    win.webContents.send('app:confirm-close')
    const footer = '.close-confirm-modal .ant-modal-footer'
    await click(footer + ' button', index)
    await until('!' + selector(footer) + '?.offsetWidth')
  }
  assert.deepEqual(choices, ['app:quit', 'cancel', 'quit', 'minimize'])
  delete rendererMocks['app:quit']
  delete rendererMocks['app:close-choice']
}

async function verifyToolTransitions() {
  const titles = await run('Array.from(document.querySelectorAll(".tool-tile .tile-title"), el => el.textContent)')
  assert.ok(titles.length)
  for (const [index, title] of titles.entries()) {
    // 直接点击并逐帧检查。通用 click() 的等待会漏掉只有面包屑的一帧。
    const firstFrame = await run(`(async () => {
      const grid = document.querySelector('.tool-grid')
      const start = performance.now()
      grid.querySelectorAll('.tool-tile')[${index}].click()
      do {
        await new Promise(requestAnimationFrame)
        if (!grid.offsetWidth) {
          return {
            title: document.querySelector('.app-titlebar strong')?.textContent,
            crumb: document.querySelector('.tool-detail .crumb-current')?.textContent,
            content: !!document.querySelector('.tool-detail .tool-card')?.offsetHeight
          }
        }
      } while (performance.now() - start < 5000)
      throw Error('Tool navigation timed out')
    })()`)
    assert.deepEqual(firstFrame, { title, crumb: title, content: true }, title)
    await run(selector('.tool-detail .back-btn') + '.click()')
    await until(selector('.tool-grid') + '?.offsetWidth')
  }
}

async function verifyChatOutput() {
  const start = '模型：**demo**\n时区：`UTC`\n\n![alt](https://example.invalid/img) <em>literal</em>'
  const section = '\n\n### 示例\n\n| 项目 | 数量 |\n| --- | --- |\n| A | 1 |\n| B | 2 |'
  const text = start + section.repeat(4)
  const area = '.test-output-panel .output-text'
  const body = selector('.test-output-panel .panel-body')
  const atBottom = '((el) => el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < 2)(' + body + ')'
  const scrollTo = top => run('new Promise(resolve => { const el = ' + body +
    '; el.addEventListener("scroll", () => resolve(true), { once: true }); el.scrollTop = ' + top + ' })')
  const thinking = '.test-output-panel .thinking-text'
  const toggle = '.test-output-panel .thinking-toggle'
  const thought = '模拟思考片段 A\n模拟思考片段 B'
  const beam = selector('.test-output-panel > .ant-border-beam')
  const beamCount = () => run('document.querySelectorAll(".ant-border-beam").length')
  for (const [name, card, channel] of [['account', 'account', 'kiro'], ['apikey', 'key', 'keys']]) {
    await render('zh-CN', name, 'compact', 'top', { themeMode: name === 'account' ? 'light' : 'dark' })
    const modelId = 'claude-opus-5.5', modelName = 'Claude Opus 5.5'
    const effort = { path: ['output_config', 'effort'], options: ['medium', 'high'], default: 'medium' }
    const content = '  Hello\n<demo>  '
    data['kiro:list-models'] = [{ modelId, modelName, rate: 2, effort }]
    data['keys:models'] = [{ id: modelId, name: modelName, rate: 2, effort }]
    const context = '# Additional Instructions\nCurrent model: ' + modelName + '\nCurrent local date and time: 2026-01-06 00:04:09 GMT+08:00 (Asia/Shanghai)'
    const requestBody = {
      conversationState: {
        history: [
          { userInputMessage: { origin: 'AI_EDITOR', modelId, content: context } },
          { assistantResponseMessage: { content: 'understood' } }
        ],
        currentMessage: { userInputMessage: { origin: 'AI_EDITOR', modelId, content, userInputMessageContext: {} } }
      },
      additionalModelRequestFields: { output_config: { effort: 'medium' } },
      ...(name === 'account' ? { profileArn: 'profile/demo' } : {})
    }
    const requestHeaders = { Authorization: 'Bearer fixture-only-1234' }
    let requestId, submitted
    const finished = Promise.withResolvers()
    rendererMocks[channel + ':chat-test'] = async (id, input) => {
      requestId = id
      submitted = input
      await finished.promise
      const frames = [
        { type: 'reasoningContentEvent', payload: { text: thought } },
        { type: 'assistantResponseEvent', payload: text },
        { type: 'meteringEvent', payload: { unit: 'credit', usage: data['kiro:chat-test'].credits } }
      ]
      const raw = { attempts: [{
        url: 'https://example.invalid/', requestHeaders, requestBody, status: 200, headers: {}, frames,
        outcome: 'success', durationMs: 100, truncated: false
      }] }
      return { success: true, data: { ...data['kiro:chat-test'], text, thinkingChars: thought.length, raw } }
    }
    await click('.' + card + '-card .action-row .anticon-thunderbolt')
    assert.equal(await beamCount(), 0)
    await typeInto(selector(modal + ' textarea'), content)
    await click(modal + ' .ant-btn-primary')
    await until(beam + '?.offsetWidth')
    assert.equal(await run(selector(area) + ' == null'), true)
    assert.equal(await run(beam + '.offsetParent === document.querySelector(".test-output-panel")'), true)
    await until(() => !!requestId)
    assert.equal(submitted.modelId, modelId)
    assert.equal(submitted.modelName, modelName)
    assert.equal(submitted.message, content)
    assert.deepEqual(submitted.additionalModelRequestFields, requestBody.additionalModelRequestFields)
    assert.ok(!Object.hasOwn(submitted, 'systemPrompt'))
    const push = chunk => win.webContents.send(channel + ':chat-chunk', { requestId, ...chunk })
    assert.equal(await run(selector(toggle) + ' == null'), true)
    push({ kind: 'thinking', delta: thought.slice(0, 7) })
    await until(selector(thinking) + '?.offsetWidth')
    assert.equal(await run(selector(toggle) + '.textContent'), '思考中')
    assert.equal(await run(selector(toggle) + '.getAttribute("aria-expanded")'), 'true')
    assert.equal(await run(selector(area) + ' == null'), true)
    push({ kind: 'thinking', delta: thought.slice(7) })
    await until(selector(thinking) + '?.textContent === ' + JSON.stringify(thought))
    if (name === 'account') {
      push({ kind: 'thinkingEnd' })
      await until(selector(toggle) + '?.textContent === "思考完成"')
      assert.equal(await run(selector(thinking) + '.hidden'), true)
    }
    win.webContents.send(channel + ':chat-chunk', { requestId, delta: text.slice(0, 5) })
    await until(selector(area) + '?.offsetWidth')
    await until(selector(toggle) + '?.getAttribute("aria-expanded") === "false"')
    assert.equal(await run(selector(toggle) + '.textContent'), '思考完成')
    assert.equal(await run(selector(area) + '.textContent'), text.slice(0, 5))
    assert.equal(await beamCount(), 1)
    // 长文本持续跟随，向上翻阅时暂停，滚回底部后恢复。Markdown 表格改变行高后也应保持到底。
    push({ delta: start.slice(5) + section.repeat(2) })
    await until(atBottom)
    await scrollTo('0')
    push({ delta: section })
    await until(selector(area) + '.textContent.length === ' + (start.length + 3 * section.length))
    assert.equal(await run(body + '.scrollTop'), 0)
    await scrollTo('el.scrollHeight')
    push({ delta: section })
    await until(selector(area) + '.textContent.length === ' + text.length + ' && ' + atBottom)
    finished.resolve()
    await until(selector(area + ' strong') + '?.offsetWidth')
    await until(atBottom)
    assert.equal(await beamCount(), 0)
    const summary = await run(selector('.test-output-panel + .ant-alert-success') + '.textContent')
    const label = name === 'account' ? '账号可用' : 'API Key 可用'
    assert.equal(summary, label + '：积分消耗 0.23 · 首字 804 ms · 总耗时 1186 ms · 共 ' + text.length + ' 字 · 思考 ' + thought.length + ' 字')
    await click(toggle)
    assert.equal(await run(selector(thinking) + '.textContent'), thought)
    assert.equal(await run(selector(thinking) + '.hidden'), false)
    await click(toggle)
    assert.equal(await run(selector(thinking) + '.hidden'), true)
    assert.equal(await run(selector(area + ' strong') + '.textContent'), 'demo')
    assert.equal(await run(selector(area + ' code') + '.textContent'), 'UTC')
    assert.ok(await run(selector(area + ' br') + ' != null'))
    assert.equal(await run(selector(area) + '.querySelectorAll("img, em").length'), 0)
    assert.match(await run(selector(area) + '.textContent'), /alt <em>literal<\/em>/)
    await click('.test-output-panel .panel-action')
    await until(selector('.chat-frame-list .raw-text') + '?.offsetWidth')
    assert.equal(await run(selector('.chat-frame-list .raw-text') + '.textContent'), JSON.stringify({ text: thought }))
    assert.equal(await run(selector('.chat-frame-list .raw-text', 1) + '.textContent'), text)
    const sections = await run(`Array.from(document.querySelectorAll('.test-output-panel-dialog .raw-section'))
      .slice(0, 3).map(el => [el.textContent, el.nextElementSibling.textContent])`)
    assert.deepEqual(sections.map(([label]) => label), ['请求头', '请求参数', '响应头'])
    assert.equal(sections[0][1], 'Authorization: Bearer ****1234')
    assert.equal(sections[1][1], JSON.stringify(requestBody, null, 2))
    let copied
    rendererMocks['clipboard:write'] = value => { copied = value; return { success: true } }
    await click('.test-output-panel-dialog .anticon-copy')
    await until(() => !!copied)
    delete rendererMocks['clipboard:write']
    assert.deepEqual(JSON.parse(copied).attempts[0].requestBody, requestBody)
    assert.ok(!copied.includes('fixture-only-1234'))
    await click('.test-output-panel-dialog .ant-btn-primary')

    // 让请求保持挂起，确认点击停止无需等待主进程返回。
    const pending = Promise.withResolvers()
    rendererMocks[channel + ':chat-test'] = () => pending.promise
    await click(modal + ' .ant-btn-primary')
    await until(beam + '?.offsetWidth')
    assert.equal(await run(selector(toggle) + ' == null'), true)
    if (name === 'account') {
      await click(modal + ' .ant-btn-dangerous')
      assert.equal(await beamCount(), 0)
    }
    pending.resolve({ success: false, error: 'Synthetic failure' })
    await until(selector('.test-output-panel + .ant-alert-error') + '?.offsetWidth')
    assert.equal(await beamCount(), 0)
    delete rendererMocks[channel + ':chat-test']
  }
}

// 用模拟数据让两条刷新通道同时限频，检查窄窗口分行和宽窗口恢复单行。
async function verifyRefreshControls() {
  rendererMocks['refresh-log:upsert'] = log => ({ success: true, data: { savedItems: log.success + log.failed } })
  rendererMocks['accounts:check-status'] = account => ({ success: true, data: account })
  rendererMocks['keys:sync-entry'] = id => ({
    success: true, data: { ok: true, entry: data['keys:load'].keys.find(key => key.id === id) }
  })
  try {
    await render('zh-CN', 'account', 'card', 'top', {
      autoRefreshUsage: true, refreshThrottleEvery: 5, refreshThrottleWaitSeconds: 60,
      autoRefreshApiKeyUsage: true, apiKeyThrottleEvery: 5, apiKeyThrottleWaitSeconds: 60
    })
    await until('document.querySelectorAll(".app-titlebar .throttle").length === 2')
    for (const width of [933, 1750]) {
      await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride', {
        width, height: 590, deviceScaleFactor: 1, mobile: false
      })
      await until('innerWidth === ' + width)
      const result = await run(`(() => {
        const bar = document.querySelector('.app-titlebar')
        const bounds = bar.getBoundingClientRect()
        const title = bar.querySelector('strong')
        const tasks = [...bar.querySelectorAll('.refresh-progress')]
        return {
          wrapped: bounds.height > 44,
          titleFits: title.offsetHeight < 2 * parseFloat(getComputedStyle(title).fontSize),
          contained: [...bar.children].every(el => {
            const rect = el.getBoundingClientRect()
            return rect.top >= bounds.top && rect.bottom <= bounds.bottom &&
              rect.left >= bounds.left && rect.right <= bounds.right
          }),
          readable: tasks.length === 2 && tasks.every(task => task.querySelector('.task-bar').offsetWidth > 0 &&
            task.querySelector('.task-text').getBoundingClientRect().right <
              task.querySelector('.stop-link').getBoundingClientRect().left)
        }
      })()`)
      assert.deepEqual(result, { wrapped: width === 933, titleFits: true, contained: true, readable: true })
    }
    await verifyRefreshInputs()
  } finally {
    delete rendererMocks['refresh-log:upsert']
    delete rendererMocks['accounts:check-status']
    delete rendererMocks['keys:sync-entry']
  }
}

async function verifyRefreshInputs() {
  await render('zh-CN', 'setting', undefined, 'side', {
    autoRefresh: true, autoRefreshUsage: true, autoRefreshApiKeyUsage: true
  })
  const fields = '.settings-view .ant-card:has(.throttle-fields) input[role="spinbutton"]'
  const cases = [
    ['keyRefreshInterval', 12], ['usageRefreshInterval', 23], ['concurrency', 11],
    ['refreshThrottleEvery', 250], ['refreshThrottleWaitSeconds', 0],
    ['apiKeyUsageRefreshInterval', 15], ['apiKeyRefreshConcurrency', 8],
    ['apiKeyThrottleEvery', 420], ['apiKeyThrottleWaitSeconds', 0]
  ]
  // 隐藏窗口需要模拟焦点，才能触发真实的失焦保存。
  await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true })
  try {
    for (const [index, [key, value]] of cases.entries()) {
      const input = selector(fields, index)
      const before = data['settings:get'][key]
      await typeInto(input, '')
      assert.equal(await run(input + '.value'), '', key)
      await typeInto(input, value)
      assert.equal(await run(input + '.value'), String(value), key)
      assert.equal(data['settings:get'][key], before, key)
      await run(input + '.blur()')
      await until(() => data['settings:get'][key] === value)
    }
    const concurrency = selector(fields, 2)
    await typeInto(concurrency, '99')
    await run(concurrency + '.blur()')
    await until(() => data['settings:get'].concurrency === 20)
    assert.equal(await run(concurrency + '.value'), '20')
  } finally {
    await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: false })
  }
}

async function verifyProxyTest() {
  const input = selector('input.proxy-url-input')
  const save = 'input.proxy-url-input + button'
  const test = '.proxy-test-button'
  const dialog = '.proxy-test-modal'
  const calls = []
  const slow = Promise.withResolvers()
  const sources = ['ipinfo.io', 'ipapi.co', 'ip.sb']
  const address = 'http://127.0.0.1:7890'
  rendererMocks['settings:test-proxy'] = source => {
    calls.push(source)
    if (calls.length === 2) return slow.promise
    if (calls.length === 3) return { success: true, data: { error: 'http', status: 429 } }
    return { success: true, data: { source, ip: '203.0.113.42', countryCode: 'US', region: 'California', city: 'San Jose' } }
  }
  await render('zh-CN', 'setting', undefined, 'top', { proxyUrl: '', proxyEnabled: false })
  assert.equal(await run('document.querySelectorAll("input.proxy-url-input").length'), 1)
  const browserCard = 'Array.from(document.querySelectorAll(".ant-card-head-title")).find(e => e.innerText === "内置浏览器").closest(".ant-card")'
  assert.equal(await run(browserCard + '.querySelectorAll(".ant-select").length'), 2)
  assert.match(await run(browserCard + '.innerText'), /浏览器地区[\s\S]*浏览器时区[\s\S]*跟随系统/)
  assert.equal(await run(browserCard + '.querySelector(".proxy-url-input, .proxy-test-button, .ant-switch")'), null)
  assert.equal(await run('!!' + selector(test)), false)
  await typeInto(input, '  ' + address + '  ')
  assert.equal(await run('!!' + selector(test)), false)
  const saving = Promise.withResolvers()
  rendererMocks['settings:save'] = () => saving.promise
  await click(save)
  assert.equal(await run('!!' + selector(test)), false)
  saving.resolve({ success: false, error: 'Save failed' })
  await until('!' + input + '.disabled')
  assert.equal(await run(input + '.value.trim()'), address)
  assert.equal(await run('!!' + selector(test)), false)
  delete rendererMocks['settings:save']
  await click(save)
  assert.equal(data['settings:get'].proxyUrl, address)
  assert.deepEqual(calls, [])
  await click(test)
  await until(selector(dialog + ' .ip-location') + '?.textContent.includes("美国")')
  assert.deepEqual(calls, sources)
  assert.equal(await run('document.querySelectorAll(".proxy-test-modal section").length'), 3)
  assert.equal(await run(selector(dialog + ' section', 1) + '.getAttribute("aria-busy")'), 'true')
  assert.match(await run(selector(dialog) + '.innerText'), /203\.0\.113\.42[\s\S]*San Jose[\s\S]*HTTP 429/)
  slow.resolve({ success: true, data: { error: 'timeout' } })
  await until(selector(dialog) + '.innerText.includes("连接超时")')
  await click(dialog + ' .ip-source button', 2)
  assert.deepEqual(calls, [...sources, sources[2]])
  assert.doesNotMatch(await run(selector(dialog) + '.innerText'), /429/)
  await click(dialog + ' .ant-modal-footer .ant-btn-primary')
  assert.deepEqual(calls, [...sources, sources[2], ...sources])
  assert.equal(data['settings:get'].proxyEnabled, false)
  await click(dialog + ' .ant-modal-close')
  await until('!' + selector(dialog))
  await typeInto(input, 'http://127.0.0.1:8888')
  await until('!' + selector(test))
  await typeInto(input, address)
  await until(selector(test) + '?.offsetWidth')
  await typeInto(input, '  ')
  await until('!' + selector(test))
  await click(save)
  assert.equal(data['settings:get'].proxyUrl, '')
  assert.equal(await run('!!' + selector(test)), false)
  assert.equal(calls.length, 7)
  delete rendererMocks['settings:test-proxy']
  console.log('Saved proxy button, disabled switch, independent results, errors, retry and clearing passed')
}

async function verifyRenderer() {
  await verifyWindowDialogs()
  await verifyProxyTest()
  await render('zh-CN', 'setting', undefined, 'side', { componentSize: 'default' })
  const choose = async (group, option) => {
    const button = selector('.choice-group', group) + '.querySelectorAll(".choice-card")[' + option + ']'
    await run(button + '.click()')
    await until(button + '.getAttribute("aria-checked") === "true"')
  }
  await choose(0, 2)
  await until('document.documentElement.classList.contains("dark")')
  await choose(2, 1)
  await until(selector('.app-shell.layout-top') + '?.offsetWidth')
  const appearance = async (name, value) => {
    const radio = selector('.appearance-choices input[name="' + name + '"][value="' + value + '"]')
    await run(radio + '.click()')
    await until(radio + '.checked')
    await until(() => data['settings:get'][name] === value)
  }
  await appearance('fontMode', 'serif')
  await appearance('radiusMode', '0')
  await until('getComputedStyle(document.body).fontFamily.includes("Georgia")')
  await until('getComputedStyle(document.querySelector(".settings-view .ant-card")).borderRadius === "0px"')
  await run(selector('input[name="radiusMode"]:checked') + '.focus()')
  for (const type of ['keyDown', 'keyUp']) {
    await win.webContents.debugger.sendCommand('Input.dispatchKeyEvent', {
      type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39
    })
  }
  await until(() => data['settings:get'].radiusMode === '0.3')
  await appearance('fontMode', 'auto')
  await appearance('radiusMode', 'auto')
  await until('!document.documentElement.style.getPropertyValue("--kal-radius")')
  await click('.settings-view .ant-radio-wrapper', 1)
  assert.equal(data['settings:get'].componentSize, 'large')

  const language = selector('.settings-view .ant-select')
  for (const [index, lang] of [[2, 'en'], [3, 'zh-TW'], [4, 'ja'], [5, 'ko'], [6, 'vi'], [1, 'zh-CN']]) {
    await run(language + '.dispatchEvent(new MouseEvent("mousedown",{bubbles:true,button:0}))')
    await click('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option', index)
    await until('document.documentElement.lang === ' + JSON.stringify(lang))
    const widths = await run('Array.from(document.querySelectorAll(".ant-space-compact .ant-input-number-input"), el => el.offsetWidth)')
    assert.ok(widths.length && widths.every(width => width >= 50), lang + ' number inputs ' + widths)
  }
  await choose(0, 1)
  await choose(2, 0)
  await until('!document.documentElement.classList.contains("dark") && !document.querySelector(".layout-top")')
  win.webContents.send('app:navigate', 'tools')
  await until(selector('.tool-grid') + '?.offsetWidth')
  await verifyToolTransitions()
  win.webContents.send('app:navigate', 'tools-kiro-credits')
  const rows = 'Array.from(document.querySelectorAll(".credits-table tr.ant-table-row"), row =>' +
    'Array.from(row.querySelectorAll("td"), cell => cell.textContent.trim()))'
  async function checkCredits(columns) {
    await until(selector('.credits-table td') + '?.offsetWidth')
    const plans = await run(rows)
    assert.ok(plans.length > 1 && plans.every(row => row.length === columns && row.every(Boolean)))
    return plans[1][1]
  }
  const dollars = await checkCredits(12)
  assert.match(dollars, /^\$/)
  await click('.tool-card .ant-radio-button-wrapper', 3)
  await checkCredits(10)
  await click('.tool-card .ant-radio-button-wrapper', 2)
  await click('.tool-card .anticon-transaction')
  await click('.ant-dropdown-menu-item', 1)
  await until(selector('.rate-input input') + '?.offsetWidth')
  await typeInto(selector('.rate-input input'), '7')
  await click(modal + ' .ant-modal-footer .ant-btn-primary')
  assert.equal(await checkCredits(12), '¥' + (Number(dollars.slice(1)) * 7).toFixed(2))
  await click('.tool-card .ant-radio-button-wrapper', 1)
  await until('document.querySelectorAll(".tool-card .ant-picker").length === 2')
  await click('.tool-detail .back-btn')
  await until(selector('.tool-grid') + '?.offsetWidth')
  await verifyRouteTransitions()
  await verifyChartHover()
  await verifyChatOutput()
  await verifyRefreshControls()
  assert.deepEqual(errors, [])
  console.log('Theme, layout, controls, six languages, navigation, tool transitions, credit calculator, chart hover, chat output and refresh controls passed')
}
