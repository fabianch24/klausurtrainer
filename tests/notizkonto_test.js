// Handschriftliche Notizen im Konto (ab 7.55): mehrere Geräte, ohne Netz, Radieren, viel Handschrift, zweites Konto. Nur Testdaten.
// Aufruf: node tests/notizkonto_test.js [bilderordner] (nach bash tests/start.sh). Ohne weiteres mit nachgebautem Firestore.
// Mit dem echten SDK und den echten Regeln: Firestore-Emulator starten (java -jar cloud-firestore-emulator.jar --port 8085 --rules src/firestore.rules),
// dann KT_EMULATOR=127.0.0.1:8085 davorsetzen.
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium'];
const MIT = 'http://localhost:8771/', EMU = process.env.KT_EMULATOR, OUT = process.argv[2], fehler = [];
const ok = (bed, txt) => { console.log((bed ? 'OK   ' : 'FEHLER ') + txt); if (!bed) fehler.push(txt); };
const cloud = new Map(), listen = [], stand = { n: 0, uhr: Date.now(), konflikte: 0 }; // Pfad -> { v: Fassung, d: Daten }
const setze = (p, d) => { if (JSON.stringify(d).length > 1048576) throw new Error('zu groß'); stand.n++; stand.uhr++; const t = { seconds: Math.floor(stand.uhr / 1000), nanoseconds: (stand.uhr % 1000) * 1e6 };
  cloud.set(p, { v: stand.n, d: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v && v.__zeit ? t : v])) }); };
const zeitZahl = (t) => t.seconds * 1000 + t.nanoseconds / 1e6;
function rufe(op, a) {
  if (op === 'liste') {
    listen.push(a.q); let l = [...cloud].filter(([p]) => p.startsWith(a.pfad + '/')).map(([p, x]) => ({ id: p.split('/').pop(), d: x.d }));
    for (const x of a.q) {
      if (x.f === '__id') l = l.filter((y) => y.id < x.v);
      else if (x.f === 'nt' && x.v) l = l.filter((y) => y.d.nt && zeitZahl(y.d.nt) > zeitZahl(x.v)).sort((y, z) => zeitZahl(y.d.nt) - zeitZahl(z.d.nt));
      if (x.n) l = l.slice(0, x.n);
    }
    return l;
  }
  if (op === 'lies') return cloud.get(a.pfad) || null;
  if (op === 'setze') return setze(a.pfad, a.merge ? { ...((cloud.get(a.pfad) || {}).d || {}), ...a.d } : a.d);
  if (op === 'commit') { if (a.gelesen.some(([p, v]) => ((cloud.get(p) || {}).v || 0) !== v)) { stand.konflikte++; return false; } a.neu.forEach(([p, d]) => setze(p, d)); return true; }
}
const APP = `export function initializeApp() { return {}; }`;
const AUTH = `const wer = () => localStorage.getItem("__wer") || "testkontoA";
  export function getAuth() { return {}; } export class GoogleAuthProvider {}
  export function onAuthStateChanged(a, cb) { const t = setTimeout(() => cb({ uid: wer(), displayName: "Test" }), 5); return () => clearTimeout(t); }
  export async function signInWithPopup() { return { user: { uid: wer(), displayName: "Test" } }; } export async function signOut() {}`;
const NACHBAU = `const netz = async () => { if (!await window.__netz()) { const e = new Error("offline"); e.code = "unavailable"; throw e; } };
  const ruf = async (op, a) => { await netz(); const r = JSON.parse(await window.__fs(op, JSON.stringify(a))); await netz(); return r; };
  export function getFirestore() { return {}; } export function collection(db, ...s) { return { pfad: s.join("/"), q: [] }; } export function doc(db, ...s) { return { pfad: s.join("/") }; }
  export const documentId = () => "__id", where = (f, op, v) => ({ f, op, v }), orderBy = () => ({}), limit = (n) => ({ n }), query = (c, ...q) => ({ pfad: c.pfad, q: [...c.q, ...q] }), serverTimestamp = () => ({ __zeit: 1 });
  export class Timestamp { constructor(s, n) { this.seconds = s; this.nanoseconds = n; } }
  export async function getDocsFromServer(c) { return { docs: (await ruf("liste", c)).map((x) => ({ id: x.id, data: () => x.d })) }; } export const getDocs = getDocsFromServer;
  export async function getDoc(r) { const x = await ruf("lies", r); return { exists: () => !!x, data: () => x && x.d }; }
  export async function setDoc(r, d, o) { await ruf("setze", { pfad: r.pfad, d, merge: !!(o && o.merge) }); } export async function deleteDoc() {}
  export async function runTransaction(db, los) { for (let i = 0; i < 5; i++) { const gelesen = [], neu = [];
    const erg = await los({ get: async (r) => { const x = await ruf("lies", r); gelesen.push([r.pfad, x ? x.v : 0]); return { exists: () => !!x, data: () => x && x.d }; }, set: (r, d) => { neu.push([r.pfad, d]); } });
    if (await ruf("commit", { gelesen, neu })) return erg; } throw new Error("Konflikt"); }`;
