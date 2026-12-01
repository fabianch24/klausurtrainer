/* ---------- Handschriftliche Notizen auf dem Recap (ab 5.58) ---------- */
// Fabian (01.12.2026): Notizen während der Vorlesung direkt auf der Zusammenfassung, mit dem Samsung Pen auf dem Samsung Tab.
// Gespeichert nur in diesem Browser (localStorage „kt-notiz|<modul>|<nr>“). Punkte relativ zur Breite der Fläche (x und y geteilt durch
// die Breite, mal 10000), damit die Notizen beim Drehen des Tablets mitwachsen. Im Notizmodus zeichnen Stift und Maus, der Finger blättert
// weiter (selbst gescrollt, weil die Fläche touch-action: none braucht, sonst scrollt der Stift). Seitentaste des Stifts oder Radierer-Ende radiert.
const NOTIZ = { an: false, werkzeug: "stift", farbe: 0, loeschen: false, key: null };
const NOTIZ_FARBEN = ["#2563eb", "#dc2626", "#16a34a", "#111827"], NOTIZ_FARBNAMEN = ["Blau", "Rot", "Grün", "Schwarz"];
const notizKey = (mid, nr) => "kt-notiz|" + mid + "|" + nr;
const notizStriche = (key) => { const s = ls.get(key, []); return Array.isArray(s) ? s : []; };
function notizLeiste(mid, nr) {
  const key = notizKey(mid, nr);
  if (NOTIZ.key !== key) { NOTIZ.key = key; NOTIZ.an = false; NOTIZ.loeschen = false; }
  const w = (id, text) => h("button", { type: "button", class: "knopf klein zweit", "aria-pressed": NOTIZ.werkzeug === id ? "true" : "false", "data-k": "notiz-" + id, onclick: () => { NOTIZ.werkzeug = id; NOTIZ.loeschen = false; render(); } }, text);
  return h("div", { class: "notiz-leiste" + (NOTIZ.an ? " an" : ""), "data-k": "notiz-leiste" },
    knopf([ic("stift"), NOTIZ.an ? "Fertig" : "Notizen schreiben"], () => { NOTIZ.an = !NOTIZ.an; NOTIZ.loeschen = false; render(); }, "notiz-an", "klein" + (NOTIZ.an ? "" : " zweit")),
    ...(NOTIZ.an ? [w("stift", "Stift"), w("marker", "Marker"), w("radierer", "Radierer"),
      h("span", { class: "notiz-farben" }, NOTIZ_FARBEN.map((c, i) => h("button", { type: "button", class: "notiz-farbe", style: "background:" + c, "aria-label": NOTIZ_FARBNAMEN[i], title: NOTIZ_FARBNAMEN[i],
        "aria-pressed": NOTIZ.farbe === i && NOTIZ.werkzeug === "stift" ? "true" : "false", "data-k": "notiz-farbe-" + i, onclick: () => { NOTIZ.farbe = i; NOTIZ.werkzeug = "stift"; render(); } }))),
      h("button", { type: "button", class: "knopf klein zweit", "data-k": "notiz-zurueck", onclick: () => { const s = notizStriche(key); if (s.length) { s.pop(); ls.set(key, s); render(); } } }, "Rückgängig"),
      h("button", { type: "button", class: "knopf klein zweit" + (NOTIZ.loeschen ? " warn" : ""), "data-k": "notiz-loeschen", onclick: () => {
        if (!NOTIZ.loeschen) { NOTIZ.loeschen = true; return render(); }
        ls.del(key); NOTIZ.loeschen = false; render(); } }, NOTIZ.loeschen ? "Wirklich alles löschen?" : "Alles löschen"),
      h("span", { class: "mini leise notiz-hilfe" }, "Stift schreibt, Finger blättert. Seitentaste radiert. Nur auf diesem Gerät gespeichert.")]
      : notizStriche(key).length ? [h("span", { class: "mini leise" }, "Deine Notizen sind eingeblendet.")] : []));
}
function notizFlaeche(mid, nr, inhalt) {
  const key = notizKey(mid, nr);
  let striche = notizStriche(key), breite = 0, hoehe = 0, aktiv = null, finger = null, rafOffen = false;
  const canvas = h("canvas", { class: "notiz-canvas" + (NOTIZ.an ? " an" : ""), "data-k": "notiz-canvas", "aria-hidden": "true" });
  const flaeche = h("div", { class: "notiz-flaeche", "data-k": "notiz-flaeche" }, inhalt, canvas);
  const ctx = canvas.getContext("2d");
  const strich = (s) => {
    const p = s.p, f = breite / 10000; if (!p || p.length < 2) return;
    ctx.strokeStyle = s.m ? "rgba(250, 204, 21, 0.4)" : NOTIZ_FARBEN[s.f] || NOTIZ_FARBEN[0];
    ctx.lineWidth = (s.b || 32) * f; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(p[0] * f, p[1] * f);
    if (p.length === 2) ctx.lineTo(p[0] * f + 0.1, p[1] * f);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * f, p[i + 1] * f);
    ctx.stroke();
  };
  const male = () => { if (!breite) return; ctx.clearRect(0, 0, breite, hoehe); for (const s of striche) strich(s); if (aktiv && aktiv.s) strich(aktiv.s); };
  const groesse = () => {
    const r = flaeche.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; if (!r.width) return;
    breite = r.width; hoehe = r.height;
    canvas.width = Math.round(breite * dpr); canvas.height = Math.round(hoehe * dpr);
    canvas.style.width = breite + "px"; canvas.style.height = hoehe + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); male();
  };
  const bald = () => { if (rafOffen) return; rafOffen = true; requestAnimationFrame(() => { rafOffen = false; male(); }); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!flaeche.isConnected) return ro.disconnect(); groesse(); }); ro.observe(flaeche); }
  else requestAnimationFrame(groesse);
  const punkt = (e) => { const r = canvas.getBoundingClientRect(), f = 10000 / (breite || 1); return [Math.round((e.clientX - r.left) * f), Math.round((e.clientY - r.top) * f)]; };
  const radiere = (q) => {
    const n = striche.length;
    striche = striche.filter((s) => { for (let i = 0; i < s.p.length; i += 2) if (Math.abs(s.p[i] - q[0]) < 150 && Math.abs(s.p[i + 1] - q[1]) < 150) return false; return true; });
    if (striche.length !== n) { ls.set(key, striche); bald(); }
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (!NOTIZ.an) return;
    if (e.pointerType === "touch") { finger = { id: e.pointerId, y: e.clientY }; return; } // Finger blättert, auch die Handfläche schreibt nicht
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* ältere Browser */ }
    const radier = NOTIZ.werkzeug === "radierer" || e.button === 5 || (e.buttons & 32) || (e.pointerType === "pen" && (e.buttons & 2));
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
      if (aktiv.radier) { radiere(q); continue; }
      const p = aktiv.s.p, n = p.length;
      if (Math.abs(q[0] - p[n - 2]) + Math.abs(q[1] - p[n - 1]) >= 6) p.push(q[0], q[1]);
    }
    if (aktiv.s) bald();
  });
  const ende = (e) => {
    if (finger && e.pointerId === finger.id) { finger = null; return; }
    if (!aktiv || e.pointerId !== aktiv.id) return;
    if (aktiv.s) { striche.push(aktiv.s); ls.set(key, striche); }
    aktiv = null; bald();
  };
  canvas.addEventListener("pointerup", ende); canvas.addEventListener("pointercancel", ende);
  return flaeche;
}
