#!/bin/sh
BASE=http://127.0.0.1:8080
post(){ printf '%s -> ' "$1"; curl -s -m 12 -X POST -H "Content-Type: application/json" -d "$2" "$BASE$1"; echo; }
echo "=== 1. Enable Glasshouse Home + Minimal launcher ==="
post /api/home/enable '{}'
post /api/home/launcher '{"choose":"minimal"}'
echo "=== 2. Enable tile hiding ==="
post /api/apps/tile-hiding '{"enabled":true}'
echo "=== 3. Privacy: kill LG ads + telemetry + tracking consents (apps keep working) ==="
post /api/setup/recommended '{"ids":["privacy"]}'
echo "=== 4. Auto-remove future LG-pushed promo apps ==="
post /api/apps/pushed-apps '{"enabled":true}'
echo "=== 5. UNINSTALL junk (games / LG promo / ad-channel / Alexa) ==="
for id in com.miniclip.eightballpool com.rollic.colorblockjam com.ubisoft.lg.justdancenow \
          com.volley.lgshell com.lgshop.app com.lgtravel.app com.twin.app.audiochannel \
          com.twin.app.gamingportal epoxyaisports com.lgtvod.us.app com.plutotv.app \
          com.tubitv.ott.tubi com.movenetworks.app.sling-tv-sling-production \
          amazon.alexa.view amazon.alexapr; do
  printf 'uninstall %s -> ' "$id"
  curl -s -m 20 -X POST -H "Content-Type: application/json" -d "{\"id\":\"$id\"}" "$BASE/api/apps/uninstall"; echo
done
echo "=== 6. HIDE LG built-ins that cannot be uninstalled ==="
for id in com.webos.app.lgchannels com.webos.app.livetv com.webos.app.livedmost \
          com.webos.app.lifeonscreen com.webos.app.sportsteamsettings com.webos.app.browser \
          com.webos.app.discovery com.webos.app.camera com.webos.app.homeconnect \
          com.webos.app.mediadiscovery mycar com.webos.app.self-diagnosis; do
  printf 'hide %s -> ' "$id"
  curl -s -m 10 -X POST -H "Content-Type: application/json" -d "{\"id\":\"$id\"}" "$BASE/api/apps/hide"; echo
done
echo "=== 7. System settings: kill screensaver + stop app auto-updates ==="
# Native webOS toggles (not Glasshouse): run via luna-send on the TV itself.
set_sys(){ printf 'set %s/%s=%s -> ' "$1" "$2" "$3"; \
  luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings \
    "{\"category\":\"$1\",\"settings\":{\"$2\":\"$3\"}}" 2>&1 | grep -o '"returnValue":[a-z]*'; echo; }
# Disable the LG screensaver entirely (the "on/off" master toggle; no reboot needed).
set_sys general screenSaverEnabled off
# Keep app auto-updates OFF so the LG store can't overwrite YouTube AdFree with stock YouTube.
set_sys option appUpdateMode manual
# Close any screensaver instance that is already up.
for p in $(ps -ef | grep "[c]om.webos.app.screensaver" | awk '{print $2}'); do kill "$p" 2>/dev/null; done

echo "=== DONE ==="
