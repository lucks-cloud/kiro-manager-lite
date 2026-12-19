# 云端中继部署指南

本文说明如何把中继部署到一台 Linux 服务器。中继的功能和原理见 [README.md](README.md)。

本服务是一个独立的 Docker Compose 项目，只用本目录的文件构建，有自己的容器、数据卷、证书目录和 Nginx 配置。

| 项目 | 值 |
| --- | --- |
| 源码目录 | `/opt/kiro-cloud-services-relay` |
| Compose 项目 / 服务 | `kiro-cloud-services-relay` / `relay` |
| 容器 / 镜像 | `kiro-cloud-services-relay` |
| 数据卷 | `kiro-cloud-services-relay_relay-data`（挂载在 `/app/data`） |
| 本机端口 | `127.0.0.1:18473` |
| 证书与状态目录 | `/var/lib/kiro-cloud` |
| Nginx 站点文件 | `kiro-cloud-<域名>.conf`、`00-kiro-cloud-zones.conf` |
| 续期任务 | `/etc/cron.d/kiro-cloud` |

## 1. 准备服务器

- Linux，root 权限，已安装 Docker Engine 和 Compose v2、宿主机 Nginx、Bash、flock、curl、OpenSSL 和 cron。
- 为域名设置 A 记录，指向服务器公网 IPv4。示例配置只监听 IPv4。如果已有 AAAA 记录，需要同时正确配置 IPv6，或先处理无效的 AAAA 记录。
- 外网放行 TCP 80 和 443。80 用于证书签发和续期，要一直保留。18473 只绑定本机回环，不要对公网开放。
- 确认目标域名没有被其他 Nginx 站点占用，且 Nginx 的 `http` 块会加载站点目录下的 `*.conf`。常见站点目录：原生 Nginx 为 `/etc/nginx/conf.d`，宝塔为 `/www/server/panel/vhost/nginx`。
- 使用 CDN 或额外代理时，它们必须完整支持自定义 HTTP Upgrade。建议先用仅 DNS 解析的模式验证。

## 2. 上传源码

在本机仓库的 `code/cloud-services/relay` 目录打包，排除依赖、构建产物和本地数据，再上传：

```bash
cd code/cloud-services/relay
COPYFILE_DISABLE=1 tar -czf /tmp/kiro-relay.tar.gz \
  --exclude node_modules --exclude dist --exclude .DS_Store \
  --exclude '.env*' --exclude '*.key' --exclude '*.sqlite*' .
scp /tmp/kiro-relay.tar.gz root@<服务器>:/tmp/
```

在服务器上解压：

```bash
mkdir -p /opt/kiro-cloud-services-relay
tar -xzf /tmp/kiro-relay.tar.gz -C /opt/kiro-cloud-services-relay
```

隐藏文件 `.dockerignore` 必须一起上传。不要上传账号导出、生产环境配置或工作区的其他文件。

## 3. 启动容器

```bash
cd /opt/kiro-cloud-services-relay
docker compose config --quiet
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:18473/healthz
# {"ok":true,"protocol":"kiro-tls-v1"}
```

这一步只验证容器本身。构建阶段需要能访问 npm 仓库，运行镜像只包含服务代码和管理端前端产物。

## 4. 配置 HTTPS

脚本用固定版本的 Certbot 容器签发证书，执行 `issue` 时会接受 Let's Encrypt 服务条款。要登记邮箱，先 `export ACME_EMAIL=...`。

```bash
cd /opt/kiro-cloud-services-relay
export VHOST_DIR=/etc/nginx/conf.d
for d in relay.example.org; do
  bash deploy/nginx.sh prepare "$d" || break
  bash deploy/nginx.sh issue "$d" || break
done
```

- `prepare` 写入证书验证路径；域名已有证书时直接生成 HTTPS 配置。`issue` 每次只给一个域名签发，签发后生成 HTTPS 反向代理，检查配置并平滑重载 Nginx。
- 证书保存在 `/var/lib/kiro-cloud/letsencrypt/live/<域名>/`。保留这个目录上层完整的 Certbot 状态，续期才能正常进行。
- 脚本只管理文件名以 `kiro-cloud-` 开头、带 `# Managed by kiro-cloud` 标记的站点，以及 `00-kiro-cloud-zones.conf`。重新执行 `prepare` 会保留已签发证书的 HTTPS 配置。

### 限制访问

中继入口默认对公网开放，管理端需要单独的 32 位密钥。默认 Nginx 按来源 IP 限制 96 条并发连接、每秒 20 次新请求、突发上限 80。一个容器最多接受 512 条并发连接，多个域名共用这些限制。

自用时建议只允许可信的公网出口 IP 或 VPN 网段。编辑 `/var/lib/kiro-cloud/access.conf`（把示例 IP 换成实际出口），然后执行 `nginx -t && nginx -s reload`：

```nginx
allow 127.0.0.1;
allow 203.0.113.10;
deny all;
```

所有中继域名共用这份访问规则，80 端口的证书验证路径不受影响。可以在 Nginx 的 `location ^~ /admin` 里单独限制管理网络。不要把服务器密码、Kiro 凭据或 API Key 写进 Nginx、Compose、URL 或访问规则。

## 5. 证书自动续期

先模拟续期，成功后安装定时任务。确认 cron 正在运行，且 `/etc/cron.d/kiro-cloud` 没有被其他任务占用。示例每天检查两次，只在有新证书时重载 Nginx。

