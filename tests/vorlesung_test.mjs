// Test des Lernpfad-Ablaufs (werkzeug/vorlesung/neu.mjs) mit nachgestellter Web-App, nachgestellten Modellen und Folien. Kein Netz.
// Prüft auch, dass daten.py die erzeugte Einheit (vNN.json) in die Lerndaten übernimmt.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import * as V from "../werkzeug/vorlesung/neu.mjs";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const WURZEL = path.resolve(new URL("..", import.meta.url).pathname);

// Dateinamen
ok(V.regelUrteil("Aufgabe3_WiSe2627.pdf", "sb2")?.ergebnis === "keine-vorlesung" && V.regelUrteil("Standke 2022.pdf", "fd1")?.ergebnis === "keine-vorlesung", "Aufgabenblatt und Literatur am Namen erkannt");
ok(V.regelUrteil("4. Tut_Graphematik.pdf", "fw1")?.ergebnis === "tutorium" && V.regelUrteil("Tutorium 2.pdf", "sb1")?.ergebnis === "kein-lernpfad", "Tutorien erkannt (nur Sprachwissenschaft ins KI-Material)");
ok(["EV6_morpho1.pdf", "Folien zur Sitzung 05.pdf", "05 Differenzielles Lernpotenzial WiSe 26_27.pdf", "Neu_BWA_Bildung.pdf"].every((x) => V.regelUrteil(x, "fw1") === null), "Vorlesungsfolien werden genauer angesehen");
ok(V.nummerAusName("EV6_morpho1.pdf") === 6 && V.nummerAusName("Folien zur Sitzung 05.pdf") === 5 && V.nummerAusName("05 Differenzielles Lernpotenzial WiSe 26_27.pdf") === 5
  && V.nummerAusName("G1-A_WiSe26-27_V05_Stellenwertsysteme-online.pdf") === 5 && V.nummerAusName("04. Vorlesung – Lerntheorien.pdf") === 4 && V.nummerAusName("Neu_BWA_Bildung.pdf") === null, "Sitzungsnummer aus dem Dateinamen");
ok(V.waehleNr([6, 7], [1, 2, 3, 4, 5]) === 6 && V.waehleNr([5, null], [1, 2, 3, 4, 5]) === 6 && V.waehleNr([null, 9], [1, 2]) === 9, "Nummer: Vorschlag, sonst die nächste freie");
const alt = fs.readFileSync(path.join(WURZEL, "material", "fw1-v05.k.txt"), "utf8");
ok(V.aehnlichkeit(alt, alt) > 0.99 && V.aehnlichkeit("Die Morphologie untersucht den Aufbau der Wörter aus Morphemen und ihre Bildung", alt) < 0.2, "Gleiche Folien werden erkannt, andere nicht");
ok(V.folie("12", 20) === 12 && V.folie("F3-5", 20) === "3–5" && V.folie("25", 20) === null && V.folie("", 20) === null, "Folienangaben geprüft");
const r = V.recapSaeubern("### A\n- x (F3) und (F99)\n:::vergleich Gut (F2)\n# L\n- a\n:::\n:::wolke Unbekannt\neins :: zwei\n:::\n:::baum Offen\nA", 10);
ok(r.includes(":::vergleich Gut (F2)") && !r.includes("(F99)") && !r.includes(":::wolke") && r.includes("- eins: zwei") && !/:::baum/.test(r), "Überblick: unbekannte und offene Grafik-Blöcke werden zu Listen, falsche Folien fallen weg");

// Einheit aus einer Rohantwort
const roh = (k = 10, f = 8, a = 6) => ({ titel: "Morphologie I", recap: "### Morphem\n- **Morphem**: kleinste bedeutungstragende Einheit (F3).\n:::baum Morpheme (F4)\nMorphem\n  frei :: Haus\n  gebunden :: -heit\n:::\n### Wortbildung\n- Komposition und Derivation (F6–7). " + "Mehr Text zur Länge. ".repeat(15),
  karten: Array.from({ length: k }, (_, i) => ({ vorne: "Begriff " + i, hinten: "Bedeutung " + i, folie: String(1 + (i % 12)), paar: i < 6 })),
  fragen: Array.from({ length: f }, (_, i) => ({ stufe: 1 + (i % 3), frage: "Frage " + i + "?", richtig: i === 0 ? ["A", "B"] : ["A"], falsch: ["C", "D", "E"], erklaerung: "A trifft zu, weil die Folie genau das sagt.", folie: "5-6" })),
  aussagen: Array.from({ length: a }, (_, i) => ({ text: "Aussage " + i, wahr: i % 2 === 0, erklaerung: "So steht es auf der Folie zu Morphemen.", folie: 7 })),
  reihen: [{ frage: "Reihenfolge?", schritte: ["eins", "zwei", "drei"], erklaerung: "So.", folie: "9" }, { frage: "Zu kurz", schritte: ["a", "b"], erklaerung: "x", folie: 2 }] });
