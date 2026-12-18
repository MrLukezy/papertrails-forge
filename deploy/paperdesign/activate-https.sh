#!/bin/sh
# Initial activation only. The standard Certbot renewal timer handles later renewals.
set -eu
domain=paperdesign.lukezystudio.cn
webroot=/var/www/certbot
cert=/etc/letsencrypt/live/$domain
site=/etc/nginx/sites-enabled/paperdesign
http=/etc/paperdesign/paperdesign-http.conf
https=/etc/paperdesign/paperdesign-https.conf
stamp=/var/lib/paperdesign-tls/last-attempt

previous=$(readlink "$site" || true)
if [ "$previous" != "$http" ] && [ "$previous" != "$https" ]; then
    echo "Refusing to overwrite an unmanaged nginx site" >&2
    exit 1
fi

valid_cert() {
    [ -s "$cert/privkey.pem" ] && [ -s "$cert/fullchain.pem" ] &&
        openssl x509 -noout -in "$cert/fullchain.pem" -checkend 0 >/dev/null
}
if ! valid_cert; then
    # One exact A record. Extra answers (including CNAME chains) defer issuance.
    records=$(dig +time=5 +tries=2 +short "$domain." A)
    if [ "$records" != '43.143.254.153' ]; then
        echo "Waiting for $domain DNS"
        exit 0
    fi
    # DNS can propagate ahead of HTTP reachability. Avoid repeated ACME failures.
    now=$(date +%s)
    if [ -f "$stamp" ] && [ "$((now - $(cat "$stamp")))" -lt 21600 ]; then
        echo "Waiting for ACME retry window"
        exit 0
    fi
    mkdir -p "$webroot"
    nginx -t
    echo "$now" >"$stamp"
    certbot certonly --webroot -w "$webroot" --non-interactive \
        --cert-name "$domain" -d "$domain" --keep-until-expiring \
        --deploy-hook /etc/paperdesign/renew-nginx.sh
    valid_cert || { echo "No valid certificate after issuance" >&2; exit 1; }
fi

# Stage the replacement outside sites-enabled so nginx never includes both files.
stage=$(mktemp -d /etc/nginx/.paperdesign.XXXXXXXX)
restore=no
cleanup() {
    if [ "$restore" = yes ]; then
        mv -Tf "$stage/old" "$site"
        echo "Restored previous nginx site" >&2
    fi
    rm -f "$stage/new" "$stage/old"
    rmdir "$stage"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
ln -s "$previous" "$stage/old"
ln -s "$https" "$stage/new"
restore=yes
mv -Tf "$stage/new" "$site"
nginx -t
systemctl reload nginx
restore=no
systemctl disable --now --no-block paperdesign-tls.timer
echo "Enabled HTTPS for $domain"
