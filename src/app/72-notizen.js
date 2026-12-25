/* ---------- Handschriftliche Notizen auf dem Recap (ab 5.58) ---------- */
// Fabian (01.12.2026): Notizen während der Vorlesung direkt auf der Zusammenfassung, mit dem Samsung Pen auf dem Samsung Tab.
// Gespeichert in diesem Browser („kt-notiz|<modul>|<nr>“) und ab 7.55 mit Anmeldung auch im Konto (72-notizkonto.js). Punkte relativ zur Breite der Fläche (x und y geteilt durch
// die Breite, mal 10000), damit die Notizen beim Drehen des Tablets mitwachsen. Im Notizmodus zeichnen Stift und Maus, der Finger blättert
// weiter (selbst gescrollt, weil die Fläche touch-action: none braucht, sonst scrollt der Stift). Seitentaste des Stifts oder Radierer-Ende radiert.
const NOTIZ = { an: false, werkzeug: "stift", farbe: 0, loeschen: false, key: null };
const NOTIZ_FARBEN = ["#2563eb", "#dc2626", "#16a34a", "#111827"], NOTIZ_FARBNAMEN = ["Blau", "Rot", "Grün", "Schwarz"];
// Ab 5.62 (Fabian: „wenn man zwischen Überblick und Folie für Folie wechselt, ist dieselbe Schrift zu sehen“): Folie für Folie hat eigene Notizen (…|folie),
// der Überblick behält den alten Schlüssel.
const notizKey = (mid, nr, art) => "kt-notiz|" + mid + "|" + nr + (art ? "|" + art : "");
// Ein Strich: p Punkte, f Farbe, b Breite, m Marker, i Kennung, w Breite der Fläche beim Schreiben (nur Zusammenfassung). Gespeichert als kurzer Text
// (ab 7.55, siehe 72-notizkonto.js), ältere Notizen liegen noch als Liste da und werden beim nächsten Speichern umgewandelt.
const notizStriche = (key) => { const s = ls.get(key, ""); return Array.isArray(s) ? notizAlt(s) : textZuStriche(s); };
const notizDa = (key) => { const s = ls.get(key, ""); return !!(s && s.length); };
// Werkzeugleiste an der Seite wie in Samsung Notes (ab 5.62, Fabians Wunsch): im Notizmodus senkrecht am rechten Rand, Werkzeuge als Symbol mit kurzem Wort.
// Auf schmalen Handys bleibt sie oben. Der Knopf „Notizen schreiben“ steht weiter über dem Text.
function notizLeiste(mid, nr, art) {
  const key = notizKey(mid, nr, art);
  if (NOTIZ.key !== key) { NOTIZ.key = key; NOTIZ.an = false; NOTIZ.loeschen = false; NOTIZ.zuletzt = null; }
  // art "s": Originalfolien, jede Folie hat eigene Notizen (kt-notiz|<modul>|<nr>|s…); Rückgängig trifft die zuletzt beschriebene, Löschen alle
  const folien = art === "s", alle = () => (folien ? ls.keys().filter((k) => k.startsWith(notizKey(mid, nr, "s"))) : [key]);
  const zuletzt = () => (folien ? NOTIZ.zuletzt : key), da = alle().some(notizDa), weit = !folien && notizWeit(key);
  for (const f of NOTIZ_FLAECHEN) if (!f.an()) NOTIZ_FLAECHEN.delete(f);
  notizAuffrischen();
  const w = (id, symbol, text) => h("button", { type: "button", class: "knopf klein zweit notiz-werkzeug", "aria-pressed": NOTIZ.werkzeug === id ? "true" : "false", "data-k": "notiz-" + id, title: text, onclick: () => { NOTIZ.werkzeug = id; NOTIZ.loeschen = false; render(); } }, ic(symbol), h("span", null, text));
  return h("div", { class: "notiz-leiste" + (NOTIZ.an ? " an" : ""), "data-k": "notiz-leiste" },
    knopf([ic(NOTIZ.an ? "check" : "stift"), h("span", null, NOTIZ.an ? "Fertig" : "Notizen schreiben")], () => { NOTIZ.an = !NOTIZ.an; NOTIZ.loeschen = false; render(); }, "notiz-an", "klein notiz-werkzeug" + (NOTIZ.an ? "" : " zweit")),
    ...(NOTIZ.an ? [w("stift", "stift", "Stift"), w("marker", "marker", "Marker"), w("radierer", "radierer", "Radierer"),
      h("span", { class: "notiz-farben" }, NOTIZ_FARBEN.map((c, i) => h("button", { type: "button", class: "notiz-farbe", style: "background:" + c, "aria-label": NOTIZ_FARBNAMEN[i], title: NOTIZ_FARBNAMEN[i],
        "aria-pressed": NOTIZ.farbe === i && NOTIZ.werkzeug === "stift" ? "true" : "false", "data-k": "notiz-farbe-" + i, onclick: () => { NOTIZ.farbe = i; NOTIZ.werkzeug = "stift"; render(); } }))),
      h("button", { type: "button", class: "knopf klein zweit notiz-werkzeug", "data-k": "notiz-zurueck", title: "Rückgängig", onclick: () => { const k = zuletzt(), s = k ? notizStriche(k) : [];
        if (!s.length) return;
        const eigene = s.filter((x) => x.i.endsWith(NOTIZ_GERAET)), x = (eigene.length ? eigene : s).pop(); // nie einen Strich vom anderen Gerät, solange es eigene gibt
        notizSichern(k, s.filter((y) => y !== x), [x.i]); render(); } }, ic("rueck"), h("span", null, "Zurück")),
      h("button", { type: "button", class: "knopf klein zweit notiz-werkzeug" + (NOTIZ.loeschen ? " warn" : ""), "data-k": "notiz-loeschen", title: "Alles löschen", onclick: () => {
        if (!NOTIZ.loeschen) { NOTIZ.loeschen = true; return render(); }
        alle().filter(notizDa).forEach((k) => notizSichern(k, [], notizStriche(k).map((s) => s.i))); NOTIZ.loeschen = false; render(); } }, ic("muell"), h("span", null, NOTIZ.loeschen ? "Sicher?" : "Löschen")),
      h("span", { class: "mini leise notiz-hilfe" }, "Stift schreibt, Finger blättert. Seitentaste radiert. ", h("span", { "data-k": "notiz-stand" }, notizStand()))]
      : !da ? [] : [weit ? h("button", { type: "button", class: "text-knopf", "data-k": "notiz-zeigen", onclick: () => { NOTIZ.zeigen = NOTIZ.zeigen === key ? null : key; render(); } }, NOTIZ.zeigen === key ? "Notizen ausblenden" : "Notizen einblenden") : null,
        h("span", { class: "mini leise" }, weit ? "Auf einem anderen Bildschirm geschrieben, deshalb wie dort angezeigt. " : "Deine Notizen sind eingeblendet. ", h("span", { "data-k": "notiz-stand" }, notizStand()))]));
}
// Seitentaste des Stifts: Radierer-Ende (button 5, buttons 32) oder Seitentaste (button 2, buttons 2). Manche Android-Browser melden den S Pen mit
// gedrückter Taste als Maus mit rechter Taste. Hinweis: Ist auf dem Tablet „Air Actions“ oder „Air Command“ für die Taste an, kommt sie nicht im Browser an.
const seitenTaste = (e) => e.button === 5 || !!(e.buttons & 32) || ((e.pointerType === "pen" || e.pointerType === "mouse") && (e.button === 2 || !!(e.buttons & 2)));
// Die Zusammenfassung bricht auf dem Handy anders um als auf dem Tablet, Notizen lägen dort neben der falschen Zeile. Darum (ab 7.55): Wurde sie auf einem
// deutlich anderen Bildschirm beschrieben, sind die Notizen erst ausgeblendet, eingeblendet erscheint das Blatt in der Breite von damals, passend verkleinert.
const notizBreite = () => Math.min($app.clientWidth, 720); // die Startseite ist am PC breiter
function notizWeit(key) {
  const w = (notizStriche(key).filter((s) => s.w).pop() || {}).w, jetztBreit = notizBreite();
  return w && jetztBreit && Math.abs(w / jetztBreit - 1) > 0.04 ? w : 0;
}
// auch: Seiten früherer Fassungen, deren Notizen auf diese Folie gehören (71-folienbild.js). Jeder Strich bleibt bei seinem Schlüssel (h).
// Rechteck um einen Strich samt Strichbreite: [links, oben, rechts, unten]
const NOTIZ_KASTEN = new WeakMap();
function notizKasten(s, neu) {
  let k = !neu && NOTIZ_KASTEN.get(s);
  if (!k) { const b = (s.b || 32) / 2 + 30; k = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i + 1 < s.p.length; i += 2) { const x = s.p[i], y = s.p[i + 1]; if (x - b < k[0]) k[0] = x - b; if (y - b < k[1]) k[1] = y - b; if (x + b > k[2]) k[2] = x + b; if (y + b > k[3]) k[3] = y + b; } if (!neu) NOTIZ_KASTEN.set(s, k); }
  return k;
}
function notizFlaeche(mid, nr, inhalt, art, auch) {
  const key = notizKey(mid, nr, art), keys = [key, ...(auch || [])];
  const weit = art ? 0 : notizWeit(key), versteckt = weit && !NOTIZ.an && NOTIZ.zeigen !== key;
  const lade = () => (versteckt ? [] : keys.flatMap((k) => notizStriche(k).map((s) => ((s.h = k), s))));
  const sichere = (k, weg) => notizSichern(k, striche.filter((s) => s.h === k), weg);
  let striche = lade(), breite = 0, hoehe = 0, aktiv = null, finger = null, rafOffen = false;
  const canvas = h("canvas", { class: "notiz-canvas" + (NOTIZ.an ? " an" : ""), "data-k": "notiz-canvas", "aria-hidden": "true" });
  const flaeche = h("div", { class: "notiz-flaeche", "data-k": "notiz-flaeche" }, inhalt, canvas);
  const huelle = weit && !versteckt ? h("div", { class: "notiz-huelle" }, flaeche) : null;
  if (huelle) { flaeche.classList.add("notiz-weit"); flaeche.style.width = weit + "px"; }
  const ctx = canvas.getContext("2d");
  const fertig = (s) => { weiter(); striche.push(Object.assign(s, { h: key, i: notizNeueId() }, art ? null : { w: Math.round(breite) })); sichere(key); };
  const strich = (s) => {
    const p = s.p, f = breite / 10000; if (!p || p.length < 2) return;
    ctx.strokeStyle = s.m ? "rgba(250, 204, 21, 0.4)" : NOTIZ_FARBEN[s.f] || NOTIZ_FARBEN[0];
    ctx.lineWidth = (s.b || 32) * f; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(p[0] * f, p[1] * f);
    if (p.length === 2) ctx.lineTo(p[0] * f + 0.1, p[1] * f);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * f, p[i + 1] * f);
    ctx.stroke();
  };
  // Ab 7.55: Beim Schreiben wird nicht jedes Mal alles neu gezeichnet (auf vollen Seiten ruckelte das). Der Stift malt nur das neue Stück weiter,
  // Marker (durchscheinend) und Radierer nur den betroffenen Ausschnitt.
  let dpr = 1, stelle = null;
  const male = (k) => {
    if (!breite) return;
    const f = breite / 10000, um = (x) => Math.floor(x * f * dpr) / dpr, auf = (x) => Math.ceil(x * f * dpr) / dpr;
    ctx.save();
    if (k) { ctx.beginPath(); ctx.rect(um(k[0]), um(k[1]), auf(k[2]) - um(k[0]), auf(k[3]) - um(k[1])); ctx.clip(); }
    ctx.clearRect(0, 0, breite, hoehe);
    for (const s of striche) { const b = k && notizKasten(s); if (!k || (b[0] <= k[2] && b[2] >= k[0] && b[1] <= k[3] && b[3] >= k[1])) strich(s); }
    if (aktiv && aktiv.s) { strich(aktiv.s); if (!k || aktiv.s.m) aktiv.n = aktiv.s.p.length; }
    ctx.restore();
  };
  const weiter = () => {
    const s = aktiv && aktiv.s; if (!s || !breite || aktiv.n === s.p.length) return;
    if (s.m) return male(notizKasten(s, true));
    strich({ ...s, p: s.p.slice(Math.max(0, (aktiv.n || 0) - 2)) }); aktiv.n = s.p.length;
  };
  const groesse = () => {
    let r = flaeche.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (huelle) { // Maße ohne die Verkleinerung
      const k = huelle.clientWidth / weit; flaeche.style.transform = "scale(" + k + ")"; huelle.style.height = Math.ceil(flaeche.offsetHeight * k) + "px";
      r = { width: weit, height: flaeche.offsetHeight };
    }
    // Auf einem schmaleren Bildschirm reicht der Schreibraum unter der Folie im Verhältnis tiefer: So weit wächst die Fläche auch hier mit
    const tief = Math.ceil(((striche.reduce((n, s) => Math.max(n, notizTiefe(s)), 0) + 40) * r.width) / 10000);
    if (tief > r.height + 2 && striche.length) requestAnimationFrame(() => { flaeche.style.minHeight = tief + "px"; }); // danach meldet sich der ResizeObserver noch einmal
    // ab 6.48: sehr hohe Blätter (mit Folienbildern) sprengen sonst die Grenze für Zeichenflächen (iPhone: rund 16 Millionen Punkte)
    dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6 / (r.width * r.height)), 32000 / r.height);
    breite = r.width; hoehe = r.height;
    canvas.style.width = breite + "px"; canvas.style.height = hoehe + "px";
    if (!striche.length && !aktiv) { canvas.width = canvas.height = 0; return; } // erst anlegen, wenn es etwas zu zeichnen gibt (viele Folien, wenig Speicher)
    canvas.width = Math.round(breite * dpr); canvas.height = Math.round(hoehe * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); male();
  };
  const bald = (k) => {
    if (k) stelle = stelle ? [Math.min(stelle[0], k[0]), Math.min(stelle[1], k[1]), Math.max(stelle[2], k[2]), Math.max(stelle[3], k[3])] : k;
    if (rafOffen) return; rafOffen = true;
    requestAnimationFrame(() => { const k = stelle; rafOffen = false; stelle = null; if (k) male(k); weiter(); });
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!flaeche.isConnected) return ro.disconnect(); groesse(); }); ro.observe(flaeche); }
  else requestAnimationFrame(groesse);
  // ohne Größe (Fläche gerade erst gezeichnet) erst messen, sonst landen die Punkte im falschen Maßstab
  const punkt = (e) => { if (!breite) groesse(); const r = canvas.getBoundingClientRect(), f = 10000 / (r.width || breite || 1); return [Math.round((e.clientX - r.left) * f), Math.round((e.clientY - r.top) * f)]; };
  const radiere = (q) => {
    const weg = [];
    striche = striche.filter((s) => { for (let i = 0; i < s.p.length; i += 2) if (Math.abs(s.p[i] - q[0]) < 150 && Math.abs(s.p[i + 1] - q[1]) < 150) { weg.push(s); return false; } return true; });
    if (weg.length) { for (const k of new Set(weg.map((s) => s.h))) sichere(k, weg.filter((s) => s.h === k).map((s) => s.i)); weg.forEach((s) => bald(notizKasten(s))); }
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (!NOTIZ.an) return;
    if (e.pointerType === "touch") { finger = { id: e.pointerId, y: e.clientY }; return; } // Finger blättert, auch die Handfläche schreibt nicht
    if (!canvas.width) { aktiv = { id: e.pointerId }; groesse(); aktiv = null; }
    NOTIZ.zuletzt = key;
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* ältere Browser */ }
    const radier = NOTIZ.werkzeug === "radierer" || seitenTaste(e);
    if (radier) { aktiv = { id: e.pointerId, radier: true }; return radiere(punkt(e)); }
    aktiv = { id: e.pointerId, s: { p: punkt(e), f: NOTIZ.farbe, ...(NOTIZ.werkzeug === "marker" ? { m: 1, b: 220 } : { b: 32 }) } }; bald();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (finger && e.pointerId === finger.id) { window.scrollBy(0, finger.y - e.clientY); finger.y = e.clientY; return; }
    if (!aktiv || e.pointerId !== aktiv.id) return;
    e.preventDefault();
    const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    for (const x of evs.length ? evs : [e]) {
      const q = punkt(x);
      if (!aktiv.radier && seitenTaste(x)) { if (aktiv.s && aktiv.s.p.length > 2) fertig(aktiv.s); aktiv = { id: aktiv.id, radier: true }; } // Taste erst während des Strichs gedrückt
      if (aktiv.radier) { radiere(q); continue; }
      const p = aktiv.s.p, n = p.length;
      if (Math.abs(q[0] - p[n - 2]) + Math.abs(q[1] - p[n - 1]) >= 6) p.push(q[0], q[1]);
    }
    if (aktiv.s) bald();
  });
  const ende = (e) => {
    if (finger && e.pointerId === finger.id) { finger = null; return; }
    if (!aktiv || e.pointerId !== aktiv.id) return;
    if (aktiv.s) fertig(aktiv.s);
    aktiv = null;
  };
  canvas.addEventListener("pointerup", ende); canvas.addEventListener("pointercancel", ende);
  canvas.addEventListener("contextmenu", (e) => { if (NOTIZ.an) e.preventDefault(); }); // Seitentaste als rechte Maustaste: kein Menü
  // Neues vom anderen Gerät oder aus einem zweiten Tab erscheint sofort, auch mitten im Schreiben (der laufende Strich liegt getrennt in „aktiv“)
  if (!versteckt) NOTIZ_FLAECHEN.add({ keys, an: () => flaeche.isConnected, neu: () => { striche = lade(); groesse(); } });
  return huelle || flaeche;
}
