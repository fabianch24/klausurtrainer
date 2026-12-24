/* ---------- Verlauf wie in einer App (ab 7.2) ----------
   Fabian (24.12.2026): Beim Zurückwischen ruckelt die Seite, springt nach oben oder lädt neu, „so mehr wie eine App und nicht wie eine Website“.
   Jede geöffnete Seite ist ein echter Eintrag im Browser-Verlauf. Beim Wischen vom Rand zeigt das iPhone (Safari und App vom Home-Bildschirm)
   selbst ein Bild der vorigen Seite; WEG sagt, welche das ist, und popstate zeichnet genau diese an derselben Stelle, ohne eigene Bewegung dazu.
   Regeln, damit das hält:
   - pushState nur direkt im Tippen (nicht in setTimeout oder View Transition): Einträge ohne Berührung überspringt WebKit beim Wischen.
   - Der Browser stellt den Bildlauf nicht selbst her (scrollRestoration), das macht zeigeSeite().
   - Reiter wechseln legt nichts dazu, es geht zurück auf den ersten Eintrag. Zurück-Knopf und Wischen führen immer auf dieselbe Seite.
   art: "seite", "spiel" (Lektion, Test, Auswertung über der Seite) oder "blatt" (Blatt von unten). */
const WEG = [];
let wegNr = 0, wegWartet = 0, wegZiel = null;
const wegSchlange = [];
const seiteKey = (a) => [a.name, a.pid, a.mid, a.nr].map((x) => (x == null ? "" : x)).join("|");
const EBENE = { start: 0, tag: 0, ki: 0, erfolge: 0, pruefung: 1, suche: 1, profil: 1, freunde: 1, recap: 3, folien: 3, druck: 3 };
const ebene = (a) => (EBENE[a.name] == null ? 2 : EBENE[a.name]);
const wegSichern = () => { try { sessionStorage.setItem("kt-weg", JSON.stringify(WEG)); } catch (e) {} };
const wegOben = () => WEG[wegNr] || { art: "seite", a: S.ansicht };
function wegBrowser(los) { if (wegWartet) wegSchlange.push(los); else try { los(); } catch (e) {} }
function wegWeiter() { clearTimeout(wegWartet); wegWartet = 0; while (!wegWartet && wegSchlange.length) try { wegSchlange.shift()(); } catch (e) {} }
function wegDazu(e) { WEG.length = wegNr + 1; WEG.push(e); const n = ++wegNr; wegSichern(); wegBrowser(() => history.pushState({ kt: n }, "")); }
function wegHier(e) { WEG[wegNr] = e; const n = wegNr; wegSichern(); wegBrowser(() => history.replaceState({ kt: n }, "")); }
function wegRunter(um, e) { // um Einträge zurück, dort e hinlegen; das popstate dazu ist unseres
  if (um <= 0) { if (e) wegHier(e); return; }
  wegNr -= um; if (e) WEG[wegNr] = e; const n = wegNr; wegSichern();
  wegBrowser(() => {
    const ist = history.state && history.state.kt; // wo der Browser wirklich steht: nie weiter zurück als bis in die App
    if (!(ist > n)) return history.replaceState({ kt: n }, "");
    wegWartet = setTimeout(wegWeiter, 700); wegSchlange.unshift(() => history.replaceState({ kt: n }, "")); history.go(n - ist);
  });
}
function wegStart() {
  try { history.scrollRestoration = "manual"; } catch (e) {}
  let alt = null; try { alt = JSON.parse(sessionStorage.getItem("kt-weg")); } catch (e) {}
  const n = history.state && history.state.kt;
  if (Array.isArray(alt) && alt[n] && alt[n].a && seiteKey(alt[n].a) === seiteKey(S.ansicht)) { // nach dem Neuladen im selben Fenster
    WEG.push(...alt); wegNr = n; if (alt[n].art !== "seite" && n > 0) wegRunter(1); return;
  }
  WEG.push({ art: "seite", a: S.ansicht }); wegBrowser(() => history.replaceState({ kt: 0 }, "", location.pathname + location.search));
}
// Die offene Seite ändert nur ihre Angaben (Bereich im Fach) oder wird durch eine andere ersetzt (Einladungslink)
function ansichtErsetzen(a) { S.ansicht = a; ls.set("kt-ansicht5", a); if (WEG.length) wegHier({ art: wegOben().art, a }); }
// Welche Seite kommt, und wie bewegt sie sich? Passt den Verlauf an und gibt die Richtung zurück.
function wegGehen(a) {
  let basis = wegNr; while (basis > 0 && WEG[basis].art !== "seite") basis--; // die Seite unter Lektion oder Blatt
  const jetztA = WEG[basis].a, ausSpiel = wegOben().art === "spiel" || (wegNr > 0 && WEG[wegNr - 1].art === "spiel"), e = { art: "seite", a };
  if (!ebene(a)) { const heim = WEG[0].a.name === a.name && basis > 0; wegRunter(wegNr, e); return ausSpiel ? "zu" : heim ? "zurueck" : "reiter"; }
  let j = basis; while (j >= 0 && !(WEG[j].art === "seite" && seiteKey(WEG[j].a) === seiteKey(a))) j--;
  if (j >= 0) { wegRunter(wegNr - j, e); return ausSpiel ? "zu" : j < basis ? "zurueck" : "reiter"; }
  if (ebene(a) < ebene(jetztA) || (a.name === jetztA.name && a.pid === jetztA.pid)) { // Elternseite oder Nachbar (nächste Vorlesung): ersetzt die Seite
    wegRunter(wegNr - basis, e); return ausSpiel ? "zu" : ebene(a) < ebene(jetztA) ? "zurueck" : "reiter";
  }
  if (wegNr > basis) wegRunter(wegNr - basis - 1, e); else wegDazu(e);
  return "vor";
}
// Lektion, Test und Blatt liegen als eigener Eintrag über der Seite: Wischen schließt sie.
function wegSpiel() {
  if (!S.bildlaufAus && !S.ergebnis) bildlaufMerken();
  S.bildlaufAus = true; // während und nach einer Lektion gilt der Stand vom Start der Lektion
  const o = wegOben(), e = { art: "spiel", a: S.ansicht };
  if (o.art === "spiel") return; if (o.art === "blatt") wegHier(e); else wegDazu(e);
}
function wegBlatt() { if (wegOben().art !== "blatt") wegDazu({ art: "blatt", a: S.ansicht }); }
// erst nach dem Tippen: Öffnet derselbe Knopf gleich eine Seite, nimmt sie den Platz des Blatts ein
function wegBlattZu() { setTimeout(() => { if (!BLATT && wegNr > 0 && wegOben().art === "blatt") wegRunter(1); }, 0); }

