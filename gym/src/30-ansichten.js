/* ---------- Ansichten ---------- */
const $app = document.getElementById("app");
const knopf = (text, onclick, k, cls) => h("button", { type: "button", class: "knopf " + (cls || ""), "data-k": k, onclick }, text);
const leer = (text) => h("p", { class: "leer" }, text);
const GRUPPE_KLASSE = { Brust: "g-rot", "Rücken": "g-blau", Beine: "g-gelb", Schultern: "g-gruen", Arme: "g-lila", Bauch: "g-grau" };
const chip = (gruppe) => h("span", { class: "muskel-chip haupt" }, gruppe || "Eigene"); // ab 3.103 im selben Akzentton wie die Muskel-Chips weiter unten (vorher Rot für Brust, Blau unten)
// Nach dem Neuladen auf derselben Seite bleiben (ab 2.2, Fabian): Ansicht in der Adresse (#…), Angaben dazu in sessionStorage
const ANSICHTEN = ["training", "fortschritt", "verlauf", "tr", "uebungen", "uebung", "vorlage", "mehr", "studien", "plan", "feed", "essen", "profil", "freund", "meinplan"];
function merkeAnsicht() { try { sessionStorage.setItem("kb-ansicht", JSON.stringify({ a: S.ansicht, p: S.para || {} })); history.replaceState(null, "", "#" + S.ansicht); } catch (e) {} }
function ansichtWiederherstellen() {
  try {
    const a = location.hash.slice(1), m = JSON.parse(sessionStorage.getItem("kb-ansicht") || "null"), p = m && m.a === a && m.p && typeof m.p === "object" ? m.p : {};
    if (ANSICHTEN.includes(a) && (!["tr", "uebung", "vorlage", "freund"].includes(a) || Object.keys(p).length)) { S.ansicht = a; S.para = p; }
    const st = JSON.parse(sessionStorage.getItem("kb-stapel") || "null"); if (Array.isArray(st) && DETAIL.has(S.ansicht)) S.stapel = st; // Zurück klappt auch nach dem Neuladen
    const z = S.tabPos[posKey()]; if (z) { S.mehrMindest = z.n || 0; S.startY = z.y || 0; }
  } catch (e) {}
}
// Scrollstelle je Bildschirm (ab 3.26, Fabian: „wenn man zurückkommt, soll man dort sein, wo man war, bei allem“). Jeder Reiter und jede Ansicht
// (mit Teil und Kennung) merkt sich Scrollstelle und Länge der Liste, auch über das Neuladen hinweg (sessionStorage kb-pos).
S.tabPos = (() => { try { return JSON.parse(sessionStorage.getItem("kb-pos") || "{}") || {}; } catch (e) { return {}; } })();
function posKey(a, p) { a = a || S.ansicht; p = a === S.ansicht && !arguments.length ? S.para || {} : p || {}; return a + (a === "training" && S.aktiv ? ":aktiv" : "") + (p.teil ? ":" + p.teil : "") + (p.id ? ":" + p.id : ""); }
function seitenY() { return S.sperrY != null ? S.sperrY : window.scrollY; }
function listenZahl() { return document.querySelectorAll("[data-k=ue-liste] > .zeile").length; }
function posMerken() {
  S.tabPos[S.posKeyAktuell || posKey()] = { y: Math.round(seitenY()), n: listenZahl() }; // Schlüssel des gerade gezeichneten Bildschirms
  try { sessionStorage.setItem("kb-pos", JSON.stringify(S.tabPos)); sessionStorage.setItem("kb-stapel", JSON.stringify(S.stapel || [])); } catch (e) {}
}
// Inhalte kommen manchmal erst einen Moment später (Liste, Feed aus dem Speicher): so lange nachscrollen, bis die Stelle erreichbar ist (höchstens 1,5 s)
function scrollZu(y) {
  S.scrollZiel = y; window.scrollTo(0, y); if (!y) return;
  const bis = Date.now() + 1500, nach = () => { // nur solange die Seite noch zu kurz ist; danach (oder wenn jemand anders scrollt) aufhören
    if (S.scrollZiel !== y || Date.now() > bis || S.sperrY != null) return;
    const max = document.documentElement.scrollHeight - window.innerHeight; if (max >= y - 2) { if (Math.abs(window.scrollY - y) > 2 && window.scrollY >= max - 2) window.scrollTo(0, y); S.scrollZiel = null; return; }
    window.scrollTo(0, y); requestAnimationFrame(nach); };
  requestAnimationFrame(nach);
}
if (typeof window !== "undefined") {
  let uhrPos = 0;
  window.addEventListener("scroll", () => { clearTimeout(uhrPos); uhrPos = setTimeout(posMerken, 250); }, { passive: true });
  // ab 3.102 (Fabians Screenshot: der KI-Punkt lag über „Starten“): beim Runterscrollen weg, beim Hochscrollen, oben und am Seitenende wieder da
  let kiY = 0;
  window.addEventListener("scroll", () => { const y = scrollY, w = document.documentElement, unten = innerHeight + y >= w.scrollHeight - 40;
    if (y <= 80 || unten || y < kiY - 6) w.classList.remove("ki-weg"); else if (y > kiY + 6) w.classList.add("ki-weg"); kiY = y; }, { passive: true });
  for (const t of ["touchstart", "wheel"]) window.addEventListener(t, () => { S.scrollZiel = null; }, { passive: true }); // eigenes Scrollen beendet das Nachscrollen
  window.addEventListener("pagehide", posMerken);
}
// Zurück wie in einer App (ab 3.17, Fabian: „Nach rechts wischen geht zurück“ und „bei den Übungen kommt man wieder ganz nach oben“): Detailseiten merken,
// woher man kam (Ansicht, Suche, Scrollstelle, wie viele Listeneinträge geladen waren). Zurück (Knopf, Wischen vom linken Rand, Zurück im Browser) stellt das wieder her.
// Im Browser bekommt jede Detailseite einen Eintrag im Verlauf, damit das Wischen von Safari dasselbe tut.
const DETAIL = new Set(["rueckblick", "uebung", "tr", "vorlage", "meinplan", "plan", "essen", "mehr", "studien", "freund"]);
S.stapel = [];
function zeige(ansicht, para, o) {
  o = o || {};
  posMerken();
  const vor = !o.zurueck && DETAIL.has(ansicht) && ansicht !== S.ansicht; // gleiche Ansicht mit anderem Inhalt (z. B. Variante) ersetzt nur
  if (vor) {
    S.stapel = S.stapel.slice(-19); S.stapel.push({ a: S.ansicht, p: S.para, y: seitenY(), n: listenZahl() });
    try { history.pushState({ kb: S.stapel.length }, "", "#" + ansicht); } catch (e) {}
  } else if (!o.zurueck && !DETAIL.has(ansicht) && S.stapel.length) { verlaufLeeren(); }
  // Ziel-Scrollstelle: zurück = wie vorher, neuer Reiter = wo man dort zuletzt war, neue Detailseite = oben
  let y = o.y; if (y == null && !vor && !o.oben) { const z = S.tabPos[posKey(ansicht, para)]; if (z) { y = z.y; S.mehrMindest = Math.max(S.mehrMindest || 0, z.n || 0); } }
  S.richtung = o.zurueck ? "zurueck" : vor ? "vor" : "reiter";
  S.ansicht = ansicht; S.para = para || {}; S.dialog = null; S.neuAnsicht = true; S.zielBearbeiten = false; merkeAnsicht(); render(); scrollZu(y || 0); posMerken();
}
// Reiter antippen wie in nativen Apps: in einer Unterseite zurück zur Wurzel des Reiters, auf der Wurzel nach oben scrollen
function reiterTippen(id, aktivTab) {
  if (aktivTab !== id) return zeige(id);
  if (S.ansicht !== id || (S.para && S.para.teil && id !== "fortschritt")) return zeige(id, {}, { y: S.ansicht === id ? 0 : undefined });
  S.scrollZiel = null; window.scrollTo({ top: 0, behavior: document.documentElement.classList.contains("bewegt") ? "smooth" : "auto" });
}
function verlaufLeeren() { const n = S.stapel.length; S.stapel = []; if (n) { S.popIgnorieren = (S.popIgnorieren || 0) + 1; try { history.go(-n); } catch (e) { S.popIgnorieren--; } } }
function zurueck(standard, para) {
  const z = S.stapel.pop();
  if (!z) return zeige(standard, para, { zurueck: true });
  S.popIgnorieren = (S.popIgnorieren || 0) + 1; try { history.back(); } catch (e) { S.popIgnorieren--; }
  S.mehrMindest = z.n; zeige(z.a, z.p, { zurueck: true, y: z.y });
}
window.addEventListener("popstate", () => { // Zurück im Browser oder Wischen in Safari
  if (/^#freund-/.test(location.hash)) return; // Einladungslink, kein Zurück
  if (S.popIgnorieren) { S.popIgnorieren--; merkeAnsicht(); return; } // eigener Schritt im Verlauf: nur die Adresse wieder auf die aktuelle Ansicht setzen
  if (S.dialog) { S.dialog = null; render(); }
  const z = S.stapel.pop(); if (z) { S.mehrMindest = z.n; zeige(z.a, z.p, { zurueck: true, y: z.y }); }
});
// Als App vom Home-Bildschirm gibt es kein Wischen des Systems: vom linken Rand nach rechts wischen schließt den Dialog oder geht zurück
function zurueckWischen() {
  if (S.dialog) { S.dialog = null; render(); return; }
  const b = document.querySelector("[data-k=zurueck]"); if (b) b.click();
}
(() => {
  const app = (window.navigator && navigator.standalone) || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  let x0 = null, y0 = 0, t0 = 0;
  document.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = app && e.touches.length === 1 && t.clientX < 28 ? t.clientX : null; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  document.addEventListener("touchend", (e) => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0); x0 = null;
    if (dx > 70 && dy < dx * 0.6 && Date.now() - t0 < 900) zurueckWischen(); }, { passive: true });
})();

// Englische Oberfläche (ab 3.4, Fabian: „vollständige deutsche und englische Oberfläche mit Sprachwahl“). Die App ist auf Deutsch geschrieben. Bei „English“
// übersetzt das Wörterbuch I18N_EN nach jedem Zeichnen Texte, Platzhalter und Beschriftungen: ganze Texte direkt, sonst Bausteine (die längsten zuerst).
// Übungsnamen und Anleitungen kommen auf Englisch von RepDB. Bereiche mit translate="no" bleiben unverändert.
// Ab 3.19 (Fabian: „auf Englisch sollen Planks Planks sein“): Teile ersetzen nur ganze Wörter („Plan“ machte aus „Plank“ „Workoutk“),
// und englische Übungsnamen bleiben, wie sie sind (aus „Band Pull Apart“ wurde sonst „Resistance Band Pull Apart“).
let I18N_TEILE = null, EN_NAMEN = null, EN_NAMEN_ZAHL = -1;
const BUCHSTABE = /[A-Za-zÄÖÜäöüß]/;
function ganzeWoerter(r, k, ersatz) {
  const a = BUCHSTABE.test(k[0]), z = BUCHSTABE.test(k[k.length - 1]); let o = "", i = 0, j;
  while ((j = r.indexOf(k, i)) >= 0) { const frei = !(a && j > 0 && BUCHSTABE.test(r[j - 1])) && !(z && BUCHSTABE.test(r[j + k.length] || "")); o += r.slice(i, j) + (frei ? ersatz : k); i = j + k.length; }
  return o + r.slice(i);
}
function englischeNamen() {
  const alle = [...Object.values(UEBUNGEN), ...Object.values(KATALOG), ...Object.values((S.db && S.db.uebungen) || {})];
  if (EN_NAMEN && alle.length === EN_NAMEN_ZAHL) return EN_NAMEN;
  const m = new Set(); for (const e of alle) for (const n of [e && e.name_en, e && e.vne]) if (n && n.length > 2) m.add(n);
  EN_NAMEN_ZAHL = alle.length; return (EN_NAMEN = [...m].sort((a, b) => b.length - a.length));
}
function uebersetzen(wurzel) {
  if (!wurzel || !S.db || S.db.einst.sprache !== "en") return;
  if (!I18N_TEILE) I18N_TEILE = Object.keys(I18N_EN).filter((k) => k.trim().length > 3 || /^\s\S+\s$/.test(k)).sort((a, b) => b.length - a.length);
  const namen = englischeNamen();
  const tr = (t) => {
    if (!t || !BUCHSTABE.test(t)) return t;
    const s = t.trim(); if (I18N_EN[s]) return t.replace(s, I18N_EN[s]);
    const geschuetzt = []; let r = t;
    for (const n of namen) if (r.indexOf(n) >= 0) r = ganzeWoerter(r, n, "\u0001" + (geschuetzt.push(n) - 1) + "\u0002");
    for (const k of I18N_TEILE) if (r.indexOf(k) >= 0) r = ganzeWoerter(r, k, I18N_EN[k]);
    r = r.replace(/\u0001(\d+)\u0002/g, (_, i) => geschuetzt[+i]);
    return r.replace(/(\d),(\d)/g, "$1.$2");
  };
  const gang = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
  for (let n = gang.nextNode(); n; n = gang.nextNode()) { if (n.parentElement && n.parentElement.closest("[translate=no]")) continue; const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  for (const el of [wurzel, ...wurzel.querySelectorAll("[placeholder],[aria-label],[title]")]) for (const a of ["placeholder", "aria-label", "title"]) {
    const v = el.getAttribute && el.getAttribute(a); if (v) { const w = tr(v); if (w !== v) el.setAttribute(a, w); } }
}
function aussehenSetzen() { // ab 3.20: Akzentfarbe und Erscheinungsbild
  const E = (S.db && S.db.einst) || {}, r = document.documentElement;
  if (E.farbe && E.farbe !== "blau") r.dataset.farbe = E.farbe; else delete r.dataset.farbe;
  if (E.modus === "hell" || E.modus === "dunkel") r.dataset.modus = E.modus; else delete r.dataset.modus;
  const metas = document.querySelectorAll('meta[name="theme-color"]'); // Statusleiste passend zum festen Erscheinungsbild
  if (metas.length === 2) { metas[0].content = E.modus === "dunkel" ? "#0F1114" : "#F5F4F0"; metas[1].content = E.modus === "hell" ? "#F5F4F0" : "#0F1114"; }
}
const FARBEN = [["blau", "Blau", "#2F6BEA"], ["violett", "Violett", "#5856D6"], ["pink", "Pink", "#D11A5B"], ["orange", "Orange", "#C25400"], ["gruen", "Grün", "#1D7A3A"], ["tuerkis", "Türkis", "#00798A"], ["grafit", "Grafit", "#3A3A44"]];
function render() {
  aussehenSetzen(); S.aktualisieren = null; // Ziehen zum Aktualisieren setzt die Ansicht selbst (Feed, Profil)
  S.frischJetzt = S.frisch; S.frisch = null; // gerade abgehakter Satz leuchtet nur in diesem Durchgang auf (ab 3.6)
  if (S.ansicht === "fortschritt" && S.para.teil === "freunde") { S.ansicht = "feed"; } // ab 3.19 gehören Freunde zum Feed
  if (S.ansicht === "feed" && S.para.teil === "freunde") { S.ansicht = "profil"; S.para = {}; } // ab 3.26: statt „Aktivität“ das Profil
  const a = S.ansicht, inhalt = a === "verlauf" || a === "fortschritt" ? viewFortschritt() : a === "tr" ? viewTraining() : a === "uebungen" ? viewUebungen() : a === "uebung" ? viewUebung()
    : a === "vorlage" ? viewVorlage() : a === "mehr" ? viewMehr() : a === "studien" ? viewStudien() : a === "plan" ? viewPlan() : a === "meinplan" ? viewMeinPlan() : a === "feed" ? viewFeed() : a === "essen" ? viewEssen() : a === "profil" ? viewProfil() : a === "freund" ? viewFreundProfil() : a === "rueckblick" ? viewRueckblick() : S.aktiv ? viewAktiv() : viewStart();
  // Ab 3.26 fünf Reiter wie in den großen Apps (Instagram, Strava, Hevy): Studien und Einstellungen stehen im Profil
  const tabs = [["training", "Training", "hantel"], ["fortschritt", "Fortschritt", "kurve"], ["feed", "Freunde", "leute"], ["uebungen", "Übungen", "liste"], ["profil", "Profil", "person"]];
  const aktivTab = { rueckblick: "fortschritt", tr: "fortschritt", verlauf: "fortschritt", uebung: "uebungen", vorlage: "training", plan: "training", meinplan: "training", essen: "training", mehr: "profil", studien: "profil", freund: "feed" }[a] || a;
  // Bewegung (ab 3.6): Auftritte nur beim Wechsel, nicht bei jedem Neuzeichnen (render baut alles neu)
  const rein = S.neuAnsicht, dialogNeu = !!S.dialog && S.dialog !== S.dialogVorher, timerNeu = !!S.timer && S.timer !== S.timerVorher, hinweisNeu = !!S.hinweis && S.hinweis !== S.hinweisVorher;
  S.neuAnsicht = false; S.dialogVorher = S.dialog; S.timerVorher = S.timer; S.hinweisVorher = S.hinweis;
  const dlg = S.dialog ? dialog() : null, tl = S.timer ? timerLeiste() : null;
  if (dlg && dialogNeu) dlg.classList.add("neu"); if (tl && timerNeu) tl.classList.add("neu");
  // Ab 3.26: Scrollstellen in Dialogen und Listen und schon geladene Bilder bleiben beim Neuzeichnen erhalten (kein Springen, kein Flackern)
  const altScroll = new Map(); for (const el of $app.querySelectorAll(".dialog, .dialog [data-k], [data-k].quer")) if (el.scrollTop > 0 || el.scrollLeft > 0) altScroll.set(el.getAttribute("data-k") || el.className, [el.scrollTop, el.scrollLeft]);
  const altBilder = new Map(); for (const el of $app.querySelectorAll("img[src]")) if (el.complete && el.naturalWidth) altBilder.set(el.getAttribute("src"), el);
  const neu = [
    h("main", { class: "seite" + (S.aktiv && S.ansicht === "training" ? " im-training" : "") + (rein ? " rein r-" + (S.richtung || "reiter") : "") }, inhalt),
    S.hinweis ? h("div", { class: "hinweis" + (hinweisNeu ? " neu" : "") + (S.rueck ? " mit-rueck" : ""), role: "status", "data-k": "hinweis" }, S.hinweis, S.rueck ? h("button", { type: "button", class: "rueck-knopf", "data-k": "rueckgaengig", onclick: rueckgaengig }, "Rückgängig") : null) : null, /* ab 3.88 */
    h("div", { class: "unten" + (rein ? " rein" : "") },
      S.aktiv && S.ansicht !== "training" ? h("button", { type: "button", class: "laeuft", "data-k": "zum-training", onclick: () => zeige("training") }, h("span", { class: "punkt" }), h("span", { class: "dehn" }, S.aktiv.name), h("span", { class: "zahl", "data-k": "dauer" }, uhr((jetzt() - S.aktiv.start) / 1000))) : null,
      tl,
      // KI als kleiner runder Punkt unten rechts (ab 3.19, Fabian: „wie bei der KI von Mediamarkt als Icon“), nicht während des Trainings
      S.ansicht === "training" && S.aktiv ? null : h("button", { type: "button", class: "ki-punkt", "data-k": "ki-punkt", "aria-label": "Frag die Studien (KI)", onclick: () => { S.dialog = { art: "ki" }; render(); setTimeout(() => { const f = document.querySelector("[data-k=studien-frage]"); if (f && matchMedia("(pointer: fine)").matches) f.focus(); }); } }, ic("funken")),
      h("nav", { class: "tabs", "aria-label": "Bereiche" }, tabs.map(([id, name, icon]) => h("button", { type: "button", "data-k": "tab-" + id, "aria-current": aktivTab === id ? "page" : null, onclick: () => reiterTippen(id, aktivTab) },
        id === "profil" ? profilBildKlein() : ic(icon), h("span", null, name))))),
    dlg].filter(Boolean);
  for (const t of neu) for (const img of t.querySelectorAll ? t.querySelectorAll("img[src]") : []) { const alt = altBilder.get(img.getAttribute("src"));
    if (alt && alt !== img && !img.isConnected) { alt.className = img.className; alt.alt = img.alt; img.replaceWith(alt); altBilder.delete(img.getAttribute("src")); } }
  $app.replaceChildren(...neu);
  for (const el of $app.querySelectorAll(".dialog, .dialog [data-k], [data-k].quer")) { const w = altScroll.get(el.getAttribute("data-k") || el.className); if (w) { el.scrollTop = w[0]; el.scrollLeft = w[1]; } }
  sperreSetzen(!!S.dialog);
  if (S.hinweis) { clearTimeout(S.hinweisUhr); S.hinweisUhr = setTimeout(() => { S.hinweis = null; S.rueck = null; const el = document.querySelector("[data-k=hinweis]"); if (el) el.remove(); }, Array.isArray(S.hinweis) ? 6000 : 3500); } /* ab 3.88: mit Rückgängig länger */
  zeichneUhren(); wachHalten(); uebersetzen($app);
  if (S.startY != null) { const y = S.startY; S.startY = null; scrollZu(y); } // nach dem Neuladen an dieselbe Stelle
  S.posKeyAktuell = posKey();
}
// Ab 3.26 (Fabian: „wenn man auf die KI drückt und scrollt, sieht man, wie sich der Hintergrund bewegt“): Solange ein Blatt offen ist, steht die Seite dahinter fest.
// Auf dem iPhone reicht overflow: hidden nicht, deshalb wird der Körper fixiert und die Scrollstelle danach wiederhergestellt.
// ab 3.28 (Fabian: „wenn man auf die KI drückt, gibt es auf einmal unten einen zusätzlichen Streifen“): Der fixierte Körper verschob auf dem iPhone
// die Reiterleiste. Jetzt bleibt die Seite, wo sie ist; overflow: hidden und ein Wächter für Wischbewegungen außerhalb scrollbarer Bereiche halten sie fest.
function sperreSetzen(an) { document.documentElement.classList.toggle("gesperrt", !!an); }
if (typeof document !== "undefined") document.addEventListener("touchmove", (e) => {
  if (!S.dialog || e.defaultPrevented || e.touches.length !== 1) return;
  for (let el = e.target; el && el.nodeType === 1; el = el.parentElement) {
    if (el.classList.contains("dialog-hg") || el === document.body) break;
    const st = getComputedStyle(el);
    if ((/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) || (/(auto|scroll)/.test(st.overflowX) && el.scrollWidth > el.clientWidth + 1)) return;
    if (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "range")) return;
  }
  e.preventDefault();
}, { passive: false });
function timerLeiste() {
  return h("div", { class: "timer" + (S.timer.fertig ? " fertig" : ""), "data-k": "timer", role: "timer" },
    h("div", { class: "timer-balken" }, h("i")),
    h("button", { type: "button", class: "rund", "data-k": "timer-minus", onclick: () => timerPlus(-15), "aria-label": "15 Sekunden weniger" }, "−15"),
    h("div", { class: "dehn mitte" }, h("span", { class: "klein leise" }, "Pause"), h("strong", { class: "zahl gross", "data-k": "timer-zeit" }, "")),
    h("button", { type: "button", class: "rund", "data-k": "timer-plus", onclick: () => timerPlus(15), "aria-label": "15 Sekunden mehr" }, "+15"),
    h("button", { type: "button", class: "rund text", "data-k": "timer-weg", onclick: () => { stoppeTimer(); render(); } }, "Weiter"),
    (() => { const n = naechsterSatz(); return n ? h("span", { class: "timer-naechst", "data-k": "timer-naechst" }, "Als Nächstes: ", h("b", null, n)) : null; })()); // ab 3.43
}

