/* ---------- Bedienung wie in einer App (ab 7.0) ----------
   Fabians Wunsch: weniger auf einmal sehen und mehr App-Gefühl als Website.
   menue()      Kontextmenü am Knopf oder am Finger (Drei-Punkte-Knopf, langes Drücken, rechte Maustaste)
   mehrKnopf()  der Drei-Punkte-Knopf dazu
   halten()     dasselbe Menü durch langes Drücken auf eine ganze Zeile
   blattAuf()   Blatt von unten (am Rechner ein Fenster in der Mitte), Inhalt wird bei jedem render() aufgefrischt
   toast(text, { t, los })  kurze Meldung mit „Rückgängig“
   Einträge: { t, ic, los, k, rot, an, sub, aus } · „-“ trennt Gruppen. Funktionen als Einträge werden beim Öffnen ausgerechnet. */
const LANG_MS = 430;
let MENUE = null, BLATT = null;
const eintraegeVon = (e) => { let l = (typeof e === "function" ? e() : e).flat(Infinity).filter(Boolean); while (l[0] === "-") l = l.slice(1); while (l[l.length - 1] === "-") l = l.slice(0, -1); return l.filter((x, i) => x !== "-" || l[i - 1] !== "-"); };
const schicht = (an) => { for (const el of [$app, $kopf, $tabs]) if (el) el.inert = an; };

function menueZu(fokus) {
  if (!MENUE) return;
  const { el, anker, quelle } = MENUE; MENUE = null;
  if (quelle) quelle.classList.remove("gehalten");
  if (anker && anker.isConnected && anker.setAttribute) anker.setAttribute("aria-expanded", "false");
  schicht(!!BLATT); if (BLATT) BLATT.el.inert = false;
  if (BEWEGT && !BEWEGUNG_AUS.matches) { el.classList.add("zu"); setTimeout(() => el.remove(), 160); } else el.remove();
  if (fokus && anker && anker.isConnected && anker.focus) anker.focus({ preventScroll: true });
}
function menue(ort, titel, eintraege, quelle) { // ort: Element oder { x, y }
  menueZu();
  const liste = eintraegeVon(eintraege); if (!liste.length) return;
  const punkt = (e) => e === "-" ? h("div", { class: "menue-linie", role: "separator" })
    : h("button", { type: "button", class: "menue-punkt" + (e.rot ? " rot" : ""), role: e.an === undefined ? "menuitem" : "menuitemcheckbox", "aria-checked": e.an === undefined ? null : e.an ? "true" : "false", "data-k": e.k, disabled: !!e.aus,
      onclick: () => { menueZu(); e.los(); } },
      h("span", { class: "dehn" }, e.t, e.sub ? h("small", null, e.sub) : null), e.an === undefined ? (e.ic ? ic(e.ic) : null) : h("span", { class: "menue-haken" }, e.an ? ic("check") : null));
  const karte = h("div", { class: "menue", role: "menu", "aria-label": titel || "Optionen", "data-k": "menue" }, titel ? h("div", { class: "menue-titel" }, titel) : null, liste.map(punkt));
  const grund = h("div", { class: "menue-grund", onpointerdown: (ev) => { if (ev.target === grund) { ev.preventDefault(); menueZu(true); } }, oncontextmenu: (ev) => { ev.preventDefault(); if (ev.target === grund) menueZu(true); } }, karte);
  document.body.append(grund);
  const el = ort instanceof Element ? ort : null, r = el ? el.getBoundingClientRect() : { left: ort.x, right: ort.x, top: ort.y, bottom: ort.y };
  const w = karte.offsetWidth, hh = karte.offsetHeight, rand = 10, oben = r.bottom + 6 + hh > innerHeight - rand && r.top - 6 - hh > rand;
  const x = Math.max(rand, Math.min(innerWidth - w - rand, el ? r.right - w : r.left - w / 2));
  const y = Math.max(rand, Math.min(innerHeight - hh - rand, oben ? r.top - 6 - hh : r.bottom + 6));
  karte.style.left = x + "px"; karte.style.top = y + "px";
  karte.style.transformOrigin = Math.round((r.left + r.right) / 2 - x) + "px " + (oben ? "100%" : "0");
  MENUE = { el: grund, anker: el, quelle };
  if (quelle) quelle.classList.add("gehalten");
  if (el) el.setAttribute("aria-expanded", "true");
  schicht(true); if (BLATT) BLATT.el.inert = true;
  const erster = karte.querySelector(".menue-punkt:not(:disabled)"); if (erster) erster.focus({ preventScroll: true });
}
const mehrKnopf = (k, titel, eintraege, cls) => h("button", { type: "button", class: "dreipunkt " + (cls || ""), "data-k": k, "aria-label": "Mehr" + (titel ? ": " + titel : ""), title: "Mehr", "aria-haspopup": "menu", "aria-expanded": "false",
  onclick: (ev) => { ev.stopPropagation(); menue(ev.currentTarget, titel, eintraege); } }, ic("punkte"));

