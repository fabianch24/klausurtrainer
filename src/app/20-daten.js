/* ---------- Lernlogik ----------
   Aufgaben (Fragen, Aussagen, Reihenfolgen): nach 1, 2, 3, 4, 5+ Tagen mit sicherem Treffer in Folge wieder fällig nach 1, 3, 7, 16, 35 Tagen.
   Ab 7.23 zählt je Tag nur ein Treffer (neueFolge): Erst wer an zwei verschiedenen Tagen richtig lag, bei dem „sitzt“ die Aufgabe (frageFest).
   Karteikarten (Successive Relearning, Rawson, Dunlosky & Sciartelli 2013): Eine neue Karte gilt erst nach dreimal „Gewusst“
   in einer Lektion als gelernt, bei jeder Wiederholung reicht einmal. Danach Abstände 1, 3, 7, 14, 30, 60 Tage. */
const ABSTAND_FRAGEN = [0, 1, 3, 7, 16, 35];
const ABSTAND_KARTEN = [0, 1, 3, 7, 14, 30, 60];
const ZIEL_NEU = 3, ZIEL_WDH = 1;
const folgeF = (e) => (e.s != null ? e.s : e.l ? 1 : 0);
const frageSicher = (e) => !!e && e.n > 0 && e.l === 1;
const frageOffen = (e) => !!e && e.n > 0 && e.l !== 1; // zuletzt falsch oder geraten
const frageFest = (e) => frageSicher(e) && folgeF(e) >= 2; // an mindestens zwei verschiedenen Tagen richtig
/* Neuer Wert für s nach einer Antwort: falsch 0; derselbe Tag wie der letzte sichere Treffer zählt nicht noch einmal. */
const neueFolge = (e, ok, t) => (!ok ? 0 : frageSicher(e) && tagNr(e.t) === tagNr(t) ? Math.max(1, folgeF(e)) : folgeF(e) + 1);
/* Klausurnahe Abstände (ab 5.94): Wer vor dem Endspurt gelernt hat, sieht jede Karte und Aufgabe im Endspurt noch einmal.
   Ein Abstand, der über den Beginn des Endspurts (Klausurtag minus Puffer aus dem Klausurplan) hinausreicht, endet dort.
   Statt FSRS: Die festen Abstände bleiben (kompatibel mit dem Lernstand auf allen Geräten), nur auf die Klausur ausgerichtet.
   id: Aufgabe oder Karte, daraus die Prüfung. Ohne id oder ohne Klausur gelten die festen Abstände. */
function klausurGrenze(id) {
  const it = id && S.items && S.items[id]; if (!it || !S.index || !S.index.pruefungen) return null;
  const p = S.index.pruefungen.find((x) => !x.ohneKlausur && x.datum && (x.module || []).includes(it.mid)); if (!p) return null;
  return tagNr(keyZuMs(p.datum)) - (typeof planPuffer === "function" ? planPuffer() : 4);
}
const faelligAb = (t, tage, id) => { const g = klausurGrenze(id), t0 = tagNr(t), normal = tagNr(t + tage * TAG); return g != null && t0 < g ? Math.min(normal, Math.max(t0 + 1, g)) : normal; };
const frageFaellig = (e, id) => frageSicher(e) && tagNr(jetzt()) >= faelligAb(e.t, ABSTAND_FRAGEN[Math.min(folgeF(e), 5)], id);
const gelernt = (e) => !!e && e.s > 0;
const karteFaellig = (e, id) => gelernt(e) && tagNr(jetzt()) >= faelligAb(e.t, ABSTAND_KARTEN[Math.min(e.s, 6)], id);

