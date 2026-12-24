// Drive-Wissen (ab 5.22): alle Dateien aus Google Drive › Studium als Text für die KI, auch Literatur.
// Läuft im Workflow „Neue Vorlesungen“ (nur dessen OIDC-Ausweis darf die Web-App des Google-Skripts fragen).
// Neue oder geänderte Dateien (PDF, Word, PowerPoint, Text) werden geholt und als wissen/<name>-<id>.txt abgelegt:
// Kopf mit Name, Pfad und Kennung, dann Seiten „## S1“, Folien „## F1“ oder Abschnitte „## A1“. src/ki_material.py macht daraus
// Stücke der Art „l“, die nur Fabian (voller Zugang) in der KI bekommt. Folien, die schon im KI-Material sind (Lernpfad), bleiben weg.
// Aufruf: node werkzeug/wissen/drive.mjs (braucht STUDIUM_URL und den OIDC-Ausweis von GitHub Actions)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { FAECHER, webApp, pdfSeiten } from "../vorlesung/neu.mjs";

export const MAX_DATEIEN = 60, MAX_BYTES = 150 * 1024 * 1024, MAX_ZEICHEN = 200000, MIN_ZEICHEN = 80, OCR_DATEIEN = 6, OCR_SEITEN = 80, OCR_MINUTEN = 8;
const IM_MATERIAL = new Set(["einheit", "schon-da", "material", "tutorium"]);

