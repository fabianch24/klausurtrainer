# Baut die Lerndaten der App aus den Inhaltsdateien und prüft sie.
# Aufruf: python3 daten.py   -> schreibt ../fragen/index.json und ../fragen/<modul>.json
# Inhalte: inhalt/<kürzel>/modul.py (Stammdaten) und inhalt/<kürzel>/vNN.py (eine Datei pro Vorlesung, von Hand).
# Dazu inhalt/<kürzel>/vNN.json: automatisch erstellte Einheiten (werkzeug/vorlesung/neu.mjs). Gibt es vNN.py, gilt die.
# Aufruf mit --liste: gibt nur die Vorlesungen je Modul als JSON aus (für den Lernpfad-Ablauf), schreibt nichts.
import glob, hashlib, importlib.util, json, os, re, sys

HIER = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HIER, "..", "fragen")
STAND = "2026-12-28"  # Datum unten in der App; bei neuen Inhalten von Hand hochsetzen
REIHENFOLGE = ["sb1", "sb2", "fd1", "fw1", "g1"]  # Ordner unter inhalt/
# Fristen von Folien (ab 5.51): Fach so, wie „Mein Tag“ und das Google-Skript es nennen (FRIST_FAECHER in 87-tag.js)
FRIST_FACH = {"sb1": "BW-A Sb1", "sb2": "BW-A Sb2", "fd1": "FD1 Literaturdidaktik", "fw1": "FW1 Sprachwissenschaft", "g1": "G1 Arithmetik"}
sys.path.insert(0, os.path.join(HIER, "inhalt"))
LAENGE = json.load(open(os.path.join(HIER, "inhalt", "laenge.json"), encoding="utf-8")) if os.path.exists(os.path.join(HIER, "inhalt", "laenge.json")) else {}


# Rechnungen stehen in den automatisch erstellten Einheiten als LaTeX ($6 \\cdot 30$). Die App zeigt keine Formeln an, also lesbare Zeichen daraus machen.
LATEX = {"cdot": "·", "times": "×", "div": "÷", "pm": "±", "neq": "≠", "leq": "≤", "geq": "≥", "approx": "≈", "in": "∈", "subset": "⊂", "to": "→",
         "rightarrow": "→", "Rightarrow": "⇒", "Leftrightarrow": "⇔", "dots": "…", "ldots": "…", "cdots": "…"}
MENGEN = {"N": "ℕ", "Z": "ℤ", "Q": "ℚ", "R": "ℝ"}
HOCH = str.maketrans("0123456789n+-", "⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻")


def _formel(m):
    t = m.group(1)
    t = re.sub(r"\\mathbb\{(\w)\}", lambda x: MENGEN.get(x.group(1), x.group(1)), t)
    t = re.sub(r"\\(?:text|mathrm)\{([^{}]*)\}", r"\1", t)
    t = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", lambda x: "/".join(p if len(p) == 1 or p.isdigit() else "(" + p + ")" for p in x.groups()), t)
    t = re.sub(r"\^\{?([0-9n+-]+)\}?", lambda x: x.group(1).translate(HOCH), t)
    t = re.sub(r"\\([a-zA-Z]+)", lambda x: LATEX.get(x.group(1), x.group(0)), t)
    return re.sub(r"\\([%{}])", r"\1", t).replace("\\,", " ")


def formeln(x):
    if isinstance(x, str):
        return re.sub(r"\$\$?([^$\n]+)\$\$?", _formel, x)
    if isinstance(x, list):
        return [formeln(v) for v in x]
    if isinstance(x, dict):
        return {k: formeln(v) for k, v in x.items()}
    return x


def lade(pfad, name):
    spec = importlib.util.spec_from_file_location(name, pfad)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# In den Quellen steht „F12“ für Folie 12. In der App steht das immer ausgeschrieben (Fabians Regel: keine Abkürzungen).
FOLIE = re.compile(r"\bF(\d+(?:[–-]\d+)?)\b")
TEXTFELDER = ("frage", "antworten", "erklaerung", "vorne", "hinten", "aussage", "schritte", "recap")
# Nur Stoff, nicht die Veranstaltung (ab 5.27, Fabians Wunsch): In automatisch erstellten Einheiten fallen Fragen nach Aufbau, Ablauf oder
# Organisation der Vorlesung weg, und Foliennummern verschwinden aus Fragen und Kartenvorderseiten (ohne die Folie nicht zu beantworten).
# Gleiche Regeln beim Bauen neuer Einheiten in werkzeug/vorlesung/neu.mjs (ueberVorlesung, ohneFolie). OHNE: einzeln entschieden.
_VL = r"(?:vorlesung|sitzung(?!\s+(?:des|der|eines|einer)\b)|veranstaltung|foliensatz|präsentation)"
UEBER_VL = re.compile(r"\b" + _VL + r"\b[^.?!]{0,50}\b(?:aufbau|aufgebaut|gliederung|gliedert|ablauf|abläuft|vorgehen|beginnt|endet|zuerst|zuletzt|handzeichen)\b"
                      r"|\b(?:aufbau|gliederung|ablauf|methodische vorgehen|handzeichen)\b[^.?!]{0,50}\b(?:der|dieser|in der) " + _VL, re.I)
