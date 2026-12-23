#!/bin/bash
# One-shot setup for an ALREADY-ROOTED LG TV: Glasshouse + declutter + YouTube AdFree + Aerial launcher.
# Rooting (manifestbro) and the Homebrew Channel telnet/block-updates toggles are manual,
# one-time, per-TV steps done first — see README.md.
#
#   TV_HOST=192.168.1.50 GLASSHOUSE_DIR=~/path/to/glasshouse ./setup.sh
#
# GLASSHOUSE_DIR must point at a clone of github.com/rorygallagher2024/glasshouse
# (its server/deploy.sh is what installs Glasshouse). Omit to skip the Glasshouse step
# if it is already installed.
set -euo pipefail
cd "$(dirname "$0")"
export TV_HOST="${TV_HOST:?set TV_HOST to the TV IP, e.g. export TV_HOST=192.168.1.50}"

echo "### 0. sanity: is the TV rooted + reachable over telnet?"
id=$(bin/tvsh 'id' 5 | tr -d "\r" | grep -o "uid=0" || true)
[ -n "$id" ] || { echo "No root telnet on $TV_HOST. Root with manifestbro and turn telnet ON first (README)." >&2; exit 1; }
echo "  root OK"

if [ -n "${GLASSHOUSE_DIR:-}" ]; then
  echo "### 1. install Glasshouse"
  bash "$GLASSHOUSE_DIR/server/deploy.sh" "$TV_HOST" --telnet --app
else
  echo "### 1. (skipped Glasshouse install; set GLASSHOUSE_DIR to run it)"
fi
# wait for the dashboard
for i in $(seq 1 12); do
  code=$(bin/tvsh 'curl -s -m 4 -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/ 2>/dev/null' 5 | tr -d "\r" | grep -oE "[0-9]{3}" | tail -1 || true)
  [ "$code" = "200" ] && { echo "  Glasshouse up"; break; }
  sleep 3
done

echo "### 2. declutter (uninstall junk, privacyAllOff, background services off, Minimal launcher)"
# tv-push can exit non-zero when its 6s confirmation races the transfer even though the file
# arrived; don't let set -e abort on that — verify the file is actually on the TV instead.
bin/tv-push declutter.sh /tmp/declutter.sh || true
bin/tvsh 'test -f /tmp/declutter.sh && echo ok' 5 | grep ok >/dev/null || { echo "declutter.sh did not reach the TV" >&2; exit 1; }
bin/tvsh 'sh /tmp/declutter.sh > /tmp/declutter.log 2>&1 & echo started' 4
# About 2 minutes: LG's services take up to 10 s each.
done=0
for i in $(seq 1 25); do
  sleep 5
  done=$(bin/tvsh 'grep -c "=== DONE ===" /tmp/declutter.log 2>/dev/null' 4 | tr -d "\r" | grep -oE "^[0-9]+" | tail -1 || echo 0)
  [ "${done:-0}" -ge 1 ] && { echo "  declutter done"; break; }
  echo "  ...declutter running"
done
[ "${done:-0}" -ge 1 ] || echo "    (declutter is still running on the TV; see /tmp/declutter.log there)"
bin/tvsh 'echo "--- declutter results ---"; grep -E "uninstall|ok|choose|privacy" /tmp/declutter.log | tail -40' 6

echo "### 3. install YouTube AdFree (open-source webosbrew app; removes YouTube ads)"
./install-youtube.sh || echo "    (YouTube AdFree step failed — not fatal; rerun ./install-youtube.sh later)"

echo "### 4. install the Aerial launcher"
LAUNCHER_DIR="${LAUNCHER_DIR:-$(cd "$(dirname "$0")"/../launcher && pwd)}"
if [ -x "$LAUNCHER_DIR/install.sh" ]; then
  ( cd "$LAUNCHER_DIR" && TV_HOST="$TV_HOST" ./install.sh )
else
  echo "    launcher not found at $LAUNCHER_DIR — set LAUNCHER_DIR. TV stays on Glasshouse Minimal."
fi

echo
echo "ALL DONE for $TV_HOST. Reboot once to confirm the power-on behavior."
