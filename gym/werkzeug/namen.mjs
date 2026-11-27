// Kraftbuch 3.5: deutsche Namen für Übungen, die bei RepDB nur englisch oder halb englisch heißen. Übersetzt neue mit einer kostenlosen KI
// und schreibt gym/werkzeug/namen_de.json (RepDB-Kennung → deutscher Name). Vorhandene Einträge bleiben, Korrekturen von Hand direkt dort.
// Aufruf im Ablauf .github/workflows/gym.yml vor dem Bauen: node gym/werkzeug/namen.mjs
import fs from "node:fs";
import path from "node:path";
import { frage } from "../../werkzeug/vorlesung/neu.mjs";

const HIER = path.dirname(new URL(import.meta.url).pathname), ZIEL = path.join(HIER, "namen_de.json");
const CACHE = path.join(HIER, "..", ".cache", "repdb", "exercises.json");
const QUELLE = "https://raw.githubusercontent.com/RepDB/exercise-dataset/f12da458a90f353a86c953f204304d5a8bd98275/exercises.json";
const MODELLE = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash"];
const SYSTEM = "Du benennst Übungen für eine deutsche Gym-App (Trainingstagebuch wie Strong). Du bekommst eine JSON-Liste englischer oder halb englischer Übungsnamen. " +
  "Antworte nur mit einem JSON-Objekt: Schlüssel genau der Name wie gegeben, Wert ein kurzer deutscher Name, wie ihn deutsche Fitnessstudios verwenden. " +
  "Deutsche Wörter, wo es sie gibt: Liegestütz, Kniebeuge, Ausfallschritt, Kreuzheben, Rudern, Drücken, Seitheben, Frontheben, Beinheben, Wadenheben, Dehnung, " +
  "Kurzhantel, Langhantel, SZ-Stange, Kabelzug, Maschine, Band, Schrägbank, Flachbank, sitzend, stehend, liegend, kniend, einarmig, einbeinig, breit, eng. " +
  "Feste Namen bleiben, wie in deutschen Studios üblich: Hip Thrust, Face Pull, Goblet Squat, Arnold Press, Butterfly, Pallof Press, Burpee, Plank, Crunch, Dips, " +
  "Good Morning, Clean, Snatch, Kettlebell Swing, Mountain Climber, Glute Bridge, Air Bike. Keine Erklärungen, keine Klammern, höchstens 50 Zeichen.";
const ENGLISCH = /\b(with|and|the|on|raise|press|curl|row|pull|push|squat|lunge|stretch|hold|walk|jump|kick|fly|flye|plank|crunch|extension|bridge|twist|swing|step|reach|rotation|lateral|reverse|single|cable|dumbbell|barbell|machine|banded|seated|standing|lying|incline|decline|kneeling|wide|close|grip|up|down|over|side|front|back)\b/i;

// Übungen ohne Eintrag, deren deutscher Name fehlt oder noch englisch aussieht
export function offen(uebungen, vorhanden = {}) {
  return uebungen.filter((e) => !(e.id in vorhanden)).filter((e) => {
    const de = String(e.name_de || "").trim(), en = String(e.name_en || "").trim();
    return !de || de.toLowerCase() === en.toLowerCase() || ENGLISCH.test(de);
  });
}

async function uebungen() {
  if (fs.existsSync(CACHE)) return JSON.parse(fs.readFileSync(CACHE, "utf8")).exercises;
  const r = await fetch(QUELLE);
  if (!r.ok) throw new Error("RepDB " + r.status);
  return (await r.json()).exercises;
}

export async function lauf(K) {
  const alt = fs.existsSync(ZIEL) ? JSON.parse(fs.readFileSync(ZIEL, "utf8")) : {}, alle = await uebungen(), liste = offen(alle, alt);
  for (let i = 0; i < liste.length; i += 60) {
    const stueck = liste.slice(i, i + 60), namen = stueck.map((e) => String(e.name_de || e.name_en).trim());
    try {
      const r = await frage(K, { modelle: MODELLE, system: SYSTEM, text: JSON.stringify(namen), maxTokens: 6000 });
      stueck.forEach((e, j) => {
        const v = r && r.daten && r.daten[namen[j]];
        if (typeof v === "string" && v.trim() && v.length <= 60 && !/[\n{}<>]/.test(v)) alt[e.id] = v.trim();
      });
    } catch (e) { K.log("Teil " + i + ": " + e.message); }
  }
  const fertig = Object.fromEntries(Object.keys(alt).sort().map((k) => [k, alt[k]]));
  fs.writeFileSync(ZIEL, "{\n" + Object.entries(fertig).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v)).join(",\n") + "\n}\n");
  K.log(Object.keys(fertig).length + " deutsche Namen, " + liste.length + " neu angefragt, " + offen(alle, fertig).length + " noch ohne");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname))
  lauf({ env: process.env, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), jetzt: () => Date.now(), log: (...x) => console.log("[namen]", ...x) });
