// Neue Vorlesungen → Lernpfad. Läuft in GitHub Actions (.github/workflows/vorlesungen.yml), nie auf der Website.
// 1. Fragt die Web-App des Google-Skripts „Studium-Abruf“ (werkzeug/abruf/Code.gs, doPost) nach den PDFs in den Fachordnern.
//    Anmeldung mit dem OIDC-Ausweis dieses Workflows (kein gemeinsames Geheimnis). Adresse: STUDIUM_URL.
// 2. Überspringt Bekanntes (vorlesungen/verarbeitet.json), Aufgabenblätter und Literatur (nach Dateiname) und Folien, die schon
//    im Lernpfad sind (gleicher Pfad oder fast gleicher Folientext). Tutorien der Sprachwissenschaft kommen nur ins KI-Material.
// 3. Liest die Folien (pdftotext, eine PDF-Seite = eine Folie). Ein Modell ordnet ein (Vorlesung? welche Nummer?), ein starkes
//    Modell baut die Einheit nach Fabians Regeln (Bauplan, „Regeln für gute Aufgaben“), ein Prüfdurchgang vergleicht jede Aufgabe
//    mit den Folien. Strittiges fliegt raus. Kostenlose Modelle: Gemini (PDF und Text), Ausweichen auf Groq (nur Text).
//    Ab 7.20: Erklärungen, die nur eine Folie nennen, werden nachgeschrieben, und ein zweites Modell löst Fragen und Aussagen
//    blind (Gegenprobe gegen falsche und mehrdeutige Aufgaben).
// 4. Schreibt src/inhalt/<kürzel>/vNN.json und material/<kürzel>-vNN.k.txt. Bauen, Prüfen, Veröffentlichen macht der Workflow.
// Aufruf: node werkzeug/vorlesung/neu.mjs          neue Vorlesungen verarbeiten
//         node werkzeug/vorlesung/neu.mjs --rot    Prüfungen waren rot: neue Dateien verwerfen, als Fehler merken
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { veredeln } from "./veredeln.mjs";

export const FAECHER = { "BW-A Sb1": "sb1", "BW-A Sb2": "sb2", "FD1 Literaturdidaktik": "fd1", "FW1 Sprachwissenschaft": "fw1", "G1 Arithmetik": "g1" };
// Fächer nur fürs KI-Material (ab 5.20): keine Einheit im Lernpfad, kein Modell. Die KI kann damit während der Übung antworten.
// Arithmetik (G1): Vorlesungen werden <kz>-vNN, Aufgabenblätter <kz>ueb-vNN, Lösungsskizzen <kz>loe-vNN.
export const NUR_KI = new Set(["g1"]);
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const STARK = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
const LEICHT = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"];
const GRAFIKEN = ["kette", "reihe", "baum", "matrix", "stufen", "zeit", "vergleich", "kreis"];
const MIN = { karten: 8, fragen: 6, aussagen: 5 };
const zwei = (n) => String(n).padStart(2, "0");

/* ---------- Reine Hilfen (getestet in tests/vorlesung_test.mjs) ---------- */

// Urteil allein aus dem Dateinamen. null = genauer ansehen.
// Nach drei Fehlversuchen nicht aufgeben: höchstens alle 6 Stunden ein neuer Versuch (z. B. wenn ein Kontingent wieder frei ist).
// Mathe (ab 5.35): Vorlesungen eines Nur-KI-Fachs werden zusätzlich Einheiten, sobald es das Modul gibt (src/inhalt/g1/modul.py).
// Schon als KI-Material abgelegte Vorlesungen kommen dafür einmal neu dran. Übungen und Lösungen bleiben nur KI-Material.
export function einheitTrotzNurKi(kz, name, module, alt, jetzt = Date.now()) {
  return NUR_KI.has(kz) && !!(module && module[kz]) && nurKiArt(name) === "v" && (!alt || alt.ergebnis === "material" || darfVersuchen(alt, jetzt));
}
export function darfVersuchen(alt, jetzt = Date.now()) {
  if (!alt) return true;
  // Einmal nachprüfen: Vor 5.18 genügte das Wort des Modells für „entspricht Vorlesung N“ (Fehler Sb2 „Bildung“). Neue Einträge haben stufe 2.
  if (alt.ergebnis === "schon-da" && /^Einordnung: entspricht/.test(alt.grund || "") && !alt.stufe) return true;
  if (alt.ergebnis !== "fehler") return false;
  if ((alt.versuche || 0) < 3) return true;
  // ab 5.37.1: jeder weitere Fehlversuch verdoppelt die Pause (6, 12, 24 Stunden … höchstens 8 Tage), damit eine Datei, die nie klappt, kein Kontingent frisst
  const t = Date.parse(String(alt.zeit || "") + (/Z$/.test(alt.zeit || "") ? "" : "Z")), pause = 6 * 3600 * 1000 * 2 ** Math.min(5, (alt.versuche || 0) - 3);
  return !isFinite(t) || jetzt - t > pause;
}
// Ausgelastete oder ausgefallene Modelle sind nicht die Schuld der Datei: zählt nicht als Versuch, der Lauf hört auf.
export function zaehltAlsVersuch(fehler) {
  return !/\b(429|413|5\d\d)\b|RESOURCE_EXHAUSTED|quota|Kontingent|rate.?limit|too large|nicht verfügbar|Kein Gemini|Kein Modell|timeout|Zeit abgelaufen|ECONNRESET|fetch failed/i.test(String(fehler || ""));
}
export function regelUrteil(name, kz) {
  const n = name.normalize("NFC");
  if (/(^|[^a-zäöü])tut(orium|orien)?([^a-zäöü]|$)/i.test(n)) return { ergebnis: kz === "fw1" ? "tutorium" : "kein-lernpfad", grund: "Tutorium" };
  if (/aufgabe(?!n?orient)|übung|uebung|selbsteinsch|vorlage|lösung|loesung|protokoll|klausur|handout|reader|leitfaden|anleitung|formular|bogen|zulassung|termine/i.test(n))
    return { ergebnis: "keine-vorlesung", grund: "Dateiname: Aufgabe oder Material" };
  if (/\b(19|20)\d\d\b/.test(n) && !/vorlesung|sitzung|folien|\bv\s?\d|ev\s?\d/i.test(n)) return { ergebnis: "keine-vorlesung", grund: "Dateiname: Literatur" };
  return null;
}

// Nummer der Sitzung aus dem Dateinamen (EV6_…, Folien zur Sitzung 05, 05 Thema …, …_V05_…, 3. Vorlesung …).
export function nummerAusName(name) {
  const muster = [/(?:^|[^a-z])ev\s?(\d{1,2})(?!\d)/i, /sitzung\s*(\d{1,2})(?!\d)/i, /(\d{1,2})\.?\s*vorlesung/i, /vorlesung\s*(\d{1,2})(?!\d)/i,
    /(?:^|[_\s-])v(\d{1,2})(?=[_\s.-]|$)/i, /^(\d{1,2})(?=[\s._-])/];
  for (const m of muster) { const t = m.exec(name); if (t && +t[1] >= 1 && +t[1] <= 40) return +t[1]; }
  return null;
}

// Wie viel des neuen Textes steckt schon im alten? Anteil gemeinsamer Wort-Dreiergruppen (0 bis 1).
export function aehnlichkeit(neu, alt) {
  const gruppen = (t) => { const w = String(t).toLowerCase().match(/[a-zäöüß]{3,}/g) || [], s = new Set(); for (let i = 0; i + 2 < w.length; i++) s.add(w[i] + " " + w[i + 1] + " " + w[i + 2]); return s; };
  const a = gruppen(neu), b = gruppen(alt);
  if (!a.size) return 0;
  let gemeinsam = 0; for (const g of a) if (b.has(g)) gemeinsam++;
  return gemeinsam / a.size;
}

// Sagt das Modell „entspricht Vorlesung N“, muss der Folientext auch zu N passen. Sonst ist es eine neue Sitzung: Moodle zählt
// pro Themenbereich neu ab 1 („1. Bildung“), und eine neue Dozentin beginnt wie eine Einführung („Wer erwartet Sie hier?“).
// Fehler vom 16.11.: Die Sb2-Vorlesung „Bildung“ (Hummrich) galt als Vorlesung 1, obwohl kaum ein Satz gleich war (Ähnlichkeit 0,01).
export function entsprichtWirklich(neu, materialAlt) {
  if (materialAlt == null) return true; // nichts zum Vergleichen: dem Modell glauben
  return aehnlichkeit(neu, materialAlt) >= 0.15;
}

// Art einer Datei in einem Fach nur fürs KI-Material: "v" Vorlesung, "ueb" Aufgabenblatt, "loe" Lösungsskizze, null = nicht aufnehmen
export function nurKiArt(name) {
  const n = String(name);
  if (/vorlage|feedback|video|\.(pptx?|docx?|mp4|mov)$/i.test(n)) return null;
  if (/\b(19|20)\d\d\b/.test(n) && !/vorlesung|sitzung|folien|(ü|ue)bung|\bv\s?\d|(ü|ue)b\s?\d/i.test(n)) return null; // Literatur (Jahreszahl im Namen)
  if (/l(ö|oe|o)sung|selbstkontroll/i.test(n)) return "loe";
  if (/(ü|ue)bung|aufgabenblatt|(^|[^a-z])(ü|ue)b\s?\d/i.test(n)) return "ueb";
  return "v";
}
export function uebungsNr(name) {
  const m = /(?:(?:ü|ue)bung|(?:ü|ue)b)[\s._-]*0?(\d{1,2})(?!\d)/i.exec(name) || /^(\d{1,2})(?=[.\s_-])/.exec(name);
  return m && +m[1] >= 1 && +m[1] <= 40 ? +m[1] : null;
}
// Kurzer Titel für die Quellenangaben der KI: Teil nach dem Gedankenstrich im Dateinamen, sonst die erste Zeile der ersten Folie
export function titelAus(name, seiten) {
  const n = String(name).replace(/\.[a-z0-9]+$/i, "");
  const nachStrich = n.split(/\s[–-]\s/).slice(1).join(" – ").trim();
  if (nachStrich) return nachStrich.slice(0, 60);
  const erste = String((seiten || [])[0] || "").split("\n").map((z) => z.replace(/\s+/g, " ").trim()).find((z) => z.length >= 4 && !/^\d+(\s*\/\s*\d+)?$/.test(z));
  return (erste || n.replace(/_/g, " ")).slice(0, 60);
}

export function waehleNr(vorschlaege, vorhanden) {
  for (const n of vorschlaege) if (Number.isInteger(n) && n >= 1 && n <= 40 && !vorhanden.includes(n)) return n;
  return Math.max(0, ...vorhanden) + 1;
}

