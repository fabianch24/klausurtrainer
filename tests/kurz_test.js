// „Kurz prüfen“ nach der Zusammenfassung (ab 7.6): Knopf unten, 5 Fragen ohne Karten, Überblick gilt als gelesen, danach zurück zur Vorlesung.
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
(async () => {
  const b = await chromium.launch(); const fehler = [];
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto('http://localhost:8770/'); await p.waitForTimeout(1200);
  const pruefe = (ok, text) => { if (!ok) fehler.push(text); console.log((ok ? 'ok ' : 'FEHLER ') + text); };
  const tippe = async (k) => { await p.locator(`[data-k="${k}"]`).first().click(); await p.waitForTimeout(700); };
  await tippe('p-fw1');
  await p.locator('[data-k^="vl-fw1"]').first().click(); await p.waitForTimeout(700);
  await p.locator('.lesen-karte').first().click(); await p.waitForTimeout(700);
  await tippe('kurz-pruefen');
  const L = await p.evaluate(() => { const L = window.__kt.S.lektion; return L && { n: L.queue.length, typen: L.queue.map((x) => x.typ), gelesen: Object.keys(window.__kt.S.prog.lekt).some((k) => k.endsWith('|ue')) }; });
  pruefe(L && L.n === 5, '5 Fragen starten');
  pruefe(L && !L.typen.includes('k'), 'keine Karteikarten dabei');
  pruefe(L && L.gelesen, 'Überblick gilt als gelesen');
  await p.goBack(); await p.waitForTimeout(900);
  pruefe(await p.evaluate(() => !window.__kt.S.lektion && window.__kt.S.ansicht.name === 'recap'), 'Zurück führt zur Zusammenfassung');
  // ab 7.7: das Ergebnis steht an der Vorlesung (Seite und Liste)
  await p.evaluate(() => { const S = window.__kt.S, E = S.einheiten[S.ansicht.mid].find((x) => x.nr === S.ansicht.nr), ids = [...E.fragen, ...E.aussagen];
    S.prog.fragen[ids[0]] = { n: 1, r: 1, l: 1, t: Date.now(), s: 1 }; S.prog.fragen[ids[1]] = { n: 1, r: 0, l: 0, t: Date.now(), s: 0 }; });
  await p.goBack(); await p.waitForTimeout(900);
  pruefe(/1 wackelt · 1 von \d+ sitzen/.test(await p.locator('[data-k="sitz"]').first().innerText()), 'Vorlesung zeigt, was sitzt');
  await p.goBack(); await p.waitForTimeout(900);
  pruefe(/1 wackelt/.test(await p.locator('[data-k="sitz"]').first().innerText()), 'Liste zeigt, was sitzt');
  pruefe(!fehler.length, 'keine Fehler ' + fehler.join(' | '));
  await b.close(); process.exit(fehler.length ? 1 : 0);
})();
