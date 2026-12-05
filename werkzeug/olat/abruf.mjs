// OLAT-Abruf ohne PC (ab 5.65, Fabian 05.12.2026: „mir ist wichtig, dass ich nicht immer auf dem PC sein muss“).
// Läuft im GitHub-Ablauf „Neue Vorlesungen“. Meldet sich mit Fabians HRZ-Zugang bei OLAT an (wie Studo: das normale
// Anmeldeformular von OLAT), sucht mit derselben Logik wie der Studium-Helfer (werkzeug/olat-helfer/kern.js) neue Dateien und
// legt sie über die Web-App des Google-Skripts in Drive › Claude › Studium › Claude › Eingang › <Fach> ab.
// Sicherheit: Benutzername und Passwort kommen nur aus den GitHub-Geheimnissen OLAT_BENUTZER und OLAT_PASSWORT (verschlüsselt,
// nur in diesem einen Schritt gesetzt). Sie werden nirgends gespeichert, nicht protokolliert und nur an das Anmeldeformular von
// olat-ce.server.uni-frankfurt.de geschickt. Nur lesend: lädt Seiten und Dateien, reicht nichts ein. Am Ende meldet er sich ab.
// Stand (welche Dateien schon da sind): vorlesungen/olat-stand.json (nur Kurs, Ordner, Dateiname, Datum).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OLAT = "https://olat-ce.server.uni-frankfurt.de";
const GROESSE = 35 * 1024 * 1024; // größere Dateien bleiben in OLAT (Web-App-Grenze)

