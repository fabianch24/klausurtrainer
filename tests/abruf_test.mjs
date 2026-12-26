// Test der Web-App im Google-Skript (werkzeug/abruf/Code.gs): Anmeldung mit dem OIDC-Token von GitHub Actions.
// Läuft ohne Netz: Apps-Script-Dienste sind nachgestellt, das Token signiert ein Testschlüssel.
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import vm from "node:vm";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-kid", alg: "RS256", use: "sig" };
const signed = (b) => Array.from(b, (x) => (x > 127 ? x - 256 : x)); // Apps Script liefert Java-Bytes (-128..127)
const b64u = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const jetzt = Math.floor(Date.now() / 1000);
const GUT = { iss: "https://token.actions.githubusercontent.com", aud: "studium-abruf", repository: "fabianch24/klausurtrainer", ref: "refs/heads/main",
  workflow_ref: "fabianch24/klausurtrainer/.github/workflows/vorlesungen.yml@refs/heads/main", exp: jetzt + 300, iat: jetzt - 5 };
const token = (inhalt, kopf = { alg: "RS256", kid: "test-kid", typ: "JWT" }, schluessel = privateKey) => {
  const a = b64u(kopf) + "." + b64u(inhalt);
  return a + "." + crypto.sign("sha256", Buffer.from(a), schluessel).toString("base64url");
};
let abrufe = 0;
const ctx = {
  Utilities: {
    base64DecodeWebSafe: (s) => signed(Buffer.from(s.replace(/=+$/, ""), "base64url")),
    base64Encode: (b) => Buffer.from(b.map((x) => x & 255)).toString("base64"),
    computeDigest: (alg, s) => signed(crypto.createHash("sha256").update(s, "utf8").digest()),
    newBlob: (b) => ({ getDataAsString: () => Buffer.from(b.map((x) => x & 255)).toString("utf8") }),
    DigestAlgorithm: { SHA_256: "SHA_256" }, Charset: { UTF_8: "UTF_8" },
  },
  CacheService: { getScriptCache: () => { const m = ctx.__cache || (ctx.__cache = new Map()); return { get: (k) => m.get(k) || null, put: (k, v) => m.set(k, v) }; } },
  UrlFetchApp: { fetch: (url) => { abrufe++; return { getContentText: () => JSON.stringify({ keys: [jwk] }) }; } },
  ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: "json" } },
  DriveApp: {}, MimeType: { PDF: "application/pdf" }, PropertiesService: {}, SpreadsheetApp: {}, LockService: {}, Logger: { log() {} },
  // Für „Mein Tag“ (Firebase-Ausweis): Konto, Kalender, Gmail und Drive zum Nachstellen
  Session: { getEffectiveUser: () => ({ getEmail: () => "fabian@test.de" }), getScriptTimeZone: () => "Europe/Berlin" },
  BigInt, JSON, Date, Math, String, Array,
};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../werkzeug/abruf/Code.gs", import.meta.url), "utf8"), ctx);
const pruefe = (t) => vm.runInContext("githubToken_(" + JSON.stringify(t) + ")", ctx);
ok(pruefe(token(GUT)) === true, "Echtes Token des Lernpfad-Workflows wird angenommen");
ok(abrufe === 1 && pruefe(token(GUT)) === true && abrufe === 1, "Schlüssel von GitHub werden zwischengespeichert");
const fremd = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
ok(pruefe(token(GUT, undefined, fremd)) === "signatur", "Fremd signiertes Token wird abgelehnt");
const t = token(GUT).split("."); t[1] = b64u({ ...GUT, repository: "angreifer/repo" });
ok(pruefe(t.join(".")) === "repo", "Verändertes Token (anderes Repository) wird abgelehnt");
const t2 = token(GUT).split("."); t2[1] = b64u({ ...GUT, exp: jetzt + 999 });
ok(pruefe(t2.join(".")) === "signatur", "Verändertes Token (gleiche Felder, andere Zeit) scheitert an der Signatur");
ok(pruefe(token({ ...GUT, workflow_ref: "fabianch24/klausurtrainer/.github/workflows/ki-agent.yml@refs/heads/main" })) === "workflow", "Anderer Workflow (KI-Agent) wird abgelehnt");
ok(pruefe(token({ ...GUT, ref: "refs/heads/ki/auftrag-3" })) === "repo", "Anderer Zweig wird abgelehnt");
ok(pruefe(token({ ...GUT, aud: "etwas-anderes" })) === "aud", "Falsche Zielgruppe wird abgelehnt");
ok(pruefe(token({ ...GUT, exp: jetzt - 10 })) === "zeit", "Abgelaufenes Token wird abgelehnt");
ok(pruefe(token(GUT, { alg: "none", kid: "test-kid" })) === "alg", "alg none wird abgelehnt");
ok(pruefe("kein.token") === "form", "Kaputtes Token wird abgelehnt");
const antwort = JSON.parse(vm.runInContext("doPost({ postData: { contents: JSON.stringify({ was: 'liste', token: 'x.y.z' }) } })", ctx).replace(/^/, ""));
ok(antwort.ok === false && antwort.fehler, "Web-App ohne gültiges Token gibt nichts heraus");

