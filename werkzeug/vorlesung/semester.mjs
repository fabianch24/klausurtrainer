// Semesterüberblick (ab 5.72, Fabians Wunsch 10.12.2026: „einen Semesterüberblick und nicht je Vorlesung“).
// Aus allen Überblicken eines Fachs schreibt ein kostenloses Modell EINEN zusammenhängenden Überblick über das ganze Semester: worum es geht, der rote Faden,
// 6 bis 10 Themenblöcke nach Sachzusammenhang (nicht nach Vorlesung) mit einfacher Erklärung, Beispiel und Fachbegriffen, dazu die Kernaussagen zum Merken.
// Quelle sind nur die Überblicke (die schon gegen die Folien geprüft sind). Prüfung ohne Vertrauen ins Modell:
//  1. Zahlen ab zwei Stellen müssen in den Überblicken stehen (Beispiele dürfen eigene Zahlen haben).
//  2. Ein zweites Modell prüft jeden Block und jede Kernaussage gegen die Überblicke, Beanstandetes fällt weg.
// Schreibt src/inhalt/<fach>/semester.json (liest fragen/<modul>.json, also vorher bauen). Wird neu geschrieben, sobald sich ein Überblick ändert.
// Aufruf im Ablauf „Neue Vorlesungen“: node werkzeug/vorlesung/semester.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { frage } from "./neu.mjs";

export const FAECHER = ["sb1", "sb2", "fd1", "fw1", "g1"];
const MODUL = { sb1: "bwa-sb1", sb2: "bwa-sb2", fd1: "fd1-lit", fw1: "fw1-spr", g1: "g1-ari" };
const STARK = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
const LEICHT = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"];
export const ART = 2; // 2: ausführlicher (mehr Themen, Begriffe und Kernaussagen)

const SYSTEM = `Du schreibst für jemanden OHNE Vorwissen (Lehramtsstudium Grundschule, erstes Semester) den Semesterüberblick zu einem Fach. Grundlage sind NUR die Überblicke aller Vorlesungen (je „## Vorlesung N“).
Schreibe auf Deutsch in einfacher Alltagssprache, aber fachlich genau. Jedes Fachwort erklärst du beim ersten Mal sofort in einem Halbsatz. Ordne nach Sachzusammenhang, NICHT Vorlesung für Vorlesung.
Gib genau dieses JSON:
{"worum": "3 bis 5 Sätze: Worum geht es in diesem Fach insgesamt?",
 "faden": "4 bis 8 Sätze: Wie bauen die Themen aufeinander auf, was hängt womit zusammen?",
 "themen": [{"titel": "kurz", "erklaerung": "8 bis 14 kurze Sätze, einfach erklärt: erst der Grundgedanke, dann die wichtigen Unterscheidungen, Modelle, Namen und Zusammenhänge, so vollständig wie die Überblicke es hergeben", "beispiel": "1 bis 3 Sätze Beispiel aus Schule oder Alltag (darf erfunden sein, passt zum Block)",
   "begriffe": [{"begriff": "genau wie im Überblick", "einfach": "ein Satz"}], "vorlesungen": [2, 3]}],
 "merken": [{"text": "ein Satz, den man am Ende wissen sollte", "v": 3}]}
Mengen: 6 bis 10 Themenblöcke, je 5 bis 12 Begriffe (alle wichtigen Fachbegriffe des Blocks), 15 bis 25 Kernaussagen. Der Semesterüberblick soll das ganze Fach abdecken: jedes Thema und jeder wichtige Fachbegriff der Überblicke kommt vor. Achte auf korrekte Rechtschreibung. "vorlesungen" und "v" sind Nummern der Vorlesungen, aus denen es stammt.
Regeln: Nichts erfinden: keine Fakten, Namen, Jahreszahlen, Zahlen, Studien oder Zusammenhänge, die nicht in den Überblicken stehen. Keine Aussage dazu, was in der Klausur dran kommt. Keine Abkürzungen, die nicht in den Überblicken stehen. Nur JSON.`;

const PRUEFEN = `Du prüfst einen Semesterüberblick streng gegen die Überblicke der Vorlesungen. Für jedes Element [w], [f], [t1] …, [m1] …: Steht der Inhalt so in den Überblicken? Ist etwas falsch, verdreht, vertauscht oder erfunden? Nenne nur Elemente mit echtem Fehler, nicht Kürzungen oder andere Wortwahl.
Gib NUR JSON zurück: {"probleme": [{"id": "t2", "urteil": "falsch" | "unbelegt", "grund": "kurz"}]}. Ist alles richtig: {"probleme": []}.`;

