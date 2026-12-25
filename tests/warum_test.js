// Gewählte falsche Antwort erklärt (ab 7.46): nur zur gewählten Antwort, auch wenn die Antworten gemischt sind.
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium'];
(async () => {
  const b = await chromium.launch(); const fehler = [];
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.addInitScript(() => { window.__kt_test = true; });
  await p.goto('http://localhost:8770/'); await p.waitForTimeout(1200);
  const pruefe = (ok, text) => { if (!ok) fehler.push(text); console.log((ok ? 'ok ' : 'FEHLER ') + text); };
  await p.locator('[data-k="p-fw1"]').click(); await p.waitForTimeout(1200);
  for (const runde of [1, 2]) {
    const F = await p.evaluate(() => { const S = window.__kt.S, id = 'fw1-v1-09', d = S.items[id].d;
      S.lektion = null; window.__kt.zeigeAufgabe(id);
      return { warum: d.warum, antworten: d.antworten }; });
    pruefe(!!F.warum && Object.keys(F.warum).length === 4, 'vier falsche Antworten haben einen Satz');
    await p.waitForTimeout(500);
    const zeigen = p.locator('[data-k="zeigen"]'); if (await zeigen.count()) await zeigen.click();
    const wahl = String(runde); // Antworttext „Morphologie“ bzw. „Pragmatik“, egal an welcher Stelle er steht
    const text = F.antworten[+wahl];
    await p.locator('.opt', { hasText: text }).click(); await p.locator('[data-k="pruefen"]').click(); await p.waitForTimeout(500);
    const t = await p.locator('[data-k="warum"]').innerText();
    pruefe(t.includes(F.warum[wahl]), 'Satz passt zur Wahl ' + text);
    pruefe(Object.entries(F.warum).every(([k, s]) => k === wahl || !t.includes(s)), 'kein Satz zu nicht gewählten Antworten');
    await p.screenshot({ path: (process.argv[2] || '/tmp') + '/warum.png' });
  }
  await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.zeigeAufgabe('fw1-v1-09'); });
  await p.waitForTimeout(500);
  const z = p.locator('[data-k="zeigen"]'); if (await z.count()) await z.click();
  await p.locator('.opt[data-r="1"]').click(); await p.locator('[data-k="pruefen"]').click(); await p.waitForTimeout(500);
  pruefe(!(await p.locator('[data-k="warum"]').count()), 'bei richtiger Antwort kein Zusatz');
  pruefe(!fehler.length, 'keine Fehler ' + fehler.join(' | '));
  await b.close(); process.exit(fehler.length ? 1 : 0);
})();
