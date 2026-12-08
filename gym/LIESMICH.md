# Kraftbuch – Gym-Tagebuch (eigene Website)

**Stand:** 08.12.2026 · Version 3.27 (Bankdrücken als Video, siehe „Ab 3.27“; 3.26: App-Gefühl wie eine native App, Profil statt Aktivität, siehe „Ab 3.26“; 3.24 ruhigeres Design, siehe „Ab 3.24“; 3.23 Essen mit Foto, siehe „Ab 3.23“; 3.22 Guide vom 07.12. abends, siehe „Ab 3.22“ und „Ab 3.21“; 3.20 Guide-Wünsche vom 07.12.; 3.19 Guide-Wünsche vom 05.12.; 3.17 Wünsche aus Fabians Guide; davor 3.10: KI-Rückmeldung zum Plan, nur auf Grundlage der Studien im Kraftbuch; 3.9 Plan: beim Erstellen verschieben, Sätze ändern, Supersätze; „Mein Plan“ zeigt alle Tage und ist immer erreichbar; 3.8 Varianten: Übungen, die sich nur im Gerät unterscheiden, stehen einmal in der Liste, die Variante wählt man in der Übung, im Training und in der Vorlage; 3.7 Freunde: Wochenstand von Freund:innen unter Fortschritt › Freunde, Einladungslink, braucht die Regel „gym“ in `src/firestore.rules`, die Fabian veröffentlicht; 3.6: Bewegung und Tippen wie in einer App, alle Übungen in der Liste, Muskelgruppen am PC anklickbar, Reserve-Knöpfe am Handy repariert, Supersatz mit frei gewählter Übung, Plan fragt nur noch Tage und Dauer, „Dips mit Zusatzgewicht“ ausgeblendet; davor 3.5: deutsche Namen für die Übungen über `gym/werkzeug/namen.mjs` und `namen_de.json`)

## Was die App kann
- **Training:** leer oder aus einer Vorlage starten (Push, Pull, Beine sind vorbereitet). Je Übung eine Satztabelle: Satz, Vorher (letztes Mal, Tippen übernimmt), kg, Wdh, Haken. Leere Felder zeigen einen Vorschlag (nach einem fertigen Satz dessen Gewicht, sonst die Empfehlung, sonst der gleiche Satz vom letzten Mal); ein Haken ohne Eingabe übernimmt ihn. Satzart durch Tippen auf die Nummer: normal, Aufwärmen (A, zählt nicht), Drop (D), bis zum Versagen (V).
- **Pause:** startet nach jedem Haken (Vorlage, Übungsmenü oder Einstellung), −15/+15/Weiter, Ton und Vibration am Ende (iPhone ohne Vibration). Rechnet mit der Endzeit, stimmt also auch nach dem Sperren.
- **Rekorde:** Gewicht, geschätztes Maximum (Epley: kg × (1 + Wdh/30)), Satzvolumen; erst ab dem zweiten Training mit der Übung, sofort mit Ton und Marke.
- **Empfehlung (doppelte Progression):** Hat das letzte Training alle Arbeitssätze mit der Zielzahl geschafft, schlägt die App +2,5 kg vor (Kurzhanteln +2 kg, Körpergewicht +1 bis 2 Wdh), sonst gleiches Gewicht.
- **Verlauf** mit Dauer, Volumen und Rekorden, Training ansehen, nochmal so trainieren, als Vorlage speichern, löschen.
- **Übungen:** 49 eingebaute (Gruppe, Gerät) und eigene; je Übung Rekorde, Kurve (Maximum, Gewicht, Volumen) und letzte Trainings.
- **Mehr:** Google-Anmeldung, Standardpause, Gewichtssprung, Zahlen, Sicherung als Datei (speichern und laden, wird zusammengeführt).
- **Ab 2.0 (nach dem Vorbild von MacroFactor, ohne Ernährung):** Gestaltung wie der Prüfungstrainer (Himmel mit wandernden Lichtern, Glaskarten, schwebende Reiterleiste, farbige Kacheln). **Plan erstellen** aus Ziel (Muskelaufbau, Kraft, beides), 2 bis 6 Tagen, 45 bis 90 Minuten, Erfahrung und Ausstattung (Fitnessstudio oder Kurzhanteln zu Hause): Ganzkörper, Ober- und Unterkörper oder Push, Pull, Beine mit Wiederholungsbereichen, Pausen und Sätzen pro Muskel und Woche; das nächste Training steht oben und rückt nach jedem Training weiter. **Wiederholungsbereiche** (zum Beispiel 8 bis 12): erst mehr Wiederholungen, wenn alle Sätze oben angekommen sind, mehr Gewicht. **Reserve** nach jedem Satz (wie viele Wiederholungen noch gegangen wären, abschaltbar), bei viel Reserve doppelter Gewichtssprung. **Übungsmenü** mit Wiederholungsbereich, Scheibenrechner (Farben der Hantelscheiben, Stange 20, 15 oder 10 kg), Aufwärmsätzen (etwa 40, 60, 80 Prozent) und Übung tauschen. **Fortschritt** statt Verlauf: Trainings dieser Woche, Wochen in Folge, Rekorde, Arbeitssätze pro Woche, Sätze pro Muskel (14 Muskeln, Hilfsmuskel halb), Kraftkurven, Körpergewicht mit geglättetem Trend, darunter der Verlauf.
- **Übungskatalog und Bilder (ab 3.0):** 708 Übungen mit einheitlichen Illustrationen, Anleitung und Tipps von RepDB (fester Stand f12da458, `gym/werkzeug/katalog.py`, Lizenz: sichtbarer Vermerk „Exercise data by RepDB (repdb.co)“ in „Mehr“, nicht als Datensatz weitergeben, Bilder nur verkleinern, keine KI-Bearbeitung der Bilder). Die 50 alten Kennungen bleiben. „Verlauf“ statt Start und Ende kommt später. Ab 2.2 bis 2.7: Neuladen bleibt auf der Seite, Satzart in Worten, Pause je Übung, Richtwert je Muskel, Rückmeldung nach dem Training und zum Plan, Plan anpassen, Ziehen zum Sortieren, Apple Health über Kurzbefehle.
- **Früher (2.1 bis 2.7):** zu jeder der 50 Übungen ein Start- und ein Endfoto aus free-exercise-db (gemeinfrei, Fabian hat das Laden freigegeben). Zuordnung in `gym/bilder.json`; `bauen.py` lädt beim Bauen, prüft die Bilder und speichert sie verkleinert als WebP (Vorschau 112 Pixel, Clip bis 720 Pixel). In der Übung laufen die beiden Fotos abwechselnd wie ein kurzer Clip, in Listen und im Training steht die Vorschau.
- **Studien (ab 1.1):** Metaanalysen zu Kraft und Muskelaufbau, verständlich auf Deutsch (Kernaussage, Ergebnis, „Für dein Training“, Grenzen, Link zu PubMed und Verlag), nach Thema und mit Suche. Wege aus „Mehr“ (Satzpausen, Trainingsvolumen mit Arbeitssätzen pro Muskelgruppe der letzten 7 Tage).

