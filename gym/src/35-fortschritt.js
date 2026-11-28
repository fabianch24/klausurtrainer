/* ---------- Fortschritt: Überblick (Woche, Muskeln, Kraft, Körpergewicht, Rekorde) und Verlauf ---------- */
const TAG = 86400000;
const svgEl = (tag, a, txt) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(a || {})) e.setAttribute(k, v); if (txt != null) e.textContent = txt; return e; };
// Montag der Woche, mittags gerechnet (sicher bei der Zeitumstellung)
function montag(t) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const tagSchluessel = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function serieWochen() { // Wochen am Stück mit mindestens einem Training, die laufende Woche zählt, sobald trainiert wurde
  const wochen = new Set(trainingsNeu().map((tr) => tagSchluessel(montag(tr.start)))), d = montag(jetzt());
  if (!wochen.has(tagSchluessel(d))) d.setDate(d.getDate() - 7);
  let n = 0; while (wochen.has(tagSchluessel(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
// Sätze pro Muskel ab einem Zeitpunkt: Hauptmuskel 1, Hilfsmuskel 0,5
function saetzeProMuskel(ab) {
  const n = Object.fromEntries(MUSKELN.map(([k]) => [k, 0])), quellen = {};
  for (const tr of trainingsNeu()) if (tr.start >= ab) for (const x of tr.uebungen) {
    const z = tr.mobility ? 0 : x.saetze.filter(zaehlt).length; if (!z) continue; // Mobility zählt nicht zu den Sätzen pro Muskel (ab 3.3)
    const m = muskelnVon(x.u), name = uebung(x.u).name;
    for (const k of m.haupt) { n[k] += z; (quellen[k] = quellen[k] || new Set()).add(name); }
    for (const k of m.hilf) { n[k] += z / 2; (quellen[k] = quellen[k] || new Set()).add(name); }
  }
  return { n, quellen };
}
function muskelBalken(n, quellen) {
  // Richtwert je Muskel als Band (ab 2.3, Fabian: „für verschiedene Muskelgruppen ist eine andere Zahl an Sätzen sinnvoll“)
  const max = Math.max(22, ...Object.values(n));
  return h("div", { class: "muskel-liste", "data-k": "muskel-balken" }, MUSKELN.map(([k, name]) => { const [a, b] = RICHTWERT[k] || [10, 20];
    return h("div", { class: "muskel-zeile", "data-k": "muskel-" + k, title: (quellen[k] ? [...quellen[k]].join(", ") + ". " : "") + "Richtwert " + a + " bis " + b + " Sätze pro Woche" },
      h("span", { class: "klein" }, name),
      h("span", { class: "balken" }, h("i", { style: "width:" + Math.min(100, (n[k] / max) * 100).toFixed(1) + "%" }), h("b", { class: "band", style: "left:" + (a / max * 100).toFixed(1) + "%;width:" + ((b - a) / max * 100).toFixed(1) + "%" })),
      h("span", { class: "klein zahl" }, h("span", { class: "fett" }, kgText(Math.round(n[k] * 2) / 2)), h("span", { class: "leise" }, " / " + a + "–" + b))); }),
    h("p", { class: "mini leise" }, "Striche: Richtwert pro Woche aus Studien (meist 10 bis 20 Sätze, Schoenfeld 2017, Baz-Valle 2022). Hilfsmuskeln zählen halb."));
}
function wochenVerlauf(anzahl) {
  const d = montag(jetzt()), wochen = [];
  for (let i = 0; i < anzahl; i++) { const s = new Date(d); s.setHours(0, 0, 0, 0); wochen.unshift({ start: s.getTime(), saetze: 0 }); d.setDate(d.getDate() - 7); }
  for (const tr of trainingsNeu()) { const w = [...wochen].reverse().find((x) => tr.start >= x.start); if (w && !tr.mobility) for (const x of tr.uebungen) w.saetze += x.saetze.filter(zaehlt).length; }
  return wochen;
}
function saeulen(daten) {
  const B = 340, H = 150, l = 6, u = 22, o = 18, n = daten.length, max = Math.max(1, ...daten.map((d) => d.saetze)), b = (B - 2 * l) / n;
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "saeulen", role: "img", "aria-label": "Arbeitssätze pro Woche: " + daten.map((d) => d.saetze).join(", ") });
  daten.forEach((d, i) => {
    const hoch = (d.saetze / max) * (H - o - u), x = l + i * b + b * 0.18, w = b * 0.64;
    svg.append(svgEl("rect", { x: x.toFixed(1), y: (H - u - Math.max(hoch, 2)).toFixed(1), width: w.toFixed(1), height: Math.max(hoch, 2).toFixed(1), rx: 5, class: "saeule" + (i === n - 1 ? " jetzt" : "") }));
    if (d.saetze) svg.append(svgEl("text", { x: (x + w / 2).toFixed(1), y: (H - u - hoch - 5).toFixed(1), "text-anchor": "middle", class: "wert-klein" }, d.saetze));
    svg.append(svgEl("text", { x: (x + w / 2).toFixed(1), y: H - 6, "text-anchor": "middle", class: "achse" }, new Date(d.start).toLocaleDateString("de-DE", { day: "numeric", month: "numeric" })));
  });
  return svg;
}
// Kleine Kurve ohne Achsen
function funkel(werte, klasse) {
  const B = 120, H = 36, min = Math.min(...werte), max = Math.max(...werte), sp = max - min || 1;
  const pfad = werte.map((v, i) => (i ? "L" : "M") + ((i / Math.max(1, werte.length - 1)) * (B - 4) + 2).toFixed(1) + " " + (H - 3 - ((v - min) / sp) * (H - 6)).toFixed(1)).join(" ");
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "funkel " + (klasse || ""), "aria-hidden": "true" }); svg.append(svgEl("path", { d: pfad })); return svg;
}
function kraftKurven() {
  const ab = jetzt() - 90 * TAG, anzahl = {};
  for (const tr of trainingsNeu()) if (tr.start >= ab) for (const x of tr.uebungen) if (x.saetze.some(zaehlt)) anzahl[x.u] = (anzahl[x.u] || 0) + 1;
  return Object.entries(anzahl).sort((a, b) => b[1] - a[1]).map(([u]) => [u, verlaufUebung(u).filter((p) => p.t >= ab)]).filter(([, v]) => v.length >= 2).slice(0, 4);
}
// Körpergewicht: geglätteter Verlauf, der Schwankungen durch Wasser und Essen abfedert (wie die Trendlinie in MacroFactor)
function gewichtTrend(liste) {
  let t = null, zuletzt = null;
  return liste.map((e) => { if (t == null) t = e.kg; else { const a = 1 - Math.exp(-Math.max(0.5, (e.datum - zuletzt) / TAG) / 10); t += a * (e.kg - t); } zuletzt = e.datum; return { ...e, trend: t }; });
}
const gewichte = () => lebend(S.db.koerper || {}).filter((e) => e.kg > 0).sort((a, b) => a.datum - b.datum);
function gewichtEintragen(wert) {
  const kg = zahl(wert); if (!(kg >= 20 && kg <= 400)) { S.hinweis = "Bitte ein Gewicht zwischen 20 und 400 kg eintragen."; return render(); }
  const d = new Date(); d.setHours(12, 0, 0, 0); const id = "kg-" + tagSchluessel(d);
  S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), kg }; sichern(); S.hinweis = kgText(kg) + " kg für heute eingetragen."; render();
}
function gewichtKurve(daten) {
  const B = 340, H = 150, l = 40, r = 12, o = 12, u = 24, werte = daten.flatMap((d) => [d.kg, d.trend]), min = Math.min(...werte) - 0.5, max = Math.max(...werte) + 0.5, t0 = daten[0].datum, t1 = daten[daten.length - 1].datum;
  const x = (t) => l + (t1 === t0 ? (B - l - r) / 2 : ((t - t0) / (t1 - t0)) * (B - l - r)), y = (v) => o + (1 - (v - min) / (max - min)) * (H - o - u);
  const svg = svgEl("svg", { viewBox: "0 0 " + B + " " + H, class: "kurve", role: "img", "aria-label": "Körpergewicht, geglättet " + kgText(Math.round(daten[daten.length - 1].trend * 10) / 10) + " kg" });
  for (const v of [min + 0.5, (min + max) / 2, max - 0.5]) svg.append(svgEl("line", { x1: l, x2: B - r, y1: y(v).toFixed(1), y2: y(v).toFixed(1), class: "gitter" }), svgEl("text", { x: l - 6, y: (y(v) + 4).toFixed(1), "text-anchor": "end", class: "achse" }, kgText(Math.round(v * 10) / 10)));
  for (const d of daten) svg.append(svgEl("circle", { cx: x(d.datum).toFixed(1), cy: y(d.kg).toFixed(1), r: 2.6, class: "punkt-roh" }));
  svg.append(svgEl("path", { d: daten.map((d, i) => (i ? "L" : "M") + x(d.datum).toFixed(1) + " " + y(d.trend).toFixed(1)).join(" "), class: "linie" }));
  svg.append(svgEl("text", { x: l, y: H - 6, class: "achse" }, datumText(t0)), svgEl("text", { x: B - r, y: H - 6, "text-anchor": "end", class: "achse" }, datumText(t1)));
  return svg;
}
function viewFortschritt() {
  const teil = S.ansicht === "verlauf" ? "verlauf" : S.para.teil || "ueberblick";
  const kopf = h("header", { class: "kopf" }, h("h1", null, "Fortschritt"),
    h("div", { class: "segment", role: "group", "aria-label": "Ansicht" }, [["ueberblick", "Überblick"], ["verlauf", "Verlauf"], ["freunde", "Freunde"]].map(([k, t]) => h("button", { type: "button", "data-k": "fs-" + k, "aria-pressed": teil === k ? "true" : "false", onclick: () => zeige(k === "verlauf" ? "verlauf" : "fortschritt", { teil: k }) }, t))));
  if (teil === "verlauf") return [kopf, viewVerlauf()];
  if (teil === "freunde") return [kopf, ...viewFreunde()];
  const alle = trainingsNeu(), wochenBeginn = montag(jetzt()).setHours(0, 0, 0, 0), dieseWoche = alle.filter((tr) => tr.start >= wochenBeginn).length;
  const rekorde30 = alle.filter((tr) => tr.start >= jetzt() - 30 * TAG).flatMap((tr) => tr.uebungen.flatMap((x) => x.saetze.filter((s) => s.rekord).map((s) => ({ tr, x, s }))));
  const { n, quellen } = saetzeProMuskel(jetzt() - 7 * TAG), kurven = kraftKurven(), kg = gewichtTrend(gewichte());
  const eingabe = h("input", { class: "zahl-eingabe gewicht-eingabe", inputmode: "decimal", "data-k": "gewicht", placeholder: kg.length ? kgText(kg[kg.length - 1].kg) : "kg", "aria-label": "Körpergewicht heute in Kilogramm" });
  const letzt = kg[kg.length - 1], diff = kg.length > 1 ? Math.round((letzt.trend - kg[0].trend) * 10) / 10 : 0;
  return [kopf,
    h("div", { class: "kennzahlen" }, [[dieseWoche, dieseWoche === 1 ? "Training diese Woche" : "Trainings diese Woche"], [serieWochen(), "Wochen in Folge"], [rekorde30.length, "Rekorde in 30 Tagen"]].map(([z, t]) => h("div", { class: "kennzahl" }, h("strong", null, z), h("span", null, t)))),
    alle.length ? null : leer("Sobald du dein erstes Training beendest, siehst du hier deine Woche, deine Muskeln und deine Kraftkurven."),
    h("section", { class: "karte stapel" }, h("h2", null, "Arbeitssätze pro Woche"), saeulen(wochenVerlauf(8))),
    h("section", { class: "karte stapel" }, h("h2", null, "Sätze pro Muskel"), h("p", { class: "klein leise" }, "Letzte 7 Tage. Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben. Die Linie markiert 10 Sätze."),
      muskelBalken(n, quellen), h("button", { type: "button", class: "text-knopf links", "data-k": "fs-volumen", onclick: () => zeige("studien", { thema: "volumen" }) }, ic("buch"), "Was Studien zum Trainingsvolumen sagen")),
    kurven.length ? h("section", { class: "karte stapel" }, h("h2", null, "Kraft"), h("p", { class: "klein leise" }, "Geschätztes Maximum für eine Wiederholung, letzte 90 Tage."),
      kurven.map(([u, v]) => { const a = v[0].e1rm, b = v[v.length - 1].e1rm, d = Math.round((b - a) * 2) / 2;
        return h("button", { type: "button", class: "zeile kraft-zeile", "data-k": "kraft-" + u, onclick: () => zeige("uebung", { id: u }) }, h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, uebung(u).name),
          h("span", { class: "klein leise" }, kgText(Math.round(b * 2) / 2) + " kg" + (d ? ", " + (d > 0 ? "+" : "") + kgText(d) + " kg" : ""))), funkel(v.map((p) => p.e1rm), d >= 0 ? "hoch" : "runter")); })) : null,
    h("section", { class: "karte stapel" }, h("h2", null, "Körpergewicht"),
      letzt ? h("p", { class: "leise", "data-k": "gewicht-trend" }, "Geglättet " + kgText(Math.round(letzt.trend * 10) / 10) + " kg" + (kg.length > 1 ? ", seit " + datumText(kg[0].datum) + " " + (diff >= 0 ? "+" : "") + kgText(diff) + " kg" : ""))
        : h("p", { class: "klein leise" }, "Trag dein Gewicht ab und zu morgens ein. Die geglättete Linie zeigt den Trend, auch wenn die Waage von Tag zu Tag schwankt."),
      kg.length >= 2 ? gewichtKurve(kg.slice(-60)) : null,
      h("div", { class: "zeile" }, eingabe, knopf("Eintragen", () => gewichtEintragen(eingabe.value), "gewicht-eintragen", "klein haupt"))),
    rekorde30.length ? h("section", { class: "karte stapel" }, h("h2", null, "Neue Rekorde"), h("ul", { class: "verlauf-liste" }, rekorde30.slice(0, 8).map(({ tr, x, s }) => h("li", null, h("span", { class: "gold" }, ic("pokal")), " " + uebung(x.u).name + ", " + kgText(s.kg) + " kg × " + s.wdh + ", " + datumText(tr.start))))) : null];
}
