// Klausurnahe Abstände (ab 5.94): Lange Abstände enden am Beginn des Endspurts, im Endspurt gelten die festen Abstände.
// Gemischter Test mit Zeit (ab 5.95): Zeitvorgabe wählbar, gemerkt je Prüfung.
// Aufruf: node tests/abstand_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const { chromium } = require('playwright');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(() => { window.__kt_test = true; });
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto(URL); await p.waitForSelector('[data-k="weiter"]');
  const r = await p.evaluate(() => {
    const K = window.__kt, S = K.S, TAG = 86400000;
    const pr = S.index.pruefungen.find((x) => !x.ohneKlausur && x.datum > new Date().toISOString().slice(0, 10));
    const bis = Math.round((new Date(pr.datum + 'T12:00:00') - Date.now()) / TAG); // Tage bis zur Klausur (ungefähr)
    const kid = S.einheiten[pr.module[0]].flatMap((E) => E.karten)[0], fid = S.einheiten[pr.module[0]].flatMap((E) => E.fragen)[0];
    const jetzt = Date.now();
    S.prog.karten[kid] = { s: 6, n: 5, f: 0, t: jetzt }; // 60 Tage Abstand
    S.prog.fragen[fid] = { n: 6, r: 6, l: 1, s: 5, t: jetzt }; // 35 Tage Abstand
    const faellig = (tage) => { window.__zeit = tage * TAG; const st = K.standPruefung(pr); window.__zeit = 0; return { k: st.kFaellig.includes(kid), f: st.fFaellig.includes(fid) }; };
    const out = { bis, vorGrenze: faellig(bis - 6), ab: faellig(bis - 4), f34: faellig(34), f35: faellig(35) };
    // im Endspurt gelernt: feste Abstände
    S.prog.karten[kid] = { s: 2, n: 5, f: 0, t: jetzt + (bis - 3) * TAG };
    window.__zeit = (bis - 3) * TAG; out.end1 = K.standPruefung(pr).kFaellig.includes(kid); window.__zeit = (bis - 0) * TAG; out.end3 = K.standPruefung(pr).kFaellig.includes(kid); window.__zeit = 0;
    return out;
  });
  ok(r.bis > 40, 'Klausur liegt weit genug in der Zukunft (' + r.bis + ' Tage)');
  ok(!r.vorGrenze.k && r.ab.k, 'Karte mit 60 Tagen Abstand wird zum Endspurt fällig, nicht erst nach der Klausur (' + JSON.stringify(r) + ')');
  ok(!r.f34.f && r.f35.f, 'Aufgabe mit 35 Tagen Abstand bleibt bei 35 Tagen, wenn das vor dem Endspurt liegt');
  ok(!r.end1 && r.end3, 'Im Endspurt gelernt: feste Abstände (3 Tage)');
  // 5.95: Test mit Zeit
  const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => !x.klausur && !x.ohneKlausur).id);
  await p.evaluate((pid) => window.__kt.geh('test', { pid }), pid); await p.waitForSelector('[data-k="testzeit-0"]');
  ok(await p.getAttribute('[data-k="testzeit-0"]', 'aria-pressed') === 'true', 'Gemischter Test startet ohne Zeit');
  await p.click('[data-k="testzeit-20"]'); await p.waitForSelector('[data-k="testzeit-20"][aria-pressed="true"]');
  ok(/in 20 Minuten/.test(await p.textContent('#app')), 'Mit Wahl „20 Minuten“ steht die Zeit in der Beschreibung');
  await p.click('[data-k="test-start"]'); await p.waitForSelector('#timer');
  ok(/^(20:00|19:5\d)$/.test(await p.textContent('#timer')), 'Test läuft mit 20-Minuten-Uhr (' + await p.textContent('#timer') + ')');
  const { ueberlauf } = require('./layout'); const ue = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x));
  ok(!ue.length, 'Test mit Uhr ohne Überlauf' + (ue.length ? ': ' + ue.slice(0, 2).join(' | ') : ''));
  ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Klausurnahe Abstände: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
