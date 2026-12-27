// Abmelden mit ungesichertem Stand (ab 7.58): Ohne Netz fragt die App, statt den Lernstand zu löschen. Nur Testdaten.
// Aufruf: node tests/abmelden_test.js [bilderordner] (nach bash tests/start.sh), mit nachgebautem Firestore.
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium'];
const MIT = 'http://localhost:8771/', OUT = process.argv[2], fehler = [];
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

(async () => {
  const browser = await chromium.launch(), g = { netz: true };
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(() => { window.__kt_test = true; if (!localStorage.getItem('__da')) { localStorage.setItem('__da', '1'); localStorage.setItem('kt-fb', 'true'); localStorage.setItem('kt-uid', '"testkontoA"'); } });
  await ctx.exposeFunction('__netz', () => g.netz);
  await ctx.exposeFunction('__fs', async (op, a) => JSON.stringify(rufe(op, JSON.parse(a))) || 'null');
  await ctx.route('**/firebase/12.19.0/**', (r) => { const n = r.request().url().split('/').pop(); r.fulfill({ status: 200, contentType: 'text/javascript', body: n === 'firebase-auth.js' ? AUTH : n === 'firebase-app.js' ? APP : NACHBAU }); });
  const page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  const netz = async (an) => { g.netz = an; await ctx.setOffline(!an); };
  const angemeldet = () => page.evaluate(() => !!window.__kt.S.nutzer);
  const oeffnen = async () => { await page.goto(MIT); await page.waitForFunction(() => window.__kt && window.__kt.S.nutzer && !window.__kt.S.anmeldung, null, { timeout: 20000 });
    await page.evaluate(() => { window.__kt.S.ansicht = { name: 'profil' }; window.__kt.render(); }); };
  const zurKonto = async () => { await page.waitForSelector('[data-k="abmelden"]'); };
  const marke = () => page.evaluate(() => { const S = window.__kt.S; S.profil.name = 'ungesichert'; localStorage.setItem('kt-profil', JSON.stringify(S.profil)); });

  await oeffnen(); await zurKonto(); await netz(false); await marke();
  await page.click('[data-k="abmelden"]');
  await page.waitForSelector('[data-k="abmelden-ja"]', { timeout: 15000 });
  ok(await angemeldet() && !!await page.evaluate(() => localStorage.getItem('kt-profil')), 'ohne Netz: fragt nach, Stand bleibt');
  if (OUT) await page.screenshot({ path: OUT + '/abmelden.png' });
  await page.click('[data-k="abmelden-nein"]');
  ok(await angemeldet() && !!await page.$('[data-k="abmelden"]'), 'Angemeldet bleiben');
  await page.click('[data-k="abmelden"]'); await page.click('[data-k="abmelden-ja"]');
  await page.waitForFunction(() => !window.__kt.S.nutzer);
  ok(!await page.evaluate(() => localStorage.getItem('kt-profil')), 'Trotzdem abmelden räumt auf');

  await netz(true); await page.evaluate(() => localStorage.setItem('kt-fb', 'true')); await oeffnen(); await zurKonto();
  await page.click('[data-k="abmelden"]');
  await page.waitForFunction(() => !window.__kt.S.nutzer, null, { timeout: 15000 });
  ok(!await page.$('[data-k="abmelden-ja"]'), 'mit Netz: meldet ohne Rückfrage ab');
  await browser.close();
  console.log(fehler.length ? fehler.join('\n') : 'alles gut'); process.exit(fehler.length ? 1 : 0);
})();