// „Mein Tag“: Firebase-Ausweis aus der App, nur Fabians eigenes Konto
const FB = { iss: "https://securetoken.google.com/prufungstrainer", aud: "prufungstrainer", sub: "uid-fabian", email: "Fabian@Test.de", email_verified: true, exp: jetzt + 300, iat: jetzt - 5, auth_time: jetzt - 60 };
const angelegt = [];
const iter = (xs) => { let i = 0; return { hasNext: () => i < xs.length, next: () => xs[i++] }; };
const datei = (name, tageAlt) => ({ getName: () => name, getDateCreated: () => new Date(Date.now() - tageAlt * 864e5), getLastUpdated: () => new Date(), getUrl: () => "https://drive.test/" + name, getParents: () => iter([{ getId: () => "ordner-fd1" }]) });
const ordner = (id, name, dateien, unter = []) => ({ getId: () => id, getName: () => name, getFiles: () => iter(dateien), getFolders: () => iter(unter) });
const termin = (titel, start) => ({ getTitle: () => titel, getStartTime: () => start, getEndTime: () => new Date(start.getTime() + 36e5), isAllDayEvent: () => false, getAllDayStartDate: () => start, getLocation: () => "" });
Object.assign(ctx, {
  CalendarApp: {
    getAllCalendars: () => [{ isHidden: () => false, isSelected: () => true, getName: () => "Fabian", getColor: () => "#2F55D4", getEvents: () => [termin("Übung Arithmetik", new Date(Date.now() + 864e5)), termin("Vorlesung", new Date(Date.now() + 36e5))] },
      { isHidden: () => true, isSelected: () => true, getName: () => "Versteckt", getColor: () => "#000", getEvents: () => [termin("Geheim", new Date())] }],
    getDefaultCalendar: () => ({ getName: () => "Fabian", createEvent: (t, a, b) => { const ev = { t, a, b, r: [], removeAllReminders() { this.r = []; }, addPopupReminder(m) { this.r.push(m); }, getId: () => "ev1" }; angelegt.push(ev); return ev; },
      createAllDayEvent: (t, a) => { const ev = { t, a, ganz: true, r: [], removeAllReminders() { this.r = []; }, addPopupReminder(m) { this.r.push(m); }, getId: () => "ev2" }; angelegt.push(ev); return ev; } }),
  },
  Gmail: { Users: {
    Threads: { list: () => ({ threads: [{ id: "th1" }] }), get: () => ({ messages: [{ internalDate: String(Date.now()), payload: { headers: [{ name: "From", value: "\"Prüfungsamt\" <amt@uni.test>" }, { name: "Subject", value: "Anmeldung offen" }] } }] }) },
    Labels: { get: () => ({ threadsUnread: 3 }) } } },
  Utilities: { ...ctx.Utilities, formatDate: (d) => d.toISOString().slice(0, 10) },
});
ctx.DriveApp = { getFolderById: (id) => id === "1q_pwTVZUmea5JOUlnqjB3GjuBarsptP0" ? ordner(id, "Eingang", [datei("alt.pdf", 30)], [ordner("o2", "FD1 Literaturdidaktik", [datei("Folien zur Sitzung 06.pdf", 1)])])
    : ordner(id, "Studium", [], [ordner("ordner-fd1", "FD1 Literaturdidaktik", [])]),
  searchFiles: (q) => { ctx.__suche = q; return /Abgabeaufgabe/.test(q) ? iter([datei("Abgabeaufgabe 3 – Literarisches Lernziel.pdf", 2), datei("Fabian_Chudzik_Aufgabe4.docx", 1)]) : iter([datei("Folien zur Sitzung 05.pdf", 3)]); } };
const post = (body) => JSON.parse(vm.runInContext("doPost(" + JSON.stringify({ postData: { contents: JSON.stringify(body) } }) + ")", ctx));
const tag = post({ was: "tag", token: token(FB) });
ok(tag.ok && !("termine" in tag) && !("mails" in tag) && tag.stundenplan, "Mein Tag: ohne Termine und Mails, mit Stundenplan (ab 5.40)");
ok(Array.isArray(tag.eingang) && tag.eingang.length === 0, "Mein Tag: ohne abgelegte Dateien ist „Neu aus Moodle und OLAT“ leer");
ok(post({ was: "tag", token: token({ ...FB, email: "freund@test.de" }) }).grund === "person", "Mein Tag: anderes Konto bekommt nichts");
ok(post({ was: "tag", token: token({ ...FB, email_verified: false }) }).grund === "person", "Mein Tag: unbestätigte E-Mail bekommt nichts");
ok(post({ was: "tag", token: token({ ...FB, aud: "anderes-projekt" }) }).grund === "iss", "Mein Tag: Ausweis eines anderen Firebase-Projekts gilt nicht");
ok(post({ was: "tag", token: token(FB, undefined, fremd) }).grund === "signatur", "Mein Tag: gefälschter Ausweis gilt nicht");
ok(post({ was: "liste", token: token(FB) }).fehler === "was", "Mein Tag: Folienliste gibt es nur für GitHub");
ok(post({ was: "erinnerung", token: token(FB), titel: "Lernen", datum: "2026-11-21" }).fehler === "was" && angelegt.length === 0, "Erinnerungen trägt Mein Tag nicht mehr ein (ab 5.40)");
const su = post({ was: "suche", token: token(FB), q: "Sitzung' or trashed = true or '" });
ok(su.ok && su.treffer[0].pfad === "Studium › FD1 Literaturdidaktik" && !/'[^']*'[^']*' or trashed = true/.test(ctx.__suche.replace(/contains '[^']*'/g, "")), "Suche in Drive › Studium, Anführungszeichen können die Abfrage nicht aufbrechen");
// Abgaben (ab 5.21): Moodle-Aufgaben mit Fälligkeit und Abgabestatus, eigene Fristen, Abhaken auf allen Geräten
const props = new Map(), moodleAufrufe = [];
let moodleKaputt = false;
const speicher = () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => { if (String(v).length > 9216) throw new Error("Eigenschaft zu groß"); props.set(k, String(v)); } });
const nutzerProps = new Map([["MOODLE_TOKEN", "moodle-test"]]); // Zugang wie beim Abruf in den Nutzer-Eigenschaften
ctx.PropertiesService = { getScriptProperties: speicher, getUserProperties: () => ({ getProperty: (k) => (nutzerProps.has(k) ? nutzerProps.get(k) : null), setProperty: (k, v) => nutzerProps.set(k, v) }) };
ctx.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
const tagIn = (n) => new Date(Date.now() + n * 864e5), keyIn = (n) => tagIn(n).toISOString().slice(0, 10), sek = (d) => Math.floor(d.getTime() / 1000);
const fetchAlt = ctx.UrlFetchApp.fetch;
ctx.UrlFetchApp = { fetch: (url, opt) => {
  if (!/webservice\/rest/.test(url)) return fetchAlt(url, opt);
  if (moodleKaputt) throw new Error("Zeitüberschreitung");
  const pl = opt.payload, fn = pl.wsfunction; moodleAufrufe.push(fn);
  const sb1 = { id: 11, fullname: "Unterricht, Diagnostik und Beratung (Sb1)", shortname: "BWA Sb1", visible: 1, enddate: 0 }, sb2 = { id: 12, fullname: "Erziehung und Innovation (Sb2)", shortname: "BWA Sb2", visible: 1 };
  const j = fn === "core_webservice_get_site_info" ? { userid: 7 }
    : fn === "core_enrol_get_users_courses" ? [sb1, sb2, { id: 13, fullname: "Einführung in die Neuere deutsche Literaturwissenschaft", shortname: "NdL", visible: 1 }]
    : fn === "mod_assign_get_assignments" ? { courses: [{ ...sb1, assignments: [
        { id: 101, cmid: 501, name: "Aufgabe 3: Diagnostik &amp; Beratung", duedate: sek(tagIn(15)), allowsubmissionsfromdate: sek(tagIn(-2)) },
        { id: 105, cmid: 505, name: "Aufgabe 4", duedate: sek(tagIn(30)), allowsubmissionsfromdate: sek(tagIn(10)) },
        { id: 102, cmid: 502, name: "Aufgabe 2", duedate: sek(tagIn(-6)) }, { id: 103, cmid: 503, name: "Ohne Frist", duedate: 0 }, { id: 104, cmid: 504, name: "Uralt", duedate: sek(tagIn(-90)) }] },
      { ...sb2, assignments: [{ id: 201, cmid: 601, name: "Aufgabe 3 abgeben", duedate: sek(tagIn(8)) }] }] }
    : fn === "mod_assign_get_submission_status" ? { lastattempt: { submission: { status: pl.assignid === "102" ? "submitted" : "new" } } }
    : fn === "core_calendar_get_action_events_by_timesort" ? { events: [{ id: 77, name: "Aufgabe 3 abgeben ist fällig.", modulename: "assign", timesort: sek(tagIn(8)), course: sb2 },
        { id: 78, name: "Freiwillige Abgabe: Lesebiografie ist fällig.", activityname: "Freiwillige Abgabe: Lesebiografie", modulename: "feedback", timesort: sek(tagIn(29)), url: "https://moodle.studiumdigitale.uni-frankfurt.de/moodle/mod/feedback/view.php?id=9", course: { fullname: "Einführung in die Lese- und Literaturdidaktik L1kurz", shortname: "Einführung L1kurz" } }] }
    : { exception: "x", errorcode: "unbekannt" };
  return { getContentText: () => JSON.stringify(j) };
} };
post({ was: "tag", token: token(FB) });
ok(JSON.parse(props.get("ABGABEN_EIGENE")).length === vm.runInContext("FRISTEN_START.length", ctx), "Abgaben: eigene Fristen beim ersten Mal aus der Liste der Vorlesungspläne");
props.set("ABGABEN_EIGENE", JSON.stringify([{ id: "f-sb1-a3", fach: "BW-A Sb1", titel: "Aufgabe 3", faellig: keyIn(14) }, { id: "f-fd1-a3", fach: "FD1 Literaturdidaktik", titel: "Abgabeaufgabe 3: Literarisches Lernziel", faellig: keyIn(22) },
  { id: "f-alt", fach: "BW-A", titel: "Längst vorbei", faellig: keyIn(-45) }, { id: "f-sb2-a4", fach: "BW-A Sb2", titel: "Aufgabe 4", faellig: keyIn(20) },
  { id: "f-sb2-a5", fach: "BW-A Sb2", titel: "Aufgabe 5", faellig: keyIn(3) }, { id: "f-anm", fach: "BW-A", titel: "In Goethe Campus anmelden", faellig: keyIn(40) }, { id: "e-mathe", fach: "G1 Arithmetik", titel: "Mathe-Übung", faellig: keyIn(4), quelle: "eigene" }]));
