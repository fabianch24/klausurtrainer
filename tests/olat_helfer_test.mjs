// Test des OLAT-Helfers (werkzeug/olat-helfer/kern.js) mit nachgestelltem OLAT. Kein Netz.
import { readFileSync } from "node:fs";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
// Datumsangaben relativ zu heute, damit der Test nicht mit der Zeit veraltet (ab 5.25)
const tt = (n) => { const d = new Date(Date.now() - n * 864e5); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); };
const SEITEN = {
  "/olat/home": '<a href="/olat/logout">Abmelden</a> <a href="https://olat-ce.server.uni-frankfurt.de/olat/auth/RepositoryEntry/28928081926">Kurs</a>',
  "/olat/auth/RepositoryEntry/28928081926": String.raw`var t=[{"id":"id1","text":"<span class=\"jstree-title\">Einf&uuml;hrung Sprachwissenschaft<\/span>","parent":"#","icon":"x","li_attr":{"class":"node-st"},"a_attr":{"href":"y"}},{"id":"id555","text":"<span class=\"jstree-title\">Sitzung 5: Graphematik<\/span>","parent":"id1","icon":"fonticon icon-bc","li_attr":{"class":"node-bc"},"a_attr":{"href":"y","class":"node-bc"}},{"id":"id777","text":"<span class=\"jstree-title\">Forum<\/span>","parent":"id1","icon":"fonticon icon-fo","li_attr":{"class":"node-fo"},"a_attr":{"href":"y"}}]`,
  "/olat/auth/RepositoryEntry/28928081926/CourseNode/555": '<table><tr><th>Name</th></tr><tr><td>PDF-Dokument</td><td><a href="/olat/auth/RepositoryEntry/28928081926/CourseNode/555/EV5_graphematik.pdf">EV5_graphematik.pdf</a></td><td>am ' + tt(1) + ' um 09:26 Uhr</td></tr><tr><td>PDF</td><td><a href="/olat/auth/RepositoryEntry/28928081926/CourseNode/555/4.+Tut_Graphematik.pdf">x</a></td><td>am ' + tt(40) + ' um 10:00 Uhr</td></tr></table>',
};
const aufrufe = [];
globalThis.fetch = async (url, opt) => {
  const pfad = new URL(url).pathname; aufrufe.push({ pfad, opt });
  return new Response(SEITEN[pfad] || "<html>Login</html>", { status: SEITEN[pfad] ? 200 : 404 });
};
const g = {}; (new Function("self", readFileSync(new URL("../werkzeug/olat-helfer/kern.js", import.meta.url), "utf8")))(g);
const K = g.OlatKern;
const o = await K.ordnerKnoten("28928081926");
ok(o.titel === "Einführung Sprachwissenschaft" && o.knoten.length === 1 && o.knoten[0].id === "555" && o.knoten[0].name === "Sitzung 5: Graphematik", "Kursmenü (jstree-JSON): Titel mit Umlaut, nur Ordner-Knoten");
const d = await K.dateien("28928081926", "555");
ok(d.length === 2 && d[0].name === "EV5_graphematik.pdf" && d[1].name === "4. Tut_Graphematik.pdf" && d[0].href.startsWith("https://olat-ce.server.uni-frankfurt.de/olat/auth/RepositoryEntry/"), "Dateien mit fester Adresse, + wird Leerzeichen");
const geladen = [], stand = { bekannt: {}, start: null };
const b = await K.abgleich(stand, async (x, ziel) => geladen.push(ziel));
ok(b.gesehen === 2 && geladen.length === 1 && geladen[0] === "FW1 Sprachwissenschaft/EV5_graphematik.pdf" && stand.start, "Erster Lauf: nur Neues (10 Tage), Fach aus der festen Kursliste");
const b2 = await K.abgleich(stand, async (x, ziel) => geladen.push(ziel));
ok(b2.neu.length === 0 && geladen.length === 1, "Zweiter Lauf: nichts doppelt");
ok(aufrufe.every((a) => a.opt && a.opt.credentials === "include") && aufrufe.every((a) => !a.opt.method || a.opt.method === "GET"), "Nur lesende Abrufe mit der Browser-Anmeldung");
globalThis.fetch = async () => new Response("<html>Bitte anmelden</html>");
ok((await K.abgleich({ bekannt: {}, start: null }, async () => {})).abgemeldet === true, "Abgemeldet wird erkannt");
console.log(fehler ? `OLAT-Helfer: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `OLAT-Helfer: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