const fw1 = V.baueEinheit(roh(), { kz: "fw1", nr: 6, folien: 12, format: { optionen: [4, 5, 6], einfach: false } });
ok(fw1.genug && fw1.einheit.karten.length === 10 && fw1.einheit.karten[0].id === "fw1-v6-k01" && fw1.einheit.karten[0].paar && !fw1.einheit.karten[7].paar, "Karten mit IDs und Zuordnungspaaren");
const mitPaar = V.baueEinheit({ ...roh(), karten: [{ vorne: "Was bedeutet **Schwung** in der Klassenführung nach Kounin?", hinten: "Eine Dynamik, die den Unterricht am Laufen hält.", folie: "3", paar: ["**Schwung**", "Dynamik, die den Unterricht trägt"] }, ...roh().karten] }, { kz: "fw1", nr: 6, folien: 12, format: { optionen: [4, 5, 6], einfach: false } });
ok(mitPaar.einheit.karten[0].paar.join("|") === "Schwung|Dynamik, die den Unterricht trägt", "Zuordnungspaar als eigener Begriff, wenn die Vorderseite eine Frage ist (5.46)");
{ // Fristen von Folien (ab 5.51): gültiges Datum und Folie, Uhrzeit vereinheitlicht, höchstens 6, Doppeltes und Unsinn fallen weg
  const j = new Date().getFullYear();
  const e = V.baueEinheit({ ...roh(), fristen: [{ was: "Abgabe **4** hochladen", datum: j + "-12-01", uhrzeit: "9:30", folie: "11" }, { was: "Abgabe **4** hochladen", datum: j + "-12-01", folie: "11" },
    { was: "Ohne Datum", datum: "", folie: "2" }, { was: "Falscher Tag", datum: j + "-02-30", folie: "2" }, { was: "Zu alt", datum: (j - 3) + "-01-10", folie: "2" }, { was: "Falsche Folie", datum: j + "-12-02", folie: "40" },
    ...Array.from({ length: 7 }, (_, i) => ({ was: "Blatt " + i, datum: (j + 1) + "-01-1" + i, folie: 3 }))] }, { kz: "fw1", nr: 6, folien: 12 });
  const t = e.einheit.fristen;
  ok(t.length === 6 && t[0].id === "fw1-v6-t01" && t[0].was === "Abgabe 4 hochladen" && t[0].uhrzeit === "09:30" && t[0].folie === 11 && !("uhrzeit" in t[1]) && e.weg.filter((w) => /^Frist/.test(w)).length === 7,
    "Fristen von Folien: nur gültige, höchstens 6 (5.51)");
  const a = V.anwenden(e.einheit, [{ id: "t01", urteil: "unbelegt" }], { kz: "fw1", nr: 6 });
  ok(a.fristen.length === 5 && a.fristen[0].id === "fw1-v6-t01" && a.fristen[0].was === "Blatt 0" && a.entfernt === 1, "Beanstandete Frist fällt beim Prüfen weg, Kennungen neu gezählt");
}
ok(fw1.einheit.fragen[0].antworten.length === 5 && fw1.einheit.fragen[0].mehrfach && fw1.einheit.fragen[1].richtig.join() === "0" && fw1.einheit.fragen[0].folie === "5–6", "Fragen: richtige Antworten zuerst, mehrere erlaubt (Sprachwissenschaft)");
ok(fw1.einheit.reihen.length === 1 && fw1.weg.some((w) => /Reihenfolge: Zu kurz/.test(w)), "Kaputte Reihenfolge wird verworfen");
// Nur Stoff, nicht die Veranstaltung (ab 5.27)
ok(V.ueberVorlesung("In welcher Reihenfolge folgt das methodische Vorgehen der Vorlesung?") && V.ueberVorlesung("Was signalisiert das Handzeichen „Hand hoch“ in der Vorlesung?") && V.ueberVorlesung("Welches Thema behandelt die Vorlesung zuerst?")
  && !V.ueberVorlesung("Bringe die Speicher in die Reihenfolge, in der eine Information sie durchläuft.") && !V.ueberVorlesung("Welche Aussage zur Metakognition trifft laut Vorlesung zu?") && !V.ueberVorlesung("In der Sitzung des Förderausschusses beginnt die Lehrerin mit dem Gutachten. Was folgt?"),
  "Fragen über die Vorlesung selbst werden erkannt, Stofffragen und Fallbeispiele nicht");
ok(V.ohneFolie("Welche Instanz gehört laut Folie 32 zu den primären Sozialisationsinstanzen?") === "Welche Instanz gehört zu den primären Sozialisationsinstanzen?" && V.ohneFolie("Sozialisation (Folie 24)") === "Sozialisation" && V.ohneFolie("Bildungsideal (F. 15)") === "Bildungsideal", "Foliennummern verschwinden aus Fragen und Karten");
const meta = roh(); meta.reihen.push({ frage: "In welcher Reihenfolge folgt das methodische Vorgehen der Vorlesung?", schritte: ["a", "b", "c"], erklaerung: "x", folie: 3 }); meta.karten[0].vorne = "Begriff 0 (Folie 3)";
const mm = V.baueEinheit(meta, { kz: "fw1", nr: 6, folien: 12, format: { optionen: [4, 5, 6], einfach: false } });
ok(mm.einheit.reihen.length === 1 && mm.weg.some((w) => /Über die Vorlesung/.test(w)) && mm.einheit.karten[0].vorne === "Begriff 0", "Einheit: Fragen über die Vorlesung fallen weg, Foliennummern verschwinden");
{ const r = roh(); r.karten[0].vorne = "Verbal‑phonologische Zahlenform"; r.recap = "### A‐B\n" + r.recap;
  const b = V.baueEinheit(r, { kz: "fw1", nr: 6, folien: 12, format: { optionen: [4, 5, 6], einfach: false } });
  ok(!/[‐‑]/.test(JSON.stringify(b.einheit)) && JSON.stringify(b.einheit).includes("Verbal-phonologische"), "Geschützte Bindestriche werden normale, damit lange Wörter umbrechen können"); }
const fd1 = V.baueEinheit(roh(),{ kz: "fd1", nr: 5, folien: 12, format: { optionen: [4], einfach: true } });
ok(fd1.einheit.fragen.length === 7 && fd1.einheit.fragen.every((q) => q.antworten.length === 4 && q.richtig.length === 1 && !q.mehrfach), "Literaturdidaktik: genau 4 Antworten, eine richtig");
ok(!V.baueEinheit(roh(3, 2, 1), { kz: "fw1", nr: 6, folien: 12 }).genug, "Zu wenig Aufgaben wird erkannt");
const geprueft = V.anwenden(fw1.einheit, [{ id: "[k02]", urteil: "falsch" }, { id: "F03", urteil: "Unbelegt" }, { id: "u2", urteil: "mehrdeutig" }, { id: "a01", urteil: "ok" }], { kz: "fw1", nr: 6 });
ok(geprueft.karten.length === 9 && geprueft.karten[1].id === "fw1-v6-k02" && geprueft.karten[1].vorne === "Begriff 2" && geprueft.fragen.length === 7 && geprueft.aussagen.length === 6, "Prüfung: Beanstandetes fällt weg, IDs lückenlos");
ok(!geprueft.recap.includes("### Wortbildung") && geprueft.recap.includes("### Morphem"), "Prüfung: beanstandeter Überblick-Abschnitt fällt weg");

// „entspricht Vorlesung N“ gilt nur, wenn die Folien auch zu N passen (Fehler vom 16.11.: neue Sb2-Vorlesung „Bildung“ galt als Vorlesung 1)
ok(!V.entsprichtWirklich("Bildung Hummrich Fallbeispiele Bildungsgerechtigkeit Schule und Jugend in der Migrationsgesellschaft ".repeat(3), "Das perfekte Bildungssystem Vergleich der Länder Ausgaben pro Kopf ".repeat(3))
  && V.entsprichtWirklich(alt, alt) && V.entsprichtWirklich("irgendwas", null), "Einordnung „entspricht“ nur mit passenden Folien");

