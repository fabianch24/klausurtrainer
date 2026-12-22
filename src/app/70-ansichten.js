/* ---------- Navigation und Rahmen ---------- */
const IN_CLAUDE = !!(window.claude && typeof window.claude.use === "function");
// Ab 5.56 (Fabian: nach dem Zurückgehen nicht wieder ganz oben): Bildlaufstand je Ansicht merken, auf Listen-Ansichten wiederherstellen.
const BILDLAUF = {}, BILDLAUF_ZURUECK = new Set(["start", "pruefung", "tag", "recap", "lernzettel", "suche"]);
const ansichtKey = (a) => JSON.stringify(a || {});
const bildlaufMerken = () => { if (S.ansicht) BILDLAUF[ansichtKey(S.ansicht)] = window.scrollY; };
function geh(name, extra) {
  const vorher = S.ansicht || {};
  if (!S.lektion && !S.ergebnis && !S.bildlaufAus) bildlaufMerken(); // während und nach einer Lektion gilt der Stand vom Start der Lektion
  S.bildlaufAus = false;
  S.ansicht = { name, ...(extra || {}) }; ls.set("kt-ansicht5", S.ansicht);
  S.ergebnis = null; S.offen = {};
  // Die angetippte Prüfungskachel wird zur Kopfkarte der Prüfung, beim Zurückgehen wieder zur Kachel.
  const kachel = (pid) => () => pid && $app.querySelector('[data-k="p-' + pid + '"]'), kopf = () => $app.querySelector(".pkopf");
  const held = name === "pruefung" && vorher.name === "start" ? { alt: kachel(S.ansicht.pid), neu: kopf }
    : vorher.name === "pruefung" && name === "start" ? { alt: kopf, neu: kachel(vorher.pid) } : null;
  const ziel = BILDLAUF_ZURUECK.has(name) ? BILDLAUF[ansichtKey(S.ansicht)] || 0 : 0;
  wechsel(() => { render(); window.scrollTo(0, ziel); zurueckFalleSetzen(); }, held);
}
// Zurück wie in einer App (ab 5.62, Fabian: „auf dem iPhone geht Wischen nach rechts zurück, kann man das in den Web-Apps einbauen?“):
// Auf Seiten mit Zurück-Knopf liegt ein Eintrag im Browser-Verlauf. Die Zurück-Geste des Systems (Safari-Wischen, Android-Zurück) drückt dann den
// Zurück-Knopf der App, statt die Seite zu verlassen. Als App vom Home-Bildschirm (dort gibt es keine Geste) wischt man vom linken Rand nach rechts.
let zurueckFalle = false;
function zurueckFalleSetzen() { if (!zurueckFalle && document.querySelector("[data-k=zurueck]")) { try { history.pushState({ kt: 1 }, ""); zurueckFalle = true; } catch (e) {} } }
window.addEventListener("popstate", () => { if (!zurueckFalle) return; zurueckFalle = false; const b = document.querySelector("[data-k=zurueck]"); if (b) b.click(); setTimeout(zurueckFalleSetzen, 80); });
(() => {
  const app = (window.navigator && navigator.standalone) || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  let x0 = null, y0 = 0, t0 = 0;
  document.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = app && e.touches.length === 1 && t.clientX < 28 ? t.clientX : null; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  document.addEventListener("touchend", (e) => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0); x0 = null;
    if (dx > 70 && dy < dx * 0.6 && Date.now() - t0 < 900) { const b = document.querySelector("[data-k=zurueck]"); if (b) b.click(); } }, { passive: true });
})();
// Bildschirmwechsel (ab 5.33): Mit View Transitions gleitet der neue Bildschirm herein und held (alt, neu) verwandelt
// ein Element ins andere. Ohne View Transitions tauchen die Bausteine nacheinander auf (.auftritt in stil.css).
// Bei „Bewegung reduzieren“ und in automatischen Tests (BEWEGT, 10-kern.js) sofort.
const BEWEGUNG_AUS = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
let auftrittAb = -1e9, auftrittUhr = 0;
function wechsel(aendern, held) {
  const vt = BEWEGT && !!document.startViewTransition && !BEWEGUNG_AUS.matches && !document.hidden;
  if (!vt) { if (BEWEGT && !BEWEGUNG_AUS.matches) auftrittAb = performance.now(); return aendern(); }
  const alt = held && held.alt(); let neu = null;
  if (alt) alt.style.viewTransitionName = "held";
  try {
    const t = document.startViewTransition(() => {
      if (alt) alt.style.viewTransitionName = "";
      aendern();
      neu = held && held.neu();
      if (alt && neu && neu.getBoundingClientRect().top < innerHeight) neu.style.viewTransitionName = "held"; else neu = null;
    });
    t.ready.catch(() => {});
    t.updateCallbackDone.catch((e) => console.error(e));
    t.finished.then(() => { if (neu) neu.style.viewTransitionName = ""; }, () => {});
  } catch (e) { if (alt) alt.style.viewTransitionName = ""; aendern(); }
}
const zurueck = (text, onclick) => h("button", { class: "zurueck", "data-k": "zurueck", onclick }, ic("chevron-l"), text);
const knopf = (text, onclick, k, cls, mehr) => h("button", { class: "knopf " + (cls || ""), "data-k": k, onclick, ...(mehr || {}) }, text);
function setzeOpt(patch) { Object.assign(S.opt, patch); ls.set("kt-opt", S.opt); setzeThema(); render(); }
function setzeThema() {
  if (IN_CLAUDE) return; // in Claude bestimmt die Umgebung hell oder dunkel
  const t = S.opt.thema, r = document.documentElement;
  if (t === "hell") r.setAttribute("data-theme", "light"); else if (t === "dunkel") r.setAttribute("data-theme", "dark"); else r.removeAttribute("data-theme");
}
function render() {
  if (!S.index) return;
  const fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
  const vollbild = !!(S.lektion || S.klausur || (S.ergebnis && S.ergebnis.art === "lektion") || (S.blitz && !S.blitz.vorbei && S.ansicht && S.ansicht.name === "blitz" && S.ansicht.pid === S.blitz.pid) || (S.sprint && !S.sprint.vorbei && S.ansicht && S.ansicht.name === "sprint" && S.ansicht.pid === S.sprint.pid) || (S.leiter && !S.leiter.vorbei && S.ansicht && S.ansicht.name === "leiter" && S.ansicht.pid === S.leiter.pid));
  document.body.classList.toggle("im-spiel", vollbild);
  clearInterval(tick);
  // Auftritt der Bausteine (siehe wechsel); wird währenddessen neu gezeichnet, laufen die Animationen an der gleichen Stelle weiter.
  const seit = performance.now() - auftrittAb; clearTimeout(auftrittUhr);
  $app.classList.toggle("auftritt", seit < 1100); $app.style.setProperty("--seit", Math.round(Math.max(0, seit)) + "ms");
  if (seit < 1100) auftrittUhr = setTimeout(() => $app.classList.remove("auftritt"), 1150 - seit);
  // Der Himmel nimmt die Farbe der offenen Prüfung an.
  if ($himmel) { const a = S.ansicht || {}, pid = (S.lektion || S.klausur || S.ergebnis || (["pruefung", "recap", "ueben", "test", "lernzettel", "blitz", "sprint", "leiter", "felder", "druck", "fehlerheft", "merkliste"].includes(a.name) ? a : {})).pid; $himmel.className = pid ? "fach-" + pid : ""; }
  if (S.lektion) return zeichneLektion();
  const zeige = (x) => $app.replaceChildren(...[x].flat(Infinity).filter(Boolean));
  if (S.klausur) { zeige(viewKlausur()); startTimer(); }
  else if (S.ergebnis) zeige(S.ergebnis.art === "klausur" ? viewKlausurErgebnis() : viewErgebnis());
  else {
    const a = S.ansicht || {}, p = a.pid && pruefung(a.pid);
    if (a.name === "pruefung" && p) zeige(viewPruefung(p));
    else if (a.name === "recap" && p && S.module[a.mid]) zeige(viewRecap(p, S.module[a.mid], a.nr, a.danach));
    else if (a.name === "lernzettel" && p && modsVon(p).length) zeige(viewLernzettel(p));
    else if (a.name === "ueben" && p) zeige(viewUeben(p));
    else if (a.name === "test" && p) zeige(viewTestStart(p));
    else if (a.name === "offen" && p) zeige(viewOffen(p));
    else if (a.name === "suche") zeige(viewSuche());
    else if (a.name === "blitz" && p) zeige(viewBlitz(p));
    else if (a.name === "leiter" && p) zeige(viewLeiter(p)); // ab 6.07
    else if (a.name === "felder" && p) zeige(viewFelder(p)); // ab 6.22
    else if (a.name === "druck" && p) zeige(viewDruck(p)); // ab 6.08
    else if (a.name === "sprint" && p) zeige(viewSprint(p));
    else if (a.name === "fehlerheft" && p) zeige(viewFehlerheft(p));
    else if (a.name === "merkliste" && p) zeige(viewMerkliste(p)); // ab 6.13
    else if (a.name === "erfolge") zeige(viewErfolge());
    else if (a.name === "profil") zeige(viewProfil());
    else if (a.name === "freunde") zeige(viewFreunde());
    else if (a.name === "ki" && S.cloud) zeige(viewKi());
    else if (a.name === "tag" && tagSichtbar()) zeige(viewTag());
    else zeige(viewStart());
  }
  zeichneRahmen();
  if (S.levelUp && !S.klausur) zeigeLevelUp(); // nie mitten in Lektion (oben schon zurück) oder Test
  if (fokus) { const el = $app.querySelector('[data-k="' + fokus + '"]'); if (el) el.focus({ preventScroll: true }); }
}
function zeichneRahmen() {
  const se = serieStand(), lg = lage(), a = (S.ansicht || {}).name;
  $kopf.replaceChildren(h("div", { class: "innen" },
    h("button", { class: "marke", "data-k": "marke", onclick: () => geh("start"), "aria-label": "Zur Startseite" }, logo(), h("span", null, "Klausurtrainer")),
    h("div", { class: "status" },
      h("button", { class: "pille serie" + (se.heuteOk ? "" : " aus"), "data-k": "serie", onclick: () => geh("erfolge"), title: se.heuteOk ? "Serie, heute schon gelernt" : "Serie, heute noch offen", "aria-label": "Serie: " + mehrzahl(se.serie, "Tag", "Tage") }, ic("flamme"), se.serie),
      h("button", { class: "pille xp", "data-k": "xp-heute", onclick: () => geh("erfolge"), title: "XP heute und Tagesziel", "aria-label": lg.heute + " von " + lg.ziel + " XP heute" }, ic("blitz"), lg.heute + "/" + lg.ziel))));
  // ab 5.66: „Mein Tag“ als eigener Reiter (Fabian: „Mein Tag als eigenen Reiter für mich“), nur wo Mein Tag sichtbar ist
  const meinTag = typeof tagSichtbar === "function" && tagSichtbar();
  const reiter = [["start", "Lernen", "buch", ["start", "pruefung", "recap", "ueben", "test", "lernzettel", "suche", "blitz", "sprint", "leiter", "felder", "druck", "fehlerheft", "merkliste"].concat(meinTag ? [] : ["tag"])], meinTag ? ["tag", "Mein Tag", "kalender", ["tag"]] : null, kiSichtbar() ? ["ki", "KI", "chat", ["ki"]] : null, ["erfolge", "Erfolge", "pokal", ["erfolge"]], ["freunde", "Freunde", "freunde", ["freunde"]], ["profil", "Profil", "person", ["profil"]]].filter(Boolean);
  // Bewegung wie im Kraftbuch (ab 5.66): Symbol gibt beim Tippen nach und hüpft, wenn der Reiter wechselt (nur beim Wechsel, nicht bei jedem Neuzeichnen)
  const aktiv = (reiter.find(([, , , namen]) => namen.includes(a || "start")) || [])[0], gewechselt = aktiv !== zeichneRahmen.zuletzt; zeichneRahmen.zuletzt = aktiv;
  $tabs.replaceChildren(h("div", { class: "innen" + (reiter.length > 4 ? " fuenf" : "") + (reiter.length > 5 ? " sechs" : ""), style: "--n:" + reiter.length }, reiter.map(([ziel, text, icon, namen]) =>
    h("button", { class: "tab" + (gewechselt && ziel === aktiv && !S.ergebnis ? " neu" : ""), "data-k": "nav-" + ziel, "aria-current": namen.includes(a || "start") && !S.ergebnis ? "page" : null, onclick: () => geh(ziel) },
      namen.includes(a || "start") && !S.ergebnis ? h("span", { class: "tab-pille", "aria-hidden": "true" }) : null, ic(icon), text))));
}
const fachKlasse = (p) => "fach-" + p.id;
// Verständliche Namen: Abkürzungen wie FD1 oder FW1 erscheinen nie allein, nur neben dem ausgeschriebenen Namen.
const pruefName = (p) => p.kurz;
function ring(wert, ziel, gross) {
  const r = 26, u = 2 * Math.PI * r, anteil = Math.min(1, ziel ? wert / ziel : 0);
  return h("div", { class: "ring" + (anteil >= 1 ? " voll" : ""), "data-k": "ziel-ring", role: "img", "aria-label": wert + " von " + ziel + " XP" },
    s("svg", { viewBox: "0 0 64 64" }, s("circle", { class: "spur", cx: 32, cy: 32, r }), s("circle", { class: "wert", cx: 32, cy: 32, r, "stroke-dasharray": u.toFixed(1), "stroke-dashoffset": (u * (1 - anteil)).toFixed(1) })),
    h("div", { class: "mitte" }, anteil >= 1 ? ic("check") : wert));
}
const leiste = (anteil, cls) => { const el = h("div", { class: "leiste " + (cls || "") }, h("i")); el.firstChild.style.width = Math.round(Math.min(1, anteil) * 100) + "%"; return el; };

