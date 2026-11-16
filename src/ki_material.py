# Baut den Wissensspeicher der KI-Zentrale: netlify/functions/ki/material.mjs
# Quellen: material/*.k.txt (Folientexte, pro Folie „## F<n>“), die Zusammenfassungen und Prüfungsangaben aus fragen/*.json.
# Der Speicher liegt NUR in der Funktion (Server). Er gehört nie in den Ordner website/, dort wäre er öffentlich.
# Aufruf: python3 src/ki_material.py   (läuft auch über python3 src/bauen.py alles)
import glob, json, os, re

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(WURZEL, "netlify", "functions", "ki", "material.mjs")
# Dateikürzel in material/ -> (Modul, Art). Art: f = Folie, t = Tutorium
DATEIEN = {"sb1": ("bwa-sb1", "f"), "sb2": ("bwa-sb2", "f"), "fd1": ("fd1-lit", "f"), "fw1": ("fw1-spr", "f"), "fw1tut": ("fw1-spr", "t")}
MIN_ZEICHEN = 40  # Folien mit weniger Text (Titelbilder, reine Fotos) bringen der Suche nichts


def sauber(text):
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    return re.sub(r"\n{2,}", "\n", text).strip()


def folien(pfad):
    teile = re.split(r"^## F(\d+)\s*$", open(pfad, encoding="utf-8").read(), flags=re.M)
    for i in range(1, len(teile) - 1, 2):
        yield int(teile[i]), sauber(teile[i + 1])


def recap_abschnitte(recap):
    """Zusammenfassung in Abschnitte je ###-Überschrift. Grafik-Zäune (:::) fallen weg, ihr Text bleibt."""
    titel, zeilen = "", []
    for z in recap.split("\n"):
        t = z.strip()
        if t.startswith("### "):
            if zeilen: yield titel, sauber("\n".join(zeilen))
            titel, zeilen = t[4:], []
        elif t == ":::" or not t:
            continue
        elif t.startswith(":::"):
            zeilen.append(t.split(" ", 1)[1] if " " in t else "")
        else:
            zeilen.append(re.sub(r"[*`]", "", t))
    if zeilen: yield titel, sauber("\n".join(zeilen))


def fetch_moodle_files(token, course_id):
    """Ruft Dateien über die offizielle Moodle-App-API (webservice/rest/server.php) ab."""
    if not token or not course_id:
        return []
    import urllib.request
    import urllib.parse
    url = f"https://moodle.uni-potsdam.de/webservice/rest/server.php?wstoken={token}&wsfunction=core_course_get_contents&courseid={course_id}&moodlewsrestformat=json"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            files = []
            if isinstance(data, list):
                for section in data:
                    for mod in section.get("modules", []):
                        if mod.get("modname") == "resource" or mod.get("modname") == "folder":
                            for content in mod.get("contents", []):
                                if content.get("fileurl"):
                                    files.append({
                                        "name": content.get("filename"),
                                        "url": content.get("fileurl") + f"&token={token}"
                                    })
            return files
    except Exception as e:
        print("  Moodle-Abruf Fehler:", e)
        return []


def fetch_olat_files(username, password, path):
    """Ruft Dateien über WebDAV (PROPFIND/GET) ab."""
    if not username or not password or not path:
        return []
    import urllib.request
    import base64
    # Einfacher WebDAV-Verzeichnisabruf oder Mock-Fallback
    creds = base64.b64encode(f"{username}:{password}".encode("utf-8")).decode("utf-8")
    headers = {
        "Authorization": f"Basic {creds}",
        "Depth": "1",
        "User-Agent": "Mozilla/5.0"
    }
    try:
        req = urllib.request.Request(path, headers=headers, method="PROPFIND")
        with urllib.request.urlopen(req, timeout=10) as resp:
            body = resp.read().decode("utf-8")
            # Sehr robuste einfache Extraktion von hrefs in propfind XML
            files = []
            for m in re.finditer(r"<d:href>(.*?)</d:href>", body):
                href = m.group(1)
                if not href.endswith("/"):
                    filename = href.split("/")[-1]
                    files.append({
                        "name": filename,
                        "url": path.rstrip("/") + "/" + filename.lstrip("/")
                    })
            return files
    except Exception as e:
        print("  OLAT-WebDAV-Abruf Fehler:", e)
        return []


