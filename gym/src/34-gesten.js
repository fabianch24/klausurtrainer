/* ---------- Gesten wie in nativen Apps (ab 3.26, Fabian: „soll sich auf dem iPhone wie eine echte App anfühlen“) ----------
   Elemente melden Gesten als eigene Ereignisse, die h() wie Klicks verbindet (onlang, ondoppel, onwisch):
   - data-lang: lange drücken (450 ms), zum Beispiel Kommentar löschen wie bei Instagram
   - data-doppel: zweimal tippen, zum Beispiel Foto im Feed liken
   - data-wisch: nach links wischen zeigt „Löschen“, ganz durchwischen löscht sofort (wie in der Mail-App), zum Beispiel ein Satz im Training
   Dazu: Blätter nach unten ziehen schließt sie, im Feed und im Profil oben herunterziehen lädt neu. */
(() => {
  if (typeof document === "undefined") return;
  const vib = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };
  let lang = null, langUhr = 0, langAus = false, tipp = { el: null, t: 0 };
  const langStop = () => { clearTimeout(langUhr); if (lang) lang.el.classList.remove("drueckt"); lang = null; };
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0], el = e.touches.length === 1 && e.target.closest && e.target.closest("[data-lang]"); langStop(); langAus = false;
    if (!el) return;
    lang = { el, x: t.clientX, y: t.clientY }; el.classList.add("drueckt");
    langUhr = setTimeout(() => { if (!lang) return; const z = lang.el; langStop(); langAus = true; vib(15); z.dispatchEvent(new Event("lang")); }, 450);
  }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (!lang) return; const t = e.touches[0]; if (Math.abs(t.clientX - lang.x) > 8 || Math.abs(t.clientY - lang.y) > 8) langStop(); }, { passive: true });
  document.addEventListener("touchend", (e) => { langStop(); if (langAus) { e.preventDefault(); } }, { passive: false });
  document.addEventListener("contextmenu", (e) => { const el = e.target.closest && e.target.closest("[data-lang]"); if (el) { e.preventDefault(); if (!langAus && !("ontouchstart" in window)) el.dispatchEvent(new Event("lang")); } }); // Maus: Rechtsklick
  document.addEventListener("click", (e) => {
    if (langAus) { langAus = false; e.preventDefault(); e.stopPropagation(); return; }
    const d = e.target.closest && e.target.closest("[data-doppel]");
    if (d) { const n = Date.now(); if (tipp.el === d && n - tipp.t < 320) { tipp = { el: null, t: 0 }; d.dispatchEvent(new Event("doppel")); } else tipp = { el: d, t: n }; }
  }, true);

  // Wischen zum Löschen
  // ab 3.28 (Fabian: „wenn man wischt und dann auf Löschen tippt, hakt man den Satz ab“): Das rote Feld fängt keine Berührung (pointer-events: none),
  // deshalb landete der Tipp auf dem Haken darunter. Jetzt prüft schon touchstart, ob der Finger im roten Feld liegt; touchend löscht dann sofort und
  // unterdrückt den Klick. Jeder andere Tipp schließt die offene Zeile nur, ohne etwas darunter auszulösen.
  let w = null, offen = null, loeschTipp = null, schluck = 0;
  const zu = (el) => { if (!el) return; el.style.transition = "transform .22s cubic-bezier(.2, .8, .2, 1)"; el.style.transform = ""; el.classList.remove("wisch-offen"); if (offen === el) offen = null; };
  const imRoten = (el, x, y) => { const r = el.getBoundingClientRect(); return x > r.right - 2 && y >= r.top - 4 && y <= r.bottom + 4; };
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0], el = e.touches.length === 1 && e.target.closest && e.target.closest("[data-wisch]"); loeschTipp = null; schluck = 0;
    if (offen) {
      if (e.touches.length === 1 && imRoten(offen, t.clientX, t.clientY)) { loeschTipp = { el: offen, x: t.clientX, y: t.clientY }; w = null; return; }
      if (offen !== el) { zu(offen); schluck = Date.now(); } else schluck = Date.now();
    }
    if (!el) { w = null; return; } w = { el, x: t.clientX, y: t.clientY, dx: 0, an: false, start: el === offen ? -88 : 0 };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (loeschTipp) { const t = e.touches[0]; if (Math.abs(t.clientX - loeschTipp.x) > 10 || Math.abs(t.clientY - loeschTipp.y) > 10) loeschTipp = null; }
    if (!w) return; const t = e.touches[0], dx = t.clientX - w.x, dy = t.clientY - w.y;
    if (!w.an) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { w = null; return; } if (Math.abs(dx) < 10) return; w.an = true; w.el.style.transition = "none"; w.el.classList.add("wischt"); }
    e.preventDefault(); w.dx = Math.min(0, w.start + dx); w.el.style.transform = "translateX(" + w.dx + "px)";
  }, { passive: false });
  document.addEventListener("touchend", (e) => {
    if (loeschTipp) { const el = loeschTipp.el; loeschTipp = null; e.preventDefault(); offen = null; schluck = Date.now(); vib(12);
      el.style.transition = "transform .18s ease-in, opacity .18s"; el.style.transform = "translateX(-100%)"; el.style.opacity = "0"; setTimeout(() => el.dispatchEvent(new Event("wisch")), 160); return; }
    if (!w) return; const { el, dx, an } = w; w = null; el.classList.remove("wischt"); if (!an) { if (el === offen) zu(el); return; }
    const breite = el.getBoundingClientRect().width;
    if (dx < -Math.min(220, breite * 0.55)) { el.style.transition = "transform .2s ease-in"; el.style.transform = "translateX(-100%)"; vib(12); offen = null; setTimeout(() => el.dispatchEvent(new Event("wisch")), 180); }
    else if (dx < -50) { el.style.transition = "transform .22s cubic-bezier(.2, .8, .2, 1)"; el.style.transform = "translateX(-88px)"; el.classList.add("wisch-offen"); offen = el; }
    else zu(el);
  }, { passive: false });
  document.addEventListener("click", (e) => {
    if (Date.now() - schluck < 700) { schluck = 0; e.preventDefault(); e.stopPropagation(); return; } // Tipp, der nur eine offene Zeile geschlossen hat
    if (!offen) return; const el = offen; // Maus: Klick auf „Löschen“ löscht, sonst schließt sich die Zeile
    if (imRoten(el, e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); offen = null; vib(12); el.dispatchEvent(new Event("wisch")); return; }
    e.preventDefault(); e.stopPropagation(); zu(el);
  }, true);

  // Blätter nach unten ziehen schließt sie (vom oberen Rand des Blatts aus)
  let b = null;
  document.addEventListener("touchstart", (e) => {
    const d = e.touches.length === 1 && e.target.closest && e.target.closest(".dialog"); b = null;
    if (!d || d.classList.contains("ki-blatt") && matchMedia("(max-width: 699px)").matches === false) return;
    const t = e.touches[0], r = d.getBoundingClientRect(); if (t.clientY - r.top > 64 || e.target.closest("input, textarea, select")) return;
    b = { d, y: t.clientY, dy: 0 };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (!b) return; const dy = e.touches[0].clientY - b.y; if (dy <= 0) { b.d.style.transform = ""; return; } e.preventDefault(); b.dy = dy; b.d.style.transition = "none"; b.d.style.transform = "translateY(" + dy + "px)"; }, { passive: false });
  document.addEventListener("touchend", () => {
    if (!b) return; const { d, dy } = b; b = null; d.style.transition = "transform .25s cubic-bezier(.2, .8, .2, 1)";
    const hg = d.closest(".dialog-hg");
    if (dy > 110 && hg && !(S.dialog && S.dialog.art === "fertig")) { d.style.transform = "translateY(110%)"; setTimeout(() => { hg.unten = true; hg.click(); }, 160); } else d.style.transform = "";
  }, { passive: true });

  // Oben herunterziehen zum Aktualisieren (wie bei Instagram): überall nach Updates suchen, im Feed und Profil auch Posts neu laden
  let z = null; const anzeige = document.createElement("div"); anzeige.id = "ziehen"; anzeige.setAttribute("aria-hidden", "true"); anzeige.innerHTML = '<i></i>';
  document.addEventListener("DOMContentLoaded", () => document.body.append(anzeige)); if (document.body) document.body.append(anzeige);
  const setzen = (y, laeuft) => { anzeige.style.transform = "translate(-50%, " + Math.min(y, 90) + "px) rotate(" + y * 3 + "deg)"; anzeige.style.opacity = laeuft ? 1 : Math.min(1, y / 70); anzeige.classList.toggle("laeuft", !!laeuft); };
  document.addEventListener("touchstart", (e) => { z = null; if (S.dialog || window.scrollY > 0 || e.touches.length !== 1 || anzeige.classList.contains("laeuft")) return; z = { y: e.touches[0].clientY, dy: 0 }; }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (!z) return; const dy = (e.touches[0].clientY - z.y) * 0.5; if (dy <= 0 || window.scrollY > 0) { z.dy = 0; setzen(0); return; } z.dy = dy; setzen(dy); }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!z) return; const { dy } = z; z = null;
    if (dy < 70) { anzeige.style.transition = "transform .2s, opacity .2s"; setzen(0); setTimeout(() => { anzeige.style.transition = ""; }, 220); return; }
    vib(10); setzen(60, true); const fertig = () => { anzeige.style.transition = "transform .2s, opacity .2s"; setzen(0); setTimeout(() => { anzeige.style.transition = ""; anzeige.classList.remove("laeuft"); }, 220); };
    // ab 3.27.2 (Fabian: „nicht schlimm, solange es nur kurz ist, aber es hat teilweise sehr lange geladen“): Kreis höchstens 2 Sekunden
    // ab 3.29 auf allen Reitern: sucht zusätzlich nach einer neuen App-Version und lädt sie sofort (Fabian)
    const ansicht = S.aktualisieren ? Promise.resolve(S.aktualisieren()) : Promise.resolve();
    Promise.race([Promise.all([ansicht, updatePruefen(true)]), new Promise((r) => setTimeout(r, 2000))]).then(fertig, fertig);
  }, { passive: true });
})();