ok(V.darfVersuchen({ ergebnis: "schon-da", grund: "Einordnung: entspricht Vorlesung 1" }) && !V.darfVersuchen({ ergebnis: "schon-da", grund: "Einordnung: entspricht Vorlesung 1", stufe: 2 })
  && !V.darfVersuchen({ ergebnis: "schon-da", grund: "gleiche Folien wie Vorlesung 5" }), "Alte Einordnung „entspricht“ wird genau einmal nachgeprüft");

// Arithmetik nur fürs KI-Material: Art und Nummer aus dem Dateinamen, Titel
const art = (n) => V.nurKiArt(n) + ":" + (V.nurKiArt(n) === "v" ? V.nummerAusName(n) : V.uebungsNr(n));
ok(art("05. Vorlesung – Stellenwertsysteme.pdf") === "v:5" && art("G1-A_WiSe26-27_V06_Grundr_Add_Sub_online.pdf") === "v:6" && art("04. Übung – Aufgabenblatt.pdf") === "ueb:4"
  && art("WiSe_26-27_G1_ÜB04_Selbstkontrollaufgabe_Lösungsskizze.pdf") === "loe:4" && V.nurKiArt("V05_Vorlage_Punkte_buendeln.pdf") === null && V.nurKiArt("03. Übung – Feedbackaufgabe.docx") === null && V.nurKiArt("Padberg Benz 2021 Didaktik der Arithmetik.pdf") === null, "Arithmetik: Vorlesung, Aufgabenblatt, Lösungsskizze; Vorlagen und Literatur bleiben weg");
ok(V.titelAus("05. Vorlesung – Stellenwertsysteme.pdf", []) === "Stellenwertsysteme" && V.titelAus("G1-A_V06_online.pdf", ["  12  \nGrundrechenarten: Addition\n"]) === "Grundrechenarten: Addition", "Arithmetik: Titel aus Dateiname oder erster Folie");

// Ganzer Lauf mit Web-App, Modellen und Folien zum Nachstellen
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lernpfad-"));
fs.mkdirSync(path.join(tmp, "material")); fs.mkdirSync(path.join(tmp, "src", "inhalt", "fw1"), { recursive: true }); fs.mkdirSync(path.join(tmp, "vorlesungen"));
fs.copyFileSync(path.join(WURZEL, "material", "fw1-v05.k.txt"), path.join(tmp, "material", "fw1-v05.k.txt"));
fs.copyFileSync(path.join(WURZEL, "material", "fw1tut-v03.k.txt"), path.join(tmp, "material", "fw1tut-v03.k.txt"));
const DATEIEN = [
  { id: "d1", name: "EV5_graphematik.pdf", fach: "FW1 Sprachwissenschaft", ort: "Eingang/FW1 Sprachwissenschaft", erstellt: 1 },
  { id: "d2", name: "EV6_morpho1.pdf", fach: "FW1 Sprachwissenschaft", ort: "Eingang/FW1 Sprachwissenschaft", erstellt: 2 },
  { id: "d3", name: "Aufgabe 3.pdf", fach: "FW1 Sprachwissenschaft", ort: "Eingang/FW1 Sprachwissenschaft", erstellt: 3 },
  { id: "d4", name: "05. Vorlesung – Graphematik.pdf", fach: "FW1 Sprachwissenschaft", ort: "FW1 Sprachwissenschaft/Vorlesungen", erstellt: 0 },
  { id: "d5", name: "4. Tut_Graphematik.pdf", fach: "FW1 Sprachwissenschaft", ort: "Eingang/FW1 Sprachwissenschaft", erstellt: 4 },
  { id: "d6", name: "V05_Stellenwert.pdf", fach: "G1 Arithmetik", ort: "Eingang/G1 Arithmetik", erstellt: 5 }];
