#!/bin/bash
# Baut alles und führt die Prüfungen aus. Für GitHub Actions und den Programmier-Agenten.
#   bash tests/ci.sh schnell   Bauen + Kern-Tests der KI + Syntaxprüfung der App
#   bash tests/ci.sh voll      dazu Funktionstest, Layout-Prüfung der App und des KI-Chats (Handy und Desktop, hell und dunkel)
set -e
cd "$(dirname "$0")/.."
ART=${1:-voll}
python3 src/bauen.py alles
python3 src/ki_material.py
python3 tests/klausur_test.py # Probeklausur wächst mit neuen Vorlesungen (ab 7.63)
node tests/ki_kern_test.mjs
node tests/olat_helfer_test.mjs
node tests/olat_abruf_test.mjs # OLAT ohne PC (ab 5.65)
node tests/abruf_test.mjs
node tests/waechter_test.mjs # Wächter: Folien nach der Vorlesung, Moodle-Abruf (ab 5.68)
node tests/vorlesung_test.mjs
node tests/wissen_test.mjs
node tests/mitlesen_test.mjs # Folie für Folie (ab 5.56)
node tests/einfach_test.mjs # Einfach erklärt (ab 5.71)
node tests/semester_test.mjs # Semesterüberblick (ab 5.72)
node tests/lernen_test.mjs # KI lernt aus Fehlern aller Nutzer (ab 5.59)
node -e "const h=require('fs').readFileSync('index.html','utf8'); new Function(h.split('<script>')[1].split('</script>')[0]); console.log('App-Skript: Syntax ok')"
if [ "$ART" = "voll" ]; then
  T=$(mktemp -d); B=$(mktemp -d)
  bash tests/start.sh "$T"
  node tests/test5.js "$B"
  node tests/layout_qa.js "$B"
  node tests/ki_layout.js "$B"
  node tests/tag_test.js "$B"
  node tests/folienbild_test.js "$B" # Originalfolien bei „Folie für Folie“ (ab 6.48)
  node tests/lernzettel_test.js "$B" # Lernzettel, Semesterüberblick, Einfach erklärt (ab 5.68)
  node tests/offen_test.js "$B" # Offene Fragen üben (ab 5.52)
  node tests/bedienung_test.js # Menüs, langes Drücken, Blätter, Wischen (ab 7.0)
  node tests/kurz_test.js # „Kurz prüfen“ nach der Zusammenfassung (ab 7.6)
  node tests/warum_test.js "$B" # gewählte falsche Antwort erklärt (ab 7.46)
  node tests/bewegung_test.js "$B" # Bildschirmwechsel und Auftritt (ab 5.33)
  node tests/verlauf_test.js # Zurückwischen, Verlauf, leises Neuzeichnen, Sofortstart (ab 7.2)
  node tests/wisch_test.js # Zurückwischen mit Bewegung in der iPhone-App (ab 7.56)
  node tests/puter_test.js # Claude und ChatGPT über Puter (ab 5.34)
  node tests/praktisch_test.js # Verklickt und Melden in der Lektion (ab 5.38)
  node tests/plan_test.js # Klausurplan, Baustellen, Stoffsuche, Lernkalender (ab 5.74)
  node tests/blitz_test.js # Blitzrunde (ab 5.75)
  node tests/extras_test.js # Neu-Karte, Alles Fällige, Wochenrückblick (ab 5.76)
  node tests/sprint_test.js # Begriffe-Sprint (ab 5.79)
  node tests/fokus_test.js # Fokus-Runde (ab 5.89)
  node tests/rueck_test.js # Karten andersherum (ab 5.90)
  node tests/abstand_test.js # Klausurnahe Abstände (ab 5.94)
  node tests/tagesfrage_test.js # Frage des Tages (ab 5.96)
  node tests/einstufung_test.js # Einstufung „Kann ich schon“ (ab 6.02)
  node tests/leiter_test.js # Wissensleiter (ab 6.07)
  node tests/spielteil_test.js # Spiele getrennt nach Teil (ab 6.16)
  node tests/merken_test.js # Merken und Merkliste (ab 6.12)
  node tests/lesen_test.js # Zusammenfassung vor den Fragen, Karten ausblendbar (ab 6.21)
  node tests/sicherung_test.js # ohne Netz, zwei Geräte, voller Speicher (ab 7.34)
  node tests/notizkonto_test.js # Notizen im Konto, mehrere Geräte (ab 7.55)
  node tests/abmelden_test.js # Abmelden ohne Netz fragt nach (ab 7.58)
  node tests/felder_test.js # Feldermodell-Trainer (ab 6.22)
  node tests/probe_test.js # neue Probeklausuren mit neuen Fragen (ab 7.35)
fi
echo "Alle Prüfungen bestanden ($ART)."
