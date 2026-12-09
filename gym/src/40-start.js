/* ---------- Start ---------- */
const VERSION = "3.28";
S.db = ls.get("kb-db", null) || leereDb();
for (const k of ["uebungen", "vorlagen", "trainings", "koerper", "essen"]) S.db[k] = S.db[k] || {};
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
document.addEventListener("visibilitychange", () => { wachHalten(); if (document.visibilityState === "visible") { tick(); if (S.nutzer && S.sync !== "laeuft") abgleich(); } });
window.__kb = { S, FB, essenPostVon, fotoDaten, essenMakrosSetzen, FOTOS, abgleich, renderLeise, aussehenSetzen, feedLaden, postVon, bildVerkleinern, gymStand, freundeLaden, gymBefreunden, einladungAusAdresse, render, zeige, rekorde, empfehlung, vorschlag, naechstesGewicht, standardBereich, mische, planErstellen, planRueckmeldung, PLAN_STANDARD, planMuskeln, planKg, planGewicht, planAenderungen, muskelnVon, scheibenFuer, gewichtTrend, arbeitsGewicht, bilder: BILDER }; // für die Tests
