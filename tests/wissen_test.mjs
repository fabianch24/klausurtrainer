// Drive-Wissen (werkzeug/wissen/drive.mjs, ab 5.22): ganzer Lauf mit nachgestellter Web-App, Word- und PowerPoint-Dateien,
// Überspringen von Folien im KI-Material, zweiter Lauf ohne Neues, Änderung, Entfernen, Texterkennung (5.44, 5.45). Dazu das Einlesen in src/ki_material.py.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import * as W from "../werkzeug/wissen/drive.mjs";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wissen-test-"));
// Word- und PowerPoint-Datei bauen (Python-zipfile, keine Zusatzpakete)
const zip = (ziel, teile) => spawnSync("python3", ["-c", "import sys,zipfile,json\nz=zipfile.ZipFile(sys.argv[1],'w')\nfor k,v in json.loads(sys.argv[2]).items(): z.writestr(k,v)\nz.close()", ziel, JSON.stringify(teile)]);
const docx = path.join(tmp, "a.docx"), pptx = path.join(tmp, "b.pptx");
zip(docx, { "word/document.xml": '<w:document><w:body><w:p><w:r><w:t>Hinweise zur Abgabe 2: Lautleseprotokoll &amp; Running Record</w:t></w:r></w:p><w:p><w:r><w:t>Fehler werden mit Zeichen markiert, die Lesegenauigkeit in Prozent angegeben.</w:t></w:r></w:p></w:body></w:document>' });
zip(pptx, { "ppt/slides/slide2.xml": "<p:sld><a:p><a:r><a:t>Zweite Folie: Bündeln im Dreiersystem</a:t></a:r></a:p></p:sld>", "ppt/slides/slide1.xml": "<p:sld><a:p><a:r><a:t>Erste Folie: Stellenwerttafel mit Einern, Zehnern und Hundertern</a:t></a:r></a:p></p:sld>", "ppt/slides/slide10.xml": "<p:sld><a:p><a:r><a:t>Zehnte Folie</a:t></a:r></a:p></p:sld>" });
const td = W.textAus(docx, "a.docx"), tp = W.textAus(pptx, "b.pptx");
ok(td[0][0] === "A" && /Lautleseprotokoll & Running Record\nFehler werden/.test(td[0][2]), "Word: Absätze als Text, Zeichen entschlüsselt");
ok(tp.map((x) => x[0] + x[1]).join() === "F1,F2,F10" && /Stellenwerttafel/.test(tp[0][2]), "PowerPoint: Folien in der richtigen Reihenfolge");
ok(W.ueberspringen({ name: "03. Vorlesung – Zahlaspekte.pdf", pfad: "G1 Arithmetik/Vorlesungen" }) && W.ueberspringen({ id: "x1", name: "Neu_BWA_Bildung.pdf", pfad: "Eingang/BW-A Sb2" }, { x1: { ergebnis: "einheit" } })
  && !W.ueberspringen({ name: "Standke 2022.pdf", pfad: "Eingang/FD1 Literaturdidaktik" }) && !W.ueberspringen({ name: "Skript.pdf", pfad: "Ästhetische Bildung/Vorlesungen" }) && !W.ueberspringen({ name: "Vorlage (zu Vorlesung 5).pdf", pfad: "G1 Arithmetik/Vorlesungen/Vorlesung 05" }), "Folien im KI-Material bleiben weg, Literatur und andere Fächer nicht");
ok(W.dateiName({ name: "Standke 2022 – Übersicht.pdf", id: "1AbC/dEf" }) === "standke-2022-ubersicht-1AbCdEf.txt", "Dateiname lesbar und mit Kennung");
const fl = W.folienListe([{ id: "a", name: "06. Vorlesung – Inklusion (Fassung Prof. Frey).pdf", pfad: "BW-A Sb1/Vorlesungen" }, { id: "b", name: "06. Vorlesung – Inklusion (19.11.2026).pdf", pfad: "BW-A Sb1/Vorlesungen/Vorlesung 06" },
  { id: "c", name: "Aufgabe 1.pdf", pfad: "BW-A Sb1/Vorlesungen" }, { id: "d", name: "01. Vorlesung – Musik.pdf", pfad: "Ästhetische Bildung/Vorlesungen" }, { id: "e", name: "07. Vorlesung – Morphologie II.pdf", pfad: "Eingang/FW1 Sprachwissenschaft" }]);
