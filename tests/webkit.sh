#!/bin/bash
# Prüfungen mit WebKit, der Browsertechnik des iPhones (ab 7.3). Holt das fertige Playwright-Abbild von mcr.microsoft.com (etwa 950 MB, 1 Minute)
# und startet die Tests darin. Braucht Linux mit root (Claude-Sitzung), läuft nicht in GitHub Actions.
# Aufruf: bash tests/start.sh <temp>, dann   bash tests/webkit.sh verlauf_test.js wisch_test.js bewegung_test.js layout_qa.js
# Nicht nachstellbar bleiben: Wischgeste mit Vorschaubild, Tastatur, Startbild und Leisten von iOS. Tests mit echtem Finger (bedienung_test.js) nur in Chromium.
set -e
W=$(cd "$(dirname "$0")/.." && pwd); D=${KT_WEBKIT:-/tmp/kt-webkit}; V=$(node -p "require('$(npm root -g)/playwright/package.json').version")
Q=https://mcr.microsoft.com/v2/playwright
if [ ! -e "$D/fertig" ]; then
  mkdir -p "$D"
  curl -sfL -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' "$Q/manifests/v$V-noble-amd64" -o "$D.json"
  for l in $(python3 -c "import json,sys; [print(x['digest']) for x in json.load(open(sys.argv[1]))['layers']]" "$D.json"); do
    curl -sfL --retry 3 "$Q/blobs/$l" -o "$D.tgz"; echo "${l#sha256:}  $D.tgz" | sha256sum -c --quiet
    tar -xzf "$D.tgz" -C "$D" --exclude='ms-playwright/chromium*' --exclude='ms-playwright/firefox*'
  done
  rm -f "$D.tgz" "$D.json"; mkdir -p "$D/repo" "$D/pw"
  P=$(readlink -f "$(npm root -g)/playwright"); cp -rL "$P" "$(dirname "$P")/playwright-core" "$D/pw/"
  # Deutsche Silbentrennung (hat das iPhone, dem Abbild fehlt sie; sonst meldet layout_qa.js lange Wörter)
  (cd "$D/tmp" && { apt-get download hyphen-de || { apt-get update -qq && apt-get download hyphen-de; }; } >/dev/null 2>&1 && dpkg -x hyphen-de*.deb "$D" && rm hyphen-de*.deb) || echo "Hinweis: ohne Silbentrennung"
  touch "$D/fertig"
fi
for d in proc dev; do mountpoint -q "$D/$d" || mount --bind "/$d" "$D/$d"; done
mkdir -p "$D/repo"; mountpoint -q "$D/repo" || mount --bind "$W" "$D/repo"
mkdir -p "$D/tmp/bilder"; [ -s "$D/etc/hosts" ] || echo "127.0.0.1 localhost" > "$D/etc/hosts"
printf '%s\n' "$@" | xargs -P "${KT_PARALLEL:-3}" -I{} chroot "$D" /usr/bin/env NODE_PATH=/pw PLAYWRIGHT_BROWSERS_PATH=/ms-playwright HOME=/root KT_BROWSER=webkit \
  bash -c 'cd /repo && timeout 480 node tests/{} /tmp/bilder > /tmp/{}.log 2>&1; echo "{} Ende $?"; grep -iE "^(FEHLT|FEHLER|[0-9]+ Fehler|.*Error)" /tmp/{}.log | cut -c1-260 | head -12; true'
