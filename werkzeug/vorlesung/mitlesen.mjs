// Mitlesen (ab 5.56, Fabians Wunsch 01.12.2026: „Statt die Folien zu öffnen, öffne ich die App, um der Vorlesung folgen zu können.
// Momentan fällt es mir schwer, weil manche Folien gar nicht angedeutet werden oder Punkte fehlen.“)
// Baut zu jeder Vorlesung eine Liste „Folie für Folie“: jede Folie mit Text bekommt einen Eintrag (Titel und bis zu 4 Stichpunkte),
// zusammenhängende Folien mit demselben Thema dürfen zusammen stehen. Quelle ist nur der Folientext in material/<fach>-vNN.k.txt.
// Prüfung ohne Modell: Jede Folie mit Text muss vorkommen (sonst ein zweiter Versuch, danach Titel aus der Folie selbst), und jeder
// Stichpunkt muss zu mindestens der Hälfte aus Wörtern der Folie bestehen (sonst fällt er weg). So kommt nichts Erfundenes in die App.
// Schreibt src/inhalt/<fach>/mitlesen/vNN.json. Aufruf im Ablauf „Neue Vorlesungen“: node werkzeug/vorlesung/mitlesen.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { frage } from "./neu.mjs";

export const FAECHER = ["sb1", "sb2", "fd1", "fw1", "g1"]; // Klausurfächer zuerst, Arithmetik (keine Klausur) zuletzt
const STARK = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
const STUECK = 30; // so viele Folien pro Anfrage, damit auch Vorlesungen mit 80 Folien vollständig bleiben
export const MIN_TEXT = 120; // Folien mit weniger Zeichen (Bild, Titel, Leerfolie) müssen nicht vorkommen

const SYSTEM = `Du schreibst für eine Lehramtsstudentin oder einen Lehramtsstudenten eine Mitlese-Hilfe zu Vorlesungsfolien.
Damit soll man der Vorlesung in einer App folgen können, ohne die Folien zu öffnen. Schreibe auf Deutsch.
Regeln:
- Für JEDE Folie ein eigener Eintrag, in der Reihenfolge der Folien. Nur Folien, die fast denselben Text haben (schrittweise aufgebaute Folie), dürfen in einem Eintrag stehen (von bis).
- titel: der Titel der Folie, kurz (höchstens 70 Zeichen).
- punkte: 1 bis 4 knappe Stichpunkte mit dem Inhalt der Folie (je höchstens 200 Zeichen). Nur was auf der Folie steht, nichts ergänzen, nichts bewerten.
  Fachbegriffe, Namen und Jahreszahlen der Folie übernehmen, Fachbegriffe mit **fett** markieren. Keine Abkürzungen erfinden.
- Titelfolien, Gliederungen und Organisatorisches: höchstens ein Stichpunkt.
- Folien ohne Text (Bild): titel „Bild“ oder der erkennbare Titel, punkte leer.
Antworte nur mit JSON: {"teile":[{"von":1,"bis":1,"titel":"…","punkte":["…"]}]}`;

