// Wissensleiter (ab 6.07): 10 Stufen, 50:50-Joker, erste falsche Antwort beendet, unter Stufe 5 zählt es nicht, Bestwert, richtige ändern den Lernstand nicht, die falsche kommt beim Wiederholen wieder.
// Aufruf: node tests/leiter_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
const stufe = (p) => p.evaluate(() => window.__kt.S.leiter.stufe);
async function richtig(p) { const s = await stufe(p); await p.click('.leiter-opt[data-r="1"]'); await p.waitForFunction((s) => !window.__kt.S.leiter || window.__kt.S.leiter.vorbei || window.__kt.S.leiter.stufe > s, s); }
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema] of [[360, 'light'], [390, 'dark'], [1280, 'light']]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 860 }, deviceScaleFactor: 1, colorScheme: schema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => x.id === 'bwa').id);
    await p.evaluate((pid) => window.__kt.geh('pruefung', { pid, reiter: 'ueben' }), pid);
    await p.waitForSelector(k('leiter-start'));
    await layout(p, w + ': Prüfungsseite mit vier Spielen');
    await p.click(k('leiter-start')); await p.waitForSelector(k('leiter-los'));
    await layout(p, w + ': Start der Wissensleiter');
    const vorher = await p.evaluate(() => JSON.stringify(window.__kt.S.prog.fragen));
    await p.click(k('leiter-los')); await p.waitForSelector(k('leiter'));
    await layout(p, w + ': Wissensleiter läuft');
    await p.click(k('leiter-joker'));
    ok(await p.evaluate(() => document.querySelectorAll('.leiter-opt.weg').length) === 2 && await p.isDisabled(k('leiter-joker')), w + ': 50:50 nimmt zwei falsche Antworten weg, nur einmal');
    for (let i = 0; i < 3; i++) await richtig(p);
    ok(await stufe(p) === 3, w + ': drei richtige, Stufe 3');
    await p.click('.leiter-opt:not([data-r="1"]):not(.weg)'); await p.waitForSelector(k('leiter-ende'));
    let T = await p.evaluate(() => { const T = window.__kt.S.leiter; return { e: T.ergebnis, xp: T.xp }; });
    ok(T.e === 0 && T.xp === 3, w + ': unter Stufe 5 abgestürzt: zählt 0, aber 3 XP (' + JSON.stringify(T) + ')');
    ok(!!(await p.$(k('leiter-loesung'))), w + ': richtige Lösung der verpassten Frage');
    await layout(p, w + ': Ende der Wissensleiter');
    // ganz hinauf
    await p.click(k('leiter-nochmal')); await p.waitForSelector(k('leiter'));
    for (let i = 0; i < 10; i++) await richtig(p);
    await p.waitForSelector(k('leiter-ende'));
    T = await p.evaluate(() => { const T = window.__kt.S.leiter; return { e: T.ergebnis, rekord: T.rekord, xp: T.xp }; });
    ok(T.e === 10 && T.rekord && T.xp === 10, w + ': ganz oben: 10, Bestwert, 10 XP');
    ok(/Ganz oben/.test(await p.textContent(k('leiter-ende'))), w + ': „Ganz oben!“');
    ok(await p.evaluate((pid) => JSON.parse(localStorage.getItem('kt-leiter'))[pid] === 10, pid), w + ': Bestwert gespeichert');
    ok(await p.evaluate((v) => JSON.stringify(window.__kt.S.prog.fragen) === v, vorher), w + ': Lernstand der Aufgaben unverändert');
    // ab 7.32: die falsche Frage wird offen (Wiederholen), die Stufe bleibt
    await p.click(k('leiter-nochmal')); await p.waitForSelector(k('leiter'));
    const id = await p.evaluate(() => { const S = window.__kt.S, id = S.leiter.ids[0]; S.prog.fragen[id] = { n: 1, r: 1, l: 1, t: Date.now(), s: 1 }; return id; });
    await p.click('.leiter-opt:not([data-r="1"]):not(.weg)'); await p.waitForSelector(k('leiter-ende'));
    const e = await p.evaluate((id) => window.__kt.S.prog.fragen[id], id);
    ok(e.l === 0 && e.s === 1 && e.n === 2, w + ': falsche Frage ist wieder offen, Stufe bleibt (' + JSON.stringify(e) + ')');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Wissensleiter: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