const SEITEN = { d1: alt.split(/^## F\d+$/m).slice(1), d2: Array.from({ length: 12 }, (_, i) => "Morphologie Folie " + i + ": Morpheme, Wortbildung, Komposition und Derivation im Deutschen. ".repeat(4)),
  d5: Array.from({ length: 8 }, (_, i) => "Tutorium Graphematik Seite " + i),
  d6: Array.from({ length: 8 }, (_, i) => "Stellenwertsysteme Folie " + i + ": Bündeln und Entbündeln im Zehnersystem, Stellenwerttafel mit Einern, Zehnern, Hundertern. ".repeat(2)) };
const aufrufe = [];
const holen = async (url, opt = {}) => {
  const body = opt.body ? JSON.parse(opt.body) : {};
  aufrufe.push(url.includes("webapp") ? "webapp:" + body.was : url.includes("gemini") ? "gemini" : url);
  if (url.startsWith("https://webapp.test")) {
    if (body.was === "liste") return new Response(JSON.stringify({ ok: true, dateien: DATEIEN }));
    return new Response(JSON.stringify({ ok: true, name: "x", daten: Buffer.from("PDF:" + body.id).toString("base64") }));
  }
  const system = body.systemInstruction.parts[0].text, antwort = (o) => new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(o) }] } }] }));
  ok(/^https:\/\/gemini\.test\/models\/gemini-[\w.-]+:generateContent$/.test(url) && opt.headers["x-goog-api-key"] === "test", "Gemini-Aufruf mit Schlüssel im Kopf");
  if (/ordnest/.test(system)) return antwort({ art: "vorlesung", nr: 6, titel: "Morphologie I", datum: "16.11.2026", entspricht: null });
  if (/erstellst Lernmaterial/.test(system)) {
    ok(body.contents[0].parts[0].inline_data?.mime_type === "application/pdf", "Das PDF geht an das Modell");
    const auftrag = body.contents[0].parts.map((x) => x.text || "").join("\n");
    ok(/"fristen": \[/.test(auftrag) && /heute ist der \d\d\.\d\d\.\d{4}/.test(auftrag), "Auftrag fragt nach Fristen und nennt das heutige Datum (5.51)");
    return antwort({ ...roh(12, 10, 8), fristen: [{ was: "Übungsblatt 3 hochladen", datum: (new Date().getFullYear() + 1) + "-01-15", uhrzeit: "23:59", folie: "12" }] });
  }
  if (/prüfst Lernmaterial/.test(system)) {
    ok(/\[t01\] Frist: Übungsblatt 3 hochladen bis \d{4}-01-15, 23:59 Uhr \(Folie 12\)/.test(JSON.stringify(body.contents)) && /Ausnahme: Elemente „Frist“/.test(system), "Fristen gehen mit in die Prüfung, als erlaubte Organisation");
    return antwort({ probleme: [{ id: "k02", urteil: "falsch", grund: "steht so nicht da" }] });
  }
  if (/prüfst einen Überblick/.test(system)) return antwort({ probleme: /FALSCHER ABSCHNITT/.test(body.contents[0].parts[0].text) ? [{ id: "u2", urteil: "falsch", grund: "verdreht" }] : [] }); // Zweitprüfung (ab 5.37)
  if (/löst Aufgaben allein/.test(system)) { // Gegenprobe (ab 7.20): löst die Liste so, wie es die Einheit vorsieht, nur f02 ist „unklar“
    const t = body.contents[0].parts[0].text, loesungen = [];
    ok(!/richtig:|falsch:|\(wahr\)/.test(t), "Gegenprobe sieht keine Lösungen");
    for (const m of t.matchAll(/\[(f\d\d)\] Frage: .*\n((?:  [A-F]\) .*\n?)+)/g)) loesungen.push(m[1] === "f02" ? { id: m[1], unklar: true } : { id: m[1], richtig: [...m[2].matchAll(/([A-F])\) [AB]$/gm)].map((x) => x[1]) });
    for (const m of t.matchAll(/\[(a\d\d)\] Aussage: Aussage (\d+)/g)) loesungen.push({ id: m[1], wahr: +m[2] % 2 === 0 });
    return antwort({ loesungen });
  }
  // Feinschliff (ab 7.47)
  if (/Korrektur/.test(system)) return antwort({ korrekturen: [] });
  if (/an der Form errät/.test(system)) return antwort({ fragen: [], aussagen: [] });
  if (/vervollständigst eine Lernzusammenfassung/.test(system)) return antwort({ koennen: ["Das **Morphem** als kleinste Einheit (F3).", "Die **Komposition** von Wörtern (F6–7).", "Die **Derivation** mit Affixen (F6–7).", "Ohne Folienangabe fällt weg."],
    ergaenzungen: [{ abschnitt: "u1", punkte: ["**Allomorph**: Variante eines Morphems (F4).", "Folie gibt es nicht (F99)."] }] });
  if (/falsche Antwort gewählt/.test(system)) return antwort({ saetze: [{ id: "f01", antwort: "C", satz: "C bezeichnet laut Folie einen anderen Begriff der Wortbildung." }, { id: "f01", antwort: "A", satz: "Die richtige Lösung bekommt keinen Satz dazu, sie fällt weg." }] });
  return new Response("?", { status: 500 });
};
const MODULE = { fw1: { id: "fw1-spr", titel: "Einführung in die Sprachwissenschaft", format: { optionen: [4, 5, 6], einfach: false },
  vorlesungen: [1, 2, 3, 4, 5].map((nr) => ({ nr, titel: "Vorlesung " + nr, datei: nr === 5 ? "FW1 Sprachwissenschaft/Vorlesungen/05. Vorlesung – Graphematik.pdf" : "x" })) } };
let ausgabe = {};
const K = { env: { STUDIUM_URL: "https://webapp.test/exec", GEMINI_API_KEY: "test", GEMINI_BASIS: "https://gemini.test" }, wurzel: tmp, holen, warte: async () => {}, log: () => {},
  seitenAus: (datei) => SEITEN[fs.readFileSync(datei, "utf8").slice(4)] || [], ladeModule: () => JSON.parse(JSON.stringify(MODULE)), ausgabe: (o) => { ausgabe = o; } };
