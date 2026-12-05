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
ok(await K.anmeldung() === true, "Anmeldung prüfen: angemeldet (ab 1.3, hält die Sitzung wach)");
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
// Ab 1.5: Ordner mit Unterknoten (Arithmetik „Übung 07“ mit „Abgabe ÜB07“) werden erkannt; in einem neu erkannten Ordner gilt Älteres als vorhanden
const G1 = "/olat/auth/RepositoryEntry/28278849536";
SEITEN[G1] = String.raw`var t=[{"id":"id9","text":"<span class=\"jstree-title\">L1M-G1-A<\/span>","parent":"#","icon":"x","li_attr":{"class":"node-st"},"a_attr":{"href":"y"}},{"id":"id70","text":"<span class=\"jstree-title\">&Uuml;bung 07<\/span>","parent":"id9","icon":"fonticon icon-bc","children":[{"id":"id71","text":"<span class=\"jstree-title\">Abgabe &Uuml;B07<\/span>","parent":"id70","icon":"fonticon icon-ta","li_attr":{"class":"node-ta"},"a_attr":{"href":"y","class":"node-ta"}}],"li_attr":{"class":"node-bc"},"a_attr":{"href":"y","class":"node-bc"}},{"id":"id60","text":"<span class=\"jstree-title\">&Uuml;bung 06<\/span>","parent":"id9","icon":"fonticon icon-bc","children":[],"li_attr":{"class":"node-bc"},"a_attr":{"href":"y","class":"node-bc"}}]`;
SEITEN[G1 + "/CourseNode/70"] = '<table><tr><td>PDF</td><td><a href="' + G1 + '/CourseNode/70/WiSe_26-27_G1_%C3%9CB07_stud.pdf">x</a></td><td>am ' + tt(2) + ' um 10:27 Uhr</td></tr></table>';
SEITEN[G1 + "/CourseNode/60"] = '<table><tr><td>PDF</td><td><a href="' + G1 + '/CourseNode/60/WiSe_26-27_G1_%C3%9CB06_stud.pdf">x</a></td><td>am ' + tt(8) + ' um 10:27 Uhr</td></tr></table>';
const og = await K.ordnerKnoten("28278849536");
ok(og.knoten.map((x) => x.id).sort().join() === "60,70" && og.knoten.find((x) => x.id === "70").name === "Übung 07", "Ordner mit Unterknoten werden erkannt (ab 1.5): " + og.knoten.map((x) => x.id + " " + x.name).join(", "));
const vorG1 = geladen.length, bg = await K.abgleich(stand, async (x, ziel) => geladen.push(ziel));
ok(geladen.length === vorG1 + 1 && geladen[geladen.length - 1] === "G1 Arithmetik/WiSe_26-27_G1_ÜB07_stud.pdf" && bg.gesehen === 4, "Neu erkannter Ordner: nur das frische Übungsblatt, Älteres nicht doppelt (" + geladen.slice(vorG1).join(", ") + ")");
delete SEITEN[G1]; delete SEITEN[G1 + "/CourseNode/70"]; delete SEITEN[G1 + "/CourseNode/60"];
// Ab 1.4: Startseite ohne Kurslinks (so ist OLAT seit Ende November 2026) gilt trotzdem als angemeldet, die feste Kursliste wird geprüft
const homeAlt = SEITEN["/olat/home"]; SEITEN["/olat/home"] = '<a href="/olat/logout">Abmelden</a> <div>Startseite ohne Kurse</div>';
ok(await K.anmeldung() === true && (await K.abgleich(stand, async () => {})).gesehen === 2, "Startseite ohne Kurslinks: angemeldet, Kurse aus der festen Liste (ab 1.4)");
SEITEN["/olat/home"] = homeAlt;
globalThis.fetch = async () => new Response('<form name="dmzloginform">HRZ-Login HRZ-Passwort</form>');
ok(await K.anmeldung() === false, "Anmeldeseite gilt als abgemeldet (ab 1.4)");
globalThis.fetch = async () => new Response("<html>Bitte anmelden</html>");
ok((await K.abgleich({ bekannt: {}, start: null }, async () => {})).abgemeldet === true, "Abgemeldet wird erkannt");

/* Moodle-Teil des Studium-Helfers (moodle.js) ist seit 05.12.2026 entfernt (Fabian), den Zugang erneuert der OLAT-Abruf auf GitHub.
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
*/

console.log(fehler ? `OLAT-Helfer: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `OLAT-Helfer: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
