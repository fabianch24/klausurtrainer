/* ---------- Feldermodell-Trainer (ab 6.22) ----------
   Für die Klausur in Sprachwissenschaft (FW1): drei Sätze im topologischen Feldermodell analysieren (V9, F49–65).
   Jeder Satz ist in Bausteine (Konstituenten) zerlegt, die den fünf Feldern zugeordnet werden: Vorfeld, linke Satzklammer, Mittelfeld,
   rechte Satzklammer, Nachfeld. Getrennt nach V2-, V1- und Verbletzt-Sätzen (VL), die Sätze werden schwerer. Training: sofortige Rückmeldung,
   dann die Erklärung. Probeaufgabe: drei Sätze wie in der Klausur (ab 7.26 selbst zerlegen: einzelne Wörter in Satzreihenfolge,
   mehrere auf einmal wählbar), ohne Rückmeldung, am Ende die Lösung mit Erklärung.
   Ein Spiel wie Blitzrunde und Sprint: Der Lernstand bleibt, es gibt XP. Sätze: src/inhalt/fw1/felder.json (Feld „felder“ im Modul). */
const FELDER = [["VF", "Vorfeld"], ["LSK", "linke Satzklammer"], ["MF", "Mittelfeld"], ["RSK", "rechte Satzklammer"], ["NF", "Nachfeld"]];
const FELD_NAME = Object.fromEntries(FELDER);
const FELD_TYPEN = [["V2", "Verbzweit (V2)", "Aussagesätze: genau eine Konstituente vor dem finiten Verb"], ["V1", "Verberst (V1)", "Entscheidungsfragen, Imperative, Wunsch- und Ausrufesätze"], ["VL", "Verbletzt (VL)", "Nebensätze mit Konjunktion in der linken Satzklammer"]];
/* Erklärung eines Fehlers (ab 7.18), in der Sprache der Folien (V9, F45–61): welches Feld, warum gerade hier (mit den Klammerwörtern
   dieses Satzes) und die Regel zum Merken. */