/* ---------- Start ---------- */
function ziel() { // Was als Nächstes dran ist: [Prüfung, Art, Lektion]
  const p = aktivePruefung(); if (!p) return null;
  const st = standPruefung(p), next = naechsteLektion(p, ls.get("kt-mid", null));
  return { p, st, next };
}
function starteWiederholen(p) { starteLektion({ pid: p.id, titel: "Wiederholen", art: "wdh", schritte: wiederholSchritte(p), unter: p.kurz }); }
function viewStart() {
  const out = [], z = ziel(), lg = lage(), se = serieStand(), a = aktiveKlausur();
  if (a) out.push(h("div", { class: "blatt banner" },
    h("div", { class: "dehn stapel", style: "flex:1 1 200px;gap:2px" }, h("strong", null, "Angefangener Test"), h("span", { class: "klein leise" }, pruefung(a.pid).kurz + " · Aufgabe " + (a.idx + 1) + " von " + a.items.length)),
    knopf("Fortsetzen", () => { S.klausur = a; render(); }, "test-weiter", "klein"),
    knopf("Verwerfen", () => { ls.del("kt-aktiv"); render(); }, "test-weg", "klein zweit")));
  const neu = lg.xp === 0, geschafft = lg.heute >= lg.ziel;
  const kopfzeile = mitName(neu ? "Los geht's!" : geschafft ? "Tagesziel geschafft!" : se.heuteOk ? "Läuft bei dir." : se.serie > 0 ? "Halte deine Serie!" : "Bereit für heute?");
  const unterzeile = neu ? "Starte mit einer kurzen Lektion." : geschafft ? "Alles ab jetzt ist Bonus." : se.heuteOk ? "Noch " + (lg.ziel - lg.heute) + " XP bis zum Tagesziel." : se.serie > 0 ? "Eine Lektion reicht." : "Kurz anfangen ist besser als lange planen.";
  const cta = [];
  out.push(klausurTagKarte()); // ab 6.03: Vortag und Klausurtag ganz oben
  out.push(nameKarte(), sichtHinweis()); // ab 5.70 (Fabian): Mein Tag nur im eigenen Reiter, nicht mehr beim Lernen
  if (z) {
    const { p, st, next } = z;
    if (st.faellig > 0) cta.push(knopf(["Wiederholen", h("span", { class: "marker" }, st.faellig + " fällig")], () => starteWiederholen(p), "wdh-start", "gross breit"));
    if (next) cta.push(h("div", { class: "stapel", style: "gap:5px" },
      knopf(st.faellig > 0 ? "Weiter im Lernpfad" : neu ? "Erste Lektion starten" : "Weiterlernen", () => { ls.set("kt-mid", next.E.mid); startePfadLektion(p, next.E, next.l); }, "weiter", "gross breit " + (st.faellig > 0 ? "zweit" : "")),
      h("span", { class: "mini leise", style: "text-align:center" }, p.kurz + " · Vorlesung " + next.E.nr + ": " + next.E.titel + " · " + next.l.titel)));
    if (!st.faellig && !next) cta.push(knopf("Frei üben", () => geh("ueben", { pid: p.id }), "weiter", "gross breit"));
    const af = allesFaellig(); // ab 5.76: Fälliges aus mehreren Prüfungen gemischt
    if (af.je.length > 1) cta.push(knopf([ic("wdh"), "Alles Fällige mischen", h("span", { class: "marker" }, af.n)], () => starteAllesFaellig(p.id), "alles-faellig", "breit zweit"));
  }
  out.push(h("section", { class: "blatt heute" },
    figur(geschafft ? "jubel" : !se.heuteOk && se.serie > 0 ? "mut" : "froh"),
    h("div", { class: "stapel", style: "gap:4px" }, h("h1", null, kopfzeile), h("p", { class: "leise" }, unterzeile)),
    h("div", { class: "unten" },
      h("div", { class: "zielzeile" }, ring(lg.heute, lg.ziel),
        h("div", { class: "stapel dehn", style: "gap:2px" },
          h("span", { class: "fett" }, lg.heute + " von " + lg.ziel + " XP heute"),
          h("span", { class: "klein leise" }, [ic("flamme"), " ", mehrzahl(se.serie, "Tag", "Tage") + " Serie", se.joker ? [" · ", ic("schnee"), " " + mehrzahl(se.joker, "Joker", "Joker")] : null]))),
      cta)));
  out.push(fokusPauseKarte(), heuteDranKarte(), tagesfrageKarte(), neuKarte()); // ab 5.84 Tagespensum aller Prüfungen; ab 5.76 Neu-Karte nach dem großen Knopf
  // Woche
  const heute = heuteKey(), wt = (new Date(jetzt()).getDay() + 6) % 7, montag = tagDanach(heute, -wt);
  out.push(h("section", { class: "blatt flach" }, h("div", { class: "woche", "data-k": "woche" }, ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((name, i) => {
    const d = tagDanach(montag, i), ok = se.ok.has(d), eis = !!se.eis[d];
    return h("div", { class: "wtag" + (ok ? " ok" : eis ? " eis" : "") + (d === heute ? " heute" : ""), title: ok ? tagSumme(d) + " XP" : eis ? "Joker eingesetzt" : "" }, h("div", { class: "punkt" }, ok ? ic("flamme") : eis ? ic("schnee") : null), name);
  }))));
  // Tagesaufgabe
  const q = questHeute();
  out.push(h("section", { class: "blatt flach quest" + (q.fertig ? " fertig" : ""), "data-k": "quest" },
    h("div", { class: "ic-box" }, ic(q.fertig ? "check" : q.icon)),
    h("div", { class: "stapel dehn", style: "gap:5px;flex:1" },
      h("div", { class: "zeile", style: "justify-content:space-between;gap:6px" }, h("span", { class: "fett" }, "Tagesaufgabe: " + q.text), h("span", { class: "marker" + (q.fertig ? " gruen" : "") }, q.fertig ? "erledigt" : "+" + XP.quest + " XP")),
      leiste(q.wert / q.ziel, q.fertig ? "gruen" : ""))));
  // Prüfungen
  const ps = (S.index.pruefungen || []).slice().sort((x, y) => x.datum.localeCompare(y.datum));
  out.push(h("section", { class: "abschnitt" }, h("div", { class: "zeile", style: "justify-content:space-between;gap:8px" }, h("span", { class: "label" }, "Deine Prüfungen"),
    h("div", { class: "such-gruppe" }, fokusKnopf(), h("button", { class: "such-knopf", "data-k": "suche", onclick: () => geh("suche") }, ic("lupe"), "Im Stoff suchen"))), h("div", { class: "hefte" }, ps.map((p) => {
    const st = standPruefung(p), hat = modsVon(p).length > 0 && st.lekt > 0;
    const d = new Date(p.datum + "T12:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
    return h("button", { class: "heft " + fachKlasse(p), "data-k": "p-" + p.id, onclick: () => { ls.set("kt-pid", p.id); geh("pruefung", { pid: p.id }); } },
      h("div", { class: "etikett" }, h("span", { class: "name" }, p.titel + (p.code ? " (" + p.code + ")" : "")), h("div", { class: "zeile2" }, p.ohneKlausur ? h("span", null, "ohne Klausur") : [h("span", null, d), h("span", { class: "fett" }, bisText(p.datum))])),
      h("div", { class: "fuss" }, hat ? [leiste(st.anteil), proz(st.ok, st.n) + " %", st.faellig ? h("span", { class: "marker" }, st.faellig + " fällig") : null] : "Noch kein Stoff"));
  }))));
  if (S.cloud && !S.nutzer) out.push(kontoBox());
  out.push(fuss());
  return out;
}
function fuss() {
  const text = { konto: "Gespeichert in deinem Claude-Konto.", google: "Online gespeichert, auf allen Geräten mit deiner Anmeldung gleich.", laedt: "Lernstand wird geladen …", browser: IN_CLAUDE || !S.cloud ? "Gespeichert in diesem Browser." : "Ohne Anmeldung nur in diesem Browser gespeichert." }[S.speicher] || "";
  return h("div", { class: "fuss-info" }, h("span", null, text),
    S.speicherFehler ? h("span", { class: "fehler" }, "Speichern online hat nicht geklappt (" + S.speicherFehler + "). Dein Stand bleibt in diesem Browser.") : null,
    h("span", null, "Stand " + S.index.stand.split("-").reverse().join(".")));
}
function kontoBox() {
  if (!S.cloud) return null;
  const vorladen = () => { firebase().catch(() => {}); };
  const fehler = S.anmeldeFehler ? h("span", { class: "klein fehler", style: "flex-basis:100%" }, ({
    "auth/unauthorized-domain": "Diese Adresse ist in Firebase noch nicht freigegeben.",
    "auth/network-request-failed": "Keine Verbindung. Versuch es gleich nochmal.",
    "auth/internal-error": "Google hat die Anmeldung abgebrochen. Versuch es bitte nochmal.",
  })[S.anmeldeFehler] || "Das hat nicht geklappt (" + S.anmeldeFehler + ").") : null;
  if (S.nutzer) return h("div", { class: "blatt flach konto" },
    h("span", { class: "dehn" }, "Angemeldet als ", h("strong", null, S.nutzer.name)),
    knopf([ic("aus"), "Abmelden"], abmelden, "abmelden", "klein zweit"), fehler);
  // In App-Browsern (Instagram, Facebook …) blockiert Google die Anmeldung grundsätzlich.
  const inApp = IN_APP_BROWSER ? h("div", { class: "hinweis-box klein", "data-k": "in-app" }, h("strong", null, "Bitte im Browser öffnen. "),
    "Du bist im Browser einer App. Google lässt die Anmeldung dort nicht zu. Öffne die Seite über „…“ › „Im Browser öffnen“ in Safari oder Chrome.") : null;
  if (S.anmeldung === "nochmal") return h("div", { class: "blatt flach konto" },
    h("span", { class: "dehn klein" }, "Fast geschafft: Tippe noch einmal, dann öffnet sich die Google-Anmeldung."),
    h("button", { class: "knopf klein", "data-k": "anmelden", onclick: anmelden }, "Google-Anmeldung öffnen"), inApp);
  return h("div", { class: "blatt flach konto" },
    h("span", { class: "dehn klein" }, S.anmeldung ? "Anmeldung läuft …" : "Melde dich an, dann ist dein Stand auf allen Geräten gleich und du kannst mit Freund:innen lernen."),
    S.anmeldung === "fenster" ? knopf("Abbrechen", anmeldungAbbrechen, "anmelden-abbrechen", "klein zweit")
      : S.anmeldung ? null
      : h("button", { class: "knopf klein", "data-k": "anmelden", onclick: anmelden, onpointerenter: vorladen, ontouchstart: vorladen, onfocus: vorladen }, "Mit Google anmelden"),
    inApp, fehler);
}

/* ---------- Prüfungsseite mit Lernpfad ---------- */
const LEKT_ICON = { recap: "buch", karten: "karten", fragen: "ziel", wf: "wf", abschluss: "pokal" };
const lektText = (l) => ({
  recap: "Das Wichtigste der Vorlesung auf einen Blick.",
  karten: mehrzahl(l.ids.length, "Karte", "Karten") + ". Erst erinnern, dann aufdecken.",
  fragen: mehrzahl(l.ids.length, "Aufgabe", "Aufgaben") + " mit Fallbeispielen und Abgrenzungen.",
  wf: mehrzahl(l.ids.length, "Aussage", "Aussagen") + ". Stimmt das oder nicht?",
  abschluss: "Bis zu 10 gemischte Aufgaben aus dieser Vorlesung.",
})[l.typ];
const VERSATZ = [0, 46, 72, 46, 0, -46, -72, -46];
function viewPruefung(p) {
  const out = [], ms = modsVon(p), st = standPruefung(p);
  out.push(zurueck("Start", () => geh("start")));
  const kopf = h("section", { class: "pkopf " + fachKlasse(p) },
    h("div", { class: "titelzeile" }, h("div", { class: "stapel", style: "gap:2px;flex:1 1 auto" }, h("span", { class: "label" }, (p.code || p.kurz) + " · " + p.art), h("h1", null, p.titel)),
      h("span", { class: "marker leer" }, ic("kalender"), p.ohneKlausur ? "ohne Klausur" : bisText(p.datum))),
    st.n ? h("div", { class: "zeile", style: "gap:10px;flex-wrap:nowrap" }, h("div", { class: "dehn" }, leiste(st.anteil, "fach")), h("span", { class: "klein leise", style: "white-space:nowrap" }, st.ok + " von " + st.n + " sicher")) : null);
  out.push(kopf);
  if (!ms.length || !st.lekt) { out.push(h("div", { class: "blatt" }, h("p", { class: "leise" }, "Für diese Prüfung gibt es noch keinen Stoff."))); out.push(infoBox(p)); return out; }
  const aktion = (icon, titel, sub, onclick, k, mehr) => h("button", { class: "aktion " + ((mehr && mehr.cls) || ""), "data-k": k, onclick, disabled: mehr && mehr.aus }, ic(icon), h("strong", null, titel), h("span", { class: "mini leise" }, sub));
  out.push(h("section", { class: "aktionen " + fachKlasse(p) },
    aktion("wdh", "Wiederholen", st.faellig ? st.faellig + " fällig" : "nichts fällig", () => starteWiederholen(p), "wdh", { cls: st.faellig ? "dringend" : "", aus: !st.faellig }),
    aktion("medaille", p.klausur ? "Probeklausur" : "Test", p.klausur ? "wie in der Klausur" : "20 gemischte Aufgaben" + (testZeitWahl(p) ? " · " + testZeitWahl(p) + " Min." : ""), () => geh("test", { pid: p.id }), "test", { aus: !st.fGesamt }),
    aktion("stift", "Frei üben", "selbst auswählen", () => geh("ueben", { pid: p.id }), "ueben")));
  out.push(planKarte(p), baustellenKarte(p), merkKarte(p), wissenKarte(p)); // ab 5.74, Merkliste ab 6.12, Wissenslandkarte ab 5.97
  // ab 5.83: Lernzettel und die Spiele als zweite Reihe Aktionen (vorher Knöpfe, die am Handy umbrachen)
  const rb = blitzRekorde()[spielKey(p)], rs = sprintRekorde()[spielKey(p)];
  if (ms.length > 1) { // Spiele getrennt nach Teil (Sb1, Sb2) oder beide
    const wahl = spielTeil(p);
    out.push(h("div", { class: "segment teile3", role: "group", "aria-label": "Teil für die Spiele" }, [["", "Beide Teile"], ...ms.map((m) => [m.id, teilName(m, true)])].map(([id, name]) =>
      h("button", { "data-k": "spielteil-" + (id || "beide"), "aria-pressed": id === wahl ? "true" : "false", onclick: () => { setzeSpielTeil(p, id); render(); } }, h("span", null, name)))));
  }
  out.push(h("section", { class: "aktionen zweite vier " + fachKlasse(p) },
    aktion("buch", "Lernzettel", "alles auf einer Seite", () => geh("lernzettel", { pid: p.id }), "lernzettel"),
    blitzPool(p).length >= 5 ? aktion("blitz", "Blitzrunde", rb ? "Bestwert " + rb : "60 s wahr oder falsch", () => geh("blitz", { pid: p.id }), "blitz-start") : null, // ab 5.75
    sprintPool(p).length >= 5 ? aktion("paare", "Begriffe-Sprint", rs ? "Bestzeit " + sprintZeitText(rs) : "Begriffe zuordnen", () => geh("sprint", { pid: p.id }), "sprint-start") : null, // ab 5.79
    leiterPool(p).length >= LEITER_STUFEN ? aktion("pokal", "Wissensleiter", leiterRekorde()[spielKey(p)] ? "Bestwert Stufe " + leiterRekorde()[spielKey(p)] : "10 Stufen, ein Joker", () => geh("leiter", { pid: p.id }), "leiter-start") : null,
    felderSaetze(p).length ? aktion("ziel", "Feldermodell", "V1, V2, VL und Probe", () => { S.felder = null; geh("felder", { pid: p.id }); }, "felder-start") : null)); // ab 6.07
  // Lernpfad
  let mid = ls.get("kt-mid", null); if (!ms.some((m) => m.id === mid)) mid = ms[0].id;
  if (ms.length > 1) out.push(h("div", { class: "segment raster teile", role: "group", "aria-label": "Teil" }, ms.map((m) =>
    h("button", { "data-k": "tab-" + m.id, "aria-pressed": m.id === mid ? "true" : "false", onclick: () => { ls.set("kt-mid", m.id); S.offen = {}; render(); } },
      h("span", null, teilName(m, true)), m.code ? h("small", null, m.code) : null))));
  out.push(h("div", { class: "pfad-opt" },
    h("label", null, h("span", null, "Zusammenfassung vor den Fragen lesen"), schalter(vorlesenAn(), () => { setzeOpt({ vorlesen: !vorlesenAn() }); }, "opt-vorlesen", "Zusammenfassung vor den Fragen lesen")),
    h("label", null, h("span", null, "Karteikarten im Lernpfad zeigen"), schalter(kartenAn(), () => { S.opt.karten = !kartenAn(); einheitenNeuBauen(); setzeOpt({}); }, "opt-karten", "Karteikarten im Lernpfad zeigen"))));
  const next = naechsteLektion(p, mid), nextKey = next && next.E.mid === mid ? lektKey(next.E.mid, next.E.nr, next.l.lid) : null;
  // Ab 5.56 (Fabian: zu viel Scrollen bis zur letzten Vorlesung): Sprung zur neuesten Vorlesung mit Stoff
  const neueste = [...S.einheiten[mid]].reverse().find((E) => E.lektionen.length);
  if (neueste && S.einheiten[mid].length > 2) out.push(knopf([ic("pfeil-u"), "Zur neuesten Vorlesung (" + neueste.nr + ")"], () => { const el = $app.querySelector('[data-k="einheit-' + mid + '-' + neueste.nr + '"]'); if (el) el.scrollIntoView({ behavior: BEWEGUNG_AUS.matches ? "auto" : "smooth", block: "start" }); }, "zur-neuesten", "klein zweit breit"));
  // Sprung zu jeder Vorlesung (die Seite ist mit zehn Vorlesungen viele Bildschirme lang)
  const zuEinheit = (nr) => { const el = $app.querySelector('[data-k="einheit-' + mid + '-' + nr + '"]'); if (el) el.scrollIntoView({ behavior: BEWEGUNG_AUS.matches ? "auto" : "smooth", block: "start" }); };
  if (S.einheiten[mid].length > 3) out.push(h("div", { class: "vl-sprung", role: "group", "aria-label": "Zur Vorlesung springen" }, h("span", { class: "mini leise" }, "Vorlesung"),
    S.einheiten[mid].filter((E) => E.lektionen.length).map((E) => h("button", { class: "chip", "data-k": "spring-" + E.nr, "aria-label": "Zu Vorlesung " + E.nr + ": " + E.titel, onclick: () => zuEinheit(E.nr) }, E.nr))));
  for (const E of S.einheiten[mid]) {
    const se = standEinheit(E);
    const kopfE = h("div", { class: "einheit-kopf" }, h("span", { class: "nr" }, pad(E.nr)),
      h("div", { class: "dehn" }, h("h2", null, E.titel), h("span", { class: "sub" }, E.lektionen.length ? se.fertig + " von " + se.lektionen + " Lektionen" + (se.n ? " · " + proz(se.ok, se.n) + " % sicher" : "") + (E.v.auto ? " · automatisch erstellt" : "") : "Noch kein Stoff"),
        einstufungMoeglich(E) ? h("button", { class: "text-knopf mini einst-knopf", "data-k": "einstufen-" + E.mid + "-" + E.nr, onclick: () => starteEinstufung(p, E) }, "Kann ich schon? Kurz testen") : null),
      E.v.recap ? h("button", { class: "recap-knopf", "data-k": "recap-" + E.mid + "-" + E.nr, onclick: () => geh("recap", { pid: p.id, mid: E.mid, nr: E.nr }) }, ic("buch"), "Recap") : null);
    const pfad = h("div", { class: "pfad" }, E.lektionen.map((l, i) => {
      const key = lektKey(E.mid, E.nr, l.lid), fertig = lektFertig(E, l), aktuell = key === nextKey, offen = S.offen.station === key;
      const el = h("div", { class: "station-wrap", style: "--dx:" + (offen ? 0 : VERSATZ[(i + (E.nr % 2 ? 4 : 0)) % VERSATZ.length]) + "px" },
        h("button", { class: "station " + (fertig ? "fertig" : aktuell ? "offen aktuell" : "offen"), "data-k": "st-" + E.mid + "-" + E.nr + "-" + l.lid, "aria-expanded": offen ? "true" : "false", "aria-label": l.titel + (fertig ? ", geschafft" : ""),
          onclick: () => { S.offen.station = offen ? null : key; render(); } },
          aktuell && !offen ? h("span", { class: "start-fahne" }, "START") : null, ic(fertig ? "check" : LEKT_ICON[l.typ])),
        h("span", { class: "station-name" }, l.titel));
      if (offen) el.append(h("div", { class: "station-karte" }, h("h3", null, l.titel), h("p", { class: "klein" }, lektText(l)),
        knopf(l.typ === "recap" ? "Lesen" : fertig ? "Nochmal üben" : "Los geht's", () => { S.offen = {}; startePfadLektion(p, E, l); }, "los", "breit")));
      return el;
    }));
    // ab 6.11: komplett geschaffte Vorlesungen klappen ihren Pfad ein (kürzere Seite), ein Knopf klappt ihn wieder auf
    const ganz = E.lektionen.length > 0 && se.fertig === se.lektionen, eKey = "e-" + E.mid + "-" + E.nr, zu = ganz && !S.offen[eKey];
    if (ganz) kopfE.append(h("button", { class: "text-knopf mini einheit-auf", "data-k": "einheit-auf-" + E.mid + "-" + E.nr, "aria-expanded": zu ? "false" : "true",
      onclick: () => { S.offen[eKey] = !S.offen[eKey]; render(); } }, ic(zu ? "pfeil-u" : "chevron-l"), zu ? "Pfad" : "Einklappen"));
    out.push(h("section", { class: "einheit " + fachKlasse(p) + (zu ? " zu" : ""), "data-k": "einheit-" + mid + "-" + E.nr }, kopfE, E.lektionen.length && !zu ? pfad : null));
  }
  // Üben mit der KI (ab 5.29): fragt zuerst, was zuletzt falsch war; das Lernpaket für ChatGPT steht jetzt unter „Infos zur Prüfung“
  if (kiSichtbar()) out.push(h("div", { class: "stapel" }, knopf([ic("chat"), "Mit der KI üben"], () => kiUeben(p, ms.length > 1 ? mid : null), "ki-ueben", "breit"),
    h("p", { class: "mini leise" }, "Die KI fragt zuerst, was du zuletzt falsch hattest, und zählt es in deinen Lernstand.")));
  // Offene Fragen (ab 5.52): selbst formulieren; mit Anmeldung prüft die KI, sonst vergleicht man selbst (ab 6.35)
  if (offenPool(p).length) out.push(h("div", { class: "stapel" }, knopf([ic("stift"), "Offene Fragen üben"], () => { S.offeneFragen = null; geh("offen", { pid: p.id }); }, "offen-start", "zweit breit")));
  out.push(infoBox(p));
  return out;
}
// Lernpaket für ChatGPT (ab 5.28, Fabian lernt am liebsten mit ChatGPT): alles aus den Lektionen dieser Prüfung als eine Markdown-Datei,
// immer auf dem neuesten Stand, mit Anleitung für den Lernpartner und den zuletzt falsch oder geraten beantworteten Fragen zuerst.
const lernpaketHash = (t) => { // FNV-1a mit Durchmischung: jede Frage bekommt ihre eigene, feste Reihenfolge
  let x = [...String(t)].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return x >>> 0;
};
const lernpaketLoesung = (d) => (d.antworten ? d.richtig.map((j) => d.antworten[j]).join(" / ") : d.wahr ? "wahr" : "falsch");
function lernpaketText(p) {
  const ms = modsVon(p), z = [], abc = "abcdefghij", heute = new Date(jetzt()).toLocaleDateString("de-DE");
  const md = (t) => String(t || "").replace(/^:::[ \t]*[\w-]*[ \t]*(.*)$/gm, (_, x) => (x.trim() ? "**" + x.trim() + "**" : "")).replace(/\s::\s/g, ": ").replace(/\n{3,}/g, "\n\n").trim();
  z.push("# Lernpaket " + p.titel + " (Stand " + heute + ")");
  z.push("Du bist mein Lernpartner für " + (p.ohneKlausur ? p.titel + " (keine Klausur in diesem Semester)" : "die Klausur " + p.titel + (p.termin ? " (" + p.termin + ")" : "")) + "." + (p.format ? " Format: " + p.format + "." : "")
    + " Nutze nur dieses Material und kennzeichne eigene Ergänzungen. Frag mich immer nur eine Sache auf einmal und warte auf meine Antwort. Gib danach konkretes Feedback: was richtig war, was fehlt und wie eine bessere Antwort lautet."
    + " Verrate die Lösung nicht, bevor ich es versucht habe. Fang mit meinen unsicheren Fragen an, passe die Schwierigkeit an und greif Themen, bei denen ich unsicher war, später wieder auf. Erkläre Schwieriges zuerst einfach und dann mit den Fachbegriffen.");
  const unsicher = ms.flatMap((m) => [...(m.fragen || []), ...(m.aussagen || [])]).filter((d) => frageOffen(S.prog.fragen[d.id]));
  if (unsicher.length) z.push("## Noch unsicher (zuletzt falsch oder geraten)\n" + unsicher.slice(0, 40).map((d) => "- " + (d.frage || d.text) + " Lösung: " + lernpaketLoesung(d)).join("\n"));
  for (const m of ms) for (const v of m.vorlesungen || []) {
    const zu = (feld) => (m[feld] || []).filter((d) => d.vl === v.nr), k = zu("karten"), f = zu("fragen"), a = zu("aussagen"), r = zu("reihen");
    z.push("## " + teilName(m) + " · Vorlesung " + v.nr + ": " + v.titel);
    if (v.recap) z.push("### Überblick\n" + md(v.recap));
    if (k.length) z.push("### Karten\n" + k.map((d) => "- **" + d.vorne + "**: " + d.hinten).join("\n"));
    if (f.length) z.push("### Übungsfragen\n" + f.map((d, i) => { // Antworten fest gemischt (gespeichert steht die richtige zuerst)
      const o = d.antworten.map((_, j) => j).sort((x, y) => lernpaketHash(x + "|" + d.id) - lernpaketHash(y + "|" + d.id));
      return (i + 1) + ". " + d.frage + "\n" + o.map((j, n) => "   " + abc[n] + ") " + d.antworten[j]).join("\n")
        + "\n   Lösung: " + o.map((j, n) => (d.richtig.includes(j) ? abc[n] : "")).filter(Boolean).join(", ") + ". " + (d.erklaerung || "");
    }).join("\n"));
    if (a.length) z.push("### Wahr oder falsch\n" + a.map((d) => "- " + d.text + " Lösung: " + (d.wahr ? "wahr" : "falsch") + ". " + (d.erklaerung || "")).join("\n"));
    if (r.length) z.push("### Reihenfolgen\n" + r.map((d) => "- " + d.frage + " " + d.schritte.join(" → ")).join("\n"));
  }
  return z.join("\n\n") + "\n";
}
// Am Handy über „Teilen“ direkt an die ChatGPT-App, sonst als Download
async function lernpaketTeilen(p) {
  const text = lernpaketText(p), name = "Lernpaket " + p.kurz + ".md";
  try {
    const datei = new File([text], name, { type: "text/plain" });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei], title: name }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/markdown" })), download: name, hidden: true });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast("Lernpaket gespeichert");
}
function infoBox(p) {
  const fragt = S.offen.reset === p.id;
  return h("details", { class: "blatt", open: S.offen.infos || fragt, ontoggle: (ev) => { S.offen.infos = ev.target.open; } },
    h("summary", { "data-k": "infos" }, ic("info"), "Infos zur Prüfung"),
    h("div", { class: "stapel klein" },
      h("p", null, h("strong", null, "Termin: "), p.termin), h("p", null, h("strong", null, "Format: "), p.format),
      h("ul", null, (p.details || []).map((t) => h("li", null, t))),
      modsVon(p).length ? h("button", { class: "text-knopf", type: "button", "data-k": "lernpaket", onclick: () => lernpaketTeilen(p) }, "Lernpaket für ChatGPT herunterladen") : null,
      modsVon(p).length ? h("button", { class: "text-knopf", type: "button", "data-k": "anki-export", onclick: () => ankiTeilen(p) }, "Karten und Aufgaben für Anki herunterladen") : null, // ab 6.06
      modsVon(p).length ? (fragt
        ? h("div", { class: "nachfrage" }, h("strong", null, "Lernstand für " + p.kurz + " wirklich löschen?"), h("span", { class: "leise" }, "Karten, Aufgaben und Lernpfad dieser Prüfung fangen von vorn an. XP, Serie und Stempel bleiben."),
            h("div", { class: "zeile" }, knopf("Ja, zurücksetzen", () => { S.offen.reset = null; zuruecksetzen(p); }, "reset-ja", "klein rot"), knopf("Abbrechen", () => { S.offen.reset = null; render(); }, "reset-nein", "klein zweit")))
        : h("div", null, h("button", { class: "text-knopf fehler", "data-k": "reset", onclick: () => { S.offen.reset = p.id; S.offen.infos = true; render(); } }, "Lernstand dieser Prüfung zurücksetzen"))) : null));
}

