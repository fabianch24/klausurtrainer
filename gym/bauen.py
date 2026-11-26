# Baut das Kraftbuch (eigene Website, Gym-Tagebuch) nach gym/website.
# Aufruf: python3 gym/bauen.py    (braucht Pillow für die App-Symbole)
# Öffentlich sind nur: index.html, manifest.webmanifest, sw.js, cloud.json, studien.json, _headers, Symbole, Übungsfotos und die Firebase-Bausteine.
import glob, hashlib, json, os, shutil, urllib.parse, urllib.request
from PIL import Image, ImageDraw, ImageOps

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(HIER, "website")
FIREBASE_VERSION = "12.19.0"  # wie im Klausurtrainer (src/website.py)
DUNKEL, KREIDE, BLAU, ROT, GELB = "#121418", "#F1EFEA", "#2F6BEA", "#D9483B", "#F2C230"


def symbol(groesse):
    # Hantel aus Hantelscheiben (rot 25 kg, blau 20 kg, gelb 15 kg) auf dunklem Grund, 4-fach gezeichnet und verkleinert
    n = groesse * 4
    bild = Image.new("RGB", (n, n), DUNKEL)
    d = ImageDraw.Draw(bild)
    m, s = n / 2, n / 512
    d.rounded_rectangle([m - 190 * s, m - 9 * s, m + 190 * s, m + 9 * s], radius=9 * s, fill=KREIDE)  # Stange
    for seite in (-1, 1):
        for abstand, breite, hoehe, farbe in ((92, 34, 210, ROT), (128, 30, 170, BLAU), (160, 24, 120, GELB)):
            x = m + seite * abstand
            d.rounded_rectangle([x - breite / 2 * s, m - hoehe / 2 * s, x + breite / 2 * s, m + hoehe / 2 * s], radius=10 * s, fill=farbe)
        x = m + seite * 66
        d.rounded_rectangle([x - 6 * s, m - 30 * s, x + 6 * s, m + 30 * s], radius=4 * s, fill=KREIDE)  # Verschluss
    return bild.resize((groesse, groesse), Image.LANCZOS)


def bilder():
    # Übungsfotos (gym/bilder.json): laden (mit Zwischenspeicher), prüfen, als WebP speichern. Was fehlt, zeigt die App als Symbol.
    cfg = json.load(open(os.path.join(HIER, "bilder.json"), encoding="utf-8"))
    cache, aus, da = os.path.join(HIER, ".cache", "bilder"), os.path.join(ZIEL, "bilder"), {}
    os.makedirs(cache, exist_ok=True); os.makedirs(aus, exist_ok=True)
    for uid, ordner in cfg["zuordnung"].items():
        ok = True
        for n in (0, 1):
            roh = os.path.join(cache, f"{uid}-{n}.jpg")
            if not os.path.exists(roh):
                try:
                    with urllib.request.urlopen(cfg["quelle"] + urllib.parse.quote(ordner) + f"/{n}.jpg", timeout=30) as r: daten = r.read(5_000_000)
                    open(roh, "wb").write(daten)
                except Exception as e:
                    print("Foto fehlt:", uid, n, e); ok = False; continue
            try:
                with Image.open(roh) as b: b.verify()
                b = Image.open(roh).convert("RGB")
                if not (100 <= b.width <= 4000 and 100 <= b.height <= 4000): raise ValueError("unpassende Größe")
                if n == 0: ImageOps.fit(b, (112, 112), Image.LANCZOS).save(os.path.join(aus, f"{uid}-k.webp"), "WEBP", quality=70, method=5)
                b.thumbnail((720, 720), Image.LANCZOS); b.save(os.path.join(aus, f"{uid}-{n}.webp"), "WEBP", quality=70, method=5)
            except Exception as e:
                print("Foto unbrauchbar:", uid, n, e); ok = False
        if ok: da[uid] = 1
    return da


