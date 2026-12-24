// Spiele getrennt nach Teil (Sb1/Sb2) bei Bildungswissenschaften. Aufruf: node tests/spielteil_test.js (Testseite Port 8770)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const URL = process.env.KT_URL || 'http://localhost:8770/';
let f = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + t); if (!b) f++; };
const k = (x) => `[data-k="${x}"]`;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(() => { window.__kt_test = true; });
  const p = await ctx.newPage(), fehler = []; p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto(URL); await p.waitForSelector(k('weiter'));
  await p.evaluate(() => window.__kt.geh('pruefung', { pid: 'bwa', reiter: 'ueben' }));
  await p.waitForSelector(k('spielteil-beide'));
  const pool = () => p.evaluate(() => { const K = window.__kt; return { b: K.blitzPool(K.pruefung('bwa')), key: K.spielKey(K.pruefung('bwa')) }; });
  const mod = (id) => p.evaluate((id) => window.__kt.S.items && null, id);
  const beide = await pool();
  await p.click(k('spielteil-bwa-sb1'));
  const s1 = await pool();
  await p.click(k('spielteil-bwa-sb2'));
  const s2 = await pool();
  ok(s1.b.length > 0 && s2.b.length > 0 && s1.b.length < beide.b.length && s2.b.length < beide.b.length, `Pools: beide ${beide.b.length}, Sb1 ${s1.b.length}, Sb2 ${s2.b.length}`);
  ok(!s1.b.some((id) => s2.b.includes(id)), 'Sb1 und Sb2 überschneiden sich nicht');
  ok(new Set([beide.key, s1.key, s2.key]).size === 3, 'Bestwerte getrennt: ' + [beide.key, s1.key, s2.key].join(', '));
  await p.click(k('spielteil-beide'));
  ok((await pool()).b.length === beide.b.length, 'Zurück zu beiden Teilen');
  ok(!fehler.length, 'keine Seitenfehler ' + fehler.join('|'));
  await b.close(); process.exit(f ? 1 : 0);
})();