window.addEventListener("popstate", (ev) => {
  if (wegWartet) return wegWeiter(); // unser eigenes history.go
  const n = ev.state && ev.state.kt; if (n == null || !WEG[n] || n === wegNr) return;
  const von = wegNr, blatt = wegOben().art === "blatt"; wegNr = n; wegSichern();
  uebergangFertig(); menueZu(); blattZu(true, true);
  if (blatt && n === von - 1) return; // nur das Blatt war offen, die Seite darunter steht schon richtig
  const z = (wegZiel = { a: WEG[n].a, still: true });
  if (n < von && S.lektion) lektionPause(); else if (S.klausur) testPause();
  else if (n < von && !S.ergebnis) { const b = document.querySelector("[data-k=zurueck]"); if (b && b.auf) b.auf(); } // räumt auch Spiele auf
  if (wegZiel === z) geh(z.a.name, z.a);
});
// Als App vom Home-Bildschirm frisch auf einer Unterseite gestartet: Es gibt noch keinen Verlauf, also auch keine Geste vom System.
(() => {
  const app = (window.navigator && navigator.standalone) || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  let x0 = null, y0 = 0, t0 = 0;
  document.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = app && !wegNr && e.touches.length === 1 && t.clientX < 28 ? t.clientX : null; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  document.addEventListener("touchend", (e) => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0); x0 = null;
    if (dx > 70 && dy < dx * 0.6 && Date.now() - t0 < 900) { const b = document.querySelector("[data-k=zurueck]"); if (MENUE) menueZu(true); else if (b) b.click(); } }, { passive: true });
})();

