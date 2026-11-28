# Kraftbuch 3.0: Übungskatalog aus dem freien Datensatz von RepDB (repdb.co, github.com/RepDB/exercise-dataset).
# Aufruf: python3 gym/werkzeug/katalog.py <pfad zu RepDB exercises.json>
# Quelle fest auf Stand f12da458a90f353a86c953f204304d5a8bd98275 (raw.githubusercontent.com/RepDB/exercise-dataset/<stand>/exercises.json und images/flat/<id>-start|peak|main.webp).
# Schreibt gym/katalog/katalog.json (kompakt, kommt in die App) und gym/katalog/anleitung.json (Anleitungen und Tipps, lädt die App bei Bedarf).
# Lizenz: Nutzung in Apps und Websites erlaubt, sichtbarer Vermerk „Exercise data by RepDB (repdb.co)“ (in „Mehr“), nicht als Datensatz
# weitergeben, Bilder nur verkleinern, zuschneiden oder umfärben, nie als Eingabe für generative KI. Erzeugte Dateien nicht ins Repository legen
# (zu groß für repo_aendern): bauen.py soll sie beim Bauen erzeugen (Zwischenspeicher gym/.cache, in GitHub Actions mit actions/cache).
import json, sys, pathlib

ZIEL = pathlib.Path(__file__).resolve().parent.parent / "katalog"
# Deutsche Namen für Übungen, die bei RepDB nur englisch heißen (ab 3.5, erzeugt von gym/werkzeug/namen.mjs, Korrekturen von Hand direkt dort)
NAMEN = pathlib.Path(__file__).resolve().parent / "namen_de.json"
# Die 50 Übungen von Kraftbuch 1 und 2 behalten ihre Kennung (gespeicherte Trainings), Bild, Muskeln und Anleitung kommen von RepDB.
ALIAS = {
    "bankdruecken": "bench-press", "schraegbank": "incline-bench-press", "kh-bank": "db-bench-press", "kh-schraeg": "incline-db-press", "butterfly": "pec-deck",
    "crossover": "cable-fly", "brustpresse": "chest-press-machine", "dips": "dips", "liegestuetze": "push-up", "kreuzheben": "deadlift", "lh-rudern": "barbell-row",
    "klimmzuege": "pull-up", "latziehen": "lat-pulldown", "kabelrudern": "seated-cable-row", "kh-rudern": "single-arm-db-row", "tbar": "t-bar-row", "hyperext": "back-extension",
    "facepull": "face-pull", "kniebeugen": "squat", "frontkniebeugen": "front-squat", "beinpresse": "leg-press", "rdl": "romanian-deadlift", "ausfall": "db-lunge",
    "bulgarisch": "bulgarian-split-squat", "beinstrecker": "leg-extension", "beinbeuger": "leg-curl", "hipthrust": "hip-thrust", "waden": "standing-calf-raise",
    "goblet": "db-goblet-squat", "schulterdruecken": "ohp", "kh-schulter": "dumbbell-shoulder-press", "seitheben": "lateral-raise", "seitheben-kabel": "cable-lateral-raise",
    "reverse-fly": "machine-reverse-fly", "arnold": "arnold-press", "lh-curls": "barbell-curl", "kh-curls": "bicep-curl", "hammercurls": "hammer-curl", "kabelcurls": "cable-curl",
    "trizeps-kabel": "tricep-pushdown", "stirndruecken": "skull-crusher", "trizeps-ueberkopf": "overhead-tricep-extension", "enges-bank": "close-grip-bench-press",
    "crunches": "crunches", "beinheben": "hanging-leg-raise", "kabelcrunch": "cable-crunch", "abroller": "ab-wheel-rollout", "kh-rdl": "dumbbell-romanian-deadlift",
    "vorgebeugt-seitheben": "dumbbell-reverse-fly", "kh-waden": "dumbbell-calf-raise",
}
GRUPPE = {"chest": "Brust", "back": "Rücken", "shoulders": "Schultern", "upper_arms": "Arme", "lower_arms": "Arme", "upper_legs": "Beine", "lower_legs": "Beine", "core": "Bauch", "full_body": "Ganzkörper"}
MUSKEL = {"pectoralis_major": "brust", "latissimus_dorsi": "lat", "trapezius": "oben", "rhomboids": "oben", "infraspinatus_teres_minor": "oben", "erector_spinae": "unten",
          "quadratus_lumborum": "unten", "anterior_deltoid": "sv", "lateral_deltoid": "ss", "posterior_deltoid": "sh", "biceps_brachii": "bizeps", "brachialis": "bizeps",
          "brachioradialis": "unterarm", "triceps_brachii": "trizeps", "quadriceps": "quad", "hamstrings": "ham", "gluteus_maximus": "po", "gluteus_medius": "po",
          "abductors": "po", "adductors": "add", "gastrocnemius": "waden", "soleus": "waden", "tibialis_anterior": "waden", "rectus_abdominis": "bauch", "obliques": "bauch",
          "transverse_abdominis": "bauch", "forearm_flexors": "unterarm", "forearm_extensors": "unterarm"}  # hip_flexors zählt nicht (kein eigener Richtwert)
