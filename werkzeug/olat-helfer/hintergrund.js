// Studium-Helfer · Chrome-Erweiterung auf Fabians PC (Quelle: werkzeug/olat-helfer im Repository).
// Alle 3 Stunden, beim Start von Chrome, nach der Anmeldung bei OLAT oder Moodle und per Klick auf das Symbol:
// 1. neue Dateien aus den OLAT-Kursen in den Download-Ordner von Chrome laden (Studium/Eingang/<Fach>/).
//    Google Drive für Desktop bringt sie von dort in die Cloud. Moodle-Dateien holt das Google-Skript „Studium-Abruf“.
// 2. den Moodle-Zugang dieses Skripts frisch halten (moodle.js, ab 1.1).
importScripts("kern.js", "moodle.js");
const ALARM = "olat-abgleich", OLAT = "https://olat-ce.server.uni-frankfurt.de/olat/";
const planen = () => chrome.alarms.create(ALARM, { delayInMinutes: 2, periodInMinutes: 180 });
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
    await chrome.storage.local.set({ abgemeldet: true, letzter: zeit() + " · nicht bei OLAT angemeldet" });
    return { badge: "!", rot: true, text: "Bitte bei OLAT anmelden. Danach holt der Helfer neue Dateien von selbst." };
  }
  const zeile = zeit() + " · " + b.neu.length + " neu · " + b.gesehen + " Dateien geprüft" + (b.fehler.length ? " · " + b.fehler.length + " Fehler" : "");
  await chrome.storage.local.set({ bekannt: stand.bekannt, start: stand.start, abgemeldet: false, letzter: zeile, fehler: b.fehler.slice(0, 20) });
  return { badge: b.neu.length ? String(b.neu.length) : "", rot: false, text: zeile + (b.neu.length ? "\nNeu: " + b.neu.slice(0, 8).join(", ") : "") };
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
chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) lauf(); });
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
