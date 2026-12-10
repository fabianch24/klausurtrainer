/* ---------- Kleine Extras (ab 5.76) ----------
   - Neu-Karte: zeigt einmal je Neuerungsstand, was dazugekommen ist, mit Knöpfen zum Ausprobieren (localStorage „kt-neu“).
   - Alles Fällige: eine Wiederholung über alle Prüfungen (verschachteltes Üben, „interleaving“), wenn mehr als eine Prüfung Fälliges hat.
   - Wochenrückblick unter Erfolge: diese Woche gegen letzte Woche (XP, Lerntage, Lektionen, Karten, richtige Aufgaben, Trefferquote). */
const NEU_STAND = "5.80";
function neuKarte() {
  if (ls.get("kt-neu", null) === NEU_STAND) return null;
  const p = aktivePruefung(), weg = () => { ls.set("kt-neu", NEU_STAND); render(); };
  const punkt = (icon, titel, text, aktion) => h("div", { class: "neu-punkt" }, h("span", { class: "neu-ic" }, ic(icon)),
    h("div", { class: "stapel dehn", style: "gap:1px;min-width:0" }, h("strong", { class: "klein" }, titel), h("span", { class: "mini leise" }, text)), aktion || null);
  const los = (k, onclick) => h("button", { class: "neu-los", "data-k": k, onclick: () => { ls.set("kt-neu", NEU_STAND); onclick(); }, "aria-label": "Ausprobieren" }, ic("pfeil-r"));
  return h("section", { class: "blatt stapel neu-karte", "data-k": "neu-karte" },
    h("div", { class: "zeile", style: "justify-content:space-between;gap:8px" }, h("span", { class: "label neu-label" }, ic("stern"), "Neu in der App"),
      h("button", { class: "neu-zu", "data-k": "neu-weg", onclick: weg, "aria-label": "Ausblenden" }, ic("x"))),
    punkt("ziel", "Klausurplan", "Klausurreife in Prozent und dein Pensum pro Tag, auf jeder Prüfungsseite.", p ? los("neu-plan", () => geh("pruefung", { pid: p.id })) : null),
    punkt("blitz", "Blitzrunde und Begriffe-Sprint", "Zwei schnelle Spiele auf jeder Prüfungsseite, mit Bestwert und zwei neuen Stempeln.", p ? los("neu-blitz", () => geh("blitz", { pid: p.id })) : null),
    punkt("lupe", "Im Stoff suchen", "Jeden Begriff in allen Vorlesungen finden.", los("neu-suche", () => geh("suche"))),
    punkt("ton", "Überblick vorlesen", "Jeder Überblick lässt sich anhören, zum Beispiel im Auto.", null),
    punkt("kalender", "Lernkalender, Wochenrückblick, Testverlauf", "Unter Erfolge und beim Test: wie du dich entwickelst.", los("neu-erfolge", () => geh("erfolge"))));
}

/* Alles Fällige über alle Prüfungen */
function allesFaellig() {
  const ps = (S.index.pruefungen || []).filter((p) => modsVon(p).length && (p.ohneKlausur || bisText(p.datum) !== "vorbei"));
  const je = ps.map((p) => ({ p, st: standPruefung(p) })).filter((x) => x.st.faellig > 0);
  return { je, n: je.reduce((a, x) => a + x.st.faellig, 0) };
}
function starteAllesFaellig(pid) {
  const { je } = allesFaellig(); if (!je.length) return;
  // gleichmäßig aus allen Prüfungen, höchstens 24 Schritte, gut gemischt
  const proP = Math.max(4, Math.ceil(24 / je.length)), ids = [];
  for (const { st } of je) ids.push(...[...shuffle(st.fOffen), ...shuffle(st.kFaellig), ...shuffle(st.fFaellig)].slice(0, proP));
  starteLektion({ pid: pid || je[0].p.id, titel: "Alles Fällige", art: "wdh", unter: je.map((x) => x.p.kurz).join(" · "), schritte: shuffle(ids).slice(0, 24).map((id) => schritt(id)) });
}