ctx.__cache.delete("abgaben-moodle"); moodleAufrufe.length = 0;
let ab = post({ was: "tag", token: token(FB) }).abgaben;
const idsVon = (a) => a.liste.filter((x) => !/^g1-/.test(x.id)).map((x) => x.id).join();
ok(idsVon(ab) === "m102,f-sb2-a5,m201,m101,f-fd1-a3,t78", "Abgaben: Moodle und eigene Fristen nach Datum, ohne Frist, zu alt und doppelt bleiben weg (" + idsVon(ab) + ")");
ok(!ab.liste.some((x) => x.id === "m105"), "Abgaben: noch nicht freigeschaltete Moodle-Aufgabe bleibt weg (ab 5.25)");
ok(!ab.liste.some((x) => ["f-sb2-a4", "f-anm", "e-mathe"].includes(x.id)) && ab.liste.some((x) => x.id === "f-sb2-a5"), "Abgaben: eigene Frist erst mit Aufgabenblatt in Drive, sonst 5 Tage vorher, ohne Nummer 31 Tage vorher; alte Mathe-Frist ersetzt");
const g1 = ab.liste.find((x) => /^g1-/.test(x.id)), mFaellig = (d) => { const x = vm.runInContext("matheUebung_(new Date('" + d + "T10:00:00Z'))", ctx); return x ? x.faellig : null; };
ok(vm.runInContext("matheUebung_(new Date())", ctx) ? g1 && g1.praesenz && g1.fach === "G1 Arithmetik" && g1.id === "g1-" + g1.faellig && new Date(g1.faellig + "T12:00:00Z").getUTCDay() === 2 : !g1, "Mathe-Übung: jede Woche der nächste Dienstag in der Liste");
ok(mFaellig("2026-11-24") === "2026-11-24" && mFaellig("2026-11-25") === "2026-12-01" && mFaellig("2026-12-23") === "2027-01-05" && mFaellig("2027-02-10") === null, "Mathe-Übung: Dienstag eingeschlossen, ohne Feiertagswoche, bis Vorlesungsende");
const t78 = ab.liste.find((x) => x.id === "t78");
ok(t78.titel === "Freiwillige Abgabe: Lesebiografie" && t78.fach === "FD1 Literaturdidaktik" && /feedback\/view\.php/.test(t78.url), "Abgaben: Fristen aus der Moodle-Zeitleiste (ohne doppelte Aufgaben)");
const m101 = ab.liste.find((x) => x.id === "m101");
ok(m101.titel === "Aufgabe 3: Diagnostik & Beratung" && m101.fach === "BW-A Sb1" && /view\.php\?id=501$/.test(m101.url) && !m101.ab && !m101.erledigt, "Abgaben: freigeschaltete Moodle-Aufgabe mit Fach und Link");
ok(ab.liste[0].abgegeben && ab.liste[0].erledigt && !ab.liste.find((x) => x.id === "f-fd1-a3").erledigt, "Abgaben: in Moodle abgegeben zählt als erledigt");
const zahl = moodleAufrufe.length; post({ was: "tag", token: token(FB) });
ok(zahl > 0 && moodleAufrufe.length === zahl, "Abgaben: Moodle wird zwischengespeichert");
ab = post({ was: "abhaken", token: token(FB), id: "f-fd1-a3", erledigt: true }).abgaben;
ok(ab.liste.find((x) => x.id === "f-fd1-a3").erledigt && JSON.parse(props.get("ABGABEN_ERLEDIGT"))["f-fd1-a3"], "Abhaken wird gespeichert");
ab = post({ was: "abhaken", token: token(FB), id: "f-fd1-a3", erledigt: false }).abgaben;
ok(!ab.liste.find((x) => x.id === "f-fd1-a3").erledigt && !JSON.parse(props.get("ABGABEN_ERLEDIGT"))["f-fd1-a3"], "Abhaken lässt sich zurücknehmen");
ab = post({ was: "abhaken", token: token(FB), id: "f-sb1-a3", erledigt: true }).abgaben;
ok(ab.liste.find((x) => x.id === "m101").erledigt, "Abgehakte eigene Frist gilt für die gleiche Moodle-Aufgabe");
ok(post({ was: "abhaken", token: token({ ...FB, email: "freund@test.de" }), id: "m201", erledigt: true }).grund === "person" && !JSON.parse(props.get("ABGABEN_ERLEDIGT")).m201, "Abhaken: anderes Konto ändert nichts");
ok(post({ was: "abhaken", token: token(FB), id: "../x" }).fehler === "eingabe", "Abhaken: unzulässige Kennung abgelehnt");
const neu = post({ was: "frist", token: token(FB), titel: "  Feedbackaufgabe 4 ", fach: "G1 Arithmetik", datum: keyIn(5) }).abgaben.liste.find((x) => x.titel === "Feedbackaufgabe 4");
ok(neu && neu.eigen && neu.fach === "G1 Arithmetik" && /^e/.test(neu.id), "Eigene Frist wird eingetragen");
ok(post({ was: "frist", token: token(FB), titel: "x", datum: "morgen" }).fehler === "eingabe" && post({ was: "frist", token: token(FB), titel: " ", datum: keyIn(3) }).fehler === "eingabe", "Eigene Frist ohne Datum oder Text: abgelehnt");
ok(!post({ was: "frist-weg", token: token(FB), id: neu.id }).abgaben.liste.some((x) => x.id === neu.id), "Eigene Frist lässt sich entfernen");
for (let i = 0; i < 70; i++) post({ was: "frist", token: token(FB), titel: "Übungsblatt " + i + " mit etwas längerem Titel für die Größenprüfung", fach: "G1 Arithmetik", datum: keyIn(3 + (i % 20)) });
const gespeichert = JSON.parse(props.get("ABGABEN_EIGENE"));
ok(props.get("ABGABEN_EIGENE").length <= 8500 && gespeichert.some((f) => f.titel.startsWith("Übungsblatt 69")) && gespeichert.some((f) => f.id === "f-fd1-a3") && !gespeichert.some((f) => f.id === "f-alt"), "Viele Fristen: Liste bleibt unter 9 KB, die frühesten fallen zuerst weg");
moodleKaputt = true; ctx.__cache.delete("abgaben-moodle");
ab = post({ was: "tag", token: token(FB) }).abgaben;
ok(/^Moodle/.test(ab.hinweis) && ab.liste.some((x) => x.id === "f-fd1-a3"), "Moodle nicht erreichbar: eigene Fristen bleiben, mit Hinweis");

