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
const GRUPPEN = ["Brust", "Rücken", "Beine", "Schultern", "Arme", "Bauch", "Ganzkörper", "Dehnen", "Ausdauer"];
const GERAETE = { lh: "Langhantel", kh: "Kurzhantel", ma: "Maschine", ka: "Kabel", kg: "Körpergewicht", sm: "Multipresse", kb: "Kettlebell", band: "Band", so: "Sonstiges", ca: "Ausdauergerät", sz: "SZ-Stange" };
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
  ["kabelcurls", "Bizepscurls am Kabel", "Arme", "ka"], ["trizeps-kabel", "Trizepsdrücken am Kabel", "Arme", "ka"], ["stirndruecken", "Stirndrücken", "Arme", "lh"], ["sz-schraeg-skull", "Skullcrusher mit SZ-Stange auf der Schrägbank", "Arme", "sz"],
  ["trizeps-ueberkopf", "Trizepsstrecken über Kopf", "Arme", "kh"], ["enges-bank", "Enges Bankdrücken", "Arme", "lh"],
  ["crunches", "Crunches", "Bauch", "kg"], ["beinheben", "Hängendes Beinheben", "Bauch", "kg"], ["kabelcrunch", "Kabel-Crunch", "Bauch", "ka"], ["abroller", "Ab-Roller", "Bauch", "kg"],
  ["kh-rdl", "Rumänisches Kreuzheben mit Kurzhanteln", "Beine", "kh"], ["vorgebeugt-seitheben", "Vorgebeugtes Seitheben", "Schultern", "kh"], ["kh-waden", "Wadenheben mit Kurzhanteln", "Beine", "kh"],
  ["kabelcurl-einarmig", "Einarmiger Bizepscurl am Kabel", "Arme", "ka"], // ab 3.17 (Fabian), Variante von Bizepscurl
].map(([id, name, gruppe, geraet]) => [id, { id, name, gruppe, geraet }]));
/* Muskeln für „Sätze pro Muskel“: Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben */
const MUSKELN = [["brust", "Brust"], ["lat", "Breiter Rücken"], ["oben", "Oberer Rücken"], ["unten", "Unterer Rücken"], ["sv", "Vordere Schulter"], ["ss", "Seitliche Schulter"], ["sh", "Hintere Schulter"],
  ["bizeps", "Bizeps"], ["trizeps", "Trizeps"], ["quad", "Vorderer Oberschenkel"], ["ham", "Hinterer Oberschenkel"], ["po", "Gesäß"], ["waden", "Waden"], ["bauch", "Bauch"]];
