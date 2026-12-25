/* ---------- Kern: Hilfsfunktionen, Symbole, Figur, Töne, Konfetti ---------- */
const $app = document.getElementById("app"), $kopf = document.getElementById("kopf"), $tabs = document.getElementById("tabs"), $lage = document.getElementById("lage"), $himmel = document.getElementById("himmel");
// Bewegung (ab 5.33): Animationen und Bildschirmwechsel. In automatischen Tests aus (Endzustand messen), außer der Test setzt window.__kt_vt.
const BEWEGT = !(navigator.webdriver && !window.__kt_vt);
if (BEWEGT) document.documentElement.classList.add("bewegt");
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const SVGNS = "http://www.w3.org/2000/svg";
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) el.setAttribute(k, String(v));
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
// Voller Browserspeicher (ab 7.34): localStorage fasst nur etwa 5 MB, handschriftliche Notizen füllen das bis zur Klausur. Was nicht mehr
// hineinpasst, liegt in der größeren Datenbank des Browsers (IndexedDB „kt-ueberlauf“) und hat dann Vorrang. Nichts wird umgezogen.
const UEBER = new Map(), ueberNeu = new Set();
let ueberDb = null;
const ueberOeffnen = () => ueberDb || (ueberDb = new Promise((ok, nein) => { const r = indexedDB.open("kt-ueberlauf", 1); r.onupgradeneeded = () => r.result.createObjectStore("w"); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); ueberDb = null; }; ok(r.result); }; r.onerror = () => nein(r.error); }));
function ueberSchreiben(k, v) {
  const voll = () => { if (v !== undefined && typeof toast === "function") toast("Speicher voll: Das Letzte ist auf diesem Gerät nicht gesichert."); };
  ueberOeffnen().then((db) => { const t = db.transaction("w", "readwrite"); if (v === undefined) t.objectStore("w").delete(k); else t.objectStore("w").put(v, k); t.onabort = voll; }).catch(voll);
}
function ueberlaufLaden() {
  const lesen = ueberOeffnen().then((db) => new Promise((ok) => {
    const r = db.transaction("w").objectStore("w").openCursor();
    r.onerror = () => ok();
    r.onsuccess = () => { const c = r.result; if (!c) return ok(); if (!ueberNeu.has(c.key)) UEBER.set(c.key, c.value); c.continue(); };
  })).catch(() => {});
  return Promise.race([lesen, new Promise((ok) => setTimeout(ok, 1500))]);
}
const ls = {
  get(k, d) { try { const v = UEBER.has(k) ? UEBER.get(k) : localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) {
    let t; try { t = JSON.stringify(v); } catch (e) { return; }
    ueberNeu.add(k);
    try { localStorage.setItem(k, t); if (UEBER.delete(k)) ueberSchreiben(k); }
    catch (e) { if (window.indexedDB) { UEBER.set(k, t); ueberSchreiben(k, t); } }
  },
  del(k) { ueberNeu.add(k); try { localStorage.removeItem(k); } catch (e) {} if (UEBER.delete(k)) ueberSchreiben(k); },
  keys() { try { return [...new Set([...Object.keys(localStorage), ...UEBER.keys()])]; } catch (e) { return [...UEBER.keys()]; } },
};
const BUCHST = "ABCDEF", TAG = 86400000;
const pad = (n) => String(n).padStart(2, "0");
const jetzt = () => Date.now() + (window.__zeit || 0); // __zeit: nur für Tests (Tage vorspulen)
const fmtZeit = (ms) => { const x = Math.max(0, Math.round(ms / 1000)); return pad(Math.floor(x / 60)) + ":" + pad(x % 60); };
const datumLang = (ms) => new Date(ms).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
// gemerkt (ab 7.37): Startseite und Plan rechnen das je Aufgabe, Date neu anzulegen kostete am Handy spürbar Zeit
const ZONE = new Map(), MITTAG = new Map();
function zone(ms) { const k = Math.floor(ms / 3600000); let z = ZONE.get(k); if (z === undefined) ZONE.set(k, (z = new Date(ms).getTimezoneOffset() * 60000)); return z; }
const tagNr = (ms) => Math.floor((ms - zone(ms)) / TAG);
const datumKey = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const keyZuMs = (k) => { let t = MITTAG.get(k); if (t === undefined) MITTAG.set(k, (t = new Date(k + "T12:00:00").getTime())); return t; };
const tagDanach = (k, n = 1) => datumKey(keyZuMs(k) + n * TAG);
const heuteKey = () => datumKey(jetzt());
const mehrzahl = (n, eins, viele) => n + " " + (n === 1 ? eins : viele);
const proz = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const zufall = (arr) => arr[Math.floor(Math.random() * arr.length)];
const stabil = (o) => JSON.stringify(o, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v));