// Dateiname in wissen/: lesbarer Teil aus dem Namen plus Anfang der Drive-Kennung (eindeutig)
export function dateiName(d) {
  const lesbar = String(d.name).replace(/\.[a-z0-9]+$/i, "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "datei";
  return lesbar + "-" + String(d.id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 16) + ".txt";
}
// null oder der Grund, warum eine Datei nicht ins Drive-Wissen kommt
export function ueberspringen(d, verarbeitet = {}) {
  const v = verarbeitet[d.id];
  if (v && IM_MATERIAL.has(v.ergebnis)) return "schon im KI-Material";
  if (/\.pdf$/i.test(d.name) && !/\(zu (Vorlesung|VL)\s*\d/i.test(d.name) && Object.keys(FAECHER).some((f) => new RegExp("^" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/(Vorlesungen|Tutorien|Übungen)(/|$)").test(d.pfad || "")))
    return "Folien im KI-Material";
  return null;
}
// Text in Stücke von höchstens max Zeichen, an Absatz- und Zeilengrenzen
export function abschnitte(text, max = 1500) {
  const teile = []; let jetzt = "";
  for (const zeile of String(text).split("\n")) {
    const z = zeile.trim(); if (!z) continue;
    if (jetzt && jetzt.length + z.length + 1 > max) { teile.push(jetzt); jetzt = ""; }
    jetzt += (jetzt ? "\n" : "") + z;
  }
  if (jetzt) teile.push(jetzt);
  return teile;
}
const zipTeil = (datei, innen) => { const r = spawnSync("unzip", ["-p", datei, innen], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout : ""; };
const zipListe = (datei) => { const r = spawnSync("unzip", ["-Z1", datei], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }); return r.status === 0 ? r.stdout.split("\n").filter(Boolean) : []; };
export const xmlText = (x) => String(x).replace(/<a:tableStyleId>[^<]*<\/a:tableStyleId>/g, "").replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>|<a:br\/>/g, "\n").replace(/<\/w:p>|<\/a:p>/g, "\n").replace(/<[^>]+>/g, "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, "&");
// [[Art, Nummer, Text], …]: PDF Seiten (S), PowerPoint Folien (F), Word und Text Abschnitte (A)
export function textAus(datei, name, seitenAus = pdfSeiten) {
  if (/\.pdf$/i.test(name)) return seitenAus(datei).map((t, i) => ["S", i + 1, t]);
  if (/\.docx$/i.test(name)) return abschnitte(xmlText(zipTeil(datei, "word/document.xml"))).map((t, i) => ["A", i + 1, t]);
  if (/\.pptx$/i.test(name)) return zipListe(datei).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).map((n) => +n.match(/slide(\d+)/)[1]).sort((a, b) => a - b)
    .map((nr) => ["F", nr, xmlText(zipTeil(datei, "ppt/slides/slide" + nr + ".xml"))]);
  return abschnitte(fs.readFileSync(datei, "utf8")).map((t, i) => ["A", i + 1, t]);
}
// Scans ohne Textebene (ab 5.44): Texterkennung mit Tesseract (Deutsch), Seite für Seite, höchstens OCR_SEITEN Seiten.
// Ohne tesseract (zum Beispiel lokal) kommt eine leere Liste zurück, dann bleibt die Datei wie bisher ohne Text.
export function ocrSeiten(datei, maxSeiten = OCR_SEITEN) {
  if (spawnSync("tesseract", ["--version"]).status !== 0) return [];
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "ocr-"));
  try {
    const r = spawnSync("pdftoppm", ["-r", "200", "-gray", "-png", "-l", String(maxSeiten), datei, path.join(ordner, "s")], { timeout: 15 * 60 * 1000 });
    if (r.status !== 0) return [];
    return fs.readdirSync(ordner).filter((n) => n.endsWith(".png")).sort().map((b) => {
      const t = spawnSync("tesseract", [path.join(ordner, b), "-", "-l", "deu"], { encoding: "utf8", timeout: 2 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 });
      return t.status === 0 ? t.stdout : "";
    });
  } finally { fs.rmSync(ordner, { recursive: true, force: true }); }
}
// Word-Dateien, die nur aus Bildern bestehen (zum Beispiel eingefügte Seitenfotos, ab 5.45): Texterkennung Bild für Bild
export function ocrBilder(datei, maxBilder = OCR_SEITEN) {
  if (spawnSync("tesseract", ["--version"]).status !== 0) return [];
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "ocrb-"));
  try {
    spawnSync("unzip", ["-o", "-j", "-qq", datei, "word/media/*", "-d", ordner], { timeout: 5 * 60 * 1000 });
    const nr = (n) => +((n.match(/(\d+)\.[a-z]+$/i) || [0, 0])[1]);
    return fs.readdirSync(ordner).filter((n) => /\.(png|jpe?g|tiff?|bmp)$/i.test(n)).sort((a, b) => nr(a) - nr(b)).slice(0, maxBilder).map((b) => {
      const t = spawnSync("tesseract", [path.join(ordner, b), "-", "-l", "deu"], { encoding: "utf8", timeout: 2 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 });
      return t.status === 0 ? t.stdout : "";
    });
  } finally { fs.rmSync(ordner, { recursive: true, force: true }); }
}
// Texterkennung je nach Art: PDF Seite für Seite, Word Bild für Bild
export const ocr = (datei, name) => (/\.docx$/i.test(name) ? ocrBilder(datei) : ocrSeiten(datei));
const zeile = (x) => String(x || "").replace(/[\r\n]+/g, " ").trim();
export function txtDatei(d, teile) {
  const aus = ["# " + zeile(d.name), "Pfad: " + (zeile(d.pfad) || "Studium"), "Id: " + zeile(d.id)];
  let n = 0, b = 0;
  for (const [art, nr, t] of teile) {
    const x = String(t).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").replace(/^## /gm, "").trim();
    if (!x) continue;
    if (n + x.length > MAX_ZEICHEN) break;
    n += x.length; b += (x.match(/\p{L}{2,}/gu) || []).join("").length; aus.push("## " + art + nr, x);
  }
  // buchstaben (ab 5.45): nur Buchstaben in Wörtern ab zwei Buchstaben. Folien, deren Textebene nur Aufzählungszeichen hat
  // („o o o“, ©, Zahlen), zählen so wie Scans ohne Text und bekommen die Texterkennung
  return { text: aus.join("\n") + "\n", zeichen: n, buchstaben: b };
}

