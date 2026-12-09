# Kraftbuch 3.0: Übungskatalog aus dem freien Datensatz von RepDB (repdb.co, github.com/RepDB/exercise-dataset).
# Aufruf: python3 gym/werkzeug/katalog.py <pfad zu RepDB exercises.json>
# Quelle fest auf Stand f12da458a90f353a86c953f204304d5a8bd98275 (raw.githubusercontent.com/RepDB/exercise-dataset/<stand>/exercises.json und images/flat/<id>-start|peak|main.webp).
# Schreibt gym/katalog/katalog.json (kompakt, kommt in die App) und gym/katalog/anleitung.json (Anleitungen und Tipps, lädt die App bei Bedarf).
# Lizenz: Nutzung in Apps und Websites erlaubt, sichtbarer Vermerk „Exercise data by RepDB (repdb.co)“ (in „Mehr“), nicht als Datensatz
# weitergeben, Bilder nur verkleinern, zuschneiden oder umfärben, nie als Eingabe für generative KI. Erzeugte Dateien nicht ins Repository legen
# (zu groß für repo_aendern): bauen.py soll sie beim Bauen erzeugen (Zwischenspeicher gym/.cache, in GitHub Actions mit actions/cache).
import json, re, sys, pathlib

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
LANGHANTEL = {"barbell", "trap_bar"}  # SZ-Stange eigenes Gerät „sz“ (ab Kraftbuch 3.17, Fabian: „SZ-Stange hat keine 20 kg“)
KOERPER = {None, "pull_up_bar", "dip_station", "rings", "suspension_trainer", "flat_bench", "plyo_box", "climbing_rope", "ab_wheel"}
BAND = {"resistance_band", "loop_band"}
AUSDAUER = {"treadmill", "air_bike", "bicycle", "elliptical", "rower", "ski_erg", "stair_climber", "stationary_bike"}
SONST = {"bosu_ball", "stability_ball", "medicine_ball", "slam_ball", "wall_ball", "plates", "sandbag", "sled", "battle_rope", "jump_rope", "wrist_roller"}


def geraet(e):
    q = e.get("equipment")
    if q in LANGHANTEL: return "lh"
    if q == "ez_bar": return "sz"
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