/* Symbole: 24er-Raster. [Pfad, gefüllt?] */
const ICONS = {
  flamme: ["M12 2C12 2 6 8.6 6 14a6 6 0 0 0 12 0c0-2.2-1-4.3-2.2-6-.3 1.5-1.1 2.7-2.3 3.2C13.9 8 13.5 4.5 12 2z", 1],
  blitz: ["M13 2 4.5 13.5H11L10 22l8.5-11.5h-6L13 2z", 1],
  stern: ["M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9L12 2.6z", 1],
  krone: ["M4 18h16l1.5-10-5 3.5L12 5l-4.5 6.5-5-3.5L4 18z", 1],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  x: ["M6 6l12 12M18 6L6 18"],
  "pfeil-r": ["M5 12h14M13 6l6 6-6 6"],
  "pfeil-u": ["M12 5v14M6 13l6 6 6-6"],
  "chevron-l": ["M15 5l-7 7 7 7"],
  "chevron-r": ["M9 5l7 7-7 7"],
  punkte: ["M5 13.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12 13.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM19 13.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z", 1],
  hut: ["M12 5L2.5 9.5 12 14l9.5-4.5L12 5zM6 11.5V16c1.6 1.5 3.6 2.2 6 2.2s4.4-.7 6-2.2v-4.5M21.5 9.5V15"],
  regler: ["M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  rechner: ["M6.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5zM8.5 7.5h7M8.7 12h.01M12 12h.01M15.3 12h.01M8.7 16h.01M12 16h.01M15.3 16h.01"],
  buch: ["M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2zM12 6.5v13"],
  karten: ["M7 8h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8 4.5h9"],
  ziel: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01"],
  pokal: ["M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z"],
  wf: ["M3.5 12.5l3 3 5-6.5M14.5 9.5l5.5 5.5M20 9.5l-5.5 5.5"],
  wdh: ["M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"],
  uhr: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"],
  person: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0"],
  plus: ["M12 5v14M5 12h14"],
  netz: ["M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM20 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM14 12.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM8 18.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM7.4 7.5l3.3 3.6M16.6 7.5l-3.3 3.6M10.5 14l-3.8 3.1M13.5 13.9l3.8 2.7"],
  welt: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.5 12h17M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9M12 3c-2.4 2.6-3.6 5.6-3.6 9s1.2 6.4 3.6 9"],
  chat: ["M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9a1.5 1.5 0 0 1-1.5 1.5h-7.5L7 20v-3.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5zM8.5 10.75h.01M12 10.75h.01M15.5 10.75h.01"],
  freunde: ["M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 11a3 3 0 1 0 0-6M17.5 14.2A5.5 5.5 0 0 1 21.5 20"],
  ton: ["M4 9.5v5h3.5l4.5 4v-13l-4.5 4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"],
  info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01"],
  marker: ["M9 15l-4 4h5l2-2M8.5 14.5l7-9.5 4 3-7 9.5-4-3zM14 7l4 3"],
  radierer: ["M8 20h11M4.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8l-3.5-3.5z"],
  rueck: ["M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
  muell: ["M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"],
  stift: ["M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20zM14 6.5l3.5 3.5"],
  kalender: ["M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 3.5v4M16 3.5v4"],
  schnee: ["M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"],
  lampe: ["M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"],
  sonne: ["M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"],
  mond: ["M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"],
  medaille: ["M8 3h8l-2.5 6h-3L8 3zM12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 13.5v3"],
  paare: ["M4 7h4M4 17h4M16 7h4M16 17h4M8 7c4 0 4 10 8 10M8 17c4 0 4-10 8-10"],
  liste: ["M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"],
  aus: ["M10 4H5v16h5M15 8l4 4-4 4M19 12H9"],
  auge: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  wolke: ["M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.5 9.2 4.7 4.7 0 0 0 7 18.5z"],
  heft: ["M4 6.5A2.5 2.5 0 0 1 6.5 4H20v13H6.5A2.5 2.5 0 0 0 4 19.5v-13zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5M9 8.5h7"],
  brief: ["M3.5 6h17v12h-17zM3.5 7l8.5 6.5L20.5 7"],
  ordner: ["M3.5 6.5h6l2 2h9v10h-17z"],
  glocke: ["M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4"],
  lupe: ["M15.5 10.5a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM14.2 14.2l5.3 5.3"],
  teilen: ["M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-6.5"],
  mikro: ["M12 14.5a3.5 3.5 0 0 0 3.5-3.5V6a3.5 3.5 0 0 0-7 0v5a3.5 3.5 0 0 0 3.5 3.5zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"],
  stopp: ["M7 7h10v10H7z", 1],
  kopfhoerer: ["M4 15v-3a8 8 0 0 1 16 0v3M4 15h3.5v5.5H6A2 2 0 0 1 4 18.5V15zM20 15h-3.5v5.5H18a2 2 0 0 0 2-2V15z"],
};
function ic(name, cls) {
  const [d, voll] = ICONS[name] || ICONS.info;
  return s("svg", { class: "ic" + (cls ? " " + cls : ""), viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" },
    s("path", voll ? { d, fill: "currentColor" } : { d, fill: "none", stroke: "currentColor", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
}

/* Die Figur: ein Bleistift. stimmung: "froh" | "jubel" | "denkt" | "mut" */
function figur(stimmung) {
  const T = "stroke:var(--tinte);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;";
  const jubel = stimmung === "jubel";
  const arme = jubel
    ? [s("path", { d: "M38 74q-16-6-18-26", style: T + "fill:none;stroke-width:5" }), s("path", { d: "M82 74q16-6 18-26", style: T + "fill:none;stroke-width:5" })]
    : stimmung === "denkt"
      ? [s("path", { d: "M38 78q-12 6-13 18", style: T + "fill:none;stroke-width:5" }), s("path", { d: "M82 80q14 2 8-12", style: T + "fill:none;stroke-width:5" })]
      : [s("path", { d: "M38 78q-12 6-13 18", style: T + "fill:none;stroke-width:5" }), s("path", { d: "M82 78q12 6 13 18", style: T + "fill:none;stroke-width:5" })];
  const augen = jubel
    ? [s("path", { d: "M46 62q5-6 10 0", style: T + "fill:none" }), s("path", { d: "M64 62q5-6 10 0", style: T + "fill:none" })]
    : stimmung === "denkt"
      ? [s("circle", { cx: 53, cy: 59, r: 4, style: "fill:var(--tinte)" }), s("circle", { cx: 71, cy: 59, r: 4, style: "fill:var(--tinte)" }), s("path", { d: "M64 51l11-3", style: T + "fill:none" })]
      : [s("circle", { cx: 51, cy: 61, r: 4.2, style: "fill:var(--tinte)" }), s("circle", { cx: 69, cy: 61, r: 4.2, style: "fill:var(--tinte)" })];
  const mund = jubel ? s("path", { d: "M50 71q10 13 20 0z", style: T + "fill:var(--blatt)" })
    : stimmung === "denkt" ? s("path", { d: "M55 75h10", style: T + "fill:none" })
    : stimmung === "mut" ? s("path", { d: "M53 74q7 5 14 0", style: T + "fill:none" })
    : s("path", { d: "M51 72q9 9 18 0", style: T + "fill:none" });
  return s("svg", { class: "figur", viewBox: "0 0 120 136", "aria-hidden": "true" },
    arme,
    s("path", { d: "M38 31v-7a22 13 0 0 1 44 0v7z", style: T + "fill:var(--radierer)" }),
    s("rect", { x: 36, y: 30, width: 48, height: 11, rx: 3, style: T + "fill:var(--metall)" }),
    s("rect", { x: 38, y: 41, width: 44, height: 52, style: T + "fill:var(--gelb)" }),
    s("path", { d: "M38 93h44L60 127z", style: T + "fill:var(--holz)" }),
    s("path", { d: "M53.5 117h13L60 127z", style: T + "fill:var(--tinte)" }),
    s("circle", { cx: 44.5, cy: 71, r: 3.6, style: "fill:var(--radierer);opacity:.75" }),
    s("circle", { cx: 75.5, cy: 71, r: 3.6, style: "fill:var(--radierer);opacity:.75" }),
    augen, mund,
    jubel ? [s("path", { d: "M100 22v10M95 27h10", style: "stroke:var(--orange);stroke-width:3;stroke-linecap:round" }), s("path", { d: "M18 14v8M14 18h8", style: "stroke:var(--blau);stroke-width:3;stroke-linecap:round" })] : null);
}
function logo() {
  return s("svg", { viewBox: "0 0 64 64", "aria-hidden": "true" },
    s("rect", { width: 64, height: 64, rx: 15, style: "fill:var(--blau)" }),
    s("path", { d: "M17 34l10 10 20-23", style: "fill:none;stroke:var(--auf-blau);stroke-width:7.5;stroke-linecap:round;stroke-linejoin:round" }));
}

/* Töne (nur nach einer Eingabe, abschaltbar) */
let audio = null;
const NOTEN = {
  ok: [[660, 0, .09], [880, .08, .16]],
  falsch: [[233, 0, .14], [196, .11, .2]],
  klick: [[520, 0, .04]],
  fertig: [[523, 0, .1], [659, .1, .1], [784, .2, .1], [1047, .3, .28]],
  level: [[523, 0, .09], [784, .09, .09], [1047, .18, .09], [1319, .27, .3]],
};
function ton(art) {
  if (!S.opt.toene) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const t0 = audio.currentTime;
    for (const [f, ab, dauer] of NOTEN[art] || []) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = art === "falsch" ? "triangle" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + ab);
      g.gain.exponentialRampToValueAtTime(0.11, t0 + ab + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ab + dauer);
      o.connect(g).connect(audio.destination); o.start(t0 + ab); o.stop(t0 + ab + dauer + 0.03);
    }
  } catch (e) {}
}
const brumm = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const ruhig = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

function konfetti() {
  if (ruhig()) return;
  const c = h("canvas"), ctx = c.getContext("2d");
  if (!ctx) return;
  $lage.append(c);
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr);
  const st = getComputedStyle(document.documentElement), farben = ["--blau", "--gelb", "--rot", "--gruen", "--orange"].map((v) => st.getPropertyValue(v).trim() || "#2F55D4");
  const teile = Array.from({ length: 90 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .32, vx: (Math.random() - .5) * 16 * dpr, vy: (-6 - Math.random() * 11) * dpr, g: (6 + Math.random() * 6) * dpr, r: Math.random() * 6.28, vr: (Math.random() - .5) * .4, f: zufall(farben) }));
  const start = performance.now();
  (function bild(t) {
    const dt = (t - start) / 1000;
    ctx.clearRect(0, 0, W, H);
    for (const p of teile) {
      p.x += p.vx; p.y += p.vy; p.vy += .42 * dpr; p.vx *= .985; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - dt / 1.7);
      ctx.fillStyle = p.f; ctx.fillRect(-p.g / 2, -p.g / 3, p.g, p.g * .66); ctx.restore();
    }
    if (dt < 1.7) requestAnimationFrame(bild); else c.remove();
  })(start);
}
let toastZeit = null;
function toast(text, aktion) { // aktion { t, los }: Knopf in der Meldung, z. B. „Rückgängig“ (ab 7.0)
  $lage.querySelectorAll(".toast").forEach((x) => x.remove());
  const el = h("div", { class: "toast", role: "status" }, h("span", null, text), aktion ? h("button", { type: "button", "data-k": "toast-los", onclick: () => { el.remove(); aktion.los(); } }, aktion.t) : null);
  $lage.append(el); clearTimeout(toastZeit); toastZeit = setTimeout(() => el.remove(), aktion ? 6000 : 2600);
}
