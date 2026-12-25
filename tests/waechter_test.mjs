// Wächter (ab 5.68): Stundenplan aus Code.gs, Frankfurter Zeit, Folien nach der Vorlesung, Moodle-Abgleich, Meldung nur einmal
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ausCode, termine, berlin, vorlesungsTermine, folienPruefung, moodleProblem, lauf } from "../werkzeug/waechter/pruefen.mjs";

const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fehler = 0;
const ok = (b, t) => { console.log((b ? "ok   " : "FEHLER ") + t); if (!b) fehler++; };

const code = fs.readFileSync(path.join(wurzel, "werkzeug/abruf/Code.gs"), "utf8"), plan = ausCode(code);
ok(plan.start.some((s) => s[0] === "fw1-v" && s[3] === "FW1 Sprachwissenschaft"), "Stundenplan aus Code.gs gelesen");
ok(plan.auslassen.length && plan.auslassen[0] instanceof RegExp, "Ausgelassene Kurse aus Code.gs gelesen");
const fw = vorlesungsTermine(plan)["FW1 Sprachwissenschaft"];
ok(fw[8].tag === "2026-12-07", "Sprachwissenschaft: Termin 9 ist Montag 07.12.");
ok(berlin("2026-12-07", "14:00") === Date.parse("2026-12-07T13:00:00Z"), "Winterzeit: 14 Uhr Frankfurt = 13 Uhr UTC");
ok(berlin("2026-07-06", "14:00") === Date.parse("2026-07-06T12:00:00Z"), "Sommerzeit: 14 Uhr Frankfurt = 12 Uhr UTC");
ok(!termine("2026-12-14", 3, plan.frei).includes("2026-12-21"), "Weihnachtspause zählt nicht");
ok(!vorlesungsTermine(plan)["G1 Arithmetik"].some((t) => t.id === "g1-ue"), "Übungen zählen nicht als Vorlesung");

// Folien nach der Vorlesung: 07.12., 20 Uhr Frankfurt
const abends = Date.parse("2026-12-07T19:00:00Z");
const syntax = { name: "08. Vorlesung – Syntax I.pdf", fach: "FW1 Sprachwissenschaft", ort: "FW1 Sprachwissenschaft/Vorlesungen/Vorlesung 08", erstellt: Date.parse("2026-12-07T10:45:00Z") };
const morpho = { name: "07. Vorlesung – Morphologie II.pdf", fach: "FW1 Sprachwissenschaft", ort: "FW1 Sprachwissenschaft/Vorlesungen/Vorlesung 07", erstellt: Date.parse("2026-11-27T10:20:00Z") };
const tut = { name: "06. Tutorium – Morphologie 2.pdf", fach: "FW1 Sprachwissenschaft", ort: "FW1 Sprachwissenschaft/Tutorien/Tutorium 06", erstellt: Date.parse("2026-12-07T09:00:00Z") };
let p = folienPruefung(vorlesungsTermine(plan), [syntax, morpho], abends).find((x) => x.fach === "FW1 Sprachwissenschaft");
ok(p && p.nummer === 9 && p.neu.length === 1, "Folien vor der Vorlesung hochgeladen: zählen für den Termin");
p = folienPruefung(vorlesungsTermine(plan), [morpho, tut], abends).find((x) => x.fach === "FW1 Sprachwissenschaft");
ok(p && p.neu.length === 0, "Ohne neue Vorlesungsfolie (Tutorium zählt nicht): fehlt");
ok(!folienPruefung(vorlesungsTermine(plan), [morpho], Date.parse("2026-12-07T14:00:00Z")).some((x) => x.fach === "FW1 Sprachwissenschaft"), "Bis 4 Stunden nach dem Ende noch keine Meldung");
ok(!folienPruefung(vorlesungsTermine(plan), [morpho], Date.parse("2026-12-09T12:00:00Z")).some((x) => x.fach === "FW1 Sprachwissenschaft"), "Nach 36 Stunden keine Meldung mehr");

