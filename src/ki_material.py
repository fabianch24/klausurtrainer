# Baut den Wissensspeicher der KI-Zentrale: netlify/functions/ki/material.mjs
# Quellen: material/*.k.txt (Folientexte, pro Folie „## F<n>“), die Zusammenfassungen und Prüfungsangaben aus fragen/*.json.
# Der Speicher liegt NUR in der Funktion (Server). Er gehört nie in den Ordner website/, dort wäre er öffentlich.
# Aufruf: python3 src/ki_material.py   (läuft auch über python3 src/bauen.py alles)
import glob, json, os, re

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
ZIEL = os.path.join(WURZEL, "netlify", "functions", "ki", "material.mjs")
# Dateikürzel in material/ -> (Modul, Art[, Kennung]). Art: f = Folie, t = Tutorium, u = Übung (Kennung u Aufgabenblatt, l Lösungsskizze)
DATEIEN = {"sb1": ("bwa-sb1", "f"), "sb2": ("bwa-sb2", "f"), "fd1": ("fd1-lit", "f"), "fw1": ("fw1-spr", "f"), "fw1tut": ("fw1-spr", "t"),
           # Arithmetik (G1), nur fürs KI-Material (ab 5.20): Vorlesungen, Aufgabenblätter (u), Lösungsskizzen (u, Kennung l)
           "g1": ("g1-ari", "f"), "g1ueb": ("g1-ari", "u", "u"), "g1loe": ("g1-ari", "u", "l")}
# Fächer ohne Lernpfad in der App: Die KI kennt sie trotzdem (Name, Rufnamen, Titel aus material/<kz>-titel.json).
NUR_KI = {"g1-ari": {"kz": "g1", "name": "Arithmetik", "pruefung": "g1", "alias": ["Arithmetik", "G1", "Mathe", "Mathematik", "Grundschulmathematik"]}}
MIN_ZEICHEN = 40  # Folien mit weniger Text (Titelbilder, reine Fotos) bringen der Suche nichts
# Drive-Wissen (ab 5.22, wissen/*.txt von werkzeug/wissen/drive.mjs): Ordnerpfad → Modul. Stücke der Art „l“ bekommt nur Fabian.
WISSEN_ORDNER = [("BW-A Sb1", "bwa-sb1"), ("BW-A Sb2", "bwa-sb2"), ("FD1", "fd1-lit"), ("FW1", "fw1-spr"), ("G1", "g1-ari")]
WISSEN_ART = {"S": "Seite", "F": "Folie", "A": "Abschnitt"}


def erfahrungen():
    """Gemeinsam lernen (ab 5.59): an den Folien geprüfte Erfahrungen aus gemeldeten Fehlern (material/ki-lernen.json, werkzeug/lernen)."""
    try:
        roh = json.load(open(os.path.join(WURZEL, "material", "ki-lernen.json"), encoding="utf-8")).get("erfahrungen", [])
    except (OSError, ValueError):
        return []
    felder = ("i", "m", "v", "f", "thema", "regel", "falsch", "n")
    return [{k: e[k] for k in felder if e.get(k) not in (None, "")} for e in roh if isinstance(e, dict) and isinstance(e.get("regel"), str) and e["regel"].strip()]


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


