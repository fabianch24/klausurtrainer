/* ---------- Übernahme aus dem alten gemeinsamen Firebase-Projekt (ab 3.30, Fabian 09.12.2026: „Kraftbuch und Klausurtrainer trennen“) ----------
   Das Kraftbuch hat ein eigenes Firebase-Projekt (gym/cloud.json). Dieselbe Google-Person bekommt dort eine ANDERE Kennung (uid) als im alten Projekt
   „prufungstrainer“. Darum holt jede Person ihre Daten einmal selbst aus dem alten Projekt (zweite Google-Anmeldung, nur lesend), die App übernimmt:
   - Stamm, Trainingsmonate und Essen: eingemischt (je Eintrag gewinnt der neuere), Essensfotos unverändert kopiert,
   - eigene Posts (neue Kennung, Kommentare der Person unter dem eigenen Post, „Stark“ nur von schon umgezogenen Freunden),
   - Freundschaften: Die alte Kennung der anderen Person wird in „uebernahme/<alte uid>“ nachgeschlagen (jede Person legt dort beim Umzug ihre neue Kennung ab).
     Ist die andere Person noch nicht umgezogen, bleibt sie in nutzer/<uid>/daten/gym-uebernahme (offen) und wird beim nächsten Start (höchstens alle 6 Stunden) verbunden.
   Das alte Projekt bleibt unverändert, nichts wird dort gelöscht. Kommentare anderer unter eigenen Posts lassen sich nicht übernehmen (die Regel erlaubt nur eigene). */
const uebDok = () => FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "gym-uebernahme");

function uebernahmeKarte() {
  if (!S.nutzer || !FB.alt || !S.uebernahme || S.uebernahme === "nein") return null;
  if (S.uebernahme === "fertig") return h("section", { class: "karte stapel", "data-k": "ueb-fertig" }, h("h2", null, "Alte Daten übernommen."), h("p", { class: "klein leise" }, "Deine alten Daten sind übernommen. Freunde werden verbunden, sobald sie sich hier angemeldet und ihre Daten übernommen haben."));
  const laeuft = S.uebernahme === "laeuft";
  return h("section", { class: "karte stapel", "data-k": "ueb-frage" }, h("h2", null, "Alte Daten übernehmen"),
    h("p", { class: "klein leise" }, "Das Kraftbuch hat jetzt ein eigenes Konto, getrennt vom Klausurtrainer. Hol dir einmal deine bisherigen Trainings, Essen, Posts und Freunde aus dem alten Konto. Dafür öffnet sich noch einmal die Google-Anmeldung."),
    S.uebFehler ? h("p", { class: "fehler klein" }, S.uebFehler) : null,
    h("div", { class: "zeile umbruch" }, knopf(laeuft ? "Übernehme …" : "Alte Daten übernehmen", laeuft ? () => {} : uebernehmen, "ueb-start", "haupt klein dehn"), laeuft ? null : knopf("Habe ich nicht", uebernahmeNein, "ueb-nein", "text-knopf klein")));
}

// Beim Start: Gibt es schon einen Marker (gym-uebernahme), ist die Übernahme erledigt und offene Freunde werden verbunden, sonst fragt die Karte.
async function uebernahmeNachlauf() {
  if (!S.nutzer || !FB.fs || !FB.alt) return;
  try {
    const s = await FB.fs.getDoc(uebDok());
    if (!s.exists()) { if (S.uebernahme !== "laeuft" && S.uebernahme !== "fertig") { S.uebernahme = "frage"; renderLeise(); } return; }
    if (S.uebernahme === "frage") { S.uebernahme = null; renderLeise(); }
    const D = s.data(), schl = "kb-ueb-pruefung-" + S.nutzer.uid;
    if ((D.offen || []).length && jetzt() - ls.get(schl, 0) > 6 * 3600000) { ls.set(schl, jetzt()); await freundeAufloesen(D); }
  } catch (e) { /* nächster Start */ }
}

async function uebernahmeNein() {
  try { await FB.fs.setDoc(uebDok(), { offen: [], karte: {}, nein: true, t: jetzt() }); S.uebernahme = null; render(); }
  catch (e) { S.uebFehler = "Übernahme hat nicht geklappt. Versuch es noch einmal."; render(); }
}