/* ---------- Recap ---------- */
// Folie für Folie (ab 5.56, Fabians Wunsch „der Vorlesung in der App folgen“): jede Folie mit Text, Titel und Stichpunkte
function mitlesenBlatt(p, v) {
  const z = folienBildAn(v) ? folienStand(v) : null, bilder = z && z.status === "da" ? z : null; // ab 6.48: Originalfolien aus Drive
  // Folien ohne eigenen Eintrag (reine Bilder, Schaubilder) zeigen wir mit Originalfolie trotzdem; nur bei passender Seitenzahl sicher zuzuordnen.
  const nurBilder = (von, bis) => bilder && !bilder.nummern && bis >= von ? Array.from({ length: bis - von + 1 }, (_, i) => von + i).map((n) => h("section", { class: "folie-eintrag", "data-k": "folie-nur-" + n },
    h("div", { class: "folie-kopf" }, h("span", { class: "folie-nr" }, "Folie " + n)), folieBild(bilder, n), h("div", { class: "folie-schreibraum", "aria-hidden": "true" }))) : [];
  return h("article", { class: "blatt mitlesen " + fachKlasse(p), "data-k": "mitlesen" }, v.mitlesen.map((t, i) => { const bild = bilder ? folieBild(bilder, bilder.nummern ? bilder.nummern[i] : t.bis) : null; return [nurBilder(i ? v.mitlesen[i - 1].bis + 1 : 1, t.von - 1), h("section", { class: "folie-eintrag", "data-k": "folie-" + t.von },
    h("div", { class: "folie-kopf" }, h("span", { class: "folie-nr" }, t.bis > t.von ? "Folie " + t.von + "–" + t.bis : "Folie " + t.von), h("strong", null, t.titel)),
    bild,
    !bild && t.punkte.length ? h("ul", null, t.punkte.map((x) => inline(x, "li"))) : null,
    h("div", { class: "folie-schreibraum", "aria-hidden": "true" }))]; }), nurBilder(v.mitlesen.length ? v.mitlesen[v.mitlesen.length - 1].bis + 1 : 1, bilder ? bilder.seiten.length : 0));  // ab 5.62 (Fabian: „mehr Platz zum Schreiben bei Folie für Folie“): liniertes Feld unter jeder Folie
}
// Offizielle Folien (ab 5.60, Leitfaden Aufgabe 13): Knopf zur PDF in Google Drive, nur für Fabian (wie Mein Tag, tagSichtbar). Die Dateien sind in
// Drive nicht freigegeben, ein anderes Konto bekäme dort nur „Zugriff anfordern“. Kennungen aus wissen/folien.json (daten.py → v.pdf).
function folienKnoepfe(v) {
  if (!(v.pdf && v.pdf.length && tagSichtbar())) return null;
  return h("div", { class: "folien-leiste", "data-k": "folien-pdf" }, v.pdf.map((d, i) => h("a", { class: "knopf klein zweit", href: "https://drive.google.com/file/d/" + encodeURIComponent(d.id) + "/view",
    target: "_blank", rel: "noopener", title: d.name, "data-k": "folien-pdf-" + i }, ic("heft"),
    v.pdf.length > 1 ? "Folien: " + d.name.replace(/^\d+\.\s*Vorlesung\s*[–-]\s*/i, "").replace(/\.pdf$/i, "") : "Offizielle Folien (PDF)")));
}
// Ab 6.49 (Fabian: „mit einem knopf von der einen vorlesung in die andere … ohne die seite zu verlassen“): vorige und nächste Vorlesung.
// Überblick oder Folie für Folie bleibt, weil die Wahl in S.opt liegt.
function recapNachbarn(p, m, nr, ort) {
  const alle = S.einheiten[m.id].filter((x) => x.v && x.v.recap).map((x) => x.nr).sort((a, b) => a - b), i = alle.indexOf(nr);
  if (alle.length < 2 || i < 0) return null;
  const k = (ziel, text, name) => h("button", { type: "button", class: "knopf klein zweit", "data-k": "recap-" + name + ort, disabled: ziel == null ? "disabled" : null,
    onclick: () => geh("recap", { pid: p.id, mid: m.id, nr: ziel }) }, text);
  return h("nav", { class: "recap-nachbarn", "aria-label": "Andere Vorlesung" },
    k(alle[i - 1], alle[i - 1] == null ? "‹ Zurück" : "‹ Vorlesung " + alle[i - 1], "vorige"), k(alle[i + 1], alle[i + 1] == null ? "Weiter ›" : "Vorlesung " + alle[i + 1] + " ›", "naechste"));
}
function viewRecap(p, m, nr, danach) {
  const E = S.einheiten[m.id].find((x) => x.nr === nr), v = E && E.v;
  if (!v || !v.recap) return viewPruefung(p);
  const gelesen = !!S.prog.lekt[lektKey(m.id, nr, "ue")], folienweise = !!(v.mitlesen && v.mitlesen.length && S.opt.mitlesen);
  const setzeArt = (an) => { setzeOpt({ mitlesen: an }); };
  // Notizen liegen als Zeichnung über dem Blatt: mit Folienbildern ist es höher, deshalb eigene Notizen (ab 6.48)
  const notizArt = folienweise ? (folienBildAn(v) ? "folie-bild" : "folie") : "";
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel " + fachKlasse(p) }, h("span", { class: "label" }, teilName(m) + " · Vorlesung " + nr + " · " + (folienweise ? "Folie für Folie" : "Überblick")), h("h1", null, v.titel),
      danach ? h("p", { class: "klein leiser", "data-k": "recap-danach" }, "Lies zuerst die Zusammenfassung, danach kommen die Fragen dazu.") : null),
    recapNachbarn(p, m, nr, ""),
    v.mitlesen && v.mitlesen.length ? h("div", { class: "segment", role: "group", "aria-label": "Ansicht" },
      h("button", { "data-k": "recap-ueberblick", "aria-pressed": folienweise ? "false" : "true", onclick: () => setzeArt(false) }, "Überblick"),
      h("button", { "data-k": "recap-folien", "aria-pressed": folienweise ? "true" : "false", onclick: () => setzeArt(true) }, "Folie für Folie")) : null,
    folienKnoepfe(v), folienweise ? null : recapStimmeKnoepfe(m, nr, v), folienweise ? null : einfachBlock(v, true), lektuereBlock(v, true), folienweise ? folienBildLeiste(v) : null, notizLeiste(m.id, nr, notizArt),
    notizArt === "folie-bild" && notizStriche(notizKey(m.id, nr, "folie")).length ? h("p", { class: "mini leise" }, "Deine früheren Notizen siehst du, wenn du die Originalfolien ausblendest.") : null,
    notizFlaeche(m.id, nr, folienweise ? mitlesenBlatt(p, v) : h("article", { class: "blatt recap-text " + fachKlasse(p) }, md(folienAusschreiben(v.recap))), notizArt),
    v.datei ? h("p", { class: "mini leiser" }, ["Quelle: " + v.datei.split("/").pop(), v.datum ? "Vorlesung vom " + v.datum : null, v.moodle ? "auf Moodle: " + v.moodle : null].filter(Boolean).join(" · ")) : null,
    recapNachbarn(p, m, nr, "-unten"),
    knopf(danach ? "Verstanden, weiter zu den Fragen" : gelesen ? "Zurück zum Lernpfad" : ["Verstanden", h("span", { class: "marker" }, "+" + XP.recap + " XP")], () => recapGelesen(p, E, danach), "gelesen", "gross breit"),
    kiSichtbar() ? knopf([ic("chat"), "Dazu abfragen lassen"], () => kiUeben(p, m.id, nr), "ki-recap", "zweit breit") : null];
}