## Technik
- Eine HTML-Datei aus `gym/src/` (`10-kern.js` Daten, Rechnen, Speichern, Abgleich · `20-training.js` · `30-ansichten.js` · `40-start.js` · `stil.css` · `rumpf.html`), gebaut von `python3 gym/bauen.py` nach `gym/website/` (mit App-Symbolen aus Pillow, Offline-Hilfe `sw.js`, `_headers`, Firebase-Bausteine 12.19.0 und `cloud.json` aus dem Klausurtrainer).
- Daten im Browser (`kb-db`, laufendes Training `kb-aktiv`). Jedes Element hat `id` und `t`; Gelöschtes bleibt als `weg: true`, damit es auf andere Geräte kommt (`mische`: neuere Angabe gewinnt).
- **Abgleich:** gleiches Firebase-Projekt wie der Klausurtrainer, Dokumente `nutzer/<uid>/daten/gym-stamm` (eigene Übungen, Vorlagen, Einstellungen, Liste der Monate) und `gym-t-JJJJ-MM` (Trainings eines Monats). Die bestehenden Firestore-Regeln erlauben das schon (eigene Dokumente unter `daten`). Die Adresse ist in Firebase als autorisierte Domain für die Google-Anmeldung eingetragen.
- Design „Kreide und Eisen“: hell wie Kreide, dunkel wie Eisen, Farben der Hantelscheiben für Muskelgruppen, Zahlen in gleicher Breite.
- Tests: `node gym/tests/gym_test.js` (eigener kleiner Server auf Port 8790; Ablauf auf 390 px, Layout auf 360/1280 px hell und dunkel, Studien mit festen Testdaten), `node gym/tests/studien_test.mjs` (Automatik ohne Netz), nach dem Veröffentlichen `node gym/tests/live_check.js <Adresse>` (echte Seite ohne Fehler, Offline-Hilfe, Studien, interne Dateien nicht erreichbar).
- **Studien-Automatik:** `gym/studien/quellen.json` (Themen, Kernliste mit PubMed-Nummern, Suchanfrage), `gym/werkzeug/studien.mjs`, Ergebnis `gym/studien/studien.json` (schreibt nur der Ablauf, nicht von Hand überschreiben). Bei jedem Lauf fehlende Kernarbeiten, montags zusätzlich neue Metaanalysen der letzten Wochen (höchstens 6 pro Lauf). Gemini fasst den Abstract zusammen (Ersatz wie im Klausurtrainer), Cloudflare GPT-OSS prüft jede Zahl und Aussage gegen den Abstract, bei Fehlern einmal nachbessern, sonst später erneut (höchstens 3 Versuche). Unpassendes (Patienten, Kinder, Tiere, ohne Abstract) landet in `abgelehnt`.
- Der Klausurtrainer-Ablauf (`veroeffentlichen.yml`) läuft bei Änderungen nur unter `gym/` nicht.