# Übersichtlichere Liste (ab Kraftbuch 3.13, Fabians Wunsch 01.12.2026: „mehr Übungen zusammenfassen, wieso gibt es bei den Bizeps-Curls nicht
# direkt alle Varianten, zum Beispiel mit Kurzhanteln“ und „unnötige Übungen, die man im Gym so oder so nicht macht, entfernen oder übersichtlicher“).
# ZUSAMMEN: Übungen, die dieselbe Bewegung sind und sich nur in Gerät, Griff, Fußstellung oder Pause unterscheiden, kommen in eine Gruppe
# (Schlüssel → RepDB-Kennungen, die erste ist die Hauptvariante). GRUPPEN_NAME: Name der Gruppe in der Liste (deutsch, englisch).
ZUSAMMEN = {
    # ab 3.17 (Fabian: „Bicep Curl ist immer noch gespalten“): auch Maschine, SZ eng und Kettlebell einarmig in derselben Gruppe
    "curl": ["barbell-curl", "bicep-curl", "cable-curl", "ez-bar-curl", "seated-dumbbell-curl", "machine-bicep-curl", "close-grip-ez-bar-curl", "double-kettlebell-bicep-curl",
             "kettlebell-curl", "one-arm-kettlebell-bicep-curl", "close-grip-barbell-curl"],
    "overhead-tricep-extension": ["overhead-tricep-extension", "barbell-overhead-extension", "dumbbell-tricep-extension", "seated-dumbbell-tricep-extension", "cable-overhead-tricep-extension"],
    "tricep-pushdown": ["tricep-pushdown", "v-bar-tricep-pushdown"],
    "dip-machine": ["seated-dip-machine", "plate-loaded-seated-dip-machine"],
    "dips": ["dips", "straight-bar-dips", "assisted-dips"],
    "pull-up": ["pull-up", "chin-ups", "neutral-grip-pull-ups", "close-grip-pull-ups", "wide-grip-pull-ups", "negative-pull-ups", "assisted-pull-ups"],
    "lat-pulldown": ["lat-pulldown", "close-grip-lat-pulldown", "reverse-grip-lat-pulldown", "v-bar-lat-pulldown"],
    "seated-cable-row": ["seated-cable-row", "wide-grip-seated-cable-row", "kneeling-cable-row"],
    "bent-over-row": ["barbell-row", "bent-over-db-row", "reverse-grip-bent-over-row", "ez-bar-reverse-grip-row", "pendlay-row", "double-kettlebell-row"],
    "bench-press": ["bench-press", "db-bench-press", "wide-grip-bench-press", "paused-bench-press", "smith-machine-bench-press"],
    "incline-bench-press": ["incline-bench-press", "incline-db-press", "paused-incline-bench-press", "smith-machine-incline-bench-press"],
    "pec-deck": ["pec-deck", "machine-chest-fly"],
    "shoulder-press": ["ohp", "dumbbell-shoulder-press", "seated-db-press", "seated-barbell-overhead-press", "seated-smith-machine-shoulder-press", "paused-ohp", "double-kettlebell-overhead-press", "machine-shoulder-press"],
    "lateral-raise": ["lateral-raise", "cable-lateral-raise", "seated-dumbbell-lateral-raise", "plate-loaded-lateral-raise", "side-lying-lateral-raise"],
    "reverse-fly": ["dumbbell-reverse-fly", "rear-delt-fly", "machine-reverse-fly", "cable-reverse-fly"],
    "front-raise": ["barbell-front-raise", "straight-bar-cable-front-raise", "dumbbell-front-raise", "cable-front-raise"],
    "captains-chair": ["captains-chair-leg-raise", "captains-chair-knee-raise"],
    "leg-press": ["leg-press", "wide-stance-leg-press", "close-stance-leg-press", "high-foot-leg-press", "horizontal-leg-press", "single-leg-press"],
    "calf-raise": ["standing-calf-raise", "dumbbell-calf-raise", "bodyweight-calf-raise", "single-leg-calf-raise", "hack-squat-calf-raise", "smith-machine-calf-raise"],
    "donkey-calf-raise": ["donkey-calf-raise", "plate-loaded-donkey-calf-raise"],
    "squat": ["squat", "pause-squat", "heel-elevated-squat", "smith-machine-squat"],
    "leg-curl": ["leg-curl", "seated-leg-curl", "single-leg-lying-leg-curl"],
    "leg-extension": ["leg-extension", "single-leg-extension"],
    "reverse-lunge": ["reverse-lunge", "bodyweight-reverse-lunge"],
    "hip-thrust": ["hip-thrust", "single-leg-hip-thrust", "plate-loaded-glute-drive", "smith-machine-hip-thrust"],
    "glute-bridge": ["glute-bridge", "single-leg-glute-bridge"],
    "romanian-deadlift": ["romanian-deadlift", "dumbbell-romanian-deadlift", "smith-machine-rdl"],
    "bulgarian-split-squat": ["bulgarian-split-squat", "smith-machine-bulgarian-split"],
}
GRUPPEN_NAME = {"curl": ("Bizepscurl", "Biceps Curl"), "overhead-tricep-extension": ("Überkopf-Trizepsstrecken", "Overhead Triceps Extension"), "tricep-pushdown": ("Trizepsdrücken am Kabel", "Triceps Pushdown"),
                "dip-machine": ("Dip-Maschine", "Dip Machine"), "dips": ("Dips", "Dips"), "pull-up": ("Klimmzug", "Pull-Up"), "lat-pulldown": ("Latziehen", "Lat Pulldown"),
                "seated-cable-row": ("Rudern am Kabel", "Cable Row"), "bent-over-row": ("Vorgebeugtes Rudern", "Bent-Over Row"), "bench-press": ("Bankdrücken", "Bench Press"),
                "incline-bench-press": ("Schrägbankdrücken", "Incline Bench Press"), "pec-deck": ("Butterfly", "Pec Deck"), "shoulder-press": ("Schulterdrücken", "Shoulder Press"),
                "lateral-raise": ("Seitheben", "Lateral Raise"), "reverse-fly": ("Reverse Fly", "Reverse Fly"), "front-raise": ("Frontheben", "Front Raise"),
                "captains-chair": ("Bein- und Knieheben am Stütz", "Captain's Chair Raise"), "leg-press": ("Beinpresse", "Leg Press"), "calf-raise": ("Wadenheben stehend", "Standing Calf Raise"),
                "donkey-calf-raise": ("Esel-Wadenheben", "Donkey Calf Raise"), "squat": ("Kniebeuge", "Squat"), "leg-curl": ("Beinbeuger", "Leg Curl"), "leg-extension": ("Beinstrecker", "Leg Extension"),
                "reverse-lunge": ("Rückwärts-Ausfallschritt", "Reverse Lunge"), "hip-thrust": ("Hip Thrust", "Hip Thrust"), "glute-bridge": ("Glute Bridge", "Glute Bridge"),
                "romanian-deadlift": ("Rumänisches Kreuzheben", "Romanian Deadlift"), "bulgarian-split-squat": ("Bulgarische Kniebeuge", "Bulgarian Split Squat")}
FEST = {rid: k for k, ids in ZUSAMMEN.items() for rid in ids}


