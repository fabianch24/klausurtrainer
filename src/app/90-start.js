document.documentElement.lang = document.documentElement.lang || "de"; // für Silbentrennung (hyphens: auto)
/* ---------- Start ---------- */
window.__kt = { S, veraltet: () => { letzterAbgleich = 0; }, profil: () => profilVeroeffentlichen(), kiBereichFuer, grafikAusText }; // nur für Tests
// Layout-Prüfung (tests/layout_qa.js): jede Aufgabe und jede Seite einzeln zeigen. Nur aktiv, wenn der Test window.__kt_test setzt.
if (window.__kt_test) Object.assign(window.__kt, {
  geh,
  zeigeAufgabe: (id) => { S.lektion = null; S.ergebnis = null; starteLektion({ pid: (S.index.pruefungen || [])[0].id, titel: "Layout", art: "test", schritte: [schritt(id)] }); },
  zeigePaare: (ids) => { S.lektion = null; S.ergebnis = null; starteLektion({ pid: (S.index.pruefungen || [])[0].id, titel: "Layout", art: "test", schritte: [paarSchritt(ids)] }); },
  levelUp: (n) => { S.levelUp = n; render(); },
});
(async () => {
  setzeThema();
  try { await laden(); }
  catch (e) { $app.replaceChildren(h("div", { class: "blatt" }, h("p", { class: "fehler" }, "Die Lerndaten konnten nicht geladen werden. Bitte lade die Seite neu."))); return; }
  const lokal = ls.get("kt-prog", null), profil = ls.get("kt-profil", null);
  if (lokal) S.prog = mergeProg(leer(), lokal);
  if (profil) S.profil = mergeProfil(leerProfil(), profil);
  if (S.ansicht && S.ansicht.pid && !pruefung(S.ansicht.pid)) S.ansicht = { name: "start" };
  einladungAusAdresse();
  render();
  await initSpeicher();
})();
