// Blitzrunde (ab 5.75): Start, Antworten, Strafe, Ende mit Bestwert und Fehlerliste; richtige ändern den Lernstand nicht, falsche kommen beim Wiederholen wieder.
// Aufruf: node tests/blitz_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
const wahrheit = (p) => p.evaluate(() => { const B = window.__kt.S.blitz; return window.__kt.S.items[B.pool[B.idx % B.pool.length]].d.wahr; });
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema] of [[360, 'light'], [390, 'dark'], [1280, 'light']]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 800 }, deviceScaleFactor: 1, colorScheme: schema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => !x.ohneKlausur).id);
    await p.evaluate((pid) => window.__kt.geh('pruefung', { pid, reiter: 'ueben' }), pid);
    await p.waitForSelector(k('blitz-start'));
    await layout(p, w + ': Prüfungsseite mit Lernzettel und Blitzrunde');
    await p.click(k('blitz-start')); await p.waitForSelector(k('blitz-los'));
    await layout(p, w + ': Start der Blitzrunde');
    await p.click(k('blitz-los')); await p.waitForSelector(k('blitz-aussage'));
    await layout(p, w + ': laufende Blitzrunde');
    const vorher = await p.evaluate(() => JSON.stringify(window.__kt.S.prog.fragen));
    for (let i = 0; i < 6; i++) await p.click(k((await wahrheit(p)) ? 'blitz-wahr' : 'blitz-falsch'));
    let B = await p.evaluate(() => { const B = window.__kt.S.blitz; return { punkte: B.punkte, folge: B.folge, richtig: B.richtig }; });
    ok(B.richtig === 6 && B.punkte === 8 && B.folge === 6, w + ': 6 richtig, ab der fünften doppelt (' + JSON.stringify(B) + ')');
    ok(/×2/.test(await p.textContent(k('blitz'))), w + ': Anzeige „in Folge · ×2“');
    const endeVor = await p.evaluate(() => window.__kt.S.blitz.ende);
    await p.keyboard.press((await wahrheit(p)) ? 'ArrowLeft' : 'ArrowRight');
    B = await p.evaluate(() => { const B = window.__kt.S.blitz; return { falsch: B.falsch, folge: B.folge, fehler: B.fehler.length, ende: B.ende }; });
    ok(B.falsch === 1 && B.folge === 0 && B.fehler === 1 && Math.abs(endeVor - B.ende - 3000) < 5, w + ': Fehler per Tastatur kostet 3 Sekunden und die Serie (' + JSON.stringify(B) + ')');
    await p.evaluate(() => { window.__kt.S.blitz.ende = Date.now() + 300; });
    await p.waitForSelector(k('blitz-ende'), { timeout: 5000 });
    const end = await p.textContent(k('blitz-ende'));
    ok(/Neuer Bestwert/.test(end) && /8 Punkte/.test(end) && /\+6 XP/.test(end), w + ': Ergebnis mit Bestwert, Punkten und XP (' + end.replace(/\s+/g, ' ').slice(0, 90) + ')');
    ok(await p.evaluate((pid) => JSON.parse(localStorage.getItem('kt-blitz'))[pid] === 8, pid), w + ': Bestwert gespeichert');
    ok(await p.evaluate((v) => JSON.stringify(window.__kt.S.prog.fragen) === v, vorher), w + ': Lernstand der Aussagen unverändert');
    ok(await p.evaluate(() => document.querySelectorAll('.blitz-ende ~ section .blatt').length) === 1, w + ': Fehlerliste mit der falschen Aussage');
    await layout(p, w + ': Ergebnis der Blitzrunde');
    await p.click(k('blitz-fehler-ueben')); await p.waitForSelector('.spiel.lektion');
    ok(await p.evaluate(() => window.__kt.S.lektion.queue.length === 1), w + ': „Fehler gründlich üben“ startet eine Lektion mit dem Fehler');
    // Stempel „Blitzmerker“ ab 20 Punkten
    await p.evaluate((pid) => { localStorage.setItem('kt-blitz', JSON.stringify({ [pid]: 0 })); delete window.__kt.S.profil.abz.blitz20; window.__kt.S.blitz = null; window.__kt.S.lektion = null; window.__kt.geh('blitz', { pid }); }, pid);
    await p.click(k('blitz-los')); await p.waitForSelector(k('blitz-aussage'));
    for (let i = 0; i < 12; i++) await p.click(k((await wahrheit(p)) ? 'blitz-wahr' : 'blitz-falsch'));
    await p.evaluate(() => { window.__kt.S.blitz.ende = Date.now() + 200; });
    await p.waitForSelector(k('spiel-stempel'), { timeout: 5000 });
    ok(/Blitzmerker/.test(await p.textContent(k('spiel-stempel'))) && await p.evaluate(() => !!window.__kt.S.profil.abz.blitz20), w + ': Stempel „Blitzmerker“ bei 20 Punkten');
    // ab 7.32: falsch im Spiel wird offen (Wiederholen), die Stufe bleibt
    await p.evaluate((pid) => { window.__kt.S.blitz = null; window.__kt.geh('blitz', { pid }); }, pid);
    await p.click(k('blitz-los')); await p.waitForSelector(k('blitz-aussage'));
    const id = await p.evaluate(() => { const S = window.__kt.S, id = S.blitz.pool[S.blitz.idx]; S.prog.fragen[id] = { n: 2, r: 2, l: 1, t: Date.now(), s: 2, w: 1 }; return id; });
    await p.click(k((await wahrheit(p)) ? 'blitz-falsch' : 'blitz-wahr'));
    const e = await p.evaluate((id) => window.__kt.S.prog.fragen[id], id);
    ok(e.l === 0 && e.s === 2 && e.n === 3 && e.r === 2 && !e.w, w + ': falsche Aussage ist wieder offen, Stufe bleibt (' + JSON.stringify(e) + ')');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Blitzrunde: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