ok(JSON.stringify(fl) === '{"sb1":{"6":[{"id":"b","name":"06. Vorlesung – Inklusion (19.11.2026).pdf"},{"id":"a","name":"06. Vorlesung – Inklusion (Fassung Prof. Frey).pdf"}]}}', "Folienliste: nur Vorlesungen der Lernfächer, datierte Fassung zuerst (" + JSON.stringify(fl) + ")");
// Ganzer Lauf
const wurzel = path.join(tmp, "repo"); fs.mkdirSync(path.join(wurzel, "vorlesungen"), { recursive: true });
fs.writeFileSync(path.join(wurzel, "vorlesungen", "verarbeitet.json"), JSON.stringify({ dateien: { v1: { ergebnis: "einheit" } } }));
const inhalt = { d1: fs.readFileSync(docx), p1: fs.readFileSync(pptx), l1: Buffer.from("pdf"), v1: Buffer.from("pdf"), s1: Buffer.from("pdf") };
let liste = [
  { id: "l1", name: "Standke 2022 – Literarisches Lernen.pdf", pfad: "Eingang/FD1 Literaturdidaktik", groesse: 3, geaendert: 1 },
  { id: "d1", name: "Abgabe 2 – Hinweise.docx", pfad: "Claude/Abgabe-Hinweise/FD1 Literaturdidaktik", groesse: 300, geaendert: 1 },
  { id: "p1", name: "Stellenwert.pptx", pfad: "Eingang", groesse: 200, geaendert: 1 },
  { id: "v1", name: "Neu_BWA_Bildung.pdf", pfad: "Eingang/BW-A Sb2", groesse: 3, geaendert: 1 },
  { id: "f1", name: "01. Vorlesung – Einführung.pdf", pfad: "BW-A Sb1/Vorlesungen", groesse: 3, geaendert: 1 },
  { id: "s1", name: "Scan.pdf", pfad: "Eingang", groesse: 3, geaendert: 1 }];
const geholt = [], ausgaben = [];
const K = { env: { STUDIUM_URL: "https://web.app/exec" }, wurzel, log: () => {}, ausgabe: (o) => ausgaben.push(o),
  textAus: (datei, name) => /\.pdf$/i.test(name) ? (name === "Scan.pdf" ? [["S", 1, " "]] : [["S", 1, "Spinner nennt elf Aspekte literarischen Lernens, zum Beispiel beim Lesen und Hören Vorstellungen entwickeln."], ["S", 2, "## Literaturverzeichnis und weitere Aspekte zum literarischen Lernen in der Grundschule, ausführlich."]]) : W.textAus(datei, name),
  holen: async (url, opt) => {
    const b = JSON.parse(opt.body);
    if (b.was === "alle") return new Response(JSON.stringify({ ok: true, dateien: liste }));
    if (b.was === "datei" && b.wissen && inhalt[b.id]) { geholt.push(b.id); return new Response(JSON.stringify({ ok: true, daten: inhalt[b.id].toString("base64") })); }
    return new Response(JSON.stringify({ ok: false, fehler: "unbekannt" }));
  } };
