#!/bin/bash
# Put the Aerial launcher on a TV that already has root and Glasshouse. Safe to run again.
#   TV_HOST=192.168.1.50 ./install.sh
set -euo pipefail
cd "$(dirname "$0")"; export TV_HOST="${TV_HOST:?set TV_HOST to the IP address of the TV, e.g. TV_HOST=192.168.1.50 ./install.sh}"
# has PATTERN: whether the TV's answer (on stdin) has such a line. Reads all of it: with pipefail, grep -q
# stopping early would count as a failure.
has() { [ -n "$(tr -d '\r' | grep -E "$1" || true)" ]; }
post() { bin/tvsh "curl -s -X POST -H 'Content-Type: application/json' -d '$2' http://127.0.0.1:8080$1 | head -c 200; echo" 3; }
step() { echo "$1"; }

step "1/5 Uploading the launcher"
./ship.sh >/dev/null || exit 1
step "2/5 Making it the Home screen"
post /api/home/launcher '{"choose":"own"}' | has '"ok":true' || { echo "Glasshouse refused it."; exit 1; }
step "3/5 Starting on it at power-on"
post /api/control '{"action":"homeAutoLaunch","value":true}' | has '"ok":true' || { echo "Couldn't set power-on."; exit 1; }
step "4/5 Installing the Always On helper"
H=/var/lib/webosbrew/init.d/70-aerial-always-on
# Always On used to be on by default. Coming from that version, the TV's own settings are due back unless it was chosen.
bin/tvsh "[ -f $H ] && ! grep -q aerial-always-on.changed $H && touch /var/lib/webosbrew/aerial-always-on.changed" 1 >/dev/null
bin/tv-push tv/70-aerial-always-on $H.new >/dev/null
bin/tvsh "mv $H.new $H && chmod 755 $H && $H; sleep 1; kill -0 \$(cat /tmp/aerial-always-on.pid) && echo HELPER-''RUNNING" 4 | has '^HELPER-RUNNING' || { echo "The helper didn't start."; exit 1; }
step "5/5 Giving the Input button the drawer"
./drawer.sh >/dev/null || echo "The drawer didn't go on, so Input still opens LG's list. Try ./drawer.sh again later."
echo "Done. Press Home on the remote."
