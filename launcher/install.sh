#!/bin/bash
# Put the Aerial launcher on a TV that already has root and Glasshouse. Safe to run again.
#   TV_HOST=192.168.1.50 ./install.sh
set -euo pipefail
cd "$(dirname "$0")"; export TV_HOST="${TV_HOST:?set TV_HOST to the IP address of the TV, e.g. TV_HOST=192.168.1.50 ./install.sh}"
post() { bin/tvsh "curl -s -X POST -H 'Content-Type: application/json' -d '$2' http://127.0.0.1:8080$1 | head -c 200; echo" 3; }
step() { echo "$1"; }

step "1/4 Uploading the launcher"
./ship.sh >/dev/null || { echo "Upload failed. Is Glasshouse running on $TV_HOST?"; exit 1; }
step "2/4 Making it the Home screen"
post /api/home/launcher '{"choose":"own"}' | grep -q '"ok":true' || { echo "Glasshouse refused it."; exit 1; }
step "3/4 Starting on it at power-on"
post /api/control '{"action":"homeAutoLaunch","value":true}' | grep -q '"ok":true' || { echo "Couldn't set power-on."; exit 1; }
step "4/4 Installing the Always On helper"
H=/var/lib/webosbrew/init.d/70-aerial-always-on
bin/tv-push tv/70-aerial-always-on $H.new >/dev/null
bin/tvsh "mv $H.new $H && chmod 755 $H && $H; sleep 1; kill -0 \$(cat /tmp/aerial-always-on.pid) && echo HELPER-''RUNNING" 4 | grep -q '^HELPER-RUNNING' || { echo "The helper didn't start."; exit 1; }
echo "Done. Press Home on the remote."
