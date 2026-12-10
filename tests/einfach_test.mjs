// Einfach erklärt (ab 5.71): Säubern, Zahlenprüfung, Zweitprüfungstext, offene Liste
import assert from "node:assert/strict";
import { saeubern, pruefText, ohneBeanstandete, hashVon, ART } from "../werkzeug/vorlesung/einfach.mjs";
import { abschnitte } from "../werkzeug/vorlesung/neu.mjs";
const recap = "### Lernen\n- **Lernen** ist eine dauerhafte Veränderung (F3–4), nach Hattie 2009 mit 800 Metaanalysen.\n### Gedächtnis\n- Das **Arbeitsgedächtnis** hält Inhalte kurz fest (F7).";
const teile = abschnitte(recap), quelle = recap;
const gut = "Lernen heißt, dass sich im Kopf dauerhaft etwas verändert, weil man etwas erlebt oder übt. Ohne diese Veränderung hat man nur kurz etwas gesehen und danach wieder vergessen.";
const roh = { abschnitte: [
  { id: "u1", kurz: gut, beispiel: "Ein Kind übt jeden Tag zehn Minuten Lesen und kann nach drei Wochen flüssiger vorlesen.", begriffe: [{ begriff: "**Lernen**", einfach: "Eine dauerhafte Veränderung durch Erfahrung oder Übung." }, { begriff: "X", einfach: "zu kurz" }] },
  { id: "u2", kurz: gut + " Hattie fand 1500 Studien.", begriffe: [] },
  { id: "u9", kurz: gut }, { id: "u1", kurz: gut }] };
const aus = saeubern(roh, teile, quelle);
assert.equal(aus.length, 1, "u2 hat fremde Zahl (1500), u9 gibt es nicht, u1 nur einmal");
assert.equal(aus[0].begriffe.length, 1, "zu kurzer Begriff fällt weg");
assert.equal(aus[0].begriffe[0].begriff, "Lernen", "Sternchen weg");
assert.ok(aus[0].beispiel.includes("zehn"), "Beispiel bleibt");
assert.deepEqual(saeubern({}, teile, quelle), []);
const pt = pruefText(aus, teile);
assert.match(pt, /^### Lernen\n.*\(F3–4\)$/s);
assert.equal(abschnitte(pt).length, 1);
assert.equal(ohneBeanstandete([1, 2, 3], [{ id: "u2", urteil: "falsch" }, { id: "u9", urteil: "unbelegt" }, { id: "u1", urteil: "gut" }]).aus.length, 2);
assert.equal(hashVon("a"), hashVon("a")); assert.ok(ART >= 1);
console.log("Einfach erklärt: alle Prüfungen bestanden");
