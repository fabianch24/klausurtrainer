# Baut das Kraftbuch (eigene Website, Gym-Tagebuch) nach gym/website.
# Aufruf: python3 gym/bauen.py    (braucht Pillow für die App-Symbole)
# Öffentlich sind nur: index.html, manifest.webmanifest, sw.js, cloud.json, studien.json, katalog.json, anleitung/, _headers, Symbole, Übungsbilder und die Firebase-Bausteine.
import glob, hashlib, json, os, pathlib, shutil, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageOps

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(HIER, "website")
FIREBASE_VERSION = "12.19.0"  # wie im Klausurtrainer (src/website.py)
DUNKEL, KREIDE, BLAU, ROT, GELB = "#121418", "#F1EFEA", "#2F6BEA", "#D9483B", "#F2C230"


def symbol(groesse):
    # ab 3.29: Fabians Logo (aufgeschlagenes Buch mit Hantel, gym/symbol.png, 09.12.2026); die alte Zeichnung bleibt als Ersatz
    eigen = os.path.join(os.path.dirname(os.path.abspath(__file__)), "symbol.png")
    if os.path.exists(eigen): return Image.open(eigen).convert("RGB").resize((groesse, groesse), Image.LANCZOS)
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


REPDB = "https://raw.githubusercontent.com/RepDB/exercise-dataset/f12da458a90f353a86c953f204304d5a8bd98275/"  # fester Stand, Lizenz in werkzeug/katalog.py


GRUND = (219, 241, 253)  # einheitlicher Hintergrund aller Übungsbilder (Mittel der RepDB-Hintergründe)


def vereinheitlichen(pfade, uid, aus):
    # Fabians Wunsch (Guide): Übungsbilder sauberer und einheitlicher. Alle RepDB-Bilder bekommen denselben Hintergrund, die Figur
    # steht mittig und füllt das Bild ähnlich stark, Start und Ende haben denselben Ausschnitt (kein Springen beim Wechsel). Ausgabe 4:3 wie in der App.
    from PIL import ImageChops, ImageFilter
    bilder, masken = [], []
    for pfad in pfade:
        b = Image.open(pfad).convert("RGB")
        ecken = [b.getpixel(xy) for xy in ((2, 2), (b.width - 3, 2), (2, b.height - 3), (b.width - 3, b.height - 3), (b.width // 2, 2))]
        grund = tuple(sorted(e[k] for e in ecken)[2] for k in range(3))  # Median der Ränder
        abstand = ImageChops.difference(b, Image.new("RGB", b.size, grund)).split()
        abstand = ImageChops.lighter(ImageChops.lighter(abstand[0], abstand[1]), abstand[2])
        deckung = abstand.point(lambda d: 0 if d <= 8 else 255 if d >= 18 else (d - 8) * 25)  # weicher Übergang statt harter Kante
        verschoben = Image.merge("RGB", [kanal.point(lambda v, o=GRUND[k] - grund[k]: max(0, min(255, v + o))) for k, kanal in enumerate(b.split())])
        bilder.append(Image.composite(verschoben, Image.new("RGB", b.size, GRUND), deckung))
        masken.append(deckung.point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(5)))  # Rauschen entfernen
    w, hh = bilder[0].size
    kaesten = [m.getbbox() for m in masken if m.getbbox()]
    if kaesten:
        l, o, r, u = min(k[0] for k in kaesten), min(k[1] for k in kaesten), max(k[2] for k in kaesten), max(k[3] for k in kaesten)
    else:
        l, o, r, u = 0, 0, w, hh
    bw = max((r - l) * 1.16, (u - o) * 1.16 * 4 / 3, 640 / 1.8)  # 8 % Rand je Seite, Format 4:3, höchstens 1,8-fach vergrößert
    bh = bw * 3 / 4
    mx, my = (l + r) / 2, (o + u) / 2
    box = (round(mx - bw / 2), round(my - bh / 2), round(mx + bw / 2), round(my + bh / 2))
    for n, b in enumerate(bilder):
        flaeche = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), GRUND)
        flaeche.paste(b, (-box[0], -box[1]))
        flaeche.resize((640, 480), Image.LANCZOS).save(os.path.join(aus, f"{uid}-{n}.webp"), "WEBP", quality=82, method=5)
        if n == 0:
            s = max(r - l, u - o) * 1.12
            k = (round(mx - s / 2), round(my - s / 2), round(mx + s / 2), round(my + s / 2))
            vorschau = Image.new("RGB", (k[2] - k[0], k[3] - k[1]), GRUND); vorschau.paste(b, (-k[0], -k[1]))
            vorschau.resize((112, 112), Image.LANCZOS).save(os.path.join(aus, uid + "-k.webp"), "WEBP", quality=72, method=5)