/* ---------- Frei üben ---------- */
function wahl(pid) { const d = { teil: "alle", vls: null, art: "mix", anzahl: 10 }; return (S.wahl[pid] = { ...d, ...(S.wahl[pid] || {}) }); }
function setzeWahl(pid, patch) { Object.assign(wahl(pid), patch); ls.set("kt-wahl5", S.wahl); render(); }
function viewUeben(p) {
  const w = wahl(p.id), ms = modsVon(p);
  const aktiv = ms.length > 1 && w.teil !== "alle" ? ms.filter((m) => m.id === w.teil) : ms;
  const einzeln = aktiv.length === 1 ? aktiv[0] : null;
  let Es = aktiv.flatMap((m) => S.einheiten[m.id]).filter((E) => E.karten.length + E.fragen.length + E.aussagen.length);
  const nrs = einzeln ? Es.map((E) => E.nr) : [], gew = einzeln && w.vls ? w.vls.filter((n) => nrs.includes(n)) : nrs;
  if (einzeln) Es = Es.filter((E) => gew.includes(E.nr));
  const karten = Es.flatMap((E) => E.karten), aufgaben = Es.flatMap((E) => [...E.fragen, ...E.aussagen]);
  const kSort = shuffle(karten).sort((x, y) => (karteFaellig(S.prog.karten[y], y) ? 1 : 0) - (karteFaellig(S.prog.karten[x], x) ? 1 : 0) || (gelernt(S.prog.karten[y]) ? 1 : 0) - (gelernt(S.prog.karten[x]) ? 1 : 0));
  const pool = w.art === "karten" ? kSort : w.art === "aufgaben" ? priorisiere(aufgaben) : [...kSort.slice(0, Math.ceil(w.anzahl * 0.4)), ...priorisiere(aufgaben).slice(0, Math.ceil(w.anzahl * 0.6))];
  const ids = pool.slice(0, w.anzahl);
  const seg = (optionen, wert, feld, name) => h("div", { class: "segment" + (feld === "teil" ? " teile3" : ""), role: "group", "aria-label": name }, optionen.map(([v, text]) =>
    h("button", { "data-k": "w-" + feld + "-" + v, "aria-pressed": String(wert) === String(v) ? "true" : "false", onclick: () => setzeWahl(p.id, { [feld]: v, ...(feld === "teil" ? { vls: null } : {}) }) }, text)));
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel" }, h("span", { class: "label" }, p.kurz), h("h1", null, "Frei üben")),
    h("section", { class: "blatt auswahl " + fachKlasse(p) },
      ms.length > 1 ? seg([["alle", "Beide"], ...ms.map((m) => [m.id, teilName(m, true)])], w.teil, "teil", "Teil") : null,
      einzeln ? h("div", { class: "checks" }, S.einheiten[einzeln.id].filter((E) => nrs.includes(E.nr)).map((E) => {
        const id = "vl-" + einzeln.id + "-" + E.nr;
        return h("label", { class: "check", for: id }, h("input", { type: "checkbox", id, "data-k": id, checked: gew.includes(E.nr), onchange: (ev) => {
          const set = new Set(gew); ev.target.checked ? set.add(E.nr) : set.delete(E.nr); setzeWahl(p.id, { vls: [...set].sort((x, y) => x - y) });
        } }), h("span", null, h("span", { class: "mono" }, pad(E.nr)), " ", E.titel));
      })) : null,
      seg([["mix", "Gemischt"], ["karten", "Karten"], ["aufgaben", "Aufgaben"]], w.art, "art", "Art"),
      seg([[10, "10"], [20, "20"], [30, "30"]], w.anzahl, "anzahl", "Anzahl")),
    knopf(ids.length ? "Starten · " + ids.length + (w.art === "karten" ? " Karten" : " Schritte") : "Nichts ausgewählt", () => starteLektion({ pid: p.id, titel: "Frei üben", art: "ueben", schritte: ids.map((id) => schritt(id)), unter: p.kurz }), "ueben-start", "gross breit", { disabled: !ids.length })];
}

