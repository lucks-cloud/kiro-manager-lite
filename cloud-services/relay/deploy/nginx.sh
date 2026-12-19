#!/usr/bin/env bash
# 每次只给一个域名签发，证书、密钥、续期配置均相互独立。
set -euo pipefail
state=/var/lib/kiro-cloud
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

if [[ ${1:-} == check-renewal ]]; then
  certbot renew --dry-run --no-random-sleep-on-renew
  exit
fi
if [[ ${1:-} == renew ]]; then
  result=0
  certbot renew --quiet --deploy-hook 'touch /var/log/letsencrypt/reload-needed' || result=$?
  if [[ -f "$state/logs/reload-needed" ]]; then
    reload
    rm "$state/logs/reload-needed"
  fi
  exit "$result"
fi

if [[ $# != 2 || ! $1 =~ ^(prepare|issue)$ || ! $2 =~ ^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$ ]]; then
  echo 'Usage: nginx.sh prepare|issue example.org   OR   nginx.sh renew|check-renewal' >&2
  exit 2
fi
domain=$2
conf="$vhosts/kiro-cloud-$domain.conf"
zones="$vhosts/00-kiro-cloud-zones.conf"
cert="$state/letsencrypt/live/$domain"
access="$state/access.conf"
test -d "$vhosts"
touch "$access"
for f in "$conf" "$zones"; do
  if [[ -e $f ]] && ! grep -qxF '# Managed by kiro-cloud' "$f"; then
    echo "Refusing to overwrite $f" >&2
    exit 1
  fi
done

if [[ $1 == issue ]]; then
  test -f "$conf"
  contact=(--register-unsafely-without-email)
  if [[ -n ${ACME_EMAIL:-} ]]; then contact=(--email "$ACME_EMAIL"); fi
  certbot certonly --agree-tos "${contact[@]}" --webroot -w /var/www/acme \
    --key-type ecdsa --keep-until-expiring --cert-name "$domain" -d "$domain"
fi

cat > "$zones" <<'NGINX'
# Managed by kiro-cloud
limit_conn_zone $binary_remote_addr zone=kiro_cloud_clients:10m;
limit_req_zone $binary_remote_addr zone=kiro_cloud_rate:10m rate=20r/s;
NGINX

cat > "$conf.new" <<NGINX
# Managed by kiro-cloud
server {
    listen 80;
    server_name $domain;
    access_log off;
    location ^~ /.well-known/acme-challenge/ { root $state/www; try_files \$uri =404; }
    location / { return 308 https://$domain\$request_uri; }
}
NGINX

if [[ -f "$cert/fullchain.pem" && -f "$cert/privkey.pem" ]]; then
  cat >> "$conf.new" <<NGINX
server {
    listen 443 ssl;
    server_name $domain;
    ssl_certificate $cert/fullchain.pem;
    ssl_certificate_key $cert/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    access_log off;
    limit_conn kiro_cloud_clients 96;
    limit_conn_status 429;
    limit_req zone=kiro_cloud_rate burst=80 nodelay;
    limit_req_status 429;
    client_max_body_size 1k;
    include $access;
    location ^~ /admin {
        client_max_body_size 8k;
        proxy_pass http://127.0.0.1:18473;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header Connection "";
        proxy_set_header Upgrade "";
        proxy_set_header Authorization "";
        proxy_read_timeout 30s;
    }
    location / {
        proxy_pass http://127.0.0.1:18473;
        proxy_http_version 1.1;
        proxy_pass_request_headers off;
        proxy_set_header Host \$host;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Origin \$http_origin;
        proxy_set_header X-Kiro-Operation \$http_x_kiro_operation;
        proxy_buffering off;
        proxy_read_timeout 310s;
        proxy_send_timeout 310s;
    }
}
NGINX
fi
if [[ -f "$conf" ]]; then cp "$conf" "$conf.prev"; fi
mv "$conf.new" "$conf"
if ! reload; then
  if [[ -f "$conf.prev" ]]; then mv "$conf.prev" "$conf"; else rm "$conf"; fi
  exit 1
fi
rm -f "$conf.prev"
