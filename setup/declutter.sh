#!/bin/sh
# Runs on the TV (setup.sh sends it). Look through these two lists first and delete the line of
# anything you use: free streaming channels and Alexa are among them.
REMOVE="
com.miniclip.eightballpool
com.rollic.colorblockjam
com.ubisoft.lg.justdancenow
com.volley.lgshell
com.lgshop.app
com.lgtravel.app
com.twin.app.audiochannel
com.twin.app.gamingportal
epoxyaisports
com.lgtvod.us.app
com.plutotv.app
com.tubitv.ott.tubi
com.movenetworks.app.sling-tv-sling-production
amazon.alexa.view
amazon.alexapr
"
# Built in, so only their tiles are hidden. Live TV and LG's web browser are here.
HIDE="
com.webos.app.lgchannels
com.webos.app.livetv
com.webos.app.livedmost
com.webos.app.lifeonscreen
com.webos.app.sportsteamsettings
com.webos.app.browser
com.webos.app.discovery
com.webos.app.camera
com.webos.app.homeconnect
com.webos.app.mediadiscovery
mycar
com.webos.app.self-diagnosis
"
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
for id in $REMOVE; do
  printf 'uninstall %s -> ' "$id"
  curl -s -m 20 -X POST -H "Content-Type: application/json" -d "{\"id\":\"$id\"}" "$BASE/api/apps/uninstall"; echo
done
echo "=== 6. HIDE LG built-ins that cannot be uninstalled ==="
for id in $HIDE; do
  printf 'hide %s -> ' "$id"
  curl -s -m 10 -X POST -H "Content-Type: application/json" -d "{\"id\":\"$id\"}" "$BASE/api/apps/hide"; echo
done
echo "=== 7. Stop apps updating themselves ==="
# So LG's store can't replace YouTube AdFree with the stock app. LG's screen saver isn't touched
# here: it follows the launcher's Always On setting.
printf 'appUpdateMode=manual -> '
luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings \
  '{"category":"option","settings":{"appUpdateMode":"manual"}}' 2>&1 | grep -o '"returnValue":[a-z]*'
echo

echo "=== DONE ==="
