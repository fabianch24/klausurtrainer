/* ---------- Speicher ----------
   Online (Claude-Konto oder Firebase), privat pro Person:
     fortschritt-<modul-id>  {fragen: {<id>: {n, r, l, t, s}}, karten: {<id>: {s, n, f, t}}, lekt: {<modul|vl|lektion>: {t, p}}, reset}
         fragen (auch Aussagen und Reihenfolgen): n Versuche, r richtig, l letzter Versuch sicher richtig (1/0), t Zeit, s Tage in Folge sicher richtig (ab 2 „sitzt“)
         karten: s Stufe (0 neu, ab 1 gelernt), n Abrufe, f davon nicht gewusst, t Zeit
         lekt: abgeschlossene Lektionen im Lernpfad, t Zeit, p bestes Ergebnis in Prozent
         reset: Zeitpunkt des letzten Zurücksetzens. Ältere Einträge (z. B. von einem anderen Gerät) gelten nicht mehr.
     verlauf                 {eintraege: [{ts, datum, p, titel, modus, r, n, g, xp}], vreset: {<prüfung>: Zeit}}
     profil                  {tage: {<JJJJ-MM-TT>: {<gerät>: {x, k, f, p, l, q, e}}}, ziel, zielT, abz: {<stempel>: Zeit}, rek: {klausur: %}}
         tage: pro Tag und Gerät x XP, k Kartenabrufe, f richtige Aufgaben, p perfekte Lektionen, l Lektionen, q Tagesaufgabe belohnt, e Probeklausuren,
               z Lernzeit in Sekunden (ab 5.81). rek: auch Bestwerte der Blitzrunde je Prüfung („blitz-<prüfung>“, ab 5.81).
         Pro Gerät getrennt, damit zwei Geräte am selben Tag sich nichts überschreiben. Serie, Joker und Level werden daraus berechnet.
   localStorage "kt-prog" und "kt-profil" sind Zwischenspeicher und Ersatz, falls nichts online erreichbar ist.
   IDs von Fragen und Karten nie umbenennen oder neu vergeben, sonst geht ihr Stand verloren. */
const modulVon = (id) => (S.items[id] && S.items[id].mid) || S.herkunft[id] || null;
const lektMid = (key) => key.split("|")[0];
function mergeProg(a, b) {
  const out = leer();
  for (const src of [a, b]) {
    for (const [k, v] of Object.entries(src.reset || {})) out.reset[k] = Math.max(out.reset[k] || 0, v || 0);
    for (const [k, v] of Object.entries(src.vreset || {})) out.vreset[k] = Math.max(out.vreset[k] || 0, v || 0);
  }
  for (const art of ["fragen", "karten"]) for (const src of [a, b]) for (const [id, e] of Object.entries(src[art] || {})) {
    const mid = modulVon(id);
    if (mid && (out.reset[mid] || 0) >= (e.t || 0)) continue;
    const x = out[art][id];
    if (!x || (e.t || 0) > (x.t || 0)) out[art][id] = e;
  }
  for (const src of [a, b]) for (const [key, e] of Object.entries(src.lekt || {})) {
    if ((out.reset[lektMid(key)] || 0) >= (e.t || 0)) continue;
    const x = out.lekt[key];
    out.lekt[key] = x ? { t: Math.max(x.t || 0, e.t || 0), p: Math.max(x.p || 0, e.p || 0) } : { t: e.t || 0, p: e.p || 0 };
  }
  const seen = new Set(), alle = [...(a.verlauf || []), ...(b.verlauf || [])].sort((p, q) => (q.ts || 0) - (p.ts || 0));
  for (const v of alle) {
    const k = v.ts + "|" + v.titel;
    if (seen.has(k) || (out.vreset[v.p || "bwa"] || 0) >= (v.ts || 0)) continue;
    seen.add(k); out.verlauf.push(v);
  }
  out.verlauf = verlaufKappen(out.verlauf);
  for (const src of [a, b]) for (const [id, m] of Object.entries(src.meldungen || {})) { const x = out.meldungen[id]; if (m && (!x || (m.t || 0) > (x.t || 0))) out.meldungen[id] = m; }
  return out;
}
function mergeProfil(a, b) {
  const out = leerProfil();
  for (const src of [a, b]) {
    if (!src) continue;
    for (const [d, geraete] of Object.entries(src.tage || {})) for (const [g, e] of Object.entries(geraete || {})) {
      const t = out.tage[d] || (out.tage[d] = {}), x = t[g] || (t[g] = {});
      for (const [k, v] of Object.entries(e || {})) x[k] = Math.max(x[k] || 0, Number(v) || 0);
    }
    if (src.ziel && (src.zielT || 0) >= (out.zielT || 0)) { out.ziel = src.ziel; out.zielT = src.zielT || 0; }
    for (const [id, t] of Object.entries(src.abz || {})) out.abz[id] = Math.min(out.abz[id] || Infinity, t || 0);
    for (const [k, v] of Object.entries(src.rek || {})) out.rek[k] = Math.max(out.rek[k] || 0, v || 0);
    // Name, Freundescode, Teilen: der jüngste Stand gewinnt. Freundesliste pro Code nach Zeit (weg: 1 = entfernt).
    out.lvG = Math.max(out.lvG || 0, src.lvG || 0) || undefined;
    out.codeSeit = Math.max(out.codeSeit || 0, src.codeSeit || 0) || undefined;
    for (const f of ["name", "code", "teilen", "privat", "hinweis"]) if (src[f] != null && (src[f + "T"] || 0) >= (out[f + "T"] || 0)) { out[f] = src[f]; out[f + "T"] = src[f + "T"] || 0; }
    for (const [c, e] of Object.entries(src.fr || {})) { const x = (out.fr || (out.fr = {}))[c]; if (e && (!x || (e.t || 0) > (x.t || 0))) out.fr[c] = e; }
  }
  return out;
}
const mitFrist = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: "timeout" }), ms))]);
const imSpiel = () => !!(S.lektion || S.klausur);
function zuBrowser() { if (!S.store) { S.speicher = "browser"; renderWennRuhig(); } }
const lokalSichern = () => { ls.set("kt-prog", S.prog); ls.set("kt-profil", S.profil); };