export function folienAus(text) {
  const t = String(text || "").split(/^## F(\d+)\s*$/m), f = {};
  for (let i = 1; i < t.length; i += 2) f[Number(t[i])] = t[i + 1].trim();
  return f;
}
const flach = (s) => String(s || "").replace(/\s+/g, " ").trim();
export const mitText = (folien) => Object.keys(folien).map(Number).filter((n) => flach(folien[n]).length >= MIN_TEXT).sort((a, b) => a - b);
const woerter = (s) => (flach(s).toLowerCase().replace(/\*\*/g, "").match(/[a-zäöüß0-9]{4,}/g) || []);
// Anteil der Wörter eines Stichpunkts, die (mit gleichem Anfang aus 5 Buchstaben) auf den Folien stehen
export function belegt(punkt, folienText) {
  const w = woerter(punkt); if (!w.length) return 1;
  const da = new Set(woerter(folienText).map((x) => x.slice(0, 5)));
  return w.filter((x) => da.has(x.slice(0, 5))).length / w.length;
}
// Antwort des Modells säubern: Reihenfolge, Grenzen, Längen, Belege. Gibt die Teile und die fehlenden Folien zurück.
export function saeubern(roh, folien, von, bis) {
  const teile = [];
  for (const x of (roh && Array.isArray(roh.teile) ? roh.teile : [])) {
    let a = Math.round(Number(x.von)), b = Math.round(Number(x.bis || x.von));
    if (!(a >= von && a <= bis)) continue; if (!(b >= a)) b = a; b = Math.min(b, bis, a + 5);
    if (teile.length && a <= teile[teile.length - 1].bis) continue; // Überschneidung oder falsche Reihenfolge
    // Zusammenfassen nur bei fast gleichem Folientext (schrittweise aufgebaut, ab 5.56.1): sonst bleibt nur die erste Folie, die anderen gelten als fehlend
    while (b > a && belegt(folien[b], folien[a]) < 0.6) b--;
    const text = Array.from({ length: b - a + 3 }, (_, i) => folien[a - 1 + i] || "").join("\n"); // Nachbarfolien zählen mit
    const titel = flach(x.titel).replace(/\*\*/g, "").slice(0, 80) || flach(folien[a]).split(" ").slice(0, 8).join(" ");
    const punkte = (Array.isArray(x.punkte) ? x.punkte : []).map((p) => flach(p).replace(/^[-•*]\s+/, "")).filter((p) => p.length >= 3 && p.length <= 260 && belegt(p, text) >= 0.5).slice(0, 4);
    teile.push({ von: a, bis: b, titel, punkte });
  }
  const drin = new Set(teile.flatMap((t) => Array.from({ length: t.bis - t.von + 1 }, (_, i) => t.von + i)));
  return { teile, fehlt: mitText(folien).filter((n) => n >= von && n <= bis && !drin.has(n)) };
}
// Fehlende Folien nach dem zweiten Versuch: Titel aus der ersten Zeile der Folie selbst, ohne Stichpunkte
export function auffuellen(teile, fehlt, folien) {
  const neu = [...teile, ...fehlt.map((n) => ({ von: n, bis: n, titel: flach(String(folien[n]).split("\n").find((z) => flach(z)) || "Folie " + n).slice(0, 80), punkte: [] }))];
  return neu.sort((a, b) => a.von - b.von);
}
const folienText = (folien, von, bis) => Array.from({ length: bis - von + 1 }, (_, i) => von + i).filter((n) => folien[n] != null).map((n) => `## F${n}\n${String(folien[n]).slice(0, 2500)}`).join("\n\n");

export async function mitlesenBauen(K, folien) {
  const nummern = Object.keys(folien).map(Number).sort((a, b) => a - b), letzte = nummern[nummern.length - 1] || 0;
  let alle = [], modell = "";
  for (let von = 1; von <= letzte; von += STUECK) {
    const bis = Math.min(letzte, von + STUECK - 1);
    let r = await frage(K, { modelle: STARK, system: SYSTEM, maxTokens: 12000, text: `Folien ${von} bis ${bis}:\n\n` + folienText(folien, von, bis) });
    modell = r.modell;
    let { teile, fehlt } = saeubern(r.daten, folien, von, bis);
    if (fehlt.length) { // zweiter Versuch nur für die fehlenden Folien
      try {
        const r2 = await frage(K, { modelle: STARK, system: SYSTEM, maxTokens: 6000, text: "Diese Folien fehlten. Je Folie ein Eintrag:\n\n" + fehlt.map((n) => `## F${n}\n${String(folien[n]).slice(0, 2500)}`).join("\n\n") });
        const zwei = saeubern(r2.daten, folien, von, bis).teile.filter((t) => fehlt.includes(t.von) && t.bis === t.von);
        teile = [...teile, ...zwei].sort((a, b) => a.von - b.von); fehlt = fehlt.filter((n) => !zwei.some((t) => t.von === n));
      } catch (e) { K.log("zweiter Versuch fehlgeschlagen:", e.message); }
      teile = auffuellen(teile, fehlt, folien);
    }
    alle = alle.concat(teile);
  }
  return { teile: alle, modell };
}

export const ART = 2; // Stand des Verfahrens: ältere Listen werden neu gebaut
export const hashVon = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
// Welche Vorlesungen brauchen eine (neue) Mitlese-Liste: neu oder Folientext geändert
export function offen(wurzel) {
  const liste = [];
  for (const fach of FAECHER) for (const datei of fs.readdirSync(path.join(wurzel, "material")).filter((d) => new RegExp("^" + fach + "-v(\\d+)\\.k\\.txt$").test(d)).sort()) {
    const nr = Number(datei.match(/-v(\d+)\./)[1]), text = fs.readFileSync(path.join(wurzel, "material", datei), "utf8");
    const ziel = path.join(wurzel, "src", "inhalt", fach, "mitlesen", `v${String(nr).padStart(2, "0")}.json`);
    let alt = null; try { alt = JSON.parse(fs.readFileSync(ziel, "utf8")); } catch (e) {}
    if (!alt || alt.quelle !== hashVon(text) || alt.art !== ART) liste.push({ fach, nr, text, ziel });
  }
  return liste;
}

export async function lauf(K, { max = 4, minuten = 20 } = {}) {
  const ende = Date.now() + minuten * 60000, fertig = [];
  for (const x of offen(K.wurzel).slice(0, max)) {
    if (Date.now() > ende) break;
    try {
      const folien = folienAus(x.text), { teile, modell } = await mitlesenBauen(K, folien);
      fs.mkdirSync(path.dirname(x.ziel), { recursive: true });
      fs.writeFileSync(x.ziel, JSON.stringify({ quelle: hashVon(x.text), art: ART, folien: Object.keys(folien).length, erstellt: new Date().toISOString().slice(0, 10), modell, teile }, null, 1) + "\n");
      fertig.push(x.fach + " Vorlesung " + x.nr); K.log("fertig:", x.fach, x.nr, teile.length, "Einträge,", modell);
    } catch (e) { K.log("übersprungen:", x.fach, x.nr, e.message); }
  }
  return fertig;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const env = process.env, wurzel = process.cwd();
  const K = { env, wurzel, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), log: (...x) => console.log("[mitlesen]", ...x) };
  lauf(K, { max: Number(env.MITLESEN_MAX || 4), minuten: Number(env.MITLESEN_MINUTEN || 20) }).then((f) => {
    if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `neu=${f.length ? 1 : 0}\nnachricht=Mitlesen: ${f.join(", ") || "nichts"}\n`);
    if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, "### Mitlesen (Folie für Folie)\n" + (f.map((x) => "- " + x).join("\n") || "Nichts Neues.") + "\n");
    console.log("[mitlesen] neu:", f.length, "offen:", offen(wurzel).length);
  }).catch((e) => { console.error("[mitlesen] Abbruch:", e.message); process.exit(1); });
}
