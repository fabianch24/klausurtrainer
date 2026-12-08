// Bankdrücken als gezeichnete, flüssige Bewegung (Seitenansicht). Arme per Zwei-Gelenk-Rechnung, Wiederholung: hoch, halten, runter, kurz auf der Brust.
function bankFigur(t) { // t: 0 = oben (Arme gestreckt), 1 = unten (Stange an der Brust)
  const S = [150, 176], OA = 46, UA = 50, hx = 156, hy = 66 + t * (176 - 66 - 34); // Hand von y 66 bis 142
  const dx = hx - S[0], dy = hy - S[1], d = Math.hypot(dx, dy), a = (OA * OA - UA * UA + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, OA * OA - a * a));
  const E = [S[0] + (a * dx) / d + (hh * dy) / d, S[1] + (a * dy) / d - (hh * dx) / d];
  const E2 = E[0] < S[0] ? [S[0] + (a * dx) / d - (hh * dy) / d, S[1] + (a * dy) / d + (hh * dx) / d] : E;
  const f = (n) => n.toFixed(1), ns = "http://www.w3.org/2000/svg";
  const el = (n, at, kids) => { const e = document.createElementNS(ns, n); for (const k in at) e.setAttribute(k, at[k]); (kids || []).forEach((c) => e.appendChild(c)); return e; };
  const ln = (p, q, w, c) => el("line", { x1: f(p[0]), y1: f(p[1]), x2: f(q[0]), y2: f(q[1]), stroke: c, "stroke-width": w, "stroke-linecap": "round" });
  const haut = "#E9B994", hose = "#3B4A63", top = "#2F6BEA", gr = "#8A93A3", dunkel = "#2A3140";
  const s = el("svg", { viewBox: "0 0 400 300", role: "img", "aria-label": "Bankdrücken, Seitenansicht", class: "bank-svg" }, [
    el("rect", { x: 0, y: 238, width: 400, height: 62, fill: "#E7E2D6" }),
    // Bank
    el("rect", { x: 70, y: 196, width: 230, height: 14, rx: 7, fill: "#566074" }), ln([100, 210], [100, 238], 8, "#566074"), ln([270, 210], [270, 238], 8, "#566074"),
    // Ständer
    ln([200, 238], [200, 110], 6, "#B7BECB"), ln([186, 110], [214, 110], 6, "#B7BECB"),
    // Körper: Beine, Arm (hinter dem Rumpf), Rumpf, Kopf
    ln([262, 184], [322, 150], 24, hose), ln([322, 150], [300, 236], 20, hose), ln([300, 240], [322, 240], 12, dunkel),
    ln(S, E2, 15, haut), ln(E2, [hx, hy], 13, haut),
    ln([262, 184], [150, 180], 30, top), el("circle", { cx: 106, cy: 176, r: 17, fill: haut }),
    el("path", { d: "M90 172 A17 17 0 0 1 120 166 L112 172 Z", fill: "#4A3A30" }),
    // Stange (Hantelscheibe von der Seite)
    el("circle", { cx: f(hx), cy: f(hy), r: 34, fill: "#3A4254" }), el("circle", { cx: f(hx), cy: f(hy), r: 28, fill: "none", stroke: "#566074", "stroke-width": 2 }),
    el("circle", { cx: f(hx), cy: f(hy), r: 9, fill: gr }), el("circle", { cx: f(hx), cy: f(hy), r: 4, fill: "#D5DAE3" })
  ]);
  return s;
}
function bankPhase(ms) { // gleichmäßige Wiederholung: 5 s, weiche Kurve
  const p = (ms % 5000) / 5000, e = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  if (p < 0.42) return e(p / 0.42); if (p < 0.52) return 1; if (p < 0.9) return 1 - e((p - 0.52) / 0.38); return 0;
}
// Spielt die Bewegung in einem .clip-Rahmen ab und lässt sich mit dem Regler (Wert 0 bis 100) von Hand führen
function bankClip(name) {
  const rahmen = document.createElement("figure"); rahmen.className = "clip bank"; rahmen.setAttribute("data-k", "clip");
  const unter = document.createElement("figcaption"); unter.className = "klein"; unter.textContent = "Bewegung im Ablauf, mit dem Regler selbst durchgehen";
  let von = null, hand = null, t0 = performance.now(), zeige = (t) => { const n = bankFigur(t); if (von) rahmen.replaceChild(n, von); else rahmen.insertBefore(n, unter); von = n; };
  rahmen.appendChild(unter); zeige(0);
  const reduziert = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lauf = (jetzt) => { if (!rahmen.isConnected && jetzt - t0 > 500) return; if (hand === null && !reduziert) zeige(bankPhase(jetzt - t0)); requestAnimationFrame(lauf); };
  requestAnimationFrame(lauf);
  rahmen.setHand = (w) => { hand = w; if (w !== null) zeige(w); };
  return rahmen;
}
