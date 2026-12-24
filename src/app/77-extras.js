/* ---------- Kleine Extras (ab 5.76) ----------
   - Neu-Karte: ein kurzer Hinweis je Neuerungsstand, bis man ihn schließt (localStorage „kt-neu“).
   - Alles Fällige: eine Wiederholung über alle Prüfungen (verschachteltes Üben, „interleaving“), wenn mehr als eine Prüfung Fälliges hat.
   - Wochenrückblick unter Erfolge: diese Woche gegen letzte Woche (XP, Lerntage, Lektionen, Karten, richtige Aufgaben, Trefferquote). */
const NEU_STAND = "7.0";
function neuKarte() {
  if (ls.get("kt-neu", null) === NEU_STAND) return null;
  return h("div", { class: "streifen", "data-k": "neu-karte" }, h("span", { class: "dehn" }, h("strong", null, "Neu: "), "Halte ein Fach oder eine Vorlesung gedrückt oder tippe auf die drei Punkte."),
    h("button", { type: "button", class: "rund", "data-k": "neu-weg", "aria-label": "Ausblenden", onclick: () => { ls.set("kt-neu", NEU_STAND); render(); } }, ic("x")));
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
  return { xp: summe("x"), zeit: Math.round(summe("z") / 60), tage: tage.filter((d) => d <= heute && tagSumme(d) >= SERIE_MIN).length, lekt: summe("l"), karten: summe("k"), aufgaben: summe("f"), quote: n ? Math.round((100 * r) / n) : null, fokus: tage.reduce((a, d) => a + ((ls.get("kt-fokus-runden", {}) || {})[d] || 0), 0) };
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
    h("div", { class: "wr-liste" }, zeile("XP", a.xp, b.xp), a.zeit || b.zeit ? zeile("Lernzeit", a.zeit, b.zeit, " min") : null, a.fokus || b.fokus ? zeile("Fokus-Runden", a.fokus, b.fokus) : null, zeile("Lerntage", a.tage, b.tage), zeile("Lektionen", a.lekt, b.lekt), zeile("Kartenabrufe", a.karten, b.karten), zeile("Richtige Aufgaben", a.aufgaben, b.aufgaben), zeile("Trefferquote", a.quote, b.quote, " %")));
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
  if (!v.recap) return null;
  if (!(stimmeKannVorlesen() || stimmeApple())) return null;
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

/* Tastenkürzel (ab 5.85): „?“ zeigt alle Kürzel für Lektion, Test und Spiele (am Computer). */
function zeigeTasten() {
  if (document.querySelector(".tasten-hilfe")) return;
  const vorher = document.activeElement;
  const zu = () => { el.remove(); document.removeEventListener("keydown", taste, true); if (vorher && vorher.focus) vorher.focus({ preventScroll: true }); };
  const taste = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === "?") { e.preventDefault(); e.stopPropagation(); zu(); } };
  const zeile = (tasten, was) => h("div", { class: "tasten-zeile" }, h("span", { class: "tasten" }, tasten.map((t) => h("kbd", null, t))), h("span", { class: "klein" }, was));
  const gruppe = (titel, ...zeilen) => h("div", { class: "stapel", style: "gap:6px" }, h("span", { class: "label" }, titel), zeilen);
  const ok = h("button", { class: "knopf breit", "data-k": "tasten-ok", onclick: zu }, "Schließen");
  const el = h("div", { class: "levelup tasten-hilfe", role: "dialog", "aria-modal": "true", "aria-labelledby": "tasten-titel", onclick: (e) => { if (e.target === el) zu(); } },
    h("div", { class: "levelup-karte stapel", style: "gap:12px;text-align:left" }, h("h2", { id: "tasten-titel" }, "Tastenkürzel"),
      gruppe("Lektion", zeile(["Leertaste", "Enter"], "Karte aufdecken, Antworten zeigen"), zeile(["1", "2", "3"], "Karte bewerten, Antwort wählen"), zeile(["W", "F"], "Wahr oder falsch"), zeile(["Enter"], "Prüfen und weiter"), zeile(["M"], "Aufgabe merken")),
      gruppe("Test", zeile(["1", "…", "6"], "Antwort wählen"), zeile(["←", "→"], "Vorige oder nächste Aufgabe")),
      gruppe("Blitzrunde", zeile(["→", "W"], "Wahr"), zeile(["←", "F"], "Falsch")),
      gruppe("Überall", zeile(["?"], "Diese Hilfe")),
      ok));
  document.body.append(el); document.addEventListener("keydown", taste, true);
  ok.focus({ preventScroll: true });
}
document.addEventListener("keydown", (e) => {
  const t = e.target;
  if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) || (t && t.isContentEditable)) return;
  e.preventDefault(); zeigeTasten();
});