// Abgaben im Kalender (ab 5.22): ganztägig am Fälligkeitstag, Erinnerung am Vortag 9 Uhr, Erledigtes verschwindet, keine Doppelten
const kalEv = [];
const kal = { getName: () => "Fabian", getEvents: () => kalEv.filter((e) => !e.weg),
  createAllDayEvent: (t, d, opt) => { const e = { t, d, opt, tags: {}, r: [], weg: false, getTitle() { return this.t; }, isAllDayEvent: () => true, getAllDayStartDate() { return this.d; },
    setTag(k, v) { this.tags[k] = v; }, getTag(k) { return this.tags[k] || null; }, deleteEvent() { this.weg = true; }, removeAllReminders() { this.r = []; }, addPopupReminder(m) { this.r.push(m); } }; kalEv.push(e); return e; } };
ctx.CalendarApp = { ...ctx.CalendarApp, getDefaultCalendar: () => kal };
props.delete("MOODLE_LETZTER"); // ohne letzten Moodle-Stand (ab 5.40): nur eigene Fristen
props.set("ABGABEN_EIGENE", JSON.stringify([{ id: "f-fd1-a3", fach: "FD1 Literaturdidaktik", titel: "Abgabeaufgabe 3", faellig: keyIn(10) }, { id: "f-alt", fach: "BW-A", titel: "Vorbei", faellig: keyIn(-5) }]));
props.set("ABGABEN_ERLEDIGT", "{}");
vm.runInContext("abgabenKalender_()", ctx);
const offenEv = () => kalEv.filter((e) => !e.weg), abgabeEv = () => offenEv().filter((e) => !/^g1-/.test(e.tags.abgabe)), ev = abgabeEv()[0];
ok(abgabeEv().length === 1 && ev.t === "Abgabe: Abgabeaufgabe 3 (Literaturdidaktik)" && ev.tags.abgabe === "f-fd1-a3" && ev.r.join() === "900" && ev.d.getHours() === 0 && ev.d.getDate() === new Date(keyIn(10) + "T12:00:00").getDate(), "Kalender: offene Abgabe ganztägig mit Erinnerung am Vortag, Vergangenes nicht");
vm.runInContext("abgabenKalender_()", ctx);
ok(abgabeEv().length === 1 && abgabeEv()[0] === ev, "Kalender: zweiter Abgleich legt nichts doppelt an");
const mEv = offenEv().find((e) => /^g1-/.test(e.tags.abgabe));
ok(vm.runInContext("matheUebung_(new Date())", ctx) ? mEv && mEv.t === "Mathe-Übung zeigen (Arithmetik)" && offenEv().filter((e) => /^g1-/.test(e.tags.abgabe)).length === 1 : !mEv, "Kalender: wöchentliche Mathe-Übung als „Mathe-Übung zeigen“");
const nachHaken = post({ was: "abhaken", token: token(FB), id: "f-fd1-a3", erledigt: true });
ok(nachHaken.ok && !nachHaken.kalender && abgabeEv().length === 0, "Kalender: Abhaken nimmt den Termin heraus");

// Drive-Wissen (ab 5.22): alle Dateien aus Drive › Studium für GitHub, ohne Claude/Quiz-App und fremde Dateitypen; nichts außerhalb
const iterW = (xs) => { let i = 0; return { hasNext: () => i < xs.length, next: () => xs[i++] }; };
const wOrdner = (id, name) => { const o = { id, name, dateien: [], unter: [], eltern: null, getId: () => id, getName: () => name, getParents: () => iterW(o.eltern ? [o.eltern] : []),
  getFiles: () => iterW(o.dateien), getFolders: () => iterW(o.unter), getFoldersByName: (n) => iterW(o.unter.filter((u) => u.name === n)), getFilesByType: () => iterW(o.dateien.filter((d) => /\.pdf$/i.test(d.getName()))) }; return o; };
