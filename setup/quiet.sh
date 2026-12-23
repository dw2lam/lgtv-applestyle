#!/bin/bash
# Leave the TV more memory for what is on screen: switch off LG background services this setup has no use for,
# and stop LG loading apps ahead of time that nobody asked for. Needs Glasshouse, which keeps it so after a
# restart. Takes about a minute. Safe to run again.
#   TV_HOST=192.168.1.50 ./quiet.sh          switch them off
#   TV_HOST=192.168.1.50 ./quiet.sh undo     switch them all back on
set -euo pipefail
cd "$(dirname "$0")"; export TV_HOST="${TV_HOST:?set TV_HOST to the IP address of the TV, e.g. TV_HOST=192.168.1.50 ./quiet.sh}"

# Glasshouse's names. What each is for, and so what goes with it:
#   mycar          car status in LG's Home Hub            camera         webcams plugged in over USB
#   contentminer   recognises what you watch, for ads     nudge          LG's tips and offers
#   remotelogger   sends the TV's log to LG               servicelogger  logs which apps and consoles you use
SERVICES="mycar camera contentminer nudge remotelogger servicelogger"
# Still there and still open, a few seconds slower the first time.
PRELOADED="com.webos.app.lgchannels com.webos.app.browser com.webos.app.membership amazon"
# Left alone on purpose: YouTube, Netflix and AirPlay (used most), Home and the inputs, voice search, the LG account
# (the Content Store needs it), and everything Glasshouse doesn't know to be safe to switch off.

off=true; [ "${1:-}" = undo ] && off=false
job="rm -f /tmp/quiet.out
for i in $SERVICES; do echo \"\$i \$(curl -s -m 30 -X POST -H 'Content-Type: application/json' -d \"{\\\"id\\\":\\\"\$i\\\",\\\"disabled\\\":$off}\" http://127.0.0.1:8080/api/services/toggle | tr -d '\\n' | cut -c1-120)\"; done >> /tmp/quiet.out
for i in $PRELOADED; do echo \"\$i \$(curl -s -m 30 -X POST -H 'Content-Type: application/json' -d \"{\\\"id\\\":\\\"\$i\\\",\\\"off\\\":$off}\" http://127.0.0.1:8080/api/preload/toggle | tr -d '\\n' | cut -c1-120)\"; done >> /tmp/quiet.out
echo FINISHED >> /tmp/quiet.out"
bin/tvsh "echo $(printf '%s' "$job" | base64 | tr -d '\n') | base64 -d > /tmp/quiet.sh; (nohup sh /tmp/quiet.sh >/dev/null 2>&1 &)" 1 >/dev/null
for _ in $(seq 35); do
  answer="$(bin/tvsh "sleep 2; cat /tmp/quiet.out" 3 | tr -d '\r')"
  case "$answer" in *FINISHED*) break ;; esac
done
case "$answer" in *FINISHED*) ;; *) echo "The TV didn't finish. Is Glasshouse running on $TV_HOST?" >&2; exit 1 ;; esac
for i in $SERVICES $PRELOADED; do
  case "$(printf '%s\n' "$answer" | grep "^$i {" | tail -1)" in
    *'"ok":true'*) [ $off = true ] && echo "off   $i" || echo "on    $i" ;;
    *) echo "  -   $i (not on this TV, or it can't be switched)" ;;
  esac
done
echo "Restart the TV when it suits you: what is already loaded stays until then."