def main():
    if os.path.isdir(ZIEL):
        shutil.rmtree(ZIEL)
    os.makedirs(os.path.join(ZIEL, "firebase", FIREBASE_VERSION))
    src = os.path.join(HIER, "src")
    stil = open(os.path.join(src, "stil.css"), encoding="utf-8").read()
    app = "\n".join(open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(src, "[0-9][0-9]-*.js"))))
    rumpf = open(os.path.join(src, "rumpf.html"), encoding="utf-8").read()
    html = rumpf.replace("/*STIL*/", stil).replace("/*APP*/", app)
    assert "/*APP*/" not in html and "/*STIL*/" not in html and html.count("const BILDER = {};") == 1
    html = html.replace("const BILDER = {};", "const BILDER = " + json.dumps(bilder()) + ";")
    open(os.path.join(ZIEL, "index.html"), "w", encoding="utf-8").write(html)
    # Wie im Klausurtrainer (src/website.py): Auth und Firestore importieren firebase-app.js sonst von gstatic.com, dann gibt es
    # zwei App-Instanzen und getAuth scheitert („Component auth has not been registered yet“). Der Import zeigt auf die Kopie daneben.
    cdn = f'from"https://www.gstatic.com/firebasejs/{FIREBASE_VERSION}/firebase-app.js"'
    for f in ("firebase-app.js", "firebase-auth.js", "firebase-firestore.js"):
        s = open(os.path.join(WURZEL, "src", "firebase", f), encoding="utf-8").read()
        if f != "firebase-app.js":
            assert s.count(cdn) == 1, f + ": Import von firebase-app.js nicht gefunden"
            s = s.replace(cdn, 'from"./firebase-app.js"')
        open(os.path.join(ZIEL, "firebase", FIREBASE_VERSION, f), "w", encoding="utf-8").write(s)
    shutil.copy(os.path.join(WURZEL, "src", "cloud.json"), os.path.join(ZIEL, "cloud.json"))
    # Studien: nur die Felder, die die App zeigt (ohne Arbeitslisten der Automatik)
    quellen = json.load(open(os.path.join(HIER, "studien", "quellen.json"), encoding="utf-8"))
    datei = os.path.join(HIER, "studien", "studien.json")
    daten = json.load(open(datei, encoding="utf-8")) if os.path.exists(datei) else {"eintraege": []}
    felder = ("pmid", "doi", "titel", "autoren", "jahr", "journal", "art", "thema", "kern", "kurz", "ergebnis", "praxis", "grenzen", "studien", "teilnehmer", "aufgenommen")
    json.dump({"stand": daten.get("stand"), "themen": quellen["themen"], "eintraege": [{k: e.get(k) for k in felder} for e in daten.get("eintraege", [])]},
              open(os.path.join(ZIEL, "studien.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for name, groesse in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180), ("favicon-64.png", 64)):
        symbol(groesse).save(os.path.join(ZIEL, name), optimize=True)
    manifest = {"name": "Kraftbuch", "short_name": "Kraftbuch", "description": "Dein Trainingstagebuch fürs Gym", "lang": "de",
                "start_url": "./", "scope": "./", "display": "standalone", "background_color": DUNKEL, "theme_color": DUNKEL,
                "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
                          {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
    json.dump(manifest, open(os.path.join(ZIEL, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # Offline-Hilfe: Seite zuerst aus dem Netz, ohne Netz aus dem Speicher. Firebase und Symbole aus dem Speicher.
    version = hashlib.sha1(html.encode("utf-8")).hexdigest()[:10]
    vorab = ["./", "manifest.webmanifest", "cloud.json", "icon-192.png", "apple-touch-icon.png"] + [f"firebase/{FIREBASE_VERSION}/{f}" for f in ("firebase-app.js", "firebase-auth.js", "firebase-firestore.js")]
    sw = f"""const CACHE = "kraftbuch-{version}", VORAB = {json.dumps(vorab)};
self.addEventListener("install", (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(VORAB)).then(() => self.skipWaiting())); }});
self.addEventListener("activate", (e) => {{ e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener("fetch", (e) => {{
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/firebase/") || /\\.(png|webp)$/.test(u.pathname)) {{ e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))); return; }}
  e.respondWith(fetch(e.request).then((r) => {{ if (r.ok) {{ const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); }} return r; }}).catch(() => caches.match(e.request).then((r) => r || caches.match("./"))));
}});
"""
    open(os.path.join(ZIEL, "sw.js"), "w", encoding="utf-8").write(sw)
    open(os.path.join(ZIEL, "_headers"), "w", encoding="utf-8").write("""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/index.html
  Cache-Control: no-cache
/
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/cloud.json
  Cache-Control: no-cache
/studien.json
  Cache-Control: no-cache
/firebase/*
  Cache-Control: public, max-age=31536000, immutable
/bilder/*
  Cache-Control: public, max-age=2592000
""")
    print("Kraftbuch gebaut:", ", ".join(sorted(os.path.relpath(p, ZIEL) for p in glob.glob(os.path.join(ZIEL, "**", "*"), recursive=True) if os.path.isfile(p))), "· App", round(len(html) / 1024), "KB")


if __name__ == "__main__":
    main()
