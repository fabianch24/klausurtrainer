// Studium-Helfer (OLAT) · Chrome-Erweiterung auf Fabians PC (Quelle: werkzeug/olat-helfer im Repository).
// Alle 3 Stunden, beim Start von Chrome, nach der Anmeldung bei OLAT und per Klick auf das Symbol:
// neue Dateien aus den OLAT-Kursen in den Download-Ordner von Chrome laden (Studium/Eingang/<Fach>/).
// Google Drive für Desktop bringt sie von dort in die Cloud. Moodle erledigt das Google-Skript „Studium-Abruf“.
importScripts("kern.js");
const ALARM = "olat-abgleich", OLAT = "https://olat-ce.server.uni-frankfurt.de/olat/";
const planen = () => chrome.alarms.create(ALARM, { delayInMinutes: 2, periodInMinutes: 180 });
let laeuft = false;

function laden(d, ziel) {
  return new Promise((ok, nein) => chrome.downloads.download({ url: d.href, filename: ziel, conflictAction: "uniquify", saveAs: false }, (id) => {
    const f = chrome.runtime.lastError;
    if (f || !id) nein(new Error((f && f.message) || "Download abgelehnt")); else ok(id);
  }));
}

async function lauf() {
  if (laeuft) return;
  laeuft = true;
  try {
    const s = await chrome.storage.local.get(["bekannt", "start"]);
    const stand = { bekannt: s.bekannt || {}, start: s.start || null };
    await chrome.action.setBadgeText({ text: "…" });
    const b = await OlatKern.abgleich(stand, laden);
    const zeit = new Date().toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
    if (b.abgemeldet) {
      await chrome.storage.local.set({ abgemeldet: true, letzter: zeit + " · nicht bei OLAT angemeldet" });
      await chrome.action.setBadgeBackgroundColor({ color: "#b3261e" });
      await chrome.action.setBadgeText({ text: "!" });
      await chrome.action.setTitle({ title: "Studium-Helfer (OLAT)\nBitte bei OLAT anmelden. Danach holt der Helfer neue Dateien von selbst." });
      return;
    }
    const zeile = zeit + " · " + b.neu.length + " neu · " + b.gesehen + " Dateien geprüft" + (b.fehler.length ? " · " + b.fehler.length + " Fehler" : "");
    await chrome.storage.local.set({ bekannt: stand.bekannt, start: stand.start, abgemeldet: false, letzter: zeile, fehler: b.fehler.slice(0, 20) });
    await chrome.action.setBadgeBackgroundColor({ color: "#1a73e8" });
    await chrome.action.setBadgeText({ text: b.neu.length ? String(b.neu.length) : "" });
    await chrome.action.setTitle({ title: "Studium-Helfer (OLAT)\n" + zeile + (b.neu.length ? "\nNeu: " + b.neu.slice(0, 8).join(", ") : "") + "\nKlicken = jetzt abrufen" });
  } catch (e) {
    await chrome.action.setBadgeText({ text: "?" });
    await chrome.action.setTitle({ title: "Studium-Helfer (OLAT)\nFehler: " + e });
  } finally {
    laeuft = false;
  }
}

chrome.runtime.onInstalled.addListener(() => { planen(); lauf(); });
chrome.runtime.onStartup.addListener(() => { planen(); lauf(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) lauf(); });
chrome.action.onClicked.addListener(() => lauf());
// Nach der Anmeldung bei OLAT sofort nachholen, was liegen geblieben ist.
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== "complete" || !tab.url || !tab.url.startsWith(OLAT)) return;
  const s = await chrome.storage.local.get("abgemeldet");
  if (s.abgemeldet) lauf();
});
