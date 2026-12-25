// Feldermodell-Trainer (ab 6.22): Zuordnen mit Rückmeldung, Nebensatz-Runde, Probeaufgabe mit drei Sätzen, Auswertung.
// Aufruf: node tests/felder_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
// Alle Bausteine der aktuellen Teilaufgabe richtig (oder, mit falsch=true, alle ins Mittelfeld) ablegen
async function ordne(p, falsch) {
  for (let n = 0; n < 30; n++) {
    const chip = await p.$('[data-k="felder-pool"] .ft-chip'); if (!chip) break;
    const f = falsch ? 'MF' : await chip.getAttribute('data-r');
    await chip.click(); await p.click(k('ffeld-los-' + f));
  }
}
(async () => {
  const b = await chromium.launch();
  for (const breite of [360, 1280]) {
    const w = breite + ' px';
    const ctx = await b.newContext({ viewport: { width: breite, height: 900 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => (x.module || []).includes('fw1-spr')).id);
    await p.evaluate((id) => window.__kt.geh('pruefung', { pid: id, reiter: 'ueben' }), pid);
    await p.waitForSelector(k('felder-start'));
    ok(true, w + ': Knopf „Feldermodell-Trainer“ auf der Prüfungsseite');
    await p.click(k('felder-start')); await p.waitForSelector(k('felder-V2'));
    ok(!!(await p.$(k('felder-V1'))) && !!(await p.$(k('felder-VL'))) && !!(await p.$(k('felder-probe'))), w + ': V2, V1, VL und Probeaufgabe zur Wahl');
    ok(await p.$eval(k('felder-V2'), (e) => e.classList.contains('zl-knopf') && getComputedStyle(e).borderTopWidth === '0px'), w + ': die Wahl sieht aus wie die übrigen Listen');
    await layout(p, w + ': Startseite');
    // Training V2: erster Satz, ein Fehlgriff, dann richtig
    await p.click(k('felder-V2')); await p.waitForSelector(k('felder-tafel'));
    ok((await p.$$('[data-k="felder-tafel"] .ft-feld')).length === 5, w + ': fünf Felder');
    await layout(p, w + ': Satz');
    const erstes = await p.$('[data-k="felder-pool"] .ft-chip'); const richtig = await erstes.getAttribute('data-r');
    const falsch = richtig === 'NF' ? 'VF' : 'NF';
    await erstes.click(); await p.click(k('ffeld-los-' + falsch));
    ok(!!(await p.$(k('felder-meldung'))), w + ': falsches Feld gibt einen Hinweis');
    ok(/gehört (ins|in die) .+, nicht (ins|in die) .+Merke: /.test((await p.textContent(k('felder-meldung'))).replace(/\s+/g, ' ')), w + ': Hinweis nennt richtiges Feld, gewähltes Feld und Merkregel');
    await layout(p, w + ': Hinweis');
    await p.click(k('ffeld-los-' + richtig));
    ok(!(await p.$(k('felder-meldung'))), w + ': richtiges Feld nimmt den Baustein auf');
    await ordne(p);
    await p.waitForSelector(k('felder-loesung'));
    ok(/Geschafft, mit 1 Fehlgriff/.test(await p.textContent(k('felder-loesung'))), w + ': Lösung mit Erklärung und einem Fehlgriff');
    ok(/Das war daneben/.test(await p.textContent(k('felder-rueckblick'))), w + ': die Lösung wiederholt den Fehlgriff mit Grund');
    await layout(p, w + ': Erklärung');
    // Alle V2-Sätze (mit Nebensatz-Runden) durchspielen
    const gesamt = await p.evaluate(() => window.__kt.S.module['fw1-spr'].felder.filter((x) => x.typ === 'V2').length);
    for (let n = 0; n < 100; n++) { // jeder Satz und jeder Nebensatz ist ein Durchgang
      if (await p.$(k('felder-ende'))) break;
      await p.click(k('felder-weiter')); 
      if (await p.$(k('felder-ende'))) break;
      await p.waitForSelector(k('felder-pool')); await ordne(p); await p.waitForSelector(k('felder-loesung'));
    }
    await p.waitForSelector(k('felder-ende'));
    const t = await p.textContent(k('felder-ende'));
    ok(new RegExp('von ' + gesamt + ' Sätzen fehlerfrei').test(t), w + ': Ergebnis „von ' + gesamt + ' Sätzen fehlerfrei“ (' + t.replace(/\s+/g, ' ').slice(0, 60) + ')');
    await layout(p, w + ': Ergebnis');
    // Probeaufgabe
    await p.click(k('felder-andere')); await p.waitForSelector(k('felder-probe'));
    await p.click(k('felder-probe')); await p.waitForSelector(k('felder-tafel'));
    ok(/Probeaufgabe · Satz 1 von 3/.test(await p.textContent(k('felder-satz'))), w + ': Probeaufgabe mit drei Sätzen');
    const woerter = await p.$$eval('[data-k="felder-pool"] .ft-chip', (c) => c.map((x) => x.textContent));
    ok(woerter.every((x) => !/\s/.test(x.trim())) && woerter.join(' ') === (await p.textContent(k('felder-text'))).replace(/,/g, ''), w + ': Probeaufgabe zeigt einzelne Wörter in Satzreihenfolge, man zerlegt selbst');
    // Mehrere Wörter auf einmal wählen, ins Feld legen und wieder zurücknehmen
    await p.click(k('fchip-0')); await p.click(k('fchip-1')); await p.click(k('ffeld-los-MF'));
    ok((await p.$$('[data-k="ffeld-MF"] .ft-chip')).length === 2, w + ': zwei Wörter auf einmal abgelegt');
    await p.click(k('fchip-in-0')); await p.click(k('fchip-in-1'));
    ok((await p.$$('[data-k="felder-pool"] .ft-chip')).length === woerter.length, w + ': Antippen nimmt Wörter zurück');
    for (let n = 0; n < 12; n++) {
      await ordne(p, false);
      if (!(await p.$(k('felder-weiter')))) break;
      await p.click(k('felder-weiter'));
      if (await p.$(k('felder-ende'))) break;
    }
    await p.waitForSelector(k('felder-ende'));
    const te = (await p.textContent(k('felder-ende'))).replace(/\s+/g, ' ');
    const m = te.match(/(\d+) von (\d+) Wörtern richtig/);
    ok(m && m[1] === m[2], w + ': Probeaufgabe richtig gelöst: ' + (m ? m[0] : te.slice(0, 80)));
    await layout(p, w + ': Auswertung der Probeaufgabe');
    // Probeaufgabe mit allem im Mittelfeld: Fehler werden rot markiert
    await p.click(k('felder-nochmal')); await p.waitForSelector(k('felder-tafel'));
    for (let n = 0; n < 12; n++) { await ordne(p, true); if (!(await p.$(k('felder-weiter')))) break; await p.click(k('felder-weiter')); if (await p.$(k('felder-ende'))) break; }
    await p.waitForSelector(k('felder-ende'));
    ok((await p.$$('.ft-chip.falsch')).length > 0, w + ': falsch gesetzte Bausteine sind markiert');
    const nf = (await p.$$('.ft-fehler')).length; ok(nf > 0 && nf <= (await p.$$('.ft-chip.falsch')).length, w + ': Fehler sind je Baustein erklärt');
    await layout(p, w + ': Auswertung mit Erklärungen');
    // Gemischter Test führt zu Teil 2 (drei Sätze), wie in der Klausur
    await p.evaluate((id) => window.__kt.geh('test', { pid: id, reiter: 'ueben' }), pid);
    await p.waitForSelector(k('test-start'));
    ok(!!(await p.$(k('test-felder-hinweis'))), w + ': Hinweis auf drei Sätze im Feldermodell');
    await p.click(k('test-start')); await p.click(k('k-abgeben')); await p.click(k('k-abgeben-ja'));
    await p.click(k('teil-felder')); await p.waitForSelector(k('felder-tafel'));
    ok(true, w + ': nach dem Test geht es mit dem Feldermodell weiter');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Feldermodell-Trainer: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
