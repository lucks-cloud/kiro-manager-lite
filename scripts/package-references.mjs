// Count each manifest independently. A nested build may resolve packages
// from its parent, but an import in the parent cannot use the child's copy.
import { isBuiltin } from 'node:module'

export function packageName(specifier) {
  if (/^(?:[./]|@\/|@shared\/|#)/.test(specifier) || isBuiltin(specifier)) return
  return specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
}

// Read executable names and peer relationships from the lock, without
// executing scripts or assuming that similarly named CLI flags use a package.
export function reviewPackages(manifest, lock, imports, configured = new Set()) {
  const direct = new Set(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }))
  const commands = new Set(Object.values(manifest.scripts ?? {}).flatMap(script =>
    script.split(/&&|\|\||[;|]/).map(part => part.trim().split(/\s+/, 1)[0])))
  const peers = new Map()
  const used = new Map()
  const locked = name => lock.packages['node_modules/' + name]
  for (const name of direct) {
    const pkg = locked(name)
    if (!pkg) throw Error('Missing lock entry for ' + name)
    if (imports.has(name)) used.set(name, 'import')
    else if (configured.has(name)) used.set(name, 'configuration')
    else if (Object.keys(pkg.bin ?? {}).some(bin => commands.has(bin))) used.set(name, 'command')
    if (!used.has(name)) continue
    for (const peer of Object.keys(pkg.peerDependencies ?? {})) {
      if (!pkg.peerDependenciesMeta?.[peer]?.optional) peers.set(peer, name)
    }
  }
  for (const [peer, parent] of peers) {
    if (direct.has(peer) && !used.has(peer)) used.set(peer, 'required peer of ' + parent)
  }
  return {
    used,
    candidates: [...direct].filter(name => !used.has(name)),
    outside: [...imports].filter(name => !direct.has(name))
  }
}
