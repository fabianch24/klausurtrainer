// Wächter (ab 5.68, Fabian 07.12.2026: „das soll eigentlich nicht nochmal passieren, dass eine Vorlesung fehlt und das sogar nach der Vorlesung“).
// Läuft im Ablauf „Neue Vorlesungen“ nach dem OLAT-Abruf und prüft zwei Dinge:
//  1. Folien nach der Vorlesung: Für jeden Vorlesungstermin laut Stundenplan (STUNDENPLAN_START in werkzeug/abruf/Code.gs), der 4 bis 36 Stunden
//     vorbei ist, muss seit dem vorigen Termin des Fachs eine neue PDF unter <Fach>/Vorlesungen in Drive liegen. Bis 4 Stunden nach dem Ende
//     versuchen es Google-Skript und dieser Ablauf weiter (Lauf 45 Minuten nach Ende, Moodle alle 3 Stunden), erst danach kommt eine Meldung.
//  2. Moodle-Abruf: Liegt eine Datei seit über 6 Stunden in Moodle, aber nicht in Drive (weder gleicher Name noch gleiche Größe, also auch
//     nach dem Umbenennen erkannt), läuft das Google-Skript „Studium-Abruf“ nicht (so am 05.–07.12.2026: Projekt im Papierkorb).
// Meldung als GitHub-Issue mit Erwähnung, das schickt Fabian eine Mail. Je Termin bzw. je Tag höchstens einmal (vorlesungen/waechter.json).
// Kommen die Folien später doch, schließt der Wächter das Issue mit einem Kommentar (wieder eine Mail). Nur lesend gegenüber Moodle.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MOODLE = "https://moodle.studiumdigitale.uni-frankfurt.de/moodle";
const STUNDE = 36e5, TAG = 24 * STUNDE;
export const WARTEN = 4 * STUNDE, FENSTER = 36 * STUNDE, MOODLE_ALT = 6 * STUNDE, MOODLE_TAGE = 14;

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
// Moodle-Dateien, die seit über 6 Stunden (und höchstens 14 Tage) da sind, aber nicht in Drive. alle: Antwort „alle“ der Web-App
export function moodleFehlt(moodle, alle, jetzt) {
  const namen = new Set(alle.map((d) => String(d.name).toLowerCase())), groessen = new Set(alle.map((d) => d.groesse));
  return moodle.filter((m) => /\.(pdf|docx|pptx|txt|md)$/i.test(m.name) && m.groesse <= 30 * 1024 * 1024 && m.zeit < jetzt - MOODLE_ALT && m.zeit > jetzt - MOODLE_TAGE * TAG
    && !namen.has(m.name.toLowerCase()) && !groessen.has(m.groesse));
}
const datumText = (k) => new Date(k + "T12:00:00Z").toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "UTC" });

async function moodleDateien(K, auslassen) {
  const { env, holen } = K;
  const r = await holen(MOODLE + "/login/token.php", { method: "POST", body: new URLSearchParams({ username: env.OLAT_BENUTZER, password: env.OLAT_PASSWORT, service: "moodle_mobile_app" }).toString(), headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "error", signal: AbortSignal.timeout(60000) });
  const antwort = await r.json().catch(() => ({})), token = antwort.token;
  if (!/^[0-9a-f]{32}$/i.test(token || "")) throw new Error("kein Moodle-Zugang (HTTP " + r.status + ", " + String(antwort.errorcode || antwort.error || "ohne Grund").slice(0, 120) + ")");
  const ruf = async (fn, args = {}) => {
    const b = new URLSearchParams({ wstoken: token, wsfunction: fn, moodlewsrestformat: "json", ...args });
    const j = await (await holen(MOODLE + "/webservice/rest/server.php", { method: "POST", body: b.toString(), headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(60000) })).json();
    if (j && j.exception) throw new Error(fn + ": " + (j.errorcode || j.message));
    return j;
  };
  const info = await ruf("core_webservice_get_site_info"), jetzt = Date.now() / 1000, aus = [];
  const kurse = (await ruf("core_enrol_get_users_courses", { userid: String(info.userid) }))
    .filter((k) => k.visible !== 0 && (!k.enddate || k.enddate > jetzt - 60 * 86400) && !auslassen.some((r2) => r2.test(k.fullname + " " + k.shortname)));
  for (const k of kurse) for (const a of await ruf("core_course_get_contents", { courseid: String(k.id) })) for (const m of a.modules || []) {
    if (m.uservisible === false || (m.modname !== "resource" && m.modname !== "folder")) continue;
    for (const c of m.contents || []) if (c.type === "file" && c.fileurl) aus.push({ kurs: k.shortname || k.fullname, name: c.filename, groesse: c.filesize || 0, zeit: (c.timemodified || 0) * 1000 });
  }
  return aus;
}

async function issue(K, titel, text) { // GitHub-Issue mit Erwähnung: GitHub schickt Fabian eine Mail
  const { env, holen } = K;
  if (!env.GH_TOKEN || !env.GITHUB_REPOSITORY) { K.log("[wächter] (kein GitHub-Zugang, Meldung nur im Protokoll) " + titel); return null; }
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

  // 2. Läuft der Moodle-Abruf im Google-Skript?
  if (env.OLAT_BENUTZER && env.OLAT_PASSWORT) {
    try {
      const [moodle, alle] = [await (K.moodleDateien || moodleDateien)(K, plan.auslassen), (await webApp(K, { was: "alle" })).dateien || []];
      const fehlt = moodleFehlt(moodle, alle, jetzt), heute = new Date(jetzt).toISOString().slice(0, 10);
      ergebnis.moodle = fehlt;
      log("[wächter] Moodle: " + moodle.length + " Dateien, " + fehlt.length + " seit über 6 Stunden nicht in Drive.");
      if (fehlt.length && !stand.gemeldet["moodle|" + heute]) {
        const nr = await issue(K, "Moodle-Abruf hängt: " + fehlt.length + (fehlt.length === 1 ? " Datei fehlt" : " Dateien fehlen") + " in Drive",
          "Diese Dateien liegen seit über 6 Stunden in Moodle, aber nicht in Drive › Studium:\n" + fehlt.slice(0, 15).map((m) => "- " + m.kurs + ": " + m.name + " (" + new Date(m.zeit).toLocaleString("de-DE", { timeZone: "Europe/Berlin" }) + ")").join("\n")
          + "\n\nWahrscheinlich läuft das Google-Skript „Studium-Abruf“ nicht. Bitte prüfen: script.google.com/home/triggers (Auslöser „abrufen“ vorhanden?) und der Papierkorb von script.google.com (so war es am 05.12.2026). "
          + "Hast du eine dieser Dateien absichtlich gelöscht, kannst du das Issue einfach schließen.");
        stand.gemeldet["moodle|" + heute] = { zeit: new Date(jetzt).toISOString(), issue: nr };
      }
    } catch (e) { log("[wächter] Moodle prüfen ging nicht: " + e.message); }
  } else log("[wächter] Ohne HRZ-Zugang kein Moodle-Abgleich.");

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
