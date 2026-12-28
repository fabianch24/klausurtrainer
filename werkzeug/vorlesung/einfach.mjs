// Einfach erklärt (ab 5.71, Fabians Wunsch 10.12.2026: Inhalte einfach, verständlich und genau erklären, für jemanden ohne Vorwissen).
// Zu jedem Abschnitt des Überblicks schreibt ein kostenloses Modell eine Erklärung in Alltagssprache, ein Beispiel aus Schule oder Alltag und die
// wichtigsten Fachbegriffe in je einem Satz. Quelle ist nur der Überblick und der Folientext. Prüfung ohne Vertrauen ins Modell:
//  1. Zahlen ab zwei Stellen in Erklärung und Begriffen müssen im Überblick oder auf den Folien stehen (Beispiele dürfen eigene Zahlen haben).
//  2. Ein zweites Modell prüft die Erklärungen wie die Überblicke gegen die Folien (zweitPruefung), beanstandete Abschnitte fallen weg.
// Beispiele sind Veranschaulichungen und stehen in der App so beschriftet („nicht aus den Folien“). Schreibt src/inhalt/<fach>/einfach/vNN.json.
// Aufruf im Ablauf „Neue Vorlesungen“ nach dem Bauen (liest fragen/<modul>.json): node werkzeug/vorlesung/einfach.mjs
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { frage, zweitPruefung, abschnitte } from "./neu.mjs";
import { folienAus } from "./mitlesen.mjs";

export const FAECHER = ["sb1", "sb2", "fd1", "fw1", "g1"];
const MODUL = { sb1: "bwa-sb1", sb2: "bwa-sb2", fd1: "fd1-lit", fw1: "fw1-spr", g1: "g1-ari" };
const STARK = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
export const ART = 1;

const SYSTEM = `Du erklärst Lernstoff für jemanden, der noch NICHTS über das Thema weiß (Lehramtsstudium Grundschule, erstes Semester). Grundlage sind nur der Überblick (Abschnitte [u1], [u2] …) und die Folien.
Schreibe auf Deutsch in einfacher Alltagssprache, aber fachlich genau. Für JEDEN Abschnitt:
- "kurz": 2 bis 4 kurze Sätze. Erkläre, worum es geht und warum es wichtig ist, so als säße dir jemand ohne Vorwissen gegenüber. Jedes Fachwort, das du benutzt, erklärst du sofort in einem Halbsatz. Keine Verschachtelungen, keine Wertung, keine Aussage, was in der Klausur dran kommt.
- "beispiel": ein konkretes, kurzes Beispiel aus Schule oder Alltag (1 bis 3 Sätze), das den Kern zeigt. Es darf erfunden sein, muss aber zum Abschnitt passen und darf ihm nicht widersprechen.
- "begriffe": 1 bis 5 wichtige Fachbegriffe des Abschnitts, genau so geschrieben wie im Überblick, mit einer einfachen Erklärung in einem Satz.
Regeln: Erfinde keine Fakten, Namen, Jahreszahlen, Zahlen, Studien oder Zusammenhänge, die nicht im Überblick oder auf den Folien stehen. Wenn ein Abschnitt zu dünn ist, lass ihn weg. Keine Abkürzungen, die nicht im Überblick stehen.
Antworte nur mit JSON: {"abschnitte":[{"id":"u1","kurz":"…","beispiel":"…","begriffe":[{"begriff":"…","einfach":"…"}]}]}`;

const flach = (s) => String(s || "").replace(/\s+/g, " ").trim();
const zahlen = (s) => (String(s || "").match(/\d+(?:[.,]\d+)*/g) || []).filter((z) => z.length >= 2);
export const hashVon = (text) => crypto.createHash("sha256").update(String(text)).digest("hex").slice(0, 16);

// Antwort des Modells säubern. quelle = Überblick und Folientext, aus dem die Zahlen stammen müssen.
export function saeubern(roh, teile, quelle) {
  const erlaubt = new Set(zahlen(quelle).map((z) => z.replace(/[.,]/g, "")));
  const fremd = (s) => zahlen(s).some((z) => !erlaubt.has(z.replace(/[.,]/g, "")));
  const aus = [];
  for (const x of roh && Array.isArray(roh.abschnitte) ? roh.abschnitte : []) {
    const t = teile.find((a) => a.id === String(x.id || "").trim().toLowerCase());
    if (!t || aus.some((y) => y.id === t.id)) continue;
    const kurz = flach(x.kurz), beispiel = flach(x.beispiel);
    const begriffe = (Array.isArray(x.begriffe) ? x.begriffe : []).map((b) => ({ begriff: flach(b && b.begriff).replace(/\*\*/g, ""), einfach: flach(b && b.einfach) }))
      .filter((b) => b.begriff.length >= 2 && b.begriff.length <= 70 && b.einfach.length >= 10 && b.einfach.length <= 300 && !fremd(b.einfach)).slice(0, 5);
    if (kurz.length < 60 || kurz.length > 800 || fremd(kurz)) continue;
    aus.push({ id: t.id, titel: flach(t.titel).replace(/\*\*/g, "").slice(0, 120), kurz, ...(beispiel.length >= 20 && beispiel.length <= 600 ? { beispiel } : {}), begriffe });
  }
  return aus;
}