EXTRA = {  # Fabians Wunsch 27.11.: Skullcrusher mit SZ-Stange auf der Schrägbank (Bild: liegendes Trizepsdrücken mit SZ-Stange)
    "sz-schraeg-skull": ("ez-bar-lying-tricep-extension", ["Stelle die Schrägbank auf etwa 30 Grad und leg dich mit den Füßen fest am Boden darauf.",
        "Halte die SZ-Stange mit schulterbreitem Griff über der Brust, die Oberarme zeigen leicht nach hinten.", "Beuge nur die Ellbogen und senke die Stange kontrolliert Richtung Stirn oder knapp dahinter.",
        "Strecke die Arme wieder, ohne die Ellbogen nach außen fallen zu lassen."], ["Die Oberarme bleiben während der Bewegung möglichst ruhig.", "Wähle ein Gewicht, das du ohne Schwung bewegen kannst."]),
    # Fabians Wunsch 04.12.: einarmige Bizepscurls am Kabelturm (Bild: Curl am Kabel)
    "kabelcurl-einarmig": ("cable-curl", ["Stell den Kabelzug ganz nach unten und häng einen Einzelgriff ein.", "Stell dich seitlich oder frontal zum Turm und greif mit einer Hand im Untergriff, der Arm ist gestreckt.",
        "Beuge den Ellbogen und zieh den Griff Richtung Schulter, der Oberarm bleibt dabei am Körper.", "Senke den Griff langsam, bis der Arm wieder gestreckt ist, dann die andere Seite."],
        ["Mach mit beiden Armen gleich viele Wiederholungen und beginne mit der schwächeren Seite.", "Lehn dich nicht zurück, damit der Bizeps die Arbeit macht."]),
}


def laden(url, ziel):
    if not os.path.exists(ziel):
        with urllib.request.urlopen(url, timeout=60) as r: daten = r.read(30_000_000)
        open(ziel + ".tmp", "wb").write(daten); os.replace(ziel + ".tmp", ziel)
    return ziel


