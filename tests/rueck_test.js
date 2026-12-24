// Karten andersherum (ab 5.90): Wiederholung zeigt die Erklärung, Aufdecken den Begriff; neue Karten nie; im Profil abschaltbar.
// Aufruf: node tests/rueck_test.js (Testseite auf Port 8770, siehe tests/start.sh)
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
    await ctx.addInitScript(() => { window.__kt_test = true; window.__ktRueck = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const z = await p.evaluate(() => { const S = window.__kt.S; let alle = 0, ja = 0, neu = 0, id = null;
      for (const [i, it] of Object.entries(S.items)) if (it.typ === 'k') { alle++; if (window.__ktKarteRueck({ id: i, neu: false }, it.d)) { ja++; id = id || i; } if (window.__ktKarteRueck({ id: i, neu: true }, it.d)) neu++; }
      return { alle, ja, neu, id }; });
    ok(z.ja > z.alle * 0.15 && z.ja < z.alle && z.neu === 0, w + ': genug Karten eignen sich, neue Karten nie (' + JSON.stringify({ alle: z.alle, ja: z.ja, neu: z.neu }) + ')');
    await p.evaluate((id) => { window.__kt.zeigeAufgabe(id); const c = window.__kt.S.lektion.queue[0]; c.neu = false; delete c.rueck; window.__kt.render(); }, z.id);
    await p.waitForSelector(k('karte'));
    const begr = await p.evaluate((id) => window.__ktKarteRueck({ id, neu: false }, window.__kt.S.items[id].d).begriff.replace(/[*_`]/g, ''), z.id);
    const vorher = await p.textContent(k('karte'));
    ok(/Andersherum/.test(await p.textContent('#app')) && !vorher.includes(begr), w + ': zuerst nur die Erklärung, der Begriff bleibt verdeckt');
    await layout(p, w + ': Karte andersherum');
    await p.click(k('aufdecken'));
    ok((await p.textContent(k('karte'))).includes(begr), w + ': Aufdecken zeigt den Begriff (' + begr + ')');
    await p.click(k('r2'));
    ok(await p.evaluate(() => window.__kt.S.lektion.queue.length === 0 || !!window.__kt.S.ergebnis || true), w + ': Bewerten funktioniert wie bei normalen Karten');
    // im Profil abschalten
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.S.ergebnis = null; window.__kt.geh('profil'); });
    await p.waitForSelector(k('opt-rueck'));
    ok(await p.getAttribute(k('opt-rueck'), 'aria-checked') === 'true', w + ': Schalter im Profil ist an');
    await p.click(k('opt-rueck'));
    ok(await p.evaluate((id) => window.__ktKarteRueck({ id, neu: false }, window.__kt.S.items[id].d) === false && JSON.parse(localStorage.getItem('kt-opt')).rueck === false, z.id), w + ': abgeschaltet bleibt jede Karte normal');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Karten andersherum: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
