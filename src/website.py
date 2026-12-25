# Baut den öffentlichen Website-Ordner für Netlify aus index.html (Artifact-Format) und fragen/*.json.
# Aufruf: python3 website.py   -> ../website/ und ../website.zip
# Öffentlich sind NUR: index.html, fragen/*.json, cloud.json, _headers, manifest.webmanifest, sw.js (Offline-Hilfe), die App-Symbole
# und das Firebase-SDK unter firebase/<version>/ (eigene Kopie, damit die Anmeldung ohne Ladezeit von Google startet).
# Bauplan, Prompts, Tests und Quellcode gehören nie in diesen Ordner.
import hashlib, json, os, re, shutil, zipfile

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(WURZEL, "website")
ZIP = os.path.join(WURZEL, "website.zip")
SYMBOLE = ["icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-64.png"]
FIREBASE_VERSION = "12.19.0"  # muss zu FIREBASE_VERSION in app/30-speicher.js passen
FIREBASE_DATEIEN = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"]
FIREBASE_CDN = f'from"https://www.gstatic.com/firebasejs/{FIREBASE_VERSION}/firebase-app.js"'
FIREBASE_LIZENZ = f"/* Firebase JavaScript SDK {FIREBASE_VERSION}, Copyright Google LLC, Apache License 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Unverändert bis auf den Importpfad. */\n"
HEADERS = """/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: frame-ancestors 'self' https://fabians-ki-zentrale.netlify.app
  Permissions-Policy: camera=(), microphone=(self), geolocation=()
/index.html
  Cache-Control: no-cache
/fragen/*
  Cache-Control: no-cache
/firebase/*
  Cache-Control: public, max-age=31536000, immutable
/pdfjs/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
"""
# Offline-Hilfe (Service Worker). Online gilt immer der neueste Stand: Seite und Lerndaten kommen zuerst aus dem Netz,
# der Speicher springt nur ein, wenn das Netz fehlt oder zu lange braucht (Seite: 1,5 Sekunden, Lerndaten: 6 Sekunden). KI, Anmeldung und Datenbank laufen
# nie über diesen Speicher (andere Adressen oder /.netlify/). Jede neue Version (anderer Inhalt) ersetzt den alten Speicher.
SW = """// Offline-Hilfe des Klausurtrainers, erzeugt von src/website.py. Version __V__
const SPEICHER = "kt-__V__", VORAB = __LISTE__;
self.addEventListener("install", (e) => { e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(VORAB)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("kt-") && k !== SPEICHER).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const merke = (r, antwort) => { if (antwort.ok && antwort.type === "basic") { const kopie = antwort.clone(); caches.open(SPEICHER).then((c) => c.put(r, kopie)); } return antwort; };
const ausSpeicher = (r) => caches.match(r, { ignoreSearch: true }).then((x) => x || (r.mode === "navigate" ? caches.match("./") : undefined));
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/.netlify/") || u.pathname.startsWith("/__/")) return;
  if (u.pathname.startsWith("/firebase/") || u.pathname.startsWith("/pdfjs/") || /[.](png|woff2)$/.test(u.pathname)) { e.respondWith(caches.match(r).then((x) => x || fetch(r).then((a) => merke(r, a)))); return; }
  const netz = fetch(r).then((a) => merke(r, a));
  e.waitUntil(netz.catch(() => null));
  // Seite: nur kurz warten, sonst bleibt der Start bei hängendem Netz weiß. Die Antwort aus dem Netz wird trotzdem gemerkt.
  const frist = new Promise((ok) => setTimeout(ok, r.mode === "navigate" ? 1500 : 6000)).then(() => ausSpeicher(r));
  e.respondWith(Promise.race([netz.catch(() => null), frist]).then((x) => x || netz.catch(() => ausSpeicher(r)).then((y) => y || Response.error())));
});
"""
MANIFEST = {
    "name": "Fabians Klausurtrainer", "short_name": "Klausurtrainer", "lang": "de", "start_url": "./", "scope": "./",
    "display": "standalone", "background_color": "#FBF7F0", "theme_color": "#244D3D",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}],
}


def firebase_kopieren():
    # Die Module importieren firebase-app.js vom Google-CDN. Hier zeigt der Import auf die eigene Kopie daneben,
    # damit alle drei Dateien dieselbe App-Instanz teilen und nichts von gstatic.com geladen wird.
    quelle, ziel = os.path.join(HIER, "firebase"), os.path.join(ZIEL, "firebase", FIREBASE_VERSION)
    os.makedirs(ziel)
    js = open(os.path.join(HIER, "app", "30-speicher.js"), encoding="utf-8").read()
    assert f'FIREBASE_VERSION = "{FIREBASE_VERSION}"' in js, "Firebase-Version in website.py und 30-speicher.js verschieden"
    for f in FIREBASE_DATEIEN:
        s = open(os.path.join(quelle, f), encoding="utf-8").read()
        if f != "firebase-app.js":
            assert s.count(FIREBASE_CDN) == 1, f"{f}: Import von firebase-app.js nicht gefunden"
            s = FIREBASE_LIZENZ + s.replace(FIREBASE_CDN, 'from"./firebase-app.js"')
        rest = re.findall(r'(?:from\s*|import\(\s*)"(https?://[^"]+)"', s)
        assert not rest, f"{f}: lädt noch von außen: {rest}"
        with open(os.path.join(ziel, f), "w", encoding="utf-8") as fh:
            fh.write(s)


PDFJS_VERSION = "4.10.38"  # pdf.js (Apache 2.0), legacy-Bau; muss zu PDFJS_VERSION in app/71-folienbild.js passen


