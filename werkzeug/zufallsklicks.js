// Zufallsklicks durch die App (ab 7.4). Aufruf: bash tests/start.sh /tmp/kt, dann node werkzeug/zufallsklicks.js [Läufe] [Klicks].
// „Leere Seite“ nach „zurück“ ist normal (der Browser verlässt die App).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
let pw; 
const URL = 'http://localhost:8770/';
const [seeds, steps] = [+process.argv[2] || 6, +process.argv[3] || 700];
const funde = new Map();
const merke = (t, wo) => { if (!funde.has(t)) funde.set(t, wo); };
async function lauf(b, seed) {
  let x = seed * 7919 + 1; const rnd = (n) => (x = (x * 48271) % 2147483647) % n;
  const g = [[360, 700, true], [390, 844, true], [820, 1100, true], [1280, 800, false]][seed % 4];
  const ctx = await b.newContext({ viewport: { width: g[0], height: g[1] }, hasTouch: g[2], isMobile: g[2], colorScheme: seed % 2 ? 'dark' : 'light', locale: 'de-DE', serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.__kt_test = true; window.print = () => {}; window.open = () => null; });
  await ctx.route((u) => !u.href.startsWith(URL), (r) => r.abort());
  const p = await ctx.newPage(); const spur = [];
  const wo = () => `seed ${seed} ${g[0]}px: ${spur.slice(-6).join(' > ')}`;
  p.on('pageerror', (e) => merke('JS: ' + e.message.slice(0, 200) + ' @ ' + (e.stack || '').split('\n')[1], wo()));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) merke('Konsole: ' + m.text().slice(0, 200), wo()); });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(URL); await p.waitForTimeout(800);
  for (let i = 0; i < steps; i++) {
    try {
      const n = rnd(100);
      if (n < 4) { await p.evaluate(() => history.back()); spur.push('zurück'); }
      else if (n === 4) { await p.reload(); spur.push('neu laden'); await p.waitForTimeout(500); }
      else if (n < 7) { await p.keyboard.press(['Escape', 'Enter', '1', '2', 'ArrowRight', ' ', 'Tab'][rnd(7)]); spur.push('Taste'); }
      else {
        const els = await p.$$('button:not([disabled]), [role=button], summary, input, textarea, select, label');
        const sicht = [];
        for (const e of els) if (await e.isVisible()) sicht.push(e);
        if (!sicht.length) { merke('Kein Bedienelement sichtbar', wo()); await p.goto(URL); continue; }
        const e = sicht[rnd(sicht.length)];
        const info = await e.evaluate((e) => ({ tag: e.tagName, typ: e.type, k: e.dataset.k || e.textContent.trim().slice(0, 20) }));
        if (/abmelden|loesch|lösch|zuruecksetzen|import|export|datei|teilen/i.test(info.k) && rnd(3)) continue;
        spur.push(info.k);
        if ((info.tag === 'INPUT' && /text|search|number/.test(info.typ)) || info.tag === 'TEXTAREA') await e.fill(['', 'a', 'Äpfel <b>&"\'', 'x'.repeat(300), '-5', '99999'][rnd(6)], { timeout: 500 });
        else if (info.typ === 'file') continue;
        else await e.click({ timeout: 500 });
      }
      await p.waitForTimeout(30);
      const r = await p.evaluate(() => {
        const t = document.body.innerText, m = t.match(/.{0,40}(\bundefined\b|\bNaN\b|\[object |\bnull\b|Infinity).{0,40}/);
        const de = document.documentElement;
        return { m: m && m[0].replace(/\n/g, ' '), ue: document.scrollingElement.scrollWidth - de.clientWidth, leer: (document.getElementById('app')?.innerText || '').trim().length < 3, name: window.__kt?.S?.ansicht?.name };
      });
      if (r.m) merke('Text: ' + r.m, `[${r.name}] ` + wo());
      if (r.ue > 1) merke(`Seitlich schiebbar (${r.name}, ${g[0]}px)`, wo());
      if (r.leer) merke(`Leere Seite (${r.name})`, wo());
    } catch (e) { if (!/Timeout|not attached|not visible|detached|navigation|destroyed|outside of the viewport|intercept/i.test(e.message)) merke('Skript: ' + e.message.split('\n')[0], wo()); }
  }
  await ctx.close();
}
(async () => {
  const b = await chromium.launch();
  const liste = Array.from({ length: seeds }, (_, i) => i + 1);
  await Promise.all([0, 1, 2].map(async () => { while (liste.length) await lauf(b, liste.shift()); }));
  await b.close();
  console.log('Funde: ' + funde.size); for (const [t, w] of [...funde].slice(0, 40)) console.log('- ' + t + '\n    ' + w);
})();
