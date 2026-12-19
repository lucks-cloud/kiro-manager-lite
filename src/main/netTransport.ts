// The gateway's createConnection hook must be synchronous. Electron ships
// undici as a separate CommonJS dependency, so load it on the first request.
type Undici = typeof import('undici')
let implementation: Undici | undefined

export function undici(): Undici {
  return implementation ??= require('undici') as Undici
}
