// Wächter (ab 5.68, Fabian 07.12.2026: „das soll eigentlich nicht nochmal passieren, dass eine Vorlesung fehlt und das sogar nach der Vorlesung“).
// Läuft im Ablauf „Neue Vorlesungen“ nach dem OLAT-Abruf und prüft zwei Dinge:
//  1. Folien nach der Vorlesung: Für jeden Vorlesungstermin laut Stundenplan (STUNDENPLAN_START in werkzeug/abruf/Code.gs), der 4 bis 36 Stunden
//     vorbei ist, muss seit dem vorigen Termin des Fachs eine neue PDF unter <Fach>/Vorlesungen in Drive liegen. Bis 4 Stunden nach dem Ende
//     versuchen es Google-Skript und dieser Ablauf weiter (Lauf 45 Minuten nach Ende, Moodle alle 3 Stunden), erst danach kommt eine Meldung.
//  2. Moodle-Abruf: Lief der Abruf im Google-Skript „Studium-Abruf“ über 7 Stunden nicht (so am 05.–07.12.2026: Projekt im Papierkorb) oder meldet
//     er einen Fehler (z. B. abgelaufener Zugang), kommt eine Meldung. Ein eigener Moodle-Abgleich geht nicht: Moodle-GU lehnt login/token.php ab (invalidlogin, Uni-Login).
// Meldung als GitHub-Issue mit Erwähnung, das schickt Fabian eine Mail. Je Termin bzw. je Tag höchstens einmal (vorlesungen/waechter.json).
// Kommen die Folien später doch, schließt der Wächter das Issue mit einem Kommentar (wieder eine Mail). Ändert nichts in Moodle, OLAT oder Drive.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STUNDE = 36e5, TAG = 24 * STUNDE;
export const WARTEN = 4 * STUNDE, FENSTER = 36 * STUNDE, MOODLE_ALT = 7 * STUNDE;

// Stundenplan, Ferien und ausgelassene Kurse aus Code.gs, damit es nur eine Quelle gibt
export function ausCode(code) {
  const block = (name, ende) => { const i = code.indexOf("var " + name + " = "); if (i < 0) throw new Error(name + " fehlt in Code.gs"); const s = code.indexOf("[", i), e = code.indexOf(ende, s); return code.slice(s, e + ende.length - 1).replace(/\/\/[^\n]*/g, ""); };
  const lies = (t) => new Function("return " + t)();
  return { start: lies(block("STUNDENPLAN_START", "]];")), frei: lies(block("STUNDENPLAN_FREI", "]];")), auslassen: lies(block("AUSLASSEN", "];")) };
}
export function termine(ab, n, frei) { // wie stundenplanTermine_ in Code.gs
  const aus = [];
  for (let i = 0, t = Date.parse(ab + "T12:00:00Z"); aus.length < n && i < 60; i++, t += 7 * TAG) {
    const k = new Date(t).toISOString().slice(0, 10);
    if (!frei.some((f) => k >= f[0] && k <= f[1])) aus.push(k);
  }
  return aus;
}
export function berlin(tag, uhr) { // „2026-12-07“, „14:00“ in Frankfurter Zeit → Millisekunden
  const roh = Date.parse(tag + "T" + uhr + ":00Z");
  const versatz = (ms) => { const z = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", timeZoneName: "shortOffset" }).formatToParts(new Date(ms)).find((p) => p.type === "timeZoneName").value; const m = /GMT([+-]\d+)?(?::(\d+))?/.exec(z); return ((Number(m[1] || 0) * 60) + Math.sign(Number(m[1] || 0)) * Number(m[2] || 0)) * 60000; };
  return roh - versatz(roh - versatz(roh));
}
// Termine je Fach (alle Vorlesungsreihen eines Fachs zusammen, wie planNummer in der App), sortiert nach Ende
export function vorlesungsTermine(plan) {
  const jeFach = {};
  for (const s of plan.start) {
    const [id, , kurz, fach, art, , von, bis, , erster, n] = s;
    if (/übung|tutorium/i.test(art)) continue;
    for (const k of termine(erster, n, plan.frei)) (jeFach[fach] || (jeFach[fach] = [])).push({ id, kurz, fach, tag: k, von, bis, beginn: berlin(k, von), ende: berlin(k, bis) });
  }
  for (const f in jeFach) jeFach[f].sort((a, b) => a.ende - b.ende);
  return jeFach;
}
// Welche Termine sind 4 bis 36 Stunden vorbei, und kam seit dem vorigen Termin eine neue Folie? liste: Antwort „liste“ der Web-App
export function folienPruefung(jeFach, liste, jetzt) {
  const aus = [];
  for (const fach in jeFach) {
    const t = jeFach[fach], dateien = liste.filter((d) => d.fach === fach && /\/Vorlesungen(\/|$)/.test(d.ort || ""));
    if (!liste.some((d) => d.fach === fach)) continue; // Fach liegt nicht in der Folienliste (z. B. Ästhetische Bildung)
    t.forEach((x, i) => {
      if (jetzt < x.ende + WARTEN || jetzt > x.ende + FENSTER) return;
      const seit = i > 0 ? t[i - 1].ende : x.beginn - 7 * TAG;
      const neu = dateien.filter((d) => d.erstellt > seit).sort((a, b) => b.erstellt - a.erstellt);
      aus.push({ ...x, nummer: i + 1, seit, neu });
    });
  }
  return aus;
}
// Letzter Lauf des Moodle-Abrufs im Google-Skript (Antwort „stand“ der Web-App, z. B. „07.12.2026 19:30 · 0 neu · 41 Dateien gesehen“).
// Liefert null, wenn alles gut ist, sonst den Grund. Der Zeitauslöser läuft alle 3 Stunden, nach 7 Stunden ohne Lauf stimmt etwas nicht.
export function moodleProblem(stand, jetzt) {
  const m = /^(\d\d)\.(\d\d)\.(\d{4}) (\d\d:\d\d)/.exec(String(stand || ""));
  if (!m) return "Das Google-Skript hat noch keinen Stand des Moodle-Abrufs.";
  const zeit = berlin(m[3] + "-" + m[2] + "-" + m[1], m[4]), alt = jetzt - zeit;
  if (alt > MOODLE_ALT) return "Der Moodle-Abruf im Google-Skript lief zuletzt am " + m[1] + "." + m[2] + ". um " + m[4] + " Uhr, also vor " + Math.round(alt / STUNDE) + " Stunden (sonst alle 3 Stunden).";
  if (/abgelaufen|abgelehnt|Fehler|HTTP|nicht verbunden/i.test(stand)) return "Der Moodle-Abruf meldet ein Problem: " + String(stand).slice(0, 300);
  return null;
}
const datumText = (k) => new Date(k + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "UTC" });