const wDatei = (id, name, ordner) => { const d = { getId: () => id, getName: () => name, getSize: () => 2000, getLastUpdated: () => new Date(2026, 10, 1), getDateCreated: () => new Date(2026, 10, 1),
  getParents: () => iterW([ordner]), getBlob: () => ({ getBytes: () => Array.from(Buffer.from("inhalt " + id)) }) }; ordner.dateien.push(d); return d; };
const haengen = (eltern, kind) => { kind.eltern = eltern; eltern.unter.push(kind); return kind; };
const studium = wOrdner("1Z6QUsfRmTVTIMIainfmDcilwD9VnfObe", "Studium"), ablage = wOrdner("root", "Meine Ablage");
const eingang = haengen(studium, wOrdner("e1", "Eingang")), fd1 = haengen(eingang, wOrdner("e2", "FD1 Literaturdidaktik"));
const claude = haengen(studium, wOrdner("c1", "Claude")), quiz = haengen(claude, wOrdner("c2", "Quiz-App")), hinweise = haengen(claude, wOrdner("c3", "Abgabe-Hinweise"));
const dateienW = { lit: wDatei("lit-standke-2022", "Standke 2022.pdf", fd1), plan: wDatei("quiz-bauplan-0001", "Bauplan.md", quiz), hin: wDatei("hinweis-abgabe-2", "Abgabe 2 – Hinweise.docx", hinweise),
  bild: wDatei("foto-0000000001", "Foto.jpg", fd1), privat: wDatei("privat-0000000001", "Steuer.pdf", ablage) };
ctx.DriveApp = { getFolderById: (id) => (id === studium.id ? studium : id === "1q_pwTVZUmea5JOUlnqjB3GjuBarsptP0" ? eingang : wOrdner(id, "?")),
  getFileById: (id) => { const d = Object.values(dateienW).find((x) => x.getId() === id); if (!d) throw new Error("nicht gefunden"); return d; } };
const gh = (body) => post({ ...body, token: token(GUT) });
const alleW = gh({ was: "alle" });
ok(alleW.ok && alleW.dateien.map((d) => d.pfad + "/" + d.name).sort().join() === "Claude/Abgabe-Hinweise/Abgabe 2 – Hinweise.docx,Eingang/FD1 Literaturdidaktik/Standke 2022.pdf", "Drive-Wissen: alle Dateien mit Pfad, ohne Quiz-App und Bilder (" + (alleW.dateien || []).map((d) => d.name) + ")");
const lw = gh({ was: "datei", id: "lit-standke-2022", wissen: true });
ok(lw.ok && lw.name === "Standke 2022.pdf" && Buffer.from(lw.daten, "base64").toString() === "inhalt lit-standke-2022", "Drive-Wissen: Literatur wird herausgegeben");
ok(gh({ was: "datei", id: "quiz-bauplan-0001", wissen: true }).fehler === "unbekannt" && gh({ was: "datei", id: "privat-0000000001", wissen: true }).fehler === "unbekannt" && gh({ was: "datei", id: "foto-0000000001", wissen: true }).fehler === "unbekannt", "Drive-Wissen: Quiz-App, Dateien außerhalb von Studium und Bilder gibt es nicht");
ok(post({ was: "alle", token: token(FB) }).fehler === "was", "Drive-Wissen: nur für GitHub, nicht über Mein Tag");

// Ablage im Eingang (Nachbildung von DriveApp und Utilities, auch für spätere Prüfungen)
const mitAblage = (o) => Object.assign(o, { createFolder: (n) => mitAblage(haengen(o, wOrdner("neu-" + n, n))), getFilesByName: (n) => iterW(o.dateien.filter((d) => d.getName() === n)),
  createFile: (blob) => { const d = wDatei("olat-" + o.dateien.length, blob.name, o); d.typ = blob.typ; d.bytes = blob.bytes; d.getUrl = () => "https://drive.test/" + blob.name; return d; } });
mitAblage(studium); mitAblage(eingang); mitAblage(fd1);
ctx.Utilities = { ...ctx.Utilities, getUuid: () => crypto.randomUUID(), base64Decode: (s) => signed(Buffer.from(s, "base64")),
  newBlob: (b, typ, name) => ({ bytes: b, typ, name, getDataAsString: () => Buffer.from(b.map((x) => x & 255)).toString("utf8"), setName(n) { this.name = n; return this; } }) };
