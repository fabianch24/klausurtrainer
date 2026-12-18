// Lernzettel (ab 5.68): Semesterüberblick, Einzelheiten nach Vorlesung, Einfach erklärt, Klausurmarken, Layout.
// Aufruf: node tests/lernzettel_test.js [bilderordner]   (Testseite auf Port 8770, siehe tests/start.sh)
const { chromium } = require('playwright');
const { einbauen } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/', OUT = process.argv[2];
let fehler = 0; const ok = (b, t) => { console.log((b ? 'OK   ' : 'FEHLER ') + t); if (!b) fehler++; };
function vorbereiten() {
  const S = window.__kt.S, m = S.module['fd1-lit'], v = m.vorlesungen.find((x) => x.recap);
  const lang = 'Das ist ein einfacher Satz zur Erklärung für Einsteiger, der lang genug ist, damit er in der Anzeige gut sichtbar wird. ';
  m.semester = { worum: lang + 'Worum es geht.', faden: lang + 'Der rote Faden.',
    themen: [{ titel: 'Lesen lernen', erklaerung: lang.repeat(2), beispiel: 'Ein Kind übt jeden Tag Lesen.', begriffe: [{ begriff: 'Leseflüssigkeit', einfach: 'Wie schnell und fehlerfrei man liest.' }], vorlesungen: [v.nr] },
             { titel: 'Texte verstehen', erklaerung: lang.repeat(2), begriffe: [], vorlesungen: [] }],
    merken: [{ text: 'Lesen ist mehr als Buchstaben erkennen.', v: v.nr }, { text: 'Verstehen braucht Vorwissen.' }] };
  v.einfach = [{ titel: 'Abschnitt eins', kurz: lang, beispiel: 'Ein Beispiel aus der Schule.', begriffe: [{ begriff: 'Lesen', einfach: 'Schrift in Sinn verwandeln.' }] }];
  v.mitlesen = [{ von: 3, bis: 3, titel: 'Gliederung', punkte: ['Heute: Lesen'] }, { von: 4, bis: 4, titel: 'Aufgabe', punkte: ['Klausuraufgabe: Was ist Lesen?'] }, { von: 5, bis: 5, titel: 'Literatur', punkte: ['Buch X'] }];
  return v.nr;
}
(async () => {
  const b = await chromium.launch();
  for (const [name, opts, thema] of [['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'light'], ['1280', { viewport: { width: 1280, height: 900 } }, 'dark']]) {
    const ctx = await b.newContext({ ...opts, colorScheme: thema }), p = await ctx.newPage(), seitenfehler = [];
    p.on('pageerror', (e) => seitenfehler.push(e.message));
    await ctx.addInitScript(() => { window.__kt_test = true; });
    await p.goto(URL); await p.waitForSelector('[data-k="weiter"]'); await einbauen(p);
    const nr = await p.evaluate(vorbereiten);
    await p.evaluate(() => window.__kt.geh('pruefung', { pid: 'fd1' }));
    await p.click('[data-k="lernzettel"]'); await p.waitForSelector('[data-k^="semester-"]');
    ok(await p.locator('[data-k^="thema-"]').count() === 2 && /Worum geht es\?/.test(await p.textContent('[data-k^="semester-"]')) && /Das solltest du am Ende wissen/.test(await p.textContent('[data-k^="semester-"]')), name + ': Semesterüberblick mit Themen und Kernaussagen');
    ok(await p.evaluate(() => !document.querySelector('[data-k="lz-alle"]').open), name + ': Einzelheiten zugeklappt, wenn es einen Semesterüberblick gibt');
    await p.click('[data-k="lz-alle"] > summary');
    ok(await p.locator('[data-k^="lz-fd1-lit-"]').count() >= 1, name + ': Vorlesung für Vorlesung steht darunter');
    await p.evaluate(() => document.querySelectorAll('.lz-folien').forEach((d) => { d.open = true; }));
    const chips = await p.evaluate(() => [...document.querySelectorAll('.lz-chip')].map((c) => c.className.replace('lz-chip ', '')));
    ok(chips.includes('belegt') && chips.filter((c) => c === 'orga').length >= 2, name + ': Klausuraufgabe belegt, Organisation und Literatur als Einschätzung (' + chips.join(',') + ')');
    ok(await p.locator('.lz-einfach').count() >= 1, name + ': Einfach erklärt auf dem Lernzettel');
    const r = await p.evaluate(() => ({ funde: window.__ueberlauf(), quer: document.documentElement.scrollWidth - innerWidth }));
    ok(!r.funde.length && r.quer <= 0, name + ': Layout ohne Überlauf' + (r.funde.length ? ': ' + r.funde.slice(0, 3).join(' | ') : ''));
    if (OUT) await p.screenshot({ path: OUT + '/lernzettel-' + name + '-' + thema + '.png', fullPage: true });
    await p.evaluate((n) => window.__kt.geh('recap', { pid: 'fd1', mid: 'fd1-lit', nr: n }), nr);
    await p.waitForSelector('[data-k="einfach"]');
    ok(/Einfach erklärt/.test(await p.textContent('[data-k="einfach"]')) && await p.evaluate(() => document.querySelector('[data-k="einfach"]').open), name + ': Einfach erklärt offen im Überblick der Vorlesung');
    // Lektüre zur nächsten Sitzung (ab 6.32): echte Zusammenfassungen, Vorlesung 6 (Spinner und Freudenberg)
    await p.evaluate(() => window.__kt.geh('recap', { pid: 'fd1', mid: 'fd1-lit', nr: 6 }));
    await p.waitForSelector('[data-k="lektuere"]');
    const lk = await p.evaluate(() => ({ offen: document.querySelector('[data-k="lektuere"]').open, n: document.querySelectorAll('[data-k="lektuere-text"]').length, text: document.querySelector('[data-k="lektuere"]').textContent, funde: window.__ueberlauf(), quer: document.documentElement.scrollWidth - innerWidth }));
    ok(lk.offen && lk.n === 2 && /Spinner/.test(lk.text) && /Freudenberg/.test(lk.text), name + ': Lektüre-Zusammenfassung zeigt beide Texte von Vorlesung 6');
    ok(!lk.funde.length && lk.quer <= 0, name + ': Lektüre ohne Überlauf' + (lk.funde.length ? ': ' + lk.funde.slice(0, 3).join(' | ') : ''));
    if (OUT) await p.screenshot({ path: OUT + '/lektuere-' + name + '-' + thema + '.png', fullPage: true });
    ok(!seitenfehler.length, name + ': keine Fehler auf der Seite (' + seitenfehler.join(' | ') + ')');
    await ctx.close();
  }
  await b.close();
  console.log(fehler ? fehler + ' FEHLER' : 'Lernzettel: alle Prüfungen bestanden'); process.exit(fehler ? 1 : 0);
})();