FOLIE_IM_TEXT = re.compile(r"\s*\((?:Folien?|F\.?)\s*\d+(?:\s*[–-]\s*\d+)?\)|\s+(?:laut|auf|siehe)\s+(?:der\s+)?Folie\s*\d+\b", re.I)
FRAGEFELDER = ("frage", "vorne", "text", "antworten", "schritte", "paar")
OHNE = {"sb2-v5-k09", "sb2-v5-a05", "sb1-v6-r01"}  # Karte und Aussage zu den Handzeichen der Vorlesung, Phasen des Planspiels in der Sitzung
# Gemeinsam lernen (ab 5.59): Aufgaben, die jemand gemeldet hat und die die Prüfung an den Folien als falsch bestätigt hat (werkzeug/lernen)
try:
    OHNE |= set(json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "material", "ki-lernen.json"), encoding="utf-8")).get("aus", []))
except (OSError, ValueError):
    pass
# Offizielle Folien (ab 5.60): Drive-Kennungen der PDFs in <Fach>/Vorlesungen, von werkzeug/wissen/drive.mjs im Ablauf „Neue Vorlesungen“
try:
    FOLIEN = json.load(open(os.path.join(os.path.dirname(HIER), "wissen", "folien.json"), encoding="utf-8"))
except (OSError, ValueError):
    FOLIEN = {}
DRIVE_ORDNER = {"sb1": "BW-A Sb1", "sb2": "BW-A Sb2", "fd1": "FD1 Literaturdidaktik", "fw1": "FW1 Sprachwissenschaft", "g1": "G1 Arithmetik"}


def ohne_zweitfassung(liste):
    """„(Fassung …)“ liegt neben der eigentlichen Datei (z. B. aus dem Vorjahr) und erscheint nicht in der App, wenn es die eigentliche gibt."""
    rest = [d for d in liste if "(fassung " not in str(d.get("name", "")).lower()]
    return rest or liste


# Ersatz (5.60.1): Liegt keine „NN. Vorlesung – …“-PDF im Vorlesungsordner, den das Google-Skript sieht, gilt die Datei, aus der die Einheit gebaut wurde
# (vorlesungen/verarbeitet.json, Feld dateien). Grund: Seit 27.11. landen am PC einsortierte Dateien in einem zweiten Studium-Ordner in Drive.
try:
    QUELLE = {d: {"id": i, "name": str(e.get("name", ""))} for i, e in json.load(open(os.path.join(os.path.dirname(HIER), "vorlesungen", "verarbeitet.json"), encoding="utf-8")).get("dateien", {}).items()
              for d in e.get("dateien", []) if str(d).startswith("src/inhalt/")}
except (OSError, ValueError, AttributeError):
    QUELLE = {}


def stoff(d):
    """Element ohne Foliennummern in den Fragefeldern, None, wenn es nach der Veranstaltung statt nach dem Stoff fragt."""
    if d.get("id") in OHNE:
        return None
    rein = lambda v: FOLIE_IM_TEXT.sub("", v).strip() if isinstance(v, str) else [rein(y) for y in v] if isinstance(v, list) else v
    d = {k: (rein(v) if k in FRAGEFELDER else v) for k, v in d.items()}
    return None if UEBER_VL.search(d.get("frage") or d.get("vorne") or d.get("text") or "") else d


def ausschreiben(x):
    if isinstance(x, str): return FOLIE.sub(r"Folie \1", x)
    if isinstance(x, list): return [ausschreiben(y) for y in x]
    return x


# Themen, die es vorab gibt (src/inhalt/fw1/vorab). Eine echte Vorlesung erkennt man am Titel oder Dateinamen.
THEMA = re.compile(r"Semantik|Pragmatik")


def vorlesung_zu(woerter, vorlesungen):
    """Nummern der echten Vorlesungen, in deren Titel oder Dateinamen eines der Wörter steht."""
    muster = "|".join(woerter)
    return [v["nr"] for v in vorlesungen if muster and not v.get("vorab") and re.search(muster, v["titel"] + " " + os.path.basename(v.get("datei", "")), re.I)]


def klausur_anpassen(p, module):
    """Probeklausur an die vorhandenen Vorlesungen anpassen (ab 7.64), damit neue ohne Handarbeit dazukommen."""
    k = dict(p.get("klausur") or {})
    if "abschnitte" not in k:
        return p  # BW-A zieht aus dem ganzen Modul
    vls = {m["id"]: m["vorlesungen"] for m in module}
    abschnitte = [dict(a) for a in k["abschnitte"]]
    vorab = []
    for a in abschnitte:
        dazu = a.pop("dazu", None)
        if dazu and a["modul"] in vls:
            da = {v["nr"] for v in vls[a["modul"]]}
            a["vl"] = sorted({n for n in a["vl"] if n in da} | set(vorlesung_zu([dazu], vls[a["modul"]])))
            vorab = [v["titel"].replace(" (vorab)", "") for v in vls[a["modul"]] if v["nr"] in a["vl"] and v.get("vorab")]
    jede = k.pop("jede_weitere", None)  # Literaturdidaktik: jede weitere Vorlesung bekommt ihren eigenen Abschnitt
    if jede and jede["modul"] in vls:
        belegt = {n for a in abschnitte if a["modul"] == jede["modul"] for n in a["vl"]}
        abschnitte += [{**jede, "vl": [v["nr"]]} for v in vls[jede["modul"]] if v["nr"] not in belegt and not v.get("vorab")]
    aufgaben = sum(a["fragen"] + a["gruppen"] for a in abschnitte)
    hinweise = [h.replace("{aufgaben}", str(aufgaben)) for h in k.get("hinweise", [])]
    if vorab:
        hinweise.insert(1, " und ".join(vorab) + (" ist eine Vorbereitung" if len(vorab) == 1 else " sind eine Vorbereitung") + " ohne Folien: Die Vorlesungen kommen erst im Januar.")
    return {**p, "klausur": {**k, "abschnitte": abschnitte, "hinweise": hinweise}}