async function issue(K, titel, text) { // GitHub-Issue mit Erwähnung: GitHub schickt Fabian eine Mail
  const { env, holen } = K;
  if (!env.GH_TOKEN || !env.GITHUB_REPOSITORY) { K.log("[wächter] (kein GitHub-Zugang, Meldung nur im Protokoll) " + titel); return null; }
  // Schon offen? Scheitert danach ein Schritt, bleibt waechter.json ungespeichert, sonst käme alle paar Stunden dieselbe Meldung.
  try {
    const offen = await (await holen("https://api.github.com/repos/" + env.GITHUB_REPOSITORY + "/issues?state=open&per_page=50", { headers: { authorization: "Bearer " + env.GH_TOKEN, accept: "application/vnd.github+json" } })).json();
    const schon = Array.isArray(offen) && offen.find((x) => x.title === titel);
    if (schon) { K.log("[wächter] Schon gemeldet: " + titel); return schon.number; }
  } catch (e) { /* dann eben melden */ }
  const r = await holen("https://api.github.com/repos/" + env.GITHUB_REPOSITORY + "/issues", { method: "POST", headers: { authorization: "Bearer " + env.GH_TOKEN, accept: "application/vnd.github+json", "content-type": "application/json" },
    body: JSON.stringify({ title: titel, body: text + "\n\n@fabianch24 · Meldung des Wächters im Ablauf „Neue Vorlesungen“." }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Issue ging nicht (HTTP " + r.status + ")");
  return j.number;
}
async function schliessen(K, nr, text) {
  const { env, holen } = K, kopf = { authorization: "Bearer " + env.GH_TOKEN, accept: "application/vnd.github+json", "content-type": "application/json" }, basis = "https://api.github.com/repos/" + env.GITHUB_REPOSITORY + "/issues/" + nr;
  if (!env.GH_TOKEN || !env.GITHUB_REPOSITORY || !nr) return;
  await holen(basis + "/comments", { method: "POST", headers: kopf, body: JSON.stringify({ body: text }) });
  await holen(basis, { method: "PATCH", headers: kopf, body: JSON.stringify({ state: "closed", state_reason: "completed" }) });
}

export async function lauf(K) {
  const { env, wurzel, webApp, log } = K, jetzt = K.jetzt || Date.now();
  const ausgabe = (k, v) => { if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, k + "=" + v + "\n"); };
  const standPfad = path.join(wurzel, "vorlesungen", "waechter.json");
  const stand = fs.existsSync(standPfad) ? JSON.parse(fs.readFileSync(standPfad, "utf8")) : { gemeldet: {} };
  const vorher = JSON.stringify(stand), plan = ausCode(fs.readFileSync(path.join(wurzel, "werkzeug/abruf/Code.gs"), "utf8"));
  const ergebnis = { folien: [], moodle: null };

  // 1. Folien nach der Vorlesung
  try {
    const liste = (await webApp(K, { was: "liste" })).dateien || [];
    for (const p of folienPruefung(vorlesungsTermine(plan), liste, jetzt)) {
      const schluessel = p.fach + "|" + p.tag, alt = stand.gemeldet[schluessel];
      ergebnis.folien.push(p);
      if (p.neu.length) {
        log("[wächter] " + p.kurz + " " + p.tag + ": Folien da (" + p.neu[0].name + ").");
        if (alt && !alt.erledigt) { await schliessen(K, alt.issue, "Die Folien sind jetzt da: " + p.neu.map((d) => d.ort + "/" + d.name).join(", ")); alt.erledigt = new Date(jetzt).toISOString(); }
      } else if (!alt) {
        log("[wächter] " + p.kurz + " " + p.tag + ": keine neuen Folien seit dem vorigen Termin.");
        const nr = await issue(K, "Keine neuen Folien: " + p.kurz + " am " + datumText(p.tag),
          "Nach der Vorlesung " + p.kurz + " am " + datumText(p.tag) + " (" + p.von + "–" + p.bis + " Uhr, Termin " + p.nummer + " laut Stundenplan) ist seit dem vorigen Termin keine neue Folie unter " + p.fach + " › Vorlesungen in Drive angekommen. "
          + "Abgerufen wurde zu Beginn, 45 Minuten nach dem Ende und danach regelmäßig weiter.\n\nMögliche Gründe: Die Folien sind in Moodle oder OLAT noch nicht hochgeladen, der Termin fiel aus oder lief mit den Folien vom letzten Mal. "
          + "Wenn sie später kommen, schließt der Wächter dieses Issue und schreibt dazu.");
        stand.gemeldet[schluessel] = { zeit: new Date(jetzt).toISOString(), issue: nr };
      }
    }
  } catch (e) { log("[wächter] Folien prüfen ging nicht: " + e.message); }

  // 2. Läuft der Moodle-Abruf im Google-Skript? (Antwort „stand“ ab 5.68; ältere Bereitstellungen antworten mit Fehler „was“)
  const heute = new Date(jetzt).toISOString().slice(0, 10);
  let problem = null;
  try { problem = moodleProblem((await webApp(K, { was: "stand" })).stand, jetzt); }
  catch (e) { problem = /Web-App: was/.test(e.message) ? null : "Die Web-App des Google-Skripts antwortet nicht richtig: " + e.message; if (!problem) log("[wächter] Web-App kennt „stand“ noch nicht (alte Bereitstellung)."); }
  ergebnis.moodle = problem;
  log("[wächter] Moodle-Abruf: " + (problem || "läuft."));
  if (problem && !stand.gemeldet["moodle|" + heute]) {
    try {
      const nr = await issue(K, "Moodle-Abruf läuft nicht", problem + "\n\nBitte prüfen: script.google.com/home/triggers (Auslöser „abrufen“ vorhanden?) und der Papierkorb von script.google.com (so war es am 05.12.2026, das Projekt heißt „Studium-Abruf“). "
        + "Steht „Zugang abgelaufen“ da, muss der Moodle-Zugang neu eingetragen werden: GitHub kann ihn nicht selbst erneuern, weil Moodle-GU die App-Anmeldung mit dem HRZ-Passwort ablehnt (invalidlogin). Claude kann das am PC übernehmen.");
      stand.gemeldet["moodle|" + heute] = { zeit: new Date(jetzt).toISOString(), issue: nr };
    } catch (e) { log("[wächter] Meldung ging nicht: " + e.message); }
  }

  for (const k of Object.keys(stand.gemeldet)) if (Date.parse(stand.gemeldet[k].zeit) < jetzt - 45 * TAG) delete stand.gemeldet[k];
  if (JSON.stringify(stand) !== vorher) { fs.writeFileSync(standPfad, JSON.stringify(stand, null, 1) + "\n"); ausgabe("zustand", "1"); }
  return ergebnis;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { webApp } = await import("../vorlesung/neu.mjs");
  const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  if (!process.env.STUDIUM_URL) { console.log("[wächter] STUDIUM_URL fehlt"); process.exit(0); }
  await lauf({ env: process.env, wurzel, webApp, holen: fetch, log: (t) => console.log(t) });
}