// Langes Drücken: Finger bleibt liegen, das Telefon brummt kurz (wo es das kann), das Menü geht auf. Rechte Maustaste am PC macht dasselbe.
const HALTEN = new WeakMap();
function halten(el, titel, eintraege) { HALTEN.set(el, { titel, eintraege }); el.setAttribute("data-halten", ""); return el; }
(() => {
  let uhr = null, x0 = 0, y0 = 0, el = null, schlucken = false;
  const ab = () => { clearTimeout(uhr); uhr = null; if (el) el.classList.remove("druck"); el = null; };
  const auf = (ziel, x, y) => { const d = HALTEN.get(ziel); if (!d) return; brumm(12); const m = ziel.querySelector(".dreipunkt"); menue(m || { x, y }, d.titel, d.eintraege, ziel); };
  document.addEventListener("pointerdown", (ev) => {
    schlucken = false; ab();
    if (ev.button || ev.pointerType === "mouse" || !ev.target.closest) return;
    const ziel = ev.target.closest("[data-halten]"); if (!ziel || ev.target.closest(".dreipunkt, input, a")) return;
    el = ziel; x0 = ev.clientX; y0 = ev.clientY; ziel.classList.add("druck");
    uhr = setTimeout(() => { const z = el; ab(); schlucken = true; auf(z, x0, y0); }, LANG_MS);
  }, { passive: true });
  document.addEventListener("pointermove", (ev) => { if (uhr && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 9) ab(); }, { passive: true });
  for (const n of ["pointerup", "pointercancel", "scroll"]) document.addEventListener(n, ab, { passive: true, capture: true });
  document.addEventListener("click", (ev) => { if (schlucken) { schlucken = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
  document.addEventListener("contextmenu", (ev) => {
    const ziel = ev.target.closest && ev.target.closest("[data-halten]"); if (!ziel || ev.target.closest("a, input, textarea")) return;
    ev.preventDefault(); if (!MENUE && !schlucken) { ab(); auf(ziel, ev.clientX, ev.clientY); }
  });
})();

/* Blatt von unten: { titel, inhalt: () => Elemente, k } */
function blattZu(still, wegBleibt) { // wegBleibt: Der Aufrufer ändert den Verlauf selbst (67-verlauf.js)
  if (!BLATT) return;
  const { el, zuletzt, beimZu } = BLATT; BLATT = null; menueZu(); schicht(false); if (!wegBleibt) wegBlattZu();
  if (!still && BEWEGT && !BEWEGUNG_AUS.matches) { el.classList.add("zu"); setTimeout(() => el.remove(), 260); } else el.remove();
  if (beimZu) beimZu();
  const z = zuletzt && $app.querySelector('[data-k="' + zuletzt + '"]'); if (z) z.focus({ preventScroll: true });
}
function blattAuf(b) {
  blattZu(true, true); menueZu();
  const inhalt = h("div", { class: "unten-inhalt stapel" });
  const kopf = h("div", { class: "unten-kopf" }, h("span", { class: "unten-griff", "aria-hidden": "true" }), h("h2", null, b.titel), h("button", { type: "button", class: "rund", "data-k": "blatt-zu", "aria-label": "Schließen", onclick: () => blattZu() }, ic("x")));
  const karte = h("section", { class: "unten " + (b.cls || ""), role: "dialog", "aria-modal": "true", "aria-label": b.titel, "data-k": b.k || "blatt", tabindex: "-1" }, kopf, inhalt);
  const el = h("div", { class: "unten-grund", onpointerdown: (ev) => { if (ev.target === el) blattZu(); } }, karte);
  // Unter dem offenen Blatt scrollt die Seite nicht mit (ab 7.3): Nur der Inhalt des Blatts bewegt sich, und nur wenn er länger ist als das Blatt.
  el.addEventListener("touchmove", (ev) => { if (ev.cancelable && !ev.target.closest("input, textarea, select") && (!inhalt.contains(ev.target) || inhalt.scrollHeight <= inhalt.clientHeight)) ev.preventDefault(); }, { passive: false });
  let y0 = null, zug = 0; // am Griff nach unten ziehen schließt
  kopf.addEventListener("pointerdown", (ev) => { if (ev.target.closest("button")) return; y0 = ev.clientY; zug = 0; karte.classList.add("zieht"); try { kopf.setPointerCapture(ev.pointerId); } catch (e) {} });
  kopf.addEventListener("pointermove", (ev) => { if (y0 == null) return; zug = Math.max(0, ev.clientY - y0); karte.style.transform = "translateY(" + zug + "px)"; });
  const los = () => { if (y0 == null) return; y0 = null; karte.classList.remove("zieht"); if (zug > 90) blattZu(); else karte.style.transform = ""; };
  kopf.addEventListener("pointerup", los); kopf.addEventListener("pointercancel", los);
  const fok = document.activeElement;
  BLATT = { ...b, el, box: inhalt, zuletzt: fok && fok.dataset ? fok.dataset.k : null };
  document.body.append(el); blattFuellen(true); schicht(true); karte.focus({ preventScroll: true });
  wegBlatt();
}
function blattFuellen(erstes) {
  if (!BLATT) return;
  const fok = document.activeElement;
  if (!erstes && fok && BLATT.box.contains(fok) && /^(INPUT|TEXTAREA|SELECT)$/.test(fok.tagName)) return; // Eingaben nicht unter den Fingern wegziehen
  const k = fok && BLATT.box.contains(fok) && fok.dataset ? fok.dataset.k : null;
  const neu = [BLATT.inhalt()].flat(Infinity).filter(Boolean);
  if (!neu.length) return blattZu();
  BLATT.box.replaceChildren(...neu);
  if (k) { const z = BLATT.box.querySelector('[data-k="' + k + '"]'); if (z) z.focus({ preventScroll: true }); }
}
document.addEventListener("keydown", (ev) => {
  if (MENUE) {
    if (ev.key === "Escape" || ev.key === "Tab") { ev.preventDefault(); ev.stopImmediatePropagation(); return menueZu(true); }
    const l = [...MENUE.el.querySelectorAll(".menue-punkt:not(:disabled)")], i = l.indexOf(document.activeElement);
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); ev.stopImmediatePropagation(); l[(i + (ev.key === "ArrowDown" ? 1 : l.length - 1)) % l.length].focus(); }
  } else if (BLATT && ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); blattZu(); }
}, true);