// store = { art: "konto" | "google", liste: async () => [{ id, data }], schreibe: async (id, body) => {} }
let schreibKette = Promise.resolve(), letzterAbgleich = 0;
// Holt den Online-Stand und führt ihn mit dem Stand in diesem Browser zusammen. Gibt zurück, was online lag.
async function holen(store) {
  const docs = await mitFrist(store.liste(), 10000);
  const remote = leer(); let rProfil = leerProfil();
  for (const d of docs) {
    const body = d.data || {};
    if (d.id === "verlauf") { remote.verlauf = Array.isArray(body.eintraege) ? body.eintraege : []; remote.vreset = body.vreset || {}; }
    else if (d.id === "profil") rProfil = mergeProfil(leerProfil(), body);
    else if (d.id === "meldungen") remote.meldungen = body.eintraege || {};
    else if (d.id.startsWith("fortschritt-")) {
      const mid = d.id.slice("fortschritt-".length);
      remote.reset[mid] = body.reset || 0;
      for (const art of ["fragen", "karten"]) for (const [id, e] of Object.entries(body[art] || {})) { remote[art][id] = e; S.herkunft[id] = mid; }
      for (const [key, e] of Object.entries(body.lekt || {})) remote.lekt[key] = e;
    }
  }
  S.prog = mergeProg(S.prog, remote); S.profil = mergeProfil(S.profil, rProfil);
  letzterAbgleich = Date.now();
  return { remote, rProfil };
}
// Lädt hoch, was in diesem Browser neuer ist als online.
function hochladen(store, { remote, rProfil }) {
  const mods = new Set();
  for (const art of ["fragen", "karten"]) for (const [id, e] of Object.entries(S.prog[art])) {
    const x = remote[art][id];
    if (!x || (e.t || 0) > (x.t || 0)) { const mid = modulVon(id); if (mid) mods.add(mid); }
  }
  for (const [key, e] of Object.entries(S.prog.lekt)) { const x = remote.lekt[key]; if (!x || (e.t || 0) > (x.t || 0) || (e.p || 0) > (x.p || 0)) mods.add(lektMid(key)); }
  for (const [mid, t] of Object.entries(S.prog.reset)) if (t > (remote.reset[mid] || 0)) mods.add(mid);
  const bekannt = new Set(remote.verlauf.map((v) => v.ts + "|" + v.titel));
  const verlaufNeu = S.prog.verlauf.some((v) => !bekannt.has(v.ts + "|" + v.titel)) || Object.entries(S.prog.vreset).some(([k, t]) => t > (remote.vreset[k] || 0));
  const meldNeu = Object.entries(S.prog.meldungen || {}).some(([id, m]) => !remote.meldungen[id] || (m.t || 0) > (remote.meldungen[id].t || 0));
  lokalSichern();
  return schreibeDocs(store, [...mods], verlaufNeu, stabil(S.profil) !== stabil(rProfil), meldNeu);
}
// Ohne Netz (ab 7.34): Nie auf Grund eines veralteten Stands schreiben, sonst verschwindet online, was ein anderes Gerät inzwischen
// gelernt hat. Alles bleibt in diesem Browser; sobald der Online-Stand wieder lesbar ist, wird zusammengeführt und hochgeladen.
const ohneNetz = (e) => /unavailable|timeout/.test((e && e.code) || "");
async function verbinde(store) {
  let stand = null;
  try { stand = await holen(store); }
  catch (e) { if (!ohneNetz(e)) throw e; letzterAbgleich = 0; }
  S.store = store; S.speicher = store.art; S.ohneNetz = !stand;
  if (stand) schreibKette = schreibKette.then(() => hochladen(store, stand));
}
function abgleichen(store) {
  schreibKette = schreibKette.then(async () => { try { const stand = await holen(store); S.ohneNetz = false; await hochladen(store, stand); pruefeStempel(true); renderWennRuhig(); } catch (e) {} });
}
addEventListener("online", () => { if (S.store) abgleichen(S.store); });
function speichern(mods, mitVerlauf, mitProfil, mitMeldungen) {
  lokalSichern();
  const store = S.store; if (!store) return;
  schreibKette = schreibKette.then(async () => {
    // Liegt der letzte Abgleich länger zurück, erst den Online-Stand holen. So überschreibt ein lange offenes Gerät nichts Neueres.
    if (Date.now() - letzterAbgleich > 90000) {
      try { const stand = await holen(store); S.ohneNetz = false; await hochladen(store, stand); }
      catch (e) { if (ohneNetz(e)) { S.ohneNetz = true; return; } }
    }
    await schreibeDocs(store, mods, mitVerlauf, mitProfil, mitMeldungen);
  });
}
const meldungenSichern = () => speichern([], false, false, true);
async function schreibeDocs(store, mods, mitVerlauf, mitProfil, mitMeldungen) {
  const auftraege = [];
  for (const mid of new Set(mods)) {
    if (!mid) continue;
    const body = { fragen: {}, karten: {}, lekt: {}, reset: S.prog.reset[mid] || 0 };
    for (const art of ["fragen", "karten"]) for (const [id, e] of Object.entries(S.prog[art])) if (modulVon(id) === mid) body[art][id] = e;
    for (const [key, e] of Object.entries(S.prog.lekt)) if (lektMid(key) === mid) body.lekt[key] = e;
    auftraege.push(["fortschritt-" + mid, body]);
  }
  if (mitVerlauf) auftraege.push(["verlauf", { eintraege: S.prog.verlauf, vreset: S.prog.vreset }]);
  if (mitProfil) auftraege.push(["profil", S.profil]);
  if (mitMeldungen) auftraege.push(["meldungen", { eintraege: S.prog.meldungen || {} }]);
  for (const [id, body] of auftraege) await schreibe(store, id, body);
  if (mitProfil && store.art === "google") profilVeroeffentlichen(); // öffentliches Profil mitziehen (oder löschen, wenn privat)
}
// Leere Objekte weglassen: Beim Zusammenführen würde Firestore damit das ganze Feld online leeren.
const ohneLeere = (o) => (!o || typeof o !== "object" || Array.isArray(o) ? o
  : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ohneLeere(v)]).filter(([, v]) => !(v && typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length))));