const MUSKEL_NAME = Object.fromEntries(MUSKELN);
const MUSKEL_VON = {
  "sz-schraeg-skull": "trizeps|", "kabelcurl-einarmig": "bizeps|",
  bankdruecken: "brust|trizeps sv", schraegbank: "brust sv|trizeps", "kh-bank": "brust|trizeps sv", "kh-schraeg": "brust sv|trizeps", butterfly: "brust|sv", crossover: "brust|sv",
  brustpresse: "brust|trizeps sv", dips: "brust trizeps|sv", liegestuetze: "brust|trizeps sv", kreuzheben: "po ham unten|quad oben", "lh-rudern": "lat oben|sh bizeps unten",
  klimmzuege: "lat|bizeps oben", latziehen: "lat|bizeps oben", kabelrudern: "oben lat|bizeps sh", "kh-rudern": "lat oben|bizeps sh", tbar: "oben lat|bizeps sh", hyperext: "unten po|ham",
  facepull: "sh oben|", kniebeugen: "quad po|unten", frontkniebeugen: "quad|po oben", beinpresse: "quad po|", rdl: "ham po|unten", "kh-rdl": "ham po|unten", ausfall: "quad po|ham",
  bulgarisch: "quad po|ham", beinstrecker: "quad|", beinbeuger: "ham|", hipthrust: "po|ham", waden: "waden|", "kh-waden": "waden|", goblet: "quad po|",
  schulterdruecken: "sv|trizeps ss", "kh-schulter": "sv|trizeps ss", seitheben: "ss|", "seitheben-kabel": "ss|", "reverse-fly": "sh|oben", "vorgebeugt-seitheben": "sh|oben", arnold: "sv ss|trizeps",
  "lh-curls": "bizeps|", "kh-curls": "bizeps|", hammercurls: "bizeps|", kabelcurls: "bizeps|", "trizeps-kabel": "trizeps|", stirndruecken: "trizeps|", "trizeps-ueberkopf": "trizeps|",
  "enges-bank": "trizeps brust|sv", crunches: "bauch|", beinheben: "bauch|", kabelcrunch: "bauch|", abroller: "bauch|lat",
};
const GRUPPE_MUSKELN = { Brust: "brust|trizeps sv", "Rücken": "lat oben|bizeps", Beine: "quad po|ham", Schultern: "sv ss|trizeps", Arme: "bizeps trizeps|", Bauch: "bauch|" };
function muskelnVon(uid) {
  const k = !MUSKEL_VON[uid] && KATALOG[uid], m = (MUSKEL_VON[uid] || (k ? k.haupt + "|" + k.hilf : GRUPPE_MUSKELN[uebung(uid).gruppe]) || "|").split("|"), gilt = (x) => !!MUSKEL_NAME[x];
  return { haupt: m[0].split(" ").filter(gilt), hilf: (m[1] || "").split(" ").filter(gilt) };
}
// Fotos je Übung (Start- und Endposition), trägt bauen.py ein. Ohne Foto zeigt die App ein Symbol.
const BILDER = {};
const I18N_EN = {}; // beim Bauen eingesetzt (ab 3.4): Wörterbuch deutsch → englisch
const VARIANTEN = {}; // ab 3.8: Gruppe → Kennungen, Hauptvariante zuerst (gym/werkzeug/katalog.py, Felder v, vt, vh, vn)
const KATALOG = {}; // ab 3.0: über 700 Übungen von RepDB (katalog.json), lädt beim Start. BILDER: 2 Start und Ende, 1 ein Bild
// Ordner „abb“ (ab 3.1): neue Adresse, damit iPhones keine alten Fotos aus dem Zwischenspeicher zeigen. Alle Bilder im selben Zeichenstil von RepDB.
const BILD_STAND = "?2"; // ab 3.14 einheitliche Bilder, neuer Stand umgeht den 30-Tage-Zwischenspeicher
const bildVon = (uid) => (BILDER[uid] ? ["abb/" + uid + "-0.webp" + BILD_STAND, "abb/" + uid + (BILDER[uid] === 2 ? "-1" : "-0") + ".webp" + BILD_STAND, "abb/" + uid + "-k.webp" + BILD_STAND] : null); // Start, Ende, Vorschau
const VORLAGEN_START = [
  ["start-push", "Push", [["bankdruecken", 3, 8, 150], ["schulterdruecken", 3, 8, 120], ["kh-schraeg", 3, 10, 90], ["seitheben", 3, 12, 60], ["trizeps-kabel", 3, 12, 60]]],
  ["start-pull", "Pull", [["kreuzheben", 3, 5, 180], ["klimmzuege", 3, 8, 120], ["lh-rudern", 3, 8, 120], ["facepull", 3, 15, 60], ["kh-curls", 3, 10, 60]]],
  ["start-beine", "Beine", [["kniebeugen", 3, 6, 180], ["rdl", 3, 8, 120], ["beinpresse", 3, 10, 90], ["beinbeuger", 3, 12, 60], ["waden", 3, 15, 60]]],
];
const EINST_START = { pause: 90, schritt: 2.5, stange: 20, szStange: 10, reserve: true, pauseAuto: true, scheiben: [20, 15, 10, 5, 2.5, 1.25], khSchritt: 2.5, wach: true, sprache: "de" };
// Pause je Übung (ab 2.3, Fabian): große Grundübungen 2:30, andere Grundübungen 2:00, Isolationsübungen 1:15. Grundlage: Bei Grundübungen
// bringen längere Pausen (etwa 2 bis 3 Minuten) mehr Kraft und Muskelaufbau als 1 Minute (Schoenfeld et al. 2016; Grgic et al. 2017).
const GRUND_GROSS = new Set(["kreuzheben", "kniebeugen", "frontkniebeugen", "beinpresse", "rdl", "kh-rdl", "bankdruecken", "schraegbank", "lh-rudern", "hipthrust", "bulgarisch", "tbar"]);
const GRUND = new Set([...GRUND_GROSS, "kh-bank", "kh-schraeg", "brustpresse", "dips", "liegestuetze", "klimmzuege", "latziehen", "kabelrudern", "kh-rudern", "ausfall", "goblet", "schulterdruecken", "kh-schulter", "arnold", "enges-bank"]);
const pauseFuer = (u) => { const k = KATALOG[u];
  if (S.db.einst.pauseAuto === false || (!UEBUNGEN[u] && !k)) return S.db.einst.pause || 90;
  if (k) return k.art !== "v" ? 75 : (k.geraet === "lh" || k.geraet === "sm") && /quad|ham|po|brust|lat/.test(k.haupt) ? 150 : 120;
  return GRUND_GROSS.has(u) ? 150 : GRUND.has(u) ? 120 : 75; };
