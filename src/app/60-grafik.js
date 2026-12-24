/* ---------- Text und Grafiken ----------
   inline(): **fett**, *kursiv*, `Lautschrift` (eigene Schrift für IPA-Zeichen).
   md(): kleine Markdown-Darstellung für Recaps mit Überschriften, Listen, Tabellen und Grafik-Blöcken:
     :::typ Bildunterschrift
     …Zeilen…
     :::
   Grafik-Typen: kette, reihe, baum, matrix, stufen, zeit, vergleich, dreieck, kreis, silbe, feld, vokaltrapez. */
const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inlineHtml = (x) => esc(x)
  .replace(/`([^`]+)`/g, '<span class="ipa">$1</span>')
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, "$1<em>$2</em>")
  .replace(/(\p{L})\/(?=\p{L})/gu, "$1/<wbr>"); // „Handlungen/Operationen“ darf nach dem Schrägstrich umbrechen (ab 5.35)
function inline(text, tag = "span", cls) { const el = h(tag, { class: cls }); el.innerHTML = Array.isArray(text) ? text.map((x) => "• " + inlineHtml(x)).join("<br>") : inlineHtml(text == null ? "" : text); return el; } // Karten mit Stichpunkten: je Punkt eine Zeile

function kasten(z) {
  const [a, b] = z.split("::").map((x) => x.trim());
  const el = h("div", { class: "g-kasten" }); el.append(inline(a, "b")); if (b) el.append(inline(b, "small"));
  return el;
}
const pfeilSvg = () => s("svg", { viewBox: "0 0 26 14", "aria-hidden": "true" }, s("path", { d: "M1 7h21M17 2l6 5-6 5", fill: "none", stroke: "currentColor", "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" }));
const svgText = (x, y, text, mehr) => s("text", { x, y, "text-anchor": "middle", "font-size": 12, fill: "currentColor", ...mehr }, text);
// Bricht ein Etikett für SVG in höchstens zwei Zeilen um.
function svgEtikett(x, y, text, mehr) {
  const w = String(text).split(" "); if (String(text).length <= 16 || w.length < 2) return svgText(x, y, text, mehr);
  let a = "", i = 0; while (i < w.length && (a + " " + w[i]).trim().length <= Math.ceil(String(text).length / 2) + 2) a = (a + " " + w[i++]).trim();
  if (!a) a = w[i++];
  return [svgText(x, y - 7, a, mehr), svgText(x, y + 7, w.slice(i).join(" "), mehr)];
}
const GRAFIK = {
  // Kästen in Reihe. Zeile "-> Text" beschriftet den Pfeil zum nächsten Kasten. "Titel :: Unterzeile".
  kette(zeilen) {
    const box = h("div", { class: "g-kette" }); let text = "", erst = true;
    for (const z of zeilen) {
      if (z.trim().startsWith("->")) { text = z.trim().slice(2).trim(); continue; }
      if (!erst) box.append(h("div", { class: "g-pfeil" }, text ? inline(text) : null, pfeilSvg()));
      box.append(kasten(z)); erst = false; text = "";
    }
    return box;
  },
  // Kästen nebeneinander in Lesereihenfolge, ohne Pfeile (z. B. Orte von vorn nach hinten).
  reihe(zeilen) { return h("div", { class: "g-reihe" }, zeilen.map((z) => kasten(z))); },
  // Einrückung (je zwei Leerzeichen) = Ebene.
  baum(zeilen) {
    const wurzel = h("ul", { class: "g-baum" }), stapel = [{ tiefe: -1, ul: wurzel }];
    for (const z of zeilen) {
      const tiefe = Math.floor(z.match(/^\s*/)[0].length / 2);
      while (stapel[stapel.length - 1].tiefe >= tiefe) stapel.pop();
      const oben = stapel[stapel.length - 1], li = h("li", null, kasten(z.trim()));
      if (!oben.ul) { oben.ul = h("ul"); oben.li.append(oben.ul); }
      oben.ul.append(li); stapel.push({ tiefe, li, ul: null });
    }
    return h("div", { class: "scroll" }, wurzel);
  },
  // Erste Zeile: Spaltenköpfe (erste Zelle ist die Ecke und darf leer sein). Danach: Zeilenkopf | Zelle | Zelle.
  matrix(zeilen) {
    const rows = zeilen.map((z) => z.split("|").map((x) => x.trim()));
    // Spalten nie schmaler als das längste Wortstück (mit Silbentrennung). Reicht die Breite nicht, scrollt die Tabelle
    // seitlich. Auf dem Handy wird jede Zeile ein eigener Block, dann steht über jeder Angabe ihr Spaltenname (data-spalte).
    const box = h("div", { class: "g-matrix", style: "grid-template-columns: minmax(min-content, .7fr) repeat(" + (rows[0].length - 1) + ", minmax(min-content, 1fr))" });
    const namen = [];
    rows.forEach((r, i) => r.forEach((c, j) => {
      if (i === 0) { const el = c ? inline(c, "div", "kopf spalte") : h("div", { class: "leer" }); namen[j] = el.textContent; return box.append(el); }
      if (j === 0) return box.append(c ? inline(c, "div", "kopf zeile") : h("div", { class: "leer" }));
      const [a, b] = c.split("::").map((x) => x.trim()), el = h("div", { class: "zelle", "data-spalte": namen[j] || "" });
      if (b) el.append(inline(a, "b"), inline(b)); else el.append(inline(a));
      box.append(el);
    }));
    return h("div", { class: "scroll" }, box);
  },
  // Von unten nach oben aufsteigend.
  stufen(zeilen) {
    return h("div", { class: "g-stufen" }, zeilen.map((z, i) => {
      const [a, b] = z.split("::").map((x) => x.trim());
      return h("div", { style: "--i:" + (zeilen.length - 1 - i) + ";--max:" + Math.max(1, zeilen.length - 1) }, inline(a, "b"), b ? inline(b, "small") : null);
    }));
  },
  zeit(zeilen) { return h("div", { class: "g-zeit" }, zeilen.map((z) => { const [a, b] = z.split("::").map((x) => x.trim()); return h("div", null, inline(a, "b"), inline(b || "")); })); },
  // Spalten beginnen mit "# Titel", danach je Zeile ein Punkt.
  vergleich(zeilen) {
    const box = h("div", { class: "g-vergleich" }); let ul = null;
    for (const z of zeilen) {
      if (z.trim().startsWith("#")) { ul = h("ul"); box.append(h("div", null, inline(z.trim().slice(1).trim(), "b"), ul)); }
      else if (ul) ul.append(inline(z.trim().replace(/^[-*]\s*/, ""), "li"));
    }
    return box;
  },
  // Drei Ecken (oben, links, rechts), optional vierte Zeile für die Mitte. Kanten: "oben-links: Text" usw.
  dreieck(zeilen) {
    const ecken = zeilen.filter((z) => !/^(oben|links|rechts)-(oben|links|rechts):/.test(z.trim())), kanten = {};
    for (const z of zeilen) { const m = z.trim().match(/^((?:oben|links|rechts)-(?:oben|links|rechts)):\s*(.*)$/); if (m) kanten[m[1]] = m[2]; }
    const P = { oben: [170, 40], links: [60, 190], rechts: [280, 190] }, namen = ["oben", "links", "rechts"];
    const g = s("svg", { viewBox: "0 0 340 236", width: 340, role: "img" });
    g.append(s("path", { d: "M170 58L78 176h184z", fill: "none", stroke: "var(--fach)", "stroke-width": 2.5, "stroke-linejoin": "round" }));
    namen.forEach((n, i) => { if (ecken[i] != null) g.append(svgEtikett(P[n][0], n === "oben" ? 30 : 204, ecken[i], { "font-weight": 700, "font-size": 13 })); });
    if (ecken[3]) g.append(svgEtikett(170, 142, ecken[3], { "font-size": 11.5 }));
    const mitte = { "oben-links": [94, 112, "end"], "links-oben": [94, 112, "end"], "oben-rechts": [246, 112, "start"], "rechts-oben": [246, 112, "start"], "links-rechts": [170, 226, "middle"], "rechts-links": [170, 226, "middle"] };
    for (const [k, t] of Object.entries(kanten)) if (mitte[k]) g.append(svgText(mitte[k][0], mitte[k][1], t, { "text-anchor": mitte[k][2], "font-size": 11, "font-style": "italic" }));
    return h("div", { class: "scroll" }, g);
  },
  // Kreislauf: jede Zeile ein Schritt im Uhrzeigersinn. Letzte Zeile mit "mitte:" steht im Zentrum.
  kreis(zeilen) {
    const mitte = zeilen.find((z) => /^mitte:/i.test(z.trim())), st = zeilen.filter((z) => z !== mitte), n = st.length;
    const g = s("svg", { viewBox: "0 0 340 250", width: 340, role: "img" }), R = 86, cx = 170, cy = 125;
    g.append(s("defs", null, s("marker", { id: "kpf", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, s("path", { d: "M0 0l10 5-10 5z", fill: "var(--fach)" }))));
    st.forEach((t, i) => {
      const w1 = (i / n) * 2 * Math.PI - Math.PI / 2, w2 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, lücke = 0.42;
      const p = (w, r) => [cx + r * Math.cos(w), cy + r * Math.sin(w) * 0.88];
      const [x1, y1] = p(w1 + lücke, R), [x2, y2] = p(w2 - lücke, R);
      g.append(s("path", { d: "M" + x1.toFixed(1) + " " + y1.toFixed(1) + "A" + R + " " + (R * 0.88).toFixed(1) + " 0 0 1 " + x2.toFixed(1) + " " + y2.toFixed(1), fill: "none", stroke: "var(--fach)", "stroke-width": 2.2, "marker-end": "url(#kpf)" }));
      const [x, y] = p(w1, R + 4);
      g.append(svgEtikett(x, y + 4, t.trim(), { "font-weight": 700, "font-size": 12 }));
    });
    if (mitte) g.append(svgEtikett(cx, cy + 4, mitte.replace(/^mitte:\s*/i, ""), { "font-size": 11.5 }));
    return h("div", { class: "scroll" }, g);
  },
  // Silbenbaum. Zeilen "Name: Laute" (z. B. "Onset: f", "Nukleus: ɪ", "Koda: l m"). Der erste Teil hängt links an der Silbe, die übrigen am Reim.
  silbe(zeilen) {
    const teile = zeilen.map((z) => { const i = z.indexOf(":"); return [z.slice(0, i).trim(), z.slice(i + 1).trim().split(/\s+/).filter(Boolean)]; });
    const g = s("svg", { viewBox: "0 0 340 206", width: 340, role: "img" }), L = { stroke: "currentColor", "stroke-width": 1.8, fill: "none" };
    const linie = (a, b) => g.append(s("path", { d: "M" + a[0] + " " + (a[1] + 6) + "L" + b[0] + " " + (b[1] - 14), ...L }));
    const sigma = [170, 22], onset = [78, 78], reim = [236, 78];
    g.append(svgText(sigma[0], sigma[1], "σ (Silbe)", { "font-weight": 700, "font-size": 14 }));
    const [o, ...rest] = teile;
    linie(sigma, onset); linie(sigma, reim);
    g.append(svgText(onset[0], onset[1], o[0], { "font-weight": 700 }), svgText(reim[0], reim[1], "Reim", { "font-weight": 700 }));
    const laute = (pos, ls) => { const lst = ls.length ? ls : ["–"]; lst.forEach((x, i) => { const px = pos[0] + (i - (lst.length - 1) / 2) * 30; linie(pos, [px, 184]); g.append(svgText(px, 190, x, { "font-size": 17, "font-family": "var(--font-ipa)", fill: "var(--fach)", "font-weight": 700 })); }); };
    laute([onset[0], 78], o[1]);
    rest.forEach((t, i) => {
      const pos = [reim[0] + (i - (rest.length - 1) / 2) * 96, 130];
      linie(reim, pos); g.append(svgText(pos[0], pos[1], t[0], { "font-weight": 700 })); laute(pos, t[1]);
    });
    return h("div", { class: "scroll" }, g);
  },
  // Freies Feld mit Achsen, z. B. Vokaltrapez. "x: a | b | c" und "y: oben | … | unten" beschriften die Achsen.
  // "form: trapez" zeichnet das Vokaltrapez wie in der IPA-Tabelle (FW1, Vorlesung 2, Folie 45): Die vordere Kante läuft schräg,
  // unten ist das Trapez gut halb so breit wie oben, die hintere Kante ist senkrecht.
  // Punkte: "x y Text" mit x und y von 0 bis 100. x zählt in der jeweiligen Höhe von der vorderen Kante (0) bis zur hinteren (100),
  // 50 ist also immer zentral. y: 0 = oberste, 100 = unterste Beschriftung der y-Achse.
  feld(zeilen) {
    const X0 = 104, X1 = 326, Y0 = 48, Y1 = 238, RAND = 13, SCHRAEG = 0.46;
    const g = s("svg", { viewBox: "0 0 340 " + (Y1 + RAND + 6), width: 340, role: "img" });
    let xs = [], ys = [], trapez = false; const punkte = [];
    for (const z of zeilen) {
      const t = z.trim();
      if (/^x:/i.test(t)) xs = t.slice(2).split("|").map((x) => x.trim());
      else if (/^y:/i.test(t)) ys = t.slice(2).split("|").map((x) => x.trim());
      else if (/^form:\s*trapez/i.test(t)) trapez = true;
      else { const m = t.match(/^(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(.*)$/); if (m) punkte.push([+m[1], +m[2], m[3]]); }
    }
    // Ein Trapez nur aus IPA-Vokalen zeichnet die Folie nach (vokaltrapez); die Koordinaten braucht es dann nicht.
    const zeichen = punkte.flatMap((p) => p[2].split(/\s+/)).filter(Boolean);
    if (trapez && zeichen.length && zeichen.every((z) => IPA_ORT[vokalBasis(z)])) return GRAFIK.vokaltrapez(["farbig: " + zeichen.join(" ")]);
    const py = (y) => Y0 + (y / 100) * (Y1 - Y0), links = (y) => (trapez ? X0 + (y / 100) * SCHRAEG * (X1 - X0) : X0);
    const px = (x, y) => links(y) + (x / 100) * (X1 - links(y));
    // Der Umriss hat oben und unten etwas Rand, damit Zeichen der obersten und untersten Reihe nicht auf dem Strich sitzen.
    const yo = (-RAND / (Y1 - Y0)) * 100, yu = 100 - yo;
    g.append(s("path", { d: "M" + links(yo) + " " + py(yo) + "H" + X1 + "V" + py(yu) + "H" + links(yu) + "z", fill: "none", stroke: "var(--fach)", "stroke-width": 2, "stroke-linejoin": "round" }));
    // Achse oben: die letzte Beschriftung endet an der hinteren Kante, damit sie nicht aus dem Bild ragt
    xs.forEach((t, i) => { const letzte = xs.length > 1 && i === xs.length - 1;
      g.append(svgText(letzte ? X1 + 2 : px(xs.length > 1 ? (i / (xs.length - 1)) * 100 : 50, yo), py(yo) - 9, t, { "font-size": 11, "font-weight": 700, "text-anchor": letzte ? "end" : "middle" })); });
    ys.forEach((t, i) => { const y = ys.length > 1 ? (i / (ys.length - 1)) * 100 : 50; g.append(svgText(links(y) - 10, py(y) + 4, t, { "font-size": 10.5, "text-anchor": "end", fill: "var(--tinte-2)" })); });
    for (const [x, y, t] of punkte) g.append(svgText(px(x, y), py(y) + 6, t, { "font-size": 17, "font-family": "var(--font-ipa)", fill: "var(--fach)", "font-weight": 700 }));
    return h("div", { class: "scroll" }, g);
  },
  // Vokaltrapez genau wie die IPA-Tabelle der Vorlesung (FW1, Vorlesung 2, Folie 45; ebenso Tutorium 1, Folie 23):
  // Punkte auf den Linien, links vom Punkt der ungerundete, rechts der gerundete Vokal, Zungenhöhe rechts, Zungenlage oben.
  // "farbig: iː yː ɪ …" hebt diese Vokale in der Fachfarbe hervor (Längenzeichen stehen am Platz des Grundzeichens),
  // alle anderen Zeichen der Folie bleiben grau. Ohne "farbig:" sind alle Zeichen farbig.
  vokaltrapez(zeilen) {
    const XF = 28, W = 206, Y0 = 60, STUFE = 29, LX = 264;
    const X = (t) => XF + t * W, Y = (r) => Y0 + r * STUFE;
    const g = s("svg", { viewBox: "0 0 360 256", width: 360, role: "img", class: "vokaltrapez" });
    const farbig = new Map(); let alle = true;
    for (const z of zeilen) {
      const m = z.trim().match(/^farbig:\s*(.*)$/i); if (!m) continue;
      alle = false;
      for (const v of m[1].split(/\s+/).filter(Boolean)) { const b = vokalBasis(v); if (!IPA_ORT[b]) continue; if (!farbig.has(b)) farbig.set(b, []); if (!farbig.get(b).includes(v)) farbig.get(b).push(v); }
    }
    const linie = (x1, y1, x2, y2) => g.append(s("line", { x1, y1, x2, y2, stroke: "currentColor", "stroke-width": 1.3, "stroke-linecap": "round" }));
    // Umriss und Hilfslinien wie auf der Folie: vordere Kante schräg, zentrale Linie schräg, hintere Kante senkrecht.
    linie(X(0), Y(0), X(IPA_VORNE(6)), Y(6)); linie(X(1), Y(0), X(1), Y(6)); linie(X(IPA_MITTE(0)), Y(0), X(IPA_MITTE(6)), Y(6));
    for (const r of [0, 2, 4, 6]) linie(X(IPA_VORNE(r)), Y(r), X(1), Y(r));
    const schrift = (b) => {
      const an = alle || farbig.has(b);
      return { text: alle ? b : (farbig.get(b) || [b]).join(" "), stil: { "font-family": "var(--font-ipa)", "font-size": an ? 17 : 15, "font-weight": an ? 700 : 400,
        fill: an ? "var(--fach)" : "var(--tinte-3)", stroke: "var(--blatt-2)", "stroke-width": 6, "stroke-linejoin": "round", "paint-order": "stroke" } };
    };
    for (const [b, [r, t, seite]] of Object.entries(IPA_ORT)) {
      const x = X(t), y = Y(r) + 6, { text, stil } = schrift(b);
      if (seite === "l") g.append(svgText(x - 6, y, text, { ...stil, "text-anchor": "end" }));
      else if (seite === "r") g.append(svgText(x + 6, y, text, { ...stil, "text-anchor": "start" }));
      else g.append(svgText(x, y, text, stil));
    }
    for (const [r, t] of IPA_PUNKTE) g.append(s("circle", { cx: X(t), cy: Y(r), r: 2.7, fill: "currentColor" }));
    const klein = { "font-size": 9.5, fill: "var(--tinte-3)" }, kopf = { "font-size": 9.5, "font-weight": 700, "letter-spacing": "0.08em", fill: "var(--tinte-2)" };
    g.append(svgText(X(IPA_MITTE(0)), 12, "ZUNGENLAGE", kopf), svgText(LX, 12, "ZUNGENHÖHE", { ...kopf, "text-anchor": "start" }));
    [["vorne", "(front)", X(0) - 14, "start"], ["zentral", "(central)", X(IPA_MITTE(0)), "middle"], ["hinten", "(back)", X(1), "middle"]].forEach(([de, en, x, a]) =>
      g.append(svgText(x, 27, de, { "font-size": 12, "font-weight": 700, "text-anchor": a }), svgText(x, 39, en, { ...klein, "text-anchor": a })));
    IPA_HOEHE.forEach(([de, en], r) => {
      g.append(svgText(LX, Y(r) + 4, de, { "font-size": 11.5, "text-anchor": "start", fill: "var(--tinte-2)" }));
      if (en) g.append(svgText(LX, Y(r) + 15, en, { ...klein, "text-anchor": "start" }));
    });
    return h("div", { class: "scroll" }, g);
  },
};
// Lage der Vokale im Trapez, am Bild von Folie 45 abgemessen. Zeile r: 0 hoch … 6 tief. t: Anteil der oberen Kante,
// von der vorderen oberen Ecke (0) bis zur hinteren Kante (1). Seite: l = links vom Punkt, r = rechts vom Punkt, m = frei.
const IPA_VORNE = (r) => (0.464 * r) / 6, IPA_MITTE = (r) => 0.469 + 0.0525 * r;
const IPA_PUNKTE = [[0, IPA_VORNE(0)], [0, IPA_MITTE(0)], [0, 1], [2, IPA_VORNE(2)], [2, IPA_MITTE(2)], [2, 1], [4, IPA_VORNE(4)], [4, IPA_MITTE(4)], [4, 1], [6, IPA_VORNE(6)], [6, 1]];
const IPA_ORT = (() => {
  const o = {}, paar = (r, t, a, b) => { o[a] = [r, t, "l"]; o[b] = [r, t, "r"]; };
  paar(0, IPA_VORNE(0), "i", "y"); paar(0, IPA_MITTE(0), "ɨ", "ʉ"); paar(0, 1, "ɯ", "u");
  paar(2, IPA_VORNE(2), "e", "ø"); paar(2, IPA_MITTE(2), "ɘ", "ɵ"); paar(2, 1, "ɤ", "o");
  paar(4, IPA_VORNE(4), "ɛ", "œ"); paar(4, IPA_MITTE(4), "ɜ", "ɞ"); paar(4, 1, "ʌ", "ɔ");
  paar(6, IPA_VORNE(6), "a", "ɶ"); paar(6, 1, "ɑ", "ɒ");
  for (const [r, t, z] of [[1, 0.196, "ɪ"], [1, 0.275, "ʏ"], [1, 0.826, "ʊ"], [3, 0.621, "ə"], [5, 0.29, "æ"], [5, 0.71, "ɐ"]]) o[z] = [r, t, "m"];
  return o;
})();
const IPA_HOEHE = [["hoch", "(close)"], ["halbhoch"], ["obermittelhoch", "(close-mid)"], ["mittel"], ["untermittelhoch", "(open-mid)"], ["halbtief"], ["tief", "(open)"]];
// Grundzeichen eines Vokals: ohne Längen- und Halblängenzeichen, auch wenn statt ː ein Doppelpunkt getippt wurde.
const vokalBasis = (v) => String(v).replace(/[ːˑ:]/g, "").replace(/^\[|\]$/g, "");
function grafik(typ, titel, zeilen) {
  const bau = GRAFIK[typ]; if (!bau) return null;
  let inhalt; try { inhalt = bau(zeilen.filter((z) => z.trim())); } catch (e) { return null; }
  const svg = inhalt.querySelector && inhalt.querySelector("svg"); if (svg && titel) svg.setAttribute("aria-label", titel);
  return h("figure", { class: "grafik" }, inhalt, titel ? inline(titel, "figcaption") : null);
}
// Eine Grafik aus einem Block-Text (":::typ Titel\n…\n:::" oder ohne Zäune "typ Titel\n…").
function grafikAusText(text) {
  const z = text.replace(/^:::/, "").replace(/\n:::\s*$/, "").split("\n"), kopf = z.shift().trim().match(/^(\S+)\s*(.*)$/);
  return kopf ? grafik(kopf[1], kopf[2], z) : null;
}
function md(text) {
  const box = h("div", { class: "md" });
  const zeilen = text.split("\n");
  let stack = [], tabelle = null, kopf = false;
  for (let n = 0; n < zeilen.length; n++) {
    const zeile = zeilen[n].replace(/\s+$/, ""), t = zeile.trim();
    if (!t) { tabelle = null; continue; }
    if (t.startsWith(":::")) {
      const m = t.slice(3).trim().match(/^(\S+)\s*(.*)$/), inhalt = [];
      for (n++; n < zeilen.length && zeilen[n].trim() !== ":::"; n++) inhalt.push(zeilen[n]);
      const g = m && grafik(m[1], m[2], inhalt); if (g) box.append(g);
      stack = []; tabelle = null; continue;
    }
    if (t.startsWith("### ")) { box.append(inline(t.slice(4), "h2")); stack = []; tabelle = null; continue; } // h2: folgt auf die h1 der Seite
    if (t.startsWith("|")) {
      if (/^\|[\s:|-]+\|$/.test(t)) continue;
      if (!tabelle) { tabelle = h("table"); kopf = true; (stack.length && stack[stack.length - 1].li ? stack[stack.length - 1].li : box).append(h("div", { class: "tabwrap" }, tabelle)); }
      const tr = h("tr");
      for (const z of t.replace(/^\|/, "").replace(/\|$/, "").split("|")) tr.append(inline(z.trim(), kopf ? "th" : "td"));
      tabelle.append(tr); kopf = false;
      continue;
    }
    tabelle = null;
    const m = zeile.match(/^(\s*)(?:[-*]|(\d+)\.)\s+(.*)$/);
    if (m) {
      const einzug = m[1].length;
      while (stack.length && stack[stack.length - 1].einzug > einzug) stack.pop();
      let oben = stack[stack.length - 1];
      if (!oben || oben.einzug < einzug) {
        const liste = h(m[2] ? "ol" : "ul");
        (oben && oben.li ? oben.li : box).append(liste);
        oben = { liste, einzug, li: null }; stack.push(oben);
      }
      const li = inline(m[3], "li"); oben.liste.append(li); oben.li = li;
      continue;
    }
    stack = [];
    box.append(inline(t, "p"));
  }
  return box;
}

// Folienangaben in Recaps ausschreiben: "(F12–14)" wird zu "(Folie 12–14)", "(F20, F36)" zu "(Folie 20, Folie 36)".
const folienAusschreiben = (text) => String(text || "").replace(/\bF(\d+(?:[–-]\d+)?)\b/g, "Folie $1");