## Ab 3.6: Bewegung und Tippen (Fabian: „Animationen und cleaner App-Look beim Tippen, optimiert fürs Handy als Web-App“)
- `render()` baut alles neu. Auftritte laufen deshalb nur bei einem Wechsel: `S.neuAnsicht` (Bildschirm, aus `zeige`), neuer Dialog, neue Pause und neuer Hinweis werden über den Vergleich mit dem letzten Stand erkannt (Klasse `rein` bzw. `neu`), der gerade abgehakte Satz über `S.frisch` (nur ein Durchgang). Nur mit `html.bewegt` (nicht in Tests, nicht bei reduzierter Bewegung).
- Tippen: alle Knöpfe geben nach (`:active`, auf dem iPhone dank leerem `touchstart`-Hörer), keine Textauswahl und kein Kontextmenü auf Bedienelementen, Fokusring nur mit Tastatur, kein Gummiband-Scrollen. Zahlenfelder markieren beim Antippen ihren Inhalt.
- Liste „Übungen“ und Auswahl: erst 80, beim Scrollen je 80 dazu (`mitMehr`, IntersectionObserver), bis alle da sind. Am PC (feiner Zeiger) brechen die Muskelgruppen um.

## Ab 3.7: Freunde (`gym/src/38-freunde.js`)
- Freundschaften wie im Klausurtrainer (`freundschaften/<von>_<an>`), Einladung über `…/#freund-<uid>` (nach der Anmeldung wird verbunden).
- Eigener Wochenstand in `gym/<uid>`: name, woche, saetze, serie, letztes {d, n}, rek (höchstens 5 Rekorde der letzten 14 Tage), t. Geschrieben nach jedem Abgleich, nur bei Änderung. Schalter in Mehr › Einstellungen („Freunde sehen meinen Wochenstand“, aus = Dokument gelöscht).
- Lesen dürfen nur die Person selbst und ihre Freund:innen (Regel `gym` mit `exists()` auf beide Richtungen der Freundschaft). Ohne veröffentlichte Regel zeigt die App „wird gerade eingerichtet“.
- Test: `gym_test.js` mit nachgebautem Firestore samt Regeln.

## Ab 3.8: Varianten (Fabian: „Scott-Curl und Langhantel-Scott-Curl doppeln sich, lieber in der Übung die Variante wählen“)
- `gym/werkzeug/katalog.py` bildet Gruppen aus RepDB-Kennungen ohne Geräte-Wörter (barbell-preacher-curl, db-preacher-curl → preacher-curl): 73 Gruppen mit 217 Übungen. Neue Felder `v` (Gruppe), `vt`/`vte` (Gerät als Knopftext), `vh` (Hauptvariante: eigene Übung von Kraftbuch 1 und 2, dann Kennung ohne Gerät, dann Langhantel), `vn`/`vne` (Name ohne Gerät für Listen).
- App: `VARIANTEN` (10-kern.js, gefüllt beim Laden des Katalogs), Listen zeigen je Gruppe nur die Hauptvariante mit „N Varianten“, die Suche findet auch Namen der Varianten (Bindestrich gleich Leerzeichen). Knöpfe zum Wählen (`variantenWahl`) in der Übung, auf der Übungskarte im Training (wie Tauschen) und in der Vorlage. Aus der Liste hinzugefügt wird die zuletzt trainierte Variante (`bevorzugteVariante`). Gespeicherte Trainings, Vorlagen und Rekorde behalten ihre Kennungen.
- Test: `gym_test.js` (Scott-Curl einmal in der Liste, Suche nach Variante, Wahl in Übung und Training, nächste Wahl).

## Ab 3.9: Plan besser bearbeiten und immer sehen (Fabians Wunsch)
- Plan erstellen (`gym/src/37-plan.js`): je Übung Pfeile zum Verschieben, − und + für die Sätze (1 bis 12) und „Supersatz“ mit der nächsten Übung (`supersatzUmschalten`, gleiche Regel wie in der Vorlage). Die Rückmeldung und die Sätze pro Muskel rechnen sofort neu.
- „Mein Plan“ (Ansicht `meinplan`, Knopf „Ganzer Plan“ auf der Karte „Als Nächstes“): alle Tage mit Übungen, Sätzen, Wiederholungen und Supersätzen, „Als Nächstes“ markiert. Je Tag „Bearbeiten“ (Vorlage, zurück zu Mein Plan), „Als Nächstes“ und „Starten“. Darunter Sätze pro Muskel und Woche und „Neuen Plan erstellen“.
- Test: `gym_test.js` (verschieben, Sätze, Supersatz, Übernehmen behält alles, Mein Plan).