const ECHT = EMU && `import * as F from "./firebase-firestore.js?echt"; export * from "./firebase-firestore.js?echt";
  export function getFirestore(app) { const db = F.getFirestore(app); F.connectFirestoreEmulator(db, "${EMU.split(':')[0]}", ${EMU.split(':')[1]}, { mockUserToken: { user_id: localStorage.getItem("__wer") || "testkontoA" } }); window.__F = F; window.__db = db; return db; }`;
async function geraet(browser, groesse, vorher) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', ...groesse }), g = { ctx, netz: true };
  await ctx.addInitScript((v) => { window.__kt_test = true; if (!localStorage.getItem('__da')) { localStorage.setItem('__da', '1'); localStorage.setItem('kt-fb', 'true'); localStorage.setItem('kt-uid', '"testkontoA"'); for (const [k, x] of Object.entries(v || {})) localStorage.setItem(k, JSON.stringify(x)); } }, vorher);
  await ctx.exposeFunction('__netz', () => g.netz);
  await ctx.exposeFunction('__fs', async (op, a) => { await new Promise((r) => setTimeout(r, 15)); return JSON.stringify(rufe(op, JSON.parse(a))) || 'null'; });
  await ctx.route('**/firebase/12.19.0/**', (r) => { const u = r.request().url(), n = u.split('/').pop(), js = (body) => r.fulfill({ status: 200, contentType: 'text/javascript', body });
    if (n === 'firebase-auth.js') return js(AUTH); if (!EMU) return js(n === 'firebase-app.js' ? APP : NACHBAU); return n === 'firebase-firestore.js' ? js(ECHT) : r.continue(); });
  g.page = await ctx.newPage(); g.page.on('pageerror', (e) => fehler.push('pageerror: ' + e.message)); return g;
}
const oeffnen = async (g) => { await g.page.goto(MIT); await g.page.waitForFunction(() => window.__kt && window.__kt.S.nutzer && !window.__kt.S.anmeldung, null, { timeout: 20000 }); await ruhig(g); };
const ruhig = (g) => g.page.evaluate(async () => { const K = window.__kt.sicher.NOTIZ_KONTO; while (K.laeuft) await K.laeuft; });
const abgleich = async (g) => { await g.page.evaluate(() => { window.__kt.sicher.NOTIZ_KONTO.geholt = 0; return window.__kt.sicher.notizAbgleich(); }); await ruhig(g); await g.page.waitForTimeout(250); };
const netz = async (g, an) => { g.netz = an; await g.ctx.setOffline(!an); };
const blatt = (g) => g.page.evaluate(() => { const S = window.__kt.S; S.opt.mitlesen = false; S.ansicht = { name: 'recap', pid: 'fw1', mid: 'fw1-spr', nr: 1 }; window.__kt.render(); });
const U = 'kt-notiz|fw1-spr|1', F = 'kt-notiz|fw1-spr|1|sabc-1';
const zahl = (g, key = U) => g.page.evaluate((k) => window.__kt.sicher.notizStriche(k).length, key);
const punkte = (g, key = U) => g.page.evaluate((k) => window.__kt.sicher.notizStriche(k).map((s) => s.p.join()).sort(), key);
const stift = (g, pk, tasten = 1) => g.page.evaluate(([pk, b]) => { const c = document.querySelector('[data-k="notiz-canvas"]'), r = c.getBoundingClientRect();
  const ev = (typ, [x, y], b) => c.dispatchEvent(new PointerEvent(typ, { pointerId: 7, pointerType: 'pen', clientX: r.left + x, clientY: r.top + y, buttons: b, button: typ === 'pointerdown' ? (b & 2 ? 2 : 0) : -1, bubbles: true, cancelable: true }));
  ev('pointerdown', pk[0], b); pk.slice(1).forEach((q) => ev('pointermove', q, b)); ev('pointerup', pk[pk.length - 1], 0); }, [pk, tasten]);
