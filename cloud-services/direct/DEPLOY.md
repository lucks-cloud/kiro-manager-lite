# 云端直连部署指南

本文说明如何把直连部署到一台 Linux 服务器。直连的功能和原理见 [README.md](README.md)。

本服务是一个独立的 Docker Compose 项目，只用本目录的文件构建，有自己的容器、数据卷、证书目录、Nginx 限频区和续期任务，不依赖同机的任何其他服务。

| 项目 | 值 |
| --- | --- |
| 源码目录 | `/opt/kiro-cloud-services-direct` |
| Compose 项目 / 服务 | `kiro-cloud-services-direct` / `direct` |
| 容器 / 镜像 | `kiro-cloud-services-direct` |
| 数据卷 | `kiro-cloud-services-direct_direct-data`（挂载在 `/app/data`） |
| 本机端口 | `127.0.0.1:18474` |
| 证书与状态目录 | `/var/lib/kiro-cloud-direct` |
| Nginx 站点文件 | `kiro-cloud-direct-<域名>.conf`、`00-kiro-cloud-direct-zones.conf` |
| 续期任务 | `/etc/cron.d/kiro-cloud-direct` |

## 1. 准备服务器

- Linux，root 权限，已安装 Docker Engine 和 Compose v2、宿主机 Nginx、Bash、flock、curl 和 cron。
- 每个域名的 A 记录指向服务器公网 IPv4，外网放行 TCP 80 和 443。80 用于证书签发和续期，要一直保留。18474 只绑定本机回环，不要对公网开放。
- Nginx 的 `http` 块要加载站点目录下的 `*.conf`。常见站点目录：原生 Nginx 为 `/etc/nginx/conf.d`，宝塔为 `/www/server/panel/vhost/nginx`。
- 目标域名不能已被同机其他 Nginx 站点占用，否则脚本会拒绝生成配置。

## 2. 上传源码

在本机仓库的 `code/cloud-services/direct` 目录打包，排除依赖、构建产物和本地数据，再上传：

```bash
cd code/cloud-services/direct
COPYFILE_DISABLE=1 tar -czf /tmp/kiro-direct.tar.gz \
  --exclude node_modules --exclude dist --exclude .DS_Store \
  --exclude '.env*' --exclude '*.key' --exclude '*.sqlite*' .
scp /tmp/kiro-direct.tar.gz root@<服务器>:/tmp/
```

在服务器上解压：

```bash
mkdir -p /opt/kiro-cloud-services-direct
tar -xzf /tmp/kiro-direct.tar.gz -C /opt/kiro-cloud-services-direct
```

隐藏文件 `.dockerignore` 必须一起上传。

## 3. 配置并启动容器

写入 `.env`，只填域名，多个域名用英文逗号分隔，不带协议、端口或路径：

```bash
cd /opt/kiro-cloud-services-direct
printf 'DIRECT_HOSTS=direct.example.org\n' > .env
chmod 600 .env
docker compose config --quiet
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:18474/healthz
# {"ok":true,"protocol":"kiro-direct-v1","mode":"direct-v1"}
```

不要在 `.env` 里填写服务器密码、账号令牌或用户 API Key。

## 4. 配置 HTTPS

域名要与 `DIRECT_HOSTS` 一致。脚本用固定版本的 Certbot 容器签发证书，执行 `issue` 时会接受 Let's Encrypt 服务条款；要登记邮箱，先 `export ACME_EMAIL=...`。

```bash
cd /opt/kiro-cloud-services-direct
export VHOST_DIR=/etc/nginx/conf.d
for d in direct.example.org; do
  bash deploy/nginx.sh prepare "$d" || break
  bash deploy/nginx.sh issue "$d" || break
done
```

- `prepare` 写入证书验证路径；域名已有证书时直接生成 HTTPS 配置。`issue` 只在缺证书时签发。每次生成后都会检查配置并平滑重载 Nginx，失败时恢复原站点文件。
- 证书保存在 `/var/lib/kiro-cloud-direct/letsencrypt/live/<域名>/`。
- 脚本只管理带 `# Managed by kiro-cloud-direct` 标记的 `kiro-cloud-direct-<域名>.conf` 和 `00-kiro-cloud-direct-zones.conf`。站点目录里其他文件已经声明了同一域名时，脚本会拒绝执行，请先停用那个站点。
- 默认按来源 IP 限制 96 条并发连接、每秒 20 次新请求、突发上限 80，所有直连域名共用。要只允许可信网段访问，编辑 `/var/lib/kiro-cloud-direct/access.conf`（写法同 Nginx 的 `allow` / `deny`），然后执行 `nginx -t && nginx -s reload`。
- 使用自编反向代理时，需要支持 HTTP/1.1 Upgrade，转发 `Host`、`X-Kiro-Operation`、`X-Kiro-Cloud-Mode`，并在 101 响应中只返回一个 `X-Kiro-Cloud-Mode: direct-v1`。`/v1/mode` 是普通 GET 请求，也要转发到后端。

