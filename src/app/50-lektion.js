/* ---------- Lektionen: Schritte zusammenstellen und abarbeiten ----------
   Schritt-Typen: k Karteikarte (erst erinnern, dann aufdecken und selbst bewerten), f Auswahlfrage,
   a Aussage (wahr/falsch), r Reihenfolge, p Paare zuordnen. Falsch gelöste Aufgaben kommen am Ende einmal wieder. */
// „Erst überlegen“ lohnt nur, wenn man die Antwort selbst erinnern kann, nicht bei „Welche Aussage trifft zu?“.
const OHNE_DENKEN = /\b(Aussagen?|Antwort(en|möglichkeit(en)?)?|Beschreibung(en)?|Option(en)?|Beispiele?|Satz|Sätze)\b[^?]*\b(trifft|treffen|stimm(t|en)|pass(t|en)|zutreffen|gelten|gilt)\b|kreuze/i;
const mischeAnders = (n) => { let o; do { o = shuffle([...Array(n).keys()]); } while (n > 1 && o.every((v, i) => v === i)); return o; };
function schritt(id, wdh) {
  const { typ, d } = S.items[id];
  if (typ === "k") { const neu = !gelernt(S.prog.karten[id]); return { typ, id, neu, ziel: neu ? ZIEL_NEU : ZIEL_WDH, ok: 0, n: 0, fehl: false, offen: false }; }
  if (typ === "f") return { typ, id, wdh, order: shuffle(d.antworten.map((_, i) => i)), sel: [], zeigen: !!wdh || !S.opt.denken || OHNE_DENKEN.test(d.frage) };
  if (typ === "r") return { typ, id, wdh, order: mischeAnders(d.schritte.length), wahl: [] };
  return { typ, id, wdh };
}
const paarSchritt = (ids) => ({ typ: "p", ids, rechts: shuffle(ids), l: null, r: null, weg: [], daneben: null });
// zuerst zuletzt falsche oder geratene, dann fällige, dann neue, zuletzt noch nicht fällige
function priorisiere(ids) {
  const rang = (id) => { const e = S.prog.fragen[id]; if (!e || !e.n) return 2; if (e.l !== 1) return 0; return frageFaellig(e, id) ? 1 : 3; };
  return shuffle(ids).sort((a, b) => rang(a) - rang(b));
}
function lektionSchritte(l) {
  const ids = ungemeldet(l.ids);
  if (l.typ === "karten") {
    const st = ids.map((id) => schritt(id));
    const paare = ids.filter((id) => S.items[id].d.paar);
    if (paare.length >= 3) st.push(paarSchritt(shuffle(paare).slice(0, 5)));
    return st;
  }
  if (l.typ === "abschluss") return priorisiere(ids).slice(0, 10).map((id) => schritt(id));
  return ids.map((id) => schritt(id));
}
function wiederholSchritte(p) {
  const st = standPruefung(p);
  // Ab 7.25: eine Runde hat bis zu 20 Aufgaben (ohne Karten vorher nur 14); zuerst, was erst an einem Tag richtig war, dann das am längsten Liegende
  const e = (id) => S.prog.fragen[id], alt = shuffle(st.fFaellig).sort((a, b) => Math.min(folgeF(e(a)), 2) - Math.min(folgeF(e(b)), 2) || tagNr(e(a).t) - tagNr(e(b).t));
  const offen = shuffle(st.fOffen), wackel = offen.slice(0, Math.max(8, 20 - alt.length)), faellig = alt.slice(0, Math.max(6, 20 - wackel.length));
  return [...shuffle(st.kFaellig).slice(0, 14), ...wackel, ...shuffle(faellig)].map((id) => schritt(id));
}
function starteLektion(cfg) { // cfg: { pid, titel, art, schritte, key?, danach? }
  if (!cfg.schritte.length) return;
  pauseAbschliessen();
  S.lektion = { ...cfg, queue: cfg.schritte, gesamt: cfg.schritte.reduce((a, x) => a + (x.typ === "k" ? x.ziel : 1), 0), fort: 0,
    xp: 0, richtig: 0, versuche: 0, fehler: 0, lauf: 0, k: 0, start: jetzt(), fb: null, mods: new Set(), fragtZu: false, vorher: lage() };
  S.ergebnis = null; ls.set("kt-pid", cfg.pid); wegSpiel(); // ab 5.56: nach der Lektion zurück an dieselbe Stelle im Pfad
  wechsel(() => { render(); window.scrollTo(0, 0); }, null, "auf");
}
function startePfadLektion(p, E, l, ohneLesen) {
  if (l.typ === "recap") return geh("recap", { pid: p.id, mid: E.mid, nr: E.nr });
  // ab 6.21: Zuerst die Zusammenfassung der Vorlesung lesen (einmal je Vorlesung und Sitzung), dann die Fragen.
  const vk = E.mid + "|" + E.nr;
  if (!ohneLesen && E.v.recap && vorlesenAn() && l.typ !== "karten" && !S.vorgelesen.has(vk)) { S.vorgelesen.add(vk); return geh("recap", { pid: p.id, mid: E.mid, nr: E.nr, danach: l.lid }); }
  starteLektion({ pid: p.id, titel: l.titel, art: l.typ, schritte: lektionSchritte(l), key: lektKey(E.mid, E.nr, l.lid), unter: "Vorlesung " + E.nr + " · " + E.titel });
}
const akt = () => (S.lektion ? S.lektion.queue[0] : null);
function punkte(xp, mehr) { S.lektion.xp += xp; buche(xp, mehr); }
function treffer(ok, zaehltAlsFehler = true) {
  const L = S.lektion; L.versuche++;
  if (ok) { L.richtig++; L.lauf++; if (L.lauf % 5 === 0) punkte(XP.lauf); }
  else { L.lauf = 0; if (zaehltAlsFehler) L.fehler++; }
}
function naechster() {
  const L = S.lektion;
  if (!L.queue.length) return beendeLektion(false);
  zeichneLektion(); window.scrollTo(0, 0);
}

