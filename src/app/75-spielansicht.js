/* ---------- Lernmodus: Lektion ---------- */
const LOB = ["Richtig!", "Stark!", "Genau!", "Sitzt!", "Sauber!", "Treffer!"], TROST = ["Nicht ganz.", "Knapp daneben.", "Noch nicht.", "Fast."];
// Fundstelle ausgeschrieben: "50 (Lösung in V4, F7)" -> "Vorlesung 3 · Folie 50" und Zusatz "Lösung in Vorlesung 4, Folie 7"
function fundstelle(d) {
  const roh = String(d.folie == null ? "" : d.folie), m = roh.match(/^([^(]*?)\s*(?:\((.*)\))?$/), stelle = (m ? m[1] : roh).trim();
  const aus = (t) => t.replace(/\bV(\d+)\b/g, "Vorlesung $1").replace(/\bF(\d+(?:[–-]\d+)?)\b/g, "Folie $1");
  const folien = /^\d/.test(stelle) ? (/[,–-]/.test(stelle) ? "Folien " : "Folie ") + stelle : aus(stelle);
  return { haupt: "Vorlesung " + d.vl + (stelle ? " · " + folien : ""), zusatz: m && m[2] ? aus(m[2]) : "" };
}
const folieChip = (d, kurz) => { const f = fundstelle(d); return h("span", { class: "folie", title: "Fundstelle in den Folien" }, f.haupt + (f.zusatz && !kurz ? " (" + f.zusatz + ")" : "")); };
// Drei Punkte in der Lektion (ab 7.0): Merken, Erklären, Melden standen vorher unter jeder Antwort
function aufgabenMenue() {
  const L = S.lektion, st = akt(); if (!L || !st || st.typ === "p") return [{ t: "Lektion beenden", ic: "x", k: "lm-ende", los: () => { L.fragtZu = true; zeichneLektion(); } }];
  const an = gemerkt(st.id);
  return [{ t: an ? "Nicht mehr merken" : "Merken", ic: "stern", k: "merken", los: () => { merkUmschalten(st.id); zeichneLektion(); } },
    kiSichtbar() && (L.fb || st.offen) ? { t: "Erklären lassen", sub: "Beendet die Lektion", ic: "chat", k: "lm-erklaeren", los: () => { const p = pruefung(L.pid), id = st.id; beendeLektion(true); erklaerenLassen(p, id); } } : null,
    { t: "Fehler melden", ic: "info", k: "melden", los: () => { L.meldet = true; zeichneLektion(); } }];
}
// Karteikarte wischen: rechts gewusst, links nicht gewusst. Die Knöpfe darunter bleiben.
function karteWischen(el) {
  let x0 = null, y0 = 0, dx = 0;
  const zeig = () => { el.style.transform = dx ? "translateX(" + dx + "px) rotate(" + (dx / 28).toFixed(2) + "deg)" : ""; el.dataset.wisch = dx > 70 ? "gewusst" : dx < -70 ? "nicht" : ""; };
  el.addEventListener("pointerdown", (ev) => { if (ev.pointerType === "mouse" || ev.target.closest("button, a")) return; x0 = ev.clientX; y0 = ev.clientY; dx = 0; el.classList.add("zieht"); });
  el.addEventListener("pointermove", (ev) => { if (x0 == null) return; dx = ev.clientX - x0; if (Math.abs(dx) < 10 || Math.abs(ev.clientY - y0) > Math.abs(dx)) dx = 0; zeig(); });
  const los = (ev) => { if (x0 == null) return; x0 = null; el.classList.remove("zieht"); const w = ev.type === "pointerup" ? dx : 0; dx = 0; if (Math.abs(w) > 70) { brumm(8); bewerte(w > 0 ? 2 : 0); } else zeig(); };
  el.addEventListener("pointerup", los); el.addEventListener("pointercancel", los);
  return el;
}
function zeichneLektion() {
  const L = S.lektion; if (!L) return;
  const p = pruefung(L.pid);
  let shell = $app.querySelector(":scope > .spiel.lektion");
  if (!shell) {
    shell = h("div", { class: "spiel lektion " + fachKlasse(p) },
      h("div", { class: "spiel-kopf" }, h("div", { class: "innen" },
        h("button", { class: "schliessen", "data-k": "l-zu", "aria-label": "Lektion beenden", onclick: () => { if (!S.lektion) return; S.lektion.fragtZu = !S.lektion.fragtZu; zeichneLektion(); } }, ic("x")),
        h("div", { class: "balken", role: "progressbar", "aria-label": "Fortschritt der Lektion", "aria-valuemin": 0, "aria-valuemax": 100 }, h("i")),
        h("span", { class: "lauf aus", "data-k": "lauf", title: "Richtige in Folge" }), mehrKnopf("l-mehr", null, aufgabenMenue))),
      h("div", { class: "spiel-mitte" }, h("div", { class: "innen" })),
      h("div", { class: "spiel-fuss" }, h("div", { class: "innen" })));
    $app.replaceChildren(shell);
  }
  const balken = shell.querySelector(".balken"), anteil = proz(L.fort, L.gesamt);
  balken.firstChild.style.width = Math.max(3, anteil) + "%"; balken.setAttribute("aria-valuenow", anteil);
  const lauf = shell.querySelector(".lauf"); lauf.className = "lauf" + (L.lauf >= 2 ? "" : " aus"); lauf.replaceChildren(ic("flamme"), L.lauf >= 2 ? L.lauf : "");
  const mitte = shell.querySelector(".spiel-mitte .innen"), fussBox = shell.querySelector(".spiel-fuss"), fussIn = fussBox.firstChild;
  const st = akt(), fb = L.fb;
  fussBox.className = "spiel-fuss" + (fb ? (fb.ok ? " ok" : " falsch") : "");
  if (L.fragtZu) {
    mitte.replaceChildren(h("div", { class: "nachfrage" }, h("h2", null, "Lektion beenden?"), h("p", { class: "leise" }, "Was du bis hierher geschafft hast, bleibt gespeichert.")));
    fussIn.replaceChildren(knopf("Weiterlernen", () => { L.fragtZu = false; zeichneLektion(); }, "l-bleiben", "breit"), knopf("Beenden", () => beendeLektion(true), "l-zu-ja", "breit zweit"));
    return;
  }
  if (L.meldet) {
    fussBox.className = "spiel-fuss";
    mitte.replaceChildren(h("div", { class: "nachfrage" }, h("h2", null, "Was stimmt nicht?"), h("p", { class: "leise" }, "Die Aufgabe kommt dann nicht mehr dran. Claude sieht die Meldung und korrigiert sie.")));
    fussIn.replaceChildren(h("div", { class: "stapel melde-wahl" }, ...Object.entries(MELDE_GRUND).map(([g, t]) => knopf(t, () => melden(g), "melden-" + g, "breit zweit")),
      h("button", { class: "text-knopf melde-nein", "data-k": "melden-nein", onclick: () => { L.meldet = false; zeichneLektion(); } }, "Abbrechen")));
    return;
  }
  const { typ, d } = st.typ === "p" ? { typ: "p", d: null } : S.items[st.id];
  const kopf = (icon, text) => h("div", { class: "art" }, ic(icon), text);
  const teile = [], fussTeile = [];
  if (typ === "k") {
    if (st.rueck === undefined) st.rueck = karteRueckwaerts(st, d); // ab 5.90: manche Wiederholungen andersherum
    const hinten = st.rueck ? h("div", { class: "stapel", style: "gap:6px" }, inline(st.rueck.begriff, "div", "rueck-begriff"), st.rueck.begriff !== d.vorne ? inline(d.vorne, "p", "mini leise") : null) : Array.isArray(d.hinten) ? h("ul", null, d.hinten.map((x) => inline(x, "li"))) : inline(d.hinten, "div");
    teile.push(kopf(st.rueck ? "wdh" : "karten", st.rueck ? "Andersherum: Welcher Begriff ist gemeint?" : st.neu ? "Neue Karte" : "Wiederholung"),
      h("div", { class: "kkarte", "data-k": "karte" },
        h("div", { class: "ecke" }, h("span", { class: "mini leiser" }, st.offen ? folieChip(d, true) : "Erst erinnern"), st.ziel > 1 ? h("span", { class: "punkte3", title: st.ok + " von " + st.ziel + " mal gewusst" }, Array.from({ length: st.ziel }, (_, i) => h("i", { class: i < st.ok ? "an" : "" }))) : null),
        inline(st.rueck ? d.hinten : d.vorne, "div", "vorne" + (st.rueck ? " rueck" : "")), st.offen ? h("div", { class: "hinten" }, hinten, fundstelle(d).zusatz ? h("p", { class: "mini leise zusatz" }, fundstelle(d).zusatz + ".") : null) : null));
    if (!st.offen) fussTeile.push(knopf("Aufdecken", aufdecken, "aufdecken", "gross breit"));
    else fussTeile.push(h("div", { class: "bewertung" },
      knopf(["Nicht gewusst", h("small", null, "1")], () => bewerte(0), "r0", "rot"), knopf(["Unsicher", h("small", null, "2")], () => bewerte(1), "r1", "gelb"), knopf(["Gewusst", h("small", null, "3")], () => bewerte(2), "r2", "gruen")));
  } else if (typ === "f") {
    teile.push(kopf("ziel", d.mehrfach ? "Kreuze alle zutreffenden an" : st.wdh ? "Nochmal" : "Was trifft zu?"));
    if (d.grafik) { const g = grafikAusText(d.grafik); if (g) { g.classList.add("frage-grafik"); teile.push(g); } }
    teile.push(inline(d.frage, "div", "frage" + (d.frage.length > 170 ? " lang" : "")));
    if (!st.zeigen) {
      teile.push(h("div", { class: "hinweis" }, ic("lampe"), "Überleg erst selbst, was die Antwort ist."));
      fussTeile.push(knopf("Antworten zeigen", zeigeAntworten, "zeigen", "gross breit"));
    } else {
      teile.push(h("div", { class: "opts", role: "group", "aria-label": "Antworten" }, st.order.map((oi, pos) => {
        const gew = st.sel.includes(oi), richtig = d.richtig.includes(oi);
        const cls = !fb ? (gew ? " gew" : "") : richtig && gew ? " richtig" : gew ? " daneben" : richtig ? " verpasst" : " blass";
        return h("button", { class: "opt" + (d.mehrfach ? " mehr" : "") + cls, "data-k": "o-" + pos, "data-r": window.__kt_test && richtig ? "1" : null, "aria-pressed": gew ? "true" : "false", disabled: !!fb, onclick: () => waehle(oi) },
          h("span", { class: "bst" }, fb && richtig ? ic("check") : fb && gew ? ic("x") : BUCHST[pos]), inline(d.antworten[oi], "span", "txt"));
      })));
      if (!fb) fussTeile.push(knopf("Prüfen", pruefen, "pruefen", "gross breit", { disabled: !kannPruefen(st) }));
    }
  } else if (typ === "a") {
    teile.push(kopf("wf", st.wdh ? "Nochmal: wahr oder falsch?" : "Wahr oder falsch?"), inline(d.text, "div", "wf-karte"));
    if (!fb) fussTeile.push(h("div", { class: "wf-knoepfe" }, knopf([ic("check"), "Wahr"], () => antwortA(true), "wahr", "gross zweit", { "data-r": window.__kt_test && d.wahr ? "1" : null }), knopf([ic("x"), "Falsch"], () => antwortA(false), "falsch", "gross zweit", { "data-r": window.__kt_test && !d.wahr ? "1" : null })));
  } else if (typ === "r") {
    teile.push(kopf("liste", "Bring es in die richtige Reihenfolge"), inline(d.frage, "div", "frage"));
    teile.push(h("div", { class: "ablage", "data-k": "ablage" }, st.wahl.length ? st.wahl.map((oi, pos) => h("button", { class: "schritt" + (fb ? (oi === pos ? " richtig" : " daneben") : ""), "data-k": "ra-" + pos, disabled: !!fb, onclick: () => reiheWeg(oi) }, inline(d.schritte[oi]))) : h("span", { class: "klein leiser" }, "Tippe die Schritte in der richtigen Reihenfolge an.")));
    if (!fb) teile.push(h("div", { class: "chips" }, st.order.filter((oi) => !st.wahl.includes(oi)).map((oi) => h("button", { class: "schritt", "data-k": "rc-" + oi, onclick: () => reiheWahl(oi) }, inline(d.schritte[oi])))));
    if (!fb) fussTeile.push(knopf("Prüfen", pruefen, "pruefen", "gross breit", { disabled: !kannPruefen(st) }));
  } else {
    const paar = (seite, id) => { const k = S.items[id].d, weg = st.weg.includes(id), dan = st.daneben && st.daneben[seite === "l" ? 0 : 1] === id;
      return h("button", { class: "paar " + (seite === "l" ? "links" : "rechts") + (weg ? " weg" : dan ? " daneben" : st[seite] === id ? " gew" : ""), "data-k": "p" + seite + "-" + id, disabled: weg, onclick: () => paarWahl(seite, id) }, inline(k.paar[seite === "l" ? 0 : 1])); };
    teile.push(kopf("paare", "Was gehört zusammen?"), h("div", { class: "paare" }, h("div", { class: "spalte" }, st.ids.map((id) => paar("l", id))), h("div", { class: "spalte" }, st.rechts.map((id) => paar("r", id)))));
    fussTeile.push(h("span", { class: "klein leise", style: "text-align:center" }, st.weg.length + " von " + st.ids.length + " Paaren"));
  }
  if (fb) {
    if (!fb.text) fb.text = zufall(fb.ok ? LOB : TROST);
    const loesung = !fb.ok && typ === "f" ? h("div", { class: "fb-text" }, h("strong", null, d.richtig.length > 1 ? "Richtig sind: " : "Richtig ist: "), d.richtig.map((i, n) => [n ? " · " : "", inline(d.antworten[i])]))
      : !fb.ok && typ === "a" ? h("div", { class: "fb-text" }, h("strong", null, "Die Aussage ist " + (d.wahr ? "wahr." : "falsch.")))
      : !fb.ok && typ === "r" ? h("div", { class: "fb-text" }, h("strong", null, "Richtige Reihenfolge: "), d.schritte.map((x, n) => [n ? " → " : "", inline(x)])) : null;
    fussTeile.push(h("div", { class: "fb", "data-k": "fb", "data-ok": fb.ok ? "1" : "0" },
      h("div", { class: "fb-titel" }, ic(fb.ok ? "check" : "x"), fb.geraten ? "Als geraten gemerkt" : fb.text, fb.ok && fb.xp ? h("span", { class: "marker" }, "+" + fb.xp + " XP") : null),
      !fb.ok && typ === "f" ? warumFalsch(d, st.sel) : null, loesung, d.erklaerung ? inline(d.erklaerung, "div", "fb-text") : null,
      h("div", { class: "fb-zeile" }, folieChip(d), fb.ok && !st.wdh && !fb.geraten ? h("button", { class: "text-knopf klein", "data-k": "geraten", onclick: geratenMarkieren }, "War geraten") : null,
        !fb.ok && !st.wdh && !st.verklickt ? h("button", { class: "text-knopf klein", "data-k": "verklickt", onclick: verklickt }, "Verklickt") : null)),
      knopf("Weiter", weiter, "weiter", "gross breit " + (fb.ok ? "gruen" : "rot")));
  }
  if (typ === "k" && st.offen) { const k = teile.find((x) => x && x.classList && x.classList.contains("kkarte")); if (k) karteWischen(k); }
  mitte.replaceChildren(...teile.filter(Boolean)); fussIn.replaceChildren(...fussTeile.filter(Boolean));
}

/* Ab 7.46: Was die gewählte falsche Antwort eigentlich meint, nur für verwechselbare Fachbegriffe (falsch.json). */
function warumFalsch(d, gewaehlt) {
  const saetze = d.warum ? gewaehlt.filter((i) => d.warum[i]).map((i) => d.warum[i]) : [];
  return saetze.length ? h("div", { class: "fb-text", "data-k": "warum" }, h("strong", null, "Zu deiner Wahl: "), saetze.map((x, n) => [n ? " " : "", inline(x)])) : null;
}

/* ---------- Ergebnis einer Lektion ---------- */
function hochzaehlen(el, ziel, vor) {
  if (ruhig() || ziel <= 0) { el.textContent = vor + ziel; return; }
  const start = performance.now();
  (function bild(t) { const k = Math.min(1, (t - start) / 700); el.textContent = vor + Math.round(ziel * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(bild); })(start);
}
function meldungen(E) {
  const v = E.vorher, n = E.nachher, out = [], se = serieStand();
  const m = (cls, icon, titel, text) => h("div", { class: "blatt flach meldung " + cls }, h("div", { class: "ic-box" }, icon), h("div", { class: "stapel dehn", style: "gap:1px;flex:1" }, h("strong", null, titel), text ? h("span", { class: "klein leise" }, text) : null));
  if (!v.heuteOk && n.heuteOk) out.push(m("", ic("flamme"), "Serie: " + mehrzahl(n.serie, "Tag", "Tage"), n.serie > 1 ? "Heute gesichert. Morgen geht's weiter." : "Der Anfang ist gemacht."));
  if (n.level > v.level) out.push(m("level", ic("krone"), "Level " + n.level + " · " + levelVon(n.xp).titel, "Aufgestiegen!"));
  if (v.heute < v.ziel && n.heute >= n.ziel) out.push(m("", ic("ziel"), "Tagesziel geschafft", n.ziel + " XP für heute sind voll."));
  else if (n.heute < n.ziel) out.push(h("div", { class: "blatt flach stapel", style: "width:100%;gap:6px;text-align:left" }, h("div", { class: "zeile", style: "justify-content:space-between" }, h("span", { class: "fett klein" }, "Tagesziel"), h("span", { class: "klein leise" }, n.heute + " / " + n.ziel + " XP")), leiste(n.heute / n.ziel)));
  if (E.quest) out.push(m("", ic("kalender"), "Tagesaufgabe erledigt", E.quest.text + " · +" + XP.quest + " XP"));
  if (n.joker > v.joker) out.push(m("level", ic("schnee"), "Joker verdient", "Er überbrückt einen verpassten Tag."));
  for (const st of E.stempel || []) out.push(m("stempel-neu", stempelBild(st, true), "Neuer Stempel: " + st.name, st.text));
  return out;
}
function viewErgebnis() {
  const E = S.ergebnis, p = pruefung(E.pid), z = naechsteLektion(p, ls.get("kt-mid", null));
  const xpEl = h("span", null, "+0"), quote = proz(E.richtig, E.versuche);
  const kachel = (cls, titel, icon, inhalt) => h("div", { class: "kachel " + cls }, h("span", { class: "oben" }, titel), h("span", { class: "wert" }, ic(icon), inhalt));
  setTimeout(() => hochzaehlen(xpEl, E.xp, "+"), 150);
  const zurPruefung = () => nachLektion(E.pid);
  return h("div", { class: "spiel " + fachKlasse(p) }, h("div", { class: "spiel-mitte" }, h("div", { class: "innen ergebnis", "data-k": "ergebnis" },
    figur(E.perfekt || quote >= 80 ? "jubel" : "froh"),
    h("div", { class: "stapel", style: "gap:4px;align-items:center" }, h("h1", null, mitName(E.perfekt ? "Perfekt!" : quote >= 80 ? "Lektion geschafft!" : "Geschafft, dranbleiben!")), h("p", { class: "leise" }, [E.unter, E.titel].filter(Boolean).join(" · "))),
    h("div", { class: "kacheln" }, kachel("gelb", "XP", "blitz", xpEl), kachel("gruen", "Treffer", "ziel", quote + " %"), kachel("blau", "Zeit", "uhr", fmtZeit(E.dauer))),
    E.einstufung ? h("p", { class: "blatt klein einst-ergebnis " + (E.einstufung.ok ? "ok" : "noch"), "data-k": "einstufung-ergebnis" },
      E.einstufung.ok ? (E.einstufung.n ? "Sitzt! " + mehrzahl(E.einstufung.n, "Lektion", "Lektionen") + " aus Vorlesung " + E.einstufung.nr + " sind jetzt abgehakt." : "Sitzt! Vorlesung " + E.einstufung.nr + " war schon geschafft.")
        : mehrzahl(E.einstufung.fehler, "Fehler", "Fehler") + ", da lohnt sich der Lernpfad. Die Lektionen von Vorlesung " + E.einstufung.nr + " bleiben offen.") : null,
    meldungen(E), fehlRueckblick(E, p))),
    h("div", { class: "spiel-fuss" }, h("div", { class: "innen" },
      z && E.key ? knopf("Nächste Lektion", () => { S.ergebnis = null; startePfadLektion(p, z.E, z.l); }, "naechste", "gross breit") : null,
      knopf(z && E.key ? "Fertig" : "Weiter", zurPruefung, "fertig", "gross breit " + (z && E.key ? "zweit" : "")))));
}

/* ---------- Test unter Klausurbedingungen ---------- */
function viewKlausur() {
  const K = S.klausur, p = pruefung(K.pid), it = K.items[K.idx], q = alsFrage(it.id), offen = K.items.filter((x) => !x.sel.length).length;
  const setz = (fn) => { fn(); sichereAktiv(); render(); };
  const gehe = (i) => setz(() => { K.idx = Math.max(0, Math.min(K.items.length - 1, i)); K.fragt = false; });
  const kopf = h("div", { class: "k-kopf" },
    h("button", { class: "schliessen", "data-k": "k-pause", "aria-label": "Pausieren", title: "Pausieren", onclick: () => { clearInterval(tick); S.klausur = null; geh("pruefung", { pid: K.pid }); } }, ic("x")),
    h("span", { class: "fett dehn", style: "flex:1;min-width:0" }, K.titel, h("span", { class: "klein leise", style: "display:block;white-space:nowrap" }, "Aufgabe " + (K.idx + 1) + " von " + K.items.length)),
    K.ende ? h("span", { class: "timer", id: "timer" }, fmtZeit(K.ende - jetzt())) : null,
    knopf("Abgeben", () => setz(() => { K.fragt = true; }), "k-abgeben", "klein"));
  if (K.fragt) return h("div", { class: "wrap " + fachKlasse(p), style: "padding-block:0 40px;gap:14px" }, kopf,
    h("div", { class: "nachfrage" }, h("h2", null, "Jetzt abgeben?"), h("p", { class: "leise" }, offen ? mehrzahl(offen, "Aufgabe ist", "Aufgaben sind") + " noch offen und zählen als falsch." : "Alle Aufgaben sind beantwortet."),
      knopf("Abgeben", klausurAbgeben, "k-abgeben-ja", "breit"), knopf("Zurück zum Test", () => setz(() => { K.fragt = false; }), "k-abgeben-nein", "breit zweit")));
  const opts = h("div", { class: "opts", role: "group", "aria-label": "Antworten" }, it.order.map((oi, pos) => {
    const gew = it.sel.includes(oi);
    return h("button", { class: "opt" + (q.mehrfach ? " mehr" : "") + (gew ? " gew" : ""), "data-k": "k-o-" + pos, "data-r": window.__kt_test && q.richtig.includes(oi) ? "1" : null, "aria-pressed": gew ? "true" : "false",
      onclick: () => setz(() => { it.sel = q.mehrfach ? (gew ? it.sel.filter((x) => x !== oi) : [...it.sel, oi]) : [oi]; if (!it.sel.length) it.geraten = false; }) },
      h("span", { class: "bst" }, BUCHST[pos]), inline(q.antworten[oi], "span", "txt"));
  }));
  const haken = (text, an, fn, k) => h("label", { class: "check", style: "flex:1 1 140px" }, h("input", { type: "checkbox", "data-k": k, id: k, checked: an, onchange: () => setz(fn) }), h("span", { class: "klein" }, text));
  const ab = abschnittVon(p, it.id);
  return h("div", { class: "wrap " + fachKlasse(p), style: "padding-block:0 40px;gap:14px" }, kopf,
    ab && ab.titel ? h("span", { class: "label", "data-k": "k-abschnitt" }, ab.titel + " · " + ab.punkte + " Punkte") : null,
    h("div", { class: "art" }, ic(q.fest ? "wf" : "ziel"), q.fest ? "Wahr oder falsch?" : q.mehrfach ? "Kreuze alle zutreffenden an" : "Eine Antwort ist richtig"),
    q.grafik ? grafikAusText(q.grafik) : null,
    inline(q.frage, "div", "frage" + (q.frage.length > 170 ? " lang" : "")), opts,
    h("div", { class: "zeile" }, haken("Markieren", it.markiert, () => { it.markiert = !it.markiert; }, "k-markieren"), it.sel.length ? haken("Geraten", it.geraten, () => { it.geraten = !it.geraten; }, "k-geraten") : null),
    h("div", { class: "zeile" }, knopf("Zurück", () => gehe(K.idx - 1), "k-zurueck", "zweit", { disabled: K.idx === 0, style: "flex:1" }),
      K.idx < K.items.length - 1 ? knopf("Weiter", () => gehe(K.idx + 1), "k-weiter", "", { style: "flex:2" }) : knopf("Abgeben", () => setz(() => { K.fragt = true; }), "k-ende", "gruen", { style: "flex:2" })),
    h("div", { class: "k-punkte", role: "group", "aria-label": "Aufgaben" }, K.items.map((x, i) => h("button", { class: (x.sel.length ? "beantwortet" : "") + (x.markiert ? " markiert" : ""), "data-k": "k-nr-" + i, "aria-current": i === K.idx ? "true" : null, "aria-label": "Aufgabe " + (i + 1), onclick: () => gehe(i) }, i + 1))));
}
function viewKlausurErgebnis() {
  const E = S.ergebnis, p = pruefung(E.pid), quote = proz(E.r, E.n);
  const falsche = E.items.filter((it) => !itemRichtig(it) || it.geraten);
  const nochmal = falsche.flatMap((it) => (it.geraten ? teileVon(it.id) : falscheTeile(it))); // einzelne Fragen und Aussagen
  const liste = (E.nurFehler ? falsche : E.items).map((it) => {
    const q = alsFrage(it.id), ok = itemRichtig(it), nr = E.items.indexOf(it), auf = !!E.offen[it.id];
    return h("div", { class: "rev-eintrag " + (ok ? (it.geraten ? "geraten" : "ok") : "falsch") },
      h("button", { "data-k": "rev-" + nr, "aria-expanded": auf ? "true" : "false", onclick: () => { E.offen[it.id] = !auf; render(); } }, ic(ok ? (it.geraten ? "lampe" : "check") : "x"), h("span", { class: "dehn klein", style: "flex:1" }, h("span", { class: "mono leiser" }, pad(nr + 1) + " "), inline(q.frage.length > 110 && !auf ? q.frage.slice(0, 108) + " …" : q.frage))),
      auf ? h("div", { class: "inhalt" }, h("ul", null, it.order.map((oi) => { const r = q.richtig.includes(oi), g = it.sel.includes(oi); return h("li", { class: r ? "r" : g ? "f" : "" }, inline(q.antworten[oi]), g ? " (deine Wahl)" : ""); })),
        !it.sel.length ? h("span", { class: "leise" }, "Nicht beantwortet.") : null, warumFalsch(q, it.sel), q.erklaerung ? inline(q.erklaerung, "div") : null, h("div", { class: "zeile", style: "gap:12px;flex-wrap:wrap" }, folieChip(q), istGruppe(it.id) ? null : merkKnopf(it.id, render, "rev-merken-" + nr))) : null); // Stern ab 6.15
  });
  const kachel = (cls, titel, icon, inhalt) => h("div", { class: "kachel " + cls }, h("span", { class: "oben" }, titel), h("span", { class: "wert" }, ic(icon), inhalt));
  return [h("section", { class: "ergebnis", "data-k": "ergebnis", style: "padding-top:4px" }, figur(quote >= 80 ? "jubel" : quote >= 50 ? "froh" : "mut"),
      h("div", { class: "stapel", style: "gap:4px;align-items:center" }, h("h1", null, E.r + " von " + E.n + " richtig"), h("p", { class: "leise" }, p.kurz + " · " + E.titel + (E.g ? " · davon " + E.g + " geraten" : ""))),
      h("div", { class: "kacheln" }, kachel("gelb", "XP", "blitz", "+" + E.xp), kachel("gruen", "Treffer", "ziel", quote + " %"), kachel("blau", "Zeit", "uhr", fmtZeit(E.dauer))),
      meldungen(E)),
    bereicheErgebnis(p, E),
    felderSaetze(p).length ? knopf([ic("ziel"), "Teil 2: drei Sätze im Feldermodell"], () => felderStart(p, "probe"), "teil-felder", "gross breit") : null, // wie in der Klausur
    offenNachTest(p) ? knopf([ic("stift"), "Teil 2: offene Fragen"], () => { S.offeneFragen = null; geh("offen", { pid: p.id }); }, "teil-offen", "gross breit") : null,
    testNachVorlesung(E), // ab 5.99, seit 7.17 vor den Knöpfen
    nochmal.length ? knopf("Fehler jetzt üben" + (nochmal.length > 20 ? "" : " · " + nochmal.length), () => starteLektion({ pid: E.pid, titel: "Fehler üben", art: "fehler", schritte: nochmal.slice(0, 20).map((id) => schritt(id)), unter: p.kurz }), "fehler-ueben", "gross breit") : null,
    knopf("Zum Fach", () => geh("pruefung", { pid: E.pid }), "fertig", "gross breit zweit"),
    falscheMerkenKnopf(nochmal), // ab 6.15
    h("section", { class: "abschnitt" }, h("div", { class: "zeile", style: "justify-content:space-between" }, h("span", { class: "label" }, "Auswertung"),
      falsche.length ? h("div", { class: "segment" }, h("button", { "data-k": "rev-alle", "aria-pressed": E.nurFehler ? "false" : "true", onclick: () => { E.nurFehler = false; render(); } }, "Alle"), h("button", { "data-k": "rev-fehler", "aria-pressed": E.nurFehler ? "true" : "false", onclick: () => { E.nurFehler = true; render(); } }, "Fehler und Geratenes")) : null),
      h("div", { class: "rev" }, liste))];
}

// ab 7.13: Treffer je Klausurbereich mit dessen Punktzahl und die Bestehensgrenze (nur, wo die Altklausur Punkte nennt)
function bereicheErgebnis(p, E) {
  const b = p.klausur && p.klausur.bestanden; if (!b) return null;
  const zeilen = p.klausur.abschnitte.map((a) => { const xs = E.items.filter((it) => abschnittVon(p, it.id) === a); return xs.length ? { a, r: xs.filter(itemRichtig).length, n: xs.length } : null; }).filter(Boolean);
  return h("section", { class: "blatt stapel tnv", "data-k": "test-bereiche" }, h("h2", null, "Nach Klausurbereich"),
    zeilen.map((z) => h("div", { class: "tnv-zeile " + (z.r === z.n ? "gut" : z.r / z.n < 0.5 ? "schwach" : "mittel") },
      h("div", { class: "stapel", style: "gap:2px;flex:1;min-width:0" }, h("span", { class: "klein fett" }, z.a.titel), h("span", { class: "mini leise" }, z.a.punkte + " Punkte in der Klausur"), h("span", { class: "tnv-spur" }, h("i", { style: "width:" + proz(z.r, z.n) + "%" }))),
      h("span", { class: "mini tnv-wert" }, z.r + "/" + z.n))),
    h("p", { class: "mini leise", style: "margin:0" }, "Bestanden ist die Klausur ab " + b[0] + " von " + b[1] + " Punkten, also der Hälfte."));
}

/* ---------- Tastatur ---------- */
document.addEventListener("keydown", (e) => {
  if (MENUE || BLATT) return;
  const t = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  const L = S.lektion, K = S.klausur, aufKnopf = t && t.tagName === "BUTTON", zahl = /^[1-6]$/.test(e.key) ? Number(e.key) - 1 : -1;
  if (L && !L.fragtZu && !L.meldet) {
    const st = akt(); if (!st) return;
    if ((e.key === "m" || e.key === "M") && (L.fb || (st.typ === "k" && st.offen)) && st.id) { e.preventDefault(); merkUmschalten(st.id); zeichneLektion(); return; } // ab 6.13
    if (L.fb) { if (e.key === "Enter" && !aufKnopf) { e.preventDefault(); weiter(); } return; }
    if (st.typ === "k") {
      if (!st.offen && (e.key === " " || e.key === "Enter") && !aufKnopf) { e.preventDefault(); aufdecken(); }
      else if (st.offen && zahl >= 0 && zahl <= 2) { e.preventDefault(); bewerte(zahl); }
    } else if (st.typ === "f") {
      if (!st.zeigen) { if ((e.key === " " || e.key === "Enter") && !aufKnopf) { e.preventDefault(); zeigeAntworten(); } }
      else if (zahl >= 0 && zahl < st.order.length) { e.preventDefault(); waehle(st.order[zahl]); }
      else if (e.key === "Enter" && !aufKnopf) { e.preventDefault(); pruefen(); }
    } else if (st.typ === "a") {
      if (zahl === 0 || e.key.toLowerCase() === "w") { e.preventDefault(); antwortA(true); } else if (zahl === 1 || e.key.toLowerCase() === "f") { e.preventDefault(); antwortA(false); }
    } else if (st.typ === "r" && e.key === "Enter" && !aufKnopf) { e.preventDefault(); pruefen(); }
  } else if (K && !K.fragt) {
    const it = K.items[K.idx], q = alsFrage(it.id);
    if (zahl >= 0 && zahl < it.order.length) { e.preventDefault(); const oi = it.order[zahl]; it.sel = q.mehrfach ? (it.sel.includes(oi) ? it.sel.filter((x) => x !== oi) : [...it.sel, oi]) : [oi]; sichereAktiv(); render(); }
    else if (e.key === "ArrowRight" && K.idx < K.items.length - 1) { K.idx++; sichereAktiv(); render(); }
    else if (e.key === "ArrowLeft" && K.idx > 0) { K.idx--; sichereAktiv(); render(); }
  }
});