/* ---------- Zustand ---------- */
// Testverlauf: die 60 neuesten Einträge, dazu ältere Probeklausuren (höchstens 12), damit ihre Fragen nicht zu früh wiederkommen (ab 7.35)
const verlaufKappen = (liste) => { let p = 0; return liste.filter((v, i) => (v.ids ? ++p <= 12 : false) || i < 60); };
function leer() { return { fragen: {}, karten: {}, lekt: {}, verlauf: [], reset: {}, vreset: {}, meldungen: {} }; }
// Gemeldete Aufgaben (ab 5.38): kommen nicht mehr dran und zählen nicht mit, bis die Meldung zurückgenommen ist
const gemeldet = (id) => { const m = S.prog.meldungen && S.prog.meldungen[id]; return !!(m && !m.weg); };
const ungemeldet = (ids) => ids.filter((id) => !gemeldet(id));
function leerProfil() { return { tage: {}, ziel: 60, zielT: 0, abz: {}, rek: {} }; }
const GID = (() => { let g = ls.get("kt-gid", null); if (!g) { g = Math.random().toString(36).slice(2, 8); ls.set("kt-gid", g); } return g; })();
const S = {
  index: null, module: {}, items: {}, einheiten: {}, vorgelesen: new Set(),
  prog: leer(), profil: leerProfil(), herkunft: {},
  speicher: "laedt", speicherFehler: null, ohneNetz: false, store: null, notizen: null, cloud: null, nutzer: null, anmeldung: null, anmeldeFehler: null,
  ansicht: ls.get("kt-ansicht5", { name: "start" }) || { name: "start" }, lektion: null, klausur: null, ergebnis: null,
  opt: { toene: true, denken: true, thema: "system", ...ls.get("kt-opt", {}) },
  wahl: ls.get("kt-wahl5", {}), offen: {},
};

/* ---------- Daten laden ---------- */
const TYPEN = [["fragen", "f"], ["karten", "k"], ["aussagen", "a"], ["reihen", "r"], ["offen", "o"]];
async function laden() {
  const r = await fetch("fragen/index.json", { cache: "no-store" });
  if (!r.ok) throw new Error("index");
  const index = await r.json();
  const mods = await Promise.all(index.module.map(async (m) => {
    const x = await fetch(m.datei, { cache: "no-store" });
    if (!x.ok) throw new Error(m.id);
    return x.json();
  }));
  datenUebernehmen(index, mods); // erst übernehmen, wenn alles da ist (auch beim Nachladen im laufenden Betrieb)
  datenAufsGeraet(index, mods); // ohne darauf zu warten: Ein klemmender Gerätespeicher darf die App nicht aufhalten
}
async function datenAufsGeraet(index, mods) {
  if (APP_ID) try { const c = await caches.open("lerndaten"); await c.put("lerndaten", new Response(JSON.stringify({ app: APP_ID, index, mods }))); } catch (e) {}
}
// Sofortstart (ab 7.2): Die Lerndaten vom letzten Mal liegen auf dem Gerät, die App zeigt sie ohne „Lädt …“ und fragt gleich danach nach neueren
// (aufNeuesPruefen beim Start). Nur wenn sie zu genau dieser App-Version gehören (Kennung im Kopf der Website, website.py).
const APP_ID = (document.querySelector('meta[name="kt-app"]') || {}).content || "";
async function ladenVomGeraet() {
  if (!APP_ID || !window.caches) return false;
  try {
    const holen = async () => { const r = await (await caches.open("lerndaten")).match("lerndaten"); return r && r.json(); };
    const x = await Promise.race([holen(), new Promise((ok) => setTimeout(ok, 1500))]);
    if (!x || x.app !== APP_ID || !x.index || !x.mods.length) return false;
    datenUebernehmen(x.index, x.mods); return true;
  } catch (e) { return false; }
}
function datenUebernehmen(index, mods) {
  S.index = index;
  for (const m of mods) {
    S.module[m.id] = m;
    for (const [feld, typ] of TYPEN) { m[feld] = m[feld] || []; for (const d of m[feld]) S.items[d.id] = { mid: m.id, typ, d }; }
    S.einheiten[m.id] = m.vorlesungen.map((v) => baueEinheit(m, v));
  }
}
// ab 6.21 (Fabian lernt schlecht mit Karteikarten): Karten sind im Lernpfad aus, bis man sie einblendet; vor den Fragen steht der Überblick.
// In den Tests gilt der alte Zustand (Karten an, kein Vorlesen), solange nichts gewählt ist.
const kartenAn = () => (S.opt.karten === undefined ? !!window.__kt_test : !!S.opt.karten);
const vorlesenAn = () => (S.opt.vorlesen === undefined ? !window.__kt_test : !!S.opt.vorlesen);
function einheitenNeuBauen() { for (const id of Object.keys(S.einheiten)) { const m = S.module[id]; if (m) S.einheiten[id] = m.vorlesungen.map((v) => baueEinheit(m, v)); } }