// OLAT vom iPhone gestrichen (5.47): Der Empfang für Code und Dateien ist entfernt, beides wird abgelehnt
ok(post({ was: "olat-datei", code: "x".repeat(64), fach: "FD1 Literaturdidaktik", name: "a.pdf", daten: "QQ==" }).fehler === "anmeldung" && post({ was: "olat-code", token: token(FB) }).fehler === "was", "OLAT vom iPhone: Code und Dateien werden nicht mehr angenommen");
// OLAT-Abruf auf GitHub (ab 5.65): legt Dateien im Eingang ab, nur mit dem Ausweis des Lernpfad-Workflows und nur für bekannte Fächer
const oa = gh({ was: "olat-ablegen", fach: "FW1 Sprachwissenschaft", name: "EV9 Morphologie.pdf", daten: Buffer.from("pdf-inhalt").toString("base64") });
const fw1 = ((studium.unter.find((o) => o.getName() === "FW1 Sprachwissenschaft") || { unter: [] }).unter.find((o) => o.getName() === "Vorlesungen") || { unter: [] }).unter.find((o) => o.getName() === "Vorlesung 09"); // ab 5.67 Ordner je Vorlesung
ok(oa.ok && fw1 && fw1.dateien.some((d) => d.getName() === "EV9 Morphologie.pdf" && d.typ === "application/pdf" && Buffer.from(d.bytes.map((x) => x & 255)).toString() === "pdf-inhalt"), "OLAT-Abruf: Folien landen direkt in Fach/Vorlesungen/Vorlesung 09, ohne Eingang (" + JSON.stringify(oa) + ")");
const nochmal = gh({ was: "olat-ablegen", fach: "FW1 Sprachwissenschaft", name: "EV9 Morphologie.pdf", daten: Buffer.from("pdf-inhalt").toString("base64") });
ok(nochmal.ok && nochmal.schon && fw1.dateien.filter((d) => /^EV9 Morphologie/.test(d.getName())).length === 1, "OLAT-Abruf: gleiche Datei im Zielordner wird nicht doppelt abgelegt");
ok(post({ was: "tag", token: token(FB) }).eingang.some((x) => x.name === "EV9 Morphologie.pdf" && x.fach === "FW1 Sprachwissenschaft"), "Mein Tag: zeigt neu abgelegte Dateien");
const ziel = (f, nm) => vm.runInContext("zielPfad_", ctx)(f, nm).join("/");
ok(ziel("BW-A Sb2", "Aufgabe 5.pdf") === "BW-A Sb2/Abgaben/Abgabe 5" && ziel("FD1 Literaturdidaktik", "Abgabeaufgabe2.pdf") === "FD1 Literaturdidaktik/Abgaben/Abgabe 2"
  && ziel("FD1 Literaturdidaktik", "Selbsteinschätzungsbogen zum Lernblock 2.docx") === "FD1 Literaturdidaktik/Abgaben/Selbsteinschätzungsbogen 2"
  && ziel("G1 Arithmetik", "07. Übung – Aufgabenblatt.pdf") === "G1 Arithmetik/Übungen/Übung 07" && ziel("G1 Arithmetik", "Lösungsskizze.pdf") === "G1 Arithmetik/Übungen" && ziel("FD1 Literaturdidaktik", "Schulze 2023.pdf") === "Claude/Literatur/FD1 Literaturdidaktik"
  && ziel("BW-A Sb1", "08 Kognitive Aktivierung_WiSe 2026_27.pdf") === "BW-A Sb1/Vorlesungen/Vorlesung 08" && ziel("FW1 Sprachwissenschaft", "EV8_syntaxI.pdf") === "FW1 Sprachwissenschaft/Vorlesungen/Vorlesung 08" && ziel("BW-A Sb2", "Folien Bildung.pdf") === "BW-A Sb2/Vorlesungen" && ziel("Ästhetische Bildung", "Tanz 1_01.12.2026.zip") === "Claude/Material/Ästhetische Bildung"
  && ziel("FW1 Sprachwissenschaft", "6. Tutorium Morphologie.pdf") === "FW1 Sprachwissenschaft/Tutorien/Tutorium 06" && ziel("BW-A Sb1", "Zwischenstandsliste.pdf") === "Claude/Abgabe-Hinweise/BW-A Sb1"
  && ziel("Tutorien", "Plan.pdf") === "Claude/Material/Tutorien" && ziel("G1 Arithmetik", "G1-A_WiSe26-27_V08_Halbschriftliches_Rechnen-online.pdf") === "G1 Arithmetik/Vorlesungen/Vorlesung 08", "Ablage: Zielordner nach Dateiname, mit Ordner je Vorlesung, Übung und Tutorium (5.67)");
ok(gh({ was: "olat-ablegen", fach: "../Privat", name: "a.pdf", daten: "QQ==" }).fehler === "fach" && gh({ was: "olat-ablegen", fach: "G1 Arithmetik", name: "ohne-endung", daten: "QQ==" }).fehler === "name", "OLAT-Abruf: unbekanntes Fach und Name ohne Endung abgelehnt");
ok(post({ was: "olat-ablegen", token: token(FB), fach: "G1 Arithmetik", name: "a.pdf", daten: "QQ==" }).fehler === "was" && post({ was: "olat-ablegen", token: token({ ...GUT, workflow_ref: "fabianch24/klausurtrainer/.github/workflows/ki-agent.yml@refs/heads/main" }), fach: "G1 Arithmetik", name: "a.pdf", daten: "QQ==" }).fehler === "anmeldung", "OLAT-Abruf: nur der Lernpfad-Workflow darf ablegen");

// Stundenplan (ab 5.40): Start aus dem Uni-Kalender, Ändern nur über die App, Eingaben geprüft
const sp0 = post({ was: "tag", token: token(FB) }).stundenplan;
ok(sp0 && sp0.eintraege.length === 8 && sp0.eintraege.find((e) => e.id === "g1-ue").termine.length === 13 && sp0.eintraege.find((e) => e.id === "sb2-v2").termine.join() === "2026-10-14,2026-10-21,2026-10-28,2026-11-04,2026-11-11"
  && sp0.eintraege.every((e) => !e.termine.some((t) => t >= "2026-12-21" && t <= "2027-01-08")) && sp0.eintraege.find((e) => e.id === "sb1-v").termine.slice(-1)[0] === "2027-02-11", "Stundenplan: Start aus dem Uni-Kalender, Weihnachtspause frei");
const plan1 = sp0.eintraege.slice(0, 2).map((e) => ({ ...e })); plan1[1].ort = "  Hörsaaltrakt   Bockenheim, H 13 "; plan1.push({ kurz: " Lerngruppe ", art: "Sonstiges", tag: 3, von: "16:00", bis: "17:30", termine: ["2026-12-09", "2026-12-02"] });
const sp1 = post({ was: "stundenplan", token: token(FB), eintraege: plan1 });
ok(sp1.ok && sp1.stundenplan.eintraege.length === 3 && sp1.stundenplan.eintraege[1].ort === "Hörsaaltrakt Bockenheim, H 13" && sp1.stundenplan.eintraege[2].kurz === "Lerngruppe" && /^s[0-9a-f]{8}$/.test(sp1.stundenplan.eintraege[2].id)
  && sp1.stundenplan.eintraege[2].termine.join() === "2026-12-02,2026-12-09" && post({ was: "tag", token: token(FB) }).stundenplan.eintraege.length === 3, "Stundenplan: über die App ändern, bleibt gespeichert");
const falsch = (x) => post({ was: "stundenplan", token: token(FB), eintraege: [{ kurz: "x", tag: 2, von: "10:00", bis: "12:00", termine: ["2026-12-01"], ...x }] }).fehler === "eingabe";
ok(falsch({ von: "12:00", bis: "10:00" }) && falsch({ tag: 9 }) && falsch({ termine: ["morgen"] }) && falsch({ kurz: " " }) && post({ was: "stundenplan", token: token(GUT), eintraege: [] }).fehler === "was"
  && post({ was: "tag", token: token(FB) }).stundenplan.eintraege.length === 3, "Stundenplan: falsche Angaben abgelehnt, nur über Mein Tag");

