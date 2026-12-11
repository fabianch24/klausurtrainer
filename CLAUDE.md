# Hinweise für Claude (Klausurtrainer)

Immer auf Deutsch antworten, kurz und einfach. Zuerst [UEBERGABE.md](UEBERGABE.md) lesen (Stand, Arbeitsweise, Veröffentlichen, Regeln, Tokens sparen). Danach nur, was die Aufgabe braucht:
- [Bauplan.md](Bauplan.md) (65 KB) nie ganz lesen: `grep -n '^## ' Bauplan.md`, dann den Abschnitt mit `sed -n`.
- [Aenderungen.md](Aenderungen.md) (Versionsverlauf, 70 KB): nur `head -c 4000` oder `grep -n`. Neue Version oben eintragen.
- Nie lesen: index.html, website/, fragen/, netlify/functions/ki/material.mjs und projekt.mjs (gebaut), src/firebase/ (SDK), wissen/*.txt (Bücher, für Suche über die KI-Zentrale).
- Code: erst `grep -n`, dann Ausschnitte. Inhalte nur in src/inhalt/<modul>/vNN.py ändern.
- Tests: `bash tests/ci.sh voll` | tail -30; fehlgeschlagene Tests einzeln wiederholen.