// Neue Inhalte, während die App offen ist: Die Lernpfad-Automatik ergänzt Vorlesungen jederzeit, und am Handy bleibt die App oft
// tagelang offen. Beim Start und wenn man nach mindestens 20 Minuten zurückkommt, holt die App die Übersicht neu (fragen/index.json, Kennungen „app“
// und „daten“ aus src/daten.py). Neue Lerndaten lädt sie still nach. Eine neue App-Version lädt die Seite neu (ab 7.2 erst beim
// nächsten Weglegen der App, nicht vor den Augen; Herunterziehen holt sie sofort), aber nur, wenn
// gerade keine Lektion, Klausur, Auswertung, KI-Antwort oder Eingabe läuft. Ansicht und Chat bleiben dabei erhalten (localStorage).
let inhaltGeprueft = Date.now(), neueFassung = false;
async function aufNeuesPruefen(sofort) {
  if (!S.index || (!sofort && Date.now() - inhaltGeprueft < 20 * 60000)) return;
  inhaltGeprueft = Date.now();
  try {
    const r = await fetch("fragen/index.json", { cache: "no-store" }); if (!r.ok) return;
    const neu = await r.json(), ruhig = !imSpiel() && !S.ergebnis && !(S.ki && (S.ki.laeuft || S.ki.entwurf));
    if (!ruhig) { inhaltGeprueft = 0; return; } // beim nächsten Zurückkommen erneut
    if (neu.app && S.index.app && neu.app !== (APP_ID || S.index.app)) { if (sofort === true) return location.reload(); neueFassung = true; return; }
    if (neu.daten !== S.index.daten || neu.stand !== S.index.stand) { await laden(); renderWennRuhig(); }
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") return aufNeuesPruefen();
  pauseAbschliessen(); stelleSichern();
  const ruhig = !imSpiel() && !S.ergebnis && !S.blitz && !S.sprint && !S.leiter && !S.felder && !BLATT && !fokusStand() && !(S.stimme && S.stimme.n) && !(S.ki && (S.ki.laeuft || S.ki.entwurf)) && !(S.tag && (S.tag.planEdit || S.tag.fristEntwurf));
  if (neueFassung && ruhig) location.reload();
});

/* ---------- Lernpfad: Einheit = Vorlesung, darin kurze Lektionen ---------- */
const stuecke = (arr, gr, minRest) => {
  const out = [];
  for (let i = 0; i < arr.length; i += gr) out.push(arr.slice(i, i + gr));
  if (out.length > 1 && out[out.length - 1].length < minRest) out[out.length - 2].push(...out.pop());
  return out;
};
function baueEinheit(m, v) {
  const von = (feld) => m[feld].filter((x) => x.vl === v.nr).map((x) => x.id);
  const ks = von("karten"), fs = von("fragen"), as = [...von("aussagen"), ...von("reihen")];
  const reihe = (teile, kz, typ, name) => teile.map((ids, i) => ({ lid: kz + (i + 1), typ, titel: name + (teile.length > 1 ? " " + (i + 1) : ""), ids }));
  const K = kartenAn() ? reihe(stuecke(ks, 6, 3), "k", "karten", "Karten") : [];
  const F = reihe(stuecke(fs, 6, 3), "f", "fragen", "Anwenden");
  const A = reihe(stuecke(as, 8, 4), "a", "wf", "Wahr oder falsch");
  const L = [];
  if (v.recap) L.push({ lid: "ue", typ: "recap", titel: "Zusammenfassung", ids: [] });
  for (let i = 0; i < Math.max(K.length, F.length, A.length); i++) { if (K[i]) L.push(K[i]); if (F[i]) L.push(F[i]); if (A[i]) L.push(A[i]); }
  if (fs.length + as.length >= 6) L.push({ lid: "x", typ: "abschluss", titel: "Abschluss", ids: [...fs, ...as] });
  return { mid: m.id, nr: v.nr, titel: v.titel, v, lektionen: L, karten: ks, fragen: fs, aussagen: as };
}
// Vorbereitung ohne Folien (ab 7.60) hat Nummern ab 91 und heißt „Vorab 1“, „Vorab 2“ statt „Vorlesung 91“
const vlName = (nr) => (Number(nr) > 90 ? "Vorab " + (nr - 90) : "Vorlesung " + nr);
const vlZahl = (nr) => (Number(nr) > 90 ? "+" + (nr - 90) : pad(nr));
const lektKey = (mid, nr, lid) => mid + "|" + nr + "|" + lid;
const lektFertig = (E, l) => !!S.prog.lekt[lektKey(E.mid, E.nr, l.lid)];

