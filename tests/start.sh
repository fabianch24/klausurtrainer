#!/bin/bash
# Bereitet die zwei Testseiten vor und startet sie.
# Aufruf: bash tests/start.sh <temp-ordner>     danach: node tests/test5.js <bilderordner>
#   Port 8770: Website ohne Anmeldung (cloud.json leer)
#   Port 8771: Website mit nachgebautem Firebase (Test-Konfiguration, test5.js fängt die Firebase-Dateien ab)
W=$(cd "$(dirname "$0")/.." && pwd)
T=${1:?Bitte einen Temp-Ordner angeben}
mkdir -p "$T/kt-ohne" "$T/kt-mit"
cp -r "$W/website/." "$T/kt-ohne/"
cp -r "$W/website/." "$T/kt-mit/"
echo '{}' > "$T/kt-ohne/cloud.json"
echo '{"apiKey":"test","projectId":"test","appId":"test","authDomain":"test.example"}' > "$T/kt-mit/cloud.json"
pkill -f 'http.server 877[01]' 2>/dev/null
(cd "$T/kt-ohne" && nohup python3 -m http.server 8770 >/dev/null 2>&1 &)
(cd "$T/kt-mit" && nohup python3 -m http.server 8771 >/dev/null 2>&1 &)
sleep 1
echo "Testseiten laufen: 8770 (ohne Anmeldung), 8771 (nachgebautes Firebase)"