// Offizielle Folien (ab 5.60, Leitfaden Aufgabe 13): Drive-Kennungen der PDFs in <Fach>/Vorlesungen („NN. Vorlesung – …“) als wissen/folien.json,
// { kz: { nr: [{ id, name }] } }, kürzester Name zuerst, ohne „(Fassung …)“, wenn es die eigentliche Datei gibt. daten.py hängt sie als pdf an die Vorlesung,
// die App zeigt nur Fabian einen Knopf zur Datei in Drive. Die Dateien sind dort nicht freigegeben, also nur mit seinem Konto zu öffnen.
export function folienListe(dateien) {
  const aus = {};
  for (const d of dateien) {
    const m = String(d.pfad || "").match(/^(.+?)\/Vorlesungen(?:\/[^/]+)?$/), n = String(d.name || "").match(/^(\d{1,2})\.\s*Vorlesung\b/i);
    if (!m || !n || !FAECHER[m[1]] || !/\.pdf$/i.test(d.name)) continue;
    const kz = FAECHER[m[1]], nr = String(+n[1]);
    ((aus[kz] ||= {})[nr] ||= []).push({ id: d.id, name: d.name });
  }
  const sortiert = {};
  for (const kz of Object.keys(aus).sort()) {
    sortiert[kz] = {};
    for (const nr of Object.keys(aus[kz]).sort((a, b) => a - b)) {
      // „(Fassung …)“ neben der eigentlichen Datei ist eine zweite Fassung (meist vom Vorjahr) und kommt nicht in die App
      const eigentliche = aus[kz][nr].filter((d) => !/\(Fassung /i.test(d.name));
      sortiert[kz][nr] = (eigentliche.length ? eigentliche : aus[kz][nr]).sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name));
    }
  }
  return sortiert;
}