/* ---------- Bildlaufstand je Seite (ab 5.56, ab 7.2 auch über Neustarts) ----------
   Das iPhone beendet Apps im Hintergrund oft. Beim nächsten Öffnen am selben Tag steht die Seite wieder an derselben Stelle. */
const STELLE_STUNDEN = 12;
let BILDLAUF = {};
const bildlaufKey = (a) => seiteKey(a) + "|" + (a.reiter || "") + (a.name === "recap" && S.opt.mitlesen ? "|folien" : "");
const klappen = () => [...$app.querySelectorAll("details")];
const klappStand = () => klappen().map((d) => (d.open ? 1 : 0)).join("");
function klappenHerstellen(stand) { const l = klappen(); if (stand && stand.length === l.length) l.forEach((d, i) => { const an = stand[i] === "1"; if (d.open !== an) d.open = an; }); }
function bildlaufMerken() { if (S.ansicht) BILDLAUF[bildlaufKey(S.ansicht)] = { y: Math.round(window.scrollY), k: klappStand() }; }
function bildlaufHerstellen(b) { if (b) klappenHerstellen(b.k); window.scrollTo(0, b ? b.y : 0); }
function stelleSichern() { if (!S.index || !WEG.length) return; if (!imSpiel() && !S.ergebnis && !S.bildlaufAus) bildlaufMerken(); ls.set("kt-stelle", { t: Date.now(), m: BILDLAUF }); }
function stelleLaden() { const x = ls.get("kt-stelle", null); if (x && x.m && Date.now() - x.t < STELLE_STUNDEN * 3600000) BILDLAUF = x.m; }
window.addEventListener("pagehide", stelleSichern);

/* ---------- Leise neu zeichnen (ab 7.2) ----------
   Abgleich, „Mein Tag“ und Folien melden sich im Hintergrund. Das darf man nicht sehen: nie unter dem Finger oder beim Scrollen,
   ohne Auftritts-Bewegung, aufgeklappte Teile bleiben offen, und was oben im Bild steht, bleibt dort, auch wenn darüber etwas dazukommt. */
let leise = false, leiseUhr = 0, finger = 0, gerollt = 0;
for (const n of ["touchstart", "touchend", "touchcancel"]) document.addEventListener(n, (e) => { finger = e.touches.length ? Date.now() : 0; }, { passive: true, capture: true });
window.addEventListener("scroll", () => { gerollt = Date.now(); }, { passive: true });
function renderWennRuhig() {
  if (imSpiel() || S.ergebnis) return;
  clearTimeout(leiseUhr);
  if (uebergang || (finger && Date.now() - finger < 8000) || Date.now() - gerollt < 160) { leiseUhr = setTimeout(renderWennRuhig, 180); return; }
  const y = window.scrollY, unten = $kopf ? $kopf.getBoundingClientRect().bottom : 0, stand = klappStand();
  let anker = null;
  if (y > 0) for (const el of $app.querySelectorAll("[data-k]")) { const r = el.getBoundingClientRect(); if (r.height && r.height < innerHeight && r.bottom > unten + 8) { anker = { k: el.dataset.k, top: r.top }; break; } }
  leise = true; try { render(); } finally { leise = false; }
  klappenHerstellen(stand);
  if (!anker) return;
  if (window.scrollY !== y) window.scrollTo(0, y);
  const neu = [...$app.querySelectorAll("[data-k]")].find((el) => el.dataset.k === anker.k), um = neu ? Math.round(neu.getBoundingClientRect().top - anker.top) : 0;
  if (um) window.scrollBy(0, um);
}
