// Inspect package identities, not arbitrary text in integrity hashes or release notes.
import { readdirSync, readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'))
const direct = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.optionalDependencies }
const legacy = /(?:^|[@/-])(?:vue(?:[23]|x|use)?|pinia)(?:$|[/-])/i
const problems = new Set()

for (const [name, spec] of Object.entries({ ...direct, ...manifest.peerDependencies })) {
  const alias = spec.match(/^npm:((?:@[^/]+\/)?[^@]+)/)?.[1]
  if (legacy.test(name) || (alias && legacy.test(alias))) problems.add(name + '@' + spec)
}
for (const [path, pkg] of Object.entries(packages)) {
  // npm aliases use a different installation path from the actual package name.
  const name = path.split('node_modules/').at(-1)
  if (legacy.test(name) || legacy.test(pkg.name ?? '')) problems.add(path)
}
for (const path of readdirSync('src', { recursive: true })) {
  if (/\.vue$/i.test(path)) problems.add('src/' + path)
}
if (problems.size) throw new Error('Unexpected Vue dependencies or components:\n' + [...problems].join('\n'))

const stack = ['react', 'react-dom', 'antd', '@vitejs/plugin-react']
for (const name of stack) {
  const locked = packages['node_modules/' + name]
  if (!direct[name] || !locked || (locked.name && locked.name !== name)) {
    throw new Error('Missing renderer dependency: ' + name)
  }
}
console.log('Renderer:', stack.map(name => name + '@' + packages['node_modules/' + name].version).join(', '))