def modul(kz):
    ordner = os.path.join(HIER, "inhalt", kz)
    if not os.path.exists(os.path.join(ordner, "modul.py")):
        return None
    m = dict(lade(os.path.join(ordner, "modul.py"), kz + "_modul").META)
    m["stand"] = STAND
    m["fragen"], m["karten"], m["aussagen"], m["reihen"], m["fristen"] = [], [], [], [], []
    vls = {v["nr"]: v for v in m["vorlesungen"]}
    hand = set()
    for pfad in sorted(glob.glob(os.path.join(ordner, "v[0-9][0-9].py"))):
        e = lade(pfad, kz + "_" + os.path.basename(pfad)[:-3]).E
        if e.vl not in vls:
            raise SystemExit(f"{pfad}: Vorlesung {e.vl} fehlt in modul.py")
        hand.add(e.vl)
        if e.recap_text:
            vls[e.vl]["recap"] = ausschreiben(e.recap_text)
        for art in ("fragen", "karten", "aussagen", "reihen"):
            m[art] += [{k: (ausschreiben(v) if k in TEXTFELDER else v) for k, v in d.items()} for d in getattr(e, art)]
    for pfad in sorted(glob.glob(os.path.join(ordner, "v[0-9][0-9].json"))):
        j = json.load(open(pfad, encoding="utf-8"))
        nr = j["meta"]["nr"]
        if nr in hand or os.path.basename(pfad) != f"v{nr:02d}.json":
            continue
        vls[nr] = {**vls.get(nr, {}), **j["meta"], "auto": True}
        if j.get("recap"):
            vls[nr]["recap"] = ausschreiben(j["recap"])
        if j["meta"].get("erstellt", "") > m["stand"]:
            m["stand"] = j["meta"]["erstellt"]
        for art in ("fragen", "karten", "aussagen", "reihen"):
            m[art] += [{k: (ausschreiben(v) if k in TEXTFELDER else v) for k, v in d.items()} for d in filter(None, map(stoff, j.get(art, [])))]
        for t in j.get("fristen", []):
            if not (isinstance(t, dict) and str(t.get("was", "")).strip() and re.fullmatch(r"\d{4}-\d\d-\d\d", str(t.get("datum", ""))) and t.get("folie")):
                raise SystemExit(f"{pfad}: Frist ohne Text, Datum (JJJJ-MM-TT) oder Folie: {t}")
            m["fristen"].append({"id": f'{kz}-v{nr}-{t["datum"]}-f{t["folie"]}', "fach": FRIST_FACH.get(kz, "Sonstiges"), "vl": nr, "folie": str(t["folie"]),
                                 "was": t["was"].strip(), "datum": t["datum"], **({"uhrzeit": t["uhrzeit"]} if t.get("uhrzeit") else {})})
    # Vorbereitung ohne Folien (ab 7.60): src/inhalt/<kz>/vorab/vNN.json, Nummern ab 91, damit sie keiner echten Vorlesung in die Quere kommen.
    # Nicht in --liste, die Automatik kennt sie also nicht. Ersetzen: Ordner bzw. Datei löschen (UEBERGABE.md).
    for pfad in sorted(glob.glob(os.path.join(ordner, "vorab", "v[0-9][0-9].json"))) if "--liste" not in sys.argv else []:
        j = json.load(open(pfad, encoding="utf-8"))
        nr = j["meta"]["nr"]
        # Gibt es die echte Vorlesung zum Thema, entfällt die Vorbereitung samt Zusätzen (ab 7.64). Der Lernstand dazu bleibt gespeichert.
        if vorlesung_zu(THEMA.findall(j["meta"]["titel"]), vls.values()):
            continue
        vls[nr] = {**j["meta"], "recap": j["recap"], "einfach": j.get("einfach", [])}
        for art in ("fragen", "karten", "aussagen"):
            m[art] += [dict(d) for d in j.get(art, [])]
    # Zusätze (ab 7.5): Aufgaben zu Lücken, src/inhalt/<kz>/zusatz/vNN.json. Eigene Dateien, damit sie bleiben, wenn die Automatik eine Vorlesung neu baut.
    for pfad in sorted(glob.glob(os.path.join(ordner, "zusatz", "v[0-9][0-9].json"))):
        nr = int(os.path.basename(pfad)[1:3])
        if nr in vls:
            jz = json.load(open(pfad, encoding="utf-8"))
            # Baut die Automatik die Vorlesung neu (andere Folienzahl), fallen Zusätze mit nicht mehr vorhandenen Folien weg, statt die Prüfung rot zu machen
            passt = lambda d: all(int(z) <= (vls[nr].get("folien") or 10 ** 6) for z in re.findall(r"\d+", str(d.get("folie", ""))))
            for art in ("fragen", "karten", "aussagen", "reihen"):
                m[art] += [{k: (ausschreiben(v) if k in TEXTFELDER else v) for k, v in d.items()} for d in filter(None, map(stoff, filter(passt, jz.get(art, []))))]
    # Erklärungen (ab 7.19): ersetzt Erklärungen, die nur „Folie X“ nannten. Eigene Datei, damit sie den Neubau durch die Automatik überlebt.
    # Eintrag: Kennung -> [Anfang der Frage, Erklärung]. Passt der Anfang nicht mehr (Aufgabe neu erzeugt), bleibt die neue Erklärung stehen.
    pfad = os.path.join(ordner, "erklaerungen.json")
    if os.path.exists(pfad):
        besser = json.load(open(pfad, encoding="utf-8"))
        for d in m["fragen"] + m["aussagen"]:
            e = besser.get(d["id"])
            if e and (d.get("frage") or d.get("text", "")).startswith(e[0]):
                d["erklaerung"] = ausschreiben(e[1])
    # Falsche Antworten (ab 7.46): warum eine gewählte falsche Antwort nicht passt, nur für verwechselbare Fachbegriffe.
    # Eintrag: Kennung -> [Anfang der Frage, {Antworttext: Satz}]. Am Antworttext festgemacht, weil Antworten gemischt angezeigt werden.
    for d in m["fragen"]:  # ab 7.47: die Automatik schreibt die Sätze direkt an die Frage
        w = d.pop("falsch", None)
        if isinstance(w, dict) and w:
            d["_falsch"] = {t: ausschreiben(satz) for t, satz in w.items()}
    pfad = os.path.join(ordner, "falsch.json")
    if os.path.exists(pfad):
        falsch = json.load(open(pfad, encoding="utf-8"))
        for d in m["fragen"]:
            e = falsch.get(d["id"])
            if e and d["frage"].startswith(e[0]):
                d["_falsch"] = {t: ausschreiben(satz) for t, satz in e[1].items()}
    # Begriffspaare für den Begriffe-Sprint (ab 7.32): ergänzt Vorlesungen, die dort kaum oder gar nicht vorkamen.
    # Eintrag: Kennung der Karte -> [Anfang der Vorderseite, Begriff, Bedeutung]. Passt der Anfang nicht mehr (Karte neu erzeugt), entfällt das Paar.
    pfad = os.path.join(ordner, "paare.json")
    if os.path.exists(pfad):
        paare = json.load(open(pfad, encoding="utf-8"))
        for d in m["karten"]:
            e = paare.get(d["id"])
            if e and d["vorne"].startswith(e[0]):
                d["paar"] = [e[1], e[2]]
    # Aussagen ohne verräterische Wörter (ab 7.28): „immer“, „nur“ usw. standen fast nur in falschen Aussagen. Eintrag: Kennung -> [alter Text, neuer Text].
    # Passt der alte Text nicht mehr (Aufgabe neu erzeugt), bleibt die neue Aussage stehen.
    pfad = os.path.join(ordner, "aussagen.json")
    if os.path.exists(pfad):
        fair = json.load(open(pfad, encoding="utf-8"))
        for d in m["aussagen"]:
            e = fair.get(d["id"])
            if e and d["text"] == e[0]:
                d["text"] = ausschreiben(e[1])
    # Folie für Folie (ab 5.56, werkzeug/vorlesung/mitlesen.mjs): gilt für automatische und von Hand geschriebene Einheiten
    for pfad in sorted(glob.glob(os.path.join(ordner, "mitlesen", "v[0-9][0-9].json"))):
        nr = int(os.path.basename(pfad)[1:3])
        if nr in vls:
            jm = json.load(open(pfad, encoding="utf-8"))
            vls[nr]["folienzahl"] = jm.get("folien", 0)  # ab 6.48: Seitenzahl für die Originalfolien
            vls[nr]["mitlesen"] = [{"von": t["von"], "bis": t["bis"], "titel": ausschreiben(t["titel"]), "punkte": [ausschreiben(x) for x in t.get("punkte", [])]} for t in jm.get("teile", [])]
    # Feldermodell-Trainer (ab 6.22, nur FW1): Sätze mit ihren topologischen Feldern, src/inhalt/<kz>/felder.json
    pf = os.path.join(ordner, "felder.json")
    if os.path.exists(pf):
        jf = json.load(open(pf, encoding="utf-8"))
        # „satz“: derselbe Satz mit Kommas für die Anzeige (die Bausteine bleiben ohne)
        m["felder"] = [{**x, **({"satz": ausschreiben(x["satz"])} if x.get("satz") else {}), "teile": [[ausschreiben(t), f] for t, f in x["teile"]], "erkl": ausschreiben(x["erkl"]),
                        **({"ns": {**x["ns"], **({"satz": ausschreiben(x["ns"]["satz"])} if x["ns"].get("satz") else {}), "teile": [[ausschreiben(t), f] for t, f in x["ns"]["teile"]], "erkl": ausschreiben(x["ns"]["erkl"])}} if x.get("ns") else {})} for x in jf["saetze"]]
    # Offene Übungsfragen (ab 6.37): src/inhalt/<kz>/offen.json, nur für „Offene Fragen üben“ (kein Teil des Lernpfads)
    po = os.path.join(ordner, "offen.json")
    if os.path.exists(po):
        m["offen"] = [{**x, "vorne": ausschreiben(x["vorne"]), "hinten": [ausschreiben(t) for t in x["hinten"]]} for x in json.load(open(po, encoding="utf-8"))["fragen"]]
    # Semesterüberblick (ab 5.72, werkzeug/vorlesung/semester.mjs): ein Überblick über das ganze Fach
    pfad = os.path.join(ordner, "semester.json")
    if os.path.exists(pfad):
        js = json.load(open(pfad, encoding="utf-8"))
        a = ausschreiben
        m["semester"] = {"worum": a(js.get("worum", "")), "faden": a(js.get("faden", "")),
                         "themen": [{"titel": a(t["titel"]), "erklaerung": a(t["erklaerung"]), **({"beispiel": a(t["beispiel"])} if t.get("beispiel") else {}),
                                     "begriffe": [{"begriff": a(b["begriff"]), "einfach": a(b["einfach"])} for b in t.get("begriffe", [])], "vorlesungen": t.get("vorlesungen", [])} for t in js.get("themen", [])],
                         "merken": [{"text": a(x["text"]), **({"v": x["v"]} if x.get("v") else {})} for x in js.get("merken", [])]}
    # Einfach erklärt (ab 5.71, werkzeug/vorlesung/einfach.mjs): Erklärung für Einsteiger je Abschnitt des Überblicks
    for pfad in sorted(glob.glob(os.path.join(ordner, "einfach", "v[0-9][0-9].json"))):
        nr = int(os.path.basename(pfad)[1:3])
        if nr in vls:
            je = json.load(open(pfad, encoding="utf-8"))
            vls[nr]["einfach"] = [{"titel": ausschreiben(a["titel"]), "kurz": ausschreiben(a["kurz"]), **({"beispiel": ausschreiben(a["beispiel"])} if a.get("beispiel") else {}),
                                   "begriffe": [{"begriff": ausschreiben(b["begriff"]), "einfach": ausschreiben(b["einfach"])} for b in a.get("begriffe", [])]} for a in je.get("abschnitte", [])]
    # Lektüre zur nächsten Sitzung (ab 6.32): KI-Zusammenfassung der Pflichtliteratur, die am Ende der Folien steht (src/inhalt/<kz>/lektuere/vNN.json)
    for pfad in sorted(glob.glob(os.path.join(ordner, "lektuere", "v[0-9][0-9].json"))):
        nr = int(os.path.basename(pfad)[1:3])
        if nr in vls:
            je = json.load(open(pfad, encoding="utf-8")); a = ausschreiben
            vls[nr]["lektuere"] = [{"titel": a(t["titel"]), "quelle": a(t["quelle"]), "seiten": t.get("seiten", ""), "kern": a(t["kern"]),
                                    "abschnitte": [{"titel": a(x["titel"]), "punkte": [a(q) for q in x["punkte"]]} for x in t["abschnitte"]],
                                    "begriffe": [{"begriff": a(b["begriff"]), "einfach": a(b["einfach"])} for b in t.get("begriffe", [])], "merke": a(t["merke"]),
                                    **({"teil": t["teil"]} if t.get("teil") else {})} for t in je.get("texte", [])]
    for nr, liste in (FOLIEN.get(kz) or {}).items():
        if str(nr).isdigit() and int(nr) in vls:
            vls[int(nr)]["pdf"] = [{"id": str(d["id"]), "name": str(d.get("name", ""))} for d in ohne_zweitfassung(liste) if d.get("id")]
    for v in vls.values():
        q = QUELLE.get(f"src/inhalt/{kz}/v{v['nr']:02d}.json") or QUELLE.get(f"src/inhalt/{kz}/v{v['nr']:02d}.py")
        if q and not v.get("pdf"):
            v["pdf"] = [q]
    for v in vls.values():  # Fach-Ordner in Drive: Gleiche Dateinamen gibt es in zwei Fächern („01. Vorlesung – Einführung.pdf“)
        if v.get("pdf") and kz in DRIVE_ORDNER:
            v["pdf"] = [{**d, "ordner": DRIVE_ORDNER[kz]} for d in v["pdf"]]
    m["vorlesungen"] = sorted(vls.values(), key=lambda v: v["nr"])
    return m


