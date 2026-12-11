/* ---------- Start ---------- */
const VERSION = "3.107.0";
S.db = ls.get("kb-db", null) || leereDb();
for (const k of ["uebungen", "vorlagen", "trainings", "koerper", "essen", "notizen"]) S.db[k] = S.db[k] || {};
if (S.db.plan === undefined) S.db.plan = null;
S.db.einst = { ...EINST_START, ...(S.db.einst || {}) };
S.aktiv = ls.get("kb-aktiv", null);
if (!window.__kb_test && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) document.documentElement.classList.add("bewegt");
document.documentElement.lang = S.db.einst.sprache || "de"; UEBUNGEN["sz-schraeg-skull"].name_en = "Incline EZ-Bar Skull Crusher";
Object.assign(UEBUNGEN["kabelcurl-einarmig"], { name_en: "Single-Arm Cable Curl", v: "curl", vt: "Kabel einarmig", vte: "Cable, single-arm", vh: 0 });
// iPhone (ab 3.6): Safari zeigt :active beim Antippen nur, wenn die Seite auf Berührungen hört
document.addEventListener("touchstart", () => {}, { passive: true });
ansichtWiederherstellen(); render(); tick();
einladungAusAdresse(); window.addEventListener("hashchange", einladungAusAdresse); // Freunde-Einladung …/#freund-<uid> (ab 3.7)
// Übungskatalog (ab 3.0): über 700 Übungen, Exercise data by RepDB (repdb.co). Die 50 eigenen Kennungen bleiben, ihre Namen und Muskeln auch.
fetch("katalog.json").then((r) => r.json()).then((j) => { for (const z of j.uebungen) { const e = Object.fromEntries(j.felder.map((n, i) => [n, z[i]])); if (!UEBUNGEN[e.id]) KATALOG[e.id] = { ...e, katalog: true }; else Object.assign(UEBUNGEN[e.id], { name_en: e.name_en, v: e.v, vt: e.vt, vte: e.vte, vh: e.vh, vn: e.vn, vne: e.vne, selten: e.selten }); }
  const roh = (id) => UEBUNGEN[id] || KATALOG[id]; // Varianten (ab 3.8): Hauptvariante zuerst, dann nach Gerät
  for (const u of [...Object.values(UEBUNGEN), ...Object.values(KATALOG)]) if (u.v && !u.aus) (VARIANTEN[u.v] = VARIANTEN[u.v] || []).push(u.id);
  for (const k in VARIANTEN) VARIANTEN[k].sort((a, b) => (roh(b).vh || 0) - (roh(a).vh || 0) || String(roh(a).vt).localeCompare(String(roh(b).vt), "de"));
  render(); }).catch(() => {});
// Firebase vorladen, damit sich das Google-Fenster noch im Tippen öffnet. War die Person angemeldet, gleich abgleichen.
if (!window.__kb_test) {
  const laden = () => fbLaden().catch(() => {});
  if (ls.get("kb-angemeldet", false)) laden(); else if (window.requestIdleCallback) requestIdleCallback(laden, { timeout: 3000 }); else setTimeout(laden, 1500);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
document.addEventListener("visibilitychange", () => { wachHalten(); if (document.visibilityState === "visible") { tick(); if (S.nutzer && S.sync !== "laeuft") abgleich(); if (!window.__kb_test) updatePruefen(false); } });
if (!window.__kb_test) setTimeout(() => updatePruefen(false), 4000);
window.__kb = { S, FB, wochenRangliste, sprachVerstehen, importLesen, importUebung, uebung, essenPostVon, fotoDaten, essenMakrosSetzen, FOTOS, abgleich, renderLeise, aussehenSetzen, feedLaden, postVon, bildVerkleinern, gymStand, freundeLaden, gymBefreunden, einladungAusAdresse, render, zeige, rekorde, empfehlung, vorschlag, naechstesGewicht, standardBereich, mische, planErstellen, planRueckmeldung, PLAN_STANDARD, planMuskeln, planKg, planGewicht, planAenderungen, muskelnVon, scheibenFuer, gewichtTrend, arbeitsGewicht, bilder: BILDER }; // für die Tests

// Updates (ab 3.29, Fabian: „wenn es Updates gibt, muss man die App schließen und wieder öffnen, und teilweise kommt selbst dann nicht das neue Update“).
// Grund: Der Service Worker zeigt die Seite sofort aus dem Speicher und holt die neue erst im Hintergrund, man war also immer ein Öffnen hinterher.
// Jetzt fragt die App beim Öffnen, beim Zurückkehren, beim Herunterziehen und über „Nach Update suchen“ (Einstellungen) die Seite frisch ab.
// Gibt es eine neue Version, leert sie den Seitenspeicher und lädt neu (Trainings und Einstellungen liegen im Browser und bleiben).
// Automatisch nur, wenn gerade kein Blatt offen ist und niemand tippt, sonst erscheint ein Hinweis zum Antippen.
async function updatePruefen(sofort) {
  try {
    const r = await fetch("./?v=" + Date.now(), { cache: "no-store" }); if (!r.ok) return false;
    const m = (await r.text()).match(/const VERSION = "([^"]+)"/); if (!m || m[1] === VERSION) { if (sofort === "knopf") { S.hinweis = "Du hast die neueste Version (" + VERSION + ")."; render(); } return false; }
    S.neueVersion = m[1];
    if (sofort || (!S.dialog && !tipptGerade())) { await updateLaden(); return true; }
    S.hinweis = "Neue Version " + m[1] + " bereit. Zum Laden oben herunterziehen oder in den Einstellungen antippen."; renderLeise(); return true;
  } catch (e) { return false; }
}
async function updateLaden() {
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update().catch(() => {});
    if (window.caches) for (const k of await caches.keys()) if (k.startsWith("kraftbuch-") && k !== "kraftbuch-bilder-1") await caches.delete(k);
  } catch (e) { /* trotzdem neu laden */ }
  sichern(); location.reload();
}
