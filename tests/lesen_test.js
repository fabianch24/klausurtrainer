// Zusammenfassung vor den Fragen und Karteikarten ausblendbar (ab 6.21).
// Aufruf: node tests/lesen_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
(async () => {
  const b = await chromium.launch();
  for (const breite of [360, 1280]) {
    const w = breite + ' px';
    const ctx = await b.newContext({ viewport: { width: breite, height: 860 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => (x.module || []).includes('fw1-spr')).id);
    await p.evaluate((id) => window.__kt.geh ? window.__kt.geh('vorlesung', { pid: id, mid: 'fw1-spr', nr: 1 }) : null, pid).catch(() => {});
    await p.waitForSelector(k('vl-mehr'));
    ok(!!(await p.$(k('st-fw1-spr-1-k1'))), w + ': im Test sind die Karten-Lektionen noch da');
    await p.click(k('vl-mehr')); await p.waitForSelector(k('opt-karten'));
    ok((await p.getAttribute(k('opt-karten'), 'aria-checked')) === 'true', w + ': Menü „Karteikarten“ steht auf an');
    ok((await p.getAttribute(k('opt-vorlesen'), 'aria-checked')) === 'false', w + ': im Test ist „Zusammenfassung zuerst“ aus');
    await p.click(k('opt-karten'));
    await p.waitForFunction(() => !document.querySelector('[data-k="st-fw1-spr-1-k1"]'));
    ok(!!(await p.$(k('st-fw1-spr-1-f1'))), w + ': ohne Karten bleibt die Fragen-Lektion');
    const r = await p.evaluate(ueberlauf, '#app'); ok(!r.length, w + ': Vorlesung ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : ''));
    await p.click(k('vl-mehr')); await p.click(k('opt-vorlesen'));
    await p.click(k('st-fw1-spr-1-f1'));
    await p.waitForSelector(k('recap-danach'));
    ok(/Lies zuerst die Zusammenfassung/.test(await p.textContent(k('recap-danach'))), w + ': erst kommt die Zusammenfassung');
    ok(/weiter zu den Fragen/.test(await p.textContent(k('gelesen'))), w + ': Knopf „Verstanden, weiter zu den Fragen“');
    await p.click(k('gelesen'));
    await p.waitForSelector('.spiel.lektion');
    ok(true, w + ': danach startet die Fragen-Lektion');
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.geh('pruefung', { pid: window.__kt.S.ansicht && window.__kt.S.ansicht.pid }); }).catch(() => {});
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Lesen vor den Fragen: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
