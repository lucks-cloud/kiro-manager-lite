import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { request } from 'node:http'
import { createRelay, target } from '../src/server.mjs'

test('service and region are fixed, with no arbitrary destination, path, port or query', () => {
  assert.equal(target('/v1/tunnel/oidc/us-east-1'), 'oidc.us-east-1.amazonaws.com')
  assert.equal(target('/v1/tunnel/runtime/eu-central-1'), 'runtime.eu-central-1.kiro.dev')
  for (const route of ['q/localhost', 'runtime/unknown', 'other/us-east-1', 'q/us-east-1:80',
    'q/us-east-1/', 'auth?x=1', 'portal/', 'portal/..', 'q/us-east-1.example.org']) {
    assert.equal(target('/v1/tunnel/' + route), null)
  }
})

test('health check and malformed requests never open an upstream connection', async t => {
  const server = createRelay(() => assert.fail('unexpected upstream connection'))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  assert.deepEqual(await (await fetch(origin + '/healthz')).json(), { ok: true, protocol: 'kiro-tls-v1' })
  assert.equal((await fetch(origin + '/v1/tunnel/auth', { method: 'POST' })).status, 404)
  for (const headers of [{ Upgrade: 'websocket' }, { Upgrade: 'kiro-tls-v1', Origin: 'https://example.org' }]) {
    const req = request(origin + '/v1/tunnel/auth', { headers: { Connection: 'Upgrade', ...headers } })
    req.end()
    const [res] = await once(req, 'response')
    assert.equal(res.statusCode, 400)
    res.resume()
  }
})
