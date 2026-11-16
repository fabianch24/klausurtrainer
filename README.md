# Fabians Klausurtrainer

Lern-App für drei Klausuren im Grundschullehramt (Goethe-Universität Frankfurt) mit eigener KI-Zentrale.
Live: https://prufungstrainer.netlify.app · Alles Weitere steht in **Bauplan.md**.

## Aufbau in Kürze
- `src/` Quellen der App (`src/app/*.js`, Inhalte in `src/inhalt/`), gebaut mit `python3 src/bauen.py alles`.
- `netlify/functions/ki/` KI-Zentrale (Netlify-Funktion): Anmeldung, Modelle (Gemini, Groq …), Suche in den Unterlagen,
  Gedächtnis-Netz, Erweiterungen in `plugins/`.
- `werkzeug/agent/agent.mjs` Programmier-Agent: setzt Aufträge aus der Werkstatt um und legt Pull Requests an.
- `tests/` Prüfungen. `bash tests/ci.sh voll` muss grün sein, bevor etwas online geht.

## So entwickelt sich die KI selbst weiter
1. In der App: KI › Website › Wunsch beschreiben › „An GitHub senden“ (Issue mit Label `ki-auftrag`).
2. GitHub Actions startet den Agenten (`.github/workflows/ki-agent.yml`). Er ändert den Code, auch die KI-Zentrale und ihre
   Erweiterungen, prüft alles und legt einen Pull Request mit Vorschau an.
3. In der App: „Übernehmen“ (nur bei grünen Tests) oder „Nachbessern“. Nach dem Übernehmen baut, prüft und veröffentlicht
   `.github/workflows/veroeffentlichen.yml` die Website.

Geheimnisse (nie im Code): Netlify-Umgebungsvariablen `GEMINI_API_KEY`, `GROQ_API_KEY`, `KI_NUTZER`, `GITHUB_TOKEN`;
GitHub-Actions-Geheimnisse `GEMINI_API_KEY`, `GROQ_API_KEY`, `NETLIFY_AUTH_TOKEN` (optional `CEREBRAS_API_KEY`).
