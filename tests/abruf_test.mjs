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
ctx.DriveApp = { getFolderById: (id) => id === "1aBnjKLFWl9Cv3356DYVYoOZ3DgcmSMiX" ? ordner(id, "Eingang", [datei("alt.pdf", 30)], [ordner("o2", "FD1 Literaturdidaktik", [datei("Folien zur Sitzung 06.pdf", 1)])])
    : ordner(id, "Studium", [], [ordner("ordner-fd1", "FD1 Literaturdidaktik", [])]),
  searchFiles: (q) => { ctx.__suche = q; return iter([datei("Folien zur Sitzung 05.pdf", 3)]); } };
const post = (body) => JSON.parse(vm.runInContext("doPost(" + JSON.stringify({ postData: { contents: JSON.stringify(body) } }) + ")", ctx));
const tag = post({ was: "tag", token: token(FB) });
ok(tag.ok && tag.termine.length === 2 && tag.termine[0].t === "Vorlesung" && !tag.termine.some((x) => x.t === "Geheim"), "Mein Tag: Termine sortiert, versteckte Kalender bleiben weg");
ok(tag.mails.ungelesen === 3 && tag.mails.liste[0].von === "Prüfungsamt" && tag.mails.liste[0].betreff === "Anmeldung offen", "Mein Tag: ungelesene Mails nur mit Absender und Betreff");
ok(tag.eingang.length === 1 && tag.eingang[0].fach === "FD1 Literaturdidaktik", "Mein Tag: neue Dateien im Eingang mit Fach, alte nicht");
ok(post({ was: "tag", token: token({ ...FB, email: "freund@test.de" }) }).grund === "person", "Mein Tag: anderes Konto bekommt nichts");
ok(post({ was: "tag", token: token({ ...FB, email_verified: false }) }).grund === "person", "Mein Tag: unbestätigte E-Mail bekommt nichts");
ok(post({ was: "tag", token: token({ ...FB, aud: "anderes-projekt" }) }).grund === "iss", "Mein Tag: Ausweis eines anderen Firebase-Projekts gilt nicht");
ok(post({ was: "tag", token: token(FB, undefined, fremd) }).grund === "signatur", "Mein Tag: gefälschter Ausweis gilt nicht");
ok(post({ was: "liste", token: token(FB) }).fehler === "was", "Mein Tag: Folienliste gibt es nur für GitHub");
const er = post({ was: "erinnerung", token: token(FB), titel: "  Übungsblatt 5 abgeben ", datum: "2026-11-20", zeit: "09:30", vorher: 60 });
ok(er.ok && angelegt.length === 1 && angelegt[0].t === "Übungsblatt 5 abgeben" && angelegt[0].a.getHours() === 9 && angelegt[0].r.join() === "60", "Erinnerung: Termin mit Benachrichtigung 60 Minuten vorher");
ok(post({ was: "erinnerung", token: token(FB), titel: "Lernen", datum: "2026-11-21" }).ok && angelegt[1].ganz && angelegt[1].r.join() === "0", "Erinnerung ohne Uhrzeit: ganztägig");
ok(post({ was: "erinnerung", token: token(FB), titel: "x", datum: "morgen" }).fehler === "eingabe" && angelegt.length === 2, "Erinnerung mit falschem Datum: nichts angelegt");
const su = post({ was: "suche", token: token(FB), q: "Sitzung' or trashed = true or '" });
ok(su.ok && su.treffer[0].pfad === "Studium › FD1 Literaturdidaktik" && !/'[^']*'[^']*' or trashed = true/.test(ctx.__suche.replace(/contains '[^']*'/g, "")), "Suche in Drive › Studium, Anführungszeichen können die Abfrage nicht aufbrechen");
// Abgaben (ab 5.21): Moodle-Aufgaben mit Fälligkeit und Abgabestatus, eigene Fristen, Abhaken auf allen Geräten
const props = new Map(), moodleAufrufe = [];
let moodleKaputt = false;
ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => { if (String(v).length > 9216) throw new Error("Eigenschaft zu groß"); props.set(k, String(v)); } }) };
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
        { id: 101, cmid: 501, name: "Aufgabe 3: Diagnostik &amp; Beratung", duedate: sek(tagIn(15)), allowsubmissionsfromdate: sek(tagIn(2)) },
        { id: 102, cmid: 502, name: "Aufgabe 2", duedate: sek(tagIn(-6)) }, { id: 103, cmid: 503, name: "Ohne Frist", duedate: 0 }, { id: 104, cmid: 504, name: "Uralt", duedate: sek(tagIn(-90)) }] },
      { ...sb2, assignments: [{ id: 201, cmid: 601, name: "Aufgabe 3 abgeben", duedate: sek(tagIn(8)) }] }] }
    : fn === "mod_assign_get_submission_status" ? { lastattempt: { submission: { status: pl.assignid === "102" ? "submitted" : "new" } } }
    : { exception: "x", errorcode: "unbekannt" };
  return { getContentText: () => JSON.stringify(j) };
} };
props.set("MOODLE_TOKEN", "moodle-test");
post({ was: "tag", token: token(FB) });
ok(JSON.parse(props.get("ABGABEN_EIGENE")).length === vm.runInContext("FRISTEN_START.length", ctx), "Abgaben: eigene Fristen beim ersten Mal aus der Liste der Vorlesungspläne");
props.set("ABGABEN_EIGENE", JSON.stringify([{ id: "f-sb1-a3", fach: "BW-A Sb1", titel: "Aufgabe 3", faellig: keyIn(14) }, { id: "f-fd1-a3", fach: "FD1 Literaturdidaktik", titel: "Abgabeaufgabe 3: Literarisches Lernziel", faellig: keyIn(22) },
  { id: "f-alt", fach: "BW-A", titel: "Längst vorbei", faellig: keyIn(-45) }]));
ctx.__cache.delete("abgaben-moodle"); moodleAufrufe.length = 0;
let ab = post({ was: "tag", token: token(FB) }).abgaben;
const idsVon = (a) => a.liste.map((x) => x.id).join();
ok(idsVon(ab) === "m102,m201,m101,f-fd1-a3", "Abgaben: Moodle und eigene Fristen nach Datum, ohne Frist, zu alt und doppelt bleiben weg (" + idsVon(ab) + ")");
const m101 = ab.liste.find((x) => x.id === "m101");
ok(m101.titel === "Aufgabe 3: Diagnostik & Beratung" && m101.fach === "BW-A Sb1" && /view\.php\?id=501$/.test(m101.url) && m101.ab && !m101.erledigt, "Abgaben: Moodle-Aufgabe mit Fach, Link, Freischaltung");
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

console.log(fehler ? `Google-Skript: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `Google-Skript: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
