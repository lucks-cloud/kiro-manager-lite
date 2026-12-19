import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const domain = 'direct.example.org'
const read = path => readFileSync(path, 'utf8')
const foreign = host => `# Managed by someone else
server {
    listen 443 ssl;
    server_name ${host};
    location / { proxy_pass http://127.0.0.1:18473; }
}
`

// 在临时目录里运行真实的生成脚本，替换 flock / nginx / docker，不触碰系统服务。
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'kiro-direct-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const source = read(new URL('../deploy/nginx.sh', import.meta.url))
  const script = source.replace(/^state=\/var\/lib\/kiro-cloud-direct$/m, `state="$VHOST_DIR/state"
flock() { :; }
nginx() { echo "nginx $*"; test "$1" != "$FAIL"; }
docker() {
  echo "docker $*"
  if [[ " $* " == *" certonly "* ]]; then
    mkdir -p "$state/letsencrypt/live/$domain"
    echo dummy > "$state/letsencrypt/live/$domain/fullchain.pem"
    echo dummy > "$state/letsencrypt/live/$domain/privkey.pem"
  fi
}`)
  assert.notEqual(script, source)
  return {
    dir,
    conf: host => join(dir, 'kiro-cloud-direct-' + host + '.conf'),
    zones: join(dir, '00-kiro-cloud-direct-zones.conf'),
    access: join(dir, 'state/access.conf'),
    cert(host) {
      const path = join(dir, 'state/letsencrypt/live', host)
      mkdirSync(path, { recursive: true })
      for (const file of ['fullchain.pem', 'privkey.pem']) writeFileSync(join(path, file), 'fixture')
    },
    run(action, host, fail = '') {
      const args = ['-c', script, 'nginx.sh', action]
      if (host) args.push(host)
      const env = { PATH: process.env.PATH, VHOST_DIR: dir, FAIL: fail }
      const result = spawnSync('bash', args, { env, encoding: 'utf8' })
      assert.equal(result.error, undefined)
      assert.equal(result.status === 0, !fail, result.stderr || result.stdout)
      return result.stdout
    }
  }
}

test('uses its own site files, zones, access rules and certificate store', t => {
  const { dir, conf, cert, zones, access, run } = fixture(t)
  // 同机其他服务的站点与限频区保持原样。
  writeFileSync(join(dir, 'kiro-cloud-other.example.org.conf'), foreign('other.example.org'))
  writeFileSync(join(dir, '00-kiro-cloud-zones.conf'), '# other zones')
  cert(domain)
  assert.equal(run('prepare', domain), 'nginx -t\nnginx -s reload\n')
  const site = read(conf(domain))
  assert.match(site, /^# Managed by kiro-cloud-direct$/m)
  assert.equal(site.match(/proxy_pass http:\/\/127\.0\.0\.1:18474;/g).length, 2)
  assert.ok(site.includes('include ' + access + ';'))
  assert.ok(site.includes(join(dir, 'state/letsencrypt/live', domain) + '/fullchain.pem'))
  assert.match(site, /limit_conn kiro_direct_clients 96;/)
  assert.match(site, /limit_req zone=kiro_direct_rate burst=80 nodelay;/)
  assert.match(site, /proxy_set_header X-Kiro-Operation \$http_x_kiro_operation;/)
  assert.match(site, /proxy_set_header X-Kiro-Cloud-Mode \$http_x_kiro_cloud_mode;/)
  assert.match(site, /add_header X-Kiro-Cloud-Mode direct-v1 always;/)
  assert.match(read(zones), /zone=kiro_direct_clients:10m/)
  assert.equal(read(join(dir, 'kiro-cloud-other.example.org.conf')), foreign('other.example.org'))
  assert.equal(read(join(dir, '00-kiro-cloud-zones.conf')), '# other zones')
  for (const action of ['renew', 'check-renewal']) assert.match(run(action), /docker run .*certbot.* renew/)
})

test('forwards the debug id only on the direct protocol and strips it from the console', t => {
  const { conf, cert, run } = fixture(t)
  cert(domain)
  run('prepare', domain)
  const site = read(conf(domain))
  const tunnel = site.match(/location \/ \{\n        proxy_pass ([\s\S]*?)\n    \}/)[1]
  const admin = site.match(/location \^~ \/admin \{([\s\S]*?)\n    \}/)[1]
  assert.doesNotMatch(site, /\/v1\/owner\//)
  assert.match(admin, /proxy_set_header X-Kiro-Debug-Id "";/)
  assert.match(tunnel, /set \$kiro_debug_id "";/)
  assert.ok(tunnel.includes('if ($http_upgrade = kiro-direct-v1) { set $kiro_debug_id $http_x_kiro_debug_id; }'))
  assert.match(tunnel, /proxy_set_header X-Kiro-Debug-Id \$kiro_debug_id;/)
  assert.equal(site.match(/\$http_x_kiro_debug_id/g).length, 1)
  assert.match(tunnel, /proxy_pass_request_headers off;/)
})

test('fresh installs initialize zones and use ACME before enabling HTTPS', t => {
  const { conf, zones, run } = fixture(t)
  run('prepare', domain)
  assert.match(read(zones), /limit_req_zone/)
  assert.match(read(conf(domain)), /acme-challenge/)
  assert.doesNotMatch(read(conf(domain)), /listen 443/)
  assert.ok(run('issue', domain).includes('--cert-name ' + domain + ' -d ' + domain))
  assert.match(read(conf(domain)), /listen 443 ssl;/)
})

test('refuses invalid domains, unmanaged files and domains served by another site; rolls back failed reloads', t => {
  const { dir, cert, conf, run } = fixture(t)
  for (const host of ['../domain', 'foo;bar.test', 'Example.org']) {
    for (const action of ['prepare', 'issue']) assert.equal(run(action, host, 'invalid'), '')
  }
  writeFileSync(conf(domain), '# hand-written')
  assert.equal(run('prepare', domain, 'invalid'), '')
  assert.equal(read(conf(domain)), '# hand-written')
  rmSync(conf(domain))
  // 其他站点已经声明了同一个域名：不新建第二份 server 块。
  const other = join(dir, 'kiro-cloud-' + domain + '.conf')
  writeFileSync(other, foreign(domain))
  assert.equal(run('prepare', domain, 'conflict'), '')
  assert.ok(!existsSync(conf(domain)))
  rmSync(other)
  cert(domain)
  run('prepare', domain)
  const good = read(conf(domain))
  for (const fail of ['-t', '-s']) {
    run('prepare', domain, fail)
    assert.equal(read(conf(domain)), good)
  }
  run('prepare', 'new.example.org', '-s')
  assert.ok(!existsSync(conf('new.example.org')))
})