# Kompakte Liste (ab Kraftbuch 3.28, Fabian 09.12.2026: „so so viele Übungen … nur die wesentlichen und bekannten Übungen, spezielle Übungen
# ebenfalls in Varianten“, zum Beispiel doppelt Butterfly und Butterfly-Maschine). UMLEITEN hängt Sondergruppen an eine bekannte Übung an
# (Gruppenschlüssel → Zielgruppe), KERN sind die Gruppen und Übungen, die in der Liste stehen. Alles andere bleibt für alte Trainings und die
# Suche erhalten, steht aber nur unter „Weitere Übungen zeigen“. Kennungen ändern sich nicht (gespeicherte Trainings, Pläne, Videos in gym/media).
UMLEITEN = {
    "decline-bench-press": "bench-press", "floor-press": "bench-press", "incline-fly": "fly", "decline-fly": "fly", "bench-dips": "dips",
    "close-grip-push-ups": "push-up", "decline-push-up": "push-up", "diamond-push-ups": "push-up", "incline-push-ups": "push-up", "knee-push-ups": "push-up",
    "wide-grip-push-ups": "push-up", "pike-push-ups": "push-up",
    "straight-arm-pulldown": "lat-pulldown", "seated-row": "seated-cable-row", "reverse-grip-bent-over-row": "bent-over-row", "bench-pull": "chest-supported-row",
    "pause-deadlift": "deadlift", "deficit-deadlift": "deadlift", "hex-bar-deadlift": "deadlift", "sumo-deadlift": "deadlift", "rack-pull": "deadlift",
    "superman": "back-extension", "behind-the-back-shrug": "shrug", "chest-supported-shrug": "shrug", "loaded-shrug": "shrug",
    "arnold-press": "shoulder-press", "loaded-lateral-raise": "lateral-raise",
    "spider-curl": "curl", "concentration-curl": "curl", "incline-curl": "curl", "reverse-curl": "curl",
    "cross-body-hammer-curl": "hammer-curl", "incline-hammer-curl": "hammer-curl", "preacher-hammer-curl": "hammer-curl",
    "overhead-extension": "overhead-tricep-extension", "lying-tricep-extension": "skull-crusher", "triceps-extension": "dip-machine",
    "box-squat": "squat", "bodyweight-squat": "squat", "sumo-squat": "squat", "goblet-squat": "squat",
    "nordic-hamstring-curl": "leg-curl", "stiff-leg-deadlift": "romanian-deadlift", "single-leg-romanian-deadlift": "romanian-deadlift",
    "single-leg-deadlift": "romanian-deadlift", "good-morning": "romanian-deadlift",
    "walking-lunge": "lunge", "reverse-lunge": "lunge", "side-lunge": "lunge", "split-squat": "lunge", "goblet-lunge": "lunge", "step-ups": "lunge",
    "glute-bridge": "hip-thrust", "glute-kickback": "kickback", "standing-hip-abduction": "hip-abduction",
    "seated-calf-raise": "calf-raise", "donkey-calf-raise": "calf-raise",
    "bicycle-crunch": "crunches", "cross-body-crunch": "crunches", "decline-crunch": "crunches", "reverse-crunches": "crunches", "sit-ups": "crunches",
    "v-ups": "crunches", "jackknife-sit-up": "crunches", "seated-crunch": "crunch",
    "hanging-knee-raise": "hanging-leg-raise", "captains-chair": "hanging-leg-raise", "lying-leg-raise": "hanging-leg-raise", "toes-to-bar": "hanging-leg-raise",
    "side-plank": "plank", "plank-knee-tuck": "plank", "side-plank-leg-lift": "plank", "copenhagen-plank": "plank",
    "ab-rollout": "ab-wheel-rollout", "suitcase-carry": "farmers-walk",
}
KERN = [
    "bench-press", "incline-bench-press", "pec-deck", "fly", "chest-press", "dips", "push-up",
    "pull-up", "lat-pulldown", "seated-cable-row", "bent-over-row", "row", "chest-supported-row", "t-bar-row", "deadlift", "back-extension", "shrug",
    "shoulder-press", "lateral-raise", "reverse-fly", "face-pull", "front-raise", "upright-row",
    "curl", "preacher-curl", "hammer-curl", "tricep-pushdown", "overhead-tricep-extension", "skull-crusher", "close-grip-bench-press", "dip-machine",
    "squat", "front-squat", "hack-squat", "leg-press", "leg-extension", "leg-curl", "romanian-deadlift", "lunge", "bulgarian-split-squat", "hip-thrust",
    "kickback", "hip-abduction", "hip-adduction", "calf-raise",
    "crunches", "crunch", "hanging-leg-raise", "plank", "ab-wheel-rollout", "russian-twist", "farmers-walk",
    "running", "walking", "treadmill-running", "incline-treadmill-walk", "cycling", "stationary-bike", "elliptical-trainer", "rowing", "stair-climber",
]
KERN_SET = set(KERN)
OHNE_GRUPPE = set()
GRUPPEN_NAME.update({"push-up": ("Liegestütz", "Push-Up"), "fly": ("Fliegende", "Fly"), "deadlift": ("Kreuzheben", "Deadlift"), "shrug": ("Shrug", "Shrug"),
    "crunches": ("Crunches", "Crunches"), "crunch": ("Crunch am Kabel", "Cable Crunch"), "hanging-leg-raise": ("Beinheben", "Leg Raise"), "plank": ("Plank", "Plank"),
    "lunge": ("Ausfallschritt", "Lunge"), "kickback": ("Gluteus-Kickback", "Glute Kickback"), "hip-abduction": ("Abduktion", "Hip Abduction"),
    "calf-raise": ("Wadenheben", "Calf Raise"), "chest-supported-row": ("Brustgestütztes Rudern", "Chest-Supported Row"), "row": ("Einarmiges Rudern", "Single-Arm Row"),
    "back-extension": ("Rückenstrecker", "Back Extension"), "farmers-walk": ("Farmer's Walk", "Farmer's Walk"), "skull-crusher": ("Skull Crusher", "Skull Crusher"),
    "hammer-curl": ("Hammer-Curl", "Hammer Curl"), "ab-wheel-rollout": ("Bauchroller", "Ab Wheel"), "chest-press": ("Brustpresse", "Chest Press"),
    "shoulder-press": ("Schulterdrücken", "Shoulder Press"), "face-pull": ("Face Pull", "Face Pull"), "upright-row": ("Aufrechtes Rudern", "Upright Row"),
    "close-grip-bench-press": ("Enges Bankdrücken", "Close-Grip Bench Press"), "front-squat": ("Frontkniebeuge", "Front Squat"), "russian-twist": ("Russian Twist", "Russian Twist")})
# Doppelt (Fabian: „Butterfly und Butterfly an der Maschine“): ausgeblendet wie AUS, alte Trainings bleiben lesbar
AUS = AUS | {"machine-chest-fly"}

