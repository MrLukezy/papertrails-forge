#!/bin/bash
# 用法 sudo bash release.sh 发布名 发行包.tgz 本机SHA256
# 仅用于首次安装后的升级。NGINX、凭据、关卡草稿和发布状态都独立于发行包。
set -euo pipefail
[[ $EUID -eq 0 && $# -eq 3 && "$1" =~ ^[A-Za-z0-9_-]+$ && "$3" =~ ^[A-Fa-f0-9]{64}$ ]] || exit 2
root=/srv/paperdesign
dir="$root/releases/$1"
old=$(readlink -e "$root/current")
[[ "$old" == "$root/releases/"* && ! -e "$dir" ]]
echo "${3,,}  $2" | sha256sum -c -
mkdir -m 755 "$dir"
tar --no-same-owner -xzf "$2" -C "$dir" public server levels
chmod -R u=rwX,go=rX "$dir"
test -s "$dir/public/index.html" && test -s "$dir/public/game.js" || exit 1
for page in {0..10}; do test -s "$dir/levels/$page.json"; done
/usr/bin/node --check "$dir/server/paperdesign.mjs"
switch_release(){
    ln -s "$1" "$root/.next-$$"
    mv -Tf "$root/.next-$$" "$root/current"
}
check(){
    for attempt in {1..25}; do
        if curl --max-time 2 -fs http://127.0.0.1:18764/api/levels | grep -q '"page":10'; then
            for page in {0..10}; do
                curl --max-time 3 -fs "http://127.0.0.1:18764/api/levels/$page" >/dev/null || return 1
            done
            return 0
        fi
        sleep .4
    done
    return 1
}
switch_release "$dir"
if systemctl restart paperdesign.service && check; then
    echo "Active $dir"
else
    switch_release "$old"
    systemctl restart paperdesign.service
    echo "Reverted to $old" >&2
    exit 1
fi
