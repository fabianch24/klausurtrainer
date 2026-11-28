// Studium-Helfer · Chrome-Erweiterung auf Fabians PC (Quelle: werkzeug/olat-helfer im Repository).
// Alle 3 Stunden, beim Start von Chrome, nach der Anmeldung bei OLAT oder Moodle und per Klick auf das Symbol:
// 1. neue Dateien aus den OLAT-Kursen in den Download-Ordner von Chrome laden (Studium/Eingang/<Fach>/).
//    Google Drive für Desktop bringt sie von dort in die Cloud. Moodle-Dateien holt das Google-Skript „Studium-Abruf“.
// 2. den Moodle-Zugang dieses Skripts frisch halten (moodle.js, ab 1.1).
// 3. ab 1.3 die OLAT-Sitzung wach halten (alle 15 Minuten ein Abruf der Startseite, solange Chrome läuft). Grund: OLAT meldet nach
//    einiger Zeit ohne Aktivität ab, der Abgleich alle 3 Stunden fand deshalb meist nur „bitte anmelden“ vor (so fehlte Mathe-Übung 6).
//    Ist OLAT länger als 12 Stunden abgemeldet, kommt einmal am Tag eine Mitteilung von Chrome.
importScripts("kern.js", "moodle.js");
const ALARM = "olat-abgleich", OLAT = "https://olat-ce.server.uni-frankfurt.de/olat/";
const WACH = "olat-wach", ABGEMELDET_MELDEN_H = 12;
const planen = () => { chrome.alarms.create(ALARM, { delayInMinutes: 2, periodInMinutes: 180 }); chrome.alarms.create(WACH, { delayInMinutes: 15, periodInMinutes: 15 }); };
const zeit = () => new Date().toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
let laeuft = false;

function laden(d, ziel) {
  return new Promise((ok, nein) => chrome.downloads.download({ url: d.href, filename: ziel, conflictAction: "uniquify", saveAs: false }, (id) => {
    const f = chrome.runtime.lastError;
    if (f || !id) nein(new Error((f && f.message) || "Download abgelehnt")); else ok(id);
  }));
}

async function olat() {
  const s = await chrome.storage.local.get(["bekannt", "start"]);
  const stand = { bekannt: s.bekannt || {}, start: s.start || null };
  const b = await OlatKern.abgleich(stand, laden);
  if (b.abgemeldet) {
    await abgemeldet();
    return { badge: "!", rot: true, text: "Bitte bei OLAT anmelden. Danach holt der Helfer neue Dateien von selbst." };
  }
  await chrome.storage.local.remove("abgemeldetSeit");
  const zeile = zeit() + " · " + b.neu.length + " neu · " + b.gesehen + " Dateien geprüft" + (b.fehler.length ? " · " + b.fehler.length + " Fehler" : "");
  await chrome.storage.local.set({ bekannt: stand.bekannt, start: stand.start, abgemeldet: false, letzter: zeile, fehler: b.fehler.slice(0, 20) });
  return { badge: b.neu.length ? String(b.neu.length) : "", rot: false, text: zeile + (b.neu.length ? "\nNeu: " + b.neu.slice(0, 8).join(", ") : "") };
}