## 5. 证书自动续期

```bash
cd /opt/kiro-cloud-services-direct
bash deploy/nginx.sh check-renewal
cat > /etc/cron.d/kiro-cloud-direct <<'CRON'
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
VHOST_DIR=/etc/nginx/conf.d
37 3,15 * * * root /bin/bash /opt/kiro-cloud-services-direct/deploy/nginx.sh renew >>/var/lib/kiro-cloud-direct/logs/renew.log 2>&1
CRON
chmod 644 /etc/cron.d/kiro-cloud-direct
```

`VHOST_DIR` 要与第 4 节一致。续期范围是 `/var/lib/kiro-cloud-direct/letsencrypt` 下的全部证书，只在有新证书时重载 Nginx。

## 6. 验证

在服务器上执行（`--resolve` 绕过 DNS，直接测本机 Nginx）：

```bash
d=direct.example.org
curl -fsS --resolve $d:443:127.0.0.1 https://$d/v1/mode
# {"ok":true,"mode":"direct","protocol":"kiro-direct-v1","key":"..."}

# 握手应返回 101，并带 X-Kiro-Cloud-Mode: direct-v1
curl -s --http1.1 -o /dev/null -D - --resolve $d:443:127.0.0.1 \
  -H 'Connection: Upgrade' -H 'Upgrade: kiro-direct-v1' -H 'X-Kiro-Operation: test' \
  https://$d/v1/tunnel/management/us-east-1
```