/* Wochenrückblick */
function wochenWerte(montag) {
  const tage = Array.from({ length: 7 }, (_, i) => tagDanach(montag, i)), heute = heuteKey();
  const summe = (feld) => tage.reduce((a, d) => a + (d <= heute ? tagSumme(d, feld) : 0), 0);
  const von = keyZuMs(montag) - 12 * 3600000, bis = von + 7 * TAG;
  const vl = S.prog.verlauf.filter((v) => v.ts >= von && v.ts < bis), r = vl.reduce((a, v) => a + (v.r || 0), 0), n = vl.reduce((a, v) => a + (v.n || 0), 0);
  return { xp: summe("x"), zeit: Math.round(summe("z") / 60), tage: tage.filter((d) => d <= heute && tagSumme(d) >= SERIE_MIN).length, lekt: summe("l"), karten: summe("k"), aufgaben: summe("f"), quote: n ? Math.round((100 * r) / n) : null };
}
function wochenRueckblick() {
  const heute = heuteKey(), wt = (new Date(jetzt()).getDay() + 6) % 7, montag = tagDanach(heute, -wt);
  const a = wochenWerte(montag), b = wochenWerte(tagDanach(montag, -7));
  if (!a.xp && !b.xp) return null;
  const zeile = (name, x, y, einheit) => {
    const diff = x == null || y == null ? null : x - y;
    return h("div", { class: "wr-zeile" }, h("span", { class: "klein" }, name), h("strong", { class: "wr-wert" }, x == null ? "–" : x + (einheit || "")),
      h("span", { class: "mini wr-diff " + (diff > 0 ? "hoch" : diff < 0 ? "runter" : "gleich") }, diff == null ? "" : diff > 0 ? "▲ " + diff + (einheit || "") : diff < 0 ? "▼ " + Math.abs(diff) + (einheit || "") : "="));
  };
  const lob = a.xp > b.xp ? "Stärker als letzte Woche." : a.xp === b.xp ? "Genau wie letzte Woche." : wt < 6 ? "Die Woche läuft noch. " + (b.xp - a.xp) + " XP bis zum Stand der letzten Woche." : "Etwas weniger als letzte Woche.";
  return h("section", { class: "blatt stapel wochen-rueckblick", "data-k": "wochenrueckblick" },
    h("div", { class: "zeile", style: "justify-content:space-between" }, h("h2", null, "Diese Woche"), h("span", { class: "klein leise" }, "im Vergleich zur letzten")),
    h("p", { class: "klein leise", style: "margin:0" }, lob),
    h("div", { class: "wr-liste" }, zeile("XP", a.xp, b.xp), a.zeit || b.zeit ? zeile("Lernzeit", a.zeit, b.zeit, " min") : null, zeile("Lerntage", a.tage, b.tage), zeile("Lektionen", a.lekt, b.lekt), zeile("Kartenabrufe", a.karten, b.karten), zeile("Richtige Aufgaben", a.aufgaben, b.aufgaben), zeile("Trefferquote", a.quote, b.quote, " %")));
}