/* Karteikarten */
function aufdecken() { const c = akt(); if (c && c.typ === "k" && !c.offen) { c.offen = true; zeichneLektion(); } }
function bewerte(stufe) { // 0 nicht gewusst, 1 unsicher, 2 gewusst
  const L = S.lektion, c = akt();
  if (!c || c.typ !== "k" || !c.offen) return;
  L.queue.shift(); c.n++; c.offen = false;
  if (stufe === 0) { c.fehl = true; if (!c.neu && c.id) fehlMerken(L, c.id); }
  // Bei neuen Karten ist „nicht gewusst“ normal und kein Fehler der Lektion.
  if (stufe === 2) { c.ok++; L.fort++; punkte(XP.karte, { k: 1 }); treffer(true); ton("ok"); }
  else { treffer(false, stufe === 0 && !c.neu); ton("klick"); }
  if (c.ok >= c.ziel) {
    const e = S.prog.karten[c.id] || { s: 0, n: 0, f: 0, t: 0 };
    S.prog.karten[c.id] = { s: !e.s || c.fehl ? 1 : tagNr(e.t) === tagNr(jetzt()) ? e.s : Math.min(e.s + 1, ABSTAND_KARTEN.length - 1), n: (e.n || 0) + c.n, f: (e.f || 0) + (c.fehl ? 1 : 0), t: jetzt(), ...(L.art === "wdh" ? { w: 1 } : {}) };
    L.mods.add(modulVon(c.id)); L.k++; lokalSichern();
  } else L.queue.splice(Math.min(L.queue.length, 3), 0, c); // später in derselben Lektion nochmal
  naechster();
}