export async function lauf(K) {
  const ordner = path.join(K.wurzel, "wissen"), stPfad = path.join(ordner, "stand.json");
  const stand = fs.existsSync(stPfad) ? JSON.parse(fs.readFileSync(stPfad, "utf8")) : { dateien: {} };
  const vp = path.join(K.wurzel, "vorlesungen", "verarbeitet.json"), verarbeitet = fs.existsSync(vp) ? JSON.parse(fs.readFileSync(vp, "utf8")).dateien || {} : {};
  const { dateien } = await webApp(K, { was: "alle" });
  fs.mkdirSync(ordner, { recursive: true });
  const fPfad = path.join(ordner, "folien.json"), fText = JSON.stringify(folienListe(dateien), null, 1) + "\n";
  const folienNeu = (fs.existsSync(fPfad) ? fs.readFileSync(fPfad, "utf8") : "") !== fText;
  if (folienNeu) fs.writeFileSync(fPfad, fText);
  const nachId = new Map(dateien.map((d) => [d.id, d])), bericht = [];
  let neu = 0, geaendert = 0, entfernt = 0, bytes = 0, geholt = 0, erkannt = 0;
  for (const [id, e] of Object.entries(stand.dateien)) { // nicht mehr in Drive oder inzwischen im KI-Material
    const d = nachId.get(id);
    if (!d || ueberspringen(d, verarbeitet)) { if (e.datei) fs.rmSync(path.join(ordner, e.datei), { force: true }); delete stand.dateien[id]; entfernt++; }
  }
  // Bild-PDFs (ab 5.44) und Word-Dateien nur aus Bildern (ab 5.45), die schon ohne Text gemerkt sind, bekommen einmal die Texterkennung: höchstens OCR_DATEIEN pro Lauf
  // und nur in den ersten OCR_MINUTEN Minuten, damit der Ablauf seine Zeitgrenze sicher einhält
  const ohneOcr = (d) => { const e = stand.dateien[d.id]; return !!(K.ocr && e && !e.datei && !e.ocr && !(e.geaendert < d.geaendert) && /\.(pdf|docx)$/i.test(d.name)); };
  const ocrBis = Date.now() + OCR_MINUTEN * 60 * 1000, nachOcr = dateien.filter((d) => !ueberspringen(d, verarbeitet) && ohneOcr(d)).sort((a, b) => a.groesse - b.groesse).slice(0, OCR_DATEIEN);
  const offen = dateien.filter((d) => !ueberspringen(d, verarbeitet) && (!stand.dateien[d.id] || stand.dateien[d.id].geaendert < d.geaendert)).concat(nachOcr).sort((a, b) => a.groesse - b.groesse);
  for (const d of offen) {
    if (ohneOcr(d) && (erkannt >= OCR_DATEIEN || Date.now() > ocrBis)) continue; // Texterkennung beim nächsten Lauf
    if (geholt >= MAX_DATEIEN || bytes + d.groesse > MAX_BYTES) { bericht.push((offen.length - geholt) + " Dateien kommen beim nächsten Lauf."); break; }
    geholt++; bytes += d.groesse;
    try {
      const { daten } = await webApp(K, { was: "datei", id: d.id, wissen: true });
      const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "wissen-")), "datei" + path.extname(d.name).toLowerCase());
      fs.writeFileSync(tmp, Buffer.from(daten, "base64"));
      let erg = txtDatei(d, K.textAus(tmp, d.name)), ocr = false;
      if (erg.buchstaben < MIN_ZEICHEN && K.ocr && /\.(pdf|docx)$/i.test(d.name) && erkannt < OCR_DATEIEN && Date.now() <= ocrBis) {
        erkannt++; ocr = true;
        const o = txtDatei(d, K.ocr(tmp, d.name).map((t, i) => [/\.pdf$/i.test(d.name) ? "S" : "A", i + 1, t]));
        if (o.buchstaben > erg.buchstaben) erg = o; // Erkennung schlechter als die Textebene: Textebene behalten
      }
      const { text, zeichen } = erg, alt = stand.dateien[d.id], name = erg.buchstaben >= MIN_ZEICHEN ? dateiName(d) : "";
      if (alt && alt.datei) fs.rmSync(path.join(ordner, alt.datei), { force: true });
      if (name) fs.writeFileSync(path.join(ordner, name), text);
      stand.dateien[d.id] = { name: d.name, pfad: d.pfad, geaendert: d.geaendert, datei: name, zeichen, ...(ocr ? { ocr: true } : {}) }; // ohne Text auch nach der Texterkennung: gemerkt, kein neuer Versuch
      if (alt) geaendert++; else neu++;
    } catch (e) { bericht.push(d.name + ": " + String(e.message).slice(0, 160)); K.log("Fehler:", d.name, e.message); }
  }
  const anders = neu + geaendert + entfernt > 0 || folienNeu;
  if (anders) fs.writeFileSync(stPfad, JSON.stringify(stand, null, 1) + "\n");
  const nachricht = "Drive-Wissen: " + neu + " neu, " + geaendert + " geändert, " + entfernt + " entfernt" + (folienNeu ? ", Folienliste neu" : "");
  K.ausgabe({ neu: anders ? "1" : "0", nachricht });
  K.log(nachricht + (bericht.length ? "\n" + bericht.join("\n") : ""));
  return { neu, geaendert, entfernt, bericht };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const env = process.env, wurzel = process.cwd();
  const ausgabe = (o) => { if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, Object.entries(o).map(([k, v]) => `${k}=${String(v).replace(/\n/g, " ")}`).join("\n") + "\n"); };
  if (!env.STUDIUM_URL) { console.log("[wissen] STUDIUM_URL fehlt"); process.exit(2); }
  lauf({ env, wurzel, holen: fetch, log: (...x) => console.log("[wissen]", ...x), textAus, ocr, ausgabe })
    .then((r) => { if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, "### Drive-Wissen\n" + r.neu + " neu, " + r.geaendert + " geändert, " + r.entfernt + " entfernt\n" + r.bericht.map((b) => "- " + b).join("\n") + "\n"); })
    .catch((e) => { console.error("[wissen] Abbruch:", e.message); process.exit(1); });
}
