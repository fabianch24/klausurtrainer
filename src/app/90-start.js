document.documentElement.lang = document.documentElement.lang || "de"; // für Silbentrennung (hyphens: auto)
/* ---------- Start ---------- */
window.__kt = { S, render, veraltet: () => { letzterAbgleich = 0; }, profil: () => profilVeroeffentlichen(), kiBereichFuer, grafikAusText }; // nur für Tests
// Layout-Prüfung (tests/layout_qa.js): jede Aufgabe und jede Seite einzeln zeigen. Nur aktiv, wenn der Test window.__kt_test setzt.
if (window.__kt_test) Object.assign(window.__kt, {
  geh,
  zeigeAufgabe: (id) => { S.lektion = null; S.ergebnis = null; starteLektion({ pid: (S.index.pruefungen || [])[0].id, titel: "Layout", art: "test", schritte: [schritt(id)] }); },
  zeigePaare: (ids) => { S.lektion = null; S.ergebnis = null; starteLektion({ pid: (S.index.pruefungen || [])[0].id, titel: "Layout", art: "test", schritte: [paarSchritt(ids)] }); },
  levelUp: (n) => { S.levelUp = n; render(); },
  lektionSchritte, standPruefung, // Melden (tests/praktisch_test.js)
  aufNeues: () => aufNeuesPruefen(true),
  gd: { gdMerge, gdOrdnen, gdTeile, gdFachFarben, gdVorlesung }, // Gedächtnis-Ordnung (tests/test5.js)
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
