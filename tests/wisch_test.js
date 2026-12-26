// Zurückwischen in der iPhone-App vom Home-Bildschirm (ab 7.56): Die Seite folgt dem Finger, die vorige kommt darunter hervor.
// Aufruf: node tests/wisch_test.js [bilderordner]   (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium'];
const URL = process.env.KT_URL || 'http://localhost:8770/';
const BILDER = process.argv[2];
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_vt = true; Object.defineProperty(navigator, 'standalone', { get: () => true }); });
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  const ruhe = () => p.waitForTimeout(550);
  const name = () => p.evaluate(() => window.__kt.S.ansicht.name), y = () => p.evaluate(() => Math.round(scrollY));
  const tippe = async (sel) => { await p.waitForSelector(sel); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(60); const s = await y(); await p.tap(sel); await ruhe(); return s; };
  // Ein Finger: Ereignisse nachgebaut (auch für WebKit)
  const finger = (typ, x, yy = 300) => p.evaluate(([typ, x, yy]) => {
    const e = new Event(typ, { bubbles: true, cancelable: true }), t = [{ clientX: x, clientY: yy }];
    Object.defineProperty(e, 'touches', { value: typ === 'touchend' ? [] : t }); Object.defineProperty(e, 'changedTouches', { value: t });
    (document.elementFromPoint(Math.min(x, 389), yy) || document.body).dispatchEvent(e); return e.defaultPrevented; }, [typ, x, yy]);
  const wisch = async (bis, { halt, langsam } = {}) => {
    await finger('touchstart', 8); let gehalten = false;
    for (let x = 30; x <= bis; x += 30) { gehalten = await finger('touchmove', x) || gehalten; await p.waitForTimeout(langsam ? 90 : 16); }
    const mitte = await p.evaluate(() => { const v = document.querySelector('.wisch-seite.vorne'), h = document.querySelector('.wisch-seite.hinten'); return v && { v: new DOMMatrix(getComputedStyle(v).transform).m41, h: new DOMMatrix(getComputedStyle(h).transform).m41, text: h.textContent.length }; });
    if (halt) await halt();
    if (langsam) { await p.waitForTimeout(150); await finger('touchmove', bis); await finger('touchmove', bis); }
    await finger('touchend', bis); await ruhe();
    return { mitte, gehalten, rest: await p.evaluate(() => document.querySelectorAll('.wisch-seite').length) };
  };
  await p.goto(URL); await p.waitForSelector(k('weiter')); await ruhe();
  const laenge0 = await p.evaluate(() => history.length);
  const y1 = await tippe(k('p-fw1')); const y2 = await tippe(k('vl-fw1-spr-4')); await p.waitForSelector('.vkopf');
  ok(await p.evaluate(() => history.length) === laenge0, 'Kein Eintrag im Browser-Verlauf: Das System wischt nicht zusätzlich');
  let w = await wisch(120, { langsam: true });
  ok(await name() === 'vorlesung' && !w.rest && w.mitte.v > 60, 'Kurz gezogen und losgelassen: Seite gleitet zurück, nichts ändert sich');
  w = await wisch(240, { halt: BILDER && (() => p.screenshot({ path: BILDER + '/wischen.png' })) });
  ok(w.gehalten && w.mitte.v > 180 && w.mitte.h < 0 && w.mitte.h > -110 && w.mitte.text > 100, 'Die Seite folgt dem Finger, die vorige liegt darunter ' + JSON.stringify(w.mitte));
  ok(await name() === 'pruefung' && await y() === y2 && !w.rest, 'Losgelassen: Fach an derselben Stelle, keine Kopie bleibt');
  w = await wisch(300);
  ok(await name() === 'start' && await y() === y1 && !w.rest && w.mitte.text > 100, 'Zweites Wischen: Lernen an derselben Stelle');
  w = await wisch(300); ok(!w.mitte && await name() === 'start', 'Auf der Startseite passiert nichts');
  // Lektion: hinauswischen pausiert, fortsetzen geht
  await tippe(k('p-fw1')); await tippe(k('vl-fw1-spr-1')); const y4 = await tippe(k('st-fw1-spr-1-f1')); await p.waitForSelector('.spiel.lektion');
  await wisch(300); ok(await name() === 'vorlesung' && !(await p.$('.spiel.lektion')) && await y() === y4, 'Aus der Lektion wischen: Vorlesung an derselben Stelle');
  await p.tap(k('toast-los')); await p.waitForSelector('.spiel.lektion'); await ruhe(); ok(true, '„Weitermachen“ holt die Lektion zurück');
  await p.tap(k('l-zu')); await p.tap(k('l-zu-ja')); await p.waitForSelector('.vkopf'); await ruhe();
  await wisch(300); ok(await name() === 'pruefung', 'danach führt Wischen zum Fach');
  // Blatt: Wischen schließt nur das Blatt
  await p.tap(k('fach-mehr')); await p.tap(k('infos')); await p.waitForSelector('.unten'); await ruhe();
  await wisch(200); ok(!(await p.$('.unten')) && await name() === 'pruefung', 'Wischen schließt nur das Blatt');
  await p.tap('#kopf .zurueck'); await ruhe(); ok(await name() === 'start', 'Zurück-Knopf geht weiter');
  ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Wischen: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
