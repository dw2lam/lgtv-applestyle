#!/bin/bash
# Have the Input button open the Aerial drawer: apps and inputs over whatever is on. Safe to run again.
#   TV_HOST=192.168.1.50 ./drawer.sh            install or update it
#   TV_HOST=192.168.1.50 ./drawer.sh remove     give the button back to LG
set -euo pipefail
cd "$(dirname "$0")"; export TV_HOST="${TV_HOST:?set TV_HOST to the IP address of the TV, e.g. TV_HOST=192.168.1.50 ./drawer.sh}"
# has PATTERN: whether the TV's answer (on stdin) has such a line. Reads all of it: with pipefail, grep -q
# stopping early would count as a failure.
has() { [ -n "$(tr -d '\r' | grep -E "$1" || true)" ]; }
fail() { echo "$1" >&2; exit 1; }
HOOK=/var/lib/webosbrew/init.d/71-aerial-drawer; APP=/var/lib/webosbrew/aerial-drawer; OWN=com.aerial.drawer; LG=com.webos.app.quickinputpicker

if [ "${1:-}" = remove ]; then
  bin/tvsh "[ -f $HOOK ] && $HOOK remove || echo NOT-''THERE" 12 | has '^(REMOVED|NOT-THERE)' || fail "The TV didn't answer."
  echo "The Input button is LG's again."; exit 0
fi

# On webOS 11 the button always opens LG's picker, so the drawer takes that app's place.
place="$(bin/tvsh "[ -f /usr/palm/applications/$LG/appinfo.json ] && echo IN-''PLACE || echo OWN-''APP" 2 | tr -d '\r' | grep -E '^(IN-PLACE|OWN-APP)' | tail -1)"
case "$place" in IN-PLACE) python3 drawer/build.py $LG ;; OWN-APP) python3 drawer/build.py ;; *) fail "Couldn't reach the TV." ;; esac
(cd push && COPYFILE_DISABLE=1 tar -cf drawer.tar drawer)
bin/tv-push push/drawer.tar /tmp/aerial-drawer.tar >/dev/null; bin/tv-push tv/71-aerial-drawer /tmp/71-aerial-drawer >/dev/null
sum="$(cat push/drawer.tar tv/71-aerial-drawer | md5 -q 2>/dev/null || cat push/drawer.tar tv/71-aerial-drawer | md5sum | cut -d' ' -f1)"
bin/tvsh "[ \"\$(cat /tmp/aerial-drawer.tar /tmp/71-aerial-drawer | md5sum | cut -d' ' -f1)\" = $sum ] && mkdir -p $APP && tar -xf /tmp/aerial-drawer.tar -C $APP --strip-components=1 && mv /tmp/71-aerial-drawer $HOOK && chmod 755 $HOOK && rm /tmp/aerial-drawer.tar && echo COP''IED" 3 | has '^COPIED' || fail "The files didn't arrive whole. Run this again."

if [ "$place" = OWN-APP ]; then
  bin/tvsh "sh /var/lib/tvweb/assets/dashboard-app/install-app.sh install $APP >/tmp/aerial-drawer.log 2>&1; [ -d /media/developer/apps/usr/palm/applications/$OWN ] && echo INST''ALLED" 25 | has '^INSTALLED' || fail "The TV wouldn't install the drawer."
  bin/tvsh "curl -s -X POST -H 'Content-Type: application/json' -d '{\"key\":\"input\",\"action\":\"open\",\"id\":\"$OWN\"}' http://127.0.0.1:8080/api/remotekeys | cut -c1-300; echo" 8 | has '^{"ok":true' || fail "Glasshouse wouldn't give the Input button to the drawer."
fi
bin/tvsh "$HOOK; sleep 6; luna-send -n 1 luna://com.webos.applicationManager/running '{}' | tr -d '\n ' | grep -qE '\"id\":\"($OWN|$LG)\"' && echo DRAWER-''READY" 10 | has '^DRAWER-READY' || fail "The drawer didn't start."
echo "Done. Press Input on the remote."