/* Meilensteine der Klausurreife (ab 5.85): 25, 50, 75 und 90 % werden einmal gefeiert. Beim ersten Mal wird nur der Stand gemerkt. */
const REIFE_STUFEN = [25, 50, 75, 90];
function reifeMeilenstein(p, reife) {
  const alle = ls.get("kt-reife", {}) || {}, stufe = REIFE_STUFEN.filter((x) => reife >= x).pop() || 0;
  if (!(p.id in alle)) { alle[p.id] = stufe; ls.set("kt-reife", alle); return; }
  if (stufe > alle[p.id]) {
    alle[p.id] = stufe; ls.set("kt-reife", alle);
    setTimeout(() => { toast("Klausurreife " + p.kurz + ": " + stufe + " % erreicht!"); konfetti(); ton("level"); }, 350);
  }
}

/* Lernstand sichern (ab 5.87): eine JSON-Datei mit Lernstand, Verlauf, Profil und den Spiel-Bestwerten dieses Browsers.
   Nur zum Aufbewahren; Einspielen geht bewusst nicht von selbst (das würde den Stand auf allen Geräten überschreiben). */
function lernstandDaten() {
  return { app: "Fabians Klausurtrainer", art: "Lernstand", stand: new Date(jetzt()).toISOString(), prog: S.prog, profil: S.profil,
    browser: { blitz: ls.get("kt-blitz", {}), sprint: ls.get("kt-sprint", {}), reife: ls.get("kt-reife", {}) } };
}
function lernstandSichern() {
  const text = JSON.stringify(lernstandDaten(), null, 1), name = "Klausurtrainer Lernstand " + heuteKey() + ".json";
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name, hidden: true });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast("Lernstand gespeichert");
}

/* Karten andersherum (ab 5.90): Bei Wiederholungen zeigt etwa jede dritte geeignete Karte zuerst die Erklärung,
   du erinnerst den Begriff. Geeignet sind kurze Begriffe und Begriffsfragen („Was ist **Phonotaktik**?“) mit genau
   einem fett gedruckten Begriff; die Erklärung darf den Begriff nicht verraten, Listen bleiben normal.
   Die Auswahl hängt von Karte und Tag ab, damit sie beim Neuzeichnen gleich bleibt. Abschaltbar im Profil.
   Ergebnis: false oder { begriff } (Text, der beim Aufdecken erscheint). */