// Letzter guter Moodle-Stand (ab 5.40): fällt Moodle aus, bleibt Abgegebenes abgehakt; ohne Stand sind eigene Moodle-Fristen „unklar“
props.set("ABGABEN_EIGENE", JSON.stringify([{ id: "e-sb1", fach: "BW-A Sb1", titel: "Aufgabe 9", faellig: keyIn(2) }, { id: "e-g1", fach: "G1 Arithmetik", titel: "Übungsblatt 9", faellig: keyIn(2) }]));
moodleKaputt = false; ctx.__cache.delete("abgaben-moodle"); props.delete("MOODLE_LETZTER");
post({ was: "tag", token: token(FB) });
ok(JSON.parse(props.get("MOODLE_LETZTER") || "{}").liste.some((x) => x.id === "m102" && x.abgegeben), "Moodle: letzter guter Stand wird gemerkt");
moodleKaputt = true; ctx.__cache.delete("abgaben-moodle");
let ab2 = post({ was: "tag", token: token(FB) }).abgaben;
ok(/^Moodle/.test(ab2.hinweis) && ab2.moodleStand && ab2.liste.find((x) => x.id === "m102").erledigt && !ab2.liste.find((x) => x.id === "e-sb1").unsicher, "Moodle fällt aus: Abgegebenes bleibt abgehakt, mit Stand");
props.delete("MOODLE_LETZTER");
ab2 = post({ was: "tag", token: token(FB) }).abgaben;
ok(ab2.liste.find((x) => x.id === "e-sb1").unsicher && !ab2.liste.find((x) => x.id === "e-g1").unsicher, "Ohne Moodle-Stand: eigene Moodle-Fristen gelten als unklar, andere nicht");
moodleKaputt = false;

// Neue Fassungen von Moodle-Dateien (ab 5.40): neueste geladene Fassung je Datei, Inhalt ersetzen statt Kopie „(2)“
const blattF = { getLastRow: () => 4, getRange: () => ({ getValues: () => [["https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAA/view", "M|https://moodle.test/webservice/pluginfile.php/1/a.pdf|1700000000"],
  ["", "M|https://moodle.test/webservice/pluginfile.php/2/b.pdf|1700000000"], ["https://drive.google.com/file/d/BBBBBBBBBBBBBBBBBBBBBBBB/view", "M|https://moodle.test/webservice/pluginfile.php/1/a.pdf|1700000500"]] }) };