def main():
    quelle = open(os.path.join(WURZEL, "index.html"), encoding="utf-8").read()
    quelle = re.sub(r'<meta name="claude:[^>]*>\n?', "", quelle)
    if "fonts.googleapis" in quelle or "fonts.gstatic" in quelle:
        raise SystemExit("Abbruch: externe Google Fonts in index.html")
    app = json.load(open(os.path.join(WURZEL, "fragen", "index.json"), encoding="utf-8"))["app"]
    kopf, rumpf = (t.strip() for t in quelle.split("<!--APP-->", 1))
    html = ("<!doctype html>\n<html lang=\"de\">\n<head>\n<meta charset=\"utf-8\">\n"
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n"
            "<meta name=\"robots\" content=\"noindex, nofollow\">\n"
            "<meta name=\"theme-color\" content=\"#FBF7F0\" media=\"(prefers-color-scheme: light)\">\n"
            "<meta name=\"theme-color\" content=\"#15202A\" media=\"(prefers-color-scheme: dark)\">\n"
            "<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"mobile-web-app-capable\" content=\"yes\">\n"
            "<meta name=\"apple-mobile-web-app-title\" content=\"Klausurtrainer\">\n"
            "<link rel=\"manifest\" href=\"manifest.webmanifest\">\n<link rel=\"icon\" href=\"favicon-64.png\" type=\"image/png\">\n"
            "<link rel=\"apple-touch-icon\" href=\"apple-touch-icon.png\">\n"
            # Anmelde-Bibliothek gleich mitladen (eigene Seite, nichts von Google), damit sich das Google-Fenster im ersten Tippen öffnet
            f"<link rel=\"modulepreload\" href=\"firebase/{FIREBASE_VERSION}/firebase-app.js\">\n"
            f"<link rel=\"modulepreload\" href=\"firebase/{FIREBASE_VERSION}/firebase-auth.js\">\n"
            # Kennung dieser App-Version wie „app“ in fragen/index.json (daten.py): Sofortstart mit den Lerndaten vom Gerät (20-daten.js)
            f"<meta name=\"kt-app\" content=\"{app}\">\n"
            f"{kopf}\n</head>\n<body>\n{rumpf}\n</body>\n</html>\n")
    if os.path.exists(ZIEL):
        shutil.rmtree(ZIEL)
    os.makedirs(os.path.join(ZIEL, "fragen"))
    with open(os.path.join(ZIEL, "index.html"), "w", encoding="utf-8") as fh:
        fh.write(html)
    for f in sorted(os.listdir(os.path.join(WURZEL, "fragen"))):
        if f.endswith(".json"):
            shutil.copy(os.path.join(WURZEL, "fragen", f), os.path.join(ZIEL, "fragen", f))
    for f in SYMBOLE:
        shutil.copy(os.path.join(HIER, "icons", f), os.path.join(ZIEL, f))
    firebase_kopieren()
    assert f'PDFJS_VERSION = "{PDFJS_VERSION}"' in open(os.path.join(HIER, "app", "71-folienbild.js"), encoding="utf-8").read(), "pdf.js-Version verschieden"
    shutil.copytree(os.path.join(HIER, "pdfjs"), os.path.join(ZIEL, "pdfjs", PDFJS_VERSION))
    with open(os.path.join(ZIEL, "manifest.webmanifest"), "w", encoding="utf-8") as fh:
        json.dump(MANIFEST, fh, ensure_ascii=False, indent=1)
    cloud = os.path.join(HIER, "cloud.json")
    if os.path.exists(cloud):
        c = json.load(open(cloud, encoding="utf-8"))
        assert c.get("apiKey") and c.get("projectId") and c.get("appId"), "cloud.json unvollständig"
        shutil.copy(cloud, os.path.join(ZIEL, "cloud.json"))
    else:  # leere Datei statt 404: die App bleibt dann beim Browser-Speicher
        with open(os.path.join(ZIEL, "cloud.json"), "w", encoding="utf-8") as fh:
            fh.write("{}\n")
    with open(os.path.join(ZIEL, "_headers"), "w", encoding="utf-8") as fh:
        fh.write(HEADERS)
    # Offline-Hilfe: vorab gespeichert werden Seite, Lerndaten, Symbole und die Anmeldung (die Datenbank-Bibliothek erst bei Bedarf)
    vorab = ["./", "manifest.webmanifest", "cloud.json", "fragen/index.json"] + [f"fragen/{f}" for f in sorted(os.listdir(os.path.join(ZIEL, "fragen"))) if f != "index.json"] \
        + SYMBOLE + [f"firebase/{FIREBASE_VERSION}/firebase-app.js", f"firebase/{FIREBASE_VERSION}/firebase-auth.js"]
    inhalt = hashlib.sha256()
    for f in ["index.html", "cloud.json"] + [x for x in vorab if x.startswith("fragen/")]:
        inhalt.update(open(os.path.join(ZIEL, f), "rb").read())
    with open(os.path.join(ZIEL, "sw.js"), "w", encoding="utf-8") as fh:
        fh.write(SW.replace("__V__", inhalt.hexdigest()[:12]).replace("__LISTE__", json.dumps(vorab)))
    if os.path.exists(ZIP):
        os.remove(ZIP)
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
        for wurzel, _, dateien in os.walk(ZIEL):
            for d in sorted(dateien):
                pfad = os.path.join(wurzel, d)
                z.write(pfad, os.path.relpath(pfad, ZIEL))
    print("Website:", ", ".join(sorted(os.path.relpath(os.path.join(w, d), ZIEL) for w, _, ds in os.walk(ZIEL) for d in ds)), f"· ZIP {os.path.getsize(ZIP) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