# SELTEN: Übungen, die man im Studio kaum macht (Yoga, Pilates, Halteübungen, Turnen, Kettlebell-Komplexe, Bänder, Schlingentrainer, Dehnen,
# Sprünge, olympisches Heben). Sie stehen nicht in der Liste, die Suche findet sie aber, und „Seltene Übungen zeigen“ blendet sie ein.
SELTEN_GERAET = {"suspension_trainer", "rings", "bosu_ball", "stability_ball", "sandbag", "sled", "battle_rope", "climbing_rope", "wall_ball", "medicine_ball", "slam_ball", "jump_rope", "resistance_band", "loop_band"}
SELTEN_MUSTER = re.compile(r"(?i)(pose|yoga|pilates|haltung|halten\b|[- ]halt\b|\bhold\b|\biso\b|crow|flag|shoulderstand|tischsitz|downward-dog|warrior|planche|lever)")
NICHT_SELTEN = {"plank", "side-plank", "hollow-body-hold", "band-pull-apart", "banded-pallof-press", "band-shoulder-external-rotation"}
SELTEN = {
    "archer-pull-ups", "commando-pull-up", "behind-the-neck-pull-ups", "muscle-ups", "behind-the-neck-lat-pulldown", "double-db-kickstand-deadlift", "db-kickstand-deadlift",
    "jefferson-curl", "bodyweight-good-morning", "scapular-pull-ups", "floor-kettlebell-pullover", "pause-pull-up", "weighted-pull-up", "flexed-arm-hang",
    "archer-push-ups", "clap-push-ups", "pseudo-planche-push-ups", "spiderman-push-up", "spoto-press", "svend-press", "single-db-svend-press",
    "one-arm-kettlebell-floor-glute-bridge-press", "wall-push-ups", "deficit-push-ups", "double-db-overhead-carry", "double-kettlebell-clean", "double-kettlebell-clean-and-press",
    "double-kettlebell-jerk", "double-kettlebell-push-press", "double-kettlebell-rear-delt-row", "three-legged-dog", "one-arm-kettlebell-bottoms-up-press", "handstand-push-ups",
    "isometric-neck-side", "kettlebell-halo", "kettlebell-sumo-high-pull", "bodyweight-lateral-raise", "bodyweight-overhead-press", "db-overhead-carry", "behind-the-neck-press",
    "bear-crawl", "inchworm", "kettlebell-windmills", "kettlebell-lunge-press", "kettlebell-offset-reverse-lunge-and-press", "dumbbell-windmill", "l-sit", "kettlebell-turkish-get-ups",
    "cocoons", "copenhagen-plank-raises", "bent-knee-copenhagen-raises", "revolved-crescent-lunge", "weighted-wall-crunch", "hanging-l-sit", "hanging-pike", "thoracic-bridge",
    "heel-touches", "scissor-kicks", "high-plank", "cheat-curl", "crab-dips", "drag-curl", "kettlebell-close-grip-floor-press", "reverse-plank-dips", "strict-curl",
    "close-grip-incline-bench", "plate-pinch", "clamshells", "fire-hydrant", "cossack-squat", "crescent-lunge", "db-somersault-squat", "heel-flicks", "heel-to-toe-walk",
    "high-knees", "isometric-split-squat", "jumping-jacks", "kettlebell-rotational-lunge", "kettlebell-tibialis-raise", "mountain-climbers", "overhead-squat", "reverse-nordic-curl",
    "shrimp-squat", "side-lying-hip-abduction", "side-lying-hip-adduction", "single-leg-box-squat", "squat-pulse", "step-up-to-balance", "supported-single-leg-stand",
    "tandem-stance", "burpees", "pistol-squat", "sissy-squat", "zercher-squat", "reverse-plank", "v-sit",
}


def selten(e):
    if e["id"] in NICHT_SELTEN: return False
    return (e["id"] in SELTEN or e["category"] in ("stretching", "olympic", "plyometrics") or e.get("equipment") in SELTEN_GERAET
            or bool(SELTEN_MUSTER.search(e["id"] + " " + (e.get("name_en") or ""))))


# Varianten (ab Kraftbuch 3.8, Fabians Wunsch 28.11.2026: „Scott-Curl und Langhantel-Scott-Curl doppeln sich, lieber in der Übung die
# Variante wählen“): Übungen, die sich nur im Gerät oder in einem Arm unterscheiden, bilden eine Gruppe. Schlüssel ist die RepDB-Kennung
# ohne Geräte-Wörter (barbell-preacher-curl, db-preacher-curl → preacher-curl). In Listen steht nur die Hauptvariante (eigene Übung von
# Kraftbuch 1 und 2 vor der Kennung ohne Gerät vor Langhantel), in der Übung und im Training wählt man die Variante.
GERAET_WOERTER = ["smith-machine", "smith", "ez-bar", "barbell", "dumbbell", "db", "machine", "cable", "kettlebell", "kb", "resistance-band", "band", "lever", "one-arm", "single-arm", "trap-bar", "plate"]
VARIANTE = {"barbell": ("Langhantel", "Barbell"), "ez_bar": ("SZ-Stange", "EZ bar"), "trap_bar": ("Trap-Bar", "Trap bar"), "dumbbell": ("Kurzhantel", "Dumbbell"),
            "kettlebell": ("Kettlebell", "Kettlebell"), "cable": ("Kabel", "Cable"), "smith_machine": ("Multipresse", "Smith machine"), "resistance_band": ("Band", "Band"),
            "loop_band": ("Band", "Band"), "plates": ("Hantelscheibe", "Plate"), None: ("Körpergewicht", "Bodyweight")}
OHNE_GERAET_DE = r"(?i)\b(langhantel|kurzhantel|sz-stangen?|kabelzug|kabel|multipresse|smith-maschine|maschinen?|kettlebell|widerstandsband|einarmige[rsn]?|einarmig)(-|\s+)|\s+(an der maschine|am kabelzug|mit (der )?sz-stange|mit (dem )?widerstandsband|mit kurzhanteln?|mit langhantel)\b"
OHNE_GERAET_EN = r"(?i)\b(barbell|dumbbell|db|ez[- ]bar|cable|smith machine|machine|kettlebell|band|single[- ]arm|one[- ]arm)(-|\s+)|\s+(machine)\b"


