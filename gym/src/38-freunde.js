/* ---------- Freunde (ab 3.7, Fabians Wunsch „Freunde verbinden“) ----------
   Freundschaften sind dieselben wie im Klausurtrainer: Sammlung freundschaften/<von>_<an>, gilt sofort für beide Seiten.
   Jede Person legt ihren Wochenstand in gym/<uid> ab: Name, Trainings und Sätze dieser Woche, Serie in Wochen, letztes Training
   und neue Rekorde der letzten 14 Tage. Lesen dürfen ihn nur die Person selbst und ihre Freund:innen, schreiben nur sie selbst
   (Regel „gym“ in src/firestore.rules, veröffentlicht Fabian in der Firebase-Konsole). Einladung über …/#freund-<uid>.
   Schalter in Mehr: „Freunde sehen meinen Wochenstand“ (aus = Dokument gelöscht). */
const GYM = "gym";
const gymDok = (uid) => FB.fs.doc(FB.db, GYM, uid);
const verweigert = (e) => /permission|insufficient/i.test(String(e && (e.code || e.message || e)));
function meinName() { const n = ((S.db && S.db.einst && S.db.einst.profilName) || S.profilName || (S.nutzer && S.nutzer.displayName) || "").trim().split(/\s+/)[0]; return (n || "Ich").slice(0, 24); }
function gymStand() {
  const alle = trainingsNeu(), ab = montag(jetzt()).setHours(0, 0, 0, 0), woche = alle.filter((tr) => tr.start >= ab);
  const saetze = woche.reduce((a, tr) => a + tr.uebungen.reduce((b, x) => b + x.saetze.filter(zaehlt).length, 0), 0);
  let serie = 0; // Wochen in Folge mit mindestens einem Training; die laufende Woche zählt mit, sobald trainiert wurde
  for (let w = woche.length ? 0 : 1; w < 520; w++) { const von = montag(ab - w * 7 * TAG).setHours(0, 0, 0, 0), bis = montag(ab - (w - 1) * 7 * TAG).setHours(0, 0, 0, 0); if (alle.some((tr) => tr.start >= von && tr.start < bis)) serie++; else break; }
  const l = alle[0], d = l ? new Date(l.start) : null;
  const rek = alle.filter((tr) => tr.start >= jetzt() - 14 * TAG).flatMap((tr) => tr.uebungen.flatMap((x) => x.saetze.filter((s) => s.rekord && zaehlt(s)).map((s) => ({ u: String(uebung(x.u).name).slice(0, 40), w: satzKurz(x.u, s).replace(/^([+]?[\d,]+) × /, "$1 kg × ") })))).slice(0, 5);
  // Gemeinsame Trainings der letzten 30 Tage (ab 3.12): Freunde sehen, dass man sie eingetragen hat
  const tagVon = (t) => { const x = new Date(t); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const zus = alle.filter((tr) => tr.start >= jetzt() - 30 * TAG).flatMap((tr) => mitListe(tr).filter((m) => m.uid).map((m) => ({ u: String(m.uid).slice(0, 40), d: tagVon(tr.start), n: String(tr.name || "Training").slice(0, 40) }))).slice(0, 10);
  return { name: meinName(), woche: woche.length, saetze: Math.min(saetze, 2000), serie, letztes: l ? { d: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), n: String(l.name || "Training").slice(0, 40) } : { d: "", n: "" }, rek, ...(zus.length ? { zus } : {}), ...(meinBild() && S.avaErlaubt !== false ? { ava: meinBild() } : {}), t: jetzt() };
}
// Eigenen Wochenstand ablegen (nach jedem Abgleich), nur wenn sich etwas geändert hat
async function gymVeroeffentlichen() {
  if (!S.nutzer || !FB.fs) return;
  try {
    if (S.db.einst.freundeSicht === false) { if (S.gymLetzter !== "weg") await FB.fs.deleteDoc(gymDok(S.nutzer.uid)); S.gymLetzter = "weg"; return; }
    const st = gymStand(), schluessel = JSON.stringify({ ...st, t: 0 });
    if (schluessel === S.gymLetzter) return;
    try { await FB.fs.setDoc(gymDok(S.nutzer.uid), st); }
    catch (e) { if (!st.ava || !verweigert(e)) throw e; S.avaErlaubt = false; delete st.ava; await FB.fs.setDoc(gymDok(S.nutzer.uid), st); } // Regel ohne Profilbild: ohne Bild speichern
    S.gymLetzter = schluessel; S.gymRegeln = true;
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
  } catch (e) { S.freunde = { liste: (S.freunde && S.freunde.liste) || [], t: jetzt() - 50000, fehler: true }; } // ab 3.25: alte Liste bleiben lassen, gleich neu versuchen
  finally { S.freundeLaedt = false; }
  gymVeroeffentlichen(); feedSichtAbgleich(); if (["feed", "profil", "freund"].includes(S.ansicht)) renderLeise(); // ab 3.19 im Reiter Freunde, ab 3.26 auch im Profil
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
  if (S.nutzer) einladungAnnehmen(); else { S.hinweis = "Melde dich mit Google an, dann seid ihr verbunden."; zeige("profil"); }
}
async function einladungAnnehmen() {
  const f = ls.get("kb-einladung", null);
  if (!f || !S.nutzer || !FB.fs) return;
  ls.set("kb-einladung", null);
  if (f === S.nutzer.uid) return;
  try { await gymBefreunden(f); S.hinweis = "Ihr seid jetzt verbunden."; S.freunde = null; zeige("feed"); }
  catch (e) { S.hinweis = "Verbinden hat nicht geklappt. Öffne den Link noch einmal."; render(); }
}
async function einladen() {
  const link = location.origin + location.pathname + "#freund-" + S.nutzer.uid, text = "Trainier mit mir im Kraftbuch: " + link;
  try { if (navigator.share) { await navigator.share({ title: "Kraftbuch", text: "Trainier mit mir im Kraftbuch", url: link }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); S.hinweis = "Link kopiert. Schick ihn deinem Freund."; } catch (e) { S.hinweis = link; }
  render();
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
// Ab 3.21 (Fabian: „Wochenstand nicht so schön, weniger ein Wochenstand, sondern einfach mal sehen, wie es bei den anderen abgeht“):
// oben eine Reihe mit allen (Ring grün = heute trainiert, blau = diese Woche), darunter „Neuigkeiten“ als Verlauf (Trainings, Rekorde,
// gemeinsame Trainings, Serien), unten kompakte Karten je Person.
function wannText(dStr) {
  if (!dStr) return ""; const d = new Date(dStr + "T12:00:00"), heute = new Date(jetzt()); heute.setHours(12, 0, 0, 0);
  const n = Math.round((heute - d) / TAG); return n <= 0 ? "heute" : n === 1 ? "gestern" : n < 7 ? "vor " + n + " Tagen" : d.toLocaleDateString("de-DE", { day: "numeric", month: "numeric" });
}
// Ab 3.26 ersetzt das Profil (33-profil.js) die Ansicht „Aktivität“ mit Neuigkeiten und Freundeskarten (Fabian: „weniger ist mehr, vom Text überrumpelt“).
