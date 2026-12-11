// Funktionstest Version 5: Lernpfad, alle Aufgabentypen, XP/Serie/Stempel, Test, Speicherung (Claude-Konto nachgebaut, Firebase nachgebaut, zwei Geräte).
// Vorbereitung: Kopie von website/ mit cloud.json = {} auf Port 8770, Kopie mit Test-cloud.json auf Port 8771 (python3 -m http.server).
// Aufruf: node test5.js <Bilderordner>
const { chromium } = require('playwright');
const { ueberlauf } = require('./layout');
const OHNE = 'http://localhost:8770/', MIT = 'http://localhost:8771/', OUT = process.argv[2];
const fehler = [];
const ok = (bed, txt) => { console.log((bed ? 'OK   ' : 'FEHLER ') + txt); if (!bed) fehler.push(txt); };
const k = (x) => `[data-k="${x}"]`;
const TAG = 86400000;

// ---- Nachbauten ----
const CLAUDE = `
  window.__store = JSON.parse(sessionStorage.getItem('__store') || '{}');
  const persist = () => sessionStorage.setItem('__store', JSON.stringify(window.__store));
  const snap = (path) => ({ id: path.split('/').pop(), exists: path in window.__store, data: () => window.__store[path] });
  const db = {
    doc: (p) => ({ path: p, get: async () => snap(p), set: async (d) => { window.__writes = (window.__writes || 0) + 1; window.__store[p] = JSON.parse(JSON.stringify(d)); persist(); } }),
    collection: (c) => ({ get: async () => ({ docs: Object.keys(window.__store).filter((x) => x.startsWith(c + '/') && x.split('/').length === c.split('/').length + 1).map(snap) }) }),
  };
  window.claude = { use: async (n) => { await new Promise((r) => setTimeout(r, 120)); return n === 'db' ? db : n === 'user' ? { id: async () => 'u1' } : null; } };
`;
const cloud = {};
// Konten (echte Firebase-uids sind 28 Zeichen lang, Einladungslinks brauchen mindestens 10)
const G1 = 'g1testkonto00001', G2 = 'g2testkonto00002', G3 = 'g3testkonto00003', G4 = 'g4testkonto00004', G5 = 'g5testkonto00005';
const FAKE = {
  'firebase-app.js': `export function initializeApp(c) { return { options: c }; }`,
  'firebase-auth.js': `
    const KEY = "__fbuser"; const lese = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
    export function getAuth(app) { return { app }; }
    export class GoogleAuthProvider {}
    export function onAuthStateChanged(auth, cb) { const t = setTimeout(() => cb(lese()), 5); return () => clearTimeout(t); }
    export async function signInWithPopup() { const u = window.__naechster || { uid: "${G1}", displayName: "Test Eins" }; localStorage.setItem(KEY, JSON.stringify(u)); return { user: u }; }
    export async function signOut() { localStorage.removeItem(KEY); }`,
  'firebase-firestore.js': `
    const uid = () => { try { return (JSON.parse(localStorage.getItem("__fbuser")) || {}).uid || null; } catch (e) { return null; } };
    const nein = () => { const e = new Error("denied"); e.code = "permission-denied"; throw e; };
    const ruf = async (op, pfad, daten, q) => { const r = JSON.parse(await window.__fs(op, pfad, daten === undefined ? null : JSON.stringify(daten), uid(), JSON.stringify(q || []))); if (!r.ok) nein(); return r; };
    export function getFirestore(app) { return { app }; }
    export function collection(db, ...s) { return { path: s.join("/"), q: [] }; }
    export function doc(db, ...s) { return { path: s.join("/") }; }
    export function where(f, op, v) { return { art: "where", f, op, v }; }
    export function orderBy(f, dir) { return { art: "orderBy", f, dir: dir || "asc" }; }
    export function limit(n) { return { art: "limit", n }; }
    export function query(c, ...q) { return { path: c.path, q: [...(c.q || []), ...q] }; }
    export async function getDocs(c) { const r = await ruf("list", c.path, undefined, c.q); return { docs: r.docs.map(([id, d]) => ({ id, data: () => d })) }; }
    export async function getDoc(r) { const x = await ruf("get", r.path); return { id: r.path.split("/").pop(), exists: () => !!x.data, data: () => x.data }; }
    export async function setDoc(r, d) { await ruf("set", r.path, d); }
    export async function deleteDoc(r) { await ruf("del", r.path); }`,
};
// Nachbau von src/firestore.rules (vereinfacht, aber mit denselben Grenzen)
const PROFIL_FELDER = ['name', 'level', 'titel', 'xp', 'tage', 'serie', 'pr', 'stempel', 'ziel', 't', 'datum'];
const ganz = (x) => x === undefined || Number.isInteger(x);
function erlaubt(op, pfad, d, u, q) {
  if (!u) return false;
  const [art, id, ...rest] = pfad.split('/'), alt = cloud[pfad];
  if (art === 'nutzer') return id === u;
  if (art === 'profile') {
    if (op === 'get' || op === 'list') return true;
    if (id !== u) return false;
    if (op === 'del') return true;
    return Object.keys(d).every((x) => PROFIL_FELDER.includes(x)) && typeof d.name === 'string' && d.name.length > 0 && d.name.length <= 24
      && Number.isInteger(d.level) && Number.isInteger(d.xp) && Number.isInteger(d.t) && ganz(d.serie) && ganz(d.ziel) && ganz(d.stempel) && Object.keys(d.tage || {}).length <= 8;
  }
  if (art === 'freundschaften') {
    if (op === 'list') return q.some((x) => x.art === 'where' && (x.f === 'von' || x.f === 'an') && x.op === '==' && x.v === u);
    if (op === 'get' || op === 'del') return !!alt && (alt.von === u || alt.an === u);
    return Object.keys(d).every((x) => ['von', 'an', 't'].includes(x)) && d.von === u && typeof d.an === 'string' && d.an && d.an !== u && id === u + '_' + d.an && Number.isInteger(d.t);
  }
  if (art === 'karten') {
    if (op === 'get') return true;
    if (op === 'list') return false;
    if (op === 'del') return !!alt && alt.uid === u;
    return !!alt && alt.uid === u && d.uid === u && Object.keys(d).every((x) => ['uid', 'name', 't'].includes(x));
  }
  return false;
}
function abfrage(col, q) {
  let docs = Object.entries(cloud).filter(([p]) => p.startsWith(col + '/') && !p.slice(col.length + 1).includes('/')).map(([p, d]) => [p.split('/').pop(), d]);
  for (const x of q) {
    if (x.art === 'where') docs = docs.filter(([, d]) => d[x.f] === x.v);
    if (x.art === 'orderBy') docs = docs.filter(([, d]) => d[x.f] !== undefined).sort((a, b) => (x.dir === 'desc' ? -1 : 1) * (a[1][x.f] - b[1][x.f]));
    if (x.art === 'limit') docs = docs.slice(0, x.n);
  }
  return docs;
}
const regelVerstoesse = [];
function fsAufruf(op, pfad, json, u, qjson) {
  const d = json ? JSON.parse(json) : null, q = JSON.parse(qjson || '[]');
  if (!erlaubt(op, pfad, d, u, q)) { regelVerstoesse.push(op + ' ' + pfad); return JSON.stringify({ ok: false }); }
  if (op === 'list') return JSON.stringify({ ok: true, docs: abfrage(pfad, q) });
  if (op === 'get') return JSON.stringify({ ok: true, data: cloud[pfad] || null });
  if (op === 'set') cloud[pfad] = d; else if (op === 'del') delete cloud[pfad];
  return JSON.stringify({ ok: true });
}
async function geraet(browser, opts, mitClaude) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => { window.__kt_test = true; window.__zeit = Number(sessionStorage.getItem('__zeit') || 0); });
  if (mitClaude) await ctx.addInitScript(CLAUDE);
  await ctx.exposeFunction('__fs', fsAufruf);
  // Die App lädt das SDK von der eigenen Seite (firebase/<version>/). Der Test ersetzt es durch die Nachbauten oben.
  await ctx.route('**/firebase/12.19.0/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE[route.request().url().split('/').pop()] || '' }));
  await ctx.route('https://www.gstatic.com/**', (route) => { fehler.push('Anfrage an gstatic.com: ' + route.request().url()); route.abort(); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|manifest/.test(m.text())) fehler.push('console: ' + m.text()); });
  return { ctx, page };
}
const HANDY = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const PC = { viewport: { width: 1200, height: 900 } };