# ---------------------------------------------------------------- Prüfungen
# Jede Prüfung bündelt ihre Module. BW-A ist EINE Klausur über Sb1 und Sb2.
# Angezeigte Texte ohne Abkürzungen: Kürzel wie FD1, BW-A, Sb1 nur zusammen mit dem ausgeschriebenen Namen.
PRUEFUNGEN = [
    {"id": "fd1", "kurz": "Literaturdidaktik", "code": "FD1", "titel": "Lese- und Literaturdidaktik", "art": "Studienleistung",
     "datum": "2027-02-11", "termin": "Do 11.02.2027 · eventuell verlegt auf Fr 12.02.",
     "format": "Klausur · 90 Minuten · Ankreuzen (so in der Altklausur Sommer 2025)",
     "module": ["fd1-lit"],
     # Probeklausur (ab 7.13) nach der Altklausur vom 22.07.2025: Einfachwahl, Mehrfachwahl und richtig/falsch, nach Themen geordnet.
     "klausur": {"minuten": 90, "offen": True,
                 "abschnitte": [{"modul": "fd1-lit", "vl": [n], "fragen": 2, "mehrfach": 1, "gruppen": 1} for n in range(1, 11)],
                 "jede_weitere": {"modul": "fd1-lit", "fragen": 2, "mehrfach": 1, "gruppen": 1},  # Vorlesungen ab Januar
                 "hinweise": [
                     "Aufbau nach der Altklausur Sommer 2025: nach Themen geordnet, Ankreuzen mit einer oder mehreren richtigen Antworten und richtig/falsch.",
                     "Angenommen: {aufgaben} Aufgaben (3 je Vorlesung: eine richtige Antwort, mehrere richtige, richtig oder falsch). Von der Altklausur liegen nur 3 von 8 Seiten vor.",
                     "Ohne Teilpunkte gewertet: Eine Aufgabe zählt nur, wenn alles stimmt."]},
     "details": [
         "Termin und mögliche Verlegung stehen in Vorlesung 3, Folie 2. Die Folien nennen das Aufgabenformat nicht. Die Altklausur vom Sommer 2025 (Fotos, 3 von 8 Seiten, in deinem Drive) zeigt nur Ankreuzaufgaben: eine oder mehrere richtige Antworten und richtig/falsch. Die Probeklausur ist danach aufgebaut, die Fragen sind eigene Übungsfragen.",
         "Zulassung: alle Abgabeaufgaben und Selbsteinschätzungsbögen fristgerecht (Vorlesung 1, Folie 11).",
         "Zur Klausurrelevanz sagen die Folien nichts Einzelnes. Als Orientierung gilt, was in den Überblicken und Karten steht, dazu die Pflichttexte aus der Vorlesung.",
         "In der Altklausur 2025 war von „Spinners 11 Aspekten“ die Rede (ältere Fassung). Die Vorlesung dieses Semesters nennt zehn Aspekte für die Grundschule. Maiwald und Lösener, nach denen dort gefragt wurde, kommen in den Folien bisher nicht vor.",
         "Auch Handlungs- und Produktionsorientierung und Literaturgespräche standen in der Altklausur. Vorlesungen, die erst im Januar kommen, nimmt die Probeklausur von selbst auf, sobald sie da sind.",
         "Von dir als Studienleistung gewählt. Die Modulprüfung folgt später in der Sprachdidaktik (Modulteil FD 1.2, Lesefassung Deutsch L1-Kurzfach 2025, S. 7)."]},
    {"id": "bwa", "kurz": "Bildungswissenschaften", "code": "BW-A", "titel": "Bildungswissenschaften", "art": "Zwei Teile, eine Klausur",
     "datum": "2027-02-16", "termin": "Di 16.02.2027 · Zeitslots 8–18 Uhr · Westend",
     "format": "eKlausur · 90 Minuten · 50 Fragen, 25 je Teil · je eine richtige Antwort",
     "module": ["bwa-sb1", "bwa-sb2"],
     "klausur": {"minuten": 90, "nurEinfach": True,
                 "teile": [{"modul": "bwa-sb1", "anzahl": 25}, {"modul": "bwa-sb2", "anzahl": 25}]},
     "details": [
         "Die beiden Studienbereiche Unterricht, Diagnostik und Beratung (Sb1) sowie Erziehung und Innovation (Sb2) werden zusammen in einer Klausur geprüft (Moodle-FAQ „Worin besteht die Klausur?“ beider Teile).",
         "Die FAQ zu Unterricht, Diagnostik und Beratung nennt 5 Antwortmöglichkeiten pro Frage, die zu Erziehung und Innovation 4. Die Fragen hier folgen dem.",
         "Zulassung: aktive Teilnahme am Online-Tutorium, in beiden Teilen je mindestens 4 von 5 Aufgaben (Moodle-FAQ, fsA_Bildungswissenschaften-L1-2023.pdf S. 6).",
         "Ab wie vielen richtigen Antworten die Klausur bestanden ist, steht in den Unterlagen nicht.",
         "Widerspruch: Die Folie zur Klausur in Unterrichts-Vorlesung 1 (Folie 30) nennt etwa 20 Multiple-Choice-Fragen je Teil, die Moodle-FAQ 25 je Teil. Welche Zahl stimmt, ist offen; die FAQ ist die Quelle der übrigen Angaben hier.",
         "Hinweise der Lehrenden zur Vorbereitung: Pflichtlektüre lesen und regelmäßig zu den Vorlesungen kommen (Erziehung und Innovation, Vorlesung 1, Folie 38). Die selbst durchgearbeiteten Grundlagentexte bereiten „bestmöglich“ auf die Klausur vor (ebenda, Folie 18)."]},
    {"id": "fw1", "kurz": "Sprachwissenschaft", "code": "FW1", "titel": "Sprachwissenschaft", "art": "Modulprüfung, benotet",
     "datum": "2027-02-17", "termin": "Mi 17.02.2027 · 14–16 Uhr · Bockenheim H V + H VI",
     "format": "Schriftliche Klausur · größtenteils Multiple Choice",
     "module": ["fw1-spr"],
     # Probeklausur (ab 7.13) nach der Altklausur vom 21.07.2025: fünf Bereiche mit Punkten, Aufgabenzahl wie dort, Feldermodell als Teil 2.
     "klausur": {"minuten": 90, "bestanden": [35, 70],
                 "abschnitte": [
                     {"modul": "fw1-spr", "titel": "Phonetik und Phonologie", "punkte": 15, "vl": [2, 3, 4], "fragen": 3, "gruppen": 1},
                     {"modul": "fw1-spr", "titel": "Sprache und Schrift", "punkte": 10, "vl": [5], "fragen": 1, "gruppen": 1},
                     {"modul": "fw1-spr", "titel": "Morphologie", "punkte": 15, "vl": [6, 7], "fragen": 3, "gruppen": 1},
                     {"modul": "fw1-spr", "titel": "Syntax", "punkte": 15, "vl": [8, 9], "fragen": 1, "gruppen": 1},
                     # 91 und 92 sind die Vorbereitung ohne Folien; echte Vorlesungen zum Thema kommen beim Bauen dazu und lösen sie ab
                     {"modul": "fw1-spr", "titel": "Semantik und Pragmatik", "punkte": 15, "vl": [91, 92], "dazu": "Semantik|Pragmatik", "fragen": 4, "mehrfach": 3, "gruppen": 1}],
                 "hinweise": [
                     "Aufbau nach der Altklausur Sommer 2025: Phonetik und Phonologie (15 Punkte), Sprache und Schrift (10), Morphologie (15), Syntax (15, mit drei Sätzen im Feldermodell), Semantik und Pragmatik (15). Bestanden ab 35 von 70.",
                     "Angenommen: 90 Minuten. Die Dauer steht nicht auf den Fotos."]},
     "details": [
         "Format und Termin stehen in Vorlesung 1, Folien 13–14. Die Nachholklausur ist laut Vorlesung 7, Folie 3 am Di 23.03.2027, 10–12 Uhr in IG 411 (Vorlesung 1 nannte noch Mi 24.03.).",
         "Die Altklausur vom 21.07.2025 (Fotos, in deinem Drive) zeigt: fünf Bereiche mit zusammen 70 Punkten, bestanden ab 35. Meist „Kreuzen Sie alle zutreffenden an“, dazu wahr/falsch und drei Sätze im Feldermodell. Die Probeklausur ist danach aufgebaut, die Fragen sind eigene Übungsfragen.",
         "Bei Ankreuzaufgaben kann es Teilpunkte geben (Hinweis auf der Altklausur). Die Probeklausur rechnet ohne.",
         "Auf Folien ausdrücklich als Klausuraufgabe gekennzeichnet: Stimmhaftigkeit von Lauten (Vorlesung 3, Folie 51, wiederholt in Vorlesung 4, Folie 8)."]},
    # Arithmetik (ab 5.35): keine Klausur in diesem Semester. datum nur zum Sortieren (ganz hinten), die App zeigt „ohne Klausur“.
    {"id": "g1", "kurz": "Arithmetik", "code": "G1", "titel": "Arithmetik", "art": "Vorlesung und Übung", "ohneKlausur": True,
     "datum": "2027-09-30", "termin": "Keine Klausur in diesem Semester",
     "format": "Übungsblatt jede Woche, dienstags in der Übung vorzeigen",
     "module": ["g1-ari"],
     "details": ["Die Modulklausur Arithmetik schreibst du in diesem Semester nicht. Hier stehen die Vorlesungen zum Nachlesen und Üben.",
         "Laut Vorlesung 1 (Folie 23) umfasst die Modulabschlussklausur Arithmetik und Geometrie, dauert 90 Minuten und ist eine Präsenzklausur. Die Übungen sind „zentrale Vorbereitung auf die Klausur“ (Folie 19), Literatur ist „unbedingt empfehlenswert“ (Folie 18)."]},
]