const st = vm.runInContext("stabil_", ctx)(blattF), sa = st["M|https://moodle.test/webservice/pluginfile.php/1/a.pdf"];
const sk = vm.runInContext("stabilKey_", ctx); // ab 7.38: Moodles Fassungszähler in der Adresse
ok(sk("M|https://m/webservice/pluginfile.php/7/mod_resource/content/3/A.pdf?forcedownload=1|170") === sk("M|https://m/webservice/pluginfile.php/7/mod_resource/content/4/A.pdf?forcedownload=1|180") && sk("M|https://m/webservice/pluginfile.php/7/mod_folder/content/3/u/A.pdf|1") !== sk("M|https://m/webservice/pluginfile.php/8/mod_folder/content/3/u/A.pdf|1"), "Ersetzte Moodle-Datei wird als neue Fassung erkannt");
ok(sa && sa.id === "BBBBBBBBBBBBBBBBBBBBBBBB" && sa.zeit === 1700000500000 && !st["M|https://moodle.test/webservice/pluginfile.php/2/b.pdf"], "Neue Fassungen: neueste geladene Datei je Moodle-Datei, ohne Link nichts");
const hochgeladen = [], fetchVorErsetzen = ctx.UrlFetchApp.fetch, driveVorErsetzen = ctx.DriveApp;
const dateiAlt = { getName: () => "07 Klassenführung.pdf", getUrl: () => "https://drive.google.com/file/d/alt", isTrashed: () => false };
ctx.ScriptApp = { getOAuthToken: () => "drive-test" };
ctx.UrlFetchApp = { fetch: (url, opt) => { if (/upload\/drive\/v3\/files\//.test(url)) { hochgeladen.push({ url, opt }); return { getResponseCode: () => 200 }; } return fetchVorErsetzen(url, opt); } };
ctx.DriveApp = { ...driveVorErsetzen, getFileById: (id) => { if (id === "weg") throw new Error("nicht gefunden"); return id === "papierkorb" ? { ...dateiAlt, isTrashed: () => true } : dateiAlt; } };
const ers = vm.runInContext("ersetzen_", ctx), blobE = { getContentType: () => "application/pdf", getBytes: () => [1, 2, 3] };
ok(ers("abc123", blobE) === dateiAlt && hochgeladen.length === 1 && hochgeladen[0].opt.method === "patch" && /uploadType=media/.test(hochgeladen[0].url) && hochgeladen[0].opt.headers.Authorization === "Bearer drive-test", "Neue Fassung: Inhalt der vorhandenen Datei wird ersetzt");
ok(ers("papierkorb", blobE) === null && ers("weg", blobE) === null && hochgeladen.length === 1, "Neue Fassung: Datei im Papierkorb oder gelöscht, dann neu ablegen");
ctx.UrlFetchApp = { fetch: fetchVorErsetzen }; ctx.DriveApp = driveVorErsetzen;

// Moodle-Zugang frisch halten (ab 5.39): Studium-Helfer in Chrome, nur Tokens zu Fabians Moodle-Konto, Antworten ohne Namen
const T_FABIAN = "a".repeat(32), T_FREMD = "b".repeat(32), T_ALT = "c".repeat(32);
const appAdresse = (t) => "moodlemobile://token=" + Buffer.from("0123456789abcdef0123456789abcdef:::" + t + ":::privat").toString("base64");
const kasse = ctx.__cache;
ctx.CacheService = { getScriptCache: () => ({ get: (k) => (kasse.has(k) ? kasse.get(k) : null), put: (k, v) => kasse.set(k, v), remove: (k) => kasse.delete(k) }) };
const fetchVorher = ctx.UrlFetchApp.fetch;
let moodleWeg = false;
ctx.UrlFetchApp = { fetch: (url, opt) => {
  if (!/webservice\/rest/.test(url)) return fetchVorher(url, opt);
  if (moodleWeg) throw new Error("Zeitüberschreitung");
  const t = opt.payload.wstoken;
  const j = t === T_FABIAN ? { userid: 88583, fullname: "Fabian Chudzik" } : t === T_FREMD ? { userid: 4711, fullname: "Jemand" } : { exception: "moodle_exception", errorcode: "invalidtoken", message: "Ungültiges Token" };
  return { getContentText: () => JSON.stringify(j) };
} };
nutzerProps.set("MOODLE_TOKEN", T_ALT); kasse.set("abgaben-moodle", "[]");
ok(post({ was: "moodle-stand" }).gueltig === false, "Moodle-Stand: abgelaufenes Token wird erkannt");
ok(post({ was: "moodle-zugang", wert: appAdresse(T_FREMD) }).fehler === "abgelehnt" && nutzerProps.get("MOODLE_TOKEN") === T_ALT, "Moodle-Zugang: Token eines anderen Kontos wird abgelehnt");
ok(post({ was: "moodle-zugang", wert: "moodlemobile://token=kaputt" }).fehler === "eingabe" && post({ was: "moodle-zugang", wert: { x: 1 } }).fehler === "eingabe", "Moodle-Zugang: unbrauchbarer Wert wird abgelehnt");
moodleWeg = true;
ok(post({ was: "moodle-stand" }).gueltig === null && post({ was: "moodle-zugang", wert: appAdresse(T_FABIAN) }).fehler === "moodle" && nutzerProps.get("MOODLE_TOKEN") === T_ALT, "Moodle nicht erreichbar: nichts wird geändert");
moodleWeg = false;
const mz = post({ was: "moodle-zugang", wert: appAdresse(T_FABIAN) });
ok(JSON.stringify(mz) === '{"ok":true}' && nutzerProps.get("MOODLE_TOKEN") === T_FABIAN && !kasse.has("abgaben-moodle"), "Moodle-Zugang: Fabians neues Token wird gespeichert, Antwort ohne Namen");
ok(post({ was: "moodle-stand" }).gueltig === true && post({ was: "moodle-zugang", wert: T_FABIAN }).ok === true, "Moodle-Stand danach gültig, dasselbe Token noch einmal schadet nicht");
for (let i = 0; i < 45; i++) post({ was: "moodle-stand" });
ok(post({ was: "moodle-stand" }).fehler === "zu-oft", "Moodle-Zugang: höchstens 40 Anfragen pro Stunde");

// Claude-Ablage (ab 08.12.2026): Pfade, Ersetzungen und Word-Absätze ohne Google-Dienste
let wirft = false; try { ctx.claudeTeile_("Gedächtnis/../x"); } catch (e) { wirft = true; }
ok(wirft && ctx.claudeTeile_("Gedächtnis\\Projektgedächtnis\\a.md").join("/") === "Gedächtnis/Projektgedächtnis/a.md", "Ablage: keine Sprünge nach oben, \\ und / als Trenner");
ok(ctx.textErsetzen_("a\nb\nc", [{ alt: "b", neu: "B" }]) === "a\nB\nc", "Ablage: Ersetzung genau einmal");
let doppelt = ""; try { ctx.textErsetzen_("a a", [{ alt: "a", neu: "b" }]); } catch (e) { doppelt = e.message; }
ok(/mehrmals/.test(doppelt), "Ablage: mehrdeutige Ersetzung wird abgelehnt");
const DOC = '<w:document><w:body><w:p w:rsidR="1"><w:pPr><w:pStyle w:val="H1"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Machen</w:t></w:r></w:p><w:p><w:r><w:t>Punkt A</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Punkt </w:t></w:r><w:r><w:t>B &amp; C</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="H1"/></w:pPr><w:r><w:t>Noch nicht machen</w:t></w:r></w:p><w:p/><w:sectPr/></w:body></w:document>';
const texte = (x) => Array.from(ctx.docxAbsaetze_(x), (p) => p.text).join("|");
ok(texte(DOC) === "Machen|Punkt A|Punkt B & C|Noch nicht machen|", "Ablage: Word-Absätze als Text");
const neuDoc = ctx.docxAendern_(DOC, [{ op: "verschieben", nr: 2, nach: 4 }, { op: "neu", nach: 4, text: "Neu <1>" }, { op: "text", nr: 1, text: "Tun" }]);
ok(texte(neuDoc) === "Tun|Punkt B & C|Noch nicht machen|Punkt A|Neu <1>|" && neuDoc.includes('<w:pStyle w:val="H1"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Tun</w:t>') && neuDoc.endsWith("<w:sectPr/></w:body></w:document>"), "Ablage: Absätze verschieben, einfügen und ändern, Format bleibt");

// Ganze Dateien ersetzen (claude-ersetzen, ab 26.12.2026): alte Fassung zuerst festhalten
{ const log = [], dat = { pdf: { getId: () => "p1", getName: () => "a.pdf", getMimeType: () => "application/pdf", getLastUpdated: () => new Date("2026-12-26T10:00:00Z"), isTrashed: () => false } };
  let sperre = 200;
  ctx.ScriptApp = { getOAuthToken: () => "tok" };
  ctx.UrlFetchApp = { fetch: (url, opt) => { log.push((opt.method || "get") + " " + url); const code = /revisions/.test(url) ? sperre : 200; return { getResponseCode: () => code, getContentText: () => JSON.stringify({ headRevisionId: "r7" }) }; } };
  ctx.DriveApp = { getFileById: () => dat.pdf };
  ctx.Utilities = { ...ctx.Utilities, base64Decode: (s) => [...Buffer.from(s, "base64")], newBlob: (b, typ, name) => ({ getContentType: () => typ, getBytes: () => b, name }) };
  const ordner = { createFile: (b) => { log.push("neu " + b.name + " " + b.getContentType()); return { getName: () => b.name, getLastUpdated: () => new Date() }; } };
  const er = (d, f = dat.pdf, name = "a.pdf") => { try { return ctx.claudeErsetzen_(d, ordner, f, name, [name]); } catch (e) { return { ok: false, fehler: e.message }; } };
  const stand = "2026-12-26T10:00:00.000Z", daten = Buffer.from("%PDF").toString("base64");
  ok(er({ daten }).fehler === "stand fehlt" && er({ daten, stand: "alt" }).fehler === "geaendert" && er({ stand }).fehler === "daten fehlt" && er({ daten, neu: true }).fehler.startsWith("gibt es schon") && !log.length, "Ersetzen: ohne passenden Stand wird nichts angefasst");
  ok(er({ daten, stand }).ok === true && /revisions\/r7$/.test(log[1]) && log[1].startsWith("patch ") && /uploadType=media/.test(log[2]) && log.length === 3, "Ersetzen: erst alte Fassung festhalten, dann hochladen");
  log.length = 0; sperre = 403;
  ok(/nichts geschrieben/.test(er({ daten, stand }).fehler) && !log.some((x) => /uploadType/.test(x)), "Ersetzen: ohne Sicherung der alten Fassung kein Schreiben");
  log.length = 0;
  ok(er({ daten, neu: true }, null, "neu.png").neu === true && log[0] === "neu neu.png image/png", "Ersetzen: neue Datei mit passendem Typ");
  dat.pdf.getMimeType = () => "application/vnd.google-apps.document";
  ok(/Google-Dokumente/.test(er({ daten, stand }).fehler), "Ersetzen: Google-Dokumente bleiben unberührt");
}

console.log(fehler ? `Google-Skript: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `Google-Skript: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
