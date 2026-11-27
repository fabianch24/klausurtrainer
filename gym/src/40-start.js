/* ---------- Start ---------- */
const VERSION = "2.7";
S.db = ls.get("kb-db", null) || leereDb();
for (const k of ["uebungen", "vorlagen", "trainings", "koerper"]) S.db[k] = S.db[k] || {};
if (S.db.plan === undefined) S.db.plan = null;
S.db.einst = { ...EINST_START, ...(S.db.einst || {}) };
S.aktiv = ls.get("kb-aktiv", null);
if (!window.__kb_test && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) document.documentElement.classList.add("bewegt");
// Körpergewicht aus Apple Health: Ein Kurzbefehl öffnet …/#gewicht=81,4 (ab 2.7)
const gewichtAusAdresse = /^#gewicht=([\d.,]+)/.exec(location.hash);
if (gewichtAusAdresse) { try { history.replaceState(null, "", "#fortschritt"); } catch (e) {} setTimeout(() => gewichtEintragen(decodeURIComponent(gewichtAusAdresse[1])), 0); }
ansichtWiederherstellen(); render(); tick();
// Firebase vorladen, damit sich das Google-Fenster noch im Tippen öffnet. War die Person angemeldet, gleich abgleichen.
if (!window.__kb_test) {
  const laden = () => fbLaden().catch(() => {});
  if (ls.get("kb-angemeldet", false)) laden(); else if (window.requestIdleCallback) requestIdleCallback(laden, { timeout: 3000 }); else setTimeout(laden, 1500);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { tick(); if (S.nutzer && S.sync !== "laeuft") abgleich(); } });
window.__kb = { S, render, zeige, rekorde, empfehlung, vorschlag, mische, planErstellen, planMuskeln, muskelnVon, scheibenFuer, gewichtTrend, arbeitsGewicht, bilder: BILDER }; // für die Tests
