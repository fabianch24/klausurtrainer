// Praktischer (ab 5.38): „Verklickt“ nimmt eine falsche Antwort einmal zurück, „Melden“ nimmt falsche oder unklare Aufgaben
// aus dem Lernen, die Liste im Profil bringt sie zurück. Aufruf: node tests/praktisch_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const passt = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.spiel-fuss button, .nachfrage, .melde-eintrag button')].every((e) => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= -1 && r.right <= innerWidth + 1); }));
(async () => {
  const b = await chromium.launch();
  for (const breite of [360, 1280]) {
    const ctx = await b.newContext({ viewport: { width: breite, height: 800 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    const id = await p.evaluate(() => Object.entries(window.__kt.S.items).find(([, x]) => x.typ === 'f' && !x.d.mehrfach && x.d.antworten.length >= 3)[0]);
    await p.evaluate((id) => window.__kt.zeigeAufgabe(id), id);
    await p.waitForSelector('.spiel.lektion');
    if (await p.$(k('zeigen'))) await p.click(k('zeigen'));
    await p.click('.opt:not([data-r="1"])'); await p.click(k('pruefen'));
    await p.waitForSelector(k('verklickt'));
    ok(await passt(p), breite + ' px: Rückmeldung mit „Verklickt“ und „Melden“ passt in die Breite');
    ok(await p.evaluate((id) => !!window.__kt.S.prog.fragen[id], id), breite + ' px: falsche Antwort ist gebucht');
    await p.click(k('verklickt'));
    const nach = await p.evaluate((id) => ({ fb: !!document.querySelector('[data-k="fb"]'), stand: window.__kt.S.prog.fragen[id] || null, gew: document.querySelectorAll('.opt.gew').length }), id);
    ok(!nach.fb && !nach.stand && nach.gew === 0, breite + ' px: „Verklickt“ nimmt die Antwort zurück, die Frage steht neu da (' + JSON.stringify(nach) + ')');
    await p.click('.opt:not([data-r="1"])'); await p.click(k('pruefen')); await p.waitForSelector(k('fb'));
    ok(!(await p.$(k('verklickt'))), breite + ' px: „Verklickt“ geht nur einmal je Aufgabe');
    await p.click(k('l-mehr')); await p.click(k('melden')); await p.waitForSelector(k('melden-falsch'));
    ok(await passt(p), breite + ' px: Auswahl „Was stimmt nicht?“ passt in die Breite');
    await p.click(k('melden-falsch'));
    await p.waitForFunction(() => !document.querySelector('[data-k="melden-falsch"]'));
    const m = await p.evaluate((id) => window.__kt.S.prog.meldungen[id], id);
    ok(m && m.g === 'falsch' && !m.weg && m.x, breite + ' px: Meldung mit Grund und Text gespeichert');
    ok(await p.evaluate((id) => !!(JSON.parse(localStorage.getItem('kt-prog') || '{}').meldungen || {})[id], id), breite + ' px: Meldung im Browser gesichert');
    const raus = await p.evaluate((id) => { const S = window.__kt.S; for (const es of Object.values(S.einheiten)) for (const E of es) for (const l of E.lektionen) if ((l.ids || []).includes(id)) return !window.__kt.lektionSchritte(l).some((s) => s.id === id); return null; }, id);
    ok(raus === true, breite + ' px: gemeldete Aufgabe kommt in ihrer Lektion nicht mehr dran');
    const pr = await p.evaluate((id) => { const S = window.__kt.S, pq = S.index.pruefungen.find((x) => (x.module || []).includes(S.items[id].mid)); const st = window.__kt.standPruefung(pq); return !st.fOffen.includes(id) && !st.fFaellig.includes(id); }, id);
    ok(pr, breite + ' px: gemeldete Aufgabe zählt nicht als offen oder fällig');
    // Karteikarte: Melden steht im Menü
    const karte = await p.evaluate(() => Object.entries(window.__kt.S.items).find(([, x]) => x.typ === 'k')[0]);
    await p.evaluate((id) => window.__kt.zeigeAufgabe(id), karte); await p.waitForSelector(k('aufdecken')); await p.click(k('aufdecken'));
    ok(!!(await p.$(k('l-mehr'))) && !!(await p.$(k('r2'))) && await passt(p), breite + ' px: Karteikarte mit Menü und Bewertung');
    // Profil: Liste und Zurücknehmen
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.S.ergebnis = null; window.__kt.geh('profil'); });
    await p.waitForSelector(k('meldungen'));
    ok(/Gemeldete Aufgaben\s*1/.test(await p.textContent(k('meldungen'))), breite + ' px: Profil zeigt „Gemeldete Aufgaben · 1“');
    await p.click(k('meldungen')); await p.click(k('mehr-meldung-' + id)); await p.waitForSelector(k('meldung-weg-' + id));
    ok(await passt(p), breite + ' px: Liste der Meldungen passt in die Breite');
    await p.click(k('meldung-weg-' + id));
    await p.waitForFunction(() => !document.querySelector('[data-k="meldungen"]'));
    ok(await p.evaluate((id) => window.__kt.S.prog.meldungen[id].weg === true, id), breite + ' px: „Zurücknehmen“ bringt die Aufgabe zurück');
    ok(!fehler.length, breite + ' px: keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Praktisch: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
