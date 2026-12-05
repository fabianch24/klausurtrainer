// Test des OLAT-Abrufs auf GitHub (werkzeug/olat/abruf.mjs) mit nachgestelltem OLAT und nachgestellter Web-App. Kein Netz.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { formular, sitzung, lauf, uebungsName } from "../werkzeug/olat/abruf.mjs";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const O = "https://olat-ce.server.uni-frankfurt.de";
const tt = (n) => { const d = new Date(Date.now() - n * 864e5); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); };
// So sieht das Anmeldeformular von OLAT seit Ende 2026 aus (Wicket, gekürzt)
const LOGIN = `<html><body>HRZ-Login <form id="id18" method="post" action="/olat/login/;jsessionid=ABC?1-1.-loginForm-form"><div style="display:none"><input type="text" autocomplete="off"/><input type="submit" name="loginForm:form:fields:fields:2:field:btn" onclick=" var b=document.getElementById('ide'); return false;" /></div>
<input type="text" name="loginForm:form:fields:fields:0:field:container:inputContainer:field" value=""><input type="password" name="loginForm:form:fields:fields:1:field:container:inputContainer:field" value="">
<button type="button" onclick="x">Passwort anzeigen</button><button type="submit" name="loginForm:form:fields:fields:2:field:btn">Login</button></form> HRZ-Passwort</body></html>`;
const fm = formular(LOGIN);
ok(fm && fm.benutzer.endsWith("fields:0:field:container:inputContainer:field") && fm.passwort.endsWith("fields:1:field:container:inputContainer:field") && fm.knopf[0] === "loginForm:form:fields:fields:2:field:btn" && fm.aktion.startsWith("/olat/login/"), "Anmeldeformular erkannt (Benutzer, Passwort, Knopf)");

