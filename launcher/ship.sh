#!/bin/bash
# Send the launcher and its photos to a TV that already uses it. Run it after changing anything in home/.
#   TV_HOST=192.168.1.50 ./ship.sh
set -euo pipefail
cd "$(dirname "$0")"; export TV_HOST="${TV_HOST:?set TV_HOST to the IP address of the TV, e.g. TV_HOST=192.168.1.50 ./ship.sh}"
fail() { echo "$1" >&2; exit 1; }
ZIP=push/aerial-home.zip; ON_TV=/tmp/aerial-home.zip; PORT="${PORT:-8766}"
mkdir -p push; rm -f "$ZIP"; (cd home && zip -qr "../$ZIP" . -x '.*' '*/.*')
size=$(($(wc -c < "$ZIP")))
[ "$size" -le 52428800 ] || fail "The launcher is $((size / 1048576)) MB and Glasshouse takes at most 50 MB. Use fewer photos."

# The TV downloads the file from this Mac, for as long as that takes. (bin/tv-push stops after 6 seconds.)
MAC_IP="${MAC_IP:-$(ipconfig getifaddr en0 || ipconfig getifaddr en1 || true)}"
[ -n "$MAC_IP" ] || fail "Couldn't find this Mac's address. Set MAC_IP to it and run this again."
python3 -m http.server "$PORT" --directory push >/dev/null 2>&1 &
server=$!; trap 'kill $server 2>/dev/null || true' EXIT
sleep 1; kill -0 "$server" 2>/dev/null || fail "Port $PORT on this Mac is in use."
bin/tvsh "rm -f $ON_TV; (wget -q -O $ON_TV http://$MAC_IP:$PORT/aerial-home.zip &) >/dev/null 2>&1" 1 >/dev/null
got=0
for _ in $(seq 60); do
  now="$(bin/tvsh "echo SIZE-''\$(wc -c < $ON_TV)" 1 | sed -n 's/^SIZE-\([0-9][0-9]*\).*/\1/p' | tail -1)"
  [ "${now:-0}" = "$size" ] && { got=1; break; }
done
[ "$got" = 1 ] || fail "The TV couldn't download the launcher from this Mac ($MAC_IP:$PORT). Are both on the same network, and is the Mac's firewall letting python3 in?"

reply="$(bin/tvsh "curl -s -m 60 -X POST -H 'Content-Type: application/octet-stream' --data-binary @$ON_TV 'http://127.0.0.1:8080/api/home/launcher/upload?name=aerial-home.zip' | head -c 300; echo; rm -f $ON_TV" 8 | grep -a '^{' | tail -1 || true)"
case "$reply" in
  *'"ok":true'*) echo "Sent to the TV." ;;
  '') fail "Glasshouse didn't answer on $TV_HOST. Is it installed and running?" ;;
  *) fail "Glasshouse refused the launcher: $reply" ;;
esac
