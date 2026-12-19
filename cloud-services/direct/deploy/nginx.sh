#!/usr/bin/env bash
# 直连服务的 HTTPS 站点与证书管理。每次只给一个域名签发，证书、密钥、续期配置相互独立。
# 证书目录、限频区、访问规则和站点文件都使用 kiro-cloud-direct 独立命名空间，
# 不读取、也不改动同机其他服务（包括中继）的 Nginx 配置与证书。
set -euo pipefail
marker='# Managed by kiro-cloud-direct'
valid_domain() {
  [[ $1 =~ ^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$ ]]
}
case ${1:-} in
  prepare|issue) [[ $# == 2 ]] && valid_domain "$2" || { echo 'Invalid domain' >&2; exit 2; } ;;
  renew|check-renewal) [[ $# == 1 ]] || exit 2 ;;
  *) echo 'Usage: nginx.sh prepare|issue example.org   OR   nginx.sh renew|check-renewal' >&2; exit 2 ;;
esac
state=/var/lib/kiro-cloud-direct
vhosts=${VHOST_DIR:-/etc/nginx/conf.d}
image=${CERTBOT_IMAGE:-certbot/certbot@sha256:4f127fb6dd85678252f90895a50ff724508d0623f159c8c846fb4203a012b430}
mkdir -p "$state"/{www,letsencrypt,logs}
exec 9>"$state/lock"
flock -w 120 9

certbot() {
  docker run --rm -v "$state/www:/var/www/acme" \
    -v "$state/letsencrypt:/etc/letsencrypt" -v "$state/logs:/var/log/letsencrypt" \
    "$image" "$@" --non-interactive
}

reload() {
  nginx -t && nginx -s reload
}

managed() {
  [[ -f $1 && ! -L $1 ]] && grep -qxF "$marker" "$1"
}

test -d "$vhosts"
# 证书目录只属于本服务，续期它保存的全部证书。
if [[ $1 == check-renewal ]]; then
  certbot renew --dry-run --no-random-sleep-on-renew
  exit
fi
if [[ $1 == renew ]]; then
  result=0
  certbot renew --quiet --deploy-hook 'touch /var/log/letsencrypt/reload-needed' || result=$?
  if [[ -f "$state/logs/reload-needed" ]]; then
    reload
    rm "$state/logs/reload-needed"
  fi
  exit "$result"
fi

domain=$2
conf="$vhosts/kiro-cloud-direct-$domain.conf"
zones="$vhosts/00-kiro-cloud-direct-zones.conf"
cert="$state/letsencrypt/live/$domain"
access="$state/access.conf"
has_cert() { [[ -s "$cert/fullchain.pem" && -s "$cert/privkey.pem" ]]; }

for f in "$conf" "$zones"; do
  if [[ -e $f || -L $f ]] && ! managed "$f"; then
    echo "Refusing to replace unmanaged file $f" >&2
    exit 1
  fi
done
# 同一域名只能由一个站点提供。其他站点已声明它时拒绝，请先停用那个站点。
for site in "$vhosts"/*.conf; do
  [[ $site == "$conf" || ! -f $site ]] && continue
  if awk -v name="$domain" '
    $1 == "server_name" { for (i = 2; i <= NF; i++) { n = $i; sub(/;$/, "", n); if (n == name) found = 1 } }
    END { exit !found }
  ' "$site"; then
    echo "Refusing: $domain is already served by $site" >&2
    exit 1
  fi
done
if [[ -f $conf ]] && grep -Eq '^[[:space:]]*listen .*443' "$conf" && ! has_cert; then
  echo "Refusing to remove existing HTTPS configuration for $domain" >&2
  exit 1
fi

if [[ $1 == issue ]] && ! has_cert; then
  test -f "$conf"
  contact=(--register-unsafely-without-email)
  if [[ -n ${ACME_EMAIL:-} ]]; then contact=(--email "$ACME_EMAIL"); fi
  certbot certonly --agree-tos "${contact[@]}" --webroot -w /var/www/acme \
    --key-type ecdsa --keep-until-expiring --cert-name "$domain" -d "$domain"
  has_cert || { echo "Certificate missing for $domain" >&2; exit 1; }
fi

if [[ ! -e $access && ! -L $access ]]; then touch "$access"; fi
if [[ ! -e $zones ]]; then
  cat > "$zones" <<NGINX
$marker
limit_conn_zone \$binary_remote_addr zone=kiro_direct_clients:10m;
limit_req_zone \$binary_remote_addr zone=kiro_direct_rate:10m rate=20r/s;
NGINX
fi

tmp=$(mktemp -d "$vhosts/.kiro-direct.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/new" <<NGINX
$marker
server {
    listen 80;
    server_name $domain;
    access_log off;
    location ^~ /.well-known/acme-challenge/ { root $state/www; try_files \$uri =404; }
    location / { return 308 https://$domain\$request_uri; }
}
NGINX

if has_cert; then
  cat >> "$tmp/new" <<NGINX
server {
    listen 443 ssl;
    server_name $domain;
    ssl_certificate $cert/fullchain.pem;
    ssl_certificate_key $cert/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    access_log off;
    limit_conn kiro_direct_clients 96;
    limit_conn_status 429;
    limit_req zone=kiro_direct_rate burst=80 nodelay;
    limit_req_status 429;
    client_max_body_size 1k;
    include $access;
    location ^~ /admin {
        client_max_body_size 8k;
        proxy_pass http://127.0.0.1:18474;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header Connection "";
        proxy_set_header Upgrade "";
        proxy_set_header Authorization "";
        proxy_set_header X-Kiro-Debug-Id "";
        proxy_read_timeout 30s;
    }
    location / {
        proxy_pass http://127.0.0.1:18474;
        proxy_http_version 1.1;
        proxy_pass_request_headers off;
        set \$kiro_debug_id "";
        if (\$http_upgrade = kiro-direct-v1) { set \$kiro_debug_id \$http_x_kiro_debug_id; }
        proxy_set_header Host \$host;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Origin \$http_origin;
        proxy_set_header X-Kiro-Operation \$http_x_kiro_operation;
        proxy_set_header X-Kiro-Cloud-Mode \$http_x_kiro_cloud_mode;
        proxy_set_header X-Kiro-Debug-Id \$kiro_debug_id;
        proxy_hide_header X-Kiro-Cloud-Mode;
        add_header X-Kiro-Cloud-Mode direct-v1 always;
        proxy_buffering off;
        proxy_read_timeout 310s;
        proxy_send_timeout 310s;
    }
}
NGINX
fi
if [[ -f $conf ]]; then cp -p "$conf" "$tmp/previous"; fi
mv "$tmp/new" "$conf"
if ! reload; then
  if [[ -f "$tmp/previous" ]]; then mv "$tmp/previous" "$conf"; else rm "$conf"; fi
  exit 1
fi