const KLASSISCH = `<form method="post" action="/olat/login/1%3A2%3A80%3A2%3A0%3Aofo_%3Afid/"><input type="hidden" name="dispatchuri" value=""><input type="hidden" name="dispatchevent" value=""><input type="text" name="o_fi81"><input type="password" name="o_fi82"><button type="button" name="o_fi83">Login</button><input type="submit" name="o_fi83" style="display:none"></form>`;
const fk = formular(KLASSISCH);
ok(fk && fk.benutzer === "o_fi81" && fk.passwort === "o_fi82" && fk.felder.find((x) => x[0] === "dispatchuri")[1] === "o_fi83" && fk.felder.find((x) => x[0] === "dispatchevent")[1] === "2", "Klassisches OpenOLAT-Formular: dispatchuri zeigt auf den Login-Knopf");
const KURS = "28928081926", P = "/olat/auth/RepositoryEntry/" + KURS;
const SEITEN = {
  [P]: String.raw`var t=[{"id":"id1","text":"<span>Einf&uuml;hrung Sprachwissenschaft<\/span>","parent":"#","li_attr":{"class":"node-st"}},{"id":"id555","text":"<span>Sitzung 9<\/span>","parent":"id1","li_attr":{"class":"node-bc"}}]`,
  [P + "/CourseNode/555"]: `<table><tr><td><a href="${P}/CourseNode/555/EV9_morphologie.pdf">x</a></td><td>am ${tt(1)} um 09:26 Uhr</td></tr><tr><td><a href="${P}/CourseNode/555/EV8_schon_da.pdf">x</a></td><td>am ${tt(2)} um 09:26 Uhr</td></tr></table>`,
};
let angemeldet = false, gesendet = null, abgemeldet = false;
const aufrufe = [];
const olat = async (url, opt) => {
  const u = new URL(url); aufrufe.push({ url: u.href, opt });
  const keks = (opt.headers.cookie || "").includes("JSESSIONID=s1");
  if (u.pathname === "/olat/dmz/") return new Response(LOGIN, { status: 200, headers: { "set-cookie": "JSESSIONID=s1; Path=/olat; Secure; HttpOnly" } });
  if (u.pathname.startsWith("/olat/login/") && opt.method === "POST") {
    gesendet = new URLSearchParams(opt.body);
    angemeldet = keks && gesendet.get(fm.benutzer) === "hrz-name" && gesendet.get(fm.passwort) === "geheim";
    return new Response("", { status: 302, headers: { location: "/olat/home" } });
  }
  if (u.pathname === "/olat/logout") { abgemeldet = true; angemeldet = false; return new Response("bye"); }
  if (!angemeldet || !keks) return new Response(LOGIN);
  if (u.pathname === "/olat/home") return new Response('<a href="/olat/logout">Abmelden</a>');
  if (u.pathname.endsWith(".pdf")) return new Response("PDF " + u.pathname.split("/").pop(), { headers: { "content-type": "application/pdf" } });
  return new Response(SEITEN[u.pathname] || "<html>leer</html>", { status: SEITEN[u.pathname] ? 200 : 404 });
};
const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), "olat-"));
fs.mkdirSync(path.join(wurzel, "werkzeug/olat-helfer"), { recursive: true }); fs.mkdirSync(path.join(wurzel, "vorlesungen"));
fs.copyFileSync(new URL("../werkzeug/olat-helfer/kern.js", import.meta.url), path.join(wurzel, "werkzeug/olat-helfer/kern.js"));
const abgelegt = [], meldungen = [], logs = [], moodleNeu = [], moodleAufrufe = [];
let moodleGueltig = true;
const webApp = async (K, body) => {
  if (body.was === "alle") return { ok: true, dateien: [{ pfad: "FW1 Sprachwissenschaft/Vorlesungen", name: "EV8_schon_da.pdf" }] };
  if (body.was === "olat-ablegen") { abgelegt.push(body); return { ok: true }; }
  if (body.was === "olat-meldung") { meldungen.push(body); return { ok: true }; }
  if (body.was === "moodle-stand") return { ok: true, gueltig: moodleGueltig };
  if (body.was === "moodle-zugang") { moodleNeu.push(body.wert); return { ok: true }; }
  throw new Error("unerwartet " + body.was);
};
const moodle = async (url, opt) => { moodleAufrufe.push({ url, opt }); const p = new URLSearchParams(opt.body); return new Response(JSON.stringify(p.get("username") === "hrz-name" && p.get("password") === "geheim" ? { token: "0123456789abcdef0123456789abcdef" } : { error: "x", errorcode: "invalidlogin" })); };
const K = (env) => ({ env: { OLAT_BENUTZER: "hrz-name", OLAT_PASSWORT: "geheim", ...env }, wurzel, webApp, sitzung: sitzung(olat), moodleHolen: moodle, log: (t) => logs.push(t) });

