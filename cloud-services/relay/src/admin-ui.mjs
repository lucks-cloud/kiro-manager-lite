import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const read = file => readFileSync(new URL('../dist/' + file, import.meta.url))
const titles = { login: '管理登录', overview: '运行概览', records: '连接记录', proxy: '住宅代理', audit: '操作日志', about: '关于' }
const contentTypes = { js: 'text/javascript', css: 'text/css' }

// Traverse only the Vite graph. Shared libraries used for login are public.
// The other entry points, their CSS and their lazy imports require a session.
export function loadAdminUI() {
  const manifest = JSON.parse(read('.vite/manifest.json'))
  const assets = new Map(), pages = new Map()
  for (const [name, title] of Object.entries(titles)) {
    const entry = Object.values(manifest).find(item => item.isEntry && item.name === name)
    if (!entry) throw new Error('Missing admin entry ' + name)
    const links = new Set(), seen = new Set()
    function register(file) {
      const path = '/admin/' + file
      if (!assets.has(path)) {
        const type = contentTypes[file.split('.').pop()]
        if (!type) throw new Error('Unexpected admin asset type')
        const body = read(file)
        assets.set(path, { type, body, public: false })
      }
      if (name === 'login') assets.get(path).public = true
    }
    function visit(chunk, preload) {
      const id = chunk.file + ':' + preload
      if (seen.has(id)) return
      seen.add(id)
      register(chunk.file)
      for (const key of chunk.imports || []) visit(manifest[key], preload)
      for (const key of chunk.dynamicImports || []) visit(manifest[key], false)
      if (preload && chunk !== entry) links.add('<link rel="modulepreload" href="/admin/' + chunk.file + '">')
      for (const css of chunk.css || []) {
        register(css)
        if (preload) links.add('<link rel="stylesheet" href="/admin/' + css + '">')
      }
    }
    visit(entry, true)
    pages.set('/admin/' + name, { title, links: [...links].join('\n'), file: entry.file })
  }

  function page(res, path, policy) {
    const { title, links, file } = pages.get(path)
    // Ant Design inserts styles at runtime. Authorize just this document's styles.
    const nonce = randomBytes(18).toString('base64')
    res.setHeader('Content-Security-Policy', policy.replace("style-src 'self'", "style-src 'self' 'nonce-" + nonce + "'"))
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta property="csp-nonce" nonce="${nonce}">
<title>Kiro Cloud Service · ${title}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%234866ff' d='M8 27a8 8 0 0 1-1-16 10 10 0 0 1 19 2 7 7 0 0 1-1 14Z'/%3E%3C/svg%3E">
${links}
<script type="module" src="/admin/${file}"></script>
</head>
<body><div id="root"></div><noscript>请启用 JavaScript 以使用 Kiro Cloud Service。</noscript></body>
</html>`)
  }

  function asset(req, res, item) {
    res.setHeader('Content-Type', item.type + '; charset=utf-8')
    res.setHeader('Vary', 'Accept-Encoding')
    if (item.body.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      item.gzip ??= gzipSync(item.body)
      res.setHeader('Content-Encoding', 'gzip')
      return res.end(item.gzip)
    }
    res.end(item.body)
  }
  return { assets, pages, page, asset }
}