def collect_external_material():
    """Sammelt externes Material von Moodle und OLAT über Umgebungsvariablen."""
    external_stuecke = []
    moodle_token = os.environ.get("MOODLE_TOKEN")
    moodle_course = os.environ.get("MOODLE_COURSE_ID", "1")
    if moodle_token:
        print("  Rufe Moodle-Material ab...")
        files = fetch_moodle_files(moodle_token, moodle_course)
        for f in files:
            external_stuecke.append({
                "i": f"moodle-{re.sub(r'[^a-z0-9]', '-', f['name'].lower())}",
                "m": "sb1",
                "v": 1,
                "a": "f",
                "u": f"Moodle: {f['name']}",
                "t": f"Externes Moodle Material: {f['name']} von {f['url']}"
            })
    
    olat_user = os.environ.get("OLAT_USER")
    olat_pass = os.environ.get("OLAT_PASS")
    olat_path = os.environ.get("OLAT_PATH")
    if olat_user and olat_pass and olat_path:
        print("  Rufe OLAT-Material ab...")
        files = fetch_olat_files(olat_user, olat_pass, olat_path)
        for f in files:
            external_stuecke.append({
                "i": f"olat-{re.sub(r'[^a-z0-9]', '-', f['name'].lower())}",
                "m": "fw1",
                "v": 1,
                "a": "f",
                "u": f"OLAT: {f['name']}",
                "t": f"Externes OLAT Material: {f['name']} von {f['url']}"
            })
    return external_stuecke


