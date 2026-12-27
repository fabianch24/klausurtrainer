/* ---------- Navigation und Rahmen ---------- */
const IN_CLAUDE = !!(window.claude && typeof window.claude.use === "function");
// Eine Seite öffnen. Verlauf, Zurück-Geste und Bildlaufstand: 67-verlauf.js
const BILDLAUF_WIEDER = new Set(["start", "tag", "ki", "erfolge", "pruefung", "vorlesung", "recap", "folien", "lernzettel", "suche"]); // beim erneuten Öffnen an der letzten Stelle, zurück immer
function geh(name, extra) {
  const ziel = wegZiel; wegZiel = null; // Zurück (Wischen oder Knopf): Es geht zur vorigen Seite, egal welche der Aufruf nennt
  let a = { ...(extra || {}), name }; const vorher = S.ansicht || {};
  if (ziel && (ziel.still || seiteKey(a) !== seiteKey(vorher))) a = ziel.a;
  menueZu(); blattZu(true, true);
  if (!S.lektion && !S.ergebnis && !S.bildlaufAus) bildlaufMerken(); // während und nach einer Lektion gilt der Stand vom Start der Lektion
  S.bildlaufAus = false;
  const richtung = ziel && ziel.still ? "zurueck" : wegGehen(a);
  S.ansicht = a; ls.set("kt-ansicht5", a);
  S.ergebnis = null;
  const stelle = richtung === "zurueck" || richtung === "zu" || BILDLAUF_WIEDER.has(a.name) ? BILDLAUF[bildlaufKey(a)] : null;
  const zeigen = () => { render(); bildlaufHerstellen(stelle); };
  if (ziel && ziel.still) { auftrittAb = -1e9; return zeigen(); } // beim Wischen hat das Telefon die Bewegung schon gezeigt
  // Die angetippte Prüfungskachel wird zur Kopfkarte der Prüfung, beim Zurückgehen wieder zur Kachel.
  const kachel = (pid) => () => { const k = pid && $app.querySelector('[data-k="p-' + pid + '"]'); return k && k.closest(".fach-karte"); }, kopf = () => $app.querySelector(".pkopf");
  const held = a.name === "pruefung" && vorher.name === "start" ? { alt: kachel(a.pid), neu: kopf }
    : vorher.name === "pruefung" && a.name === "start" ? { alt: kopf, neu: kachel(vorher.pid) } : null;
  wechsel(zeigen, held, richtung);
}
// Bildschirmwechsel (ab 5.33, Richtungen ab 7.2 wie auf dem iPhone): „vor“ schiebt die neue Seite von rechts herein, „zurueck“ schiebt sie wieder
// hinaus, „reiter“ blendet nur kurz über, „auf“ und „zu“ fahren eine Lektion von unten hoch und wieder hinunter (stil.css, data-richtung).
// held (alt, neu) verwandelt ein Element ins andere. Ohne View Transitions blendet der Inhalt kurz ein (.auftritt).
// Bei „Bewegung reduzieren“ und in automatischen Tests (BEWEGT, 10-kern.js) sofort.
const BEWEGUNG_AUS = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
let auftrittAb = -1e9, auftrittUhr = 0;
let uebergang = null;
function uebergangFertig() { if (uebergang) try { uebergang.skipTransition(); } catch (e) {} uebergang = null; }
function wechsel(aendern, held, richtung) {
  uebergangFertig();
  if (wischStill) return aendern(); // die Wischgeste hat die Bewegung schon gezeigt
  const vt = BEWEGT && !!document.startViewTransition && !BEWEGUNG_AUS.matches && !document.hidden;
  if (!vt) { if (BEWEGT && !BEWEGUNG_AUS.matches) auftrittAb = performance.now(); return aendern(); }
  const alt = held && held.alt(); let neu = null;
  if (alt) alt.style.viewTransitionName = "held";
  document.documentElement.dataset.richtung = alt ? "held" : richtung || "vor";
  try {
    const t = uebergang = document.startViewTransition(() => {
      if (alt) alt.style.viewTransitionName = "";
      aendern();
      neu = held && held.neu();
      if (alt && neu && neu.getBoundingClientRect().top < innerHeight) neu.style.viewTransitionName = "held"; else neu = null;
    });
    t.ready.catch(() => {});
    t.updateCallbackDone.catch((e) => console.error(e));
    const ende = () => { if (neu) neu.style.viewTransitionName = ""; if (uebergang === t) uebergang = null; };
    t.finished.then(ende, ende);
  } catch (e) { uebergang = null; if (alt) alt.style.viewTransitionName = ""; aendern(); }
}
// Zurück-Knopf: führt zur vorigen Seite und nennt sie (wie beim iPhone), ohne Verlauf zur Elternseite aus onclick. „Abbrechen“ und „Aufhören“ behalten ihren Namen.
const SEITEN_NAMEN = { start: "Lernen", tag: "Mein Tag", ki: "KI-Chat", erfolge: "Ich", suche: "Suche", freunde: "Freunde", profil: "Einstellungen", lernzettel: "Lernzettel", test: "Test", ueben: "Üben", fehlerheft: "Fehlerheft", merkliste: "Gemerkt", offen: "Offene Fragen", recap: "Zusammenfassung", folien: "Folien" };
const seitenName = (a) => (a.name === "pruefung" ? pruefung(a.pid) && pruefName(pruefung(a.pid)) : a.name === "vorlesung" ? "Vorlesung " + a.nr : SEITEN_NAMEN[a.name]) || "Zurück";
function zurueck(text, onclick) {
  const v = wegNr > 0 && wegOben().art === "seite" ? WEG[wegNr - 1] : null;
  const el = h("button", { class: "zurueck", "data-k": "zurueck", onclick: () => {
    const z = wegNr > 0 && wegOben().art === "seite" ? (wegZiel = { a: WEG[wegNr - 1].a }) : null;
    onclick(); if (z && wegZiel === z) wegZiel = null;
  } }, ic("chevron-l"), v && !/^(Abbrechen|Aufhören)$/.test(text) ? seitenName(v.a) : text);
  el.auf = onclick; return el;
}
const knopf = (text, onclick, k, cls, mehr) => h("button", { class: "knopf " + (cls || ""), "data-k": k, onclick, ...(mehr || {}) }, text);
function setzeOpt(patch) { Object.assign(S.opt, patch); ls.set("kt-opt", S.opt); setzeThema(); render(); }
function setzeThema() {
  if (IN_CLAUDE) return; // in Claude bestimmt die Umgebung hell oder dunkel
  const t = S.opt.thema, r = document.documentElement;
  if (t === "hell") r.setAttribute("data-theme", "light"); else if (t === "dunkel") r.setAttribute("data-theme", "dark"); else r.removeAttribute("data-theme");
  const farbe = getComputedStyle(r).getPropertyValue("--papier").trim(); // Statusleiste passend zur gewählten Farbe, nicht nur zum Gerät
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.dataset.von = m.dataset.von || m.content; m.content = t === "hell" || t === "dunkel" ? farbe : m.dataset.von; });
  startbild(farbe);
}
// Startbild (ab 7.3): Beim Öffnen vom Home-Bildschirm zeigt das iPhone sonst kurz eine weiße Fläche, bevor irgendetwas von der App läuft. Es nimmt
// das Bild einmal, wenn man die App zum Home-Bildschirm hinzufügt. Deshalb nur in Safari auf dem iPhone, in der Farbe des Papiers und genau in Bildschirmgröße.
function startbild(farbe) {
  if (!/iPhone/.test(navigator.userAgent) || navigator.standalone) return;
  try {
    const c = document.createElement("canvas"), d = window.devicePixelRatio || 1; c.width = Math.round(screen.width * d); c.height = Math.round(screen.height * d);
    const x = c.getContext("2d"); x.fillStyle = farbe; x.fillRect(0, 0, c.width, c.height);
    let l = document.querySelector('link[rel="apple-touch-startup-image"]'); if (!l) { l = document.createElement("link"); l.rel = "apple-touch-startup-image"; document.head.append(l); }
    l.href = c.toDataURL("image/png"); c.width = c.height = 0;
  } catch (e) {}
}
function render() {
  if (!S.index) return;
  if (S.ansicht && S.ansicht.name === "faecher") S.ansicht.name = "start"; // gemerkter Reiter von vor 7.1
  const fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
  const vollbild = !!(S.lektion || S.klausur || (S.ergebnis && S.ergebnis.art === "lektion") || (S.blitz && !S.blitz.vorbei && S.ansicht && S.ansicht.name === "blitz" && S.ansicht.pid === S.blitz.pid) || (S.sprint && !S.sprint.vorbei && S.ansicht && S.ansicht.name === "sprint" && S.ansicht.pid === S.sprint.pid) || (S.leiter && !S.leiter.vorbei && S.ansicht && S.ansicht.name === "leiter" && S.ansicht.pid === S.leiter.pid));
  document.body.classList.toggle("im-spiel", vollbild); $app.classList.toggle("leise", leise);
  clearInterval(tick);
  // Auftritt der Bausteine (siehe wechsel); wird währenddessen neu gezeichnet, laufen die Animationen an der gleichen Stelle weiter.
  const seit = performance.now() - auftrittAb; clearTimeout(auftrittUhr);
  $app.classList.toggle("auftritt", seit < 1100); $app.style.setProperty("--seit", Math.round(Math.max(0, seit)) + "ms");
  if (seit < 1100) auftrittUhr = setTimeout(() => $app.classList.remove("auftritt"), 1150 - seit);
  // Der Himmel nimmt die Farbe der offenen Prüfung an.
  if ($himmel) { const a = S.ansicht || {}, pid = (S.lektion || S.klausur || S.ergebnis || (["pruefung", "vorlesung", "recap", "folien", "ueben", "test", "lernzettel", "blitz", "sprint", "leiter", "felder", "druck", "fehlerheft", "merkliste"].includes(a.name) ? a : {})).pid; $himmel.className = pid ? "fach-" + pid : ""; }
  if (S.lektion) return zeichneLektion();
  const zeige = (x) => $app.replaceChildren(...[x].flat(Infinity).filter(Boolean));
  if (S.klausur) { zeige(viewKlausur()); startTimer(); }
  else if (S.ergebnis) zeige(S.ergebnis.art === "klausur" ? viewKlausurErgebnis() : viewErgebnis());
  else {
    const a = S.ansicht || {}, p = a.pid && pruefung(a.pid);
    if (a.name === "pruefung" && p) zeige(viewPruefung(p));
    else if (a.name === "vorlesung" && p && S.einheiten[a.mid]) zeige(viewVorlesung(p, a.mid, a.nr));
    else if (a.name === "recap" && p && S.module[a.mid]) zeige(viewRecap(p, S.module[a.mid], a.nr, a.danach));
    else if (a.name === "folien" && p && S.module[a.mid]) zeige(viewFolien(p, S.module[a.mid], a.nr));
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
  zeichneRahmen(); blattFuellen();
  if (S.levelUp && !S.klausur) zeigeLevelUp(); // nie mitten in Lektion (oben schon zurück) oder Test
  if (fokus && !MENUE && !BLATT) { const el = document.querySelector('[data-k="' + fokus + '"]'); if (el) el.focus({ preventScroll: true }); }
}
// Kopf und Reiter (ab 7.0): Hauptseiten haben einen großen Titel, Unterseiten wie in iOS links „Zurück“ und rechts die drei Punkte.
// Beides legen die Seiten als erste Bausteine an (zurueck(), mehrKnopf(… "kopf-mehr")), hier wandern sie in die Kopfleiste.
const HAUPTSEITEN = { start: () => (jetztStunde() < 5 ? "Gute Nacht" : jetztStunde() < 11 ? "Guten Morgen" : jetztStunde() < 18 ? "Hallo" : "Guten Abend") + (meinName() ? ", " + meinName().split(/\s+/)[0] : ""), tag: () => "Mein Tag", ki: () => "KI-Chat", erfolge: () => "Ich" };
const jetztStunde = () => new Date(jetzt()).getHours();
function zeichneRahmen() {
  const se = serieStand(), lg = lage(), a = (S.ansicht || {}).name || "start", haupt = HAUPTSEITEN[a];
  const zur = $app.querySelector(":scope > .zurueck"), mehr = [...$app.querySelectorAll(":scope > .kopf-mehr")];
  document.body.classList.toggle("unterseite", !haupt);
  document.body.dataset.seite = a;
  $kopf.replaceChildren(h("div", { class: "innen" },
    haupt ? h("h1", { class: "kopf-titel" }, haupt()) : zur || h("button", { class: "zurueck", onclick: () => geh("start") }, ic("chevron-l"), "Start"),
    h("div", { class: "status" },
      h("div", { class: "stand-pille" + (lg.heute >= lg.ziel ? " voll" : ""), style: "--anteil:" + Math.round(100 * Math.min(1, lg.ziel ? lg.heute / lg.ziel : 0)) + "%" },
        h("button", { class: "serie" + (se.heuteOk ? "" : " aus"), "data-k": "serie", onclick: () => geh("erfolge"), title: se.heuteOk ? "Serie, heute schon gelernt" : "Serie, heute noch offen", "aria-label": "Serie: " + mehrzahl(se.serie, "Tag", "Tage") }, ic("flamme"), se.serie),
        h("button", { class: "xp", "data-k": "xp-heute", onclick: () => geh("erfolge"), title: "XP heute und Tagesziel", "aria-label": lg.heute + "/" + lg.ziel + " XP heute" }, lg.heute + "/" + lg.ziel)),
      mehr)));
  const meinTag = typeof tagSichtbar === "function" && tagSichtbar();
  const reiter = [["start", "Lernen", "hut", ["start", "pruefung", "vorlesung", "recap", "folien", "ueben", "test", "lernzettel", "suche", "blitz", "sprint", "leiter", "felder", "offen", "druck", "fehlerheft", "merkliste"].concat(meinTag ? [] : ["tag"])],
    meinTag ? ["tag", "Mein Tag", "kalender", ["tag"]] : null, kiSichtbar() ? ["ki", "KI", "chat", ["ki"]] : null,
    ["erfolge", "Ich", "person", ["erfolge", "freunde", "profil"]]].filter(Boolean);
  // Bewegung wie im Kraftbuch (ab 5.66): Symbol gibt beim Tippen nach und hüpft, wenn der Reiter wechselt (nur beim Wechsel, nicht bei jedem Neuzeichnen)
  const aktiv = (reiter.find(([, , , namen]) => namen.includes(a)) || [])[0], gewechselt = aktiv !== zeichneRahmen.zuletzt; zeichneRahmen.zuletzt = aktiv;
  const pilleVorher = $tabs.querySelector(".tab-pille"), pilleLage = pilleVorher && pilleVorher.getBoundingClientRect();
  $tabs.replaceChildren(h("div", { class: "innen", style: "--n:" + reiter.length }, reiter.map(([ziel, text, icon, namen]) => { const an = namen.includes(a) && !S.ergebnis;
    return h("button", { class: "tab" + (gewechselt && ziel === aktiv && !S.ergebnis ? " neu" : ""), "data-k": "nav-" + ziel, "aria-current": an ? "page" : null, onclick: () => (an && a === ziel ? window.scrollTo({ top: 0, behavior: BEWEGUNG_AUS.matches ? "auto" : "smooth" }) : geh(ziel)) },
      an ? h("span", { class: "tab-pille", "aria-hidden": "true" }) : null, ic(icon), h("span", null, text)); })));
  if (gewechselt) pilleGleiten(pilleLage);
}
const fachKlasse = (p) => "fach-" + p.id;
const FACH_ICON = { bwa: "hut", fd1: "buch", fw1: "chat", g1: "rechner" };
const fachIcon = (p) => FACH_ICON[p.id] || "heft";
// Verständliche Namen: Abkürzungen wie FD1 oder FW1 erscheinen nie allein, nur neben dem ausgeschriebenen Namen.
const pruefName = (p) => p.kurz;
// Ring um eine Zahl oder ein Häkchen (Vorlesungen, Tagesziel)
function ring(anteil, mitte, cls) {
  const r = 27, u = 2 * Math.PI * r, w = Math.max(0, Math.min(1, anteil || 0));
  return h("span", { class: "ring " + (cls || "") + (w >= 1 ? " voll" : ""), "aria-hidden": "true" },
    s("svg", { viewBox: "0 0 60 60" }, s("circle", { class: "spur", cx: 30, cy: 30, r }), w > 0 ? s("circle", { class: "wert", cx: 30, cy: 30, r, "stroke-dasharray": u.toFixed(1), "stroke-dashoffset": (u * (1 - w)).toFixed(1) }) : null),
    h("span", { class: "mitte" }, mitte));
}
const leiste = (anteil, cls) => { const el = h("div", { class: "leiste " + (cls || "") }, h("i")); el.firstChild.style.width = Math.round(Math.min(1, anteil) * 100) + "%"; return el; };

/* ---------- Lernen (Startseite): was jetzt dran ist und der Lernweg des Fachs, sonst nichts ---------- */
function ziel() { // Was als Nächstes dran ist: [Prüfung, Art, Lektion]
  const plan = heutePlan(), p = heuteFach(plan); if (!p) return null;
  const st = standPruefung(p), next = naechsteLektion(p, ls.get("kt-mid", null));
  return { p, st, next, plan };
}
function starteWiederholen(p) { starteLektion({ pid: p.id, titel: "Wiederholen", art: "wdh", schritte: wiederholSchritte(p), unter: p.kurz }); }
const zumFach = (p, reiter) => { ls.set("kt-pid", p.id); geh("pruefung", { pid: p.id, ...(reiter ? { reiter } : {}) }); };
const weiterImFach = (p) => { const n = naechsteLektion(p, ls.get("kt-mid", null)); if (n) { ls.set("kt-pid", p.id); ls.set("kt-mid", n.E.mid); startePfadLektion(p, n.E, n.l); } };
const lerntFaecher = () => (S.index.pruefungen || []).filter((p) => modsVon(p).length && standPruefung(p).lekt > 0);
function fachMenue(p) { // Drei Punkte oder langes Drücken auf einem Fach
  const st = standPruefung(p), next = naechsteLektion(p, ls.get("kt-mid", null));
  return [next ? { t: "Weiterlernen", ic: "pfeil-r", k: "fm-weiter", los: () => weiterImFach(p) } : null,
    st.faellig ? { t: "Wiederholen", sub: st.faellig + " fällig", ic: "wdh", k: "fm-wdh", los: () => starteWiederholen(p) } : null,
    { t: "Lernzettel", ic: "buch", k: "fm-lernzettel", los: () => geh("lernzettel", { pid: p.id }) },
    st.fGesamt ? { t: p.klausur ? "Probeklausur" : "Test", ic: "medaille", k: "fm-test", los: () => geh("test", { pid: p.id }) } : null, "-",
    { t: "Üben und Spiele", ic: "ziel", k: "fm-ueben", los: () => zumFach(p, "ueben") }, { t: "Plan", ic: "kalender", k: "fm-plan", los: () => zumFach(p, "plan") }];
}
function viewStart() {
  const out = [], z = ziel(), a = aktiveKlausur(), af = allesFaellig();
  out.push(mehrKnopf("start-mehr", null, () => [
    fokusStand() ? null : { t: "Fokus " + FOKUS_MIN + (fokusRundenHeute() ? " · " + fokusRundenHeute() + "×" : ""), sub: FOKUS_MIN + " Minuten am Stück lernen", ic: "uhr", k: "fokus-start", los: () => fokusStart() },
    af.je.length > 1 ? { t: "Alles Fällige mischen", sub: af.n + " aus " + af.je.length + " Fächern", ic: "wdh", k: "alles-faellig", los: () => starteAllesFaellig(z && z.p.id) } : null], "kopf-mehr"));
  if (a) out.push(h("div", { class: "streifen" }, h("span", { class: "dehn" }, h("strong", null, "Angefangener Test"), h("small", null, pruefung(a.pid).kurz + " · Aufgabe " + (a.idx + 1) + " von " + a.items.length)),
    knopf("Fortsetzen", () => testZeigen(a), "test-weiter", "klein"),
    mehrKnopf("test-mehr", "Angefangener Test", [{ t: "Verwerfen", ic: "muell", rot: true, k: "test-weg", los: () => { ls.del("kt-aktiv"); render(); toast("Test verworfen", { t: "Rückgängig", los: () => { ls.set("kt-aktiv", a); render(); } }); } }])));
  out.push(klausurTagKarte()); // ab 6.03: Vortag und Klausurtag ganz oben
  out.push(nameKarte(), sichtHinweis(), fokusPauseKarte());
  if (S.speicherFehler) out.push(h("p", { class: "klein fehler" }, "Speichern online hat nicht geklappt (" + S.speicherFehler + "). Dein Stand bleibt in diesem Browser."));
  if (z) out.push(heldKarte(z));
  out.push(neuKarte(), tagesfrageZeile());
  out.push(faecherListe()); // ab 7.1: Fächer stehen hier statt in einem eigenen Reiter
  const rechts = [z && z.next ? lernweg(z) : null, S.cloud && !S.nutzer && !angemeldetErwartet() ? kontoBox() : null].filter(Boolean);
  const kopf = out.shift(); // die drei Punkte wandern in die Kopfleiste
  return [kopf, h("div", { class: "spalten" + (rechts.length ? "" : " eine") }, h("div", { class: "spalte" }, out), rechts.length ? h("div", { class: "spalte" }, rechts) : null)]; // am PC nebeneinander
}
function heldKarte({ p, st, next, plan }) {
  const faecher = lerntFaecher(), heute = plan.find((x) => x.p.id === p.id), genug = !!heute && heute.fertig, tage = p.ohneKlausur ? null : tagNr(keyZuMs(p.datum)) - tagNr(jetzt());
  const knoepfe = [];
  // ab 7.45: Ist die Wiederholungs-Portion für heute geschafft, kommt die Lektion zuerst und Wiederholen ohne Zahl darunter
  const rest = st.faellig ? wdhRest(p, st) : 0, wdhZuerst = st.faellig > 0 && (rest > 0 || !next) && !(next && knappMinuten()); // ab 7.53: wird es knapp, zuerst neuer Stoff
  const wdhKnopf = (cls) => knopf(["Wiederholen", rest ? h("span", { class: "marker" }, rest) : null], () => starteWiederholen(p), "wdh-start", cls);
  if (wdhZuerst) knoepfe.push(wdhKnopf("gold gross breit"));
  if (next) knoepfe.push(knopf([wdhZuerst ? "Weiter im Lernweg" : genug && heute.soll ? "Noch eine Lektion" : st.anteil || st.fertig ? "Weiterlernen" : "Loslegen", ic("pfeil-r")], () => { ls.set("kt-mid", next.E.mid); startePfadLektion(p, next.E, next.l); }, "weiter", wdhZuerst ? "durchsichtig breit" : "gold gross breit"));
  if (st.faellig > 0 && !wdhZuerst) knoepfe.push(wdhKnopf("durchsichtig breit"));
  if (!knoepfe.length) knoepfe.push(knopf("Frei üben", () => geh("ueben", { pid: p.id }), "weiter", "gold gross breit"));
  const karte = h("section", { class: "held " + fachKlasse(p), "data-k": "held" },
    h("h2", null, p.kurz),
    h("div", { class: "held-oben" }, h("p", { class: "dehn" }, next ? ["Vorlesung " + next.E.nr, h("br"), next.l.titel] : st.faellig ? "Nur noch wiederholen" : "Alles geschafft"),
      heldBild(), tage != null && tage >= 0 ? h("div", { class: "held-tage" }, h("strong", null, tage === 0 ? "heute" : tage), tage === 0 ? "Klausur" : tage === 1 ? "Tag" : "Tage") : null),
    h("div", { class: "held-knoepfe" }, knoepfe),
    heuteListe(plan, p),
    faecher.length > 1 && faecher.some((f) => !plan.some((x) => x.p.id === f.id)) ? h("button", { type: "button", class: "held-wechsel", "data-k": "fach-wechseln", "aria-haspopup": "menu", onclick: (ev) => menue(ev.currentTarget, "Was lernst du gerade?", faecher.map((f) => ({ t: f.kurz, an: f.id === p.id, k: "wechsel-" + f.id, los: () => heuteWaehlen(f.id, plan) }))) }, "Fach wechseln") : null);
  return halten(karte, p.kurz, () => fachMenue(p));
}
// Zeichnung aus Geminis Entwurf: Heft mit Trieb
const heldBild = () => s("svg", { class: "held-bild", viewBox: "0 0 100 100", "aria-hidden": "true" },
  s("rect", { x: 20, y: 34, width: 52, height: 46, rx: 9, fill: "#FBF7F0" }), s("rect", { x: 20, y: 34, width: 10, height: 46, rx: 5, fill: "#E6AE3F" }),
  s("path", { d: "M38 49h24M38 59h19", stroke: "#C8C1B4", "stroke-width": 3.5, "stroke-linecap": "round" }), s("path", { d: "M38 69h14", stroke: "#DF7A47", "stroke-width": 3.5, "stroke-linecap": "round" }),
  s("path", { d: "M62 34C62 21 71 14 82 14C82 26 74 34 62 34Z", fill: "#75B58B" }), s("path", { d: "M62 34C62 24 55 18 46 18C46 28 53 34 62 34Z", fill: "#A3D3B3" }));
function tagesfrageZeile() { // Frage des Tages als eine Zeile, die Frage selbst im Blatt; beantwortet verschwindet sie bis morgen
  const t = tagesfrageId(); if (!t) return null;
  const st = ls.get("kt-tagesfrage", null); if (st && st.tag === heuteKey() && st.id === t.id) return null;
  return liste(zeile({ ic: "stern", farbe: "gold", t: "Frage des Tages", wert: "+" + TAGESFRAGE_XP + " XP", k: "tagesfrage-auf", los: () => blattAuf({ titel: "Frage des Tages", k: "tagesfrage-blatt", inhalt: () => tagesfrageKarte() }) }));
}
// Lernweg: höchstens vier Vorlesungen rund um die nächste, der Rest steht auf der Fachseite
function lernweg({ p, next }) {
  const alle = S.einheiten[next.E.mid].filter((E) => E.lektionen.length), i = Math.max(0, alle.findIndex((E) => E.nr === next.E.nr)), ab = Math.max(0, Math.min(i - 1, alle.length - 4));
  return h("section", { class: "abschnitt " + fachKlasse(p) },
    kopfzeile("Dein Lernweg", h("button", { type: "button", class: "text-knopf klein", "data-k": "lernweg-alle", onclick: () => { ls.set("kt-mid", next.E.mid); zumFach(p, "vl"); } }, "Alle " + alle.length)),
    h("div", { class: "weg" }, alle.slice(ab, ab + 4).map((E) => vorlesungZeile(p, E, E.nr === next.E.nr))));
}
function vorlesungMenue(p, E) {
  const ue = { pid: p.id, mid: E.mid, nr: E.nr }, next = E.lektionen.find((l) => !lektFertig(E, l)), pdf = folienBildMoeglich(E.v);
  return [next ? { t: "Weiterlernen", sub: next.titel, ic: "pfeil-r", k: "vm-weiter", los: () => { ls.set("kt-pid", p.id); startePfadLektion(p, E, next); } } : null,
    E.v.recap ? { t: "Zusammenfassung", ic: "buch", k: "vm-recap", los: () => { S.opt.mitlesen = false; ls.set("kt-opt", S.opt); geh("recap", ue); } } : null,
    pdf ? { t: "Folien", ic: "heft", k: "vm-folien", los: () => { S.opt.mitlesen = true; ls.set("kt-opt", S.opt); geh("recap", ue); } } : null, "-",
    einstufungMoeglich(E) ? { t: "Kann ich schon", sub: "Kurz testen und abhaken", ic: "check", k: "einstufen-" + E.mid + "-" + E.nr, los: () => starteEinstufung(p, E) } : null,
    kiSichtbar() ? { t: "Mit der KI üben", ic: "chat", k: "vm-ki", los: () => kiUeben(p, E.mid, E.nr) } : null];
}
const sitzZeile = (st, cls) => h("span", { class: "sitz " + cls, "data-k": "sitz" }, st.wort ? h("strong", { class: st.art }, st.wort) : null, st.wort ? " · " : null, st.rest);
function vorlesungZeile(p, E, aktuell) {
  const se = standEinheit(E), leer = !E.lektionen.length, fertig = !leer && se.fertig === se.lektionen, sitz = sitzStand(E);
  const el = h("div", { class: "einheit weg-zeile" + (aktuell ? " aktuell" : "") + (fertig ? " fertig" : ""), "data-k": "einheit-" + E.mid + "-" + E.nr },
    h("button", { type: "button", class: "weg-knopf", "data-k": "vl-" + E.mid + "-" + E.nr, onclick: () => { ls.set("kt-pid", p.id); geh("vorlesung", { pid: p.id, mid: E.mid, nr: E.nr }); } },
      ring(leer ? 0 : se.fertig / se.lektionen, fertig ? ic("check") : E.nr),
      h("span", { class: "zl-mitte" }, h("span", { class: "zl-titel" }, E.titel), sitz ? sitzZeile(sitz, "zl-sub") : h("span", { class: "zl-sub" }, leer ? "Noch kein Stoff" : fertig ? "Geschafft" : se.fertig ? se.fertig + " von " + se.lektionen + " geschafft" : mehrzahl(se.lektionen, "Lektion", "Lektionen")))),
    leer ? null : mehrKnopf("vlm-" + E.mid + "-" + E.nr, "Vorlesung " + E.nr, () => vorlesungMenue(p, E)));
  return leer ? el : halten(el, "Vorlesung " + E.nr, () => vorlesungMenue(p, E));
}

/* ---------- Fächer ---------- */
function faecherListe() {
  const ps = (S.index.pruefungen || []).slice().sort((x, y) => (x.ohneKlausur ? 1 : 0) - (y.ohneKlausur ? 1 : 0) || x.datum.localeCompare(y.datum));
  return h("section", { class: "abschnitt" },
    kopfzeile("Deine Fächer", h("button", { type: "button", class: "text-knopf klein", "data-k": "suche", onclick: () => geh("suche") }, "Im Stoff suchen")),
    h("div", { class: "faecher" }, ps.map((p) => {
      const st = standPruefung(p), hat = modsVon(p).length > 0 && st.lekt > 0, reife = hat ? reifeVon(p) : null, ohnePlan = hat && reife == null;
      const d = new Date(p.datum + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long" });
      const el = h("div", { class: "fach-karte " + fachKlasse(p) },
        h("button", { type: "button", class: "fach-knopf", "data-k": "p-" + p.id, onclick: () => zumFach(p) },
          h("span", { class: "fach-ic" }, ic(fachIcon(p))),
          h("span", { class: "zl-mitte" }, h("span", { class: "fach-name" }, p.kurz), h("span", { class: "zl-sub" }, p.ohneKlausur ? "ohne Klausur" : "Klausur " + d),
            hat ? leiste(reife == null ? st.anteil : reife / 100, "fach") : h("span", { class: "zl-sub" }, "Noch kein Stoff"),
            ohnePlan && st.faellig ? h("span", { class: "fach-heute" }, h("span", null, st.faellig + " fällig")) : null)),
        hat ? h("div", { class: "fach-rechts" }, reife == null ? null : h("span", { class: "fach-proz", title: "Klausurreife" }, reife + " %", h("small", null, "reif")), mehrKnopf("fach-mehr-" + p.id, p.kurz, () => fachMenue(p))) : null);
      return hat ? halten(el, p.kurz, () => fachMenue(p)) : el;
    })));
}

function fuss() {
  const text = { konto: "Gespeichert in deinem Claude-Konto.", google: S.ohneNetz ? "Kein Netz: in diesem Browser gespeichert, wird später hochgeladen." : "Online gespeichert.", laedt: "Lernstand wird geladen …", browser: IN_CLAUDE || !S.cloud ? "Gespeichert in diesem Browser." : "Ohne Anmeldung nur in diesem Browser gespeichert." }[S.speicher] || "";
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
    S.abmeldeStand === "fragt" ? null : knopf([ic("aus"), S.abmeldeStand ? "Sichert …" : "Abmelden"], abmelden, "abmelden", "klein zweit"),
    S.abmeldeStand === "fragt" ? h("div", { class: "abmelde-frage", role: "alert", style: "flex-basis:100%;display:flex;flex-wrap:wrap;gap:8px" },
      h("p", { class: "klein", style: "flex-basis:100%" }, "Dein neuester Lernstand konnte nicht online gesichert werden. Meldest du dich jetzt ab, kann er verloren gehen."),
      knopf("Angemeldet bleiben", () => { S.abmeldeStand = null; render(); }, "abmelden-nein", "klein"),
      knopf("Trotzdem abmelden", () => abmelden(true), "abmelden-ja", "klein zweit")) : null,
    fehler);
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

/* ---------- Ein Fach: Vorlesungen, Üben, Plan ---------- */
const LEKT_ICON = { recap: "buch", karten: "karten", fragen: "ziel", wf: "wf", abschluss: "pokal" };
const lektText = (l) => ({
  recap: "Das Wichtigste auf einen Blick",
  karten: mehrzahl(l.ids.length, "Karte", "Karten"),
  fragen: mehrzahl(l.ids.length, "Aufgabe", "Aufgaben"),
  wf: mehrzahl(l.ids.length, "Aussage", "Aussagen"),
  abschluss: "Bis zu 10 gemischte Aufgaben",
})[l.typ];
const lernSchalter = () => [ // Einstellungen zum Lernweg, in den Menüs von Fach und Vorlesung
  { t: "Zusammenfassung zuerst", sub: "Vor den Fragen lesen", an: vorlesenAn(), k: "opt-vorlesen", los: () => { setzeOpt({ vorlesen: !vorlesenAn() }); } },
  { t: "Karteikarten zeigen", an: kartenAn(), k: "opt-karten", los: () => { S.opt.karten = !kartenAn(); einheitenNeuBauen(); setzeOpt({}); } }];
const FACH_REITER = [["vl", "Vorlesungen"], ["ueben", "Üben"], ["plan", "Plan"]];
function viewPruefung(p) {
  const ms = modsVon(p), st = standPruefung(p), hat = ms.length && st.lekt;
  S.fachReiter = S.fachReiter || {};
  const reiter = (S.ansicht && S.ansicht.name === "pruefung" && S.ansicht.reiter) || S.fachReiter[p.id] || "vl"; S.fachReiter[p.id] = reiter;
  const out = [zurueck("Lernen", () => geh("start"))];
  out.push(mehrKnopf("fach-mehr", p.kurz, () => [
    hat ? { t: "Lernzettel", ic: "buch", k: "fm-lernzettel", los: () => geh("lernzettel", { pid: p.id }) } : null,
    { t: "Infos zur Prüfung", ic: "info", k: "infos", los: () => infoBlatt(p) },
    hat && !p.ohneKlausur ? { t: "Lernplan in den Kalender", ic: "kalender", k: "plan-kalender", los: () => planKalender(p) } : null, "-",
    hat ? lernSchalter() : null, "-",
    hat ? [{ t: "Lernpaket für ChatGPT", ic: "teilen", k: "lernpaket", los: () => lernpaketTeilen(p) }, { t: "Karten für Anki", ic: "karten", k: "anki-export", los: () => ankiTeilen(p) }, "-", // ab 6.06
      { t: "Lernstand zurücksetzen", ic: "muell", rot: true, k: "reset", los: () => resetBlatt(p) }] : null], "kopf-mehr"));
  out.push(h("section", { class: "pkopf " + fachKlasse(p) }, h("span", { class: "fach-ic" }, ic(fachIcon(p))),
    h("div", { class: "dehn" }, h("h1", null, p.titel), h("p", { class: "klein leise" }, p.ohneKlausur ? "ohne Klausur" : "Klausur " + bisText(p.datum)))));
  if (!hat) return [...out, h("p", { class: "leise" }, "Für diese Prüfung gibt es noch keinen Stoff.")];
  out.push(h("div", { class: "segment voll", role: "tablist", "aria-label": "Bereich" }, FACH_REITER.map(([id, name]) => h("button", { type: "button", role: "tab", "data-k": "fr-" + id, "aria-selected": id === reiter ? "true" : "false",
    onclick: () => { S.fachReiter[p.id] = id; ansichtErsetzen({ ...S.ansicht, reiter: id }); render(); } }, name))));
  if (reiter === "vl") out.push(fachVorlesungen(p, ms)); else if (reiter === "ueben") out.push(fachUeben(p, ms, st)); else out.push(fachPlan(p));
  return out;
}
const teilWahl = (ms, mid, los, k, beide) => ms.length < 2 ? null : h("div", { class: "chips teilwahl", role: "group", "aria-label": "Teil" }, (beide ? [["", "Beide Teile"]] : []).concat(ms.map((m) => [m.id, teilName(m, true)])).map(([id, name]) =>
  h("button", { type: "button", class: "chip", "data-k": k + (id || "beide"), "aria-pressed": id === mid ? "true" : "false", onclick: () => los(id) }, name)));
function fachVorlesungen(p, ms) {
  let mid = ls.get("kt-mid", null); if (!ms.some((m) => m.id === mid)) mid = ms[0].id;
  const next = naechsteLektion(p, mid), dran = next && next.E.mid === mid ? next.E.nr : null;
  return [wiederholenBlock(p), teilWahl(ms, mid, (id) => { ls.set("kt-mid", id); render(); }, "tab-"), folienNeueKarte(p),
    h("div", { class: "weg " + fachKlasse(p) }, S.einheiten[mid].map((E) => vorlesungZeile(p, E, E.nr === dran)))];
}
function fachUeben(p, ms, st) {
  const rb = blitzRekorde()[spielKey(p)], rs = sprintRekorde()[spielKey(p)], rl = leiterRekorde()[spielKey(p)];
  const spiel = (icon, titel, sub, los, k) => h("button", { type: "button", class: "spiel-karte", "data-k": k, onclick: los }, ic(icon), h("strong", null, titel), h("small", null, sub));
  const spiele = [
    blitzPool(p).length >= 5 ? spiel("blitz", "Blitzrunde", rb ? "Bestwert " + rb : "60 Sekunden", () => geh("blitz", { pid: p.id }), "blitz-start") : null, // ab 5.75
    sprintPool(p).length >= 5 ? spiel("paare", "Begriffe-Sprint", rs ? "Bestzeit " + sprintZeitText(rs) : "Paare finden", () => geh("sprint", { pid: p.id }), "sprint-start") : null, // ab 5.79
    leiterPool(p).length >= LEITER_STUFEN ? spiel("pokal", "Wissensleiter", rl ? "Bestwert Stufe " + rl : "10 Stufen", () => geh("leiter", { pid: p.id }), "leiter-start") : null,
    felderSaetze(p).length ? spiel("regler", "Feldermodell", "Sätze zerlegen", () => { S.felder = null; geh("felder", { pid: p.id }); }, "felder-start") : null].filter(Boolean);
  const ids = merkIds(p), b = baustellen(p).reduce((a, x) => a + x.n, 0), mid = ls.get("kt-mid", null);
  return [h("div", { class: fachKlasse(p) }, liste(
      zeile({ ic: "wdh", t: "Wiederholen", sub: !st.faellig ? "Gerade nichts fällig" : wdhRest(p, st) ? null : "Für heute geschafft", wert: st.faellig && wdhRest(p, st) ? h("span", { class: "marker" }, wdhRest(p, st)) : null, k: "wdh", aus: !st.faellig, los: () => starteWiederholen(p) }),
      zeile({ ic: "medaille", t: p.klausur ? "Probeklausur" : "Test", sub: p.klausur ? "Wie in der Klausur" : "20 gemischte Aufgaben" + (testZeitWahl(p) ? " · " + testZeitWahl(p) + " Min." : ""), k: "test", aus: !st.fGesamt, los: () => geh("test", { pid: p.id }) }),
      offenPool(p).length ? zeile({ ic: "stift", t: "Offene Fragen", sub: "Selbst formulieren", k: "offen-start", los: () => { S.offeneFragen = null; geh("offen", { pid: p.id }); } }) : null, // ab 5.52, ohne Anmeldung ab 6.35
      kiSichtbar() ? zeile({ ic: "chat", t: "Mit der KI üben", k: "ki-ueben", los: () => kiUeben(p, ms.length > 1 && ms.some((m) => m.id === mid) ? mid : null) }) : null, // ab 5.29
      zeile({ ic: "regler", t: "Frei üben", sub: "Selbst auswählen", k: "ueben", los: () => geh("ueben", { pid: p.id }) }))),
    spiele.length ? h("section", { class: "abschnitt " + fachKlasse(p) }, kopfzeile("Spiele"), teilWahl(ms, spielTeil(p), (id) => { setzeSpielTeil(p, id); render(); }, "spielteil-", true), h("div", { class: "spiele" }, spiele)) : null,
    ids.length || b ? h("section", { class: "abschnitt " + fachKlasse(p) }, kopfzeile("Deine Sammlung"), liste(
      b ? zeile({ ic: "liste", t: "Fehlerheft", wert: b, k: "fehlerheft", los: () => geh("fehlerheft", { pid: p.id }) }) : null,
      ids.length ? zeile({ ic: "stern", t: "Gemerkt", wert: ids.length, k: "merkliste", los: () => geh("merkliste", { pid: p.id }) }) : null)) : null];
}
function fachPlan(p) { return [planKarte(p) || (p.ohneKlausur ? h("p", { class: "leise" }, "Ohne Klausur gibt es keinen Plan. Lern einfach im Lernweg weiter.") : null), baustellenKarte(p), wissenKarte(p)]; } // ab 5.74, Wissenslandkarte ab 5.97

/* ---------- Eine Vorlesung: erst lesen, dann üben (ab 7.0, vorher stand der ganze Weg auf der Fachseite) ---------- */
function viewVorlesung(p, mid, nr) {
  const E = (S.einheiten[mid] || []).find((x) => x.nr === nr); if (!E) return viewPruefung(p);
  const se = standEinheit(E), sitz = sitzStand(E), ms = modsVon(p), m = S.module[mid], next = E.lektionen.find((l) => l.typ !== "recap" && !lektFertig(E, l)), ue = E.lektionen.find((l) => l.typ === "recap");
  const lesen = (folien) => { S.opt.mitlesen = folien; ls.set("kt-opt", S.opt); geh("recap", { pid: p.id, mid, nr }); };
  const folien = folienBildMoeglich(E.v);
  const alle = S.einheiten[mid].filter((x) => x.lektionen.length).map((x) => x.nr), i = alle.indexOf(nr);
  const nachbar = (n, text, k) => n == null ? h("span") : h("button", { type: "button", class: "text-knopf klein", "data-k": k, onclick: () => geh("vorlesung", { pid: p.id, mid, nr: n }) }, text);
  return [zurueck(p.kurz, () => { ls.set("kt-mid", mid); geh("pruefung", { pid: p.id }); }),
    mehrKnopf("vl-mehr", "Vorlesung " + nr, () => [vorlesungMenue(p, E), "-", lernSchalter()], "kopf-mehr"),
    h("section", { class: "vkopf " + fachKlasse(p) }, h("span", { class: "label" }, "Vorlesung " + nr + (ms.length > 1 && m.code ? " · " + m.code : "")), h("h1", null, E.titel),
      E.lektionen.length ? h("div", { class: "vkopf-stand" }, leiste(se.fertig / se.lektionen, "fach"), h("span", { class: "klein leise" }, se.fertig + "/" + se.lektionen)) : null, sitz ? sitzZeile(sitz, "klein leise") : null),
    E.v.recap || folien ? h("div", { class: "lesen " + fachKlasse(p) },
      E.v.recap ? h("button", { type: "button", class: "lesen-karte station " + (ue && lektFertig(E, ue) ? "fertig" : "offen"), "data-k": ue ? "st-" + mid + "-" + nr + "-" + ue.lid : "recap-" + mid + "-" + nr, onclick: () => lesen(false) }, ic("buch"), h("strong", null, "Zusammenfassung"), ue && lektFertig(E, ue) ? ic("check", "haken") : null) : null,
      folien ? h("button", { type: "button", class: "lesen-karte", "data-k": "vl-folien", onclick: () => lesen(true) }, ic("heft"), h("strong", null, "Folien")) : null) : null,
    h("section", { class: "abschnitt einheit " + fachKlasse(p) }, kopfzeile("Üben"),
      E.lektionen.length ? h("div", { class: "liste" }, E.lektionen.filter((l) => l.typ !== "recap").map((l) => { const fertig = lektFertig(E, l), dran = l === next;
        return h("button", { type: "button", class: "station " + (fertig ? "fertig" : dran ? "offen aktuell" : "offen"), "data-k": "st-" + mid + "-" + nr + "-" + l.lid, "aria-label": [l.titel, lektText(l), fertig ? "geschafft" : dran ? "Start" : ""].join(" ").trim(), onclick: () => { ls.set("kt-pid", p.id); startePfadLektion(p, E, l); } },
          h("span", { class: "zl-ic" }, ic(fertig ? "check" : LEKT_ICON[l.typ])), h("span", { class: "zl-mitte" }, h("span", { class: "zl-titel" }, l.titel), h("span", { class: "zl-sub" }, lektText(l))),
          dran ? h("span", { class: "start-fahne" }, "Start") : ic("chevron-r", "zl-pfeil")); })) : h("p", { class: "leise" }, "Noch kein Stoff.")),
    alle.length > 1 ? h("nav", { class: "vl-nachbarn", "aria-label": "Andere Vorlesung" }, nachbar(alle[i - 1], "‹ Vorlesung " + alle[i - 1], "vl-vorige"), nachbar(alle[i + 1], "Vorlesung " + alle[i + 1] + " ›", "vl-naechste")) : null];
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
    if (k.length) z.push("### Karten\n" + k.map((d) => "- **" + d.vorne + "**: " + [].concat(d.hinten).join("; ")).join("\n"));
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
function infoBlatt(p) {
  blattAuf({ titel: "Infos zur Prüfung", k: "infos-blatt", inhalt: () => [h("p", null, h("strong", null, "Termin: "), p.termin), h("p", null, h("strong", null, "Format: "), p.format), h("ul", { class: "punkte klein" }, (p.details || []).map((t) => h("li", null, t)))] });
}
function resetBlatt(p) { // löscht auf allen Geräten, lässt sich nicht rückgängig machen: deshalb nachfragen
  blattAuf({ titel: "Lernstand zurücksetzen?", k: "reset-blatt", inhalt: () => [h("p", null, "Karten, Aufgaben und Lernweg von " + p.kurz + " fangen von vorn an. XP, Serie und Stempel bleiben."),
    knopf("Ja, zurücksetzen", () => { blattZu(); zuruecksetzen(p); }, "reset-ja", "rot breit"), knopf("Abbrechen", () => blattZu(), "reset-nein", "zweit breit")] });
}

/* ---------- Recap ---------- */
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
// Ab 7.8: „Einfach erklärt“ und Lektüre stehen zugeklappt über der Zusammenfassung, sonst begann diese erst nach vielen Bildschirmlängen.
// Wer „Einfach erklärt“ aufklappt, bekommt es auch bei den nächsten Vorlesungen offen; die Lektüre bleibt nur bei dieser Vorlesung offen.
const LEKTUERE_AUF = new Set();
function recapZusatz(v, schluessel) {
  const einfach = einfachBlock(v, !!ls.get("kt-einfach-auf", false)), lekt = lektuereBlock(v, LEKTUERE_AUF.has(schluessel));
  if (einfach) einfach.firstChild.addEventListener("click", () => ls.set("kt-einfach-auf", !einfach.open)); // beim Klick gilt noch der alte Zustand
  if (lekt) lekt.firstChild.addEventListener("click", () => (lekt.open ? LEKTUERE_AUF.delete(schluessel) : LEKTUERE_AUF.add(schluessel)));
  return [einfach, lekt];
}
function viewRecap(p, m, nr, danach) {
  const E = S.einheiten[m.id].find((x) => x.nr === nr), v = E && E.v;
  if (!v || !v.recap) return viewPruefung(p);
  const gelesen = !!S.prog.lekt[lektKey(m.id, nr, "ue")], folienweise = !!(folienBildMoeglich(v) && S.opt.mitlesen);
  const setzeArt = (an) => { setzeOpt({ mitlesen: an }); };
  const kurz = danach ? 0 : kurzIds(E).length;
  return [zurueck("Vorlesung " + nr, () => geh("vorlesung", { pid: p.id, mid: m.id, nr })),
    h("section", { class: "stapel " + fachKlasse(p) }, h("span", { class: "label" }, teilName(m) + " · Vorlesung " + nr + " · " + (folienweise ? "Folien" : "Zusammenfassung")), h("h1", null, v.titel),
      danach ? h("p", { class: "klein leiser", "data-k": "recap-danach" }, "Lies zuerst die Zusammenfassung, danach kommen die Fragen dazu.") : null),
    recapNachbarn(p, m, nr, ""),
    folienBildMoeglich(v) ? h("div", { class: "segment", role: "group", "aria-label": "Ansicht" },
      h("button", { "data-k": "recap-ueberblick", "aria-pressed": folienweise ? "false" : "true", onclick: () => setzeArt(false) }, "Zusammenfassung"),
      h("button", { "data-k": "recap-folien", "aria-pressed": folienweise ? "true" : "false", onclick: () => setzeArt(true) }, "Folien")) : null,
    folienKnoepfe(v), folienweise ? null : recapStimmeKnoepfe(m, nr, v), folienweise ? null : recapZusatz(v, m.id + "-" + nr), notizLeiste(m.id, nr, folienweise ? "s" : ""),
    folienweise ? folienBlatt(p, m.id, nr, v) : notizFlaeche(m.id, nr, h("article", { class: "blatt recap-text " + fachKlasse(p) }, md(folienAusschreiben(v.recap))), ""),
    v.datei ? h("p", { class: "mini leiser", style: "overflow-wrap:anywhere" }, ["Quelle: " + v.datei.split("/").pop().replace(/_/g, "_\u200b"), v.datum ? "Vorlesung vom " + v.datum : null, v.moodle ? "auf Moodle: " + v.moodle : null].filter(Boolean).join(" · ")) : null,
    kurz >= 3 ? knopf([ic("ziel"), "Kurz prüfen · " + kurz + " Fragen"], () => kurzPruefen(p, E), "kurz-pruefen", "gross breit") : null,
    knopf(danach ? "Verstanden, weiter zu den Fragen" : gelesen ? "Zurück zum Lernpfad" : ["Verstanden", h("span", { class: "marker" }, "+" + XP.recap + " XP")], () => recapGelesen(p, E, danach), "gelesen", kurz >= 3 ? "zweit breit" : "gross breit"),
    kiSichtbar() ? knopf([ic("chat"), "Dazu abfragen lassen"], () => kiUeben(p, m.id, nr), "ki-recap", "zweit breit") : null,
    recapNachbarn(p, m, nr, "-unten")]; // ab 7.15 zuletzt: erst prüfen oder abhaken, dann zur nächsten Vorlesung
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
    knopf(ids.length ? "Starten · " + ids.length + (w.art === "karten" ? " Karten" : " Schritte") : "Nichts ausgewählt", () => starteLektion({ pid: p.id, titel: "Frei üben", art: "ueben", schritte: ids.map((id) => schritt(id)), unter: p.kurz }), "ueben-start", "gross breit", { disabled: !ids.length }),
    h("section", { class: "blatt auswahl " + fachKlasse(p) },
      ms.length > 1 ? seg([["alle", "Beide"], ...ms.map((m) => [m.id, teilName(m, true)])], w.teil, "teil", "Teil") : null,
      einzeln ? h("div", { class: "checks" }, S.einheiten[einzeln.id].filter((E) => nrs.includes(E.nr)).map((E) => {
        const id = "vl-" + einzeln.id + "-" + E.nr;
        return h("label", { class: "check", for: id }, h("input", { type: "checkbox", id, "data-k": id, checked: gew.includes(E.nr), onchange: (ev) => {
          const set = new Set(gew); ev.target.checked ? set.add(E.nr) : set.delete(E.nr); setzeWahl(p.id, { vls: [...set].sort((x, y) => x - y) });
        } }), h("span", null, h("span", { class: "mono" }, pad(E.nr)), " ", E.titel));
      })) : null,
      seg([["mix", "Gemischt"], ["karten", "Karten"], ["aufgaben", "Aufgaben"]], w.art, "art", "Art"),
      seg([[10, "10"], [20, "20"], [30, "30"]], w.anzahl, "anzahl", "Anzahl"))];
}

/* ---------- Test starten ---------- */
function viewTestStart(p) {
  const n = Math.min(klausurSoll(p), klausurIds(p).length), min = p.klausur ? klausurMinuten(p, n) : testZeitWahl(p), a = aktiveKlausur();
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel" }, h("span", { class: "label" }, p.kurz), h("h1", null, p.klausur ? "Probeklausur" : "Gemischter Test")),
    h("section", { class: "blatt stapel" },
      h("p", null, p.klausur ? p.format : "Das genaue Format der echten Klausur ist nicht bekannt. Der Test mischt Aufgaben aus allen Vorlesungen." + (p.format ? " Bekannt ist: " + p.format + "." : "")),
      p.klausur && p.klausur.hinweise ? h("ul", { class: "klein", "data-k": "test-aufbau", style: "margin:0;padding-left:1.1rem" }, p.klausur.hinweise.map((x) => h("li", null, x))) : null,
      p.klausur ? null : h("div", { class: "kplan-puffer", role: "group", "aria-label": "Zeitvorgabe" }, h("span", { class: "mini leise" }, "Zeit"),
        TEST_ZEITEN.map((z) => h("button", { class: "chip", "data-k": "testzeit-" + z, "aria-pressed": (testZeitWahl(p) || 0) === z ? "true" : "false",
          onclick: () => { const w = ls.get("kt-testzeit", {}) || {}; w[p.id] = z; ls.set("kt-testzeit", w); render(); } }, z ? z + " Minuten" : "Ohne Zeit"))),
      h("ul", { class: "klein leise", style: "margin:0;padding-left:1.1rem" },
        h("li", null, mehrzahl(n, "Aufgabe", "Aufgaben") + (min ? " in " + min + " Minuten" : "") + (p.klausur && n < klausurSoll(p) ? " (der Pool wächst noch, die Zeit ist anteilig gekürzt)" : "")),
        h("li", null, "Auswertung erst am Ende, wie in der Prüfung."),
        h("li", null, "Du kannst Aufgaben markieren und „geraten“ ankreuzen. Geratene Treffer kommen später wieder."),
        felderSaetze(p).length ? h("li", { "data-k": "test-felder-hinweis" }, "Danach, wie in der Klausur, drei Sätze im Topologischen Feldermodell.") : null,
        offenNachTest(p) ? h("li", { "data-k": "test-offen-hinweis" }, "Ob offene Fragen drankommen, ist nicht sicher: Danach kannst du freiwillig welche üben.") : null)),
    a && a.pid === p.id ? knopf("Angefangenen Test fortsetzen", () => testZeigen(a), "test-weiter", "gross breit") : null,
    knopf(a && a.pid === p.id ? "Neu starten" : "Starten", () => starteKlausur(p), "test-start", "gross breit " + (a && a.pid === p.id ? "zweit" : ""), { disabled: !n }),
    n ? h("button", { class: "text-knopf klein druck-knopf", "data-k": "test-druck", onclick: () => druckStart(p) }, ic("heft"), "Als Bogen zum Ausdrucken") : null, // ab 6.08
    testVerlauf(p)]; // ab 5.77
}

/* ---------- Erfolge ---------- */
function stempelBild(st, klein) { return h("div", { class: "stempel " + (st.farbe || "") + (klein ? " klein" : ""), style: "--dreh:" + (((st.id.length * 7 + st.ziel) % 15) - 7) + "deg" }, ic(st.icon)); }
function stempelFeld(st) {
  const hat = !!S.profil.abz[st.id], wert = Math.min(st.ziel, st.wert());
  return h("div", { class: "stempel-feld" + (hat ? "" : " zu"), title: st.text }, stempelBild(st), h("span", null, st.name), h("span", { class: "mini", style: "font-weight:400" }, hat ? st.text : st.ziel > 1 ? wert + " / " + st.ziel : st.text));
}
// Ich (ab 7.0): Level, Woche, die nächsten Stempel; alles Weitere hinter Zeilen (Blätter), Einstellungen hinter dem Zahnrad
function viewErfolge() {
  const lg = lage(), lv = levelVon(lg.xp), se = serieStand(), q = questHeute();
  const verdient = STEMPEL.filter((x) => S.profil.abz[x.id]).length;
  const heute = heuteKey(), wt = (new Date(jetzt()).getDay() + 6) % 7, montag = tagDanach(heute, -wt), tage = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((name, i) => ({ name, d: tagDanach(montag, i) })), max = Math.max(lg.ziel, ...tage.map((t) => tagSumme(t.d)), 1);
  // drei Stempel: zuletzt verdiente zuerst, dann die, die am nächsten dran sind
  const nah = STEMPEL.filter((x) => !S.profil.abz[x.id]).sort((a, b) => b.wert() / b.ziel - a.wert() / a.ziel), hat = STEMPEL.filter((x) => S.profil.abz[x.id]).sort((a, b) => (Number(S.profil.abz[b.id]) || 0) - (Number(S.profil.abz[a.id]) || 0));
  const drei = [...hat.slice(0, 1), ...nah].concat(hat.slice(1)).slice(0, 3);
  return [
    h("button", { type: "button", class: "rund kopf-mehr", "data-k": "nav-profil", "aria-label": "Einstellungen", title: "Einstellungen", onclick: () => geh("profil") }, ic("regler")),
    h("section", { class: "blatt level-karte" }, h("div", { class: "level-nr", "data-k": "level" }, lv.level),
      h("div", { class: "stapel dehn", style: "gap:6px;flex:1" }, h("h2", null, lv.titel), leiste(lv.rest / lv.need), h("span", { class: "mini leise" }, "Noch " + (lv.need - lv.rest) + " XP bis Level " + (lv.level + 1)))),
    h("section", { class: "blatt stapel" },
      h("div", { class: "serie-zeile" }, h("span", { class: "serie-zahl" }, ic("flamme"), h("strong", null, mehrzahl(se.serie, "Tag", "Tage")), h("span", { class: "klein leise" }, "Serie")),
        se.joker ? h("span", { class: "klein leise", title: "Ein Joker überbrückt einen verpassten Tag." }, ic("schnee"), " " + mehrzahl(se.joker, "Joker", "Joker")) : null, h("span", { class: "klein leise" }, "Heute " + lg.heute + " von " + lg.ziel + " XP")),
      h("div", { class: "wochen-balken", "data-k": "woche", role: "group", "aria-label": "XP diese Woche" }, tage.map(({ name, d }) => { const xp = tagSumme(d), eis = !!se.eis[d];
        return h("div", { class: "wb" + (d === heute ? " heute" : "") + (xp >= lg.ziel ? " voll" : ""), title: eis ? "Joker eingesetzt" : xp + " XP" }, h("span", { class: "wb-zahl" }, eis ? ic("schnee") : xp || ""), h("span", { class: "wb-spur" }, h("i", { style: "height:" + (xp ? Math.max(8, Math.round((100 * xp) / max)) : 0) + "%" })), h("span", { class: "wb-tag" }, name)); })),
      h("div", { class: "quest" + (q.fertig ? " fertig" : ""), "data-k": "quest" }, h("span", { class: "zl-ic " + (q.fertig ? "gruen" : "gold") }, ic(q.fertig ? "check" : q.icon)), h("span", { class: "zl-mitte" }, h("span", { class: "zl-sub" }, "Tagesaufgabe"), h("span", { class: "zl-titel" }, q.text)), h("span", { class: "zl-wert" }, q.fertig ? "erledigt" : "+" + XP.quest + " XP"))),
    h("section", { class: "abschnitt" }, kopfzeile("Stempel", h("button", { type: "button", class: "text-knopf klein", "data-k": "stempel-alle", onclick: () => blattAuf({ titel: "Stempelheft · " + verdient + " von " + STEMPEL.length, k: "stempel-blatt", cls: "hoch", inhalt: () => h("div", { class: "stempel-raster", "data-k": "stempel" }, STEMPEL.map(stempelFeld)) }) }, "Alle ansehen")),
      h("div", { class: "blatt stempel-drei" }, drei.map(stempelFeld))),
    liste(zeile({ ic: "freunde", t: "Freunde", k: "nav-freunde", los: () => geh("freunde") }),
      zeile({ ic: "liste", t: "Statistik", k: "statistik", los: () => blattAuf({ titel: "Statistik", k: "statistik-blatt", cls: "hoch", inhalt: statistik }) }))];
}
function statistik() {
  const lg = lage(), se = serieStand(), kGelernt = Object.values(S.prog.karten).filter(gelernt).length, fSitzt = Object.values(S.prog.fragen).filter(frageFest).length,
    fEinmal = Object.values(S.prog.fragen).filter(frageSicher).length - fSitzt;
  const kachel = (wert, text) => h("div", { class: "zahl-kachel" }, h("span", { class: "wert" }, wert), h("span", { class: "klein leise" }, text));
  return [h("section", { class: "zahlen" }, kachel(fSitzt, "Aufgaben sitzen" + (fEinmal ? " · " + fEinmal + " erst an 1 Tag" : "")), kartenAn() || kGelernt ? kachel(kGelernt, "Karten gelernt") : null, kachel(se.laengste, "längste Serie"), kachel(lg.xp, "XP gesamt")),
    wochenRueckblick(), // ab 5.76
    lernzeitKarte(), // ab 5.98
    lernkalender(), // ab 5.74
    S.prog.verlauf.length ? h("section", { class: "stapel" }, h("h2", null, "Zuletzt gelernt"), h("div", { class: "stapel klein", style: "gap:8px" }, S.prog.verlauf.slice(0, 8).map((v) => {
      const p = pruefung(v.p);
      return h("div", { class: "zeile", style: "gap:8px;flex-wrap:nowrap" }, h("span", { class: "leiser", style: "white-space:nowrap" }, v.datum.slice(0, 6)), h("span", { class: "dehn" }, (p ? p.kurz + " · " : "") + v.titel), h("span", { class: "leise", style: "white-space:nowrap" }, v.r + "/" + v.n));
    }))) : null];
}

/* ---------- Einstellungen ---------- */
function schalter(an, onclick, k, name) { return h("button", { class: "schalter", role: "switch", "aria-checked": an ? "true" : "false", "aria-label": name, "data-k": k, onclick }); }
// Gemeldete Aufgaben (ab 5.38): was gemeldet ist, mit Grund, Zurücknehmen bringt die Aufgabe zurück
const meldungenOffen = () => Object.entries(S.prog.meldungen || {}).filter(([, m]) => m && !m.weg).sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
function meldungenListe() {
  const offen = meldungenOffen(); if (!offen.length) return null;
  return [h("p", { class: "klein leise" }, "Diese Aufgaben kommen nicht mehr dran, bis Claude sie korrigiert hat."),
    h("div", { class: "liste" }, offen.map(([id, m]) => { const it = S.items[id], d = it && it.d;
      return zeile({ t: d ? inline(d.frage || d.text || d.vorne) : (m.x || id), sub: (MELDE_GRUND[m.g] || m.g) + " · " + new Date(m.t).toLocaleDateString("de-DE"), k: "meldung-" + id, mehr: ["Meldung", [{ t: "Meldung zurücknehmen", ic: "rueck", k: "meldung-weg-" + id, los: () => meldungZuruecknehmen(id) }]] }); }))];
}
function viewProfil() {
  const aktuell = ZIELE.find((z) => z[0] === S.profil.ziel) || ZIELE[1], offen = meldungenOffen().length;
  const an = (t, sub, wert, los, k) => zeile({ t, sub, rechts: schalter(wert, los, k, t) });
  const seite = (ic, t, k, inhalt, wert) => zeile({ ic, t, k, wert, los: () => blattAuf({ titel: t, k: k + "-blatt", inhalt }) });
  return [zurueck("Ich", () => geh("erfolge")),
    h("h1", null, "Einstellungen"),
    h("section", { class: "blatt stapel" }, h("label", { class: "stapel", style: "gap:6px" }, h("span", { class: "fett" }, "Dein Name"),
      h("div", { class: "eingabe-zeile" }, nameEingabe("profil-name"), knopf("Speichern", () => setzeName(($app.querySelector('[data-k="profil-name"]') || {}).value), "profil-name-los", "klein")))),
    S.cloud ? kontoBox() : null,
    h("section", { class: "abschnitt" }, kopfzeile("Tagesziel", h("span", { class: "klein leise" }, "etwa " + aktuell[2])),
      h("div", { class: "segment voll", role: "group", "aria-label": "Tagesziel" }, ZIELE.map(([n, name]) => h("button", { "data-k": "ziel-" + n, "aria-pressed": S.profil.ziel === n ? "true" : "false", onclick: () => setzeZiel(n) }, name)))),
    IN_CLAUDE ? null : h("section", { class: "abschnitt" }, kopfzeile("Aussehen"), h("div", { class: "segment voll", role: "group", "aria-label": "Aussehen" }, [["system", "Automatisch"], ["hell", "Hell"], ["dunkel", "Dunkel"]].map(([v, t]) => h("button", { "data-k": "thema-" + v, "aria-pressed": S.opt.thema === v ? "true" : "false", onclick: () => setzeOpt({ thema: v }) }, t)))),
    h("section", { class: "abschnitt" }, kopfzeile("Lernen"), liste(
      an("Töne", null, S.opt.toene, () => setzeOpt({ toene: !S.opt.toene }), "opt-toene"),
      an("Erst überlegen", "Antworten bleiben erst verdeckt", S.opt.denken, () => setzeOpt({ denken: !S.opt.denken }), "opt-denken"),
      an("Zusammenfassung zuerst", "Vor den Fragen lesen", vorlesenAn(), () => setzeOpt({ vorlesen: !vorlesenAn() }), "opt-vorlesen"),
      an("Karteikarten zeigen", null, kartenAn(), () => { S.opt.karten = !kartenAn(); einheitenNeuBauen(); setzeOpt({}); }, "opt-karten"),
      an("Karten auch andersherum", "Manchmal zuerst die Erklärung", S.opt.rueck !== false, () => setzeOpt({ rueck: S.opt.rueck === false }), "opt-rueck"))),
    h("section", { class: "abschnitt" }, kopfzeile("Mehr"), liste(
      offen ? seite("info", "Gemeldete Aufgaben", "meldungen", meldungenListe, offen) : null,
      zeile({ ic: "pfeil-u", t: "Lernstand als Datei sichern", k: "lernstand-sichern", pfeil: false, los: lernstandSichern }), // ab 5.87
      seite("lampe", "Warum die App so lernt", "warum", warumText),
      S.cloud ? seite("auge", "Datenschutz", "datenschutz", datenschutzText) : null)),
    fuss()];
}
const warumText = () => h("ul", { class: "punkte klein" },
        h("li", null, h("strong", null, "Abrufen statt lesen. "), "Selbsttesten und verteiltes Wiederholen bringen am meisten, Markieren und Wiederlesen wenig (Dunlosky et al., 2013)."),
        h("li", null, h("strong", null, "Dreimal, dann mit Abstand. "), "Eine neue Karte gilt erst nach dreimal „Gewusst“ als gelernt und kommt nach 1, 3, 7, 14, 30 und 60 Tagen wieder (Rawson, Dunlosky & Sciartelli, 2013)."),
        h("li", null, h("strong", null, "Auf die Klausur ausgerichtet. "), "Reicht ein Abstand über den Beginn des Endspurts hinaus, kommt die Karte oder Aufgabe schon dann wieder. So siehst du alles kurz vor der Klausur noch einmal."),
        h("li", null, h("strong", null, "Erst überlegen. "), "Wer sich zuerst ohne Auswahl erinnert, übt den Abruf statt das Ausschlussverfahren (Learning Scientists, 2018)."),
        h("li", null, h("strong", null, "Geraten zählt nicht. "), "Rückmeldung hilft gerade bei richtigen, aber unsicheren Antworten (Butler, Karpicke & Roediger, 2008). Geratene Treffer kommen deshalb wieder."),
        h("li", null, h("strong", null, "Spielerisch, aber ehrlich. "), "Punkte, Serie und Stempel verbessern Lernen und Motivation leicht (Sailer & Homner, 2020). XP gibt es nur für echten Abruf."),
        h("li", null, h("strong", null, "Kleine Hürde. "), "Für die Serie reicht eine kurze Lektion am Tag. Bei Duolingo blieben so mehr Menschen dran als mit einem hohen Pflichtziel (Yu, 2020)."));
const datenschutzText = () => h("ul", { class: "punkte klein" },
        h("li", null, "Ohne Anmeldung bleibt dein Lernstand nur in diesem Browser."),
        h("li", null, "Mit Anmeldung landen Lernstand, Verlauf, XP und Serie in Fabians Firebase-Projekt bei Google. Firebase führt dazu Name und E-Mail deines Google-Kontos in seiner Nutzerliste."),
        h("li", null, "Lesen und ändern kann deinen Stand nur dein eigenes Konto. Beim Abmelden wird er aus diesem Browser entfernt."),
        h("li", null, "Handschriftliche Notizen liegen auf deinem Gerät und mit Anmeldung auch in deinem Konto, damit du sie auf anderen Geräten siehst. Nur dein eigenes Konto kann sie lesen, auch Freunde nicht. Beim Abmelden bleiben sie auf dem Gerät."),
        h("li", null, "Angemeldete sehen in der Rangliste dein öffentliches Profil: Name, Level, Titel, XP (gesamt und je Tag der letzten 7 Tage), Serie, Stempelzahl und Fortschritt in Prozent. Antworten und Fehler sieht niemand. Stellst du unter „Freunde“ auf privat, wird das Profil gelöscht."),
        h("li", null, "Freundschaften speichern nur, wer mit wem befreundet ist. Entfernen kann sie jede der beiden Seiten."),
        h("li", null, "Schriften, Grafiken und das Anmeldeprogramm liegen auf dieser Seite. Damit sich die Google-Anmeldung beim ersten Tippen öffnet, bereitet die Seite sie vor. Auf Handys und in Safari lädt sie dazu schon vorher ein unsichtbares Fenster von Firebase (Google). Lernstände gehen dabei nicht hinaus."),
        h("li", null, "KI-Chat (nur mit Anmeldung): Deine Fragen und der bisherige Chat gehen an die KI-Zentrale dieser Seite und von dort an KI-Anbieter (Groq in den USA, für Fabian auch Google). Gespeichert wird der Chat nur in diesem Browser. Bitte gib dort nichts Persönliches ein."),
        h("li", null, "Fehler melden (KI-Antwort oder Aufgabe): Frage, Antwort und deine Notiz gehen ohne Namen und Konto als Meldung in Fabians privates GitHub-Projekt. Eine KI prüft sie an den Folien. Bestätigte Fehler werden zu kurzen Regeln, die allen Nutzern bessere Antworten geben."),
        h("li", null, "Wenn du deinen Stand löschen lassen willst, sag Fabian Bescheid."));