/* ---------- Prüfungen ---------- */
const pruefung = (pid) => (S.index.pruefungen || []).find((p) => p.id === pid);
const modsVon = (p) => (p.module || []).map((id) => S.module[id]).filter(Boolean);
const einheitenVon = (p) => modsVon(p).flatMap((m) => S.einheiten[m.id]);
// Spiele (Blitzrunde, Begriffe-Sprint, Wissensleiter): bei Prüfungen mit zwei Teilen (Bildungswissenschaften) getrennt wählbar. "" = beide.
const spielTeil = (p) => { const t = (ls.get("kt-spielteil", {}) || {})[p.id]; return t && (p.module || []).includes(t) && (p.module || []).length > 1 ? t : ""; };
const setzeSpielTeil = (p, t) => { const o = { ...(ls.get("kt-spielteil", {}) || {}) }; if (t) o[p.id] = t; else delete o[p.id]; ls.set("kt-spielteil", o); };
const spielKey = (p) => p.id + (spielTeil(p) ? "~" + spielTeil(p) : "");
const spielEinheiten = (p) => { const t = spielTeil(p); return t ? (S.einheiten[t] || []) : einheitenVon(p); };
// Teil einer Prüfung (BW-A: Sb1, Sb2) immer ausgeschrieben, das Kürzel nur dahinter
const teilName = (m, ohneCode) => (m.teil ? m.teil + (m.code && !ohneCode ? " (" + m.code + ")" : "") : m.kurz);
function bisText(datum) {
  const n = tagNr(Date.parse(datum + "T12:00:00")) - tagNr(jetzt());
  return n > 1 ? "in " + n + " Tagen" : n === 1 ? "morgen" : n === 0 ? "heute" : "vorbei";
}
function standEinheit(E) {
  let ok = 0, fest = 0;
  const ka = kartenAn() ? ungemeldet(E.karten) : [], fr = ungemeldet([...E.fragen, ...E.aussagen]), n = ka.length + fr.length;
  for (const id of ka) if (gelernt(S.prog.karten[id])) { ok++; fest++; }
  for (const id of fr) { const e = S.prog.fragen[id]; if (frageSicher(e)) ok++; if (frageFest(e)) fest++; }
  const fertig = E.lektionen.filter((l) => lektFertig(E, l)).length;
  return { ok, fest, n, fertig, lektionen: E.lektionen.length, anteil: n ? (ok + fest) / 2 / n : E.lektionen.length ? fertig / E.lektionen.length : 0 };
}
// Ab 7.7: was von den Fragen einer Vorlesung schon sitzt (ohne Karteikarten). null, solange noch keine beantwortet ist.
function sitzStand(E) {
  const es = ungemeldet([...E.fragen, ...E.aussagen]).map((id) => S.prog.fragen[id]), n = es.length;
  const richtig = es.filter(frageSicher), ok = es.filter(frageFest).length, offen = es.filter(frageOffen).length, einmal = richtig.length - ok;
  if (!richtig.length && !offen) return null;
  if (offen) return { art: "wackelt", wort: offen + (offen === 1 ? " wackelt" : " wackeln"), rest: ok + " von " + n + " sitzen" };
  if (ok >= 0.8 * n) return { art: "sitzt", wort: "Sitzt", rest: ok + " von " + n + " Fragen" };
  if (richtig.length >= 0.8 * n) { // alles richtig, aber noch nicht an zwei Tagen
    const heute = richtig.every((e) => frageFest(e) || tagNr(e.t) === tagNr(jetzt()));
    return { art: "einmal", wort: heute ? "Heute richtig" : "Einmal richtig", rest: heute ? "morgen nochmal, dann sitzt es" : "noch einmal, dann sitzt es" };
  }
  return { art: "teils", wort: null, rest: ok + " von " + n + " sitzen" + (einmal ? " · " + einmal + " erst an 1 Tag" : "") };
}
function standPruefung(p) {
  const st = { kFaellig: [], fOffen: [], fFaellig: [], kGelernt: 0, kGesamt: 0, fSicher: 0, fFest: 0, fGesamt: 0, lekt: 0, lektFertig: 0 };
  for (const E of einheitenVon(p)) {
    for (const id of (kartenAn() ? ungemeldet(E.karten) : [])) { const e = S.prog.karten[id]; st.kGesamt++; if (gelernt(e)) { st.kGelernt++; if (karteFaellig(e, id)) st.kFaellig.push(id); } }
    for (const id of ungemeldet([...E.fragen, ...E.aussagen])) {
      const e = S.prog.fragen[id]; st.fGesamt++;
      if (frageSicher(e)) { st.fSicher++; if (frageFest(e)) st.fFest++; if (frageFaellig(e, id)) st.fFaellig.push(id); } else if (frageOffen(e)) st.fOffen.push(id);
    }
    st.lekt += E.lektionen.length; st.lektFertig += E.lektionen.filter((l) => lektFertig(E, l)).length;
  }
  st.n = st.kGesamt + st.fGesamt; st.ok = st.kGelernt + st.fSicher;
  st.faellig = st.kFaellig.length + st.fOffen.length + st.fFaellig.length;
  st.anteil = st.n ? (st.ok - (st.fSicher - st.fFest) / 2) / st.n : 0; // erst an einem Tag richtig zählt halb
  return st;
}
function naechsteLektion(p, zuerst) {
  const ms = modsVon(p).slice().sort((a, b) => (b.id === zuerst) - (a.id === zuerst));
  // Ab 7.53, wenn es knapp wird: erst neuer Stoff (Abschluss-Runden zuletzt) und bei zwei Teilen der, der weiter zurückliegt
  const knapp = !p.ohneKlausur && typeof knappMinuten === "function" && knappMinuten() > 0;
  if (knapp && ms.length > 1) {
    const anteil = (m) => { const es = S.einheiten[m.id], alle = es.flatMap((E) => E.lektionen.map((l) => lektFertig(E, l))); return alle.filter(Boolean).length / (alle.length || 1); };
    ms.sort((a, b) => anteil(a) - anteil(b));
  }
  for (const ohne of knapp ? ["abschluss", null] : [null])
    for (const m of ms) for (const E of S.einheiten[m.id]) for (const l of E.lektionen) if (l.typ !== ohne && !lektFertig(E, l)) return { E, l };
  return null;
}
function aktivePruefung() {
  const ps = (S.index.pruefungen || []).filter((p) => modsVon(p).length);
  const gemerkt = ps.find((p) => p.id === ls.get("kt-pid", null));
  if (gemerkt) return gemerkt;
  const kommend = ps.filter((p) => !p.ohneKlausur && bisText(p.datum) !== "vorbei").sort((a, b) => a.datum.localeCompare(b.datum));
  // Die Prüfung mit dem meisten Stoff zuerst anbieten, bei Gleichstand die frühere.
  return kommend.sort((a, b) => standPruefung(b).n - standPruefung(a).n)[0] || ps[0] || null;
}