/* ---------- Test starten ---------- */
function viewTestStart(p) {
  const n = Math.min(klausurSoll(p), klausurIds(p).length), min = p.klausur ? klausurMinuten(p, n) : testZeitWahl(p), a = aktiveKlausur();
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel" }, h("span", { class: "label" }, p.kurz), h("h1", null, p.klausur ? "Probeklausur" : "Gemischter Test")),
    h("section", { class: "blatt stapel" },
      h("p", null, p.klausur ? p.format : "Das genaue Format der echten Klausur ist nicht bekannt. Der Test mischt Aufgaben aus allen Vorlesungen." + (p.format ? " Bekannt ist: " + p.format + "." : "")),
      p.klausur ? null : h("div", { class: "kplan-puffer", role: "group", "aria-label": "Zeitvorgabe" }, h("span", { class: "mini leise" }, "Zeit"),
        TEST_ZEITEN.map((z) => h("button", { class: "chip", "data-k": "testzeit-" + z, "aria-pressed": (testZeitWahl(p) || 0) === z ? "true" : "false",
          onclick: () => { const w = ls.get("kt-testzeit", {}) || {}; w[p.id] = z; ls.set("kt-testzeit", w); render(); } }, z ? z + " Minuten" : "Ohne Zeit"))),
      h("ul", { class: "klein leise", style: "margin:0;padding-left:1.1rem" },
        h("li", null, mehrzahl(n, "Aufgabe", "Aufgaben") + (min ? " in " + min + " Minuten" : "") + (p.klausur && n < klausurSoll(p) ? " (der Pool wächst noch, die Zeit ist anteilig gekürzt)" : "")),
        h("li", null, "Auswertung erst am Ende, wie in der Prüfung."),
        h("li", null, "Du kannst Aufgaben markieren und „geraten“ ankreuzen. Geratene Treffer kommen später wieder."),
        !p.klausur && felderSaetze(p).length ? h("li", { "data-k": "test-felder-hinweis" }, "Danach, wie in der Klausur, drei Sätze im Topologischen Feldermodell.") : null,
        offenNachTest(p) ? h("li", { "data-k": "test-offen-hinweis" }, "Die Klausur hat vermutlich auch offene Fragen: danach geht es mit solchen weiter.") : null)),
    a && a.pid === p.id ? knopf("Angefangenen Test fortsetzen", () => { S.klausur = a; render(); }, "test-weiter", "gross breit") : null,
    knopf(a && a.pid === p.id ? "Neu starten" : "Starten", () => starteKlausur(p), "test-start", "gross breit " + (a && a.pid === p.id ? "zweit" : ""), { disabled: !n }),
    n ? h("button", { class: "text-knopf klein druck-knopf", "data-k": "test-druck", onclick: () => druckStart(p) }, ic("heft"), "Als Bogen zum Ausdrucken") : null, // ab 6.08
    testVerlauf(p)]; // ab 5.77
}

