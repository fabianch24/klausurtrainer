/* ---------- Feldermodell-Trainer (ab 6.22) ----------
   Für die Klausur in Sprachwissenschaft (FW1): drei Sätze im topologischen Feldermodell analysieren (V9, F49–65).
   Jeder Satz ist in Bausteine (Konstituenten) zerlegt, die den fünf Feldern zugeordnet werden: Vorfeld, linke Satzklammer, Mittelfeld,
   rechte Satzklammer, Nachfeld. Getrennt nach V2-, V1- und Verbletzt-Sätzen (VL), die Sätze werden schwerer. Training: sofortige Rückmeldung,
   dann die Erklärung. Probeaufgabe: drei Sätze wie in der Klausur, ohne Rückmeldung, am Ende die Lösung mit Erklärung.
   Ein Spiel wie Blitzrunde und Sprint: Der Lernstand bleibt, es gibt XP. Sätze: src/inhalt/fw1/felder.json (Feld „felder“ im Modul). */
const FELDER = [["VF", "Vorfeld"], ["LSK", "linke Satzklammer"], ["MF", "Mittelfeld"], ["RSK", "rechte Satzklammer"], ["NF", "Nachfeld"]];
const FELD_NAME = Object.fromEntries(FELDER);
const FELD_TYPEN = [["V2", "Verbzweit (V2)", "Aussagesätze: genau eine Konstituente vor dem finiten Verb"], ["V1", "Verberst (V1)", "Entscheidungsfragen, Imperative, Wunsch- und Ausrufesätze"], ["VL", "Verbletzt (VL)", "Nebensätze mit Konjunktion in der linken Satzklammer"]];
const FELD_HINWEIS = {
  VF: "Vor dem finiten Verb steht im Aussagesatz genau eine (beliebig komplexe) Konstituente: das Vorfeld.",
  LSK: "Das finite Verb (im Nebensatz die einleitende Konjunktion) steht in der linken Satzklammer.",
  MF: "Alles zwischen den beiden Satzklammern gehört ins Mittelfeld.",
  RSK: "Infinitiv, Partizip und abgetrennte Partikeln (im Nebensatz auch das finite Verb) bilden die rechte Satzklammer.",
  NF: "Nach der rechten Satzklammer steht das Nachfeld, meist mit Nebensätzen gefüllt.",
};
S.felder = null; // { pid, modus, ids, i, runde, ordnung, platz, wahl, fehlerS, sauber, fehler, fertig, bereit, log, vorbei, xp, stempel }
const felderSaetze = (p) => modsVon(p).flatMap((m) => m.felder || []);
const felderRekorde = () => ls.get("kt-felder", {}) || {};
function felderAufgabe(F) { // aktuelle Teilaufgabe: erst der Satz, dann (wenn vorhanden) sein Nebensatz
  const d = F.ids.map((id) => F.satz[id])[F.i];
  return F.runde === 0 ? { d, teile: d.teile, erkl: d.erkl, nebensatz: false } : { d, teile: d.ns.teile, erkl: d.ns.erkl, nebensatz: true };
}
function felderRunde(F) { const a = felderAufgabe(F); F.platz = a.teile.map(() => null); F.wahl = null; F.fertig = false; F.bereit = false; F.meldung = null;
  F.ordnung = a.teile.map((_, i) => i); if (F.modus === "probe") F.ordnung = shuffle(F.ordnung); }
