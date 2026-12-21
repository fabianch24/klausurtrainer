document.documentElement.lang = document.documentElement.lang || "de"; // für Silbentrennung (hyphens: auto)
/* ---------- Start ---------- */
window.__kt = { S, render, veraltet: () => { letzterAbgleich = 0; }, profil: () => profilVeroeffentlichen(), kiBereichFuer, grafikAusText, blitzPool, spielKey, pruefung, planNummern, planSucheRoh }; // nur für Tests
// Layout-Prüfung (tests/layout_qa.js): jede Aufgabe und jede Seite einzeln zeigen. Nur aktiv, wenn der Test window.__kt_test setzt.
if (window.__kt_test) Object.assign(window.__kt, {
  geh,
  zeigeAufgabe: (id) => { S.lektion = null; S.ergebnis = null; starteLektion({ pid: (S.index.pruefungen || [])[0].id, titel: "Layout", art: "test", schritte: [schritt(id)] }); },
  zeigePaare: (ids) => { S.lektion = null; S.ergebnis = null; starteLektion({ pid: (S.index.pruefungen || [])[0].id, titel: "Layout", art: "test", schritte: [paarSchritt(ids)] }); },
  levelUp: (n) => { S.levelUp = n; render(); },
  lektionSchritte, standPruefung, // Melden (tests/praktisch_test.js)
  aufNeues: () => aufNeuesPruefen(true),
  lernpaket: lernpaketText,
  ki: { kiSchwaechen, kiBuchen, kiOhneMarken }, // Üben mit der KI (tests/test5.js)
  stimme: { stimmeText, stimmeTeile, KI_KRITIK }, // Vorlesen und Korrektur-Schutz (tests/test5.js, ab 5.30)
});
(async () => {
  setzeThema();
  try { await laden(); }
  catch (e) { $app.replaceChildren(h("div", { class: "blatt stapel" }, h("p", { class: "fehler" }, "Die Lerndaten konnten nicht geladen werden. Bist du online?"), knopf("Neu laden", () => location.reload(), "neu-laden"))); return; }
  const lokal = ls.get("kt-prog", null), profil = ls.get("kt-profil", null);
  if (lokal) S.prog = mergeProg(leer(), lokal);
  if (profil) S.profil = mergeProfil(leerProfil(), profil);
  if (S.ansicht && S.ansicht.pid && !pruefung(S.ansicht.pid)) S.ansicht = { name: "start" };
  einladungAusAdresse();
  if (BEWEGT && !BEWEGUNG_AUS.matches) auftrittAb = performance.now(); // Eröffnung: die Bausteine tauchen nacheinander auf
  render();
  offlineHilfe();
  await initSpeicher();
})();
// Offline-Hilfe (sw.js, nur auf der Website über https): Die App startet dann auch ohne Netz mit dem zuletzt geladenen Stand.
// Online kommen Seite und Lerndaten trotzdem immer zuerst aus dem Netz (siehe src/website.py).
function offlineHilfe() {
  if (!("serviceWorker" in navigator) || location.protocol !== "https:" || window.claude) return;
  setTimeout(() => navigator.serviceWorker.register("sw.js").catch(() => {}), 1500);
}
// Herunterziehen = aktualisieren (auch auf dem iPhone): holt die neueste App-Version und lädt neu.
// Greift nur ganz oben auf der Seite und nicht in Eingabefeldern oder in Bereichen, die selbst scrollen.
(function herunterziehen() {
  const SCHWELLE = 80;
  let y0 = null, zug = 0, balken = null;
  const imScrollbereich = (el) => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollTop > 0) return true; return false; };
  const zeige = (px) => {
    if (!balken) {
      balken = document.createElement("div");
      balken.setAttribute("aria-hidden", "true");
      balken.style.cssText = "position:fixed;left:50%;top:0;z-index:99999;transform:translate(-50%,-100%);padding:6px 14px;border-radius:0 0 14px 14px;background:#0071E3;color:#fff;font:600 13px system-ui,sans-serif;pointer-events:none;transition:transform .15s";
      document.body.appendChild(balken);
    }
    balken.textContent = px >= SCHWELLE ? "Loslassen zum Aktualisieren" : "Zum Aktualisieren ziehen";
    balken.style.transform = "translate(-50%," + (Math.min(px, 120) / 2) + "px)";
  };
  const weg = () => { if (balken) { balken.remove(); balken = null; } };
  const neuLaden = async () => {
    if (balken) balken.textContent = "Aktualisiere …";
    try {
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await Promise.race([reg.update(), new Promise((ok) => setTimeout(ok, 4000))]);
    } catch (e) { /* offline: trotzdem neu laden */ }
    location.reload();
  };
  addEventListener("touchstart", (e) => {
    const t = e.target;
    const feld = t.closest && t.closest("input,textarea,select,[contenteditable=true]");
    y0 = e.touches.length === 1 && (document.scrollingElement || document.documentElement).scrollTop <= 0 && !feld && !imScrollbereich(t) ? e.touches[0].clientY : null;
    zug = 0;
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (y0 === null) return;
    zug = e.touches[0].clientY - y0;
    if (zug <= 0 || (document.scrollingElement || document.documentElement).scrollTop > 0) { weg(); if (zug <= 0) y0 = null; return; }
    zeige(zug);
  }, { passive: true });
  addEventListener("touchend", () => {
    const ok = y0 !== null && zug >= SCHWELLE;
    y0 = null;
    if (ok) neuLaden(); else weg();
  }, { passive: true });
  addEventListener("touchcancel", () => { y0 = null; weg(); }, { passive: true });
})();
