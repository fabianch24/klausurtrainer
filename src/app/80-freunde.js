/* ---------- Name, Freunde und Rangliste ----------
   Name: S.profil.name (+ nameT), geht mit auf alle Geräte. Die Figur spricht dich damit an.
   Gemeinschaft (nur auf der Website mit Google-Anmeldung, Regeln in src/firestore.rules):
     profile/<uid>        öffentliches Profil, lesbar für alle Angemeldeten. Standardmäßig an, „privat“ löscht es.
                          {name, level, titel, xp, tage: {<datum>: XP, letzte 7 Tage}, serie, pr: {<prüfung>: %}, stempel, ziel, t, datum}
     freundschaften/<von>_<an>  gilt für beide Seiten: Wer jemanden hinzufügt, ist sofort gegenseitig befreundet.
   Im eigenen profil: privat (+ privatT), hinweis (+ hinweisT, Sichtbarkeit erklärt), lvG (höchstes gefeiertes Level).
   Bis 11.11. gab es Freundeskarten mit Code (karten/<code>, profil.fr, profil.code). Beim Anmelden werden die gespeicherten Codes
   zu Freundschaften. Die eigene Karte zeigt danach nur noch Name und Konto (profil.codeSeit) und wird nach 60 Tagen gelöscht. */
const NAME_MAX = 20, RANG_MAX = 200, ALT_CODE = 10;
const leereGemeinschaft = () => ({ liste: null, freunde: [], profile: {}, zeit: 0, laedt: false, fehler: null, ansicht: "freunde", sort: "woche", suche: "", offen: null, entfernen: null });
S.gem = leereGemeinschaft();
const meinName = () => String(S.profil.name || "").trim();
// Hängt den Namen vor das Satzzeichen: "Los geht's!" -> "Los geht's, Fabian!"
function mitName(satz) {
  const n = meinName(); if (!n) return satz;
  const m = satz.match(/^(.*?)([.!?…]*)$/);
  return m[1] + ", " + n + m[2];
}
function setzeName(roh) {
  const n = String(roh || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  if (!n) return false;
  S.profil.name = n; S.profil.nameT = jetzt(); S.nameEntwurf = null; ls.del("kt-name-spaeter");
  speichern([], false, true); render(); toast("Hallo, " + n + "!");
  return true;
}
const kannFreunde = () => !IN_CLAUDE && !!S.cloud;
const einladungsLink = () => location.origin + location.pathname + "#freund-" + S.uid;
const oeffentlicherName = () => (meinName() || (S.nutzer && S.nutzer.vorname) || "Ohne Namen").slice(0, 24);

/* Eigenes öffentliches Profil */
function profilDaten() {
  const lg = lage(), lv = levelVon(lg.xp), heute = heuteKey(), tage = {};
  for (let i = 0; i < 7; i++) { const d = tagDanach(heute, -i), x = tagSumme(d); if (x) tage[d] = Math.round(x); }
  const pr = {};
  for (const p of S.index.pruefungen || []) { const st = standPruefung(p); if (st.n) pr[p.id] = Math.round(st.anteil * 100); }
  // Nur ganze Zahlen: Die Firestore-Regeln prüfen die Felder auf int.
  return { name: oeffentlicherName(), level: lv.level, titel: lv.titel, xp: Math.round(lg.xp), tage, serie: Math.round(lg.serie || 0), pr,
    stempel: STEMPEL.filter((x) => S.profil.abz[x.id]).length, ziel: Math.round(lg.ziel || 0), t: Math.round(jetzt()), datum: heute };
}
let profilKette = Promise.resolve();
function profilVeroeffentlichen() {
  if (!S.fb) return profilKette;
  const privat = !!S.profil.privat, daten = privat ? null : profilDaten();
  profilKette = profilKette.then(() => (privat ? S.fb.profilLoeschen() : S.fb.profilSchreiben(daten)))
    .then(() => { S.gem.schreibFehler = null; }, (e) => { S.gem.schreibFehler = (e && e.code) || "unbekannt"; });
  return profilKette;
}
async function setzePrivat(an) {
  S.profil.privat = !!an; S.profil.privatT = jetzt();
  if (!S.profil.hinweis) { S.profil.hinweis = 1; S.profil.hinweisT = jetzt(); }
  speichern([], false, true); // schreibt danach auch das öffentliche Profil oder löscht es
  render(); await profilKette; gemeinschaftLaden(true);
}
function hinweisGelesen() { S.profil.hinweis = 1; S.profil.hinweisT = jetzt(); speichern([], false, true); render(); }

/* Werte aus einem Profil, auf heute bezogen (Profile anderer sind so alt wie ihre letzte Lektion) */
const wocheVon = (d) => { const heute = heuteKey(); let x = 0; for (let i = 0; i < 7; i++) x += (d.tage || {})[tagDanach(heute, -i)] || 0; return x; };
const serieVon = (d) => (d.datum && d.datum >= tagDanach(heuteKey(), -1) ? d.serie || 0 : 0);
function zuletzt(datum) {
  if (!datum) return "";
  const tage = Math.round((keyZuMs(heuteKey()) - keyZuMs(datum)) / TAG);
  return tage <= 0 ? "heute aktiv" : tage === 1 ? "gestern aktiv" : "vor " + tage + " Tagen aktiv";
}

/* Laden: Rangliste und Freundschaften */
const freundUids = () => new Set(S.gem.freunde.map((f) => (f.von === S.uid ? f.an : f.von)));
// Freund:innen ohne öffentliches Profil (privat gestellt): geladen, aber nicht da
const privatFreunde = () => [...freundUids()].filter((u) => S.gem.profile[u] === null && !(S.gem.liste || []).some((x) => x.id === u)).length;
// Läuft schon ein Laden, bekommen alle denselben Promise. Wer neu laden lässt (erzwingen), bekommt danach noch einen Durchgang.
let gemLaden = null, gemNochmal = false;
function gemeinschaftLaden(erzwingen) {
  if (!S.fb) return Promise.resolve();
  if (gemLaden) { if (erzwingen) gemNochmal = true; return gemLaden; }
  const g = S.gem;
  if (!erzwingen && Date.now() - g.zeit < 30000) return Promise.resolve();
  g.laedt = true; g.zeit = Date.now(); // kein render() hier: wird oft mitten aus viewFreunde() aufgerufen
  return (gemLaden = (async () => {
    do {
      gemNochmal = false;
      try {
        const fb = S.fb, [liste, freunde] = await Promise.all([mitFrist(fb.rangliste(), 12000), mitFrist(fb.freundschaften(), 12000)]);
        g.liste = liste; g.freunde = freunde; g.fehler = null;
        const bekannt = new Set(liste.map((x) => x.id));
        await Promise.all([...freundUids()].filter((u) => !bekannt.has(u)).map(async (u) => {
          try { g.profile[u] = await fb.profilLesen(u); } catch (e) { g.profile[u] = null; }
        }));
      } catch (e) { g.fehler = (e && e.code) || "unbekannt"; }
    } while (gemNochmal && S.fb);
    g.laedt = false; gemLaden = null; renderWennRuhig();
  })());
}
// Knopf „Aktualisieren“: eigenen Stand von allen Geräten holen, eigenes Profil neu schreiben, alles neu laden.
async function aktualisieren() {
  if (S.aktualisiert) return;
  S.aktualisiert = true; render();
  try {
    const store = S.store;
    if (store) await (schreibKette = schreibKette.then(async () => { const stand = await holen(store); await hochladen(store, stand); }).catch(() => {}));
    await profilVeroeffentlichen();
    await gemeinschaftLaden(true);
  } finally { S.aktualisiert = false; }
  render();
  toast(S.gem.fehler ? "Laden hat nicht geklappt (" + S.gem.fehler + ")." : "Aktualisiert");
}
async function befreunden(uid, name) {
  if (!S.fb || !uid || uid === S.uid || freundUids().has(uid)) return;
  try {
    await S.fb.befreunden(uid);
    S.gem.freunde.push({ id: S.uid + "_" + uid, von: S.uid, an: uid });
    toast((name || "Die Person") + " ist jetzt deine Freundin oder dein Freund."); render();
    gemeinschaftLaden(true);
  } catch (e) { toast("Hinzufügen hat nicht geklappt (" + ((e && e.code) || "unbekannt") + ")."); }
}
async function entfreunden(uid) {
  const docs = S.gem.freunde.filter((f) => (f.von === uid && f.an === S.uid) || (f.an === uid && f.von === S.uid));
  S.gem.entfernen = null;
  try { for (const f of docs) await S.fb.entfreunden(f.id); S.gem.freunde = S.gem.freunde.filter((f) => !docs.includes(f)); }
  catch (e) { toast("Entfernen hat nicht geklappt (" + ((e && e.code) || "unbekannt") + ")."); }
  render();
}

/* Nach dem Anmelden: alte Freundescodes übernehmen, Einladung merken, Profil veröffentlichen, laden */
const ALT_FRIST = 60 * TAG;
async function alteFreundeUebernehmen() {
  // Erst, wenn die neuen Regeln gelten (Freundschaften ließen sich laden). Fehlschläge werden beim nächsten Mal wiederholt.
  if (S.gem.fehler || !S.gem.liste) return;
  const fr = S.profil.fr || {}, codes = Object.entries(fr).filter(([, e]) => e && !e.weg).map(([c]) => c);
  let neu = false;
  for (const code of codes) {
    try {
      const k = await S.fb.alteKarte(code);
      if (k && k.uid && k.uid !== S.uid && !freundUids().has(k.uid)) { await S.fb.befreunden(k.uid); S.gem.freunde.push({ id: S.uid + "_" + k.uid, von: S.uid, an: k.uid }); }
      fr[code] = { t: jetzt(), weg: 1 }; neu = true;
    } catch (e) {}
  }
  // Die eigene alte Karte zeigt erst nur noch Name und Konto (wer den Code gespeichert hat, findet dich so noch) und wird nach 60 Tagen gelöscht.
  const code = S.profil.code;
  if (code) try {
    if (!S.profil.codeSeit) { await S.fb.alteKarteKuerzen(code, oeffentlicherName()); S.profil.codeSeit = jetzt(); neu = true; }
    else if (jetzt() - S.profil.codeSeit > ALT_FRIST) { await S.fb.alteKarteLoeschen(code); S.profil.code = ""; S.profil.codeT = jetzt(); neu = true; }
  } catch (e) {}
  if (neu) speichern([], false, true);
}
async function nachAnmeldungGemeinschaft() {
  // Sichtbar ist der Standard für alle (Fabian, 13.11.). Version 5.6 hatte am 12.11. Konten privat gestellt, die im alten
  // System „Teilen“ einmal ausgeschaltet hatten. Das wird hier einmal zurückgenommen. Erkennbar ist es daran, dass „privat“
  // gesetzt wurde, ohne dass die Person den Hinweis vorher oder im selben Moment bestätigt hat (das passiert nur beim eigenen
  // Umschalten). Wer selbst auf privat gestellt hat, bleibt privat. Der Hinweis erscheint danach noch einmal.
  const p = S.profil;
  if (p.privat === true && p.teilen === false && p.teilenT && (p.hinweisT == null || p.hinweisT > (p.privatT || 0) + 1000)) {
    p.privat = false; p.privatT = jetzt(); p.hinweis = 0; p.hinweisT = jetzt(); speichern([], false, true); // veröffentlicht auch das Profil
  } else profilVeroeffentlichen();
  if (S.einladung) await einladungAufloesen();
  await gemeinschaftLaden(true);
  try { await alteFreundeUebernehmen(); } catch (e) {}
  renderWennRuhig();
}
// Einladungslink: …/#freund-<uid> (alte Links: …/#freund-<code>)
function einladungAusAdresse() {
  const m = location.hash.match(/^#freund-([A-Za-z0-9-]{10,40})$/);
  if (!m) return;
  S.einladung = { id: m[1].replace(/-/g, "") }; S.ansicht = { name: "freunde" };
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  if (S.fb) einladungAufloesen();
}
window.addEventListener("hashchange", () => { if (/^#freund-/.test(location.hash)) { einladungAusAdresse(); if (S.index) render(); } });
async function einladungAufloesen() {
  const e = S.einladung; if (!e || !S.fb || e.uid) return;
  try {
    let uid = e.id;
    if (e.id.length === ALT_CODE) { const k = await S.fb.alteKarte(e.id.toUpperCase()); uid = k && k.uid; }
    const p = uid ? await S.fb.profilLesen(uid) : null;
    S.einladung = uid && uid !== S.uid ? { ...e, uid, name: (p && p.name) || "Jemand" } : null;
  } catch (err) { S.einladung = null; }
  renderWennRuhig();
}
async function kopieren(text, was) {
  try { await navigator.clipboard.writeText(text); toast(was + " kopiert"); }
  catch (e) { toast("Kopieren ging nicht. Markiere den Text und kopiere ihn selbst."); }
}

/* Bausteine der Ansicht */
const AVATAR_FARBEN = ["blau", "rot", "gruen", "orange", "gelb-tief"];
function avatar(name, gross) {
  const n = String(name || "?").trim(), f = AVATAR_FARBEN[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_FARBEN.length];
  return h("span", { class: "avatar" + (gross ? " gross" : ""), style: "--av:var(--" + f + ")", "aria-hidden": "true" }, (n[0] || "?").toUpperCase());
}
function nameEingabe(k, platzhalter) {
  const el = h("input", { class: "eingabe", type: "text", maxlength: NAME_MAX, placeholder: platzhalter || "Dein Vorname", "data-k": k, autocomplete: "given-name", enterkeyhint: "done", "aria-label": "Name" });
  el.value = S.nameEntwurf != null ? S.nameEntwurf : meinName();
  el.addEventListener("input", () => { S.nameEntwurf = el.value; });
  el.addEventListener("keydown", (e) => { if (e.key === "Enter") setzeName(el.value); });
  return el;
}
// Einmal nach der Anmeldung (Start und Freunde): Was andere sehen, und der Weg zu „privat“.
function sichtHinweis() {
  if (!S.nutzer || !kannFreunde() || S.profil.hinweis) return null;
  return h("section", { class: "blatt hinweis-karte", "data-k": "sicht-hinweis" },
    h("div", { class: "stapel", style: "gap:4px" }, h("strong", null, S.profil.privat ? "Dein Fortschritt ist privat" : "Dein Fortschritt ist sichtbar"),
      h("span", { class: "klein" }, S.profil.privat ? "Niemand sieht dich in der Rangliste. Ändern kannst du das unter „Freunde“."
        : "Angemeldete sehen deinen Namen, dein Level, deine XP, deine Serie und deinen Fortschritt in Prozent. Antworten und Fehler sieht niemand.")),
    h("div", { class: "zeile", style: "gap:8px" }, knopf(S.profil.privat ? "Okay" : "Verstanden", hinweisGelesen, "hinweis-ok", "klein"),
      S.profil.privat ? null : knopf("Lieber privat", () => setzePrivat(true), "hinweis-privat", "klein zweit")));
}
function nameKarte() {
  if (meinName() || ls.get("kt-name-spaeter", false)) return null;
  const feld = nameEingabe("name-eingabe");
  return h("section", { class: "blatt name-karte", "data-k": "name-karte" }, figur("froh"),
    h("div", { class: "stapel", style: "gap:8px" },
      h("h2", null, "Hallo! Wie heißt du?"),
      h("p", { class: "klein leise" }, "Dann kann ich dich mit Namen ansprechen. Andere sehen ihn in der Rangliste."),
      h("div", { class: "eingabe-zeile" }, feld, knopf("Los", () => setzeName(feld.value) || feld.focus(), "name-los", "klein")),
      h("button", { class: "textknopf klein", "data-k": "name-spaeter", onclick: () => { ls.set("kt-name-spaeter", true); render(); } }, "Später")));
}
// Fortschritt pro Prüfung als drei schmale Balken in den Fachfarben (Legende oben auf der Seite)
function fortschrittBalken(pr) {
  const ps = S.index.pruefungen || [];
  return h("div", { class: "pbalken", role: "img", "aria-label": ps.map((p) => pruefName(p) + " " + ((pr || {})[p.id] || 0) + " %").join(", ") },
    ps.map((p) => { const w = Math.max(0, Math.min(100, (pr || {})[p.id] || 0)), b = h("i"); b.style.width = w + "%";
      return h("div", { class: "pb " + fachKlasse(p) }, h("span", { class: "spur" }, b), h("span", { class: "proz" }, w + " %")); }));
}
function legende() {
  return h("div", { class: "pb-legende" }, (S.index.pruefungen || []).map((p) => h("span", { class: fachKlasse(p) }, h("i"), pruefName(p))));
}
const RANG_KLASSE = ["gold", "silber", "bronze"];
function rangZeile(e, rang) {
  const freund = freundUids().has(e.id), offen = S.gem.offen === e.id;
  const kopf = h("button", { class: "rz-kopf", "data-k": e.ich ? "rang-ich" : "rang-" + e.id, "aria-expanded": offen ? "true" : "false", onclick: () => { S.gem.offen = offen ? null : e.id; render(); } },
    h("span", { class: "rang " + (RANG_KLASSE[rang - 1] || "") }, rang),
    avatar(e.name),
    h("span", { class: "rz-mitte" },
      h("span", { class: "rz-name" }, h("b", null, e.name), h("span", { class: "lv" }, "Level " + e.level), e.ich ? h("span", { class: "marker leer" }, "du") : null),
      h("span", { class: "mini leise" }, [serieVon(e) ? [ic("flamme"), " " + serieVon(e) + " · "] : null, e.ich ? (e.privat ? "privat, nur du siehst dich" : e.titel) : zuletzt(e.datum)])),
    h("span", { class: "rz-xp" }, h("b", null, S.gem.sort === "gesamt" ? e.xp : wocheVon(e)), h("span", { class: "mini leise" }, S.gem.sort === "gesamt" ? "XP gesamt" : "XP Woche")));
  const details = offen ? h("div", { class: "rz-details" },
    h("div", { class: "zeile mini leise", style: "gap:12px" }, h("span", null, e.titel), h("span", null, e.xp + " XP gesamt"), h("span", null, e.stempel + " Stempel")),
    e.ich ? knopf("Profil öffnen", () => geh("profil"), "rang-profil", "klein zweit")
      : freund ? (S.gem.entfernen === e.id ? knopf("Ja, entfernen", () => entfreunden(e.id), "entfernen-ja-" + e.id, "klein rot") : knopf("Als Freund:in entfernen", () => { S.gem.entfernen = e.id; render(); }, "entfernen-" + e.id, "klein zweit"))
      : knopf([ic("freunde"), "Als Freund:in hinzufügen"], () => befreunden(e.id, e.name), "befreunden-" + e.id, "klein")) : null;
  return h("div", { class: "rz" + (e.ich ? " ich" : "") + (offen ? " offen" : ""), "data-k": e.ich ? "zeile-ich" : "zeile-" + e.id },
    kopf, fortschrittBalken(e.pr), details,
    !e.ich && S.gem.ansicht === "alle" && !offen ? h("button", { class: "rz-plus" + (freund ? " ist" : ""), "data-k": (freund ? "ist-freund-" : "plus-") + e.id, "aria-label": freund ? e.name + " ist schon befreundet" : e.name + " hinzufügen", disabled: freund ? true : null, onclick: () => befreunden(e.id, e.name) }, ic(freund ? "check" : "plus")) : null);
}
function podest(eintraege) {
  const [a, b, c] = eintraege, wert = (e) => (S.gem.sort === "gesamt" ? e.xp : wocheVon(e));
  const platz = (e, rang) => e ? h("div", { class: "podest-platz p" + rang + (e.ich ? " ich" : "") }, avatar(e.name, true), h("b", { class: "podest-name" }, e.name),
    h("span", { class: "mini leise" }, wert(e) + " XP"), h("div", { class: "podest-sockel" }, rang)) : h("div");
  return h("div", { class: "podest", "data-k": "podest" }, platz(b, 2), platz(a, 1), platz(c, 3));
}
function eintraegeFuer(ansicht) {
  const g = S.gem, ich = { id: S.uid, ich: true, privat: !!S.profil.privat, ...profilDaten() };
  let alle;
  if (ansicht === "alle") alle = (g.liste || []).filter((x) => x.id !== S.uid);
  else { const fu = freundUids(), ausListe = new Map((g.liste || []).map((x) => [x.id, x])); alle = [...fu].map((u) => ausListe.get(u) || g.profile[u]).filter(Boolean); }
  const q = g.suche.trim().toLowerCase();
  if (ansicht === "alle" && q) alle = alle.filter((x) => String(x.name || "").toLowerCase().includes(q));
  const liste = [...alle, ...(ansicht === "alle" && q && !ich.name.toLowerCase().includes(q) ? [] : [ich])];
  const wert = (e) => (g.sort === "gesamt" ? e.xp || 0 : wocheVon(e));
  return liste.sort((x, y) => wert(y) - wert(x) || (y.xp || 0) - (x.xp || 0));
}
function viewFreunde() {
  const g = S.gem, out = [h("section", { class: "stapel", style: "gap:4px" }, h("h1", null, "Freunde und Rangliste"), h("p", { class: "leise" }, "Wer lernt diese Woche am meisten?"))];
  if (!kannFreunde()) {
    out.push(h("div", { class: "blatt stapel" }, h("p", null, "Freund:innen und die Rangliste gibt es auf der Website ", h("strong", null, "prufungstrainer.netlify.app"), ". Dort meldest du dich mit Google an."),
      h("p", { class: "klein leise" }, "Hier in der Claude-App bleibt dein Lernstand in deinem Claude-Konto. Er ist von dem auf der Website getrennt.")));
    return [...out, fuss()];
  }
  if (!S.nutzer) {
    out.push(h("div", { class: "blatt flach klein" }, S.einladung ? "Du wurdest eingeladen! Melde dich an, dann seid ihr befreundet." : "Melde dich mit Google an. Dann siehst du die Rangliste und den Fortschritt deiner Freund:innen."), kontoBox());
    return [...out, fuss()];
  }
  gemeinschaftLaden(false);
  out.push(sichtHinweis());
  if (S.einladung && S.einladung.uid && !freundUids().has(S.einladung.uid)) out.push(h("section", { class: "blatt banner einladung", "data-k": "einladung" },
    avatar(S.einladung.name),
    h("div", { class: "stapel dehn", style: "gap:2px;flex:1 1 160px" }, h("strong", null, S.einladung.name + " lädt dich ein"), h("span", { class: "klein leise" }, "Ihr seht dann gegenseitig euren Fortschritt.")),
    knopf("Annehmen", async () => { const e = S.einladung; S.einladung = null; await befreunden(e.uid, e.name); }, "einladung-ja", "klein"),
    knopf("Nein danke", () => { S.einladung = null; render(); }, "einladung-nein", "klein zweit")));
  const anzahlFreunde = freundUids().size;
  const reiter = h("div", { class: "segment reiter", role: "tablist" },
    [["freunde", "Freunde" + (anzahlFreunde ? " · " + anzahlFreunde : "")], ["alle", "Alle" + (g.liste ? " · " + (g.liste.length + (S.profil.privat ? 1 : g.liste.some((x) => x.id === S.uid) ? 0 : 1)) : "")]].map(([id, text]) =>
      h("button", { role: "tab", "data-k": "reiter-" + id, "aria-selected": g.ansicht === id ? "true" : "false", "aria-pressed": g.ansicht === id ? "true" : "false", onclick: () => { g.ansicht = id; g.offen = null; render(); } }, text)));
  const sortierung = h("div", { class: "segment klein-seg", role: "group", "aria-label": "Sortieren nach" },
    [["woche", "Diese Woche"], ["gesamt", "Gesamt"]].map(([id, text]) => h("button", { "data-k": "sort-" + id, "aria-pressed": g.sort === id ? "true" : "false", onclick: () => { g.sort = id; render(); } }, text)));
  const eintraege = eintraegeFuer(g.ansicht);
  const liste = h("section", { class: "blatt stapel rangblatt" },
    h("div", { class: "zeile", style: "justify-content:space-between;gap:8px" }, sortierung,
      h("button", { class: "textknopf klein", "data-k": "freunde-neu", disabled: S.aktualisiert ? true : null, onclick: aktualisieren }, S.aktualisiert || g.laedt ? "Lädt …" : "Aktualisieren")),
    g.ansicht === "alle" ? (() => { const f = h("input", { class: "eingabe", type: "search", placeholder: "Name suchen", "data-k": "suche", "aria-label": "Name suchen", autocomplete: "off" }); f.value = g.suche;
      f.addEventListener("input", () => { g.suche = f.value; const pos = f.selectionStart; render(); const neu = $app.querySelector('[data-k="suche"]'); if (neu) { neu.focus(); try { neu.setSelectionRange(pos, pos); } catch (e) {} } }); return f; })() : null,
    g.fehler ? h("p", { class: "klein fehler", "data-k": "gem-fehler" }, g.fehler === "permission-denied" ? "Die Rangliste ist noch nicht freigeschaltet (Firebase-Regeln fehlen)." : "Laden hat nicht geklappt (" + g.fehler + ").") : null,
    eintraege.length >= 3 && !g.suche ? podest(eintraege) : null,
    legende(),
    h("div", { class: "rangliste", "data-k": "rangliste" }, eintraege.map((e, i) => rangZeile(e, i + 1))),
    g.ansicht === "freunde" && !anzahlFreunde ? h("p", { class: "klein leise", "data-k": "keine-freunde" }, "Noch keine Freund:innen. Tippe bei „Alle“ auf das Plus, oder schick deinen Einladungslink.") : null,
    g.ansicht === "freunde" && privatFreunde() ? h("p", { class: "mini leise", "data-k": "freunde-privat" }, mehrzahl(privatFreunde(), "Freund:in hat", "Freund:innen haben") + " den Fortschritt privat gestellt.") : null,
    g.liste && g.liste.length >= RANG_MAX && g.ansicht === "alle" ? h("p", { class: "mini leise" }, "Gezeigt werden die " + RANG_MAX + " mit den meisten XP.") : null);
  out.push(reiter, liste);
  out.push(h("section", { class: "blatt stapel" }, h("h2", null, "Freund:innen einladen"),
    h("p", { class: "klein leise" }, "Wer den Link öffnet und sich anmeldet, ist sofort mit dir befreundet."),
    h("div", { class: "zeile", style: "gap:8px" }, knopf([ic("klick"), "Einladungslink kopieren"], () => kopieren(einladungsLink(), "Einladungslink"), "link-kopieren", "klein zweit"))));
  out.push(h("section", { class: "blatt" }, h("div", { class: "einstellung" },
    h("div", { class: "dehn stapel", style: "gap:1px" }, h("span", { class: "fett" }, "Mein Fortschritt ist sichtbar"), h("span", { class: "klein leise" }, S.profil.privat ? "Aus: Niemand sieht deinen Fortschritt, auch Freund:innen nicht." : "An: Angemeldete sehen Name, Level, XP, Serie und Fortschritt in Prozent.")),
    schalter(!S.profil.privat, () => setzePrivat(!S.profil.privat), "sichtbar", "Mein Fortschritt ist sichtbar")),
    g.schreibFehler ? h("p", { class: "klein fehler" }, "Dein Profil konnte nicht gespeichert werden (" + g.schreibFehler + ").") : null));
  return [...out, fuss()];
}