def folie_ok(f, n):
    """Folienangabe: Zahl oder Bereich wie '12–14'."""
    zahlen = [int(x) for x in re.findall(r"\d+", str(f))]
    return bool(zahlen) and all(1 <= z <= n for z in zahlen)


def pruefen(m, alle_ids):
    fehler, hinweise = [], []
    folien = {v["nr"]: v.get("folien", 999) for v in m["vorlesungen"]}
    fmt = m.get("format", {})
    for art in ("fragen", "karten", "aussagen", "reihen", "offen"):
        for x in m.get(art, []):
            i = x["id"]
            if i in alle_ids:
                fehler.append("doppelte ID " + i)
            alle_ids.add(i)
            if x["vl"] <= 90 and not folie_ok(x["folie"], folien[x["vl"]]):
                fehler.append(f"{i}: Folie {x['folie']} gibt es nicht (Vorlesung {x['vl']} hat {folien[x['vl']]})")
    for f in m["fragen"]:
        neu = LAENGE.get(f["id"])  # ausgeglichene falsche Antworten (6.23, src/inhalt/laenge.json): richtige bleibt gleich und vorn
        if neu and len(neu) == len(f["antworten"]) and len(f["richtig"]) == 1 and neu[0] == f["antworten"][f["richtig"][0]]:
            r = f["richtig"][0]; f["antworten"] = neu[1:r + 1] + neu[:1] + neu[r + 1:]
        w = f.pop("_falsch", None)
        if w:
            warum = {str(k): w[t] for k, t in enumerate(f["antworten"]) if t in w and k not in f["richtig"]}
            if warum: f["warum"] = warum
            if len(warum) < len(w): hinweise.append(f["id"] + ": Satz zu einer falschen Antwort passt nicht mehr (falsch.json)")
        i, a = f["id"], f["antworten"]
        if not (2 <= len(a) <= 6): fehler.append(i + ": Antwortzahl")
        if len(set(a)) != len(a): fehler.append(i + ": doppelte Antwort")
        if not f["richtig"] or len(f["richtig"]) > len(a): fehler.append(i + ": Zahl der richtigen Antworten")
        if len(f["richtig"]) == len(a): hinweise.append(i + ": alle Antworten richtig")
        if f["stufe"] not in (1, 2, 3): fehler.append(i + ": stufe")
        if any(not s.strip() for s in a + [f["frage"], f["erklaerung"]]): fehler.append(i + ": leerer Text")
        zusatz_mc = "-mc" in i  # ab 7.14: Mehrfachwahl wie in der Altklausur, von Hand, 4 bis 6 Antworten
        if not zusatz_mc and fmt.get("optionen") and len(a) not in fmt["optionen"]: hinweise.append(f"{i}: {len(a)} Antworten statt {fmt['optionen']}")
        if not zusatz_mc and fmt.get("einfach") and f["mehrfach"]: hinweise.append(i + ": mehrere richtige Antworten")
        if not f["mehrfach"]:
            L = [len(x) for x in a]
            if len(f["richtig"]) == 1 and L[f["richtig"][0]] == max(L) and sorted(L)[-2] * 1.25 < max(L): hinweise.append(i + ": richtige Antwort ist deutlich die längste")
    for k in m["karten"]:
        if not k["vorne"].strip() or not str(k["hinten"]).strip(): fehler.append(k["id"] + ": leere Karte")
    for r in m["reihen"]:
        if len(r["schritte"]) < 3: fehler.append(r["id"] + ": zu wenige Schritte")
    return fehler, hinweise