// Löst den aktuellen Schritt. falsch=true beantwortet ihn absichtlich falsch. Gibt die Art zurück oder null am Ende.
async function schritt(page, falsch) {
  if (await page.locator(k('ergebnis')).count()) return null;
  if (await page.locator(k('fb')).count()) { await page.click(k('weiter')); return 'weiter'; }
  if (await page.locator(k('aufdecken')).count()) { await page.click(k('aufdecken')); await page.click(k(falsch ? 'r0' : 'r2')); return 'k'; }
  if (await page.locator(k('zeigen')).count()) await page.click(k('zeigen'));
  if (await page.locator('.opts .opt').count()) {
    if (falsch) await page.locator('.opt:not([data-r="1"])').first().click(); else for (const o of await page.locator('.opt[data-r="1"]').all()) await o.click();
    await page.click(k('pruefen')); return 'f';
  }
  if (await page.locator('.wf-knoepfe').count()) { await page.click(falsch ? '.wf-knoepfe .knopf:not([data-r="1"])' : '.wf-knoepfe .knopf[data-r="1"]'); return 'a'; }
  if (await page.locator(k('ablage')).count()) {
    const n = await page.locator('.chips .schritt').count();
    for (let i = 0; i < n; i++) await page.click(k('rc-' + (falsch ? n - 1 - i : i)));
    await page.click(k('pruefen')); return 'r';
  }
  if (await page.locator('.paare').count()) {
    const ids = await page.locator('.paar.links:not(.weg)').evaluateAll((els) => els.map((e) => e.dataset.k.slice(3)));
    for (const id of ids) { await page.click(k('pl-' + id)); await page.click(k('pr-' + id)); }
    await page.waitForTimeout(750); return 'p';
  }
  throw new Error('unbekannter Schritt');
}
const levelUps = [], levelTexte = []; // Level und Text jedes Glückwunsch-Fensters
async function popupWeg(page) { // schließt das Level-Fenster, falls es da ist, und merkt es sich
  await page.waitForTimeout(60);
  if (!(await page.locator('.levelup').count())) return;
  const t = await page.textContent('.levelup');
  levelUps.push(Number((t.match(/Level (\d+) erreicht/) || [])[1])); levelTexte.push(t);
  if (levelUps.length === 1) { await page.waitForTimeout(900); await page.screenshot({ path: OUT + '/t-levelup.png' }); await ohneUeberlauf(page, 'Level-Fenster'); }
  await page.click(k('levelup-ok')); await page.waitForSelector('.levelup', { state: 'detached' });
}
async function lektion(page, falschBei = []) { // spielt eine Lektion zu Ende; falschBei: Nummern der Schritte, die falsch beantwortet werden
  const arten = []; let nr = 0;
  for (let i = 0; i < 400; i++) {
    if (await page.locator('.levelup').count() && !(await page.locator(k('ergebnis')).count())) fehler.push('Level-Fenster mitten in der Lektion');
    const art = await schritt(page, falschBei.includes(nr));
    if (!art) break;
    if (art !== 'weiter') { arten.push(art); nr++; }
  }
  await page.waitForSelector(k('ergebnis'));
  await popupWeg(page);
  return arten;
}
const stand = (page) => page.evaluate(() => { const S = window.__kt.S; return { prog: S.prog, profil: S.profil, speicher: S.speicher }; });
const zeitreise = async (page, tage) => { await page.evaluate((ms) => sessionStorage.setItem('__zeit', String(ms)), tage * TAG); await page.reload(); await page.waitForSelector(k('nav-start')); await page.waitForTimeout(400); };
const breit = async (page, name) => { const b = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(b[0] <= b[1], 'kein Querscrollen: ' + name + ' (' + b.join('/') + ')'); };
const oeffne = async (page, st) => { await page.click(k(st)); await page.click(k('los')); };
const ohneUeberlauf = async (page, name) => { const r = await page.evaluate(ueberlauf); ok(!r.length, 'Kein Text ragt heraus: ' + name + (r.length ? ' (' + r.slice(0, 5).join(' | ') + ')' : '')); };