async function schreibe(store, id, body) {
  const sauber = JSON.parse(JSON.stringify(body)); // Firestore nimmt keine undefined-Werte
  for (let versuch = 0; versuch < 2; versuch++) {
    try { await store.schreibe(id, sauber); S.speicherFehler = null; return; }
    catch (e) {
      const code = (e && e.code) || "unbekannt";
      if (code !== "unavailable" || versuch) { S.speicherFehler = code; return; }
      await new Promise((r) => setTimeout(r, 600 + Math.random() * 1200));
    }
  }
}
// Kommt man zur App zurück (anderes Gerät benutzt, neuer Tag), den Stand auffrischen.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !S.index) return;
  const store = S.store;
  if (store && Date.now() - letzterAbgleich > 60000) {
    abgleichen(store);
  } else renderWennRuhig();
});

async function initSpeicher() {
  // 1) In Claude: Speicher im Claude-Konto
  if (window.claude && typeof window.claude.use === "function") {
    try {
      const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
      const uid = user ? await user.id() : null;
      if (db && uid) {
        const basis = "data/users/" + uid;
        await verbinde({ art: "konto",
          liste: async () => (await db.collection(basis).get()).docs.map((d) => ({ id: d.id, data: d.data() || {} })),
          schreibe: (id, body) => db.doc(basis + "/" + id).set(body) });
        pruefeStempel(true);
        return renderWennRuhig();
      }
    } catch (e) {}
    return zuBrowser();
  }
  // 2) Auf der Website: Google-Anmeldung über Firebase, sobald eine cloud.json daneben liegt
  S.cloud = await ladeCloud(); ls.set("kt-cloud", S.cloud);
  if (S.cloud && ls.get("kt-fb", false)) return googleStart();
  zuBrowser(); anmeldungVorladen();
}
async function ladeCloud() {
  try {
    const r = await fetch("cloud.json", { cache: "no-store" });
    if (!r.ok) return null;
    const c = await r.json();
    return c && c.apiKey && c.projectId && c.appId ? c : null;
  } catch (e) { return null; }
}