// Offene alte Kennungen in „uebernahme“ nachschlagen und verbinden; alte Kennungen in eigenen Trainings (Mittrainierende) auf die neue umstellen
async function freundeAufloesen(D) {
  const karte = { ...(D.karte || {}) }, rest = []; let gefunden = false;
  for (const alt of D.offen || []) {
    try {
      const u = await FB.fs.getDoc(FB.fs.doc(FB.db, "uebernahme", alt));
      if (!u.exists() || !u.data().neu) { rest.push(alt); continue; }
      const neu = u.data().neu; karte[alt] = neu; gefunden = true;
      if (neu !== S.nutzer.uid) await gymBefreunden(neu);
    } catch (e) { rest.push(alt); }
  }
  if (!gefunden) return;
  const monate = new Set();
  for (const tr of Object.values(S.db.trainings)) {
    if (!Array.isArray(tr.mit) || !tr.mit.some((m) => m && m.uid && karte[m.uid])) continue;
    tr.mit = tr.mit.map((m) => (m && m.uid && karte[m.uid] ? { ...m, uid: karte[m.uid] } : m)); tr.t = jetzt(); monate.add("t-" + monatVon(tr.start));
  }
  for (const m of monate) S.offen.add(m);
  await FB.fs.setDoc(uebDok(), sauber({ ...D, offen: rest, karte, t: jetzt() }));
  S.freunde = null; if (monate.size) sichern();
  if (S.ansicht === "feed" || S.ansicht === "profil") freundeLaden();
}

async function postsUebernehmen(adb, altUid, ich) {
  const snap = await FB.fs.getDocs(FB.fs.query(FB.fs.collection(adb, FEED), FB.fs.where("uid", "==", altUid), FB.fs.limit(300)));
  const wer = {}, pre = altUid + "_";
  const neuVon = async (alt) => { if (alt in wer) return wer[alt]; let n = null; try { const u = await FB.fs.getDoc(FB.fs.doc(FB.db, "uebernahme", alt)); n = u.exists() ? u.data().neu : null; } catch (e) { /* unbekannt */ } wer[alt] = n; return n; };
  for (const d of snap.docs) {
    if (!d.id.startsWith(pre)) continue;
    const p = d.data(), id = ich + "_" + d.id.slice(pre.length), z = feedDok(id);
    // kein getDoc vorher: die Regel „feed“ wertet bei einem nicht vorhandenen Dokument resource.data aus und verweigert das Lesen
    const likes = []; for (const l of p.likes || []) { const n = await neuVon(l); if (n) likes.push(n); }
    const neu = { ...p, uid: ich, sicht: [ich] }; if (likes.length) neu.likes = likes; else delete neu.likes; // sicht: gleicht feedSichtAbgleich mit den Freunden ab
    await FB.fs.setDoc(z, neu);
    try {
      const ks = await FB.fs.getDocs(FB.fs.collection(adb, FEED, d.id, "kommentare"));
      for (const k of ks.docs) { const kd = k.data(); if (kd.uid !== altUid || !k.id.startsWith(pre)) continue; await FB.fs.setDoc(FB.fs.doc(FB.db, FEED, id, "kommentare", ich + "_" + k.id.slice(pre.length)), { ...kd, uid: ich }); }
    } catch (e) { /* Kommentare sind nicht kritisch */ }
  }
}

