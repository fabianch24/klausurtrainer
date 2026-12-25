// Probeklausuren (ab 7.35): eine neue Probeklausur nimmt zuerst noch nie gestellte Fragen und Sätze.
// Aufruf: node tests/probe_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium'];
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(() => { window.__kt_test = true; });
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto(URL); await p.waitForSelector(k('weiter'));
  for (const [modul, runden] of [['fd1-lit', 3], ['bwa-sb1', 4], ['fw1-spr', 2]]) {
    const gesehen = new Set();
    let doppelt = [], anzahl = 0;
    for (let r = 0; r < runden; r++) {
      await p.evaluate((m) => window.__kt.geh('test', { pid: window.__kt.S.index.pruefungen.find((x) => x.module.includes(m)).id }), modul);
      await p.click(k('test-start'));
      if (!r) { // schmale Handys: die Kopfzeile der Klausur darf nicht überstehen
        await p.setViewportSize({ width: 360, height: 740 });
        const b360 = await p.evaluate(() => document.documentElement.scrollWidth);
        ok(b360 <= 360, `${modul}: Probeklausur passt auf 360 px (${b360})`);
        await p.setViewportSize({ width: 390, height: 800 });
      }
      await p.click(k('k-abgeben')); await p.click(k('k-abgeben-ja'));
      const ids = await p.evaluate(() => window.__kt.S.prog.verlauf.find((v) => v.ids).ids);
      // einzelne Fragen (Aussagen in Gruppen werden knapper und sind hier nicht mitgezählt)
      const fragen = await p.evaluate((l) => l.filter((i) => window.__kt.S.items[i].typ !== 'a'), ids);
      doppelt = doppelt.concat(fragen.filter((i) => gesehen.has(i))); anzahl = fragen.length;
      fragen.forEach((i) => gesehen.add(i));
    }
    ok(anzahl > 0 && !doppelt.length, `${modul}: ${runden} Probeklausuren mit je ${anzahl} Fragen ohne Wiederholung (doppelt: ${doppelt.length})`);
  }
  // Sehr viele Lektionen danach: die Probeklausuren bleiben im Verlauf
  const bleibt = await p.evaluate(() => { const v = window.__kt.S.prog.verlauf; const n = v.filter((x) => x.ids).length; return n; });
  ok(bleibt === 9, 'neun Probeklausuren im Verlauf: ' + bleibt);
  // Feldermodell-Probeaufgabe: beim zweiten Mal andere Sätze
  const saetze = [];
  for (let r = 0; r < 2; r++) {
    await p.evaluate(() => window.__kt.geh('pruefung', { pid: window.__kt.S.index.pruefungen.find((x) => x.module.includes('fw1-spr')).id, reiter: 'ueben' }));
    await p.click(k('felder-start')); await p.click(k('felder-probe'));
    saetze.push(await p.evaluate(() => window.__kt.S.felder.ids));
  }
  ok(saetze[0].length === 3 && !saetze[1].some((i) => saetze[0].includes(i)), 'Feldermodell: zweite Probeaufgabe mit neuen Sätzen');
  ok(!fehler.length, 'keine Seitenfehler ' + fehler.join(' | '));
  await b.close(); process.exit(fehlerZahl ? 1 : 0);
})();