## Ab 3.10: KI-Rückmeldung zum Plan (Fabian: „KI-Feedback für den Plan, wissenschaftlich fundiert“)
- In „Plan erstellen“ und „Mein Plan“ der Abschnitt „Rückmeldung der KI“ (`kiPlanTeil` in `37-plan.js`, nur angemeldet). Die App schickt den Plan (Tage, Übungen mit Gruppe, Sätzen, Wiederholungen, Pausen, Supersätzen), die Sätze pro Muskel und Woche und Tage und Dauer mit dem Firebase-Ausweis an die KI-Zentrale des Klausurtrainers (`/.netlify/functions/ki`, Schritt `trainingsplan`).
- Die KI-Zentrale lädt `studien.json` der Kraftbuch-Website (eine Stunde zwischengespeichert) und gibt sie dem Modell als einzige Grundlage, jede Empfehlung mit [S…]. Antwort: Gesamturteil, was gut ist, was man ändern könnte, die genannten Studien mit DOI. Ändert sich der Plan, verschwindet die alte Rückmeldung. Die App schickt die eingestellte Sprache mit, die Antwort steht in `translate="no"`, damit die Übersetzung sie nicht Wort für Wort verändert (3.10.1).
- Die KI-Zentrale erlaubt von der Kraftbuch-Adresse aus nur die Schritte `status` und `trainingsplan` (CORS in `netlify/functions/ki/ki.mjs`). Offener Zugang zählt zum Tageskontingent.
- Tests: `gym_test.js` (Anfrage, Anzeige, Plan geändert), `tests/ki_kern_test.mjs` (Studien als Grundlage, Zwischenspeicher, CORS).

## Ab 3.27: Bankdrücken als Video (Fabian 08.12.2026)
- Zeichnung und eigene 3D-Figur gefielen nicht, Runway-Video geht im Gratis-Tarif nicht. Fabian erzeugte das Video mit Gemini, zugeschnitten auf einen Durchgang (Absenken, kurz halten, hochdrücken), 536×480, stumm, 57 KB: `gym/media/bankdruecken.mp4`, `bauen.py` kopiert `media/` mit.
- `clipTeil` in `30-ansichten.js` zeigt für `bankdruecken` ein Video in Schleife (autoplay, stumm, playsinline, Tippen hält an). Andere Übungen behalten Bild mit Regler. Der Dienstprozess (`sw.js`) lässt .mp4 aus, weil Safari Bereichsanfragen schickt und der Speicher sie nicht ablegen kann.
- Der Speicher-Schlüssel des Dienstprozesses ist ein Hash der index.html, die neue Fassung wird also automatisch geladen.

## Ab 3.26: App-Gefühl (Fabian 08.12.2026: „fühlt sich auf dem iPhone nicht nach einer echten App an“, Vorbild Instagram, Strava, Apple Fitness)