async function uebernehmen() {
  if (S.uebernahme === "laeuft" || !S.nutzer || !FB.alt || !FB.fs) return;
  S.uebernahme = "laeuft"; S.uebFehler = null; render();
  let aa = null, schritt = "Anmeldung";
  try {
    FB.altApp = FB.altApp || FB.a.initializeApp(FB.alt, "alt");
    aa = FB.au.getAuth(FB.altApp);
    const r = await FB.au.signInWithPopup(aa, new FB.au.GoogleAuthProvider());
    const altUid = r.user.uid, adb = FB.fs.getFirestore(FB.altApp), ich = S.nutzer.uid;
    if (S.nutzer.email && r.user.email && S.nutzer.email.toLowerCase() !== r.user.email.toLowerCase()) throw new Error("konto");
    if (altUid === ich) throw new Error("gleich");
    // 1. Stamm, Monate, Essen: einmischen und hochladen
    schritt = "Daten lesen";
    const snap = await FB.fs.getDocs(FB.fs.collection(adb, "nutzer", altUid, "daten")), D = {};
    snap.docs.forEach((x) => { if (x.id.startsWith("gym-")) D[x.id.slice(4)] = x.data(); });
    const st = D.stamm || {};
    S.db.uebungen = mische(S.db.uebungen, st.uebungen); S.db.vorlagen = mische(S.db.vorlagen, st.vorlagen); S.db.koerper = mische(S.db.koerper || {}, st.koerper); S.db.notizen = mische(S.db.notizen || {}, st.notizen);
    if (st.plan && (st.plan.t || 0) > ((S.db.plan || {}).t || 0)) S.db.plan = st.plan;
    if (st.einst && (st.einst.t || 0) > (S.db.einst.t || 0)) S.db.einst = st.einst;
    for (const [name, d] of Object.entries(D)) {
      if (/^t-\d{4}-\d\d$/.test(name)) { S.db.trainings = mische(S.db.trainings, d.trainings || {}); S.offen.add(name); }
      else if (name === "essen") { S.db.essen = mische(S.db.essen || {}, d.essen || {}); S.offen.add("essen"); }
    }
    schritt = "Fotos";
    for (const [name, d] of Object.entries(D)) if (name.startsWith("foto-")) { const z = dok(name); if (!(await FB.fs.getDoc(z)).exists()) await FB.fs.setDoc(z, d); }
    ls.set("kb-db", S.db); S.offen.add("stamm"); offenMerken();
    // 2. Zuordnung alt -> neu ablegen (Freunde schlagen hier nach), dann eigene Posts
    schritt = "Zuordnung";
    const zu = FB.fs.doc(FB.db, "uebernahme", altUid);
    if (!(await FB.fs.getDoc(zu)).exists()) await FB.fs.setDoc(zu, { neu: ich, t: Math.round(jetzt()) });
    schritt = "Posts";
    await FB.fs.setDoc(FB.fs.doc(FB.db, "nutzer", ich, "daten", "gym-uebernahme-log"), { schritt: "Posts begonnen", t: Math.round(jetzt()) }).catch(() => {});
    await postsUebernehmen(adb, altUid, ich);
    schritt = "Freunde";
    // 3. Freundschaften merken, Marker setzen (ab hier gilt die Übernahme als erledigt)
    const c = FB.fs.collection(adb, "freundschaften");
    const [a, b] = await Promise.all([FB.fs.getDocs(FB.fs.query(c, FB.fs.where("von", "==", altUid))), FB.fs.getDocs(FB.fs.query(c, FB.fs.where("an", "==", altUid)))]);
    const offen = [...new Set([...a.docs.map((x) => x.data().an), ...b.docs.map((x) => x.data().von)])].filter((u) => u && u !== altUid);
    const marker = { offen, karte: {}, alt: altUid, t: jetzt() };
    schritt = "Abschluss";
    await FB.fs.setDoc(uebDok(), sauber(marker));
    FB.au.signOut(aa).catch(() => {});
    S.uebernahme = "fertig"; S.feed = null; S.freunde = null; render();
    await hochladen();
    await freundeAufloesen(marker);
    render();
  } catch (e) {
    const code = (e && (e.code || e.message)) || "";
    try { await FB.fs.setDoc(FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "gym-uebernahme-log"), { schritt, code: String(code).slice(0, 200), text: String(e && e.message).slice(0, 300), t: Math.round(jetzt()) }); } catch (x) { /* nur zur Diagnose */ }
    S.uebernahme = "frage";
    S.uebFehler = /popup-closed|cancelled/.test(code) ? null : code === "konto" ? "Das war ein anderes Google-Konto als hier. Wähl dasselbe Konto." : "Übernahme hat nicht geklappt (" + schritt + ": " + String(code).slice(0, 60) + "). Versuch es noch einmal.";
    if (aa) FB.au.signOut(aa).catch(() => {});
    render();
  }
}