/* Start: Vorlagen und leeres Training */
function viewStart() {
  const vorlagen = lebend(S.db.vorlagen).sort((a, b) => (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || a.name.localeCompare(b.name, "de"));
  const P = aktiverPlan(), naechste = P ? S.db.vorlagen[P.tage[(P.naechster || 0) % P.tage.length]] : null;
  const mitPlan = !!(naechste && !naechste.weg);
  const planTeil = naechste && !naechste.weg ? h("article", { class: "kachel held farbe-" + farbeVon(naechste), "data-k": "naechstes" },
    h("div", { class: "zeile" }, h("span", { class: "klein fett leise dehn" }, "Als Nächstes in deinem Plan"),
      h("button", { type: "button", class: "text-knopf hell", "data-k": "plan-ansehen", onclick: () => zeige("meinplan") }, "Ganzer Plan")), h("h2", { class: "gross-titel" }, naechste.name),
    h("p", { class: "klein leise" }, naechste.uebungen.map((x) => uebung(x.u).name).join(" · ")),
    h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, dauerSchaetzung(naechste)), kurzKnopf(naechste), knopf("Starten", () => starteTraining(naechste), "naechstes-start", "weiss")), kurzWahl(naechste))
    : h("article", { class: "kachel held farbe-2", "data-k": "plan-cta" }, h("h2", { class: "gross-titel" }, "Dein Trainingsplan"),
      h("p", { class: "leise" }, "Fünf kurze Fragen, dann stellt das Kraftbuch dir Trainingstage mit Übungen, Sätzen und Wiederholungsbereichen zusammen."),
      h("div", null, knopf("Plan erstellen", () => zeige("plan"), "plan-erstellen", "weiss")));
  return [
    h("header", { class: "kopf" }, h("p", { class: "klein fett leise" }, datumText(jetzt(), true)), h("h1", null, "Training")),
    neuKarte(), // ab 3.50
    leichtKarte(true), // ab 3.54: laufende leichte Woche oben
    wochenKarte(), // ab 3.34 statt der Zeile „Diese Woche …“
    // ab 3.24: Mit Plan ist „Als Nächstes“ die Hauptaktion, ohne Plan das leere Training (vor der Plan-Karte)
    ...(mitPlan ? [planTeil, knopf([ic("plus"), "Leeres Training starten"], () => starteTraining(null), "start-leer", "zweit breit"), heuteTeil()]
      : [knopf([ic("plus"), "Leeres Training starten"], () => starteTraining(null), "start-leer", "haupt breit"), heuteTeil(), planTeil]), /* ab 3.80 Vorschlag für heute direkt unter dem Start-Knopf */
    einHinweis(leichtKarte(false), monatKarte(), sicherungKarte()), /* ab 3.78: höchstens ein Hinweis (leichte Woche 3.55, Monat 3.60, Sicherung 3.63) */
    erholungKarte(), // ab 3.39: nach der Hauptaktion, vor den Vorlagen
    // ab 3.24: Vorlagen vor „Essen heute“ (Training ist die Hauptsache der Seite); „Neue Vorlage“ als Textknopf
    h("div", { class: "zeile abstand" }, h("h2", { class: "dehn" }, "Vorlagen"), h("button", { type: "button", class: "text-knopf", "data-k": "vorlagen-bib", onclick: () => { S.bibAuf = !S.bibAuf; render(); } }, "Fertige"), h("button", { type: "button", class: "text-knopf", "data-k": "vorlage-neu", onclick: () => neueVorlage() }, "Neue Vorlage")),
    bibliothekTeil(), // ab 3.75
    vorlagen.length ? h("div", { class: "raster" }, vorlagen.map(vorlageKachel)) : leer("Noch keine Vorlagen. Erstell einen Plan, leg eine Vorlage an oder speichere ein Training als Vorlage."),
    h("div", { class: "neben" }, essenTeil(), mobilityTeil()),
  ];
}
// Mobility (ab 3.3, Fabian: eingeschränkte Schultermobilität, verkürzte Oberschenkelrückseiten). Optional und getrennt vom Krafttraining: Diese Trainings
// zählen nicht zu den Sätzen pro Muskel. Regelmäßiges Dehnen kann die Beweglichkeit verbessern (Thomas et al. 2018), Krafttraining über den vollen
// Bewegungsweg ähnlich gut (Afonso et al. 2021). Bewusst vorsichtig formuliert, ohne Heilversprechen.
const MOBILITY = [
  { id: "mob-schulter", name: "Mobility Schulter", farbe: 5, text: "Für mehr Bewegungsfreiheit über Kopf und in der Brustwirbelsäule.",
    uebungen: [["doorway-chest-stretch", 2, 30, 45], ["bench-lat-stretch", 2, 30, 45], ["thread-the-needle", 2, 30, 45], ["cross-body-shoulder-stretch", 2, 30, 45], ["puppy-pose", 2, 30, 45], ["band-shoulder-external-rotation", 2, 12, 15]] },
  { id: "mob-ham", name: "Mobility Oberschenkelrückseite", farbe: 3, text: "Für die Oberschenkelrückseite und das Beugen aus der Hüfte.",
    uebungen: [["banded-hamstring-stretch", 3, 30, 60], ["wall-hamstring-stretch", 2, 30, 60], ["worlds-greatest-stretch", 2, 30, 45], ["bodyweight-good-morning", 2, 10, 12], ["standing-forward-fold", 2, 30, 45]] },
];
function mobilityTeil() {
  const kopf = h("button", { type: "button", class: "neben-haupt", "data-k": "mobility-auf", "aria-expanded": S.mobAuf ? "true" : "false", onclick: () => { S.mobAuf = !S.mobAuf; render(); } },
    h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, "Mobility"), h("span", { class: "klein leise" }, "Optional, für Schulter und Oberschenkelrückseite")), ic("rechts"));
  if (!S.mobAuf) return h("section", { class: "neben-zeile", "data-k": "mobility" }, kopf);
  return h("section", { class: "stapel", "data-k": "mobility" }, h("div", { class: "neben-zeile" }, kopf),
    h("p", { class: "klein leise" }, "Ruhig und nur im schmerzfreien Bereich bewegen, ohne Wippen. Bei Schmerzen, Kribbeln oder Taubheit abbrechen. Das ersetzt keine ärztliche oder physiotherapeutische Abklärung."),
    h("div", { class: "raster" }, MOBILITY.map((m) => h("article", { class: "kachel vorlage farbe-" + m.farbe, "data-k": m.id }, h("h3", null, m.name), h("p", { class: "klein leise" }, m.text),
      h("p", { class: "klein leise" }, m.uebungen.map(([u]) => uebung(u).name).join(" · ")),
      h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, "etwa " + Math.round(m.uebungen.reduce((a, [, n, , bis]) => a + n * (bis + 20), 0) / 60) + " Minuten"),
        knopf("Starten", () => starteTraining({ id: m.id, name: m.name, mobility: true, uebungen: m.uebungen.map(([u, saetze, ziel, bis]) => ({ u, saetze, ziel, bis, pause: 20 })) }), m.id + "-start", "weiss"))))));
}
function vorlageKachel(v) {
  const tr = trainingsNeu().find((x) => x.vorlage === v.id), namen = v.uebungen.map((x) => uebung(x.u).name);
  return h("article", { class: "kachel vorlage farbe-" + farbeVon(v), "data-k": "vorlage-" + v.id },
    h("div", { class: "zeile" }, h("h3", { class: "dehn" }, v.name), h("button", { type: "button", class: "text-knopf hell", "data-k": "vorlage-bearbeiten-" + v.id, onclick: () => zeige("vorlage", { id: v.id }) }, "Bearbeiten")),
    h("p", { class: "klein leise" }, namen.slice(0, 4).join(" · ") + (namen.length > 4 ? " und " + (namen.length - 4) + " mehr" : "")),
    h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, (tr ? "zuletzt " + datumText(tr.start) : "noch nicht gemacht") + " · " + dauerSchaetzung(v)), kurzKnopf(v), knopf("Starten", () => starteTraining(v), "vorlage-start-" + v.id, "klein weiss")), kurzWahl(v)); /* ab 3.71 wenig Zeit */
}
const farbeVon = (v) => vorlagenFarben()[v.id] || v.farbe || (Array.from(String(v.id)).reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + 1; // ab 3.98 eindeutig (vorlagenFarben in 43-extras.js)
// Dauer grob: je Satz etwa 45 Sekunden Arbeit plus die Pause
// Ab 3.17 (Fabian: „durchschnittliche Zeit anzeigen, wie lange man für ein bestimmtes Workout braucht“): Durchschnitt der letzten 10 Trainings mit dieser Vorlage,
// ohne Ausreißer (unter 5 Minuten oder über 4 Stunden, etwa vergessen zu beenden). Ohne frühere Trainings die Schätzung.
function dauerSchnitt(v) {
  const d = trainingsNeu().filter((tr) => tr.vorlage === v.id && tr.ende > tr.start).map((tr) => tr.ende - tr.start).filter((ms) => ms >= 5 * 60000 && ms <= 4 * 3600000).slice(0, 10);
  return d.length ? { ms: d.reduce((a, b) => a + b, 0) / d.length, n: d.length } : null;
}
const dauerSchaetzung = (v) => { const s = dauerSchnitt(v); if (s) return "im Schnitt " + dauerText(s.ms); return dauerGrob(v); };
const dauerGrob = (v) => { const sek = v.uebungen.reduce((a, x) => a + (x.saetze || 3) * (45 + pauseVon(x)), 0); return "etwa " + Math.max(10, Math.round(sek / 300) * 5) + " Minuten"; };
const aktiverPlan = () => (S.db.plan && !S.db.plan.weg && S.db.plan.tage && S.db.plan.tage.length ? S.db.plan : null);
const daumen = (uid) => { const b = bildVon(uid); return b ? h("img", { class: "daumen", src: b[2], alt: "", loading: "lazy" }) : h("span", { class: "daumen ohne", "aria-hidden": "true" }, ic("hantel")); };
const zielText = (x) => [x.ziel ? (x.bis > x.ziel ? x.ziel + " bis " + x.bis : x.ziel) + " " + EINHEIT_NAME[standardBereich(x.u).einheit] : null, "Pause\u00a0" + uhr(pauseVon(x))].filter(Boolean).join(" · "); // ab 3.92: „Pause 2:30“ bricht nicht mehr auseinander
function wochenText() {
  const ab = jetzt() - ((new Date().getDay() + 6) % 7) * 86400000 - (jetzt() % 86400000), n = trainingsNeu().filter((x) => x.start >= ab).length;
  return n ? "Diese Woche " + n + (n === 1 ? " Training" : " Trainings") + ". Weiter so." : "Diese Woche noch kein Training.";
}

/* Laufendes Training */
function viewAktiv() {
  const A = S.aktiv;
  return [
    h("header", { class: "kopf training-kopf" },
      h("div", { class: "zeile" }, h("input", { class: "titel-eingabe dehn", "data-k": "name", value: A.name, "aria-label": "Name des Trainings", oninput: (e) => { A.name = e.target.value; ls.set("kb-aktiv", A); } }),
        knopf("Fertig", () => { S.dialog = { art: "beenden" }; render(); }, "beenden", "klein gruen")),
      h("p", { class: "leise klein" }, ic("uhr"), " ", h("span", { class: "zahl", "data-k": "dauer" }, uhr((jetzt() - A.start) / 1000)), " · " + datumText(A.start, true)),
      kopfKnoepfe(A), leichtHinweis(A)), /* ab 3.68: Mit wem, Notiz und Sprache als eine Reihe */ /* ab 3.58 Notiz und Spracheingabe in einer Zeile */ // ab 3.44 Notiz zum Training, ab 3.54 leichte Woche
    A.uebungen.length ? A.uebungen.map((x, xi) => uebungKarte(x, xi)) : leer("Füge deine erste Übung hinzu."),
    knopf([ic("plus"), "Übung hinzufügen"], () => { S.dialog = { art: "wahl", fuer: "training", gew: [] }; render(); }, "uebung-dazu", "zweit breit"),
    knopf("Training verwerfen", () => { S.dialog = { art: "verwerfen" }; render(); }, "verwerfen", "text-knopf rot breit"),
  ];
}
// Ziehen zum Sortieren (ab 2.6, Fabian: „mehr verschieben statt eintippen“): Griff festhalten und ziehen, beim Loslassen landet die Karte an der neuen Stelle.
// Mit der Tastatur verschieben Pfeil hoch und runter um eine Stelle.
function griff(liste, i, verschieben, name) {
  return h("button", { type: "button", class: "griff", "data-k": "griff-" + liste + "-" + i, "aria-label": name + " verschieben", title: "Ziehen zum Verschieben",
    onpointerdown: (e) => ziehenStart(e, liste, i, verschieben), onkeydown: (e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); verschieben(i, i + (e.key === "ArrowUp" ? -1 : 1)); } } }, ic("griff"));
}
function ziehenStart(e, liste, von, verschieben) {
  const knopfEl = e.currentTarget, karte = knopfEl.closest("[data-sort]"), alle = [...document.querySelectorAll('[data-sort="' + liste + '"]')];
  if (!karte || alle.length < 2) return;
  e.preventDefault(); try { knopfEl.setPointerCapture(e.pointerId); } catch (f) {}
  const y0 = e.clientY, mitten = alle.map((k) => { const r = k.getBoundingClientRect(); return r.top + r.height / 2; });
  let ziel = von; karte.classList.add("zieht");
  const bewegen = (ev) => { const dy = ev.clientY - y0; karte.style.transform = "translateY(" + dy + "px)"; ziel = mitten.filter((m, j) => j !== von && m < mitten[von] + dy).length; };
  const ende = () => { knopfEl.removeEventListener("pointermove", bewegen); knopfEl.removeEventListener("pointerup", ende); knopfEl.removeEventListener("pointercancel", ende);
    karte.classList.remove("zieht"); karte.style.transform = ""; if (ziel !== von) verschieben(von, ziel); };
  knopfEl.addEventListener("pointermove", bewegen); knopfEl.addEventListener("pointerup", ende); knopfEl.addEventListener("pointercancel", ende);
}
const umstellen = (a, von, zu) => { if (zu < 0 || zu >= a.length || zu === von) return false; a.splice(zu, 0, a.splice(von, 1)[0]); return true; };
// ab 3.31 (Fabian: „Notizen je Übung, z. B. Sitzposition, die bei jedem Workout mitkommen, freiwillig“): eine dauerhafte Notiz je Übung (S.db.notizen[uebungsId]),
// gehört zur Übung und nicht zum Training, erscheint in jedem Training und in der Übungsansicht, leer lassen ist erlaubt
// ab 3.32 (Fabian: „ein Icon drücken, dann taucht es als Sticky Note auf“): im Training ein Notiz-Symbol neben dem Menü, das eine gelbe Haftnotiz auf- und zuklappt.
// Hat die Übung schon eine Notiz, ist der Zettel von selbst offen (sie soll ja in jedem Training mitkommen) und das Symbol gelb. Kein Beispiel mehr im Platzhalter.
const notizVon = (uid) => { const n = (S.db.notizen || {})[uid]; return n && n.text ? n.text : ""; };
const notizOffen = (uid) => { const a = (S.notizAuf || {})[uid]; return a == null ? !!notizVon(uid).trim() : a; };
function notizFeld(uid, k, immer) {
  const feld = h("textarea", { class: "notiz-feld", rows: "3", maxlength: "300", "data-k": k, "aria-label": "Notiz zur Übung", placeholder: "Notiz zur Übung …", value: notizVon(uid),
    oninput: (e) => { S.db.notizen = S.db.notizen || {}; S.db.notizen[uid] = { id: uid, t: jetzt(), text: e.target.value }; sichern(); } });
  return h("div", { class: "notiz-zettel", "data-k": k + "-zettel" },
    immer ? null : h("button", { type: "button", class: "notiz-zu", "data-k": k + "-zu", "aria-label": "Notiz schließen", onclick: () => { S.notizAuf = S.notizAuf || {}; S.notizAuf[uid] = false; render(); } }, ic("x")),
    feld);
}
function notizKnopf(uid, k) {
  const offen = notizOffen(uid);
  return h("button", { type: "button", class: "text-knopf klein notiz-knopf" + (notizVon(uid).trim() ? " hat" : "") + (offen ? " an" : ""), "data-k": k, "aria-label": offen ? "Notiz schließen" : "Notiz öffnen", "aria-pressed": offen ? "true" : "false",
    onclick: () => { S.notizAuf = S.notizAuf || {}; S.notizAuf[uid] = !offen; render(); if (!offen) setTimeout(() => { const f = document.querySelector('[data-k="' + k.replace("-knopf", "") + '"]'); if (f) f.focus(); }); } }, ic("notiz"), h("span", null, "Notiz"));
}
function uebungKarte(x, xi) {
  const u = uebung(x.u), pk = planKg(x, S.aktiv.id), emp0 = empfehlung(x, S.aktiv.id), emp = pk != null && !(emp0 && emp0.kg === pk) ? { text: "Laut Plan heute " + kgText(pk) + " kg." } : emp0;
  return h("article", { class: "karte uebung" + (x.ss ? " im-supersatz" : ""), "data-k": "ue-" + xi, "data-sort": "training" },
    x.ss ? h("button", { type: "button", class: "mini ss-marke", "data-k": "ss-" + xi, title: "Zur anderen Übung springen", onclick: () => { // ab 3.6: antippen springt zum Partner
      const a = S.aktiv.uebungen, j = a.findIndex((y, k) => k > xi && y.ss === x.ss), p = j >= 0 ? j : a.findIndex((y, k) => k !== xi && y.ss === x.ss), el = document.querySelector('[data-k="ue-' + p + '"]');
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.remove("zeigen"); void el.offsetWidth; el.classList.add("zeigen"); } } },
      ic("rechts"), "Supersatz mit " + S.aktiv.uebungen.filter((y) => y !== x && y.ss === x.ss).map((y) => uebung(y.u).name).join(", ")) : null,
    h("div", { class: "zeile" }, griff("training", xi, (von, zu) => { if (umstellen(S.aktiv.uebungen, von, zu)) { sichern(); render(); } }, u.name), daumen(x.u), h("div", { class: "dehn stapel eng" }, h("h3", null, h("button", { type: "button", class: "link", onclick: () => zeige("uebung", { id: x.u }) }, u.name)), h("div", { class: "notiz-zeile" }, h("span", { class: "klein ziel-text", "data-k": "ziel-" + xi }, zielText(x)), notizKnopf(x.u, "notiz-" + xi + "-knopf"))),
      h("button", { type: "button", class: "text-knopf klein", "data-k": "ue-menue-" + xi, "aria-label": "Mehr zu " + u.name, onclick: () => { S.dialog = { art: "uemenue", xi }; render(); } }, ic("punkte"))),
    variantenAuswahl(u, (id) => { tauschen(xi, id); sichern(); render(); }, "varianten-" + xi),
    notizOffen(x.u) ? notizFeld(x.u, "notiz-" + xi) : null,
    emp ? h("p", { class: "empfehlung klein", "data-k": "empfehlung-" + xi }, ic("pfeil"), " ", emp.text, emp.quelle ? h("span", { class: "emp-quelle" }, " Studienlage: " + emp.quelle + (emp.quelle2 ? ", " + emp.quelle2 : "") + ".") : null) : null,
    h("div", { class: "saetze", role: "table", "aria-label": "Sätze " + u.name },
      h("div", { class: "satz kopfzeile", role: "row" }, ["Satz", "Zuletzt", standardBereich(x.u).einheit === "min" ? "" : u.geraet === "kg" ? "+kg" : "kg", { wdh: "Wdh", s: "Sek", min: "Min" }[standardBereich(x.u).einheit], ""].map((t) => h("span", { role: "columnheader" }, t))),
      x.saetze.map((s, si) => satzZeile(x, xi, s, si))),
    h("div", { class: "zeile" }, knopf([ic("plus"), "Satz"], () => satzDazu(xi), "satz-dazu-" + xi, "klein zweit dehn")));
}
function satzZeile(x, xi, s, si) {
  const v = vorschlag(x, si), nr = x.saetze.slice(0, si + 1).filter((y) => y.art !== "w").length, ohneKg = standardBereich(x.u).einheit === "min"; // Ausdauer: kein kg-Feld (ab 3.19)
  // ab 3.20: Vorschlag gegenüber dem letzten Mal farbig (grün = mehr, orange = weniger Gewicht), damit man ihn auf einen Blick sieht
  const richtung = (art) => { if (!v.alt || s.ok) return ""; const a = zahl(v.alt[art]), n = zahl(v[art]); if (!(a >= 0) || !(n >= 0) || a === n) return ""; return art === "wdh" && zahl(v.kg) !== zahl(v.alt.kg) ? "" : n > a ? " steigt" : " sinkt"; };
  const feld = (art, wert, platz, label) => h("input", { class: "zahl-eingabe" + richtung(art), inputmode: art === "kg" ? "decimal" : "numeric", "data-k": art + "-" + xi + "-" + si, "aria-label": label,
    value: wert == null ? "" : String(wert).replace(".", ","), placeholder: platz == null ? "" : kgText(platz), disabled: s.ok,
    oninput: (e) => { s[art] = e.target.value; ls.set("kb-aktiv", S.aktiv); }, onfocus: (e) => { const el = e.target; setTimeout(() => { try { el.setSelectionRange(0, el.value.length); } catch (x) { /* ältere Browser */ } }, 0); } });
  const frisch = s.ok && S.frischJetzt === xi + "-" + si; // gerade abgehakt: einmal kurz aufleuchten (ab 3.6)
  // ab 3.26 (Fabian: „beliebigen Satz durch Wischen löschen, auch einen in der Mitte“)
  return h("div", { class: "satz" + (s.ok ? " ok" : "") + (s.rekord ? " rekord" : "") + (frisch ? " frisch" : "") + (v.runter && !s.ok ? " runter" : "") + (v.hoch && !s.ok ? " hoch" : ""), role: "row", "data-k": "satz-" + xi + "-" + si, "data-wisch": "", onwisch: () => satzWeg(xi, si) },
    h("button", { type: "button", class: "satz-nr art-" + (s.art || "n"), "data-k": "art-" + xi + "-" + si, title: ART_NAME[s.art || "n"] + " (tippen zum Ändern)", "aria-label": "Satz " + (si + 1) + ", " + ART_NAME[s.art || "n"] + ", Art ändern", onclick: () => { S.dialog = { art: "satzart", xi, si }; render(); } }, String(si + 1)),
    h("button", { type: "button", class: "vorher", "data-k": "vorher-" + xi + "-" + si, disabled: !v.alt || s.ok, onclick: () => { s.kg = v.alt.kg; s.wdh = v.alt.wdh; sichern(); render(); } }, v.alt ? (ohneKg ? kgText(v.alt.wdh) + " min" : kgText(v.alt.kg) + " × " + v.alt.wdh) : "–"),
    ohneKg ? h("span", { class: "kein-kg", "aria-hidden": "true" }) : feld("kg", s.kg, v.kg != null ? v.kg : uebung(x.u).geraet === "kg" ? 0 : null, (uebung(x.u).geraet === "kg" ? "Zusatzgewicht Satz " : "Gewicht Satz ") + (si + 1)), feld("wdh", s.wdh, v.wdh, (ohneKg ? "Minuten Satz " : "Wiederholungen Satz ") + (si + 1)),
    h("button", { type: "button", class: "haken", "data-k": "ok-" + xi + "-" + si, "aria-pressed": s.ok ? "true" : "false", "aria-label": "Satz " + (si + 1) + (s.ok ? " wieder öffnen" : " abhaken"), onclick: () => satzAbhaken(xi, si) }, ic("haken")),
    s.art && s.art !== "n" ? h("span", { class: "art-marke art-" + s.art, "data-k": "artmarke-" + xi + "-" + si }, ART_NAME[s.art]) : null,
    s.rekord ? h("span", { class: "rekord-marke", "data-k": "rekord-" + xi + "-" + si }, ic("pokal"), " Rekord: " + s.rekord.join(", ")) : null,
    v.runter && !s.ok ? h("span", { class: "runter-marke", "data-k": "runter-" + xi + "-" + si }, "Satz davor am Limit: heute etwas leichter") : null,
    v.hoch && !s.ok ? h("span", { class: "hoch-marke", "data-k": "hoch-" + xi + "-" + si }, "Satz davor mit viel Luft: jetzt etwas schwerer") : null, /* ab 3.91 */
    !s.ok && standardBereich(x.u).einheit !== "wdh" ? stoppuhrKnopf(xi, si) : null,
    S.rirFrage && S.rirFrage.xi === xi && S.rirFrage.si === si && s.ok ? h("div", { class: "reserve", "data-k": "reserve-" + xi + "-" + si }, h("span", { class: "dehn stapel eng" }, h("span", null, "Wie viele Wiederholungen wären noch gegangen?"), h("span", { class: "mini leise" }, "Steuert das Gewicht für den nächsten Satz und das nächste Training.")), /* ab 3.91 */
      h("div", { class: "reserve-knoepfe" }, [0, 1, 2, 3, 4].map((r) => h("button", { type: "button", "data-k": "rir-" + xi + "-" + si + "-" + r, "aria-label": r === 0 ? "0, Versagen" : r === 4 ? "4 oder mehr" : String(r), onclick: () => reserveSetzen(xi, si, r) }, r === 0 ? [h("span", null, "0"), h("small", null, "Versagen")] : r === 4 ? "4+" : String(r))))) : null);
}

