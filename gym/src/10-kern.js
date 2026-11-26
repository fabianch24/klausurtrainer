/* ---------- Kraftbuch: Kern (Daten, Übungen, Rechnen, Speichern, Abgleich) ----------
   Daten: S.db = { uebungen (eigene), vorlagen, trainings, einst }, jedes Element mit id und t (Zeit der letzten Änderung).
   Gelöschtes bleibt als { id, weg: true, t }, damit das Löschen auf andere Geräte kommt. Das laufende Training liegt in S.aktiv. */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const jetzt = () => Date.now();
const neueId = () => jetzt().toString(36) + Math.random().toString(36).slice(2, 7);
const ls = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* voll oder gesperrt */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch (e) {} },
};
const zahl = (x) => { if (x == null || String(x).trim() === "") return NaN; const n = Number(String(x).trim().replace(",", ".")); return isFinite(n) ? n : NaN; };
const kgText = (n) => (Math.round(n * 100) / 100).toLocaleString("de-DE", { maximumFractionDigits: 2 });
const dauerText = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min"; };
const uhr = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const datumText = (t, lang) => new Date(t).toLocaleDateString("de-DE", lang ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });

/* Übungen: Gruppe und Gerät. Das Gerät bestimmt den Gewichtssprung der Steigerungsempfehlung. */
const GRUPPEN = ["Brust", "Rücken", "Beine", "Schultern", "Arme", "Bauch"];
const GERAETE = { lh: "Langhantel", kh: "Kurzhantel", ma: "Maschine", ka: "Kabel", kg: "Körpergewicht" };
const UEBUNGEN = Object.fromEntries([
  ["bankdruecken", "Bankdrücken", "Brust", "lh"], ["schraegbank", "Schrägbankdrücken", "Brust", "lh"], ["kh-bank", "Kurzhantel-Bankdrücken", "Brust", "kh"],
  ["kh-schraeg", "Schrägbankdrücken mit Kurzhanteln", "Brust", "kh"], ["butterfly", "Butterfly an der Maschine", "Brust", "ma"], ["crossover", "Kabelzug-Crossover", "Brust", "ka"],
  ["brustpresse", "Brustpresse", "Brust", "ma"], ["dips", "Dips", "Brust", "kg"], ["liegestuetze", "Liegestütze", "Brust", "kg"],
  ["kreuzheben", "Kreuzheben", "Rücken", "lh"], ["lh-rudern", "Langhantelrudern", "Rücken", "lh"], ["klimmzuege", "Klimmzüge", "Rücken", "kg"],
  ["latziehen", "Latziehen", "Rücken", "ka"], ["kabelrudern", "Rudern am Kabel", "Rücken", "ka"], ["kh-rudern", "Einarmiges Kurzhantelrudern", "Rücken", "kh"],
  ["tbar", "T-Bar-Rudern", "Rücken", "lh"], ["hyperext", "Hyperextensions", "Rücken", "kg"], ["facepull", "Face Pulls", "Rücken", "ka"],
  ["kniebeugen", "Kniebeugen", "Beine", "lh"], ["frontkniebeugen", "Frontkniebeugen", "Beine", "lh"], ["beinpresse", "Beinpresse", "Beine", "ma"],
  ["rdl", "Rumänisches Kreuzheben", "Beine", "lh"], ["ausfall", "Ausfallschritte", "Beine", "kh"], ["bulgarisch", "Bulgarische Split-Kniebeugen", "Beine", "kh"],
  ["beinstrecker", "Beinstrecker", "Beine", "ma"], ["beinbeuger", "Beinbeuger", "Beine", "ma"], ["hipthrust", "Hip Thrust", "Beine", "lh"],
  ["waden", "Wadenheben", "Beine", "ma"], ["goblet", "Goblet Squat", "Beine", "kh"],
  ["schulterdruecken", "Schulterdrücken", "Schultern", "lh"], ["kh-schulter", "Kurzhantel-Schulterdrücken", "Schultern", "kh"], ["seitheben", "Seitheben", "Schultern", "kh"],
  ["seitheben-kabel", "Seitheben am Kabel", "Schultern", "ka"], ["reverse-fly", "Reverse Butterfly", "Schultern", "ma"], ["arnold", "Arnold Press", "Schultern", "kh"],
  ["lh-curls", "Langhantelcurls", "Arme", "lh"], ["kh-curls", "Kurzhantelcurls", "Arme", "kh"], ["hammercurls", "Hammercurls", "Arme", "kh"],
  ["kabelcurls", "Bizepscurls am Kabel", "Arme", "ka"], ["trizeps-kabel", "Trizepsdrücken am Kabel", "Arme", "ka"], ["stirndruecken", "Stirndrücken", "Arme", "lh"],
  ["trizeps-ueberkopf", "Trizepsstrecken über Kopf", "Arme", "kh"], ["enges-bank", "Enges Bankdrücken", "Arme", "lh"],
  ["crunches", "Crunches", "Bauch", "kg"], ["beinheben", "Hängendes Beinheben", "Bauch", "kg"], ["kabelcrunch", "Kabel-Crunch", "Bauch", "ka"], ["abroller", "Ab-Roller", "Bauch", "kg"],
].map(([id, name, gruppe, geraet]) => [id, { id, name, gruppe, geraet }]));
const VORLAGEN_START = [
  ["start-push", "Push", [["bankdruecken", 3, 8, 150], ["schulterdruecken", 3, 8, 120], ["kh-schraeg", 3, 10, 90], ["seitheben", 3, 12, 60], ["trizeps-kabel", 3, 12, 60]]],
  ["start-pull", "Pull", [["kreuzheben", 3, 5, 180], ["klimmzuege", 3, 8, 120], ["lh-rudern", 3, 8, 120], ["facepull", 3, 15, 60], ["kh-curls", 3, 10, 60]]],
  ["start-beine", "Beine", [["kniebeugen", 3, 6, 180], ["rdl", 3, 8, 120], ["beinpresse", 3, 10, 90], ["beinbeuger", 3, 12, 60], ["waden", 3, 15, 60]]],
];
const EINST_START = { pause: 90, schritt: 2.5 };