LANGHANTEL = {"barbell", "ez_bar", "trap_bar"}
KOERPER = {None, "pull_up_bar", "dip_station", "rings", "suspension_trainer", "flat_bench", "plyo_box", "climbing_rope", "ab_wheel"}
BAND = {"resistance_band", "loop_band"}
AUSDAUER = {"treadmill", "air_bike", "bicycle", "elliptical", "rower", "ski_erg", "stair_climber", "stationary_bike"}
SONST = {"bosu_ball", "stability_ball", "medicine_ball", "slam_ball", "wall_ball", "plates", "sandbag", "sled", "battle_rope", "jump_rope", "wrist_roller"}


def geraet(e):
    q = e.get("equipment")
    if q in LANGHANTEL: return "lh"
    if q == "smith_machine": return "sm"
    if q == "dumbbell": return "kh"
    if q == "kettlebell": return "kb"
    if q == "cable": return "ka"
    if q in KOERPER: return "kg"
    if q in BAND: return "band"
    if q in AUSDAUER: return "ca"
    if q in SONST: return "so"
    return "ma"  # alle Maschinen


def muskeln(e):
    haupt = []
    for m in e.get("primary_muscles") or []:
        k = MUSKEL.get(m)
        if k and k not in haupt: haupt.append(k)
    hilf = []
    for m in e.get("secondary_muscles") or []:
        k = MUSKEL.get(m)
        if k and k not in haupt and k not in hilf: hilf.append(k)
    return " ".join(haupt), " ".join(hilf)


# Ausgeblendet (bleiben für alte Trainings lesbar, erscheinen aber nicht mehr in Listen). Fabian, 28.11.2026: „nur Dips drinlassen“
AUS = {"weighted-dips"}


def main(quelle):
    daten = json.load(open(quelle, encoding="utf-8"))
    alle = {e["id"]: e for e in daten["exercises"]}
    fehlt = [r for r in ALIAS.values() if r not in alle]
    assert not fehlt, "RepDB kennt diese Übungen nicht: " + ", ".join(fehlt)
    rueck = {r: k for k, r in ALIAS.items()}
    deutsch = json.load(open(NAMEN, encoding="utf-8")) if NAMEN.exists() else {}
    zeilen, anleitung = [], {}
    for e in sorted(alle.values(), key=lambda x: x["id"]):
        uid = rueck.get(e["id"], e["id"])
        gruppe = "Dehnen" if e["category"] == "stretching" else "Ausdauer" if e["category"] == "cardio" else GRUPPE.get(e.get("body_part"), "Ganzkörper")
        haupt, hilf = muskeln(e)
        bilder = e.get("images", {}).get("flat", {})
        zeilen.append([uid, e["id"], (deutsch.get(e["id"]) or e.get("name_de") or e["name_en"]).strip(), gruppe, geraet(e), haupt, hilf, "v" if e.get("mechanic") == "compound" else "i",
                       1 if e.get("is_unilateral") else 0, "sp" if "start" in bilder and "peak" in bilder else "m", e.get("met") or 0, (e.get("name_en") or "").strip(), 1 if e["id"] in AUS else 0])
        anleitung[uid] = [e.get("instructions_de") or [], e.get("tips_de") or [], e.get("instructions_en") or [], e.get("tips_en") or []]
    ZIEL.mkdir(exist_ok=True)
    kopf = {"hinweis": "Erzeugt von gym/werkzeug/katalog.py aus RepDB (free tier, " + str(daten.get("count")) + " Übungen). Exercise data by RepDB (repdb.co).",
            "felder": ["id", "repdb", "name", "gruppe", "geraet", "haupt", "hilf", "art", "einseitig", "bilder", "met", "name_en", "aus"]}
    (ZIEL / "katalog.json").write_text(json.dumps({**kopf, "uebungen": zeilen}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ZIEL / "anleitung.json").write_text(json.dumps(anleitung, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(zeilen), "Übungen,", round((ZIEL / "katalog.json").stat().st_size / 1024), "KB Katalog,", round((ZIEL / "anleitung.json").stat().st_size / 1024), "KB Anleitungen")


if __name__ == "__main__":
    main(sys.argv[1])