- **Fünf Reiter:** Training, Fortschritt, Freunde, Übungen, Profil. Studien und Einstellungen (früher „Mehr“) stehen im Profil. Reiter erneut antippen: in einer Unterseite zurück zur Wurzel, sonst nach oben.
- **Scrollstelle überall:** jede Ansicht merkt sich Scrollstelle und Listenlänge (`S.tabPos`, sessionStorage `kb-pos`, auch nach dem Neuladen; Zurück-Stapel in `kb-stapel`). `scrollZu` scrollt nach, bis die Liste lang genug ist (höchstens 1,5 s).
- **Blätter:** Seite dahinter steht fest (`sperreSetzen`, Körper fixiert, wichtig fürs iPhone), Griff oben, nach unten ziehen schließt. Scrollstellen in Blättern und geladene Bilder bleiben beim Neuzeichnen erhalten (`render`).
- **Gesten** (`src/34-gesten.js`): `data-lang` + `onlang` (lange drücken), `data-doppel` + `ondoppel` (Foto doppelt tippen = Stark), `data-wisch` + `onwisch` (Satz nach links wischen löscht), Herunterziehen aktualisiert dort, wo die Ansicht `S.aktualisieren` setzt (Feed, Profile).
- **Feed:** Posts und Kommentare kommen zusammen und liegen im Speicher (`kb-feed`, `kb-komm`), erscheinen also sofort. Kommentare in einem Blatt (Dialog `komm`), eigene Kommentare (und alle unter dem eigenen Post) durch langes Drücken löschen (Fabian: wie Instagram, kein Kreuz, kein Wischen). Post löschen über „…“ und Aktionsblatt. Plus bietet Training oder Essen an, Essen mit „Mit wem?“ (steht im Titel, keine neue Regel).
- **Profil** (`src/33-profil.js`): Bild, Zahlen, eigene Posts als Raster, Profil bearbeiten (Name `einst.profilName`, Bild `einst.profilBild` 256 px JPEG). Freunde sehen das Bild über `ava` im Wochenstand (Regel `gymOk` mit `ava`; ohne Regel speichert die App ohne Bild). Freunde haben ein eigenes Profil (Ansicht `freund`) statt der Ansicht „Aktivität“.
- **Training:** ein Aufwärmsatz je Tippen (nächste Stufe 40/60/80 Prozent), Satz durch Wischen oder in „Art von Satz“ löschen, nach einem Satz am Limit unter dem Bereich schlägt der nächste Satz etwa 10 Prozent weniger vor (`vorschlag(...).runter`).
- **Fehler behoben:** „stütz“ machte Liegestütze und Brustgestütztes Rudern zu Sekunden-Übungen; Varianten mit unbekanntem Gerät zeigten englische Namen („Leg extension“), jetzt der deutsche Name (`werkzeug/katalog.py`); im dunklen Design mit eigener Farbe waren die Vorlagen bunt.
- **Offline** (`sw.js` aus `bauen.py`): Start sofort aus dem Speicher, neuer Stand im Hintergrund. Katalog, Studien und alle kleinen Übungsbilder werden vorgeladen (eigener Speicher `kraftbuch-bilder-1`, übersteht Updates), Anleitungen und große Bilder beim ersten Ansehen.

## Ab 3.24: ruhigeres, hochwertigeres Design (Fabian 08.12.2026: „es soll professioneller aussehen“, Entwurf in Figma „Kraftbuch – Designvorschlag“)