// Fetch mit eigenem Cookie-Speicher, nur für OLAT. Weiterleitungen werden selbst verfolgt, damit jedes Cookie ankommt.
export function sitzung(holen = fetch) {
  const kekse = new Map();
  const merke = (r) => {
    const liste = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [r.headers.get("set-cookie")].filter(Boolean);
    for (const z of liste) { const [paar] = z.split(";"); const i = paar.indexOf("="); if (i > 0) kekse.set(paar.slice(0, i).trim(), paar.slice(i + 1).trim()); }
  };
  async function f(url, opt = {}) {
    let adresse = new URL(url, OLAT).href, o = { ...opt };
    for (let i = 0; i < 10; i++) {
      if (new URL(adresse).origin !== OLAT) throw new Error("fremde Adresse"); // Zugang und Cookies gehen nur an OLAT
      const headers = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36", "accept-language": "de-DE,de;q=0.9", ...(o.headers || {}) };
      if (kekse.size) headers.cookie = [...kekse].map(([k, v]) => k + "=" + v).join("; ");
      const r = await holen(adresse, { method: o.method || "GET", body: o.body, headers, redirect: "manual", signal: AbortSignal.timeout(60000) });
      merke(r);
      if (process.env.OLAT_DIAGNOSE) { const sc = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : []; console.log("[diagnose] " + (o.method || "GET") + " " + new URL(adresse).pathname.replace(/;jsessionid=[^/?]*/i, ";jsid").slice(0, 50) + (new URL(adresse).search ? "?…" : "") + " > " + r.status + (r.headers.get("location") ? " nach " + r.headers.get("location").replace(/https:\/\/[^/]+/, "").replace(/;jsessionid=[^/?]*/i, ";jsid").replace(/\?.*/, "?…").slice(0, 60) : "") + " · Cookies gesetzt: " + sc.map((c) => c.split("=")[0] + "(" + ((/path=([^;]*)/i.exec(c) || [])[1] || "") + ")").join(",") + " · gesendet: " + [...kekse.keys()].join(",")); }
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
        adresse = new URL(r.headers.get("location"), adresse).href;
        // Neue Sitzung nur in der Adresse (;jsessionid=…, z. B. nach der Anmeldung): als Cookie übernehmen, sonst gilt die alte, abgemeldete Sitzung
        const sid = /;jsessionid=([^/?#;]+)/i.exec(adresse);
        if (sid) { kekse.set("JSESSIONID", sid[1]); adresse = adresse.replace(/;jsessionid=[^/?#;]+/i, ""); }
        (f.weg || (f.weg = [])).push(r.status + " " + new URL(adresse).pathname.slice(0, 60) + (sid ? " (neue Sitzung)" : ""));
        if (r.status !== 307 && r.status !== 308) o = { headers: o.headers }; // nach POST mit GET weiter
        continue;
      }
      return Object.assign(r, { adresse });
    }
    throw new Error("zu viele Weiterleitungen");
  }
  return f;
}

const attr = (tag, name) => { const m = new RegExp("\\s" + name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)')", "i").exec(tag); return m ? (m[2] ?? m[3]).replace(/&amp;/g, "&") : null; };
// Anmeldeformular von OLAT (Wicket, Felder „…fields:0…“ = HRZ-Login, „…fields:1…“ = HRZ-Passwort)
export function formular(html) {
  for (const m of html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)) {
    const form = m[0], kopf = /<form\b[^>]*>/i.exec(form)[0];
    if (!/type\s*=\s*["']password["']/i.test(form)) continue;
    const felder = [], tags = [...form.matchAll(/<(input|button)\b[^>]*>/gi)].map((x) => x[0]);
    let benutzer = null, passwort = null, knopf = null;
    for (const t of tags) {
      const name = attr(t, "name"), typ = (attr(t, "type") || "text").toLowerCase();
      if (!name) continue;
      if (typ === "password") passwort = name;
      else if (typ === "text" || typ === "email") { if (!benutzer) benutzer = name; }
      else if (typ === "submit") { if (!knopf) knopf = [name, attr(t, "value") || ""]; }
      else if (typ === "hidden") felder.push([name, attr(t, "value") || ""]);
    }
    // Klassische OpenOLAT-Formulare (o_fi…): Das Absenden setzt per JavaScript dispatchuri auf den Knopf und dispatchevent auf 2 (Klick)
    if (knopf && felder.some(([k]) => k === "dispatchuri")) for (const x of felder) { if (x[0] === "dispatchuri") x[1] = knopf[0]; if (x[0] === "dispatchevent") x[1] = "2"; }
    if (benutzer && passwort) return { aktion: attr(kopf, "action") || "", benutzer, passwort, knopf, felder };
  }
  return null;
}
// Adresse des AJAX-Aufrufs, den Wicket für den Login-Knopf registriert ("sc" = Name des Knopfs)
export function wicketAjax(html, knopf) {
  for (const m of html.matchAll(/Wicket\.Ajax\.ajax\(\{"u":"([^"]+)"([^]{0,400}?)"sc":"([^"]+)"/g)) if (m[3] === knopf && !/"u":"/.test(m[2])) return m[1].replace(/\\\//g, "/").replace(/&amp;/g, "&");
  return null;
}
export const angemeldet = (html) => /Abmelden|Logout/.test(html) && !/HRZ-Passwort|name="dmzloginform|o_login_form/i.test(html);

export async function anmelden(f, benutzer, passwort) {
  let seite = await f("/olat/dmz/"), html = await seite.text(), r = seite, antwort = html, fm = null, felder = 0, runden = 0, weg = [];
  if (angemeldet(html)) return true;
  // OLAT zeigt nach dem ersten Absenden manchmal eine zweite Anmeldeseite („OLAT Anmeldung über LDAP“). Dann diese ausfüllen (höchstens 3 Formulare).
  for (let runde = 0; runde < 3; runde++) {
    fm = formular(html);
    if (!fm) { if (runde === 0) throw new Error("Anmeldeformular nicht gefunden (OLAT geändert oder Wartung)"); break; }
    const daten = new URLSearchParams();
    for (const [k, v] of fm.felder) daten.append(k, v);
    daten.append(fm.benutzer, benutzer); daten.append(fm.passwort, passwort);
    if (fm.knopf) daten.append(fm.knopf[0], fm.knopf[1]);
    felder = fm.felder.length + (fm.knopf ? 1 : 0);
    // Die neue OLAT-Oberfläche (Wicket) meldet im Browser per AJAX an: POST an die Adresse des Login-Knopfs, Antwort <redirect>.
    // Ein gewöhnliches Absenden landet dagegen in der alten Ansicht ohne gültige Sitzung (beobachtet am 05.12.2026).
    const aj = fm.knopf && wicketAjax(html, fm.knopf[0]);
    if (aj) {
      daten.set(fm.knopf[0], "1");
      r = await f(new URL(aj, seite.adresse).href, { method: "POST", body: daten.toString(), headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8", "wicket-ajax": "true", "wicket-ajax-baseurl": new URL(seite.adresse).pathname.replace(/^\/olat\//, "") + new URL(seite.adresse).search, "x-requested-with": "XMLHttpRequest", accept: "text/xml, application/xml", referer: seite.adresse } });
      const xml = await r.text(), ziel = /<redirect>\s*<!\[CDATA\[([^\]]+)\]\]>/i.exec(xml) || /<redirect>([^<]+)</i.exec(xml);
      if (process.env.OLAT_DIAGNOSE) console.log("[diagnose] AJAX-Antwort: " + r.status + " · Weiterleitung " + !!ziel + " · " + text(xml.replace(/<!\[CDATA\[|\]\]>/g, " ")).slice(0, 200));
      if (ziel) { r = await f(new URL(ziel[1].replace(/&amp;/g, "&"), r.adresse).href); antwort = html = await r.text(); seite = r; }
      else { antwort = html = xml; }
    } else {
      r = await f(new URL(fm.aktion || seite.adresse, seite.adresse).href, { method: "POST", body: daten.toString(), headers: { "content-type": "application/x-www-form-urlencoded", referer: seite.adresse } });
      antwort = html = await r.text(); seite = r;
    }
    runden = runde + 1;
    if (runde === 0 && process.env.OLAT_DIAGNOSE) { // nur im Ablauf „OLAT-Anmeldung prüfen“: was zeigt OLAT nach dem ersten Absenden? (ohne Zugang)
      const roh = html.replace(new RegExp(benutzer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), "<B>").replace(new RegExp(passwort.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), "<P>");
      console.log("[diagnose] Weiterleitungen: " + (f.weg || []).join(" > "));
      console.log("[diagnose] Skripte: " + [...roh.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((t) => /location|submit|o_ffEvent|auth|dmz|redirect/i.test(t)).map((t) => t.replace(/\s+/g, " ").slice(0, 300)).join(" ||| ").slice(0, 1500));
      console.log("[diagnose] Meta/Links: " + (roh.match(/<meta[^>]*refresh[^>]*>|href="[^"]*(auth|dmz|login)[^"]*"/gi) || []).slice(0, 10).join(" "));
      console.log("[diagnose] Eingaben mit Wert: " + (roh.match(/<input\b[^>]*value="[^"]+"[^>]*>/gi) || []).map((t) => t.replace(/value="([^"]{0,6})[^"]*"/, 'value="$1…"')).join(" ").slice(0, 800));
      console.log("[diagnose] Text: " + text(roh).slice(0, 600));
    }
    weg.push((fm.benutzer.startsWith("loginForm") ? "W" : "K") + ">" + r.status + " " + new URL(r.adresse).pathname.replace(/[0-9]{6,}/g, "#").slice(0, 50) + " pw:" + (html.match(/type\s*=\s*["']password/gi) || []).length + " lf:" + (html.match(/loginForm:form/g) || []).length);
    // Fehlermeldung von OLAT (falsches Passwort): nicht noch einmal schicken, sonst droht eine Sperre
    if (angemeldet(html) || /ungültig|invalid|class="[^"]*(o_error|o_warning|alert-danger)[^"]*"[^>]*>[^<]*\S/i.test(text(html))) break;
    // Nach der Anmeldung zeigt OLAT dem Abruf oft die „alte Ansicht“ (klassisches OpenOLAT). Der Knopf „Zurück zur Kursoberfläche“
    // (cid:switchLink) wechselt in die neue Oberfläche, die kern.js versteht. Das Passwort wird dafür nicht noch einmal geschickt.
    const wechsel = /href="([^"]*cid(?:%3A|:)switchLink[^"]*)"/i.exec(html);
    if (wechsel) { const w = await f(new URL(wechsel[1].replace(/&amp;/g, "&"), seite.adresse).href); html = antwort = await w.text(); seite = r = w; }
    if (angemeldet(await (await f("/olat/home")).text())) return true;
    if (process.env.OLAT_DIAGNOSE) { const hm = await (await f("/olat/home")).text(); console.log("[diagnose] Home: " + text(hm).slice(0, 700) + " ### Links: " + (hm.match(/href="[^"]*cid(?:%3A|:)[A-Za-z.]+[^"]*"/gi) || []).map((x) => x.replace(/.*cid(?:%3A|:)/i, "").replace(/[/"].*/, "")).join(",").slice(0, 400)); }
    if (process.env.OLAT_DIAGNOSE) { const k = await (await f("/olat/auth/RepositoryEntry/28928081926")).text(); console.log("[diagnose] Runde " + (runde + 1) + (wechsel ? " (nach Wechsel)" : "") + ": Kursseite " + ((/<title[^>]*>([^<]*)/i.exec(k) || [])[1] || "").trim().slice(0, 60) + " · Kursmenü " + /node-bc/.test(k) + " · Anmeldeformular " + /type\s*=\s*["']password/i.test(k) + " · Abmelden " + /Abmelden|Logout/.test(k)); }
    if (wechsel) break;
  }
  const home = await (await f("/olat/home")).text();
  if (angemeldet(home)) return true;
  // Hinweis fürs Protokoll, ohne Zugang: Antwortcode, Pfad und die Meldung von OLAT (z. B. „Benutzername oder Passwort falsch“)
  const meldung = [...new Set(text(antwort).match(/[^.!?]{0,80}(Passwort|Benutzer|Login|ungültig|falsch|gesperrt|Cookie|Session|Sitzung|abgelaufen)[^.!?]{0,80}[.!?]?/gi) || [])]
    .filter((x) => !x.includes(benutzer) && !x.includes(passwort)).slice(0, 4).join(" | ");
  anmelden.hinweis = "HTTP " + r.status + " " + new URL(r.adresse).pathname.replace(/;.*/, "") + " · Weg: " + weg.join(" | ") + " · Runden " + runden + " · Felder " + felder + " · Fehlerfeld: " + ((/class="[^"]*(o_error|o_warning|alert-danger)[^"]*"[^>]*>([^<]{0,120})/i.exec(antwort) || [])[2] || "-") + " · Formulare: " + [...antwort.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].map((m) => (attr(/<form\b[^>]*>/i.exec(m[0])[0], "action") || "").split(/[;?]/)[0] + "[" + [...m[0].matchAll(/<(?:input|button|select)\b[^>]*>/gi)].map((t) => (attr(t[0], "type") || "") + ":" + (attr(t[0], "name") || "").replace(/^.*:(fields:\d+).*$/, "$1")).join(",") + "]").join(" ") + " · " + (meldung || "keine Meldung");
  return false;
}
const text = (html) => String(html || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");

// kern.js des Studium-Helfers laden, mit unserer Sitzung statt der Browser-Anmeldung
export function kern(f, wurzel) {
  const g = {}, code = fs.readFileSync(path.join(wurzel, "werkzeug/olat-helfer/kern.js"), "utf8");
  new Function("self", "fetch", code)(g, (url, opt) => f(url, { ...opt, credentials: undefined }));
  return g.OlatKern;
}

// Moodle-Zugang des Google-Skripts erneuern (ab 5.65, Fabian: derselbe HRZ-Login gilt auch für Moodle). Ist das Token abgelaufen, holt
// dieser Schritt über die offizielle App-Anmeldung von Moodle (login/token.php, wie die Moodle-App) ein neues und gibt es an das Skript.
// Vorher ging das nur über den Studium-Helfer in Chrome am PC. Zugang und Token stehen in keinem Protokoll.
const MOODLE = "https://moodle.studiumdigitale.uni-frankfurt.de/moodle";
export async function moodleZugang(K) {
  const { env, webApp, log } = K, holen = K.moodleHolen || fetch;
  const stand = await webApp(K, { was: "moodle-stand" });
  if (stand.gueltig !== false) { log("[moodle] Zugang " + (stand.gueltig ? "gültig" : "nicht prüfbar (Moodle nicht erreichbar)") + "."); return stand.gueltig ? "gueltig" : "offen"; }
  const body = new URLSearchParams({ username: env.OLAT_BENUTZER, password: env.OLAT_PASSWORT, service: "moodle_mobile_app" }).toString();
  const r = await holen(MOODLE + "/login/token.php", { method: "POST", body, headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "error", signal: AbortSignal.timeout(60000) });
  let j = {}; try { j = await r.json(); } catch (e) { /* unten */ }
  if (!/^[0-9a-f]{32}$/i.test(j.token || "")) { log("[moodle] Neuer Zugang ging nicht (" + (j.errorcode || "HTTP " + r.status) + "). Der nächste Lauf versucht es wieder."); return "abgelehnt"; }
  await webApp(K, { was: "moodle-zugang", wert: j.token });
  log("[moodle] Zugang war abgelaufen und ist erneuert.");
  return "erneuert";
}

export async function lauf(K) {
  const { env, wurzel, webApp, log } = K;
  const ausgabe = (k, v) => { if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, k + "=" + v + "\n"); };
  if (!env.OLAT_BENUTZER || !env.OLAT_PASSWORT) { log("[olat] Kein Zugang eingetragen (Geheimnisse OLAT_BENUTZER und OLAT_PASSWORT), übersprungen."); return { uebersprungen: true }; }
  try { await moodleZugang(K); } catch (e) { log("[moodle] Prüfen ging nicht: " + e.message); }
  const standPfad = path.join(wurzel, "vorlesungen", "olat-stand.json");
  const stand = fs.existsSync(standPfad) ? JSON.parse(fs.readFileSync(standPfad, "utf8")) : { bekannt: {}, start: null };
  const vorher = JSON.stringify(stand);
  // Nach einer abgelehnten Anmeldung 20 Stunden Pause (von Hand gestartete Läufe ausgenommen), damit falsche Zugangsdaten das HRZ-Konto nicht sperren
  if (stand.abgelehnt && Date.now() - Date.parse(stand.abgelehnt) < 20 * 36e5 && env.GITHUB_EVENT_NAME !== "workflow_dispatch") {
    log("[olat] Letzte Anmeldung wurde abgelehnt (" + stand.abgelehnt.slice(0, 16) + "), Pause bis 20 Stunden danach."); return { pause: true };
  }
  const f = K.sitzung || sitzung();
  let ok;
  try { ok = await anmelden(f, env.OLAT_BENUTZER, env.OLAT_PASSWORT); }
  catch (e) { // OLAT nicht erreichbar oder in Wartung (dienstags 8:30–10:30): keine Mail, nächster Lauf versucht es wieder
    log("[olat] OLAT nicht erreichbar oder in Wartung: " + e.message); ausgabe("fehler", "olat"); return { abgemeldet: true, nichtErreichbar: true };
  }
  if (!ok) {
    log("[olat] Anmeldung abgelehnt. Passwort geändert oder Konto gesperrt? " + (anmelden.hinweis || ""));
    try { await webApp(K, { was: "olat-meldung", text: "Der OLAT-Abruf auf GitHub konnte sich nicht anmelden. Wenn du dein HRZ-Passwort geändert hast, trag es auf GitHub neu ein: github.com/fabianch24/klausurtrainer › Settings › Secrets and variables › Actions › OLAT_PASSWORT." }); } catch (e) { /* Meldung ist nur ein Zusatz */ }
    stand.abgelehnt = new Date().toISOString();
    fs.writeFileSync(standPfad, JSON.stringify(stand, null, 1) + "\n"); ausgabe("zustand", "1");
    ausgabe("fehler", "anmeldung");
    return { abgemeldet: true };
  }
  log("[olat] Angemeldet.");
  delete stand.abgelehnt;
  // Schon in Drive? (Dateiname irgendwo im Fach, auch unter Claude/Literatur/<Fach> oder Claude/Material/<Fach>)
  let inDrive = new Set();
  try { inDrive = new Set((await webApp(K, { was: "alle" })).dateien.map((d) => (d.pfad.split("/").find((t) => !/^(Claude|Eingang|Literatur|Material|Abgabe-Hinweise)$/.test(t)) || "") + "|" + d.name.toLowerCase())); }
  catch (e) { log("[olat] Drive-Liste nicht verfügbar (" + e.message + "), lade ohne Abgleich."); }
  const OK = kern(f, wurzel);
  let geladen = 0, uebersprungen = 0;
  const b = await OK.abgleich(stand, async (d, ziel) => {
    const i = ziel.indexOf("/"), fach = ziel.slice(0, i), name = ziel.slice(i + 1);
    if (!/\(neue Fassung\)/.test(name) && inDrive.has(fach + "|" + name.toLowerCase())) { uebersprungen++; return; }
    const r = await f(d.href);
    const typ = r.headers.get("content-type") || "", daten = Buffer.from(await r.arrayBuffer());
    if (r.status !== 200) throw new Error("HTTP " + r.status);
    if (/text\/html/i.test(typ) && !/\.html?$/i.test(name)) throw new Error("OLAT gab eine Seite statt der Datei (abgemeldet?)");
    if (daten.length > GROESSE) throw new Error("zu groß (" + Math.round(daten.length / 1048576) + " MB), bitte in OLAT ansehen");
    await webApp(K, { was: "olat-ablegen", fach, name, daten: daten.toString("base64") });
    geladen++;
  });
  try { await f("/olat/logout"); } catch (e) { /* Sitzung läuft ohnehin ab */ }
  if (b.abgemeldet) { log("[olat] Während des Abrufs abgemeldet."); ausgabe("fehler", "abgemeldet"); return b; }
  for (const x of b.neu) log("[olat] neu: " + x);
  for (const x of b.fehler) log("[olat] Fehler: " + x);
  log(`[olat] ${b.gesehen} Dateien gesehen, ${geladen} nach Drive gelegt, ${uebersprungen} lagen schon in Drive.`);
  if (JSON.stringify(stand) !== vorher) { fs.writeFileSync(standPfad, JSON.stringify(stand, null, 1) + "\n"); ausgabe("zustand", "1"); }
  ausgabe("neu", geladen ? "1" : "0");
  return { ...b, geladen, uebersprungen };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { webApp } = await import("../vorlesung/neu.mjs");
  const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  if (!process.env.STUDIUM_URL) { console.log("[olat] STUDIUM_URL fehlt"); process.exit(2); }
  if (process.argv.includes("--pruefen")) { // nur Anmeldung prüfen (Ablauf „OLAT-Anmeldung prüfen“), nichts wird abgelegt
    const f = sitzung(); let ok = false;
    try { ok = await anmelden(f, process.env.OLAT_BENUTZER || "", process.env.OLAT_PASSWORT || ""); } catch (e) { console.log("[olat] " + e.message); }
    console.log("[olat] Anmeldung " + (ok ? "klappt." : "klappt nicht. " + (anmelden.hinweis || "")));
    if (process.env.OLAT_DIAGNOSE) { // Schnittstelle (REST) mit demselben Zugang? Nur Antwortcodes
      const basis = "Basic " + Buffer.from((process.env.OLAT_BENUTZER || "") + ":" + (process.env.OLAT_PASSWORT || "")).toString("base64");
      for (const p of ["/olat/restapi/api/version", "/olat/restapi/users/me", "/olat/restapi/repo/courses/28928081926", "/olat/restapi/repo/entries/28928081926"]) {
        try { const r = await fetch(OLAT + p, { headers: { authorization: basis, accept: "application/json" }, redirect: "manual" }); const t = await r.text(); console.log("[diagnose] REST " + p + " > " + r.status + " " + (r.headers.get("x-olat-token") ? "mit Token " : "") + t.replace(/\s+/g, " ").replace(/<[^>]+>/g, " ").slice(0, 120)); } catch (e) { console.log("[diagnose] REST " + p + " > " + e.message); }
      }
    }
    if (ok && process.env.OLAT_DIAGNOSE) { // Wo liegen die Mathe-Übungsblätter? Kursmenü von Arithmetik mit allen Knoten, Kurse und Gruppen (nur Titel und Nummern)
      const OK = kern(f, path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."));
      const kurs = await (await f("/olat/auth/RepositoryEntry/28278849536")).text();
      for (const m of kurs.matchAll(/"id":"id(\d+)","text":"((?:[^"\\]|\\.)*)"([^{}]*?)"li_attr":\{"class":"([^"]*)"\}/g)) {
        let n = 0; try { n = (await OK.dateien("28278849536", m[1])).length; } catch (e) { n = "Fehler"; }
        console.log("[diagnose] G1-Knoten " + m[1] + " · " + text(m[2].replace(/\\\//g, "/")).slice(0, 70) + " · " + m[4] + " · Dateien " + n);
      }
      for (const kn of ["1730259939005725009", "1730259939005590009"]) { // ÜB06, ÜB07: wie sehen Aufgaben-Bausteine aus?
        const h = await (await f("/olat/auth/RepositoryEntry/28278849536/CourseNode/" + kn)).text();
        console.log("[diagnose] TA " + kn + " Links: " + [...new Set((h.match(/(?:href|src|data-[a-z]+)="[^"]{4,300}"/gi) || []).filter((x) => /\.(pdf|docx?|zip)|download|\/m\/|mapper|CourseNode|cid(%3A|:)/i.test(x)))].join(" ").slice(0, 2500));
        console.log("[diagnose] TA " + kn + " Text: " + text(h).replace(/.*?(ÜB0|&Uuml;B0|Aufgabe)/, "$1").slice(0, 1500));
      }
    }
    if (ok) await f("/olat/logout").catch(() => {});
    process.exit(ok ? 0 : 1);
  }
  const e = await lauf({ env: process.env, wurzel, webApp, holen: fetch, log: (t) => console.log(t) });
  process.exit(e.abgemeldet && !e.nichtErreichbar ? 1 : 0);
}
