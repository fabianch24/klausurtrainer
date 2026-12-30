// Klausurnahe Abstände (ab 5.94): Lange Abstände enden am Beginn des Endspurts, im Endspurt gelten die festen Abstände.
// Gemischter Test mit Zeit (ab 5.95): Zeitvorgabe wählbar, gemerkt je Prüfung.
// Aufruf: node tests/abstand_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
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
  // 7.23: Am selben Tag zählt ein richtiger Treffer nur einmal, „Sitzt“ erst nach zwei verschiedenen Tagen
  const z = await p.evaluate(() => {
    const K = window.__kt, S = K.S, TAG = 86400000;
    const id = S.einheiten['fw1-spr'].flatMap((E) => E.aussagen)[0], w = S.items[id].d.wahr;
    const antworten = (tag, richtig) => { window.__zeit = tag * TAG; S.lektion = null; K.zeigeAufgabe(id); document.querySelector('[data-k="' + ((richtig ? w : !w) ? 'wahr' : 'falsch') + '"]').click(); return S.prog.fragen[id].s; };
    delete S.prog.fragen[id];
    const out = { erst: antworten(0, true), gleich: antworten(0, true), morgen: antworten(1, true), falsch: antworten(1, false), neu: antworten(1, true) };
    S.prog.fragen[id] = { n: 3, r: 3, l: 1, s: 3, t: Date.now() }; out.alt = antworten(0, true); // alter Stand bleibt
    window.__zeit = 0; S.lektion = null; delete S.prog.fragen[id]; K.geh('start');
    return out;
  });
  ok(z.erst === 1 && z.gleich === 1 && z.morgen === 2 && z.falsch === 0 && z.neu === 1 && z.alt === 3, 'Je Tag zählt ein Treffer, falsch setzt zurück, alter Stand bleibt (' + JSON.stringify(z) + ')');
  // 5.95: Test mit Zeit
  const pid = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => !x.klausur).id);
  await p.evaluate((pid) => window.__kt.geh('test', { pid }), pid); await p.waitForSelector('[data-k="testzeit-0"]');
  ok(await p.getAttribute('[data-k="testzeit-0"]', 'aria-pressed') === 'true', 'Gemischter Test startet ohne Zeit');
  await p.click('[data-k="testzeit-20"]'); await p.waitForSelector('[data-k="testzeit-20"][aria-pressed="true"]');
  ok(/in 20 Minuten/.test(await p.textContent('#app')), 'Mit Wahl „20 Minuten“ steht die Zeit in der Beschreibung');
  await p.click('[data-k="test-start"]'); await p.waitForSelector('#timer');
  ok(/^(20:00|19:5\d)$/.test(await p.textContent('#timer')), 'Test läuft mit 20-Minuten-Uhr (' + await p.textContent('#timer') + ')');
  const ue = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x));
  ok(!ue.length, 'Test mit Uhr ohne Überlauf' + (ue.length ? ': ' + ue.slice(0, 2).join(' | ') : ''));
  // 5.99: Auswertung nach Vorlesung (einige richtig beantworten, dann abgeben)
  await p.evaluate(() => { const K = window.__kt.S.klausur; K.items.slice(0, 8).forEach((it) => { const x = window.__kt.S.items[it.id]; const d = x.d; if (x.typ === 'a') it.sel = [d.wahr ? 0 : 1]; else if (d.richtig) it.sel = d.richtig.slice(); }); });
  await p.click('[data-k="k-abgeben"]'); await p.click('[data-k="k-abgeben-ja"]'); await p.waitForSelector('[data-k="ergebnis"]');
  if (await p.locator('.levelup').count()) { await p.click('[data-k="levelup-ok"]'); }
  await p.waitForSelector('[data-k="test-vorlesungen"]');
  const tv = await p.evaluate(() => { const z = [...document.querySelectorAll('.tnv-zeile')]; const w = z.map((e) => e.querySelector('.tnv-wert').textContent.split('/').map(Number)); return { n: z.length, w, sum: w.reduce((a, x) => a + x[1], 0) }; });
  ok(tv.n >= 2 && tv.sum === 20 && tv.w.every((x, i) => !i || x[0] / x[1] >= tv.w[i - 1][0] / tv.w[i - 1][1]), 'Auswertung nach Vorlesung, schwächste zuerst, zusammen 20 Aufgaben (' + JSON.stringify(tv.w) + ')');
  const ue2 = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!ue2.length, 'Ergebnis mit Auswertung nach Vorlesung ohne Überlauf' + (ue2.length ? ': ' + ue2.slice(0, 2).join(' | ') : ''));
  // 7.17: von der Auswertung zur Zusammenfassung, und beim Fach bleibt stehen, was zu wiederholen ist
  await p.evaluate(() => { window.__erg = window.__kt.S.ergebnis; });
  ok(/Lies zuerst: /.test(await p.textContent('[data-k="tnv-rat"]')), 'Auswertung sagt, was zu wiederholen ist');
  await p.click('.tnv-lesen'); await p.waitForSelector('.recap-text');
  ok(true, 'Vorlesung in der Auswertung öffnet die Zusammenfassung');
  await p.evaluate((pid) => window.__kt.geh('pruefung', { pid }), pid); await p.waitForSelector('[data-k="wiederholen"]');
  const chips = await p.locator('[data-k="wiederholen"] .chip').count();
  ok(chips >= 1 && chips <= 3, 'Beim Fach steht „Wiederholen“ (' + chips + ' Vorlesungen)');
  const ueW = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!ueW.length, 'Fachseite mit Wiederholen ohne Überlauf' + (ueW.length ? ': ' + ueW.slice(0, 2).join(' | ') : ''));
  await p.click('[data-k="wiederholen"] .chip'); await p.waitForSelector('.recap-text');
  ok(true, 'Chip öffnet die Zusammenfassung');
  await p.evaluate(() => { window.__kt.S.ergebnis = window.__erg; window.__kt.render(); }); await p.waitForSelector('.tnv-zeile .knopf');
  const erste = tv.w[0][1] - tv.w[0][0];
  await p.click('.tnv-zeile .knopf'); await p.waitForSelector('.spiel.lektion');
  ok(await p.evaluate(() => window.__kt.S.lektion.queue.length) === erste, '„Üben“ startet genau die Fehler dieser Vorlesung (' + erste + ')');
  // 6.06: Anki-Export
  const anki = await p.evaluate(() => { const pr = window.__kt.S.index.pruefungen.find((x) => x.id === 'fw1'); return window.__ktAnki(pr.id); });
  const az = anki.trim().split('\n'), daten = az.filter((z) => !z.startsWith('#'));
  ok(az[0] === '#separator:tab' && daten.length > 100 && daten.every((z) => z.split('\t').length === 3) && !/\*\*/.test(anki) && /<b>/.test(anki), 'Anki-Datei: Kopfzeilen, ' + daten.length + ' Zeilen mit je 3 Feldern, Fettdruck als HTML');
  // 6.08: Bogen zum Ausdrucken
  await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.S.ergebnis = null; window.__kt.S.klausur = null; window.__kt.geh('test', { pid: 'fd1' }); });
  await p.waitForSelector('[data-k="test-druck"]'); await p.click('[data-k="test-druck"]'); await p.waitForSelector('[data-k="druck"]');
  const dr = await p.evaluate(() => ({ n: document.querySelectorAll('.druck-aufgabe').length, l: document.querySelectorAll('.druck-schluessel li').length, box: document.querySelectorAll('.druck-box').length }));
  // 3 Aufgaben je Vorlesung: kommen neue Vorlesungen dazu, wächst die Probeklausur mit
  const soll = await p.evaluate(() => window.__kt.S.index.pruefungen.find((x) => x.id === 'fd1').klausur.abschnitte.reduce((a, t) => a + t.fragen + t.gruppen, 0));
  ok(soll >= 30 && dr.n === soll && dr.l === soll && dr.box >= 40, 'Druckbogen mit ' + soll + ' Aufgaben, Kästchen und Lösungsschlüssel (' + JSON.stringify(dr) + ')');
  const ue3 = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!ue3.length, 'Druckbogen ohne Überlauf' + (ue3.length ? ': ' + ue3.slice(0, 2).join(' | ') : ''));
  const ersteFrage = await p.evaluate(() => document.querySelector('.druck-frage').textContent);
  await p.evaluate(() => window.__kt.render());
  ok(await p.evaluate(() => document.querySelector('.druck-frage').textContent) === ersteFrage, 'Beim Neuzeichnen bleiben die Aufgaben gleich');
  await p.emulateMedia({ media: 'print' });
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.druck-loesung')).breakBefore === 'page' && getComputedStyle(document.querySelector('[data-k="druck-drucken"]').parentElement).display === 'none'), 'Im Druck: Lösung auf neuer Seite, Knöpfe ausgeblendet');
  await p.emulateMedia({ media: 'screen' });
  ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Klausurnahe Abstände: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
