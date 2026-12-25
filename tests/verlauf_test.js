// Verlauf und Ruhe wie in einer App (ab 7.2, src/app/67-verlauf.js): Zurückwischen landet auf der vorigen Seite an derselben Stelle,
// der Verlauf wächst nicht durch Reiter, Lektion und Test lassen sich fortsetzen, Neuzeichnen im Hintergrund verschiebt nichts.
// Aufruf: node tests/verlauf_test.js (Testseite auf Port 8770, siehe tests/start.sh). history.back() steht für die Wischgeste des iPhones.
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
(async () => {
  const b = await chromium.launch();
  // Eigenes Profil statt Privatfenster: WebKit vergisst den Gerätespeicher (Cache) im Privatfenster bei jedem Neuladen
  const ctx = await chromium.launchPersistentContext(require('fs').mkdtempSync(require('os').tmpdir() + '/kt-'), { viewport: { width: 390, height: 700 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    window.__kt_test = true; window.__kt_vt = true; window.__vt = 0; window.__push = [];
    const vt = Document.prototype.startViewTransition; if (vt) Document.prototype.startViewTransition = function (f) { window.__vt++; return vt.call(this, f); };
    const push = history.pushState; history.pushState = function (...a) { window.__push.push(!!(window.event && /click|pointer|touch/.test(window.event.type))); return push.apply(this, a); };
  });
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  const y = () => p.evaluate(() => Math.round(scrollY)), name = () => p.evaluate(() => window.__kt.S.ansicht.name);
  const ruhe = () => p.waitForTimeout(500);
  // Wischen: popstate zeichnet sofort, ohne Zwischenbild an falscher Stelle. Gemessen wird in jedem Bild (requestAnimationFrame).
  const wischen = async () => { const r = await p.evaluate(async () => {
    const vt = window.__vt, bilder = []; let an = true; const mess = () => { bilder.push(window.__kt.S.ansicht.name + '@' + Math.round(scrollY)); if (an) requestAnimationFrame(mess); };
    requestAnimationFrame(mess); history.back(); await new Promise((r) => setTimeout(r, 450)); an = false; return { vt: window.__vt - vt, bilder: bilder.filter((x, i) => x !== bilder[i - 1]) }; });
    return r; };
  const tippe = async (sel) => { await p.waitForSelector(sel); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(60); const s = await y(); await p.tap(sel); await ruhe(); return s; };
  await p.goto(URL); await p.waitForSelector(k('weiter')); await ruhe();
  const laenge0 = await p.evaluate(() => history.length);

  // Lernen -> Fach -> Vorlesung und zweimal zurückwischen
  const y1 = await tippe(k('p-fw1')); const y2 = await tippe(k('vl-fw1-spr-4')); await p.waitForSelector('.vkopf');
  ok(y2 > 0 && await y() === 0, 'Neue Seite beginnt oben (vorher bei ' + y2 + ')');
  let w = await wischen();
  ok(await name() === 'pruefung' && await y() === y2 && !w.vt && w.bilder.length <= 2, 'Zurückwischen: Fach an derselben Stelle, ohne zweite Bewegung und ohne Sprung (' + w.bilder.join(' > ') + ')');
  w = await wischen();
  ok(await name() === 'start' && await y() === y1 && !w.vt && w.bilder.length <= 2, 'Zweimal hintereinander wischen: Lernen an derselben Stelle (' + w.bilder.join(' > ') + ')');
  ok(await p.evaluate(() => window.__push.length === 2 && window.__push.every(Boolean)), 'Verlauf entsteht nur direkt beim Tippen (sonst überspringt ihn das iPhone)');
  await p.evaluate(() => history.forward()); await ruhe(); ok(await name() === 'pruefung', 'Vorwärtswischen öffnet die Seite wieder');

  // Zurück-Knopf nennt die vorige Seite und führt genau dorthin
  await tippe(k('nav-start')); ok(await name() === 'start' && await p.evaluate(() => history.state.kt === 0), 'Reiter führt an den Anfang des Verlaufs');
  const y3 = await tippe('.lernweg [data-k^="vl-"], [data-k^="vl-"]'); await p.waitForSelector('.vkopf');
  ok((await p.textContent('#kopf .zurueck')).trim() === 'Lernen', 'Zurück-Knopf nennt die vorige Seite (' + (await p.textContent('#kopf .zurueck')).trim() + ')');
  await p.tap('#kopf .zurueck'); await ruhe(); ok(await name() === 'start' && await y() === y3, 'Zurück-Knopf: dieselbe Seite, dieselbe Stelle');
  for (const r of ['erfolge', 'start', 'erfolge', 'start']) { await p.tap(k('nav-' + r)); await ruhe(); }
  ok(await p.evaluate(() => history.state.kt === 0) && await p.evaluate(() => history.length) <= laenge0 + 2, 'Reiter wechseln verlängert den Verlauf nicht');

  // Lektion: hinauswischen, fortsetzen, wieder hinaus
  await tippe(k('p-fw1')); await tippe(k('vl-fw1-spr-1')); const y4 = await tippe(k('st-fw1-spr-1-f1')); await p.waitForSelector('.spiel.lektion');
  await wischen(); ok(await name() === 'vorlesung' && !(await p.$('.spiel.lektion')) && await y() === y4, 'Aus der Lektion wischen: Vorlesung an derselben Stelle');
  await p.tap(k('toast-los')); await p.waitForSelector('.spiel.lektion'); await ruhe(); ok(true, '„Weitermachen“ holt die Lektion zurück');
  await p.tap(k('l-zu')); await p.tap(k('l-zu-ja')); await p.waitForSelector('.vkopf'); await ruhe();
  ok(await p.evaluate(() => history.state.kt === 2) && await y() === y4, 'Beenden: Verlauf steht wieder auf der Vorlesung');
  w = await wischen(); ok(await name() === 'pruefung', 'danach führt Wischen zum Fach');

  // Test: hinauswischen pausiert
  await p.tap(k('fr-ueben')); await tippe(k('test')); await p.waitForSelector(k('test-start')).catch(() => {});
  const start = await p.evaluate(() => { const b = [...document.querySelectorAll('#app .knopf')].find((x) => /start|los/i.test(x.textContent)); b && b.setAttribute('data-t', 'los'); return !!b; });
  if (start) { await p.tap('[data-t="los"]'); await ruhe(); }
  ok(await p.evaluate(() => !!window.__kt.S.klausur), 'Test läuft');
  await wischen(); ok(await p.evaluate(() => !window.__kt.S.klausur && !!localStorage.getItem('kt-aktiv')) && await name() === 'test', 'Aus dem Test wischen: pausiert und gespeichert');
  await wischen(); ok(await name() === 'pruefung' && await p.$('[data-k="fr-ueben"][aria-selected="true"]'), 'Fach zeigt wieder den Bereich „Üben“');

  // Blatt: Wischen schließt nur das Blatt, danach geht es normal zurück
  await p.tap(k('fach-mehr')); await p.tap(k('infos')); await p.waitForSelector('.unten'); await ruhe();
  await wischen(); ok(!(await p.$('.unten')) && await name() === 'pruefung', 'Wischen schließt das Blatt');
  await p.tap(k('fach-mehr')); await p.tap(k('infos')); await p.waitForSelector('.unten'); await ruhe(); await p.tap(k('blatt-zu')); await ruhe();
  ok(await p.evaluate(() => history.state.kt === 1), 'Blatt mit dem Knopf schließen räumt den Verlauf auf');

  // Neuzeichnen im Hintergrund: Über der Stelle kommt etwas dazu, das Bild bleibt stehen
  await tippe(k('nav-start')); await p.evaluate(() => scrollTo(0, 420)); await p.waitForTimeout(250);
  const halt = await p.evaluate(async () => {
    const S = window.__kt.S, el = [...document.querySelectorAll('#app [data-k]')].find((x) => { const r = x.getBoundingClientRect(); return r.top > 80 && r.height && r.height < 300; }), key = el.dataset.k, vor = el.getBoundingClientRect().top;
    S.speicherFehler = 'test, damit oben eine Zeile dazukommt'; document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 400));
    const neu = document.querySelector('#app [data-k="' + key + '"]'), r = { key, um: Math.round(neu.getBoundingClientRect().top - vor), da: /Speichern online/.test(document.getElementById('app').textContent), neu: neu !== el }; S.speicherFehler = null; return r; });
  ok(halt.da && halt.neu && Math.abs(halt.um) <= 1, 'Neuzeichnen im Hintergrund verschiebt nichts ' + JSON.stringify(halt));

  // Neustart: dieselbe Seite, dieselbe Stelle, Daten vom Gerät
  await p.evaluate(() => scrollTo(0, 300)); await p.waitForTimeout(200); const y5 = await y();
  let netz = 0; await p.route('**/fragen/*.json*', async (r) => { netz++; await new Promise((x) => setTimeout(x, 1500)); await r.continue().catch(() => {}); });
  const t0 = Date.now(); await p.reload(); await p.waitForSelector(k('weiter')); const dauer = Date.now() - t0;
  ok(dauer < 1400 && await y() === y5, 'Neustart ohne Warten aufs Netz an derselben Stelle (' + dauer + ' ms, ' + y5 + ')');
  await p.waitForTimeout(1900); ok(netz === 1, 'danach nur die Übersicht geprüft (' + netz + ' Abruf)');
  // Dauerfeuer: Auch wenn der Browser Einträge ablehnt (Safari ab 100 in 10 Sekunden), führt nichts aus der App hinaus
  await p.unroute('**/fragen/*.json*');
  await p.evaluate(async () => { for (let i = 0; i < 90; i++) { window.__kt.geh(i % 2 ? 'start' : 'pruefung', i % 2 ? {} : { pid: 'fw1' }); await new Promise((r) => setTimeout(r, 15)); } }); await p.waitForTimeout(1500);
  ok(await name() === 'start' && p.url().startsWith(URL), 'Sehr schnelles Hin und Her bleibt in der App');
  // Feste Farbe gewählt: Statusleiste folgt
  await p.evaluate(() => localStorage.setItem('kt-opt', JSON.stringify({ thema: 'dunkel' }))); await p.reload(); await p.waitForSelector(k('weiter'));
  const farben = await p.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content.toLowerCase()).concat(getComputedStyle(document.documentElement).getPropertyValue('--papier').trim().toLowerCase()));
  ok(new Set(farben).size === 1, 'Dunkel gewählt: Statusleiste in derselben Farbe (' + farben.join(', ') + ')');
  ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  // Start, wenn zuletzt jemand angemeldet war: alle Reiter und „Mein Tag“ sofort, nicht erst nach der Prüfung durch Google. Schlägt sie fehl, verschwinden sie.
  const c2 = await b.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true }), q = await c2.newPage();
  await c2.addInitScript(() => { window.__kt_test = true; const s = (k, v) => localStorage.setItem(k, JSON.stringify(v)); if (sessionStorage.da) return; sessionStorage.da = 1;
    s('kt-fb', true); s('kt-uid', 'u1'); s('kt-cloud', { apiKey: 'test', projectId: 'test', appId: 'test' }); s('kt-ki-status', { erlaubt: true, stufe: 'voll', modi: [], uid: 'u1', t: Date.now() }); s('kt-ansicht5', { name: 'tag' });
    s('kt-tag', { abgaben: { liste: [] }, eingang: [], stundenplan: { eintraege: [] }, stand: new Date().toISOString() }); });
  // Die Anmeldung erst scheitern lassen, wenn der erste Blick gemessen ist (mit fester Wartezeit kam sie auf langsamen Läufen davor)
  let scheitern; const tor = new Promise((x) => { scheitern = x; });
  await c2.route('**/firebase/**', async (r) => { await tor; await r.abort().catch(() => {}); });
  await q.goto(URL.replace('8770', '8771')); await q.waitForSelector(k('nav-start'));
  const s1 = await q.evaluate(() => ({ reiter: document.querySelectorAll('#tabs .tab').length, titel: document.querySelector('.kopf-titel').textContent }));
  ok(s1.reiter === 4 && s1.titel === 'Mein Tag', 'Start mit Anmeldung: sofort alle Reiter und die letzte Seite ' + JSON.stringify(s1));
  scheitern();
  ok(await q.waitForFunction(() => !document.querySelector('[data-k="nav-tag"]'), null, { timeout: 12000 }).then(() => true, () => false), 'Anmeldung schlägt fehl: „Mein Tag“ verschwindet wieder');
  await ctx.close(); await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Verlauf: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