def repdb():
    # Kraftbuch 3.0: Übungskatalog, Anleitungen und Illustrationen von RepDB (Exercise data by RepDB, repdb.co). Zwischenspeicher gym/.cache/repdb
    # (in GitHub Actions über actions/cache). Bilder nur verkleinert (erlaubt), nie als Datensatz weitergegeben. Rückgabe: {Kennung: 2 Start und Ende, 1 ein Bild}
    cache = os.path.join(HIER, ".cache", "repdb"); os.makedirs(os.path.join(cache, "bilder"), exist_ok=True)
    quelle = laden(REPDB + "exercises.json", os.path.join(cache, "exercises.json"))
    sys.path.insert(0, os.path.join(HIER, "werkzeug")); import katalog
    katalog.ZIEL = pathlib.Path(ZIEL); katalog.main(quelle)
    anl = json.load(open(os.path.join(ZIEL, "anleitung.json"), encoding="utf-8")); os.remove(os.path.join(ZIEL, "anleitung.json"))
    os.makedirs(os.path.join(ZIEL, "anleitung"))
    for uid, a in anl.items(): json.dump(a, open(os.path.join(ZIEL, "anleitung", uid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    zeilen = json.load(open(os.path.join(ZIEL, "katalog.json"), encoding="utf-8"))["uebungen"]
    auftraege = [(z[0], z[1], teil) for z in zeilen for teil in (("start", "peak") if z[9] == "sp" else ("main",))]
    def hole(a):
        try: return a, laden(REPDB + "images/flat/" + a[1] + "-" + a[2] + ".webp", os.path.join(cache, "bilder", a[1] + "-" + a[2] + ".webp"))
        except Exception as e: print("Bild fehlt:", a[1], a[2], e); return a, None
    with ThreadPoolExecutor(16) as ex: ergebnisse = list(ex.map(hole, auftraege))
    aus, da = os.path.join(ZIEL, "abb"), {}
    os.makedirs(aus, exist_ok=True)
    gruppen = {}
    for (uid, rid, teil), pfad in ergebnisse:
        if not pfad: continue
        try:
            with Image.open(pfad) as b: b.verify()
            with Image.open(pfad) as b:
                if not (100 <= b.width <= 4000 and 100 <= b.height <= 4000): raise ValueError("unpassende Größe")
            gruppen.setdefault(uid, {})[1 if teil == "peak" else 0] = pfad
        except Exception as e:
            print("Bild unbrauchbar:", rid, teil, e)
    for uid, teile in gruppen.items():
        if 0 not in teile: continue
        reihe = [teile[n] for n in sorted(teile)]
        vereinheitlichen(reihe, uid, aus)
        da[uid] = len(reihe)
    # Eigene Übungen ohne RepDB-Eintrag: Bild der ähnlichsten RepDB-Übung (gleicher Zeichenstil) und eine kurze Anleitung
    for uid, (rid, schritte, tipps) in EXTRA.items():
        vereinheitlichen([laden(REPDB + "images/flat/" + rid + "-" + teil + ".webp", os.path.join(cache, "bilder", rid + "-" + teil + ".webp")) for teil in ("start", "peak")], uid, aus)
        da[uid] = 2
        json.dump([schritte, tipps], open(os.path.join(ZIEL, "anleitung", uid + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("RepDB:", len(zeilen), "Übungen,", len(da), "mit Bild")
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
    html = html.replace("const BILDER = {};", "const BILDER = " + json.dumps(repdb(), separators=(",", ":")) + ";")
    media = os.path.join(HIER, "media")
    videos = sorted(f[:-4] for f in os.listdir(media) if f.endswith(".mp4")) if os.path.isdir(media) else []
    assert html.count("const VIDEOS = [];") == 1
    html = html.replace("const VIDEOS = [];", "const VIDEOS = " + json.dumps(videos) + ";")
    # Englische Oberfläche (ab 3.4): Wörterbuch aus gym/src/i18n_en.json (KI, werkzeug/uebersetzen.mjs) und gym/src/i18n_fix.json (Korrekturen von Hand)
    woerter = {}
    for name in ("i18n_en.json", "i18n_fix.json"):
        pfad = os.path.join(src, name)
        if os.path.exists(pfad): woerter.update(json.load(open(pfad, encoding="utf-8")))
    assert html.count("const I18N_EN = {};") == 1
    html = html.replace("const I18N_EN = {};", "const I18N_EN = " + json.dumps(woerter, ensure_ascii=False, separators=(",", ":")) + ";")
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
    shutil.copy(os.path.join(HIER, "cloud.json"), os.path.join(ZIEL, "cloud.json"))  # ab 3.30 eigenes Firebase-Projekt (nicht mehr src/cloud.json des Klausurtrainers)
    # Übungsvideos (ab 3.26): gym/media/*.mp4 liegen öffentlich unter media/
    if os.path.isdir(os.path.join(HIER, "media")): shutil.copytree(os.path.join(HIER, "media"), os.path.join(ZIEL, "media"))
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
                "icons": [{"src": "icon-192.png?2", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
                          {"src": "icon-512.png?2", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
    json.dump(manifest, open(os.path.join(ZIEL, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # Offline-Hilfe (ab 3.26, Fabian: „richtiges App-Gefühl, das auch offline funktioniert“, „auch ohne WLAN Übungen aussuchen“):
    # Die App startet sofort aus dem Speicher und holt sich im Hintergrund den neuen Stand (wie native Apps). Katalog, Studien und die kleinen
    # Übungsbilder werden nach dem Einrichten im Hintergrund vorgeladen; Bilder und Anleitungen liegen in einem eigenen Speicher, der Updates übersteht.
    version = hashlib.sha1((html + open(os.path.join(ZIEL, "cloud.json"), encoding="utf-8").read()).encode("utf-8")).hexdigest()[:10]  # ab 3.30.1 auch cloud.json: sonst blieb die alte Konfiguration im Speicher des Geräts
    vorab = ["./", "manifest.webmanifest", "cloud.json", "katalog.json", "studien.json", "icon-192.png", "apple-touch-icon.png"] + [f"firebase/{FIREBASE_VERSION}/{f}" for f in ("firebase-app.js", "firebase-auth.js", "firebase-firestore.js")]
    import re as _re; stand = (_re.search(r'const BILD_STAND = "([^"]*)"', app) or [None, ""])[1]  # Bilder werden mit ?Stand geladen
    klein = sorted(f"abb/{n}{stand}" for n in os.listdir(os.path.join(ZIEL, "abb")) if n.endswith("-k.webp")) if os.path.isdir(os.path.join(ZIEL, "abb")) else []
    sw = f"""const CACHE = "kraftbuch-{version}", DAUER = "kraftbuch-bilder-1", VORAB = {json.dumps(vorab)}, KLEIN = {json.dumps(klein, separators=(",", ":"))};
self.addEventListener("install", (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(VORAB)).then(() => self.skipWaiting())); }});
self.addEventListener("activate", (e) => {{
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== DAUER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
  e.waitUntil(caches.open(DAUER).then(async (c) => {{ for (let i = 0; i < KLEIN.length; i += 24) await Promise.all(KLEIN.slice(i, i + 24).map((u) => c.match(u).then((r) => r || c.add(u)).catch(() => {{}}))); }}));
}});
const holen = (req, c) => fetch(req).then((r) => {{ if (r.ok) c.put(req, r.clone()); return r; }});
self.addEventListener("fetch", (e) => {{
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || /\\.mp4$/.test(u.pathname)) return; // Videos (Bereichsanfragen) lädt der Browser selbst
  if (/\\.(webp|png)$/.test(u.pathname) || u.pathname.includes("/anleitung/")) {{ // Bilder und Anleitungen: aus dem Speicher, sonst laden und merken
    e.respondWith(caches.match(e.request).then((r) => r || caches.open(DAUER).then((c) => holen(e.request, c)))); return; }}
  if (u.pathname.includes("/firebase/")) {{ e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))); return; }}
  const seite = e.request.mode === "navigate", schluessel = seite ? "./" : e.request;
  e.respondWith(caches.open(CACHE).then(async (c) => {{ // sofort aus dem Speicher, im Hintergrund erneuern
    const alt = await c.match(schluessel, {{ ignoreSearch: seite }}), neu = fetch(e.request).then((r) => {{ if (r.ok) c.put(schluessel, r.clone()); return r; }});
    if (alt) {{ e.waitUntil(neu.catch(() => {{}})); return alt; }}
    return neu.catch(() => c.match("./"));
  }}));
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
/abb/*
  Cache-Control: public, max-age=2592000
""")
    print("Kraftbuch gebaut:", ", ".join(sorted(os.path.relpath(p, ZIEL) for p in glob.glob(os.path.join(ZIEL, "**", "*"), recursive=True) if os.path.isfile(p))), "· App", round(len(html) / 1024), "KB")


if __name__ == "__main__":
    main()
