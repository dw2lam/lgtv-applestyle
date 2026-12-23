#!/bin/bash
# Zip home/ and put it on the TV as Glasshouse's own launcher (keeps it chosen).
cd "$(dirname "$0")"; export TV_HOST="${TV_HOST:?set TV_HOST to the TV IP, e.g. TV_HOST=192.168.1.50 ./ship.sh}"
mkdir -p push; rm -f push/aerial-home.zip; (cd home && zip -qr ../push/aerial-home.zip . -x '.*')
bin/tv-push push/aerial-home.zip /tmp/aerial-home.zip
bin/tvsh "curl -s -X POST -H 'Content-Type: application/octet-stream' --data-binary @/tmp/aerial-home.zip 'http://127.0.0.1:8080/api/home/launcher/upload?name=aerial-home.zip' | head -c 60; echo; rm /tmp/aerial-home.zip" 4 | grep '"ok"'