let r = await W.lauf(K);
const datei = (x) => fs.readFileSync(path.join(wurzel, "wissen", x), "utf8"), stand = () => JSON.parse(datei("stand.json"));
ok(r.neu === 4 && geholt.sort().join() === "d1,l1,p1,s1" && ausgaben.at(-1).neu === "1", "Erster Lauf: vier Dateien geholt, Folien im KI-Material nicht (" + geholt + ")");
const lit = stand().dateien.l1;
ok(/^# Standke 2022 – Literarisches Lernen\.pdf\nPfad: Eingang\/FD1 Literaturdidaktik\nId: l1\n## S1\nSpinner/.test(datei(lit.datei)) && !/^## Literaturverzeichnis/m.test(datei(lit.datei)), "Text mit Kopf und Seiten, „## “ im Text kann keine Seite vortäuschen");
ok(JSON.parse(datei("folien.json")).sb1["1"][0].id === "f1", "Folienliste geschrieben");
ok(stand().dateien.s1.datei === "" && !fs.readdirSync(path.join(wurzel, "wissen")).some((x) => x.startsWith("scan")), "Bild-PDF ohne Text: gemerkt, keine Datei");
geholt.length = 0; r = await W.lauf(K);
ok(r.neu + r.geaendert + r.entfernt === 0 && !geholt.length && ausgaben.at(-1).neu === "0", "Zweiter Lauf: nichts Neues, nichts geholt");
liste = liste.filter((d) => d.id !== "p1").map((d) => (d.id === "d1" ? { ...d, geaendert: 2 } : d));
const pDatei = stand().dateien.p1.datei; r = await W.lauf(K);
ok(r.geaendert === 1 && r.entfernt === 1 && geholt.join() === "d1" && !fs.existsSync(path.join(wurzel, "wissen", pDatei)), "Geänderte Datei neu geholt, entfernte gelöscht");
// Scans (ab 5.44): Bild-PDFs ohne Text bekommen einmal die Texterkennung, danach kein neuer Versuch
K.ocr = () => ["Erkannter Text aus dem Scan: Spinner beschreibt elf Aspekte literarischen Lernens im Unterricht der Grundschule."];
geholt.length = 0; r = await W.lauf(K);
const scan = stand().dateien.s1;
ok(geholt.join() === "s1" && scan.ocr === true && !!scan.datei && /\n## S1\nErkannter Text/.test(datei(scan.datei)), "Scan ohne Text: einmal Texterkennung, Text gespeichert");
geholt.length = 0; r = await W.lauf(K);
ok(!geholt.length && r.neu + r.geaendert === 0, "Scan nach der Texterkennung: kein neuer Versuch");
// Ab 5.45: Folien, deren Textebene nur Aufzählungszeichen hat, und Word-Dateien nur aus Bildern bekommen ebenfalls die Texterkennung
ok(W.txtDatei({ name: "x.pdf", pfad: "", id: "x" }, [["S", 1, "o\no\n©\no o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o 12 34"]]).buchstaben === 0
  && W.txtDatei({ name: "x.pdf", pfad: "", id: "x" }, [["S", 1, "Ein Satz mit Wörtern."]]).buchstaben === 17, "Buchstaben zählen nur in Wörtern (Aufzählungszeichen und Zahlen nicht)");
ok(/^F1 72 71$/.test("F1 " + W.xmlText('<a:tbl><a:tableStyleId>{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}</a:tableStyleId><a:p><a:t>72 71</a:t></a:p></a:tbl>').trim()), "PowerPoint: Kennung der Tabellenvorlage kommt nicht in den Text");
const leerDocx = path.join(tmp, "bilder.docx");
zip(leerDocx, { "word/document.xml": '<w:document><w:body><w:p><w:r><w:drawing>Bild</w:drawing></w:r></w:p></w:body></w:document>', "word/media/image1.png": "png" });
inhalt.m1 = Buffer.from("pdf"); inhalt.w1 = fs.readFileSync(leerDocx);
liste.push({ id: "m1", name: "03. Vorlesung – Musik.pdf", pfad: "Ästhetische Bildung/Vorlesungen", groesse: 4, geaendert: 1 }, { id: "w1", name: "Abgabe 1.docx", pfad: "BW-A Sb2/Abgaben", groesse: 5, geaendert: 1 });
const kAus = K.textAus, gefragt = [];
K.textAus = (datei, name) => (/Musik/.test(name) ? [["S", 1, "o\no\no o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o o"], ["S", 2, "©"]] : kAus(datei, name));
K.ocr = (datei, name) => { gefragt.push(name); return /\.docx$/.test(name) ? ["Seite 1 der Abgabe: Bildungssysteme im internationalen Vergleich, Deutschland und Schweden, mit Belegen aus der Literatur."] : ["Musikalische Gestaltungsprozesse in der Grundschule: Klänge erfinden, ordnen und gemeinsam aufführen."]; };
geholt.length = 0; r = await W.lauf(K);
const mu = stand().dateien.m1, wo = stand().dateien.w1;
ok(gefragt.sort().join() === "03. Vorlesung – Musik.pdf,Abgabe 1.docx" && mu.ocr && /\n## S1\nMusikalische Gestaltungsprozesse/.test(datei(mu.datei)) && wo.ocr && /\n## A1\nSeite 1 der Abgabe/.test(datei(wo.datei)), "Nur Aufzählungszeichen und Word nur aus Bildern: Texterkennung, Text gespeichert (" + gefragt + ")");
gefragt.length = 0; K.ocr = () => []; K.textAus = (datei, name) => (/Musik/.test(name) ? [["S", 1, "Titelfolie Musik und Bewegung im Unterricht der Grundschule mit vielen Beispielen aus der Praxis"]] : kAus(datei, name));
liste = liste.map((d) => (d.id === "m1" ? { ...d, geaendert: 2 } : d)); r = await W.lauf(K);
ok(/Titelfolie Musik/.test(datei(stand().dateien.m1.datei)), "Textebene mit genug Wörtern: keine Texterkennung, Text bleibt");
K.textAus = kAus;
delete K.ocr;
// Einlesen in src/ki_material.py (Modul nach Ordner, Art „l“, Seite/Folie/Abschnitt)
const py = spawnSync("python3", ["-c", "import sys,json; sys.path.insert(0,'src'); import ki_material as k; print(json.dumps(k.wissen_stuecke(sys.argv[1], {'fd1-lit': {}})))", path.join(wurzel, "wissen")], { encoding: "utf8" });
const st = JSON.parse(py.stdout || "[]");
ok(st.some((s) => s.m === "fd1-lit" && s.a === "l" && s.k === "S" && s.f === 1 && /Standke/.test(s.u)) && st.some((s) => s.m === "fd1-lit" && s.k === "A" && /Abgabe 2/.test(s.u)) && st.every((s) => s.i.startsWith("w-")), "KI-Material: Drive-Stücke mit Modul nach Ordner (" + (py.stderr || "").slice(0, 120) + ")");
console.log(fehler ? `Drive-Wissen: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `Drive-Wissen: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