const FELD_MERKE = {
  VF: "Vorfeld = vor der linken Klammer. Im Aussagesatz genau eine Konstituente (V2).",
  LSK: "Linke Klammer = finites Verb oder Konjunktion, nie beides.",
  MF: "Mittelfeld = zwischen den Klammern. Zuerst beide Klammern suchen.",
  RSK: "Rechte Klammer = Infinitiv, Partizip, Partikel; im Nebensatz auch das finite Verb.",
  NF: "Nachfeld = nach der rechten Klammer, vor allem Nebensätze.",
};
const FELD_INS = { VF: "ins Vorfeld", LSK: "in die linke Satzklammer", MF: "ins Mittelfeld", RSK: "in die rechte Satzklammer", NF: "ins Nachfeld" };
function felderWarum(teile, i, typ, nebensatz) {
  const [wort, richtig] = teile[i], ende = nebensatz || typ === "VL", q = "„" + wort + "“";
  const klammer = (f) => teile.filter((t) => t[1] === f).map((t) => "„" + t[0] + "“").join(" ");
  const lsk = klammer("LSK"), rsk = klammer("RSK");
  if (richtig === "LSK") return ende ? q + " ist die Konjunktion, die den Nebensatz einleitet." : q + " ist das finite (gebeugte) Verb.";
  if (richtig === "RSK") return ende ? q + " ist der Verbteil am Satzende. Im Nebensatz gehört auch das finite Verb hierher." : q + " gehört zum Verb, ist aber nicht finit (Infinitiv, Partizip oder abgetrennte Partikel).";
  if (richtig === "VF") return ende ? q + " ist das Pronomen am Anfang des Relativsatzes und steht vor der (hier leeren) linken Klammer."
    : typ === "V1" ? "Beim Imperativ kann das Vorfeld gefüllt sein: " + q + " steht vor dem Verb " + lsk + "."
    : q + " steht vor dem finiten Verb " + lsk + (/ /.test(wort) ? ". Mehrere Wörter können zusammen eine Konstituente sein." : ".");
  if (richtig === "MF") return lsk && rsk ? q + " steht zwischen " + lsk + " und " + rsk + "."
    : lsk ? q + " steht nach " + lsk + ". Die rechte Klammer bleibt hier leer, es ist trotzdem das Mittelfeld."
    : q + " steht vor " + rsk + ". Die linke Klammer bleibt hier leer.";
  return rsk ? q + " steht hinter der rechten Klammer " + rsk + "." : "Die rechte Klammer ist hier leer. " + q + " ist ein Nebensatz am Satzende und steht trotzdem im Nachfeld.";
}
/* daneben: { Baustein-Nummer: gewähltes Feld }. Jede Merkregel nur einmal, auch bei mehreren Fehlern desselben Felds. */
function felderFehlerText(teile, daneben, typ, nebensatz) {
  const nr = Object.keys(daneben).map(Number); if (!nr.length) return null;
  return [nr.map((i) => h("div", { class: "ft-fehler" },
      h("p", null, h("b", null, "„" + teile[i][0] + "“ gehört " + FELD_INS[teile[i][1]] + ","), " nicht " + FELD_INS[daneben[i]] + "."),
      h("p", null, felderWarum(teile, i, typ, nebensatz)))),
    [...new Set(nr.map((i) => teile[i][1]))].map((f) => h("p", { class: "ft-merke" }, h("b", null, "Merke: "), FELD_MERKE[f]))];
}
S.felder = null; // { pid, modus, ids, i, runde, platz, wahl, fehlerS, sauber, fehler, fertig, bereit, log, vorbei, xp, stempel }
const felderSaetze = (p) => modsVon(p).flatMap((m) => m.felder || []);
const felderRekorde = () => ls.get("kt-felder", {}) || {};
// In der Probeaufgabe zerlegt man den Satz selbst: jedes Wort einzeln, mit dem Feld seines Bausteins
const felderWoerter = (bausteine) => bausteine.flatMap(([t, f]) => t.split(" ").map((w) => [w, f]));
const felderSatz = (q) => q.satz || q.teile.map((t) => t[0]).join(" "); // „satz“: mit Kommas
function felderAufgabe(F) { // aktuelle Teilaufgabe: erst der Satz, dann (wenn vorhanden) sein Nebensatz
  const d = F.ids.map((id) => F.satz[id])[F.i], nebensatz = F.runde !== 0, q = nebensatz ? d.ns : d;
  return { d, teile: F.modus === "probe" ? felderWoerter(q.teile) : q.teile, erkl: q.erkl, satz: felderSatz(q), nebensatz };
}
function felderRunde(F) { const a = felderAufgabe(F); F.platz = a.teile.map(() => null); F.wahl = null; F.fertig = false; F.bereit = false; F.meldung = null; F.daneben = {};
}
function felderWaehle(p, modus) {
  const alle = felderSaetze(p), satz = Object.fromEntries(alle.map((x) => [x.id, x]));
  let ids;
  if (modus === "probe") { // drei Sätze wie in der Klausur: ein V2-, ein VL- und ein weiterer Satz, eher schwer
    // ab 7.35: Sätze, die noch in keiner Probeaufgabe dran waren, zuerst (sonst die am längsten zurückliegenden)
    const alt = ls.get("kt-felder-probe", {}) || {};
    const nimm = (typen, ab) => { const t = shuffle(alle.filter((x) => typen.includes(x.typ) && x.stufe >= ab && !ids.includes(x.id))).sort((a, b) => (alt[a.id] || 0) - (alt[b.id] || 0)); return t[0] ? t[0].id : null; };
    ids = []; for (const [typen, ab] of [[["V2"], 2], [["VL"], 2], [["V1", "V2", "VL"], 3]]) { const x = nimm(typen, ab); if (x) ids.push(x); }
    ids = shuffle(ids);
  } else ids = alle.filter((x) => x.typ === modus).sort((a, b) => a.stufe - b.stufe).map((x) => x.id);
  return { ids, satz };
}
function felderStart(p, modus) {
  const { ids, satz } = felderWaehle(p, modus); if (!ids.length) return;
  if (modus === "probe") ls.set("kt-felder-probe", { ...(ls.get("kt-felder-probe", {}) || {}), ...Object.fromEntries(ids.map((id) => [id, jetzt()])) });
  S.felder = { pid: p.id, modus, ids, satz, i: 0, runde: 0, fehlerS: 0, sauber: 0, fehler: 0, log: [], vorbei: false, start: jetzt() };
  felderRunde(S.felder); geh("felder", { pid: p.id });
}
function felderChip(i) {
  const F = S.felder; if (!F || F.vorbei || F.fertig) return;
  if (F.platz[i] != null) { if (F.modus === "probe") { F.platz[i] = null; F.bereit = false; render(); } return; }
  if (F.modus !== "probe") F.wahl = F.wahl === i ? null : i;
  else { const w = F.wahl || [], neu = w.includes(i) ? w.filter((x) => x !== i) : [...w, i]; F.wahl = neu.length ? neu : null; }
  ton("klick"); render();
}
function felderFeld(f) {
  const F = S.felder; if (!F || F.vorbei || F.fertig || F.wahl == null) return;
  const i = F.wahl, richtig = F.modus === "probe" ? null : felderAufgabe(F).teile[i][1]; // Probeaufgabe: i ist eine Liste
  if (F.modus !== "probe" && f !== richtig) { F.fehlerS++; F.fehler++; F.meldung = { [i]: f }; if (!(i in F.daneben)) F.daneben[i] = f; ton("falsch"); render(); return; }
  for (const n of [].concat(i)) F.platz[n] = f;
  F.wahl = null; F.meldung = null;
  if (F.platz.every((x) => x != null)) { if (F.modus === "probe") F.bereit = true; else { F.fertig = true; ton("ok"); } } else ton("klick");
  render();
}
function felderWeiter() {
  const F = S.felder; if (!F || F.vorbei) return;
  const a = felderAufgabe(F);
  F.log.push({ id: a.d.id, nebensatz: a.nebensatz, platz: F.platz.slice(), daneben: F.daneben });
  if (!a.nebensatz && a.d.ns) { F.runde = 1; felderRunde(F); return render(); } // danach der Nebensatz
  if (F.modus !== "probe" && F.fehlerS === 0) F.sauber++;
  F.fehlerS = 0; F.i++; F.runde = 0;
  if (F.i >= F.ids.length) return felderEnde();
  felderRunde(F); window.scrollTo(0, 0); render();
}
function felderEnde() {
  const F = S.felder; F.vorbei = true;
  const rek = felderRekorde(), r = rek[F.pid] || {};
  if (F.modus === "probe") {
    let ok = 0, n = 0; for (const e of F.log) { const t = felderWoerter(e.nebensatz ? F.satz[e.id].ns.teile : F.satz[e.id].teile); t.forEach(([, f], i) => { n++; if (e.platz[i] === f) ok++; }); }
    F.ok = ok; F.n = n; F.xp = Math.round(ok / Math.max(1, n) * 10); F.rekordAlt = r.probe || 0; F.rekord = Math.round(ok / Math.max(1, n) * 100) > F.rekordAlt; r.probe = Math.max(F.rekordAlt, Math.round(ok / Math.max(1, n) * 100));
  } else {
    F.xp = F.sauber * 2 + (F.ids.length - F.sauber); F.rekordAlt = r[F.modus] || 0; F.rekord = F.sauber > F.rekordAlt; r[F.modus] = Math.max(F.rekordAlt, F.sauber);
  }
  rek[F.pid] = r; ls.set("kt-felder", rek);
  buche(0, { z: lernSekunden(jetzt() - F.start, 15) }); buche(F.xp); questPruefen(); F.stempel = sammleStempel(); speichern([], false, true);
  ton("fertig"); if (F.modus !== "probe" && F.sauber === F.ids.length || F.modus === "probe" && F.ok === F.n) konfetti();
  render();
}
/* Eine Tafel mit den fünf Feldern. platz: Feld je Baustein (oder null), loesung: Bausteine stehen in ihrem richtigen Feld und sind richtig/falsch markiert. */
function felderTafel(teile, platz, opt) {
  opt = opt || {};
  const felder = FELDER.map(([f, name], fi) => {
    const chips = teile.map((t, i) => ({ t, i })).filter(({ t, i }) => (opt.loesung ? t[1] : platz[i]) === f);
    return h("div", { class: "ft-feld ft-" + f.toLowerCase() + (opt.aktiv && opt.wahl != null ? " ziel" : ""), "data-k": "ffeld-" + f },
      h("button", { class: "ft-kopf", "data-k": "ffeld-los-" + f, disabled: !opt.aktiv || opt.wahl == null, onclick: () => felderFeld(f), "aria-label": name + (opt.aktiv && opt.wahl != null ? ": Baustein hier ablegen" : "") },
        h("span", { class: "ft-nr" }, String(fi + 1)), h("span", { class: "ft-name" }, name)),
      h("div", { class: "ft-inhalt" }, chips.length ? chips.map(({ t, i }) => {
        const falsch = opt.loesung && opt.gegeben && opt.gegeben[i] !== t[1];
        return h("span", { class: "ft-chip gesetzt" + (opt.loesung ? (opt.gegeben ? (falsch ? " falsch" : " richtig") : "") : ""), "data-k": "fchip-in-" + i, title: falsch ? "Du hattest: " + (opt.gegeben[i] ? FELD_NAME[opt.gegeben[i]] : "nichts") : null,
          onclick: !opt.loesung && opt.zurueck ? () => felderChip(i) : null, role: !opt.loesung && opt.zurueck ? "button" : null }, inline(t[0], "span"), falsch ? h("small", null, opt.gegeben[i] ? "du: " + FELD_NAME[opt.gegeben[i]] : "du: –") : null);
      }) : h("span", { class: "ft-leer" }, "leer")));
  });
  return h("div", { class: "ft", "data-k": opt.k || "ft" }, felder);
}
function viewFelder(p) {
  const F = S.felder;
  if (!F || F.pid !== p.id) return viewFelderStart(p);
  if (F.vorbei) return viewFelderEnde(p, F);
  const a = felderAufgabe(F), probe = F.modus === "probe", frei = a.teile.map((_, i) => i).filter((i) => F.platz[i] == null);
  const gewaehlt = (i) => [].concat(F.wahl).includes(i);
  const kopfTitel = (probe ? "Probeaufgabe" : FELD_TYPEN.find((x) => x[0] === F.modus)[1]) + " · Satz " + (F.i + 1) + " von " + F.ids.length + (a.nebensatz ? " · Nebensatz" : "") + (!probe ? " · Stufe " + a.d.stufe : "");
  const satzText = a.satz;
  const loesungsfeld = F.fertig ? h("section", { class: "blatt stapel ft-loesung", "data-k": "felder-loesung" }, h("span", { class: "label" }, F.fehlerS ? "Geschafft, mit " + mehrzahl(F.fehlerS, "Fehlgriff", "Fehlgriffen") : "Fehlerfrei!"),
    inline(a.erkl, "p", "klein"), leereFelder(a.teile),
    F.fehlerS && Object.keys(F.daneben).length ? h("div", { class: "ft-rueckblick", "data-k": "felder-rueckblick" }, h("span", { class: "label" }, "Das war daneben"), felderFehlerText(a.teile, F.daneben, a.d.typ, a.nebensatz)) : null,
    knopf(F.i + 1 >= F.ids.length && !(!a.nebensatz && a.d.ns) ? "Zum Ergebnis" : !a.nebensatz && a.d.ns ? "Weiter: der Nebensatz" : "Nächster Satz", felderWeiter, "felder-weiter", "gross breit")) : null;
  return [
    h("div", { class: "zeile", style: "justify-content:space-between" }, zurueck("Aufhören", () => { S.felder = null; geh("felder", { pid: p.id }); }), h("span", { class: "marker leer" }, probe ? "ohne Rückmeldung" : F.fehler + " Fehlgriffe")),
    h("section", { class: "blatt stapel felder-satz " + fachKlasse(p), "data-k": "felder-satz" }, h("span", { class: "label" }, kopfTitel),
      h("p", { class: "ft-satz", "data-k": "felder-text" }, satzText),
      a.nebensatz ? h("p", { class: "mini leise" }, "Der Nebensatz wird jetzt für sich in die Felder zerlegt.") : null,
      !F.fertig ? h("p", { class: "mini leise" }, frei.length ? (F.wahl != null ? "Jetzt das passende Feld antippen (oder Taste 1–5)." : probe ? "Zerlege den Satz selbst: Tippe die Wörter eines Felds an (auch mehrere), dann das Feld." : "Tippe einen Baustein an, dann das Feld, in das er gehört.") : "Alles zugeordnet.") : null,
      !F.fertig ? h("div", { class: "ft-pool", "data-k": "felder-pool" }, frei.map((i) => h("button", { class: "ft-chip" + (gewaehlt(i) ? " gewaehlt" : ""), "data-k": "fchip-" + i, "data-r": window.__kt_test ? a.teile[i][1] : null, onclick: () => felderChip(i), "aria-pressed": gewaehlt(i) ? "true" : "false" }, inline(a.teile[i][0], "span")))) : null,
      F.meldung ? h("p", { class: "ft-meldung", role: "status", "data-k": "felder-meldung" }, ic("x"), h("div", null, felderFehlerText(a.teile, F.meldung, a.d.typ, a.nebensatz))) : null,
      felderTafel(a.teile, F.platz, { aktiv: !F.fertig, wahl: F.wahl, zurueck: probe && !F.fertig, k: "felder-tafel" }),
      probe && F.bereit ? knopf(F.i + 1 >= F.ids.length && !(!a.nebensatz && a.d.ns) ? "Abgeben und auswerten" : !a.nebensatz && a.d.ns ? "Weiter: der Nebensatz" : "Nächster Satz", felderWeiter, "felder-weiter", "gross breit") : null),
    loesungsfeld, fuss()];
}
function leereFelder(teile) {
  const leer = FELDER.filter(([f]) => !teile.some((t) => t[1] === f)).map(([, n]) => n);
  return leer.length ? h("p", { class: "mini leise", "data-k": "felder-leer" }, "Leer bleiben: " + leer.join(", ") + ".") : null;
}
function viewFelderStart(p) {
  const alle = felderSaetze(p), rek = felderRekorde()[p.id] || {};
  const karte = ([t, name, sub]) => { const n = alle.filter((x) => x.typ === t).length;
    return zeile({ ic: "ziel", t: name, sub: sub + " · " + n + " Sätze" + (rek[t] ? " · fehlerfrei bis jetzt " + rek[t] : ""), k: "felder-" + t, los: () => felderStart(p, t) }); };
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "blatt stapel blitz-start " + fachKlasse(p) },
      h("div", { class: "blitz-logo" }, ic("ziel")), h("h1", null, "Feldermodell-Trainer"),
      h("p", { class: "leise" }, "In der Klausur analysierst du drei Sätze im topologischen Feldermodell. Hier ordnest du Bausteine den fünf Feldern zu: Vorfeld, linke Satzklammer, Mittelfeld, rechte Satzklammer, Nachfeld. Die Sätze werden schwerer, jede Lösung wird erklärt."),
      h("div", { class: "ft-start-liste" }, liste(FELD_TYPEN.map(karte))),
      h("div", { class: "stapel", style: "gap:6px;width:100%" }, h("span", { class: "label" }, "Wie in der Klausur"),
        knopf([ic("pokal"), "Probeaufgabe mit drei Sätzen"], () => felderStart(p, "probe"), "felder-probe", "gross breit"),
        h("p", { class: "mini leise" }, "Drei ganze Sätze, die du selbst zerlegst, ohne Rückmeldung. Am Ende siehst du die Lösung mit Erklärung." + (rek.probe ? " Bestwert: " + rek.probe + " % richtig." : ""))),
      h("p", { class: "mini leise" }, "Ein Spiel: Dein Lernstand ändert sich nicht, du bekommst XP.")),
    fuss()];
}
function viewFelderEnde(p, F) {
  const probe = F.modus === "probe", proz = probe ? Math.round(F.ok / Math.max(1, F.n) * 100) : null;
  const sätze = F.log.map((e, k) => { const d = F.satz[e.id], t = e.nebensatz ? d.ns.teile : d.teile, erkl = e.nebensatz ? d.ns.erkl : d.erkl;
    const woerter = probe ? felderWoerter(t) : t;
    let daneben = e.daneben;
    if (probe) { let w = 0; daneben = {}; t.forEach(([text, f], j) => { for (let n = text.split(" ").length; n > 0; n--, w++) if (e.platz[w] !== f && !(j in daneben)) daneben[j] = e.platz[w]; }); } // Erklärung je Baustein
    return h("section", { class: "blatt stapel flach", "data-k": "felder-ergebnis-" + k }, h("span", { class: "label" }, (e.nebensatz ? "Nebensatz zu: " : "") + felderSatz(e.nebensatz ? d.ns : d)),
      felderTafel(woerter, null, { loesung: true, gegeben: probe ? e.platz : null, k: "felder-tafel-" + k }), inline(erkl, "p", "klein"), leereFelder(t), felderFehlerText(t, daneben, d.typ, e.nebensatz)); });
  return [zurueck(p.kurz, () => { S.felder = null; geh("felder", { pid: p.id }); }),
    h("section", { class: "blatt stapel blitz-ende " + fachKlasse(p), "data-k": "felder-ende" },
      h("span", { class: "label" }, probe ? (F.rekord ? "Neuer Bestwert!" : "Ausgewertet") : F.sauber === F.ids.length ? "Alles fehlerfrei!" : "Geschafft"),
      h("div", { class: "blitz-gross" }, probe ? F.ok : F.sauber, h("small", null, probe ? " von " + F.n + " Wörtern richtig" : " von " + F.ids.length + " Sätzen fehlerfrei")),
      h("div", { class: "zeile", style: "gap:8px;justify-content:center" }, F.xp ? h("span", { class: "marker" }, "+" + F.xp + " XP") : null, probe ? h("span", { class: "marker leer" }, proz + " %") : null),
      spielStempel(F.stempel),
      h("div", { class: "aktionen-zeile", style: "justify-content:center" }, knopf([ic("wdh"), "Nochmal"], () => felderStart(p, F.modus), "felder-nochmal", "klein"),
        knopf("Andere Übung", () => { S.felder = null; geh("felder", { pid: p.id }); }, "felder-andere", "klein zweit"))),
    probe ? h("p", { class: "klein leise" }, "Rot markierte Wörter standen bei dir im falschen Feld; die Lösung zeigt sie im richtigen. Unter jedem Satz steht, warum.") : null,
    ...sätze, fuss()];
}
document.addEventListener("keydown", (e) => {
  const F = S.felder; if (!F || F.vorbei || F.fertig || !S.ansicht || S.ansicht.name !== "felder" || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = "12345".indexOf(e.key); if (n >= 0 && F.wahl != null) felderFeld(FELDER[n][0]);
});
