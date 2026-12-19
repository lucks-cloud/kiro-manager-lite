// Find source modules unreachable from the Electron build. A file can still
// provide exported types, so include type-only imports in the graph.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import ts from 'typescript'
import { apiMethods } from './desktop-api.mjs'
import { packageName, reviewPackages } from './package-references.mjs'

const roots = ['src']
const files = new Set(roots.flatMap(root => readdirSync(root, { recursive: true })
  .filter(file => /\.(vue|ts)$/.test(file))
  .map(file => join(root, file))))
const queue = [
  'src/main/index.ts', 'src/preload/index.ts', 'src/preload/portalBar.ts', 'src/renderer/src/main.ts',
  ...[...files].filter(file => file.endsWith('.d.ts') || /[/\\]locales[/\\][^/\\]+[/\\]index.ts$/.test(file))
].map(file => normalize(file))
function scriptOf(source) {
  let code = readFileSync(source, 'utf8')
  if (source.endsWith('.vue')) {
    code = [...code.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n')
  }
  return code
}
function localPath(source, fileName) {
  return fileName.startsWith('.') ? join(dirname(source), fileName)
    : normalize(fileName.replace(/^@\//, 'src/renderer/src/').replace(/^@shared\//, 'src/shared/'))
}
function moduleTarget(source, fileName) {
  const file = localPath(source, fileName)
  return [file, file + '.ts', file + '.vue', join(file, 'index.ts')].find(path => files.has(path))
}
// Follow raw icon imports and relative URLs in reachable stylesheets.
// Template-only and computed paths may need human review, so unmatched
// resources are reported as candidates instead of being removed.
const assetRoot = 'src/renderer/src/assets'
const assets = new Set(readdirSync(assetRoot, { recursive: true, withFileTypes: true })
  .filter(item => item.isFile() && !item.name.startsWith('.'))
  .map(item => join(item.parentPath, item.name)))
const usedAssets = new Set()
function recordStyle(source, text) {
  const css = text.replace(/\/\*[\s\S]*?\*\//g, '')
  for (const match of css.matchAll(/(?:url\(\s*|@import\s+)['"]?([^\s)'"]+)/g)) {
    recordAsset(source, match[1], true)
  }
}
function recordAsset(source, reference, css = false) {
  const [name] = reference.split(/[?#]/)
  const path = css && !name.startsWith('@/') ? join(dirname(source), name) : localPath(source, name)
  if (!assets.has(path) || usedAssets.has(path)) return
  usedAssets.add(path)
  if (path.endsWith('.css')) recordStyle(path, readFileSync(path, 'utf8'))
}
const packages = new Set()
function recordPackage(specifier) {
  const name = packageName(specifier)
  if (!name) return
  packages.add(name)
}
const seen = new Set()
for (const source of queue) {
  if (seen.has(source)) continue
  seen.add(source)
  const code = scriptOf(source)
  for (const { fileName } of ts.preProcessFile(code, true, true).importedFiles) {
    const target = moduleTarget(source, fileName)
    if (target) queue.push(target)
    else {
      recordAsset(source, fileName)
      recordPackage(fileName)
    }
  }
  if (source.endsWith('.vue')) {
    const text = readFileSync(source, 'utf8')
    for (const style of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) recordStyle(source, style[1])
  }
}
const unused = [...files].filter(path => !seen.has(path))
console.log(`Checked ${files.size} source modules. Unreachable modules: ${unused.length}`)
if (unused.length) {
  console.error(unused.join('\n'))
  process.exitCode = 1
}

const unmatchedAssets = [...assets].filter(path => !usedAssets.has(path))
console.log(`Checked ${assets.size} renderer assets. No static import or CSS reference: ${unmatchedAssets.length}`)
if (unmatchedAssets.length) console.warn(unmatchedAssets.join('\n'))

// A conservative second pass finds names that occur only at their declaration.
// Declaration files, Vue script blocks and the test harness all count as users.
// Matching names in unrelated modules may hide candidates. Dynamic consumers
// can use string lookups, so report candidates for review without deleting them.
const identifiers = new Map()
const importedNames = new Map()
const harnessNames = new Set()
// Record named imports against their original module, even when renamed.
// A namespace or dynamic import may read any member, so skip that module.
function recordImports(source, node) {
  let specifier, bindings, typeName
  if (ts.isImportDeclaration(node)) {
    specifier = node.moduleSpecifier
    bindings = node.importClause?.namedBindings
    if (!bindings) return
  } else if (ts.isExportDeclaration(node)) {
    specifier = node.moduleSpecifier
    bindings = node.exportClause
  } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    specifier = node.argument.literal
    let member = node.qualifier
    while (member && ts.isQualifiedName(member)) member = member.left
    typeName = member?.text
  } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    specifier = node.arguments[0]
  } else return
  if (!specifier || !ts.isStringLiteralLike(specifier)) return
  const target = moduleTarget(source, specifier.text)
  if (!target) return
  if (!importedNames.has(target)) importedNames.set(target, new Set())
  const names = importedNames.get(target)
  if (bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))) {
    for (const field of bindings.elements) names.add((field.propertyName ?? field.name).text)
  } else names.add(typeName ?? '*')
}
const declarations = []
const methods = new Set()
const channels = new Set()
const handlers = new Map()
const rendererCalls = new Set()

// Count the properties returned by the actual preload factory, including
// shorthand fields such as md5. Likewise, only a window.api access in the
// renderer counts as a direct reference, not an unrelated field or text.
function isBridge(node) {
  return ts.isPropertyAccessExpression(node) && node.name.text === 'api' &&
    ts.isIdentifier(node.expression) && node.expression.text === 'window'
}
function recordBridgeAccess(node) {
  if (ts.isPropertyAccessExpression(node) && isBridge(node.expression)) {
    rendererCalls.add(node.name.text)
  } else if (ts.isElementAccessExpression(node) && isBridge(node.expression) &&
             ts.isStringLiteralLike(node.argumentExpression)) {
    rendererCalls.add(node.argumentExpression.text)
  } else if (ts.isVariableDeclaration(node) && node.initializer && isBridge(node.initializer) &&
             ts.isObjectBindingPattern(node.name)) {
    for (const item of node.name.elements) rendererCalls.add((item.propertyName ?? item.name).text)
  }
}

// Local tests are ignored by Git and may be absent in a fresh checkout.
const harnessDirs = ['scripts']
if (existsSync('tests')) harnessDirs.push('tests')
const harness = harnessDirs.flatMap(dir => readdirSync(dir, { withFileTypes: true })
  .filter(entry => entry.isFile() && /\.[cm]?js$/.test(entry.name))
  .map(entry => join(dir, entry.name)))
const configured = new Set()
const vite = 'electron.vite.config.ts'
harness.push(vite)
for (const path of [...seen, ...harness]) {
  const source = scriptOf(path)
  if (!seen.has(path)) {
    for (const {fileName} of ts.preProcessFile(source, true, true).importedFiles) recordPackage(fileName)
  }
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS)
  if (path === normalize('src/preload/api.ts')) {
    for (const item of apiMethods(ast)) {
      methods.add(item.name)
      if (item.kind === 'invoke') channels.add(item.channel)
    }
  }
  const main = path.startsWith(normalize('src/main/'))
  const renderer = path.startsWith(normalize('src/renderer/')) && !path.endsWith('.d.ts')
  function count(node) {
    if (path === vite && ts.isPropertyAssignment(node) && node.name.text === 'minify' &&
        ts.isStringLiteralLike(node.initializer)) configured.add(node.initializer.text)
    recordImports(path, node)
    if (renderer) recordBridgeAccess(node)
    if (main && ts.isCallExpression(node)) {
      const callee = node.expression
      const handle = ts.isIdentifier(callee) ? callee.text === 'handle' :
        ts.isPropertyAccessExpression(callee) && callee.name.text === 'handle' &&
        ts.isIdentifier(callee.expression) && callee.expression.text === 'ipcMain'
      const channel = node.arguments[0]
      if (handle && channel && ts.isStringLiteralLike(channel)) {
        if (handlers.has(channel.text)) throw Error('Duplicate Electron handler ' + channel.text)
        handlers.set(channel.text,path)
      }
    }
    if (ts.isIdentifier(node)) {
      identifiers.set(node.text, (identifiers.get(node.text) ?? 0) + 1)
      if (!seen.has(path)) harnessNames.add(node.text)
    }
    ts.forEachChild(node, count)
  }
  count(ast)
  if (!path.endsWith('.ts') || path.endsWith('.d.ts')) continue
  for (const item of ast.statements) {
    if (!item.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) ||
        item.modifiers.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) continue
    const bindings = ts.isVariableStatement(item) ? item.declarationList.declarations : [item]
    for (const binding of bindings) {
      if (binding.name && ts.isIdentifier(binding.name)) declarations.push({
        path, name: binding.name.text, typeOnly: ts.isInterfaceDeclaration(item) || ts.isTypeAliasDeclaration(item)
      })
    }
  }
}
const candidates = declarations.filter(({name}) => identifiers.get(name) === 1)
console.log(`Reviewed ${declarations.length} named declarations. Single-occurrence candidates: ${candidates.length}`)
for (const {path,name} of candidates) console.log(path,name)

// Check exports by source module. Keep host-specific injected modules
// out of this list. Treat both namespace consumers and test uses as live.
// This private application does not publish a TypeScript library.
const local = declarations.filter(({path, name}) => {
  if (!path.startsWith(normalize('src/')) || harnessNames.has(name)) return false
  const names = importedNames.get(path)
  return !names?.has('*') && !names?.has(name)
})
for (const typeOnly of [false,true]) {
  const entries = local.filter(item => item.typeOnly === typeOnly)
  const group = typeOnly ? 'Type and interface' : 'Runtime'
  console.log(`${group} exports without a matching import or test reference: ${entries.length}`)
  for (const {path,name} of entries) console.log(path,name)
}

if (!methods.size) throw Error('Desktop bridge missing from import graph')
const unusedMethods = [...methods].filter(name => !rendererCalls.has(name))
console.log(`Reviewed ${methods.size} desktop bridge methods. No renderer references: ${unusedMethods.length}`)
if (unusedMethods.length) console.warn(unusedMethods.join(', '))

for (const name of channels) if (!handlers.has(name)) throw Error('Missing Electron handler ' + name)
for (const [name,path] of handlers) if (!channels.has(name)) throw Error('Unused Electron handler ' + name + ' in ' + path)
console.log(`Matched ${channels.size} preload requests to Electron handlers.`)

function json(file) { return JSON.parse(readFileSync(file, 'utf8')) }
for (const config of ['tsconfig.node.json','tsconfig.web.json']) {
  for (const type of json(config).compilerOptions.types ?? []) {
    if (type === 'node') configured.add('@types/node')
    else recordPackage(type)
  }
}
const { used, candidates: unusedPackages, outside } = reviewPackages(json('package.json'), json('package-lock.json'), packages, configured)
console.log('Reviewed %d direct npm packages. No static reference: %d', used.size + unusedPackages.length, unusedPackages.length)
for (const [name, reason] of used) if (reason !== 'import') console.log(' ', name, reason)
if (unusedPackages.length) console.warn('Review package references:', unusedPackages.join(', '))
if (outside.length) console.warn('Imports outside the direct dependency lists:', outside.join(', '))
