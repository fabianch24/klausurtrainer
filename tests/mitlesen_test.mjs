// Mitlesen „Folie für Folie“ (ab 5.56): Säubern, Belege, Auffüllen, offene Vorlesungen. Aufruf: node tests/mitlesen_test.mjs
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { ART, folienAus, mitText, belegt, saeubern, auffuellen, offen, hashVon, mitlesenBauen } from "../werkzeug/vorlesung/mitlesen.mjs";
let fehler = 0; const ok = (b, t) => { console.log((b ? "ok    " : "FEHLER") + " " + t); if (!b) fehler++; };
const lang = (t) => t + " " + "Ergänzende Erläuterung zum Thema mit weiteren Wörtern auf der Folie, damit sie als Folie mit Text zählt und vorkommen muss.";
const roh = `## F1\nTitel\n\n## F2\n${lang("Klassenführung nach Kounin: Allgegenwärtigkeit und Überlappung")}\n\n## F3\n${lang("Monitoring und Reibungslosigkeit im Unterricht")}\n\n## F4\n${lang("Studie von Seidel 2003 zur Unterrichtsqualität")}\n`;
const f = folienAus(roh);
ok(Object.keys(f).length === 4 && mitText(f).join() === "2,3,4", "Folien gelesen, Titelfolie muss nicht vorkommen");
ok(belegt("**Allgegenwärtigkeit** und Überlappung nach Kounin", f[2]) === 1 && belegt("Erfundene Behauptung über Quantenphysik", f[2]) < 0.5, "Beleg: Wörter der Folie zählen, Erfundenes nicht");
const s = saeubern({ teile: [{ von: 2, bis: 2, titel: "**Kounin**", punkte: ["**Allgegenwärtigkeit** und Überlappung", "Quantenphysik erklärt Lernen"] }, { von: 2, bis: 3, titel: "doppelt", punkte: [] }, { von: 9, titel: "falsch" }] }, f, 1, 4);
ok(s.teile.length === 1 && s.teile[0].titel === "Kounin" && s.teile[0].punkte.length === 1 && s.fehlt.join() === "3,4", "Säubern: Überschneidung und fremde Folien weg, Erfundenes weg, fehlende Folien gemeldet");
const a = auffuellen(s.teile, s.fehlt, f);
ok(a.map((t) => t.von).join() === "2,3,4" && /Monitoring/.test(a[1].titel) && !a[1].punkte.length, "Auffüllen: Titel aus der Folie selbst, keine Stichpunkte");
// mitlesenBauen mit nachgebautem Modell: erster Versuch lässt Folie 4 aus, der zweite liefert sie
const antworten = [{ teile: [{ von: 1, bis: 1, titel: "Titel", punkte: [] }, { von: 2, bis: 3, titel: "Klassenführung", punkte: ["Kounin: **Allgegenwärtigkeit**", "**Monitoring** und Reibungslosigkeit"] }] }, { teile: [{ von: 4, bis: 4, titel: "Seidel 2003", punkte: ["Studie zur Unterrichtsqualität"] }] }];
const K = { env: { GEMINI_API_KEY: "x", GEMINI_BASIS: "http://test" }, log: () => {}, warte: async () => {}, holen: async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(antworten.shift()) }] } }] }) }) };
const b = await mitlesenBauen(K, f);
ok(b.teile.map((t) => t.von + "-" + t.bis).join() === "1-1,2-3,4-4" && b.teile[2].punkte.length === 1, "Bauen: zweiter Versuch ergänzt die fehlende Folie");
const w = fs.mkdtempSync(path.join(os.tmpdir(), "ml-")); fs.mkdirSync(path.join(w, "material")); fs.writeFileSync(path.join(w, "material", "sb1-v02.k.txt"), roh); fs.writeFileSync(path.join(w, "material", "sb1.k.txt"), "x");
ok(offen(w).length === 1, "Offen: Vorlesung ohne Mitlese-Liste");
fs.mkdirSync(path.join(w, "src/inhalt/sb1/mitlesen"), { recursive: true }); fs.writeFileSync(path.join(w, "src/inhalt/sb1/mitlesen/v02.json"), JSON.stringify({ quelle: hashVon(roh), art: 2, teile: [] }));
ok(offen(w).length === 0, "Offen: fertige Liste mit gleichem Folientext wird nicht neu gebaut");
fs.writeFileSync(path.join(w, "material", "sb1-v02.k.txt"), roh + "\n## F5\nneu\n"); ok(offen(w).length === 1, "Offen: geänderter Folientext baut neu");
{ const x = "Pestalozzi meint, die Natur des Menschen neige eher zur Destruktion, deshalb könne Erziehung kein gutmütiges Gewährenlassen sein, sondern müsse lenken.";
  const g = { 1: "Herbart begründet eine wissenschaftliche Didaktik. Die Erhebung zur selbstbewussten Persönlichkeit soll im Gemüt des Zöglings durch eigene Tätigkeit geschehen.", 2: x, 3: x + " Ergänzung" };
  const z = saeubern({ teile: [{ von: 1, bis: 3, titel: "Traditionen", punkte: [] }] }, g, 1, 3);
  ok(z.teile[0].bis === 1 && z.fehlt.join() === "2,3" && saeubern({ teile: [{ von: 2, bis: 3, titel: "Pestalozzi", punkte: [] }] }, g, 1, 3).teile[0].bis === 3, "Zusammenfassen nur bei fast gleichem Folientext (schrittweise aufgebaut)"); }
if (fehler) { console.log(fehler + " Fehler"); process.exit(1); } console.log("Mitlesen: alles ok");