const S = { db: null, aktiv: null, ansicht: "training", para: {}, timer: null, nutzer: null, sync: "aus", fehler: null, wahl: null };
function leereDb() {
  const vorlagen = {};
  for (const [id, name, ue] of VORLAGEN_START) vorlagen[id] = { id, name, t: 1, uebungen: ue.map(([u, saetze, ziel, pause]) => ({ u, saetze, ziel, pause })) };
  return { v: 1, uebungen: {}, vorlagen, trainings: {}, einst: { ...EINST_START, t: 0 } };
}
const uebung = (id) => UEBUNGEN[id] || (S.db.uebungen[id] && !S.db.uebungen[id].weg ? S.db.uebungen[id] : null) || { id, name: "Unbekannte Übung", gruppe: "", geraet: "kg" };
const alleUebungen = () => [...Object.values(UEBUNGEN), ...Object.values(S.db.uebungen).filter((u) => !u.weg)].sort((a, b) => a.name.localeCompare(b.name, "de"));
const lebend = (obj) => Object.values(obj).filter((x) => x && !x.weg);
const trainingsNeu = () => lebend(S.db.trainings).sort((a, b) => b.start - a.start); // neueste zuerst

/* Rechnen. Aufwärmsätze (art "w") zählen nicht für Volumen, Rekorde und Empfehlung. */
const zaehlt = (s) => s.ok && s.art !== "w" && s.kg >= 0 && s.wdh > 0;
const e1rm = (kg, wdh) => (wdh <= 1 ? kg : kg * (1 + wdh / 30)); // Epley-Formel
function volumen(tr) { let v = 0; for (const x of tr.uebungen) for (const s of x.saetze) if (zaehlt(s)) v += s.kg * s.wdh; return v; }
// Rekorde einer Übung aus allen fertigen Trainings, optional ohne ein bestimmtes Training
function rekorde(uid, ohne) {
  const r = { kg: 0, e1rm: 0, satzVol: 0, wdh: 0, satz: null };
  for (const tr of trainingsNeu()) {
    if (tr.id === ohne) continue;
    for (const x of tr.uebungen) if (x.u === uid) for (const s of x.saetze) if (zaehlt(s)) {
      r.kg = Math.max(r.kg, s.kg); r.e1rm = Math.max(r.e1rm, e1rm(s.kg, s.wdh)); if (s.kg * s.wdh > r.satzVol) { r.satzVol = s.kg * s.wdh; r.satz = { kg: s.kg, wdh: s.wdh }; } r.wdh = Math.max(r.wdh, s.wdh);
    }
  }
  return r;
}
// Das letzte fertige Training mit dieser Übung (für „Vorher“ und die Empfehlung)
function letzteMit(uid, ohne) {
  for (const tr of trainingsNeu()) if (tr.id !== ohne) { const x = tr.uebungen.find((y) => y.u === uid && y.saetze.some((s) => s.ok)); if (x) return { tr, x }; }
  return null;
}
// Verlauf je Training für die Kurve: bester geschätzter Maximalwert, schwerster Satz, Volumen der Übung
function verlaufUebung(uid) {
  const aus = [];
  for (const tr of trainingsNeu().slice().reverse()) {
    let best = 0, kg = 0, vol = 0, n = 0;
    for (const x of tr.uebungen) if (x.u === uid) for (const s of x.saetze) if (zaehlt(s)) { best = Math.max(best, e1rm(s.kg, s.wdh)); kg = Math.max(kg, s.kg); vol += s.kg * s.wdh; n++; }
    if (n) aus.push({ t: tr.start, e1rm: best, kg, vol });
  }
  return aus;
}
// Steigerung (doppelte Progression): Beim letzten Mal alle Arbeitssätze mit mindestens der Zielzahl geschafft → Gewicht erhöhen.
function empfehlung(x, ohne) {
  const l = letzteMit(x.u, ohne); if (!l) return null;
  const ziel = x.ziel || l.x.ziel, arbeit = l.x.saetze.filter((s) => s.ok && s.art !== "w");
  if (!ziel || !arbeit.length) return null;
  const top = Math.max(...arbeit.map((s) => s.kg)), geraet = uebung(x.u).geraet;
  if (arbeit.every((s) => s.wdh >= ziel)) {
    if (geraet === "kg" && top === 0) return { text: "Letztes Mal alle Sätze geschafft. Heute 1 bis 2 Wiederholungen mehr.", kg: null };
    const schritt = geraet === "kh" ? 2 : S.db.einst.schritt || 2.5;
    return { text: "Letztes Mal alle Sätze mit " + ziel + " geschafft. Heute " + kgText(top + schritt) + " kg probieren.", kg: top + schritt };
  }
  return { text: "Ziel noch nicht ganz erreicht. Bleib bei " + kgText(top) + " kg, bis alle Sätze " + ziel + " Wiederholungen haben.", kg: top };
}

