// Layout-Prüfung (Dauerregel): alle Seiten, alle Vorlesungs-Zusammenfassungen und jede einzelne Aufgabe
// (Vorderseite, Rückseite, Rückmeldung) bei 360 px und 390 px (Handys) und 1280 px (PC), hell und dunkel.
// Gemeldet wird Text, der aus seinem Kasten oder dem Bildschirm ragt oder abgeschnitten ist (tests/layout.js).
// Aufruf: bash tests/start.sh <tmp>, dann node tests/layout_qa.js [bilderordner]
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { einbauen } = require('./layout');
const SEITE = 'http://localhost:8770/', OUT = process.argv[2];
const BREITEN = [
  ['360', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
  ['390', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
  ['1280', { viewport: { width: 1280, height: 900 } }],
];
// Läuft im Browser: geht alles durch und sammelt Funde
function allesPruefen() {
  const kt = window.__kt, S = kt.S, funde = [], zaehler = { seiten: 0, aufgaben: 0, zustaende: 0 };
  const pruef = (wo) => { zaehler.zustaende++; for (const r of window.__ueberlauf()) funde.push(wo + ' → ' + r); };
  const q = (sel) => document.querySelector(sel), qa = (sel) => [...document.querySelectorAll(sel)];
  // Vielspielerin mit langem Namen: große Zahlen in Kopf, Kacheln und Ergebnis
  const heute = new Date(), key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  S.profil.name = 'Maximilian-Alexander'; S.profil.ziel = 150;
  for (let i = 0; i < 400; i++) { const d = new Date(heute); d.setDate(d.getDate() - i); S.profil.tage[key(d)] = { qa: { x: i ? 160 : 1234, k: 40, f: 20, l: 3, p: 1, e: i % 30 ? 0 : 1 } }; }
  S.profil.lvG = 999; // kein Glückwunsch zwischendurch
  const seiten = [['start'], ['erfolge'], ['profil'], ['freunde']];
  for (const p of S.index.pruefungen) seiten.push(['pruefung', { pid: p.id, reiter: 'vl' }], ['pruefung', { pid: p.id, reiter: 'ueben' }], ['pruefung', { pid: p.id, reiter: 'plan' }], ['ueben', { pid: p.id }], ['test', { pid: p.id }]);
  for (const [name, extra] of seiten) { kt.geh(name, extra); zaehler.seiten++; pruef(name + (extra ? ' ' + extra.pid : '')); }
  // Infos und Datenschutz aufgeklappt
  kt.geh('profil'); qa('details').forEach((d) => { d.open = true; }); pruef('profil (aufgeklappt)');
  // Menüs und Blätter (ab 7.0)
  for (const [name, extra, k] of [['start', null, 'start-mehr'], ['erfolge', null, 'stempel-alle'], ['erfolge', null, 'statistik'], ['pruefung', { pid: 'bwa' }, 'fach-mehr']]) { kt.geh(name, extra); const el = q('[data-k="' + k + '"]'); el.click(); pruef(name + ' mit ' + k); }
  // Zusammenfassungen
  for (const p of S.index.pruefungen) for (const mid of p.module || []) for (const v of S.module[mid].vorlesungen) {
    if (S.einheiten[mid].some((E) => E.nr === v.nr)) { kt.geh('vorlesung', { pid: p.id, mid, nr: v.nr }); zaehler.seiten++; pruef('Vorlesung ' + mid + ' V' + v.nr); }
    kt.geh('recap', { pid: p.id, mid, nr: v.nr }); zaehler.seiten++; pruef('Zusammenfassung ' + mid + ' V' + v.nr);
  }
  // Glückwunsch-Fenster
  kt.geh('start'); kt.levelUp(23); pruef('Level-Fenster'); const lu = q('[data-k="levelup-ok"]'); if (lu) lu.click();
  // Jede Aufgabe
  for (const [id, it] of Object.entries(S.items)) {
    if (it.typ === 'o') continue; // offene Übungsfragen (ab 6.37) sind keine Lektionsaufgaben; geprüft in offen_test.js
    zaehler.aufgaben++;
    kt.zeigeAufgabe(id); const wo = id + ' (' + it.typ + ')';
    if (it.typ === 'k') { pruef(wo + ' vorne'); const a = q('[data-k="aufdecken"]'); if (a) { a.click(); pruef(wo + ' hinten'); } }
    else if (it.typ === 'f') {
      const z = q('[data-k="zeigen"]'); if (z) z.click();
      pruef(wo);
      const falsch = q('.opt:not([data-r="1"])'); if (falsch) { falsch.click(); const pr = q('[data-k="pruefen"]'); if (pr) { pr.click(); pruef(wo + ' Rückmeldung'); } }
    } else if (it.typ === 'a') {
      pruef(wo); const f = q('.wf-knoepfe .knopf:not([data-r="1"])'); if (f) { f.click(); pruef(wo + ' Rückmeldung'); }
    } else if (it.typ === 'r') {
      pruef(wo); const chips = qa('[data-k^="rc-"]').reverse(); for (const c of chips) { const el = q('[data-k="' + c.dataset.k + '"]'); if (el) el.click(); }
      const pr = q('[data-k="pruefen"]'); if (pr) { pr.click(); pruef(wo + ' Rückmeldung'); }
    }
  }
  // Paare (je Modul alle Karten mit Paar, in Fünfergruppen)
  for (const m of Object.values(S.module)) {
    const ids = m.karten.filter((x) => x.paar).map((x) => x.id);
    for (let i = 0; i < ids.length; i += 5) { kt.zeigePaare(ids.slice(i, i + 5)); pruef('Paare ' + m.id + ' ' + (i / 5 + 1)); }
  }
  S.lektion = null; kt.geh('start');
  return { funde, zaehler };
}
(async () => {
  let summe = 0;
  // Alle Größen gleichzeitig, jede in einem eigenen Browser (sonst gut sechs Minuten)
  await Promise.all(['light', 'dark'].flatMap((thema) => BREITEN.map(async ([breite, opts]) => {
    if (thema === 'dark' && breite === '1280') return; // Farben ändern das Layout nicht, Handy dunkel reicht als Stichprobe
    const browser = await chromium.launch(), ctx = await browser.newContext({ ...opts, colorScheme: thema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const page = await ctx.newPage(), fehler = [];
    page.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
    await page.goto(SEITE); await page.waitForSelector('[data-k="weiter"]'); await einbauen(page);
    const { funde, zaehler } = await page.evaluate(allesPruefen);
    const quer = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (OUT) for (const [n, f] of [['start', () => window.__kt.geh('start')], ['recap', () => window.__kt.geh('recap', { pid: 'fw1', mid: 'fw1-spr', nr: 2 })]]) {
      await page.evaluate(f); await page.screenshot({ path: `${OUT}/qa-${breite}-${thema}-${n}.png`, fullPage: true });
    }
    const alle = [...funde, ...fehler, ...(quer ? ['Querscrollen auf der Startseite'] : [])];
    summe += alle.length;
    console.log(`${breite} px ${thema}: ${zaehler.seiten} Seiten, ${zaehler.aufgaben} Aufgaben, ${zaehler.zustaende} Zustände geprüft · ${alle.length ? alle.length + ' Funde' : 'alles sauber'}`);
    for (const f of alle.slice(0, 40)) console.log('   ' + f);
    if (alle.length > 40) console.log('   … und ' + (alle.length - 40) + ' weitere');
    await browser.close();
  })));
  console.log(summe ? '\nLayout-Funde: ' + summe : '\nLayout: keine Funde.');
  process.exit(summe ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e.message.split('\n').slice(0, 4).join('\n')); process.exit(2); });