function stoppuhrKnopf(xi, si) {
  const l = S.aktiv.stoppuhr, laeuft = l && l.xi === xi && l.si === si, andere = l && !laeuft;
  if (andere) return null;
  return h("button", { type: "button", class: "stoppuhr" + (laeuft ? " laeuft" : ""), "data-k": "stoppuhr-" + xi + "-" + si, onclick: () => stoppuhr(xi, si) },
    laeuft ? [h("span", { class: "stopp-punkt", "aria-hidden": "true" }), h("strong", { class: "zahl", "data-k": "stoppuhr-zeit" }, uhr((jetzt() - l.start) / 1000)), h("span", null, "Stopp, Satz fertig")]
      : [ic("uhr"), h("span", null, "Stoppuhr starten")]);
}
/* Mit wem trainiert (ab 3.11, Fabians Wunsch „eintragen, dass man mit einem Kollegen trainiert hat“, 3.11.1: vor allem Freunde aus der App auswählen).
   tr.mit = Liste von { n: Name, uid: Kennung des Freundes (fehlt bei Personen ohne Kraftbuch) }, ältere Einträge waren nur Namen. */
const mitListe = (tr) => (tr.mit || []).map((m) => (typeof m === "string" ? { n: m } : m));
const vorname = (n) => String(n || "").trim().split(/\s+/)[0].slice(0, 30);
const mitText = (mit) => { const n = mit.map((m) => m.n); return n.length > 2 ? n.slice(0, -1).join(", ") + " und " + n[n.length - 1] : n.join(" und "); };
function mitKnopf(tr, id) {
  const mit = mitListe(tr);
  return h("button", { type: "button", class: "text-knopf mit-knopf", "data-k": "mit", onclick: () => { S.dialog = { art: "mit", id, zurueck: S.dialog || undefined }; if (S.nutzer && (!S.freunde || jetzt() - S.freunde.t > 60000)) freundeLaden().then(() => { if (S.dialog && S.dialog.art === "mit") render(); }); render(); } },
    ic("leute"), " ", mit.length ? "Mit " + mitText(mit) : "Mit wem trainiert?");
}
// Frühere Partner ohne Kraftbuch-Konto als Vorschlag (häufigste zuerst)
function mitVorschlaege() {
  const zahlen = {};
  for (const tr of trainingsNeu()) for (const m of mitListe(tr)) if (!m.uid) zahlen[m.n] = (zahlen[m.n] || 0) + 1;
  return Object.keys(zahlen).sort((a, b) => zahlen[b] - zahlen[a]);
}
// Wie oft und wann zuletzt mit diesem Freund trainiert (für die Freunde-Karte)
function zusammenMit(uid) { const t = trainingsNeu().filter((tr) => mitListe(tr).some((m) => m.uid === uid)); return t.length ? { zahl: t.length, zuletzt: t[0].start } : null; }
function mitSpeichern(tr, liste) {
  if (liste.length) tr.mit = liste; else delete tr.mit;
  if (tr === S.aktiv) sichern(); else { tr.t = jetzt(); sichern("t-" + monatVon(tr.start)); }
  render();
}
function mitFreund(tr, f) { const l = mitListe(tr); mitSpeichern(tr, l.some((m) => m.uid === f.uid) ? l.filter((m) => m.uid !== f.uid) : [...l, { n: vorname(f.name) || "Freund", uid: f.uid }]); }
function mitDazu(tr, name) {
  name = String(name || "").trim().replace(/\s+/g, " ").slice(0, 30); if (!name) return;
  const l = mitListe(tr); if (!l.some((m) => m.n.toLowerCase() === name.toLowerCase())) l.push({ n: name }); mitSpeichern(tr, l);
}
function mitWeg(tr, m) { mitSpeichern(tr, mitListe(tr).filter((x) => x !== m && !(x.n === m.n && x.uid === m.uid))); }

