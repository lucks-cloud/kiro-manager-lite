// Inspect the method and channel names exposed by the Electron preload.
import ts from 'typescript'

export function apiMethods(ast) {
  const factory = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'createApi')
  const result = factory?.body?.statements.find(ts.isReturnStatement)?.expression
  if (!result || !ts.isObjectLiteralExpression(result)) throw Error('Cannot inspect createApi return value')
  const methods = []
  const names = new Set()
  for (const field of result.properties) {
    if (!field.name || !ts.isIdentifier(field.name)) throw Error('Unrecognized desktop API field')
    const name = field.name.text
    if (names.has(name)) throw Error('Duplicate desktop API method ' + name)
    names.add(name)
    const calls = []
    function inspect(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
          ['invoke','subscribe'].includes(node.expression.text)) {
        const channel = node.arguments[0]
        if (!channel || !ts.isStringLiteralLike(channel)) throw Error('Dynamic channel in ' + name)
        calls.push({ kind: node.expression.text, channel: channel.text })
      }
      ts.forEachChild(node, inspect)
    }
    inspect(field)
    if (calls.length !== (name === 'md5' ? 0 : 1)) throw Error('Check the channel mapping for ' + name)
    methods.push({ name, ...calls[0] })
  }
  return methods
}
