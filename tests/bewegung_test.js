// Bewegung (ab 5.33): Bildschirmwechsel mit View Transitions, Himmel, Auftritt, KI-Leuchtrand.
// Die anderen Tests messen ohne Bewegung (BEWEGT in 10-kern.js); dieser schaltet sie mit window.__kt_vt ein.
// Aufruf: node tests/bewegung_test.js <bilderordner>   (Testseite auf Port 8770, siehe tests/start.sh)
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
async function seite(b, mehr) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'dark', ...(mehr || {}) });
  await ctx.addInitScript(() => {
    window.__kt_test = true; window.__kt_vt = true; window.__vt = [];
    const orig = Document.prototype.startViewTransition;
    if (orig) Document.prototype.startViewTransition = function (cb) {
      const e = { held: document.querySelectorAll('[style*="view-transition-name"]').length, ok: null };
      window.__vt.push(e);
      const t = orig.call(this, cb);
      t.ready.then(() => { e.ok = true; }, (err) => { e.ok = String(err); });
      t.finished.then(() => { e.fertig = true; }, () => { e.fertig = true; });
      return t;
    };
  });
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /view-transition|duplicate/i.test(m.text())) fehler.push('console: ' + m.text()); });
  return { ctx, p, fehler };
}
const fertig = (p) => p.waitForFunction(() => window.__vt.length && window.__vt.every((e) => e.fertig), null, { timeout: 5000 });
(async () => {
  const b = await chromium.launch();
  const { ctx, p, fehler } = await seite(b);
  await p.goto(URL); await p.waitForSelector(k('weiter'));
  const start = await p.evaluate(() => ({
    bewegt: document.documentElement.classList.contains('bewegt'),
    auftritt: document.getElementById('app').classList.contains('auftritt'),
    himmel: document.querySelectorAll('#himmel i').length,
    laeuft: [...document.querySelectorAll('#himmel i')].every((i) => i.getAnimations().length > 0),
    grund: getComputedStyle(document.getElementById('himmel')).backgroundImage,
    vt: typeof document.startViewTransition,
  }));
  ok(start.bewegt && start.himmel === 3 && start.laeuft, 'Himmel mit drei wandernden Lichtern');
  ok(/gradient/.test(start.grund), 'Himmel hat einen Farbverlauf statt reinem Schwarz');
  ok(start.auftritt, 'Startbildschirm tritt nacheinander auf');
  ok(start.vt === 'function', 'Browser kann View Transitions');
  await p.waitForTimeout(1300);
  ok(!(await p.evaluate(() => document.getElementById('app').classList.contains('auftritt'))), 'Auftritt endet nach gut einer Sekunde');
  // Kachel wird zur Kopfkarte der Prüfung
  await p.locator(k('p-bwa')).scrollIntoViewIfNeeded();
  await p.click(k('p-bwa'));
  await p.waitForTimeout(120); await p.screenshot({ path: `${OUT}/bewegung-1-mitten.png` });
  await p.waitForSelector('.pkopf'); await fertig(p);
  let vt = await p.evaluate(() => window.__vt.slice());
  ok(vt.length === 1 && vt[0].ok === true && vt[0].held === 1, 'Prüfungskachel verwandelt sich in die Kopfkarte (' + JSON.stringify(vt) + ')');
  const himmel = await p.evaluate(() => document.getElementById('himmel').className);
  ok(himmel === 'fach-bwa', 'Himmel nimmt die Farbe der Prüfung an (' + himmel + ')');
  ok(await p.evaluate(() => !document.querySelector('[style*="view-transition-name"]')), 'Nach dem Wechsel trägt kein Element mehr einen Übergangsnamen');
  // zurück zum Start, Reiter wechseln
  await p.click(k('zurueck')); await p.waitForSelector(k('p-bwa')); await fertig(p);
  await p.click(k('nav-erfolge')); await p.waitForSelector('[data-k="nav-erfolge"][aria-current="page"]'); await fertig(p);
  await p.click(k('nav-profil')); await p.waitForSelector('[data-k="nav-profil"][aria-current="page"]'); await fertig(p);
  await p.click(k('nav-start')); await p.waitForSelector(k('weiter')); await fertig(p);
  vt = await p.evaluate(() => window.__vt.slice());
  ok(vt.length === 5 && vt.every((e) => e.ok === true), 'Alle Bildschirmwechsel laufen als Übergang (' + vt.map((e) => e.ok).join(', ') + ')');
  ok(await p.evaluate(() => document.querySelectorAll('.tab-pille').length === 1 && !!document.querySelector('[data-k="nav-start"] .tab-pille')), 'Genau eine Reitermarkierung, beim aktiven Reiter');
  // Lektion starten und zurück
  await p.click(k('p-bwa')); await p.waitForSelector('.pkopf'); await fertig(p);
  await p.click(k('st-bwa-sb1-2-f1')); await p.click(k('los')); await p.waitForSelector('.spiel.lektion'); await fertig(p);
  ok(await p.evaluate(() => document.body.classList.contains('im-spiel') && window.__vt.length === 7 && window.__vt[6].ok === true), 'Lektion gleitet herein');
  await p.click(k('l-zu')); await p.click(k('l-zu-ja')); await p.waitForSelector('.pkopf'); await fertig(p);
  ok(await p.evaluate(() => window.__vt.every((e) => e.ok === true)), 'Beenden der Lektion als Übergang');
  // KI-Leuchtrand (ohne Anmeldung gibt es keine KI: nur die Regel prüfen)
  const glut = await p.evaluate(() => { const f = document.createElement('form'); f.className = 'ki-eingabe denkt'; document.getElementById('app').append(f); const s = getComputedStyle(f); const r = { bild: s.backgroundImage, anim: s.animationName }; f.remove(); return r; });
  ok(/conic-gradient/.test(glut.bild) && /ki-kreis/.test(glut.anim), 'KI leuchtet im Farbkreis, solange sie denkt');
  ok(!fehler.length, 'keine Fehler in der Konsole' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await ctx.close();
  // Bewegung reduzieren: keine Übergänge, kein Auftritt, Himmel steht
  const r = await seite(b, { reducedMotion: 'reduce' });
  await r.p.goto(URL); await r.p.waitForSelector(k('weiter'));
  await r.p.click(k('nav-erfolge')); await r.p.waitForSelector('[data-k="nav-erfolge"][aria-current="page"]');
  const still = await r.p.evaluate(() => ({ vt: window.__vt.length, auftritt: document.getElementById('app').classList.contains('auftritt'), himmel: [...document.querySelectorAll('#himmel i')].every((i) => !i.getAnimations().length) }));
  ok(still.vt === 0 && !still.auftritt && still.himmel, 'Bei „Bewegung reduzieren“ steht alles still (' + JSON.stringify(still) + ')');
  ok(!r.fehler.length, 'keine Fehler bei reduzierter Bewegung' + (r.fehler.length ? ': ' + r.fehler.join(' | ') : ''));
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Bewegung: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