// Abgemeldet merken (seit wann) und nach ABGEMELDET_MELDEN_H Stunden höchstens einmal am Tag eine Mitteilung zeigen (ab 1.3)
async function abgemeldet() {
  const s = await chrome.storage.local.get(["abgemeldetSeit", "gemeldet"]), jetzt = Date.now(), seit = s.abgemeldetSeit || jetzt;
  await chrome.storage.local.set({ abgemeldet: true, abgemeldetSeit: seit, letzter: zeit() + " · nicht bei OLAT angemeldet" });
  if (jetzt - seit >= ABGEMELDET_MELDEN_H * 36e5 && (!s.gemeldet || jetzt - s.gemeldet >= 24 * 36e5) && chrome.notifications) {
    await chrome.storage.local.set({ gemeldet: jetzt });
    chrome.notifications.create("olat-anmelden", { type: "basic", iconUrl: "symbol.png", title: "Studium-Helfer: bitte bei OLAT anmelden",
      message: "Seit " + new Date(seit).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) + " kommen keine neuen OLAT-Dateien (Sprachwissenschaft, Arithmetik, Ästhetische Bildung). Klicken öffnet OLAT.", priority: 1 });
  }
}
// Sitzung wach halten: nur wenn die letzte Prüfung angemeldet war, sonst gibt es nichts zu halten
async function wachHalten() {
  const s = await chrome.storage.local.get("abgemeldet");
  if (s.abgemeldet || laeuft) return;
  try { if (!(await OlatKern.anmeldung())) { await abgemeldet(); await zeigen({ badge: "!", rot: true, text: "Bitte bei OLAT anmelden. Danach holt der Helfer neue Dateien von selbst." }); } }
  catch (e) { /* offline oder OLAT gerade nicht erreichbar: beim nächsten Mal wieder */ }
}

// Symbol: Zahl = neue OLAT-Dateien, ! = bitte bei OLAT anmelden, M = bitte bei Moodle anmelden, ? = Fehler
async function zeigen(o, m) {
  const s = await chrome.storage.local.get(["olatAnzeige", "moodleAnzeige"]);
  o = o || s.olatAnzeige || { badge: "", rot: false, text: "noch nicht geprüft" };
  m = m || s.moodleAnzeige || { zustand: "", text: "noch nicht geprüft" };
  await chrome.storage.local.set({ olatAnzeige: o, moodleAnzeige: m });
  const anmelden = m.zustand === "anmelden";
  await chrome.action.setBadgeBackgroundColor({ color: o.rot || anmelden ? "#b3261e" : "#1a73e8" });
  await chrome.action.setBadgeText({ text: (o.badge + (anmelden ? "M" : "")).slice(0, 4) });
  await chrome.action.setTitle({ title: "Studium-Helfer\nOLAT: " + o.text + "\nMoodle: " + m.text + "\nKlicken = jetzt abrufen" });
}

async function lauf(nurMoodle) {
  if (laeuft) return;
  laeuft = true;
  try {
    let o = null;
    if (!nurMoodle) {
      await chrome.action.setBadgeText({ text: "…" });
      try { o = await olat(); } catch (e) { o = { badge: "?", rot: true, text: "Fehler: " + e }; }
    }
    const m = await MoodleHelfer.pruefen();
    await zeigen(o, { zustand: m.zustand, text: zeit() + " · " + m.text });
  } catch (e) {
    await chrome.action.setBadgeText({ text: "?" });
    await chrome.action.setTitle({ title: "Studium-Helfer\nFehler: " + e });
  } finally {
    laeuft = false;
  }
}

chrome.runtime.onInstalled.addListener(() => { planen(); lauf(); });
chrome.runtime.onStartup.addListener(() => { planen(); lauf(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) lauf(); else if (a.name === WACH) wachHalten(); });
if (chrome.notifications) chrome.notifications.onClicked.addListener((id) => { if (id === "olat-anmelden") { chrome.tabs.create({ url: OLAT }); chrome.notifications.clear(id); } });
chrome.action.onClicked.addListener(() => lauf());
// Nach der Anmeldung bei OLAT oder Moodle sofort nachholen, was liegen geblieben ist (Moodle: nicht auf den Anmeldeseiten selbst).
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== "complete" || !tab.url) return;
  if (tab.url.startsWith(OLAT)) {
    const s = await chrome.storage.local.get("abgemeldet");
    if (s.abgemeldet) lauf();
  } else if (tab.url.startsWith(MoodleHelfer.MOODLE) && !/\/(login|auth)\//.test(tab.url)) {
    const s = await chrome.storage.local.get("moodleAnzeige");
    if (s.moodleAnzeige && s.moodleAnzeige.zustand === "anmelden") lauf(true);
  }
});
