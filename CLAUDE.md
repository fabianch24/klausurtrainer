# Hinweise für Claude (Klausurtrainer)

Immer auf Deutsch antworten, kurz und einfach. Zuerst [UEBERGABE.md](UEBERGABE.md) lesen (Stand, Arbeitsweise, Veröffentlichen, Regeln, Tokens sparen). Danach nur, was die Aufgabe braucht:
- [Bauplan.md](Bauplan.md) (65 KB) nie ganz lesen: `grep -n '^## ' Bauplan.md`, dann den Abschnitt mit `sed -n`.
- [Aenderungen.md](Aenderungen.md) (Versionsverlauf, 70 KB): nur `head -c 4000` oder `grep -n`. Neue Version oben eintragen.
- Nie lesen: index.html, website/, fragen/, netlify/functions/ki/material.mjs und projekt.mjs (gebaut), src/firebase/ (SDK), wissen/*.txt (Bücher, für Suche über die KI-Zentrale).
- Code: erst `grep -n`, dann Ausschnitte. Inhalte nur in src/inhalt/<modul>/vNN.py ändern.
- Tests: `bash tests/ci.sh voll` | tail -30; fehlgeschlagene Tests einzeln wiederholen.
- GitHub-Minuten sparen (Gratis-Kontingent war am 11.12.2026 leer): jeder Push auf main startet einen Lauf von etwa 5 Minuten. Deshalb auf dem Arbeitszweig sammeln und erst am Ende einmal gebündelt auf main bringen, nicht nach jedem kleinen Schritt pushen. Reine .md-Änderungen starten keinen Lauf.
- Gedächtnisnetz (Connector KI-Zentrale): vor größeren Aufgaben `gedaechtnis_suchen`, am Ende Entscheidungen, Regeln, Fallen und Offenes mit `gedaechtnis_merken` (p = klausurtrainer), ohne dass Fabian es sagt. Offenes in UEBERGABE.md unter „## Offen“ aktuell halten.
- Jeder Auftrag nennt Ziel und „fertig ist, wenn …“. Fertig heißt geprüft, mit Beleg. Nach Änderungen an der Oberfläche oder zur Fehlersuche: `node werkzeug/rundgang.js` (jede Seite in drei Größen).
- iPhone-Technik: vor dem Veröffentlichen von Änderungen an Aussehen oder Bedienung auch `bash tests/webkit.sh <tests>` (WebKit) laufen lassen.
