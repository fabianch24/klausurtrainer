# Quiz-App – Bauplan („Fabians Klausurtrainer“)

**Stand:** 18.11.2026 · Version 5.24 (kommt über GitHub Actions online: jeder Stand auf `main` wird gebaut, geprüft und nur bei Grün veröffentlicht, Geheimnis `NETLIFY_AUTH_TOKEN` ist angelegt) · Quellen im privaten GitHub-Repository `fabianch24/klausurtrainer` · Studium-Abruf: Moodle über Google Apps Script, OLAT über den Studium-Helfer in Chrome · Neue Vorlesungen werden automatisch zu Einheiten im Lernpfad (Workflow „Neue Vorlesungen“) · Claude-Anschluss: MCP-Server `/mcp` der KI-Zentrale · Dieser Bauplan ist zugleich die Anleitung für die nächste Sitzung (auch mit einem anderen Modell).

## In drei Sätzen
- Die App ist eine einzelne HTML-Datei plus Lerndaten (`fragen/*.json`). Beides wird aus Quellen gebaut, nie von Hand geändert.
- **Inhalte** stehen als kleine Python-Dateien in `src/inhalt/<modul>/vNN.py`, eine pro Vorlesung. Wer Fragen ergänzt, fasst nur diese Dateien an.
- Die eigentliche App ist die **Website** auf Netlify (Anmeldung mit Google, Stand auf allen Geräten). Die Claude-App (privat für Fabian) ist eine Kopie, die bei jeder Version mit den aktuellen Lerndaten nachgezogen wird. Seit 5.18 startet die Website auch ohne Netz (Offline-Hilfe `sw.js`) und holt neue Inhalte, während sie offen ist.
- Seit 5.7 hat die Website einen **KI-Chat** (Reiter „KI“): Er spricht mit der **KI-Zentrale**, einer Netlify-Funktion mit kostenlosen Modellen (Gemini, Groq). Für Fabian gibt es dort auch die **Werkstatt** (Fragen und Aufträge zur Website). Siehe „KI-Zentrale und KI-Chat“.

