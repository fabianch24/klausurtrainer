// Kraftbuch 3.4: englische Oberfläche. Sammelt die deutschen Texte aus gym/src/*.js, übersetzt neue mit einer kostenlosen KI (wie die Studien) und
// schreibt gym/src/i18n_en.json (deutsch → englisch). Vorhandene Übersetzungen bleiben, Korrekturen von Hand stehen in gym/src/i18n_fix.json und gehen vor.
// Aufruf im Ablauf .github/workflows/gym.yml vor dem Bauen: node gym/werkzeug/uebersetzen.mjs
import fs from "node:fs";
import path from "node:path";
import { frage } from "../../werkzeug/vorlesung/neu.mjs";

const HIER = path.dirname(new URL(import.meta.url).pathname), SRC = path.join(HIER, "..", "src"), ZIEL = path.join(SRC, "i18n_en.json");
const MODELLE = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash"]; // schnell genug für kurze Texte
const SYSTEM = "Du übersetzt die Oberfläche einer deutschen Gym-App (Trainingstagebuch) ins Englische. Du bekommst eine JSON-Liste deutscher Texte. " +
  "Antworte nur mit einem JSON-Objekt: Schlüssel genau der deutsche Text wie gegeben, Wert die englische Übersetzung. Leerzeichen am Anfang und Ende, " +
  "Satzzeichen und Zahlen bleiben erhalten. Viele Texte sind Bausteine zusammengesetzter Sätze, übersetze sie so, dass sie zusammengesetzt sinnvoll bleiben. " +
  "Fachbegriffe wie im Fitnessstudio: Satz = set, Wiederholungen = reps, Aufwärmsatz = warm-up set, Dropsatz = drop set, Supersatz = superset, " +
  "Wiederholungen in Reserve = reps in reserve, Vorlage = template, Training = workout, Übung = exercise, Pause = rest, Kurzhantel = dumbbell, Langhantel = barbell.";

// Deutsche Oberflächentexte: Zeichenketten mit Buchstaben, ohne Kennungen, Klassen, Pfade und Code
export function texte(quellen) {
  const aus = new Set();
  for (const s of quellen) for (const m of s.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) {
    const t = m[1];
    if (t.length < 2 || !/[A-Za-zÄÖÜäöüß]{2}/.test(t) || /^[a-z0-9\-_.:/#%?=&]+$/.test(t) || /^(https?:|M\d|data-|aria-|\.|#)|[{}<>|\\]|=>/.test(t)) continue;
    if (/^[a-z]+( [a-z\-]+)+$/.test(t) && !/[äöüß]/.test(t)) continue; // Klassenlisten
    if (/^(de-DE|knopf |chip |Push|Pull|Dips)$/.test(t)) continue;
    aus.add(t);
  }
  return [...aus];
}

export async function lauf(K) {
  const alt = fs.existsSync(ZIEL) ? JSON.parse(fs.readFileSync(ZIEL, "utf8")) : {};
  const alle = texte(fs.readdirSync(SRC).filter((f) => /^\d\d-.*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(SRC, f), "utf8")));
  const neu = alle.filter((t) => !(t in alt));
  for (let i = 0; i < neu.length; i += 70) {
    const stueck = neu.slice(i, i + 70);
    try {
      const r = await frage(K, { modelle: MODELLE, system: SYSTEM, text: JSON.stringify(stueck), maxTokens: 8000 });
      for (const t of stueck) if (r && r.daten && typeof r.daten[t] === "string" && r.daten[t].trim()) alt[t] = r.daten[t];
    } catch (e) { K.log("Teil " + i + ": " + e.message); }
  }
  const fertig = Object.fromEntries(Object.keys(alt).filter((k) => alle.includes(k)).sort().map((k) => [k, alt[k]]));
  fs.writeFileSync(ZIEL, "{\n" + Object.entries(fertig).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v)).join(",\n") + "\n}\n");
  K.log(Object.keys(fertig).length + " Texte, " + neu.length + " neu, " + alle.filter((t) => !(t in fertig)).length + " ohne Übersetzung");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname))
  lauf({ env: process.env, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), jetzt: () => Date.now(), log: (...x) => console.log("[übersetzen]", ...x) });