/* Auswahlfragen, Aussagen, Reihenfolgen */
function zeigeAntworten() { const st = akt(); if (st && st.typ === "f" && !st.zeigen) { st.zeigen = true; zeichneLektion(); } }
function waehle(i) {
  const L = S.lektion, st = akt();
  if (!st || st.typ !== "f" || L.fb || !st.zeigen) return;
  if (S.items[st.id].d.mehrfach) st.sel = st.sel.includes(i) ? st.sel.filter((x) => x !== i) : [...st.sel, i]; else st.sel = [i];
  zeichneLektion();
}
function reiheWahl(i) { const st = akt(); if (st && st.typ === "r" && !S.lektion.fb && !st.wahl.includes(i)) { st.wahl.push(i); zeichneLektion(); } }
function reiheWeg(i) { const st = akt(); if (st && st.typ === "r" && !S.lektion.fb) { st.wahl = st.wahl.filter((x) => x !== i); zeichneLektion(); } }
const kannPruefen = (st) => !!st && ((st.typ === "f" && st.sel.length > 0) || (st.typ === "r" && st.wahl.length === S.items[st.id].d.schritte.length));
function pruefen() {
  const L = S.lektion, st = akt();
  if (!st || L.fb || !kannPruefen(st)) return;
  const d = S.items[st.id].d;
  antwort(st, st.typ === "f" ? st.sel.length === d.richtig.length && d.richtig.every((i) => st.sel.includes(i)) : st.wahl.every((v, i) => v === i));
}
function antwortA(wahr) { const st = akt(); if (st && st.typ === "a" && !S.lektion.fb) { st.wahl = wahr; antwort(st, S.items[st.id].d.wahr === wahr); } }
function antwort(st, ok) {
  const L = S.lektion, vorherL = { richtig: L.richtig, versuche: L.versuche, fehler: L.fehler, lauf: L.lauf }, vorher = S.prog.fragen[st.id] ? { ...S.prog.fragen[st.id] } : null;
  treffer(ok);
  if (!st.wdh) { // nur der erste Versuch zählt für den Lernstand
    const e = S.prog.fragen[st.id] || { n: 0, r: 0, l: 0, t: 0, s: 0 };
    S.prog.fragen[st.id] = { n: e.n + 1, r: e.r + (ok ? 1 : 0), l: ok ? 1 : 0, t: jetzt(), s: neueFolge(e, ok, jetzt()), ...(L.art === "wdh" ? { w: 1 } : {}) };
    L.mods.add(modulVon(st.id)); lokalSichern();
  }
  const xp = !ok ? 0 : st.wdh ? XP.wdh : st.typ === "a" ? XP.aussage : XP.frage;
  if (ok) punkte(xp, { f: 1 });
  L.fb = { ok, xp, st, vorher, vorherL };
  ton(ok ? "ok" : "falsch"); brumm(ok ? 12 : [30, 40, 30]);
  zeichneLektion();
}
// Richtig, aber geraten: zählt nicht als sicher und kommt bald wieder (Butler, Karpicke & Roediger, 2008).
function geratenMarkieren() {
  const L = S.lektion, fb = L && L.fb;
  if (!fb || !fb.ok || fb.st.wdh || fb.geraten) return;
  fb.geraten = true;
  const e = S.prog.fragen[fb.st.id]; if (e) { e.l = 0; e.s = 0; }
  const ab = fb.xp - XP.geraten; if (ab > 0) { L.xp -= ab; buche(-ab); fb.xp = XP.geraten; }
  lokalSichern(); zeichneLektion();
}
// Verklickt (ab 5.38): eine falsche Antwort beim ersten Versuch einmal zurücknehmen und neu antworten
function verklickt() {
  const L = S.lektion, fb = L && L.fb, st = fb && fb.st;
  if (!fb || fb.ok || st.wdh || st.verklickt) return;
  if (fb.vorher) S.prog.fragen[st.id] = fb.vorher; else delete S.prog.fragen[st.id];
  Object.assign(L, fb.vorherL); st.verklickt = true; L.fb = null;
  if (st.typ === "f") st.sel = []; else if (st.typ === "r") st.wahl = []; else delete st.wahl;
  lokalSichern(); zeichneLektion();
}
// Melden (ab 5.38): falsche oder unklare Aufgaben kommen nicht mehr dran und landen in der Liste für Claude (Werkzeug meldungen_lesen)
const MELDE_GRUND = { falsch: "Lösung falsch", unklar: "Frage unklar", stoff: "Nicht aus der Vorlesung" };
function melden(grund) {
  const L = S.lektion, st = akt();
  if (!L || !st || st.typ === "p" || !MELDE_GRUND[grund]) return;
  const fb = L.fb, d = S.items[st.id].d;
  if (fb) { Object.assign(L, fb.vorherL || {}); if (fb.ok && fb.xp) { L.xp -= fb.xp; buche(-fb.xp); } } // zählt weder richtig noch falsch
  S.prog.meldungen = S.prog.meldungen || {};
  S.prog.meldungen[st.id] = { g: grund, t: jetzt(), x: String(d.frage || d.text || d.vorne || "").slice(0, 160) };
  L.queue = L.queue.filter((x) => x.id !== st.id); L.fort += st.typ === "k" ? Math.max(0, st.ziel - st.ok) : 1;
  L.fb = null; L.meldet = false;
  meldungenSichern(); toast("Gemeldet. Die Aufgabe kommt nicht mehr dran.");
  // Gemeinsam lernen (ab 5.59): Mit Anmeldung geht die Meldung ohne Namen an die KI-Zentrale. Bestätigt die Prüfung an den Folien den Fehler,
  // verschwindet die Aufgabe für alle und die KI merkt sich die richtige Aussage (werkzeug/lernen/lernen.mjs).
  if (S.nutzer && typeof kiLernen === "function") {
    const { id, stufe, ...inhalt } = d, it = S.items[st.id];
    kiLernen({ art: "aufgabe", quelle: "nutzer", id: st.id, grund, frage: JSON.stringify(inhalt).slice(0, 800), modul: it.mid, ...(Number.isInteger(d.vl) ? { vl: d.vl } : {}), ...(Number.isInteger(d.folie) ? { folie: d.folie } : {}) });
  }
  naechster();
}
function meldungZuruecknehmen(id) {
  const m = S.prog.meldungen && S.prog.meldungen[id]; if (!m) return;
  S.prog.meldungen[id] = { ...m, weg: true, t: jetzt() }; meldungenSichern(); render();
}
function fehlMerken(L, id) { L.fehlIds = L.fehlIds || []; if (!L.fehlIds.includes(id) && S.items[id]) L.fehlIds.push(id); }
function weiter() {
  const L = S.lektion, fb = L && L.fb;
  if (!fb) return;
  const st = L.queue.shift(); L.fb = null;
  if (fb.ok || st.wdh) L.fort++; else L.queue.push(schritt(st.id, true));
  if (!fb.ok && st.id) fehlMerken(L, st.id); // ab 6.14: für „Saß noch nicht“ im Ergebnis
  naechster();
}