# Kurze Namen der Varianten (Knöpfe in der Übung), wo das Gerät allein nicht reicht (ab 3.13)
VT = {
    "pull-up": ("Obergriff", "Overhand"), "chin-ups": ("Untergriff", "Underhand"), "close-grip-pull-ups": ("Eng", "Close grip"), "neutral-grip-pull-ups": ("Neutralgriff", "Neutral grip"),
    "wide-grip-pull-ups": ("Breit", "Wide grip"), "negative-pull-ups": ("Negativ", "Negative"), "assisted-pull-ups": ("Maschine (unterstützt)", "Assisted machine"),
    "standing-calf-raise": ("Maschine stehend", "Standing machine"), "machine-calf-raise": ("Maschine", "Machine"), "hack-squat-calf-raise": ("Hackenschmidt", "Hack squat"),
    "single-leg-calf-raise": ("Einbeinig", "Single-leg"), "bodyweight-calf-raise": ("Körpergewicht", "Bodyweight"),
    "barbell-curl": ("Langhantel", "Barbell"), "bicep-curl": ("Kurzhantel", "Dumbbell"), "machine-bicep-curl": ("Maschine", "Machine"),
    "close-grip-ez-bar-curl": ("SZ-Stange eng", "EZ bar, close grip"), "one-arm-kettlebell-bicep-curl": ("Kettlebell einarmig", "Kettlebell, single-arm"), "cable-curl": ("Kabel", "Cable"), "ez-bar-curl": ("SZ-Stange", "EZ bar"), "close-grip-barbell-curl": ("Langhantel eng", "Barbell, close grip"),
    "double-kettlebell-bicep-curl": ("Zwei Kettlebells", "Two kettlebells"), "kettlebell-curl": ("Kettlebell", "Kettlebell"), "seated-dumbbell-curl": ("Kurzhantel sitzend", "Dumbbell, seated"),
    "overhead-tricep-extension": ("Kurzhantel beidarmig", "Dumbbell, two hands"), "dumbbell-tricep-extension": ("Kurzhantel liegend", "Dumbbell, lying"),
    "seated-dumbbell-tricep-extension": ("Kurzhantel sitzend", "Dumbbell, seated"), "single-arm-dumbbell-overhead-tricep-extension": ("Kurzhantel einarmig", "Dumbbell, single-arm"),
    "barbell-row": ("Langhantel", "Barbell"), "bent-over-ez-bar-row": ("SZ-Stange", "EZ bar"), "ez-bar-reverse-grip-row": ("SZ-Stange Untergriff", "EZ bar, underhand"),
    "pendlay-row": ("Pendlay (vom Boden)", "Pendlay"), "reverse-grip-bent-over-row": ("Langhantel Untergriff", "Barbell, underhand"),
    "bench-press": ("Langhantel", "Barbell"), "paused-bench-press": ("Mit Pause", "Paused"), "wide-grip-bench-press": ("Breiter Griff", "Wide grip"),
    "lateral-raise": ("Kurzhantel", "Dumbbell"), "seated-dumbbell-lateral-raise": ("Kurzhantel sitzend", "Dumbbell, seated"), "side-lying-lateral-raise": ("Seitlich liegend", "Side-lying"),
    "dumbbell-reverse-fly": ("Kurzhantel", "Dumbbell"), "rear-delt-fly": ("Kurzhantel, Brust auf der Bank", "Dumbbell, chest supported"),
    "captains-chair-leg-raise": ("Gestreckte Beine", "Straight legs"), "captains-chair-knee-raise": ("Knie anziehen", "Knees"),
    "lat-pulldown": ("Breiter Griff", "Wide grip"), "close-grip-lat-pulldown": ("Enger Griff", "Close grip"), "reverse-grip-lat-pulldown": ("Untergriff", "Underhand"),
    "v-bar-lat-pulldown": ("V-Griff", "V-bar"), "one-arm-lat-pulldown": ("Einarmig", "Single-arm"),
    "leg-press": ("Normal", "Standard"), "close-stance-leg-press": ("Enger Stand", "Close stance"), "high-foot-leg-press": ("Füße hoch", "High foot"),
    "horizontal-leg-press": ("Horizontal", "Horizontal"), "single-leg-press": ("Einbeinig", "Single-leg"), "wide-stance-leg-press": ("Weiter Stand", "Wide stance"),
    "squat": ("Langhantel", "Barbell"), "heel-elevated-squat": ("Fersen erhöht", "Heels elevated"), "pause-squat": ("Mit Pause", "Paused"),
    "ohp": ("Langhantel stehend", "Barbell, standing"), "dumbbell-shoulder-press": ("Kurzhantel", "Dumbbell"), "paused-ohp": ("Langhantel mit Pause", "Barbell, paused"),
    "seated-barbell-overhead-press": ("Langhantel sitzend", "Barbell, seated"), "seated-db-press": ("Kurzhantel sitzend", "Dumbbell, seated"),
    "seated-smith-machine-shoulder-press": ("Multipresse sitzend", "Smith machine, seated"), "smith-machine-shoulder-press": ("Multipresse", "Smith machine"),
    "incline-bench-press": ("Langhantel", "Barbell"), "paused-incline-bench-press": ("Mit Pause", "Paused"),
    "seated-cable-row": ("Enger Griff", "Close grip"), "kneeling-cable-row": ("Kniend", "Kneeling"), "wide-grip-seated-cable-row": ("Breiter Griff", "Wide grip"),
    "leg-curl": ("Liegend", "Lying"), "seated-leg-curl": ("Sitzend", "Seated"), "single-leg-lying-leg-curl": ("Liegend einbeinig", "Lying, single-leg"),
    "single-leg-romanian-deadlift": ("Kurzhantel", "Dumbbell"), "one-arm-single-leg-dumbbell-romanian-deadlift": ("Kurzhantel einarmig", "Dumbbell, single-arm"),
    "seated-dip-machine": ("Maschine", "Machine"), "plate-loaded-seated-dip-machine": ("Scheibenmaschine", "Plate-loaded"),
    "tricep-pushdown": ("Stange", "Bar"), "v-bar-tricep-pushdown": ("V-Griff", "V-bar"), "single-arm-tricep-pushdown": ("Einarmig", "Single-arm"),
}