/* ---------- Firebase (nur auf der Website) ----------
   Firestore: nutzer/<google-uid>/daten/<fortschritt-…|verlauf|profil|meldungen|z-notiz…> (privat), profile/<uid> (öffentliches Profil),
   freundschaften/<von>_<an>. Regeln: src/firestore.rules.
   Das SDK liegt auf der eigenen Seite (firebase/<version>/), nicht bei Google. App und Anmeldung werden kurz nach dem Laden
   vorgeladen, damit sich das Google-Fenster direkt im Klick öffnet. Safari erlaubt Popups nur ungefähr eine Sekunde nach dem
   Tippen; musste das SDK erst geladen werden, wurde das Fenster blockiert (Ursache der doppelten Anmeldung, 12.11.2026).
   Die Datenbank-Bibliothek (groß) lädt erst nach der Anmeldung. */
const FIREBASE_VERSION = "12.19.0", FB_PFAD = "./firebase/" + FIREBASE_VERSION + "/";
let fbLaden = null, fbBereit = null, dbLaden = null;
function firebase() {
  if (!fbLaden) {
    fbLaden = Promise.all([import(FB_PFAD + "firebase-app.js"), import(FB_PFAD + "firebase-auth.js")])
      .then(([appM, authM]) => { const app = appM.initializeApp(S.cloud); return (fbBereit = { app, authM, auth: authM.getAuth(app) }); })
      .catch((e) => { fbLaden = null; throw e; });
  }
  return fbLaden;
}
function datenbank(fb) {
  if (!dbLaden) dbLaden = import(FB_PFAD + "firebase-firestore.js").then((fsM) => { fb.fsM = fsM; fb.db = fsM.getFirestore(fb.app); return fb; }).catch((e) => { dbLaden = null; throw e; });
  return dbLaden;
}
// Lädt App und Anmeldung im Leerlauf vor (eigene Seite, nichts von Google), sobald jemand nicht angemeldet ist.
// Sofort nach dem ersten Bild, nicht erst im Leerlauf: Im langsamen Handynetz braucht Firebase sonst zu lange (gemessen 12.11.).
// Die Dateien selbst holt der Browser schon beim Seitenaufruf (modulepreload im Kopf der Website, siehe website.py).
function anmeldungVorladen() {
  if (fbLaden || !S.cloud) return;
  setTimeout(() => firebase().catch(() => {}), 0);
}
// Browser in Apps (Instagram, Facebook, TikTok …) lässt Google nicht zu („disallowed_useragent“).
const IN_APP_BROWSER = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|TikTok|musical_ly|BytedanceWebview|LinkedInApp|; wv\)/i.test(navigator.userAgent || "");
const fehlerCode = (e) => { const c = (e && e.code) || "unbekannt"; return /popup-closed|cancelled-popup/.test(c) ? null : c; };
async function googleStart() {
  // Beim Laden: War diese Person in diesem Browser schon angemeldet?
  S.anmeldung = true; renderWennRuhig();
  try {
    const fb = await firebase();
    const user = await new Promise((res) => { const stop = fb.authM.onAuthStateChanged(fb.auth, (u) => { stop(); res(u); }); });
    if (user) return nachAnmeldung(fb, user);
    ls.del("kt-fb");
  } catch (e) { S.anmeldeFehler = fehlerCode(e); }
  S.anmeldung = null; zuBrowser(); renderWennRuhig();
}
// War zuletzt jemand angemeldet, zeigt die App Reiter und Seiten sofort, während die Anmeldung im Hintergrund prüft (ab 7.2).
// Sonst springt die Leiste beim Öffnen von zwei auf vier Reiter. Daten gibt es trotzdem erst mit gültigem Ausweis.
const angemeldetErwartet = () => !S.nutzer && S.speicher === "laedt" && !S.anmeldeFehler && !!S.cloud && !!ls.get("kt-fb", false) && !!ls.get("kt-uid", null);
async function angemeldeter() { const fb = fbBereit || await firebase(); if (!fb.auth.currentUser && fb.auth.authStateReady) await fb.auth.authStateReady(); return fb.auth.currentUser; }
let anmeldeVersuch = 0;
function anmelden() {
  // Das SDK ist vorgeladen, also öffnet signInWithPopup das Fenster noch im Klick. Nur falls nicht, wird jetzt geladen.
  const nr = ++anmeldeVersuch;
  S.anmeldeFehler = null; S.anmeldung = "fenster"; render();
  const los = (fb) => fb.authM.signInWithPopup(fb.auth, new fb.authM.GoogleAuthProvider()).then((r) => nachAnmeldung(fb, r.user));
  (fbBereit ? los(fbBereit) : firebase().then(los)).catch((e) => {
    if (nr !== anmeldeVersuch) return; // abgebrochen oder neuer Versuch läuft schon
    const c = fehlerCode(e);
    // Blockiertes Fenster ist kein Fehler der Person: Das SDK ist jetzt da, ein zweites Tippen öffnet es sicher.
    S.anmeldung = c === "auth/popup-blocked" ? "nochmal" : null; S.anmeldeFehler = c === "auth/popup-blocked" ? null : c; render();
  });
}
function anmeldungAbbrechen() {
  // Firebase merkt ein geschlossenes Fenster auf Handys erst nach bis zu 18 Sekunden. So geht es sofort weiter.
  anmeldeVersuch++; S.anmeldung = null; render();
}
async function nachAnmeldung(fb, user) {
  // Hat zuletzt jemand anderes in diesem Browser gelernt, wird dessen Stand nicht in dieses Konto gemischt.
  const vorher = ls.get("kt-uid", null);
  if (vorher && vorher !== user.uid) { S.prog = leer(); S.profil = leerProfil(); ls.del("kt-prog"); ls.del("kt-profil"); ls.del("kt-aktiv"); }
  notizKonto(vorher, user.uid);
  ls.set("kt-uid", user.uid); ls.set("kt-fb", true);
  S.nutzer = { name: user.displayName || user.email || "Google-Konto", vorname: String(user.displayName || "").trim().split(/\s+/)[0] || "" }; S.uid = user.uid;
  try {
    await datenbank(fb);
    const { collection, doc, documentId, getDocsFromServer, query, setDoc, where } = fb.fsM, pfad = ["nutzer", user.uid, "daten"];
    S.fb = gemeinschaft(fb, user.uid);
    await verbinde({ art: "google",
      // ohne die handschriftlichen Notizen („z-notiz|…“, eigener Weg in 72-notizkonto.js), sonst kämen sie bei jedem Abgleich alle mit
      liste: async () => (await getDocsFromServer(query(collection(fb.db, ...pfad), where(documentId(), "<", "z-notiz")))).docs.map((d) => ({ id: d.id, data: d.data() || {} })),
      // zusammenführen statt ersetzen: Ein Schreiben, das ohne Netz gewartet hat, nimmt online nichts weg
      schreibe: (id, body) => setDoc(doc(fb.db, ...pfad, id), ohneLeere(body), { merge: true }) });
    S.notizen = notizZugriff(fb, user.uid); NOTIZ_KONTO.geholt = 0; notizAbgleich();
    pruefeStempel(true);
    nachAnmeldungGemeinschaft();
    kiStatusLaden(true); // kurz und ohne Modell; der gespeicherte Stand zeigt den Reiter schon vorher
  } catch (e) { S.anmeldeFehler = fehlerCode(e) || "unbekannt"; S.store = null; S.speicher = "browser"; }
  S.anmeldung = null; renderWennRuhig();
}
// Zugriff auf öffentliche Profile, Rangliste und Freundschaften (Regeln: src/firestore.rules)
function gemeinschaft(fb, uid) {
  const { collection, doc, getDoc, getDocs, setDoc, deleteDoc, query, where, orderBy, limit } = fb.fsM, db = fb.db;
  const liste = (q) => getDocs(q).then((r) => r.docs.map((d) => ({ id: d.id, ...d.data() })));
  return {
    uid,
    profilSchreiben: (daten) => setDoc(doc(db, "profile", uid), daten),
    profilLoeschen: () => deleteDoc(doc(db, "profile", uid)),
    profilLesen: async (wer) => { const d = await getDoc(doc(db, "profile", wer)); return d.exists() ? { id: d.id, ...d.data() } : null; },
    rangliste: () => liste(query(collection(db, "profile"), orderBy("xp", "desc"), limit(RANG_MAX))),
    freundschaften: async () => [...await liste(query(collection(db, "freundschaften"), where("von", "==", uid))), ...await liste(query(collection(db, "freundschaften"), where("an", "==", uid)))],
    befreunden: (wer) => setDoc(doc(db, "freundschaften", uid + "_" + wer), { von: uid, an: wer, t: jetzt() }),
    entfreunden: (id) => deleteDoc(doc(db, "freundschaften", id)),
    alteKarte: async (code) => { const d = await getDoc(doc(db, "karten", code)); return d.exists() ? d.data() : null; },
    alteKarteKuerzen: (code, name) => setDoc(doc(db, "karten", code), { uid, name, t: Math.round(jetzt()) }),
    alteKarteLoeschen: (code) => deleteDoc(doc(db, "karten", code)),
  };
}
// Vor dem Abmelden alles hochladen (ab 7.58). Gelingt das nicht, fragt die App, statt den neuen Stand still zu löschen.
async function allesGesichert() {
  const store = S.store; if (!store || navigator.onLine === false) return false;
  S.speicherFehler = null;
  const lauf = schreibKette.then(async () => hochladen(store, await holen(store)));
  schreibKette = lauf.catch(() => {});
  try { await mitFrist(lauf, 8000); } catch (e) { return false; }
  return !S.speicherFehler;
}
async function abmelden(trotzdem) {
  if (trotzdem !== true) {
    if (S.abmeldeStand === "prueft") return;
    S.abmeldeStand = "prueft"; render();
    const gesichert = await allesGesichert();
    if (!gesichert) { S.abmeldeStand = "fragt"; render(); return; }
  }
  S.abmeldeStand = null;
  try { const fb = await firebase(); await fb.authM.signOut(fb.auth); } catch (e) {}
  // Auf geteilten Geräten soll nach dem Abmelden nichts vom Stand zurückbleiben.
  S.store = null; S.nutzer = null; S.anmeldeFehler = null; S.speicher = "browser"; S.prog = leer(); S.profil = leerProfil();
  S.notizen = null; // die Notizen selbst bleiben auf dem Gerät
  S.fb = null; S.uid = null; S.gem = leereGemeinschaft(); S.einladung = null; kiVergessen();
  ls.del("kt-prog"); ls.del("kt-profil"); ls.del("kt-aktiv"); ls.del("kt-fb");
  render();
}

/* ---------- Lernstand einer Prüfung zurücksetzen (XP, Serie und Stempel bleiben) ---------- */
function zuruecksetzen(p) {
  const t = jetzt(), mids = p.module || [];
  for (const mid of mids) S.prog.reset[mid] = t;
  for (const art of ["fragen", "karten"]) for (const id of Object.keys(S.prog[art])) if (mids.includes(modulVon(id))) delete S.prog[art][id];
  for (const key of Object.keys(S.prog.lekt)) if (mids.includes(lektMid(key))) delete S.prog.lekt[key];
  S.prog.vreset[p.id] = t;
  S.prog.verlauf = S.prog.verlauf.filter((v) => (v.p || "bwa") !== p.id);
  const a = ls.get("kt-aktiv", null); if (a && a.pid === p.id) ls.del("kt-aktiv");
  speichern(mids, true, false);
  render();
}