export function jsonAus(text) {
  const t = String(text || "").replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

const text = (s, max) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
// Nur Stoff, nicht die Veranstaltung (ab 5.27, Fabians Wunsch): Fragen nach Aufbau, Ablauf oder Organisation der Vorlesung fallen weg,
// Foliennummern verschwinden aus Fragen und Kartenvorderseiten (die Folie steht im Feld folie). Gleiche Regeln in src/daten.py.
const VL = "(?:vorlesung|sitzung(?!\\s+(?:des|der|eines|einer)\\b)|veranstaltung|foliensatz|präsentation)";
const UEBER_VL = new RegExp("\\b" + VL + "\\b[^.?!]{0,50}\\b(?:aufbau|aufgebaut|gliederung|gliedert|ablauf|abläuft|vorgehen|beginnt|endet|zuerst|zuletzt|handzeichen)\\b"
  + "|\\b(?:aufbau|gliederung|ablauf|methodische vorgehen|handzeichen)\\b[^.?!]{0,50}\\b(?:der|dieser|in der) " + VL, "i");
const FOLIE_IM_TEXT = /\s*\((?:Folien?|F\.?)\s*\d+(?:\s*[–-]\s*\d+)?\)|\s+(?:laut|auf|siehe)\s+(?:der\s+)?Folie\s*\d+\b/gi;
export const ueberVorlesung = (t) => UEBER_VL.test(String(t || ""));
export const ohneFolie = (t) => String(t || "").replace(FOLIE_IM_TEXT, "").trim();
const ohneMarkdown = (s) => s.replace(/\*\*|\*|`/g, "").trim();

// Folienangabe prüfen: "12", 12, "12-14", "12–14", "F12". Ergebnis: Zahl, "12–14" oder null.
export function folie(f, folien) {
  const z = (String(f ?? "").match(/\d+/g) || []).map(Number);
  if (!z.length || z.length > 2 || z.some((n) => n < 1 || n > folien)) return null;
  return z.length === 2 && z[1] > z[0] ? z[0] + "–" + z[1] : z[0];
}

// Recap säubern: nur bekannte Grafik-Typen und geschlossene Blöcke, Folienangaben im gültigen Bereich.
// Markdown-Tabellen werden zur Grafik „matrix“: Deren Spalten sind nie schmaler als das längste Wort und scrollen auf dem
// Handy seitlich. In einer normalen Tabelle ragen lange Wörter wie „Differenzierungsform“ bei 360 px aus der Zelle.
export function tabellenAlsMatrix(zeilen) {
  const aus = []; let imBlock = false;
  for (let i = 0; i < zeilen.length; i++) {
    const t = zeilen[i].trim();
    if (t.startsWith(":::")) imBlock = t !== ":::"; // ":::typ" öffnet, ":::" schließt
    if (imBlock || t === ":::" || !t.startsWith("|")) { aus.push(zeilen[i]); continue; }
    let ende = i; while (ende < zeilen.length && zeilen[ende].trim().startsWith("|")) ende++;
    const reihen = zeilen.slice(i, ende).map((z) => z.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()))
      .filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c) || !c));
    if (reihen.length >= 2 && reihen[0].length >= 2) aus.push(":::matrix", ...reihen.map((r) => r.join(" | ")), ":::");
    else for (const r of reihen) aus.push("- " + r.filter(Boolean).join(" · "));
    i = ende - 1;
  }
  return aus;
}
export function recapSaeubern(md, folien) {
  const zeilen = tabellenAlsMatrix(String(md || "").replace(/```[a-z]*\n?/gi, "").split("\n")), aus = [];
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i], kopf = /^:::\s*(\S+)\s*(.*)$/.exec(z.trim());
    if (!kopf || z.trim() === ":::") { if (z.trim() !== ":::") aus.push(z); continue; }
    let ende = i + 1; while (ende < zeilen.length && zeilen[ende].trim() !== ":::") ende++;
    const block = zeilen.slice(i + 1, ende);
    if (GRAFIKEN.includes(kopf[1]) && ende < zeilen.length && block.some((x) => x.trim())) aus.push(":::" + kopf[1] + (kopf[2] ? " " + kopf[2] : ""), ...block, ":::");
    else { if (kopf[2]) aus.push("**" + kopf[2].replace(/\*/g, "") + "**"); for (const x of block) if (x.trim()) aus.push("- " + x.replace(/^\s*[#-]\s*/, "").replace(/\s*::\s*/, ": ").replace(/\s*\|\s*/g, " · ").trim()); }
    i = ende;
  }
  return aus.join("\n").replace(/\(F(\d+)(?:[–-](\d+))?\)/g, (m, a, b) => (+a >= 1 && +a <= folien && (!b || (+b > +a && +b <= folien)) ? m : ""))
    .replace(/\n{3,}/g, "\n\n").trim().slice(0, 14000);
}

// Rohantwort des Modells → Einheit im Format der Inhaltsdateien (IDs, richtige Antworten zuerst, Folien geprüft).
// format: { optionen: [Anzahlen], einfach: nur eine richtige Antwort }.
export function baueEinheit(roh, { kz, nr, folien, format = {} }) {
  const id = (e) => `${kz}-v${nr}-${e}`, weg = [];
  // ab 5.37.3: GPT-OSS schreibt gern geschützte Bindestriche (U+2011). Daran darf der Browser nicht umbrechen, lange Wörter ragten
  // aus schmalen Knöpfen („Verbal‑phonologische“ bei 360 px). Deshalb normale Bindestriche.
  const r = roh && typeof roh === "object" ? JSON.parse(JSON.stringify(roh).replace(/[‐‑]/g, "-")) : {};
  const liste = (x) => (Array.isArray(x) ? x : []);
  const karten = [], fragen = [], aussagen = [], reihen = [];
  for (const k of liste(r.karten)) {
    const vorne = ohneFolie(text(k && k.vorne, 200)), hinten = text(k && k.hinten, 500), f = folie(k && k.folie, folien);
    if (!vorne || !hinten || f == null) { weg.push("Karte: " + (vorne || "leer")); continue; }
    if (ueberVorlesung(vorne)) { weg.push("Über die Vorlesung: " + vorne.slice(0, 60)); continue; }
    const d = { id: id("k" + zwei(karten.length + 1)), vl: nr, vorne, hinten, folie: f };
    // Zuordnungspaar (ab 5.46): ["Begriff", "kurze Bedeutung"], weil die Vorderseite jetzt eine Frage ist. Alt: true, wenn beide Seiten kurz sind
    const pa = Array.isArray(k.paar) && k.paar.length === 2 ? [ohneMarkdown(text(k.paar[0], 40)), ohneMarkdown(text(k.paar[1], 90))] : null;
    if (pa && pa[0] && pa[1]) d.paar = pa;
    else if (k.paar === true && ohneMarkdown(vorne).length <= 40 && ohneMarkdown(hinten).length <= 90) d.paar = [ohneMarkdown(vorne), ohneMarkdown(hinten)];
    karten.push(d);
  }
  const erlaubt = Array.isArray(format.optionen) && format.optionen.length ? format.optionen : [4, 5, 6];
  for (const q of liste(r.fragen)) {
    const frage = ohneFolie(text(q && q.frage, 700)), erkl = text(q && q.erklaerung, 700), f = folie(q && q.folie, folien);
    if (ueberVorlesung(frage)) { weg.push("Über die Vorlesung: " + frage.slice(0, 60)); continue; }
    let richtig = liste(q && q.richtig).map((x) => ohneFolie(text(x, 300))).filter(Boolean), falsch = liste(q && q.falsch).map((x) => ohneFolie(text(x, 300))).filter(Boolean);
    falsch = falsch.filter((x) => !richtig.includes(x));
    if (format.einfach) richtig = richtig.slice(0, richtig.length === 1 ? 1 : 0);
    const max = Math.max(...erlaubt);
    if (richtig.length + falsch.length > max) falsch = falsch.slice(0, Math.max(0, max - richtig.length));
    const antworten = [...richtig, ...falsch];
    if (!frage || !erkl || f == null || !richtig.length || !falsch.length || !erlaubt.includes(antworten.length) || new Set(antworten).size !== antworten.length) { weg.push("Frage: " + (frage || "leer").slice(0, 60)); continue; }
    const stufe = [1, 2, 3].includes(q.stufe) ? q.stufe : 2;
    fragen.push({ id: id("f" + zwei(fragen.length + 1)), vl: nr, stufe, frage, antworten, richtig: richtig.map((_, i) => i), mehrfach: richtig.length > 1, erklaerung: erkl, folie: f });
  }
  for (const a of liste(r.aussagen)) {
    const t = ohneFolie(text(a && a.text, 400)), erkl = text(a && a.erklaerung, 600), f = folie(a && a.folie, folien);
    if (ueberVorlesung(t)) { weg.push("Über die Vorlesung: " + t.slice(0, 60)); continue; }
    const wahr = a && (a.wahr === true || a.wahr === "true" || a.wahr === "wahr") ? true : a && (a.wahr === false || a.wahr === "false" || a.wahr === "falsch") ? false : null;
    if (!t || !erkl || f == null || wahr === null) { weg.push("Aussage: " + (t || "leer").slice(0, 60)); continue; }
    aussagen.push({ id: id("a" + zwei(aussagen.length + 1)), vl: nr, text: t, wahr, erklaerung: erkl, folie: f });
  }
  for (const s of liste(r.reihen)) {
    const frage = ohneFolie(text(s && s.frage, 300)), schritte = liste(s && s.schritte).map((x) => ohneFolie(text(x, 200))).filter(Boolean), erkl = text(s && s.erklaerung, 600), f = folie(s && s.folie, folien);
    if (ueberVorlesung(frage)) { weg.push("Über die Vorlesung: " + frage.slice(0, 60)); continue; }
    if (!frage || !erkl || f == null || schritte.length < 3 || schritte.length > 8 || new Set(schritte).size !== schritte.length) { weg.push("Reihenfolge: " + (frage || "leer").slice(0, 60)); continue; }
    reihen.push({ id: id("r" + zwei(reihen.length + 1)), vl: nr, frage, schritte, erklaerung: erkl, folie: f });
  }
  // Fristen (ab 5.51, Fabians Wunsch: Fristen von neuen Folien in „Mein Tag“): nur mit gültigem Datum (dieses bis übernächstes Jahr)
  // und Folie, höchstens 6. Die App trägt künftige davon einmal als eigene Frist ein (87-tag.js, index.json „fristen“).
  const fristen = [], jahr = new Date().getFullYear();
  for (const t of liste(r.fristen)) {
    const was = ohneMarkdown(text(t && t.was, 80)), datum = text(t && t.datum, 10), f = folie(t && t.folie, folien), u = text(t && t.uhrzeit, 5);
    const d = /^\d{4}-\d\d-\d\d$/.test(datum) ? new Date(datum + "T12:00:00Z") : null;
    const gut = was && d && !isNaN(d) && d.toISOString().slice(0, 10) === datum && d.getUTCFullYear() >= jahr - 1 && d.getUTCFullYear() <= jahr + 2 && f != null;
    if (!gut || fristen.length >= 6 || fristen.some((x) => x.datum === datum && x.was === was)) { weg.push("Frist: " + (was || "leer")); continue; }
    const uhr = /^([01]?\d|2[0-3]):[0-5]\d$/.test(u) ? u.padStart(5, "0") : "";
    fristen.push({ id: id("t" + zwei(fristen.length + 1)), vl: nr, was, datum, ...(uhr ? { uhrzeit: uhr } : {}), folie: f });
  }
  const recap = recapSaeubern(r.recap, folien);
  const einheit = { titel: text(r.titel, 80), datum: text(r.datum, 30), recap, karten, fragen, aussagen, reihen, fristen };
  return { einheit, weg, genug: genug(einheit) };
}
export const genug = (e) => e.karten.length >= MIN.karten && e.fragen.length >= MIN.fragen && e.aussagen.length >= MIN.aussagen && e.recap.length >= 300;

// Überblick in Abschnitte je ###-Überschrift (für den Prüfdurchgang), und wieder zusammen.
export function abschnitte(recap) {
  const teile = []; let akt = null;
  for (const z of String(recap).split("\n")) { if (/^###\s/.test(z) || !akt) { akt = { titel: z.replace(/^###\s*/, ""), zeilen: [] }; teile.push(akt); } akt.zeilen.push(z); }
  return teile.map((t, i) => ({ id: "u" + (i + 1), titel: t.titel, text: t.zeilen.join("\n") }));
}

// Ergebnis des Prüfdurchgangs anwenden: beanstandete Aufgaben und Abschnitte fallen weg, IDs werden neu durchgezählt.
export function anwenden(einheit, probleme, { kz, nr }) {
  // Kennungen tolerant lesen: „k01“, „[k01]“, „K1“, „fw1-v6-k01“ und „u2“ meinen dasselbe wie in der Liste für den Prüfer.
  const norm = (x) => { const m = /([kfarut])0*(\d{1,3})\]?\s*$/i.exec(String(x || "").trim()); if (!m) return ""; const b = m[1].toLowerCase(); return b + (b === "u" ? String(+m[2]) : String(+m[2]).padStart(2, "0")); };
  const raus = new Set(probleme.filter((p) => p && ["falsch", "unbelegt", "mehrdeutig"].includes(String(p.urteil).toLowerCase())).map((p) => norm(p.id)).filter(Boolean));
  const kurz = (d) => d.id.split("-").pop();
  const neu = (arr, b) => arr.filter((d) => !raus.has(kurz(d))).map((d, i) => ({ ...d, id: `${kz}-v${nr}-${b}${zwei(i + 1)}` }));
  const recap = abschnitte(einheit.recap).filter((a) => !raus.has(a.id)).map((a) => a.text).join("\n").trim();
  return { ...einheit, recap, karten: neu(einheit.karten, "k"), fragen: neu(einheit.fragen, "f"), aussagen: neu(einheit.aussagen, "a"), reihen: neu(einheit.reihen, "r"), fristen: neu(einheit.fristen || [], "t"), entfernt: raus.size };
}

// Erklärung ohne echten Inhalt (ab 7.20): nur eine Folienangabe oder ein, zwei Stichwörter. Rechenwege mit „=“ zählen.
export function schwacheErklaerung(t) {
  if (/=/.test(String(t || ""))) return false;
  const rest = String(t || "").replace(/\([^()]*\)/g, " ").replace(/\b(?:Folien?|F)\s?\.?\s?\d+(?:\s?[–-]\s?\d+)?/g, " ");
  return (rest.match(/[A-Za-zÄÖÜäöüß]{2,}/g) || []).length < 5;
}

// Jüngstes Jahr unter den Datums- und Semesterangaben der Folien (nicht Jahreszahlen aus der Literatur), 0 = keine Angabe.
export function folienJahr(t) {
  let max = 0;
  const muster = /\b[0-3]?\d\.[01]?\d\.((?:20)?2\d)(?!\d)|(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|wintersemester|sommersemester|wise|sose|ws)[ ./]*(20\d\d)/gi;
  for (const m of String(t).matchAll(muster)) { const j = +(m[1] || m[2]); max = Math.max(max, j < 100 ? 2000 + j : j); }
  return max;
}
// Darf ein neuer Text das KI-Material ersetzen? Nie eine „(Fassung …)“ und nie Folien, die sichtbar aus einem früheren Jahr sind.
export function istVorjahr(name, neu, alt) {
  if (/\(Fassung /i.test(name)) return true;
  const a = folienJahr(neu), b = folienJahr(alt);
  return a > 0 && b > 0 && a < b;
}

export const kTxt = (seiten) => seiten.map((t, i) => `## F${i + 1}\n${String(t).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim()}`).join("\n\n") + "\n";
export const folientext = (seiten, max = 1500, gesamt = 90000) => {
  let aus = ""; for (let i = 0; i < seiten.length && aus.length < gesamt; i++) aus += `=== Folie ${i + 1} ===\n${String(seiten[i]).replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim().slice(0, max)}\n`;
  return aus;
};

/* ---------- Anweisungen an die Modelle ---------- */
const ERZEUGEN = `Du erstellst Lernmaterial für Fabian, Lehramtsstudent (Grundschule), aus EINER Vorlesung. Grundlage sind ausschließlich die Folien (PDF und Folientext mit Markierungen „=== Folie n ===“; n ist die Seitenzahl im PDF).
Regeln:
1. Nur was auf den Folien steht. Nichts erfinden, kein Allgemeinwissen ergänzen, keine Prüfungsanforderungen behaupten. Fehlt etwas, lass es weg.
2. Jede Karte, Frage, Aussage und Reihenfolge nennt in "folie" die Folie, auf der der Inhalt steht: eine Zahl ("12") oder einen Bereich ("12-14").
3. Rollen: Karten fragen Begriffe, Definitionen, Namen, Zahlen. Auswahlfragen prüfen Anwenden und Abgrenzen, am besten mit einer kurzen Unterrichtssituation oder einem Fallbeispiel (zwei bis drei Sätze, gern mit Namen). Aussagen prüfen typische Verwechslungen.
4. Falsche Antworten sind plausible Fehlvorstellungen: Begriffe derselben Folie oder Begriffsfamilie, der verwechselte Nachbarbegriff, die umgedrehte Richtung. Keine Unsinn-Optionen. Alle Antworten etwa gleich lang und gleich gebaut; die richtige ist nicht die längste. Absolute Wörter („immer“, „nie“) sparsam. Bei Aussagen dürfen Wörter wie „nur“, „stets“, „ausschließlich“ das Urteil nicht verraten: nicht bloß in falschen.
5. Fragestamm so, dass man die Antwort selbst erinnern kann („Welches Prinzip zeigt sich hier?“). Erklärung: zwei bis drei Sätze in eigenen Worten: warum die Lösung stimmt und was an den falschen Antworten nicht passt (die falsche Antwort beim Inhalt nennen, nie „Antwort B“, die Reihenfolge wird gemischt). Bei Aussagen: warum sie stimmt, bei falschen, was stattdessen gilt. Nie nur eine Folienangabe wie „Folie 12“.
6. Fachbegriffe genau wie auf den Folien. Mehrdeutige Begriffe auseinanderhalten (Wort: Wortform, syntaktisches Wort, Lexem; Laut: Phon, Phonem; Buchstabe: Graph, Graphem).
7. Kürzel von Modulen oder Prüfungen (z. B. FD1, BW-A, Sb1) nie allein, sondern ausgeschrieben. Jede andere Abkürzung beim ersten Auftreten in jeder Karte, Frage, Aussage und im Überblick ausschreiben, z. B. „IGLU (Internationale Grundschul-Lese-Untersuchung)“; steht die Langform nicht auf den Folien, die Abkürzung nur benutzen, wenn sie allgemein bekannt ist. Deutsch, kurz, nur das Wesentliche. Keine Dopplungen zwischen Karte, Aussage und Frage.
8. Nur Stoff, nicht die Veranstaltung: keine Karten, Fragen oder Reihenfolgen zu Aufbau, Gliederung oder Ablauf der Vorlesung, zu Handzeichen, Übungen, Spielen oder Aufgaben in der Sitzung, zu Terminen oder Organisation. Das kann man ohne die Folie nicht wissen, und es hat nichts mit dem Beruf zu tun. Keine Foliennummern in Fragen, Karten und Aussagen (die Folie steht nur im Feld "folie").
9. Karten (Fabians Regeln vom 28.11.2026): Reihenfolge erst Grundbegriffe („Was ist X?“), dann Unterscheidungen, dann Modelle sowie Autorinnen und Autoren, zuletzt Zahlen, Studien und Beispiele. Die Vorderseite ist eine kurze Frage, die man ohne die Vorlesung versteht: kein nackter Begriff, keine nackte Nummer, kein Kürzel ohne Zusammenhang (gut: „Was bedeutet **Schwung** in der Klassenführung nach Kounin?“). Die Rückseite beginnt mit der einfachen Antwort, danach folgt der Fachbegriff.
Gib NUR ein JSON-Objekt zurück.`;

function erzeugenAuftrag(modul, nr, titel, folien) {
  const fmt = modul.format || {}, heute = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const antworten = fmt.einfach ? `Jede Frage hat genau ${(fmt.optionen || [4])[0]} Antworten, davon genau EINE richtig (Liste "richtig" mit einem Eintrag).`
    : `Jede Frage hat ${(fmt.optionen || [4, 5, 6]).join(", ").replace(/, (\d+)$/, " oder $1")} Antworten; eine oder mehrere können richtig sein (Klausurformat: alle zutreffenden ankreuzen).`;
  return `Kurs: ${modul.titel}. Vorlesung ${nr}${titel ? " („" + titel + "“)" : ""}, ${folien} Folien.
Schon im Lernpfad: ${modul.vorlesungen.map((v) => v.nr + ". " + v.titel).join("; ")}. Wiederhole deren Stoff nicht.
${antworten}

Antworte mit genau diesem JSON:
{"titel": "Thema der Vorlesung, 1 bis 4 Wörter",
 "datum": "Datum der Sitzung, falls auf den Folien, sonst leer",
 "recap": "Überblick in Markdown (siehe unten)",
 "karten": [{"vorne": "kurze Frage, ohne die Vorlesung verständlich", "hinten": "einfache Antwort, dann der Fachbegriff, knapp", "folie": "12", "paar": ["Begriff", "kurze Bedeutung"]}],
 "fragen": [{"stufe": 3, "frage": "…", "richtig": ["…"], "falsch": ["…", "…", "…"], "erklaerung": "…", "folie": "12-14"}],
 "aussagen": [{"text": "…", "wahr": false, "erklaerung": "…", "folie": "7"}],
 "reihen": [{"frage": "In welcher Reihenfolge …?", "schritte": ["…", "…", "…"], "erklaerung": "…", "folie": "20"}],
 "fristen": [{"was": "Abgabeaufgabe 4: Lernziel hochladen", "datum": "JJJJ-MM-TT", "uhrzeit": "12:00", "folie": "13"}]}
Fristen ("fristen"): nur was Studierende bis zu einem Kalenderdatum erledigen müssen und was so auf den Folien steht (Abgabe, Hochladen, Anmeldung, Einreichung). Keine Sitzungstermine, keinen Klausurtermin, keine Fristen ohne Datum. "was" höchstens 80 Zeichen, "uhrzeit" leer, wenn keine genannt ist. Fehlt das Jahr, ergänze es passend (heute ist der ${heute}). Keine Fristen auf den Folien: leere Liste.
Mengen: 15 bis 25 Karten (mindestens 6 mit "paar": Begriff höchstens 40 Zeichen, Bedeutung höchstens 90 Zeichen, sonst "paar" weglassen), 12 bis 16 Fragen (stufe 1 Wissen, 2 Verstehen/Abgrenzen, 3 Anwenden an einem neuen Beispiel; mindestens 4 mit stufe 3; wo mehrere richtig sein dürfen, mal 1, mal 2 bis 4 richtige), 13 bis 16 Aussagen (etwa halb wahr, halb falsch; bei falschen sagt die Erklärung, was stattdessen stimmt), 0 bis 2 Reihenfolgen (nur wenn die Folien eine echte Abfolge zeigen, 3 bis 6 Schritte).

Überblick ("recap"): 4 bis 7 Abschnitte, jeder beginnt mit "### Überschrift". Listen mit "- ", **fett** für Fachbegriffe, Tabellen mit | Spalte | Spalte |. Folienangaben im Text als (F12) oder (F12–14).
Dazu 2 bis 4 Grafiken, genau in dieser Form (Zeilen ohne Einrückung, außer beim Baum):
:::vergleich Titel (F5–7)
# Erste Seite
- Punkt
# Zweite Seite
- Punkt
:::
:::baum Titel (F9)
Oberbegriff
  Unterbegriff :: kurze Erklärung
  Unterbegriff :: kurze Erklärung
:::
:::kette Titel (F3)
Erster Schritt :: Erklärung
-> Text am Pfeil
Zweiter Schritt :: Erklärung
:::
:::matrix Titel (F4)
 | Spalte A | Spalte B
Zeile 1 | Zelle | Zelle
Zeile 2 | Zelle | Zelle
:::
:::zeit Titel (F2)
1900 :: Ereignis
:::

Folien:
`;
}
const EINORDNEN = `Du ordnest eine PDF-Datei aus einem Uni-Kurs ein. Gib NUR ein JSON-Objekt zurück.`;
const PRUEFEN = `Du prüfst Lernmaterial streng gegen die Vorlesungsfolien. Für jedes Element: Steht der Inhalt so auf der angegebenen Folie (oder den Folien direkt daneben)? Ist die als richtig markierte Lösung eindeutig richtig und ist jede falsche Antwort eindeutig falsch? Stimmt bei Aussagen das Urteil wahr/falsch? Erfindet ein Überblick-Abschnitt etwas? Fragt ein Element nach Aufbau, Ablauf oder Organisation der Vorlesung statt nach dem Stoff, ist das auch ein Problem (urteil "unbelegt", grund "Veranstaltung"). Ausnahme: Elemente „Frist“ sind absichtlich Organisation. Prüfe bei ihnen nur, ob genau diese Frist mit diesem Datum auf der Folie steht (ein ergänztes Jahr ist in Ordnung).
Gib NUR JSON zurück: {"probleme": [{"id": "f03", "urteil": "falsch" | "unbelegt" | "mehrdeutig", "grund": "kurz"}]}. Nenne nur Elemente mit echtem Problem. Ist alles in Ordnung: {"probleme": []}.`;

// Zweitprüfung (ab 5.37, Fabians Wunsch 24.11.: jeder Überblick wird noch einmal geprüft). Ein zweites Modell prüft nur den Überblick
// gegen die Folien, auf die er sich beruft. Beanstandete Abschnitte fallen weg. Reihenfolge: GPT-OSS 120B über Cloudflare (wenn
// CLOUDFLARE_API_TOKEN und CLOUDFLARE_ACCOUNT_ID gesetzt sind), sonst Groq (nur kleine Anfragen), sonst Gemini Flash-Lite.
const ZWEIT = `Du prüfst einen Überblick (Lernzusammenfassung) streng gegen die Vorlesungsfolien. Für jeden Abschnitt [u1], [u2] …: Stimmt jede Aussage mit den Folien überein? Ist etwas falsch, verdreht, vertauscht oder erfunden? Nenne nur Abschnitte mit echtem Fehler, nicht Kürzungen oder andere Wortwahl.
Gib NUR JSON zurück: {"probleme": [{"id": "u2", "urteil": "falsch" | "unbelegt", "grund": "kurz"}]}. Ist alles richtig: {"probleme": []}.`;
export function folienFuer(recap, seiten, max = 30000) {
  const nr = new Set();
  for (const [, a, b] of String(recap).matchAll(/\bF(?:olien?)?\s?(\d+)(?:\s?[–-]\s?(\d+))?/g)) {
    const x = +a, y = Math.min(b ? +b : x, x + 12);
    for (let i = Math.max(1, x - 1); i <= Math.min(seiten.length, y + 1); i++) nr.add(i);
  }
  const liste = nr.size ? [...nr].sort((p, q) => p - q) : seiten.map((_, j) => j + 1);
  let aus = "";
  for (const i of liste) { if (aus.length >= max) break; aus += `=== Folie ${i} ===\n${String(seiten[i - 1] || "").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim().slice(0, 1200)}\n`; }
  return aus;
}
const uId = (x) => { const m = /u0*(\d{1,3})\]?\s*$/i.exec(String(x || "").trim()); return m ? "u" + Number(m[1]) : ""; };
// Überblick ohne die beanstandeten Abschnitte (Aufgaben und ihre Kennungen bleiben, wichtig für den Lernstand)
export function ueberblickOhne(recap, probleme) {
  const raus = new Set((probleme || []).filter((p) => p && ["falsch", "unbelegt", "mehrdeutig"].includes(String(p.urteil).toLowerCase())).map((p) => uId(p.id)).filter(Boolean));
  return { recap: abschnitte(recap).filter((a) => !raus.has(a.id)).map((a) => a.text).join("\n").trim(), entfernt: raus.size };
}
// ersteller: Modell, das den Überblick geschrieben hat. War es GPT-OSS (Cloudflare, Groq), prüft zuerst Gemini, damit ein anderes Modell prüft.
export async function zweitPruefung(K, recap, seiten, ersteller = "") {
  const inhalt = "Überblick:\n" + abschnitte(recap).map((a) => `[${a.id}] ${a.text.replace(/\n/g, " ").slice(0, 1500)}`).join("\n") + "\n\nFolien:\n" + folienFuer(recap, seiten);
  try { const p = await anderesModell(K, { system: ZWEIT, text: inhalt, ersteller, liste: "probleme" }); return { probleme: p.daten, modell: p.modell }; }
  catch (e) { throw new Error("Zweitprüfung gerade nicht möglich, Kontingent der Modelle (" + e.message + ")"); }
}
// Ein anderes Modell als das, das geschrieben hat: GPT-OSS über Cloudflare, Groq (nur kleine Anfragen), Gemini Flash-Lite.
// Liefert die Liste daten[liste] und das Modell.
async function anderesModell(K, { system, text: inhalt, ersteller, liste }) {
  const fehler = [];
  const cf = () => cloudflare(K, { system, text: inhalt, maxTokens: 8000 }), ge = () => gemini(K, LEICHT, { system, teile: [{ text: inhalt }], maxTokens: 8000 }),
    gq = () => (inhalt.length <= 18000 ? groq(K, { system, text: inhalt, maxTokens: 4000 }) : Promise.reject(new Error("Groq: zu groß für das Kontingent pro Minute")));
  for (const weg of /gpt-oss/.test(String(ersteller)) ? [ge, cf, gq] : [cf, gq, ge]) {
    try { const p = await weg(), treffer = [p.daten && p.daten[liste], p.daten].find(Array.isArray); if (treffer) return { daten: treffer, modell: p.modell }; fehler.push(p.modell + ": keine Liste"); }
    catch (e) { fehler.push(String(e.message).slice(0, 120)); }
  }
  throw new Error(fehler.join("; "));
}
// Übungsstil (ab 5.37): Hat ein Fach Übungsblätter im KI-Material (Arithmetik), sollen die Fragen wie in der Übung sein.
export function uebungsVorbild(wurzel, kz, nr) {
  const lies = (art, n) => { const p = path.join(wurzel, "material", `${kz}${art}-v${zwei(n)}.k.txt`); return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : ""; };
  let n = nr; while (n >= 1 && !lies("ueb", n)) n--; // Blatt mit derselben Nummer oder das letzte davor
  if (n < 1) return "";
  const loesung = lies("loe", n);
  return `\nÜBUNGSSTIL: Zu diesem Kurs gibt es jede Woche ein Übungsblatt. Mindestens die Hälfte der Fragen sollen Aufgaben wie dort sein: rechnen, darstellen, begründen, Vorgehen oder Lösungen von Kindern deuten. Nimm neue Zahlen und Beispiele, schreib den Lösungsweg in die Erklärung, nimm als falsche Antworten typische Fehler. Inhaltlich nur Stoff dieser Vorlesung, mit Folienangabe (Regel 8 meint Fragen über die Veranstaltung, nicht solche Aufgaben).
Übungsblatt als Vorbild:
${lies("ueb", n).slice(0, 6000)}${loesung ? "\nLösungsskizze dazu:\n" + loesung.slice(0, 3000) : ""}
`;
}

/* ---------- Erklärungen und Lösungen absichern (ab 7.20) ---------- */
const NACHHOLEN = `Du schreibst zu Lernaufgaben die fehlende Erklärung, allein anhand der Folien. Zwei bis drei Sätze in eigenen Worten: warum die Lösung stimmt und was an den falschen Antworten nicht passt (beim Inhalt nennen, nie „Antwort B“). Bei Aussagen: warum sie stimmt, bei falschen, was stattdessen gilt. Nie nur eine Folienangabe. Steht es nicht auf den Folien, lass das Element weg.
Gib NUR JSON zurück: {"erklaerungen": [{"id": "f03", "erklaerung": "…"}]}.`;
const BLIND = `Du löst Aufgaben allein anhand der Folien. Die Lösungen kennst du nicht. Für jede Frage: die Buchstaben ALLER Antworten, die laut den Folien richtig sind. Für jede Aussage: wahr oder falsch. Entscheiden die Folien es nicht eindeutig (zwei Antworten passen gleich gut, oder keine), dann "unklar": true.
Gib NUR JSON zurück: {"loesungen": [{"id": "f01", "richtig": ["B"]}, {"id": "a01", "wahr": false}, {"id": "f02", "unklar": true}]}.`;
const kurzId = (d) => d.id.split("-").pop();
const elementId = (x) => { const m = /([fa])0*(\d{1,3})\]?\s*$/i.exec(String(x || "").trim()); return m ? m[1].toLowerCase() + String(+m[2]).padStart(2, "0") : ""; };

// Schwache Erklärungen nachschreiben lassen. Was danach noch schwach ist, fällt weg, solange genug Aufgaben bleiben.
export async function erklaerungenNachholen(K, E, seiten) {
  const schwach = [...E.fragen, ...E.aussagen].filter((d) => schwacheErklaerung(d.erklaerung));
  if (!schwach.length) return { einheit: E, neu: 0, entfernt: 0 };
  const neu = new Map();
  try {
    const liste = schwach.map((d) => d.antworten
      ? `[${kurzId(d)}] Frage: ${d.frage} | richtig: ${d.antworten.filter((_, i) => d.richtig.includes(i)).join(" / ")} | falsch: ${d.antworten.filter((_, i) => !d.richtig.includes(i)).join(" / ")} (Folie ${d.folie})`
      : `[${kurzId(d)}] Aussage (${d.wahr ? "wahr" : "falsch"}): ${d.text} (Folie ${d.folie})`).join("\n");
    const p = await frage(K, { modelle: STARK, system: NACHHOLEN, maxTokens: 8000, text: "Elemente:\n" + liste + "\n\nFolien:\n" + folientext(seiten, 1200, 70000) });
    for (const x of (p.daten && p.daten.erklaerungen) || []) { const t = text(x && x.erklaerung, 700); if (t && !schwacheErklaerung(t)) neu.set(elementId(x.id), t); }
  } catch (e) { K.log("Erklärungen nachholen ging nicht: " + String(e.message).slice(0, 200)); }
  const setze = (d) => (schwacheErklaerung(d.erklaerung) && neu.has(kurzId(d)) ? { ...d, erklaerung: neu.get(kurzId(d)) } : d);
  const alle = { ...E, fragen: E.fragen.map(setze), aussagen: E.aussagen.map(setze) };
  const gut = (d) => !schwacheErklaerung(d.erklaerung);
  const ohne = { ...alle, fragen: alle.fragen.filter(gut), aussagen: alle.aussagen.filter(gut) };
  if (!genug(ohne)) return { einheit: alle, neu: neu.size, entfernt: 0 };
  return { einheit: ohne, neu: neu.size, entfernt: alle.fragen.length + alle.aussagen.length - ohne.fragen.length - ohne.aussagen.length };
}

// Gegenprobe: Ein anderes Modell löst Fragen und Aussagen, ohne die Lösung zu kennen. Kommt etwas anderes heraus oder ist es
// „unklar“, löst ein weiteres Modell genau diese Aufgaben noch einmal (kostenlose Modelle irren auch selbst). Nur was beide nicht
// wie vorgesehen lösen, gilt als falsch oder mehrdeutig. Bleiben so über 40 % übrig, taugt die Gegenprobe nicht und ändert nichts.
export async function blindPruefung(K, E, seiten, ersteller = "", einfach = false) {
  const erst = await loeseBlind(K, E, seiten, ersteller, einfach);
  let probleme = erst.probleme, modell = erst.modell;
  if (probleme.length) {
    const strittig = new Set(probleme.map((p) => p.id)), nur = { fragen: E.fragen.filter((d) => strittig.has(kurzId(d))), aussagen: E.aussagen.filter((d) => strittig.has(kurzId(d))) };
    const zweit = await loeseBlind(K, nur, seiten, erst.modell, einfach), auch = new Set(zweit.probleme.map((p) => p.id));
    probleme = probleme.filter((p) => auch.has(p.id)); modell += " + " + zweit.modell;
  }
  return { probleme: probleme.length > erst.geprueft * 0.4 ? [] : probleme, abweichend: probleme.length, geprueft: erst.geprueft, modell };
}
async function loeseBlind(K, E, seiten, ersteller, einfach) {
  const soll = new Map(), zeilen = [], folien = [];
  for (const f of E.fragen) {
    // Antworten drehen: die richtige steht in der Einheit immer vorn
    const n = f.antworten.length, start = [...f.frage].reduce((a, c) => a + c.charCodeAt(0), 0) % n;
    const reihe = f.antworten.map((_, i) => (i + start) % n);
    soll.set(kurzId(f), { richtig: reihe.map((i, pos) => (f.richtig.includes(i) ? "ABCDEF"[pos] : "")).join(""), folie: f.folie });
    zeilen.push(`[${kurzId(f)}] Frage: ${f.frage}\n` + reihe.map((i, pos) => `  ${"ABCDEF"[pos]}) ${f.antworten[i]}`).join("\n"));
    folien.push("F" + f.folie);
  }
  for (const a of E.aussagen) { soll.set(kurzId(a), { wahr: a.wahr, folie: a.folie }); zeilen.push(`[${kurzId(a)}] Aussage: ${a.text}`); folien.push("F" + a.folie); }
  const inhalt = (einfach ? "Bei jeder Frage ist genau eine Antwort richtig.\n" : "Bei einer Frage können eine oder mehrere Antworten richtig sein.\n")
    + zeilen.join("\n") + "\n\nFolien:\n" + folienFuer(folien.join(" "), seiten, 70000);
  const { daten, modell } = await anderesModell(K, { system: BLIND, text: inhalt, ersteller, liste: "loesungen" });
  // Unklar zählt nur, wenn die Folie genug Text hat (Bildfolien kann die Gegenprobe nicht lesen)
  const lesbar = (f) => String(seiten[parseInt(f, 10) - 1] || "").replace(/\s/g, "").length >= 150;
  const probleme = []; let geprueft = 0;
  for (const x of daten) {
    const id = elementId(x && x.id), s = soll.get(id); if (!s) continue;
    soll.delete(id); geprueft++;
    if (x.unklar === true) { if (lesbar(s.folie)) probleme.push({ id, urteil: "mehrdeutig" }); continue; }
    if (s.richtig !== undefined) {
      const ist = [...new Set((Array.isArray(x.richtig) ? x.richtig : [x.richtig]).map((b) => String(b || "").trim().charAt(0).toUpperCase()))].filter(Boolean).sort().join("");
      if (ist && ist !== s.richtig) probleme.push({ id, urteil: "falsch" });
    } else if (typeof x.wahr === "boolean" && x.wahr !== s.wahr) probleme.push({ id, urteil: "falsch" });
  }
  return { probleme, geprueft, modell };
}

/* ---------- Modelle ---------- */
async function gemini(K, modelle, { system, teile, maxTokens = 32000, denken = "low" }) {
  const key = K.env.GEMINI_API_KEY; if (!key) throw new Error("GEMINI_API_KEY fehlt");
  const alle = []; // ab 5.37.2: Grund für jedes Modell, nicht nur das letzte
  for (const modell of modelle) {
    let mitDenken = !!denken, letzter = "";
    for (let versuch = 0; versuch < 3; versuch++) {
      const body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: teile }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: maxTokens, ...(mitDenken ? { thinkingConfig: { thinkingLevel: denken } } : {}) } };
      let r, t;
      try { r = await K.holen(`${K.env.GEMINI_BASIS || GEMINI}/models/${modell}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: AbortSignal.timeout(300000) }); t = await r.text(); }
      catch (e) { letzter = modell + ": " + e.name; await K.warte(10000); continue; }
      if (r.status === 400 && mitDenken && /thinking/i.test(t)) { mitDenken = false; versuch--; continue; }
      if (r.status === 404 || (r.status === 400 && /model|not found|not supported/i.test(t))) { letzter = modell + ": nicht verfügbar"; break; }
      // Tageskontingent leer: Warten hilft nicht (sparte bis zu 9 Minuten pro Lauf)
      if (r.status === 429 && /PerDay|per.?day|daily/i.test(t)) { letzter = modell + ": HTTP 429 Tageskontingent aufgebraucht"; break; }
      if (r.status === 429 || r.status >= 500) { letzter = modell + ": HTTP " + r.status; await K.warte(versuch ? 60000 : 20000); continue; }
      if (!r.ok) { letzter = modell + ": HTTP " + r.status + " " + t.slice(0, 160); break; }
      const k = (JSON.parse(t).candidates || [])[0];
      if (k && k.finishReason === "MAX_TOKENS") { letzter = modell + ": Antwort zu lang"; break; }
      const daten = jsonAus(((k && k.content && k.content.parts) || []).filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join(""));
      if (daten) return { daten, modell };
      letzter = modell + ": kein JSON";
    }
    alle.push(letzter);
  }
  throw new Error("Gemini: " + alle.filter(Boolean).join("; "));
}
async function groq(K, { system, text: inhalt, maxTokens = 16000 }) {
  const key = K.env.GROQ_API_KEY; if (!key) throw new Error("GROQ_API_KEY fehlt");
  for (let versuch = 0; versuch < 3; versuch++) {
    const r = await K.holen((K.env.GROQ_BASIS || "https://api.groq.com/openai/v1") + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key },
      body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "system", content: system }, { role: "user", content: inhalt }], response_format: { type: "json_object" }, max_completion_tokens: maxTokens, temperature: 0.3, reasoning_effort: "medium" }),
      signal: AbortSignal.timeout(300000) });
    const t = await r.text();
    if (r.status === 429 || r.status >= 500) { await K.warte(60000); continue; }
    if (!r.ok) throw new Error("Groq: HTTP " + r.status + " " + t.slice(0, 160));
    const daten = jsonAus(((JSON.parse(t).choices || [])[0] || {}).message?.content);
    if (daten) return { daten, modell: "groq/gpt-oss-120b" };
  }
  throw new Error("Groq: keine Antwort");
}
// Cloudflare Workers AI (ab 5.37, für die Zweitprüfung): GPT-OSS 120B, kostenlos 10.000 Neuronen am Tag
async function cloudflare(K, { system, text: inhalt, maxTokens = 6000 }) {
  const key = K.env.CLOUDFLARE_API_TOKEN, konto = String(K.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  if (!key || !/^[A-Za-z0-9_-]{6,64}$/.test(konto)) throw new Error("Cloudflare nicht eingerichtet");
  const r = await K.holen((K.env.CLOUDFLARE_BASIS || "https://api.cloudflare.com/client/v4/accounts/" + konto + "/ai/v1") + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({ model: "@cf/openai/gpt-oss-120b", messages: [{ role: "system", content: system }, { role: "user", content: inhalt }], max_tokens: maxTokens }), signal: AbortSignal.timeout(420000) });
  const t = await r.text();
  if (!r.ok) throw new Error("Cloudflare: HTTP " + r.status + " " + t.slice(0, 160));
  const daten = jsonAus(((JSON.parse(t).choices || [])[0] || {}).message?.content);
  if (!daten) throw new Error("Cloudflare: kein JSON");
  return { daten, modell: "cloudflare/gpt-oss-120b" };
}
// OpenRouter (nur kostenlose Modelle, Kennung endet auf :free), nur wenn der Schlüssel OPENROUTER_API_KEY gesetzt ist.
// Große Kontexte, dadurch der Ersatz, wenn Gemini ausgelastet ist und Groq den langen Folientext ablehnt (HTTP 413).
const OPENROUTER_FREI = ["openai/gpt-oss-120b:free", "deepseek/deepseek-chat-v3.1:free", "meta-llama/llama-3.3-70b-instruct:free"];
async function openrouter(K, { system, text: inhalt, maxTokens = 16000 }) {
  const key = K.env.OPENROUTER_API_KEY; if (!key) throw new Error("OPENROUTER_API_KEY fehlt");
  let letzter = "";
  for (const modell of (K.env.OPENROUTER_MODELLE ? K.env.OPENROUTER_MODELLE.split(",") : OPENROUTER_FREI).filter((m) => /:free$/.test(m.trim()))) {
    const r = await K.holen((K.env.OPENROUTER_BASIS || "https://openrouter.ai/api/v1") + "/chat/completions", { method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + key, "x-title": "Klausurtrainer Lernpfad" },
      body: JSON.stringify({ model: modell.trim(), messages: [{ role: "system", content: system }, { role: "user", content: inhalt }], response_format: { type: "json_object" }, max_tokens: maxTokens, temperature: 0.3 }),
      signal: AbortSignal.timeout(300000) }).catch((e) => ({ ok: false, status: 0, text: async () => e.name }));
    const t = await r.text();
    if (!r.ok) { letzter = modell + ": HTTP " + r.status; continue; }
    let daten = null; try { daten = jsonAus(((JSON.parse(t).choices || [])[0] || {}).message?.content); } catch (e) {}
    if (daten) return { daten, modell: "openrouter/" + modell.trim() };
    letzter = modell + ": kein JSON";
  }
  throw new Error("OpenRouter: " + (letzter || "kein Modell"));
}
// Erst Gemini (mit PDF, wenn vorhanden), dann Cloudflare (ab 5.37.2, nur Text, große Vorlesungen passen, falls eingerichtet),
// dann Groq (nur Text, nur kleine Anfragen), dann OpenRouter (nur Text, falls eingerichtet). Liefert {daten, modell}.
export async function frage(K, { modelle, system, text: inhalt, pdf, maxTokens }) {
  const teile = [...(pdf && pdf.length <= 14 * 1024 * 1024 ? [{ inline_data: { mime_type: "application/pdf", data: pdf.toString("base64") } }] : []), { text: inhalt }];
  try { return await gemini(K, modelle, { system, teile, maxTokens }); }
  catch (e) {
    const m = Math.min(maxTokens || 16000, 30000), wege = [
      ...(K.env.CLOUDFLARE_API_TOKEN ? [["Cloudflare", () => cloudflare(K, { system, text: inhalt, maxTokens: m })]] : []),
      ["Groq", () => groq(K, { system, text: inhalt, maxTokens: m })],
      ...(K.env.OPENROUTER_API_KEY ? [["OpenRouter", () => openrouter(K, { system, text: inhalt, maxTokens: m })]] : [])];
    let grund = "Gemini fiel aus (" + e.message + ")", letzter = e;
    for (const [name, weg] of wege) {
      K.log(grund + ", versuche " + name);
      try { return await weg(); } catch (e2) { letzter = e2; grund = name + " fiel aus (" + e2.message + ")"; }
    }
    throw letzter;
  }
}

/* ---------- Ablauf ---------- */
export async function webApp(K, body) {
  let token = "";
  if (K.env.ACTIONS_ID_TOKEN_REQUEST_URL) {
    const r = await K.holen(K.env.ACTIONS_ID_TOKEN_REQUEST_URL + "&audience=studium-abruf", { headers: { authorization: "bearer " + K.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
    token = (await r.json()).value;
  }
  const r = await K.holen(K.env.STUDIUM_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, token }), redirect: "follow", signal: AbortSignal.timeout(180000) });
  const t = await r.text(); let j;
  try { j = JSON.parse(t); } catch (e) { throw new Error("Web-App antwortet nicht mit JSON (HTTP " + r.status + ")"); }
  if (!j.ok) throw new Error("Web-App: " + j.fehler + (j.grund ? " (" + j.grund + ")" : ""));
  return j;
}
export function pdfSeiten(datei) {
  const r = spawnSync("pdftotext", ["-layout", "-enc", "UTF-8", datei, "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error("pdftotext: " + (r.stderr || "").slice(0, 160));
  const s = r.stdout.split("\f"); if (s.length && !s[s.length - 1].trim()) s.pop();
  return s;
}
function ladeModule(wurzel) {
  const r = spawnSync("python3", ["src/daten.py", "--liste"], { cwd: wurzel, encoding: "utf8" });
  if (r.status !== 0) throw new Error("daten.py --liste: " + r.stderr.slice(0, 300));
  return JSON.parse(r.stdout);
}

// Datei eines Fachs nur fürs KI-Material ablegen (kein Modell). Titel landen in material/<kz>-titel.json für die Quellenangaben.
async function nurMaterial(K, d, kz) {
  const art = nurKiArt(d.name);
  if (!art) return { ergebnis: "kein-lernpfad", grund: "Vorlage oder Mediendatei" };
  const nr = art === "v" ? nummerAusName(d.name) : uebungsNr(d.name);
  if (!nr) return { ergebnis: "kein-lernpfad", grund: "keine Nummer im Dateinamen" };
  const { daten } = await webApp(K, { was: "datei", id: d.id });
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ki-")), "datei.pdf");
  fs.writeFileSync(tmp, Buffer.from(daten, "base64"));
  const seiten = K.seitenAus(tmp), alles = seiten.join("\n");
  if (alles.replace(/\s/g, "").length < 400) return { ergebnis: "keine-vorlesung", grund: "kaum Text" };
  const ziel = path.join(K.wurzel, "material", `${kz}${art === "v" ? "" : art}-v${zwei(nr)}.k.txt`);
  if (fs.existsSync(ziel) && aehnlichkeit(alles, fs.readFileSync(ziel, "utf8")) >= 0.5) {
    const neuText = kTxt(seiten); // ab 5.54: ähnlich, aber geändert = neue Fassung, der neue Text gilt
    if (istVorjahr(d.name, neuText, fs.readFileSync(ziel, "utf8"))) return { ergebnis: "schon-da", nr, grund: "andere oder ältere Fassung" };
    if (neuText !== fs.readFileSync(ziel, "utf8")) { fs.writeFileSync(ziel, neuText); return { ergebnis: "schon-da", nr, neu: true, aufgefrischt: true, dateien: [path.relative(K.wurzel, ziel)], grund: "neue Fassung ins KI-Material" }; }
    return { ergebnis: "schon-da", nr, grund: "schon im KI-Material" };
  }
  fs.writeFileSync(ziel, kTxt(seiten));
  const titelPfad = path.join(K.wurzel, "material", `${kz}-titel.json`), titel = fs.existsSync(titelPfad) ? JSON.parse(fs.readFileSync(titelPfad, "utf8")) : {};
  titel[art + nr] = titelAus(d.name, seiten);
  fs.writeFileSync(titelPfad, JSON.stringify(titel, null, 1) + "\n");
  const was = art === "v" ? "Vorlesung " : art === "ueb" ? "Aufgabenblatt " : "Lösungsskizze ";
  // Nur die Materialdatei zählt zu den neuen Dateien: Bei roten Prüfungen verwirft rot() sie, die gemeinsame Titelliste bleibt.
  return { ergebnis: "material", nr, neu: true, dateien: [path.relative(K.wurzel, ziel)], grund: was + nr + " ins KI-Material" };
}

async function verarbeite(K, d, kz, modul) {
  const { daten } = await webApp(K, { was: "datei", id: d.id });
  const pdf = Buffer.from(daten, "base64"), tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "vl-")), "folien.pdf");
  fs.writeFileSync(tmp, pdf);
  const seiten = K.seitenAus(tmp), alles = seiten.join("\n");
  const regel = regelUrteil(d.name, kz);
  if (regel && regel.ergebnis === "tutorium") {
    const nr = nummerAusName(d.name), ziel = path.join(K.wurzel, "material", `${kz}tut-v${zwei(nr || 0)}.k.txt`);
    if (!nr) return { ergebnis: "kein-lernpfad", grund: "Tutorium ohne Nummer" };
    if (fs.existsSync(ziel)) return { ergebnis: "schon-da", grund: "Tutorium " + nr + " ist schon im KI-Material" };
    fs.writeFileSync(ziel, kTxt(seiten));
    return { ergebnis: "tutorium", nr, dateien: [path.relative(K.wurzel, ziel)], neu: true, grund: "Tutorium " + nr + " ins KI-Material" };
  }
  if (seiten.length < 6 || alles.replace(/\s/g, "").length < 1500) return { ergebnis: "keine-vorlesung", grund: "zu kurz (" + seiten.length + " Seiten)" };
  for (const v of modul.vorlesungen) {
    const m = path.join(K.wurzel, "material", `${kz}-v${zwei(v.nr)}.k.txt`);
    if (fs.existsSync(m) && aehnlichkeit(alles, fs.readFileSync(m, "utf8")) >= 0.5) {
      // ab 5.54: Ähnliche, aber geänderte Folien sind eine neue Fassung (z. B. „(2)“ im Eingang). Das KI-Material bekommt den neuen Text, die Einheit bleibt.
      // ab 7.9: „(Fassung …)“ ist eine zweite Fassung neben der eigentlichen (z. B. aus dem Vorjahr) und ersetzt das KI-Material nicht
      const neuText = kTxt(seiten);
      if (istVorjahr(d.name, neuText, fs.readFileSync(m, "utf8"))) return { ergebnis: "schon-da", nr: v.nr, grund: "andere oder ältere Fassung von Vorlesung " + v.nr };
      if (neuText !== fs.readFileSync(m, "utf8")) { fs.writeFileSync(m, neuText); return { ergebnis: "schon-da", nr: v.nr, neu: true, aufgefrischt: true, dateien: [path.relative(K.wurzel, m)], grund: "neue Fassung von Vorlesung " + v.nr + " ins KI-Material" }; }
      return { ergebnis: "schon-da", nr: v.nr, grund: "gleiche Folien wie Vorlesung " + v.nr };
    }
  }
  // Einordnen
  const anfang = folientext([...seiten.slice(0, 4), ...(seiten.length > 4 ? [seiten[seiten.length - 1]] : [])], 700, 4000);
  const e = (await frage(K, { modelle: LEICHT, system: EINORDNEN, maxTokens: 2000, text:
    `Kurs: ${modul.titel}. Schon im Lernpfad: ${modul.vorlesungen.map((v) => v.nr + ". " + v.titel).join("; ")}.
Datei: ${d.name} (${seiten.length} Seiten). Anfang (und letzte Seite):
${anfang}
Antworte mit {"art": "vorlesung" | "tutorium" | "aufgabe" | "literatur" | "sonstiges", "nr": Zahl oder null, "titel": "Thema, 1 bis 4 Wörter", "datum": "TT.MM.JJJJ" oder "", "entspricht": Zahl oder null}.
vorlesung = Foliensatz einer Vorlesungssitzung dieses Kurses. nr = Nummer der Sitzung, wenn sie auf den Folien oder im Dateinamen steht. entspricht = Nummer einer schon vorhandenen Vorlesung, wenn diese Datei dieselbe Sitzung (dasselbe Thema) ist.` })).daten;
  if (e.art !== "vorlesung") return { ergebnis: e.art === "tutorium" ? "kein-lernpfad" : "keine-vorlesung", grund: "Einordnung: " + e.art };
  if (Number.isInteger(e.entspricht) && modul.vorlesungen.some((v) => v.nr === e.entspricht)) {
    const m = path.join(K.wurzel, "material", `${kz}-v${zwei(e.entspricht)}.k.txt`);
    if (entsprichtWirklich(alles, fs.existsSync(m) ? fs.readFileSync(m, "utf8") : null)) return { ergebnis: "schon-da", nr: e.entspricht, grund: "Einordnung: entspricht Vorlesung " + e.entspricht };
    K.log(`${d.name}: Modell meint Vorlesung ${e.entspricht}, die Folien sind aber andere. Wird eine neue Einheit.`);
  }
  const nr = waehleNr([nummerAusName(d.name), e.nr], modul.vorlesungen.map((v) => v.nr));
  // Einheit bauen (ein Versuch mit Korrektur, falls zu wenig brauchbar ist)
  const vorbild = uebungsVorbild(K.wurzel, kz, nr), auftrag = () => erzeugenAuftrag(modul, nr, text(e.titel, 60), seiten.length).replace(/Folien:\n$/, vorbild + "\nFolien:\n");
  let { daten: roh, modell } = await frage(K, { modelle: STARK, system: ERZEUGEN, pdf, maxTokens: 32000, text: auftrag() + folientext(seiten) });
  let bau = baueEinheit(roh, { kz, nr, folien: seiten.length, format: modul.format });
  if (!bau.genug || bau.weg.length > 6) {
    K.log(`Erster Entwurf unbrauchbar (${bau.weg.length} verworfen), Korrektur`);
    ({ daten: roh, modell } = await frage(K, { modelle: STARK, system: ERZEUGEN, pdf, maxTokens: 32000, text: auftrag() +
      `\nDein letzter Entwurf hatte Fehler bei: ${bau.weg.slice(0, 12).join("; ")}. Halte Format, Antwortzahl und Folienangaben genau ein.\n\n` + folientext(seiten) }));
    bau = baueEinheit(roh, { kz, nr, folien: seiten.length, format: modul.format });
  }
  if (!bau.genug) throw new Error(`zu wenig brauchbare Aufgaben (Karten ${bau.einheit.karten.length}, Fragen ${bau.einheit.fragen.length}, Aussagen ${bau.einheit.aussagen.length})`);
  // Fehlende Erklärungen nachholen, dann prüfen (so sieht der Prüfer auch die neuen)
  const nachgeholt = await erklaerungenNachholen(K, bau.einheit, seiten);
  // Prüfen
  const E = nachgeholt.einheit, kurz = (x) => x.id.split("-").pop();
  const elemente = [
    ...E.karten.map((k) => `[${kurz(k)}] Karte: ${k.vorne} → ${k.hinten} (Folie ${k.folie})`),
    ...E.fragen.map((f) => `[${kurz(f)}] Frage: ${f.frage} | richtig: ${f.antworten.filter((_, i) => f.richtig.includes(i)).join(" / ")} | falsch: ${f.antworten.filter((_, i) => !f.richtig.includes(i)).join(" / ")} | Erklärung: ${f.erklaerung} (Folie ${f.folie})`),
    ...E.aussagen.map((a) => `[${kurz(a)}] Aussage (${a.wahr ? "wahr" : "falsch"}): ${a.text} | Erklärung: ${a.erklaerung} (Folie ${a.folie})`),
    ...E.reihen.map((r) => `[${kurz(r)}] Reihenfolge: ${r.frage}: ${r.schritte.join(" → ")} (Folie ${r.folie})`),
    ...E.fristen.map((t) => `[${kurz(t)}] Frist: ${t.was} bis ${t.datum}${t.uhrzeit ? ", " + t.uhrzeit + " Uhr" : ""} (Folie ${t.folie})`),
    ...abschnitte(E.recap).map((a) => `[${a.id}] Überblick-Abschnitt: ${a.text.replace(/\n/g, " ").slice(0, 900)}`)].join("\n");
  const p = await frage(K, { modelle: STARK, system: PRUEFEN, maxTokens: 8000, text: "Elemente:\n" + elemente + (vorbild ? "\n\nHinweis: Aufgaben im Übungsstil mit neuen Zahlen sind belegt, wenn das Verfahren auf den Folien steht. Rechne sie nach." : "") + "\n\nFolien:\n" + folientext(seiten, 1200, 70000) });
  const probleme = [p.daten && p.daten.probleme, p.daten && p.daten.problems, p.daten].find(Array.isArray);
  if (!probleme) throw new Error("Prüfdurchgang ohne gültiges Ergebnis (keine Liste „probleme“)");
  let fertig = anwenden(E, probleme, { kz, nr });
  fertig.entfernt += nachgeholt.entfernt;
  if (!genug(fertig)) throw new Error(`nach der Prüfung zu wenig übrig (${probleme.length} beanstandet)`);
  // Gegenprobe: fällt sie aus, bleibt die Einheit trotzdem (der erste Prüfdurchgang war erfolgreich)
  let gegenprobe = null;
  try {
    gegenprobe = await blindPruefung(K, fertig, seiten, modell, !!(modul.format || {}).einfach);
    const rest = anwenden(fertig, gegenprobe.probleme, { kz, nr });
    rest.entfernt += fertig.entfernt;
    K.log(`Gegenprobe (${gegenprobe.modell}): ${gegenprobe.abweichend} von ${gegenprobe.geprueft} abweichend, ${rest.entfernt - fertig.entfernt} entfernt`);
    if (genug(rest)) fertig = rest;
  } catch (e) { K.log("Gegenprobe nicht möglich: " + String(e.message).slice(0, 200)); }
  const z2 = await zweitPruefung(K, fertig.recap, seiten, modell), ohne = ueberblickOhne(fertig.recap, z2.probleme);
  fertig.recap = ohne.recap; fertig.entfernt += ohne.entfernt;
  if (!genug(fertig)) throw new Error(`nach der Zweitprüfung zu wenig Überblick übrig (${ohne.entfernt} Abschnitte beanstandet)`);
  // Feinschliff (ab 7.47): fällt ein Schritt aus, holt ihn ein späterer Lauf nach (meta.offen)
  const offen = await veredeln(K, fertig, seiten, { kz, nr, einfach: !!(modul.format || {}).einfach, ersteller: modell, ende: K.ende });
  const meta = { nr, titel: E.titel || text(e.titel, 60) || "Vorlesung " + nr, datum: E.datum || text(e.datum, 30), datei: d.ort + "/" + d.name, folien: seiten.length,
    erstellt: new Date().toISOString().slice(0, 10), modelle: { erstellt: modell, geprueft: p.modell, zweit: z2.modell, ...(gegenprobe ? { gegenprobe: gegenprobe.modell } : {}) }, entfernt: fertig.entfernt, ...(vorbild ? { uebungsstil: true } : {}), ...(offen.length ? { offen } : {}) };
  const ziel = path.join(K.wurzel, "src", "inhalt", kz, `v${zwei(nr)}.json`), mat = path.join(K.wurzel, "material", `${kz}-v${zwei(nr)}.k.txt`);
  fs.writeFileSync(ziel, JSON.stringify({ meta, recap: fertig.recap, karten: fertig.karten, fragen: fertig.fragen, aussagen: fertig.aussagen, reihen: fertig.reihen,
    ...(fertig.fristen.length ? { fristen: fertig.fristen } : {}) }, null, 1) + "\n");
  fs.writeFileSync(mat, kTxt(seiten));
  return { ergebnis: "einheit", nr, titel: meta.titel, neu: true, dateien: [path.relative(K.wurzel, ziel), path.relative(K.wurzel, mat)],
    grund: `${fertig.karten.length} Karten, ${fertig.fragen.length} Fragen, ${fertig.aussagen.length} Aussagen, ${fertig.reihen.length} Reihenfolgen${fertig.fristen.length ? ", " + fertig.fristen.length + " Fristen" : ""} · ${fertig.entfernt} beim Prüfen entfernt` };
}

// Nachprüfung (ab 5.37): Einheiten aus der Zeit vor der Zweitprüfung bekommen sie nachträglich, höchstens max pro Lauf.
// Nur der Überblick ändert sich, Aufgaben und Kennungen bleiben (Lernstand). Einheiten mit Handfassung (vNN.py) zählen nicht.
export async function nachpruefen(K, max = 2, ende = Infinity) {
  const aus = [], wurzel = path.join(K.wurzel, "src", "inhalt");
  if (!fs.existsSync(wurzel)) return aus;
  for (const kz of fs.readdirSync(wurzel).sort()) {
    const ordner = path.join(wurzel, kz); if (!fs.statSync(ordner).isDirectory()) continue;
    for (const f of fs.readdirSync(ordner).filter((x) => /^v\d\d\.json$/.test(x)).sort()) {
      if (aus.length >= max || Date.now() > ende) return aus;
      const pfad = path.join(ordner, f), j = JSON.parse(fs.readFileSync(pfad, "utf8")), nr = j.meta && j.meta.nr;
      if (!j.recap || !nr || (j.meta.modelle && j.meta.modelle.zweit) || fs.existsSync(path.join(ordner, f.replace(/json$/, "py")))) continue;
      const mat = path.join(K.wurzel, "material", `${kz}-v${zwei(nr)}.k.txt`); if (!fs.existsSync(mat)) continue;
      const seiten = fs.readFileSync(mat, "utf8").split(/^## F\d+\n/m).slice(1);
      const z = await zweitPruefung(K, j.recap, seiten, j.meta.modelle && j.meta.modelle.erstellt), ohne = ueberblickOhne(j.recap, z.probleme);
      j.recap = ohne.recap; j.meta.modelle = { ...(j.meta.modelle || {}), zweit: z.modell }; j.meta.nachgeprueft = new Date().toISOString().slice(0, 10); j.meta.entfernt = (j.meta.entfernt || 0) + ohne.entfernt;
      fs.writeFileSync(pfad, JSON.stringify(j, null, 1) + "\n");
      aus.push({ id: "nach-" + kz + "-" + nr, kz, nr, ergebnis: "nachgeprueft", titel: j.meta.titel, entfernt: ohne.entfernt, dateien: [] });
    }
  }
  return aus;
}

// ab 7.47: Ausgefallene Schritte des Feinschliffs nachholen (nur Einheiten mit meta.offen), höchstens max pro Lauf.
export async function nachholen(K, module, max = 2, ende = Infinity) {
  const aus = [], wurzel = path.join(K.wurzel, "src", "inhalt");
  if (!fs.existsSync(wurzel)) return aus;
  for (const kz of fs.readdirSync(wurzel).sort()) {
    const ordner = path.join(wurzel, kz); if (!fs.statSync(ordner).isDirectory()) continue;
    for (const f of fs.readdirSync(ordner).filter((x) => /^v\d\d\.json$/.test(x)).sort()) {
      if (aus.length >= max || Date.now() > ende) return aus;
      const pfad = path.join(ordner, f), j = JSON.parse(fs.readFileSync(pfad, "utf8")), meta = j.meta || {}, nr = meta.nr;
      const mat = path.join(K.wurzel, "material", `${kz}-v${zwei(nr)}.k.txt`);
      if (!nr || !(meta.offen || []).length || !fs.existsSync(mat)) continue;
      const seiten = fs.readFileSync(mat, "utf8").split(/^## F\d+\n/m).slice(1), vorher = meta.offen;
      const offen = await veredeln(K, j, seiten, { kz, nr, einfach: !!((module[kz] || {}).format || {}).einfach, ersteller: (meta.modelle || {}).erstellt, ende }, vorher);
      if (offen.length === vorher.length) return aus; // nichts ging: meist Kontingent, nächster Lauf
      if (offen.length) meta.offen = offen; else delete meta.offen;
      fs.writeFileSync(pfad, JSON.stringify(j, null, 1) + "\n");
      aus.push({ id: "holen-" + kz + "-" + nr, kz, nr, ergebnis: "nachgeholt", titel: meta.titel, dateien: [path.relative(K.wurzel, pfad)] });
    }
  }
  return aus;
}

// ab 5.54: Eine schon verarbeitete Datei hat in Drive einen neueren Inhalt (Moodle und OLAT ersetzen ihn seit 5.40/5.43 in derselben Datei).
// Nur das KI-Material bekommt den neuen Text, ohne Modell. Einheit und Kennungen bleiben, damit der Lernstand erhalten bleibt.
export function neuerAlsVerarbeitet(d, alt) {
  return !!(alt && Number.isInteger(alt.nr) && ["einheit", "schon-da", "material"].includes(alt.ergebnis) && d && d.geaendert && alt.zeit && d.geaendert > Date.parse(alt.zeit + "Z") + 15 * 60000);
}
async function auffrischen(K, d, kz, alt) {
  const art = alt.ergebnis === "material" ? nurKiArt(d.name) : "v";
  const m = path.join(K.wurzel, "material", `${kz}${art === "v" || !art ? "" : art}-v${zwei(alt.nr)}.k.txt`);
  const basis = { ergebnis: alt.ergebnis, nr: alt.nr, ...(alt.titel ? { titel: alt.titel } : {}), ...(alt.dateien ? { dateien: alt.dateien } : {}) };
  if (!fs.existsSync(m)) return { ...basis, grund: "kein KI-Material zum Auffrischen" };
  const { daten } = await webApp(K, { was: "datei", id: d.id });
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "neu-")), "datei.pdf");
  fs.writeFileSync(tmp, Buffer.from(daten, "base64"));
  const seiten = K.seitenAus(tmp), vorher = fs.readFileSync(m, "utf8"), neuText = kTxt(seiten);
  if (neuText === vorher) return { ...basis, grund: "unverändert" };
  if (istVorjahr(d.name, neuText, vorher)) return { ...basis, grund: "andere oder ältere Fassung, nichts geändert" };
  if (aehnlichkeit(seiten.join("\n"), vorher) < 0.5) return { ...basis, grund: "neuer Inhalt passt nicht zu Vorlesung " + alt.nr + ", nichts geändert" };
  fs.writeFileSync(m, neuText);
  return { ...basis, neu: true, aufgefrischt: true, grund: "neue Fassung von Vorlesung " + alt.nr + " ins KI-Material" };
}

// ab 5.61: Das Google-Skript liest seit dem Umzug Drive › Claude › Studium. Die Dateien dort sind Kopien mit neuen Drive-Kennungen.
// Bekanntes aus dem alten Ordner (gleicher Ort und Name, kein Fehler) gilt auch für die Kopie, damit nichts doppelt verarbeitet wird
// und neue Vorlesungen nicht hinter alten Dateien warten. Gibt die Zahl der übernommenen Einträge zurück.
export function uebernehmen(bekannt, dateien, jetzt = new Date()) {
  const nachOrt = new Map();
  for (const [id, e] of Object.entries(bekannt)) if (e && e.ort && e.name && e.ergebnis !== "fehler") nachOrt.set(e.ort + "/" + e.name, id);
  let n = 0;
  for (const d of dateien) {
    const altId = bekannt[d.id] ? null : nachOrt.get(d.ort + "/" + d.name);
    if (!altId || altId === d.id) continue;
    bekannt[d.id] = { ...bekannt[altId], uebernommen: altId, zeit: jetzt.toISOString().slice(0, 16) };
    n++;
  }
  return n;
}

export async function lauf(K) {
  const zustandPfad = path.join(K.wurzel, "vorlesungen", "verarbeitet.json");
  const zustand = fs.existsSync(zustandPfad) ? JSON.parse(fs.readFileSync(zustandPfad, "utf8")) : { dateien: {} };
  const module = K.ladeModule(K.wurzel), { dateien } = await webApp(K, { was: "liste" });
  const merke = (d, x) => { const alt = zustand.dateien[d.id] || {}; const { zaehltNicht, ...y } = x; zustand.dateien[d.id] = { name: d.name, ort: d.ort, ...y, stufe: 2, versuche: (alt.versuche || 0) + (x.ergebnis === "fehler" && !zaehltNicht ? 1 : 0), zeit: new Date().toISOString().slice(0, 16) }; geaendert = true; };
  // Zeitgrenze (ab 5.37.4): Der Job darf 50 Minuten laufen, Bauen, Prüfen und Veröffentlichen brauchen danach etwa 10
  const start = Date.now(), frist = (Number(K.env.VORLESUNG_MINUTEN) || 25) * 60000;
  K.ende = start + frist + 5 * 60000;
  let geaendert = false, ausgelastet = false; const kandidaten = [], bericht = [], neu = [];
  let frischZahl = 0;
  const uebernommen = uebernehmen(zustand.dateien, dateien);
  if (uebernommen) { geaendert = true; bericht.push(uebernommen + " Dateien aus dem alten Studium-Ordner übernommen"); }
  for (const d of dateien) {
    const kz = FAECHER[d.fach], alt = zustand.dateien[d.id], auchEinheit = !!kz && einheitTrotzNurKi(kz, d.name, module, alt);
    if (kz && frischZahl < 8 && neuerAlsVerarbeitet(d, alt)) { frischZahl++; kandidaten.push({ d, kz, nurKi: true, frisch: alt }); continue; } // höchstens 8 pro Lauf
    if (!kz || (!darfVersuchen(alt) && !auchEinheit)) continue;
    if (NUR_KI.has(kz) && !auchEinheit) { kandidaten.push({ d, kz, nurKi: true }); continue; }
    const modul = module[kz]; if (!modul) continue;
    if (modul.vorlesungen.some((v) => v.datei === d.ort + "/" + d.name)) { merke(d, { ergebnis: "schon-da", grund: "Datei ist im Lernpfad" }); continue; }
    const regel = regelUrteil(d.name, kz);
    if (regel && regel.ergebnis !== "tutorium") { merke(d, regel); bericht.push(`${d.name}: ${regel.grund}`); continue; }
    kandidaten.push({ d, kz });
  }
  // Dateien mit Fehlversuchen zuletzt, damit sie den anderen kein Kontingent wegnehmen (ab 5.37.1, Arithmetik Vorlesung 1 kam immer zuerst)
  const fehl = (x) => { const a = zustand.dateien[x.d.id]; return a && a.ergebnis === "fehler" ? a.versuche || 0 : 0; };
  kandidaten.sort((a, b) => fehl(a) - fehl(b) || a.d.erstellt - b.d.erstellt);
  // Nur-KI-Material braucht kein Modell und zählt nicht zur Höchstzahl pro Lauf
  const max = Number(K.env.VORLESUNG_MAX) || 4, mitModell = kandidaten.filter((x) => !x.nurKi);
  const dran = [...kandidaten.filter((x) => x.nurKi), ...mitModell.slice(0, max)];
  for (const { d, kz, nurKi, frisch } of dran) {
    if (!nurKi && Date.now() - start > frist) { bericht.push("Zeit für diesen Lauf aufgebraucht. Der Rest kommt beim nächsten Lauf."); ausgelastet = true; break; }
    K.log("Verarbeite", d.ort + "/" + d.name);
    try {
      const x = frisch ? await auffrischen(K, d, kz, frisch) : nurKi ? await nurMaterial(K, d, kz) : await verarbeite(K, d, kz, module[kz]);
      merke(d, x); bericht.push(`${d.name}: ${x.grund}`);
      if (x.neu) { neu.push({ id: d.id, kz, nr: x.nr, ergebnis: x.aufgefrischt ? "aufgefrischt" : x.ergebnis, titel: x.titel, dateien: x.dateien }); if (x.ergebnis === "einheit" && !x.aufgefrischt) module[kz].vorlesungen.push({ nr: x.nr, titel: x.titel, datei: d.ort + "/" + d.name }); }
    } catch (e) {
      const zaehlt = zaehltAlsVersuch(e.message);
      merke(d, { ergebnis: "fehler", grund: String(e.message).slice(0, 300), ...(zaehlt ? {} : { zaehltNicht: true }) });
      bericht.push(`${d.name}: FEHLER ${e.message}`); K.log("Fehler:", e.message);
      if (!zaehlt) { bericht.push("Die Modelle sind gerade ausgelastet. Der Rest kommt beim nächsten Lauf."); ausgelastet = true; break; }
    }
  }
  if (!ausgelastet) {
    try { for (const x of await nachpruefen(K, 2, start + frist + 5 * 60000)) { neu.push(x); bericht.push(`${x.kz} Vorlesung ${x.nr}: Überblick nachgeprüft, ${x.entfernt} Abschnitte entfernt`); } }
    catch (e) { bericht.push("Nachprüfung: " + String(e.message).slice(0, 200)); }
    try { for (const x of await nachholen(K, module, 2, K.ende)) if (!neu.some((y) => y.kz === x.kz && y.nr === x.nr)) { neu.push(x); bericht.push(`${x.kz} Vorlesung ${x.nr}: Feinschliff nachgeholt`); } }
    catch (e) { bericht.push("Nachholen: " + String(e.message).slice(0, 200)); }
  }
  if (mitModell.length > max) bericht.push(`${mitModell.length - max} weitere Dateien kommen beim nächsten Lauf.`);
  if (geaendert) { fs.mkdirSync(path.dirname(zustandPfad), { recursive: true }); fs.writeFileSync(zustandPfad, JSON.stringify(zustand, null, 1) + "\n"); }
  fs.writeFileSync(path.join(K.wurzel, "vorlesungen", "letzter-lauf.json"), JSON.stringify({ neu, bericht }, null, 1) + "\n");
  const einheiten = neu.filter((x) => x.ergebnis === "einheit");
  const nach = neu.filter((x) => /^nachge/.test(x.ergebnis)), material = neu.filter((x) => !/^nachge/.test(x.ergebnis));
  const nachricht = einheiten.length ? "Lernpfad: " + einheiten.map((x) => `${x.kz} Vorlesung ${x.nr} (${x.titel})`).join(", ") + " automatisch erstellt"
    : material.length ? "Lernpfad: neues KI-Material (" + [...new Set(material.map((x) => x.kz))].join(", ") + ")"
    : nach.length ? "Lernpfad: Überblick nachgeprüft (" + nach.map((x) => `${x.kz} Vorlesung ${x.nr}`).join(", ") + ")" : "Lernpfad: Stand der Folien";
  K.ausgabe({ neu: neu.length ? "1" : "0", zustand: geaendert ? "1" : "0", nachricht });
  K.log(bericht.length ? bericht.join("\n") : "Nichts Neues.");
  return { neu, bericht };
}

// Tests waren rot: die neuen Dateien des letzten Laufs verwerfen und als Fehler merken (höchstens 3 Versuche je Datei).
export function rot(wurzel) {
  const lauf = JSON.parse(fs.readFileSync(path.join(wurzel, "vorlesungen", "letzter-lauf.json"), "utf8"));
  const zp = path.join(wurzel, "vorlesungen", "verarbeitet.json"), z = JSON.parse(fs.readFileSync(zp, "utf8"));
  let zahl = 0;
  for (const x of lauf.neu) {
    if (x.ergebnis === "nachgeprueft" || x.ergebnis === "aufgefrischt") continue; // nur Abschnitte weggelassen oder neuer Folientext, nichts zu verwerfen
    if (x.ergebnis === "nachgeholt") { spawnSync("git", ["checkout", "--", ...x.dateien], { cwd: wurzel }); continue; } // vorhandene Einheit: alten Stand zurückholen
    zahl++;
    for (const f of x.dateien || []) fs.rmSync(path.join(wurzel, f), { force: true });
    const alt = z.dateien[x.id] || {}; z.dateien[x.id] = { ...alt, ergebnis: "fehler", grund: "Prüfungen der App waren rot", versuche: (alt.versuche || 0) + 1 };
  }
  fs.writeFileSync(zp, JSON.stringify(z, null, 1) + "\n");
  return zahl;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const wurzel = process.cwd(), env = process.env;
  const ausgabe = (o) => { if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, Object.entries(o).map(([k, v]) => `${k}=${String(v).replace(/\n/g, " ")}`).join("\n") + "\n"); };
  if (process.argv.includes("--rot")) { console.log("[vorlesung] verworfen:", rot(wurzel)); process.exit(0); }
  if (!env.STUDIUM_URL) { console.log("[vorlesung] STUDIUM_URL fehlt"); process.exit(2); }
  lauf({ env, wurzel, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), log: (...x) => console.log("[vorlesung]", ...x), seitenAus: pdfSeiten, ladeModule, ausgabe })
    .then((r) => { if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, "### Neue Vorlesungen\n" + (r.bericht.map((b) => "- " + b).join("\n") || "Nichts Neues.") + "\n"); })
    .catch((e) => { console.error("[vorlesung] Abbruch:", e.message); process.exit(1); });
}
