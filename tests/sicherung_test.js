// Lernstand sichern (ab 7.34): ohne Netz lernen, zwei Geräte, voller und geleerter Browserspeicher. Nur Testdaten.
// Aufruf: node tests/sicherung_test.js (nach bash tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium'];
const MIT = 'http://localhost:8771/', UID = 'g1testkonto00001', fehler = [];
const ok = (bed, txt) => { console.log((bed ? 'OK   ' : 'FEHLER ') + txt); if (!bed) fehler.push(txt); };
const cloud = {};
const karte = (x) => x && typeof x === 'object' && !Array.isArray(x);
// wie Firestore setDoc(…, { merge: true }): verschachtelt zusammenführen, Listen und leere Objekte ersetzen
function mische(alt, neu) {
  const out = { ...(karte(alt) ? alt : {}) };
  for (const [k, v] of Object.entries(neu)) out[k] = karte(v) && Object.keys(v).length ? mische(out[k], v) : v;
  return out;
}
// wie das echte SDK: ohne Netz liefert getDocs leer aus dem Zwischenspeicher, getDocsFromServer scheitert, setDoc wartet auf das Netz
const FAKE = {
  'firebase-app.js': `export function initializeApp() { return {}; }`,
  'firebase-auth.js': `export function getAuth() { return {}; } export class GoogleAuthProvider {}
    export function onAuthStateChanged(a, cb) { const t = setTimeout(() => cb({ uid: "${UID}", displayName: "Test" }), 5); return () => clearTimeout(t); }
    export async function signInWithPopup() {} export async function signOut() {}`,
  'firebase-firestore.js': `export function getFirestore() { return {}; }
    export function collection(db, ...s) { return { path: s.join("/") }; } export function doc(db, ...s) { return { path: s.join("/") }; }
    export function where() {} export function documentId() {} export class Timestamp {} export function serverTimestamp() {} export async function runTransaction() { throw { code: 'unavailable' }; } export function orderBy() {} export function limit() {} export function query(c) { return c; }
    const docs = (r) => ({ docs: r.map(([id, d]) => ({ id, data: () => d })) });
    export async function getDocs(c) { if (!c.path.startsWith("nutzer")) return docs([]); return docs(await window.__netz() ? await window.__liste(c.path) : []); }
    export async function getDocsFromServer(c) { if (!await window.__netz()) { const e = new Error("offline"); e.code = "unavailable"; throw e; } return docs(await window.__liste(c.path)); }
    export async function getDoc() { return { exists: () => false }; }
    export async function setDoc(r, d, o) { while (!await window.__netz()) await new Promise((ok) => setTimeout(ok, 100)); await window.__setze(r.path, JSON.stringify(d), !!(o && o.merge)); }
    export async function deleteDoc() {}`,
};
async function geraet(browser, speicher) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const g = { ctx, netz: true };
  await ctx.addInitScript((s) => { window.__kt_test = true; if (!localStorage.getItem('kt-fb')) { localStorage.setItem('kt-fb', 'true'); localStorage.setItem('kt-uid', JSON.stringify(s.uid)); } }, { uid: UID });
  await ctx.exposeFunction('__netz', () => g.netz);
  await ctx.exposeFunction('__liste', (p) => Object.entries(cloud).filter(([x]) => x.startsWith(p + '/')).map(([x, d]) => [x.split('/').pop(), d]));
  await ctx.exposeFunction('__setze', (p, json, merge) => { if (p.startsWith('nutzer/')) cloud[p] = merge ? mische(cloud[p], JSON.parse(json)) : JSON.parse(json); });
  await ctx.route('**/firebase/12.19.0/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE[r.request().url().split('/').pop()] || '' }));
  g.page = await ctx.newPage();
  g.page.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  return g;
}
const oeffnen = async (g) => { await g.page.goto(MIT); await g.page.waitForFunction(() => window.__kt && window.__kt.S.nutzer && !window.__kt.S.anmeldung, null, { timeout: 20000 }); await g.page.waitForTimeout(400); };
// eine Antwort buchen wie die App: Eintrag setzen und speichern
const antworte = (g, i) => g.page.evaluate((i) => { const S = window.__kt.S, { speichern, jetzt } = window.__kt.sicher; const id = S.module['fw1-spr'].fragen[i].id; S.prog.fragen[id] = { n: 1, r: 1, l: 1, t: jetzt(), s: 1 }; speichern(['fw1-spr'], false, false); return id; }, i);
const online = () => Object.keys((cloud['nutzer/' + UID + '/daten/fortschritt-fw1-spr'] || {}).fragen || {});
const netz = async (g, an) => { g.netz = an; if (an) await g.page.evaluate(() => dispatchEvent(new Event('online'))); await g.page.waitForTimeout(1200); };