const RUECK_FRAGE = /^(was (ist|sind|bezeichnet|bedeutet|meint|versteht man unter|verstehen .{2,30} unter)|womit (befasst|beschäftigt) sich|wofür steht|wie (heißt|nennt man))\b/i;
function karteRueckwaerts(st, d) {
  if (S.opt.rueck === false || !st || st.neu || !d || Array.isArray(d.hinten)) return false;
  const vorne = String(d.vorne || "").trim(), hinten = String(d.hinten || "").trim();
  if (hinten.length < 12 || hinten.length > 220) return false;
  let begriff = null;
  if (/\?\s*$/.test(vorne)) {
    const fett = vorne.match(/\*\*([^*]{2,60})\*\*/g) || [];
    if (fett.length !== 1 || !RUECK_FRAGE.test(vorne.replace(/\*\*/g, ""))) return false;
    begriff = fett[0];
  } else if (vorne.length >= 2 && vorne.length <= 70) begriff = vorne;
  else return false;
  const kern = begriff.replace(/[*_`()„“"]/g, "").toLowerCase().split(/[\s\-–\/]+/).filter((w) => w.length > 4);
  if (kern.some((w) => hinten.toLowerCase().includes(w.slice(0, Math.max(5, w.length - 2))))) return false; // Erklärung verrät den Begriff
  if (window.__kt_test) return window.__ktRueck ? { begriff } : false; // Tests: nur wenn ausdrücklich gewünscht, sonst bleiben alte Tests vom Tag unabhängig
  let x = 7; for (const c of String(st.id) + heuteKey()) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return x % 3 === 0 ? { begriff } : false;
}
if (window.__kt_test) window.__ktKarteRueck = karteRueckwaerts; // nur für Tests (tests/rueck_test.js)

/* Frage des Tages (ab 5.96): eine Aussage pro Tag, wahr oder falsch, direkt auf der Startseite.
   Jeden Tag aus einer anderen Prüfung (reihum), gleiche Aussage auf allen Geräten am selben Tag.
   Bringt 5 XP bei richtiger Antwort und zeigt die Erklärung; der Lernstand bleibt wie bei den Spielen unverändert. */
const TAGESFRAGE_XP = 5;
function tagesfrageId() {
  const ps = (S.index.pruefungen || []).filter((p) => modsVon(p).length && !p.ohneKlausur); if (!ps.length) return null;
  const tag = tagNr(jetzt()), p = ps[tag % ps.length];
  const ids = ungemeldet(einheitenVon(p).flatMap((E) => E.aussagen || [])).filter((id) => S.items[id] && S.items[id].typ === "a").sort();
  if (!ids.length) return null;
  let x = 11; for (const c of p.id + tag) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return { p, id: ids[x % ids.length] };
}
function tagesfrageAntwort(id, wahr) {
  const d = S.items[id].d, ok = !!d.wahr === wahr;
  ls.set("kt-tagesfrage", { tag: heuteKey(), id, wahl: wahr, ok });
  if (ok) { buche(TAGESFRAGE_XP); questPruefen(); speichern([], false, true); ton("ok"); } else ton("falsch");
  render();
}
function tagesfrageKarte() {
  const t = tagesfrageId(); if (!t) return null;
  const d = S.items[t.id].d, st = ls.get("kt-tagesfrage", null), fertig = st && st.tag === heuteKey() && st.id === t.id ? st : null;
  return h("section", { class: "blatt stapel tagesfrage " + fachKlasse(t.p) + (fertig ? (fertig.ok ? " ok" : " falsch") : ""), "data-k": "tagesfrage" },
    h("div", { class: "zeile", style: "justify-content:space-between;gap:8px" }, h("span", { class: "label" }, t.p.kurz),
      h("span", { class: "marker" + (fertig && fertig.ok ? " gruen" : "") }, fertig ? (fertig.ok ? "+" + TAGESFRAGE_XP + " XP" : "morgen wieder") : "+" + TAGESFRAGE_XP + " XP")),
    inline(d.text, "div", "tf-text"),
    fertig ? h("div", { class: "stapel", style: "gap:4px" },
      h("strong", { class: "klein tf-urteil" }, ic(fertig.ok ? "check" : "x"), (fertig.ok ? "Richtig: " : "Leider nicht: ") + "Die Aussage ist " + (d.wahr ? "wahr." : "falsch.")),
      d.erklaerung ? inline(d.erklaerung, "p", "klein leise") : null)
      : h("div", { class: "zwei-knoepfe" }, knopf([ic("check"), "Wahr"], () => tagesfrageAntwort(t.id, true), "tf-wahr", "zweit"), knopf([ic("x"), "Falsch"], () => tagesfrageAntwort(t.id, false), "tf-falsch", "zweit")));
}

/* Beste Lernzeit (ab 5.98): Trefferquote nach Tageszeit aus den letzten Lektionen und Tests.
   Erst sichtbar, wenn mindestens zwei Tageszeiten je 20 Antworten haben. */
const TAGESZEITEN = [["morgens", 5, 11], ["mittags", 11, 15], ["nachmittags", 15, 18], ["abends", 18, 22], ["nachts", 22, 29]];
function lernzeitWerte() {
  const b = TAGESZEITEN.map(([name]) => ({ name, r: 0, n: 0 }));
  for (const v of S.prog.verlauf || []) {
    if (!v.n || !v.ts) continue;
    let std = new Date(v.ts).getHours(); if (std < 5) std += 24;
    const i = TAGESZEITEN.findIndex(([, von, bis]) => std >= von && std < bis); if (i < 0) continue;
    b[i].r += v.r || 0; b[i].n += v.n;
  }
  return b;
}
function lernzeitKarte() {
  const b = lernzeitWerte(), gut = b.filter((x) => x.n >= 20);
  if (gut.length < 2) return null;
  const best = gut.slice().sort((x, y) => y.r / y.n - x.r / x.n)[0];
  return h("section", { class: "blatt stapel lernzeit-karte", "data-k": "lernzeit" },
    h("div", { class: "zeile", style: "justify-content:space-between;gap:8px;flex-wrap:wrap" }, h("h2", null, "Deine beste Lernzeit"), h("span", { class: "klein leise" }, "Trefferquote")),
    h("p", { class: "klein", style: "margin:0" }, "Am besten triffst du " + best.name + ": " + proz(best.r, best.n) + " % richtig."),
    h("div", { class: "bz-zeiten" }, b.map((x) => h("div", { class: "bz-zeit" + (x === best ? " best" : "") + (x.n < 20 ? " wenig" : ""), "data-k": "bz-" + x.name },
      h("span", { class: "mini" }, x.name), h("span", { class: "bz-spur" }, h("i", { style: "width:" + (x.n ? proz(x.r, x.n) : 0) + "%" })),
      h("span", { class: "mini leise bz-wert" }, x.n ? proz(x.r, x.n) + " %" : "–")))),
    h("p", { class: "mini leiser", style: "margin:0" }, "Aus deinen letzten Lektionen und Tests. Blasse Zeilen haben noch wenige Antworten."));
}

/* Test nach Vorlesung (ab 5.99): Auswertung einer Probeklausur oder eines Tests je Vorlesung, schwächste zuerst.
   „Üben“ startet eine Lektion mit genau den Fehlern dieser Vorlesung. */
/* Ab 7.17: Was nach dem Test wiederholt werden sollte (unter drei Viertel richtig) steht oben, führt zur Zusammenfassung und
   bleibt beim Fach stehen (im Verlaufseintrag, Feld vl), bis von der Vorlesung nichts mehr wackelt. */
const WIEDER_GRENZE = 0.75, WIEDER_ZUERST = 3; // mehr auf einmal hilft nicht: die schwächsten zuerst, die nächsten rücken nach
function testGruppen(items) {
  const gruppen = new Map();
  for (const it of items) {
    const x = S.items[teileVon(it.id)[0]]; if (!x) continue;
    const key = x.mid + "|" + x.d.vl;
    if (!gruppen.has(key)) {
      const ein = (S.einheiten[x.mid] || []).find((e) => String(e.nr) === String(x.d.vl));
      gruppen.set(key, { mid: x.mid, nr: x.d.vl, titel: ein ? ein.titel : "", r: 0, n: 0, fehler: [] });
    }
    const g = gruppen.get(key), ok = itemRichtig(it) && !it.geraten; g.n++; if (ok) g.r++; else g.fehler.push(...(it.geraten ? teileVon(it.id) : falscheTeile(it)));
  }
  return [...gruppen.values()].sort((a, b) => a.r / a.n - b.r / b.n || b.n - a.n);
}
const testWiederholen = (items) => testGruppen(items).filter((g) => g.r / g.n < WIEDER_GRENZE).map((g) => ({ m: g.mid, nr: g.nr }));
function zurZusammenfassung(pid, mid, nr) {
  const E = (S.einheiten[mid] || []).find((e) => e.nr === nr);
  if (!E || !E.v.recap) return geh("vorlesung", { pid, mid, nr });
  S.opt.mitlesen = false; ls.set("kt-opt", S.opt); geh("recap", { pid, mid, nr });
}
/* Beim Fach: aus dem letzten Test oder der letzten Probeklausur, was davon noch wackelt */
function wiederholenBlock(p) {
  const v = S.prog.verlauf.find((x) => x.p === p.id && x.modus === "klausur"); if (!v || !v.vl) return null;
  const xs = v.vl.map((w) => (S.einheiten[w.m] || []).find((e) => e.nr === w.nr)).filter((E) => E && (sitzStand(E) || {}).art === "wackelt");
  if (!xs.length) return null;
  const mehrTeile = modsVon(p).length > 1, code = (E) => (mehrTeile && S.module[E.mid] && S.module[E.mid].code ? S.module[E.mid].code + " · " : "");
  return h("section", { class: "blatt stapel wiederholen " + fachKlasse(p), "data-k": "wiederholen" },
    h("div", { class: "stapel", style: "gap:2px" }, h("h2", null, "Wiederholen"), h("span", { class: "klein leise" }, "schwach " + (v.titel === "Probeklausur" ? "in der letzten Probeklausur" : "im letzten Test") + (xs.length > WIEDER_ZUERST ? " · " + (xs.length - WIEDER_ZUERST) + " weitere danach" : ""))),
    h("div", { class: "chips" }, xs.slice(0, WIEDER_ZUERST).map((E) => h("button", { type: "button", class: "chip", "data-k": "wdh-" + E.mid + "-" + E.nr, "aria-label": code(E) + "Vorlesung " + E.nr + " lesen: " + E.titel,
      onclick: () => zurZusammenfassung(p.id, E.mid, E.nr) }, code(E) + "Vorlesung " + E.nr))));
}
function testNachVorlesung(E) {
  const p = pruefung(E.pid), liste = testGruppen(E.items);
  if (liste.length < 2) return null;
  const wdh = liste.filter((g) => g.r / g.n < WIEDER_GRENZE);
  const mehrTeile = new Set(liste.map((g) => g.mid)).size > 1;
  const name = (g) => (mehrTeile && S.module[g.mid] && S.module[g.mid].code ? S.module[g.mid].code + " · " : "") + "Vorlesung " + g.nr;
  return h("section", { class: "blatt stapel tnv", "data-k": "test-vorlesungen" },
    h("div", { class: "zeile", style: "justify-content:space-between;gap:8px;flex-wrap:wrap" }, h("h2", null, "Nach Vorlesung"), h("span", { class: "klein leise" }, "schwächste zuerst")),
    h("p", { class: "klein", "data-k": "tnv-rat", style: "margin:0" }, wdh.length ? "Lies zuerst: " + wdh.slice(0, WIEDER_ZUERST).map(name).join(", ") + (wdh.length > WIEDER_ZUERST ? " (dann " + (wdh.length - WIEDER_ZUERST) + " weitere)" : "") + ". Antippen öffnet die Zusammenfassung." : "Keine Vorlesung fällt deutlich ab. Antippen öffnet die Zusammenfassung."),
    liste.map((g) => h("div", { class: "tnv-zeile " + (g.r === g.n ? "gut" : g.r / g.n < 0.5 ? "schwach" : "mittel"), "data-k": "tnv-" + g.mid + "-" + g.nr },
      h("button", { type: "button", class: "tnv-lesen stapel", "data-k": "tnv-lesen-" + g.mid + "-" + g.nr, onclick: () => zurZusammenfassung(E.pid, g.mid, g.nr) },
        h("span", { class: "klein fett" }, name(g) + " ›"), g.titel ? h("span", { class: "mini leise tnv-titel" }, g.titel) : null,
        h("span", { class: "tnv-spur" }, h("i", { style: "width:" + proz(g.r, g.n) + "%" }))),
      h("span", { class: "mini tnv-wert" }, g.r + "/" + g.n),
      g.fehler.length ? h("button", { class: "knopf klein zweit", "data-k": "tnv-ueben-" + g.mid + "-" + g.nr,
        onclick: () => starteLektion({ pid: E.pid, titel: "Fehler üben", art: "fehler", unter: (p ? p.kurz + " · " : "") + name(g), schritte: g.fehler.map((id) => schritt(id)) }) }, "Üben") : h("span", { class: "tnv-haken", "aria-label": "alles richtig" }, ic("check")))));
}

/* Einstufung „Kann ich schon“ (ab 6.02, wie der Einstufungstest bei Duolingo): 6 Aufgaben aus einer Vorlesung.
   Höchstens ein Fehler: alle offenen Lektionen dieser Vorlesung (ohne Überblick) gelten als geschafft. Antworten zählen normal. */
const EINSTUFUNG_N = 6;
function einstufungPool(E) { return ungemeldet([...E.fragen, ...E.aussagen]).filter((id) => S.items[id] && (S.items[id].typ === "f" || S.items[id].typ === "a")); }
function einstufungMoeglich(E) { return E.lektionen.some((l) => l.typ !== "recap" && !lektFertig(E, l)) && einstufungPool(E).length >= EINSTUFUNG_N; }
function starteEinstufung(p, E) {
  const ids = shuffle(einstufungPool(E)).slice(0, EINSTUFUNG_N);
  starteLektion({ pid: p.id, titel: "Kann ich schon?", art: "einstufung", unter: "Vorlesung " + E.nr, schritte: ids.map((id) => schritt(id)), einstufung: { mid: E.mid, nr: E.nr } });
}
function einstufungAuswerten(L) {
  if (!L.einstufung) return null;
  const E = (S.einheiten[L.einstufung.mid] || []).find((x) => x.nr === L.einstufung.nr); if (!E) return null;
  const ok = L.fehler <= 1;
  let n = 0;
  if (ok) for (const l of E.lektionen) if (l.typ !== "recap" && !lektFertig(E, l)) { S.prog.lekt[lektKey(E.mid, E.nr, l.lid)] = { t: jetzt(), p: proz(L.richtig, L.versuche), einst: 1 }; n++; }
  if (n) L.mods.add(E.mid);
  return { ok, n, nr: E.nr, fehler: L.fehler };
}

/* Anki-Export (ab 6.06): alle Karten und Aufgaben einer Prüfung als Textdatei, die Anki direkt importiert
   (Datei > Importieren; Trenner Tab, HTML an, Schlagwörter je Vorlesung). Gemeldete Aufgaben bleiben draußen. */
function ankiFeld(t) {
  return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>").replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
}
function ankiText(p) {
  const zeilen = ["#separator:tab", "#html:true", "#tags column:3", "#deck:Klausurtrainer::" + p.kurz.replace(/\s+/g, "_")];
  for (const E of einheitenVon(p)) {
    const m = S.module[E.mid], tag = (p.code || p.kurz).replace(/\s+/g, "_") + "::" + ((m && m.code) ? m.code + "_" : "") + "V" + pad(E.nr);
    for (const id of ungemeldet(E.karten)) { const d = S.items[id].d; zeilen.push([ankiFeld(d.vorne), Array.isArray(d.hinten) ? d.hinten.map((x) => "• " + ankiFeld(x)).join("<br>") : ankiFeld(d.hinten), tag].join("\t")); }
    for (const id of ungemeldet([...E.fragen, ...E.aussagen])) {
      const x = S.items[id]; if (!x) continue; const d = x.d;
      if (x.typ === "f") zeilen.push([ankiFeld(d.frage) + "<br><br>" + d.antworten.map((a, i) => "abcdefghij"[i] + ") " + ankiFeld(a)).join("<br>"),
        d.richtig.map((j) => "abcdefghij"[j] + ") " + ankiFeld(d.antworten[j])).join("<br>") + (d.erklaerung ? "<br><br>" + ankiFeld(d.erklaerung) : ""), tag].join("\t"));
      else if (x.typ === "a") zeilen.push(["Wahr oder falsch?<br>" + ankiFeld(d.text), (d.wahr ? "Wahr." : "Falsch.") + (d.erklaerung ? "<br>" + ankiFeld(d.erklaerung) : ""), tag].join("\t"));
    }
  }
  return zeilen.join("\n") + "\n";
}
async function ankiTeilen(p) {
  const text = ankiText(p), name = "Klausurtrainer " + p.kurz + " für Anki.txt";
  try {
    const datei = new File([text], name, { type: "text/plain" });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei], title: name }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain" })), download: name, hidden: true });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast("Anki-Datei gespeichert");
}
if (window.__kt_test) window.__ktAnki = (pid) => ankiText(S.index.pruefungen.find((x) => x.id === pid));