// Moodle-Abruf im Google-Skript: Stand der Web-App
const jetzt = Date.parse("2026-12-07T19:00:00Z"); // 20 Uhr Frankfurt
ok(moodleProblem("07.12.2026 18:30 · 0 neu · 41 Dateien gesehen", jetzt) === null, "Moodle-Abruf vor 1,5 Stunden: gut");
ok(/vor 2[0-9] Stunden/.test(moodleProblem("06.12.2026 21:11 · 0 neu · 41 Dateien gesehen", jetzt) || ""), "Moodle-Abruf seit fast einem Tag still: Problem");
ok(/Problem/.test(moodleProblem("07.12.2026 18:30 · 0 neu · 0 Dateien gesehen · Moodle: Zugang abgelaufen, bitte Moodle neu verbinden", jetzt) || ""), "Abgelaufener Zugang: Problem");
ok(!!moodleProblem("", jetzt), "Ohne Stand: Problem");

// Ganzer Lauf: meldet einmal, schließt, wenn die Folien kommen
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "waechter-"));
fs.mkdirSync(path.join(tmp, "vorlesungen")); fs.mkdirSync(path.join(tmp, "werkzeug/abruf"), { recursive: true });
fs.writeFileSync(path.join(tmp, "werkzeug/abruf/Code.gs"), code);
const issues = [], rufe = [];
const holen = async (url, o = {}) => { rufe.push((o.method || "GET") + " " + url); if (/\/issues$/.test(url)) { issues.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ number: 41 }) }; } return { ok: true, json: async () => ({}) }; };
let liste = [morpho];
const K = { env: { GH_TOKEN: "x", GITHUB_REPOSITORY: "fabianch24/klausurtrainer", OLAT_BENUTZER: "u", OLAT_PASSWORT: "p" }, wurzel: tmp, holen, log: () => {}, jetzt: abends,
  webApp: async (K2, b) => b.was === "liste" ? { ok: true, dateien: liste } : { ok: true, stand: mstand } };
let mstand = "07.12.2026 18:30 · 0 neu · 41 Dateien gesehen";
await lauf(K);
ok(issues.length === 1 && /Sprachwissenschaft/.test(issues[0].title) && /@fabianch24/.test(issues[0].body), "Fehlende Folien: ein Issue mit Erwähnung");
await lauf(K);
ok(issues.length === 1, "Zweiter Lauf meldet nicht noch einmal");
liste = [morpho, syntax]; K.jetzt = abends + 36e5;
await lauf(K);
ok(rufe.some((r) => /PATCH .*issues\/41$/.test(r)), "Folien später da: Issue wird geschlossen");
const st = JSON.parse(fs.readFileSync(path.join(tmp, "vorlesungen/waechter.json"), "utf8"));
ok(st.gemeldet["FW1 Sprachwissenschaft|2026-12-07"].erledigt, "Stand merkt sich das Erledigte");
ok(!issues.some((i) => /Moodle/.test(i.title)), "Moodle-Abruf läuft: keine Meldung");
mstand = "05.12.2026 21:11 · 0 neu · 41 Dateien gesehen"; await lauf(K);
ok(issues.some((i) => /Moodle-Abruf läuft nicht/.test(i.title) && /05\.12\. um 21:11/.test(i.body)), "Moodle-Abruf still: Issue mit letzter Zeit");
await lauf(K);
ok(issues.filter((i) => /Moodle/.test(i.title)).length === 1, "Moodle-Meldung höchstens einmal am Tag");
// Offene Meldung mit gleichem Titel (waechter.json ging nach einem roten Lauf verloren): nicht noch einmal
{ let neu = 0; const h = async (u, o = {}) => { if (/state=open/.test(u)) return { ok: true, json: async () => [{ number: 7, title: "Moodle-Abruf läuft nicht" }] }; if (o.method === "POST") neu++; return { ok: true, json: async () => ({ number: 8 }) }; };
  fs.rmSync(path.join(tmp, "vorlesungen", "waechter.json"), { force: true });
  await lauf({ ...K, holen: h, jetzt: Date.parse("2027-01-02T12:00:00Z"), webApp: async (_k, b) => (b.was === "liste" ? { dateien: [] } : { stand: "01.01.2027 01:00" }) });
  ok(neu === 0, "Schon offene Meldung wird nicht doppelt angelegt"); }
fs.rmSync(tmp, { recursive: true, force: true });

if (fehler) { console.log(fehler + " Wächter-Prüfungen fehlgeschlagen"); process.exit(1); }
console.log("Wächter: alle Prüfungen bestanden");
