// Offene Fragen üben (ab 5.52): Antwort schreiben, die KI-Zentrale (nachgestellt) vergleicht mit Karteikarte und Folien.
// Aufruf: node tests/offen_test.js [bilderordner]   (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { einbauen } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/', OUT = process.argv[2];
let fehler = 0; const ok = (b, t) => { console.log((b ? 'OK   ' : 'FEHLER ') + t); if (!b) fehler++; };
function vorbereiten() {
  const S = window.__kt.S;
  S.cloud = S.cloud || { test: true }; S.uid = 'qa-konto';
  S.ki.status = { erlaubt: true, stufe: 'voll', uid: 'qa-konto', modi: ['schnell', 'gruendlich'], modelle: [] };
  window.__rufe = []; window.__antwort = 'teilweise';
  window.__kt_ruf = async (d) => {
    window.__rufe.push(d);
    if (d.was !== 'bewerten') throw { meldung: 'unerwartet: ' + d.was };
    if (window.__antwort === 'aus') throw { fehler: 'ausfall', meldung: 'Gerade antwortet kein Modell.', versucht: [] };
    return { ok: true, urteil: window.__antwort, richtig: ['Der Kern stimmt: Lernziele beschreiben, was Kinder am Ende können sollen.'], fehlt: ['Der Bezug zu einem der zehn Aspekte nach Spinner fehlt.'],
      falsch: ['Freudenbergs „Stolperkompetenz“ ist kein Aspekt nach Spinner.'], tipp: 'Nenne zuerst den Aspekt, dann ein Beispiel.', von: { id: 'groq-gpt', name: 'GPT-OSS 120B' }, stellen: [] };
  };
}
(async () => {
  const b = await chromium.launch();
  for (const [name, opts, thema] of [['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'light'], ['1280', { viewport: { width: 1280, height: 900 } }, 'dark']]) {
    const ctx = await b.newContext({ ...opts, colorScheme: thema }), p = await ctx.newPage(), seitenfehler = [];
    p.on('pageerror', (e) => seitenfehler.push(e.message));
    await ctx.addInitScript(() => { window.__kt_test = true; });
    await p.goto(URL); await p.waitForSelector('[data-k="weiter"]'); await einbauen(p);
    await p.evaluate(vorbereiten);
    await p.evaluate(() => window.__kt.geh('pruefung', { pid: 'fd1', reiter: 'ueben' }));
    await p.click('[data-k="offen-start"]'); await p.waitForSelector('[data-k="offen-frage"]');
    const karte = await p.evaluate(() => { const o = window.__kt.S.offeneFragen, d = window.__kt.S.items[o.id].d; const ohne = (x) => String(x).replace(/\*\*|\*|`/g, '');
      return { id: o.id, vorne: d.vorne, hinten: Array.isArray(d.hinten) ? d.hinten.join('; ') : d.hinten, vl: d.vl, vorneText: ohne(d.vorne), hintenText: ohne(Array.isArray(d.hinten) ? d.hinten[0] : d.hinten) }; });
    ok(/fd1-/.test(karte.id) && karte.hinten.length >= 40 && (await p.textContent('[data-k="offen-frage"]')).replace(/­|​/g, '').includes(karte.vorneText), name + ': Frage aus Karteikarten oder Übungsfragen der Prüfung, mit langer Antwort');
    ok(await p.evaluate(() => { const S = window.__kt.S, o = Object.values(S.items).filter((x) => x.typ === 'o'); return o.length >= 10 && o.every((x) => x.mid === 'fd1-lit' && x.d.folie > 0 && x.d.hinten.length >= 3); }), name + ': Übungsfragen zum Erklären sind geladen (mit Folie und Stichpunkten)');
    await p.click('[data-k="offen-pruefen"]');
    ok(/Schreib zuerst eine Antwort/.test(await p.textContent('[data-k="offen-fehler"]')) && await p.evaluate(() => window.__rufe.length) === 0, name + ': ohne Antwort keine Anfrage');
    await p.fill('[data-k="offen-antwort"]', 'Ein Lernziel sagt, was die Kinder am Ende können sollen.');
    await p.click('[data-k="offen-pruefen"]'); await p.waitForSelector('[data-k="offen-ergebnis"]');
    const ruf = await p.evaluate(() => window.__rufe[0]);
    ok(ruf && ruf.was === 'bewerten' && ruf.frage === karte.vorne && ruf.muster === karte.hinten && /Lernziel sagt/.test(ruf.antwort) && ruf.modul === 'fd1-lit' && ruf.vl === karte.vl,
      name + ': Anfrage mit Frage, Musterlösung, Antwort, Modul und Vorlesung');
    const erg = (await p.textContent('[data-k="offen-ergebnis"]')).replace(/­|​/g, '');
    ok(/Teilweise/.test(await p.textContent('[data-k="offen-urteil"]')) && /Der Kern stimmt/.test(erg) && /Spinner fehlt/.test(erg) && /Stolperkompetenz/.test(erg) && /Tipp:/.test(erg)
      && erg.includes(karte.hintenText.slice(0, 30)) && /Folie/.test(await p.textContent('[data-k="offen-muster"]')) && await p.isDisabled('[data-k="offen-antwort"]'),
      name + ': Urteil, Richtig, Es fehlt, Stimmt so nicht, Tipp und Musterlösung mit Folie');
    const r = await p.evaluate(() => ({ funde: window.__ueberlauf(), quer: document.documentElement.scrollWidth - innerWidth }));
    ok(!r.funde.length && r.quer <= 0, name + ': Layout ohne Überlauf' + (r.funde.length ? ': ' + r.funde.slice(0, 3).join(' | ') : ''));
    if (OUT) await p.screenshot({ path: OUT + '/offen-' + name + '-' + thema + '.png', fullPage: true });
    await p.click('[data-k="offen-weiter"]');
    const neu = await p.evaluate(() => window.__kt.S.offeneFragen.id);
    ok(neu !== karte.id && (await p.inputValue('[data-k="offen-antwort"]')) === '' && /1 Antwort geprüft, davon 0 vollständig/.test(await p.textContent('[data-k="offen-stand"]')), name + ': nächste Frage, Zähler');
    await p.evaluate(() => { window.__antwort = 'aus'; });
    await p.fill('[data-k="offen-antwort"]', 'Meine zweite Antwort'); await p.click('[data-k="offen-pruefen"]'); await p.waitForSelector('[data-k="offen-fehler"]');
    ok(/kein Modell/.test(await p.textContent('[data-k="offen-fehler"]')) && (await p.inputValue('[data-k="offen-antwort"]')) === 'Meine zweite Antwort' && await p.locator('[data-k="offen-ergebnis"]').count() === 0, name + ': Fehler der KI: Hinweis, Antwort bleibt');
    await p.evaluate(() => { window.__antwort = 'voll'; }); await p.click('[data-k="offen-pruefen"]'); await p.waitForSelector('[data-k="offen-ergebnis"]');
    ok(/Vollständig/.test(await p.textContent('[data-k="offen-urteil"]')) && /2 Antworten geprüft, davon 1 vollständig/.test(await p.textContent('[data-k="offen-stand"]')), name + ': zweiter Versuch, vollständig gezählt');
    await p.click('[data-k="offen-nochmal"]');
    ok(!(await p.isDisabled('[data-k="offen-antwort"]')) && await p.locator('[data-k="offen-ergebnis"]').count() === 0, name + ': „Nochmal antworten“ öffnet das Feld wieder');
    await p.evaluate(() => { window.__kt.S.ki.status = null; window.__kt.geh('pruefung', { pid: 'fd1', reiter: 'ueben' }); });
    await p.click('[data-k="offen-start"]'); await p.waitForSelector('[data-k="offen-zeigen"]');
    ok(await p.locator('[data-k="offen-pruefen"]').count() === 0, name + ': ohne KI-Zugang selbst vergleichen statt KI');
    await p.fill('[data-k="offen-antwort"]', 'Selbst'); await p.click('[data-k="offen-zeigen"]'); await p.waitForSelector('[data-k="offen-muster"]');
    await p.click('[data-k="offen-selbst-voll"]'); await p.waitForSelector('[data-k="offen-zeigen"]');
    ok(/1 Antwort eingeschätzt, davon 1 vollständig/.test(await p.textContent('[data-k="offen-stand"]')), name + ': Selbsteinschätzung wird gezählt');
    await p.evaluate(() => window.__kt.geh('test', { pid: 'fd1' })); await p.waitForSelector('[data-k="test-offen-hinweis"]');
    await p.click('[data-k="test-start"]'); await p.click('[data-k="k-abgeben"]'); await p.click('[data-k="k-abgeben-ja"]');
    await p.click('[data-k="teil-offen"]'); await p.waitForSelector('[data-k="offen-frage"]');
    ok(true, name + ': nach dem Literaturdidaktik-Test geht es mit offenen Fragen weiter');
    ok(!seitenfehler.length, name + ': keine Fehler auf der Seite (' + seitenfehler.join(' | ') + ')');
    await ctx.close();
  }
  await b.close();
  console.log(fehler ? `Offene Fragen: ${fehler} Prüfungen fehlgeschlagen.` : 'Offene Fragen: alle Prüfungen bestanden.');
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e.message.split('\n')[0]); process.exit(2); });
