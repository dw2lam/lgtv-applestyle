#!/bin/bash
# Install YouTube AdFree (webosbrew/youtube-webos) over the stock YouTube app on a rooted LG TV.
# This is the open-source "YouTube AdFree" app from the official webosbrew repo. It installs
# under the SAME id as stock YouTube (youtube.leanback.v4), which is why an LG store update can
# replace it and bring ads back -- declutter.sh sets appUpdateMode=manual to stop that.
#
# The ipk is downloaded from the upstream GitHub release and verified against a pinned sha256
# (nothing is redistributed here). Bump VER + SHA to take a newer release.
#   TV_HOST=192.168.1.50 ./install-youtube.sh
set -euo pipefail
cd "$(dirname "$0")"
export TV_HOST="${TV_HOST:?set TV_HOST to the TV IP, e.g. export TV_HOST=192.168.1.50}"

VER=0.5.3
SHA=9c4f1dd0b04fd712adb6a9a1c5838da49b1003cd96de8354c10467b52d73259d
URL="https://github.com/webosbrew/youtube-webos/releases/download/v${VER}/youtube.leanback.v4_${VER}_all.ipk"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
IPK="$tmp/yt.ipk"

echo "== downloading YouTube AdFree v$VER from webosbrew =="
curl -fsSL "$URL" -o "$IPK" || { echo "download failed: $URL" >&2; exit 1; }
got=$(shasum -a 256 "$IPK" | awk '{print $1}')
[ "$got" = "$SHA" ] || { echo "SHA MISMATCH ($got) -- refusing to install" >&2; exit 1; }
echo "  sha256 ok"

echo "== pushing to the TV =="
# tv-push may exit non-zero when its 6s confirmation races the transfer; verify on the TV instead.
bin/tv-push "$IPK" /tmp/yt.ipk || true
bin/tvsh 'test -s /tmp/yt.ipk && echo ok' 6 | grep -q ok || { echo "IPK did not reach the TV" >&2; exit 1; }

echo "== installing (unpacks from /tmp, the RAM disk, to spare the small app partition) =="
bin/tvsh '
rm -f /tmp/yti.log
nohup sh -c "luna-send-pub -i luna://com.webos.appInstallService/dev/install \"{\\\"id\\\":\\\"youtube.leanback.v4\\\",\\\"ipkUrl\\\":\\\"/tmp/yt.ipk\\\",\\\"subscribe\\\":true}\"" > /tmp/yti.log 2>&1 &
echo started
' 4
for i in $(seq 1 8); do
  sleep 5
  st=$(bin/tvsh 'grep -o "\"state\":\"[a-z]*\"" /tmp/yti.log | tail -1' 4 | tr -d "\r" | tail -1)
  echo "  state: ${st:-...}"
  case "$st" in *installed*) break;; esac
done
bin/tvsh 'for p in $(ps -ef | grep "[d]ev/install" | awk "{print $2}"); do kill $p 2>/dev/null; done; rm -f /tmp/yt.ipk; v=$(grep -o "\"vendor\": *\"[^\"]*\"" /media/developer/apps/usr/palm/applications/youtube.leanback.v4/appinfo.json 2>/dev/null); echo "installed vendor: ${v:-NOT FOUND}"' 5
echo "Done. (YouTube AdFree -> youtube.leanback.v4). Press the GREEN remote button inside YouTube for its ad-block / SponsorBlock settings."