/* Bausteine der Seiten: gruppierte Liste mit Zeilen, Überschrift mit Aktion rechts */
// zeile: { ic, farbe, t, sub, wert, los, k, mehr: [Titel, Einträge], cls, links, pfeil }
function zeile(z) {
  const innen = [z.links || (z.ic ? h("span", { class: "zl-ic" + (z.farbe ? " " + z.farbe : "") }, ic(z.ic)) : null),
    h("span", { class: "zl-mitte" }, h("span", { class: "zl-titel" }, z.t), z.sub ? h("span", { class: "zl-sub" }, z.sub) : null),
    z.wert != null ? h("span", { class: "zl-wert" }, z.wert) : null];
  const kopf = z.los ? h("button", { type: "button", class: "zl-knopf", "data-k": z.k, disabled: !!z.aus, onclick: z.los }, innen, !z.mehr && z.pfeil !== false ? ic("chevron-r", "zl-pfeil") : null) : h("div", { class: "zl-knopf", "data-k": z.k }, innen);
  const el = h("div", { class: "zl " + (z.cls || "") }, kopf, z.rechts || null, z.mehr ? mehrKnopf(z.k ? "mehr-" + z.k : null, z.mehr[0], z.mehr[1]) : null);
  return z.mehr ? halten(el, z.mehr[0], z.mehr[1]) : el;
}
const liste = (...zeilen) => { const l = zeilen.flat(Infinity).filter(Boolean); return l.length ? h("div", { class: "liste" }, l) : null; };
const kopfzeile = (titel, rechts) => h("div", { class: "kopfzeile" }, h("h2", null, titel), rechts || null);