// Text für die Zweitprüfung: jede Erklärung als Abschnitt, mit den Folienangaben des Überblicks, damit die passenden Folien mitgeschickt werden
export function pruefText(aus, teile) {
  return aus.map((s) => {
    const zit = (teile.find((a) => a.id === s.id).text.match(/\bF\d+(?:\s?[–-]\s?\d+)?/g) || []).join(", ");
    return `### ${s.titel}\n${[s.kurz, ...s.begriffe.map((b) => b.begriff + ": " + b.einfach)].join(" ")}${zit ? " (" + zit + ")" : ""}`;
  }).join("\n");
}
export function ohneBeanstandete(aus, probleme) {
  const raus = new Set((probleme || []).filter((p) => p && ["falsch", "unbelegt", "mehrdeutig"].includes(String(p.urteil).toLowerCase()))
    .map((p) => { const m = /u0*(\d{1,3})\]?\s*$/i.exec(String(p.id || "").trim()); return m ? Number(m[1]) - 1 : -1; }));
  return { aus: aus.filter((_, i) => !raus.has(i)), entfernt: raus.size };
}

export async function bauen(K, v, seiten) {
  const teile = abschnitte(v.recap);
  const quelle = v.recap + "\n" + seiten.join("\n");
  const text = "Überblick in Abschnitten:\n" + teile.map((a) => `[${a.id}] ${a.text}`).join("\n\n") + "\n\nFolien:\n" + seiten.map((s, i) => `=== Folie ${i + 1} ===\n${flach(s).slice(0, 900)}`).join("\n").slice(0, 26000);
  const r = await frage(K, { modelle: STARK, system: SYSTEM, text, maxTokens: 12000 });
  let aus = saeubern(r.daten, teile, quelle);
  if (!aus.length) throw new Error("keine brauchbare Erklärung");
  const z = await zweitPruefung(K, pruefText(aus, teile), seiten, r.modell);
  const o = ohneBeanstandete(aus, z.probleme); aus = o.aus;
  if (!aus.length) throw new Error("Zweitprüfung ließ nichts übrig");
  return { abschnitte: aus, modell: r.modell, zweit: z.modell, entfernt: o.entfernt };
}

export function offen(wurzel) {
  const liste = [];
  for (const kz of FAECHER) {
    const datei = path.join(wurzel, "fragen", MODUL[kz] + ".json");
    if (!fs.existsSync(datei)) continue;
    for (const v of JSON.parse(fs.readFileSync(datei, "utf8")).vorlesungen || []) {
      if (v.vorab || !v.recap || v.recap.length < 300) continue;
      const nr = String(v.nr).padStart(2, "0"), ziel = path.join(wurzel, "src", "inhalt", kz, "einfach", `v${nr}.json`), mat = path.join(wurzel, "material", `${kz}-v${nr}.k.txt`);
      if (!fs.existsSync(mat)) continue;
      let alt = null; try { alt = JSON.parse(fs.readFileSync(ziel, "utf8")); } catch (e) {}
      if (!alt || alt.quelle !== hashVon(v.recap) || alt.art !== ART) liste.push({ kz, v, ziel, mat });
    }
  }
  return liste;
}

export async function lauf(K, { max = 4, minuten = 15 } = {}) {
  const ende = Date.now() + minuten * 60000, fertig = [];
  for (const x of offen(K.wurzel).slice(0, max)) {
    if (Date.now() > ende) break;
    try {
      const f = folienAus(fs.readFileSync(x.mat, "utf8")), n = Math.max(0, ...Object.keys(f).map(Number));
      const seiten = Array.from({ length: n }, (_, i) => f[i + 1] || "");
      const e = await bauen(K, x.v, seiten);
      fs.mkdirSync(path.dirname(x.ziel), { recursive: true });
      fs.writeFileSync(x.ziel, JSON.stringify({ quelle: hashVon(x.v.recap), art: ART, erstellt: new Date().toISOString().slice(0, 10), modell: e.modell, zweit: e.zweit, entfernt: e.entfernt, abschnitte: e.abschnitte }, null, 1) + "\n");
      fertig.push(x.kz + " Vorlesung " + x.v.nr); K.log("fertig:", x.kz, x.v.nr, e.abschnitte.length, "Abschnitte,", e.entfernt, "entfernt");
    } catch (err) { K.log("übersprungen:", x.kz, x.v.nr, err.message); }
  }
  return fertig;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const env = process.env, wurzel = process.cwd();
  const K = { env, wurzel, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), log: (...x) => console.log("[einfach]", ...x) };
  lauf(K, { max: Number(env.EINFACH_MAX || 4), minuten: Number(env.EINFACH_MINUTEN || 15) }).then((f) => {
    if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `neu=${f.length ? 1 : 0}\nnachricht=Einfach erklärt: ${f.join(", ") || "nichts"}\n`);
    if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, "### Einfach erklärt\n" + (f.map((x) => "- " + x).join("\n") || "Nichts Neues.") + "\n");
    console.log("[einfach] neu:", f.length, "offen:", offen(wurzel).length);
  }).catch((e) => { console.error("[einfach] Abbruch:", e.message); process.exit(1); });
}