VT.update({"seated-calf-raise": ("Sitzend", "Seated"), "donkey-calf-raise": ("Esel", "Donkey"), "plate-loaded-donkey-calf-raise": ("Esel an der Maschine", "Donkey machine"),
    "arnold-press": ("Arnold Press", "Arnold press"), "goblet-squat": ("Goblet Kettlebell", "Goblet, kettlebell"), "db-goblet-squat": ("Goblet Kurzhantel", "Goblet, dumbbell"),
    "pec-deck": ("Maschine", "Machine"), "glute-bridge": ("Glute Bridge", "Glute bridge"), "single-leg-glute-bridge": ("Glute Bridge einbeinig", "Glute bridge, single-leg"),
    "barbell-glute-bridge": ("Glute Bridge Langhantel", "Glute bridge, barbell")})

VT.update({  # ab 3.28: kurze Knöpfe in den zusammengelegten Gruppen
    "bench-press": ("Langhantel", "Barbell"), "db-bench-press": ("Kurzhantel", "Dumbbell"), "smith-machine-bench-press": ("Multipresse", "Smith machine"), "ez-bar-bench-press": ("SZ-Stange", "EZ bar"),
    "single-arm-dumbbell-bench-press": ("Kurzhantel einarmig", "Dumbbell, single-arm"), "decline-bench-press": ("Negativ Kurzhantel", "Decline, dumbbell"),
    "decline-bench-press-barbell": ("Negativ Langhantel", "Decline, barbell"), "decline-bench-press-ez-bar": ("Negativ SZ-Stange", "Decline, EZ bar"),
    "smith-machine-decline-bench-press": ("Negativ Multipresse", "Decline, Smith machine"), "floor-press": ("Am Boden Langhantel", "Floor, barbell"),
    "dumbbell-floor-press": ("Am Boden Kurzhantel", "Floor, dumbbell"), "floor-ez-bar-press": ("Am Boden SZ-Stange", "Floor, EZ bar"),
    "reverse-curl": ("Obergriff Langhantel", "Reverse, barbell"), "db-reverse-curl": ("Obergriff Kurzhantel", "Reverse, dumbbell"), "ez-bar-reverse-curl": ("Obergriff SZ-Stange", "Reverse, EZ bar"),
    "spider-curl": ("Spider Kurzhantel", "Spider, dumbbell"), "ez-bar-spider-curl": ("Spider SZ-Stange", "Spider, EZ bar"), "incline-db-curl": ("Schrägbank", "Incline"),
    "concentration-curl": ("Konzentration", "Concentration"),
    "lunge": ("Körpergewicht", "Bodyweight"), "db-lunge": ("Kurzhantel", "Dumbbell"), "barbell-lunge": ("Langhantel", "Barbell"), "reverse-lunge": ("Rückwärts Kurzhantel", "Reverse, dumbbell"),
    "barbell-reverse-lunge": ("Rückwärts Langhantel", "Reverse, barbell"), "bodyweight-reverse-lunge": ("Rückwärts", "Reverse"), "smith-machine-reverse-lunge": ("Rückwärts Multipresse", "Reverse, Smith machine"),
    "walking-lunge": ("Gehend", "Walking"), "side-lunge": ("Seitlich", "Side"), "split-squat": ("Split Squat", "Split squat"), "dumbbell-split-squat": ("Split Squat Kurzhantel", "Split squat, dumbbell"),
    "smith-machine-split-squat": ("Split Squat Multipresse", "Split squat, Smith machine"), "step-ups": ("Step-Ups", "Step-ups"),
    "squat": ("Langhantel", "Barbell"), "db-squat": ("Kurzhantel", "Dumbbell"), "smith-machine-squat": ("Multipresse", "Smith machine"), "barbell-box-squat": ("Box Langhantel", "Box, barbell"),
    "box-squat": ("Box", "Box"), "bodyweight-squat": ("Körpergewicht", "Bodyweight"), "sumo-squat": ("Sumo Langhantel", "Sumo, barbell"), "db-sumo-squat": ("Sumo Kurzhantel", "Sumo, dumbbell"),
    "db-goblet-squat": ("Goblet", "Goblet"),
    "deadlift": ("Langhantel", "Barbell"), "deficit-deadlift": ("Defizit", "Deficit"), "pause-deadlift": ("Mit Pause", "Paused"), "rack-pull": ("Rack Pull", "Rack pull"),
    "sumo-deadlift": ("Sumo", "Sumo"), "hex-bar-deadlift": ("Trap-Bar", "Trap bar"), "dumbbell-deadlift": ("Kurzhantel", "Dumbbell"),
    "romanian-deadlift": ("Langhantel", "Barbell"), "dumbbell-romanian-deadlift": ("Kurzhantel", "Dumbbell"), "smith-machine-rdl": ("Multipresse", "Smith machine"),
    "ez-bar-romanian-deadlift": ("SZ-Stange", "EZ bar"), "stiff-leg-deadlift": ("Gestreckte Beine", "Stiff-leg"), "good-morning": ("Good Morning", "Good morning"),
    "smith-machine-good-morning": ("Good Morning Multipresse", "Good morning, Smith machine"), "single-leg-romanian-deadlift": ("Einbeinig", "Single-leg"),
    "one-arm-single-leg-dumbbell-romanian-deadlift": ("Einbeinig einarmig", "Single-leg, single-arm"),
    "plank": ("Unterarmstütz", "Plank"), "side-plank": ("Seitstütz", "Side plank"), "side-plank-leg-lift": ("Seitstütz mit Beinheben", "Side plank, leg lift"),
    "single-arm-plank": ("Einarmig", "Single-arm"), "plank-knee-tuck": ("Mit Knieanziehen", "Knee tuck"), "copenhagen-plank": ("Copenhagen", "Copenhagen"),
    "hanging-leg-raise": ("Hängend, Beine gestreckt", "Hanging, straight legs"), "hanging-knee-raise": ("Hängend, Knie", "Hanging, knees"),
    "captains-chair-leg-raise": ("Am Stütz, Beine gestreckt", "Captain's chair, straight legs"), "captains-chair-knee-raise": ("Am Stütz, Knie", "Captain's chair, knees"),
    "lying-leg-raise": ("Liegend", "Lying"), "toes-to-bar": ("Toes to Bar", "Toes to bar"),
    "push-up": ("Normal", "Standard"), "close-grip-push-ups": ("Eng", "Close grip"), "decline-push-up": ("Füße erhöht", "Feet elevated"), "diamond-push-ups": ("Diamant", "Diamond"),
    "incline-push-ups": ("Hände erhöht", "Hands elevated"), "knee-push-ups": ("Auf den Knien", "Knees"), "pike-push-ups": ("Pike", "Pike"), "wide-grip-push-ups": ("Breit", "Wide grip"),
    "crunches": ("Crunch", "Crunch"), "machine-seated-crunch": ("Maschine", "Machine"), "cable-crunch": ("Kabel", "Cable"),
    "cable-fly": ("Kabel", "Cable"), "db-fly": ("Kurzhantel flach", "Dumbbell, flat"), "incline-dumbbell-fly": ("Kurzhantel schräg", "Dumbbell, incline"), "decline-db-fly": ("Kurzhantel negativ", "Dumbbell, decline"),
    "straight-arm-pulldown": ("Gestreckte Arme", "Straight-arm"),
    "shrug": ("Langhantel", "Barbell"), "behind-the-back-barbell-shrug": ("Langhantel hinter dem Rücken", "Barbell, behind the back"), "db-shrug": ("Kurzhantel", "Dumbbell"),
    "chest-supported-dumbbell-shrug": ("Kurzhantel, Brust auf der Bank", "Dumbbell, chest supported"),
    "chest-supported-machine-row": ("Maschine", "Machine"), "chest-supported-db-row": ("Kurzhantel", "Dumbbell"), "single-arm-chest-supported-dumbbell-row": ("Kurzhantel einarmig", "Dumbbell, single-arm"),
    "bench-pull": ("Langhantel auf der Bank", "Barbell, bench"), "dumbbell-bench-pull": ("Kurzhantel auf der Bank", "Dumbbell, bench"),
    "hammer-curl": ("Kurzhantel", "Dumbbell"), "cross-body-hammer-curl": ("Vor dem Körper", "Cross-body"), "incline-hammer-curl": ("Schrägbank", "Incline"), "preacher-hammer-curl": ("Preacher", "Preacher"),
    "machine-triceps-extension": ("Trizepsmaschine", "Triceps machine"), "seated-dip-machine": ("Maschine", "Machine"),
    "smith-machine-bent-over-row": ("Multipresse", "Smith machine"), "smith-machine-reverse-grip-bent-over-row": ("Multipresse Untergriff", "Smith machine, underhand"),
    "machine-reverse-fly": ("Maschine", "Machine"),
})
ZUSAMMEN.update({"chest-supported-row": ["chest-supported-machine-row", "chest-supported-db-row"], "plank": ["plank", "side-plank"], "push-up": ["push-up"]})