(async () => {
  const browser = await chromium.launch();
  const pc = await geraet(browser), handy = await geraet(browser);
  await oeffnen(pc); await oeffnen(handy);

  // 1) Handy startet ohne Netz, der PC hat inzwischen gelernt
  const a = await antworte(pc, 0); await pc.page.waitForTimeout(500);
  handy.netz = false; await oeffnen(handy);
  const b = await antworte(handy, 1); await handy.page.waitForTimeout(500);
  await netz(handy, true);
  ok(online().includes(a), 'Start ohne Netz: Stand des PCs bleibt online erhalten');
  ok(online().includes(b), 'Start ohne Netz: ohne Netz Gelerntes wird nachgeladen');
  ok(await handy.page.evaluate((id) => !!window.__kt.S.prog.fragen[id], a), 'Start ohne Netz: Handy bekommt danach den Stand des PCs');
  ok(await handy.page.evaluate(() => !window.__kt.S.anmeldeFehler), 'Start ohne Netz: keine Fehlermeldung bei der Anmeldung');

  // 2) Netz fällt während der Nutzung weg, kurz nach dem letzten Abgleich
  handy.netz = false;
  const c = await antworte(handy, 2); await handy.page.waitForTimeout(300);
  const d = await antworte(pc, 3); await pc.page.waitForTimeout(500);
  await netz(handy, true);
  ok(online().includes(c) && online().includes(d), 'Netz kurz weg: beide Antworten online');

  // 3) Zurücksetzen bleibt zurückgesetzt, auch wenn online noch alte Einträge liegen
  await pc.page.evaluate(() => window.__kt.sicher.zuruecksetzen(window.__kt.pruefung('fw1'))); await pc.page.waitForTimeout(800);
  await handy.page.evaluate(() => window.__kt.veraltet()); await oeffnen(handy);
  ok(await handy.page.evaluate(() => Object.keys(window.__kt.S.prog.fragen).length === 0), 'Zurücksetzen gilt auch auf dem zweiten Gerät');

  // 4) Browserspeicher voll: Notizen und Lernstand bleiben nach dem Neustart
  handy.netz = false; await oeffnen(handy);
  await handy.page.evaluate(() => { let n = 0; for (const gr of [500000, 50000, 5000, 500, 50, 1]) { try { for (;;) localStorage.setItem('voll' + n++, 'x'.repeat(gr)); } catch (e) {} } });
  const e = await antworte(handy, 4);
  await handy.page.evaluate(() => { window.__kt.sicher.ls.set('kt-notiz|fw1-spr|1', [{ p: Array(4000).fill(1234), f: 0, b: 32 }]); });
  await handy.page.waitForTimeout(600); await oeffnen(handy);
  ok(await handy.page.evaluate(() => (window.__kt.sicher.notizStriche('kt-notiz|fw1-spr|1')[0] || { p: [] }).p.length === 4000), 'Speicher voll: Notiz ist nach dem Neustart noch da');
  ok(await handy.page.evaluate((id) => !!window.__kt.S.prog.fragen[id], e), 'Speicher voll: Antwort ist nach dem Neustart noch da');
  // gelöscht bleibt gelöscht
  await handy.page.evaluate(() => window.__kt.sicher.ls.del('kt-notiz|fw1-spr|1')); await handy.page.waitForTimeout(300); await oeffnen(handy);
  ok(await handy.page.evaluate(() => window.__kt.sicher.notizStriche('kt-notiz|fw1-spr|1').length === 0), 'Speicher voll: gelöschte Notiz bleibt gelöscht');

  // 5) Browserspeicher geleert: Lernstand kommt aus dem Konto zurück
  await netz(handy, true);
  await handy.page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('kt-ueberlauf'); }); await oeffnen(handy);
  ok(await handy.page.evaluate((id) => !!window.__kt.S.prog.fragen[id], e), 'Speicher geleert: Lernstand kommt aus dem Konto zurück');

  await browser.close();
  console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'Alles gesichert.');
  process.exit(fehler.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
