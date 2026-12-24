// Fokus-Runde (ab 5.89): 25 Minuten mit Uhr über alle Seiten, Ende mit Pause-Angebot, Runden pro Tag, vorzeitig beenden.
// Aufruf: node tests/fokus_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema] of [[360, 'light'], [390, 'dark'], [1280, 'light']]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 860 }, deviceScaleFactor: 1, colorScheme: schema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    await p.click(k('start-mehr')); await p.waitForSelector(k('fokus-start'));
    await layout(p, w + ': Startseite mit Fokus im Menü');
    await p.click(k('fokus-start')); await p.waitForSelector(k('fokus-uhr'));
    ok(/Fokus (25:00|24:5\d)/.test(await p.textContent(k('fokus-uhr'))), w + ': Uhr zeigt 25 Minuten (' + await p.textContent(k('fokus-uhr')) + ')');
    await p.click(k('start-mehr'));
    ok(!(await p.$(k('fokus-start'))), w + ': Menüpunkt fehlt, solange die Runde läuft'); await p.keyboard.press('Escape');
    // Uhr bleibt beim Seitenwechsel und in einer Lektion
    const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => !x.ohneKlausur).id);
    await p.evaluate((pid) => window.__kt.geh('pruefung', { pid }), pid); await p.waitForSelector('.pkopf');
    ok(!!(await p.$(k('fokus-uhr'))), w + ': Uhr läuft auf der Prüfungsseite weiter');
    const box = await p.$eval(k('fokus-uhr'), (e) => { const r = e.getBoundingClientRect(); return { r: r.right, b: r.bottom, w: innerWidth, h: innerHeight }; });
    ok(box.r <= box.w && box.b <= box.h, w + ': Uhr liegt ganz im Bild (' + JSON.stringify(box) + ')');
    // 26 Minuten vorspulen: Runde fertig, Pause wird angeboten
    await p.evaluate(() => { window.__zeit = 26 * 60000; window.__kt.geh('start'); window.__ktFokus.fokusTick(); });
    await p.waitForSelector(k('fokus-fertig'));
    ok(!(await p.$(k('fokus-uhr'))), w + ': nach 25 Minuten ist die Uhr weg');
    ok(/Heute 1 Fokus-Runde/.test(await p.textContent(k('fokus-fertig'))), w + ': Karte zählt die Runde (' + await p.textContent(k('fokus-fertig')) + ')');
    await layout(p, w + ': Startseite mit „25 Minuten geschafft“');
    await p.click(k('fokus-pause')); await p.waitForSelector(k('fokus-uhr') + '.pause');
    ok(/Pause 0?5:00|Pause 04:5\d/.test(await p.textContent(k('fokus-uhr'))), w + ': Pause läuft 5 Minuten');
    await p.evaluate(() => { window.__zeit = 32 * 60000; window.__ktFokus.fokusTick(); });
    await p.waitForFunction(() => !document.querySelector('[data-k="fokus-uhr"]'));
    await p.click(k('start-mehr')); await p.waitForSelector(k('fokus-start'));
    ok(/Fokus 25 · 1×/.test(await p.textContent(k('fokus-start'))), w + ': nach der Pause zeigt der Knopf die Runden des Tages');
    // vorzeitig beenden zählt nicht
    await p.click(k('fokus-start')); await p.waitForSelector(k('fokus-stopp'));
    await p.click(k('fokus-stopp')); await p.waitForFunction(() => !document.querySelector('[data-k="fokus-uhr"]'));
    ok(!(await p.$(k('fokus-fertig'))) && await p.evaluate(() => window.__ktFokus.fokusRundenHeute() === 1), w + ': vorzeitig beendet zählt nicht als Runde');
    // 6.04: Stempel „Tiefenfokus“ zeigt den Stand
    await p.evaluate(() => window.__kt.geh('erfolge')); await p.click(k('stempel-alle')); await p.waitForSelector('[data-k="stempel"]');
    ok(/Tiefenfokus1 \/ 4/.test((await p.textContent('[data-k="stempel"]')).replace(/\s+/g, '')) || /Tiefenfokus\s*1 \/ 4/.test(await p.textContent('[data-k="stempel"]')), w + ': Stempel „Tiefenfokus“ mit 1 / 4');
    ok(/Klausurreif/.test(await p.textContent('[data-k="stempel"]')), w + ': Stempel „Klausurreif“ ist dabei');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Fokus-Runde: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
