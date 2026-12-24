// Merken (ab 6.12): Stern in der Rückmeldung setzt die Aufgabe auf die Merkliste, die Prüfungsseite übt sie.
// Aufruf: node tests/merken_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema] of [[360, 'light'], [1280, 'dark']]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 860 }, deviceScaleFactor: 1, colorScheme: schema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const z = await p.evaluate(() => { const S = window.__kt.S, pr = S.index.pruefungen.find((x) => !x.ohneKlausur && x.module.length === 1), es = S.einheiten[pr.module[0]];
      const E = es.find((e) => e.lektionen.filter((l) => l.typ !== 'recap').length >= 2 && [...e.fragen, ...e.aussagen].length >= 6);
      window.__kt.geh('pruefung', { pid: pr.id, reiter: 'ueben' }); return { pid: pr.id, mid: E.mid, nr: E.nr }; });
    ok(!(await p.$(k('merkliste'))), w + ': ohne Stern keine Merkliste');
    await p.evaluate((z) => window.__kt.geh('vorlesung', z), z); await p.click(k('vl-mehr')); await p.click(k('einstufen-' + z.mid + '-' + z.nr)); await p.waitForSelector('.spiel.lektion');
    if (await p.locator(k('zeigen')).count()) await p.click(k('zeigen'));
    if (await p.locator('.opts .opt').count()) { await p.locator('.opt:not([data-r="1"])').first().click(); await p.click(k('pruefen')); }
    else await p.click('.wf-knoepfe .knopf:not([data-r="1"])');
    await p.waitForSelector(k('fb'));
    const id = await p.evaluate(() => window.__kt.S.lektion.queue[0].id), drin = () => p.evaluate((id) => JSON.parse(localStorage.getItem('kt-merk') || '[]').includes(id), id);
    await p.click(k('l-mehr')); await p.waitForSelector(k('merken'));
    ok(/^Merken/.test(await p.textContent(k('merken'))), w + ': „Merken“ im Menü der Aufgabe');
    await layout(p, w + ': Aufgabe mit Menü');
    await p.click(k('merken')); ok(await drin(), w + ': nach dem Tippen gemerkt');
    await p.click(k('l-mehr')); ok(/Nicht mehr merken/.test(await p.textContent(k('merken'))), w + ': das Menü zeigt „Nicht mehr merken“'); await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('.menue-grund'));
    await p.keyboard.press('m'); ok(!(await drin()), w + ': Taste M nimmt den Stern wieder weg');
    await p.keyboard.press('m'); ok(await drin(), w + ': Taste M merkt wieder');
    await p.evaluate((pid) => { const S = window.__kt.S; S.lektion = null; S.ergebnis = null; window.__kt.geh('pruefung', { pid, reiter: 'ueben' }); }, z.pid);
    await p.waitForSelector(k('merkliste'));
    ok(/Gemerkt\s*1/.test(await p.textContent(k('merkliste'))), w + ': Fachseite zeigt „Gemerkt 1“');
    await layout(p, w + ': Prüfungsseite mit Merkliste');
    await p.click(k('merkliste')); await p.waitForSelector(k('merk-liste'));
    await p.click(k('merk-ueben')); await p.waitForSelector('.spiel.lektion');
    ok(await p.evaluate((id) => { const L = window.__kt.S.lektion; return L.art === 'merken' && L.queue.length === 1 && L.queue[0].id === id; }, id), w + ': Übungsrunde aus der Merkliste');
    // ab 6.13: Merkliste ansehen und Stern wegnehmen
    await p.evaluate((pid) => { const S = window.__kt.S; S.lektion = null; S.ergebnis = null; window.__kt.geh('pruefung', { pid, reiter: 'ueben' }); }, z.pid);
    await p.click(k('merkliste')); await p.waitForSelector(k('merk-liste'));
    ok(await p.locator('[data-k="merk-liste"] .fh-eintrag').count() === 1, w + ': Merkliste zeigt die Aufgabe mit Lösung');
    ok(await p.locator('[data-k="merk-liste"] .fh-loesung').count() === 1, w + ': mit Lösung');
    await layout(p, w + ': Merkliste');
    await p.click(k('merk-mehr-' + id)); await p.click(k('merk-weg-' + id));
    ok(/Keine Aufgabe mit Stern/.test(await p.textContent('#app')), w + ': nach „Nicht mehr merken“ ist die Liste leer');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('kt-merk') || '[]').length) === 0, w + ': Stern auch gespeichert weg');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Merken: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
