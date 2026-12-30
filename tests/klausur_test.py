# Probeklausur passt sich an neue Vorlesungen an (ab 7.64). Aufruf: python3 tests/klausur_test.py
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src"))
import daten

fd1, fw1 = next(p for p in daten.PRUEFUNGEN if p["id"] == "fd1"), next(p for p in daten.PRUEFUNGEN if p["id"] == "fw1")
vl = lambda nr, titel, **x: {"nr": nr, "titel": titel, **x}
fehler = 0


def ok(b, text):
    global fehler
    print(("ok    " if b else "FEHLT ") + text)
    fehler += 0 if b else 1


def bauen(p, mid, neue):
    k = daten.klausur_anpassen(p, [{"id": mid, "vorlesungen": neue}])["klausur"]
    return k["abschnitte"], " ".join(k["hinweise"])


alt = [vl(n, f"Thema {n}") for n in range(1, 11)]
a, h = bauen(fd1, "fd1-lit", alt)
ok(len(a) == 10 and "30 Aufgaben" in h, "Literaturdidaktik ohne neue Vorlesungen wie bisher")
a, h = bauen(fd1, "fd1-lit", alt + [vl(11, "Literaturgespräche"), vl(12, "Handlungsorientierung")])
ok([x["vl"] for x in a[10:]] == [[11], [12]] and "36 Aufgaben" in h, "neue Vorlesungen bekommen je 3 Aufgaben")

basis = [vl(n, f"Thema {n}") for n in range(1, 10)]
vorab = [vl(91, "Semantik (vorab)", vorab=True), vl(92, "Pragmatik (vorab)", vorab=True)]
sem = lambda neue: bauen(fw1, "fw1-spr", basis + neue)
a, h = sem(vorab)
ok(a[-1]["vl"] == [91, 92] and "Semantik und Pragmatik sind" in h, "Sprachwissenschaft: vorab 91 und 92")
a, h = sem([vl(10, "Satzsemantik"), vorab[1]])
ok(a[-1]["vl"] == [10, 92] and "Pragmatik ist eine Vorbereitung" in h, "nach Semantik bleibt Pragmatik vorab")
a, h = sem([vl(10, "Bedeutung", datei="FW1/10. Vorlesung – Semantik.pdf"), vl(11, "Pragmatik")])
ok(a[-1]["vl"] == [10, 11] and "ohne Folien" not in h, "erkennt auch den Dateinamen, Hinweis entfällt")
ok(daten.vorlesung_zu(["Semantik"], basis + vorab) == [], "die Vorbereitung zählt nicht als echte Vorlesung")
ok("dazu" in fw1["klausur"]["abschnitte"][-1] and "jede_weitere" in fd1["klausur"], "die Vorlage bleibt unverändert")
sys.exit(1 if fehler else 0)