const pauseVon = (x) => x.pause || pauseFuer(x.u);
// Wiederholungs- oder Zeitbereich je Übung (ab 3.1): große Grundübungen 6 bis 10, andere Grundübungen 8 bis 12, Isolation 10 bis 15, Bauch 12 bis 20,
// Halteübungen 20 bis 45 Sekunden, Dehnen 30 bis 60 Sekunden, Ausdauer 10 bis 20 Minuten
const EINHEIT_NAME = { wdh: "Wiederholungen", s: "Sekunden", min: "Minuten" };
function standardBereich(u) {
  const e = uebung(u), k = KATALOG[u], name = (e.name || "") + " " + ((k && k.name_en) || "");
  if (e.gruppe === "Ausdauer") return { ziel: 10, bis: 20, einheit: "min" };
  if (e.gruppe === "Dehnen") return { ziel: 30, bis: 60, einheit: "s" };
  if (/halten|\bhold\b|plank|unterarmstütz|seitstütz|wall sit|shoulderstand|single-leg stand/i.test(name)) return { ziel: 20, bis: 45, einheit: "s" }; // ab 3.26: „stütz“ traf auch Liegestütz und Brustgestütztes Rudern
  if (e.gruppe === "Bauch") return { ziel: 12, bis: 20, einheit: "wdh" };
  if (GRUND_GROSS.has(u)) return { ziel: 6, bis: 10, einheit: "wdh" };
  if (GRUND.has(u) || (k && k.art === "v")) return { ziel: 8, bis: 12, einheit: "wdh" };
  return { ziel: 10, bis: 15, einheit: "wdh" };
}
// Machbare Gewichte (ab 3.1, Fabian: „Keine 25-kg-Scheiben, die nächste Kurzhantel ist 2,5 kg schwerer“). Einstellungen in „Mehr“.
const gewichtsSchritt = (g) => { const E = S.db.einst, kleinste = Math.min(...((E.scheiben && E.scheiben.length) ? E.scheiben : [1.25]));
  return g === "kh" || g === "kb" ? E.khSchritt || 2.5 : g === "lh" || g === "sm" || g === "sz" ? Math.max(E.schritt || 2.5, 2 * kleinste) : E.schritt || 2.5; };
// Gewicht der leeren Stange (ab 3.17: SZ-Stange eigenes Gewicht, Standard 10 kg, Fabian: „SZ-Stange hat keine 20 kg“)
const stangeVon = (g) => (g === "lh" || g === "sm" ? S.db.einst.stange || 20 : g === "sz" ? S.db.einst.szStange || 10 : 0);
function naechstesGewicht(kg, g, stufen) { // auf das nächste machbare Gewicht runden und um stufen Schritte verschieben
  const s = gewichtsSchritt(g), basis = stangeVon(g);
  return Math.max(basis, Math.round((Math.round((kg - basis) / s) + stufen) * s * 100) / 100 + basis);
}
// Richtwerte Arbeitssätze pro Muskel und Woche (ab 2.3): Studien sehen meist 10 bis 20 Sätze als guten Bereich (Schoenfeld, Ogborn & Krieger 2017;
// Baz-Valle et al. 2022). Muskeln, die bei Grundübungen stark mitarbeiten (vordere Schulter, unterer Rücken), brauchen weniger eigene Sätze. Hilfsmuskeln zählen halb.
const RICHTWERT = { brust: [10, 20], lat: [10, 20], oben: [8, 16], unten: [4, 10], sv: [4, 12], ss: [8, 20], sh: [6, 16], bizeps: [8, 16], trizeps: [8, 16], quad: [10, 20], ham: [8, 16], po: [8, 16], waden: [8, 16], bauch: [6, 16] };