/* Speichern: im Browser sofort, online (wenn angemeldet) kurz danach */
function sichern(monat) {
  ls.set("kb-db", S.db); ls.set("kb-aktiv", S.aktiv);
  if (S.nutzer) { S.offen.add("stamm"); if (monat) S.offen.add(monat); clearTimeout(S.syncUhr); S.syncUhr = setTimeout(hochladen, 1500); }
}
S.offen = new Set();
const monatVon = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
function mische(a, b) { // je Kennung gewinnt die neuere Angabe
  const out = { ...a };
  for (const [id, x] of Object.entries(b || {})) if (x && (!out[id] || (x.t || 0) > (out[id].t || 0))) out[id] = x;
  return out;
}

/* Abgleich über Firebase (gleiches Projekt wie der Klausurtrainer, Dokumente nutzer/<uid>/daten/gym-…) */
const FB = { laden: null };
function fbLaden() {
  if (FB.laden) return FB.laden;
  FB.laden = (async () => {
    const cfg = await (await fetch("cloud.json", { cache: "no-store" })).json();
    if (!cfg || !cfg.apiKey) throw new Error("ohne Firebase");
    const v = "./firebase/12.19.0/";
    const [a, au, fs] = await Promise.all([import(v + "firebase-app.js"), import(v + "firebase-auth.js"), import(v + "firebase-firestore.js")]);
    Object.assign(FB, { a, au, fs, app: a.initializeApp(cfg) });
    FB.auth = au.getAuth(FB.app); FB.db = fs.getFirestore(FB.app);
    au.onAuthStateChanged(FB.auth, (u) => { S.nutzer = u || null; ls.set("kb-angemeldet", !!u); if (u) abgleich(); else S.sync = "aus"; render(); });
    return FB;
  })();
  FB.laden.catch(() => { FB.laden = null; });
  return FB.laden;
}
function anmelden() {
  S.fehler = null;
  if (!FB.auth) { fbLaden().then(() => { S.fehler = "Bitte noch einmal tippen."; render(); }, () => { S.fehler = "Die Anmeldung lädt gerade nicht. Bist du online?"; render(); }); return; }
  FB.au.signInWithPopup(FB.auth, new FB.au.GoogleAuthProvider()).catch((e) => {
    S.fehler = e && e.code === "auth/unauthorized-domain" ? "Diese Adresse ist in Firebase noch nicht freigegeben (siehe Anleitung im Bauplan)." : e && /popup-closed|cancelled/.test(e.code || "") ? null : "Anmeldung hat nicht geklappt. Versuch es noch einmal.";
    render();
  });
}
function abmelden() { if (FB.auth) FB.au.signOut(FB.auth); }
const dok = (name) => FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "gym-" + name);
const sauber = (x) => JSON.parse(JSON.stringify(x));
async function abgleich() {
  if (!S.nutzer || S.sync === "laeuft") return;
  S.sync = "laeuft"; render();
  try {
    const stamm = await FB.fs.getDoc(dok("stamm")), r = stamm.exists() ? stamm.data() : {};
    S.db.uebungen = mische(S.db.uebungen, r.uebungen); S.db.vorlagen = mische(S.db.vorlagen, r.vorlagen);
    if (r.einst && (r.einst.t || 0) > (S.db.einst.t || 0)) S.db.einst = r.einst;
    const monate = new Set([...(r.monate || []), ...Object.values(S.db.trainings).map((x) => monatVon(x.start))]);
    for (const m of monate) {
      const d = await FB.fs.getDoc(dok("t-" + m)), rt = d.exists() ? d.data().trainings || {} : {};
      const vorher = JSON.stringify(Object.values(S.db.trainings).filter((x) => monatVon(x.start) === m));
      S.db.trainings = mische(S.db.trainings, rt);
      if (JSON.stringify(Object.values(rt)) !== vorher || Object.values(S.db.trainings).some((x) => monatVon(x.start) === m && !rt[x.id])) S.offen.add("t-" + m);
    }
    S.offen.add("stamm"); ls.set("kb-db", S.db);
    await hochladen(true); S.sync = "ok";
  } catch (e) { S.sync = "fehler"; }
  render();
}
async function hochladen(imAbgleich) {
  if (!S.nutzer || !FB.fs) return;
  const offen = [...S.offen]; S.offen.clear();
  try {
    for (const name of offen) {
      if (name === "stamm") await FB.fs.setDoc(dok("stamm"), sauber({ uebungen: S.db.uebungen, vorlagen: S.db.vorlagen, einst: S.db.einst, monate: [...new Set(Object.values(S.db.trainings).map((x) => monatVon(x.start)))], t: jetzt() }));
      else { const m = name.slice(2); await FB.fs.setDoc(dok(name), sauber({ trainings: Object.fromEntries(Object.entries(S.db.trainings).filter(([, x]) => monatVon(x.start) === m)), t: jetzt() })); }
    }
    if (!imAbgleich) { S.sync = "ok"; render(); }
  } catch (e) { for (const n of offen) S.offen.add(n); S.sync = "fehler"; if (!imAbgleich) render(); }
}