```bash
cd /opt/kiro-cloud-services-relay
bash deploy/nginx.sh check-renewal
cat > /etc/cron.d/kiro-cloud <<'CRON'
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
17 2,14 * * * root /bin/bash /opt/kiro-cloud-services-relay/deploy/nginx.sh renew >>/var/lib/kiro-cloud/logs/renew.log 2>&1
CRON
chmod 644 /etc/cron.d/kiro-cloud
```

续期范围是 `/var/lib/kiro-cloud/letsencrypt` 下的全部证书，也就是本服务签发的证书。

## 6. 验证

在允许访问的网络执行（刚重载 Nginx 时稍等片刻）：

```bash
domain=relay.example.org
curl -fsS "https://$domain/healthz"
curl -fsS "https://$domain/v1/mode"
# {"ok":true,"protocol":"kiro-tls-v1","mode":"relay"}
openssl s_client -connect "$domain:443" -servername "$domain" </dev/null 2>/dev/null \
  | openssl x509 -noout -issuer -dates -serial -ext subjectAltName
```

确认健康检查成功，且每张证书的 SAN 只包含对应域名。然后在桌面端按 [README.md](README.md#桌面端接入) 添加地址。

## 管理密钥

每个新数据卷首次启动时，会生成 32 位随机管理密钥 `admin.key`、代理配置加密密钥 `config.key` 和 SQLite 数据库 `relay.sqlite`。只在受信任的服务器终端查看密钥，避免录屏、共享终端和公开日志：

```bash
docker exec kiro-cloud-services-relay cat /app/data/admin.key
```

轮换密钥前先确认没有进行中的对话。以下命令重新生成管理密钥并重启服务，之后用上面的命令查看新密钥。不要改动 `config.key`。

```bash
docker exec kiro-cloud-services-relay node -e 'const c=require("node:crypto"),f=require("node:fs"),a="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";f.writeFileSync("/app/data/admin.key",Array.from({length:32},()=>a[c.randomInt(a.length)]).join("")+"\n",{mode:0o600})'
cd /opt/kiro-cloud-services-relay && docker compose restart relay
```

## 7. 更新

重建容器会中断正在进行的连接，请在空闲时操作。数据卷保持不变，管理密钥、记录和代理配置都会保留，重建后用原密钥重新登录管理端。

1. 按第 2 节上传并覆盖 `/opt/kiro-cloud-services-relay` 的源码，包括 `src/`、`web/`、`package.json`、`package-lock.json`、`vite.config.mjs`、`CHANGELOG.md`、`Dockerfile` 和 `.dockerignore`。
2. 在该目录执行 `docker compose up -d --build --wait`。
3. 如果 `deploy/nginx.sh` 的模板有变化，按原来的 `VHOST_DIR` 对每个域名重新执行 `prepare`。
4. 按第 6 节验证，然后登录后台打开「关于」页，确认版本号和构建时间已更新。平时可以在同一页点「检查更新」，看 GitHub 上是否有新版本。

从 1.2.0 之前的版本升级时，服务代码已从根目录移到 `src/`，测试移到 `test/`。解压覆盖后根目录会留下旧的 `*.mjs`，它们不会进入镜像，可以删除：

```bash
cd /opt/kiro-cloud-services-relay
rm -f admin-ui.mjs admin.mjs logger.mjs outbound.mjs server.mjs storage.mjs admin.test.mjs server.test.mjs
```

发布新版本时，同时修改 `package.json` 的 `version` 和 `CHANGELOG.md`，后台在构建时读取这两处显示版本和更新日志。

更新前可以先给当前镜像打一个标签留作回滚：`docker tag kiro-cloud-services-relay:latest kiro-cloud-services-relay:prev`。定期更新 Dockerfile 和脚本里锁定的镜像摘要。

## 8. 日常维护

```bash
cd /opt/kiro-cloud-services-relay
docker compose ps
docker compose logs --tail=50 relay
nginx -t
tail /var/lib/kiro-cloud/logs/renew.log
```

- **备份**：在维护窗口停止容器，完整备份数据卷，包括 `relay.sqlite`、可能存在的 WAL 文件、`admin.key` 和 `config.key`。备份要另行加密保存，不要随部署包分发。
- **不要执行** `docker compose down -v`，它会删除数据卷。
- **临时停用**：在后台「关于」页点「停止服务」。云端请求会被拒绝，管理后台照常可用，容器和数据不受影响，随时可以在同一位置重新启动。
- **停止容器**：先让桌面端切换到其他可用地址或关闭云端功能，再执行 `docker compose down`，证书和 Nginx 文件会保留。永久下线时同时停用对应站点文件和续期任务。
- 业务服务不记录请求正文和凭据，站点默认关闭 Nginx 访问日志。
- 容器日志（`docker compose logs`，以及宝塔等面板的「编排日志」）只记录启动、退出、服务启停、出站切换、代理测试、清空记录和错误，不记录逐条连接、来源 IP、凭据或对话。逐条连接和管理操作在后台查看。
- 使用自编反向代理时：管理端需要保留 Host、Origin、Cookie、Content-Type 和 X-Kiro-Admin，并覆盖 X-Real-IP；隧道路径需要保留 Upgrade 配置并转发 `X-Kiro-Operation`。
