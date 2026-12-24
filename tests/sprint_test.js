// Begriffe-Sprint (ab 5.79): drei Runden Zuordnen auf Zeit, Fehlgriff kostet Zeit, Bestzeit, Lernstand unverändert, Teilen.
// Aufruf: node tests/sprint_test.js (Testseite auf Port 8770, siehe tests/start.sh)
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
    const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => !x.ohneKlausur).id);
    await p.evaluate((pid) => window.__kt.geh('pruefung', { pid, reiter: 'ueben' }), pid);
    await p.waitForSelector(k('sprint-start'));
    await layout(p, w + ': Prüfungsseite mit drei Knöpfen');
    await p.click(k('sprint-start')); await p.waitForSelector(k('sprint-los'));
    await layout(p, w + ': Start des Sprints');
    const vorher = await p.evaluate(() => JSON.stringify(window.__kt.S.prog.karten));
    await p.click(k('sprint-los')); await p.waitForSelector(k('sprint'));
    await layout(p, w + ': laufender Sprint');
    // ein Fehlgriff, dann alles richtig
    const r0 = await p.evaluate(() => window.__kt.S.sprint.runden[0]);
    await p.click(k('sl-' + r0[0])); await p.click(k('sr-' + r0[1]));
    ok(await p.evaluate(() => window.__kt.S.sprint.fehler === 1), w + ': Fehlgriff wird gezählt');
    await p.waitForFunction(() => !window.__kt.S.sprint.daneben);
    const runden = await p.evaluate(() => window.__kt.S.sprint.runden);
    for (const ids of runden) for (const id of ids) { await p.click(k('sl-' + id)); await p.click(k('sr-' + id)); }
    await p.waitForSelector(k('sprint-ende'));
    const T = await p.evaluate(() => { const T = window.__kt.S.sprint; return { zeit: T.zeit, rekord: T.rekord, xp: T.xp, falsch: T.falsch.length }; });
    ok(T.rekord && T.zeit >= 5000 && T.xp === 5 * runden.length && T.falsch === 1, w + ': Ergebnis mit Strafzeit, Bestzeit und XP (' + JSON.stringify(T) + ')');
    ok(await p.evaluate((pid) => JSON.parse(localStorage.getItem('kt-sprint'))[pid] > 0, pid), w + ': Bestzeit gespeichert');
    ok(await p.evaluate((v) => JSON.stringify(window.__kt.S.prog.karten) === v, vorher), w + ': Lernstand der Karten unverändert');
    ok(!!(await p.$(k('sprint-teilen'))), w + ': Knopf „Teilen“');
    await layout(p, w + ': Ergebnis des Sprints');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Begriffe-Sprint: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