const flach = (s) => String(s || "").replace(/\s+/g, " ").trim();
const zahlen = (s) => (String(s || "").match(/\d+(?:[.,]\d+)*/g) || []).filter((z) => z.length >= 2);
export const hashVon = (text) => crypto.createHash("sha256").update(String(text)).digest("hex").slice(0, 16);
const ganz = (x) => (Number.isInteger(Number(x)) && Number(x) > 0 ? Number(x) : null);

// Antwort säubern. nummern: Vorlesungen, die es gibt. quelle: Text, aus dem die Zahlen stammen müssen.
export function saeubern(roh, nummern, quelle) {
  const erlaubt = new Set(zahlen(quelle).map((z) => z.replace(/[.,]/g, "")));
  const fremd = (s) => zahlen(s).some((z) => !erlaubt.has(z.replace(/[.,]/g, "")));
  const r = roh || {}, gut = (s, min, max) => { const t = flach(s); return t.length >= min && t.length <= max && !fremd(t) ? t : ""; };
  const vls = (a) => [...new Set((Array.isArray(a) ? a : []).map(ganz).filter((n) => n && nummern.includes(n)))];
  const themen = (Array.isArray(r.themen) ? r.themen : []).map((t) => {
    const begriffe = (Array.isArray(t && t.begriffe) ? t.begriffe : []).map((b) => ({ begriff: flach(b && b.begriff).replace(/\*\*/g, ""), einfach: gut(b && b.einfach, 10, 300) }))
      .filter((b) => b.begriff.length >= 2 && b.begriff.length <= 70 && b.einfach).slice(0, 12);
    const beispiel = flach(t && t.beispiel);
    return { titel: flach(t && t.titel).replace(/\*\*/g, "").slice(0, 90), erklaerung: gut(t && t.erklaerung, 120, 3200), ...(beispiel.length >= 20 && beispiel.length <= 600 ? { beispiel } : {}), begriffe, vorlesungen: vls(t && t.vorlesungen) };
  }).filter((t) => t.titel.length >= 3 && t.erklaerung).slice(0, 10);
  const merken = (Array.isArray(r.merken) ? r.merken : []).map((m) => ({ text: gut(m && m.text, 20, 320), ...(ganz(m && m.v) && nummern.includes(ganz(m.v)) ? { v: ganz(m.v) } : {}) })).filter((m) => m.text).slice(0, 25);
  return { worum: gut(r.worum, 80, 1000), faden: gut(r.faden, 80, 1600), themen, merken };
}
export function pruefText(s) {
  return [`[w] ${s.worum}`, `[f] ${s.faden}`, ...s.themen.map((t, i) => `[t${i + 1}] ${t.titel}: ${t.erklaerung} ${t.begriffe.map((b) => b.begriff + ": " + b.einfach).join(" ")}`),
    ...s.merken.map((m, i) => `[m${i + 1}] ${m.text}`)].join("\n");
}
export function ohneBeanstandete(s, probleme) {
  const raus = new Set((probleme || []).filter((p) => p && ["falsch", "unbelegt", "mehrdeutig"].includes(String(p.urteil).toLowerCase())).map((p) => String(p.id || "").trim().toLowerCase().replace(/[\[\]]/g, "")));
  return { ...s, worum: raus.has("w") ? "" : s.worum, faden: raus.has("f") ? "" : s.faden, themen: s.themen.filter((_, i) => !raus.has("t" + (i + 1))), merken: s.merken.filter((_, i) => !raus.has("m" + (i + 1))), entfernt: raus.size };
}
export const ueberblicke = (vls) => vls.map((v) => `## Vorlesung ${v.nr}: ${v.titel}\n${String(v.recap).replace(/^:::[ \t]*[\w-]*[ \t]*(.*)$/gm, (_, x) => (x.trim() ? "**" + x.trim() + "**" : "")).replace(/\n{3,}/g, "\n\n").slice(0, 7000)}`).join("\n\n");

