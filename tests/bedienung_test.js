// Bedienung wie in einer App (ab 7.0): Drei-Punkte-Menü, langes Drücken, Blatt von unten, Karte wischen, Zurück-Geste.
// Aufruf: node tests/bedienung_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const imBild = (p, sel) => p.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }, sel);
const weg = (p, sel) => p.waitForFunction((sel) => !document.querySelector(sel), sel);
// Echter Finger über das Chrome-Protokoll: Punkte nacheinander, dazwischen halten
async function finger(ctx, p, punkte, halten) {
  const c = await ctx.newCDPSession(p), t = (type, q) => c.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
  await t('touchStart', punkte[0]); if (halten) await p.waitForTimeout(halten);
  for (const q of punkte.slice(1)) { await t('touchMove', q); await p.waitForTimeout(16); }
  await t('touchEnd'); await c.detach();
}
const mitte = (p, sel) => p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 3, r.top + r.height / 2]; });
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema] of [[360, 'light'], [390, 'dark'], [820, 'light']]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 800 }, deviceScaleFactor: 1, colorScheme: schema, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    // Drei-Punkte-Menü
    await p.tap(k('nav-start')); await p.waitForSelector(k('p-bwa'));
    await p.tap(k('fach-mehr-bwa')); await p.waitForSelector('.menue');
    ok(await imBild(p, '.menue'), w + ': Menü liegt ganz im Bild');
    const r = await p.evaluate(ueberlauf, '.menue'); ok(!r.length, w + ': Menü ohne Überlauf' + (r.length ? ': ' + r.slice(0, 2).join(' | ') : ''));
    await p.touchscreen.tap(5, 5); await weg(p, '.menue-grund');
    ok(await p.evaluate(() => window.__kt.S.ansicht.name === 'start' && !document.getElementById('app').inert), w + ': Tippen daneben schließt das Menü und löst sonst nichts aus');
    // langes Drücken: dasselbe Menü, der Klick darunter wird geschluckt
    const m = await mitte(p, k('p-bwa'));
    await finger(ctx, p, [m], 600); await p.waitForSelector('.menue'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => window.__kt.S.ansicht.name === 'start'), w + ': langes Drücken öffnet das Menü statt des Fachs');
    await p.tap(k('fm-ueben')); await p.waitForSelector('[data-k="fr-ueben"][aria-selected="true"]');
    ok(!(await p.$('.menue')), w + ': Menüpunkt führt zu „Üben“ und schließt das Menü');
    // kurzes Tippen und Scrollen öffnen kein Menü
    await p.tap(k('nav-start')); await p.waitForSelector(k('p-bwa'));
    await finger(ctx, p, [m, [m[0], m[1] - 40], [m[0], m[1] - 80]], 60); await p.waitForTimeout(550);
    ok(!(await p.$('.menue')), w + ': Scrollen öffnet kein Menü');
    // Herunterziehen zeigt die Anzeige im Design der App (ab 7.1); losgelassen wird vor der Schwelle
    await p.tap(k('nav-erfolge')); await p.evaluate(() => scrollTo(0, 0));
    const z = await p.evaluate(() => { const t = (y) => new Touch({ identifier: 1, target: document.body, clientX: 100, clientY: y }), ev = (n, y) => dispatchEvent(new TouchEvent(n, { touches: n === 'touchend' ? [] : [t(y)] }));
      ev('touchstart', 100); ev('touchmove', 160); const el = document.querySelector('.zieh'), r = { da: !!el && !el.classList.contains('bereit') && !!el.querySelector('.ic') }; ev('touchmove', 220); r.bereit = el.classList.contains('bereit'); ev('touchmove', 110); ev('touchend', 110); r.weg = !document.querySelector('.zieh'); return r; });
    ok(z.da && z.bereit && z.weg, w + ': Ziehen zum Aktualisieren ' + JSON.stringify(z));
    // Blatt von unten: öffnen, Griff nach unten ziehen, Zurück-Geste
    await p.tap(k('nav-erfolge')); await p.tap(k('stempel-alle')); await p.waitForSelector('.unten'); await p.waitForTimeout(450);
    ok(await imBild(p, '.unten'), w + ': Blatt liegt ganz im Bild');
    const g = await p.$eval('.unten-kopf h2', (e) => { const q = e.getBoundingClientRect(); return [q.left + 10, q.top + 8]; });
    await finger(ctx, p, [g, [g[0], g[1] + 60], [g[0], g[1] + 140]]); await weg(p, '.unten-grund');
    ok(true, w + ': Blatt nach unten ziehen schließt es');
    // Unter dem offenen Blatt bleibt die Seite stehen, auch wenn man am Kopf des Blatts nach oben zieht
    await p.evaluate(() => scrollTo(0, 0)); await p.tap(k('stempel-alle')); await p.waitForSelector('.unten'); await p.waitForTimeout(450); const vorY = await p.evaluate(() => scrollY);
    await finger(ctx, p, [[g[0], g[1]], [g[0], g[1] - 60], [g[0], g[1] - 120]]); await p.waitForTimeout(150);
    ok(await p.evaluate((y) => scrollY === y, vorY) && !!(await p.$('.unten')), w + ': Seite scrollt nicht unter dem Blatt'); await p.tap(k('blatt-zu')); await weg(p, '.unten-grund');
    await p.tap(k('stempel-alle')); await p.waitForSelector('.unten'); await p.evaluate(() => history.back()); await weg(p, '.unten-grund');
    ok(await p.evaluate(() => window.__kt.S.ansicht.name === 'erfolge'), w + ': Zurück-Geste schließt nur das Blatt');
    // Karte wischen: rechts gewusst, links nicht gewusst
    const id = await p.evaluate(() => Object.entries(window.__kt.S.items).find(([, x]) => x.typ === 'k')[0]);
    for (const [ziel, dx, soll] of [['rechts', 130, true], ['links', -130, false]]) {
      await p.evaluate((id) => { delete window.__kt.S.prog.karten[id]; window.__kt.zeigeAufgabe(id); }, id); await p.tap(k('aufdecken')); await p.waitForSelector('.kkarte .hinten');
      const q = await p.$eval('.kkarte', (e) => { const r2 = e.getBoundingClientRect(); return [r2.left + r2.width / 2, r2.top + Math.min(r2.height / 2, 200)]; });
      await finger(ctx, p, [q, [q[0] + dx / 2, q[1]], [q[0] + dx, q[1]]]); await p.waitForTimeout(300);
      const nach = await p.evaluate(() => { const c = window.__kt.S.lektion.queue[0]; return { n: c.n, ok: c.ok, hinten: !!document.querySelector('.kkarte .hinten') }; });
      ok(nach.n === 1 && nach.ok === (soll ? 1 : 0) && !nach.hinten, w + ': Wischen nach ' + ziel + ' bewertet die Karte (' + (soll ? 'gewusst' : 'nicht gewusst') + ')');
    }
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Bedienung: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