/* Verlauf */
function viewVerlauf() {
  // ab 3.106 (Fabian hat 130 Trainings aus Strong übernommen): Suche nach Training oder Übung wie in Hevy, Liste lädt beim Scrollen nach (mitMehr)
  const alle = trainingsNeu(), liste = h("div", { class: "stapel verlauf-liste", "data-k": "verlauf-liste" });
  const karte = (tr) => { const rek = tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => s.rekord).length, 0);
    return h("button", { type: "button", class: "karte verlauf-karte", "data-k": "tr-" + tr.id, onclick: () => zeige("tr", { id: tr.id }) },
        h("div", { class: "zeile" }, h("h3", { class: "dehn" }, tr.name), sterneText(tr), h("span", { class: "klein leise" }, datumText(tr.start, true))),
        h("div", { class: "werte klein leise" }, h("span", null, ic("uhr"), " ", dauerText(tr.ende - tr.start)), h("span", null, ic("hantel"), " ", kgText(volumen(tr)) + " kg"), mitListe(tr).length ? h("span", { "data-k": "mit-" + tr.id }, ic("leute"), " mit " + mitText(mitListe(tr))) : null, rek ? h("span", { class: "gold" }, ic("pokal"), " " + rek) : null),
        h("ul", { class: "uebungsliste" }, tr.uebungen.map((x) => { const b = besterSatz(x); return h("li", null, h("span", { class: "zahl leise" }, x.saetze.length + " ×"), " ", uebung(x.u).name, b ? h("span", { class: "leise" }, " · " + satzKurz(x.u, b)) /* ab 3.84 */ : null); }))); };
  const fuellen = () => {
    const q = suchForm(S.verlaufSuche || "").split(" ").filter(Boolean);
    const treffer = q.length ? alle.filter((tr) => { const t = suchForm(tr.name + " " + tr.uebungen.map((x) => uebung(x.u).name + " " + (uebung(x.u).vn || "")).join(" ")); return q.every((w) => t.includes(w)); }) : alle;
    const mitKopf = []; let monat = "";
    for (const tr of treffer) { const m = new Date(tr.start).toLocaleDateString("de-DE", { month: "long", year: "numeric" }); mitKopf.push(m !== monat ? { m, tr } : { tr }); monat = m; }
    liste.replaceChildren(h("p", { class: "leise", "data-k": "verlauf-zahl" }, q.length ? treffer.length + " von " + alle.length + " Trainings" : alle.length + (alle.length === 1 ? " Training" : " Trainings") + " insgesamt"),
      ...(treffer.length ? mitMehr(mitKopf, (x) => x.m ? h("div", { class: "stapel" }, h("h2", { class: "monat" }, x.m), karte(x.tr)) : karte(x.tr), 30)
        : [leer(q.length ? "Kein Training passt zu „" + S.verlaufSuche + "“." : "Hier stehen deine Trainings, sobald du eins beendet hast.")]));
  };
  fuellen();
  return [alle.length > 5 ? h("input", { class: "suche", type: "search", "data-k": "verlauf-suche", placeholder: "Training oder Übung suchen", "aria-label": "Verlauf durchsuchen", value: S.verlaufSuche || "", oninput: (e) => { S.verlaufSuche = e.target.value; fuellen(); } }) : null, liste];
}
// Eigenes Training bewerten (ab 3.21, Fabian: „Training bewerten können mit Sternen, also sein eigenes, nachdem man fertig ist“): 1 bis 5 Sterne in tr.sterne.
// Nochmal auf denselben Stern tippen nimmt die Bewertung zurück.
function sterneWahl(tr) {
  const n = tr.sterne || 0, setzen = (k) => { tr.sterne = n === k ? 0 : k; if (!tr.sterne) delete tr.sterne; tr.t = jetzt(); sichern("t-" + monatVon(tr.start)); render(); };
  return h("div", { class: "sterne", role: "group", "aria-label": "Training bewerten", "data-k": "sterne-" + tr.id }, [1, 2, 3, 4, 5].map((k) =>
    h("button", { type: "button", class: "stern" + (k <= n ? " an" : ""), "data-k": "stern-" + k, "aria-label": k + (k === 1 ? " Stern" : " Sterne"), "aria-pressed": k <= n ? "true" : "false", onclick: () => setzen(k) }, ic("stern"))));
}
const sterneText = (tr) => (tr.sterne ? h("span", { class: "sterne-klein", "aria-label": tr.sterne + " von 5 Sternen", "data-k": "sterne-text-" + tr.id }, "★".repeat(tr.sterne) + "☆".repeat(5 - tr.sterne)) : null);
const besterSatz = (x) => x.saetze.filter(zaehlt).sort((a, b) => e1rm(b.kg, b.wdh) - e1rm(a.kg, a.wdh))[0] || null;
function viewTraining() {
  const tr = S.db.trainings[S.para.id]; if (!tr || tr.weg) return viewVerlauf();
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("verlauf") }, ic("links"), "Verlauf"),
      h("h1", null, tr.name), h("p", { class: "leise" }, datumText(tr.start, true) + " · " + dauerText(tr.ende - tr.start) + " · " + kgText(volumen(tr)) + " kg bewegt"), sterneWahl(tr), mitKnopf(tr, tr.id)),
    trainingsNotizFertig(tr), // ab 3.44
    tr.uebungen.map((x) => h("article", { class: "karte" }, h("h3", null, uebung(x.u).name),
      h("ol", { class: "satzliste" }, x.saetze.map((s) => h("li", { class: s.art === "w" ? "leise" : "" }, h("span", { class: "zahl" }, satzKurz(x.u, s).replace(/^([+]?[\d,]+) × /, "$1 kg × ")) /* ab 3.85 */, s.art !== "n" ? " · " + ART_NAME[s.art] : null, s.rekord ? h("span", { class: "gold" }, " · Rekord") : null))))),
    h("div", { class: "stapel" }, knopf("Nochmal so trainieren", () => starteTraining({ id: null, name: tr.name, uebungen: tr.uebungen.map((x) => ({ u: x.u, saetze: x.saetze.length, ziel: x.ziel, pause: x.pause })) }), "nochmal", "haupt breit"),
      knopf([ic("bild"), "Im Feed posten"], () => { S.dialog = { art: "posten", id: tr.id }; render(); }, "tr-posten", "zweit breit"),
      knopf([ic("teilen"), "Als Bild teilen"], () => trainingTeilen(tr), "tr-teilen", "zweit breit"), // ab 3.36
      knopf([ic("notiz"), "Als Text kopieren"], () => textKopieren(trainingText([tr]), "Training als Text kopiert."), "tr-text", "zweit breit"), // ab 3.73
      knopf("Als Vorlage speichern", () => alsVorlage(tr), "als-vorlage", "zweit breit"),
      knopf("Training löschen", () => { S.dialog = { art: "loeschen", id: tr.id }; render(); }, "tr-loeschen", "text-knopf rot breit"))];
}

/* Übungen: Liste, Suche, eigene Übungen */
// Lange Listen (über 700 Übungen, ab 3.6 alle, Fabians Wunsch): erst 80, beim Scrollen kommen je 80 dazu, bis alle da sind
const uebersetzt = (liste) => { for (const el of liste) uebersetzen(el); return liste; };
function mitMehr(t, fn, stueck = 80) {
  const anfang = Math.max(stueck, S.mehrMindest || 0); S.mehrMindest = 0; // nach dem Zurück so viele wie vorher, damit die Scrollstelle passt
  const erste = uebersetzt(t.slice(0, anfang).map(fn));
  if (t.length <= anfang) return erste;
  let n = anfang;
  const marke = h("div", { class: "ue-mehr", "data-k": "ue-mehr", "aria-hidden": "true" });
  const weiter = () => { if (!marke.isConnected) return beob && beob.disconnect(); marke.before(...uebersetzt(t.slice(n, n + stueck).map(fn))); n += stueck;
    if (n >= t.length) { if (beob) beob.disconnect(); marke.remove(); } else if (beob) { beob.unobserve(marke); beob.observe(marke); } };
  const beob = window.IntersectionObserver ? new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) weiter(); }, { rootMargin: "800px 0px" }) : null;
  if (!beob) { while (n < t.length) { erste.push(...uebersetzt(t.slice(n, n + stueck).map(fn))); n += stueck; } return erste; }
  beob.observe(marke);
  return [...erste, marke];
}
// Anleitung und Tipps von RepDB (ab 3.0), je Übung eine kleine Datei
function anleitungTeil(id) {
  S.anleitung = S.anleitung || {};
  if (!(id in S.anleitung) && (KATALOG[id] || UEBUNGEN[id])) { S.anleitung[id] = null; fetch("anleitung/" + encodeURIComponent(id) + ".json").then((r) => (r.ok ? r.json() : [[], []])).then((a) => { S.anleitung[id] = a; if (S.ansicht === "uebung" && S.para.id === id) render(); }).catch(() => {}); }
  const roh = S.anleitung[id], a = roh && S.db.einst.sprache === "en" && roh[2] && roh[2].length ? [roh[2], roh[3] || []] : roh;
  // ab 3.103 (Vorbild Hevy: Zahlen zuerst, Anleitung auf Wunsch): wer die Übung schon gemacht hat, sieht erst 2 Schritte und „Ganze Anleitung“
  const kurz = !!letzteMit(id) && !(S.anlAuf && S.anlAuf[id]) && (a && (a[0].length > 2 || a[1].length));
  return a && (a[0].length || a[1].length) ? h("section", { class: "karte stapel", "data-k": "anleitung" }, h("h2", null, "So geht's"), a[0].length ? h("ol", { class: "anleitung" }, (kurz ? a[0].slice(0, 2) : a[0]).map((t) => h("li", null, t))) : null,
    !kurz && a[1].length ? h("p", { class: "fett klein" }, "Tipps") : null, !kurz && a[1].length ? h("ul", { class: "anleitung klein" }, a[1].map((t) => h("li", null, t))) : null,
    kurz ? h("button", { type: "button", class: "text-knopf klein links", "data-k": "anleitung-auf", onclick: () => { S.anlAuf = { ...(S.anlAuf || {}), [id]: true }; render(); } }, "Ganze Anleitung und Tipps") : null) : null;
}
// Variante wählen (ab 3.8): Geräte-Knöpfe, wenn die Übung Varianten hat
function variantenWahl(u, wahl, k) {
  // ab 3.101: bei vielen Varianten (Bankdrücken hat 14) erst 6: die gewählte, dann die schon trainierten, dann der Rest; „+ N weitere“ klappt auf
  const alle = variantenVon(u), gemacht = new Set(trainingsNeu().flatMap((tr) => tr.uebungen.map((x) => x.u)));
  const vs = alle.length <= 7 || S.varAlle === u.id ? alle : alle.map((v, i) => ({ v, i, p: v.id === u.id ? 0 : gemacht.has(v.id) ? 1 : 2 })).sort((a, b) => a.p - b.p || a.i - b.i).slice(0, 6).sort((a, b) => a.i - b.i).map((x) => x.v);
  return vs.length ? h("div", { class: "chips varianten", role: "group", "aria-label": "Variante", "data-k": k || "varianten" },
    alle.length > vs.length ? h("button", { type: "button", class: "var-mehr", "data-k": "varianten-mehr", onclick: () => { S.varAlle = u.id; render(); } }, "+ " + (alle.length - vs.length) + " weitere") : null,
    vs.map((v) => h("button", { type: "button", "data-k": "variante-" + v.id, "aria-pressed": v.id === u.id ? "true" : "false", onclick: () => { if (v.id !== u.id) wahl(v.id); } }, v.vt || v.name))) : null;
}
// Im Training kompakt (ab 3.17, Fabian: „keine lange Liste während dem Workout, welche Variante man macht“): eine Auswahl statt vieler Knöpfe
function variantenAuswahl(u, wahl, k) {
  const vs = variantenVon(u);
  return vs.length ? h("label", { class: "varianten-auswahl", "data-k": k + "-feld" }, h("span", { class: "klein leise" }, "Variante"),
    h("select", { "data-k": k, "aria-label": "Variante von " + (u.vn || u.name), onchange: (e) => { if (e.target.value !== u.id) wahl(e.target.value); } },
      vs.map((v) => { const o = h("option", { value: v.id }, v.vt || v.name); if (v.id === u.id) o.selected = true; return o; }))) : null;
}
const listenUnter = (u) => u.gruppe + " · " + (variantenVon(u).length ? variantenVon(u).length + " Varianten" : u.geraet === "kg" ? "Körpergewicht, Zusatzgewicht möglich" : GERAETE[u.geraet] || ""); // ab 3.10.2: Zusatzgewicht in der Spalte „+kg“ (0 = ohne)
function viewUebungen() {
  const liste = h("div", { class: "uebungen-liste", "data-k": "ue-liste" });
  const gemacht = S.para.gruppe === "Gemacht" ? gemachtZahlen() : null; /* ab 3.83: Filter „Gemacht“ */
  const fuellen = () => liste.replaceChildren(...mitMehr(gemacht ? gemachtTreffer(S.para.suche || "", gemacht) : uebungenTreffer(S.para.suche || "", S.para.gruppe), (u) => { const r = rekorde(bevorzugteVariante(u.id));
    return h("button", { type: "button", class: "zeile ue-zeile", "data-k": "uebung-" + u.id, onclick: () => zeige("uebung", { id: gemacht ? bevorzugteVariante(u.id) : u.id }) }, daumen(u.id),
      h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, listenName(u)), h("span", { class: "klein leise" }, gemacht ? gemachtUnter(gemacht[u.id]) : listenUnter(u))),
      r.kg ? h("span", { class: "klein zahl" }, kgText(r.kg) + " kg") : null, ic("rechts")); }), ...(gemacht ? (Object.keys(gemacht).length ? [] : [leer("Noch keine Übung trainiert.")]) : uebersetzt([seltenKnopf(S.para.suche || "", S.para.gruppe, () => fuellen())].filter(Boolean))));
  fuellen();
  return [h("header", { class: "kopf" }, h("h1", null, "Übungen")),
    h("input", { class: "suche", type: "search", "data-k": "suche", placeholder: "Übung suchen", value: S.para.suche || "", oninput: (e) => { S.para.suche = e.target.value; fuellen(); } }),
    h("div", { class: "chips", role: "group", "aria-label": "Muskelgruppe" }, ["Alle", ...(trainingsNeu().length ? ["Gemacht"] : []), ...sichtbareGruppen()].map((g) => h("button", { type: "button", "data-k": "gruppe-" + g, "aria-pressed": (S.para.gruppe || "Alle") === g ? "true" : "false", onclick: () => { S.para.gruppe = g === "Alle" ? null : g; render(); } }, g))),
    liste, knopf([ic("plus"), "Eigene Übung anlegen"], () => { S.dialog = { art: "neu-uebung", gruppe: S.para.gruppe || "Brust", geraet: "lh" }; render(); }, "eigene-uebung", "zweit breit")];
}
// Suche (ab 3.17, Fabian: „Plank und Preacher Curls findet man nicht“, „einfacher Übungen finden, egal was oder wie man sucht“):
// Groß- und Kleinschreibung, Umlaute, Bindestriche und Leerzeichen egal, Mehrzahl egal (Curls = Curl), Wörter in beliebiger Reihenfolge, deutsche und
// englische Begriffe gleichwertig (Synonyme), ein Tippfehler pro Wort erlaubt. Treffer im Namen stehen vor Treffern in Varianten.
const suchForm = (t) => String(t).toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u")
  .replace(/[^a-z0-9]+/g, " ").trim();
