/* ---------- Start ---------- */
const VERSION = "1.1";
S.db = ls.get("kb-db", null) || leereDb();
for (const k of ["uebungen", "vorlagen", "trainings"]) S.db[k] = S.db[k] || {};
S.db.einst = { ...EINST_START, ...(S.db.einst || {}) };
S.aktiv = ls.get("kb-aktiv", null);
render(); tick();
// Firebase vorladen, damit sich das Google-Fenster noch im Tippen öffnet. War die Person angemeldet, gleich abgleichen.
if (!window.__kb_test) {
  const laden = () => fbLaden().catch(() => {});
  if (ls.get("kb-angemeldet", false)) laden(); else if (window.requestIdleCallback) requestIdleCallback(laden, { timeout: 3000 }); else setTimeout(laden, 1500);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { tick(); if (S.nutzer && S.sync !== "laeuft") abgleich(); } });
window.__kb = { S, render, zeige, rekorde, empfehlung, vorschlag, mische }; // für die Tests
