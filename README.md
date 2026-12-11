# Fabians Klausurtrainer

Lern-App für die Klausuren im Grundschullehramt (Goethe-Universität Frankfurt) mit eigener KI-Zentrale.
Live: https://prufungstrainer.netlify.app · Alles Weitere steht in **Bauplan.md**.

## Aufbau in Kürze
- `src/` Quellen der App (`src/app/*.js`, Inhalte in `src/inhalt/`), gebaut mit `python3 src/bauen.py alles`.
  Die Website startet auch ohne Netz (`sw.js`, erzeugt von `src/website.py`) und holt neue Inhalte, während sie offen ist.
- `netlify/functions/ki/` KI-Zentrale (Netlify-Funktion): Anmeldung, kostenlose Modelle (Gemini, Groq, Cloudflare, optional Cerebras und Mistral; Claude und ChatGPT über Puter im Browser),
  Suche in den Unterlagen, Gedächtnis-Netz, Erweiterungen in `plugins/`.
- Claude-Anschluss (MCP-Server, seit 11.12.2026 im Repo fabianch24/ki-zentrale): Claude nutzt die Modelle, die Suche, das Gedächtnis,
  sieht die GitHub-Abläufe und ändert das Repository ohne PC (`repo_stand`, `repo_lesen`, `repo_aendern`).
- `werkzeug/vorlesung/neu.mjs` Lernpfad-Automatik: neue Vorlesungsfolien aus Google Drive werden Einheiten
  (`.github/workflows/vorlesungen.yml`, alle 6 Stunden).
- `werkzeug/abruf/Code.gs` Google-Skript „Studium-Abruf“ (Moodle → Google Drive, Web-App für die Automatik).
- `werkzeug/agent/agent.mjs` Programmier-Agent für Aufträge aus der Werkstatt (Issues mit Label `ki-auftrag`).
- `tests/` Prüfungen. `bash tests/ci.sh voll` muss grün sein, bevor etwas online geht.

## Wie eine Änderung online geht
Jeder Stand auf `main` wird von `.github/workflows/veroeffentlichen.yml` gebaut, geprüft und nur bei Grün auf Netlify
veröffentlicht, danach live geprüft. Niemand lädt von Hand hoch.

Geheimnisse (nie im Code): Netlify-Umgebungsvariablen `GEMINI_API_KEY`, `GROQ_API_KEY`, `KI_NUTZER`,
`GITHUB_TOKEN`; GitHub-Actions-Geheimnisse `GEMINI_API_KEY`, `GROQ_API_KEY`, `NETLIFY_AUTH_TOKEN`
(optional `OPENROUTER_API_KEY` als Ersatz für Lernpfad und Agent).
