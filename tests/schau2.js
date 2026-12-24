// Bilder einzelner Ansichten: Recaps mit Grafiken, Zuordnen, Reihenfolge. Aufruf: node schau2.js <Ordner> [hell|dunkel]
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const OUT = process.argv[2], SCHEMA = process.argv[3] === 'dunkel' ? 'dark' : 'light';
const k = (x) => `[data-k="${x}"]`;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: SCHEMA });
  await ctx.addInitScript(() => { window.__kt_test = true; });
  const p = await ctx.newPage(); const fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto(process.env.KT_URL || 'http://localhost:8770/'); await p.waitForSelector(k('weiter'));
  for (const [pid, mid, nr] of (process.env.KT_RECAPS || 'fw1:fw1-spr:2,fw1:fw1-spr:3').split(',').map((x) => x.split(':'))) {
    await p.evaluate(([pid, mid, nr]) => { const S = window.__kt.S; S.ansicht = { name: 'recap', pid, mid, nr: Number(nr) }; localStorage.setItem('kt-ansicht5', JSON.stringify(S.ansicht)); }, [pid, mid, nr]);
    await p.reload(); await p.waitForSelector('.md'); await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/${SCHEMA}-recap-${mid}-${nr}.png`, fullPage: true });
  }
  console.log(fehler.length ? 'FEHLER ' + fehler.join('; ') : 'ohne Fehler');
  await b.close();
})();
