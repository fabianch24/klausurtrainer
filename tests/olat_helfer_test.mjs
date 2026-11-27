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
const P555 = "/olat/auth/RepositoryEntry/28928081926/CourseNode/555"; SEITEN[P555] = SEITEN[P555].replace(/\d\d\.\d\d\.\d{4}\s*um\s*\d\d:\d\d/, tt(0) + " um 23:58");
const b3 = await K.abgleich(stand, async (x, ziel) => geladen.push(ziel));
ok(b3.neu.length === 1 && geladen[geladen.length - 1] === "FW1 Sprachwissenschaft/EV5_graphematik (neue Fassung).pdf", "Neue Fassung (anderes Datum) kommt als „(neue Fassung)“ (ab 1.2)");
ok(aufrufe.every((a) => a.opt && a.opt.credentials === "include") && aufrufe.every((a) => !a.opt.method || a.opt.method === "GET"), "Nur lesende Abrufe mit der Browser-Anmeldung");
globalThis.fetch = async () => new Response("<html>Bitte anmelden</html>");
ok((await K.abgleich({ bekannt: {}, start: null }, async () => {})).abgemeldet === true, "Abgemeldet wird erkannt");
// iPhone (ab 5.31): derselbe Kern als Benutzerskript in Safari, neue Dateien gehen mit Code an das Google-Skript
const { userskript } = await import("../werkzeug/olat-helfer/iphone.mjs");
const quelle = userskript();
ok(/^\/\/ ==UserScript==[\s\S]*?@match +https:\/\/olat-ce\.server\.uni-frankfurt\.de\/\*[\s\S]*?\/\/ ==\/UserScript==\n\/\/ Studium-Helfer \(OLAT\) · findet/.test(quelle), "iPhone: Kopf mit @match, danach der Kern der Chrome-Erweiterung");
globalThis.fetch = async (url, opt) => { const pfad = new URL(url).pathname; aufrufe.push({ pfad, opt }); if (/\.pdf$/.test(pfad)) return new Response("PDFDATA"); return new Response(SEITEN[pfad] || "<html>Login</html>", { status: SEITEN[pfad] ? 200 : 404 }); };
const werte = {};
async function iphone({ suche = "", eingabe = "", antwort = { ok: true, id: "d1" } } = {}) {
  const gesendet = [], meldungen = [];
  const GM = { getValue: async (k, s) => (k in werte ? werte[k] : s), setValue: async (k, v) => { werte[k] = v; },
    xmlHttpRequest: (o) => { gesendet.push(JSON.parse(o.data)); setTimeout(() => o.onload({ status: 200, responseText: JSON.stringify(antwort) }), 0); } };
  const el = { style: {}, setAttribute() {}, remove() {}, set textContent(x) { meldungen.push(x); } };
  const document = { body: { appendChild() {} }, createElement: () => el };
  class FileReader { readAsDataURL(b) { b.arrayBuffer().then((a) => { this.result = "data:application/pdf;base64," + Buffer.from(a).toString("base64"); this.onload(); }); } }
  new Function("GM", "document", "location", "prompt", "FileReader", "self", quelle)(GM, document, { search: suche, hash: "" }, () => eingabe, FileReader, globalThis);
  for (let i = 0; i < 100 && !meldungen.some((m) => /bereit|in Drive ›|nichts Neues|passt nicht|kein gültiger|Fehler \(/.test(m)); i++) await new Promise((r) => setTimeout(r, 20));
  return { gesendet, letzte: meldungen[meldungen.length - 1] || "" };
}
let ri = await iphone({ eingabe: "falsch" });
ok(/kein gültiger Code/.test(ri.letzte) && !werte.code && !werte.stand, "iPhone: ungültiger Code wird nicht gespeichert");
const CODE = "ab".repeat(32);
ri = await iphone({ eingabe: CODE });
const st1 = JSON.parse(werte.stand || "{}");
ok(/bereit/.test(ri.letzte) && werte.code === CODE && !ri.gesendet.length && st1.start && Object.keys(st1.bekannt).length === 2, "iPhone: erster Lauf merkt sich nur, was schon da ist");
const zahl = aufrufe.length; ri = await iphone();
ok(aufrufe.length === zahl && ri.letzte === "", "iPhone: innerhalb von 3 Stunden kein neuer Lauf");
const ohneEV5 = () => { const s = JSON.parse(werte.stand); delete s.bekannt[Object.keys(s.bekannt).find((k) => k.includes("EV5"))]; werte.stand = JSON.stringify(s); };
ohneEV5(); ri = await iphone({ suche: "?helfer" });
const gi = ri.gesendet[0] || {};
ok(ri.gesendet.length === 1 && gi.was === "olat-datei" && gi.code === CODE && gi.fach === "FW1 Sprachwissenschaft" && gi.name === "EV5_graphematik.pdf" && Buffer.from(gi.daten || "", "base64").toString() === "PDFDATA" && /1 neue Datei/.test(ri.letzte),
  "iPhone: neue Datei geht mit Code und Fach an das Google-Skript");
ohneEV5(); ri = await iphone({ suche: "?helfer", antwort: { ok: false, fehler: "anmeldung" } });
ok(werte.code === "" && /passt nicht/.test(ri.letzte) && Object.keys(JSON.parse(werte.stand).bekannt).length === 1, "iPhone: abgelehnter Code wird vergessen, die Datei kommt beim nächsten Mal");

// Moodle-Zugang (ab 5.39, werkzeug/olat-helfer/moodle.js): Token nur weiterreichen, nie anzeigen oder speichern
const hoerer = [], anBruecke = [], moodleSeiten = [];
let lage = "abgelaufen";
const T_NEU = "d".repeat(32), appOrt = "moodlemobile://token=" + Buffer.from("x:::" + T_NEU).toString("base64");
const fetchM = async (url, opt = {}) => {
  if (url.startsWith("https://script.google.com/macros/s/")) {
    const d = JSON.parse(opt.body); anBruecke.push(d);
    const a = d.was === "moodle-stand" ? { ok: true, gueltig: lage === "gueltig" ? true : lage === "moodle-weg" ? null : false } : { ok: d.wert === appOrt };
    return new Response(JSON.stringify(a));
  }
  moodleSeiten.push(url.replace(/passport=[0-9a-f]+/, "passport=…"));
  if (url === "https://moodle.studiumdigitale.uni-frankfurt.de/moodle/my/") return lage === "abgemeldet" ? { type: "opaqueredirect", status: 0 } : new Response("Dashboard");
  if (url.startsWith("https://moodle.studiumdigitale.uni-frankfurt.de/moodle/admin/tool/mobile/launch.php?")) {
    setTimeout(() => hoerer[0].f({ url, statusCode: 302, responseHeaders: [{ name: "Location", value: appOrt }] }), 5);
    throw new TypeError("Failed to fetch");
  }
  throw new Error("unerwartete Adresse " + url);
};
const gm = {}; (new Function("self", "chrome", "fetch", readFileSync(new URL("../werkzeug/olat-helfer/moodle.js", import.meta.url), "utf8")))(gm, { webRequest: { onHeadersReceived: { addListener: (f, filter, extra) => hoerer.push({ f, filter, extra }) } } }, fetchM);
const MH = gm.MoodleHelfer;
ok(hoerer.length === 1 && hoerer[0].extra.join() === "responseHeaders,extraHeaders" && hoerer[0].filter.urls.join() === "https://moodle.studiumdigitale.uni-frankfurt.de/moodle/admin/tool/mobile/launch.php*", "Moodle: Antwortkopf nur von launch.php, mit extraHeaders (sonst meldet Chrome ihn nie)");
let mh = await MH.pruefen();
ok(mh.zustand === "neu" && anBruecke.map((d) => d.was).join() === "moodle-stand,moodle-zugang" && anBruecke[1].wert === appOrt, "Moodle abgelaufen, in Chrome angemeldet: neuer Zugang geht direkt an das Google-Skript");
ok(moodleSeiten.join() === "https://moodle.studiumdigitale.uni-frankfurt.de/moodle/my/,https://moodle.studiumdigitale.uni-frankfurt.de/moodle/admin/tool/mobile/launch.php?service=moodle_mobile_app&passport=…&urlscheme=moodlemobile", "Moodle: erst die Anmeldung prüfen, dann die App-Anmeldung wie die Moodle-App");
ok(!JSON.stringify(mh).includes(T_NEU) && !/token/i.test(mh.text), "Moodle: Token steht in keiner Meldung");
lage = "gueltig"; anBruecke.length = moodleSeiten.length = 0;
mh = await MH.pruefen();
ok(mh.zustand === "ok" && anBruecke.length === 1 && moodleSeiten.length === 0, "Moodle-Zugang gültig: Moodle wird gar nicht gefragt");
lage = "abgemeldet"; anBruecke.length = moodleSeiten.length = 0;
mh = await MH.pruefen();
ok(mh.zustand === "anmelden" && anBruecke.length === 1 && moodleSeiten.length === 1 && /anmelden/.test(mh.text), "Nicht bei Moodle angemeldet: Bitte um Anmeldung, keine App-Anmeldung (Moodle merkte sich sonst launch.php als Ziel)");
lage = "moodle-weg"; anBruecke.length = moodleSeiten.length = 0;
mh = await MH.pruefen();
ok(mh.zustand === "offen" && moodleSeiten.length === 0, "Moodle nicht erreichbar: später noch einmal, nichts geholt");

console.log(fehler ? `OLAT-Helfer: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `OLAT-Helfer: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