def wissen_stuecke(ordner, module):
    """Stücke aus wissen/*.txt (Kopf: # Name, Pfad:, Id:; dann ## S1 / ## F1 / ## A1). Modul nach dem Ordnerpfad, sonst „drive“."""
    aus = []
    for pfad in sorted(glob.glob(os.path.join(ordner, "*.txt"))):
        text = open(pfad, encoding="utf-8").read()
        kopf = re.match(r"# (.*)\nPfad: (.*)\nId: ([\w-]+)\n", text)
        if not kopf:
            continue
        name, ort, fid = kopf.groups()
        mid = next((m for teil, m in WISSEN_ORDNER if ("/" + ort + "/").find("/" + teil) >= 0), "drive")
        if mid not in module:
            mid = "drive"
        teile = re.split(r"^## ([SFA])(\d+)[ \t]*$", text[kopf.end():], flags=re.M)
        for i in range(1, len(teile) - 2, 3):
            art, nr, inhalt = teile[i], int(teile[i + 1]), sauber(teile[i + 2])
            for k, stueck in enumerate(stuecke_teilen(inhalt, 1400), 1):
                if len(stueck) >= MIN_ZEICHEN:
                    aus.append({"i": f"w-{fid[:16]}-{art}{nr}" + (f"-{k}" if k > 1 else ""), "m": mid, "v": 0, "f": nr, "k": art, "a": "l", "u": f"{name} ({ort})", "t": stueck})
    return aus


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
    titel = {}
    for mid, x in NUR_KI.items():
        if mid in module: continue
        tp = os.path.join(WURZEL, "material", x["kz"] + "-titel.json")
        titel[mid] = json.load(open(tp, encoding="utf-8")) if os.path.exists(tp) else {}
        vls = {k[1:]: v for k, v in titel[mid].items() if re.fullmatch(r"v\d+", k)}
        if glob.glob(os.path.join(WURZEL, "material", x["kz"] + "*-v*.k.txt")):
            module[mid] = {"name": x["name"], "pruefung": x["pruefung"], "alias": sorted(set(x["alias"])), "vorlesungen": dict(sorted(vls.items(), key=lambda kv: int(kv[0]))), "nurKi": True}
    for pfad in sorted(glob.glob(os.path.join(WURZEL, "material", "*.k.txt"))):
        m = re.match(r"([a-z0-9]+?)-v(\d+)\.k\.txt$", os.path.basename(pfad))
        if not m or m.group(1) not in DATEIEN:
            print("  übersprungen:", os.path.basename(pfad)); continue
        mid, art, *kennung = DATEIEN[m.group(1)]
        if mid not in module:
            print("  übersprungen (Fach fehlt):", os.path.basename(pfad)); continue
        nr = int(m.group(2))
        vor = kennung[0] if kennung else ("t" if art == "t" else "v")
        unter = titel.get(mid, {}).get(("ueb" if vor == "u" else "loe") + str(nr), "") if art == "u" else ""
        for f, text in folien(pfad):
            if len(text) >= MIN_ZEICHEN:
                stuecke.append({"i": f"{mid}-{vor}{nr}-f{f}", "m": mid, "v": nr, "f": f, "a": art, "t": text, **({"u": unter} if unter else {})})
    wissen = wissen_stuecke(os.path.join(WURZEL, "wissen"), module)
    if any(w["m"] == "drive" for w in wissen):
        module["drive"] = {"name": "Drive › Studium", "pruefung": "", "alias": ["Drive", "Literatur", "Studium-Ordner"], "vorlesungen": {}, "nurKi": True}
    stuecke += wissen
    daten = {"stand": index["stand"], "module": module, "stuecke": stuecke, "erfahrungen": erfahrungen()}
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    with open(ZIEL, "w", encoding="utf-8") as fh:
        fh.write("// Erzeugt von src/ki_material.py. Nicht von Hand ändern. Enthält Folientexte: nur für die Funktion, nie öffentlich.\nexport default ")
        json.dump(daten, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    arten = {a: sum(1 for s in stuecke if s["a"] == a) for a in "fztpul"}
    print(f"KI-Wissensspeicher: {len(stuecke)} Stücke (Folien {arten['f']}, Zusammenfassungen {arten['z']}, Tutorium {arten['t']}, Übungen {arten['u']}, Drive {arten['l']}, Prüfungen {arten['p']}) · {os.path.getsize(ZIEL) // 1024} KB")


PROJEKT_ZIEL = os.path.join(WURZEL, "netlify", "functions", "ki", "projekt.mjs")
CODE = ["src/app/[0-9][0-9]-*.js", "src/app/stil.css", "src/app/rumpf.html", "src/*.py", "tests/*.js", "tests/*.mjs", "tests/*.sh", "netlify/functions/ki/kern.mjs", "netlify/functions/ki/ki.mjs", "werkzeug/*/*.mjs", "werkzeug/*/*.js", "werkzeug/*/*.gs"]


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
    if os.path.isfile(os.path.join(WURZEL, "Aenderungen.md")):  # ab 6.15: Änderungsprotokoll ausgelagert (Tokens sparen)
        plan += "\n" + open(os.path.join(WURZEL, "Aenderungen.md"), encoding="utf-8").read()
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
