// Semesterüberblick (ab 5.72): Säubern, Zahlenprüfung, Prüftext, Beanstandetes entfernen
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { saeubern, pruefText, ohneBeanstandete, hashVon, ueberblicke, offen, zusammenfuehren } from "../werkzeug/vorlesung/semester.mjs";
const quelle = "## Vorlesung 2: Lernen\n- Lernen ist dauerhaft, Hattie fand 800 Metaanalysen.";
const lang = (s) => s + " Das ist ein einfacher Satz zur Erklärung für Einsteiger, der lang genug ist, damit er als brauchbar gilt.";
const roh = {
  worum: lang("Im Fach geht es um Lernen."), faden: lang("Erst Lernen, dann Gedächtnis."),
  themen: [
    { titel: "Lernen", erklaerung: lang("Lernen ist eine dauerhafte Veränderung."), beispiel: "Ein Kind übt zehn Tage lang Lesen und wird sicherer.", begriffe: [{ begriff: "**Lernen**", einfach: "Eine dauerhafte Veränderung durch Erfahrung." }, { begriff: "X", einfach: "zu kurz" }], vorlesungen: [2, 9, "2"] },
    { titel: "Falsch", erklaerung: lang("Hattie fand 1500 Studien."), begriffe: [] }],
  merken: [{ text: "Lernen ist dauerhaft und entsteht durch Erfahrung.", v: 2 }, { text: "Zu kurz", v: 2 }, { text: "Hattie fand 800 Metaanalysen zum Lernen.", v: 7 }] };
const s = saeubern(roh, [2, 3], quelle);
assert.equal(s.themen.length, 1, "Block mit fremder Zahl fällt weg");
assert.deepEqual(s.themen[0].vorlesungen, [2], "nur vorhandene Vorlesungen, ohne Doppelte");
assert.equal(s.themen[0].begriffe.length, 1);
assert.equal(s.themen[0].begriffe[0].begriff, "Lernen");
assert.equal(s.merken.length, 2, "zu kurze Aussage fällt weg");
assert.equal(s.merken[1].v, undefined, "Vorlesung 7 gibt es nicht");
assert.ok(s.worum && s.faden);
assert.deepEqual(saeubern(null, [1], quelle).themen, []);
const pt = pruefText(s);
assert.match(pt, /^\[w\] /); assert.match(pt, /\[t1\] Lernen:/); assert.match(pt, /\[m2\]/);
const o = ohneBeanstandete(s, [{ id: "t1", urteil: "falsch" }, { id: "[m2]", urteil: "unbelegt" }, { id: "f", urteil: "falsch" }, { id: "w", urteil: "ok" }]);
assert.equal(o.themen.length, 0); assert.equal(o.merken.length, 1); assert.equal(o.faden, ""); assert.ok(o.worum); assert.equal(o.entfernt, 3);
assert.equal(hashVon("a"), hashVon("a"));
assert.match(ueberblicke([{ nr: 4, titel: "T", recap: ":::kette Titel (F3)\nA :: b\n:::\ntext" }]), /^## Vorlesung 4: T\n\*\*Titel \(F3\)\*\*/);
// Von Hand geprüfte Fassung (Feld „geprueft“) bleibt, nur neue Vorlesungen kommen dazu
const alt = { geprueft: [1, 2], worum: "alt", faden: "alt", themen: [{ titel: "A", vorlesungen: [1, 2] }], merken: [{ text: "gelesen", v: 1 }] };
const neu = { worum: "neu", faden: "neu", themen: [{ titel: "A neu", vorlesungen: [1] }, { titel: "B", vorlesungen: [3] }], merken: [{ text: "anders", v: 2 }, { text: "dazu", v: 3 }] };
const z = zusammenfuehren(alt, neu);
assert.deepEqual([z.worum, z.themen.map((x) => x.titel), z.merken.map((x) => x.text), z.geprueft], ["alt", ["A", "B"], ["gelesen", "dazu"], [1, 2]]);
assert.deepEqual(zusammenfuehren(z, neu).merken.map((x) => x.text), ["gelesen", "dazu"], "nichts doppelt beim nächsten Mal");
assert.equal(zusammenfuehren(null, neu), neu);
const w = fs.mkdtempSync(path.join(os.tmpdir(), "sem-"));
fs.mkdirSync(path.join(w, "fragen")); fs.mkdirSync(path.join(w, "src", "inhalt", "fd1"), { recursive: true });
const vl = (nr) => ({ nr, recap: "x".repeat(400) });
const schreib = (nrs) => fs.writeFileSync(path.join(w, "fragen", "fd1-lit.json"), JSON.stringify({ titel: "T", vorlesungen: nrs.map(vl) }));
fs.writeFileSync(path.join(w, "src", "inhalt", "fd1", "semester.json"), JSON.stringify({ quelle: "veraltet", art: 2, geprueft: [1, 2] }));
schreib([1, 2]); assert.equal(offen(w).length, 0, "geprüft: geänderter Überblick schreibt nicht neu");
schreib([1, 2, 3]); assert.equal(offen(w).length, 1, "neue Vorlesung: ergänzen");

console.log("Semesterüberblick: alle Prüfungen bestanden");