export async function bauen(K, vls, modulTitel) {
  const quelle = ueberblicke(vls), nummern = vls.map((v) => v.nr);
  const r = await frage(K, { modelle: STARK, system: SYSTEM, text: `Fach: ${modulTitel}\n\n${quelle}`.slice(0, 90000), maxTokens: 24000 });
  let s = saeubern(r.daten, nummern, quelle);
  if (s.themen.length < 3 || s.merken.length < 4) throw new Error("zu wenig brauchbarer Inhalt");
  const z = await frage(K, { modelle: LEICHT, system: PRUEFEN, text: "Semesterüberblick:\n" + pruefText(s) + "\n\nÜberblicke der Vorlesungen:\n" + quelle.slice(0, 80000), maxTokens: 6000 });
  const liste = [z.daten && z.daten.probleme, z.daten].find(Array.isArray);
  if (!liste) throw new Error("Prüfung ohne Liste");
  s = ohneBeanstandete(s, liste);
  if (s.themen.length < 3) throw new Error("Prüfung ließ zu wenig übrig");
  return { ...s, modell: r.modell, zweit: z.modell };
}

// „geprueft“ (Vorlesungsnummern) heißt: diese Fassung ist von Hand gegen die Folien gelesen (25.12.2026). Sie bleibt stehen, auch wenn sich ein Überblick ändert.
// Kommen neue Vorlesungen dazu, wird nur deren Teil ergänzt.
export function zusammenfuehren(alt, neu) {
  const g = (alt && alt.geprueft) || [];
  if (!g.length) return neu;
  const nurNeu = (a) => a.length > 0 && a.every((n) => !g.includes(n));
  const altesThema = (t) => !nurNeu(t.vorlesungen || []);
  return { ...neu, geprueft: g, worum: alt.worum, faden: alt.faden,
    themen: [...alt.themen.filter(altesThema), ...neu.themen.filter((t) => nurNeu(t.vorlesungen || []))],
    merken: [...alt.merken.filter((m) => !m.v || g.includes(m.v)), ...neu.merken.filter((m) => m.v && !g.includes(m.v))] };
}

export function offen(wurzel) {
  const liste = [];
  for (const kz of FAECHER) {
    const datei = path.join(wurzel, "fragen", MODUL[kz] + ".json");
    if (!fs.existsSync(datei)) continue;
    const m = JSON.parse(fs.readFileSync(datei, "utf8")), vls = (m.vorlesungen || []).filter((v) => !v.vorab && v.recap && v.recap.length >= 300);
    if (vls.length < 2) continue;
    const ziel = path.join(wurzel, "src", "inhalt", kz, "semester.json"), h = hashVon(vls.map((v) => v.nr + "|" + v.recap).join("\n"));
    let alt = null; try { alt = JSON.parse(fs.readFileSync(ziel, "utf8")); } catch (e) {}
    if (alt && alt.geprueft && vls.every((v) => alt.geprueft.includes(v.nr))) continue;
    if (!alt || alt.quelle !== h || alt.art !== ART) liste.push({ kz, vls, ziel, h, alt, titel: m.titel });
  }
  return liste;
}

export async function lauf(K, { max = 5, minuten = 15 } = {}) {
  const ende = Date.now() + minuten * 60000, fertig = [];
  for (const x of offen(K.wurzel).slice(0, max)) {
    if (Date.now() > ende) break;
    try {
      const e = await bauen(K, x.vls, x.titel), { modell, zweit, entfernt, ...inhalt } = e;
      fs.mkdirSync(path.dirname(x.ziel), { recursive: true });
      fs.writeFileSync(x.ziel, JSON.stringify(zusammenfuehren(x.alt, { quelle: x.h, art: ART, erstellt: new Date().toISOString().slice(0, 10), modell, zweit, entfernt, ...inhalt }), null, 1) + "\n");
      fertig.push(x.kz); K.log("fertig:", x.kz, inhalt.themen.length, "Themen,", entfernt, "entfernt");
    } catch (err) { K.log("übersprungen:", x.kz, err.message); }
  }
  return fertig;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const env = process.env, wurzel = process.cwd();
  const K = { env, wurzel, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), log: (...x) => console.log("[semester]", ...x) };
  lauf(K, { max: Number(env.SEMESTER_MAX || 5), minuten: Number(env.SEMESTER_MINUTEN || 15) }).then((f) => {
    if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `neu=${f.length ? 1 : 0}\nnachricht=Semesterüberblick: ${f.join(", ") || "nichts"}\n`);
    if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, "### Semesterüberblick\n" + (f.map((x) => "- " + x).join("\n") || "Nichts Neues.") + "\n");
    console.log("[semester] neu:", f.length, "offen:", offen(wurzel).length);
  }).catch((e) => { console.error("[semester] Abbruch:", e.message); process.exit(1); });
}