const r1 = await lauf(K({}));
ok(gesendet && gesendet.get(fm.knopf[0]) !== null, "Anmeldung schickt Benutzer, Passwort und Knopf an das Formular");
ok(r1.geladen === 1 && abgelegt.length === 1 && abgelegt[0].fach === "FW1 Sprachwissenschaft" && abgelegt[0].name === "EV9_morphologie.pdf" && Buffer.from(abgelegt[0].daten, "base64").toString() === "PDF EV9_morphologie.pdf", "Neue Datei geht mit Fach und Inhalt an die Web-App");
ok(r1.uebersprungen === 1, "Datei, die schon in Drive liegt (z. B. vom Helfer in Chrome), wird nicht doppelt abgelegt");
ok(abgemeldet, "Am Ende meldet sich der Abruf ab");
ok(aufrufe.every((a) => a.url.startsWith(O + "/")), "Nur Aufrufe an OLAT");
ok(aufrufe.filter((a) => a.opt.method === "POST").length === 1 && aufrufe.filter((a) => a.opt.body && String(a.opt.body).includes("geheim")).every((a) => a.url.startsWith(O + "/olat/login/")), "Das Passwort geht nur einmal und nur an das Anmeldeformular");
ok(!logs.join("\n").includes("geheim") && !logs.join("\n").includes("hrz-name"), "Zugang steht nicht im Protokoll");
const stand = JSON.parse(fs.readFileSync(path.join(wurzel, "vorlesungen/olat-stand.json"), "utf8"));
ok(Object.keys(stand.bekannt).length === 2 && stand.start && !JSON.stringify(stand).includes("geheim"), "Stand gespeichert, ohne Zugang");
abgelegt.length = 0;
const r2 = await lauf(K({}));
ok(r2.geladen === 0 && abgelegt.length === 0, "Zweiter Lauf: nichts doppelt");
const r3 = await lauf(K({ OLAT_PASSWORT: "falsch" }));
ok(r3.abgemeldet && meldungen.length === 1 && /OLAT_PASSWORT/.test(meldungen[0].text), "Falsches Passwort: Mail an Fabian, wie er es neu einträgt");
const vorPause = aufrufe.length;
const rp = await lauf(K({}));
ok(rp.pause && aufrufe.length === vorPause, "Nach abgelehnter Anmeldung: 20 Stunden keine neuen Versuche (HRZ-Konto schonen)");
const rd = await lauf(K({ GITHUB_EVENT_NAME: "workflow_dispatch" }));
ok(!rd.pause && !JSON.parse(fs.readFileSync(path.join(wurzel, "vorlesungen/olat-stand.json"), "utf8")).abgelehnt, "Von Hand gestartet: neuer Versuch, Erfolg hebt die Pause auf");
const r4 = await lauf(K({ OLAT_PASSWORT: "" }));
ok(r4.uebersprungen === true, "Ohne Geheimnisse wird übersprungen");
const r5 = await lauf({ ...K({}), sitzung: sitzung(async () => new Response("<html>Wartung</html>", { status: 503 })) });
ok(r5.nichtErreichbar && meldungen.length === 1, "OLAT in Wartung: keine Mail, nächster Lauf versucht es wieder");
ok(moodleAufrufe.length === 0, "Moodle-Zugang gültig: keine Anmeldung bei Moodle");
moodleGueltig = false;
await lauf(K({}));
ok(moodleNeu.join() === "0123456789abcdef0123456789abcdef" && moodleAufrufe.length === 1 && moodleAufrufe[0].url.endsWith("/moodle/login/token.php") && moodleAufrufe[0].opt.method === "POST", "Moodle-Zugang abgelaufen: neues Token über die App-Anmeldung, geht an das Skript");
ok(!logs.join("\n").includes("0123456789abcdef"), "Moodle-Token steht nicht im Protokoll");
let fremd = false;
try { await sitzung(async () => new Response("", { status: 302, headers: { location: "https://boese.example/klau" } }))(O + "/olat/home"); } catch (e) { fremd = /fremde Adresse/.test(e.message); }
ok(fremd, "Weiterleitung zu einer fremden Adresse wird nicht verfolgt (Cookies bleiben bei OLAT)");
// Mathe-Übungsblätter nach Fabians Muster (ab 05.12.2026), damit sie in G1 Arithmetik/Übungen landen
ok(uebungsName("G1 Arithmetik", "WiSe_26-27_G1_ÜB07_stud.pdf") === "07. Übung – Aufgabenblatt.pdf", "ÜB07_stud wird „07. Übung – Aufgabenblatt.pdf“");
ok(uebungsName("G1 Arithmetik", "WiSe_26-27_G1_ÜB07_Loesung.pdf") === "07. Übung – Lösungsskizze.pdf" && uebungsName("G1 Arithmetik", "ÜB07_Feedbackaufgabe.docx") === "07. Übung – Feedbackaufgabe.docx", "Lösung und Feedbackaufgabe");
ok(uebungsName("FW1 Sprachwissenschaft", "UEB07.pdf") === "UEB07.pdf" && uebungsName("G1 Arithmetik", "G1-A_WiSe26-27_V08_Halbschriftliches_Rechnen-online.pdf") === "G1-A_WiSe26-27_V08_Halbschriftliches_Rechnen-online.pdf", "Andere Fächer und Vorlesungen bleiben unverändert");
console.log(fehler ? `OLAT-Abruf: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `OLAT-Abruf: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