def gruppenschluessel(rid):
    if rid in FEST: return UMLEITEN.get(FEST[rid], FEST[rid])
    t, weiter = rid, True
    while weiter:
        weiter = False
        for w in GERAET_WOERTER:
            if t.startswith(w + "-"): t, weiter = t[len(w) + 1:], True
            if t.endswith("-" + w): t, weiter = t[:-len(w) - 1], True
            if "-" + w + "-" in t: t, weiter = t.replace("-" + w + "-", "-"), True
    return UMLEITEN.get(t, t)


def ohne_geraet(name, muster):
    rest = re.sub(r"\s{2,}", " ", re.sub(muster, " ", name)).strip(" -")
    return rest[:1].upper() + rest[1:] if len(rest) >= 4 else name


def varianten(alle, rueck, deutsch):
    gruppen = {}
    for e in alle.values():
        if e["category"] in ("stretching", "cardio") or e["id"] in AUS: continue
        gruppen.setdefault(gruppenschluessel(e["id"]), []).append(e)
    aus = {}
    for k, liste in gruppen.items():
        # ab 3.28: in den Gruppen der kompakten Liste keine Kettlebell-Varianten (im Studio selten, machten die Auswahl lang)
        if k in KERN_SET and any(e.get("equipment") != "kettlebell" for e in liste):
            for e in liste:
                if e.get("equipment") == "kettlebell": OHNE_GRUPPE.add(e["id"])
            liste[:] = [e for e in liste if e.get("equipment") != "kettlebell"]
        if len(liste) < 2: continue
        fest = ZUSAMMEN.get(k)
        rang = lambda e: (fest.index(e["id"]) if fest and e["id"] in fest else 99, e["id"] not in rueck, e["id"] != k, e.get("equipment") != "barbell", e.get("is_unilateral") or False, e["id"])
        liste.sort(key=rang)
        eq = lambda e: e.get("equipment") if e.get("equipment") in VARIANTE else ("machine" if str(e.get("equipment") or "").endswith("_machine") else e.get("equipment"))
        # ab 3.26 (Fabian: „beim Beinstrecker steht Leg Extensions als Auswahl, englisch und nur der Name“): unbekanntes Gerät → deutscher Übungsname
        voll = lambda e: ((deutsch.get(e["id"]) or e.get("name_de") or e["name_en"]).strip(), (e.get("name_en") or "").strip())
        bekannt = lambda e: eq(e) in VARIANTE or eq(e) == "machine"
        etiketten = [VARIANTE.get(eq(e), ("Maschine", "Machine")) if bekannt(e) else voll(e) for e in liste]
        beide = len({bool(e.get("is_unilateral")) for e in liste}) > 1
        seite = lambda e: (" einbeinig", ", single-leg") if any(w in e["id"] for w in ("leg", "split", "lunge", "pistol", "calf", "step")) else (" einarmig", ", single-arm")
        etiketten = [(de + seite(e)[0], en + seite(e)[1]) if beide and e.get("is_unilateral") and bekannt(e) else (de, en) for e, (de, en) in zip(liste, etiketten)]
        etiketten = [VT.get(e["id"], et) for e, et in zip(liste, etiketten)]
        for i, (e, (de, en)) in enumerate(zip(liste, etiketten)):
            if [x[0] for x in etiketten].count(de) > 1:  # gleiches Gerät zweimal: dann der volle Name
                de, en = (deutsch.get(e["id"]) or e.get("name_de") or e["name_en"]).strip(), (e.get("name_en") or "").strip()
            haupt = liste[0]
            name = GRUPPEN_NAME.get(k)
            aus[e["id"]] = {"v": k, "vt": de, "vte": en, "vh": 1 if i == 0 else 0,
                            "vn": name[0] if name and i == 0 else ohne_geraet((deutsch.get(haupt["id"]) or haupt.get("name_de") or haupt["name_en"]).strip(), OHNE_GERAET_DE) if i == 0 else "",
                            "vne": name[1] if name and i == 0 else ohne_geraet((haupt.get("name_en") or "").strip(), OHNE_GERAET_EN) if i == 0 else ""}
    return aus


