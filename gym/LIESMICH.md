# Kraftbuch – Gym-Tagebuch (eigene Website)

**Stand:** 26.11.2026 · Version 1.1 · Adresse: https://fabians-kraftbuch.netlify.app (legt der Ablauf `.github/workflows/gym.yml` beim ersten Mal selbst an) · Fabians Wunsch: „Gewichte im Gym eintragen, ähnlich wie die App Strong“, als ganz eigene Website.

## Was die App kann
- **Training:** leer oder aus einer Vorlage starten (Push, Pull, Beine sind vorbereitet). Je Übung eine Satztabelle: Satz, Vorher (letztes Mal, Tippen übernimmt), kg, Wdh, Haken. Leere Felder zeigen einen Vorschlag (nach einem fertigen Satz dessen Gewicht, sonst die Empfehlung, sonst der gleiche Satz vom letzten Mal); ein Haken ohne Eingabe übernimmt ihn. Satzart durch Tippen auf die Nummer: normal, Aufwärmen (A, zählt nicht), Drop (D), bis zum Versagen (V).
- **Pause:** startet nach jedem Haken (Vorlage, Übungsmenü oder Einstellung), −15/+15/Weiter, Ton und Vibration am Ende (iPhone ohne Vibration). Rechnet mit der Endzeit, stimmt also auch nach dem Sperren.
- **Rekorde:** Gewicht, geschätztes Maximum (Epley: kg × (1 + Wdh/30)), Satzvolumen; erst ab dem zweiten Training mit der Übung, sofort mit Ton und Marke.
- **Empfehlung (doppelte Progression):** Hat das letzte Training alle Arbeitssätze mit der Zielzahl geschafft, schlägt die App +2,5 kg vor (Kurzhanteln +2 kg, Körpergewicht +1 bis 2 Wdh), sonst gleiches Gewicht.
- **Verlauf** mit Dauer, Volumen und Rekorden, Training ansehen, nochmal so trainieren, als Vorlage speichern, löschen.
- **Übungen:** 49 eingebaute (Gruppe, Gerät) und eigene; je Übung Rekorde, Kurve (Maximum, Gewicht, Volumen) und letzte Trainings.
- **Mehr:** Google-Anmeldung, Standardpause, Gewichtssprung, Zahlen, Sicherung als Datei (speichern und laden, wird zusammengeführt).
- **Studien (ab 1.1):** Metaanalysen zu Kraft und Muskelaufbau, verständlich auf Deutsch (Kernaussage, Ergebnis, „Für dein Training“, Grenzen, Link zu PubMed und Verlag), nach Thema und mit Suche. Wege aus „Mehr“ (Satzpausen, Trainingsvolumen mit Arbeitssätzen pro Muskelgruppe der letzten 7 Tage).

## Technik
- Eine HTML-Datei aus `gym/src/` (`10-kern.js` Daten, Rechnen, Speichern, Abgleich · `20-training.js` · `30-ansichten.js` · `40-start.js` · `stil.css` · `rumpf.html`), gebaut von `python3 gym/bauen.py` nach `gym/website/` (mit App-Symbolen aus Pillow, Offline-Hilfe `sw.js`, `_headers`, Firebase-Bausteine 12.19.0 und `cloud.json` aus dem Klausurtrainer).
- Daten im Browser (`kb-db`, laufendes Training `kb-aktiv`). Jedes Element hat `id` und `t`; Gelöschtes bleibt als `weg: true`, damit es auf andere Geräte kommt (`mische`: neuere Angabe gewinnt).
- **Abgleich:** gleiches Firebase-Projekt wie der Klausurtrainer, Dokumente `nutzer/<uid>/daten/gym-stamm` (eigene Übungen, Vorlagen, Einstellungen, Liste der Monate) und `gym-t-JJJJ-MM` (Trainings eines Monats). Die bestehenden Firestore-Regeln erlauben das schon (eigene Dokumente unter `daten`).
- Design „Kreide und Eisen“: hell wie Kreide, dunkel wie Eisen, Farben der Hantelscheiben für Muskelgruppen, Zahlen in gleicher Breite.
- Tests: `node gym/tests/gym_test.js` (eigener kleiner Server auf Port 8790; Ablauf auf 390 px, Layout auf 360/1280 px hell und dunkel, Studien mit festen Testdaten), `node gym/tests/studien_test.mjs` (Automatik ohne Netz), nach dem Veröffentlichen `node gym/tests/live_check.js <Adresse>` (echte Seite ohne Fehler, Offline-Hilfe, Studien, interne Dateien nicht erreichbar).
- **Studien-Automatik:** `gym/studien/quellen.json` (Themen, Kernliste mit PubMed-Nummern, Suchanfrage), `gym/werkzeug/studien.mjs`, Ergebnis `gym/studien/studien.json` (schreibt nur der Ablauf, nicht von Hand überschreiben). Bei jedem Lauf fehlende Kernarbeiten, montags zusätzlich neue Metaanalysen der letzten Wochen (höchstens 6 pro Lauf). Gemini fasst den Abstract zusammen (Ersatz wie im Klausurtrainer), Cloudflare GPT-OSS prüft jede Zahl und Aussage gegen den Abstract, bei Fehlern einmal nachbessern, sonst später erneut (höchstens 3 Versuche). Unpassendes (Patienten, Kinder, Tiere, ohne Abstract) landet in `abgelehnt`.
- Der Klausurtrainer-Ablauf (`veroeffentlichen.yml`) läuft bei Änderungen nur unter `gym/` nicht.

## Einmal von Fabian (Google-Anmeldung auf der neuen Adresse)
Firebase-Konsole › Projekt „prufungstrainer“ › Authentication › Settings (Einstellungen) › Authorized domains (Autorisierte Domains) › „Add domain“ › `fabians-kraftbuch.netlify.app` › Hinzufügen. Ohne diesen Schritt funktioniert alles außer dem Abgleich; die App meldet dann „Diese Adresse ist in Firebase noch nicht freigegeben“.

## Ideen für später
Körpergewicht und Maße, Supersätze, Plattenrechner (welche Scheiben auf die Stange), Teilen mit Freunden, Übungen mit Zeit (Plank).