/* Paare zuordnen */
function paarWahl(seite, id) {
  const L = S.lektion, st = akt();
  if (!st || st.typ !== "p" || st.daneben || st.weg.includes(id)) return;
  st[seite] = st[seite] === id ? null : id;
  if (st.l && st.r) {
    if (st.l === st.r) {
      st.weg.push(st.l); st.l = st.r = null; punkte(XP.paar); ton("ok");
      if (st.weg.length === st.ids.length) { zeichneLektion(); setTimeout(() => { if (akt() === st) { L.queue.shift(); L.fort++; naechster(); } }, 550); return; }
    } else {
      st.daneben = [st.l, st.r]; ton("falsch");
      zeichneLektion(); setTimeout(() => { if (akt() === st) { st.daneben = null; st.l = st.r = null; zeichneLektion(); } }, 520); return;
    }
  }
  zeichneLektion();
}

/* Ende einer Lektion */
function lektionBuchen(L) {
  const quest = questPruefen(); if (quest) L.xp += XP.quest;
  if (L.versuche) buche(0, { z: lernSekunden(jetzt() - L.start) }); // Lernzeit (ab 5.81)
  if (L.versuche) {
    S.prog.verlauf.unshift({ ts: jetzt(), datum: datumLang(jetzt()), p: L.pid, titel: L.titel, modus: L.art, r: L.richtig, n: L.versuche, xp: L.xp });
    S.prog.verlauf = verlaufKappen(S.prog.verlauf);
  }
  const stempel = sammleStempel();
  speichern([...L.mods], L.versuche > 0, true);
  return { quest, stempel };
}
// Aus der Lektion hinausgewischt (ab 7.2): Sie bleibt kurz liegen und lässt sich fortsetzen, danach zählt sie wie beendet.
let PAUSE = null;
function lektionPause() {
  const L = S.lektion; L.fragtZu = false; S.lektion = null; pauseAbschliessen();
  PAUSE = { L, uhr: setTimeout(pauseAbschliessen, 6200) };
  toast("Lektion unterbrochen", { t: "Weitermachen", los: () => {
    if (!PAUSE || PAUSE.L !== L) return;
    clearTimeout(PAUSE.uhr); PAUSE = null; wegSpiel(); S.lektion = L; S.ergebnis = null; wechsel(() => { render(); window.scrollTo(0, 0); }, null, "auf");
  } });
}
function pauseAbschliessen() { if (!PAUSE) return; const { L, uhr } = PAUSE; clearTimeout(uhr); PAUSE = null; if (L.versuche) { lektionBuchen(L); renderWennRuhig(); } }
window.addEventListener("pagehide", pauseAbschliessen);
function beendeLektion(abbruch) {
  const L = S.lektion; if (!L) return;
  let bonus = 0, perfekt = false;
  if (!abbruch) {
    perfekt = L.fehler === 0;
    bonus = XP.lektion + (perfekt ? XP.perfekt : 0);
    L.xp += bonus; buche(bonus, perfekt ? { l: 1, p: 1 } : { l: 1 });
    if (L.key) { const alt = S.prog.lekt[L.key]; S.prog.lekt[L.key] = { t: jetzt(), p: Math.max(proz(L.richtig, L.versuche), (alt && alt.p) || 0) }; L.mods.add(lektMid(L.key)); }
    L.einstErgebnis = einstufungAuswerten(L); // ab 6.02
    const std = new Date(jetzt()).getHours();
    if (std < 8 && !S.profil.abz.frueh) S.profil.abz.frueh = 0; // 0 = verdient, noch nicht gefeiert (siehe unten)
    if (std >= 22 && !S.profil.abz.nacht) S.profil.abz.nacht = 0;
  }
  const { quest, stempel } = lektionBuchen(L);
  S.lektion = null;
  if (abbruch) return nachLektion(L.pid);
  const nachher = lage(), feier = perfekt || nachher.level > L.vorher.level || (nachher.heute >= nachher.ziel && L.vorher.heute < L.vorher.ziel) || stempel.length;
  S.ergebnis = { art: "lektion", pid: L.pid, titel: L.titel, unter: L.unter, xp: L.xp, perfekt, richtig: L.richtig, versuche: L.versuche, dauer: jetzt() - L.start, vorher: L.vorher, nachher, stempel, quest, key: L.key, einstufung: L.einstErgebnis || null, fehlIds: L.fehlIds || [] };
  ton(nachher.level > L.vorher.level ? "level" : "fertig"); if (feier) konfetti();
  wechsel(() => { render(); window.scrollTo(0, 0); }, null, "reiter");
}
// Neue Stempel einsammeln. Uhrzeit-Stempel sind mit 0 vorgemerkt und bekommen hier ihr Datum.
function sammleStempel() {
  const neu = [];
  for (const id of ["frueh", "nacht"]) if (S.profil.abz[id] === 0) { S.profil.abz[id] = jetzt(); neu.push(STEMPEL.find((x) => x.id === id)); }
  return [...neu, ...pruefeStempel(false)];
}
function recapMerken(E) {
  const key = lektKey(E.mid, E.nr, "ue");
  if (!S.prog.lekt[key]) {
    S.prog.lekt[key] = { t: jetzt(), p: 100 };
    buche(XP.recap); questPruefen(); pruefeStempel(false);
    speichern([E.mid], false, true); toast("+" + XP.recap + " XP · Zusammenfassung gelesen");
  }
}
// Ab 7.6: direkt nach der Zusammenfassung abrufen (Nachlesen allein hält schlecht). Höchstens 5 Fragen der Vorlesung, ohne Karten; Falsches und Neues zuerst.
const kurzIds = (E) => priorisiere(ungemeldet([...E.fragen, ...E.aussagen])).slice(0, 5);
function kurzPruefen(p, E) {
  recapMerken(E);
  starteLektion({ pid: p.id, titel: "Kurz prüfen", art: "kurz", schritte: kurzIds(E).map((id) => schritt(id)), unter: "Vorlesung " + E.nr + " · " + E.titel });
}
function recapGelesen(p, E, danach) {
  recapMerken(E);
  const l = danach && E.lektionen.find((x) => x.lid === danach);
  if (l) return startePfadLektion(p, E, l, true);
  geh("vorlesung", { pid: p.id, mid: E.mid, nr: E.nr });
}
// Nach einer Lektion zurück dorthin, wo sie gestartet wurde (ab 7.0)
function nachLektion(pid) {
  const a = S.ansicht || {};
  if (a.name === "recap") return geh("vorlesung", { pid: a.pid, mid: a.mid, nr: a.nr });
  if (["start", "vorlesung", "pruefung"].includes(a.name)) return geh(a.name, { ...a, name: undefined });
  geh("pruefung", { pid });
}

