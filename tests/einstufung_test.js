// Einstufung „Kann ich schon“ (ab 6.02): 6 Aufgaben einer Vorlesung; höchstens ein Fehler hakt die offenen Lektionen ab, mehr Fehler nicht.
// Aufruf: node tests/einstufung_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
async function schritt(page, falsch) {
  if (await page.locator(k('ergebnis')).count()) return null;
  if (await page.locator(k('fb')).count()) { await page.click(k('weiter')); return 'weiter'; }
  if (await page.locator(k('zeigen')).count()) await page.click(k('zeigen'));
  if (await page.locator('.opts .opt').count()) {
    if (falsch) await page.locator('.opt:not([data-r="1"])').first().click(); else for (const o of await page.locator('.opt[data-r="1"]').all()) await o.click();
    await page.click(k('pruefen')); return 'f';
  }
  if (await page.locator('.wf-knoepfe').count()) { await page.click(falsch ? '.wf-knoepfe .knopf:not([data-r="1"])' : '.wf-knoepfe .knopf[data-r="1"]'); return 'a'; }
  throw new Error('unbekannter Schritt');
}
async function spiele(page, falschBei) { let nr = 0; for (let i = 0; i < 60; i++) { const a = await schritt(page, falschBei.includes(nr)); if (!a) break; if (a !== 'weiter') nr++; } await page.waitForSelector(k('ergebnis')); if (await page.locator('.levelup').count()) await page.click(k('levelup-ok')); }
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
      window.__kt.geh('vorlesung', { pid: pr.id, mid: E.mid, nr: E.nr }); return { pid: pr.id, mid: E.mid, nr: E.nr, n: E.lektionen.filter((l) => l.typ !== 'recap').length }; });
    const knopfK = 'einstufen-' + z.mid + '-' + z.nr;
    await p.click(k('vl-mehr')); await p.waitForSelector(k(knopfK));
    await layout(p, w + ': Vorlesung mit „Kann ich schon?“');
    // zwei Fehler: nichts wird abgehakt
    await p.click(k(knopfK)); await p.waitForSelector('.spiel.lektion');
    ok(await p.evaluate(() => window.__kt.S.lektion.queue.length) === 6, w + ': Einstufung mit 6 Aufgaben');
    await spiele(p, [0, 1]);
    ok(/bleiben offen/.test(await p.textContent(k('einstufung-ergebnis'))), w + ': mit 2 Fehlern bleiben die Lektionen offen');
    // ab 6.14: „Saß noch nicht“ mit Lösung und Stern
    ok(await p.locator(k('fehl-rueck')).count() === 1, w + ': Ergebnis zeigt „Saß noch nicht“');
    await p.click(k('fehl-rueck') + ' summary');
    ok(await p.locator(k('fehl-rueck') + ' .fh-eintrag').count() === 2, w + ': beide falschen Aufgaben mit Lösung');
    ok(/2 Aufgaben saßen noch nicht/.test(await p.textContent(k('fehl-rueck') + ' summary')), w + ': Überschrift zählt richtig');
    await layout(p, w + ': Ergebnis mit „Saß noch nicht“');
    const fr = await p.getAttribute(k('fehl-rueck') + ' .merk-knopf', 'data-k');
    await p.click(k(fr));
    ok(await p.getAttribute(k(fr), 'aria-pressed') === 'true', w + ': Stern im Ergebnis merkt die Aufgabe');
    ok(await p.evaluate(() => document.querySelector('[data-k="fehl-rueck"]').open), w + ': Liste bleibt nach dem Stern offen');
    await p.evaluate(() => localStorage.removeItem('kt-merk'));
    const offen1 = await p.evaluate((z) => window.__kt.S.einheiten[z.mid].find((e) => e.nr === z.nr).lektionen.filter((l) => !window.__kt.S.prog.lekt[z.mid + '|' + z.nr + '|' + l.lid]).length, z);
    ok(offen1 >= z.n - 0, w + ': keine Lektion abgehakt');
    // alles richtig: abgehakt
    await p.evaluate((z) => { window.__kt.S.ergebnis = null; window.__kt.geh('vorlesung', { pid: z.pid, mid: z.mid, nr: z.nr }); }, z);
    await p.click(k('vl-mehr')); await p.waitForSelector(k(knopfK)); await p.click(k(knopfK)); await p.waitForSelector('.spiel.lektion');
    await spiele(p, []);
    const txt = await p.textContent(k('einstufung-ergebnis'));
    ok(/Sitzt! \d+ Lektion/.test(txt), w + ': ohne Fehler „Sitzt!“ mit abgehakten Lektionen (' + txt + ')');
    await layout(p, w + ': Ergebnis der Einstufung');
    const rest = await p.evaluate((z) => window.__kt.S.einheiten[z.mid].find((e) => e.nr === z.nr).lektionen.filter((l) => l.typ !== 'recap' && !window.__kt.S.prog.lekt[z.mid + '|' + z.nr + '|' + l.lid]).length, z);
    ok(rest === 0, w + ': alle Lektionen außer dem Überblick sind geschafft');
    await p.evaluate((z) => { window.__kt.S.ergebnis = null; window.__kt.geh('vorlesung', { pid: z.pid, mid: z.mid, nr: z.nr }); }, z);
    await p.click(k('vl-mehr')); await p.waitForSelector('.menue');
    ok(!(await p.$(k(knopfK))), w + ': danach kein „Kann ich schon?“ mehr bei dieser Vorlesung');
    await p.keyboard.press('Escape');
    // ganz geschaffte Vorlesung trägt auf der Fachseite einen Haken im Ring
    await p.evaluate((z) => { const S = window.__kt.S, E = S.einheiten[z.mid].find((e) => e.nr === z.nr);
      for (const l of E.lektionen) S.prog.lekt[z.mid + '|' + z.nr + '|' + l.lid] = S.prog.lekt[z.mid + '|' + z.nr + '|' + l.lid] || 1; window.__kt.geh('pruefung', { pid: z.pid, reiter: 'vl' }); }, z);
    ok(await p.locator(k('einheit-' + z.mid + '-' + z.nr) + ' .ring.voll').count() === 1, w + ': geschaffte Vorlesung mit Haken');
    await layout(p, w + ': Fachseite mit geschaffter Vorlesung');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Einstufung: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