然后在桌面端按 [README.md](README.md#桌面端接入) 添加地址。

## 管理密钥

新数据卷首次启动时自动生成 32 位管理密钥 `admin.key`、代理配置加密密钥 `config.key`、SQLite 数据库 `relay.sqlite`，以及直连握手私钥 `direct.key`。只在受信任的服务器终端查看管理密钥：

```bash
docker exec kiro-cloud-services-direct cat /app/data/admin.key
```

轮换管理密钥前先确认没有进行中的对话，然后重启服务，再用上面的命令查看新密钥。不要改动 `config.key` 和 `direct.key`。

```bash
docker exec kiro-cloud-services-direct node -e 'const c=require("node:crypto"),f=require("node:fs"),a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";f.writeFileSync("/app/data/admin.key",Array.from({length:32},()=>a[c.randomInt(a.length)]).join("")+"\n",{mode:0o600})'
cd /opt/kiro-cloud-services-direct && docker compose restart direct
```

`direct.key` 丢失或更换后，服务会生成新的握手密钥。桌面端缓存公钥最长 1 小时，这段时间内直连请求会失败，重启桌面端即可立即恢复。

## 7. 更新

重建容器会中断正在进行的连接，请在空闲时操作。数据卷保持不变，管理密钥、握手密钥、记录和代理配置都会保留。

1. 按第 2 节上传并覆盖 `/opt/kiro-cloud-services-direct` 的源码，保留 `.env`。
2. 在该目录执行 `docker compose up -d --build --wait`。
3. 如果 `deploy/nginx.sh` 的模板有变化，按原来的 `VHOST_DIR` 对每个域名重新执行 `prepare`。
4. 按第 6 节验证，然后登录后台打开「关于」页，确认版本号和构建时间已更新。平时可以在同一页点「检查更新」，看 GitHub 上是否有新版本。

从 1.2.0 之前的版本升级时，服务代码已从根目录移到 `src/`，测试移到 `test/`。解压覆盖后根目录会留下旧的 `*.mjs`，它们不会进入镜像，可以删除：

```bash
cd /opt/kiro-cloud-services-direct
rm -f admin-ui.mjs admin.mjs direct.mjs directChannel.mjs logger.mjs outbound.mjs server.mjs storage.mjs \
  admin.test.mjs direct.test.mjs nginx.test.mjs server.test.mjs
```

发布新版本时，同时修改 `package.json` 的 `version` 和 `CHANGELOG.md`，后台在构建时读取这两处显示版本和更新日志。

更新前可以先给当前镜像打一个标签留作回滚：`docker tag kiro-cloud-services-direct:latest kiro-cloud-services-direct:prev`。

## 8. 从旧的共用部署迁移

早期版本的直连从中继源码构建，并和中继共用证书目录 `/var/lib/kiro-cloud`、站点文件名 `kiro-cloud-<域名>.conf` 和续期任务。按以下步骤迁移到独立部署，数据卷会保留。以下示例的域名为 `direct.example.org` 和 `direct.example.net`，站点目录为宝塔目录，请按实际值替换。

```bash
export VHOST_DIR=/www/server/panel/vhost/nginx
domains=(direct.example.org direct.example.net)

# 1. 复制证书到独立证书目录（含 Certbot 账号和续期配置）
old=/var/lib/kiro-cloud/letsencrypt new=/var/lib/kiro-cloud-direct/letsencrypt
mkdir -p "$new"/{live,archive,renewal} /var/lib/kiro-cloud-direct/{www,logs}
cp -a "$old/accounts" "$new/"
for d in "${domains[@]}"; do
  cp -a "$old/archive/$d" "$new/archive/"
  cp -a "$old/live/$d" "$new/live/"
  cp -a "$old/renewal/$d.conf" "$new/renewal/"
done
[ -s /var/lib/kiro-cloud/access.conf ] && cp -a /var/lib/kiro-cloud/access.conf /var/lib/kiro-cloud-direct/

# 2. 上传新源码（第 2 节），保留 .env 里的 DIRECT_HOSTS，然后重建容器
cd /opt/kiro-cloud-services-direct
docker compose build
docker compose down --remove-orphans      # 不加 -v，数据卷保留
docker compose up -d --wait

# 3. 停用旧站点文件，生成独立站点文件
mkdir -p /root/kiro-direct-migration
for d in "${domains[@]}"; do
  mv "$VHOST_DIR/kiro-cloud-$d.conf" /root/kiro-direct-migration/
  [ -e "$VHOST_DIR/kiro-cloud-$d.conf.public.bak" ] && mv "$VHOST_DIR/kiro-cloud-$d.conf.public.bak" /root/kiro-direct-migration/
  bash deploy/nginx.sh prepare "$d"
done
```

然后：

1. 按第 5 节安装 `/etc/cron.d/kiro-cloud-direct`，并执行一次 `bash deploy/nginx.sh check-renewal`。
2. 按第 6 节验证每个域名。
3. 确认无误后，可以把这些域名的证书从中继的证书目录删除，避免中继的续期任务继续续期它们：

```bash
for d in direct.example.org direct.example.net; do
  docker run --rm -v /var/lib/kiro-cloud/letsencrypt:/etc/letsencrypt \
    certbot/certbot delete --cert-name "$d" --non-interactive
done
```

迁移后 `.env` 里旧的 `RELAY_SOURCE` 已不再使用，可以删除。

## 9. 日常维护

```bash
cd /opt/kiro-cloud-services-direct
docker compose ps
docker compose logs --tail=50 direct
nginx -t
tail /var/lib/kiro-cloud-direct/logs/renew.log
```

- **备份**：在维护窗口停止容器，完整备份数据卷，包括 `relay.sqlite`、可能存在的 WAL 文件、`admin.key`、`config.key` 和 `direct.key`。备份要另行加密保存，不要随部署包分发。
- **不要执行** `docker compose down -v`，它会删除数据卷。
- **临时停用**：在后台「关于」页点「停止服务」。云端请求会被拒绝，管理后台照常可用，容器和数据不受影响，随时可以在同一位置重新启动。
- **停止容器**：先让桌面端切换到其他可用地址或关闭云端功能，再执行 `docker compose down`。永久下线时同时停用站点文件和 `/etc/cron.d/kiro-cloud-direct`。
- 业务服务不记录请求正文和凭据，站点默认关闭 Nginx 访问日志。
- 容器日志（`docker compose logs`，以及宝塔等面板的「编排日志」）只记录启动、退出、服务启停、出站切换、代理测试、清空记录和错误，不记录逐条连接、来源 IP、凭据或对话。逐条连接和管理操作在后台查看。
