/* ---------- Freunde (ab 3.7, Fabians Wunsch „Freunde verbinden“) ----------
   Freundschaften sind dieselben wie im Klausurtrainer: Sammlung freundschaften/<von>_<an>, gilt sofort für beide Seiten.
   Jede Person legt ihren Wochenstand in gym/<uid> ab: Name, Trainings und Sätze dieser Woche, Serie in Wochen, letztes Training
   und neue Rekorde der letzten 14 Tage. Lesen dürfen ihn nur die Person selbst und ihre Freund:innen, schreiben nur sie selbst
   (Regel „gym“ in src/firestore.rules, veröffentlicht Fabian in der Firebase-Konsole). Einladung über …/#freund-<uid>.
   Schalter in Mehr: „Freunde sehen meinen Wochenstand“ (aus = Dokument gelöscht). */
const GYM = "gym";
const gymDok = (uid) => FB.fs.doc(FB.db, GYM, uid);
const verweigert = (e) => /permission|insufficient/i.test(String(e && (e.code || e.message || e)));
function meinName() { const n = (S.profilName || (S.nutzer && S.nutzer.displayName) || "").trim().split(/\s+/)[0]; return (n || "Ich").slice(0, 24); }
function gymStand() {
  const alle = trainingsNeu(), ab = montag(jetzt()).setHours(0, 0, 0, 0), woche = alle.filter((tr) => tr.start >= ab);
  const saetze = woche.reduce((a, tr) => a + tr.uebungen.reduce((b, x) => b + x.saetze.filter(zaehlt).length, 0), 0);
  let serie = 0; // Wochen in Folge mit mindestens einem Training; die laufende Woche zählt mit, sobald trainiert wurde
  for (let w = woche.length ? 0 : 1; w < 520; w++) { const von = montag(ab - w * 7 * TAG).setHours(0, 0, 0, 0), bis = montag(ab - (w - 1) * 7 * TAG).setHours(0, 0, 0, 0); if (alle.some((tr) => tr.start >= von && tr.start < bis)) serie++; else break; }
  const l = alle[0], d = l ? new Date(l.start) : null;
  const rek = alle.filter((tr) => tr.start >= jetzt() - 14 * TAG).flatMap((tr) => tr.uebungen.flatMap((x) => x.saetze.filter((s) => s.rekord && zaehlt(s)).map((s) => ({ u: String(uebung(x.u).name).slice(0, 40), w: kgText(s.kg) + " kg × " + s.wdh })))).slice(0, 5);
  // Gemeinsame Trainings der letzten 30 Tage (ab 3.12): Freunde sehen, dass man sie eingetragen hat
  const tagVon = (t) => { const x = new Date(t); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const zus = alle.filter((tr) => tr.start >= jetzt() - 30 * TAG).flatMap((tr) => mitListe(tr).filter((m) => m.uid).map((m) => ({ u: String(m.uid).slice(0, 40), d: tagVon(tr.start), n: String(tr.name || "Training").slice(0, 40) }))).slice(0, 10);
  return { name: meinName(), woche: woche.length, saetze: Math.min(saetze, 2000), serie, letztes: l ? { d: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), n: String(l.name || "Training").slice(0, 40) } : { d: "", n: "" }, rek, ...(zus.length ? { zus } : {}), t: jetzt() };
}
// Eigenen Wochenstand ablegen (nach jedem Abgleich), nur wenn sich etwas geändert hat
async function gymVeroeffentlichen() {
  if (!S.nutzer || !FB.fs) return;
  try {
    if (S.db.einst.freundeSicht === false) { if (S.gymLetzter !== "weg") await FB.fs.deleteDoc(gymDok(S.nutzer.uid)); S.gymLetzter = "weg"; return; }
    const st = gymStand(), schluessel = JSON.stringify({ ...st, t: 0 });
    if (schluessel === S.gymLetzter) return;
    await FB.fs.setDoc(gymDok(S.nutzer.uid), st); S.gymLetzter = schluessel; S.gymRegeln = true;
  } catch (e) { if (verweigert(e)) S.gymRegeln = false; }
}
async function freundeLaden() {
  if (!S.nutzer || !FB.fs || S.freundeLaedt) return;
  S.freundeLaedt = true;
  try {
    const ich = S.nutzer.uid, c = FB.fs.collection(FB.db, "freundschaften");
    const [a, b] = await Promise.all([FB.fs.getDocs(FB.fs.query(c, FB.fs.where("von", "==", ich))), FB.fs.getDocs(FB.fs.query(c, FB.fs.where("an", "==", ich)))]);
    const uids = [...new Set([...a.docs.map((x) => x.data().an), ...b.docs.map((x) => x.data().von)])].filter((u) => u && u !== ich);
    const liste = await Promise.all(uids.map(async (uid) => {
      let p = null; try { const pd = await FB.fs.getDoc(FB.fs.doc(FB.db, "profile", uid)); p = pd.exists() ? pd.data() : null; } catch (e) { /* Profil privat */ }
      try { const g = await FB.fs.getDoc(gymDok(uid)); return g.exists() ? { uid, ...g.data() } : { uid, name: p && p.name, leer: true }; }
      catch (e) { return { uid, name: p && p.name, leer: true, gesperrt: verweigert(e) }; }
    }));
    try { const pd = await FB.fs.getDoc(FB.fs.doc(FB.db, "profile", ich)); if (pd.exists() && pd.data().name) S.profilName = pd.data().name; } catch (e) { /* ohne Profil */ }
    if (liste.some((x) => x.gesperrt)) S.gymRegeln = false;
    S.freunde = { liste: liste.sort((x, y) => (y.woche || 0) - (x.woche || 0) || String(x.name).localeCompare(String(y.name))), t: jetzt() };
    cacheSetzen("kb-freunde", S.freunde.liste);
  } catch (e) { S.freunde = { liste: [], t: jetzt(), fehler: true }; }
  finally { S.freundeLaedt = false; }
  gymVeroeffentlichen(); feedSichtAbgleich(); if (S.ansicht === "feed") renderLeise(); // ab 3.19 im Reiter Freunde
}
async function gymBefreunden(uid) {
  if (!S.nutzer || !FB.fs || !uid || uid === S.nutzer.uid) return false;
  await FB.fs.setDoc(FB.fs.doc(FB.db, "freundschaften", S.nutzer.uid + "_" + uid), { von: S.nutzer.uid, an: uid, t: jetzt() });
  return true;
}
async function gymEntfreunden(uid) {
  const ich = S.nutzer.uid;
  for (const id of [ich + "_" + uid, uid + "_" + ich]) await FB.fs.deleteDoc(FB.fs.doc(FB.db, "freundschaften", id)).catch(() => {});
  S.freunde = { ...(S.freunde || {}), liste: ((S.freunde || {}).liste || []).filter((x) => x.uid !== uid) }; render();
}
// Einladungslink …/#freund-<uid>: merken, nach der Anmeldung verbinden
function einladungAusAdresse() {
  const m = location.hash.match(/^#freund-([A-Za-z0-9]{10,40})$/);
  if (!m) return;
  ls.set("kb-einladung", m[1]); history.replaceState(null, "", location.pathname + location.search);
  if (S.nutzer) einladungAnnehmen(); else { S.hinweis = "Melde dich unter Mehr mit Google an, dann seid ihr verbunden."; zeige("mehr"); }
}
async function einladungAnnehmen() {
  const f = ls.get("kb-einladung", null);
  if (!f || !S.nutzer || !FB.fs) return;
  ls.set("kb-einladung", null);
  if (f === S.nutzer.uid) return;
  try { await gymBefreunden(f); S.hinweis = "Ihr seid jetzt verbunden."; S.freunde = null; zeige("feed", { teil: "freunde" }); }
  catch (e) { S.hinweis = "Verbinden hat nicht geklappt. Öffne den Link noch einmal."; render(); }
}
async function einladen() {
  const link = location.origin + location.pathname + "#freund-" + S.nutzer.uid, text = "Trainier mit mir im Kraftbuch: " + link;
  try { if (navigator.share) { await navigator.share({ title: "Kraftbuch", text: "Trainier mit mir im Kraftbuch", url: link }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); S.hinweis = "Link kopiert. Schick ihn deinem Freund."; } catch (e) { S.hinweis = link; }
  render();
}
// Hat dieser Freund mich als Trainingspartner eingetragen? (aus seinem Wochenstand, ab 3.12)
function mitMirText(x) {
  const ich = S.nutzer && S.nutzer.uid, l = (x.zus || []).filter((z) => z.u === ich); if (!l.length) return null;
  const z = l[0], d = new Date(z.d + "T12:00:00");
  return h("p", { class: "klein", "data-k": "mitmir-" + x.uid }, ic("leute"), " " + (x.name || "Freund") + " hat mit dir trainiert: " + z.n + " am " + datumText(d.getTime()) + (l.length > 1 ? " (" + l.length + " Mal in 30 Tagen)" : ""));
}
// Zusammen trainiert (ab 3.17, Fabian: „besserer Count, wie oft man zusammen trainiert hat“): zählt Tage, nicht Einträge, und nimmt beide Seiten zusammen:
// eigene Trainings mit dem Freund (auch ältere Einträge nur mit Vornamen) und Trainings, in denen der Freund einen selbst eingetragen hat (letzte 30 Tage, aus seinem Wochenstand).
function zusammenZahl(x) {
  const ich = S.nutzer && S.nutzer.uid, vn = vorname(x.name).toLowerCase(), tage = new Map(), diesesJahr = new Date(jetzt()).getFullYear();
  for (const tr of trainingsNeu()) if (mitListe(tr).some((m) => (m.uid ? m.uid === x.uid : vn && m.n.toLowerCase() === vn))) { const k = tagSchluessel(new Date(tr.start)); if (!tage.has(k)) tage.set(k, tr.start); }
  for (const z of x.zus || []) if (z.u === ich && /^\d{4}-\d\d-\d\d$/.test(z.d) && !tage.has(z.d)) tage.set(z.d, new Date(z.d + "T12:00:00").getTime());
  if (!tage.size) return null;
  const zeiten = [...tage.values()], monat = zeiten.filter((t) => t >= jetzt() - 30 * TAG).length, jahr = zeiten.filter((t) => new Date(t).getFullYear() === diesesJahr).length;
  return { zahl: tage.size, monat, jahr, zuletzt: Math.max(...zeiten) };
}
function zusammenZeile(x) {
  const z = zusammenZahl(x); if (!z) return null;
  return h("p", { class: "klein", "data-k": "zusammen-" + x.uid }, ic("leute"), " Zusammen trainiert: " + (z.zahl === 1 ? "1 Mal" : z.zahl + " Mal") + (z.monat && z.monat !== z.zahl ? ", " + z.monat + " davon in den letzten 30 Tagen" : "") + ", zuletzt " + datumText(z.zuletzt));
}
// Ab 3.21 (Fabian: „Wochenstand nicht so schön, weniger ein Wochenstand, sondern einfach mal sehen, wie es bei den anderen abgeht“):
// oben eine Reihe mit allen (Ring grün = heute trainiert, blau = diese Woche), darunter „Neuigkeiten“ als Verlauf (Trainings, Rekorde,
// gemeinsame Trainings, Serien), unten kompakte Karten je Person.
function wannText(dStr) {
  if (!dStr) return ""; const d = new Date(dStr + "T12:00:00"), heute = new Date(jetzt()); heute.setHours(12, 0, 0, 0);
  const n = Math.round((heute - d) / TAG); return n <= 0 ? "heute" : n === 1 ? "gestern" : n < 7 ? "vor " + n + " Tagen" : d.toLocaleDateString("de-DE", { day: "numeric", month: "numeric" });
}
function neuigkeiten(liste) {
  const ich = S.nutzer && S.nutzer.uid, ev = [];
  for (const x of liste) { if (x.leer) continue; const n = x.name || "Freund", d = x.letztes && x.letztes.d;
    if (d) ev.push({ d, x, art: "training", text: [h("strong", null, n), " hat " + (x.letztes.n || "ein Training") + " trainiert"] });
    for (const r of x.rek || []) ev.push({ d: d || "", x, art: "rekord", text: [h("strong", null, n), " hat einen neuen Rekord: " + r.u + " " + r.w] });
    for (const z of (x.zus || []).filter((z) => z.u === ich).slice(0, 2)) ev.push({ d: z.d, x, art: "zusammen", text: [h("strong", null, n), " hat mit dir trainiert: " + z.n] });
    if ((x.serie || 0) >= 3 && d) ev.push({ d, x, art: "serie", text: [h("strong", null, n), " ist seit " + x.serie + " Wochen jede Woche dabei"] }); }
  const rang = { training: 0, zusammen: 1, rekord: 2, serie: 3 };
  return ev.sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : rang[a.art] - rang[b.art])).slice(0, 12);
}
function viewFreunde() {
  if (!S.nutzer) return [h("section", { class: "karte stapel", "data-k": "freunde-anmelden" }, h("h2", null, "Freunde"),
    h("p", { class: "leise" }, "Melde dich unter Mehr mit Google an. Dann siehst du, was bei deinen Freunden los ist, und sie sehen, was du trainierst."),
    h("div", null, knopf("Zu Mehr", () => zeige("mehr"), "freunde-zu-mehr", "klein haupt")))];
  if (!S.freunde) { const c = cacheHolen("kb-freunde"); if (c) S.freunde = { liste: c, t: 0 }; } // ab 3.20: sofort den letzten Stand zeigen
  if (!S.freunde || jetzt() - S.freunde.t > 60000) freundeLaden();
  const F = S.freunde || { liste: [] }, ich = gymStand(), heute = wannText(ich.letztes.d) === "heute";
  const ring = (x) => (x.leer || !x.letztes || !x.letztes.d ? "" : wannText(x.letztes.d) === "heute" ? " heute" : (x.woche || 0) > 0 ? " woche" : "");
  const avatar = (x) => h("span", { class: "avatar", "aria-hidden": "true" }, String(x.name || "?").slice(0, 1).toUpperCase());
  const leiste = h("div", { class: "freunde-leiste", "data-k": "freunde-leiste", role: "list" }, [{ ...ich, uid: "ich", name: ich.name }, ...F.liste].map((x) =>
    h("button", { type: "button", class: "freund-blase" + ring(x), role: "listitem", onclick: () => { const el = document.querySelector('[data-k="freund-' + x.uid + '"]'); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); } },
      avatar(x), h("span", { class: "mini" }, x.uid === "ich" ? "Du" : String(x.name || "Freund").split(" ")[0]), h("span", { class: "mini leise" }, x.leer ? "–" : wannText(x.letztes && x.letztes.d) || "–"))));
  const ev = neuigkeiten(F.liste), symbol = { training: "hantel", rekord: "pokal", zusammen: "leute", serie: "kurve" };
  const verlauf = h("section", { class: "karte stapel eng", "data-k": "freunde-neuigkeiten" }, h("h2", null, "Neuigkeiten"),
    ev.length ? h("ol", { class: "neu-liste" }, ev.map((e) => h("li", { class: "neu-eintrag art-" + e.art }, h("span", { class: "neu-symbol" }, ic(symbol[e.art])),
      h("span", { class: "dehn" }, ...e.text), h("span", { class: "mini leise" }, e.art === "rekord" ? "letzte 2 Wochen" : wannText(e.d)))))
      : h("p", { class: "klein leise" }, F.liste.length ? "Bei deinen Freunden ist gerade noch nichts los." : "Hier siehst du, wann deine Freunde trainieren, neue Rekorde und gemeinsame Trainings."));
  const karte = (x, mein) => h("article", { class: "karte stapel eng freund", "data-k": mein ? "freund-ich" : "freund-" + x.uid },
    h("div", { class: "zeile" }, h("span", { class: "freund-blase klein" + ring(x) }, avatar(x)),
      h("span", { class: "dehn stapel", style: "gap:0" }, h("strong", null, x.name || "Freund"),
        x.leer ? h("span", { class: "klein leise" }, "Noch nicht im Kraftbuch aktiv.")
          : h("span", { class: "klein leise" }, x.woche ? (x.woche + (x.woche === 1 ? " Training" : " Trainings") + " · " + (x.saetze || 0) + " Sätze diese Woche") : "Diese Woche noch kein Training"),
        !x.leer && (x.serie || 0) > 0 ? h("span", null, h("span", { class: "serie-marke" }, ic("kurve"), String(x.serie) + (x.serie === 1 ? " Woche in Folge" : " Wochen in Folge"))) : null)),
    x.leer ? (!mein ? zusammenZeile(x) : null) : [
      x.letztes && x.letztes.d ? h("p", { class: "klein" }, "Zuletzt: " + x.letztes.n + ", " + wannText(x.letztes.d)) : null,
      (x.rek || []).length ? h("p", { class: "klein" }, ic("pokal"), " " + x.rek.map((r) => r.u + " " + r.w).join(" · ")) : null,
      !mein ? mitMirText(x) : null, !mein ? zusammenZeile(x) : null],
    !mein ? h("div", { class: "zeile" }, h("span", { class: "dehn" }), h("button", { type: "button", class: "text-knopf mini" + (S.entfernenFrage === x.uid ? " fehler" : ""), "data-k": "entfernen-" + x.uid, // zweimal tippen, damit niemand aus Versehen verschwindet
      onclick: () => { if (S.entfernenFrage === x.uid) { S.entfernenFrage = null; gymEntfreunden(x.uid); } else { S.entfernenFrage = x.uid; render(); } } }, S.entfernenFrage === x.uid ? "Wirklich entfernen?" : "Entfernen")) : null);
  return [S.gymRegeln === false ? h("p", { class: "karte klein", "data-k": "freunde-regeln" }, "Die Freunde-Funktion wird gerade eingerichtet. Sobald sie freigeschaltet ist, siehst du hier, was bei deinen Freunden los ist.") : null,
    leiste, verlauf,
    S.db.einst.freundeSicht === false ? h("p", { class: "klein leise" }, "Was du trainierst, ist für Freunde verborgen (Mehr › Einstellungen).") : null,
    h("h2", { class: "abschnitt" }, "Alle"), ...F.liste.map((x) => karte(x, false)), karte(ich, true),
    !F.liste.length && !S.freundeLaedt ? h("p", { class: "leise", "data-k": "freunde-leer" }, "Noch keine Freunde verbunden. Schick deinen Link, wer ihn öffnet und sich anmeldet, ist mit dir verbunden. Freunde aus dem Klausurtrainer sind automatisch dabei.") : null,
    knopf([ic("plus"), "Freund einladen"], einladen, "freund-einladen", "haupt breit")].filter(Boolean);
}