const SYNONYME = [["plank", "unterarmstutz", "planke", "brett"], ["scott", "preacher"], ["sz", "ez"], ["kurzhantel", "dumbbell", "kh", "db"], ["langhantel", "barbell", "lh"],
  ["kabel", "cable", "seilzug", "kabelzug"], ["bizeps", "bicep", "biceps", "bizepscurl"], ["trizeps", "tricep", "triceps"], ["klimmzug", "pull up", "pullup", "chin up", "klimmzuge"],
  ["kniebeuge", "squat", "kniebeugen"], ["kreuzheben", "deadlift"], ["bankdrucken", "bench press", "bankdruck"], ["schulterdrucken", "shoulder press", "overhead press", "military press"],
  ["rudern", "row"], ["ausfallschritt", "lunge", "ausfallschritte"], ["wadenheben", "calf raise", "waden", "calf"], ["beinpresse", "leg press"], ["seitheben", "lateral raise"],
  ["einarmig", "single arm", "one arm", "einhandig"], ["maschine", "machine", "gerat"], ["liegestutz", "push up", "pushup", "liegestutze"], ["crunch", "sit up", "situp"],
  ["butterfly", "pec deck", "fly", "flys", "flyes"], ["latziehen", "lat pulldown", "pulldown"], ["beinstrecker", "leg extension"], ["beinbeuger", "leg curl"], ["hip thrust", "huftstossen"],
  ["stirndrucken", "skull crusher", "skullcrusher"], ["frontheben", "front raise"], ["dips", "dip"], ["hammer", "hammercurl"], ["schrag", "incline", "schragbank"], ["negativ", "decline"],
  ["laufband", "treadmill", "laufen", "joggen"], ["fahrrad", "bike", "cycling", "ergometer"], ["rudergerat", "rower", "rowing"], ["dehnen", "stretch"], ["bauch", "core"]];
const SYN_VON = {}; for (const g of SYNONYME) for (const w of g) SYN_VON[w.replace(/ /g, "")] = g.map((x) => x.replace(/ /g, ""));
const stamm = (w) => (w.length > 4 ? w.replace(/(en|es|e|n|s)$/, "") : w);
function fastGleich(a, b) { // höchstens ein Tippfehler (Buchstabe falsch, zu viel oder fehlt), bei langen Wörtern zwei
  const grenze = a.length >= 8 ? 2 : 1; if (Math.abs(a.length - b.length) > grenze) return false;
  let vor = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const jetzt = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) { jetzt[j] = Math.min(vor[j] + 1, jetzt[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); min = Math.min(min, jetzt[j]); }
    if (min > grenze) return false; vor = jetzt; }
  return vor[b.length] <= grenze;
}
const SUCH_CACHE = new Map();
function suchDaten(u) { // je Übung einmal: Name (eigener Teil) und Varianten, als Text, ohne Leerzeichen und als Wörter
  const schluessel = u.id + "|" + u.name + "|" + (VARIANTEN[u.v] || []).length; let d = SUCH_CACHE.get(schluessel); if (d) return d;
  const name = suchForm([u.name, u.name_en, u.name_de, u.vn, u.vne].filter(Boolean).join(" ")), rest = suchForm(variantenVon(u).map((x) => [x.name, x.name_en, x.name_de, x.vt, x.vte].filter(Boolean).join(" ")).join(" ") + " " + (u.gruppe || ""));
  const alles = name + " " + rest; d = { name, kompakt: alles.replace(/ /g, ""), namekompakt: name.replace(/ /g, ""), woerter: [...new Set(alles.split(" ").filter((w) => w.length > 2))], namewoerter: name.split(" "), alleWoerter: alles.split(" ") };
  SUCH_CACHE.set(schluessel, d); return d;
}
function suchPunkte(u, woerter) { // null = kein Treffer, sonst kleiner ist besser
  const d = suchDaten(u); let punkte = 0;
  for (const w of woerter) {
    const s = stamm(w), formen = [...new Set([w, s, ...(SYN_VON[w] || SYN_VON[s] || [])])];
    const da = (f, kompakt, woerter) => (f.length <= 3 ? woerter.includes(f) : kompakt.includes(f)); // kurze Formen (sz, kh, db) nur als ganzes Wort
    if (formen.some((f) => da(f, d.namekompakt, d.namewoerter))) continue;
    if (formen.some((f) => da(f, d.kompakt, d.alleWoerter))) { punkte += 1; continue; }
    if (s.length >= 4 && d.woerter.some((x) => fastGleich(s, x) || fastGleich(s, stamm(x)) || (x.length > s.length && fastGleich(s, x.slice(0, s.length))))) { punkte += 2; continue; }
    return null;
  }
  const ganz = woerter.map(stamm).join(" "), roh = woerter.join(" "), titel = suchForm(listenName(lokal(u))), tStamm = titel.split(" ").map(stamm).join(" ");
  // ab 3.29.2 (Fabian: „bei Kniebeuge soll zuerst die klassische Kniebeuge kommen“): genau der angezeigte Name vor allem anderen
  const lage = titel === roh || tStamm === ganz ? 0 : titel.startsWith(roh) || tStamm.startsWith(ganz) ? 1 : titel.includes(roh) ? 1.5 : d.name.startsWith(ganz) ? 2 : d.name.includes(ganz) ? 3 : 5;
  return punkte * 10 + lage + Math.min(titel.length, 60) / 100; // bei Gleichstand der kürzere Name
}
// Seltene Übungen (ab 3.13: Yoga, Halteübungen, Bänder, Dehnen …) stehen nur in der Suche oder nach „Seltene Übungen zeigen“ in der Liste
const uebungenTreffer = (suche, gruppe, mitSelten) => {
  const woerter = suchForm(suche).split(" ").filter(Boolean), liste = alleUebungen().filter((u) => !gruppe || u.gruppe === gruppe);
  if (!woerter.length) return liste.filter((u) => mitSelten || S.seltenZeigen || !u.selten);
  return liste.map((u, i) => [u, suchPunkte(u, woerter), i]).filter((x) => x[1] != null).sort((a, b) => (a[0].selten ? 1 : 0) - (b[0].selten ? 1 : 0) || a[1] - b[1] || a[2] - b[2]) /* ab 3.29.2 bekannte Übungen immer vor seltenen */.map((x) => x[0]);
};
// ab 3.28: nur Gruppen mit Übungen in der kompakten Liste (Dehnen steht unter Mobility)
function sichtbareGruppen() { const da = new Set(alleUebungen().filter((u) => !u.selten || S.seltenZeigen).map((u) => u.gruppe)); return GRUPPEN.filter((g) => da.has(g)); }
function seltenKnopf(suche, gruppe, neu) {
  if (suchForm(suche)) return null;
  const n = uebungenTreffer("", gruppe, true).filter((u) => u.selten).length; if (!n) return null;
  return h("button", { type: "button", class: "text-knopf breit", "data-k": "selten-zeigen", onclick: () => { S.seltenZeigen = !S.seltenZeigen; neu(); } }, S.seltenZeigen ? "Weitere Übungen ausblenden" : "Weitere Übungen zeigen (" + n + ")");
}
function viewUebung() {
  const u = uebung(S.para.id), r = rekorde(u.id), v = verlaufUebung(u.id), mass = S.para.mass || "e1rm";
  const verlauf = trainingsNeu().filter((tr) => tr.uebungen.some((x) => x.u === u.id)).slice(0, 12);
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("uebungen") }, ic("links"), "Übungen"),
      h("h1", null, u.name), h("p", { class: "zeile" }, chip(u.gruppe), variantenVon(u).length ? null : h("span", { class: "leise klein" }, GERAETE[u.geraet] || "")),
      variantenWahl(u, (id) => zeige("uebung", { id }))),
    bildVon(u.id) ? clipTeil(u) : null,
    anleitungTeil(u.id),
    notizVon(u.id).trim() || (S.notizAuf || {})[u.id] ? h("section", { class: "stapel" }, h("h2", null, "Notiz"), notizFeld(u.id, "notiz-uebung"), h("p", { class: "klein leise" }, "Gilt für diese Übung in jedem Training.")) /* ab 3.92: leer nur als Knopf (Fabians Haftnotiz-Wunsch) */
      : h("button", { type: "button", class: "text-knopf links notiz-knopf-fertig", "data-k": "notiz-uebung-knopf", onclick: () => { S.notizAuf = S.notizAuf || {}; S.notizAuf[u.id] = true; render(); setTimeout(() => { const f = document.querySelector('[data-k="notiz-uebung"]'); if (f) f.focus(); }); } }, ic("notiz"), "Notiz zur Übung hinzufügen"),
    h("div", { class: "muskeln", "data-k": "muskeln" }, muskelnVon(u.id).haupt.map((k) => h("span", { class: "muskel-chip haupt" }, MUSKEL_NAME[k])), muskelnVon(u.id).hilf.map((k) => h("span", { class: "muskel-chip" }, MUSKEL_NAME[k] + " hilft mit"))),
    h("div", { class: "rekorde" }, [["Höchstgewicht", r.kg, "kg"], ["Geschätztes Maximum", r.e1rm, "kg"], ["Bester Satz", r.satz, ""]].map(([t, w, e]) =>
      h("div", { class: "karte rekord-karte" }, h("span", { class: "klein leise" }, t), h("strong", { class: "zahl gross" }, !w ? "–" : typeof w === "object" ? satzKurz(u.id, w, true) : kgText(Math.round(w * 2) / 2), w && e ? h("small", null, " " + e) : null)))),
    stagnationTeil(u.id),
    zielTeil(u, r), // ab 3.46
    h("section", { class: "karte" }, h("div", { class: "zeile umbruch" }, h("h2", { class: "dehn" }, "Verlauf"),
      h("div", { class: "segment", role: "group", "aria-label": "Kurve" }, [["e1rm", "Maximum"], ["kg", "Gewicht"], ["vol", "Volumen"]].map(([k, t]) => h("button", { type: "button", "data-k": "mass-" + k, "aria-pressed": mass === k ? "true" : "false", onclick: () => { S.para.mass = k; render(); } }, t)))),
      v.length >= 2 ? kurve(v, mass) : leer(v.length ? "Nach dem nächsten Training mit dieser Übung siehst du hier die Kurve." : "Noch keine Sätze mit dieser Übung."),
      h("p", { class: "klein leise" }, "Maximum: geschätztes Höchstgewicht für eine Wiederholung nach der Epley-Formel (Gewicht × (1 + Wiederholungen / 30)).")),
    verlauf.length ? h("section", { class: "karte" }, h("h2", null, "Letzte Trainings"), h("ul", { class: "verlauf-liste" }, verlauf.map((tr) => h("li", null, h("span", { class: "leise klein" }, datumText(tr.start)), " ",
      tr.uebungen.filter((x) => x.u === u.id).flatMap((x) => x.saetze.filter((s) => s.art !== "w")).map((s) => satzKurz(u.id, s, true)).join(", "))))) : null,
    kraftRechner(u, r),
    S.db.uebungen[u.id] ? knopf("Eigene Übung löschen", () => { S.db.uebungen[u.id] = { id: u.id, weg: true, t: jetzt() }; sichern(); zeige("uebungen"); }, "ue-loeschen", "text-knopf rot breit") : null];
}
// Kurve als SVG: Zeitachse waagerecht, Wert senkrecht, letzter Punkt beschriftet
function kurve(daten, mass) {
  const B = 340, H = 160, l = 40, r = 14, o = 14, u = 26, werte = daten.map((d) => d[mass]), min = Math.min(...werte), max = Math.max(...werte);
  const unten = Math.floor((min - (max - min) * 0.15) / 5) * 5, oben = Math.ceil((max + (max - min) * 0.15 + 1) / 5) * 5, t0 = daten[0].t, t1 = daten[daten.length - 1].t;
  const x = (t) => l + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * (B - l - r)), y = (w) => o + (1 - (w - unten) / (oben - unten || 1)) * (H - o - u);
  const pfad = daten.map((d, i) => (i ? "L" : "M") + x(d.t).toFixed(1) + " " + y(d[mass]).toFixed(1)).join(" "), letzt = daten[daten.length - 1];
  const NS = "http://www.w3.org/2000/svg", el = (tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; return e; };
  const svg = el("svg", { viewBox: "0 0 " + B + " " + H, class: "kurve", role: "img", "aria-label": "Verlauf " + { e1rm: "geschätztes Maximum", kg: "Höchstgewicht", vol: "Volumen" }[mass] + " von " + kgText(werte[0]) + " auf " + kgText(letzt[mass]) + " kg" });
  for (const w of [unten, (unten + oben) / 2, oben]) { svg.append(el("line", { x1: l, x2: B - r, y1: y(w), y2: y(w), class: "gitter" }), el("text", { x: l - 6, y: y(w) + 4, "text-anchor": "end", class: "achse" }, kgText(Math.round(w)))); }
  svg.append(el("text", { x: l, y: H - 6, class: "achse" }, datumText(t0)), el("text", { x: B - r, y: H - 6, "text-anchor": "end", class: "achse" }, datumText(t1)));
  svg.append(el("path", { d: pfad, class: "linie" }));
  for (const d of daten) svg.append(el("circle", { cx: x(d.t), cy: y(d[mass]), r: 3.5, class: "punkt-k" }));
  svg.append(el("text", { x: Math.min(x(letzt.t), B - r), y: y(letzt[mass]) - 9, "text-anchor": "end", class: "wert" }, kgText(Math.round(letzt[mass] * 2) / 2) + " kg"));
  return svg;
}

/* Vorlagen bearbeiten */
function neueVorlage() { const id = neueId(); S.db.vorlagen[id] = { id, name: "Neue Vorlage", t: jetzt(), uebungen: [] }; sichern(); zeige("vorlage", { id }); }
function viewVorlage() {
  const v = S.db.vorlagen[S.para.id]; if (!v || v.weg) return viewStart();
  const aend = () => { v.t = jetzt(); sichern(); };
  // Ab 3.19 (Fabian: „Variante kompakter“, „Gewicht in kg ist komisch, Wiederholungen ab bis auch“, „fürs Handy, nicht für den PC“):
  // eine Zeile mit Sätzen (− und +), Bereich „8–12“ und Pause als Auswahl; Variante als Auswahl; kein Gewichtsfeld (die App schlägt das Gewicht im Training vor).
  const zahlFeld = (x, feld, label, min, max) => h("input", { class: "zahl-eingabe klein-zahl", inputmode: "numeric", "data-k": "v-" + feld + "-" + v.uebungen.indexOf(x), "aria-label": label, value: x[feld] == null ? "" : x[feld], placeholder: feld === "bis" ? "bis" : "von",
    oninput: (e) => { const n = Math.round(zahl(e.target.value)); x[feld] = n >= min && n <= max ? n : null; aend(); } });
  const PAUSEN = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
  const pauseWahl = (x, i) => { const jetztP = pauseVon(x), liste = PAUSEN.includes(jetztP) ? PAUSEN : [...PAUSEN, jetztP].sort((a, b) => a - b);
    return h("select", { class: "pause-wahl", "data-k": "v-pause-" + i, "aria-label": "Pause", onchange: (e) => { x.pause = +e.target.value; aend(); } },
      liste.map((sek) => { const o = h("option", { value: sek }, uhr(sek)); if (sek === jetztP) o.selected = true; return o; })); };
  const saetzeWahl = (x, i) => h("div", { class: "stepper" },
    h("button", { type: "button", "data-k": "v-saetze-minus-" + i, "aria-label": "Ein Satz weniger", disabled: (x.saetze || 3) <= 1, onclick: () => { x.saetze = Math.max(1, (x.saetze || 3) - 1); aend(); render(); } }, "−"),
    h("strong", { class: "zahl", "data-k": "v-saetze-" + i }, String(x.saetze || 3)),
    h("button", { type: "button", "data-k": "v-saetze-plus-" + i, "aria-label": "Ein Satz mehr", disabled: (x.saetze || 3) >= 12, onclick: () => { x.saetze = Math.min(12, (x.saetze || 3) + 1); aend(); render(); } }, "+"));
  const einheitKurz = (x) => ({ wdh: "Wiederholungen", s: "Sekunden", min: "Minuten" })[standardBereich(x.u).einheit];
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck(S.para.zurueck || "training") }, ic("links"), S.para.zurueck === "meinplan" ? "Mein Plan" : "Training"),
      h("input", { class: "titel-eingabe", "data-k": "vorlage-name", value: v.name, "aria-label": "Name der Vorlage", oninput: (e) => { v.name = e.target.value || "Vorlage"; aend(); } })),
    v.uebungen.length ? v.uebungen.map((x, i) => h("article", { class: "karte stapel eng vorlage-karte", "data-sort": "vorlage" },
      h("div", { class: "zeile" }, griff("vorlage", i, (von, zu) => { if (umstellen(v.uebungen, von, zu)) { aend(); render(); } }, uebung(x.u).name), h("h3", { class: "dehn" }, uebung(x.u).vn && variantenVon(uebung(x.u)).length ? uebung(x.u).vn : uebung(x.u).name),
        h("button", { type: "button", class: "text-knopf klein", "aria-label": "Nach oben", disabled: i === 0, onclick: () => { [v.uebungen[i - 1], v.uebungen[i]] = [v.uebungen[i], v.uebungen[i - 1]]; aend(); render(); } }, ic("hoch")),
        h("button", { type: "button", class: "text-knopf klein rot", "data-k": "v-weg-" + i, "aria-label": "Entfernen", onclick: () => { v.uebungen.splice(i, 1); aend(); render(); } }, ic("x"))),
      variantenAuswahl(uebung(x.u), (id) => { x.u = id; aend(); render(); }, "v-varianten-" + i),
      h("div", { class: "vorlage-werte" },
        h("div", { class: "feld" }, h("span", { class: "klein leise" }, "Sätze"), saetzeWahl(x, i)),
        h("div", { class: "feld" }, h("span", { class: "klein leise" }, einheitKurz(x)), h("div", { class: "bereich" }, zahlFeld(x, "ziel", einheitKurz(x) + " von", 1, 300), h("span", { class: "leise" }, "–"), zahlFeld(x, "bis", "bis", 1, 300))),
        h("label", { class: "feld" }, h("span", { class: "klein leise" }, "Pause"), pauseWahl(x, i))),
      i < v.uebungen.length - 1 ? h("button", { type: "button", class: "text-knopf klein ss-knopf", "data-k": "v-ss-" + i, "aria-pressed": x.ss && v.uebungen[i + 1].ss === x.ss ? "true" : "false",
        onclick: () => { supersatzUmschalten(v.uebungen, i); aend(); render(); } }, x.ss && v.uebungen[i + 1].ss === x.ss ? "Supersatz mit der nächsten Übung ✓" : "Supersatz mit der nächsten Übung") : null)) : leer("Noch keine Übungen in dieser Vorlage."),
    knopf([ic("plus"), "Übung hinzufügen"], () => { S.dialog = { art: "wahl", fuer: v.id, gew: [] }; render(); }, "v-uebung-dazu", "zweit breit"),
    knopf("Fertig", () => zeige("training"), "v-fertig", "haupt breit"),
    knopf("Vorlage löschen", () => { S.db.vorlagen[v.id] = { id: v.id, weg: true, t: jetzt() }; sichern(); zeige("training"); }, "v-loeschen", "text-knopf rot breit")];
}