- Nur Gestaltung, keine neuen Funktionen. Alles steht als Block „ab 3.24“ am Ende von `src/stil.css`, dazu die Reihenfolge in `viewStart` (`src/30-ansichten.js`).
- Warmes Papier (#F5F4F0, dunkel #0F1114) statt Farbschleier und Verläufe, Karten und Knöpfe flach mit feiner Linie (Ecken 16 / 12 / 10).
- Vorlagen, Plan und Mobility als helle Karten mit Farbstreifen statt Verlaufskacheln. Die gewählte Farbe färbt weiter Knöpfe, Reiter, Links, Streifen und leicht den Hintergrund.
- Ohne Plan ist „Leeres Training starten“ die Hauptaktion vor der Plan-Karte, mit Plan „Als Nächstes“. Vorlagen stehen vor „Essen heute“, „Neue Vorlage“ ist ein Textknopf.
- Reiterleiste fest am unteren Rand über die ganze Breite, KI-Punkt kleiner (48 px) und dunkel. Standard-Blau ist das Blau aus dem App-Symbol (#2F6BEA).
- Entscheidungen (Fabian ließ sie Claude treffen): sechs Reiter bleiben, Übungsbilder als Vorschaubilder in der Liste später.

## Ab 3.23: Essen mit Foto (Fabian 08.12.2026: „Essen tracken und fotografieren, gerne das Foto vom Essen in den Feed stellen“; Makros „im Moment egal“)

- **Essens-Tagebuch** (`gym/src/36-essen.js`): Karte „Essen heute“ auf der Trainingsseite (Mahlzeit fotografieren, ohne Foto, Vorschaubilder von heute), Ansicht `essen` mit allen Mahlzeiten nach Tagen (erst 14 Tage, dann „Ältere zeigen“). Je Mahlzeit Art (Frühstück, Mittagessen, Abendessen, Snack, aus der Uhrzeit vorbelegt), Zeit, Notiz, Foto; bearbeiten und löschen.
- **Speicher:** `S.db.essen` ohne Fotos; online im Dokument `gym-essen`, jedes Foto in `gym-foto-<id>` (Fotos wie im Feed auf höchstens 1080 px und 400 000 Zeichen verkleinert). Im Browser liegen Fotos in IndexedDB `kb-fotos`, nicht in localStorage. `kb-fotos-oben` merkt, welche Fotos schon online sind (so gehen auch vor der Anmeldung gemachte Fotos später hoch). Die Sicherung als Datei enthält die Mahlzeiten, aber keine Fotos.
- **Feed:** „Im Feed posten“ an der Mahlzeit oder der Schalter beim Speichern legt `feed/<uid>_essen-<id>` an, mit denselben Feldern wie ein Trainings-Post (`titel` = Art, `text` = Notiz, `bild`, `tr` = `essen-<id>`, `sicht`). Keine neue Firestore-Regel nötig. Der Feed kennzeichnet solche Posts als „Mahlzeit“. Löschen der Mahlzeit löscht Foto und Post mit.
- **Später KI-Makros (noch nicht gebaut):** Feld `makros` je Mahlzeit (`kcal`, `eiweiss`, `kohlenhydrate`, `fett`, `quelle`, `t`), `fotoDaten(id)` liefert das Foto, `essenMakrosSetzen(id, makros)` speichert, `makroTeil` zeigt sie schon an. Fehlt nur ein Schritt „essen“ in `gym/ki/kern.mjs` (Modell mit Bildverständnis) und ein Knopf in `essenKarte`.
- Tests: `gym_test.js` (Foto, Tagebuch, Neuladen, Abgleich, Posten, Makro-Anzeige, Foto von einem anderen Gerät, Löschen; 360 px dunkel und 390 px hell).

## Ab 3.22

- **Farbe färbt die ganze App** (Fabian: „ändert nur die Farbe vom Icon und nicht das Design“): Hintergrund, Himmel, Vorlagen-Kacheln (`--k1` bis `--k6`), Plan-Karte und Verläufe (`--violett`) folgen der gewählten Farbe.
- **Training bewerten:** Nach dem Ende und in der Trainingsansicht 1 bis 5 Sterne (`tr.sterne`), im Verlauf neben dem Namen.

## Ab 3.21: Guide vom 07.12.2026 (abends)

- **KI wieder als Popout:** schwebt unten (am PC unten rechts), etwa zwei Drittel hoch, nicht mehr das ganze Fenster.
- **Feed nur für Freunde** (Fabian, Entscheidung 07.12.): Jeder Post hat `sicht` (eigene Kennung und die der Freunde). Die Regel `feed` lässt nur diese lesen, Kommentare und „Stark“ ebenso. Der Feed fragt `where("sicht", "array-contains", uid)` ohne Sortierung (kein eigener Index nötig), höchstens 100 Posts, sortiert im Browser. `feedSichtAbgleich` gibt eigenen Posts bei neuen Freunden die neue Liste. Ältere Posts ohne `sicht` sieht nur die Person selbst, bis sie die App öffnet.
- **Freunde neu:** oben eine Leiste mit allen (Ring grün = heute trainiert, blau = diese Woche), darunter „Neuigkeiten“ (Trainings, Rekorde, gemeinsame Trainings, Serien), dann kompakte Karten. Der Abschnitt heißt „Freunde“ statt „Wochenstand“.

## Ab 3.20: Guide-Wünsche vom 07.12.2026

- **Tastatur bleibt offen:** Hintergrund-Aktualisierungen (Abgleich, Feed, Freunde, Pausenende) zeichnen nicht neu, solange ein Eingabefeld den Fokus hat (`renderLeise` in `10-kern.js`), sondern erst danach.
- **KI als Chat:** fast bildschirmhohes Blatt, Fragen und Antworten als Blasen, Eingabe mit rundem Senden-Knopf unten. Dialoge folgen dem sichtbaren Bereich (`--vv-h`), damit die Eingabe auf dem iPhone über der Tastatur bleibt.
- **KI mit Internet:** Passt keine Studie aus dem Kraftbuch (`abgedeckt: false`), sucht `gym/ki/kern.mjs` in PubMed (Metaanalysen, Übersichtsarbeiten, RCTs am Menschen) und antwortet damit; diese Belege tragen „PubMed-Suche“. Aus allen Studien wählt `passende()` die 30 bzw. 40 passendsten für die Frage bzw. den Plan.
- **Mehr Studien:** Die Studien-Automatik nimmt je Lauf bis zu 15 neue auf (vorher 8).
- **Vorschlag je Satz:** Auch Satz 2, 3 … schlagen eine Wiederholung mehr als letztes Mal vor (bis zum oberen Ende des Bereichs), farbig: grün mehr, orange weniger. Die Empfehlung nennt die Studienlage (Plotkin u. a. 2022, bei Reserve Refalo u. a. 2023).
- **Weniger neu laden:** Der Stamm führt je Monat die letzte Änderung (`mt`), der Browser merkt sich seinen Stand (`kb-mt`) und lädt nur geänderte Monate, den aktuellen Monat und einmal am Tag alles. Noch nicht Hochgeladenes übersteht das Schließen (`kb-offen`). Feed und Freunde zeigen sofort den letzten Stand aus dem Browser (`kb-feed`, `kb-freunde`, je Konto, beim Abmelden gelöscht).
- **Studien-Seite:** Die Karte „Frag die Studien“ ist weg, die KI öffnet der runde Punkt unten rechts.
- **Farben:** Mehr › Einstellungen: sieben Akzentfarben und Erscheinungsbild Automatisch, Hell oder Dunkel.
- **Animationen:** Die Bildquelle (RepDB) hat nur Start- und Endbild. Echte Zwischenbilder per Bildverformung (optischer Fluss) sahen verschmiert aus, deshalb gleitet das Bild jetzt langsam und weich hin und zurück, und ein Regler geht die Bewegung von Hand durch. Echte Zwischenschritte bräuchten neue Zeichnungen.

## Ab 3.19: Guide-Wünsche vom 05.12.2026
- **Bekannte Namen:** Scott-Curl heißt auf Deutsch „Preacher Curl“ (`namen_de.json`). Die englische Oberfläche ersetzt nur ganze Wörter und lässt englische Übungsnamen unverändert (`uebersetzen` in `30-ansichten.js`: aus „Plank“ wurde vorher „Workoutk“, aus „Band Pull Apart“ „Resistance Band …“).
- **Studien beim Namen:** Die eigene KI arbeitet intern mit [S1], die Antwort nennt „(Schoenfeld u. a. 2019)“ (`mitNamen`, `kurzName` in `gym/ki/kern.mjs`, Feld `name` je Studie).
- **KI-Punkt:** runder Knopf unten rechts über der Reiterleiste (nicht im laufenden Training), öffnet „Frag die Studien“ als Blatt (Dialog `ki`). In „Studien“ nur noch ein Hinweis dorthin.
- **Muskelkarte:** weiche Muskelformen (Catmull-Rom, `weicheForm`, linke Hälfte gespiegelt), Antippen zeigt Sätze und Richtwert.
- **Reiter „Freunde“:** Feed und Wochenstand zusammen (Segment), Fortschritt hat nur noch Überblick und Verlauf. Alte Links `fortschritt/teil freunde` führen dorthin.
- **Vorlage bearbeiten fürs Handy:** Variante als Auswahl, eine Zeile mit Sätzen (− und +), Bereich „von–bis“ und Pause als Auswahl, kein Gewichtsfeld mehr (gespeicherte `kg` wirken weiter wie bisher).
- **Ausdauer:** im Training kein kg-Feld, nur Minuten.

## Ab 3.18: Optimale Planvorschläge und eigene KI (05.12.2026)
- **Plan erstellen** (`37-plan.js`, `planErstellen`, `planMaengel`): Statt fester Übungslisten baut ein Optimierer den Plan. Er fügt Schritt für Schritt den Satz oder die Übung hinzu, die pro Minute die meisten Mängel behebt, und verschiebt danach Sätze oder tauscht Übungen, solange das hilft. Mängel sind: Muskel unter dem Richtwert pro Woche (`RICHTWERT`), bis zur Mitte der Richtwerte noch Luft, über dem Richtwert, große Muskeln nur einmal pro Woche, mehr Drücken als Ziehen, dieselbe Übung öfter als zweimal pro Woche. Jeder Tag passt in die gewählte Dauer (Satz 45 Sekunden plus Pause; Isolation 60 Sekunden Pause nach Singer et al. 2024). Ab 3 Tagen mit 60 Minuten hat der Vorschlag keine Mängel. Bei weniger Zeit nennt die Rückmeldung die kleinste Änderung, mit der alle Richtwerte erreicht werden.
- **Eigene KI** (`gym/ki/kern.mjs`, Funktion `gym/netlify/functions/ki.mjs`, Test `gym/tests/ki_test.mjs`): „Frag die Studien“ und die KI-Rückmeldung zum Plan laufen über die eigene Netlify-Funktion der Kraftbuch-Seite, nicht mehr über die KI-Zentrale des Klausurtrainers. Sie kennt nur `studien.json` der eigenen Seite, keinen Code und kein Studienmaterial. Modelle der Reihe nach: GPT-OSS 120B (Groq, Cloudflare), Gemini Flash-Lite und Flash, GPT-OSS 20B. Die Schlüssel setzt `gym.yml` beim Veröffentlichen aus den GitHub-Geheimnissen als Umgebungsvariablen der Seite. Anmeldung noch über das gemeinsame Firebase-Projekt (`FIREBASE_PROJEKT`, Standard `prufungstrainer`). Grenze je Person 10 Fragen pro Stunde und 30 pro Tag, ohne Grenze für `KI_NUTZER`.

## Ab 3.17: Wünsche aus Fabians Guide (04.12.2026)
- **Suche** (`30-ansichten.js`, `suchPunkte`): Umlaute, Bindestriche, Mehrzahl und Reihenfolge egal, deutsche und englische Synonyme (`SYNONYME`, etwa Plank = Unterarmstütz, Scott = Preacher), ein Tippfehler pro Wort. Treffer im Namen zuerst, bei Gleichstand der kürzere Name.
- **Bizepscurl** in einer Gruppe mit Maschine, SZ eng, Kettlebell einarmig und neu „Einarmiger Bizepscurl am Kabel“ (`kabelcurl-einarmig`, Bild vom Kabel-Curl über `EXTRA` in `bauen.py`).
- **SZ-Stange** eigenes Gerät `sz` (RepDB `ez_bar`), eigenes Stangengewicht in Mehr (Standard 10 kg, `stangeVon`), Scheibenrechner auch für SZ.
- **Zurück**: Detailseiten (Übung, Training, Vorlage, Mein Plan, Plan) merken Herkunft, Suche und Scrollstelle (`S.stapel`, `zurueck`). Im Browser je Detailseite ein Eintrag im Verlauf (Wischen in Safari), als Home-Bildschirm-App Wischen vom linken Rand.
- **Training**: Variante als kompakte Auswahl, Stoppuhr für Zeitübungen (Stopp trägt die Zeit ein und hakt ab), keine Reserve-Frage bei Zeit- und Ausdauerübungen, nach Ausdauer (Minuten) keine Pause.
- **Fortschritt**: Kalender der Trainingstage (Monat vor und zurück, Tippen öffnet das Training), Muskelkarte vorne und hinten (Farbe nach Sätzen der letzten 7 Tage im Vergleich zum Richtwert).
- **Vorlagen** zeigen die durchschnittliche Dauer der letzten 10 Trainings (ohne Ausreißer), sonst die Schätzung.
- **Plan erstellen**: getauschte und entfernte Übungen bleiben beim Ändern von Tagen oder Dauer (`S.planTausch`), auch die Tausche aus dem bisherigen Plan.
- **Freunde**: „Zusammen trainiert“ zählt Tage und nimmt beide Seiten zusammen (eigene Einträge, auch nur mit Vornamen, und die des Freundes).
- **Feed**: Kommentare unter Posts (`feed/<post>/kommentare/<uid>_<zeit>`). Braucht die neue Regel in `src/firestore.rules` (in der Firebase-Konsole veröffentlichen), bis dahin „wird eingerichtet“.
- **Studien**: „Ergebnis und Tipp lesen“ klappt wieder auf (`[hidden]` wurde von `.stapel` überschrieben). „Frag die Studien“: KI-Zentrale, Schritt `studienfrage`, nur mit den Studien des Kraftbuchs. Englische Fassung je Studie (Feld `en`, von `studien.mjs` übersetzt). Mehr Studien: täglich Rückschau auf ältere Metaanalysen (je 40 Treffer nach Relevanz), bis 8 neue pro Lauf.
- Vibration am Pausenende gibt es schon (Android). Das iPhone erlaubt Webseiten keine Vibration.

## Ideen für später
Körpergewicht und Maße. Übungsbewegung als echte Animation geht nicht: RepDB hat je Übung nur Start- und Endbild (keine Videos), errechnete Zwischenbilder (optischer Fluss, 28.11. getestet) zeigen die Stange doppelt. Es bleibt beim Wechsel zwischen Start und Ende. Gestrichen (28.11.2026): Apple Health über Kurzbefehle, Ton zum Pausenende bei gesperrtem Bildschirm über Push (bräuchte ein Konto bei einem Zeitplan-Dienst), Garmin.

## Ab 3.25
- Verschwindende Posts und Kommentare (Fabian, 08.12.2026): Safari meldet kein „focusout“, wenn ein Feld beim Neuzeichnen entfernt wird. renderLeise (10-kern.js) blieb dann hängen und schluckte jedes spätere stille Neuzeichnen. Jetzt prüft es alle 400 ms nach. Foto-Elemente der Posts bleiben über das Neuzeichnen erhalten (postBild), Freundesliste und Feed behalten bei Fehlern den alten Stand und versuchen nach 10 Sekunden neu. Kommentare werden vorgeladen und beim Öffnen immer frisch geholt.
- Reiter Freunde wie Instagram: Kopf mit Plus (Posten) und Einladen, Reihe mit runden Bildern, Umschaltung Feed / Aktivität als Unterstrich-Reiter. Posts ohne Kartenrahmen, Foto über die ganze Breite, ohne Foto eine Tafel mit Werten, Symbolleiste (Stark, Kommentieren), „Alle N Kommentare ansehen“. Aktivität als Liste, Freunde als Liste mit Trennlinien.
- KI-Popout auf dem Handy mittig mit 16 px Abstand und 22 px Rundung, am PC unverändert unten rechts.
- Ruhigere Bewegung und Schrift nach den Leitlinien von „unslop“ (github.com/heydamir/unslop): keine federnden und blinkenden Animationen, Schriftstärken höchstens 650, Profilbilder ohne Farbverlauf.