## Wo alles liegt
- **Claude-App:** [Fabians Klausurtrainer](https://claude.ai/artifact/GfjSFjJJCjSYd4yrgX5J4y) (privat). Speichert im Claude-Konto (Fähigkeiten `db` und `user`).
- **Website:** https://prufungstrainer.netlify.app (Netlify-Projekt `prufungstrainer`, ohne Git, Upload per ZIP).
- **Firebase** (Anmeldung und Speicher der Website): Projekt `prufungstrainer`, kostenloser Spark-Tarif, ohne Zahlungsmittel.
  - Authentication: Anbieter Google, freigegebene Domain `prufungstrainer.netlify.app`, Zustimmungsbildschirm „In Produktion“.
  - Firestore `(default)` in `europe-west3`, Produktionsmodus. Regeln: `src/firestore.rules` (privater Stand nur fürs eigene Konto, öffentliche Profile `profile/<uid>` für alle Angemeldeten lesbar, Freundschaften nur für die beiden Beteiligten). Neue Regeln veröffentlicht immer Fabian (Konsole › Firestore Database › Regeln).
  - Das SDK (12.19.0) liegt auf der eigenen Seite unter `firebase/12.19.0/` (Quelle `src/firebase/`, `website.py` biegt die Importe um). Version in `website.py` und `30-speicher.js` gleich halten.
  - Web-Konfiguration: `src/cloud.json` (öffentlich, nicht geheim).
  - **Nie** auf „Upgrade“, „Blaze“ oder das Google-Cloud-Testguthaben klicken. Kostet ein Schritt Geld: erst Fabian fragen.
- **Quellen auf dem PC:** `Studium/Claude/Quiz-App/` (wird von Google Drive mitgesichert).

```
Quiz-App/
  Bauplan.md            dieser Plan
  index.html            gebaute App (Claude-Format, ohne HTML-Rahmen)
  fragen/*.json         gebaute Lerndaten
  website/, website.zip gebaute Website (nur das wird auf Netlify hochgeladen)
  material/*.k.txt      Folientexte aller Vorlesungen, pro Folie „## F<n>“ (Arbeitsgrundlage für Fragen)
  selbsttests/          die 7 Moodle-Selbsttests von Sb1 mit Lösungen
  src/
    bauen.py            baut index.html aus app/ (python3 bauen.py alles = App + Daten + Website)
    daten.py            baut und prüft fragen/*.json aus inhalt/; enthält die Prüfungsliste
    website.py          baut website/ und website.zip
    paket.py            packt die Quellen in eine ZIP und wieder aus (für den Weg PC ↔ Claude)
    app/                stil.css, rumpf.html, 10-kern.js … 90-start.js (App in Teilen)
    inhalt/hilfe.py     Bausteine für Inhalte
    inhalt/<kz>/        modul.py (Stammdaten) + v01.py … (Inhalte); kz = sb1, sb2, fd1, fw1
    fonts/, icons/      alte Schriften (seit 5.24 ungenutzt, Systemschrift) und App-Symbole
    cloud.json, firestore.rules
  tests/                start.sh, test5.js (Funktionstest), layout_qa.js + layout.js (Layout-Prüfung), live_check5.js (echte Seite), schau*.js (Bildertour),
                        ki_kern_test.mjs (KI-Zentrale mit nachgestellten Anbietern), ki_layout.js (Layout des KI-Chats)
  netlify/functions/ki/ KI-Zentrale: ki.mjs (Hülle), kern.mjs (Logik), material.mjs + projekt.mjs (erzeugt, NIE öffentlich)
  funktionen/           gepackte Funktion ki.zip + manifest.json (erzeugt von src/funktion.mjs, NIE öffentlich)
  src/ki_material.py    erzeugt material.mjs (Folien, Zusammenfassungen, Prüfungsangaben) und projekt.mjs (Bauplan, Dateiköpfe)
  src/funktion.mjs      packt die Funktion (Werkzeug @netlify/zip-it-and-ship-it in /home/claude/werkzeug, sonst KI_WERKZEUG)
  src/netlify_entwurf.js Browser-Skript für den Netlify-Entwurf (Website + Funktion)
  alt/                  alte Stände (Version 4) und die Quellen-ZIP
```

## Aufbau der App (Version 5)
- **Aussehen (ab 5.24, Fabians Wunsch: wie Apple oder SpaceX):** hell wie Apple (Seite #F5F5F7, weiße Flächen, Akzent #0071E3), dunkel wie SpaceX (echtes Schwarz, weiße Schrift, helles Blau #4DA3FF mit dunkler Schrift auf Knöpfen). Systemschrift (auf Apple-Geräten SF Pro, sonst Segoe UI oder Arial), nichts mehr eingebettet. Flach: keine Karos und keine 3D-Kanten, feine Linien, Knöpfe als Pillen, Kopf- und Reiterleiste aus Glas, Beschriftungen in normaler Schreibung. Kräftig sind nur die farbigen Prüfungskacheln. Die Bleistift-Figur, Stempel und Fachfarben bleiben. Die Designschicht steht am Ende von `src/app/stil.css`, die Farben in den Variablen oben. Deutsche Silbentrennung ist an (nur lange Wörter, mindestens 4 Buchstaben je Seite).
- **Namen statt Kürzel (Fabians Regel):** Prüfungen heißen Literaturdidaktik, Bildungswissenschaften, Sprachwissenschaft; Kürzel (FD1, BW-A, FW1, Sb1, Sb2) nur dahinter. „F12“ in Quellen wird beim Bauen zu „Folie 12“ (`daten.py`), Fundstellen wie „V4, F7“ schreibt die App aus.
- **Start:** Serie, Tagesziel als Ring, Wochenleiste, Tagesaufgabe, großer Knopf „Weiter lernen“, fällige Wiederholungen, die Prüfungshefte mit Countdown.
- **Lernpfad pro Prüfung:** Eine Einheit ist eine Vorlesung. Ihre Lektionen entstehen automatisch aus den Inhalten:
  - `ue` Überblick (Recap lesen), `kN` Karten (je 6), `fN` Fragen (je 6), `aN` Wahr/Falsch und Reihenfolgen (je 8), `x` Abschluss (bis 10 gemischt).
  - Dazu „Wiederholen“ (fällige Aufgaben), „Üben“ (freie Auswahl) und „Test“. BW-A hat eine echte Probeklausur (25 + 25 Fragen, 90 Minuten), FD1 und FW1 einen gemischten Test (20 Aufgaben, ohne Zeit).
- **Aufgabentypen:** Karte (k), Auswahlfrage (f, eine oder mehrere richtig), Aussage wahr/falsch (a), Reihenfolge (r), Zuordnen (p, entsteht von selbst, wenn mindestens 3 Karten einer Lektion ein `paar` haben).
- **Lernlogik (belegt, siehe Recherche):** Successive Relearning (neue Karte dreimal gewusst, dann Abstände 1, 3, 7, 14, 30, 60 Tage; Fragen 1, 3, 7, 16, 35), „Erst überlegen“ (Antworten zuerst verdeckt), „War geraten“, falsch gelöste Aufgaben kommen am Lektionsende noch einmal.
- **Spielerisches:** Punkte (XP) für jeden Abruf, Serie (Tage mit mindestens 10 XP), Joker alle 7 Serientage (höchstens 2), Tagesziel 30/60/100/150 XP, Level mit Titeln, 20 Stempel, Tagesaufgabe (+15 XP), Töne und Konfetti (abschaltbar).
- **Speicher:** Claude-Konto, Firebase oder nur der Browser, je nach Ort. Dokumente: `fortschritt-<modul>`, `verlauf`, `profil`. Vor dem Schreiben wird neu abgeglichen, damit sich zwei Geräte nichts überschreiben.
- **Name:** Die Startseite fragt einmal nach dem Namen (änderbar im Profil). Die Figur spricht einen damit an („Los geht's, Fabian!“).
- **Freunde und Rangliste** (nur Website mit Google-Anmeldung, `src/app/80-freunde.js`): Jede angemeldete Person hat ein öffentliches Profil `profile/<uid>` (standardmäßig an, Schalter „Mein Fortschritt ist sichtbar“, privat löscht es; einmaliger Hinweis auf Start- und Freunde-Seite). Freundschaften `freundschaften/<von>_<an>` gelten sofort für beide. Reiter Freunde/Alle (globale Rangliste, höchstens 200 nach XP), Woche/Gesamt, Suche, Podest, Plus zum Hinzufügen, Einladungslink `…/#freund-<uid>`. Alte Codes (bis 11.11.) werden beim Anmelden übernommen. In der Claude-App zeigt der Tab nur einen Hinweis auf die Website.
- **Anmeldung:** SDK von der eigenen Seite, per `modulepreload` schon beim Seitenaufruf geladen, `getAuth` gleich nach dem ersten Bild (auf Handys/Safari lädt Firebase dabei sein Anmelde-Fenster vor, das steht im Datenschutztext). Safari erlaubt Popups nur ca. 1 s nach dem Tippen. Ist das Fenster doch blockiert: Zustand „Fast geschafft, tippe noch einmal“. Gemessen live (12.11.): 0,2 s WLAN, 0,9 s langsames Handynetz (vorher 0,4 und 2,6 s).
- **Level-up:** Glückwunsch-Fenster nur nach Lektion oder Test mit echtem Aufstieg; `profil.lvG` merkt das höchste gefeierte Level über alle Geräte.

## Inhalte schreiben (Anleitung)
### Ablauf pro Vorlesung
Normalerweise automatisch (ab 5.13, siehe „Lernpfad-Automatik“): Die neue Einheit steht dann als `src/inhalt/<kz>/vNN.json` da. Von Hand nur zum Verbessern: dieselbe Nummer als `vNN.py` schreiben (IDs aus der JSON-Datei übernehmen, sonst geht Lernstand verloren), die `.py` hat Vorrang.
1. Folientext lesen: `material/<modul>-vNN.k.txt`. Fehlt er (neue Vorlesung), aus der PDF erzeugen (`pdftotext -layout`, pro Seite „## F<n>“) und dort ablegen. Bei Schaubildern die PDF-Seite ansehen.
2. `src/inhalt/<kz>/vNN.py` schreiben. **Muster: `src/inhalt/fw1/v02.py` und `v03.py`** (Reihenfolge: Recap, Karten, Aussagen, Fragen, Reihenfolgen). Neue Vorlesung zuerst in `modul.py` eintragen (Titel, Datum, Datei, Folienzahl).
3. `python3 src/daten.py -v` ausführen. Fehler beheben, Hinweise ansehen (Antwortzahl, mehrere richtige, „richtige Antwort ist deutlich die längste“).
4. Bauen, testen, veröffentlichen, sichern (siehe unten). Danach „Stand der Inhalte“ und das Protokoll hier ergänzen.

### Bausteine (`inhalt/hilfe.py`)
```python
from hilfe import einheit
E = einheit("sb1", 2)                 # IDs werden sb1-v2-<endung>
E.recap("""…Markdown mit Grafik-Blöcken…""")
E.K("k01", "Vorderseite", "Rückseite", 12, paar=("Begriff", "kurze Bedeutung"))   # Karte; paar ist freiwillig
E.A("a01", "Aussage.", True, "Erklärung.", 12)                                     # wahr/falsch
E.F("01", 3, "Frage?", ["richtig", "falsch", "falsch", "falsch", "falsch"], "Erklärung.", 12)  # die ersten r sind richtig (r=1)
E.F("02", 2, "Kreuze alle zutreffenden Aussagen an.", ["r", "r", "f", "f"], "Erklärung.", "14–15", r=2)
E.R("r01", "Bringe … in die richtige Reihenfolge.", ["erst", "dann", "zuletzt"], "Erklärung.", 20)
```
- Endungen: Fragen `01`, Karten `k01`, Aussagen `a01`, Reihenfolgen `r01`. **IDs nie ändern oder neu vergeben**, der Lernstand hängt daran. Neue Aufgaben bekommen neue Nummern.
- `stufe`: 1 Wissen, 2 Verstehen und Abgrenzen, 3 Anwenden (Fallbeispiel). `folie`: Zahl oder Text wie `"44–46"`.
- Die App mischt Antworten und Reihenfolgen selbst. Die richtige Antwort steht in der Quelle immer vorn.

### Format je Modul (steht in `modul.py` unter `format`)
| Modul | Antworten | Richtig | Grundlage |
|---|---|---|---|
| BW-A Sb1 | 5 | genau eine | Moodle-FAQ Sb1 |
| BW-A Sb2 | 4 | genau eine | Moodle-FAQ Sb2 |
| FW1 | 4 bis 6 | eine oder mehrere, dazu Wahr/Falsch | Beispielaufgabe V3 F51, alter Klausurbogen (Fotos) |
| FD1 | 4 | genau eine | Format unbekannt, als Übung gekennzeichnet |

### Regeln für gute Aufgaben (Fabians Vorgaben)
1. **Jede Lösung ist mit einer Folie belegbar.** Nichts erfinden, keine Prüfungsanforderungen behaupten, die nicht in den Unterlagen stehen. Nur Quellen nutzen, die man selbst gelesen hat.
2. **Rollen trennen:** Karten fragen Begriffe, Definitionen, Namen, Zahlen. Auswahlfragen prüfen Anwenden und Abgrenzen, am besten mit einer kurzen Unterrichtssituation oder einem Fallbeispiel (zwei bis drei Sätze, gern mit Namen). Aussagen prüfen typische Verwechslungen.
3. **Falsche Antworten sind plausible Fehlvorstellungen:** Begriffe derselben Folie oder Begriffsfamilie, der verwechselte Nachbarbegriff, die umgedrehte Richtung. Keine Unsinn-Optionen. Alle Antworten etwa gleich lang und gleich gebaut.
4. **Denkweise der Sb1-Selbsttests übernehmen** (`selbsttests/Selbsttests-Sb1.md`): Fallgeschichte mit Namen, Autor:in + Modell zuordnen, Begriffspaare abgrenzen, Befunde aus Studien. Absolute Wörter („immer“, „nie“, „ausschließlich“) sparsam nutzen, sie verraten falsche Antworten.
5. **Mischen:** Themen und Typen über die Vorlesung verteilen, keine Dopplungen (auch nicht zwischen Karte, Aussage und Frage wortgleich).
6. **Fragestamm so, dass man die Antwort selbst erinnern kann** („Welches Prinzip zeigt sich hier?“). Bei Stämmen wie „Welche Aussage trifft zu?“ überspringt die App „Erst überlegen“ automatisch.
7. **Erklärung:** ein bis zwei Sätze. Sie sagt, warum die Lösung stimmt, und wenn möglich, warum die verlockendste falsche Antwort nicht stimmt.
8. **Wenig Text, nur das Wesentliche.** Aussagen wahr und falsch etwa halb und halb.
- Richtwert pro Vorlesung: 15–25 Karten (mindestens 6 mit `paar`), 10–16 Aussagen, 12–16 Fragen, 0–2 Reihenfolgen, Recap mit 2–4 Grafiken.

### Recap und Grafiken
- Markdown: `###` Überschrift, Listen, Tabellen, `**fett**`, `*kursiv*` (nicht mitten im Wort), `` `IPA` `` (Lautschrift in eigener Schrift). Folienangaben als `(F12)` oder `(F12–14)`.
- Grafik-Block: `:::typ Titel` … `:::`. Auch Fragen können eine Grafik tragen (`grafik="typ Titel\n…"`).

| Typ | Zeilen |
|---|---|
| `kette` | Kästen mit Pfeilen. `Titel :: Unterzeile`; eine Zeile `-> Text` beschriftet den Pfeil |
| `reihe` | Kästen nebeneinander ohne Pfeile, `Titel :: Unterzeile` |
| `baum` | Einrückung um je zwei Leerzeichen = Ebene, `Titel :: Unterzeile` |
| `matrix` | erste Zeile Spaltenköpfe (`Ecke | Kopf | Kopf`), danach `Zeilenkopf | Zelle | Zelle` |
| `stufen` | Treppe von unten nach oben, `Titel :: Unterzeile` |
| `zeit` | Zeitleiste, `Zeitpunkt :: Text` |
| `vergleich` | Spalten: `# Titel`, darunter `- Punkt` |
| `dreieck` | drei Zeilen (oben, links, rechts), optional vierte für die Mitte; Kanten `oben-links: Text` |
| `kreis` | Kreislauf im Uhrzeigersinn, letzte Zeile `mitte: Text` |
| `silbe` | Silbenbaum: `Onset: f`, `Nukleus: ɪ`, `Koda: l m` |
| `feld` | Punkte im Feld: `x: a | b | c`, `y: oben | … | unten`, optional `form: trapez` (Vokaltrapez wie IPA-Tabelle), dann `x y Text`. x 0–100 zählt in jeder Höhe von der vorderen zur hinteren Kante (50 = zentral), y 0–100 von der obersten zur untersten y-Beschriftung |

## Stand der Inhalte
| Modul | Vorlesung | Stand |
|---|---|---|
| FW1 | V1 Sprache und Linguistik, V2 Phonetik, V3 Phonologie I | **fertig** (neues Niveau, Muster) |
| FW1 | V4 Phonologie II (Silbe, Sonorität), V5 Graphematik | **fertig** (11.11.), mit Aufgaben vom alten Klausurbogen (Film, Wind, Dehnungs-e, Asche) |
| BW-A Sb1 | V1–V4 | **fertig** (11.11.): 5 Antworten, Fallbeispiele, Karten, Aussagen, Grafiken. 57 Fragen, 94 Karten, 51 Aussagen |
| BW-A Sb2 | V1–V4 | **fertig** (11.11.): 4 Antworten, Fallbeispiele. 44 Fragen, 75 Karten, 41 Aussagen |
| FD1 | V1–V4 | **fertig** (11.11.): 33 Fragen, 53 Karten, 30 Aussagen. Die alte Diagnose-Tabelle in V3 war falsch zugeordnet und ist nach F15 korrigiert |
- Zählung: `python3 src/daten.py` gibt pro Vorlesung Fragen/Karten/Aussagen/Reihenfolgen aus.
- **BW-A Sb2, Zählung (geprüft 13.11. gegen Moodle):** Reihenfolge und Daten nach „Ablauf der Vorlesung“ (01. Vorlesung, Folie 39): Einführung 12./14.10., Bildungssysteme 19./20.10., Bildungspolitik 26./27.10., Bildung in komplexen Gesellschaften 3./4.11. Die App zählt 1–4 in dieser Reihenfolge. Moodle zählt anders: Einführung ohne Nummer, danach pro Themenbereich neu ab 1 (Themenbereich 1: `01 _ Bildungssysteme.pdf`, `02 _ Bildungspolitik.pdf`, `03 _ Bildung im komplexen Gesellschaften.pdf`). In `modul.py` steht das im Feld `moodle`, die App zeigt es unter der Zusammenfassung. „Sb“ heißt Studienbereich (Sb2, 01. Vorlesung, Folie 40).
- **Automatisch ergänzt (Lernpfad-Automatik, Stand 17.11.):** Sb1 V5 „Differenzielles Lernpotenzial“, FD1 V5 „Textverstehen und Textverständlichkeit“, FW1 V6 „Morphologie I“; FW1-Tutorien 1–4 im KI-Material. Sb2 Themenbereich 2 („Bildung“, „Politische Bildung“) folgt, siehe „Offen“.
- Noch nicht eingearbeitet: Fotos 3–5 des alten FW1-Klausurbogens (spätere Themen). Neue Vorlesungen kommen automatisch.

## KI-Zentrale und KI-Chat (ab Version 5.7)
- **Aufbau:** Die App (`src/app/85-ki.js`) ruft `POST /.netlify/functions/ki` mit dem Firebase-Anmelde-Token. Die Funktion prüft das Token selbst (Google-Schlüssel, Projekt `prufungstrainer`), sucht in den Unterlagen (BM25 über 862 Stücke: Folien, Zusammenfassungen, Tutorium, Prüfungsangaben) und fragt die Modelle. Schlüssel und Folientexte liegen nur in der Funktion.
- **Schritte** (die App ruft sie einzeln, jeder Aufruf bleibt kurz): `plan` (Zentrale ordnet ein, Suche) → `antwort` → `pruefung` (Modell einer anderen Familie) → bei Fehler `korrektur`; Rat: drei Stimmen + `urteil`. Dazu `status`, `test` (Verbindung, auch einzelne Modellnamen mit `nur`/`modell`/`extra`), `modelle`, `warte` (Zeitmessung).
- **Modi:** Schnell (nur Antwort), Gründlich (immer mit Prüfer, außer Smalltalk), Rat (nur voller Zugang). Lernstand und Datum gehen nur bei Planungsfragen mit.
- **Ein Eingabefeld (ab 5.13, Fabians Kritik „zu kompliziert“):** Keine Leisten für Bereich und Modus mehr. `kiBereichFuer` wählt den Bereich: Website, wenn ein Website-Wort („Website“, „Layout“, „Knopf“, „Interface“, „die App“ …) mit einem Wunsch („ändern“, „soll“, „kompliziert“ …) zusammenkommt, oder bei kurzen Folgenachrichten nach einer Website-Antwort ohne Fachwort; „Allgemein“ entscheidet die Zentrale im Plan (`aufgabe: "allgemein"`); sonst Lernen. `kiModusFuer`: Gründlich (mit Prüfer), Allgemein schnell. Websuche bei aktuellen Themen von selbst. Alles lässt sich unter „Einstellungen“ (Knopf mit der Liste im KI-Kopf) festlegen (`kt-ki-bwahl`, `kt-ki-mwahl`). Ein Verlauf für alles; jede Nachricht trägt `bereich`, das Modell bekommt nur den Verlauf desselben Bereichs. Antworten aus der Website tragen das Merkmal „Website“. Leere Quellen und Spuren werden nicht mehr gezeigt.
- **Zugang:** voll = in `KI_NUTZER` (Fabian): alle Modelle, Rat, Test, Wortlaut der Fundstellen, Werkstatt, keine Mengengrenze. offen = alle anderen Angemeldeten: nur Groq (die Gemini-Gratisstufe darf in der EU nicht für andere angeboten werden), kein Rat, Fundstellen ohne Wortlaut, 20 Fragen pro Stunde, 60 pro Tag, 500 pro Tag für alle zusammen (pro Instanz gezählt). `KI_OFFEN=nein` sperrt alle außer Fabian.
- **Werkstatt** (Bereich „Website“, nur voll): Wissen aus `projekt.mjs` (Bauplan + Dateiköpfe). Schreibt bei Wünschen sofort einen Auftrag (Ziel, Annahmen, Dateien, Schritte, Prüfen) mit Knopf „Auftrag kopieren“; Details entscheidet sie selbst (ab 5.13, nach Fabians Kritik: Bei „du hast viel Freiraum“ fragte sie zweimal nach). Eigener Prüfer `PRUEFER_WEBSITE` mit dem Gespräch davor: bemängelt unnötige Rückfragen, bewertet nicht wie eine Fachfrage. Ändern: Knopf „An GitHub senden“ macht daraus ein Issue für den Programmier-Agenten (siehe Selbstentwicklung).
- **Umgebungsvariablen** (Netlify › prufungstrainer › Project configuration › Environment variables, wirken erst nach einem neuen Deploy): `GEMINI_API_KEY`, `GROQ_API_KEY`, `KI_NUTZER` (Fabians E-Mail). Optional: `CEREBRAS_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `KI_MODELLE` (JSON mit eigenen Modellnamen), `KI_OFFEN`, `KI_LIMIT_STUNDE/TAG/ALLE`, `KI_FRIST_MS`, `KI_VERSUCH_MS`. Bezahlte Anbieter (OpenAI, Anthropic) nur mit Schlüssel UND `KI_BEZAHLT=ja`, nur für Fabian. Schlüssel nie in den Chat.
- **Gemessen am 15./16.11.2026:** Netlify bricht einen Aufruf nach 30 s ab (deshalb `FRIST` 24 s, pro Modell 14 s, zu langsame Modelle 10 min überspringen). Gemini 3.5 Flash-Lite 0,5–9 s; Gemini 3.6 Flash 10–13 s, 3.8/3.5 Flash über 14 s; Groq GPT-OSS 120B/20B und Qwen 0,2–1 s. Groq hat keine Llama-Modelle mehr. Gründlich dauert meist 3–10 s.
- **Kosten:** keine. Groq und Gemini im Gratistarif; ist ein Kontingent leer, kommt eine Meldung statt Kosten. Netlify-Funktionen: im kostenlosen Tarif begrenzte Aufrufe pro Monat (eine Frage = 2–4 Aufrufe), Verbrauch unter Netlify › Usage.
- **Datenschutz:** Fragen und Chatverlauf gehen an Groq (USA) und für Fabian an Google (Gratisstufe: Google darf Inhalte zur Verbesserung nutzen). Der Chat liegt nur im Browser. Die Funktion protokolliert nur Schritt, Dauer und Modell. Text dazu im Profil unter „Datenschutz“.
- **Selbst denken (ab 5.11, Fabians Kritik am 16.11.: Transferaufgaben aus der Sprachwissenschaft falsch gelöst):** Die Zentrale bestimmt den Anforderungsbereich (`afb` 1 wiedergeben, 2 anwenden, 3 Transfer) und Teilfragen. Bei afb 2/3 denkt das Modell mehr (GPT-OSS `reasoning_effort` medium/high, Gemini `thinkingLevel`), die Suche läuft je Teilfrage mit Fachbegriffen der Zentrale und wertet Aufgaben-Folien ab (sie wiederholen nur die Frage). Anweisungen: Begriffe der Folien selbst anwenden, Lösung zuerst, Fachwissen außerhalb der Folien nur kurz „(nicht aus den Folien)“, keine Gegenfrage. Der Prüfer löst selbst und prüft fachlich; die Korrektur bleibt bei richtigen Antworten. Ohne Zentrale (Schnell) erkennt der Kern typische Aufgabenwörter („Überlegen Sie“, „wie viele“, „begründe“). **Prüfstand** (KI › Info): 6 Aufgaben zum Anwenden und Übertragen laufen durch „Gründlich“ und werden an Stichworten bewertet.
- **Prüfer mit Gespräch (ab 5.23, Fabians Mathe-Chat vom 18.11.):** Der Prüfer bekommt auch beim Lernen die letzten vier Nachrichten (vorher nur in der Werkstatt) und bemängelt Folgefragen wie „und dort?“ nicht mehr als unklar. Neue Regeln für Antworten und Prüfer: nur der gültige Rechenweg (keine verworfenen Versuche), Beispiele mit dem Kern der Frage (schriftliches Rechnen mit Übertrag), Stellenwerttafel als Tabelle, Umrechnungen durch Rückrechnen prüfen, bei Mehrdeutigkeit die naheliegende Lesart lösen und die andere nennen. Prüfer-Hinweise enden am Satzende (`satzKurz`, höchstens 300 Zeichen) und stehen eingeklappt unter „Hinweis des Prüfers“. Die Korrektur weicht bei Zeitüberschreitung auf ein anderes Modell aus.
- **Allgemein (ab 5.9, nur voll):** persönlicher Assistent ohne Vorlesungsbezug (`bereich: "allgemein"`, Anweisungen `ALLGEMEIN`), auf Wunsch mit **Websuche** (Groq `browser_search` bei GPT-OSS, sonst Gemini `google_search`; fällt sie aus, Antwort ohne Suche). Quellen kommen als `stellen` mit `a: "w"` und `url`.
- **Gedächtnis (ab 5.9, nur voll):** Wissensnetz wie graphify: Knoten (`n`, `typ`, Aliase `a`, Fakten `f`) und Kanten (`von`, `zu`, `rel`, Sicherheit `k` = EXTRACTED/INFERRED/AMBIGUOUS). Nach jeder Antwort schlägt der Schritt `merken` (schnelles Modell) Knoten und Kanten vor, `86-gedaechtnis.js` führt zusammen (gleiche Namen und Aliase = ein Knoten), speichert in Firestore `nutzer/<uid>/daten/ki-gedaechtnis` (höchstens 600 Knoten, 1500 Kanten) und schickt vor jeder Frage den passenden Ausschnitt mit (genannte Knoten, Nachbarn, wichtigste, neueste). Stärke wie im Gehirn (ab 5.23): Jede Kante zählt in `z`, wie oft sie benutzt wurde (erneut vorgeschlagen, zusammen in Frage und Antwort genannt über `gdAktivieren`, oder von Claude mit `gedaechtnis_weg` gegangen). Der Auszug vor jeder Frage nimmt Nachbarn nach Stärke und gut eingeübte Wege (Stärke ab 2) einen Schritt weiter, starke Kanten sind im Netz dicker. Typen auch `ordner`, `datei`, `regel` (Ordnerstruktur von Studium, Abgabe-Regeln). Ansicht: Knopf mit dem Netz im KI-Kopf: 3D-Netz ab 5.16 (eigene Zeichenfläche ohne Bibliothek, Kräfte-Anordnung in drei Dimensionen, Ziehen dreht, auf dem Handy waagerecht, langsames Kreisen außer bei „Bewegung reduzieren“, Antippen wählt), Gruppen per Label Propagation, Details, „Pfad“: Wer über die Beziehungen weitergeht, sieht den Weg als Leiste und als leuchtende Kanten. Dazu „Vergessen“ und „Neues merken“ an/aus.
- **GitHub (ab 5.9, nur voll):** Repository `fabianch24/klausurtrainer` (privat). Schlüssel `GITHUB_TOKEN` in Netlify (fein eingestellter Token nur für dieses Repository: Contents, Issues, Pull requests, Workflows lesen und schreiben). Schritt `repo` legt Dateien als einen Commit auf `main` (leeres Repository bekommt zuerst eine README), Schritt `auftrag` macht aus einem Werkstatt-Auftrag ein Issue mit Label `ki-auftrag` (Knopf „An GitHub senden“).
- **Erweiterungen (ab 5.10):** `netlify/functions/ki/plugins/` (Rechner, Uhr und Kalender, Unterlagen, Webseite lesen, Code lesen). Aufbau `{ id, name, fuer, beschreibung, parameter, ausfuehren(eingabe, kontext) }`, eingetragen in `plugins/index.mjs`. Modelle rufen sie mit Function Calling auf (Groq GPT-OSS, höchstens 3 Runden); im Bereich „Allgemein“ nur, wenn die Frage danach klingt (spart Kontingent), in der Werkstatt „Code lesen“, sobald `GITHUB_TOKEN` gesetzt ist.
- **Selbstentwicklung (ab 5.10):** Werkstatt › „An GitHub senden“ macht ein Issue mit Label `ki-auftrag` → `.github/workflows/ki-agent.yml` startet `werkzeug/agent/agent.mjs` (Werkzeuge liste/lesen/suchen/ersetzen/schreiben/pruefen/fertig, Modelle Gemini Flash-Lite, Cerebras, Gemini Flash, Groq; Leitplanken: nichts unter `.github/`, keine erzeugten Dateien, keine Geheimnisse) → Zweig `ki/auftrag-<nr>`, `bash tests/ci.sh voll`, Vorschau `ki-<nr>--prufungstrainer.netlify.app`, Pull Request mit Label `tests-gruen`/`tests-rot`. Im KI-Chat: „Übernehmen“ (nur grün), „Nachbessern“ (Kommentar `/ki …` startet den Agenten erneut), „Verwerfen“. Nach dem Übernehmen baut, prüft und veröffentlicht `.github/workflows/veroeffentlichen.yml` (netlify-cli, Geheimnis `NETLIFY_AUTH_TOKEN`). Test ohne Internet: `node tests/agent_test.mjs`.
- **Ändern:** Kern ändern → `node tests/ki_kern_test.mjs` (160 Prüfpunkte) → `python3 src/ki_material.py` (nach neuen Folien oder Bauplan-Änderungen) → `node src/funktion.mjs` (neue Prüfsumme in `funktionen/manifest.json`) → mit der Website veröffentlichen.

## Lernpfad-Automatik (ab 5.13)
- **Ablauf:** Workflow `.github/workflows/vorlesungen.yml` („Neue Vorlesungen“, alle 6 Stunden und von Hand) → `werkzeug/vorlesung/neu.mjs` fragt die Web-App nach PDFs → überspringt Bekanntes (`vorlesungen/verarbeitet.json`), Aufgaben und Literatur (Dateiname), Dateien aus `modul.py` und Folien, die zu mindestens 50 % mit einem vorhandenen `material/<kz>-vNN.k.txt` übereinstimmen → liest die PDF (`pdftotext`, Seite = Folie) → Gemini Flash-Lite ordnet ein (Vorlesung? Nummer? entspricht einer vorhandenen?) → Gemini Flash baut die Einheit aus PDF und Folientext (Fabians Regeln für gute Aufgaben, Format des Moduls, Mengen wie von Hand) → Gemini Flash prüft jedes Element gegen die Folien, Beanstandetes fällt weg → `src/inhalt/<kz>/vNN.json` und `material/<kz>-vNN.k.txt`. Ausweichen auf Groq (GPT-OSS 120B, nur Text). Höchstens 4 Dateien pro Lauf, älteste zuerst.
- **Danach:** `bash tests/ci.sh voll`. Grün: Commit „Lernpfad: … automatisch erstellt“, veröffentlichen, live prüfen. Rot: `neu.mjs --rot` verwirft die neuen Dateien, merkt den Fehler (höchstens 3 Versuche je Datei) und legt ein Issue an.
- **Ersatzmodelle (ab 5.18):** Gemini → Groq → OpenRouter (nur `:free`-Modelle, großer Kontext). OpenRouter nur, wenn das GitHub-Geheimnis `OPENROUTER_API_KEY` angelegt ist (optional, auch für den Programmier-Agenten). Abkürzungen schreibt das Modell beim ersten Auftreten aus (Regel 7 im Auftrag).
- **Tutorien der Sprachwissenschaft** (Name mit „Tut“): nur ins KI-Material als `material/fw1tut-vNN.k.txt`, keine Einheit.
- **Arithmetik (G1, ab 5.20):** nur fürs KI-Material, ohne Modell und ohne Einheit (`NUR_KI` in `neu.mjs`), zählt nicht zur Höchstzahl pro Lauf. Das Google-Skript liefert dafür auch `G1 Arithmetik/Übungen`. Vorlesungen → `material/g1-vNN.k.txt`, Aufgabenblätter → `g1ueb-vNN`, Lösungsskizzen und Selbstkontrollen → `g1loe-vNN` (Nummer aus dem Dateinamen; Vorlagen, Feedbackaufgaben, Word-, PowerPoint- und Videodateien bleiben weg), kurze Titel in `material/g1-titel.json`. Doppelte Dateien (gleicher Inhalt im Eingang) erkennt die Ähnlichkeit. `ki_material.py` legt das Modul `g1-ari` („Arithmetik“, Rufnamen Mathe, Mathematik, G1) erst an, wenn es Material gibt. Quellen heißen dann z. B. „Arithmetik · Übung 4 · Lösungsskizze · Seite 2“; Fragen nach „Übung 4“ oder „Übungsblatt 4“ bevorzugen Aufgabenblatt und Lösungsskizze.
- **In der App:** `daten.py` lädt `vNN.json` (wenn es kein `vNN.py` gibt), setzt `auto: true` an der Vorlesung; die Einheit zeigt „automatisch erstellt“. Der Stand der Daten wird das Erstelldatum.
- **Kosten:** keine (Gemini und Groq Gratisstufe, GitHub Actions im Freikontingent des privaten Repositorys, ein Lauf ohne Neues dauert unter einer Minute). Kein Claude nötig.
- **Tests:** `tests/vorlesung_test.mjs` (Dateinamen, Nummern, Ähnlichkeit, Format, Prüfung, ganzer Lauf mit nachgestellter Web-App und Modellen, Übernahme durch `daten.py`).
- **Tests, die an Inhalten hängen,** dürfen neue Einheiten nicht brechen: `ki_kern_test.mjs` prüft die Suche mit dem Stand vom 16.11. (Filter `STAND`), `test5.js` zählt die Einheiten aus `fragen/fw1-spr.json`. Der Prüfer darf Kennungen in anderer Schreibweise nennen (`fw1-v6-k01`, `[A2]`); fehlt die Liste `probleme`, gilt der Prüfdurchgang als gescheitert.

## Claude-Anschluss (ab 5.14)
- **Zweck:** Claude (jede Sitzung, auch ohne Fabians Browser) gibt Massenarbeit an die kostenlosen Modelle der KI-Zentrale ab und nutzt Unterlagen-Suche und Gedächtnis. Spart Claude-Tokens bei Entwürfen, Zusammenfassungen, Fragen erzeugen und Prüfen. Planen und Programmieren bleibt bei Claude.
- **Aufbau:** Netlify-Funktion `mcp` (`netlify/functions/mcp/mcp.mjs`, Logik `anschluss.mjs`, nutzt den Kern aus `../ki`): MCP-Server (Streamable HTTP, ohne Sitzungen, JSON-Antworten) unter `/mcp`, OAuth 2.1 mit PKCE und dynamischer Registrierung (`/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, `/oauth/register`, `/oauth/authorize`, `/oauth/token`). Rückrufe nur zu claude.ai, claude.com und localhost.
- **Anmeldung:** Die Seite `/oauth/authorize` nutzt die Google-Anmeldung der App (Firebase, gleiche Website). Zulassen darf nur, wer in `KI_NUTZER` steht. Client-Kennung, Code und Ausweise sind mit AES-GCM verschlüsselt, ohne Speicher (Schlüssel `KI_ANSCHLUSS_GEHEIM` oder abgeleitet aus den Schlüsseln für Gemini, Groq und GitHub; ändern die sich, Connector einmal neu verbinden). Ausweis 30 Tage, Erneuern 180 Tage. Steht Fabian nicht mehr in `KI_NUTZER`, gilt der Ausweis nicht mehr. Die Anmeldeseite lässt sich nicht einbetten (`frame-ancestors 'none'`).
- **GitHub-Werkzeuge (ab 5.15):** `github_laeufe` (letzte Läufe mit Ergebnis, Dauer, Nummer), `github_lauf` (Schritte und nur die wichtigen Protokollzeilen: Fehler, Prüfergebnisse, Lernpfad-Meldungen), `github_starten` (nur `vorlesungen.yml` und `veroeffentlichen.yml` auf main). Spart Claude das Lesen der GitHub-Seiten im Browser. Der Schlüssel `GITHUB_TOKEN` braucht dafür „Actions: Read“, zum Starten „Actions: Read and write“.
- **Repository-Werkzeuge (ab 5.18, „ohne PC“):** `repo_stand` (letzte Commits auf main mit geänderten Dateien: zeigt, was die Lernpfad-Automatik geändert hat), `repo_lesen` (eine Datei vom Stand auf main mit Zeilennummern, lange Dateien in Teilen; ohne Pfad die Dateiliste), `repo_aendern` (ein Commit auf main: pro Datei `ersetzen` mit `alt` genau einmal vorhanden oder ganzer `inhalt`, dazu `loeschen`; fehlt eine Stelle, wird nichts geändert; bewegt sich main gerade, einmal auf dem neuen Stand wiederholt; Schlüssel im Text werden abgewiesen). Jeder Commit startet „Prüfen und veröffentlichen“, online geht nur, was alle Tests besteht. Braucht „Contents: Read and write“ (hat der Schlüssel schon, die App lädt darüber hoch) und für Abläufe „Workflows“.
- **Werkzeuge:** `ki_frage` (ein Modell: schnell, gründlich oder eine Kennung aus `ki_modelle`), `ki_rat` (2 bis 4 Modelle verschiedener Familien), `ki_modelle`, `unterlagen_suchen` (BM25 über Folien, Zusammenfassungen, Tutorien, Prüfungsangaben), `projekt_suchen` (Bauplan, Dateiköpfe), `gedaechtnis_suchen` (Nachbarn nach Stärke, starke Wege einen Schritt weiter), `gedaechtnis_weg` (ab 5.23: gegangenen Weg stärken, z. B. Fach → Abgabe-Hinweise → APA-Regeln), `gedaechtnis_merken` (bis 40 Knoten und 60 Kanten auf einmal; Firestore `nutzer/<uid>/daten/ki-gedaechtnis` per REST als Fabian; der Firebase-Refresh-Token steckt verschlüsselt im Ausweis; Zusammenführen wie `gdMerge` in der App). Jeder Aufruf höchstens etwa 25 Sekunden.
- **Einrichten (einmal, Fabian):** Claude › Einstellungen › Connectors › eigenen Connector hinzufügen: Name „KI-Zentrale“, Adresse `https://prufungstrainer.netlify.app/mcp` → Verbinden → auf der Seite des Klausurtrainers „Zulassen“.
- **Tests:** `tests/anschluss_test.mjs` (OAuth-Ablauf wie Claude, PKCE, Ablauf und Rechte, MCP, alle Werkzeuge, Firestore-Format, Stärke und Wege im Gedächtnis; 49 Prüfungen).

## Mein Tag – persönliches Dashboard (ab 5.19)
- **Was:** Ansicht „Mein Tag“ (`src/app/87-tag.js`), nur für Fabian (voller KI-Zugang `kiVoll()`), dazu eine Karte oben auf der Startseite. Termine der nächsten 8 Tage aus allen sichtbaren Google-Kalendern, „Erinnerung eintragen“ (Termin im Hauptkalender mit Benachrichtigung 0/10/60/1440 Minuten vorher, ohne Uhrzeit ganztägig), ungelesene Mails im Posteingang (Anzahl, Absender, Betreff, Link zu Gmail; nichts wird gelesen markiert), neue Dateien im Studium-Eingang (14 Tage) und Suche in Drive › Studium (Name und Inhalt, auch PDFs). Letzter Stand in localStorage `kt-tag`.
- **Abgaben (ab 5.21, Fabians Hauptwunsch für Mein Tag):** Abschnitt ganz oben: offene Abgaben nach Fälligkeit (überfällig rot, Fach, Datum mit Uhrzeit, „abgeben ab“, Link zu Moodle), Haken zum Abhaken, Erledigtes eingeklappt, „Eigene Frist eintragen“ (Was, Fach, Fällig am). Die Startkarte zeigt die nächste offene Abgabe. Quelle: Moodle-Aufgaben mit Fälligkeit (`mod_assign_get_assignments`, in Moodle Abgegebenes über `mod_assign_get_submission_status` von selbst erledigt, 15 Minuten zwischengespeichert) und eigene Fristen (Skript-Eigenschaft `ABGABEN_EIGENE`, beim ersten Mal aus `FRISTEN_START`: Fristen aus Vorlesungsplan, Folien und Moodle vom 30.10.). Kennt Moodle eine eigene Frist selbst (gleiches Fach und gleiche Nummer), bleibt nur die Moodle-Aufgabe. Abgehakt steht in `ABGABEN_ERLEDIGT` (gilt auf allen Geräten). Aktionen `abhaken`, `frist`, `frist-weg`; keine neuen Rechte nötig.
- **Weg:** Die App ruft die Web-App des Google-Skripts „Studium-Abruf“ (gleiche Adresse wie für die Lernpfad-Automatik) als einfache Text-Anfrage mit dem Firebase-Ausweis. `doPost` erkennt den Aussteller: Firebase → `tag_()`, sonst GitHub wie bisher. `firebaseToken_()` prüft Signatur (Schlüssel von securetoken@system.gserviceaccount.com), Aussteller und Zielgruppe `prufungstrainer`, Zeit und dass die bestätigte E-Mail die des Skript-Kontos ist. Freund:innen bekommen nichts.
- **Apple:** Für iCloud-Erinnerungen gibt es keine offizielle Schnittstelle. Darum Google-Kalender; auf dem iPhone erscheint er in der Kalender-App, wenn das Google-Konto unter Einstellungen › Kalender › Accounts eingerichtet ist, und erinnert dort.
- **Rechte (`werkzeug/abruf/appsscript.json`):** feste Liste `oauthScopes`, Gmail nur `gmail.readonly` (erweiterter Dienst „Gmail“), Kalender `calendar`. Nach jeder Änderung der Rechte muss Fabian einmal zulassen: im Skript-Editor `meinTagFreigeben` ausführen → „Zulassen“. Bis dahin scheitern auch die Läufe des Moodle-Abrufs. Danach Web-App: „Bereitstellen › Bereitstellungen verwalten › Bearbeiten › Version: Neue Version › Bereitstellen“ (Adresse bleibt).
- **Tests:** `tests/abruf_test.mjs` (Ausweis, fremde Konten, Kalender, Mails, Eingang, Erinnerung, Suche gegen Abfrage-Einschleusung), `tests/tag_test.js` (Ablauf mit nachgestelltem Skript, Layout 360/390/1280 px hell und dunkel).
- **Ab 5.22:** Moodle-Zugang aus den Nutzer-Eigenschaften (`MOODLE_TOKEN`), dazu Fristen aus der Moodle-Zeitleiste (`core_calendar_get_action_events_by_timesort`, z. B. freiwillige Abgaben). Offene Abgaben stehen als ganztägige Termine „Abgabe: …“ im Google-Hauptkalender (Merkmal `abgabe`, Erinnerung am Vortag 9 Uhr) und damit auf dem iPhone. Abhaken oder Entfernen nimmt sie heraus, und „Mein Tag“ zeigt sie nicht doppelt bei den Terminen. Abgleich nach jeder Änderung und mit dem Abruf alle 3 Stunden (`abgabenKalender_`, im Editor `abgabenInKalender`, Fehlersuche `abgabenProbe`).
- **Stand 17.11. spät:** Code von 5.22 im Skript-Editor gespeichert und als Web-App Version 4 bereitgestellt (Adresse bleibt). Die Rechte waren schon freigegeben.

## Drive-Wissen für die KI (ab 5.22)
- **Was:** Für Fabian (voller Zugang, `ctx.wer === "besitzer"`) kennt die KI zusätzlich alle Dateien aus Drive › Studium, auch Literatur, Abgaben und Hinweise. Freund:innen bekommen davon nichts.
- **Weg:** Lernpfad-Ablauf `vorlesungen.yml`, Schritt „Drive-Wissen für die KI“ (`werkzeug/wissen/drive.mjs`): Web-App `{was: "alle"}` listet PDF, Word, PowerPoint, Text und Markdown (ohne `Claude/Quiz-App`, bis 30 MB), `{was: "datei", id, wissen: true}` holt eine Datei, nur innerhalb von Studium. Was schon als Vorlesung, Tutorium oder Übung im KI-Material steht, wird übersprungen. Text landet in `wissen/<name>-<id>.txt` (Abschnitte `## S/F/A n`), Stand in `wissen/stand.json`, je Lauf höchstens 60 neue Dateien und 150 MB. Bei Rot wird `wissen/` zurückgenommen.
- **KI:** `src/ki_material.py` macht daraus Stücke der Art `l` (Modul nach Ordner, sonst `drive`). `suche()` nimmt sie nur mit `mitDrive` (Gewicht 0,85, Folien gehen vor), Quelle „Datei … · Seite/Folie/Abschnitt n“. Der Claude-Anschluss (`unterlagen_suchen`) sucht mit Drive-Wissen.
- **Tests:** `tests/wissen_test.mjs` (10), `ki_kern_test.mjs` (173), `abruf_test.mjs` (48).

## Quellen holen, ändern, veröffentlichen (Stand 5.18)
Die Quelle der Wahrheit ist das Repository `fabianch24/klausurtrainer` (main). Die Lernpfad-Automatik schreibt selbst dorthin (`src/inhalt/<kz>/vNN.json`, `material/`, `vorlesungen/verarbeitet.json`). Kopien auf dem PC (`Studium/Claude/Quiz-App`) oder im Container können deshalb älter sein.
1. **Stand ansehen (ohne PC):** `repo_stand` über den Claude-Anschluss zeigt die letzten Commits mit Dateien, `repo_lesen` liest einzelne Dateien.
2. **Kleine und mittlere Änderungen (ohne PC und Browser):** Dateien mit `repo_lesen` holen, lokal ändern und testen, dann mit `repo_aendern` als ein Commit auf main legen (Ersetzungen statt ganzer Dateien, spart Tokens).
3. **Große Arbeiten:** Vollständige Kopie vom PC holen (`Studium/Claude/Quiz-App`, als ZIP über die Verbindung zum PC), Dateien der Automatik mit `repo_lesen` ergänzen, bauen und testen: `python3 src/bauen.py alles`, `bash tests/ci.sh voll` (startet die Testseiten 8770/8771, Funktionstest `test5.js`, Layout `layout_qa.js`, KI-Layout). Hochladen mit `repo_aendern` oder als Notweg im Browser (`src/repo_hochladen.js` in der angemeldeten App-Seite, ZIP nur mit den geänderten Quelldateien, nie gebaute Dateien wie `fragen/`, `index.html`, `material/`).
   - Test-Haken in der App: `window.__kt_test = true` markiert richtige Antworten mit `data-r="1"`, `window.__zeit` verschiebt die Uhr, `window.__kt` hat im Testmodus `geh`, `zeigeAufgabe`, `aufNeues` und `grafikAusText`. Alle Bedienelemente haben `data-k`-Namen.
   - Nach Änderungen am Aussehen: `node tests/schau.js <ordner>` und die Bilder ansehen (Dauerregel: Layout-Prüfung nach jeder Änderung).
4. **Veröffentlichen:** passiert von selbst. Jeder Commit auf main startet `.github/workflows/veroeffentlichen.yml`: bauen, `bash tests/ci.sh voll`, nur bei Grün `netlify deploy --prod` mit Funktionen, danach `tests/live_check5.js` (Seite, Dateien, Header, Anmeldung, Offline-Start). Ergebnis mit `github_laeufe` und `github_lauf` ansehen, nicht im Browser. Erst danach sagen, dass es online ist.
5. **Claude-App nachziehen:** `index.html` und die aktuellen `fragen/*.json` **von der Website** (dort sind die automatisch erstellten Einheiten drin) als neue Version der Claude-App veröffentlichen (`publish_files`, gleiche Adresse, Fähigkeiten bleiben).
6. **Sichern:** Bauplan als Projektdokument „claude/Quiz-App – Bauplan.md“ aktualisieren. Geänderte Quellen bei großen Arbeiten auch in den PC-Ordner.
- **Google-Skript „Studium-Abruf“** (`werkzeug/abruf/Code.gs`) liegt nicht im Repository-Ablauf: Änderungen im Skript-Editor ersetzen, speichern, für die Web-App „Bereitstellungen verwalten › Bearbeiten › Neue Version“ (macht Fabian oder Claude im Browser).

### Stolpersteine (alle schon passiert)
- `device_commit_files`: jedes Mal einen **neuen** `stagedPath`-Namen nehmen, sonst kommt alter Inhalt an. Danach md5 auf dem PC prüfen.
- Vom Commit geschriebene Dateien sind hartverlinkt und lassen sich nicht zurückholen (`device_stage_files` lehnt ab). Deshalb Quellen immer als frisch gepackte ZIP bewegen.
- `file_upload` lehnt Pfade unter `/mnt/user-data/outputs` ab, Pfade unter `uploads/` gehen.
- Auf dem PC kann Claude nicht löschen (`rm` scheitert). Überflüssiges mit `mv -n` nach `alt/` verschieben. Zum Auspacken Python nehmen, nicht `unzip -o`.
- Alte Netlify-Deploys kann Claude nicht löschen (Sicherheitssperre). Das macht Fabian selbst.
- 12.11.: Fünf Netlify-Deploys von 21:28–21:32 Uhr hängen auf „Uploading“ (siehe Netlify-Fehler oben). Sie gehen nie online und können bleiben oder von Fabian abgebrochen werden.

## Datenformat
- **index.json:** `{stand, module:[{id, datei}], pruefungen:[{id, kurz, titel, art, datum, termin, format, module, klausur?, details}]}`
- **Modul:** `{id, kurz, titel, dozent, stand, format:{optionen, einfach}, vorlesungen:[{nr, titel, datum, datei, folien, recap?}], fragen, karten, aussagen, reihen}`
  - Frage `{id, vl, stufe, frage, antworten, richtig:[…], mehrfach, erklaerung, folie, grafik?}` · Karte `{id, vl, vorne, hinten, folie, paar?}` · Aussage `{id, vl, text, wahr, erklaerung, folie}` · Reihenfolge `{id, vl, frage, schritte, erklaerung, folie}`
- **Lernstand** (Claude: `data/users/<id>/…`, Firebase: `nutzer/<uid>/daten/…`):
  - `fortschritt-<modul>` = `{fragen, karten, lekt, reset}` · `verlauf` = `{eintraege, vreset}` · `profil` = `{tage:{<datum>:{<gerät>:{x,k,f,p,l,q,e}}}, ziel, zielT, abz, rek, name, nameT, privat, privatT, hinweis, hinweisT, lvG, code, codeT, codeSeit, teilen, teilenT, fr:{<code>:{t, n, weg?}}}` (`code`, `teilen`, `fr` stammen aus dem alten Freundesystem)
  - Öffentliches Profil `profile/<uid>` = `{name, level, titel, xp, tage:{<datum>: XP, letzte 7 Tage}, serie, pr:{<prüfung>: %}, stempel, ziel, t, datum}` (nur ganze Zahlen, die Regeln prüfen Felder und Typen)
  - Freundschaft `freundschaften/<von>_<an>` = `{von, an, t}`. Alte Karten `karten/<code>` werden beim Übernehmen auf `{uid, name, t}` gekürzt und 60 Tage danach gelöscht.
  - Tageswerte stehen pro Gerät und werden beim Abgleich zusammengeführt. `reset`/`vreset` verhindern, dass ein zurückgesetzter Stand von einem anderen Gerät zurückkommt.

## Grundlage für das Klausurformat
- **BW-A:** Moodle-FAQ „Worin besteht die Klausur?“ (Sb1 und Sb2, gelesen 30./31.10.2026): eKlausur, 90 Minuten, 50 Multiple-Choice-Fragen (25 Sb1, 25 Sb2) aus einem Fragenpool, genau eine Antwort richtig. Die Sb1-FAQ nennt 5 Antwortmöglichkeiten, die Sb2-FAQ 4. Folie 30 der ersten Sb1-Vorlesung nannte noch ca. 20 Fragen je Teil. Eine Bestehensgrenze steht in den Unterlagen nicht.
- **FW1:** „Schriftliche Klausur (größtenteils multiple choice)“, Mi 17.02.2027, 14–16 Uhr (V1, F13–14). Beispielaufgabe in V3, F51. Fotos eines alten Klausurbogens (inoffiziell, Kreuze ungeprüft) zeigen „Kreuzen Sie alle zutreffenden Aussagen an“ zu konkreten Beispielen und Aussagen mit wahr/falsch.
- **FD1:** 90 Minuten am 11.02.2027, eventuell verlegt (V3, F2). Das Aufgabenformat steht in den Folien nicht.
- **Sb1-Selbsttests** (Moodle, alle 7 gelesen am 10.11.2026): zeigen Inhalte und Denkweise, aber nicht das Klausurformat.

## Recherche (Belege für die Lernlogik)
- **Dunlosky et al. (2013):** Selbsttesten und verteiltes Wiederholen wirken am besten, Wiederlesen und Markieren wenig. [APS](https://www.psychologicalscience.org/news/releases/which-study-strategies-make-the-grade.html)
- **Successive Relearning** (Rawson, Dunlosky & Sciartelli, 2013): erst dreimal richtig abrufen, dann verteilt wiederholen. [retrievalpractice.org](https://www.retrievalpractice.org/archive/2018/successive-relearning)
- **Butler, Karpicke & Roediger (2008):** Rückmeldung hilft besonders bei richtigen, aber unsicheren Antworten. [Abstract](https://profiles.wustl.edu/en/publications/correcting-a-metacognitive-error-feedback-increases-retention-of-/)
- **Learning Scientists (2018):** Erst selbst erinnern, dann Multiple Choice. [Artikel](https://www.learningscientists.org/blog/2018/9/27-1)
- **Sailer & Homner (2020), Metaanalyse zu Gamification:** kleine bis mittlere Effekte auf Lernen (g = .49), Motivation (.36) und Verhalten (.25). Deshalb Punkte, Serie und Stempel, aber alles hängt am echten Abruf.
- **Duolingo (Yu, 2020, Firmenblog):** Eine Serie hält besser, wenn schon eine Lektion am Tag reicht. Deshalb ist die Serie vom Tagesziel getrennt.
- **Prüfungsordnung:** Anhang II Bildungswissenschaften L1 (UniReport 26.09.2023): BW-A ist eine Klausur (i. d. R. 90 Minuten), Voraussetzung ist das Online-Tutorium. [PDF](https://www.fb03.uni-frankfurt.de/143005157/Bildungswissenschaften_L1_2023_26_09.pdf)

## Offen
- **Regel für Fragen (Fabian, 11.11.):** Keine Fragen zum Aufbau von Folie oder Vorlesung und kein Organisatorisches (Module, Fachbereiche, CP, Termine). Maßstab: aus Verständnis beantwortbar und für Klausur oder Beruf nützlich.
- **Karteikarten didaktisch überarbeiten** (Auftrag 12.11.): Grundbegriffe zuerst, Fachbegriffe einführen, Abkürzungen beim ersten Auftreten ausschreiben. Für neue Einheiten steht die Abkürzungsregel seit 5.18 im Auftrag der Lernpfad-Automatik.
- **Sb2 nachgeholt (17.11.):** Einheiten 5 „Bildung“ (Hummrich) und 6 „Politische Bildung“ (Becker) sind automatisch erstellt und online. Die Prüfung `entsprichtWirklich` hat beide Male eine falsche Einordnung des Modells abgefangen.
- **Mathe (G1 Arithmetik):** KI-Teil mit 5.20 fertig (siehe „Lernpfad-Automatik“). Wirkt, sobald das neue Code.gs im Google-Skript steht und die Web-App neu bereitgestellt ist; danach „Neue Vorlesungen“ einmal starten (`github_starten`). Noch offen: eigener Bereich in der App mit Einheiten (Wunsch 17.11.).
- **Mein Tag (5.19) fertig gebaut,** wartet auf Fabians einmalige Freigabe im Google-Skript (siehe Abschnitt „Mein Tag“) und die neue Version der Web-App.
- **Apple (Wunsch 17.11., „egal wie“):** Für iCloud-Erinnerungen gibt es keine Schnittstelle für Server, Erinnerungen laufen seit iOS 13 auch nicht mehr über CalDAV. Weg: ein Kurzbefehl auf dem iPhone (App „Kurzbefehle“, persönliche Automation, z. B. morgens) holt die offenen Abgaben von der Web-App und legt sie als Erinnerungen an; Abgehaktes meldet er zurück. Braucht im Skript einen eigenen Schlüssel nur für Abgaben (Fabian kopiert ihn in Mein Tag, nie in den Chat). Kalender: Google-Konto in der iPhone-Kalender-App. Noch nicht gebaut.
- **n8n (Frage 17.11.):** nicht nötig. Abläufe laufen kostenlos über GitHub Actions, das Google-Skript und Netlify. n8n in der Cloud kostet ab etwa 20 € im Monat, selbst betrieben braucht es einen eigenen Server.
- **Optional:** GitHub-Geheimnis `OPENROUTER_API_KEY` (Ersatzmodelle für Lernpfad und Agent). Schlüssel „KI-Zentrale“ hat mehr Rechte als nötig und kein Ablaufdatum.
- **Möglich, falls Anmeldungen am Handy trotzdem hängen:** `signInWithRedirect` mit eigener Anmelde-Domain (Netlify leitet `/__/auth/*` an firebaseapp.com weiter). Dafür muss Fabian in der Google Cloud die Weiterleitungs-Adresse ergänzen.
- **Später:** Recap pro Folie (Wunsch, Zukunftsmusik), FD1-Klausurformat im Tutorium klären.

## Änderungsprotokoll
- **09.11.2026 · Version 1:** Probeklausur BW-A, Üben, Wiederholen mit Fälligkeit, Speicherung im Konto. 58 Fragen.
- **10.11.2026 · Version 2:** Prüfungen als Einstieg, Karteikarten nach Successive Relearning, Recaps, „Geraten?“, Zurücksetzen.
- **10.11.2026 · Version 3:** Website auf Netlify, Speicher-Adapter (Claude, Firebase, Browser).
- **10.11.2026 · Version 4:** Firebase aktiv (Firestore Frankfurt, Regeln, Google-Anmeldung), live geprüft.
- **11.11.2026 · Version 5:** App neu gebaut.
  - Neues Aussehen (Schulheft/Tafel), Lernpfad mit Lektionen, fünf Aufgabentypen, Grafiken in Recaps, Punkte, Serie, Joker, Tagesziel, Level, Stempel, Tagesaufgabe.
  - Neuer Aufbau der Quellen (`src/app`, `src/inhalt`), Speicher-Dokument `profil`, Abgleich zwischen Geräten ohne Überschreiben.
  - FW1 als Modul: V1–V3 mit 63 Karten, 42 Aussagen, 40 Fragen, 3 Reihenfolgen.
  - Getestet (`test5.js`, rund 60 Punkte) und an beiden Orten veröffentlicht, live geprüft (`live_check5.js`).
- **11.11.2026 · Version 5.1 (Inhalte BW-A):**
  - BW-A Sb1 V1–V4 und Sb2 V1–V4 neu geschrieben: Klausurformat (Sb1 fünf, Sb2 vier Antworten, je eine richtig), Fallbeispiele mit Namen, Inhalte der Sb1-Selbsttests, dazu Karten (mit Zuordnen), Wahr/Falsch, Reihenfolgen und Recaps mit Grafiken.
  - Alte Fragen mit gleichem Inhalt behalten ihre ID. Entfallen ist nur `sb1-v1-02`.
  - Silbentrennung in Grafiken (Sprache `de`), breite Tabelle in Sb2 V4 als Vergleich.
  - Getestet, Claude-App (Version 7) und Netlify veröffentlicht, live geprüft.
- **11.11.2026 · Version 5.2 (Inhalte FW1 und FD1):**
  - FW1 V4 (Silbe, Sonorität) und V5 (Graphematik) neu, mit Aufgaben vom alten Klausurbogen. FW1 jetzt 68 Fragen, 107 Karten, 69 Aussagen.
  - FD1 V1–V4 mit Karten, Fragen und Aussagen (33/53/30), Recaps mit Grafiken (Mehrebenenmodell, Leseflüssigkeit).
  - Getestet (65 Prüfpunkte), Claude-App und Netlify veröffentlicht.
- **11.11.2026 · Version 5.3 (Name und Freunde):**
  - Name beim Start und im Profil, die Figur spricht einen damit an. Neuer Tab „Freunde“ mit Wochenliste, Code, Einladungslink, Teilen-Schalter.
  - Neue Regeln in `src/firestore.rules` (Karten nur mit Code lesbar, nicht auflistbar, nur vom Besitzer schreibbar). Veröffentlichen muss Fabian sie selbst.
  - Test mit nachgebautem Firebase: Teilen, falscher Code, Hinzufügen, Teilen aus, Entfernen, Einladungslink (82 Prüfpunkte). Claude-App (Version 9) und Netlify veröffentlicht.
  - Die zwei alten Netlify-Deploys sind gelöscht (Permalinks geben 404).
- **12.11.2026 · Version 5.4:**
  - Fabian hat die Freunde-Regeln in Firebase veröffentlicht (11.11., 23:23 Uhr). Claude darf Zugriffsregeln nicht selbst ändern (Sicherheitssperre), neue Regeln veröffentlicht immer Fabian.
  - „Aktualisieren“ im Freunde-Tab holt jetzt den eigenen Stand von allen Geräten, schreibt die eigene Karte neu, lädt die Freund:innen und gibt eine Rückmeldung (vorher passierte ohne Freund:innen nichts).
  - Erfolge: Die 6 Kacheln stehen jetzt 3 × 2 (am Handy 2 × 3), vorher stand eine allein in der zweiten Reihe.
  - Getestet (85 Prüfpunkte).
- **12.11.2026 · Version 5.5 (Fragen-Audit):** 28 organisatorische Aufgaben entfernt (Sb1 V1, Sb2 V1, FD1 V1, `fw1-v1-r01`), IDs in den Dateien als entfallen vermerkt. Recaps der Einführungen ohne Modul- und Semesterpläne.
- **12.11.2026 · Version 5.6 (Entwicklungsauftrag, Sitzung 1):**
  - Login: Ursache gemessen (SDK erst beim Tippen geladen, Safari blockierte das Fenster), SDK auf der eigenen Seite, `modulepreload`, Anmeldung gleich vorbereitet, Hinweis bei App-Browsern, „tippe noch einmal“ statt Fehler.
  - Freunde neu: öffentliche Profile, gegenseitige Freundschaften ohne Bestätigung, globale Rangliste, privat-Schalter, Übernahme der alten Codes. Neue Regeln in `src/firestore.rules`.
  - Häkchen nicht mehr gedreht, Level-up-Fenster, Vokaltrapez nach FW1 V2 F43–45 (17 statt 15 Vokale, sieben Höhenstufen), Kürzel ausgeschrieben, Silbentrennung, Layout-Prüfung `layout_qa.js` (alles sauber).
  - Getestet (`test5.js` 112 Prüfpunkte), Claude-App Version 13, Netlify (Deploy `6af623e3`, wegen Netlify-Fehler als Entwurf über die eigene Schnittstelle), live geprüft.
- **13.11.2026 · Version 5.6.1:**
  - Fabian hat die neuen Firestore-Regeln veröffentlicht, der Freunde-Tab lädt.
  - Sichtbar ist jetzt für alle der Standard. Version 5.6 hatte Konten privat gestellt, die im alten System „Teilen“ einmal ausgeschaltet hatten. Das wird beim nächsten Anmelden einmal zurückgenommen (mit erneutem Hinweis). Wer selbst auf privat gestellt hat, bleibt privat.
  - BW-A Sb2 mit Moodle abgeglichen: Reihenfolge stimmt, Daten ergänzt, Moodle-Zählung unter der Zusammenfassung. Zwei neue Vorlesungen auf Moodle gefunden (siehe „Stand der Inhalte“).
  - Getestet (112 Prüfpunkte, Layout ohne Funde), Netlify (Deploy `6af62d1a`) und Claude-App veröffentlicht, live geprüft.
- **12.11.2026 · Version 5.6.2:** Karteikarten gezielt verbessert (Sb2 V1 k01–k09 ohne nackte Zahlen, Sb1 V4 Reihenfolge, Sb2 V2/V3, FD1 V3 ZLT-II). Nur auf Netlify (Deploy `6af62eaf`).
- **15./16.11.2026 · Version 5.7 (KI-Chat):** KI-Zentrale als Netlify-Funktion (Anmeldung über Firebase-Token, Suche in den Unterlagen, Gemini + Groq, Ausweichen bei Limit oder Ausfall, Prüfer aus anderer Modellfamilie, Rat). Reiter „KI“ mit Quellen, Modi und Verlauf. Offen für alle Angemeldeten (ohne Gemini, mit Mengengrenze). 5.7.1/5.7.2: Lernstand nur bei Planungsfragen, Gründlich immer mit Prüfer.
- **16.11.2026 · Version 5.8 (Werkstatt):** Bereich „Website“ für Fabian mit Wissen aus Bauplan und Dateiköpfen, Aufträge zum Kopieren, Codeblöcke. Kern Stand 4: GPT-OSS 120B für schwere Fragen, keine Begrüßung und kein Datum in Antworten, Qwen statt Llama, 30-s-Grenze berücksichtigt. Getestet (KI-Kern 109, `test5.js` 112, KI-Layout ohne Funde), Netlify (Deploy `6afaaaad`), live geprüft (Lernen und Werkstatt mit echten Modellen).
- **16.11.2026 · Version 5.9 (gebaut, noch nicht live):** Bereich „Allgemein“ (persönlicher Assistent mit Websuche), Gedächtnis als Wissensnetz (Firestore, Netzbild), GitHub-Anbindung (`repo`, `auftrag`). Getestet: KI-Kern 128, `test5.js` 112, KI-Layout (mit Allgemein und Gedächtnis) ohne Funde.
- **16.11.2026 · Version 5.10 (gebaut, noch nicht live):** Erweiterungen mit Function Calling, Werkstatt liest Code, Programmier-Agent für GitHub Actions mit Leitplanken, Steuerung der Änderungen im KI-Chat (Übernehmen, Nachbessern, Verwerfen), Veröffentlichen über GitHub Actions statt Browser. Getestet: KI-Kern 150, Agent 8, KI-Layout ohne Funde.
- **16.11.2026 · Version 5.11 (live, Deploy `6afb2645`, enthält 5.9 und 5.10):** Selbst denken und Transfer (Anforderungsbereiche II und III), Suche je Teilfrage, Prüfer prüft fachlich, Prüfstand. Getestet: KI-Kern 160, Agent 8, `test5.js` 112, KI-Layout ohne Funde.
- **16.11.2026 · Version 5.11.1:** Schritt `repo` nimmt große Anfragen (bis 4,5 MB, nur dieser Schritt) und Pfade mit Punkt (`.github/…`, `.gitignore`). Live (Deploy `6afb27d8`).
- **16.11.2026 · Version 5.11.2:** GitHub-Fehler nennen HTTP-Status und Grund (`github-fehlt` bei 404: der Schlüssel sieht das Repository nicht). Live (Deploy `6afb28e8`). Befund: Schlüssel „KI-Zentrale“ hat keinen Zugriff auf `klausurtrainer` → Fabian stellt „Repository access“ und Rechte (Contents, Issues, Pull requests, Workflows: Read and write) ein.
- **16.11.2026 · Version 5.11.3:** Prüfstand live: 5 von 6 richtig. Fehler bei „Die Türme, auf den Türmen, der Turm, des Turms: Wie viele verschiedene Wörter?“ (Antwort nur „ein Wort“, ohne Wortform, syntaktisches Wort und Lexem zu unterscheiden; Zentrale hatte afb 1 gesetzt, daher schnelles Modell). Behoben: Aufgabenwörter im Wortlaut heben die Einstufung auch nach der Zentrale an (nur nach oben), neue Regel „mehrdeutige Begriffe unterscheiden“ für Antwort und Prüfer. Getestet: KI-Kern 163. Schlüssel „KI-Zentrale“: Repository freigegeben, Rechte Contents/Issues/Pull requests auf „Read and write“ (stellt Fabian ein).
- **16.11.2026 · Version 5.12:** Studium-Abruf (Moodle und OLAT → Drive › Studium › Eingang, Google Apps Script) und OLAT-Hilfe in der KI-Funktion (`olat-liste`, Test `tests/olat_test.mjs` 9 Prüfungen, in `tests/ci.sh`). Live (Deploy `6afb302d`).
- **16.11.2026 · Version 5.12.1–5.12.5:** OLAT-Hilfe mit Diagnose (Antwortcodes, Ordner, Proben mit verschiedenen WebDAV-Programmen). Live (Deploy `6afb357c`). Studium-Abruf für Moodle eingerichtet und automatisch.
- **16.11.2026 · Version 5.13:** Lernpfad-Automatik (neue Vorlesungsfolien → Einheit, siehe eigener Abschnitt; Web-App im Studium-Abruf mit OIDC-Anmeldung, ohne Schlüssel). KI-Chat mit einem Eingabefeld (Bereich und Gründlichkeit automatisch, Einstellungen-Knopf), Werkstatt entscheidet Details selbst, eigener Website-Prüfer, leere Quellen weg. OLAT über die Chrome-Erweiterung Studium-Helfer (erster Lauf: 11 Dateien), alte WebDAV-Hilfe entfernt. Schritt `repo` kann Dateien löschen (`loeschen`). Getestet: KI-Kern 166, OLAT-Helfer 6, Abruf-Web-App 10, Lernpfad 28, `test5.js`, Layout und KI-Layout (mit Bereichswahl) ohne Funde. Erstes Veröffentlichen über GitHub Actions am 16.11. (Lauf 3, Deploy „GitHub a4dce96“, live geprüft).
- **17.11.2026 · Version 5.14:** Claude-Anschluss (MCP-Server mit OAuth, sieben Werkzeuge, siehe eigener Abschnitt). Lernpfad-Automatik, erster Lauf: vier Einheiten gebaut (Bildungswissenschaften Sb1 5, Sb2 5, Literaturdidaktik 5, Sprachwissenschaft 6), aber verworfen, weil zwei Tests an den alten Inhaltsstand gebunden waren (Suche im KI-Kern, Zahl der FW1-Einheiten). Behoben, dazu Prüfer-Kennungen tolerant. Abruf-Web-App-Test mit 12 Prüfungen. Werkstatt-Wissen umfasst jetzt auch `netlify/functions/mcp` und `werkzeug/`.
- **17.11.2026 · Version 5.14.1:** Lernpfad-Automatik, zweiter Lauf: vier Einheiten, alle Aufgaben vom Prüfer bestätigt, aber verworfen, weil die Layout-Prüfung in Sb1 Sitzung 5 eine Tabelle fand, bei der „Differenzierungsform“ bei 360 px aus der Zelle ragte. Behoben: Markdown-Tabellen in automatischen Überblicken werden zur Grafik `matrix` (Spalten nie schmaler als das längste Wort, auf dem Handy seitlich scrollbar). Lernpfad-Test 30 Prüfungen.
- **17.11.2026 · Version 5.15:** Claude-Anschluss mit drei GitHub-Werkzeugen (siehe Abschnitt Claude-Anschluss), Test 36 Prüfungen. Skill „ki-zentrale-nutzen“ (in Claude gespeichert): Claude sucht zuerst mit `projekt_suchen` und `unterlagen_suchen` und gibt Massenarbeit an die Gratis-Modelle ab. Abläufe: „Prüfen und veröffentlichen“ baut immer den neuesten Stand von main, der Lernpfad baut nach dem Zusammenführen neu, damit kein wartender Lauf neuere Stände zurückdreht. GitHub Models (Gratis-Modelle von GitHub) gibt es seit Juli 2026 nicht mehr.
- **17.11.2026 · Version 5.16:** Gedächtnis als drehbares 3D-Netz mit Pfad (siehe Abschnitt Gedächtnis). Claude hat eine Projektkarte ins Gedächtnis geschrieben (33 Knoten, 47 Kanten: App, KI-Zentrale, Abläufe, Dienste, Fächer, Fabians Regeln), damit jede Sitzung über `gedaechtnis_suchen` einen Einstieg hat. KI-Layout ohne Funde.
- **17.11.2026 · Version 5.16.1:** Lernpfad-Automatik, Ergebnis der ersten Läufe: Sb1 Sitzung 5 und Literaturdidaktik Sitzung 5 sind online, „Neu_BWA_Bildung“ entspricht Sb2 Vorlesung 1, EV5 hat dieselben Folien wie Vorlesung 5, zwei Tutorien sind im KI-Material. Sprachwissenschaft Vorlesung 6 scheiterte, weil das Gemini-Tageskontingent leer war und Groq die großen Anfragen ablehnt (HTTP 413), und wurde danach nicht mehr versucht (drei Fehlversuche, davon zwei durch Tests, die nicht an der Einheit lagen). Behoben: Ausgelastete Modelle zählen nicht als Fehlversuch und beenden den Lauf, nach drei Fehlversuchen gibt es alle 6 Stunden einen neuen Versuch (`darfVersuchen`, `zaehltAlsVersuch`). OpenRouter ist in der KI-Zentrale eingerichtet (Schlüssel bei Netlify). Lernpfad-Test 33 Prüfungen.
- **17.11.2026 · Version 5.17:** Vokaltrapez wie Folie 45 (IPA-Tabelle mit Punkten und Linien, Zungenlage oben, Zungenhöhe rechts, deutsche Vokale farbig, übrige IPA-Vokale grau; Hinweis auf die unterschiedliche Einordnung von [a] in Folie 45 und Tutorium 1). Neuer Grafik-Typ `vokaltrapez`, `feld` mit `form: trapez` nutzt ihn automatisch.
- **17.11.2026 · Version 5.18 (Gesamtprüfung):**
  - Offline-Hilfe `sw.js` (Seite und Lerndaten zuerst aus dem Netz, ohne Netz aus dem Speicher; Live-Prüfung startet die App offline). Neue Lerndaten lädt die offene App beim Zurückkommen still nach, eine neue App-Version lädt neu (nicht während Lektion, Klausur oder KI-Antwort). `index.json` hat dafür die Kennungen `app` und `daten`.
  - Claude-Anschluss: `repo_stand`, `repo_lesen`, `repo_aendern` (Änderungen ohne PC und Browser).
  - Lernpfad: Einordnung „entspricht Vorlesung N“ nur mit passenden Folien (Fehler Sb2 „Bildung“), Abkürzungen ausschreiben, OpenRouter als dritter Ersatz. Agent: OpenRouter als Ersatz.
  - Barrierefreiheit (axe): Überschriften im Überblick als h2, Wochenchart als Gruppe statt Bild. Altes CSS des 2D-Gedächtnisses entfernt. Ladefehler mit Knopf „Neu laden“. `pending` wird als „wartet“ angezeigt.
  - 5.18.1: Agenten-Test läuft in der Prüfung ohne die Geheimnisse der Abläufe (versuchte sonst eine echte Netlify-Vorschau). 5.18.2: alte Einordnungen „entspricht“ einmal nachprüfen (Feld `stufe: 2` an neuen Einträgen).
  - README und Bauplan auf den heutigen Ablauf gebracht (Repository als Quelle, Veröffentlichen über GitHub Actions). Agenten-Test läuft jetzt in `ci.sh` mit.
- **17.11.2026 · Version 5.19:** „Mein Tag“ (persönliches Dashboard: Termine, Erinnerung eintragen, ungelesene Mails, neue Dateien im Eingang, Suche in Drive) über das Google-Skript mit Firebase-Ausweis, nur für Fabian. Skript mit fester Rechteliste (`appsscript.json`, Gmail nur lesend). Sb2-Einheit 5 heißt jetzt „Bildung“ (Modell hatte „Bildung und Innovation“ und das Datum einer Ankündigung übernommen). Erste Änderungen ohne PC mit `repo_aendern`.
- **17.11.2026 · Version 5.20:** Mathe (G1 Arithmetik) für die KI: Vorlesungen, Aufgabenblätter und Lösungsskizzen kommen ohne Modell ins KI-Material (`nurKiArt`, `uebungsNr`, `titelAus`, `nurMaterial` in `neu.mjs`), Modul `g1-ari` in `ki_material.py`, Art `u` (Übung) in der Suche und in den Quellenangaben (`kern.mjs`). Aufgaben-Folien werden nicht mehr abgewertet, wenn nach einer Übung oder einem Tutorium gefragt ist. Google-Skript: `G1 Arithmetik` in `LERNPFAD_FAECHER`, Ordner `Übungen`. Tests: `vorlesung_test.mjs` (38), `ki_kern_test.mjs` (170).
- **17.11.2026 · Version 5.21:** „Mein Tag“ zeigt ganz oben die Abgaben mit Haken (Moodle-Aufgaben mit Fälligkeit und Abgabestatus, eigene Fristen, Abhaken auf allen Geräten, siehe Abschnitt „Mein Tag“), die Startkarte die nächste offene Abgabe. Farbe für Arithmetik (`fach-g1`). Mathe-Material: Dateien mit Jahreszahl im Namen gelten als Literatur und bleiben weg (wie bei den anderen Fächern). Tests: `abruf_test.mjs` (39), `tag_test.js` (Abgaben-Ablauf, Layout 360/390/1280 hell und dunkel).
- **18.11.2026 · Version 5.22:** Drive-Wissen für die KI (eigener Abschnitt): alle Dateien aus Drive › Studium, auch Literatur, nur für Fabian. Abgaben zusätzlich als ganztägige Termine im Google-Kalender und damit auf dem iPhone (Erinnerung am Vortag 9 Uhr). Moodle-Abgaben kommen wieder an (Zugang aus den Nutzer-Eigenschaften), dazu Fristen aus der Moodle-Zeitleiste. Web-App Version 4. Tests: `abruf_test.mjs` (48), `ki_kern_test.mjs` (173), `wissen_test.mjs` (10).
- **18.11.2026 · Version 5.23:** KI klüger nach Fabians Mathe-Chat: Prüfer sieht beim Lernen das Gespräch, Regeln für saubere Rechenwege und Beispiele mit Übertrag, Hinweise am Satzende und eingeklappt, Korrektur mit Ausweichen. Gedächtnis mit Stärke wie im Gehirn (Kanten werden durch Benutzen stärker, Auszug folgt starken Wegen, neue Typen Ordner, Datei, Regel), Claude-Werkzeug `gedaechtnis_weg`. Ordnerstruktur von Studium und die Abgabe-Wege stehen im Gedächtnis. Tests: `ki_kern_test.mjs` (176), `anschluss_test.mjs` (49).
- **18.11.2026 · Version 5.24:** Neues Design (hell wie Apple, dunkel wie SpaceX, siehe „Aussehen“): Systemschrift statt Fredoka und Figtree, flache Bausteine ohne 3D-Kanten, Glasleisten, Pillen-Knöpfe, echtes Schwarz im Dunkelmodus. Live-Prüfung prüft die neue Schrift. Layout, KI-Layout und Mein Tag ohne Funde. Plugins „frontend-design“ und „Design“ (Anthropic) installiert.