/* Mehr: Konto, Einstellungen, Sicherung, Zahlen */
function viewMehr() {
  const alle = trainingsNeu(), vol = alle.reduce((a, tr) => a + volumen(tr), 0), E = S.db.einst;
  const setz = (k, w) => { E[k] = w; E.t = jetzt(); sichern(); render(); };
  const syncText = { aus: "", laeuft: "Gleicht ab …", ok: "Gesichert", fehler: "Abgleich gerade nicht möglich, alles bleibt im Browser." }[S.sync] || "";
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("profil") }, ic("links"), "Profil"), h("h1", null, "Einstellungen")),
    h("section", { class: "karte stapel" }, h("h2", null, "Sichern mit Google"),
      S.nutzer ? [h("p", null, "Angemeldet als ", h("strong", null, S.nutzer.displayName || S.nutzer.email || "du"), ". ", h("span", { class: "leise", "data-k": "sync" }, syncText)), knopf("Abmelden", abmelden, "abmelden", "klein zweit")]
        : [h("p", { class: "leise" }, "Ohne Anmeldung bleiben deine Trainings nur in diesem Browser. Mit Google sind sie auf allen Geräten und sicher gespeichert, in einem eigenen Konto nur für das Kraftbuch."),
          knopf("Mit Google anmelden", anmelden, "anmelden", "haupt"), S.fehler ? h("p", { class: "fehler klein" }, S.fehler) : null]),
    uebernahmeKarte(),
    h("section", { class: "karte stapel" }, h("h2", null, "Trainingsplan"), aktiverPlan() ? [h("p", null, h("strong", null, aktiverPlan().name), h("span", { class: "leise" }, ", " + aktiverPlan().tage.length + " Trainingstage im Wechsel")),
      h("div", { class: "zeile umbruch" }, knopf("Neuen Plan erstellen", () => zeige("plan"), "plan-neu", "klein zweit"), knopf("Plan beenden", () => { S.db.plan = { id: aktiverPlan().id, weg: true, t: jetzt() }; sichern(); render(); }, "plan-beenden", "klein text-knopf rot"))]
      : [h("p", { class: "leise klein" }, "Noch kein Plan. Das Kraftbuch stellt dir einen zusammen, passend zu Ziel, Zeit und Ausstattung."), h("div", null, knopf("Plan erstellen", () => zeige("plan"), "plan-mehr", "klein haupt"))]),
    h("section", { class: "karte stapel" }, h("h2", null, "Einstellungen"),
      h("div", { class: "segment", role: "group", "aria-label": "Sprache", translate: "no" }, [["de", "Deutsch"], ["en", "English"]].map(([w, t]) => h("button", { type: "button", "data-k": "sprache-" + w, "aria-pressed": (E.sprache || "de") === w ? "true" : "false", onclick: () => { document.documentElement.lang = w; setz("sprache", w); } }, t))),
      h("p", { class: "klein leise" }, "Farbe"),
      h("div", { class: "farb-wahl", role: "group", "aria-label": "Farbe" }, FARBEN.map(([w, t, f]) => h("button", { type: "button", "data-k": "farbe-" + w, title: t, "aria-label": t, "aria-pressed": (E.farbe || "blau") === w ? "true" : "false", style: "--f:" + f, onclick: () => setz("farbe", w) }))),
      h("p", { class: "klein leise" }, "Erscheinungsbild"),
      h("div", { class: "segment", role: "group", "aria-label": "Erscheinungsbild" }, [["auto", "Automatisch"], ["hell", "Hell"], ["dunkel", "Dunkel"]].map(([w, t]) => h("button", { type: "button", "data-k": "modus-" + w, "aria-pressed": (E.modus || "auto") === w ? "true" : "false", onclick: () => setz("modus", w) }, t))),
      h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Pause je Übung automatisch: große Grundübungen 2:30, andere Grundübungen 2:00, Isolationsübungen 1:15"),
        h("input", { type: "checkbox", "data-k": "pause-auto", checked: E.pauseAuto !== false, onchange: (e) => setz("pauseAuto", e.target.checked) })),
      h("p", { class: "klein leise" }, E.pauseAuto !== false ? "Pause für eigene Übungen" : "Pause nach jedem Satz (wenn die Vorlage nichts anderes sagt)"),
      h("div", { class: "segment", role: "group", "aria-label": "Pause" }, [60, 90, 120, 180].map((s) => h("button", { type: "button", "data-k": "pause-" + s, "aria-pressed": E.pause === s ? "true" : "false", onclick: () => setz("pause", s) }, uhr(s)))),
      h("button", { type: "button", class: "text-knopf", "data-k": "zu-pausen", onclick: () => zeige("studien", { thema: "pausen" }) }, ic("buch"), "Was Studien zu Satzpausen sagen"),
      h("p", { class: "klein leise" }, "Gewichtssprung für Maschinen und Kabel"),
      h("div", { class: "segment", role: "group", "aria-label": "Gewichtssprung" }, [1.25, 2.5, 5].map((s) => h("button", { type: "button", "data-k": "schritt-" + s, "aria-pressed": E.schritt === s ? "true" : "false", onclick: () => setz("schritt", s) }, kgText(s) + " kg"))),
      h("p", { class: "klein leise" }, "Gewicht der Langhantelstange (für Scheibenrechner und Aufwärmsätze)"),
      h("div", { class: "segment", role: "group", "aria-label": "Stange" }, [20, 15, 10].map((s) => h("button", { type: "button", "data-k": "stange-" + s, "aria-pressed": (E.stange || 20) === s ? "true" : "false", onclick: () => setz("stange", s) }, s + " kg"))),
      h("p", { class: "klein leise" }, "Gewicht der SZ-Stange"),
      h("div", { class: "segment", role: "group", "aria-label": "SZ-Stange" }, [7, 8, 10, 12].map((s) => h("button", { type: "button", "data-k": "sz-stange-" + s, "aria-pressed": (E.szStange || 10) === s ? "true" : "false", onclick: () => setz("szStange", s) }, s + " kg"))),
      h("p", { class: "klein leise" }, "Hantelscheiben in deinem Gym (für Scheibenrechner und machbare Gewichte)"),
      h("div", { class: "chips", role: "group", "aria-label": "Hantelscheiben" }, [25, 20, 15, 10, 5, 2.5, 1.25].map((p) => { const an = (E.scheiben || []).includes(p);
        return h("button", { type: "button", "data-k": "scheibe-" + p, "aria-pressed": an ? "true" : "false", onclick: () => setz("scheiben", an ? E.scheiben.filter((y) => y !== p) : [...(E.scheiben || []), p].sort((a, b) => b - a)) }, kgText(p) + " kg"); })),
      h("p", { class: "klein leise" }, "Kurzhanteln gibt es in Schritten von"),
      h("div", { class: "segment", role: "group", "aria-label": "Kurzhantel-Schritte" }, [1, 2, 2.5].map((s) => h("button", { type: "button", "data-k": "khschritt-" + s, "aria-pressed": (E.khSchritt || 2.5) === s ? "true" : "false", onclick: () => setz("khSchritt", s) }, kgText(s) + " kg"))),
      h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Bildschirm während des Trainings anlassen (am iPhone empfohlen, denn bei gesperrtem Bildschirm pausiert iOS die Web-App und der Pausenton kommt erst beim Entsperren)"), h("input", { type: "checkbox", "data-k": "wach-schalter", checked: E.wach !== false, onchange: (e) => setz("wach", e.target.checked) })),
      h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Nach jedem Satz fragen, wie viele Wiederholungen noch gegangen wären"), h("input", { type: "checkbox", "data-k": "reserve-schalter", checked: E.reserve !== false, onchange: (e) => setz("reserve", e.target.checked) })),
      h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Freunde sehen meinen Wochenstand (Trainings, Sätze, neue Rekorde)"), h("input", { type: "checkbox", "data-k": "freunde-schalter", checked: E.freundeSicht !== false, onchange: (e) => { setz("freundeSicht", e.target.checked); gymVeroeffentlichen(); } }))),
    h("section", { class: "karte stapel" }, h("h2", null, "Deine Zahlen"),
      h("div", { class: "werte" }, h("span", null, h("strong", { class: "zahl" }, alle.length), " Trainings"), h("span", null, h("strong", { class: "zahl" }, kgText(Math.round(vol / 1000 * 10) / 10)), " Tonnen bewegt"),
        h("span", null, h("strong", { class: "zahl" }, alle.reduce((a, tr) => a + tr.uebungen.reduce((b, x) => b + x.saetze.filter((s) => s.rekord).length, 0), 0)), " Rekorde")),
      h("p", { class: "klein leise" }, "Arbeitssätze pro Muskelgruppe in den letzten 7 Tagen"),
      h("div", { class: "werte", "data-k": "wochensaetze" }, wochenSaetze().map(([g, n]) => h("span", null, h("strong", { class: "zahl" }, n), " " + g))),
      h("button", { type: "button", class: "text-knopf", "data-k": "zu-volumen", onclick: () => zeige("studien", { thema: "volumen" }) }, ic("buch"), "Was Studien zum Trainingsvolumen sagen")),
    h("section", { class: "karte stapel" }, h("h2", null, "Sicherung als Datei"),
      h("p", { class: "klein leise" }, "Speichert alle Trainings, Vorlagen und eigenen Übungen in einer Datei. Laden führt sie mit dem Stand hier zusammen."),
      h("div", { class: "zeile" }, knopf("Sicherung speichern", sicherungSpeichern, "export", "klein zweit"),
        h("label", { class: "knopf klein zweit", "data-k": "import" }, "Sicherung laden", h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: (e) => sicherungLaden(e.target.files[0]) })))),
    h("section", { class: "karte stapel" }, h("h2", null, "Als Tabelle exportieren"), // ab 3.40
      h("p", { class: "klein leise" }, "Alle Sätze als CSV-Datei für Excel, Numbers oder Google Tabellen: Datum, Übung, Gewicht, Wiederholungen, Reserve und geschätztes Maximum."),
      h("div", { class: "zeile" }, knopf("Tabelle speichern", tabelleSpeichern, "export-csv", "klein zweit"))),
    importTeil(), // ab 3.74
    kalenderTeil(), // ab 3.55
    kartenWahlTeil(), // ab 3.67
    kiTextTeil(), // ab 3.73
    knopf(S.neueVersion ? "Version " + S.neueVersion + " laden" : "Nach Update suchen", () => (S.neueVersion ? updateLaden() : updatePruefen("knopf")), "update-knopf", (S.neueVersion ? "haupt" : "zweit") + " breit"),
    h("p", { class: "klein leise mitte" }, "Kraftbuch · Version " + VERSION + " · Exercise data by ", h("a", { href: "https://repdb.co", target: "_blank", rel: "noopener", "data-k": "repdb" }, "RepDB (repdb.co)"))];
}
async function sicherungSpeichern() {
  const bilder = await koerperBilderSammeln(); // ab 3.64: Fortschrittsfotos liegen nur im Browser, deshalb mit in die Datei
  const blob = new Blob([JSON.stringify(bilder ? { ...S.db, koerperbilder: bilder } : S.db, null, 1)], { type: "application/json" }), a = h("a", { href: URL.createObjectURL(blob), download: "Kraftbuch-Sicherung " + new Date().toISOString().slice(0, 10) + ".json" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  ls.set("kb-gesichert", jetzt()); // ab 3.63: für die Erinnerung ohne Anmeldung
}
function sicherungLaden(datei) {
  if (!datei) return;
  datei.text().then((t) => { const d = JSON.parse(t); if (!d || !d.trainings) throw new Error();
    S.db.trainings = mische(S.db.trainings, d.trainings); if (d.essen) { S.db.essen = mische(S.db.essen || {}, d.essen); S.offen.add("essen"); } S.db.vorlagen = mische(S.db.vorlagen, d.vorlagen || {}); S.db.uebungen = mische(S.db.uebungen, d.uebungen || {});
    S.db.koerper = mische(S.db.koerper || {}, d.koerper || {}); S.db.notizen = mische(S.db.notizen || {}, d.notizen || {}); koerperBilderLaden(d.koerperbilder); // ab 3.64: Körperwerte, Notizen, Fotos
    if (d.plan && typeof d.plan === "object" && (!S.db.plan || (d.plan.t || 0) > (S.db.plan.t || 0))) S.db.plan = d.plan; if (d.einst && (d.einst.t || 0) > (S.db.einst.t || 0)) S.db.einst = { ...S.db.einst, ...d.einst }; // ab 3.64.1: Plan und Einstellungen, wenn neuer
    for (const tr of Object.values(d.trainings)) if (tr && tr.start) S.offen.add("t-" + monatVon(tr.start));
    sichern(); S.hinweis = "Sicherung geladen."; render(); }).catch(() => { S.hinweis = "Diese Datei ist keine Kraftbuch-Sicherung."; render(); });
}

/* Studien: Metaanalysen zu Kraft und Muskelaufbau (gym/studien/studien.json, wöchentlich ergänzt) */
function studienLaden() {
  if (S.studien) return;
  S.studien = "laedt";
  fetch("studien.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { S.studien = d && Array.isArray(d.eintraege) ? d : "fehler"; }, () => { S.studien = "fehler"; })
    .then(() => { if (S.ansicht === "studien") render(); });
}
const istNeu = (e) => !e.kern && e.aufgenommen && jetzt() - Date.parse(e.aufgenommen) < 45 * 86400000;
function viewStudien() {
  studienLaden();
  const D = S.studien, P = S.para;
  const kopf = h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("profil") }, ic("links"), "Profil"), h("h1", null, "Studien"), h("p", { class: "leise" }, "Metaanalysen zu Kraft und Muskelaufbau, kurz erklärt."));
  if (D === "laedt") return [kopf, leer("Studien werden geladen …")];
  if (D === "fehler") return [kopf, leer("Die Studien lassen sich gerade nicht laden. Ohne Internet gibt es sie erst, nachdem du sie einmal online geöffnet hast."), knopf("Nochmal versuchen", () => { S.studien = null; render(); }, "studien-nochmal", "zweit breit")];
  const namen = Object.fromEntries(D.themen || []), alle = D.eintraege;
  if (!alle.length) return [kopf, leer("Die Zusammenfassungen entstehen gerade. Schau später wieder vorbei.")];
  const liste = h("div", { class: "stapel", "data-k": "studien-liste" });
  const fuellen = () => {
    const s = (P.suche || "").trim().toLowerCase(), t = P.thema || null;
    const treffer = alle.filter((e) => (!t || e.thema === t) && (!s || [e.kurz, e.ergebnis, e.praxis, e.titel, e.autoren, namen[e.thema]].join(" ").toLowerCase().includes(s)));
    if (!treffer.length) return liste.replaceChildren(leer("Keine Studie passt zu deiner Suche."));
    const neu = !t && !s ? treffer.filter(istNeu) : [];
    const gruppen = t || s ? [[null, treffer]] : (D.themen || []).map(([id]) => [id, treffer.filter((e) => e.thema === id && !neu.includes(e))]).filter(([, l]) => l.length);
    liste.replaceChildren(...[neu.length ? [h("h2", { class: "monat" }, "Neu dazugekommen"), neu.map((e) => studieKarte(e, namen))] : null,
      gruppen.map(([id, l]) => [id ? h("h2", { class: "monat" }, namen[id] || id) : null, l.map((e) => studieKarte(e, namen))])].flat(Infinity).filter(Boolean));
  };
  fuellen();
  const themen = (D.themen || []).filter(([id]) => alle.some((e) => e.thema === id));
  return [kopf,
    h("input", { class: "suche", type: "search", "data-k": "studien-suche", placeholder: "Studien durchsuchen, zum Beispiel Kreatin", value: P.suche || "", oninput: (e) => { P.suche = e.target.value; fuellen(); } }),
    h("div", { class: "chips", role: "group", "aria-label": "Thema" }, [["", "Alle"], ...themen].map(([id, name]) => h("button", { type: "button", "data-k": "thema-" + (id || "alle"), "aria-pressed": (P.thema || "") === id ? "true" : "false",
      onclick: (e) => { P.thema = id || null; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"); fuellen(); } }, name))),
    liste,
    h("p", { class: "klein leise mitte" }, alle.length + " Übersichtsarbeiten. Zusammengefasst von einer kostenlosen KI, jede Zahl von einer zweiten KI gegen den Abstract geprüft. Im Zweifel gilt die Originalarbeit.")];
}
// Frag die Studien (ab 3.17, Fabian: „eine KI bei Studien, die man Sachen für sein Workout fragen kann, zum Beispiel was ist optimaler“).
// Die eigene KI des Kraftbuchs (ab 3.18, gym/ki/kern.mjs) antwortet nur mit den Studien des Kraftbuchs und nennt sie ab 3.19 beim Namen („Schoenfeld u. a. 2019“). Die letzten Fragen gehen als Verlauf mit.
S.kiFragen = [];
async function studienFragen(frage) {
  frage = String(frage || "").trim(); if (!S.nutzer || frage.length < 3 || S.kiFrageLaeuft) return;
  S.kiFrageLaeuft = frage; S.kiFrageText = ""; S.kiFrageFehler = null; render();
  try {
    const token = await S.nutzer.getIdToken();
    const r = await fetch(KI_URL, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ was: "studienfrage", frage, verlauf: S.kiFragen.slice(-3).map((x) => ({ frage: x.frage, antwort: x.erg.antwort })), sprache: S.db.einst.sprache === "en" ? "en" : "de" }) });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) throw { meldung: (j && j.meldung) || "Die KI ist gerade nicht erreichbar." };
    S.kiFragen.push({ frage, erg: j });
  } catch (e) { S.kiFrageFehler = (e && e.meldung) || "Keine Verbindung zur KI. Bist du online?"; S.kiFrageText = frage; }
  S.kiFrageLaeuft = false; render();
}
// Ab 3.20 (Fabian: „cleaneres Popout von der KI auf dem iPhone“): wie ein Chat. Oben Titel und Schließen, in der Mitte Fragen und Antworten
// als Blasen, unten das Eingabefeld mit rundem Senden-Knopf (bleibt über der Tastatur). Studien aus der PubMed-Suche sind markiert.
function studienFrageTeil() {
  const feld = h("textarea", { class: "ki-eingabe", rows: 1, "data-k": "studien-frage", enterkeyhint: "send", placeholder: S.kiFragen.length ? "Noch eine Frage …" : "Frag etwas zum Training",
    oninput: (e) => { S.kiFrageText = e.target.value; e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; },
    onkeydown: (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); studienFragen(feld.value); } } });
  feld.value = S.kiFrageText || "";
  const beleg = (s) => h("div", { class: "ki-beleg" }, h("span", { class: "dehn", translate: "no" }, s.name ? h("span", { class: "fett" }, s.name) : null, s.web ? h("span", { class: "ki-netz" }, "PubMed-Suche") : null, h("br"), h("span", { class: "leise" }, s.titel)),
    s.web && s.pmid ? h("a", { class: "text-knopf klein", href: "https://pubmed.ncbi.nlm.nih.gov/" + s.pmid + "/", target: "_blank", rel: "noopener" }, "Öffnen")
      : s.pmid ? h("button", { type: "button", class: "text-knopf klein", onclick: () => { zeige("studien"); setTimeout(() => { const el = document.querySelector('[data-k="studie-' + s.pmid + '"]'); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60); } }, "Ansehen")
      : s.doi ? h("a", { class: "text-knopf klein", href: "https://doi.org/" + s.doi, target: "_blank", rel: "noopener" }, "Öffnen") : null);
  const verlauf = h("div", { class: "ki-verlauf", "data-k": "ki-verlauf" },
    !S.kiFragen.length ? h("div", { class: "ki-leer" }, h("div", { class: "ki-leer-symbol" }, ic("funken")), h("p", { class: "fett" }, "Frag die Studien"),
      h("p", { class: "klein leise" }, "Die KI antwortet mit den Studien im Kraftbuch und nennt sie beim Namen. Gibt es dazu keine, sucht sie in PubMed."),
      h("div", { class: "ki-vorschlaege" }, ["8 oder 15 Wiederholungen?", "Wie lange Pause zwischen Sätzen?", "Bringt Kreatin etwas?"].map((t) => h("button", { type: "button", class: "ki-chip", onclick: () => { S.kiFrageText = t; studienFragen(t); } }, t)))) : null,
    S.kiFragen.map((x, i) => [h("div", { class: "ki-blase ich", translate: "no" }, x.frage),
      h("div", { class: "ki-blase ki", "data-k": "studien-antwort-" + i }, h("p", { translate: "no" }, x.erg.antwort),
        (x.erg.studien || []).length ? h("div", { class: "ki-belege" }, x.erg.studien.map(beleg)) : null)]),
    S.kiFrageLaeuft ? h("div", { class: "ki-blase ich", translate: "no" }, S.kiFrageLaeuft) : null,
    S.kiFrageLaeuft ? h("div", { class: "ki-blase ki laedt-punkte", "aria-label": "Die KI liest die Studien" }, h("i"), h("i"), h("i")) : null,
    S.kiFrageFehler ? h("p", { class: "fehler klein", role: "status", "data-k": "studien-ki-fehler" }, S.kiFrageFehler) : null,
    S.kiFragen.length ? h("p", { class: "mini leise mitte" }, "Ersetzt keine Trainerin und keinen Trainer. Bei Schmerzen ärztlich abklären lassen.") : null);
  setTimeout(() => { verlauf.scrollTop = verlauf.scrollHeight; });
  return h("section", { class: "ki-chat", "data-k": "studien-ki" },
    h("div", { class: "ki-kopf" }, h("span", { class: "griff-strich", "aria-hidden": "true" }), h("h2", { class: "dehn" }, ic("funken"), " KI"),
      S.kiFragen.length ? h("button", { type: "button", class: "text-knopf klein", "data-k": "ki-neu", onclick: () => { S.kiFragen = []; S.kiFrageFehler = null; render(); } }, "Neu") : null,
      h("button", { type: "button", class: "rund-x", "data-k": "dialog-zu", "aria-label": "Schließen", onclick: () => { S.dialog = null; render(); } }, ic("x"))),
    verlauf,
    !S.nutzer ? h("p", { class: "klein ki-anmelden", "data-k": "studien-ki-anmelden" }, "Dafür musst du angemeldet sein (im Profil anmelden).")
      : h("form", { class: "ki-fuss", onsubmit: (e) => { e.preventDefault(); studienFragen(feld.value); } }, feld,
        h("button", { type: "submit", class: "ki-senden" + (S.kiFrageLaeuft ? " laedt" : ""), "data-k": "studien-fragen", "aria-label": "Senden", disabled: !!S.kiFrageLaeuft }, ic("senden"))));
}
// Übungsbild mit weichem Übergang zwischen Start und Ende, ab 3.20 mit Regler zum selbst Durchgehen
const VIDEOS = []; // wird beim Bauen mit den Dateien aus gym/media gefüllt (bauen.py)
function clipTeil(u) {
  if (VIDEOS.includes(u.id)) { // echtes Video (Gemini, Schleife), ab 3.27 für jede Übung mit Datei gym/media/<Kennung>.mp4
    const v = h("video", { src: "media/" + u.id + ".mp4", muted: true, loop: true, playsinline: true, preload: "auto", "aria-label": u.name + ", Bewegung als Video" });
    v.muted = true; v.setAttribute("playsinline", ""); if (!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { v.autoplay = true; v.addEventListener("canplay", () => v.play().catch(() => {}), { once: true }); }
    return h("figure", { class: "clip video", "data-k": "clip", onclick: () => { v.paused ? v.play().catch(() => {}) : v.pause(); } }, v, h("figcaption", { class: "klein" }, "Tippen zum Anhalten"));
  }
  const zwei = BILDER[u.id] !== 1, fig = h("figure", { class: "clip", "data-k": "clip" }, h("img", { src: bildVon(u.id)[0], alt: u.name + ", Startposition" }), zwei ? h("img", { src: bildVon(u.id)[1], alt: u.name + ", Endposition" }) : null,
    h("figcaption", { class: "klein" }, zwei ? "Start und Ende der Bewegung" : "So sieht die Übung aus"));
  return fig;
}
function studieKarte(e, namen) {
  // Englisch (ab 3.17, Fabian: „wenn die App auf Englisch gestellt ist, ist der Bereich für dein Training bei den Studien trotzdem auf Deutsch“): e.en kommt aus der Studien-Automatik
  if (S.db.einst.sprache === "en" && e.en && e.en.kurz) e = { ...e, ...e.en };
  const mehr = h("div", { class: "stapel", hidden: true, "data-k": "studie-text-" + e.pmid },
    h("p", { translate: e.en ? "no" : null }, e.ergebnis),
    h("p", { class: "praxis" }, h("strong", null, "Für dein Training: "), h("span", { translate: e.en ? "no" : null }, e.praxis)),
    e.grenzen ? h("p", { class: "klein leise" }, h("strong", null, "Grenzen: "), h("span", { translate: e.en ? "no" : null }, e.grenzen)) : null,
    h("p", { class: "klein leise" }, "Originaltitel: " + e.titel),
    h("div", { class: "zeile umbruch" }, h("a", { class: "knopf klein zweit", href: "https://pubmed.ncbi.nlm.nih.gov/" + e.pmid + "/", target: "_blank", rel: "noopener" }, "In PubMed ansehen"),
      e.doi ? h("a", { class: "knopf klein zweit", href: "https://doi.org/" + e.doi, target: "_blank", rel: "noopener" }, "Beim Verlag lesen") : null));
  const auf = h("button", { type: "button", class: "text-knopf links", "data-k": "studie-mehr-" + e.pmid, "aria-expanded": "false", onclick: () => { const zu = mehr.hidden; mehr.hidden = !zu; auf.setAttribute("aria-expanded", zu ? "true" : "false"); auf.textContent = zu ? "Weniger anzeigen" : "Ergebnis und Tipp lesen"; } }, "Ergebnis und Tipp lesen");
  return h("article", { class: "karte studie", "data-k": "studie-" + e.pmid },
    h("div", { class: "zeile" }, h("span", { class: "klein leise dehn" }, [e.art, e.jahr, e.studien ? e.studien + " Studien" : null, e.teilnehmer ? e.teilnehmer.toLocaleString("de-DE") + " Teilnehmende" : null].filter(Boolean).join(" · ")), istNeu(e) ? h("span", { class: "marke-neu" }, "Neu") : null),
    h("h3", { translate: e.en ? "no" : null }, e.kurz),
    h("p", { class: "klein leise" }, e.autoren + " · " + e.journal),
    mehr, auf);
}
function wochenSaetze() {
  const ab = jetzt() - 7 * 86400000, n = {};
  for (const tr of trainingsNeu()) if (tr.start >= ab) for (const x of tr.uebungen) { const g = uebung(x.u).gruppe || "Eigene"; n[g] = (n[g] || 0) + x.saetze.filter(zaehlt).length; }
  const l = GRUPPEN.filter((g) => n[g]).map((g) => [g, n[g]]);
  return l.length ? l : [["Noch keine", 0]];
}

// Änderungen für den Plan in der Zusammenfassung (ab 3.16)
function planAendKarte(D) {
  const A = S.planAend;
  if (A.fertig != null) return h("p", { class: "klein g-gruen fett", "data-k": "pa-fertig" }, ic("haken"), " " + A.fertig + (A.fertig === 1 ? " Änderung" : " Änderungen") + " in " + (A.plan ? "den Plan" : "die Vorlage") + " übernommen.");
  return h("section", { class: "karte stapel eng pa-karte", "data-k": "pa-karte" },
    h("h3", null, "Änderungen für " + (A.plan ? "den Plan" : "die Vorlage")),
    h("p", { class: "klein leise" }, "Du hast anders trainiert als in „" + A.name + "“ geplant: " + A.liste.slice(0, 3).map((a) => a.text + (a.zeigen ? " " + a.zeigen : "")).join(", ") + (A.liste.length > 3 ? " und " + (A.liste.length - 3) + " mehr" : "") + "."),
    knopf("Ansehen und übernehmen", () => { S.dialog = { art: "planaend", zurueck: D }; render(); }, "pa-ansehen", "zweit breit"));
}

/* Dialoge */
function dialog() {
  const D = S.dialog, zu = () => { S.dialog = D.zurueck || null; render(); };
  let inhalt;
  if (D.art === "wahl") {
    const liste = h("div", { class: "wahl-liste", "data-k": "wahl-liste" });
    const zeileVon = (u, vor) => { const an = D.gew.includes(u.id);
      return h("button", { type: "button", class: "zeile ue-zeile" + (an ? " an" : ""), "data-k": "wahl-" + (vor || "") + u.id, "aria-pressed": an ? "true" : "false", onclick: () => { if (D.einzeln) { if (D.plan) planTauschen(D.tag, D.xi, bevorzugteVariante(u.id)); else tauschen(D.xi, bevorzugteVariante(u.id)); S.dialog = null; return render(); } D.gew = an ? D.gew.filter((x) => x !== u.id) : [...D.gew, u.id]; fuellen(); los.textContent = D.gew.length ? "Hinzufügen (" + D.gew.length + ")" : "Hinzufügen"; } }, daumen(u.id),
        h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, listenName(u)), h("span", { class: "klein leise" }, listenUnter(u))), h("span", { class: "auswahl" }, an ? ic("haken") : null)); };
    const fuellen = () => liste.replaceChildren(...zuletztTeil(D, zeileVon) /* ab 3.77 */, ...mitMehr(uebungenTreffer(D.suche || "", D.gruppe), (u) => zeileVon(u)), ...uebersetzt([seltenKnopf(D.suche || "", D.gruppe, () => fuellen())].filter(Boolean)));
    const los = knopf("Hinzufügen", () => { const ids = D.gew.map(bevorzugteVariante); if (!ids.length) return zu(); if (D.fuer === "training") uebungenDazu(ids); else if (D.fuer === "plan") planDazu(D.tag, ids); else { const v = S.db.vorlagen[D.fuer]; for (const u of ids) v.uebungen.push({ u, saetze: 3, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null }); v.t = jetzt(); sichern(); } S.dialog = null; render(); }, "wahl-los", "haupt breit");
    fuellen();
    inhalt = [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, D.einzeln ? "Übung tauschen" : "Übungen wählen"), h("button", { type: "button", class: "text-knopf", "data-k": "dialog-zu", onclick: zu }, "Abbrechen")),
      h("input", { class: "suche", type: "search", "data-k": "wahl-suche", placeholder: "Übung suchen", oninput: (e) => { D.suche = e.target.value; fuellen(); } }),
      h("div", { class: "chips" }, ["Alle", ...sichtbareGruppen()].map((g) => h("button", { type: "button", "aria-pressed": (D.gruppe || "Alle") === g ? "true" : "false", onclick: (e) => { D.gruppe = g === "Alle" ? null : g; for (const b of e.target.parentNode.children) b.setAttribute("aria-pressed", b === e.target ? "true" : "false"); fuellen(); } }, g))),
      liste, D.einzeln ? null : los];
  } else if (D.art === "beenden") {
    const offen = S.aktiv.uebungen.reduce((a, x) => a + x.saetze.filter((s) => !s.ok).length, 0);
    inhalt = [h("h2", null, "Training beenden?"), h("p", { class: "leise" }, offen ? offen + (offen === 1 ? " Satz ist" : " Sätze sind") + " nicht abgehakt und werden nicht gespeichert." : "Alle Sätze sind abgehakt."),
      knopf("Training beenden", trainingBeenden, "beenden-ja", "gruen breit"), knopf("Weiter trainieren", zu, "beenden-nein", "zweit breit")];
  } else if (D.art === "verwerfen") {
    inhalt = [h("h2", null, "Training verwerfen?"), h("p", { class: "leise" }, "Alle Sätze dieses Trainings gehen verloren."), knopf("Verwerfen", trainingVerwerfen, "verwerfen-ja", "rot breit"), knopf("Abbrechen", zu, "verwerfen-nein", "zweit breit")];
  } else if (D.art === "loeschen") {
    inhalt = [h("h2", null, "Training löschen?"), h("p", { class: "leise" }, "Es verschwindet aus Verlauf, Kurven und Rekorden."), knopf("Löschen", () => trainingLoeschen(D.id), "loeschen-ja", "rot breit"), knopf("Abbrechen", zu, "loeschen-nein", "zweit breit")];
  } else if (D.art === "satzart") {
    const s = S.aktiv.uebungen[D.xi].saetze[D.si], jetztArt = s.art || "n";
    inhalt = [h("h2", null, "Art von Satz " + (D.si + 1)),
      h("div", { class: "stapel eng" }, [["n", "Zählt für Fortschritt, Rekorde und die Sätze pro Muskel."], ["w", "Leichter Satz vorab. Zählt nicht für Fortschritt und Rekorde."],
        ["d", "Direkt nach dem Satz davor mit weniger Gewicht weitermachen, ohne Pause. Zählt als Arbeitssatz."]].map(([a, t]) =>
        h("button", { type: "button", class: "wahl-art" + (jetztArt === a ? " an" : ""), "data-k": "satzart-" + a, "aria-pressed": jetztArt === a ? "true" : "false", onclick: () => satzArtSetzen(D.xi, D.si, a) },
          h("span", { class: "fett art-" + a }, ART_NAME[a]), h("span", { class: "klein leise" }, t)))),
      h("p", { class: "klein leise" }, "Bis zum Versagen gibst du nach dem Satz als 0 Wiederholungen in Reserve an. Löschen geht auch durch Wischen nach links."),
      knopf("Satz löschen", () => { S.dialog = null; satzWeg(D.xi, D.si); }, "satzart-loeschen", "text-knopf rot breit"),
      knopf("Abbrechen", zu, "satzart-zu", "zweit breit")];
  } else if (D.art === "fertig") {
    const tr = S.db.trainings[D.id], rek = tr.uebungen.flatMap((x) => x.saetze.filter((s) => s.rekord).map(() => uebung(x.u).name));
    inhalt = [h("div", { class: "fertig-kopf" }, ic("pokal"), h("h2", null, rek.length ? "Stark, neue Rekorde!" : "Stark gemacht!")),
      h("div", { class: "werte gross-werte" }, h("span", null, h("strong", { class: "zahl" }, dauerText(tr.ende - tr.start)), "Dauer"), h("span", null, h("strong", { class: "zahl" }, kgText(volumen(tr))), "kg bewegt"),
        h("span", null, h("strong", { class: "zahl" }, tr.uebungen.reduce((a, x) => a + x.saetze.length, 0)), "Sätze")),
      h("div", { class: "stapel eng mitte", "data-k": "bewerten" }, h("p", { class: "klein leise" }, "Wie war dein Training?"), sterneWahl(tr)),
      h("div", { class: "mitte" }, mitKnopf(tr, tr.id)),
      rek.length ? h("p", { class: "gold" }, ic("pokal"), " Rekorde: " + [...new Set(rek)].join(", ")) : null,
      neueErfolgeTeil(D), // ab 3.70
      h("div", { class: "stapel eng", "data-k": "rueckmeldung" }, h("p", { class: "klein leise" }, "Im Vergleich zum letzten Mal (bester Satz, geschätztes Maximum)"),
        trainingRueckmeldung(tr).map((r, i) => h("div", { class: "rueck-zeile stapel eng", "data-k": "rueck-" + i },
          h("div", { class: "zeile" }, h("span", { class: "fett dehn" }, r.name), r.diff == null ? h("span", { class: "klein leise" }, "Erstes Mal")
            : h("span", { class: "klein fett " + (r.diff > 0 ? "plus" : r.diff < 0 ? "minus" : "leise") }, (r.diff > 0 ? "+" : r.diff < 0 ? "−" : "±") + kgText(Math.abs(r.diff)) + (r.wdh ? " Wiederholungen" : " kg"))),
          r.naechstes ? h("span", { class: "klein" }, r.naechstes) : null,
          r.stillstand ? h("span", { class: "klein tipp", "data-k": "stillstand-" + i }, "Seit 3 Trainings kein Fortschritt. Tipp: eine leichtere Woche mit etwa 10 % weniger Gewicht, danach wieder steigern, oder ein paar Wochen einen anderen Wiederholungsbereich.") : null)),
        trainingRueckmeldung(tr).some((r) => r.stillstand) && !leichteWoche() ? knopf("Leichte Woche starten", leichtStarten, "fertig-leicht", "zweit klein") : null), /* ab 3.54 */
      S.planAend && S.planAend.tr === tr.id ? planAendKarte(D) : null,
      knopf([ic("bild"), "Im Feed posten"], () => { S.dialog = { art: "posten", id: tr.id }; render(); }, "fertig-posten", "zweit breit"),
      knopf([ic("teilen"), "Als Bild teilen"], () => trainingTeilen(tr), "fertig-teilen", "zweit breit"), // ab 3.36
      tr.vorlage ? null : knopf("Als Vorlage speichern", () => { alsVorlage(tr); S.dialog = null; render(); }, "fertig-vorlage", "zweit breit"),
      knopf("Fertig", zu, "fertig-zu", "haupt breit")];
  } else if (D.art === "planaend") {
    const A = S.planAend; if (!A) { S.dialog = D.zurueck || null; return dialog(); }
    const n = A.liste.filter((a) => a.an).length;
    inhalt = [h("h2", null, A.plan ? "In den Plan übernehmen?" : "In die Vorlage übernehmen?"),
      h("p", { class: "klein leise" }, (A.plan ? "Plantag „" : "Vorlage „") + A.name + "“. Tipp an, was nicht übernommen werden soll."),
      h("div", { class: "stapel eng", "data-k": "pa-liste" }, A.liste.map((a, i) => h("button", { type: "button", class: "wahl-art pa-zeile" + (a.an ? " an" : ""), "data-k": "pa-" + i, "aria-pressed": a.an ? "true" : "false", onclick: () => { a.an = !a.an; render(); } },
        h("span", { class: "zeile pa-kopf" }, h("span", { class: "auswahl" }, a.an ? ic("haken") : null), h("span", { class: "fett dehn" }, a.text)),
        a.zeigen ? h("span", { class: "klein" }, h("span", { class: "leise durch" }, a.alt), " → ", h("span", { class: "fett" }, a.zeigen)) : a.detail ? h("span", { class: "klein leise" }, a.detail) : null))),
      A.liste.some((a) => a.typ === "kg" && a.an) ? h("p", { class: "klein leise" }, "Das Gewicht gilt beim nächsten Training dieser Übung, danach steigert das Kraftbuch wie gewohnt weiter.") : null,
      knopf(n ? "Übernehmen (" + n + ")" : "Nichts ausgewählt", () => { aenderungenUebernehmen(); S.dialog = D.zurueck || null; render(); }, "pa-ja", "haupt breit" + (n ? "" : " aus")),
      knopf("Nicht übernehmen", () => { S.planAend = null; S.dialog = D.zurueck || null; render(); }, "pa-nein", "zweit breit")];
    if (!n) inhalt[inhalt.length - 2].disabled = true;
  } else if (D.art === "essen") {
    inhalt = essenDialog(D, zu);
  } else if (D.art === "posten") {
    inhalt = postenDialog(D, zu); if (!inhalt) { S.dialog = null; return null; }
  } else if (D.art === "uemenue") {
    const x = S.aktiv.uebungen[D.xi], u = uebung(x.u), w = arbeitsGewicht(x), sch = (u.geraet === "lh" || u.geraet === "sz") && w > 0 ? scheibenFuer(w, u.geraet) : null;
    inhalt = [h("h2", null, u.name),
      h("p", { class: "klein leise" }, "Wiederholungsbereich"),
      h("div", { class: "segment umbruch-segment", role: "group", "aria-label": "Wiederholungsbereich" }, [[3, 5], [5, 8], [6, 10], [8, 12], [10, 15], [15, 20]].map(([a, b]) => h("button", { type: "button", "data-k": "bereich-" + a + "-" + b, "aria-pressed": x.ziel === a && (x.bis || a) === b ? "true" : "false", onclick: () => { x.ziel = a; x.bis = b; sichern(); render(); } }, a + "–" + b))),
      sch ? h("div", { class: "stapel eng", "data-k": "scheiben" }, h("p", { class: "klein leise" }, "Scheiben pro Seite für " + kgText(w) + " kg (" + (u.geraet === "sz" ? "SZ-Stange " : "Stange ") + kgText(sch.stange) + " kg): " + (sch.seite.length ? sch.seite.map(kgText).join(", ") : "keine") + (sch.rest ? ". " + kgText(sch.rest) + " kg lassen sich nicht genau stecken." : "")), scheibenBild(sch)) : null,
      knopf("Aufwärmsatz hinzufügen", () => { aufwaermen(D.xi); S.dialog = null; render(); }, "ue-aufwaermen", "zweit breit"),
      knopf("Übung tauschen", () => { S.dialog = { art: "wahl", fuer: "tausch", xi: D.xi, gew: [], gruppe: u.gruppe, einzeln: true }; render(); }, "ue-tauschen", "zweit breit"),
      x.ss ? knopf("Supersatz lösen", () => { S.dialog = null; supersatz(D.xi, false); }, "ue-supersatz-weg", "zweit breit")
        : S.aktiv.uebungen.length > 1 ? h("div", { class: "stapel eng", "data-k": "ss-wahl" }, h("p", { class: "klein leise" }, "Supersatz mit … (die gewählte Übung rückt direkt dahinter)"),
          ...S.aktiv.uebungen.map((y, j) => [y, j]).filter(([, j]) => j !== D.xi).sort((p, q) => (p[1] === D.xi + 1 ? -1 : q[1] === D.xi + 1 ? 1 : p[1] - q[1]))
            .map(([y, j]) => knopf(uebung(y.u).name, () => { S.dialog = null; supersatzMit(D.xi, j); }, j === D.xi + 1 ? "ue-supersatz" : "ue-supersatz-" + j, "zweit breit links"))) : null,
      h("p", { class: "klein leise" }, "Pause nach jedem Satz"),
      h("div", { class: "segment", role: "group", "aria-label": "Pause" }, [60, 90, 120, 180, 240].map((s) => h("button", { type: "button", "aria-pressed": pauseVon(x) === s ? "true" : "false", onclick: () => { x.pause = s; sichern(); render(); } }, uhr(s)))),
      knopf("Nach oben", () => { uebungSchieben(D.xi, -1); S.dialog = null; render(); }, "ue-hoch", "zweit breit"), knopf("Nach unten", () => { uebungSchieben(D.xi, 1); S.dialog = null; render(); }, "ue-runter", "zweit breit"),
      knopf("Übung entfernen", () => { uebungWeg(D.xi); S.dialog = null; render(); }, "ue-weg", "rot breit"), knopf("Schließen", zu, "ue-zu", "text-knopf breit")];
  } else if (D.art === "mit") {
    const tr = D.id === "aktiv" ? S.aktiv : S.db.trainings[D.id]; if (!tr) { S.dialog = null; return null; }
    const mit = mitListe(tr), freunde = ((S.freunde || {}).liste || []), andere = mit.filter((m) => !m.uid);
    const vorschlaege = mitVorschlaege().filter((n) => !andere.some((m) => m.n.toLowerCase() === n.toLowerCase())).slice(0, 8);
    const feld = h("input", { class: "suche dehn", "data-k": "mit-name", placeholder: "Name", maxlength: "30", enterkeyhint: "done", onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); mitDazu(tr, feld.value); } } });
    const freundZeile = (f) => { const an = mit.some((m) => m.uid === f.uid);
      return h("button", { type: "button", class: "zeile ue-zeile" + (an ? " an" : ""), "data-k": "mit-freund-" + f.uid, "aria-pressed": an ? "true" : "false", onclick: () => mitFreund(tr, f) },
        h("span", { class: "avatar", "aria-hidden": "true" }, String(f.name || "?").slice(0, 1).toUpperCase()), h("span", { class: "dehn fett" }, f.name || "Freund"), h("span", { class: "auswahl" }, an ? ic("haken") : null)); };
    // Freunde, die nicht mehr verbunden sind, bleiben im Training stehen und lassen sich abwählen
    const alteFreunde = mit.filter((m) => m.uid && !freunde.some((f) => f.uid === m.uid)).map((m) => ({ uid: m.uid, name: m.n }));
    inhalt = [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Mit wem hast du trainiert?"), h("button", { type: "button", class: "text-knopf", "data-k": "mit-x", onclick: zu }, "Fertig")),
      h("p", { class: "klein leise" }, "Deine Freunde"),
      !S.nutzer ? h("p", { class: "klein leise", "data-k": "mit-anmelden" }, "Melde dich im Profil mit Google an, dann wählst du hier deine Freunde aus.")
        : freunde.length || alteFreunde.length ? h("div", { class: "stapel eng", "data-k": "mit-freunde" }, [...freunde, ...alteFreunde].map(freundZeile))
        : h("div", { class: "stapel eng", "data-k": "mit-freunde-leer" }, h("p", { class: "klein leise" }, S.freundeLaedt ? "Freunde werden geladen …" : "Noch keine Freunde verbunden."), S.freundeLaedt ? null : knopf([ic("plus"), "Freund einladen"], einladen, "mit-einladen", "zweit breit")),
      h("p", { class: "klein leise" }, "Jemand ohne Kraftbuch"),
      andere.length ? h("div", { class: "chips", "data-k": "mit-liste" }, andere.map((m) => h("button", { type: "button", "aria-pressed": "true", "aria-label": m.n + " entfernen", "data-k": "mit-weg-" + m.n, onclick: () => mitWeg(tr, m) }, m.n, " ", ic("x")))) : null,
      h("div", { class: "zeile" }, feld, knopf("Dazu", () => mitDazu(tr, feld.value), "mit-dazu", "zweit")),
      vorschlaege.length ? h("div", { class: "chips", "data-k": "mit-vorschlaege" }, vorschlaege.map((n) => h("button", { type: "button", "aria-pressed": "false", "data-k": "mit-vor-" + n, onclick: () => mitDazu(tr, n) }, ic("plus"), " ", n))) : null,
      knopf("Fertig", zu, "mit-zu", "haupt breit")];
  } else if (D.art === "aktion") { inhalt = aktionDialog(D, zu);
  } else if (D.art === "komm") { inhalt = kommDialog(D, zu);
  } else if (D.art === "profil") { inhalt = profilDialog(D, zu);
  } else if (D.art === "post") { inhalt = postDialog(D, zu); if (!inhalt) { S.dialog = null; return null; }
  } else if (D.art === "ki") {
    inhalt = [studienFrageTeil()];
  } else if (D.art === "neu-uebung") {
    inhalt = [h("h2", null, "Eigene Übung"), h("input", { class: "suche", "data-k": "neu-name", placeholder: "Name, zum Beispiel Schrägbank-Butterfly", oninput: (e) => { D.name = e.target.value; } }),
      h("p", { class: "klein leise" }, "Muskelgruppe"), h("div", { class: "chips" }, GRUPPEN.map((g) => h("button", { type: "button", "aria-pressed": D.gruppe === g ? "true" : "false", onclick: () => { D.gruppe = g; render(); } }, g))),
      h("p", { class: "klein leise" }, "Gerät"), h("div", { class: "chips" }, Object.entries(GERAETE).map(([k, g]) => h("button", { type: "button", "aria-pressed": D.geraet === k ? "true" : "false", onclick: () => { D.geraet = k; render(); } }, g))),
      knopf("Anlegen", () => { const name = (D.name || "").trim(); if (!name) { S.hinweis = "Gib der Übung einen Namen."; return render(); } const id = "eigen-" + neueId(); S.db.uebungen[id] = { id, name, gruppe: D.gruppe, geraet: D.geraet, eigen: true, t: jetzt() }; sichern(); S.dialog = null; render(); }, "neu-los", "haupt breit"),
      knopf("Abbrechen", zu, "neu-zu", "zweit breit")];
  }
  const el = h("div", { class: "dialog-hg" + (D.art === "ki" ? " ki-hg" : ""), onpointerdown: (e) => { el.unten = e.target === el; }, onclick: (e) => { if (e.target === el && el.unten && D.art !== "fertig") zu(); } }, h("div", { class: "dialog" + (D.art === "wahl" ? " hoch" : D.art === "ki" ? " ki-blatt" : D.art === "aktion" ? " aktion-blatt" : D.art === "komm" ? " komm-blatt" : ""), role: "dialog", "aria-modal": "true", "data-k": "dialog-" + D.art }, inhalt));
  if (D.art === "neu-uebung" && D.name) setTimeout(() => { const i = el.querySelector("[data-k=neu-name]"); if (i) i.value = D.name; });
  return el;
}