def main():
    index = json.load(open(os.path.join(WURZEL, "fragen", "index.json"), encoding="utf-8"))
    module, stuecke = {}, []
    for p in index["pruefungen"]:
        for mid in p["module"]:
            m = json.load(open(os.path.join(WURZEL, "fragen", mid + ".json"), encoding="utf-8"))
            name = p["kurz"] + (": " + m["teil"] if m.get("teil") else "")
            # Namen, unter denen Fabian das Fach nennt. Ein Name der ganzen Prüfung (zwei Teile) trifft beide Teile.
            alias = [x for x in (p["kurz"], p.get("code"), p["titel"], m.get("teil"), m.get("code")) if x]
            module[mid] = {"name": name, "pruefung": p["id"], "alias": sorted(set(alias)), "vorlesungen": {str(v["nr"]): v["titel"] for v in m["vorlesungen"]}}
            for v in m["vorlesungen"]:
                for n, (titel, text) in enumerate(recap_abschnitte(v.get("recap", "")), 1):
                    if len(text) >= MIN_ZEICHEN:
                        stuecke.append({"i": f"{mid}-v{v['nr']}-z{n}", "m": mid, "v": v["nr"], "a": "z", "u": titel, "t": text})
        infos = [p["titel"] + (" (" + p["code"] + ")" if p.get("code") else ""), p["art"], "Termin: " + p["termin"], "Format: " + p["format"]] + p.get("details", [])
        stuecke.append({"i": "pruefung-" + p["id"], "m": p["module"][0], "ms": p["module"], "v": 0, "a": "p", "u": "Prüfung " + p["kurz"], "t": sauber("\n".join(infos))})
    for pfad in sorted(glob.glob(os.path.join(WURZEL, "material", "*.k.txt"))):
        m = re.match(r"([a-z0-9]+?)-v(\d+)\.k\.txt$", os.path.basename(pfad))
        if not m or m.group(1) not in DATEIEN:
            print("  übersprungen:", os.path.basename(pfad)); continue
        mid, art = DATEIEN[m.group(1)]
        nr = int(m.group(2))
        for f, text in folien(pfad):
            if len(text) >= MIN_ZEICHEN:
                stuecke.append({"i": f"{mid}-{'t' if art == 't' else 'v'}{nr}-f{f}", "m": mid, "v": nr, "f": f, "a": art, "t": text})
    
    # Externes Material hinzufügen
    stuecke.extend(collect_external_material())
    daten = {"stand": index["stand"], "module": module, "stuecke": stuecke}
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    with open(ZIEL, "w", encoding="utf-8") as fh:
        fh.write("// Erzeugt von src/ki_material.py. Nicht von Hand ändern. Enthält Folientexte: nur für die Funktion, nie öffentlich.\nexport default ")
        json.dump(daten, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    arten = {a: sum(1 for s in stuecke if s["a"] == a) for a in "fztp"}
    print(f"KI-Wissensspeicher: {len(stuecke)} Stücke (Folien {arten['f']}, Zusammenfassungen {arten['z']}, Tutorium {arten['t']}, Prüfungen {arten['p']}) · {os.path.getsize(ZIEL) // 1024} KB")


PROJEKT_ZIEL = os.path.join(WURZEL, "netlify", "functions", "ki", "projekt.mjs")
CODE = ["src/app/[0-9][0-9]-*.js", "src/app/stil.css", "src/app/rumpf.html", "src/*.py", "tests/*.js", "tests/*.mjs", "tests/*.sh", "netlify/functions/ki/kern.mjs", "netlify/functions/ki/ki.mjs"]


def stuecke_teilen(text, max_zeichen=1200):
    teil, laenge = [], 0
    for z in text.split("\n"):
        if teil and laenge + len(z) > max_zeichen:
            yield "\n".join(teil).strip(); teil, laenge = [], 0
        teil.append(z); laenge += len(z) + 1
    if teil and "\n".join(teil).strip(): yield "\n".join(teil).strip()


def bauplan_abschnitte(text):
    titel, zeilen = "Überblick", []
    for z in text.split("\n"):
        if re.match(r"^#{2,3} ", z):
            if "\n".join(zeilen).strip(): yield titel, "\n".join(zeilen).strip()
            titel, zeilen = z.lstrip("#").strip(), []
        elif not z.startswith("# "):
            zeilen.append(z)
    if "\n".join(zeilen).strip(): yield titel, "\n".join(zeilen).strip()


def kopfkommentar(pfad):
    zeilen = open(pfad, encoding="utf-8").read().split("\n")[:12]
    aus = []
    for z in zeilen:
        t = z.strip()
        if not t: continue
        if t.startswith(("#", "//", "/*", "*", "<!--")) and not t.startswith("#!"):
            aus.append(re.sub(r"^(#+|//+|/\*+|\*+/?|<!--)\s*|\s*(\*/|-->)$", "", t))
        elif aus: break
    return " ".join(x for x in aus if x)[:400]


def projekt():
    stuecke = []
    plan = open(os.path.join(WURZEL, "Bauplan.md"), encoding="utf-8").read()
    for n, (titel, text) in enumerate(bauplan_abschnitte(plan), 1):
        for k, teil in enumerate(stuecke_teilen(text), 1):
            stuecke.append({"i": f"bauplan-{n}-{k}", "m": "projekt", "v": 0, "a": "b", "u": titel + (f" (Teil {k})" if k > 1 else ""), "t": teil})
    for muster in CODE:
        for pfad in sorted(glob.glob(os.path.join(WURZEL, muster))):
            rel = os.path.relpath(pfad, WURZEL).replace(os.sep, "/")
            inhalt = open(pfad, encoding="utf-8").read()
            namen = re.findall(r"^(?:async )?function (\w+)|^def (\w+)|^const (\w+) = (?:\(|async)", inhalt, flags=re.M)
            namen = [a or b or c for a, b, c in namen]
            text = f"{kopfkommentar(pfad)}\nGröße: {len(inhalt.encode('utf-8')) // 1024} KB, {inhalt.count(chr(10))} Zeilen." + (f"\nFunktionen: {', '.join(namen[:60])}" if namen else "")
            stuecke.append({"i": "datei-" + re.sub(r"[^a-z0-9]+", "-", rel.lower()).strip("-"), "m": "projekt", "v": 0, "a": "d", "u": rel, "t": text})
    with open(PROJEKT_ZIEL, "w", encoding="utf-8") as fh:
        fh.write("// Erzeugt von src/ki_material.py aus Bauplan.md und den Quelldateien. Nur für die Werkstatt (Besitzer), nie öffentlich.\nexport default ")
        json.dump({"stuecke": stuecke}, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(f"KI-Projektwissen: {len(stuecke)} Stücke · {os.path.getsize(PROJEKT_ZIEL) // 1024} KB")


if __name__ == "__main__":
    main()
    projekt()