/* Testverlauf (ab 5.77): die letzten Tests und Probeklausuren dieser Prüfung als Säulen, mit Bestwert und Trend */
const testErgebnisse = (p) => S.prog.verlauf.filter((v) => v.p === p.id && v.modus === "klausur" && v.n).slice(0, 10).reverse();
function testVerlauf(p) {
  const t = testErgebnisse(p); if (!t.length) return null;
  const werte = t.map((v) => proz(v.r, v.n)), best = Math.max(...werte), letzte = werte[werte.length - 1];
  const trend = werte.length >= 2 ? letzte - werte[werte.length - 2] : null;
  return h("section", { class: "blatt stapel testverlauf", "data-k": "testverlauf" },
    h("div", { class: "zeile", style: "justify-content:space-between" }, h("h2", null, "Deine Tests"),
      h("span", { class: "klein leise" }, "Bestwert " + best + " %" + (trend == null ? "" : trend > 0 ? " · ▲ " + trend : trend < 0 ? " · ▼ " + Math.abs(trend) : " · ="))),
    h("div", { class: "tv-saeulen", style: "--n:" + Math.max(5, t.length), role: "img", "aria-label": "Ergebnisse der letzten Tests: " + werte.join(", ") + " Prozent" },
      h("div", { class: "tv-linie", style: "bottom:42.5%" }, h("span", null, "50 %")),
      t.map((v, i) => { const s = h("div", { class: "tv-saeule" + (werte[i] >= 80 ? " gut" : werte[i] < 50 ? " schwach" : "") }, h("span", { class: "tv-wert" }, werte[i]), h("i")); s.lastChild.style.height = Math.max(3, Math.round(werte[i] * 0.85)) + "%"; return s; })),
    h("div", { class: "tv-achse", style: "--n:" + Math.max(5, t.length), "aria-hidden": "true" }, t.map((v) => h("span", null, v.datum.slice(0, 6)))),
    h("p", { class: "mini leise", style: "margin:0" }, letzte >= 80 ? "Stark! So kann die Klausur kommen." : letzte >= 50 ? "Solide. Die Baustellen auf der Prüfungsseite zeigen, was noch fehlt." : "Noch wackelig. Erst die Baustellen üben, dann wieder testen."));
}

/* Überblick vorlesen (ab 5.78, Fabian hört gern im Auto): Recap als gesprochener Text, ohne Grafiken und Folienangaben.
   Nutzt die Sprachausgabe aus 88-stimme.js (Vorlesen, auf Apple-Geräten auch „Als Audio“ über die Kurzbefehle-App). */
function recapSprechtext(v) {
  return String(v.recap || "")
    .replace(/^:::\s*[a-z]+\s*(.*)\n[\s\S]*?\n:::\s*$/gm, (m, titel) => (titel ? "Grafik: " + titel.trim() + "." : ""))
    .replace(/\s*\((?:F|Folien?\s*)\d+[^)]*\)/g, "")
    .replace(/\bF(\d+)\b/g, "Folie $1");
}
const RECAP_STIMME = {};
function recapStimmeN(m, nr, v) { const key = m.id + "|" + nr; return (RECAP_STIMME[key] = RECAP_STIMME[key] || { recap: key, t: "" }), (RECAP_STIMME[key].t = v.titel + ".\n" + recapSprechtext(v)), RECAP_STIMME[key]; }
function recapStimmeKnoepfe(m, nr, v) {
  if (!v.recap || !(stimmeKannVorlesen() || stimmeApple())) return null;
  const n = recapStimmeN(m, nr, v), an = S.stimme.n === n;
  const minuten = Math.max(1, Math.round(stimmeText(n.t).split(/\s+/).length / 150));
  return h("div", { class: "recap-stimme", "data-k": "recap-stimme" },
    stimmeKannVorlesen() ? h("button", { class: "knopf klein zweit", "data-k": "recap-vorlesen", "aria-pressed": an ? "true" : "false", onclick: () => { stimmeVorlesen(n); recapStimmeZeichnen(); } }, ic(an ? "stopp" : "ton"), an ? "Stopp" : "Vorlesen") : null,
    stimmeApple() ? h("button", { class: "knopf klein zweit", "data-k": "recap-audio", onclick: () => stimmeAudio(n) }, ic("kopfhoerer"), "Als Audio") : null,
    h("span", { class: "mini leise" }, "etwa " + minuten + " Min. zum Anhören"));
}
function recapStimmeZeichnen() {
  const alt = $app.querySelector('[data-k="recap-stimme"]'), a = S.ansicht || {};
  if (!alt || a.name !== "recap") return;
  const m = S.module[a.mid], E = m && S.einheiten[m.id].find((x) => x.nr === a.nr);
  const neu = E && recapStimmeKnoepfe(m, a.nr, E.v); if (neu) alt.replaceWith(neu);
}
