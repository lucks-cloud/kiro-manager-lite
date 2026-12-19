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
const benchmark = gridHeap || process.argv.includes('--benchmark')
const checkCloud = process.argv.includes('--check-cloud')
const checkChangelog = process.argv.includes('--check-changelog')
const checkImport = process.argv.includes('--check-import')
const checkSort = process.argv.includes('--check-sort')
const checkDeferred = process.argv.includes('--check-deferred')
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
  while (!await run('Boolean(' + expr + ')')) {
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
const modal = '.ant-modal-content'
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
    await run(el + '.dispatchEvent(new MouseEvent("mouseenter",{bubbles:true}))')
    await click('.ant-dropdown-menu-item')
  }],
  'account-apikey-manager': ['/accounts', async () => click('.account-card .action-row .anticon-key')],
  'account-online-test': ['/accounts', async () => {
    await click('.account-card .action-row .anticon-thunderbolt')
    await click(modal + ' .ant-btn-primary')
    await until(selector('.ant-modal-content .ant-alert-success'))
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
  data = fixture(lang, benchmark ? 2000 : checkDeferred && name === 'home' ? 256 : 28, mode)
  Object.assign(data['settings:get'], settings)
  if (layout) data['settings:get'].layoutMode = layout
  if (checkDeferred) {
    data['proxy:state'].extraKeyCount = 3
    data['proxy:usage'] = Array.from({ length: 2000 }, (_, i) => ({
      accountId: 'id' + i, email: 'usage' + i + '@example.invalid',
      requests: i + 1, failed: i % 3, credits: i
    }))
  }
  if (checkDeferred && name === 'home') {
    const table = data['accounts:load']
    table.activeAccountId = data['kiro:get-active-token'] = data['kiro:cli-active'] = null
    for (const row of table.accounts) row.isActive = row.isActiveCli = false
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
  if (checkDeferred || benchmark || checkRelay || checkSort || checkImport || checkCloud || checkChangelog) return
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
    assert.equal(await run('document.querySelectorAll(".ant-modal-content").length'), 1, name)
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
  const png = await wc.debugger.sendCommand('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
  fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(png.data, 'base64'))
  console.log(lang, name, await run('document.querySelector(".app-content").scrollHeight'), text.slice(0, 24).replaceAll('\n',' '))
}
async function main() {
  await app.whenReady()
  app.dock?.hide()
  console.log('Ready')
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_, finish) => finish({ cancel: true }))
  const preload = fs.readFileSync(path.join(root, 'src/preload/api.ts'), 'utf8')
  for (const channel of new Set([...preload.matchAll(/invoke\('([^']+)'/g)].map(m => m[1]))) {
    ipcMain.handle(channel, (event, arg) => {
      if (checkDeferred && ['proxy:state', 'relay:logs', 'log:query'].includes(channel)) {
        snapshotReads++
        const required = {'proxy:state':'proxy:log','relay:logs':'relay:log','log:query':'log:appended'}[channel]
        if (!activity.includes(required)) errors.push(channel + ' before subscription')
      }
      if (channel === 'accounts:load') {
        accountReads.push(arg)
        if (arg === 'overview') return {success:true,data:fixture.initialAccounts(data[channel])}
      }
      if (channel === 'keys:load') {
        keyReads.push(arg)
        const table = data['keys:load']
        if (arg === 'overview' && !table.enabled && table.keys.length >= 128) {
          return {success:true,data:fixture.keyOverview(table)}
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
      if (checkCloud && cloudMocks[channel]) return cloudMocks[channel](arg)
      if (checkImport && importMocks[channel]) return importMocks[channel](arg)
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
  if (checkChangelog) return verifyChangelog()
  if (checkCloud) return verifyCloud()
  if (checkImport) return verifyImport()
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

async function verifyAccountActions() {
  const move = (x, y) => win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  const button = '.account-card.is-active .menu-button'
  const popup = '.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item'
  const visible = 'Array.from(document.querySelectorAll(' + JSON.stringify(popup) + ')).filter(el => el.offsetWidth)'
  const menu = visible + '.map(el => el.textContent.trim())'
  const hover = async (css, index = 0) => {
    const rect = await run(selector(css, index) + '.getBoundingClientRect().toJSON()')
    assert.ok(rect.width && rect.height)
    await move(rect.x + rect.width / 2, rect.y + rect.height / 2)
  }
  await until(selector(button) + '?.offsetWidth')
  await hover(button)
  await until(visible + '.length === 2', 2500)
  assert.deepEqual(await run(menu), ['退出 Kiro IDE', '登录 Kiro CLI（含 KiroCrew）'])
  await wait(250)
  await hover(popup)
  await wait(250)
  assert.equal(await run(visible + '.length'), 2, 'Menu closed while crossing to a menu item')
  await move(1, 1)
  await until(visible + '.length === 0', 2000)
  await hover(button, 1)
  await until(visible + '.length === 2', 2500)
  assert.deepEqual(await run(menu), ['刷新密钥', '刷新用量与积分'])
  await move(1, 1)
  await until(visible + '.length === 0', 2000)
  await hover(button)
  await until(visible + '.length === 2', 2500)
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
  await run(selector(button) + '.dispatchEvent(new MouseEvent("mouseenter"));' +
    'document.querySelector(".vg-viewport").scrollTop = 1e7')
  await until('!document.querySelector(".account-card.is-active")')
  await wait(240)
  assert.equal(await run(visible + '.length'), 0, 'A recycled card opened the previous account menu')
  assert.equal(await run('document.querySelectorAll(".menu-button[aria-expanded=true]").length'), 0)
  await run('document.querySelector(".vg-viewport").scrollTop = 0')
  await until(selector(button) + '?.querySelector(".anticon-logout")')
}

async function measureGrid() {
  for (const mode of ['card', 'compact', 'list']) for (const name of ['account', 'apikey']) {
    const initialReads = gatewayStatsReads
    await render('zh-CN', name, mode)
    const result = await run('(' + exercise.toString() + ')()')
    if (name === 'account') await verifyAccountActions()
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
      // Exercise all list breakpoints, including growing back to a wide window.
      for (const width of [1850, 1600, 1310, 975, 1670]) {
        await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride', {
          width, height: 1070, deviceScaleFactor: 1, mobile: false
        })
        await wait(125)
        const issue = await run('(' + checkCardLayout.toString() + ')(' + JSON.stringify(mode) + ')')
        assert.equal(issue, null, [lang, name, mode, width, issue].join(' '))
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
  await run(input + '.value = "Atlas Studio";' + input + '.dispatchEvent(new Event("input", {bubbles:true}))')
  const url = selector('.provider-form .inline-row input')
  await run(url + '.value = "https://edit.example.invalid/v1";' + url + '.dispatchEvent(new Event("input", {bubbles:true}))')
  await click('.model-actions button')
  await until(selector('.picker-row', 2))
  await click('.picker-row', 2)
  await click('.ant-modal-content:has(.picker) .ant-modal-footer .ant-btn-default')
  assert.equal(await run('document.querySelectorAll(".model-row").length'), 2)
  assert.equal(await run('document.querySelector(".model-row:last-child .row-context input").value'), '')
  await click('.model-actions button')
  await click('.picker-row', 2)
  await click('.ant-modal-content:has(.picker) .ant-modal-footer .ant-btn-primary')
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
  const item = selector(nav + ' [data-menu-id="keys"]')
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
  const accounts = selector(nav + ' [data-menu-id="accounts"]')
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
    ['account','light','default',32,['all','email','nickname','note']],
    ['apikey','dark','large',40,['all','key','email','note']]
  ]) {
    await render('en', page, 'card', 'side', {themeMode,componentSize})
    const select = selector('.search-group select')
    const input = selector('.search-group input')
    const visible = 'document.querySelectorAll(".account-card,.key-card").length'
    const dimensions = await run(`(function(select,box){
      const a = select.getBoundingClientRect(), b = box.getBoundingClientRect()
      const style = getComputedStyle(select)
      return { width:a.width, height:a.height, align:a.top===b.top && a.bottom===b.bottom,
        gap:b.left-a.right, dark:document.documentElement.classList.contains('dark'),
        background:style.backgroundColor, color:style.color }
    })(${select}, ${selector('.search-group .search-input')})`)
    assert.equal(dimensions.width,112)
    assert.equal(dimensions.height,height)
    assert.equal(dimensions.align,true)
    assert.equal(dimensions.gap,-1)
    assert.equal(dimensions.dark,themeMode === 'dark')
    assert.notEqual(dimensions.background, dimensions.color)
    assert.deepEqual(await run('Array.from('+select+'.options,o=>o.value)'),scopes)
    const initial = await run(input+'.placeholder')
    assert.ok(initial && await run(select+'.getAttribute("aria-label")'))
    await run(select+'.focus()')
    assert.ok(await run('document.activeElement === '+select))
    await win.webContents.debugger.sendCommand('Input.dispatchKeyEvent',{type:'char',key:'e',text:'e'})
    await until(select+'.value === "email"')
    await until(input+'.placeholder !== '+JSON.stringify(initial))
    await run('((el)=>{el.value="USER103@example.invalid";el.dispatchEvent(new Event("input",{bubbles:true}))})('+input+')')
    await until(visible+' === 1')
    await run('((el)=>{el.value="note";el.dispatchEvent(new Event("change",{bubbles:true}))})('+select+')')
    await until(visible+' === 0')
    await click('.search-group .ant-input-clear-icon')
    await until(visible+' > 1')
    assert.equal(await run(input+'.value'),'')
    assert.equal(await run(select+'.value'),'note')
  }
}

async function verifyProxyUsagePages() {
  const root = '.proxy-keys-modal '
  const recent = root + '[data-box="recent"] '
  const count = 'document.querySelectorAll(' + JSON.stringify(recent + 'tr.ant-table-row') + ').length'
  await click('.addr-grid .key-block:last-child .text-actions button',2)
  await click(root + '.row-actions button')
  await click(root + '.detail-tabs .ant-tabs-tab',1)
  await until(selector(root + '[data-box="model"] tr.ant-table-row') + '?.textContent.includes("example")')
  await click(root + '.detail-tabs .ant-tabs-tab',2)
  await until(count + ' === 20')
  const summary = { id:'sample',mode:'summary' }
  const last = { id:'sample',mode:'page',offset:40,baseCount:41,firstAt:1700000000000 }
  assert.deepEqual(proxyKeyReads,[summary])
  await click(recent + '.ant-pagination-item-3')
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

async function verifyDeferred() {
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
      await run("document.querySelector('.client-placeholder').scrollIntoView({block:'center'})")
      await until(selector('.client-tile') + '?.offsetWidth')
      assert.equal(clientScans,2)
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
      await run('((el) => { el.value = "8992"; el.dispatchEvent(new Event("input",{bubbles:true})) })(' +
        selector('.port-form input') + ')')
      await until(selector('.ant-modal-content .ant-alert-warning') + '?.offsetWidth')
      assert.match(await run(selector('.ant-modal-content .ant-alert-warning') + '.textContent'), /4/)
      await click(modal + ' .ant-modal-close')
      await run("document.querySelector('.client-placeholder').scrollIntoView({block:'center'})")
      await until(selector('.client-tile') + '?.offsetWidth')
      assert.equal(clientScans,5)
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
  await run(selector('.effort-count') + '.dispatchEvent(new MouseEvent("mouseenter", {bubbles:true}))')
  await until('document.querySelectorAll(".effort-item").length === 2')
  assert.deepEqual(await run('Array.from(document.querySelectorAll(".effort-item"), el => el.textContent.trim())'), ['low', 'high'])
  const search = async text => {
    await run('(() => {const el = document.querySelector(".ant-modal-content input"); el.value = ' + JSON.stringify(text) + '; el.dispatchEvent(new Event("input",{bubbles:true}))})()')
  }
  await search('MODEL')
  await until('document.querySelectorAll(".provider-models .card").length === 1')
  assert.equal(await run(selector('.card-id') + '.textContent'), 'atlas-custom')
  await search('atlas-chat')
  await until('document.querySelector(".provider-models .card-id")?.textContent === "atlas-chat"')
  await search('missing')
  await until(selector('.ant-modal-content .ant-empty'))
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
  await run(mode + '.dispatchEvent(new MouseEvent("mouseenter"))')
  await until(items + '.length === 3 && ' + items + '[0].offsetWidth')
  assert.ok(await run(mode + '.classList.contains("ant-dropdown-open")'))
  await run(mode + '.dispatchEvent(new MouseEvent("mouseleave"))')
  // Ant retains the menu DOM and hides it when the transition finishes.
  await until('!' + mode + '.classList.contains("ant-dropdown-open") && !' + items + '[0]?.offsetWidth')
}

async function verifySort() {
  for (const name of ['account', 'apikey']) {
    await render('zh-CN', name)
    await verifyToolbar()
    const button = 'document.querySelector(".anticon-sort-descending").closest("button")'
    await run(button + '.dispatchEvent(new MouseEvent("mouseenter", {bubbles:true}))')
    await until(selector('.ant-dropdown-menu-submenu-title'))
    const fields = await run('Array.from(document.querySelectorAll(".ant-dropdown-menu-submenu-title"), el => el.textContent.trim())')
    const at = fields.indexOf('近1天积分用量')
    assert(at > 0 && fields[at - 1] === '近1小时积分用量', JSON.stringify(fields))
    await click('.ant-dropdown-menu-submenu-title', at)
    const ids = await run('Array.from(document.querySelectorAll(".vg-row"), el => JSON.parse(el.dataset.row).slice(0,-1)).flat()')
    const sorted = name === 'account' ? ['a0', 'a1', 'a3', 'a4', 'a2'] : ['k3', 'k4', 'k2', 'k0']
    assert.deepEqual(ids.slice(0, sorted.length), sorted)
    // The test gateway is off, so no Key is pinned. Accounts still pin the IDE and CLI.
    await run(button + '.dispatchEvent(new MouseEvent("mouseenter", {bubbles:true}))')
    const parent = selector('.ant-dropdown-menu-submenu-title', at)
    await until(parent + '.offsetWidth')
    await wait(300)
    const { x, y } = await run(parent + '.getBoundingClientRect().toJSON()')
    await win.webContents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 12, y: y + 12 })
    await until('Array.from(document.querySelectorAll(".ant-dropdown-menu-item")).some(el => el.offsetWidth && el.textContent.includes("升序"))')
    await run('Array.from(document.querySelectorAll(".ant-dropdown-menu-item")).find(el => el.offsetWidth && el.textContent.includes("升序")).click()')
    await wait(200)
    const asc = await run('Array.from(document.querySelectorAll(".vg-row"), el => JSON.parse(el.dataset.row).slice(0,-1)).flat()')
    const expected = name === 'account' ? ['a0', 'a1', 'a2', 'a4', 'a3'] : ['k2', 'k4', 'k3', 'k0']
    assert.deepEqual(asc.slice(0, expected.length), expected)
    for (const [icon, panel] of [['filter','filter'], ['appstore','group']]) {
      const trigger = 'document.querySelector(".meta-bar .anticon-' + icon + '").closest("button")'
      await run(trigger + '.click()')
      await until(selector('.' + panel + '-panel') + '?.offsetWidth')
      if (panel === 'filter') {
        // Both fixtures have exactly one row at two days and six with a
        // 50-credit limit. The account grid also includes a synthetic add tile.
        const prefix = name === 'account' ? 'a' : 'k'
        const visible = 'Array.from(document.querySelectorAll(".vg-row"), row => JSON.parse(row.dataset.row).slice(0,-1)).flat().filter(id => id !== "__add__")'
        const setMax = async (index, value) => {
          const field = selector('.filter-panel input[placeholder="max"]', index)
          await run(field + '.value = ' + JSON.stringify(value) + '; ' +
            field + '.dispatchEvent(new Event("input", {bubbles:true}))')
        }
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
      }
      await run(trigger + '.click()')
      await until('!' + selector('.' + panel + '-panel') + '?.offsetWidth')
    }
    if (name === 'account') {
      const menu = selector('.account-card .action-row button[aria-haspopup="menu"]')
      await run(menu + '.dispatchEvent(new MouseEvent("mouseenter",{bubbles:true}))')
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
const importMocks = Object.create(null)
async function verifyImport() {
  const states = () => run('Array.from(document.querySelectorAll(".import-row"), el => el.classList[1])')
  const start = async () => {
    await click(modal + ' .ant-btn-primary')
    await until(selector('.import-progress'))
    assert(!await run('document.querySelector(".ant-modal-content").querySelector("textarea, input[type=file], .ant-select, .file-list, .log-head")'))
  }
  const finish = () => until(selector('.import-progress .count') + '.innerText.includes("完成")')
  const type = text => run('((el) => {el.value=' + JSON.stringify(text) +
    '; el.dispatchEvent(new Event("input", {bubbles:true}))})(' + selector(modal + ' textarea') + ')')
  const filter = i => click('.import-progress .ant-radio-button-wrapper', i)
  const close = () => click('.import-progress .kal-batch-footer button')
  const trigger = 'Array.from(document.querySelectorAll(".toolbar button")).find(el => el.innerText.replace(/\\s+/g,"")==="导入")'
  const openAccount = async i => {
    await run(trigger + '.dispatchEvent(new MouseEvent("mouseenter", {bubbles:true}))')
    await click('.ant-dropdown-menu-item', i)
  }

  // Hold one response so filtering during a batch is deterministic.
  const pending = Promise.withResolvers()
  let attempts = 0
  importMocks['accounts:save'] = () => ({ success: true })
  importMocks['accounts:verify'] = async input => {
    if (input.refreshToken === 'delay') await pending.promise
    if (input.refreshToken === 'retry' && !attempts++) return { success: false, error: 'Fixture timeout' }
    const base = data['accounts:load'].accounts[0]
    return { success: true, data: { ...base, ...base.credentials, email: input.refreshToken + '@example.invalid' } }
  }
  await render('zh-CN', 'account')
  await openAccount(0)
  const files = [
    [{ refreshToken: 'delay' }, { refreshToken: 'retry' }, { email: 'missing@example.invalid' }],
    { accounts: [data['accounts:load'].accounts[0]] }
  ]
  await run('((input) => {const dt = new DataTransfer();' + JSON.stringify(files) +
    '.forEach((v,i) => dt.items.add(new File([JSON.stringify(v)], i+".json", {type:"application/json"})));' +
    'input.files=dt.files; input.dispatchEvent(new Event("change",{bubbles:true}))})(' + selector('input[type=file]') + ')')
  await until('document.querySelectorAll(".file-row").length === 2 && !document.querySelector(".ant-modal-content .ant-btn-primary").disabled')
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

  const calls = []
  const key = 'ksk_import_fixture_abcdefgh12345678'
  importMocks['keys:import'] = () => {
    const current = data['keys:load']
    current.keys.push({ key, id: 'new', createdAt: Date.now(), region: current.region })
    return { success: true, data: { data: current, added: 1, skipped: 1, invalid: 1, outcomes: [
      { status: 'added', id: 'new' }, { status: 'invalid', error: 'Bad format' }, { status: 'skipped', id: 'new' }
    ] } }
  }
  importMocks['keys:sync-entry'] = id => {
    calls.push(id)
    return { success: true, data: calls.length === 1 ? { ok: false, error: 'Fixture timeout' } : { ok: true } }
  }
  await render('zh-CN', 'apikey')
  await run(trigger + '.click()')
  await until(selector(modal + ' textarea'))
  await type([key, '', 'invalid', key].join('\n'))
  await start()
  await finish()
  assert.deepEqual(await states(), ['fail', 'fail', 'skipped'])
  assert(!await run(selector('.import-progress') + '.innerText.includes(' + JSON.stringify(key) + ')'))
  await click('.import-progress .ant-btn-primary')
  await finish()
  assert.deepEqual(await states(), ['ok', 'fail', 'skipped'])
  assert.deepEqual(calls, ['new', 'new'])
  assert.deepEqual(errors, [])
  console.log('File, text and API Key imports passed')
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
  await run('((el) => { el.focus(); el.value = ' + JSON.stringify(versions.at(-1)) +
    '; el.dispatchEvent(new Event("input", { bubbles: true })) })(' + input + ')')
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

  await render('zh-CN', 'setting')
  const pick = '.cloud-controls .ant-select-selector'
  const input = selector('input.cloud-url-input')
  const submit = '.ant-modal-footer .ant-btn-primary'
  const toggle = selector('.cloud-enable')
  const consent = selector('.cloud-consent')
  const check = async (url, enabled) => {
    assert.equal(await run(selector('.cloud-controls .ant-select-selection-item') + '.textContent'), url)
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
    await run('((el) => {el.value=' + JSON.stringify(value) +
      '; el.dispatchEvent(new Event("input", {bubbles:true}))})(' + input + ')')
    await wait(100)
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
    assert.equal(await run(selector('.cloud-consent strong') + '.textContent'), origin)
    assert.equal(await run(selector('.cloud-consent .ant-tag') + '.textContent.trim()'),
      [mom, bar].includes(origin) ? '独立中继' : '中继')
    assert((await run(selector('.cloud-mode-description') + '.innerText')).includes('双层 TLS'))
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
  const warning = await run(selector('.cloud-consent .ant-alert-warning') + '.textContent')
  for (const field of ['Refresh Token', 'Access Token', 'Client ID', 'Client Secret', 'API Key']) {
    assert(warning.includes(field))
  }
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
  ])`), [[life, '中继'], [mom, '独立中继'], [bar, '独立中继']])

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
  await until(selector('.ant-modal .ant-form-item-explain-error') + '?.offsetWidth')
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
  await until(selector('.ant-modal .ant-form-item-explain-error') + '?.offsetWidth')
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