function felderWaehle(p, modus) {
  const alle = felderSaetze(p), satz = Object.fromEntries(alle.map((x) => [x.id, x]));
  let ids;
  if (modus === "probe") { // drei Sätze wie in der Klausur: ein V2-, ein VL- und ein weiterer Satz, eher schwer
    const nimm = (typen, ab) => { const t = shuffle(alle.filter((x) => typen.includes(x.typ) && x.stufe >= ab && !ids.includes(x.id))); return t[0] ? t[0].id : null; };
    ids = []; for (const [typen, ab] of [[["V2"], 2], [["VL"], 2], [["V1", "V2", "VL"], 3]]) { const x = nimm(typen, ab); if (x) ids.push(x); }
    ids = shuffle(ids);
  } else ids = alle.filter((x) => x.typ === modus).sort((a, b) => a.stufe - b.stufe).map((x) => x.id);
  return { ids, satz };
}
function felderStart(p, modus) {
  const { ids, satz } = felderWaehle(p, modus); if (!ids.length) return;
  S.felder = { pid: p.id, modus, ids, satz, i: 0, runde: 0, fehlerS: 0, sauber: 0, fehler: 0, log: [], vorbei: false, start: jetzt() };
  felderRunde(S.felder); geh("felder", { pid: p.id });
}
function felderChip(i) {
  const F = S.felder; if (!F || F.vorbei || F.fertig) return;
  if (F.platz[i] != null) { if (F.modus === "probe") { F.platz[i] = null; F.bereit = false; render(); } return; }
  F.wahl = F.wahl === i ? null : i; ton("klick"); render();
}
function felderFeld(f) {
  const F = S.felder; if (!F || F.vorbei || F.fertig || F.wahl == null) return;
  const a = felderAufgabe(F), i = F.wahl, richtig = a.teile[i][1];
  if (F.modus !== "probe" && f !== richtig) { F.fehlerS++; F.fehler++; F.meldung = { chip: a.teile[i][0], gewaehlt: f, hinweis: FELD_HINWEIS[richtig] }; ton("falsch"); render(); return; }
  F.platz[i] = f; F.wahl = null; F.meldung = null;
  if (F.platz.every((x) => x != null)) { if (F.modus === "probe") F.bereit = true; else { F.fertig = true; ton("ok"); } } else ton("klick");
  render();
}
function felderWeiter() {
  const F = S.felder; if (!F || F.vorbei) return;
  const a = felderAufgabe(F);
  F.log.push({ id: a.d.id, nebensatz: a.nebensatz, platz: F.platz.slice() });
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
    let ok = 0, n = 0; for (const e of F.log) { const t = e.nebensatz ? F.satz[e.id].ns.teile : F.satz[e.id].teile; t.forEach(([, f], i) => { n++; if (e.platz[i] === f) ok++; }); }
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
  const kopfTitel = (probe ? "Probeaufgabe" : FELD_TYPEN.find((x) => x[0] === F.modus)[1]) + " · Satz " + (F.i + 1) + " von " + F.ids.length + (a.nebensatz ? " · Nebensatz" : "") + (!probe ? " · Stufe " + a.d.stufe : "");
  const satzText = a.teile.slice().map((t) => t[0]).join(" ");
  const loesungsfeld = F.fertig ? h("section", { class: "blatt stapel ft-loesung", "data-k": "felder-loesung" }, h("span", { class: "label" }, F.fehlerS ? "Geschafft, mit " + mehrzahl(F.fehlerS, "Fehlgriff", "Fehlgriffen") : "Fehlerfrei!"),
    inline(a.erkl, "p", "klein"), leereFelder(a.teile),
    knopf(F.i + 1 >= F.ids.length && !(!a.nebensatz && a.d.ns) ? "Zum Ergebnis" : !a.nebensatz && a.d.ns ? "Weiter: der Nebensatz" : "Nächster Satz", felderWeiter, "felder-weiter", "gross breit")) : null;
  return [
    h("div", { class: "zeile", style: "justify-content:space-between" }, zurueck("Aufhören", () => { S.felder = null; geh("felder", { pid: p.id }); }), h("span", { class: "marker leer" }, probe ? "ohne Rückmeldung" : F.fehler + " Fehlgriffe")),
    h("section", { class: "blatt stapel felder-satz " + fachKlasse(p), "data-k": "felder-satz" }, h("span", { class: "label" }, kopfTitel),
      h("p", { class: "ft-satz", "data-k": "felder-text" }, satzText + (a.nebensatz ? "" : "")),
      a.nebensatz ? h("p", { class: "mini leise" }, "Der Nebensatz aus dem Nachfeld wird jetzt für sich in die Felder zerlegt.") : null,
      !F.fertig ? h("p", { class: "mini leise" }, frei.length ? (F.wahl == null ? "Tippe einen Baustein an, dann das Feld, in das er gehört." : "Jetzt das passende Feld antippen (oder Taste 1–5).") : "Alles zugeordnet.") : null,
      !F.fertig ? h("div", { class: "ft-pool", "data-k": "felder-pool" }, F.ordnung.filter((i) => frei.includes(i)).map((i) => h("button", { class: "ft-chip" + (F.wahl === i ? " gewaehlt" : ""), "data-k": "fchip-" + i, "data-r": window.__kt_test ? a.teile[i][1] : null, onclick: () => felderChip(i), "aria-pressed": F.wahl === i ? "true" : "false" }, inline(a.teile[i][0], "span")))) : null,
      F.meldung ? h("p", { class: "ft-meldung", role: "status", "data-k": "felder-meldung" }, ic("x"), h("span", null, "„" + F.meldung.chip + "“ gehört nicht ins " + FELD_NAME[F.meldung.gewaehlt] + ". " + F.meldung.hinweis)) : null,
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
    return h("button", { class: "aktion ft-start-karte", "data-k": "felder-" + t, onclick: () => felderStart(p, t) }, ic("ziel"), h("span", { class: "aktion-titel" }, name), h("span", { class: "aktion-sub" }, sub + " · " + n + " Sätze" + (rek[t] ? " · fehlerfrei bis jetzt " + rek[t] : ""))); };
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "blatt stapel blitz-start " + fachKlasse(p) },
      h("div", { class: "blitz-logo" }, ic("ziel")), h("h1", null, "Feldermodell-Trainer"),
      h("p", { class: "leise" }, "In der Klausur analysierst du drei Sätze im topologischen Feldermodell. Hier ordnest du Bausteine den fünf Feldern zu: Vorfeld, linke Satzklammer, Mittelfeld, rechte Satzklammer, Nachfeld. Die Sätze werden schwerer, jede Lösung wird erklärt."),
      h("div", { class: "stapel", style: "gap:8px;width:100%" }, FELD_TYPEN.map(karte)),
      h("div", { class: "stapel", style: "gap:6px;width:100%" }, h("span", { class: "label" }, "Wie in der Klausur"),
        knopf([ic("pokal"), "Probeaufgabe mit drei Sätzen"], () => felderStart(p, "probe"), "felder-probe", "gross breit"),
        h("p", { class: "mini leise" }, "Drei Sätze ohne Rückmeldung, am Ende siehst du die Lösung mit Erklärung." + (rek.probe ? " Bestwert: " + rek.probe + " % richtig." : ""))),
      h("p", { class: "mini leise" }, "Ein Spiel: Dein Lernstand ändert sich nicht, du bekommst XP.")),
    fuss()];
}
function viewFelderEnde(p, F) {
  const probe = F.modus === "probe", proz = probe ? Math.round(F.ok / Math.max(1, F.n) * 100) : null;
  const sätze = F.log.map((e, k) => { const d = F.satz[e.id], t = e.nebensatz ? d.ns.teile : d.teile, erkl = e.nebensatz ? d.ns.erkl : d.erkl;
    return h("section", { class: "blatt stapel flach", "data-k": "felder-ergebnis-" + k }, h("span", { class: "label" }, (e.nebensatz ? "Nebensatz zu: " : "") + t.map((x) => x[0]).join(" ")),
      felderTafel(t, null, { loesung: true, gegeben: probe ? e.platz : null, k: "felder-tafel-" + k }), inline(erkl, "p", "klein"), leereFelder(t)); });
  return [zurueck(p.kurz, () => { S.felder = null; geh("felder", { pid: p.id }); }),
    h("section", { class: "blatt stapel blitz-ende " + fachKlasse(p), "data-k": "felder-ende" },
      h("span", { class: "label" }, probe ? (F.rekord ? "Neuer Bestwert!" : "Ausgewertet") : F.sauber === F.ids.length ? "Alles fehlerfrei!" : "Geschafft"),
      h("div", { class: "blitz-gross" }, probe ? F.ok : F.sauber, h("small", null, probe ? " von " + F.n + " Zuordnungen richtig" : " von " + F.ids.length + " Sätzen fehlerfrei")),
      h("div", { class: "zeile", style: "gap:8px;justify-content:center" }, F.xp ? h("span", { class: "marker" }, "+" + F.xp + " XP") : null, probe ? h("span", { class: "marker leer" }, proz + " %") : null),
      spielStempel(F.stempel),
      h("div", { class: "aktionen-zeile", style: "justify-content:center" }, knopf([ic("wdh"), "Nochmal"], () => felderStart(p, F.modus), "felder-nochmal", "klein"),
        knopf("Andere Übung", () => { S.felder = null; geh("felder", { pid: p.id }); }, "felder-andere", "klein zweit"))),
    probe ? h("p", { class: "klein leise" }, "Rot markierte Bausteine standen bei dir im falschen Feld; die Lösung zeigt sie im richtigen.") : null,
    ...sätze, fuss()];
}
document.addEventListener("keydown", (e) => {
  const F = S.felder; if (!F || F.vorbei || F.fertig || !S.ansicht || S.ansicht.name !== "felder" || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = "12345".indexOf(e.key); if (n >= 0 && F.wahl != null) felderFeld(FELDER[n][0]);
});