(async () => {
  const browser = await chromium.launch();

  // ================= 1) In Claude (Konto nachgebaut), Handy =================
  let { ctx, page } = await geraet(browser, HANDY, true);
  await page.goto(OHNE); await page.waitForSelector(k('weiter')); await page.waitForTimeout(400);
  ok((await stand(page)).speicher === 'konto', 'Speicher: Claude-Konto erkannt');
  ok((await page.textContent(k('serie'))).trim() === '0' && (await page.textContent(k('xp-heute'))).includes('0/60'), 'Start: Serie 0, 0/60 XP');
  await breit(page, 'Start');
  ok(await page.locator(k('name-karte')).count() === 1, 'Startseite fragt nach dem Namen');
  await page.fill(k('name-eingabe'), 'Fabi'); await page.click(k('name-los')); await page.waitForTimeout(250);
  ok((await page.textContent('.heute h1')).includes('Fabi') && await page.locator(k('name-karte')).count() === 0, 'Die Figur spricht mit Namen an');
  await page.click(k('nav-freunde')); await page.waitForTimeout(150);
  ok((await page.textContent('#app')).includes('prufungstrainer.netlify.app'), 'Freunde in der Claude-App: Hinweis auf die Website');
  await breit(page, 'Freunde (Claude)');
  await page.click(k('nav-start'));
  await page.click(k('p-fw1')); await page.waitForSelector('.einheit');
  // Zahl der Einheiten aus den gebauten Lerndaten: Die Lernpfad-Automatik fügt neue Vorlesungen hinzu.
  const fw1Einheiten = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'fragen', 'fw1-spr.json'), 'utf8')).vorlesungen.length;
  ok(fw1Einheiten >= 5 && await page.locator('.einheit').count() === fw1Einheiten, 'FW1: alle ' + fw1Einheiten + ' Einheiten im Lernpfad');
  ok(await page.locator('.station.aktuell').count() === 1 && await page.locator('.start-fahne').count() === 1, 'Genau eine Station ist als nächste markiert');
  await breit(page, 'Prüfungsseite');
  // Recap mit Grafiken
  await oeffne(page, 'st-fw1-spr-1-ue'); await page.waitForSelector('.md');
  ok(await page.locator('figure.grafik').count() >= 3, 'Recap V1 zeigt Grafiken (' + await page.locator('figure.grafik').count() + ')');
  await breit(page, 'Recap V1');
  await page.screenshot({ path: OUT + '/t-1-recap.png', fullPage: true });
  // Folie für Folie (ab 5.56): Umschalter nur, wenn es eine Mitlese-Liste gibt
  await page.evaluate(() => { const S = window.__kt.S, render = window.__kt.render; const E = S.einheiten['fw1-spr'].find((x) => x.nr === 1); E.v.mitlesen = [{ von: 1, bis: 1, titel: 'Einführung', punkte: [] }, { von: 2, bis: 3, titel: 'Ein sehr langer Folientitel, der auf schmalen Bildschirmen umbrechen muss', punkte: ['**Phonetik** untersucht Laute', 'Zweiter Punkt mit einem langen Satz, der auf schmalen Bildschirmen sauber umbricht und nicht herausragt'] }]; render(); });
  await page.click(k('recap-folien')); await page.waitForSelector(k('mitlesen'));
  ok(await page.locator('.folie-eintrag').count() >= 2 && /Folie 2–3/.test(await page.textContent(k('mitlesen'))) && await page.locator(k('mitlesen') + ' strong').count() >= 2, 'Recap: Folie für Folie mit Foliennummern und Fettdruck');
  await breit(page, 'Recap Folie für Folie');
  // Notizen (ab 5.62): Folie für Folie hat eigene Notizen und Schreibraum unter jeder Folie, Seitentaste des Stifts radiert auch mitten im Strich
  await page.click(k('notiz-an'));
  ok(await page.locator(k('notiz-stift')).count() === 1 && await page.locator('.folie-schreibraum').count() >= 2, 'Folie für Folie: Notizmodus mit Schreibraum unter jeder Folie (5.62)');
  const stift = (punkte, tasten) => page.evaluate(([pk, tk]) => { const c = document.querySelector('[data-k="notiz-canvas"]'), r = c.getBoundingClientRect();
    const ev = (typ, [x, y], b) => c.dispatchEvent(new PointerEvent(typ, { pointerId: 7, pointerType: 'pen', clientX: r.left + x, clientY: r.top + y, buttons: b, button: typ === 'pointerdown' ? (b & 2 ? 2 : 0) : -1, bubbles: true, cancelable: true }));
    ev('pointerdown', pk[0], tk[0]); pk.slice(1).forEach((q, i) => ev('pointermove', q, tk[Math.min(i + 1, tk.length - 1)])); ev('pointerup', pk[pk.length - 1], 0); }, [punkte, tasten]);
  const striche = () => page.evaluate(() => (JSON.parse(localStorage.getItem('kt-notiz|fw1-spr|1|folie') || '[]')).length);
  await stift([[20, 20], [60, 40], [100, 60]], [1]); await stift([[20, 120], [60, 130], [100, 140]], [1]);
  ok(await striche() === 2, 'Stift schreibt in Folie für Folie (eigener Speicher)');
  await stift([[60, 40], [62, 42]], [2]);
  ok(await striche() === 1, 'Seitentaste des Stifts radiert');
  await stift([[150, 200], [190, 210], [100, 140], [60, 130]], [1, 1, 3, 3]);
  ok(await striche() === 1, 'Seitentaste erst während des Strichs gedrückt: radiert ab da (der Strich davor bleibt, der getroffene ist weg)');
  const vorherGroesse = page.viewportSize(); await page.setViewportSize({ width: 800, height: 1280 }); await page.waitForTimeout(300);
  const leiste = await page.evaluate(() => { const r = document.querySelector('[data-k="notiz-leiste"]').getBoundingClientRect(); return { rechts: innerWidth - r.right, hoch: r.height > r.width * 3, breit: r.width }; });
  ok(leiste.rechts <= 20 && leiste.hoch && leiste.breit <= 90, 'Tablet: Werkzeugleiste senkrecht am rechten Rand (' + JSON.stringify(leiste) + ')');
  await page.screenshot({ path: OUT + '/t-notiz-tablet.png' }); await page.setViewportSize(vorherGroesse);
  await page.click(k('notiz-an'));
  // Zurück-Geste des Systems (ab 5.62): Verlauf zurück drückt den Zurück-Knopf der App
  await page.evaluate(() => history.back()); await page.waitForSelector('.einheit');
  ok(!(await page.$(k('mitlesen'))), 'Zurück-Geste (Verlauf zurück) führt vom Recap zum Lernpfad statt aus der App');
  await oeffne(page, 'st-fw1-spr-1-ue'); await page.waitForSelector(k('mitlesen'));
  await page.click(k('recap-ueberblick')); await page.waitForSelector('.md');
  ok(!(await page.evaluate(() => localStorage.getItem('kt-notiz|fw1-spr|1'))), 'Überblick zeigt die Notizen aus Folie für Folie nicht');
  await page.click(k('recap-folien')); await page.waitForSelector(k('mitlesen'));
  await page.click(k('recap-ueberblick')); await page.waitForSelector('.md');
  await page.click(k('gelesen')); await page.waitForSelector('.einheit');
  ok((await page.textContent(k('xp-heute'))).startsWith('5/'), 'Recap gelesen: +5 XP');
  // Vokaltrapez wie Folie 45: 11 Punkte auf den Linien, 15 farbige Stellen für die 17 deutschen Vokale, 13 graue IPA-Vokale
  const vt = await page.evaluate(() => {
    const w = document.createElement('div'); w.className = 'md'; document.body.append(w);
    const f = window.__kt.grafikAusText(':::vokaltrapez Test\nfarbig: iː yː ɪ ʏ eː øː ɛ ɛː œ ə ɐ a aː uː ʊ oː ɔ\n:::'); w.append(f);
    const alt = window.__kt.grafikAusText(':::feld Alt\nform: trapez\n9 0 iː\n19 100 a aː\n:::'); w.append(alt);
    const t = [...f.querySelectorAll('text')];
    const r = { punkte: f.querySelectorAll('circle').length, farbig: t.filter((x) => x.getAttribute('fill') === 'var(--fach)').length,
      grau: t.filter((x) => x.getAttribute('fill') === 'var(--tinte-3)' && x.getAttribute('font-family')).length,
      eps: t.some((x) => x.textContent === 'ɛ ɛː'), altWirdTrapez: !!alt.querySelector('svg.vokaltrapez') };
    w.remove(); return r;
  });
  ok(vt.punkte === 11 && vt.farbig === 15 && vt.grau === 13 && vt.eps && vt.altWirdTrapez, 'Vokaltrapez wie Folie 45 (' + JSON.stringify(vt) + ')');
  // Gedächtnis-Ordnung (ab 5.26): lose Begriffe hängen an ihrer Vorlesung, Ordner am Fach, Folien sind keine Knoten, Farben nach Fach
  const gd = await page.evaluate(() => {
    const { S, gd } = window.__kt, k = (n, typ, a) => ({ n, typ, a: a || [], f: [], z: 1, t: 1 }), alt = S.gd.netz;
    S.gd.netz = { v: 1, t: 1, uid: S.uid || null, knoten: { fabian: k('Fabian', 'person'), sprachwissenschaft: k('Sprachwissenschaft', 'fach', ['FW1']),
      vokaltrapez: k('Vokaltrapez', 'konzept'), zungenhoehe: k('Zungenhöhe', 'konzept'), 'fw1-sprachwissenschaft-vorlesungen': k('FW1 Sprachwissenschaft/Vorlesungen', 'ordner'), quatsch: k('Quatsch', 'ding') },
      kanten: [{ von: 'fabian', zu: 'sprachwissenschaft', rel: 'belegt', k: 'EXTRACTED', t: 1, z: 1 }, { von: 'fabian', zu: 'vokaltrapez', rel: 'hat Problem mit', k: 'INFERRED', t: 1, z: 1 },
        { von: 'vokaltrapez', zu: 'zungenhoehe', rel: 'zeigt', k: 'INFERRED', t: 1, z: 1 }] }; // Vokaltrapez hängt nur an Fabian, an keiner Vorlesung
    const neu = gd.gdOrdnen(), N = S.gd.netz, kante = (a, b) => N.kanten.find((e) => e.von === a && e.zu === b);
    const vl = kante('vokaltrapez', 'phonetik'), fach = kante('phonetik', 'sprachwissenschaft'), ordner = kante('sprachwissenschaft', 'fw1-sprachwissenschaft-vorlesungen');
    gd.gdMerge({ knoten: [{ n: 'Folie43', typ: 'termin' }, { n: 'Vorlesung 2', typ: 'ding' }, { n: 'Fabian' }], kanten: [{ von: 'Folie43', zu: 'Vokaltrapez', rel: 'zeigt' }, { von: 'Fabian', zu: 'Vorlesung 2', rel: 'fragt nach' }] }, { stellen: [{ m: 'fw1-spr', v: 2 }] });
    const t = gd.gdTeile(), ids = Object.keys(N.knoten), f = gd.gdFachFarben(ids, N.kanten);
    const r = { neu, vl: !!vl && vl.k === 'INFERRED', fach: !!fach && N.knoten.phonetik.typ === 'vorlesung' && (N.knoten.phonetik.a || []).includes('Sprachwissenschaft Vorlesung 2'), ordner: !!ordner && ordner.rel === 'Vorlesungen in',
      folie: !N.knoten.folie43, nummer: !!kante('fabian', 'phonetik') && !N.knoten['vorlesung-2'], lose: t.inseln.map((x) => x.join()).join('|'), farbe: f.zu.get('zungenhoehe') === 'sprachwissenschaft' && !f.zu.has('fabian') && f.farben.get('sprachwissenschaft') === 'var(--gd-fw1)' };
    S.gd.netz = alt; return r;
  });
  ok(gd.neu === 2 && gd.vl && gd.fach && gd.ordner && gd.folie && gd.nummer && gd.lose === 'quatsch' && gd.farbe, 'Gedächtnis-Ordnung: Begriff an Vorlesung, Vorlesung am Fach, Ordner am Fach, keine Folien-Knoten, Farben nach Fach (' + JSON.stringify(gd) + ')');
  ok(await page.locator(k('st-fw1-spr-1-ue') + '.fertig').count() === 1, 'Recap-Station ist erledigt');
  // Karten-Lektion (6 neue Karten, je dreimal gewusst, dazu Paare)
  await oeffne(page, 'st-fw1-spr-1-k1'); await page.waitForSelector('.kkarte');
  await breit(page, 'Karte');
  await page.keyboard.press('Space'); ok(await page.locator('.kkarte .hinten').count() === 1, 'Leertaste deckt die Karte auf');
  await page.keyboard.press('3');
  let arten = await lektion(page);
  ok(arten.filter((a) => a === 'k').length === 17 && arten.includes('p'), 'Karten-Lektion: 6 Karten × 3 Abrufe und eine Zuordnen-Runde (' + arten.filter((a) => a === 'k').length + ' weitere Abrufe)');
  let st = await stand(page);
  ok(Object.values(st.prog.karten).filter((e) => e.s === 1).length === 6, '6 Karten gelernt (Stufe 1)');
  ok(!!st.prog.lekt['fw1-spr|1|k1'], 'Lektion im Lernpfad als erledigt gespeichert');
  ok((await page.textContent(k('ergebnis'))).includes('Perfekt'), 'Ergebnis: perfekte Lektion (neue Karten zählen nicht als Fehler)');
  await page.waitForTimeout(900); await page.screenshot({ path: OUT + '/t-2-ergebnis.png', fullPage: true });
  await ohneUeberlauf(page, 'Ergebnis (Handy)');
  ok((await page.textContent(k('ergebnis'))).includes('Serie: 1 Tag'), 'Ergebnis meldet die Serie');
  ok((await page.textContent(k('ergebnis'))).includes('Erster Schritt'), 'Stempel „Erster Schritt“ vergeben');
  // Fragen-Lektion mit einem Fehler und „geraten“
  await page.click(k('naechste')); await page.waitForSelector('.spiel.lektion');
  ok(await page.locator(k('zeigen')).count() + await page.locator('.opts').count() > 0, '„Nächste Lektion“ startet die Fragen-Lektion');
  await schritt(page, true); // erste Frage falsch
  ok(await page.locator('.spiel-fuss.falsch').count() === 1 && (await page.textContent(k('fb'))).includes('Richtig'), 'Falsche Antwort: Rückmeldung zeigt die richtige Lösung');
  await page.screenshot({ path: OUT + '/t-3-falsch.png' });
  await page.click(k('weiter'));
  await schritt(page, false);
  ok(await page.locator(k('geraten')).count() === 1, '„War geraten“ wird nach richtiger Antwort angeboten');
  await page.click(k('geraten')); await page.click(k('weiter'));
  arten = await lektion(page);
  st = await stand(page);
  const fr = Object.entries(st.prog.fragen).filter(([id]) => /^fw1-v1-\d/.test(id));
  ok(fr.length === 6 && fr.filter(([, e]) => e.l === 1).length === 4, 'Fragen-Lektion: 6 Fragen, davon 4 sicher (1 falsch, 1 geraten)');
  ok(arten.filter((a) => a === 'f').length === 5, 'Die falsche Frage kam am Ende noch einmal');
  ok(!(await page.textContent(k('ergebnis'))).includes('Perfekt'), 'Mit Fehler keine perfekte Lektion');
  await page.click(k('fertig')); await page.waitForSelector('.einheit');
  // Wahr/Falsch und Reihenfolge
  await oeffne(page, 'st-fw1-spr-1-a1'); await page.waitForSelector('.wf-karte');
  await breit(page, 'Wahr/Falsch');
  await page.keyboard.press(await page.locator(k('wahr') + '[data-r="1"]').count() ? '1' : '2');
  ok(await page.locator('.spiel-fuss.ok').count() === 1, 'Tasten 1/2 beantworten Wahr/Falsch');
  await lektion(page); await page.click(k('fertig')); await page.waitForSelector('.einheit');
  await oeffne(page, 'st-fw1-spr-2-a2');
  arten = await lektion(page);
  ok(arten.includes('r') && arten.includes('a'), 'Lektion mit Aussagen und Reihenfolge läuft durch (' + arten.join('') + ')');
  await page.click(k('fertig')); await page.waitForSelector('.einheit');
  // Abschluss
  await oeffne(page, 'st-fw1-spr-1-x'); await lektion(page); await page.click(k('fertig')); await page.waitForSelector('.einheit');
  st = await stand(page);
  const xp1 = Object.values(st.profil.tage)[0]; const xpHeute = Object.values(xp1).reduce((a, e) => a + e.x, 0);
  ok(xpHeute >= 100 && Object.keys(st.profil.abz).length >= 2, 'Tag 1: ' + xpHeute + ' XP, Stempel: ' + Object.keys(st.profil.abz).join(', '));
  ok(levelUps.length === 1 && levelUps[0] === 2 && levelTexte[0].includes('Fabi'), 'Level 2 erreicht: Glückwunsch genau einmal, mit Namen (' + levelUps.join(', ') + ')');
  ok(st.profil.lvG === 2, 'Gefeiertes Level wird gespeichert (lvG ' + st.profil.lvG + ')');
  await page.waitForTimeout(600);
  const store = await page.evaluate(() => window.__store);
  ok(!!store['data/users/u1/profil'] && !!store['data/users/u1/fortschritt-fw1-spr'] && !!store['data/users/u1/verlauf'], 'Konto: profil, fortschritt und verlauf gespeichert');
  ok(Object.keys(store['data/users/u1/fortschritt-fw1-spr'].lekt).length >= 5, 'Konto: Lernpfad-Stand gespeichert');
  // Erfolge und Profil
  await page.click(k('nav-erfolge')); await page.waitForSelector(k('stempel'));
  const reihenHandy = await page.$$eval('.zahl-kachel', (els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  ok(reihenHandy === 3, 'Erfolge am Handy: 6 Kacheln in 3 Reihen zu je 2 (' + reihenHandy + ' Reihen)');
  ok(await page.locator('.stempel-feld:not(.zu)').count() >= 2, 'Erfolge: verdiente Stempel sichtbar');
  await breit(page, 'Erfolge'); await ohneUeberlauf(page, 'Erfolge (Handy)'); await page.screenshot({ path: OUT + '/t-4-erfolge.png', fullPage: true });
  await page.click(k('nav-profil')); await page.click(k('ziel-30')); await page.waitForTimeout(400);
  ok((await page.evaluate(() => window.__store['data/users/u1/profil'].ziel)) === 30, 'Tagesziel geändert und im Konto gespeichert');
  ok(await page.locator(k('thema-dunkel')).count() === 0, 'In Claude gibt es keinen eigenen Hell/Dunkel-Schalter');
  await ohneUeberlauf(page, 'Profil (Handy)');
  await breit(page, 'Profil');
  // Neuladen: Stand kommt aus dem Konto
  await page.evaluate(() => { localStorage.removeItem('kt-prog'); localStorage.removeItem('kt-profil'); });
  await page.reload(); await page.waitForSelector(k('nav-start')); await page.waitForTimeout(500);
  ok((await page.textContent(k('serie'))).trim() === '1' && (await page.textContent(k('xp-heute'))).includes('/30'), 'Nach Neuladen ohne Browser-Speicher: Serie und Ziel kommen aus dem Konto');
  ok(await page.locator('.levelup').count() === 0 && (await stand(page)).profil.lvG === 2, 'Nach dem Neuladen kein Level-Fenster, gefeiertes Level kommt aus dem Konto');
  // Zeitreise: am nächsten Tag ist etwas fällig, Serie läuft weiter
  await zeitreise(page, 1);
  await page.click(k('nav-start')); await page.waitForSelector(k('wdh-start'));
  ok((await page.textContent(k('wdh-start'))).includes('fällig'), 'Tag 2: Wiederholen wird angeboten');
  ok((await page.textContent(k('serie'))).trim() === '1' && await page.locator(k('serie') + '.aus').count() === 1, 'Tag 2: Serie 1, heute noch offen');
  await page.click(k('wdh-start')); arten = await lektion(page);
  ok(arten.filter((a) => a === 'k').length >= 6, 'Wiederholen: fällige Karten kommen je einmal dran');
  ok((await page.textContent(k('ergebnis'))).includes('Serie: 2 Tage'), 'Tag 2: Serie wächst auf 2');
  await page.click(k('fertig'));
  st = await stand(page);
  ok(Object.values(st.prog.karten).filter((e) => e.s === 2).length >= 6, 'Wiederholte Karten steigen auf Stufe 2');
  // zwei Tage Pause: Serie reißt ab
  await zeitreise(page, 4);
  ok((await page.textContent(k('serie'))).trim() === '0', 'Nach zwei verpassten Tagen ohne Joker: Serie 0');
  // Gemischter Test FW1
  await page.click(k('nav-start')); await page.click(k('p-fw1')); await page.click(k('test')); await page.click(k('test-start')); await page.waitForSelector('.k-punkte');
  ok(await page.locator('.k-punkte button').count() === 20 && await page.locator('#timer').count() === 0, 'FW1-Test: 20 Aufgaben ohne Zeitvorgabe');
  for (let i = 0; i < 20; i++) {
    if (i % 4 !== 3) for (const o of await page.locator('.opt[data-r="1"]').all()) await o.click(); else await page.locator('.opt:not([data-r="1"])').first().click();
    if (i === 2) await page.check(k('k-geraten'));
    if (i < 19) await page.click(k('k-weiter'));
  }
  await breit(page, 'Test');
  await page.click(k('k-ende')); await page.click(k('k-abgeben-ja')); await page.waitForSelector(k('ergebnis')); await popupWeg(page);
  ok((await page.textContent(k('ergebnis'))).includes('15 von 20 richtig'), 'Test ausgewertet: 15 von 20, davon 1 geraten');
  await page.click(k('rev-fehler')); ok(await page.locator('.rev-eintrag').count() === 6, 'Auswertung: Filter zeigt 5 Fehler und 1 Geratenes');
  await page.click(k('rev-0')).catch(() => {}); await breit(page, 'Auswertung');
  // ab 6.15: Stern in der Auswertung und „Fehler merken“
  if (!(await page.locator('.rev-eintrag .merk-knopf').count())) await page.locator('.rev-eintrag > button').first().click();
  ok(await page.locator('.rev-eintrag .merk-knopf').count() === 1, 'Auswertung: aufgeklappte Aufgabe hat „Merken“');
  ok(/Fehler merken · 6/.test(await page.textContent(k('falsche-merken'))), 'Knopf „Fehler merken · 6“');
  await page.click(k('falsche-merken')); await page.waitForSelector(k('falsche-gemerkt'));
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem('kt-merk') || '[]').length) === 6, '„Fehler merken“ setzt 6 Aufgaben auf die Merkliste');
  ok(await page.getAttribute('.rev-eintrag .merk-knopf', 'aria-pressed') === 'true', 'Stern in der Auswertung zeigt „Gemerkt“');
  await breit(page, 'Auswertung mit gemerkten Fehlern');
  await page.click(k('fehler-ueben')); await page.waitForSelector('.spiel.lektion'); await page.click(k('l-zu')); await page.click(k('l-zu-ja')); await page.waitForSelector('.einheit');
  ok(true, '„Fehler jetzt üben“ startet und lässt sich abbrechen');
  // Lernpaket für ChatGPT (ab 5.28): eine Datei mit Anleitung, unsicheren Fragen und allen Lektionen
  await page.click(k('infos')); // das Lernpaket steht ab 5.29 unter „Infos zur Prüfung“
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(k('lernpaket'))]);
  const lp = require('fs').readFileSync(await dl.path(), 'utf8');
  ok(dl.suggestedFilename() === 'Lernpaket Sprachwissenschaft.md' && /^# Lernpaket /.test(lp) && /Frag mich immer nur eine Sache/.test(lp) && /## Noch unsicher/.test(lp) && /### Übungsfragen/.test(lp) && /Lösung: [a-f]/.test(lp) && !/:::/.test(lp),
    'Lernpaket für ChatGPT: Datei mit Anleitung, unsicheren Fragen und allen Lektionen (' + lp.length + ' Zeichen)');
  // Üben mit der KI (ab 5.29): schwache Stellen zuerst, die Bewertung der KI wird gebucht, Markierungen sieht man nicht
  const kb = await page.evaluate(() => {
    const { S, ki } = window.__kt, alt = JSON.stringify(S.prog.fragen);
    S.ki.abfrage = { pid: 'fw1', mid: null, nr: 1, wo: 'Sprachwissenschaft, Vorlesung 1', t: 1, gefragt: [], gebucht: [], stand: { richtig: 0, teilweise: 0, falsch: 0 } };
    const liste = ki.kiSchwaechen(), id = liste[0].match(/\[([\w-]+)\]/)[1], zwei = liste[1].match(/\[([\w-]+)\]/)[1], vorher = (S.prog.fragen[id] || { n: 0 }).n;
    const b = ki.kiBuchen('Fast. Es fehlt der Fachbegriff.\n[[bewertung: falsch; id: ' + id + ']]\nNächste Frage …\n[[frage: ' + zwei + ']]');
    const e = S.prog.fragen[id], r = { n: liste.length, erste: /^- \[fw1-v1-/.test(liste[0]) && / \| Lösung: /.test(liste[0]), bew: b.bewertung, gebucht: !!e && e.l === 0 && e.n === vorher + 1,
      gefragt: S.ki.abfrage.gefragt.length, falsch: S.ki.abfrage.stand.falsch, sauber: ki.kiOhneMarken('A\n[[frage: fw1-v1-02]]') === 'A' };
    S.prog.fragen = JSON.parse(alt); S.ki.abfrage = null; return r;
  });
  ok(kb.n > 1 && kb.erste && kb.bew === 'falsch' && kb.gebucht && kb.gefragt === 2 && kb.falsch === 1 && kb.sauber, 'Üben mit der KI: schwache Stellen zuerst, Bewertung wird gebucht, Markierungen unsichtbar (' + JSON.stringify(kb) + ')');
  // Vorlesen (ab 5.30): gesprochen wird ohne Markdown, Quellennummern und Markierungen, in kurzen Stücken. Korrektur-Schutz.
  const sv = await page.evaluate(() => {
    const { stimmeText, stimmeTeile, KI_KRITIK } = window.__kt.stimme;
    const t = stimmeText('### Lösung\n**9 + 4 = 13** [1][2], z. B. am Zwanzigerfeld → schrittweise\n| Begriff | Bedeutung |\n|---|---|\n| Phon | konkreter Laut |\n- Punkt eins\n[[bewertung: richtig]]');
    const teile = stimmeTeile('Satz eins ist kurz. ' + 'Ein sehr langer Satz ohne Ende '.repeat(20) + 'Schluss.');
    return { t, teile: teile.length, max: Math.max(...teile.map((x) => x.length)), kritik: KI_KRITIK.test('Die Antwort war nicht korrekt. Sie enthält erfundene Angaben.'), ok13: !KI_KRITIK.test('Die Antwort ist 13, weil 9 + 1 + 3 = 13.') };
  });
  ok(!/[#*|→]|\[\d|\[\[/.test(sv.t) && /zum Beispiel/.test(sv.t) && /Phon, konkreter Laut\./.test(sv.t) && /^Lösung\./.test(sv.t) && sv.teile >= 3 && sv.max <= 180 && sv.kritik && sv.ok13,
    'Vorlesen: Text ohne Markdown und Quellen, kurze Stücke, Korrektur-Schutz (' + JSON.stringify(sv) + ')');
  // Zurücksetzen: Lernstand weg, XP bleiben
  const xpVor = (await stand(page)).profil.tage;
  await page.click(k('reset')); await page.click(k('reset-ja')); await page.waitForTimeout(400);
  st = await stand(page);
  ok(!Object.keys(st.prog.karten).length && !Object.keys(st.prog.lekt).length && Object.keys(st.profil.tage).length === Object.keys(xpVor).length, 'Zurücksetzen löscht Karten und Lernpfad, XP und Tage bleiben');
  ok(levelUps.every((x, i) => !i || x > levelUps[i - 1]), 'Jedes Level wurde höchstens einmal gefeiert (' + levelUps.join(', ') + ')');
  await ctx.close();

  // ================= 2) Probeklausur BW-A am PC (ohne Konto) =================
  ({ ctx, page } = await geraet(browser, PC, false));
  await page.goto(OHNE); await page.waitForSelector(k('weiter'));
  ok(await page.locator(k('anmelden')).count() === 0, 'Ohne cloud.json keine Anmeldung');
  await page.click(k('p-bwa')); await page.click(k('test')); await page.click(k('test-start')); await page.waitForSelector('#timer');
  ok(/^\d\d:\d\d$/.test(await page.textContent('#timer')), 'Probeklausur BW-A läuft mit Uhr');
  await page.keyboard.press('1'); ok(await page.locator('.opt.gew').count() === 1, 'Zifferntaste wählt eine Antwort');
  await page.click(k('k-pause')); await page.click(k('zurueck')); await page.waitForSelector(k('test-weiter'));
  ok(true, 'Pausierter Test erscheint auf der Startseite');
  await page.click(k('test-weiter')); await page.click(k('k-abgeben')); await page.click(k('k-abgeben-ja')); await page.waitForSelector(k('ergebnis')); await popupWeg(page);
  ok((await page.textContent(k('ergebnis'))).includes('richtig'), 'Probeklausur abgegeben und ausgewertet');
  await page.screenshot({ path: OUT + '/t-5-klausur.png', fullPage: true });
  await ctx.close();

  // ================= 3) Website mit Google-Anmeldung (Firebase nachgebaut), zwei Geräte =================
  const A = await geraet(browser, PC, false);
  await A.page.goto(MIT); await A.page.waitForSelector(k('anmelden'));
  await A.page.click(k('p-fw1')); await oeffne(A.page, 'st-fw1-spr-2-k1'); await lektion(A.page); await A.page.click(k('fertig'));
  const xpA = Object.values(Object.values((await stand(A.page)).profil.tage)[0])[0].x;
  await A.page.click(k('nav-profil')); await A.page.click(k('anmelden')); await A.page.waitForSelector(k('abmelden')); await A.page.waitForTimeout(400);
  ok(!!cloud['nutzer/' + G1 + '/daten/profil'] && !!cloud['nutzer/' + G1 + '/daten/fortschritt-fw1-spr'], 'Gerät A: Stand von vor der Anmeldung wurde online übernommen (profil und fortschritt)');
  const B = await geraet(browser, HANDY, false);
  await B.page.goto(MIT); await B.page.waitForSelector(k('anmelden'));
  await B.page.click(k('anmelden')); await B.page.waitForSelector(k('serie') + ':not(.aus)');
  ok((await B.page.textContent(k('xp-heute'))).startsWith(xpA + '/'), 'Gerät B sieht nach der Anmeldung XP und Serie von A (' + xpA + ' XP)');
  await B.page.click(k('p-fw1')); await B.page.waitForSelector(k('st-fw1-spr-2-k1') + '.fertig');
  ok(true, 'Gerät B sieht die erledigte Lektion im Lernpfad');
  await oeffne(B.page, 'st-fw1-spr-2-k2'); await lektion(B.page); await B.page.click(k('fertig')); await B.page.waitForTimeout(500);
  // A ist noch offen und weiß nichts von B. Vor dem Speichern muss A den Online-Stand holen.
  await A.page.evaluate(() => window.__kt.veraltet());
  await A.page.click(k('nav-start')); await A.page.click(k('p-fw1')); await oeffne(A.page, 'st-fw1-spr-2-f1'); await lektion(A.page); await A.page.click(k('fertig')); await A.page.waitForTimeout(800);
  const fs = cloud['nutzer/' + G1 + '/daten/fortschritt-fw1-spr'], pr = cloud['nutzer/' + G1 + '/daten/profil'];
  ok(!!fs.lekt['fw1-spr|2|k1'] && !!fs.lekt['fw1-spr|2|k2'] && !!fs.lekt['fw1-spr|2|f1'], 'Kein Überschreiben: Lektionen von A und B stehen beide online');
  ok(Object.keys(fs.karten).length === 12, 'Karten beider Geräte online (12)');
  const tag = Object.values(pr.tage)[0];
  ok(Object.keys(tag).length === 2, 'XP pro Gerät getrennt gespeichert und zusammengezählt (' + Object.values(tag).map((e) => e.x).join(' + ') + ')');
  await A.page.click(k('nav-erfolge')); await A.page.waitForSelector(k('level'));
  const reihenPC = await A.page.$$eval('.zahl-kachel', (els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  ok(reihenPC === 2, 'Erfolge am PC: 6 Kacheln in 2 Reihen zu je 3, keine allein (' + reihenPC + ' Reihen)');
  // Speichern läuft verzögert: bis zu 4 s warten, bis Anzeige und Online-Stand übereinstimmen
  let summe = 0, xpText = '';
  for (let i = 0; i < 20; i++) {
    summe = Object.values(Object.values(cloud['nutzer/' + G1 + '/daten/profil'].tage)[0]).reduce((a, e) => a + e.x, 0);
    xpText = await A.page.textContent(k('xp-heute'));
    if (xpText.startsWith(summe + '/')) break;
    await A.page.waitForTimeout(200);
  }
  ok(xpText.startsWith(summe + '/'), 'Gerät A zeigt die Summe beider Geräte (' + summe + ' XP, Anzeige ' + xpText + ')');
  // ================= Freunde und globale Rangliste =================
  // Abmelden räumt auf, anderes Konto startet leer
  await A.page.click(k('nav-profil')); await A.page.click(k('abmelden')); await A.page.waitForSelector(k('anmelden'));
  ok((await A.page.textContent(k('xp-heute'))).startsWith('0/'), 'Nach dem Abmelden ist der Browser leer');
  await A.page.evaluate((u) => { window.__naechster = { uid: u, displayName: 'Test Zwei' }; }, G2);
  await A.page.click(k('anmelden')); await A.page.waitForSelector(k('abmelden')); await A.page.waitForTimeout(300);
  ok((await A.page.textContent(k('xp-heute'))).startsWith('0/') && !Object.keys(cloud).some((p) => p.startsWith('nutzer/' + G2 + '/daten/fortschritt')), 'Zweites Konto startet leer, nichts vermischt');
  ok(!!cloud['profile/' + G2] && cloud['profile/' + G2].name === 'Test' && cloud['profile/' + G2].xp === 0, 'Ohne eigenen Namen steht der Vorname aus Google in der Rangliste');
  // B (Konto G1) gibt sich den Namen Lea. Das öffentliche Profil ist ohne Zutun an.
  await B.page.click(k('nav-profil')); await B.page.fill(k('profil-name'), 'Lea'); await B.page.click(k('profil-name-los')); await B.page.waitForTimeout(700);
  const pLea = cloud['profile/' + G1];
  ok(!!pLea && pLea.name === 'Lea' && pLea.xp > 0 && pLea.level >= 1 && pLea.pr && pLea.pr.fw1 >= 0, 'Öffentliches Profil standardmäßig online: Name, XP, Level, Fortschritt (' + (pLea && pLea.xp) + ' XP)');
  ok(!!pLea && Object.keys(pLea).every((x) => PROFIL_FELDER.includes(x)) && Object.keys(pLea.tage || {}).length <= 7, 'Profil enthält nur freigegebene Felder (' + Object.keys(pLea || {}).join(', ') + ')');
  await B.page.click(k('nav-start'));
  ok(await B.page.locator(k('sicht-hinweis')).count() === 1, 'Startseite sagt einmal, dass der Fortschritt sichtbar ist');
  await B.page.click(k('nav-freunde')); await B.page.waitForSelector(k('rangliste'));
  await B.page.click(k('hinweis-ok')); await B.page.waitForTimeout(200);
  ok(await B.page.locator(k('sicht-hinweis')).count() === 0, '„Verstanden“ blendet den Hinweis aus');
  ok(await B.page.locator(k('keine-freunde')).count() === 1, 'Ohne Freund:innen: Hinweis auf Plus und Einladungslink');
  await B.page.click(k('freunde-neu'));
  ok(await B.page.waitForSelector('.toast:has-text("Aktualisiert")', { timeout: 5000 }).then(() => true, () => false), 'Aktualisieren gibt eine Rückmeldung');
  // Weitere Konten direkt in der Datenbank: Mara und ein sehr langer Name. Kim war noch im alten System mit Freundescodes.
  const heute = await B.page.evaluate(() => { const d = new Date(Date.now() + (window.__zeit || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  cloud['profile/' + G3] = { name: 'Mara', level: 3, titel: 'Folien-Fuchs', xp: 400, tage: { [heute]: 120 }, serie: 4, pr: { fw1: 40, bwa: 10, fd1: 5 }, stempel: 3, ziel: 60, t: Date.now(), datum: heute };
  cloud['profile/' + G5] = { name: 'Jacqueline-Annabelle', level: 23, titel: 'Kultusministerium 9', xp: 123456, tage: { [heute]: 1999 }, serie: 365, pr: { fw1: 100, bwa: 100, fd1: 100 }, stempel: 12, ziel: 150, t: Date.now(), datum: heute };
  cloud['karten/LEACODE234'] = { uid: G1, name: 'Lea', level: 1, xp: 10, t: 1 };
  cloud['karten/KIMCODE234'] = { uid: G4, name: 'Kim', level: 1, titel: 'Ersti', xp: 30, woche: 30, heute: 0, ziel: 60, serie: 0, pr: {}, stempel: 1, t: 1, datum: heute };
  cloud['nutzer/' + G4 + '/daten/profil'] = { tage: { [heute]: { alt: { x: 30 } } }, ziel: 60, zielT: 1, abz: {}, rek: {}, name: 'Kim', nameT: 1, code: 'KIMCODE234', codeT: 1, teilen: false, teilenT: 1, privat: true, privatT: 1000, fr: { LEACODE234: { t: 1, n: 'Lea' } } };
  const C = await geraet(browser, HANDY, false);
  await C.page.goto(MIT); await C.page.waitForSelector(k('anmelden'));
  await C.page.evaluate((u) => { window.__naechster = { uid: u, displayName: 'Kim Alt' }; }, G4);
  await C.page.click(k('anmelden')); await C.page.waitForSelector(k('serie') + ':not(.aus)'); await C.page.waitForTimeout(1200);
  ok(!!cloud['freundschaften/' + G4 + '_' + G1], 'Altes System: Kims gespeicherter Code von Lea wird zur Freundschaft');
  const kimKarte = cloud['karten/KIMCODE234'];
  ok(!!kimKarte && Object.keys(kimKarte).sort().join() === 'name,t,uid', 'Kims alte Karte ist auf Name und Konto gekürzt (' + Object.keys(kimKarte || {}).join(', ') + ')');
  const kimP = cloud['nutzer/' + G4 + '/daten/profil'];
  ok(kimP.fr.LEACODE234.weg === 1 && kimP.codeSeit > 0 && kimP.name === 'Kim', 'Übernahme ist vermerkt und läuft nicht doppelt, Name bleibt');
  ok(!!cloud['profile/' + G4] && cloud['profile/' + G4].name === 'Kim' && cloud['profile/' + G4].xp === 30 && kimP.privat === false, 'Sichtbar ist Standard: Kim (am 12.11. automatisch privat gestellt) steht wieder mit Namen und XP in der Rangliste');
  // Lea sieht Kim sofort, ohne etwas zu bestätigen
  await B.page.click(k('freunde-neu')); await B.page.waitForSelector(k('zeile-' + G4));
  ok(await B.page.locator(k('keine-freunde')).count() === 0, 'Gegenseitig ohne Bestätigung: Lea sieht Kim bei den Freund:innen');
  // Globale Rangliste
  await B.page.click(k('reiter-alle')); await B.page.waitForSelector(k('podest'));
  const namen = (P) => P.$$eval('.rangliste .rz-name b', (els) => els.map((e) => e.textContent));
  const werte = (P) => P.$$eval('.rangliste .rz-xp b', (els) => els.map((e) => Number(e.textContent)));
  const alle = await namen(B.page);
  ok(['Lea', 'Mara', 'Kim', 'Test', 'Jacqueline-Annabelle'].every((n) => alle.includes(n)), 'Globale Rangliste zeigt alle Angemeldeten, auch ohne Freundschaft (' + alle.join(', ') + ')');
  let w = await werte(B.page);
  ok(w.every((x, i) => !i || w[i - 1] >= x) && alle[0] === 'Jacqueline-Annabelle', 'Diese Woche: absteigend nach Wochen-XP (' + w.join(' ≥ ') + ')');
  await B.page.screenshot({ path: OUT + '/t-7-rangliste-handy.png', fullPage: true });
  await breit(B.page, 'Rangliste (Handy)'); await ohneUeberlauf(B.page, 'Rangliste (Handy)');
  await B.page.click(k('sort-gesamt')); w = await werte(B.page);
  ok(w.every((x, i) => !i || w[i - 1] >= x) && w.includes(400) && w.includes(123456), 'Gesamt: nach allen XP sortiert (' + w.join(' ≥ ') + ')');
  await B.page.fill(k('suche'), 'ma'); await B.page.waitForTimeout(150);
  ok((await namen(B.page)).join() === 'Mara' && await B.page.locator(k('podest')).count() === 0, 'Suche filtert nach Namen, ohne Podest');
  ok(await B.page.evaluate(() => document.activeElement && document.activeElement.dataset.k === 'suche'), 'Suchfeld behält beim Tippen den Fokus');
  await B.page.click(k('plus-' + G3)); await B.page.waitForSelector(k('ist-freund-' + G3));
  ok(!!cloud['freundschaften/' + G1 + '_' + G3], 'Plus in „Alle“ fügt Mara sofort hinzu');
  await B.page.fill(k('suche'), ''); await B.page.click(k('reiter-freunde')); await B.page.waitForSelector(k('zeile-' + G3));
  await B.page.click(k('rang-' + G3));
  ok(await B.page.locator(k('entfernen-' + G3)).count() === 1 && (await B.page.textContent(k('zeile-' + G3))).includes('Folien-Fuchs'), 'Zeile aufklappen zeigt Titel und „Entfernen“');
  await B.page.click(k('entfernen-' + G3)); await B.page.click(k('entfernen-ja-' + G3)); await B.page.waitForTimeout(300);
  ok(!cloud['freundschaften/' + G1 + '_' + G3] && await B.page.locator(k('zeile-' + G3)).count() === 0, 'Entfernen löscht die Freundschaft');
  // Privat: Profil weg, auch nach weiterem Speichern. Kim sieht nur „privat gestellt“.
  await B.page.click(k('sichtbar')); await B.page.waitForTimeout(600);
  ok(!cloud['profile/' + G1], 'Privat: öffentliches Profil gelöscht');
  await B.page.evaluate(() => window.__kt.profil()); await B.page.waitForTimeout(300);
  ok(!cloud['profile/' + G1], 'Privat bleibt privat, auch beim nächsten Speichern');
  await C.page.click(k('nav-freunde')); await C.page.waitForSelector(k('rangliste'));
  await C.page.click(k('freunde-neu')); await C.page.waitForSelector(k('freunde-privat'));
  ok(await C.page.locator(k('zeile-' + G1)).count() === 0, 'Kim sieht Lea nicht mehr, nur „privat gestellt“');
  await B.page.click(k('sichtbar')); await B.page.waitForTimeout(600);
  ok(!!cloud['profile/' + G1], 'Wieder sichtbar: Profil wieder da');
  // Einladungslink: Test (Konto G2) öffnet Leas Link und nimmt an
  await A.page.goto(MIT + '#freund-' + G1); await A.page.waitForSelector(k('einladung-ja'));
  ok((await A.page.textContent(k('einladung'))).includes('Lea'), 'Einladungslink zeigt, wer einlädt');
  await A.page.click(k('einladung-ja')); await A.page.waitForSelector(k('zeile-' + G1));
  ok(!!cloud['freundschaften/' + G2 + '_' + G1], 'Einladung angenommen: sofort befreundet');
  ok(!(await A.page.evaluate(() => location.hash)), 'Der Link verschwindet danach aus der Adresszeile');
  await A.page.screenshot({ path: OUT + '/t-8-freunde-pc.png', fullPage: true });
  await breit(A.page, 'Freunde (PC)'); await ohneUeberlauf(A.page, 'Freunde (PC)');
  await B.page.click(k('freunde-neu')); await B.page.waitForSelector(k('zeile-' + G2));
  ok(true, 'Lea sieht Test ohne Bestätigung');
  ok(!regelVerstoesse.length, 'Keine Zugriffe gegen die Firestore-Regeln (' + regelVerstoesse.join(', ') + ')');
  await C.ctx.close();
  await A.page.click(k('nav-profil')); await A.page.waitForSelector(k('thema-dunkel'));
  ok(await A.page.locator(k('thema-dunkel')).count() === 1, 'Auf der Website gibt es den Hell/Dunkel-Schalter');
  await A.page.click(k('thema-dunkel')); ok((await A.page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Schalter „Tafel“ stellt auf dunkel');
  await A.page.click(k('nav-start')); await A.page.screenshot({ path: OUT + '/t-6-dunkel-pc.png', fullPage: true });
  // Neue Inhalte, während die App offen ist: neue Lerndaten still nachladen, neue App-Version lädt die Seite neu
  const index = async (aendern) => A.page.route('**/fragen/index.json*', async (route) => { try { const r = await route.fetch(); const j = await r.json(); aendern(j); await route.fulfill({ response: r, json: j }); } catch (e) {} });
  await index((j) => { j.stand = '2099-01-01'; j.daten = 'neu'; });
  await A.page.evaluate(() => { window.__vorher = 1; return window.__kt.aufNeues(); });
  ok(await A.page.waitForFunction(() => document.body.textContent.includes('Stand 01.01.2099'), null, { timeout: 5000 }).then(() => true).catch(() => false)
    && await A.page.evaluate(() => window.__vorher === 1), 'Neue Lerndaten werden ohne Neuladen übernommen');
  await A.page.unroute('**/fragen/index.json*');
  await index((j) => { j.app = 'andere-version'; });
  await Promise.all([A.page.waitForEvent('load', { timeout: 8000 }).catch(() => null), A.page.evaluate(() => window.__kt.aufNeues())]);
  await A.page.waitForSelector(k('nav-start'), { timeout: 10000 }).catch(() => {});
  ok(await A.page.evaluate(() => window.__vorher === undefined), 'Neue App-Version: Seite lädt neu');
  await A.page.unrouteAll({ behavior: 'ignoreErrors' });

  await browser.close();
  console.log(fehler.length ? '\nFEHLER (' + fehler.length + '):\n' + fehler.join('\n') : '\nAlle Prüfungen bestanden.');
  process.exit(fehler.length ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH:', e.message.split('\n').slice(0, 6).join('\n')); console.log('bisherige Fehler:', fehler); process.exit(2); });