const erg = await V.lauf(K);
const z = JSON.parse(fs.readFileSync(path.join(tmp, "vorlesungen", "verarbeitet.json"), "utf8")).dateien;
ok(z.d1.ergebnis === "schon-da" && /Vorlesung 5/.test(z.d1.grund) && z.d4.ergebnis === "schon-da" && z.d3.ergebnis === "keine-vorlesung" && z.d6.ergebnis === "material", "Bekanntes, Aufgaben und Fächer ohne Lernpfad werden ohne Modell erledigt");
const titelG1 = JSON.parse(fs.readFileSync(path.join(tmp, "material", "g1-titel.json"), "utf8"));
ok(/^## F1\n/.test(fs.readFileSync(path.join(tmp, "material", "g1-v05.k.txt"), "utf8")) && titelG1.v5, "Arithmetik: Vorlesung 5 kommt ohne Modell ins KI-Material, mit Titel");
ok(z.d2.ergebnis === "einheit" && z.d2.nr === 6 && z.d5.ergebnis === "tutorium" && fs.existsSync(path.join(tmp, "material", "fw1tut-v04.k.txt")), "Neue Vorlesung wird Einheit 6, Tutorium 4 kommt ins KI-Material");
const e6 = JSON.parse(fs.readFileSync(path.join(tmp, "src", "inhalt", "fw1", "v06.json"), "utf8"));
ok(e6.meta.nr === 6 && e6.meta.folien === 12 && e6.meta.datei === "Eingang/FW1 Sprachwissenschaft/EV6_morpho1.pdf" && e6.karten.length === 11 && e6.meta.entfernt === 2 && e6.fragen.length === 9 && /flash-lite/.test(e6.meta.modelle.gegenprobe || ""), "Einheit gespeichert, beanstandete Karte und in der Gegenprobe unklare Frage entfernt");
ok(/^## F1\n/.test(fs.readFileSync(path.join(tmp, "material", "fw1-v06.k.txt"), "utf8")), "Folientext fürs KI-Material im Format ## F<n>");
ok(ausgabe.neu === "1" && /fw1 Vorlesung 6 \(Morphologie I\)/.test(ausgabe.nachricht) && aufrufe.filter((x) => x === "gemini").length === 12, "Genau zwölf Modellaufrufe (Einordnen, Bauen, Prüfen, Gegenprobe, Bestätigung der unklaren Frage, Zweitprüfung; Zusammenfassung und falsche Antworten mit je Korrekturlesen und Prüfung), Ausgabe für den Workflow");
ok(!e6.meta.offen && /^### Klausurrelevant: Das musst du können\n- Das \*\*Morphem/.test(e6.recap) && /\*\*Allomorph\*\*/.test(e6.recap) && !/F99|fällt weg/.test(e6.recap), "Feinschliff: „Das musst du können“ und Ergänzung, ohne gültige Folie fällt weg");
ok(Object.keys(e6.fragen[0].falsch || {}).join() === "C", "Feinschliff: Satz zur falschen Antwort, nicht zur richtigen");
ok(e6.meta.modelle && e6.meta.modelle.geprueft && /flash-lite/.test(e6.meta.modelle.zweit || ""), "Überblick zweimal geprüft, zweites Mal mit einem anderen Modell (" + JSON.stringify(e6.meta.modelle) + ")");
const vorher = aufrufe.length;
await V.lauf(K);
ok(ausgabe.neu === "0" && aufrufe.length === vorher + 1, "Zweiter Lauf: nur die Liste, nichts doppelt");
fs.writeFileSync(path.join(tmp, "vorlesungen", "letzter-lauf.json"), JSON.stringify({ neu: erg.neu }));
const verworfen = V.rot(tmp), z2 = JSON.parse(fs.readFileSync(path.join(tmp, "vorlesungen", "verarbeitet.json"), "utf8")).dateien;
ok(verworfen === 3 && !fs.existsSync(path.join(tmp, "material", "g1-v05.k.txt")) && fs.existsSync(path.join(tmp, "material", "g1-titel.json")) && !fs.existsSync(path.join(tmp, "src", "inhalt", "fw1", "v06.json")) && !fs.existsSync(path.join(tmp, "material", "fw1tut-v04.k.txt")) && z2.d2.ergebnis === "fehler" && z2.d2.versuche === 1, "Rote Prüfungen: neue Dateien verworfen, als Fehler gemerkt");

// daten.py übernimmt eine erzeugte Einheit (in einer Kopie, das Repository bleibt unberührt)
const kopie = fs.mkdtempSync(path.join(os.tmpdir(), "daten-"));
fs.cpSync(path.join(WURZEL, "src"), path.join(kopie, "src"), { recursive: true, filter: (q) => !q.includes("__pycache__") });
fs.writeFileSync(path.join(kopie, "src", "inhalt", "fw1", "v06.json"), JSON.stringify({ ...e6, meta: { ...e6.meta, erstellt: "2099-01-01" } }));
const py = spawnSync("python3", ["src/daten.py"], { cwd: kopie, encoding: "utf8" });
const m = JSON.parse(fs.readFileSync(path.join(kopie, "fragen", "fw1-spr.json"), "utf8")), v6 = m.vorlesungen.find((v) => v.nr === 6);
const idx = JSON.parse(fs.readFileSync(path.join(kopie, "fragen", "index.json"), "utf8")), fr6 = (idx.fristen || []).find((t) => t.vl === 6 && t.fach === "FW1 Sprachwissenschaft");
ok(e6.fristen && e6.fristen.length === 1 && fr6 && fr6.id === "fw1-v6-" + fr6.datum + "-f12" && fr6.uhrzeit === "23:59" && fr6.folie === "12" && !("fristen" in m),
  "Fristen von Folien: in der Einheit gespeichert, daten.py sammelt sie mit Fach in index.json, nicht in der Moduldatei (5.51)");
ok(py.status === 0 && v6 && v6.auto === true && /Folie/.test(v6.recap) && m.fragen.some((q) => q.id === "fw1-v6-f01") && m.stand === "2099-01-01", "daten.py übernimmt die Einheit (automatisch erstellt, F12 wird „Folie 12“, Stand aktualisiert)");
const nrn = m.vorlesungen.map((v) => v.nr);
ok(nrn.includes(6) && nrn.every((n, i) => i === 0 || nrn[i - 1] < n), "Vorlesungen nach Nummer sortiert (" + nrn.join() + ")");
fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(kopie, { recursive: true, force: true });
{ // Feinschliff: erratbare Lösungen, Mehrfachfragen, ausgefallene Schritte nachholen
  const F = await import("../werkzeug/vorlesung/veredeln.mjs");
  const f = { antworten: ["die lange und ganz genaue richtige Antwort mit allen Einzelheiten", "kurz", "knapp", "kaum"], richtig: [0] };
  ok(F.erratbar(f) && !F.erratbar({ antworten: ["Haus", "Baum", "Maus"], richtig: [0] }) && F.erratbar({ antworten: ["manchmal so", "immer anders", "nur dies"], richtig: [0] }), "Erratbare Lösungen: längste Antwort oder Signalwörter");
  ok(F.passendLang("Das Erkennen von Antinomien", ["Das Befolgen aller Vorgaben", "Das Auflösen der Widersprüche"]) && !F.passendLang("Das Erkennen von Antinomien", ["Das dauerhafte Auflösen struktureller Widersprüche mithilfe nachgewiesener Methoden", "kurz und knapp so"]), "Neue falsche Antworten sind etwa so lang wie die richtige");
  ok(F.kleinGeaendert("Das Ververzichten auf ordnende Maßnahmen im Unterricht.", "Das Verzichten auf ordnende Maßnahmen im Unterricht.") && !F.kleinGeaendert("Eins (F3).", "Eins (F4)."), "Korrekturlesen: nur kleine Änderungen, Folien bleiben");
  const seiten = Array.from({ length: 12 }, (_, i) => "Folie " + i + " " + "Stoff zur Lektüre und zum Lesen in der Grundschule. ".repeat(5));
  const E = { recap: "### Klausurrelevant: Das musst du können\n- x (F1)\n### A\ny (F2)", karten: [], aussagen: [], fragen: [{ id: "fd1-v11-f01", frage: "Frage?", antworten: f.antworten, richtig: [0], folie: 2 }] };
  const stelle = (kaputt) => async (url, opt) => {
    const b = JSON.parse(opt.body), system = b.systemInstruction.parts[0].text, text = b.contents[0].parts[0].text;
    const a = (o) => new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(o) }] } }] }));
    if (/Korrektur/.test(system)) return a({ korrekturen: [{ nr: 1, text: "ganz anderer Inhalt, den das Korrekturlesen nicht übernehmen darf" }] });
    if (/an der Form errät/.test(system)) return a({ fragen: [{ id: "f01", falsch: ["eine ebenso lange und genaue falsche Antwort mit Einzelheiten", "eine zweite falsche Antwort, die auch genau gebaut ist", "eine dritte falsche Antwort mit ähnlich vielen Wörtern"] }] });
    if (/MEHREREN/.test(system)) return kaputt ? new Response("x", { status: 500 }) : a({ fragen: [1, 2, 3].map((n) => ({ frage: "Mehrfach " + n + "?", richtig: ["eins", "zwei"], falsch: ["drei", "vier", "fünf"], erklaerung: "Eins und zwei stehen so auf der Folie genannt.", folie: "3" })) });
    if (/löst Aufgaben allein/.test(system)) return a({ loesungen: [...text.matchAll(/\[(f\d\d)\] Frage: .*\n((?:  [A-F]\) .*\n?)+)/g)].map((m) => ({ id: m[1], richtig: [...m[2].matchAll(/([A-F])\) (?:eins|zwei|die lange[^\n]*)$/gm)].map((x) => x[1]) })) });
    if (/falsche Antwort gewählt/.test(system)) return a({ saetze: [] });
    return new Response("?", { status: 500 });
  };
  const w = fs.mkdtempSync(path.join(os.tmpdir(), "schliff-"));
  fs.mkdirSync(path.join(w, "src", "inhalt", "fd1"), { recursive: true }); fs.mkdirSync(path.join(w, "material"));
  const offen = await F.veredeln({ ...K, wurzel: w, holen: stelle(true) }, E, seiten, { kz: "fd1", nr: 11, einfach: true }, ["fair", "mehrfach"]);
  ok(offen.join() === "mehrfach" && /ebenso lange/.test(E.fragen[0].antworten[1]) && E.fragen[0].antworten[0] === f.antworten[0], "Umformuliert und gegengeprüft, ausgefallener Schritt bleibt offen");
  fs.writeFileSync(path.join(w, "src", "inhalt", "fd1", "v11.json"), JSON.stringify({ meta: { nr: 11, titel: "Neu", offen }, ...E }));
  fs.writeFileSync(path.join(w, "material", "fd1-v11.k.txt"), V.kTxt(seiten));
  const n = await V.nachholen({ ...K, wurzel: w, holen: stelle(false) }, { fd1: { format: { einfach: true } } });
  const j = JSON.parse(fs.readFileSync(path.join(w, "src", "inhalt", "fd1", "v11.json"), "utf8"));
  ok(n.length === 1 && !j.meta.offen && j.fragen.filter((q) => /-mc0\d$/.test(q.id) && q.mehrfach && q.richtig.length === 2).length === 3, "Nachholen: Mehrfachfragen der Literaturdidaktik kommen später dazu");
  ok((await V.nachholen({ ...K, wurzel: w, holen: stelle(false) }, {})).length === 0, "Fertige Einheiten werden nicht mehr angefasst");
  fs.rmSync(w, { recursive: true, force: true });
}
{ // Prüfer nennt Kennungen in anderer Schreibweise: trotzdem anwenden
  const E = { recap: "### A\nx\n### B\ny", karten: [{ id: "fw1-v6-k01" }, { id: "fw1-v6-k02" }], fragen: [{ id: "fw1-v6-f01" }], aussagen: [{ id: "fw1-v6-a01" }, { id: "fw1-v6-a02" }], reihen: [] };
  const r = V.anwenden(E, [{ id: "fw1-v6-k01", urteil: "falsch" }, { id: "[A2]", urteil: "unbelegt" }, { id: "U2", urteil: "falsch" }, { id: "f1", urteil: "ok" }], { kz: "fw1", nr: 6 });
  ok(r.karten.length === 1 && r.karten[0].id === "fw1-v6-k01" && r.aussagen.length === 1 && r.fragen.length === 1 && r.recap === "### A\nx" && r.entfernt === 3, "Prüfergebnis mit Kennungen wie fw1-v6-k01, [A2], U2 wird angewendet");
}
{ // Tabellen im Überblick werden zur Matrix (lange Wörter ragten bei 360 px aus der Tabellenzelle)
  const md = "### Formen (F3)\n| Differenzierungsform | Beispiel |\n|---|---|\n| innere | Niveaus |\n\n:::matrix Alt (F2)\n | Laut | Schrift\nPhon | a | b\n:::";
  const r = V.recapSaeubern(md, 10);
  ok(r.includes(":::matrix\nDifferenzierungsform | Beispiel\ninnere | Niveaus\n:::") && !/\|\s*-{2,}/.test(r) && r.includes(" | Laut | Schrift"), "Markdown-Tabelle wird Matrix, vorhandene Matrix bleibt unverändert");
}
{ // Wiederholen: Fehlversuche nur zählen, wenn die Datei schuld ist; nach drei Versuchen alle 6 Stunden erneut
  const jetzt = Date.parse("2026-11-17T09:20Z");
  ok(V.darfVersuchen(null, jetzt) && !V.darfVersuchen({ ergebnis: "einheit" }, jetzt) && V.darfVersuchen({ ergebnis: "fehler", versuche: 2, zeit: "2026-11-17T09:00" }, jetzt), "Neu und Fehler unter drei Versuchen werden verarbeitet, Fertiges nicht");
  ok(!V.darfVersuchen({ ergebnis: "fehler", versuche: 3, zeit: "2026-11-17T05:00" }, jetzt) && V.darfVersuchen({ ergebnis: "fehler", versuche: 3, zeit: "2026-11-16T22:58" }, jetzt), "Nach drei Fehlversuchen erst nach 6 Stunden wieder");
  ok(!V.darfVersuchen({ ergebnis: "fehler", versuche: 5, zeit: "2026-11-16T22:58" }, jetzt) && V.darfVersuchen({ ergebnis: "fehler", versuche: 5, zeit: "2026-11-15T08:00" }, jetzt), "Jeder weitere Fehlversuch verdoppelt die Pause (5 Versuche: 24 Stunden)");
  ok(!V.zaehltAlsVersuch("Groq: HTTP 413 {\"error\":{\"message\":\"Request too large\"}}") && !V.zaehltAlsVersuch("Kein Gemini-Modell hat geantwortet (gemini-2.5-flash: nicht verfügbar)") && !V.zaehltAlsVersuch("HTTP 429 RESOURCE_EXHAUSTED") && V.zaehltAlsVersuch("Zu wenig geprüfte Aufgaben (Karten 3)"), "Ausgelastete Modelle zählen nicht als Fehlversuch der Datei");
}
// Mathe (ab 5.35): Vorlesungen werden mit Modul auch Einheiten, Übungen und Lösungen bleiben KI-Material
{
  const M = { g1: { vorlesungen: [] } };
  ok(V.einheitTrotzNurKi("g1", "03. Vorlesung – Stellenwertsysteme.pdf", M, { ergebnis: "material" }), "Mathe: Vorlesung aus dem KI-Material wird einmal neu zur Einheit");
  ok(V.einheitTrotzNurKi("g1", "04. Vorlesung.pdf", M, undefined), "Mathe: neue Vorlesung wird Einheit");
  ok(!V.einheitTrotzNurKi("g1", "03. Vorlesung.pdf", M, { ergebnis: "einheit" }), "Mathe: fertige Einheit nicht noch einmal");
  ok(!V.einheitTrotzNurKi("g1", "WiSe_26-27_G1_ÜB04_stud.pdf", M, undefined) && !V.einheitTrotzNurKi("g1", "Lösungsskizze 4.pdf", M, undefined), "Mathe: Übungen und Lösungen bleiben KI-Material");
  ok(!V.einheitTrotzNurKi("g1", "03. Vorlesung.pdf", {}, { ergebnis: "material" }), "Mathe: ohne Modul nur KI-Material");
}
// Zweitprüfung, Nachprüfung und Übungsstil (ab 5.37)
{
  const seiten = Array.from({ length: 15 }, (_, i) => "Text der Folie " + (i + 1));
  const f = V.folienFuer("### A\n- x (F3)\n### B\n- y (F10–12)", seiten);
  ok(/Folie 2 ===/.test(f) && /Folie 4 ===/.test(f) && /Folie 13 ===/.test(f) && !/Folie 6 ===/.test(f), "Zweitprüfung bekommt nur die Folien, auf die sich der Überblick beruft (mit Nachbarn)");
  const w = fs.mkdtempSync(path.join(os.tmpdir(), "nachpruefung-"));
  fs.mkdirSync(path.join(w, "src", "inhalt", "fd1"), { recursive: true }); fs.mkdirSync(path.join(w, "material"), { recursive: true });
  const alt = { meta: { nr: 5, titel: "Textverstehen", modelle: { erstellt: "x", geprueft: "y" } }, recap: "### Eins\n- stimmt (F2)\n### Zwei\n- FALSCHER ABSCHNITT (F3)\n### Drei\n- stimmt auch (F4)", karten: [{ id: "fd1-v5-k01", vorne: "a", hinten: "b", folie: "2", vl: 5 }], fragen: [], aussagen: [], reihen: [] };
  fs.writeFileSync(path.join(w, "src", "inhalt", "fd1", "v05.json"), JSON.stringify(alt));
  fs.writeFileSync(path.join(w, "material", "fd1-v05.k.txt"), V.kTxt(["Folie eins", "Folie zwei", "Folie drei", "Folie vier"]));
  ok((await V.nachpruefen({ ...K, wurzel: w }, 2, 0)).length === 0 && !JSON.parse(fs.readFileSync(path.join(w, "src", "inhalt", "fd1", "v05.json"), "utf8")).meta.nachgeprueft, "Nachprüfung hält die Zeitgrenze des Laufs ein");
  const nach = await V.nachpruefen({ ...K, wurzel: w }, 2), j = JSON.parse(fs.readFileSync(path.join(w, "src", "inhalt", "fd1", "v05.json"), "utf8"));
  ok(nach.length === 1 && nach[0].entfernt === 1 && !/FALSCHER/.test(j.recap) && /Eins/.test(j.recap) && /Drei/.test(j.recap) && j.karten[0].id === "fd1-v5-k01" && j.meta.modelle.zweit, "Nachprüfung: falscher Abschnitt raus, Aufgaben und Kennungen bleiben");
  ok((await V.nachpruefen({ ...K, wurzel: w }, 2)).length === 0, "Nachprüfung nur einmal je Einheit");
  fs.writeFileSync(path.join(w, "material", "g1ueb-v03.k.txt"), "## F1\nAufgabe 1: Stelle 47 in der Stellenwerttafel dar.");
  fs.writeFileSync(path.join(w, "material", "g1loe-v03.k.txt"), "## F1\nLösung: 4 Zehner, 7 Einer.");
  const vb = V.uebungsVorbild(w, "g1", 4);
  ok(/ÜBUNGSSTIL/.test(vb) && /Stellenwerttafel/.test(vb) && /4 Zehner/.test(vb) && V.uebungsVorbild(w, "fd1", 4) === "" && V.uebungsVorbild(w, "g1", 2) === "", "Übungsstil: Arithmetik bekommt das Übungsblatt (gleiche Nummer oder davor) als Vorbild, andere Fächer nicht");
}
// Ausweichwege (ab 5.37.2): leeres Gemini-Tageskontingent ohne Warten, dann Cloudflare; Zweitprüfung durch ein anderes Modell
{
  const urls = []; let gewartet = 0;
  const K2 = { env: { GEMINI_API_KEY: "t", GEMINI_BASIS: "https://gemini.test", CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "konto123", CLOUDFLARE_BASIS: "https://cf.test" }, warte: async () => { gewartet++; }, log: () => {},
    holen: async (url, opt = {}) => { urls.push(url.replace(/^https:\/\/([^/]+).*$/, "$1")); const b = JSON.parse(opt.body || "{}");
      if (url.includes("gemini.test")) return /prüfst einen Überblick/.test(b.systemInstruction.parts[0].text) ? new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"probleme": []}' }] } }] }))
        : new Response(JSON.stringify({ error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded, quotaId: GenerateRequestsPerDayPerProjectPerModel-FreeTier" } }), { status: 429 });
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"probleme": [], "ok": 1}' } }] })); } };
  let r = null, fehler = "";
  try { r = await V.frage(K2, { modelle: ["gemini-a", "gemini-b"], system: "Du erstellst Lernmaterial", text: "Folien" }); } catch (e) { fehler = e.message; }
  ok(r && r.modell === "cloudflare/gpt-oss-120b" && r.daten.ok === 1 && urls.join(",") === "gemini.test,gemini.test,cf.test" && gewartet === 0, "Gemini-Tageskontingent leer: kein Warten, gleich weiter zu Cloudflare (" + (fehler || urls.join(",")) + ")");
  urls.length = 0;
  const z = await V.zweitPruefung(K2, "### A\n- x (F1)", ["Folie eins"], "cloudflare/gpt-oss-120b");
  ok(/flash-lite/.test(z.modell) && urls[0] === "gemini.test", "Hat GPT-OSS den Überblick geschrieben, prüft ihn Gemini (" + z.modell + ")");
  urls.length = 0;
  const z2 = await V.zweitPruefung(K2, "### A\n- x (F1)", ["Folie eins"], "gemini-3.5-flash");
  ok(z2.modell === "cloudflare/gpt-oss-120b" && urls[0] === "cf.test", "Hat Gemini ihn geschrieben, prüft GPT-OSS über Cloudflare");
}
// ab 5.54: neue Fassung einer schon verarbeiteten Datei erkennen
const altEintrag = { ergebnis: "einheit", nr: 7, zeit: "2026-11-27T23:32" };
ok(V.neuerAlsVerarbeitet({ geaendert: Date.parse("2026-11-28T10:00Z") }, altEintrag) && !V.neuerAlsVerarbeitet({ geaendert: Date.parse("2026-11-27T23:40Z") }, altEintrag)
  && !V.neuerAlsVerarbeitet({ geaendert: Date.parse("2026-11-28T10:00Z") }, { ergebnis: "fehler", nr: 7, zeit: "2026-11-27T23:32" }) && !V.neuerAlsVerarbeitet({ geaendert: Date.parse("2026-11-28T10:00Z") }, { ergebnis: "keine-vorlesung", zeit: "2026-11-27T23:32" }),
  "Neue Fassung: nur bei später geändertem Inhalt einer verarbeiteten Vorlesung");
// ab 5.61: Kopien im neuen Studium-Ordner übernehmen den Stand der alten Datei (gleicher Ort und Name), Fehler nicht
{
  const bekannt = { alt1: { name: "07. Vorlesung – X.pdf", ort: "FD1 Literaturdidaktik/Vorlesungen", ergebnis: "einheit", nr: 7, dateien: ["src/inhalt/fd1/v07.json"], zeit: "2026-11-20T10:00" },
    alt2: { name: "Kaputt.pdf", ort: "FD1 Literaturdidaktik/Vorlesungen", ergebnis: "fehler", versuche: 3 } };
  const neuD = [{ id: "neu1", name: "07. Vorlesung – X.pdf", ort: "FD1 Literaturdidaktik/Vorlesungen" }, { id: "neu2", name: "Kaputt.pdf", ort: "FD1 Literaturdidaktik/Vorlesungen" },
    { id: "neu3", name: "08. Vorlesung – Y.pdf", ort: "FD1 Literaturdidaktik/Vorlesungen" }, { id: "alt1", name: "07. Vorlesung – X.pdf", ort: "FD1 Literaturdidaktik/Vorlesungen" }];
  const zahl = V.uebernehmen(bekannt, neuD, new Date("2026-12-03T12:00Z"));
  ok(zahl === 1 && bekannt.neu1.ergebnis === "einheit" && bekannt.neu1.nr === 7 && bekannt.neu1.dateien[0] === "src/inhalt/fd1/v07.json" && bekannt.neu1.uebernommen === "alt1"
    && bekannt.neu1.zeit === "2026-12-03T12:00" && !bekannt.neu2 && !bekannt.neu3 && !V.neuerAlsVerarbeitet({ geaendert: Date.parse("2026-11-27T23:46Z") }, bekannt.neu1),
    "Umzug: Kopie übernimmt den Stand, Fehler und neue Dateien nicht, keine unnötige Auffrischung");
}
ok(V.istVorjahr("06. Vorlesung – Inklusion (Fassung Prof. Frey).pdf", "x", "y")
  && V.istVorjahr("Inklusion (2).pdf", "Sitzung am 20.11.2025", "Sitzung am 18.11.2026")
  && !V.istVorjahr("Inklusion (2).pdf", "Quelle (Zugriff 21.11.2024), 12. Oktober 2026", "12. Oktober 2026")
  && !V.istVorjahr("Neu.pdf", "Busemeyer 2015, ohne Datum", "18.11.2026"), "Vorjahresfolien und „(Fassung …)“ ersetzen das KI-Material nicht");
// ab 7.20: Erklärungen, die nur eine Folie nennen, werden nachgeschrieben oder die Aufgabe fällt weg
ok(["Folie 27.", "Folien 21–24.", "F11.", "Frageprobe, F33.", "Genau eine (F40).", "Folie 29 (Mehan, 1979; Pauli, 2006)."].every(V.schwacheErklaerung)
  && !V.schwacheErklaerung("Der Kopf vererbt seine Eigenschaften an die Phrase (F45).") && !V.schwacheErklaerung("10 · 16² = 2560 (F3)"), "Schwache Erklärungen erkannt");
{
  const E = V.baueEinheit(roh(10, 8, 8), { kz: "fw1", nr: 6, folien: 12 }).einheit;
  E.fragen[0] = { ...E.fragen[0], erklaerung: "Folie 5." }; E.aussagen[0] = { ...E.aussagen[0], erklaerung: "F7." };
  const K3 = { env: { GEMINI_API_KEY: "t", GEMINI_BASIS: "https://gemini.test" }, warte: async () => {}, log: () => {},
    holen: async () => new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ erklaerungen: [{ id: "f01", erklaerung: "A passt, weil es die Folie so festlegt, C nicht." }] }) }] } }] })) };
  const r = await V.erklaerungenNachholen(K3, E, ["x"]);
  ok(r.neu === 1 && r.entfernt === 1 && /^A passt/.test(r.einheit.fragen[0].erklaerung) && r.einheit.aussagen.length === E.aussagen.length - 1, "Erklärung nachgeholt, die weiter schwache Aussage fällt weg");
  // Gegenprobe, die fast allem widerspricht, ändert nichts
  const K4 = { ...K3, holen: async () => new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ loesungen: E.fragen.map((f, i) => ({ id: "f0" + (i + 1), unklar: true })) }) }] } }] })) };
  const b = await V.blindPruefung(K4, E, Array(12).fill("Text ".repeat(60)));
  ok(b.abweichend === 8 && b.probleme.length === 0, "Unbrauchbare Gegenprobe wird verworfen");
  // Widerspruch nur beim ersten Modell: Aufgabe bleibt
  let k = 0;
  const K5 = { ...K3, holen: async () => new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ loesungen: [k++ ? { id: "a01", wahr: E.aussagen[0].wahr } : { id: "a01", wahr: !E.aussagen[0].wahr }, { id: "a02", wahr: E.aussagen[1].wahr }, { id: "a03", wahr: E.aussagen[2].wahr }] }) }] } }] })) };
  const c = await V.blindPruefung(K5, E, Array(12).fill("Text ".repeat(60)));
  ok(k === 2 && c.probleme.length === 0, "Nicht bestätigter Widerspruch entfernt nichts");
}
console.log(fehler ? `Lernpfad: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `Lernpfad: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