const S = { db: null, aktiv: null, ansicht: "training", para: {}, timer: null, nutzer: null, sync: "aus", fehler: null, wahl: null };
function leereDb() {
  const vorlagen = {};
  for (const [id, name, ue] of VORLAGEN_START) vorlagen[id] = { id, name, t: 1, uebungen: ue.map(([u, saetze, ziel, pause]) => ({ u, saetze, ziel, pause })) };
  return { v: 1, uebungen: {}, vorlagen, trainings: {}, koerper: {}, essen: {}, notizen: {}, plan: null, einst: { ...EINST_START, t: 0 } };
}
const lokal = (e) => (S.db && S.db.einst.sprache === "en" && e && e.name_en ? { ...e, name: e.name_en, name_de: e.name, vn: e.vne || e.vn, vt: e.vte || e.vt } : e); // Übungsname in der gewählten Sprache (ab 3.4)
const uebung = (id) => lokal(UEBUNGEN[id] || (S.db.uebungen[id] && !S.db.uebungen[id].weg ? S.db.uebungen[id] : null) || KATALOG[id] || { id, name: "Unbekannte Übung", gruppe: "", geraet: "kg" });
// Varianten (ab 3.8): In Listen steht je Gruppe nur die erste (Hauptvariante); gewählt wird die Variante in der Übung.
const verborgeneVariante = (u) => !!(u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 && VARIANTEN[u.v][0] !== u.id);
const variantenVon = (u) => (u && u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 ? VARIANTEN[u.v].map(uebung) : []);
const listenName = (u) => (variantenVon(u).length && u.vn) || u.name;
function bevorzugteVariante(id) { // zuletzt trainierte Variante der Gruppe, sonst die gewählte
  const ids = variantenVon(uebung(id)).map((u) => u.id);
  if (!ids.length) return id;
  for (const tr of trainingsNeu()) { const x = tr.uebungen.find((y) => ids.includes(y.u)); if (x) return x.u; }
  return id;
}
const alleUebungen = () => [...Object.values(UEBUNGEN).filter((u) => !verborgeneVariante(u)), ...Object.values(S.db.uebungen).filter((u) => !u.weg), ...Object.values(KATALOG).filter((u) => !u.aus && !verborgeneVariante(u))].map(lokal).sort((a, b) => listenName(a).localeCompare(listenName(b), "de")); // ab 3.28 eine alphabetische Liste
const lebend = (obj) => Object.values(obj).filter((x) => x && !x.weg);
// ab 3.62: zwischengespeichert, solange sich die Trainings nicht ändern (Schlüssel: Objekt, Anzahl, Summe aus t und start). Nicht verändern, nur lesen.
let trCache = { db: null, key: "", liste: [] };
function trainingsNeu() { // neueste zuerst
  const T = S.db.trainings; let n = 0, sum = 0; for (const k in T) { const tr = T[k]; n++; sum += (tr.t || 0) + (tr.start || 0) + (tr.weg ? 1 : 0); }
  const key = n + ":" + sum; if (trCache.db === T && trCache.key === key) return trCache.liste;
  trCache = { db: T, key, liste: lebend(T).sort((a, b) => b.start - a.start) }; return trCache.liste;
}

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
// Nächstes Ziel je Übung (doppelte Progression, ab 3.1 mit Rückschritt-Erkennung und machbaren Gewichten). Erst Wiederholungen bis zum oberen Ende
// des Bereichs, dann das nächste machbare Gewicht und zurück zum unteren Ende. Mehr Wiederholungen wirken für Muskelaufbau ähnlich wie mehr Gewicht
// (Plotkin et al. 2022). Viel Luft (im Schnitt 3 oder mehr Wiederholungen in Reserve) erlaubt einen größeren Schritt, weniger als beim Training davor
// bei gleichem Gewicht spricht gegen eine Steigerung (Helms et al. 2016).
function letzteZwei(uid, ohne) { const aus = []; for (const tr of trainingsNeu()) { if (aus.length > 1) break; if (tr.id === ohne || tr.leicht) continue; /* ab 3.54: leichte Woche zählt nicht für die Steigerung */ const x = tr.uebungen.find((y) => y.u === uid && y.saetze.some((s) => s.ok)); if (x) aus.push({ tr, x }); } return aus; }
function empfehlung(x, ohne) { const e = empfehlungRoh(x, ohne); if (e && !e.quelle) e.quelle = "Plotkin u. a. 2022"; return e; }
function empfehlungRoh(x, ohne) {
  const [l, v] = letzteZwei(x.u, ohne); if (!l) return null;
  const std = standardBereich(x.u), z0 = x.ziel || l.x.ziel, ziel = z0 || std.ziel, bis = Math.max(ziel || 0, x.bis || l.x.bis || (z0 ? 0 : std.bis)), arbeit = l.x.saetze.filter((s) => s.ok && s.art !== "w");
  if (!ziel || !arbeit.length) return null;
  const top = Math.max(...arbeit.map((s) => s.kg || 0)), geraet = uebung(x.u).geraet, e = EINHEIT_NAME[std.einheit], bereich = (bis > ziel ? ziel + " bis " + bis : String(ziel)) + " " + e;
  const rir = arbeit.map((s) => s.rir).filter((r) => r != null), schnitt = rir.length ? rir.reduce((a, b) => a + b, 0) / rir.length : null;
  if (std.einheit !== "wdh") return arbeit.every((s) => s.wdh >= bis) ? { text: "Letztes Mal alle Sätze mit " + bis + " " + e + ". Heute eine schwerere Variante oder etwas länger.", kg: top || null, wdh: bis }
    : { text: "Heute je Satz etwas länger als letztes Mal, bis alle Sätze " + bereich + " haben.", kg: top || null, mehr: true };
  if (arbeit.every((s) => s.wdh >= bis)) {
    if (top === 0) return { text: "Letztes Mal alle Sätze mit " + bis + " geschafft. Heute 1 bis 2 Wiederholungen mehr oder eine schwerere Variante.", kg: null, wdh: bis + 1 };
    const leicht = schnitt != null && schnitt >= 3, neu = naechstesGewicht(top, geraet, leicht ? 2 : 1);
    return { text: "Letztes Mal alle Sätze mit " + bis + " geschafft" + (leicht ? " und noch viel Luft gehabt" : "") + ". Heute " + kgText(neu) + " kg mit " + ziel + " Wiederholungen, danach wieder steigern.", kg: neu, wdh: ziel, quelle2: leicht ? "Refalo u. a. 2023" : null };
  }
  if (top === 0) return { text: "Schaff je Satz eine Wiederholung mehr als letztes Mal, bis alle Sätze " + bereich + " haben.", kg: null, mehr: true };
  const summe = (y) => y.saetze.filter((s) => s.ok && s.art !== "w" && s.kg === top).reduce((a, s) => a + s.wdh, 0), alt = v ? summe(v.x) : 0, zuletzt = summe(l.x);
  const zurueck = alt > 0 && zuletzt < alt && (arbeit.some((s) => s.rir === 0 || s.art === "f") || zuletzt < alt * 0.85);
  if (zurueck && arbeit.every((s) => s.wdh < ziel)) { const leichter = naechstesGewicht(top * 0.9, geraet, 0);
    return { text: "Weniger geschafft als beim Training davor und unter dem Bereich. Heute " + kgText(leichter) + " kg (etwa 10 Prozent weniger), danach wieder steigern.", kg: leichter, wdh: ziel }; }
  if (zurueck) return { text: "Letztes Mal weniger als beim Training davor. Bleib bei " + kgText(top) + " kg und versuch die Wiederholungen von davor zu schaffen.", kg: top };
  if (arbeit.every((s) => s.wdh < ziel) && schnitt === 0) { const leichter = naechstesGewicht(top, geraet, -1);
    return { text: "Alle Sätze unter " + ziel + " und am Limit. Heute " + kgText(leichter) + " kg, damit du in den Bereich " + bereich + " kommst.", kg: leichter, wdh: ziel, quelle2: "Refalo u. a. 2023" }; }
  if (schnitt != null && schnitt >= 3 && arbeit.some((s) => s.wdh < bis)) return { text: "Letztes Mal im Schnitt " + kgText(Math.round(schnitt * 10) / 10) + " Wiederholungen in Reserve, also noch viel Luft. Bleib bei " + kgText(top) + " kg und geh je Satz näher ans Limit (1 bis 2 in Reserve), dann klappt die Steigerung schneller.", kg: top, mehr: true, quelle2: "Refalo u. a. 2023" }; /* ab 3.91 */
  if (bis > ziel && arbeit.every((s) => s.wdh >= ziel)) return { text: "Bleib bei " + kgText(top) + " kg und schaff je Satz eine Wiederholung mehr. Wenn alle Sätze " + bis + " haben, geht es hoch.", kg: top, mehr: true };
  return { text: "Ziel noch nicht ganz erreicht. Bleib bei " + kgText(top) + " kg und schaff je Satz eine Wiederholung mehr, bis alle Sätze " + bereich + " haben.", kg: top, mehr: true };
}