function scheibenBild(sch) {
  const platte = (p) => h("span", { class: "scheibe s" + String(p).replace(".", "-") }, h("b", null, kgText(p)));
  return h("div", { class: "stange-bild", role: "img", "aria-label": "Pro Seite " + (sch.seite.map(kgText).join(", ") || "keine Scheiben") },
    h("span", { class: "hantel-griff" }), [...sch.seite].reverse().map(platte), h("span", { class: "hantel-stange" }), sch.seite.map(platte), h("span", { class: "hantel-griff" }));
}

/* Symbole (eigene Pfade, 24er Raster, Strich in currentColor) */
const ICONS = {
  funken: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z",
  hantel: "M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10", uhr: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", liste: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  punkte: "M5 12h.01M12 12h.01M19 12h.01", griff: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01", plus: "M12 5v14M5 12h14", haken: "M5 12.5l4.5 4.5L19 7.5", pokal: "M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6",
  pfeil: "M5 19L19 5M10 5h9v9", leute: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6 6 0 0 1 3 5.5", kurve: "M4 19h16M5 15l4-5 4 3 6-7", buch: "M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7h6", links: "M15 5l-7 7 7 7", rechts: "M9 5l7 7-7 7", hoch: "M6 15l6-6 6 6", senden: "M12 19V5M5.5 11.5L12 5l6.5 6.5", x: "M6 6l12 12M18 6L6 18",
  teilen: "M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7",
  notiz: "M5 4h14v10l-6 6H5V4zM13 20v-6h6M8.5 8.5h7M8.5 11.5h4",
  mikro: "M12 3.5a2.5 2.5 0 0 1 2.5 2.5v5.5a2.5 2.5 0 0 1-5 0V6A2.5 2.5 0 0 1 12 3.5zM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20M9 20h6", // ab 3.58 Spracheingabe
  stern: "M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.5z",
};
function ic(name) {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true");
  p.setAttribute("d", ICONS[name] || ""); s.append(p); return s;
}
