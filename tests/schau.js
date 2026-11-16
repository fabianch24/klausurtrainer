// Bildertour durch die App (zum Ansehen, kein Test). Aufruf: node schau.js <Ausgabeordner> [hell|dunkel] [breite]
const { chromium } = require('playwright');
const OUT = process.argv[2], SCHEMA = process.argv[3] === 'dunkel' ? 'dark' : 'light', W = Number(process.argv[4] || 390);
const URL = process.env.KT_URL || 'http://localhost:8770/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 900 }, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600, colorScheme: SCHEMA });
  await ctx.addInitScript(() => { window.__kt_test = true; });
  const p = await ctx.newPage();
  const fehler = [];
  p.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') fehler.push('console: ' + m.text()); });
  const bild = async (name, voll) => { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${SCHEMA}-${W}-${name}.png`, fullPage: !!voll }); };
  const k = (x) => `[data-k="${x}"]`;
  await p.goto(URL); await p.waitForSelector(k('weiter'));
  await bild('1-start', true);
  await p.click(k('p-bwa')); await p.waitForSelector('.einheit');
  await bild('2-pruefung', true);
  // erste Fragen-Lektion der zweiten Einheit
  await p.click(k('st-bwa-sb1-2-f1')); await bild('3-station');
  await p.click(k('los'));
  await p.waitForSelector('.spiel.lektion');
  if (await p.locator(k('zeigen')).count()) { await bild('4-denken'); await p.click(k('zeigen')); }
  await bild('4-frage');
  await p.click('.opt[data-r="1"]'); await p.click(k('pruefen')); await bild('5-richtig');
  await p.click(k('weiter'));
  if (await p.locator(k('zeigen')).count()) await p.click(k('zeigen'));
  await p.click('.opt:not([data-r="1"])'); await p.click(k('pruefen')); await bild('6-falsch');
  await p.click(k('weiter'));
  for (let i = 0; i < 20 && !(await p.locator(k('ergebnis')).count()); i++) {
    if (await p.locator(k('zeigen')).count()) await p.click(k('zeigen'));
    if (await p.locator('.opt[data-r="1"]').count()) { for (const o of await p.locator('.opt[data-r="1"]').all()) await o.click(); await p.click(k('pruefen')); }
    await p.click(k('weiter'));
  }
  await p.waitForSelector(k('ergebnis')); await p.waitForTimeout(900); await bild('7-ergebnis', true);
  await p.click(k('fertig')); await p.waitForSelector('.einheit');
  await p.click(k('recap-bwa-sb1-3')); await p.waitForSelector('.md'); await bild('8-recap', true);
  await p.click(k('zurueck'));
  await p.click(k('nav-erfolge')); await bild('9-erfolge', true);
  await p.click(k('nav-profil')); await bild('10-profil', true);
  await p.click(k('nav-start')); await bild('11-start-danach', true);
  console.log(fehler.length ? 'FEHLER:\n' + fehler.join('\n') : 'ohne Fehler');
  await b.close();
})().catch((e) => { console.error('ABBRUCH', e.message); process.exit(1); });