/* ---------- Erfolge ---------- */
function stempelBild(st, klein) { return h("div", { class: "stempel " + (st.farbe || "") + (klein ? " klein" : ""), style: "--dreh:" + (((st.id.length * 7 + st.ziel) % 15) - 7) + "deg" }, ic(st.icon)); }
function viewErfolge() {
  const lg = lage(), lv = levelVon(lg.xp), se = serieStand();
  const kGelernt = Object.values(S.prog.karten).filter(gelernt).length, fSicher = Object.values(S.prog.fragen).filter(frageSicher).length;
  const kachel = (icon, wert, text, farbe) => h("div", { class: "zahl-kachel" }, h("span", { class: "wert" }, h("span", { style: "color:var(--" + farbe + ");display:inline-flex" }, ic(icon)), wert), h("span", { class: "klein leise" }, text));
  // Verlauf der letzten 14 Tage
  const N = 14, heute = heuteKey(), tage = Array.from({ length: N }, (_, i) => tagDanach(heute, i - N + 1)), werte = tage.map((d) => tagSumme(d)), max = Math.max(lg.ziel, ...werte, 1) * 1.12;
  const chart = h("div", { class: "wochenchart", style: "--n:" + N, role: "group", "aria-label": "XP der letzten 14 Tage. Heute " + lg.heute + " XP, Tagesziel " + lg.ziel + " XP." },
    h("div", { class: "ziellinie", style: "bottom:" + ((lg.ziel / max) * 100).toFixed(1) + "%" }, h("span", null, "Ziel " + lg.ziel)),
    tage.map((d, i) => { const hProz = ((werte[i] / max) * 100).toFixed(1), b = h("i"); b.style.height = hProz + "%";
      return h("button", { class: "saeule" + (d === heute ? " heute" : ""), style: "--h:" + hProz + "%", "aria-label": d.split("-").reverse().slice(0, 2).join(".") + ": " + werte[i] + " XP" }, b, h("span", { class: "tip" }, werte[i] + " XP")); }));
  const achse = h("div", { class: "chart-achse", style: "--n:" + N, "aria-hidden": "true" }, tage.map((d, i) => h("span", null, i % 2 === (N - 1) % 2 ? d.slice(8) + "." : "")));
  const verdient = STEMPEL.filter((x) => S.profil.abz[x.id]).length;
  return [
    h("section", { class: "blatt level-karte" }, h("div", { class: "level-nr", "data-k": "level" }, lv.level),
      h("div", { class: "stapel dehn", style: "gap:5px;flex:1" }, h("span", { class: "label" }, "Level " + lv.level), h("h1", null, lv.titel), leiste(lv.rest / lv.need), h("span", { class: "mini leise" }, lv.rest + " von " + lv.need + " XP bis Level " + (lv.level + 1)))),
    h("section", { class: "zahlen" },
      kachel("flamme", se.serie, mehrzahl(se.serie, "Tag", "Tage").split(" ")[1] + " Serie", "orange"), kachel("krone", se.laengste, "längste Serie", "gelb-tief"),
      kachel("schnee", se.joker, "Joker", "blau"), kachel("blitz", lg.xp, "XP gesamt", "gelb-tief"),
      kachel("karten", kGelernt, "Karten gelernt", "blau"), kachel("ziel", fSicher, "Aufgaben sicher", "gruen")),
    h("section", { class: "blatt stapel" }, h("div", { class: "zeile", style: "justify-content:space-between" }, h("h2", null, "Letzte 14 Tage"), h("span", { class: "klein leise" }, "XP pro Tag")), chart, achse,
      h("p", { class: "mini leise" }, "Ab " + SERIE_MIN + " XP zählt ein Tag für die Serie. Alle 7 Serientage gibt es einen Joker, der einen verpassten Tag überbrückt (höchstens 2).")),
    wochenRueckblick(), // ab 5.76
    lernzeitKarte(), // ab 5.98
    lernkalender(), // ab 5.74
    h("section", { class: "blatt stapel" }, h("div", { class: "zeile", style: "justify-content:space-between" }, h("h2", null, "Stempelheft"), h("span", { class: "klein leise" }, verdient + " von " + STEMPEL.length)),
      h("div", { class: "stempel-raster", "data-k": "stempel" }, STEMPEL.map((st) => {
        const hat = !!S.profil.abz[st.id], wert = Math.min(st.ziel, st.wert());
        return h("div", { class: "stempel-feld" + (hat ? "" : " zu"), title: st.text }, stempelBild(st), h("span", null, st.name), h("span", { class: "mini", style: "font-weight:400" }, hat ? st.text : st.ziel > 1 ? wert + " / " + st.ziel : st.text));
      }))),
    S.prog.verlauf.length ? h("section", { class: "blatt stapel" }, h("h2", null, "Zuletzt gelernt"), h("div", { class: "stapel klein", style: "gap:6px" }, S.prog.verlauf.slice(0, 8).map((v) => {
      const p = pruefung(v.p);
      return h("div", { class: "zeile", style: "gap:8px;flex-wrap:nowrap" }, h("span", { class: "mono leiser" }, v.datum.slice(0, 6)), h("span", { class: "dehn" }, (p ? p.kurz + " · " : "") + v.titel), h("span", { class: "leise", style: "white-space:nowrap" }, v.r + "/" + v.n), v.xp ? h("span", { class: "marker" }, "+" + v.xp) : null);
    }))) : null,
    fuss()];
}