/* ---------- Test unter Klausurbedingungen ---------- */
function alsFrage(id) { // Aussagen werden im Test zu Fragen mit „Wahr“ und „Falsch“ (so stehen sie auch im FW1-Klausurbogen)
  if (istGruppe(id)) { // ab 7.13: vier Aussagen als eine Ankreuzaufgabe, wie „richtig oder falsch“ in den Altklausuren
    const ds = teileVon(id).map((x) => S.items[x].d);
    return { frage: "Welche Aussagen sind richtig?", antworten: ds.map((x) => x.text), richtig: ds.map((x, i) => (x.wahr ? i : -1)).filter((i) => i >= 0), mehrfach: true,
      erklaerung: ds.filter((x) => !x.wahr).map((x) => "- „" + x.text + "“ " + x.erklaerung).join("\n"), folie: ds[0].folie, vl: ds[0].vl };
  }
  const { typ, d } = S.items[id];
  return typ === "a" ? { frage: d.text, antworten: ["Wahr", "Falsch"], richtig: [d.wahr ? 0 : 1], mehrfach: false, erklaerung: d.erklaerung, folie: d.folie, vl: d.vl, fest: true } : d;
}
const istGruppe = (id) => id.startsWith("w:");
const teileVon = (id) => (istGruppe(id) ? id.slice(2).split(",") : [id]);
// Aussagen, die in dieser Aufgabe falsch eingeschätzt wurden (ohne jede Antwort: alle)
const falscheTeile = (it) => (!istGruppe(it.id) ? (itemRichtig(it) ? [] : [it.id]) : teileVon(it.id).filter((x, i) => !it.sel.length || it.sel.includes(i) !== S.items[x].d.wahr));
const klausurSoll = (p) => (p.klausur ? (p.klausur.teile || p.klausur.abschnitte).reduce((a, t) => a + (t.anzahl || t.fragen + t.gruppen), 0) : 20);
const abschnittVon = (p, id) => { const x = S.items[teileVon(id)[0]]; return (p.klausur && p.klausur.abschnitte || []).find((a) => a.modul === x.mid && a.vl.includes(Number(x.d.vl))) || null; };
// Ab 7.35: Probeklausuren merken sich im Testverlauf ihre Fragen (ids). Die nächste nimmt zuerst noch nie gestellte, dann die am längsten zurückliegenden.
const klausurGestellt = () => { const alt = {}; for (const v of S.prog.verlauf) for (const id of v.ids || []) alt[id] = Math.max(alt[id] || 0, v.ts || 0); return alt; };
// Frische zuerst, innerhalb dessen gleichmäßig über die Vorlesungen (jede nach der Größe ihres Fragenbestands)
function frischZuerst(liste, alt) {
  const je = {}, platz = new Map();
  for (const q of shuffle(liste)) (je[q.vl] = je[q.vl] || []).push(q);
  for (const l of Object.values(je)) l.forEach((q, i) => platz.set(q, (i + Math.random()) / l.length));
  return liste.slice().sort((x, y) => (alt[x.id] || 0) - (alt[y.id] || 0) || platz.get(x) - platz.get(y));
}
function abschnittIds(a) { // Fragen eines Bereichs, dann Gruppen aus bis zu vier Aussagen derselben Vorlesung (mit richtigen und falschen)
  const m = S.module[a.modul]; if (!m) return [];
  const drin = (q) => a.vl.includes(Number(q.vl)) && !gemeldet(q.id);
  // ab 7.14: a.mehrfach = so viele davon mit mehreren richtigen Antworten
  const alt = klausurGestellt(), misch = frischZuerst(m.fragen.filter(drin), alt), viele = misch.filter((q) => q.mehrfach).slice(0, a.mehrfach || 0);
  const rest = misch.filter((q) => !viele.includes(q) && (!a.mehrfach || !q.mehrfach));
  const ids = shuffle(viele.concat(rest.slice(0, a.fragen - viele.length))).map((q) => q.id), alle = m.aussagen.filter(drin);
  // Vorlesungen, deren Aussagen noch am wenigsten dran waren, bekommen die Gruppe
  const dran = (vl) => { const l = alle.filter((x) => Number(x.vl) === vl); return l.filter((x) => alt[x.id]).length / (l.length || 1); };
  for (const vl of shuffle(a.vl.slice()).sort((x, y) => dran(x) - dran(y))) {
    if (ids.length >= a.fragen + a.gruppen) break;
    const s = frischZuerst(alle.filter((x) => Number(x.vl) === vl), alt), wahr = s.find((x) => x.wahr), falsch = s.find((x) => !x.wahr);
    if (s.length < 3 || !wahr) continue;
    const vier = [wahr, ...(falsch ? [falsch] : [])];
    vier.push(...s.filter((x) => !vier.includes(x)).slice(0, 4 - vier.length));
    ids.push("w:" + shuffle(vier).map((x) => x.id).join(","));
  }
  return ids;
}
function klausurIds(p) {
  if (!p.klausur) return shuffle(ungemeldet(einheitenVon(p).flatMap((E) => [...E.fragen, ...E.aussagen.filter((id) => S.items[id].typ === "a")]))).slice(0, 20);
  if (p.klausur.abschnitte) return p.klausur.abschnitte.flatMap(abschnittIds);
  let ids = [];
  for (const t of p.klausur.teile) {
    const m = S.module[t.modul]; if (!m) continue;
    const frisch = frischZuerst(m.fragen.filter((q) => (!p.klausur.nurEinfach || !q.mehrfach) && !gemeldet(q.id)), klausurGestellt()).slice(0, t.anzahl);
    ids = ids.concat(shuffle(frisch).map((q) => q.id));
  }
  return ids;
}
// Fehlen noch Fragen, wird die Zeit anteilig gekürzt, damit das Tempo pro Frage dem Original entspricht.
// Gemischter Test mit Zeit (ab 5.95): ohne bekanntes Klausurformat wählbar, gemerkt je Prüfung in diesem Browser
const TEST_ZEITEN = [0, 20, 30];
const testZeitWahl = (p) => { const v = (ls.get("kt-testzeit", {}) || {})[p.id]; return TEST_ZEITEN.includes(v) && v ? v : null; };
const klausurMinuten = (p, n) => { if (!p.klausur) return null; const soll = klausurSoll(p); return n < soll ? Math.max(1, Math.round((p.klausur.minuten * n) / soll)) : p.klausur.minuten; };
function starteKlausur(p) {
  const ids = klausurIds(p); if (!ids.length) return;
  const min = p.klausur ? klausurMinuten(p, ids.length) : testZeitWahl(p); // ab 5.95: gemischter Test wahlweise mit Zeit
  S.klausur = { pid: p.id, titel: p.klausur ? "Probeklausur" : "Gemischter Test", echt: !!p.klausur, idx: 0, start: jetzt(), ende: min ? jetzt() + min * 60000 : null, fragt: false,
    items: ids.map((id) => { const q = alsFrage(id); return { id, order: q.fest ? [0, 1] : shuffle(q.antworten.map((_, i) => i)), sel: [], geraten: false, markiert: false }; }) };
  S.ergebnis = null; ls.set("kt-pid", p.id); sichereAktiv(); testZeigen(S.klausur);
}
function testZeigen(K) { wegSpiel(); S.klausur = K; wechsel(() => { render(); window.scrollTo(0, 0); }, null, "auf"); }
// Aus dem Test hinausgewischt: Er ist gespeichert und läuft weiter wie nach „Pausieren“
function testPause() { clearInterval(tick); sichereAktiv(); S.klausur = null; toast("Test pausiert", { t: "Weitermachen", los: () => { const a = aktiveKlausur(); if (a) testZeigen(a); } }); }
function sichereAktiv() { if (!S.klausur) return ls.del("kt-aktiv"); ls.set("kt-aktiv", { ...S.klausur, fragt: false }); }
function aktiveKlausur() {
  const a = ls.get("kt-aktiv", null);
  return a && Array.isArray(a.items) && a.items.length && a.items.every((it) => teileVon(it.id).every((x) => S.items[x])) && pruefung(a.pid) ? a : null;
}
const itemRichtig = (it) => { const q = alsFrage(it.id); return it.sel.length === q.richtig.length && q.richtig.every((i) => it.sel.includes(i)); };
let tick = null;
function klausurAbgeben() {
  const K = S.klausur; if (!K) return;
  clearInterval(tick);
  const t = jetzt(), vorher = lage(), mods = new Set();
  let r = 0, g = 0;
  for (const it of K.items) {
    const ok = itemRichtig(it);
    if (ok) r++; if (ok && it.geraten) g++;
    const daneben = falscheTeile(it);
    for (const id of teileVon(it.id)) { // eine Gruppe zählt im Lernstand je Aussage
      const e = S.prog.fragen[id] || { n: 0, r: 0, l: 0, t: 0, s: 0 }, gut = !daneben.includes(id), fest = gut && !it.geraten;
      S.prog.fragen[id] = { n: e.n + 1, r: e.r + (gut ? 1 : 0), l: fest ? 1 : 0, t, s: neueFolge(e, fest, t) };
      mods.add(modulVon(id));
    }
  }
  const n = K.items.length, xp = r * XP.klausurJe + XP.klausur;
  buche(xp, { e: 1, f: r, z: lernSekunden(t - K.start, 120) });
  if (K.echt) S.profil.rek.klausur = Math.max(S.profil.rek.klausur || 0, proz(r, n));
  const quest = questPruefen();
  S.prog.verlauf.unshift({ ts: t, datum: datumLang(t), p: K.pid, titel: K.titel, modus: "klausur", r, n, g, xp, vl: testWiederholen(K.items), ...(K.echt ? { ids: K.items.flatMap((it) => teileVon(it.id)) } : {}) });
  S.prog.verlauf = verlaufKappen(S.prog.verlauf);
  const stempel = sammleStempel();
  speichern([...mods], true, true);
  S.ergebnis = { art: "klausur", pid: K.pid, titel: K.titel, items: K.items, r, g, n, xp: xp + (quest ? XP.quest : 0), dauer: t - K.start, vorher, nachher: lage(), stempel, quest, offen: {}, nurFehler: false };
  S.klausur = null; sichereAktiv(); ton("fertig"); if (proz(r, n) >= 80) konfetti();
  render(); window.scrollTo(0, 0);
}
function startTimer() {
  clearInterval(tick);
  if (!S.klausur || !S.klausur.ende) return;
  tick = setInterval(() => {
    if (!S.klausur) return clearInterval(tick);
    const el = document.getElementById("timer"), rest = S.klausur.ende - jetzt();
    if (el) { el.textContent = fmtZeit(rest); el.classList.toggle("knapp", rest < 5 * 60000); }
    if (rest <= 0) klausurAbgeben();
  }, 1000);
}