const klick = (g, k) => g.page.click('[data-k="' + k + '"]');
const text = (g, k) => g.page.textContent('[data-k="' + k + '"]');
const gemalt = (g) => g.page.evaluate(() => { const c = document.querySelector('[data-k="notiz-canvas"]'); if (!c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, Math.min(c.height, 1500)).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });

(async () => {
  const browser = await chromium.launch();
  const alt = [{ p: [100, 200, 150, 260, 90, 300], f: 1, b: 32 }, { p: [500, 900], f: 0, b: 32 }, { p: [3000, 1000, 5000, 1003], f: 0, m: 1, b: 220 }];
  const tablet = await geraet(browser, { viewport: { width: 800, height: 1280 }, hasTouch: true }, { [U]: alt, [F]: alt.slice(0, 2), 'kt-seiten|fw1-spr|1': [{ k: 'sabc-1', w: ['phonologie', 'silbe'] }] });
  const pc = await geraet(browser, { viewport: { width: 1200, height: 900 } }), handy = await geraet(browser, { viewport: { width: 390, height: 844 }, isMobile: process.env.KT_BROWSER !== 'firefox', hasTouch: true });

  // 1) Vorhandenes wird hochgeladen und erscheint anderswo unverändert
  await oeffnen(tablet); await oeffnen(pc);
  const wie = JSON.stringify(alt.map((s) => s.p.join()).sort());
  ok(JSON.stringify(await punkte(tablet)) === wie && await zahl(tablet, F) === 2, 'Alte Notizen sind nach der Umstellung unverändert auf dem Gerät');
  ok(JSON.stringify(await punkte(pc)) === wie && await zahl(pc, F) === 2, 'Alte Notizen kommen auf dem zweiten Gerät an');
  ok(await pc.page.evaluate(() => (JSON.parse(localStorage.getItem('kt-seiten|fw1-spr|1')) || []).some((x) => x.k === 'sabc-1' && x.w.includes('silbe'))), 'Wörter der Folie kommen mit (für neue Folienfassungen)');
  const farbe = await pc.page.evaluate((k) => window.__kt.sicher.notizStriche(k).map((s) => [s.f, s.b, s.m || 0].join()).sort().join(' '), U);
  ok(farbe === '0,220,1 0,32,0 1,32,0', 'Farbe, Breite und Marker bleiben (' + farbe + ')');

  // 2) Neuer Strich, das andere Gerät hat die Seite offen und zeichnet sofort nach
  await blatt(tablet); await blatt(pc); await pc.page.waitForTimeout(300);
  const vorher = await gemalt(pc);
  await klick(tablet, 'notiz-an'); await stift(tablet, [[300, 60], [340, 90], [380, 60], [420, 90]]);
  ok(/Wird in deinem Konto/.test(await text(tablet, 'notiz-stand')), 'Während des Schreibens: „' + await text(tablet, 'notiz-stand') + '“');
  await abgleich(tablet); ok(/Auch in deinem Konto/.test(await text(tablet, 'notiz-stand')), 'Danach: „' + await text(tablet, 'notiz-stand') + '“');
  await abgleich(pc); await pc.page.waitForTimeout(300);
  ok(await zahl(pc) === 4 && await gemalt(pc) > vorher + 50, 'Neuer Strich erscheint auf dem offenen zweiten Gerät (' + vorher + ' -> ' + await gemalt(pc) + ' Punkte)');
  if (OUT) { await tablet.page.screenshot({ path: OUT + '/notiz-tablet.png' }); await pc.page.screenshot({ path: OUT + '/notiz-pc.png' }); }

  // Gezeichnet wird nur, was sich ändert: Das Bild muss dasselbe sein wie ganz neu gezeichnet
  await stift(tablet, [[500, 60], [560, 90], [520, 130], [600, 60]]); await klick(tablet, 'notiz-marker'); await stift(tablet, [[280, 75], [460, 75], [300, 80]]); await stift(tablet, [[600, 60], [601, 61]], 2); await tablet.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const bild = () => tablet.page.evaluate(() => { const c = document.querySelector('[data-k="notiz-canvas"]'); return [...c.getContext('2d').getImageData(0, 0, c.width, 300).data]; });
  const teilweise = await bild(); await tablet.page.evaluate(() => window.__kt.render()); await tablet.page.waitForTimeout(300); const ganz = await bild();
  const anders = ganz.filter((v, i) => Math.abs(v - teilweise[i]) > 40).length;
  ok(ganz.some(Boolean) && anders < 40, 'Stück für Stück gezeichnet sieht aus wie ganz neu gezeichnet (' + anders + ' abweichende Werte)');
  await klick(tablet, 'notiz-zurueck'); await klick(tablet, 'notiz-stift'); await abgleich(tablet); await abgleich(pc); await tablet.page.waitForTimeout(200);

  // 3) Beide ohne Netz auf derselben Seite, einer radiert dabei
  await netz(tablet, false); await netz(pc, false); await klick(pc, 'notiz-an');
  await stift(tablet, [[100, 300], [160, 320]]); await stift(pc, [[100, 400], [160, 420]]); await stift(pc, [[300, 60], [302, 62]], 2);
  ok(await zahl(pc) === 4, 'Ohne Netz geschrieben und radiert');
  await tablet.page.evaluate(() => window.__kt.sicher.notizAbgleich()); ok(/sobald/.test(await text(tablet, 'notiz-stand')), 'Ohne Netz: „' + await text(tablet, 'notiz-stand') + '“');
  // Tablet wird ohne Netz geschlossen und erst später mit Netz wieder geöffnet
  await netz(tablet, true); await oeffnen(tablet); await abgleich(tablet);
  ok(await zahl(tablet) === 5, 'Ohne Netz Geschriebenes übersteht das Schließen');
  await netz(pc, true); await abgleich(pc); await abgleich(tablet);
  ok(await zahl(pc) === 5 && await zahl(tablet) === 5 && JSON.stringify(await punkte(pc)) === JSON.stringify(await punkte(tablet)), 'Zwei Geräte ohne Netz: beide Striche da, der radierte überall weg');

  // 4) Gleichzeitig hochladen
  await blatt(tablet); if (!(await tablet.page.$('[data-k="notiz-stift"]'))) await klick(tablet, 'notiz-an');
  for (let i = 0; i < 4; i++) { await stift(tablet, [[500, 100 + i * 20], [540, 100 + i * 20]]); await stift(pc, [[600, 100 + i * 20], [640, 100 + i * 20]]); await Promise.all([abgleich(tablet), abgleich(pc)]); }
  await abgleich(tablet); await abgleich(pc);
  ok(await zahl(tablet) === 13 && await zahl(pc) === 13, 'Gleichzeitig geschrieben: nichts verloren (' + await zahl(tablet) + ', ' + await zahl(pc) + (EMU ? '' : ', Zusammenstöße ' + stand.konflikte) + ')');

  // 5) Rückgängig nimmt den eigenen Strich, nicht den neueren vom anderen Gerät
  await klick(tablet, 'notiz-zurueck'); const rest = await punkte(tablet);
  await abgleich(tablet); await abgleich(pc);
  ok(await zahl(pc) === 12 && rest.filter((p) => /^(7|8|9)\d{3},/.test(p)).length === 4, 'Rückgängig trifft den eigenen Strich und gilt überall');

  // 6) Strich mitten im Abgleich geht nicht verloren
  await tablet.page.evaluate(() => { window.__kt.sicher.NOTIZ_KONTO.geholt = 0; window.__lauf = window.__kt.sicher.notizAbgleich(); }); await stift(tablet, [[200, 500], [260, 520]]); await stift(tablet, [[200, 540], [260, 560]]);
  await tablet.page.evaluate(() => window.__lauf); await abgleich(tablet); await abgleich(pc);
  ok(await zahl(tablet) === 14 && await zahl(pc) === 14, 'Schreiben während des Abgleichs');

  // 7) Handy: Zusammenfassung vom breiten Bildschirm erst ausgeblendet, dann wie geschrieben
  await oeffnen(handy); await blatt(handy); await handy.page.waitForTimeout(300);
  ok(await zahl(handy) === 14 && !(await gemalt(handy)), 'Handy: Notizen sind da, liegen aber nicht über dem anders umbrochenen Text');
  await klick(handy, 'notiz-zeigen'); await handy.page.waitForTimeout(400);
  const hoehe = (g) => g.page.evaluate(() => document.querySelector('.recap-text').offsetHeight), [hh, ht] = [await hoehe(handy), await hoehe(tablet)];
  ok(await gemalt(handy) > 100 && Math.abs(hh / ht - 1) < 0.005 && await handy.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Handy: eingeblendet wie auf dem Tablet umbrochen (Höhe ' + hh + ' / ' + ht + '), nichts ragt über');
  if (OUT) await handy.page.screenshot({ path: OUT + '/notiz-handy.png' });

  // 8) Viel Handschrift: 1.500 lange Striche auf einer Folie, mehrere Teile im Konto
  const viel = 'kt-notiz|fw1-spr|2|sviel-1';
  await tablet.page.evaluate((k) => { const l = []; for (let n = 0; n < 1500; n++) { const p = [Math.random() * 9000 | 0, Math.random() * 7000 | 0]; for (let i = 0; i < 200; i++) p.push(p[p.length - 2] + (Math.random() * 80 - 40 | 0), p[p.length - 2] + (Math.random() * 80 - 40 | 0)); l.push({ i: '0viel' + n, f: 0, b: 32, p }); } window.__kt.sicher.notizSichern(k, l); }, viel);
  await abgleich(tablet); await abgleich(pc);
  ok(await zahl(pc, viel) === 1500 && JSON.stringify(await punkte(pc, viel)) === JSON.stringify(await punkte(tablet, viel)), 'Viel Handschrift: 1.500 Striche mit 300.000 Punkten kommen vollständig an');
  await pc.page.evaluate((k) => { const l = window.__kt.sicher.notizStriche(k); window.__kt.sicher.notizSichern(k, l.slice(0, 10), l.slice(10).map((s) => s.i)); }, viel); await abgleich(pc); await abgleich(tablet);
  ok(await zahl(tablet, viel) === 10, 'Aus allen Teilen gelöscht');

  // 9) „Löschen“ gilt überall, auch wenn das andere Gerät inzwischen etwas dazugeschrieben hat (nur das Neue bleibt)
  await netz(pc, false); await blatt(pc); if (!(await pc.page.$('[data-k="notiz-stift"]'))) await klick(pc, 'notiz-an'); await stift(pc, [[100, 700], [160, 720]]);
  await klick(tablet, 'notiz-loeschen'); await klick(tablet, 'notiz-loeschen'); await abgleich(tablet); await netz(pc, true); await abgleich(pc); await abgleich(tablet);
  ok(await zahl(pc) === 1 && await zahl(tablet) === 1, 'Alles gelöscht: überall weg, nur ein inzwischen neuer Strich bleibt');

  // 10) Anderes Konto auf demselben Gerät sieht nichts und bekommt nichts
  const wer = (g, uid) => g.page.evaluate((u) => localStorage.setItem('__wer', u), uid);
  await stift(tablet, [[100, 800], [160, 820]]); await wer(tablet, 'testkontoB'); await oeffnen(tablet);
  ok(await zahl(tablet) === 0 && await zahl(tablet, F) === 0, 'Anderes Konto auf demselben Gerät: Notizen nicht zu sehen');
  await wer(handy, 'testkontoB'); await oeffnen(handy); ok(await zahl(handy) === 0, 'Anderes Konto bekommt keine fremden Notizen');
  if (EMU) ok(await handy.page.evaluate(async () => { const F = window.__F; try { await F.getDocsFromServer(F.collection(window.__db, 'nutzer', 'testkontoA', 'daten')); return false; } catch (e) { return e.code === 'permission-denied'; } }), 'Echte Regeln: fremde Notizen lesen ist gesperrt');
  await wer(tablet, 'testkontoA'); await oeffnen(tablet); await abgleich(tablet); await abgleich(pc);
  ok(await zahl(tablet) === 2 && await zahl(pc) === 2 && await zahl(tablet, F) === 2, 'Zurück im eigenen Konto: alles wieder da, auch das noch nicht Hochgeladene');

  // 11) Browserdaten gelöscht: alles kommt zurück
  await pc.page.evaluate(() => { localStorage.clear(); localStorage.setItem('__da', '1'); localStorage.setItem('kt-fb', 'true'); indexedDB.deleteDatabase('kt-ueberlauf'); }); await oeffnen(pc);
  ok(await zahl(pc) === 2 && await zahl(pc, F) === 2 && await zahl(pc, viel) === 10, 'Browserdaten gelöscht: Notizen kommen aus dem Konto zurück');

  // 12) Viele Seiten auf einmal, mit gleicher Zeit
  await pc.page.evaluate(() => { for (let n = 0; n < 95; n++) window.__kt.sicher.notizSichern('kt-notiz|fw1-spr|3|sx' + n + '-1', [{ i: '0m' + n, f: 0, b: 32, p: [1, 2, 3, 4] }]); }); await abgleich(pc); await abgleich(tablet);
  ok(await tablet.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kt-notiz|fw1-spr|3|')).length) === 95, '95 beschriebene Seiten kommen in mehreren Portionen an');
  if (!EMU) ok(listen.filter((q) => q.some((x) => x.f === '__id')).length > 3 && !listen.some((q) => !q.length), 'Der Abgleich des Lernstands lädt die Notizen nicht jedes Mal mit');

  await browser.close();
  console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'Notizen im Konto: alles in Ordnung.');
  process.exit(fehler.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
