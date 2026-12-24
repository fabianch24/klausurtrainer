// Frage des Tages (ab 5.96): Aussage auf der Startseite, Antwort mit Erklärung, XP nur bei richtig, Lernstand unverändert, ein Mal pro Tag.
// Aufruf: node tests/tagesfrage_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema, richtig] of [[360, 'light', true], [390, 'dark', false], [1280, 'light', true]]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 860 }, deviceScaleFactor: 1, colorScheme: schema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('tagesfrage-auf'));
    await layout(p, w + ': Startseite mit Frage des Tages');
    await p.click(k('tagesfrage-auf')); await p.waitForSelector(k('tagesfrage')); await layout(p, w + ': Frage des Tages im Blatt');
    const vorher = await p.evaluate(() => ({ prog: JSON.stringify(window.__kt.S.prog.fragen), xp: Object.values(window.__kt.S.profil.tage).reduce((a, t) => a + Object.values(t).reduce((b, e) => b + (e.x || 0), 0), 0) }));
    // die richtige Antwort aus den Daten (nur im Test)
    const loesung = await p.evaluate(() => { const t = document.querySelector('[data-k="tagesfrage"] .tf-text').textContent.trim(); const it = Object.values(window.__kt.S.items).find((x) => x.typ === 'a' && x.d.text.replace(/[*_`]/g, '').trim().startsWith(t.slice(0, 30))); return it ? !!it.d.wahr : null; });
    ok(loesung !== null, w + ': Aussage gefunden');
    await p.click(k((richtig ? loesung : !loesung) ? 'tf-wahr' : 'tf-falsch'));
    await p.waitForSelector('.tf-urteil');
    const nach = await p.evaluate(() => ({ prog: JSON.stringify(window.__kt.S.prog.fragen), xp: Object.values(window.__kt.S.profil.tage).reduce((a, t) => a + Object.values(t).reduce((b, e) => b + (e.x || 0), 0), 0) }));
    ok(nach.xp - vorher.xp === (richtig ? 5 : 0), w + ': ' + (richtig ? 'richtig gibt 5 XP' : 'falsch gibt keine XP') + ' (' + (nach.xp - vorher.xp) + ')');
    ok(nach.prog === vorher.prog, w + ': Lernstand unverändert');
    ok(new RegExp(richtig ? 'Richtig' : 'Leider nicht').test(await p.textContent(k('tagesfrage'))), w + ': Urteil mit Erklärung');
    await layout(p, w + ': Frage des Tages beantwortet');
    await p.reload(); await p.waitForSelector(k('weiter'));
    ok(!(await p.$(k('tagesfrage-auf'))), w + ': nach dem Neuladen bleibt sie beantwortet');
    await p.evaluate(() => { window.__zeit = 86400000; window.__kt.render(); });
    ok(!!(await p.$(k('tagesfrage-auf'))), w + ': am nächsten Tag eine neue Frage');
    // 6.03: Klausurtag (Zeit bis zum Vortag der ersten Klausur vorspulen)
    const bis = await p.evaluate(() => { const pr = window.__kt.S.index.pruefungen.filter((x) => !x.ohneKlausur).sort((a, b) => a.datum.localeCompare(b.datum))[0]; return Math.round((new Date(pr.datum + 'T12:00:00') - Date.now()) / 86400000); });
    await p.evaluate((t) => { window.__zeit = (t - 1) * 86400000; window.__kt.geh('start'); }, bis);
    await p.waitForSelector(k('klausurtag'));
    ok(/Morgen ist Klausur/.test(await p.textContent(k('klausurtag'))) && !!(await p.$(k('ktag-lernzettel'))), w + ': am Vortag oben „Morgen ist Klausur“ mit Lernzettel');
    await layout(p, w + ': Startseite am Vortag der Klausur');
    await p.evaluate((t) => { window.__zeit = t * 86400000; window.__kt.render(); }, bis);
    ok(/Heute ist Klausur/.test(await p.textContent(k('klausurtag'))), w + ': am Klausurtag „Heute ist Klausur“');
    await p.evaluate(() => { window.__zeit = 0; window.__kt.render(); });
    ok(!(await p.$(k('klausurtag'))), w + ': sonst keine Klausurtag-Karte');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Frage des Tages: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