/* Speichern: im Browser sofort, online (wenn angemeldet) kurz danach */
function sichern(monat) {
  ls.set("kb-db", S.db); ls.set("kb-aktiv", S.aktiv);
  if (S.nutzer) { S.offen.add("stamm"); if (monat) S.offen.add(monat); offenMerken(); clearTimeout(S.syncUhr); S.syncUhr = setTimeout(hochladen, 1500); }
}
// Weniger neu laden (ab 3.20, Fabian: „nicht immer alles neu laden, vieles lokal im Browser speichern“): Noch nicht hochgeladene Teile überstehen
// das Schließen der App (kb-offen). Der Stamm führt je Monat die Zeit der letzten Änderung (mt), der Browser merkt sich, welchen Stand er schon hat
// (kb-mt). Beim Abgleich lädt das Kraftbuch nur Monate, die sich woanders geändert haben, statt jedes Mal alle.
S.offen = new Set(ls.get("kb-offen", []));
S.mt = ls.get("kb-mt", {});
function offenMerken() { ls.set("kb-offen", [...S.offen]); }
// Feed und Freunde (ab 3.20) je Konto im Browser, damit die Reiter sofort etwas zeigen und im Hintergrund aktualisieren
function cacheSetzen(k, daten) { if (S.nutzer) ls.set(k, { uid: S.nutzer.uid, daten }); }
function cacheHolen(k) { const c = ls.get(k, null), ich = ichVorab(); return c && ich && c.uid === ich.uid ? c.daten : null; }
// Ab 3.26 (Fabian: „soll sich wie eine echte App anfühlen, auch offline“): Beim Start ist die Anmeldung erst nach einem Moment bekannt.
// Bis dahin gilt die zuletzt angemeldete Person (uid und Name aus kb-angemeldet), damit Feed, Freunde und Profil sofort aus dem Speicher erscheinen.
function ichVorab() { if (S.nutzer) return S.nutzer; const a = ls.get("kb-angemeldet", false); return a && a.uid ? a : null; }
const monatVon = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
function mische(a, b) { // je Kennung gewinnt die neuere Angabe
  const out = { ...a };
  for (const [id, x] of Object.entries(b || {})) if (x && (!out[id] || (x.t || 0) > (out[id].t || 0))) out[id] = x;
  return out;
}