/* ---------- Profil ---------- */
function schalter(an, onclick, k, name) { return h("button", { class: "schalter", role: "switch", "aria-checked": an ? "true" : "false", "aria-label": name, "data-k": k, onclick }); }
// Gemeldete Aufgaben (ab 5.38): was gemeldet ist, mit Grund, Zurücknehmen bringt die Aufgabe zurück
function meldungenListe() {
  const offen = Object.entries(S.prog.meldungen || {}).filter(([, m]) => m && !m.weg).sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
  if (!offen.length) return null;
  return h("details", { class: "blatt" }, h("summary", { "data-k": "meldungen" }, ic("info"), "Gemeldete Aufgaben · " + offen.length),
    h("p", { class: "klein leise" }, "Diese Aufgaben kommen nicht mehr dran, bis Claude sie korrigiert hat."),
    h("ul", { class: "melde-liste" }, offen.map(([id, m]) => { const it = S.items[id], d = it && it.d;
      return h("li", { class: "melde-eintrag" }, h("div", { class: "dehn stapel", style: "gap:2px" }, h("span", { class: "klein" }, d ? inline(d.frage || d.text || d.vorne) : (m.x || id)),
        h("span", { class: "mini leise" }, (MELDE_GRUND[m.g] || m.g) + " · " + new Date(m.t).toLocaleDateString("de-DE"))),
        knopf("Zurücknehmen", () => meldungZuruecknehmen(id), "meldung-weg-" + id, "klein zweit")); })));
}
function viewProfil() {
  const zeile = (titel, text, ctrl) => h("div", { class: "einstellung" }, h("div", { class: "dehn stapel", style: "gap:1px" }, h("span", { class: "fett" }, titel), text ? h("span", { class: "klein leise" }, text) : null), ctrl);
  const aktuell = ZIELE.find((z) => z[0] === S.profil.ziel) || ZIELE[1];
  return [
    h("section", { class: "stapel" }, h("h1", null, "Profil")),
    h("section", { class: "blatt stapel" }, h("h2", null, "Dein Name"),
      h("div", { class: "eingabe-zeile" }, nameEingabe("profil-name"), knopf("Speichern", () => setzeName(($app.querySelector('[data-k="profil-name"]') || {}).value), "profil-name-los", "klein")),
      h("p", { class: "klein leise" }, "So spricht dich die Figur an. Freund:innen sehen ihn, wenn du teilst.")),
    S.cloud ? kontoBox() : h("div", { class: "blatt flach klein leise" }, IN_CLAUDE ? "Dein Lernstand liegt in deinem Claude-Konto." : "Dein Lernstand liegt in diesem Browser."),
    h("section", { class: "blatt stapel" }, h("h2", null, "Tagesziel"),
      h("div", { class: "segment raster", role: "group", "aria-label": "Tagesziel" }, ZIELE.map(([n, name]) => h("button", { "data-k": "ziel-" + n, "aria-pressed": S.profil.ziel === n ? "true" : "false", onclick: () => setzeZiel(n) }, name + " · " + n))),
      h("p", { class: "klein leise" }, aktuell[0] + " XP am Tag, das sind etwa " + aktuell[2] + ". Für die Serie reichen schon " + SERIE_MIN + " XP.")),
    h("section", { class: "blatt" },
      zeile("Töne", "Kurze Klänge bei richtig, falsch und am Ende.", schalter(S.opt.toene, () => setzeOpt({ toene: !S.opt.toene }), "opt-toene", "Töne")),
      zeile("Karten auch andersherum", "Bei Wiederholungen zeigt etwa jede dritte Karte zuerst die Erklärung, du nennst den Begriff.", schalter(S.opt.rueck !== false, () => setzeOpt({ rueck: S.opt.rueck === false }), "opt-rueck", "Karten auch andersherum")),
      zeile("Erst überlegen", "Antworten bleiben verdeckt, bis du selbst nachgedacht hast.", schalter(S.opt.denken, () => setzeOpt({ denken: !S.opt.denken }), "opt-denken", "Erst überlegen")),
      IN_CLAUDE ? null : zeile("Aussehen", null, h("div", { class: "segment", role: "group", "aria-label": "Aussehen" }, [["system", "Auto"], ["hell", "Heft"], ["dunkel", "Tafel"]].map(([v, t]) => h("button", { "data-k": "thema-" + v, "aria-pressed": S.opt.thema === v ? "true" : "false", onclick: () => setzeOpt({ thema: v }) }, t))))),
    meldungenListe(),
    h("details", { class: "blatt" }, h("summary", { "data-k": "warum" }, ic("lampe"), "Warum die App so lernt"),
      h("ul", { class: "klein" },
        h("li", null, h("strong", null, "Abrufen statt lesen. "), "Selbsttesten und verteiltes Wiederholen bringen am meisten, Markieren und Wiederlesen wenig (Dunlosky et al., 2013)."),
        h("li", null, h("strong", null, "Dreimal, dann mit Abstand. "), "Eine neue Karte gilt erst nach dreimal „Gewusst“ als gelernt und kommt nach 1, 3, 7, 14, 30 und 60 Tagen wieder (Rawson, Dunlosky & Sciartelli, 2013)."),
        h("li", null, h("strong", null, "Auf die Klausur ausgerichtet. "), "Reicht ein Abstand über den Beginn des Endspurts hinaus, kommt die Karte oder Aufgabe schon dann wieder. So siehst du alles kurz vor der Klausur noch einmal."),
        h("li", null, h("strong", null, "Erst überlegen. "), "Wer sich zuerst ohne Auswahl erinnert, übt den Abruf statt das Ausschlussverfahren (Learning Scientists, 2018)."),
        h("li", null, h("strong", null, "Geraten zählt nicht. "), "Rückmeldung hilft gerade bei richtigen, aber unsicheren Antworten (Butler, Karpicke & Roediger, 2008). Geratene Treffer kommen deshalb wieder."),
        h("li", null, h("strong", null, "Spielerisch, aber ehrlich. "), "Punkte, Serie und Stempel verbessern Lernen und Motivation leicht (Sailer & Homner, 2020). XP gibt es nur für echten Abruf."),
        h("li", null, h("strong", null, "Kleine Hürde. "), "Für die Serie reicht eine kurze Lektion am Tag. Bei Duolingo blieben so mehr Menschen dran als mit einem hohen Pflichtziel (Yu, 2020)."))),
    lernstandKarte(), // ab 5.87
    S.cloud ? h("details", { class: "blatt" }, h("summary", { "data-k": "datenschutz" }, ic("info"), "Datenschutz"),
      h("ul", { class: "klein" },
        h("li", null, "Ohne Anmeldung bleibt dein Lernstand nur in diesem Browser."),
        h("li", null, "Mit Anmeldung landen Lernstand, Verlauf, XP und Serie in Fabians Firebase-Projekt bei Google. Firebase führt dazu Name und E-Mail deines Google-Kontos in seiner Nutzerliste."),
        h("li", null, "Lesen und ändern kann deinen Stand nur dein eigenes Konto. Beim Abmelden wird er aus diesem Browser entfernt."),
        h("li", null, "Angemeldete sehen in der Rangliste dein öffentliches Profil: Name, Level, Titel, XP (gesamt und je Tag der letzten 7 Tage), Serie, Stempelzahl und Fortschritt in Prozent. Antworten und Fehler sieht niemand. Stellst du unter „Freunde“ auf privat, wird das Profil gelöscht."),
        h("li", null, "Freundschaften speichern nur, wer mit wem befreundet ist. Entfernen kann sie jede der beiden Seiten."),
        h("li", null, "Schriften, Grafiken und das Anmeldeprogramm liegen auf dieser Seite. Damit sich die Google-Anmeldung beim ersten Tippen öffnet, bereitet die Seite sie vor. Auf Handys und in Safari lädt sie dazu schon vorher ein unsichtbares Fenster von Firebase (Google). Lernstände gehen dabei nicht hinaus."),
        h("li", null, "KI-Chat (nur mit Anmeldung): Deine Fragen und der bisherige Chat gehen an die KI-Zentrale dieser Seite und von dort an KI-Anbieter (Groq in den USA, für Fabian auch Google). Gespeichert wird der Chat nur in diesem Browser. Bitte gib dort nichts Persönliches ein."),
        h("li", null, "Fehler melden (KI-Antwort oder Aufgabe): Frage, Antwort und deine Notiz gehen ohne Namen und Konto als Meldung in Fabians privates GitHub-Projekt. Eine KI prüft sie an den Folien. Bestätigte Fehler werden zu kurzen Regeln, die allen Nutzern bessere Antworten geben."),
        h("li", null, "Wenn du deinen Stand löschen lassen willst, sag Fabian Bescheid."))) : null,
    fuss()];
}