def main(quelle):
    daten = json.load(open(quelle, encoding="utf-8"))
    alle = {e["id"]: e for e in daten["exercises"]}
    fehlt = [r for r in ALIAS.values() if r not in alle]
    assert not fehlt, "RepDB kennt diese Übungen nicht: " + ", ".join(fehlt)
    rueck = {r: k for k, r in ALIAS.items()}
    deutsch = json.load(open(NAMEN, encoding="utf-8")) if NAMEN.exists() else {}
    zeilen, anleitung, var = [], {}, varianten(alle, rueck, deutsch)
    for e in sorted(alle.values(), key=lambda x: x["id"]):
        uid = rueck.get(e["id"], e["id"])
        gruppe = "Dehnen" if e["category"] == "stretching" else "Ausdauer" if e["category"] == "cardio" else GRUPPE.get(e.get("body_part"), "Ganzkörper")
        haupt, hilf = muskeln(e)
        bilder = e.get("images", {}).get("flat", {})
        zeilen.append([uid, e["id"], (deutsch.get(e["id"]) or e.get("name_de") or e["name_en"]).strip(), gruppe, geraet(e), haupt, hilf, "v" if e.get("mechanic") == "compound" else "i",
                       1 if e.get("is_unilateral") else 0, "sp" if "start" in bilder and "peak" in bilder else "m", e.get("met") or 0, (e.get("name_en") or "").strip(), 1 if e["id"] in AUS else 0,
                       *[var.get(e["id"], {}).get(f, "" if f != "vh" else 0) for f in ("v", "vt", "vte", "vh", "vn", "vne")],
                       0 if (var.get(e["id"], {}).get("v") or gruppenschluessel(e["id"])) in KERN_SET and e["category"] != "stretching" and e["id"] not in OHNE_GRUPPE else 1])
        anleitung[uid] = [e.get("instructions_de") or [], e.get("tips_de") or [], e.get("instructions_en") or [], e.get("tips_en") or []]
    ZIEL.mkdir(exist_ok=True)
    kopf = {"hinweis": "Erzeugt von gym/werkzeug/katalog.py aus RepDB (free tier, " + str(daten.get("count")) + " Übungen). Exercise data by RepDB (repdb.co).",
            "felder": ["id", "repdb", "name", "gruppe", "geraet", "haupt", "hilf", "art", "einseitig", "bilder", "met", "name_en", "aus", "v", "vt", "vte", "vh", "vn", "vne", "selten"]}
    (ZIEL / "katalog.json").write_text(json.dumps({**kopf, "uebungen": zeilen}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ZIEL / "anleitung.json").write_text(json.dumps(anleitung, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(zeilen), "Übungen,", round((ZIEL / "katalog.json").stat().st_size / 1024), "KB Katalog,", round((ZIEL / "anleitung.json").stat().st_size / 1024), "KB Anleitungen")


if __name__ == "__main__":
    main(sys.argv[1])