/* Abgleich über Firebase (ab 3.30 eigenes Projekt „fabians-kraftbuch“, Dokumente nutzer/<uid>/daten/gym-…; vorher gemeinsam mit dem Klausurtrainer) */
const FB = { laden: null };
function fbLaden() {
  if (FB.laden) return FB.laden;
  FB.laden = (async () => {
    const roh = await (await fetch("cloud.json", { cache: "no-store" })).json();
    if (!roh || !roh.apiKey) throw new Error("ohne Firebase");
    const { alt, ...cfg } = roh; FB.alt = alt || null; // alt = altes gemeinsames Projekt, nur für die einmalige Übernahme (41-uebernahme.js)
    const v = "./firebase/12.19.0/";
    const [a, au, fs] = await Promise.all([import(v + "firebase-app.js"), import(v + "firebase-auth.js?v=2"), import(v + "firebase-firestore.js?v=2")]);
    Object.assign(FB, { a, au, fs, app: a.initializeApp(cfg) });
    FB.auth = au.getAuth(FB.app); FB.db = fs.getFirestore(FB.app);
    au.getRedirectResult(FB.auth).catch((e) => { S.fehler = "Anmeldung hat nicht geklappt (" + (e && e.code || "Fehler") + ")."; render(); });
    au.onAuthStateChanged(FB.auth, (u) => { S.nutzer = u || null; ls.set("kb-angemeldet", u ? { uid: u.uid, displayName: u.displayName || "" } : false); if (u) { Promise.resolve(abgleich()).then(() => uebernahmeNachlauf()).then(() => willkommenPruefen()); einladungAnnehmen(); } else { S.uebernahme = null; S.sync = "aus"; for (const k of ["kb-feed", "kb-freunde", "kb-mt", "kb-offen"]) ls.del(k); FOTOS.clear(); S.feed = S.freunde = null; S.mt = {}; } render(); });
    return FB;
  })();
  FB.laden.catch(() => { FB.laden = null; });
  return FB.laden;
}
function anmelden() {
  S.fehler = null;
  if (!FB.auth) { fbLaden().then(() => { S.fehler = "Bitte noch einmal tippen."; render(); }, () => { S.fehler = "Die Anmeldung lädt gerade nicht. Bist du online?"; render(); }); return; }
  FB.au.signInWithPopup(FB.auth, new FB.au.GoogleAuthProvider()).catch((e) => {
    const code = (e && e.code) || "";
    // Fenster blockiert oder hier nicht möglich (manche Web-Apps auf dem Home-Bildschirm): ganze Seite zu Google und zurück
    if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(code)) return FB.au.signInWithRedirect(FB.auth, new FB.au.GoogleAuthProvider()).catch((f) => { S.fehler = "Anmeldung hat nicht geklappt (" + ((f && f.code) || "Fehler") + ")."; render(); });
    S.fehler = code === "auth/unauthorized-domain" ? "Diese Adresse ist in Firebase noch nicht für die Anmeldung freigegeben." : /popup-closed|cancelled/.test(code) ? null : "Anmeldung hat nicht geklappt (" + (code || "Fehler") + "). Versuch es noch einmal.";
    render();
  });
}
function abmelden() { if (FB.auth) FB.au.signOut(FB.auth); }
const dok = (name) => FB.fs.doc(FB.db, "nutzer", S.nutzer.uid, "daten", "gym-" + name);
const sauber = (x) => JSON.parse(JSON.stringify(x));
// Ab 3.20 (Fabian: „Manchmal bugged die App beim Eintragen, die Tastatur geht nach einem Moment wieder zu“): render() baut alles neu,
// ein Neuzeichnen im Hintergrund (Abgleich fertig, Pause vorbei) nahm dem Eingabefeld den Fokus. Solange getippt wird, wartet es bis zum Verlassen des Felds.
function tipptGerade() { const el = document.activeElement; return !!(el && el.closest && el.closest("#app") && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|range|file)$/.test(el.type)))); }
// iPhone-Tastatur (3.20): Dialoge passen sich dem sichtbaren Bereich an, damit das Eingabefeld der KI über der Tastatur bleibt.
if (typeof window !== "undefined" && window.visualViewport) {
  const vv = window.visualViewport, anpassen = () => { const r = document.documentElement.style; r.setProperty("--vv-h", vv.height + "px"); r.setProperty("--vv-top", vv.offsetTop + "px"); };
  vv.addEventListener("resize", anpassen); vv.addEventListener("scroll", anpassen); anpassen();
}
// Ab 3.25 (Fabian: „manchmal verschwinden die Kommentare und Posts, bis man wieder auf den Reiter geht“): Safari meldet kein focusout,
// wenn das Feld beim Neuzeichnen entfernt wird. Dann blieb renderWartet hängen und schluckte jedes spätere leise Neuzeichnen. Jetzt wird nachgesehen.
// ab 3.28 (Fabian: „wenn man auf etwas drückt, scheint die App zu hängen, und teilweise schließt sich das Fenster wieder“): Lädt im Hintergrund etwas
// nach, während ein Finger auf dem Bildschirm liegt, baute render() den Knopf unter dem Finger neu. Safari verwirft dann den Tipp oder gibt ihn an
// den Hintergrund des Blatts weiter, der das Blatt schließt. Jetzt wartet leises Neuzeichnen, bis der Finger weg und der Klick durch ist.
let fingerBis = 0, fingerAuf = 0;
if (typeof document !== "undefined") {
  document.addEventListener("touchstart", () => { fingerAuf = performance.now(); }, { passive: true, capture: true });
  const los = () => { fingerAuf = 0; fingerBis = performance.now() + 450; };
  document.addEventListener("touchend", los, { passive: true, capture: true }); document.addEventListener("touchcancel", los, { passive: true, capture: true });
  document.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" || e.pointerType === "pen") fingerBis = performance.now() + 450; }, { passive: true, capture: true }); // Maus: kein Warten
}
const fingerDran = () => (fingerAuf && performance.now() - fingerAuf < 1500) || performance.now() < fingerBis; // performance.now: unabhängig von der Uhrzeit // höchstens 1,5 s, falls ein touchend verloren geht
function renderLeise() {
  if (fingerDran()) { if (S.renderNachFinger) return; S.renderNachFinger = true;
    const warten = () => { if (fingerDran()) return setTimeout(warten, 120); S.renderNachFinger = false; renderLeise(); }; return setTimeout(warten, 120); }
  if (!tipptGerade()) { S.renderWartet = false; return render(); }
  if (S.renderWartet) return; S.renderWartet = true;
  const pruefen = () => { if (!leiseFertig()) setTimeout(pruefen, 400); }; setTimeout(pruefen, 400);
}
// ab 3.28 ein fester Zuhörer für focusout statt einer je Aufruf (ein früher Aufruf konnte sonst den späteren um bis zu 0,4 s verzögern)
function leiseFertig() { if (!S.renderWartet) return true; if (tipptGerade()) return false; S.renderWartet = false; render(); return true; }
if (typeof document !== "undefined") document.addEventListener("focusout", () => setTimeout(leiseFertig, 0));
async function abgleich() {
  if (!S.nutzer || S.sync === "laeuft") return;
  S.sync = "laeuft"; renderLeise();
  try {
    const stamm = await FB.fs.getDoc(dok("stamm")), r = stamm.exists() ? stamm.data() : {};
    S.db.uebungen = mische(S.db.uebungen, r.uebungen); S.db.vorlagen = mische(S.db.vorlagen, r.vorlagen); S.db.koerper = mische(S.db.koerper || {}, r.koerper); S.db.notizen = mische(S.db.notizen || {}, r.notizen);
    if (r.plan && (r.plan.t || 0) > ((S.db.plan || {}).t || 0)) S.db.plan = r.plan;
    if (r.einst && (r.einst.t || 0) > (S.db.einst.t || 0)) S.db.einst = r.einst;
    const monate = new Set([...(r.monate || []), ...Object.values(S.db.trainings).map((x) => monatVon(x.start))]);
    // Einmal am Tag und für den aktuellen Monat immer alles holen (falls ein Gerät noch eine ältere Version ohne mt hat)
    const mt = r.mt || {}, uid = S.nutzer.uid, bekannt = S.mt.uid === uid ? S.mt.m || {} : {}, voll = !(S.mt.uid === uid && jetzt() - (S.mt.voll || 0) < 86400000), heute = monatVon(jetzt());
    for (const m of monate) {
      if (!voll && m !== heute && mt[m] && bekannt[m] === mt[m] && !S.offen.has("t-" + m)) continue; // unverändert seit dem letzten Abgleich
      const d = await FB.fs.getDoc(dok("t-" + m)), rt = d.exists() ? d.data().trainings || {} : {};
      bekannt[m] = mt[m] || (d.exists() && d.data().t) || 1;
      const vorher = JSON.stringify(Object.values(S.db.trainings).filter((x) => monatVon(x.start) === m));
      S.db.trainings = mische(S.db.trainings, rt);
      if (JSON.stringify(Object.values(rt)) !== vorher || Object.values(S.db.trainings).some((x) => monatVon(x.start) === m && !rt[x.id])) S.offen.add("t-" + m);
    }
    S.mt = { uid, m: bekannt, voll: voll ? jetzt() : S.mt.voll }; ls.set("kb-mt", S.mt);
    // Essen (ab 3.23): Einträge ohne Fotos in gym-essen, Fotos einzeln in gym-foto-<id> (lädt erst beim Anzeigen)
    const es = await FB.fs.getDoc(dok("essen")), re = es.exists() ? es.data().essen || {} : {};
    S.db.essen = mische(S.db.essen || {}, re); if (JSON.stringify(re) !== JSON.stringify(S.db.essen)) S.offen.add("essen");
    for (const e of lebend(S.db.essen)) if (e.foto && !fotoOben(uid).has(e.id)) S.offen.add("foto-" + e.id); // z. B. ohne Anmeldung fotografiert
    S.offen.add("stamm"); ls.set("kb-db", S.db);
    await hochladen(true); S.sync = "ok"; gymVeroeffentlichen(); // Wochenstand für Freunde (ab 3.7)
  } catch (e) { S.sync = "fehler"; }
  renderLeise();
}
async function hochladen(imAbgleich) {
  if (!S.nutzer || !FB.fs) return;
  const offen = [...S.offen].sort((a, b) => (a === "stamm") - (b === "stamm")); S.offen.clear(); // Monate vor dem Stamm, damit mt stimmt
  const uid = S.nutzer.uid; if (S.mt.uid !== uid) S.mt = { uid, m: {} };
  try {
    for (const name of offen) {
      if (name === "essen") { await FB.fs.setDoc(dok("essen"), sauber({ essen: S.db.essen || {}, t: jetzt() })); continue; }
      if (name.startsWith("foto-")) { const id = name.slice(5), e = S.db.essen[id], b = await fotoIdb("get", id).catch(() => null); // nur Fotos von diesem Gerät
        if (b && e && !e.weg) await FB.fs.setDoc(dok(name), { bild: b, t: jetzt() }); fotoObenMerken(uid, id); continue; }
      if (name === "stamm") { await FB.fs.setDoc(dok("stamm"), sauber({ uebungen: S.db.uebungen, vorlagen: S.db.vorlagen, einst: S.db.einst, koerper: S.db.koerper || {}, notizen: S.db.notizen || {}, plan: S.db.plan || null, monate: [...new Set(Object.values(S.db.trainings).map((x) => monatVon(x.start)))], mt: S.mt.m, t: jetzt() })); }
      else { const m = name.slice(2), t = jetzt(); await FB.fs.setDoc(dok(name), sauber({ trainings: Object.fromEntries(Object.entries(S.db.trainings).filter(([, x]) => monatVon(x.start) === m)), t })); S.mt.m[m] = t; }
    }
    ls.set("kb-mt", S.mt); offenMerken();
    if (!imAbgleich) { S.sync = "ok"; renderLeise(); gymVeroeffentlichen(); }
  } catch (e) { for (const n of offen) S.offen.add(n); offenMerken(); S.sync = "fehler"; if (!imAbgleich) renderLeise(); }
}
