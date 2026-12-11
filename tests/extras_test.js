// Kleine Extras (ab 5.76): Neu-Karte, Alles Fällige über alle Prüfungen, Wochenrückblick.
// Aufruf: node tests/extras_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const { chromium } = require('playwright');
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
    await ctx.addInitScript(() => { window.__kt_test = true; localStorage.removeItem('kt-neu'); });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('neu-karte'));
    await layout(p, w + ': Startseite mit Neu-Karte');
    await p.click(k('neu-weg'));
    ok(!(await p.$(k('neu-karte'))) && await p.evaluate(() => !!localStorage.getItem('kt-neu')), w + ': Neu-Karte lässt sich ausblenden und bleibt weg');
    // Fälliges in zwei Prüfungen: je 3 zuletzt falsche Aufgaben
    await p.evaluate(() => {
      const S = window.__kt.S, ps = S.index.pruefungen.filter((x) => !x.ohneKlausur).slice(0, 2), j = Date.now();
      for (const pr of ps) S.einheiten[pr.module[0]].flatMap((E) => E.fragen).slice(0, 3).forEach((id) => { S.prog.fragen[id] = { n: 1, r: 0, l: 0, s: 0, t: j }; });
      S.profil.tage[new Date(j - 7 * 86400000).toISOString().slice(0, 10)] = { t: { x: 40, l: 2, k: 10, f: 5 } };
      window.__kt.geh('start');
    });
    await p.waitForSelector(k('alles-faellig'));
    ok(/6/.test(await p.textContent(k('alles-faellig'))), w + ': Knopf „Alles Fällige mischen“ mit 6');
    await layout(p, w + ': Startseite mit „Alles Fällige“');
    await p.click(k('alles-faellig')); await p.waitForSelector('.spiel.lektion');
    const L = await p.evaluate(() => { const S = window.__kt.S; return { n: S.lektion.queue.length, mods: [...new Set(S.lektion.queue.map((x) => S.items[x.id].mid))].length }; });
    ok(L.n === 6 && L.mods === 2, w + ': Lektion mischt beide Prüfungen (' + JSON.stringify(L) + ')');
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.S.profil.tage[new Date().toISOString().slice(0, 10)] = { t: { x: 25, l: 1, k: 4, f: 3, z: 1500 } }; localStorage.setItem('kt-fokus-runden', JSON.stringify({ [new Date().toISOString().slice(0, 10)]: 2 })); window.__kt.geh('erfolge'); });
    await p.waitForSelector(k('wochenrueckblick'));
    const wr = await p.textContent(k('wochenrueckblick'));
    ok(/Diese Woche/.test(wr) && /Lektionen/.test(wr) && /Lernzeit25 min/.test(wr) && /Fokus-Runden2/.test(wr) && /[▲▼=]/.test(wr), w + ': Wochenrückblick mit Vergleich und Lernzeit (' + wr.replace(/\s+/g, ' ').slice(0, 140) + ')');
    await layout(p, w + ': Erfolge mit Wochenrückblick');
    // 5.98: Beste Lernzeit (Verlauf mit Morgen- und Abendlektionen)
    await p.evaluate(() => { const S = window.__kt.S, d = new Date(); d.setHours(9, 0, 0, 0); const m = d.getTime(); d.setHours(20); const a = d.getTime();
      S.prog.verlauf.unshift({ ts: m, datum: '11.12.2026', p: 'x', titel: 'T', modus: 'lektion', r: 12, n: 24, xp: 0 }, { ts: a, datum: '11.12.2026', p: 'x', titel: 'T', modus: 'lektion', r: 22, n: 25, xp: 0 }); window.__kt.render(); });
    await p.waitForSelector(k('lernzeit'));
    ok(/Am besten triffst du abends: 88 %/.test(await p.textContent(k('lernzeit'))), w + ': Beste Lernzeit abends mit 88 % (' + (await p.textContent(k('lernzeit'))).slice(0, 80) + ')');
    await layout(p, w + ': Erfolge mit bester Lernzeit');
    await p.evaluate(() => { window.__kt.S.prog.verlauf.splice(0, 2); });
    // Testverlauf
    const tpid = await p.evaluate(() => { const S = window.__kt.S, pr = S.index.pruefungen.find((x) => !x.ohneKlausur), j = Date.now();
      [40, 55, 72, 85].forEach((q, i) => S.prog.verlauf.unshift({ ts: j - (4 - i) * 86400000, datum: new Date(j - (4 - i) * 86400000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }), p: pr.id, titel: 'Test', modus: 'klausur', r: q, n: 100, g: 0, xp: 10 }));
      window.__kt.geh('test', { pid: pr.id }); return pr.id; });
    await p.waitForSelector(k('testverlauf'));
    const tv = await p.evaluate(() => ({ n: document.querySelectorAll('.tv-saeule').length, text: document.querySelector('[data-k="testverlauf"]').textContent }));
    ok(tv.n === 4 && /Bestwert 85 %/.test(tv.text) && /▲ 13/.test(tv.text), w + ': Testverlauf mit 4 Säulen, Bestwert und Trend (' + tv.text.slice(0, 60) + ')');
    await layout(p, w + ': Teststart mit Verlauf');
    // Überblick vorlesen (Sprachausgabe nachgebaut)
    await p.evaluate(() => { window.__gesprochen = []; let ende = null;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__gesprochen.push(u.text); ende = u; }, cancel() {}, getVoices() { return []; }, get speaking() { return false; } } });
      window.__fertig = () => ende && ende.onend && ende.onend();
      const S = window.__kt.S, m = Object.values(S.module).find((x) => x.vorlesungen.some((v) => v.recap && /:::/.test(v.recap))), v = m.vorlesungen.find((x) => x.recap && /:::/.test(x.recap)), pr = S.index.pruefungen.find((x) => x.module.includes(m.id));
      S.opt.mitlesen = false; window.__kt.geh('recap', { pid: pr.id, mid: m.id, nr: v.nr }); });
    await p.waitForSelector(k('recap-vorlesen'));
    await layout(p, w + ': Überblick mit „Vorlesen“');
    await p.click(k('recap-vorlesen'));
    const sp = await p.evaluate(() => ({ n: window.__gesprochen.length, text: window.__gesprochen.join(' '), knopf: document.querySelector('[data-k="recap-vorlesen"]').textContent }));
    ok(sp.n > 0 && !/:::|\(F\d/.test(sp.text) && /Stopp/.test(sp.knopf), w + ': Vorlesen spricht den Überblick ohne Grafikcode und Folienangaben, Knopf zeigt „Stopp“ (' + sp.n + ' Stücke)');
    await p.evaluate(() => window.__fertig());
    // Lückentext
    await p.click(k('luecken')); await p.waitForSelector('.luecken-an .recap-text strong');
    const lt = await p.evaluate(() => { const st = document.querySelector('.luecken-an .recap-text strong'); return { n: document.querySelectorAll('.luecken-an .recap-text strong').length, farbe: getComputedStyle(st).color }; });
    ok(lt.n > 0 && /rgba\(0, 0, 0, 0\)|transparent/.test(lt.farbe), w + ': Lückentext blendet die fetten Begriffe aus (' + JSON.stringify(lt) + ')');
    await p.click('.luecken-an .recap-text strong');
    ok(await p.evaluate(() => document.querySelectorAll('.luecken-an .recap-text strong.offen').length === 1), w + ': Antippen deckt einen Begriff auf');
    await p.click(k('luecken-alle'));
    ok(await p.evaluate(() => document.querySelectorAll('.luecken-an .recap-text strong:not(.offen)').length === 0), w + ': „Alle zeigen“ deckt alle auf');
    await layout(p, w + ': Überblick als Lückentext');
    await p.click(k('luecken'));
    ok(await p.evaluate(() => !document.querySelector('.luecken-an')), w + ': Lückentext lässt sich ausschalten');
    ok(/Vorlesen/.test(await p.textContent(k('recap-vorlesen'))), w + ': nach dem Ende steht wieder „Vorlesen“ da');
    // Tastenkürzel
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.geh('start'); });
    await p.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })));
    await p.waitForSelector('.tasten-hilfe');
    ok((await p.$$('.tasten-hilfe kbd')).length > 8, w + ': „?“ zeigt die Tastenkürzel');
    const th = await p.evaluate(ueberlauf, '.tasten-hilfe'); ok(!th.length, w + ': Tastenkürzel ohne Überlauf' + (th.length ? ': ' + th.slice(0, 2).join(' | ') : ''));
    await p.click(k('tasten-ok')); ok(!(await p.$('.tasten-hilfe')), w + ': Schließen');
    // Meilenstein der Klausurreife: erst merken, dann feiern
    const ms = await p.evaluate(() => { const S = window.__kt.S, pr = S.index.pruefungen.find((x) => !x.ohneKlausur); localStorage.setItem('kt-reife', '{}'); window.__kt.geh('pruefung', { pid: pr.id });
      const erst = JSON.parse(localStorage.getItem('kt-reife'))[pr.id]; for (const E of pr.module.flatMap((m) => S.einheiten[m])) for (const l of E.lektionen) S.prog.lekt[E.mid + '|' + E.nr + '|' + l.lid] = { t: Date.now() - 86400000, p: 90 }; window.__kt.render(); return { erst, nach: JSON.parse(localStorage.getItem('kt-reife'))[pr.id] }; });
    ok(ms.erst === 0 && ms.nach === 25, w + ': Reife wird beim ersten Mal nur gemerkt, danach gefeiert (' + JSON.stringify(ms) + ')');
    await p.waitForSelector('.toast', { timeout: 3000 });
    ok(/Klausurreife/.test(await p.textContent('.toast')), w + ': Hinweis zum Meilenstein');
    // Lernstand sichern
    await p.evaluate(() => window.__kt.geh('profil')); await p.waitForSelector(k('lernstand-sichern'));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click(k('lernstand-sichern'))]);
    const inhalt = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    ok(/^Klausurtrainer Lernstand \d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && inhalt.prog && inhalt.profil && inhalt.art === 'Lernstand', w + ': Lernstand als Datei (' + dl.suggestedFilename() + ')');
    await layout(p, w + ': Profil mit „Lernstand sichern“');
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Extras: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