if __name__ == "__main__":
    if "--liste" in sys.argv:
        print(json.dumps({kz: {"id": m["id"], "titel": m["titel"], "format": m.get("format", {}),
                               "vorlesungen": [{"nr": v["nr"], "titel": v["titel"], "datei": v.get("datei", ""), "auto": bool(v.get("auto"))} for v in m["vorlesungen"]]}
                          for kz, m in ((kz, modul(kz)) for kz in REIHENFOLGE) if m}, ensure_ascii=False))
        sys.exit(0)
    os.makedirs(OUT, exist_ok=True)
    module = [m for m in (modul(kz) for kz in REIHENFOLGE) if m]
    ids, alle_fehler, summe = set(), [], {"fragen": 0, "karten": 0, "aussagen": 0, "reihen": 0}
    vorhanden = {m["id"] for m in module}
    fristen = sorted((t for m in module for t in m.pop("fristen")), key=lambda t: (t["datum"], t["id"]))
    for m in module:
        fehler, hinweise = pruefen(m, ids)
        alle_fehler += fehler
        m.update(formeln(m))  # erst nach dem Prüfen: laenge.json vergleicht den Text der Quellen
        with open(os.path.join(OUT, m["id"] + ".json"), "w", encoding="utf-8") as fh:
            json.dump(m, fh, ensure_ascii=False, separators=(",", ":"))
        for art in summe: summe[art] += len(m[art])
        pro_vl = {v["nr"]: "/".join(str(sum(x["vl"] == v["nr"] for x in m[a])) for a in ("fragen", "karten", "aussagen", "reihen")) for v in m["vorlesungen"]}
        print(f'{m["id"]}: {len(m["fragen"])} Fragen, {len(m["karten"])} Karten, {len(m["aussagen"])} Aussagen, {len(m["reihen"])} Reihen · pro Vorlesung (F/K/A/R): {pro_vl}')
        if hinweise and "-v" in sys.argv: print("  Hinweise:", "; ".join(hinweise))
        elif hinweise: print(f"  {len(hinweise)} Hinweise (mit -v anzeigen)")
    pruefungen = [klausur_anpassen(dict(p, module=[i for i in p["module"] if i in vorhanden]), module) for p in PRUEFUNGEN]
    # Kennungen für die offene App (20-daten.js): Ändern sich die Lerndaten, lädt sie sie still nach; ändert sich die App, lädt sie neu.
    daten_hash = hashlib.sha256(("".join(open(os.path.join(OUT, m["id"] + ".json"), encoding="utf-8").read() for m in module) + json.dumps(fristen)).encode("utf-8")).hexdigest()[:12]
    app_datei = os.path.join(os.path.dirname(HIER), "index.html")
    app_hash = hashlib.sha256(open(app_datei, "rb").read()).hexdigest()[:12] if os.path.exists(app_datei) else ""
    index = {"stand": max([STAND] + [m["stand"] for m in module]), "app": app_hash, "daten": daten_hash,
             "module": [{"id": m["id"], "datei": "fragen/" + m["id"] + ".json"} for m in module], "pruefungen": pruefungen, "fristen": fristen}
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as fh:
        json.dump(index, fh, ensure_ascii=False, separators=(",", ":"))
    print("Summe:", summe, "· Fehler:", alle_fehler or "keine")
    sys.exit(1 if alle_fehler else 0)
