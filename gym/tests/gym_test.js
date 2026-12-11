// Kraftbuch: Training aus Vorlage, Sätze mit Vorschlag, Pause, Rekord, Steigerungsempfehlung, Verlauf, Übung mit Kurve,
// eigene Übung, Abgleich-Logik. Layout auf 360, 390 und 1280 px in hell und dunkel. Aufruf: node gym/tests/gym_test.js (nach python3 gym/bauen.py)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const WURZEL = path.join(__dirname, '..', 'website'), PORT = 8790;
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
  const p = path.join(WURZEL, f);
  if (!p.startsWith(WURZEL) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
// Studien als feste Testdaten (die echten entstehen erst im Ablauf)
const heute = new Date().toISOString().slice(0, 10);
const studie = (pmid, thema, kern, kurz) => ({ pmid, doi: '10.1/' + pmid, titel: 'Original title ' + pmid, autoren: 'Schoenfeld BJ, Ogborn D, Krieger JW', jahr: 2017, journal: 'J Sports Sci', art: 'Metaanalyse', thema, kern, kurz,
  ergebnis: 'Untersucht wurden 15 Studien. Mehr Sätze brachten im Schnitt mehr Zuwachs, mit einer sehr langen Erklärung, die auch auf schmalen Bildschirmen umbrechen muss.', praxis: 'Steigere deine Sätze pro Woche langsam.', grenzen: 'Vor allem junge Männer.', studien: 15, teilnehmer: 1200, aufgenommen: kern ? '2026-11-26' : heute });
const STUDIEN = { stand: heute, themen: [['volumen', 'Trainingsvolumen'], ['pausen', 'Satzpausen'], ['supplemente', 'Nahrungsergänzung']], eintraege: [
  studie('27433992', 'volumen', true, 'Mehr Sätze pro Woche bringen im Schnitt mehr Muskelwachstum.'), studie('39205815', 'pausen', true, 'Längere Satzpausen bringen etwas mehr Muskelwachstum.'),
  studie('99999999', 'supplemente', false, 'Kreatin steigert die Kraft im Oberkörper etwas.')] };
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok    ' : 'FEHLER') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = (p) => p.evaluate(() => {
  const B = innerWidth, f = [];
  if (document.documentElement.scrollWidth > B + 1) f.push('Seite breiter als der Bildschirm (' + document.documentElement.scrollWidth + ')');
  for (const el of document.querySelectorAll('button, input, h1, h2, h3, .karte, .kachel, .satz, .timer, .hinweis, .tabs')) {
    if (el.closest('.chips')) continue; // Muskelgruppen scrollen absichtlich seitlich
    const r = el.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > B + 1)) f.push((el.dataset.k || el.className || el.tagName) + ' ragt seitlich heraus');
    if (r.width && el.scrollWidth > el.clientWidth + 2 && /^(H1|H2|H3)$/.test(el.tagName)) f.push(el.tagName + ' abgeschnitten: ' + el.textContent.slice(0, 30));
  }
  return f.slice(0, 6);
});
async function neueSeite(b, breite, schema) {
  const ctx = await b.newContext({ viewport: { width: breite, height: breite > 800 ? 900 : 844 }, deviceScaleFactor: 1, colorScheme: schema, isMobile: breite < 800, hasTouch: breite < 800 });
  await ctx.addInitScript(() => { window.__kb_test = true; });
  await ctx.route('**/studien.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(STUDIEN) }));
  const p = await ctx.newPage(), fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' '))); p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await p.goto('http://localhost:' + PORT + '/'); await p.waitForSelector(k('start-leer'));
  ok(!(await p.$(k('mob-ham'))), 'Mobility ist zugeklappt (ab 3.28)'); await p.click(k('mobility-auf'));
  await p.waitForFunction(() => !/Unbekannte/.test((document.querySelector('[data-k="mob-ham"]') || {}).textContent || 'x'));
  ok(!!(await p.$(k('mobility'))), 'Mobility-Bereich auf der Trainingsseite');
  await p.click(k('mob-ham-start')); await p.waitForSelector(k('ok-0-0'));
  ok(await p.locator('.uebung').count() === 5 && /Sek/.test(await p.textContent('.satz.kopfzeile')) && /30 bis 60 Sekunden/.test(await p.textContent(k('ziel-0'))), 'Mobility startet mit Zeitbereich in Sekunden');
  await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('training'); });
  await p.click(k('tab-uebungen')); await p.fill(k('suche'), 'bench press');
  ok(await p.locator('[data-k="uebung-bankdruecken"]').count() === 1, 'Suche findet mit englischem Begriff (bench press) Bankdrücken');
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'en'; window.__kb.render(); });
  ok(/Bench Press/i.test(await p.textContent('[data-k="uebung-bankdruecken"]')), 'Englische Oberfläche: Übungsnamen auf Englisch');
  await p.evaluate(() => { window.__kb.S.db.einst.sprache = 'de'; window.__kb.S.para = {}; window.__kb.S.mobAuf = false; window.__kb.zeige('training'); });
  return { ctx, p, fehler };
}
async function satz(p, xi, si, kg, wdh) { if (kg != null) await p.fill(k('kg-' + xi + '-' + si), kg); if (wdh != null) await p.fill(k('wdh-' + xi + '-' + si), wdh); await p.click(k('ok-' + xi + '-' + si)); }
async function beenden(p) { await p.click(k('beenden')); await p.click(k('beenden-ja')); await p.waitForSelector(k('fertig-zu')); }
(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const b = await chromium.launch();
  // Ablauf auf dem Handy (390 px, hell)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    ok(await p.locator('article.vorlage:not([data-k^="mob-"])').count() === 3, 'Drei Vorlagen zum Start (Push, Pull, Beine)');
    await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('ok-0-0'));
    ok(await p.evaluate(() => { const K = window.__kb; return K.naechstesGewicht(100, 'lh', 1) === 102.5 && K.naechstesGewicht(22.5, 'kh', 1) === 25 && K.standardBereich('kniebeugen').ziel === 6 && K.scheibenFuer(140).seite.every((s) => s !== 25) && K.bilder['sz-schraeg-skull'] === 2 && K.standardBereich('sz-schraeg-skull').ziel === 10; }), 'Machbare Gewichte (2,5-kg-Kurzhanteln, keine 25-kg-Scheiben) und Wiederholungsbereich');
    { const erst = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].u), g = await p.locator(k('griff-training-0')).boundingBox();
      await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down(); const z = await p.locator(k('griff-training-2')).boundingBox(); await p.mouse.move(g.x + g.width / 2, z.y + z.height / 2 + 40, { steps: 10 }); await p.mouse.up();
      const neu = await p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.u));
      ok(neu[0] !== erst && neu.includes(erst), 'Übung per Ziehen an eine andere Stelle verschoben');
      await p.evaluate((e) => { const a = window.__kb.S.aktiv.uebungen, i = a.findIndex((x) => x.u === e); a.unshift(a.splice(i, 1)[0]); window.__kb.render(); }, erst); }
    await p.click(k('ue-menue-0')); await p.click(k('ue-supersatz'));
    ok(await p.evaluate(() => { const a = window.__kb.S.aktiv.uebungen; return !!a[0].ss && a[0].ss === a[1].ss; }) && !!(await p.$(k('ss-0'))), 'Zwei Übungen als Supersatz verbunden');
    await p.fill(k('kg-0-0'), '60'); await p.fill(k('wdh-0-0'), '8'); await p.click(k('ok-0-0'));
    ok(!(await p.$(k('timer'))), 'Im Supersatz keine Pause nach der ersten Übung');
    await p.click(k('ok-0-0')); await p.fill(k('kg-0-0'), ''); await p.fill(k('wdh-0-0'), '');
    await p.click(k('ue-menue-0')); await p.click(k('ue-supersatz-weg'));
    ok(await p.evaluate(() => !window.__kb.S.aktiv.uebungen[0].ss && !window.__kb.S.aktiv.uebungen[1].ss), 'Supersatz gelöst');
    ok(await p.locator('.uebung').count() === 5 && await p.locator('[data-k^="satz-0-"]').count() === 3, 'Push startet mit 5 Übungen zu je 3 Sätzen');
    await satz(p, 0, 0, '60', '8');
    ok(await p.isVisible(k('reserve-0-0')), 'Nach dem Haken fragt das Kraftbuch nach der Reserve');
    await p.waitForTimeout(700); { const lage = await p.evaluate(() => { const r = document.querySelector('[data-k="reserve-0-0"]').getBoundingClientRect(), u = document.querySelector('.unten').getBoundingClientRect(); return [Math.round(r.bottom), Math.round(u.top)]; });
      ok(lage[0] <= lage[1], 'Reserve-Frage steht über der Pausenleiste (ab 3.104) ' + JSON.stringify(lage)); }
    await p.click(k('rir-0-0-2'));
    ok(!(await p.$(k('reserve-0-0'))) && await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze[0].rir === 2), 'Reserve 2 gespeichert, Frage verschwindet');
    ok(/1 bis 2 in Reserve/.test(await p.textContent(k('hinweis'))), 'Nach der Reserve sagt ein Hinweis, was sie bewirkt (3.91)');
    ok(!!(await p.$(k('timer'))) && /2:(2\d|30)/.test(await p.textContent(k('timer-zeit'))), 'Nach dem Haken läuft die Pause der Vorlage (2:30)');
    ok(await p.getAttribute(k('kg-0-1'), 'placeholder') === '60' && await p.getAttribute(k('wdh-0-1'), 'placeholder') === '8', 'Nächster Satz schlägt 60 × 8 vor');
    ok(await p.getAttribute(k('kg-0-2'), 'placeholder') === '60', 'Auch der übernächste Satz schlägt 60 kg vor');
    await satz(p, 0, 1); await satz(p, 0, 2);
    ok(await p.locator('.satz.ok').count() === 3, 'Leerer Haken übernimmt den Vorschlag');
    await p.click(k('timer-plus')); await p.click(k('timer-weg'));
    ok(!(await p.$(k('timer'))), 'Pause lässt sich verlängern und überspringen');
    ok((await layout(p)).length === 0, '390 px hell: Training passt in die Breite ' + JSON.stringify(await layout(p)));
    // Mit wem trainiert (3.11)
    await p.click(k('mit')); ok(!!(await p.$(k('mit-anmelden'))), 'Ohne Anmeldung: Hinweis, dass man Freunde nach der Anmeldung auswählt');
    await p.fill(k('mit-name'), 'Tim'); await p.press(k('mit-name'), 'Enter');
    await p.fill(k('mit-name'), ' tim '); await p.click(k('mit-dazu'));
    ok(await p.evaluate(() => JSON.stringify(window.__kb.S.aktiv.mit)) === '[{"n":"Tim"}]' && (await layout(p)).length === 0, 'Trainingspartner eingetragen, doppelt wird ignoriert');
    await p.click(k('mit-zu')); ok(/Mit Tim/.test(await p.textContent(k('mit'))), 'Kopf des Trainings zeigt „Mit Tim“');
    await beenden(p);
    ok(/Mit Tim/.test(await p.textContent(k('dialog-fertig'))), 'Zusammenfassung zeigt den Trainingspartner');
    ok(/Neuer Erfolg: Erstes Training/.test(await p.textContent(k('neue-erfolge'))) && (await layout(p)).length === 0, 'Erstes Training: neuer Erfolg im Fertig-Dialog (ab 3.70)');
    await p.click(k('dialog-fertig') + ' ' + k('mit')); await p.fill(k('mit-name'), 'Lena'); await p.click(k('mit-dazu')); await p.click(k('mit-zu'));
    ok(!!(await p.$(k('dialog-fertig'))) && /Tim und Lena/.test(await p.textContent(k('dialog-fertig'))), 'Partner in der Zusammenfassung ergänzt, Zusammenfassung bleibt offen');
    ok(/1\.440/.test(await p.textContent(k('dialog-fertig'))), 'Zusammenfassung: 1.440 kg bewegt');
    await p.click(k('fertig-zu'));
    // zweites Training: Empfehlung und Rekord
    await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('empfehlung-0'));
    ok(/62,5 kg/.test(await p.textContent(k('empfehlung-0'))), 'Empfehlung nach allen Zielwiederholungen: 62,5 kg');
    ok(await p.getAttribute(k('kg-0-0'), 'placeholder') === '62,5' && /60 × 8/.test(await p.textContent(k('vorher-0-0'))), 'Vorschlag 62,5 kg, daneben „Vorher 60 × 8“');
    await satz(p, 0, 0, null, '8');
    ok(!!(await p.$(k('rekord-0-0'))) && /Gewicht/.test(await p.textContent(k('rekord-0-0'))), 'Rekord wird sofort gefeiert');
    ok(!!(await p.$(k('konfetti'))), 'Rekord: Konfetti fliegt (ab 3.61)'); await p.waitForFunction(() => !document.querySelector('[data-k="konfetti"]'), null, { timeout: 4000 }); ok(true, 'Konfetti verschwindet wieder');
    await p.click(k('vorher-0-1'));
    ok(await p.inputValue(k('kg-0-1')) === '60', '„Vorher“ übernimmt die Werte vom letzten Mal');
    await p.click(k('art-0-2')); await p.click(k('satzart-w'));
    ok((await p.textContent(k('artmarke-0-2'))).trim() === 'Aufwärmsatz' && (await p.textContent(k('art-0-2'))).trim() === '3', 'Satzart in Worten wählen (Aufwärmsatz), Nummer bleibt');
    // Übung hinzufügen, eigene Übung
    await p.click(k('uebung-dazu')); await p.fill(k('wahl-suche'), 'hammer'); await p.click(k('wahl-hammercurls')); await p.click(k('wahl-los'));
    ok(await p.locator('.uebung').count() === 6, 'Übung über die Suche hinzugefügt');
    await beenden(p); ok(await p.locator('[data-k^="rueck-"]').count() > 0 && /kg|Wiederholungen/.test(await p.textContent(k('rueckmeldung'))), 'Rückmeldung nach dem Training mit Vergleich');
    ok(!(await p.$(k('fertig-health'))), 'Kein Apple-Health-Knopf mehr (3.5)'); await p.click(k('fertig-zu'));
    await p.click(k('tab-fortschritt'));
    ok(/2/.test(await p.textContent('.kennzahl')) && !!(await p.$('svg.saeulen')), 'Fortschritt: zwei Trainings diese Woche, Säulen der Arbeitssätze');
    const wert = (name) => p.evaluate((n) => { const z = [...document.querySelectorAll('.muskel-zeile')].find((e) => e.firstChild.textContent === n); return z ? parseFloat(z.lastChild.textContent.replace(',', '.')) : -1; }, name);
    ok(await wert('Brust') === 4 && await wert('Trizeps') === 2, 'Fortschritt: Sätze pro Muskel (Brust 4, Trizeps als Hilfsmuskel 2)');
    ok(!!(await p.$(k('kraft-bankdruecken'))), 'Fortschritt: Kraftkurve für Bankdrücken');
    await p.fill(k('gewicht'), '80,5'); await p.click(k('gewicht-eintragen'));
    ok(/80,5/.test(await p.textContent(k('gewicht-trend'))), 'Körpergewicht eingetragen, geglätteter Wert erscheint');
    await p.click(k('fs-verlauf'));
    ok(await p.locator('.verlauf-karte').count() === 2, 'Verlauf zeigt beide Trainings');
    ok(/mit Tim und Lena/.test(await p.textContent('main')), 'Verlauf zeigt „mit Tim und Lena“');
    await p.click('.verlauf-karte'); await p.waitForSelector(k('nochmal'));
    ok(/62,5 kg × 8/.test(await p.textContent('main')) && !/Hammercurls/.test(await p.textContent('main')), 'Training im Verlauf: nur abgehakte Sätze');
    await p.click(k('mit')); ok(await p.locator('[data-k^="mit-weg-"]').count() === 0 && await p.locator('[data-k="mit-vor-Tim"]').count() === 1, 'Neues Training: früherer Partner Tim als Vorschlag');
    await p.click(k('mit-vor-Tim')); await p.click(k('mit-zu'));
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.trainings).filter((t) => (t.mit || []).some((m) => m.n === 'Tim')).length === 2), 'Partner nachträglich im Verlauf eingetragen');
    await p.click(k('tab-uebungen')); await p.click(k('uebung-bankdruecken'));
    ok(!!(await p.$('svg.kurve')) && /62,5/.test(await p.textContent('.rekorde')), 'Übung zeigt Rekorde und Kurve');
    ok(/Brust/.test(await p.textContent(k('muskeln'))) && /Trizeps hilft mit/.test(await p.textContent(k('muskeln'))), 'Übung zeigt Haupt- und Hilfsmuskeln');
    if (await p.evaluate(() => Object.keys(window.__kb.bilder || {}).length >= 40)) {
      ok(await p.evaluate(() => { const v = document.querySelector('[data-k="clip"] video'); return !!v && /media\/bankdruecken\.mp4$/.test(v.getAttribute('src')) && v.loop && v.muted; }), 'Bankdrücken zeigt das Video in Schleife (ab 3.27)');
      await p.click(k('tab-uebungen')); await p.click(k('uebung-lh-rudern'));
      ok(await p.evaluate(async () => { const b = [...document.querySelectorAll('[data-k="clip"] img')]; await Promise.all(b.map((i) => i.decode().catch(() => {}))); return b.length >= 1 && b.every((i) => i.naturalWidth >= 300); }), 'Übung zeigt Fotos (Langhantelrudern)');
      await p.click(k('tab-uebungen')); await p.click(k('uebung-bankdruecken'));
    } else console.log('Hinweis: ohne Übungsfotos gebaut (kein Netz?)');
    await p.click(k('mass-vol'));
    ok(/Volumen/.test(await p.getAttribute('svg.kurve', 'aria-label')), 'Kurve wechselt auf Volumen');
    await p.click(k('zurueck')); await p.click(k('eigene-uebung')); await p.fill(k('neu-name'), 'Landmine Press'); await p.click(k('neu-los'));
    await p.fill(k('suche'), 'landmine');
    ok(await p.locator('[data-k^="uebung-eigen-"]').count() === 1, 'Eigene Übung angelegt und auffindbar');
    // Vorlage bearbeiten
    await p.click(k('tab-training')); await p.click(k('vorlage-bearbeiten-start-pull')); await p.fill(k('v-ziel-0'), '6'); await p.fill(k('v-bis-0'), '8'); await p.click(k('v-fertig'));
    ok(await p.evaluate(() => { const x = window.__kb.S.db.vorlagen['start-pull'].uebungen[0]; return x.ziel === 6 && x.bis === 8; }), 'Vorlage gespeichert (6 bis 8 Wiederholungen)');
    // Studien: Themen, Suche, Aufklappen mit Link zur Originalarbeit, Wege aus „Mehr“
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-studien')); await p.waitForSelector(k('studie-27433992'));
    ok(await p.locator('article.studie').count() === 3 && /Neu dazugekommen/.test(await p.textContent(k('studien-liste'))), 'Studien: alle drei Karten, die neue oben');
    await p.click(k('thema-pausen'));
    ok(await p.locator('article.studie').count() === 1 && !!(await p.$(k('studie-39205815'))), 'Studien: Thema filtert');
    await p.click(k('thema-alle')); await p.fill(k('studien-suche'), 'kreatin');
    ok(await p.locator('article.studie').count() === 1 && !!(await p.$(k('studie-99999999'))), 'Studien: Suche findet Kreatin');
    await p.fill(k('studien-suche'), ''); await p.click(k('studie-mehr-27433992'));
    ok(await p.isVisible(k('studie-text-27433992')) && /Für dein Training/.test(await p.textContent(k('studie-text-27433992'))) && /pubmed\.ncbi\.nlm\.nih\.gov\/27433992/.test(await p.innerHTML(k('studie-text-27433992'))), 'Studien: Karte klappt auf, Link zu PubMed');
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-einstellungen'));
    ok(/Brust/.test(await p.textContent(k('wochensaetze'))), 'Mehr: Arbeitssätze pro Muskelgruppe der letzten 7 Tage');
    await p.click(k('zu-pausen'));
    ok(await p.locator('article.studie').count() === 1 && await p.getAttribute(k('thema-pausen'), 'aria-pressed') === 'true', 'Aus den Einstellungen direkt zu den Studien über Satzpausen');
    await p.click(k('tab-training'));
    // Speicherung im Browser und Laden nach Neustart, laufendes Training bleibt
    await p.click(k('vorlage-start-start-beine')); await satz(p, 0, 0, '100', '5');
    await p.click(k('ue-menue-0'));
    ok(/100 kg/.test(await p.textContent(k('scheiben'))) && /20, 20/.test(await p.textContent(k('scheiben'))), 'Scheibenrechner ohne 25-kg-Scheiben: 100 kg sind 20 und 20 pro Seite');
    await p.click(k('ue-aufwaermen')); ok(await p.locator('[data-k^="ue-0"] .satz-nr.art-w').count() === 1, 'Aufwärmsatz hinzufügen fügt genau einen Satz ein (3.26)');
    await p.click(k('ue-menue-0')); await p.click(k('ue-aufwaermen')); await p.click(k('ue-menue-0')); await p.click(k('ue-aufwaermen'));
    ok(await p.locator('[data-k^="ue-0"] .satz-nr.art-w').count() === 3 && await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.slice(0, 3).map((s) => s.kg).join() === '40,60,80'), 'Aufwärmsätze mit 40, 60 und 80 kg eingefügt');
    // 3.26: beliebigen Satz durch Wischen löschen, Vorschlag leichter nach einem Satz am Limit, Einheiten
    { const vor = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.map((s) => s.kg + '/' + (s.art || 'n')));
      await p.evaluate(() => document.querySelector('[data-k="satz-0-1"]').dispatchEvent(new Event('wisch')));
      const nach = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.map((s) => s.kg + '/' + (s.art || 'n')));
      ok(nach.length === vor.length - 1 && nach[0] === vor[0] && nach[1] === vor[2], 'Satz in der Mitte durch Wischen gelöscht (3.26)');
      const r = await p.evaluate(() => { const K = window.__kb, x = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 5, ok: true, rir: 0 }, { }] }, v = K.vorschlag(x, 1);
        const y = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 9, ok: true, rir: 2 }, { }] }, w = K.vorschlag(y, 1);
        return [v.kg, v.wdh, v.runter, w.kg, w.runter, K.standardBereich('chest-supported-machine-row').einheit, K.standardBereich('plank').einheit]; });
      ok(r[0] === 90 && r[1] === 8 && r[2] === true && r[3] === 100 && !r[4], 'Satz am Limit unter dem Bereich: nächster Satz 90 kg mit 8 Wiederholungen, sonst gleich (3.26) ' + r);
      ok(r[5] === 'wdh' && r[6] === 's', 'Brustgestütztes Maschinenrudern in Wiederholungen, Plank in Sekunden (3.26)'); }
    { const r2 = await p.evaluate(() => { const K = window.__kb, x = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 9, ok: true, rir: 4 }, { }] }, v = K.vorschlag(x, 1);
        const y = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 100, wdh: 6, ok: true, rir: 4 }, { }] }, w = K.vorschlag(y, 1); return [v.kg, v.wdh, v.hoch, w.kg, !!w.hoch]; });
      ok(r2[0] > 100 && r2[1] === 8 && r2[2] === true && r2[3] === 100 && !r2[4], 'Reserve 4+ im Bereich: nächster Satz schwerer, unter dem Bereich nicht (3.91) ' + r2); }
    await p.click(k('ue-menue-1')); await p.click(k('ue-tauschen')); await p.click(k('wahl-hipthrust'));
    ok(/Hip Thrust/.test(await p.textContent(k('ue-1'))), 'Übung getauscht (Rumänisches Kreuzheben gegen Hip Thrust)');
    await p.reload(); await p.waitForSelector(k('ok-0-0'));
    ok(await p.locator('.satz.ok').count() === 1 && await p.evaluate(() => Object.keys(window.__kb.S.db.trainings).length === 2), 'Nach dem Neuladen: laufendes Training und Verlauf sind noch da');
    await p.click(k('verwerfen')); await p.click(k('verwerfen-ja'));
    ok(!(await p.$(k('ok-0-0'))), 'Training verworfen');
    // Plan erstellen: vier Tage, Kraft, übernehmen, das nächste Training rückt nach dem Beenden weiter
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-4'));
    ok(!(await p.$('[data-k^="pw-ziel-"]')) && !(await p.$('[data-k^="pw-erfahrung-"]')) && !(await p.$('[data-k^="pw-geraete-"]')), 'Plan fragt nur noch Tage und Dauer (ab 3.6)');
    ok(/Oberkörper und Unterkörper/.test(await p.textContent(k('plan-name'))) && await p.locator('[data-k^="plan-tag-"]').count() === 4 && /3 × \d+–\d+/.test(await p.textContent(k('plan-tag-0'))), 'Plan: vier Tage Ober- und Unterkörper, drei Sätze je Übung');
    const vorher = await p.locator('[data-k^="plan-weg-0-"]').count(); await p.click(k('plan-weg-0-0'));
    await p.click(k('plan-dazu-0')); await p.click(k('wahl-dips')); await p.click(k('wahl-los'));
    ok(await p.locator('[data-k^="plan-weg-0-"]').count() === vorher && /Dips/.test(await p.textContent(k('plan-tag-0'))) && await p.locator('[data-k^="plan-rm-"]').count() >= 3, 'Plan anpassen (entfernen, hinzufügen) und Rückmeldung zum Plan');
    // Ab 3.9: im Plan verschieben, Sätze ändern, Supersatz
    const tag0 = () => p.evaluate(() => window.__kb.S.planEntwurf.plan.tage[0].uebungen.map((x) => ({ u: x.u, s: x.saetze, ss: x.ss || null })));
    const t0 = await tag0();
    await p.click(k('plan-runter-0-0')); await p.click(k('plan-satz-mehr-0-0')); await p.click(k('plan-ss-0-0'));
    const t1 = await tag0();
    ok(t1[0].u === t0[1].u && t1[1].u === t0[0].u && t1[0].s === t0[1].s + 1 && t1[0].ss && t1[0].ss === t1[1].ss && /Supersatz ✓/.test(await p.textContent(k('plan-ss-0-0'))), 'Plan: verschieben, Satz dazu, Supersatz mit der nächsten Übung');
    await p.click(k('plan-hoch-0-1')); await p.click(k('plan-satz-weniger-0-1'));
    const t2 = await tag0();
    ok(t2[0].u === t0[0].u && t2[1].s === t0[1].s && t2[0].ss === t2[1].ss, 'Plan: zurückschieben und Satz weg, Supersatz bleibt');
    await p.click(k('plan-uebernehmen'));
    ok(await p.evaluate((u) => { const P = window.__kb.S.db.plan, v = window.__kb.S.db.vorlagen[P.tage[0]]; return v.uebungen[0].u === u && !!v.uebungen[0].ss && v.uebungen[0].ss === v.uebungen[1].ss; }, t0[0].u), 'Übernommener Plan behält Reihenfolge und Supersatz');
    // Mein Plan: immer sehen und bearbeiten
    await p.click(k('plan-ansehen')); await p.waitForSelector(k('mp-tag-0'));
    ok(await p.locator('[data-k^="mp-tag-"]').count() === 4 && /Als Nächstes/.test(await p.textContent(k('mp-tag-0'))) && /Supersatz mit der nächsten/.test(await p.textContent(k('mp-tag-0'))), 'Mein Plan: alle Tage, nächster markiert, Supersatz sichtbar');
    await p.click(k('mp-bearbeiten-1')); await p.waitForSelector(k('vorlage-name'));
    ok(/Mein Plan/.test(await p.textContent(k('zurueck'))), 'Tag bearbeiten öffnet die Vorlage, zurück geht zu Mein Plan');
    await p.click(k('zurueck')); await p.click(k('mp-naechster-2'));
    ok(/Als Nächstes/.test(await p.textContent(k('mp-tag-2'))) && await p.evaluate(() => window.__kb.S.db.plan.naechster) === 2, 'Mein Plan: nächsten Tag festlegen');
    await p.click(k('mp-naechster-0')); await p.click(k('zurueck'));
    ok(/Oberkörper A/.test(await p.textContent(k('naechstes'))) && await p.locator('article.vorlage:not([data-k^="mob-"])').count() === 7, 'Plan übernommen: nächstes Training oben, vier neue Vorlagen');
    await p.click(k('naechstes-start')); await satz(p, 0, 0, '50', '5'); await beenden(p); await p.click(k('fertig-zu'));
    ok(/Unterkörper A/.test(await p.textContent(k('naechstes'))), 'Nach dem Training rückt der Plan zum nächsten Tag');
    // Ab 3.16: Änderungen aus dem Training in den Plan übernehmen (Gewicht, Sätze, Wiederholungen, Übung weg und dazu)
    await p.evaluate(() => window.__kb.zeige('meinplan')); await p.click(k('mp-start-0')); await p.waitForSelector(k('ok-0-0'));
    const vorPa = await p.evaluate(() => { const P = window.__kb.S.db.plan; return window.__kb.S.db.vorlagen[P.tage[0]].uebungen.map((x) => ({ u: x.u, s: x.saetze || 3 })); });
    await satz(p, 0, 0, '57,5', '6');
    await p.click(k('satz-dazu-1')); await satz(p, 1, 0, '20', '15');
    await p.click(k('ue-menue-1')); await p.click(k('bereich-15-20')); await p.click(k('ue-zu'));
    const vorWeg = await p.locator('.uebung').count();
    await p.click(k('ue-menue-2')); await p.click(k('ue-weg')); await p.waitForSelector(k('rueckgaengig'));
    ok(/entfernt/.test(await p.textContent(k('hinweis'))) && await p.locator('.uebung').count() === vorWeg - 1, 'Übung entfernt mit Rückgängig-Knopf');
    await p.click(k('rueckgaengig'));
    ok(await p.locator('.uebung').count() === vorWeg && !(await p.$(k('rueckgaengig'))), 'Rückgängig holt die Übung zurück');
    await p.click(k('ue-menue-2')); await p.click(k('ue-weg'));
    await p.click(k('uebung-dazu')); await p.click(k('wahl-waden')); await p.click(k('wahl-los'));
    const neuIdx = await p.locator('.uebung').count() - 1; await satz(p, neuIdx, 0, '15', '12');
    await beenden(p); await p.waitForSelector(k('pa-karte'));
    ok(/Änderungen für den Plan/.test(await p.textContent(k('pa-karte'))), 'Zusammenfassung zeigt Änderungen für den Plan');
    await p.click(k('pa-ansehen')); await p.waitForSelector(k('pa-liste'));
    const paText = await p.textContent(k('pa-liste'));
    ok(/Gewicht/.test(paText) && /57,5 kg/.test(paText) && /Sätze/.test(paText) && /15–20/.test(paText) && /entfernen/.test(paText) && / dazu/.test(paText), 'Übersicht: Gewicht, Sätze, Wiederholungen, Übung weg und dazu' + ' – ' + paText.slice(0, 200));
    const lf = await layout(p); ok(!lf.length, 'Übersicht der Plan-Änderungen: Layout 390 px' + (lf.length ? ': ' + lf.join(', ') : ''));
    await p.screenshot({ path: '/tmp/kb-pa.png' }).catch(() => {});
    await p.click(k('pa-ja')); await p.waitForSelector(k('pa-fertig'));
    const nachPa = await p.evaluate(() => { const P = window.__kb.S.db.plan; return window.__kb.S.db.vorlagen[P.tage[0]].uebungen.map((x) => ({ u: x.u, s: x.saetze || 3, ziel: x.ziel, bis: x.bis, kg: x.kg })); });
    ok(nachPa[0].kg === 57.5 && nachPa[1].s === vorPa[1].s + 1 && nachPa[1].ziel === 15 && nachPa[1].bis === 20 && !nachPa.some((x) => x.u === vorPa[2].u) && nachPa.length === vorPa.length, 'Plan übernommen: Gewicht, Sätze, Bereich, Übung getauscht gegen die neue' + ' – ' + JSON.stringify(nachPa).slice(0, 300));
    await p.click(k('fertig-zu')); await p.evaluate(() => window.__kb.zeige('meinplan')); await p.waitForSelector(k('mp-tag-0'));
    ok(/57,5 kg/.test(await p.textContent(k('mp-kg-0-0'))) && /4 × 15–20/.test(await p.textContent(k('mp-tag-0'))), 'Mein Plan zeigt die neuen Werte');
    await p.click(k('mp-start-0')); await p.waitForSelector(k('kg-0-0'));
    ok(await p.getAttribute(k('kg-0-0'), 'placeholder') === '57,5' && /57,5 kg/.test(await p.textContent(k('empfehlung-0'))), 'Nächstes Training schlägt das übernommene Gewicht vor');
    const vorgabe = await p.evaluate(() => { const S = window.__kb.S, x = S.aktiv.uebungen[0], alt = x.kg; x.kg = 45; x.kgT = Date.now(); window.__kb.render(); const v = window.__kb.vorschlag(x, 0).kg; x.kg = alt; return v; });
    ok(vorgabe === 45, 'Übernommenes Gewicht hat Vorrang vor der Steigerung');
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('training'); });
    const plaene = await p.evaluate(() => { const f = []; for (const tage of [2, 3, 4, 5, 6]) for (const geraete of ['studio', 'kurzhantel']) for (const dauer of [45, 90]) {
      const pl = window.__kb.planErstellen({ ziel: 'muskel', tage, dauer, erfahrung: 'neu', geraete });
      if (pl.tage.length !== tage) f.push(tage + ' Tage: ' + pl.tage.length);
      for (const t of pl.tage) { const ids = t.uebungen.map((x) => x.u); if (ids.length < 3 || ids.length > 10 || new Set(ids).size !== ids.length || t.uebungen.some((x) => !(x.ziel < x.bis))) f.push(tage + '/' + geraete + '/' + dauer + ' ' + t.name + ': ' + ids.join()); } }
      return f; });
    ok(!plaene.length, 'Plan für 2 bis 6 Tage, Studio und Kurzhanteln: 3 bis 10 verschiedene Übungen je Tag' + (plaene.length ? ' – ' + plaene.slice(0, 3).join(' | ') : ''));
    // Planvorschläge nach den Studien (ab 3.18): ab 3 Tagen mit 60 Minuten keine Mängel, sonst die kleinste Änderung
    const maengel = await p.evaluate(() => { const K = window.__kb, f = []; for (const tage of [3, 4, 5, 6]) for (const dauer of [60, 75, 90]) { const o = { ...K.PLAN_STANDARD, tage, dauer };
      const rm = K.planRueckmeldung(K.planErstellen(o), o).filter((x) => !x.ok); if (rm.length) f.push(tage + 'x' + dauer + ': ' + rm[0].text.slice(0, 80)); } return f; });
    ok(!maengel.length, 'Planvorschlag ab 3 Tagen und 60 Minuten ohne Mängel in der Rückmeldung' + (maengel.length ? ' – ' + maengel.join(' | ') : ''));
    ok(await p.evaluate(() => { const K = window.__kb, o = { ...K.PLAN_STANDARD, tage: 2, dauer: 45 }; return K.planRueckmeldung(K.planErstellen(o), o).some((x) => /Mit \d Tagen zu je \d+ Minuten erreicht der Vorschlag alle Richtwerte/.test(x.text)); }), 'Zu wenig Zeit: Rückmeldung nennt die kleinste Änderung ohne Lücke');
    ok(await p.evaluate(() => JSON.stringify(window.__kb.scheibenFuer(62.5).seite) === '[20,1.25]' && window.__kb.scheibenFuer(15) === null), 'Scheibenrechner: 62,5 kg sind 20 und 1,25 pro Seite');
    // Abgleich: neuere Angabe gewinnt, Gelöschtes bleibt gelöscht
    const m = await p.evaluate(() => window.__kb.mische({ a: { id: 'a', t: 1, x: 1 }, b: { id: 'b', t: 5, weg: true } }, { a: { id: 'a', t: 3, x: 2 }, b: { id: 'b', t: 2, x: 9 }, c: { id: 'c', t: 1 } }));
    ok(m.a.x === 2 && m.b.weg && m.c, 'Abgleich: neuere Angabe gewinnt, Gelöschtes bleibt gelöscht');
    ok(!fehler.length, 'keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Layout aller Bildschirme: 360 dunkel, 1280 hell und dunkel
  for (const [breite, schema] of [[360, 'dark'], [1280, 'light'], [1280, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema), funde = [];
    const pruef = async (wo) => { for (const f of await layout(p)) funde.push(wo + ': ' + f); };
    await pruef('Start');
    await p.click(k('vorlage-start-start-pull')); await satz(p, 0, 0, '120', '5'); await pruef('Training mit Pause');
    await p.click(k('ue-menue-0')); await pruef('Übungsmenü'); await p.click(k('ue-zu'));
    await p.click(k('uebung-dazu')); await pruef('Übungen wählen'); await p.click(k('dialog-zu'));
    await p.click(k('mit')); await p.fill(k('mit-name'), 'Maximilian Mustermann'); await p.click(k('mit-dazu')); await p.click(k('mit-dazu')); await pruef('Mit wem trainiert'); await p.click(k('mit-zu'));
    await beenden(p); await pruef('Zusammenfassung'); await p.click(k('fertig-zu'));
    await p.click(k('tab-fortschritt')); await pruef('Fortschritt'); await p.click(k('fs-verlauf')); await pruef('Verlauf'); await p.click('.verlauf-karte'); await pruef('Training');
    await p.click(k('tab-uebungen')); await pruef('Übungen'); await p.click(k('uebung-kreuzheben')); await pruef('Übung');
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-einstellungen')); await pruef('Mehr');
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-5')); await pruef('Plan erstellen');
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-studien')); await p.waitForSelector(k('studie-27433992')); await p.click(k('studie-mehr-27433992')); await pruef('Studien');
    ok(!funde.length, breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell') + ': alles passt' + (funde.length ? ' – ' + funde.join(' | ') : ''));
    ok(!fehler.length, breite + ' px: keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.6: alle Übungen, Gruppen am PC, Reserve-Knöpfe am Handy, Supersatz mit frei gewählter Übung, Dips mit Zusatzgewicht ausgeblendet
  {
    const { ctx, p } = await neueSeite(b, 360, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    const anfang = await p.locator('[data-k^="uebung-"]').count();
    for (let i = 0; i < 15 && await p.$(k('ue-mehr')); i++) { await p.locator(k('ue-mehr')).scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
    const alle = await p.locator('[data-k^="uebung-"]').count();
    ok(anfang >= 50 && anfang <= 80 && alle >= 50 && alle < 80 && !(await p.$(k('ue-mehr'))), 'Übungen: ' + alle + ' bekannte Übungen sichtbar (ab 3.28 kompakt, Spezielles als Varianten)');
    ok(await p.locator('[data-k="uebung-lh-curls"]').count() === 1 && await p.locator('[data-k="uebung-kh-curls"]').count() === 0 && /Bizepscurl/.test(await p.textContent('[data-k="uebung-lh-curls"]')), 'Bizepscurl einmal in der Liste, Kurzhantel als Variante');
    ok(await p.locator('[data-k^="uebung-warrior"]').count() === 0 && /Weitere Übungen zeigen \(\d+\)/.test(await p.textContent(k('selten-zeigen'))), 'Yoga-Übungen ausgeblendet, Knopf „Seltene Übungen zeigen“');
    await p.fill(k('suche'), 'Krieger'); ok(await p.locator('[data-k^="uebung-warrior"]').count() >= 1, 'Suche findet auch seltene Übungen'); await p.fill(k('suche'), '');
    await p.click(k('gruppe-Arme')); await p.click(k('selten-zeigen')); ok(await p.locator('[data-k="uebung-drag-curl"]').count() === 1 && /ausblenden/.test(await p.textContent(k('selten-zeigen'))), 'Seltene Übungen lassen sich einblenden');
    await p.click(k('selten-zeigen')); await p.click(k('gruppe-Alle'));
    await p.fill(k('suche'), 'Zusatzgewicht'); ok(!(await p.$(k('uebung-weighted-dips'))), 'Dips mit Zusatzgewicht ausgeblendet');
    await p.click(k('tab-training')); await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('ok-0-0'));
    await satz(p, 0, 0, '60', '8');
    ok(await p.evaluate(() => [...document.querySelectorAll('[data-k^="rir-0-0-"]')].every((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height >= 44)), 'Reserve-Knöpfe passen auf 360 px (Versagen klein darunter)');
    await p.click(k('rir-0-0-0'));
    const namen = await p.evaluate(() => window.__kb.S.aktiv.uebungen.map((x) => x.u));
    await p.click(k('ue-menue-0')); await p.click(k('ue-supersatz-3'));
    ok(await p.evaluate((n) => { const a = window.__kb.S.aktiv.uebungen; return a[1].u === n[3] && !!a[0].ss && a[0].ss === a[1].ss; }, namen), 'Supersatz mit frei gewählter Übung, sie rückt direkt dahinter');
    await ctx.close();
  }
  // Freunde (ab 3.7) mit nachgebautem Firestore samt Regeln: gym/<uid> nur für die Person selbst und ihre Freund:innen
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.evaluate(() => {
      const K = window.__kb, heute = new Date(), d = heute.getFullYear() + '-' + String(heute.getMonth() + 1).padStart(2, '0') + '-' + String(heute.getDate()).padStart(2, '0');
      const DB = window.__fsDB = { 'freundschaften/ichUid12345_leaUid123456': { von: 'ichUid12345', an: 'leaUid123456', t: 1 }, 'freundschaften/tomUid1234567_ichUid12345': { von: 'tomUid1234567', an: 'ichUid12345', t: 1 },
        'gym/leaUid123456': { name: 'Lea', woche: 3, saetze: 54, serie: 4, letztes: { d, n: 'Push' }, rek: [{ u: 'Bankdrücken', w: '60 kg × 8' }], zus: [{ u: 'ichUid12345', d, n: 'Beine' }, { u: 'tomUid1234567', d, n: 'Beine' }], t: 1 }, 'profile/tomUid1234567': { name: 'Tom', level: 1, xp: 0, t: 1 },
        'gym/fremdUid1234': { name: 'Fremd', woche: 9, t: 1 } };
      window.__regeln = true;
      const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };
      const freund = (a, b) => !!(DB['freundschaften/' + a + '_' + b] || DB['freundschaften/' + b + '_' + a]);
      const darf = (pfad, schreiben) => { const [c, id] = pfad.split('/'); const ich = K.S.nutzer && K.S.nutzer.uid;
        if (c === 'gym') { if (!window.__regeln) nein(); if (id === ich) return; if (schreiben || !freund(ich, id)) nein(); } };
      K.FB.db = {};
      K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, n) => ({ n }), where: (f, op, v) => ({ f, v }), query: (c, w) => ({ c, w }),
        getDocs: async (q) => ({ docs: Object.entries(DB).filter(([k, v]) => k.startsWith(q.c.n + '/') && v[q.w.f] === q.w.v).map(([, v]) => ({ data: () => v })) }),
        getDoc: async (r) => { darf(r.pfad, false); return { exists: () => !!DB[r.pfad], data: () => DB[r.pfad] }; },
        setDoc: async (r, v) => { darf(r.pfad, true); DB[r.pfad] = JSON.parse(JSON.stringify(v)); }, deleteDoc: async (r) => { darf(r.pfad, true); delete DB[r.pfad]; } };
      K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian Chudzik' }; K.S.freunde = null;
      K.zeige('feed');
    });
    await p.waitForSelector(k('freund-leaUid123456'));
    ok(!!(await p.$(k('freund-tomUid1234567'))) && !(await p.$(k('freund-fremdUid1234'))), 'Freunde-Leiste: Lea und Tom, Fremde nicht sichtbar (3.26)');
    await p.click(k('freund-leaUid123456')); await p.waitForSelector(k('freund-woche'));
    const lea = await p.textContent('main');
    ok(/Lea/.test(lea) && /3\s*Trainings/.test(await p.textContent(k('freund-woche'))) && /54\s*Sätze/.test(await p.textContent(k('freund-saetze'))) && /4\s*Wochen in Folge/.test(await p.textContent(k('freund-serie'))) && /Push, heute/.test(lea) && /Bankdrücken\s*60 kg × 8/.test(lea), 'Profil von Lea: Trainings, Sätze, Serie, zuletzt, Rekord (3.26)');
    ok(/Zusammen trainiert: 1 Mal/.test(lea), 'Zusammen trainiert zählt auch, wenn nur Lea mich eingetragen hat (3.17)');
    await p.click(k('zurueck')); await p.click(k('freund-tomUid1234567')); await p.waitForSelector(k('freund-woche'));
    ok(/Tom/.test(await p.textContent('main')) && /Noch nicht im Kraftbuch aktiv/.test(await p.textContent('main')), 'Profil von Tom ohne Kraftbuch mit Namen aus dem Klausurtrainer');
    await p.click(k('zurueck'));
    await p.waitForFunction(() => !!window.__fsDB['gym/ichUid12345']);
    ok(await p.evaluate(() => { const g = window.__fsDB['gym/ichUid12345']; return g.name === 'Fabian' && Number.isInteger(g.woche) && Object.keys(g).every((x) => ['name', 'woche', 'saetze', 'serie', 'letztes', 'rek', 'zus', 't', 'ava'].includes(x)); }), 'Eigener Wochenstand liegt in gym/<uid>, nur erlaubte Felder');
    await p.click(k('tab-profil')); ok(/Fabian/.test(await p.textContent('main')) && !!(await p.$(k('profil-menue'))) && !(await p.$(k('profil-studien'))), 'Profil: Name, Studien und Einstellungen (3.26)');
    // Profilbild und Name ändern (3.26)
    await p.click(k('profil-bearbeiten')); await p.setInputFiles(k('profil-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('zuschnitt') + ' img');
    { const r = await p.locator(k('zuschnitt')).boundingBox(); await p.$eval(k('zuschnitt-zoom'), (el) => { el.value = '2'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + 40, r.y + r.height / 2, { steps: 4 }); await p.mouse.up(); }
    ok(await p.evaluate(() => { const Z = window.__kb.S.dialog.zu; return Z.z === 2 && Z.x > 30; }), 'Profilbild: Zuschneiden mit Vergrößern und Verschieben (3.28)');
    await p.click(k('zuschnitt-ok')); await p.waitForSelector(k('profil-bild') + ' img');
    await p.fill(k('profil-name'), 'Fabi'); await p.click(k('profil-fertig'));
    ok(await p.evaluate(() => { const E = window.__kb.S.db.einst; return E.profilName === 'Fabi' && /^data:image\/jpeg/.test(E.profilBild); }) && !!(await p.$(k('tab-profil') + ' img')) && /Fabi/.test(await p.textContent('main')), 'Profilbild und Name gespeichert, Bild im Reiter');
    await p.waitForFunction(() => (window.__fsDB['gym/ichUid12345'] || {}).name === 'Fabi');
    ok(true, 'Wochenstand mit neuem Namen');
    await p.evaluate(() => { const E = window.__kb.S.db.einst; delete E.profilName; delete E.profilBild; window.__kb.render(); });
    // Freund als Trainingspartner auswählen (3.11.1)
    await p.click(k('tab-training')); await p.click(k('vorlage-start-start-push')); await satz(p, 0, 0, '40', '8');
    await p.click(k('mit')); await p.waitForSelector(k('mit-freund-leaUid123456'));
    ok((await layout(p)).length === 0, 'Freunde-Auswahl passt in die Breite ' + JSON.stringify(await layout(p)));
    await p.click(k('mit-freund-leaUid123456'));
    ok(await p.evaluate(() => JSON.stringify(window.__kb.S.aktiv.mit)) === '[{"n":"Lea","uid":"leaUid123456"}]' && await p.getAttribute(k('mit-freund-leaUid123456'), 'aria-pressed') === 'true', 'Freundin Lea als Trainingspartnerin ausgewählt (mit Kennung)');
    await p.click(k('mit-zu')); await beenden(p); await p.click(k('fertig-zu'));
    await p.evaluate(() => { window.__kb.S.freunde = null; window.__kb.zeige('freund', { id: 'leaUid123456' }); }); await p.waitForSelector(k('zusammen-leaUid123456'));
    ok(/Zusammen trainiert: 1 Mal/.test(await p.textContent(k('zusammen-leaUid123456'))), 'Profil von Lea: „Zusammen trainiert: 1 Mal“ (derselbe Tag zählt einmal, auch wenn beide sich eintragen)');
    await p.waitForFunction(() => ((window.__fsDB['gym/ichUid12345'] || {}).zus || []).some((z) => z.u === 'leaUid123456'));
    ok(true, 'Eigener Wochenstand enthält das gemeinsame Training mit Lea (zus)');
    await p.evaluate(() => { location.hash = '#freund-neuUid1234567'; window.__kb.einladungAusAdresse(); });
    await p.waitForFunction(() => !!window.__fsDB['freundschaften/ichUid12345_neuUid1234567']);
    ok(!/#freund-/.test(await p.evaluate(() => location.hash)), 'Einladungslink verbindet und verschwindet aus der Adresse');
    await p.evaluate(() => window.__kb.zeige('freund', { id: 'leaUid123456' })); await p.click(k('freund-menue')); await p.click(k('entfernen-leaUid123456'));
    await p.waitForFunction(() => !window.__fsDB['freundschaften/ichUid12345_leaUid123456']);
    ok(!(await p.$(k('freund-leaUid123456'))), 'Freund entfernen (über das Menü im Profil) löscht die Freundschaft');
    ok((await layout(p)).length === 0, '390 px: Freunde passen in die Breite ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => { window.__kb.S.nutzer = null; window.__kb.zeige('feed'); });
    ok(!!(await p.$(k('feed-zu-mehr'))) && !fehler.length, 'Ohne Anmeldung: Anmelden-Knopf, keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.15: Feed mit Workout-Posts und Foto, nachgebautes Firestore samt Regeln (lesen alle Angemeldeten, schreiben nur die Person selbst)
  for (const breite of [360, 390]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, breite === 360 ? 'dark' : 'light');
    await p.evaluate(() => {
      const K = window.__kb, DB = window.__fsDB = {}, jetzt = Date.now();
      for (let i = 0; i < 12; i++) DB['feed/leaUid123456_' + i] = { uid: 'leaUid123456', sicht: ['leaUid123456', 'ichUid12345'], name: 'Lea', t: jetzt - (i + 1) * 3600000, titel: 'Beine ' + i, text: i ? '' : 'Neuer Rekord beim Kreuzheben, mit einem langen Text, der auf schmalen Bildschirmen sauber umbrechen muss.', dauer: 62, saetze: 18, kg: 5400, uebungen: ['Kniebeuge', 'Kreuzheben'], likes: [] };
      const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };
      K.FB.db = {};
      K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, ...t) => ({ n: t.join('/') }), orderBy: (f, r) => ({ orderBy: f, r }), limit: (n) => ({ limit: n }), startAfter: (d) => ({ startAfter: d }),
        query: (c, ...teile) => ({ c, teile }), where: (f, op, v) => ({ wo: { f, op, v } }), arrayUnion: (u) => ({ dazu: u }), arrayRemove: (u) => ({ weg: u }),
        getDocs: async (q) => { if (!window.__kb.S.nutzer) nein(); if (/kommentare/.test(q.c.n) && window.__kommRegeln === false) nein(); const auf = q.teile.some((x) => x.r === 'asc');
          let l = Object.entries(DB).filter(([x]) => x.startsWith(q.c.n + '/') && !x.slice(q.c.n.length + 1).includes('/')).map(([x, v]) => ({ id: x.slice(q.c.n.length + 1), data: () => v })).sort((x, y) => (auf ? 1 : -1) * (x.data().t - y.data().t));
          const wo = q.teile.find((x) => x.wo); if (wo) { const { f, op, v } = wo.wo; if (q.c.n === 'feed' && !(op === 'array-contains' && f === 'sicht' && v === window.__kb.S.nutzer.uid) && !(op === '==' && f === 'uid' && v === window.__kb.S.nutzer.uid)) nein();
            l = l.filter((x) => (op === 'array-contains' ? (x.data()[f] || []).includes(v) : x.data()[f] === v)); }
          if (q.c.n === 'feed' && !wo) nein(); // ab 3.21: der Feed darf nur nach der eigenen Kennung fragen
          const sa = q.teile.find((x) => x.startAfter), li = q.teile.find((x) => x.limit); if (sa) l = l.slice(l.findIndex((x) => x.id === sa.startAfter.id) + 1); return { docs: l.slice(0, li ? li.limit : 99) }; },
        setDoc: async (r, v) => { const ich = window.__kb.S.nutzer.uid; if (v.uid !== ich || JSON.stringify(v).length > 1000000) nein(); if (/kommentare/.test(r.pfad) && (r.pfad.split('/').length !== 4 || v.text.length > 300)) nein(); DB[r.pfad] = JSON.parse(JSON.stringify(v)); },
        updateDoc: async (r, v) => { const d = DB[r.pfad], ich = window.__kb.S.nutzer.uid; if (Object.keys(v).join() === 'sicht' && d.uid === ich && v.sicht.includes(ich)) { d.sicht = v.sicht; return; } if (Object.keys(v).join() !== 'likes') nein(); const x = v.likes;
          if (x.dazu) { if (x.dazu !== ich) nein(); d.likes = [...new Set([...(d.likes || []), ich])]; } else { if (x.weg !== ich) nein(); d.likes = (d.likes || []).filter((u) => u !== ich); } },
        deleteDoc: async (r) => { const ich = window.__kb.S.nutzer.uid, post = DB[r.pfad.split('/').slice(0, 2).join('/')]; if (DB[r.pfad].uid !== ich && !(/kommentare/.test(r.pfad) && post && post.uid === ich)) nein(); delete DB[r.pfad]; } };
    });
    await p.evaluate(() => { window.__fsDB['feed/fremdUid1234_1'] = { uid: 'fremdUid1234', name: 'Fremd', t: Date.now(), titel: 'Geheim', sicht: ['fremdUid1234'] }; });
    await p.click(k('tab-feed')); await p.waitForSelector(k('feed-anmelden'));
    ok(true, breite + ' px: Feed ohne Anmeldung zeigt den Hinweis auf Mehr');
    await p.evaluate(() => { window.__kb.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian Chudzik' }; window.__kb.render(); });
    await p.waitForSelector(k('post-leaUid123456_0'));
    ok(!(await p.$(k('post-fremdUid1234_1'))), 'Feed nur von Freunden: fremder Post unsichtbar (3.21)');
    ok((await p.$$('[data-k^="post-leaUid"]')).length === 10 && /Lea/.test(await p.textContent(k('post-leaUid123456_0'))) && /Neuer Rekord/.test(await p.textContent(k('post-leaUid123456_0'))), 'Feed zeigt die neuesten 10 Posts mit Name und Text');
    await p.click(k('feed-mehr')); await p.waitForSelector(k('post-leaUid123456_11'));
    ok(!(await p.$(k('feed-mehr'))), 'Ältere Posts laden zeigt die restlichen, danach kein Knopf mehr');
    await p.click(k('stark-leaUid123456_0')); await p.waitForFunction(() => (window.__fsDB['feed/leaUid123456_0'].likes || []).includes('ichUid12345'));
    ok(/Stark · 1/.test(await p.textContent(k('stark-leaUid123456_0'))), '„Stark“ für Leas Post gesetzt');
    // Kommentare (3.17)
    await p.evaluate(() => { window.__fsDB['feed/leaUid123456_0/kommentare/leaUid123456_1'] = { uid: 'leaUid123456', name: 'Lea', t: Date.now() - 60000, text: 'Danke fürs Mitkommen!' }; });
    await p.click(k('komm-auf-leaUid123456_0')); await p.waitForSelector(k('komm-leaUid123456_1'));
    await p.fill(k('komm-text-leaUid123456_0'), 'Starke Leistung, nächstes Mal wieder zusammen?'); await p.click(k('komm-senden-leaUid123456_0'));
    await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.startsWith('feed/leaUid123456_0/kommentare/ichUid12345_')));
    ok(/Starke Leistung/.test(await p.textContent(k('kommentare-leaUid123456_0'))) && /Kommentieren · 2/.test(await p.textContent(k('komm-auf-leaUid123456_0'))) && !(await p.$(k('komm-weg-leaUid123456_1'))), breite + ' px: Kommentar geschrieben, fremde Kommentare unter fremdem Post nicht löschbar');
    ok((await p.$$('[data-k^="post-leaUid"]')).length === 12, 'Kommentare erscheinen nicht als eigene Posts');
    { const id = await p.evaluate(() => Object.keys(window.__fsDB).find((x) => x.startsWith('feed/leaUid123456_0/kommentare/ichUid12345_')).split('/').pop());
      ok(!(await p.$(k('komm-leaUid123456_1') + '[data-lang]')) && !!(await p.$(k('komm-' + id) + '[data-lang]')), 'Nur eigene Kommentare lassen sich durch langes Drücken löschen, kein Kreuz (3.26)');
      await p.evaluate((x) => document.querySelector('[data-k="komm-' + x + '"]').dispatchEvent(new Event('lang')), id); await p.click(k('komm-loeschen-' + id));
      await p.waitForFunction((x) => !window.__fsDB['feed/leaUid123456_0/kommentare/' + x], id);
      ok(!!(await p.$(k('kommentare-leaUid123456_0'))) && !(await p.$(k('komm-' + id))), 'Eigener Kommentar gelöscht, Blatt bleibt offen (3.26)');
      if (process.env.FEED_BILD) await p.screenshot({ path: process.env.FEED_BILD + '-komm-' + breite + '.png' });
      await p.fill(k('komm-text-leaUid123456_0'), 'Starke Leistung, nächstes Mal wieder zusammen?'); await p.click(k('komm-senden-leaUid123456_0'));
      await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.startsWith('feed/leaUid123456_0/kommentare/ichUid12345_'))); }
    // 3.25: Safari meldet kein focusout, wenn das Feld beim Neuzeichnen verschwindet. Neue Posts müssen trotzdem erscheinen.
    await p.focus(k('komm-text-leaUid123456_0'));
    await p.waitForTimeout(500); const leise = await p.evaluate(async () => { const K = window.__kb, stopp = (e) => e.stopImmediatePropagation(); window.addEventListener('focusout', stopp, true);
      window.__fsDB['feed/leaUid123456_neu'] = { uid: 'leaUid123456', sicht: ['leaUid123456', 'ichUid12345'], name: 'Lea', t: Date.now(), titel: 'Ganz neu', likes: [] };
      K.S.feed.t = 0; await K.feedLaden(); const waehrend = !!document.querySelector('[data-k="post-leaUid123456_neu"]');
      const feld = document.querySelector('[data-k="komm-text-leaUid123456_0"]'); feld.parentNode.removeChild(feld); await new Promise((r) => setTimeout(r, 900));
      window.removeEventListener('focusout', stopp, true); const danach = !!document.querySelector('[data-k="post-leaUid123456_neu"]'); delete window.__fsDB['feed/leaUid123456_neu']; K.S.feed.t = 0; await K.feedLaden(); return { waehrend, danach, wartet: !!K.S.renderWartet }; });
    ok(!leise.waehrend && leise.danach && !leise.wartet, breite + ' px: Neuer Post erscheint auch ohne focusout (iPhone), Tippen wird nicht gestört ' + JSON.stringify(leise));
    ok(!!(await p.$(k('freunde-leiste'))) && !!(await p.$(k('kopf-einladen'))) && !!(await p.$(k('leiste-einladen'))), breite + ' px: Instagram-Kopf mit runden Bildern und Einladen');
    ok((await layout(p)).length === 0, breite + ' px: Kommentare passen in die Breite ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => { window.__kommRegeln = false; window.__kb.S.komm = {}; window.__kb.S.dialog = null; window.__kb.render(); }); await p.click(k('komm-auf-leaUid123456_1')); await p.waitForSelector(k('komm-regeln'));
    ok(true, 'Ohne veröffentlichte Regel: Hinweis „Kommentare werden gerade eingerichtet“'); await p.evaluate(() => { window.__kommRegeln = true; window.__kb.S.dialog = null; window.__kb.render(); });
    // Eigenes Training beenden und mit Foto posten
    await p.click(k('tab-training')); await p.click(k('vorlage-start-start-push')); await satz(p, 0, 0, '40', '8'); await beenden(p);
    await p.click(k('fertig-posten')); await p.waitForSelector(k('posten-foto'));
    ok((await layout(p)).length === 0, breite + ' px: Posten-Blatt passt in die Breite ' + JSON.stringify(await layout(p)));
    await p.setInputFiles(k('posten-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('posten-vorschau'));
    await p.fill(k('posten-text'), 'Guter Push-Tag');
    await p.click(k('posten-los')); await p.waitForFunction(() => Object.keys(window.__fsDB).some((x) => x.startsWith('feed/ichUid12345_')));
    const mein = await p.evaluate(() => Object.entries(window.__fsDB).find(([x]) => x.startsWith('feed/ichUid12345_')));
    ok(mein[1].text === 'Guter Push-Tag' && mein[1].name === 'Fabian' && /^data:image\/jpeg;base64,/.test(mein[1].bild) && mein[1].saetze === 1 && Object.keys(mein[1]).every((x) => ['uid', 'name', 't', 'titel', 'text', 'dauer', 'saetze', 'kg', 'uebungen', 'bild', 'tr', 'likes', 'sicht'].includes(x)) && mein[1].sicht[0] === 'ichUid12345', 'Post mit Foto liegt in feed/<uid>_<training>, nur erlaubte Felder');
    const pid = mein[0].split('/')[1]; await p.waitForSelector(k('post-' + pid) + ' img.post-bild');
    ok(await p.evaluate(() => window.__kb.S.ansicht) === 'feed' && await p.evaluate((x) => document.querySelector('[data-k="post-' + x + '"]') === document.querySelector('[data-k^="post-"]'), pid), 'Nach dem Posten steht der eigene Post mit Foto oben im Feed');
    await p.waitForTimeout(300);
    ok((await layout(p)).length === 0, breite + ' px: Feed passt in die Breite ' + JSON.stringify(await layout(p)));
    if (process.env.FEED_BILD) await p.screenshot({ path: process.env.FEED_BILD + '-' + breite + '.png', fullPage: false });
    if (process.env.FEED_BILD) { await p.click(k('tab-profil')); await p.waitForTimeout(200); await p.screenshot({ path: process.env.FEED_BILD + '-profil-' + breite + '.png' }); await p.click(k('tab-feed')); }
    if (process.env.FEED_BILD && breite === 390) { // ab 3.28: Ansichten auf PC und Tablet zum Anschauen
      for (const [bb, hh] of [[1280, 860], [820, 1180]]) { await p.setViewportSize({ width: bb, height: hh });
        for (const t of ['profil', 'fortschritt', 'feed', 'training']) { await p.click(k('tab-' + t)); await p.waitForTimeout(250); await p.screenshot({ path: process.env.FEED_BILD + '-gross-' + t + '-' + bb + '.png' }); } }
      await p.setViewportSize({ width: 390, height: 844 }); await p.click(k('tab-feed')); }
    // Großes Foto: wird unter die Grenze verkleinert
    const gross = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const g = c.getContext('2d'); for (let i = 0; i < 4000; i++) { g.fillStyle = 'hsl(' + (i * 37 % 360) + ',80%,' + (i * 13 % 90) + '%)'; g.fillRect(Math.random() * 4000, Math.random() * 3000, 60, 60); }
      const blob = await new Promise((r) => c.toBlob(r, 'image/png')); const d = await window.__kb.bildVerkleinern(blob); const i = new Image(); i.src = d; await i.decode(); return { n: d.length, w: i.naturalWidth, h: i.naturalHeight }; });
    ok(gross.n <= 400000 && Math.max(gross.w, gross.h) <= 1080, 'Großes Foto (4000 × 3000) wird auf ' + gross.w + ' × ' + gross.h + ' und ' + Math.round(gross.n / 1000) + ' KB verkleinert');
    await p.click(k('post-menue-' + pid)); await p.click(k('post-loeschen-' + pid)); await p.click(k('post-loeschen-ja')); await p.waitForFunction((x) => !window.__fsDB['feed/' + x], pid);
    ok(!(await p.$(k('post-' + pid))) && !fehler.length, 'Eigenen Post löschen (zweimal tippen), keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.24: ruhigeres Design (Fabian 08.12.2026: „es soll professioneller aussehen“): kein Farbschleier, Reiterleiste am unteren Rand über die
  // ganze Breite, ohne Plan ist „Leeres Training starten“ die Hauptaktion vor der Plan-Karte, KI-Punkt überdeckt die Reiter nicht
  for (const [breite, schema] of [[390, 'light'], [360, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    const d = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), t = r('.tabs'), ki = r('.ki-punkt'), leer = document.querySelector('[data-k="start-leer"]'), plan = document.querySelector('[data-k="plan-cta"]');
      return { himmel: getComputedStyle(document.getElementById('himmel')).display, links: t.left, rechts: innerWidth - t.right, unten: innerHeight - t.bottom, kiUeber: ki.bottom <= t.top,
        haupt: leer.classList.contains('haupt'), vorPlan: !!plan && !!(leer.compareDocumentPosition(plan) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
    ok(d.himmel === 'none' && Math.abs(d.links) < 1 && Math.abs(d.rechts) < 1 && Math.abs(d.unten) < 1 && d.kiUeber && d.haupt && d.vorPlan && !fehler.length,
      'Design 3.24 (' + breite + ', ' + schema + '): Reiter unten über die ganze Breite, KI-Punkt darüber, leeres Training als Hauptaktion vor dem Plan ' + JSON.stringify(d) + (fehler.length ? ' ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.23: Essen mit Foto (Fabian: „Essen tracken und fotografieren, gerne das Foto vom Essen in den Feed stellen“), Makros noch nicht
  for (const [breite, schema] of [[390, 'light'], [360, 'dark']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    await p.waitForSelector(k('essen-heute'));
    ok(/Noch nichts eingetragen/.test(await p.textContent(k('essen-heute'))), breite + ' px: Karte „Essen heute“ auf der Trainingsseite');
    await p.setInputFiles(k('essen-foto-datei'), path.join(WURZEL, 'icon-512.png')); await p.waitForSelector(k('essen-vorschau'));
    ok(!(await p.$(k('essen-posten'))), 'Ohne Anmeldung kein Schalter „Auch im Feed posten“');
    ok((await layout(p)).length === 0, breite + ' px: Blatt „Mahlzeit eintragen“ passt in die Breite ' + JSON.stringify(await layout(p)));
    await p.click(k('essen-art-mittag')); await p.fill(k('essen-notiz'), 'Reis mit Hähnchen und Brokkoli'); await p.click(k('essen-speichern'));
    await p.waitForSelector('[data-k^="essen-mini-"] img');
    const e1 = await p.evaluate(() => Object.values(window.__kb.S.db.essen)[0]);
    const lsGross = await p.evaluate(() => localStorage.getItem('kb-db').length), idb = await p.evaluate((id) => window.__kb.fotoDaten(id), e1.id);
    ok(e1.art === 'mittag' && e1.foto === true && e1.notiz === 'Reis mit Hähnchen und Brokkoli' && !e1.bild && !e1.makros && lsGross < 60000 && /^data:image\/jpeg;base64,/.test(idb),
      'Mahlzeit gespeichert: Art, Notiz, Foto im Browser (IndexedDB), nicht in localStorage, keine Makros');
    await p.click(k('essen-tagebuch')); await p.waitForSelector(k('essen-' + e1.id) + ' img.essen-bild');
    ok(/Heute/.test(await p.textContent('main')) && /Mittagessen/.test(await p.textContent(k('essen-' + e1.id))) && /Brokkoli/.test(await p.textContent(k('essen-' + e1.id))), 'Tagebuch zeigt die Mahlzeit unter „Heute“ mit Foto und Notiz');
    ok(!(await p.$(k('essen-posten-' + e1.id))), 'Ohne Anmeldung kein Knopf „Im Feed posten“');
    await p.click(k('essen-neu-ohne')); await p.click(k('essen-art-snack')); await p.fill(k('essen-notiz'), 'Apfel'); await p.click(k('essen-speichern'));
    await p.waitForFunction(() => Object.values(window.__kb.S.db.essen).length === 2);
    const e2 = await p.evaluate(() => Object.values(window.__kb.S.db.essen).find((e) => e.notiz === 'Apfel'));
    ok(e2.art === 'snack' && !e2.foto, 'Mahlzeit ohne Foto eintragen');
    await p.waitForTimeout(250);
    ok((await layout(p)).length === 0, breite + ' px: Tagebuch passt in die Breite ' + JSON.stringify(await layout(p)));
    if (process.env.ESSEN_BILD) await p.screenshot({ path: process.env.ESSEN_BILD + '-' + breite + '.png' });
    // Nach dem Neuladen kommt das Foto aus dem Browser
    await p.reload(); await p.waitForSelector(k('essen-' + e1.id) + ' img.essen-bild');
    ok(true, 'Nach dem Neuladen: Foto aus dem Browser');
    // Anmelden: Abgleich legt Einträge und Foto getrennt ab, Posten in den Feed
    await p.evaluate(() => {
      const K = window.__kb, DB = window.__fsDB = {}, ich = 'ichUid12345';
      const nein = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; };
      const FELDER = ['uid', 'name', 't', 'titel', 'text', 'dauer', 'saetze', 'kg', 'uebungen', 'bild', 'tr', 'likes', 'sicht'];
      K.FB.db = {};
      K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), collection: (db, ...t) => ({ n: t.join('/') }), limit: (n) => ({ limit: n }), query: (c, ...teile) => ({ c, teile }), where: (f, op, v) => ({ wo: { f, op, v } }),
        getDoc: async (r) => ({ exists: () => !!DB[r.pfad], data: () => JSON.parse(JSON.stringify(DB[r.pfad])) }),
        getDocs: async (q) => ({ docs: Object.entries(DB).filter(([x, v]) => x.startsWith(q.c.n + '/') && v.uid === ich).map(([x, v]) => ({ id: x.split('/')[1], data: () => v })) }),
        setDoc: async (r, v) => { const t = r.pfad.split('/'); if (t[0] === 'nutzer') { if (t[1] !== ich) nein(); }
          else if (t[0] === 'feed') { if (v.uid !== ich || !Object.keys(v).every((x) => FELDER.includes(x)) || String(v.titel).length > 60 || String(v.tr).length > 40 || (v.bild || '').length > 700000 || !v.sicht.includes(ich)) nein(); } else nein();
          if (JSON.stringify(v).length > 1000000) nein(); DB[r.pfad] = JSON.parse(JSON.stringify(v)); },
        updateDoc: async (r, v) => { Object.assign(DB[r.pfad], v); },
        deleteDoc: async (r) => { delete DB[r.pfad]; } };
      K.S.freunde = { liste: [{ uid: 'leaUid123456', name: 'Lea' }], t: Date.now() };
      K.S.nutzer = { uid: ich, displayName: 'Fabian Chudzik' }; K.abgleich();
    });
    await p.waitForFunction((id) => window.__fsDB['nutzer/ichUid12345/daten/gym-essen'] && window.__fsDB['nutzer/ichUid12345/daten/gym-foto-' + id], e1.id);
    const online = await p.evaluate((id) => ({ e: window.__fsDB['nutzer/ichUid12345/daten/gym-essen'], f: window.__fsDB['nutzer/ichUid12345/daten/gym-foto-' + id] }), e1.id);
    ok(Object.keys(online.e.essen).length === 2 && !JSON.stringify(online.e).includes('data:image') && /^data:image\/jpeg/.test(online.f.bild), 'Abgleich: Mahlzeiten ohne Foto in gym-essen, Foto in eigenem Dokument (auch wenn vor der Anmeldung fotografiert)');
    await p.click(k('essen-posten-' + e1.id)); await p.waitForFunction((id) => window.__fsDB['feed/ichUid12345_essen-' + id], e1.id);
    const post = await p.evaluate((id) => window.__fsDB['feed/ichUid12345_essen-' + id], e1.id);
    ok(post.titel === 'Mittagessen' && post.text === 'Reis mit Hähnchen und Brokkoli' && /^data:image\/jpeg/.test(post.bild) && post.tr === 'essen-' + e1.id && post.sicht.includes('leaUid123456') && post.dauer === undefined,
      'Im Feed posten: Post mit Foto, Art und Notiz, sichtbar für Freunde, Felder wie die bestehende Feed-Regel');
    await p.waitForFunction((id) => !document.querySelector('[data-k="essen-posten-' + id + '"]') && /im Feed/.test(document.querySelector('[data-k="essen-' + id + '"]').textContent), e1.id);
    ok(true, 'Nach dem Posten: Mahlzeit trägt „im Feed“, kein zweiter Post-Knopf');
    // Neue Mahlzeit gleich beim Speichern posten
    await p.setInputFiles(k('essen-neu-datei'), path.join(WURZEL, 'icon-192.png')); await p.waitForSelector(k('essen-posten'));
    await p.click(k('essen-art-abend')); await p.check(k('essen-posten')); await p.click(k('essen-speichern'));
    await p.waitForFunction(() => Object.keys(window.__fsDB).filter((x) => x.startsWith('feed/ichUid12345_essen-')).length === 2);
    ok(true, 'Schalter „Auch im Feed posten“ postet beim Speichern');
    await p.click(k('tab-feed')); await p.waitForSelector(k('post-ichUid12345_essen-' + e1.id) + ' img.post-bild');
    ok(/Mahlzeit/.test(await p.textContent(k('post-ichUid12345_essen-' + e1.id))) && /Mittagessen/.test(await p.textContent(k('post-ichUid12345_essen-' + e1.id))), 'Feed zeigt die Mahlzeit mit Foto und Kennzeichnung');
    // Vorbereitung für die spätere KI-Schätzung: Makros werden nur angezeigt, wenn sie da sind
    await p.evaluate(() => window.__kb.zeige('essen'));
    ok(!(await p.$('[data-k^="essen-makros-"]')), 'Keine Makros, solange keine geschätzt sind');
    await p.evaluate((id) => window.__kb.essenMakrosSetzen(id, { kcal: 650.4, eiweiss: 45, kohlenhydrate: 70, fett: 18 }), e1.id);
    ok(/Geschätzt: 650 kcal · 45 g Eiweiß/.test(await p.textContent(k('essen-makros-' + e1.id))), 'Vorbereitet: gespeicherte Makros erscheinen auf der Karte');
    // ab 3.53: Eiweiß von Hand, Tagesziel 1,6 g/kg (ohne Gewicht 75 kg → 120 g)
    await p.click(k('essen-bearbeiten-' + e2.id)); await p.waitForSelector(k('essen-eiweiss')); await p.click(k('eiweiss-plus-20')); await p.click(k('eiweiss-plus-20'));
    ok((await layout(p)).length === 0, breite + ' px: Eiweißfeld passt ' + JSON.stringify(await layout(p)));
    await p.click(k('essen-speichern')); await p.waitForFunction((id) => (window.__kb.S.db.essen[id].makros || {}).eiweiss === 40, e2.id);
    ok(/85 von 120 g/.test(await p.textContent(k('eiweiss-karte'))) && /40 g Eiweiß/.test(await p.textContent(k('essen-makros-' + e2.id))) && !/Geschätzt/.test(await p.textContent(k('essen-makros-' + e2.id))) && (await layout(p)).length === 0,
      breite + ' px: Eiweiß-Zähler ' + JSON.stringify([await p.textContent(k('eiweiss-karte')), await layout(p)]));
    // Anderes Gerät: Foto fehlt im Browser und kommt aus Firestore
    await p.evaluate((id) => new Promise((ok) => { window.__kb.FOTOS.clear(); const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const tx = r.result.transaction('fotos', 'readwrite'); tx.objectStore('fotos').delete(id); tx.oncomplete = ok; }; }), e1.id);
    await p.evaluate(() => window.__kb.render()); await p.waitForSelector(k('essen-' + e1.id) + ' img.essen-bild');
    ok(true, 'Foto fehlt im Browser: wird aus dem eigenen Dokument geladen');
    // Löschen: Eintrag, Foto online und Post im Feed
    await p.click(k('essen-loeschen-' + e1.id)); await p.click(k('essen-loeschen-' + e1.id));
    await p.waitForFunction((id) => !window.__fsDB['feed/ichUid12345_essen-' + id] && !window.__fsDB['nutzer/ichUid12345/daten/gym-foto-' + id], e1.id);
    ok(!(await p.$(k('essen-' + e1.id))) && await p.evaluate((id) => window.__kb.S.db.essen[id].weg === true, e1.id), 'Mahlzeit löschen entfernt Eintrag, Foto und Post');
    ok(!fehler.length, breite + ' px: Essen ohne Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.8: Varianten in der Übung wählen statt doppelter Einträge (Fabian: „Scott-Curl und Langhantel-Scott-Curl doppeln sich“)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste')); await p.fill(k('suche'), 'Scott');
    const treffer = await p.evaluate(() => [...document.querySelectorAll('[data-k^="uebung-"]')].map((e) => e.dataset.k));
    ok(treffer.includes('uebung-preacher-curl') && !treffer.some((t) => /barbell-preacher|db-preacher|machine-preacher/.test(t)) && /5 Varianten/.test(await p.textContent(k('uebung-preacher-curl'))),
      'Scott-Curl steht einmal in der Liste, mit 5 Varianten (' + treffer.join(', ') + ')');
    await p.fill(k('suche'), 'Langhantel-Scott');
    ok(await p.locator(k('uebung-preacher-curl')).count() === 1, 'Suche nach einer Variante findet die Übung');
    await p.click(k('uebung-preacher-curl')); await p.click(k('variante-barbell-preacher-curl'));
    ok(/Langhantel/.test(await p.textContent('h1')) && await p.getAttribute(k('variante-barbell-preacher-curl'), 'aria-pressed') === 'true', 'In der Übung die Variante wählen');
    await p.click(k('tab-training')); await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('ok-0-0'));
    const dazu = async () => { await p.click(k('uebung-dazu')); await p.fill(k('wahl-suche'), 'Scott'); await p.click(k('wahl-preacher-curl')); await p.click(k('wahl-los'));
      return p.evaluate(() => window.__kb.S.aktiv.uebungen.length - 1); };
    const xi = await dazu();
    ok(await p.locator(k('varianten-' + xi) + ' option').count() === 5 && !(await p.$(k('ue-' + xi) + ' ' + k('variante-db-preacher-curl'))), 'Im Training kompakte Auswahl statt Knopfliste (3.17)');
    await p.selectOption(k('varianten-' + xi), 'db-preacher-curl');
    ok(await p.evaluate((i) => window.__kb.S.aktiv.uebungen[i].u, xi) === 'db-preacher-curl' && /Kurzhantel/.test(await p.textContent(k('ue-' + xi))), 'Im Training die Variante wechseln');
    await satz(p, xi, 0, '12', '10'); await beenden(p); await p.click(k('fertig-zu'));
    await p.click(k('tab-training')); await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('ok-0-0'));
    const xi2 = await dazu();
    ok(await p.evaluate((i) => window.__kb.S.aktiv.uebungen[i].u, xi2) === 'db-preacher-curl', 'Beim nächsten Mal kommt die zuletzt trainierte Variante');
    ok(!fehler.length, 'Varianten: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.10: KI-Rückmeldung zum Plan (KI-Zentrale nachgestellt)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light'), anfragen = [];
    await ctx.route('**/.netlify/functions/ki', async (route) => {
      anfragen.push({ body: JSON.parse(route.request().postData() || '{}'), auth: route.request().headers()['authorization'] });
      if (anfragen[anfragen.length - 1].body.was === 'essen') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, essen: true, name: 'Hähnchen mit Reis', kcal: 650, eiweiss: 48, kohlenhydrate: 70, fett: 14, sicher: 'mittel', hinweis: 'Öl ist schwer zu sehen.' }) });
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, urteil: 'Solider Plan (Pelland u. a. 2026).', gut: ['Jeder Muskel zweimal pro Woche.'],
        aendern: ['Mehr Sätze für den Rücken an Tag 2 (Pelland u. a. 2026).'], studien: [{ nr: 1, name: 'Pelland u. a. 2026', titel: 'Dose Response', autoren: 'Pelland u. a.', jahr: 2026, art: 'Metaanalyse', thema: 'volumen', doi: '10.1/x' }], von: { name: 'GPT-OSS 120B' } }) });
    });
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-3'));
    ok(await p.locator(k('ki-plan-anmelden')).count() === 1, 'KI-Rückmeldung: ohne Anmeldung ein Hinweis');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian', getIdToken: async () => 'test-ausweis' }; K.render(); });
    await p.click(k('ki-plan-fragen')); await p.waitForSelector(k('ki-plan-urteil'));
    const a = anfragen[0];
    ok(a && a.body.was === 'trainingsplan' && a.auth === 'Bearer test-ausweis' && a.body.plan.tage.length === 3 && a.body.plan.tage[0].uebungen.every((x) => x.name && x.saetze >= 1 && x.ziel >= 1)
      && Object.keys(a.body.wochensaetze).includes('Brust') && a.body.optionen.tage === 3 && a.body.sprache === 'de' && await p.getAttribute(k('ki-plan-urteil'), 'translate') === 'no', 'KI-Rückmeldung: Plan mit Tagen, Übungen, Sätzen und Sätzen pro Muskel geht mit Ausweis an die KI-Zentrale');
    ok(/Solider Plan/.test(await p.textContent(k('ki-plan-urteil'))) && /zweimal/.test(await p.textContent(k('ki-plan-gut'))) && /Rücken/.test(await p.textContent(k('ki-plan-aendern')))
      && /Pelland u\. a\. 2026: Dose Response/.test(await p.textContent(k('ki-plan-studien'))) && !/\[S\d/.test(await p.textContent(k('ki-plan'))), 'KI-Rückmeldung: Urteil, Gutes, Vorschläge und Studien');
    await p.click(k('plan-satz-mehr-0-0'));
    ok(await p.locator(k('ki-plan-urteil')).count() === 0 && await p.locator(k('ki-plan-fragen')).count() === 1, 'Plan geändert: die alte Rückmeldung verschwindet');
    // ab 3.94: Nährwerte einer Mahlzeit aus dem Foto
    await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0, 0, 1200, 900);
      window.__kb.S.dialog = { art: 'essen', zeit: Date.now(), bild: c.toDataURL('image/jpeg', 0.8) }; window.__kb.render(); });
    await p.click(k('essen-ki-los')); await p.waitForSelector(k('essen-ki-ergebnis'));
    const ea = anfragen[anfragen.length - 1];
    ok(ea.body.was === 'essen' && /^data:image\/jpeg;base64,/.test(ea.body.bild) && ea.body.bild.length < 300000 && ea.auth === 'Bearer test-ausweis', 'KI-Makros: Foto geht verkleinert mit Ausweis an die KI');
    ok(await p.inputValue(k('essen-eiweiss')) === '48' && await p.inputValue(k('essen-kcal')) === '650' && await p.inputValue(k('essen-fett')) === '14' && /Hähnchen mit Reis/.test(await p.textContent(k('essen-ki-ergebnis'))) && (await layout(p)).length === 0,
      'KI-Makros: Zahlen stehen in den Feldern ' + JSON.stringify(await layout(p)));
    await p.fill(k('essen-kcal'), '700'); await p.click(k('essen-speichern'));
    await p.waitForFunction(() => Object.values(window.__kb.S.db.essen).some((e) => e.makros && e.makros.kcal === 700));
    const em = await p.evaluate(() => Object.values(window.__kb.S.db.essen).find((e) => e.makros && e.makros.kcal === 700).makros);
    ok(em.eiweiss === 48 && em.kohlenhydrate === 70 && em.fett === 14 && em.quelle === 'ki' && /Hähnchen/.test(await p.evaluate(() => Object.values(window.__kb.S.db.essen).find((e) => e.makros).notiz || '')), 'KI-Makros: geänderte Zahl wird gespeichert, als Schätzung markiert ' + JSON.stringify(em));
    await p.evaluate(() => window.__kb.zeige('essen')); await p.waitForSelector('[data-k^="essen-summe-"]');
    ok(/Kalorien heute: 700 kcal/.test(await p.textContent(k('eiweiss-karte'))), 'Kalorien heute in der Eiweiß-Karte (ab 3.105)');
    ok(/700 kcal · 48 g Eiweiß · 70 g Kohlenhydrate · 14 g Fett/.test(await p.textContent('[data-k^="essen-summe-"]')) && (await layout(p)).length === 0, 'Tagessumme im Essens-Tagebuch ' + JSON.stringify(await layout(p)));
    ok(!fehler.length, 'KI-Rückmeldung: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  // Ab 3.17: Wünsche aus Fabians Guide (Suche, Bizepscurl, SZ-Stange, Zurück mit Scrollstelle, Stoppuhr ohne Reserve, Kalender, Muskelkarte, Durchschnittsdauer)
  {
    const { ctx, p, fehler } = await neueSeite(b, 390, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    const sucht = async (q) => { await p.fill(k('suche'), q); return p.evaluate(() => [...document.querySelectorAll('[data-k="ue-liste"] > .zeile')].map((e) => e.dataset.k.slice(7))); };
    let r = await sucht('plank'); ok(r[0] === 'plank', 'Suche „plank“: Plank steht oben (' + r.slice(0, 3).join(', ') + ')');
    r = await sucht('Preacher Curls'); ok(r[0] === 'preacher-curl', 'Suche „Preacher Curls“ (Mehrzahl) findet den Scott-Curl (' + r.slice(0, 3).join(', ') + ')');
    r = await sucht('bizeps kurzhantel'); ok(r.includes('lh-curls'), 'Suche mit zwei Wörtern in beliebiger Reihenfolge findet den Bizepscurl');
    r = await sucht('Bankdrucken'); ok(r.includes('bankdruecken'), 'Suche ohne Umlaut findet Bankdrücken');
    r = await sucht('Kniebeuhe'); ok(r.some((x) => /kniebeug|squat/.test(x)), 'Suche mit Tippfehler findet Kniebeugen');
    r = await sucht('unterarmstütz'); ok(r.includes('plank'), 'Deutscher Begriff Unterarmstütz findet Plank');
    r = await sucht('curl'); ok(!r.some((x) => /^(kh-curls|kabelcurls|machine-bicep-curl|close-grip-ez-bar-curl|kabelcurl-einarmig)$/.test(x)), 'Bizepscurl-Varianten stehen nicht einzeln in der Liste');
    await p.fill(k('suche'), 'bizepscurl'); await p.click(k('uebung-lh-curls'));
    if (await p.$(k('varianten-mehr'))) { ok(await p.locator('[data-k^="variante-"]').count() === 6, 'Viele Varianten: erst 6, „weitere“ klappt auf (ab 3.101)'); await p.click(k('varianten-mehr')); }
    const v = await p.evaluate(() => [...document.querySelectorAll('[data-k^="variante-"]')].map((e) => e.dataset.k.slice(9)));
    ok(['kh-curls', 'kabelcurls', 'machine-bicep-curl', 'close-grip-ez-bar-curl', 'kabelcurl-einarmig', 'ez-bar-curl'].every((x) => v.includes(x)), 'Bizepscurl: alle Varianten zusammen, auch Maschine, SZ eng und Kabel einarmig');
    await p.click(k('variante-ez-bar-curl'));
    ok(await p.evaluate(() => { const K = window.__kb; return K.naechstesGewicht(9, 'sz', 0) >= 10 && K.naechstesGewicht(30, 'sz', 0) === 30 && K.scheibenFuer(20, 'sz').stange === 10; }), 'SZ-Stange: 10 kg statt 20 kg Stange');
    // Zurück: Liste mit Suche und Scrollstelle bleibt
    await p.click(k('zurueck')); await p.fill(k('suche'), ''); await p.click(k('gruppe-Alle'));
    await p.evaluate(() => window.scrollTo(0, 2600)); await p.waitForTimeout(300);
    const y0 = await p.evaluate(() => scrollY), ziel = await p.evaluate(() => { const e = [...document.querySelectorAll('[data-k="ue-liste"] > .zeile')].find((x) => x.getBoundingClientRect().top > 200); return e.dataset.k; });
    await p.click(k(ziel)); await p.waitForSelector('h1'); await p.click(k('zurueck')); await p.waitForTimeout(200);
    ok(Math.abs((await p.evaluate(() => scrollY)) - y0) < 5 && !!(await p.$(k(ziel))), 'Zurück aus der Übung landet an derselben Stelle der Liste (' + y0 + ')');
    // Stoppuhr für Zeitübungen, keine Reserve-Frage
    await p.click(k('tab-training')); if (!(await p.$(k('mob-ham-start')))) await p.click(k('mobility-auf')); await p.click(k('mob-ham-start')); await p.waitForSelector(k('stoppuhr-0-0'));
    await p.click(k('stoppuhr-0-0')); await p.waitForTimeout(1200); ok(/0:0[1-2]/.test(await p.textContent(k('stoppuhr-zeit'))), 'Stoppuhr läuft');
    await p.click(k('stoppuhr-0-0'));
    ok(await p.evaluate(() => { const s = window.__kb.S.aktiv.uebungen[0].saetze[0]; return s.ok && s.wdh >= 1 && s.wdh <= 3; }) && !(await p.$(k('reserve-0-0'))), 'Stopp trägt die Sekunden ein, hakt ab und fragt nicht nach Reserve');
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('training'); });
    // Durchschnittsdauer, Kalender, Muskelkarte
    await p.evaluate(() => { const K = window.__kb, t = Date.now() - 86400000; for (const [i, min] of [[1, 50], [2, 70]]) { const id = 'dz' + i; K.S.db.trainings[id] = { id, name: 'Push', vorlage: 'start-push', start: t - i * 86400000, ende: t - i * 86400000 + min * 60000, t: 1, uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }, { kg: 60, wdh: 8, art: 'n', ok: true }] }] }; } K.zeige('training'); });
    ok(/im Schnitt 1 h 00 min/.test(await p.textContent(k('vorlage-start-push'))), 'Vorlage zeigt die durchschnittliche Dauer');
    await p.click(k('tab-fortschritt')); await p.waitForSelector(k('kalender'));
    const tage = await p.locator('.kal-tag.an').count();
    ok(tage >= 1 && /Trainingstag/.test(await p.textContent(k('kal-zahl'))), 'Kalender markiert Trainingstage (' + tage + ')');
    await p.click(k('kal-zurueck')); await p.click(k('kal-vor'));
    ok(await p.locator('.muskelkarte .muskel-form.stufe-0').count() > 5 && await p.locator('.muskelkarte [data-m="brust"]:not(.stufe-0)').count() === 2, 'Muskelkarte färbt trainierte Muskeln');
    ok((await layout(p)).length === 0, 'Fortschritt mit Kalender und Muskelkarte: Layout ok ' + (await layout(p)).join(', '));
    await p.screenshot({ path: '/tmp/kb-fortschritt.png', fullPage: true });
    // Plan: getauschte Übung bleibt beim Wechsel der Tage
    await p.click(k('tab-training')); await p.click(k('plan-erstellen')); await p.click(k('pw-tage-3'));
    const vorher = await p.textContent(k('plan-tausch-0-1'));
    await p.click(k('plan-tausch-0-1')); await p.fill(k('wahl-suche'), 'Dips'); await p.click('[data-k^="wahl-dips"]');
    const neuName = await p.textContent(k('plan-tausch-0-1'));
    await p.click(k('pw-tage-4')); await p.click(k('pw-tage-3'));
    ok(neuName !== vorher && await p.textContent(k('plan-tausch-0-1')) === neuName && !!(await p.$(k('plan-tausch-hinweis'))), 'Plan: Tausch bleibt nach Wechsel von 3 auf 4 und zurück auf 3 Tage (' + vorher + ' → ' + neuName + ')');
    // Studien: Knopf klappt wirklich auf und zu, Frag die Studien, Englisch
    await ctx.route('**/.netlify/functions/ki', (route) => { const b = JSON.parse(route.request().postData() || '{}');
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b.was === 'studienfrage' ? { ok: true, antwort: 'Beides geht, wenn du nah ans Muskelversagen trainierst (Schoenfeld 2017).', studien: [{ nr: 1, name: 'Schoenfeld 2017', titel: 'Original title 27433992', autoren: 'Schoenfeld BJ', jahr: 2017, pmid: '27433992' }] } : { ok: false }) }); });
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-studien')); await p.waitForSelector(k('studie-27433992'));
    ok(!(await p.isVisible(k('studie-text-27433992'))), 'Studie: Text erst nach dem Antippen sichtbar');
    await p.click(k('studie-mehr-27433992')); ok(await p.isVisible(k('studie-text-27433992')), '„Ergebnis und Tipp lesen“ klappt auf');
    // ab 3.19: KI als runder Punkt unten rechts, öffnet „Frag die Studien“ als Blatt
    ok(await p.isVisible(k('ki-punkt')), 'KI-Punkt unten rechts sichtbar');
    { const weg = await p.evaluate(async () => { const z = (ms) => new Promise((r) => setTimeout(r, ms)), w = document.documentElement; document.querySelector('.seite').style.minHeight = '3000px';
        scrollTo(0, 300); await z(80); scrollTo(0, 600); await z(80); const a = w.classList.contains('ki-weg'); scrollTo(0, 400); await z(80); const b = w.classList.contains('ki-weg'); scrollTo(0, 0); await z(80); document.querySelector('.seite').style.minHeight = ''; return [a, b]; });
      ok(weg[0] === true && weg[1] === false, 'KI-Punkt weicht beim Runterscrollen aus und kommt beim Hochscrollen zurück (ab 3.102) ' + JSON.stringify(weg)); }
    await p.click(k('ki-punkt')); await p.waitForSelector(k('dialog-ki'));
    ok(await p.evaluate(() => document.documentElement.classList.contains('gesperrt') && getComputedStyle(document.documentElement).overflow === 'hidden' && getComputedStyle(document.body).position !== 'fixed'
      && Math.abs(document.querySelector('.unten').getBoundingClientRect().bottom - innerHeight) < 2), 'KI offen: Seite dahinter steht fest, Reiterleiste bleibt unten (3.28)');
    ok(await p.locator(k('studien-ki-anmelden')).count() === 1, 'Frag die Studien: ohne Anmeldung ein Hinweis');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian', getIdToken: async () => 'x' }; K.render(); });
    await p.fill(k('studien-frage'), '8 oder 15 Wiederholungen?'); await p.click(k('studien-fragen')); await p.waitForSelector(k('studien-antwort-0'));
    ok(/Schoenfeld 2017/.test(await p.textContent(k('studien-antwort-0'))) && !/\[S\d/.test(await p.textContent(k('studien-antwort-0'))), 'Frag die Studien: Beleg beim Namen');
    await p.click(k('dialog-zu')); ok(!(await p.$(k('dialog-ki'))), 'KI-Blatt schließt');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = null; K.S.db.einst.sprache = 'en'; const e = K.S.studien.eintraege[0]; e.en = { kurz: 'More sets bring more growth.', ergebnis: 'Fifteen studies.', praxis: 'Add sets slowly.', grenzen: 'Mostly young men.' }; K.render(); });
    ok(/Add sets slowly/.test(await p.textContent(k('studie-27433992'))) && /More sets/.test(await p.textContent(k('studie-27433992'))), 'Englisch: Studie mit englischem Tipp');
    // 3.19: bekannte Namen (Plank bleibt auf Englisch Plank, Preacher Curl auf Deutsch), Freunde im Reiter mit dem Feed
    await p.click(k('tab-uebungen')); await p.fill(k('suche'), 'plank'); await p.waitForTimeout(200);
    const planks = await p.textContent('main');
    ok(/Plank/.test(planks) && !/Workoutk|Resistance Banded/.test(planks), 'Englisch: Plank heißt Plank (nicht „Workoutk“)');
    await p.evaluate(() => { const K = window.__kb; K.S.db.einst.sprache = 'de'; K.render(); });
    await p.fill(k('suche'), 'scott'); await p.waitForTimeout(200);
    ok(/Preacher Curl/.test(await p.textContent('main')) && !/Scott-Curl/.test(await p.textContent('main')), 'Deutsch: Preacher Curl statt Scott-Curl, Suche nach Scott findet ihn');
    await p.click(k('tab-fortschritt')); ok(!(await p.$(k('fs-freunde'))), 'Fortschritt ohne Freunde');
    await p.click(k('tab-feed')); ok(!!(await p.$(k('freunde-leiste')) || await p.$(k('feed-zu-mehr'))) && !(await p.$(k('fs-freunde'))), 'Reiter Freunde mit Leiste und Feed, ohne „Aktivität“ (3.26)');
    // 3.21: eigenes Training mit Sternen bewerten
    const sterne = await p.evaluate(async () => { const K = window.__kb, S = K.S, t0 = Date.now() - 7200000; S.db.trainings.st1 = { id: 'st1', start: t0, ende: t0 + 3600000, t: t0, name: 'Push', uebungen: [] };
      S.dialog = { art: 'fertig', id: 'st1' }; K.render(); document.querySelector('[data-k="sterne-st1"] [data-k="stern-4"]').click(); await new Promise((r) => setTimeout(r, 50));
      const a = S.db.trainings.st1.sterne; S.dialog = null; K.zeige('verlauf'); await new Promise((r) => setTimeout(r, 50));
      const txt = (document.querySelector('[data-k="sterne-text-st1"]') || {}).textContent; delete S.db.trainings.st1; K.render(); return [a, txt]; });
    ok(sterne[0] === 4 && sterne[1] === '★★★★☆', 'Training mit 4 Sternen bewertet, im Verlauf sichtbar (' + JSON.stringify(sterne) + ')');
    // 3.20: KI als Chat (Frage als Blase, Feld leer), Farbe und Erscheinungsbild, Tastatur bleibt offen, Wiederholungsvorschlag je Satz
    await p.click(k('ki-punkt')); await p.waitForSelector(k('dialog-ki'));
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = { uid: 'ichUid12345', displayName: 'Fabian', getIdToken: async () => 'x' }; K.S.kiFragen = []; K.render(); });
    ok(!!(await p.$('.ki-leer .ki-chip')), 'KI-Chat: leer mit Vorschlägen');
    await p.fill(k('studien-frage'), 'Wie lange Pause?'); await p.press(k('studien-frage'), 'Enter'); await p.waitForSelector(k('studien-antwort-0'));
    ok(await p.locator('.ki-blase.ich').count() === 1 && await p.inputValue(k('studien-frage')) === '', 'KI-Chat: Frage als Blase, Eingabefeld wieder leer');
    const blatt = await p.evaluate(() => { const d = document.querySelector('[data-k="dialog-ki"]').getBoundingClientRect(), f = document.querySelector('.ki-fuss').getBoundingClientRect(); return { h: d.height / innerHeight, unten: d.bottom - f.bottom }; });
    ok(blatt.h > 0.4 && blatt.h < 0.72 && Math.abs(blatt.unten) < 2, 'KI-Chat: Popout, nicht ganzes Fenster, Eingabe unten im Popout (' + blatt.h.toFixed(2) + ')');
    await p.evaluate(() => { const K = window.__kb; K.S.nutzer = null; K.S.dialog = null; K.render(); });
    await p.click(k('tab-profil')); await p.click(k('profil-menue')); await p.click(k('profil-einstellungen')); await p.click(k('farbe-pink')); await p.click(k('modus-dunkel'));
    const aussehen = await p.evaluate(() => [document.documentElement.dataset.farbe, document.documentElement.dataset.modus, getComputedStyle(document.documentElement).getPropertyValue('--papier').trim()]);
    ok(aussehen[0] === 'pink' && aussehen[1] === 'dunkel' && /0F1114/i.test(aussehen[2]), 'Farbe Pink und Dunkel fest eingestellt (' + aussehen.join(', ') + ')');
    await p.click(k('farbe-blau')); await p.click(k('modus-auto'));
    ok(await p.evaluate(() => !document.documentElement.dataset.farbe && !document.documentElement.dataset.modus), 'Farbe und Erscheinungsbild zurück auf Standard');
    const leise = await p.evaluate(async () => { const K = window.__kb, i = document.createElement('input'); document.querySelector('#app main, #app').appendChild(i); i.focus(); K.renderLeise(); const blieb = document.activeElement === i && i.isConnected; i.blur(); await new Promise((r) => setTimeout(r, 300)); return [blieb, !i.isConnected, K.S.renderWartet, K.S.renderNachFinger, K.S.ansicht]; });
    ok(leise[0] && leise[1], 'Tastatur: Hintergrund-Aktualisierung wartet, bis man fertig getippt hat ' + JSON.stringify(leise));
    const vs = await p.evaluate(() => { const K = window.__kb, S = K.S, t0 = Date.now() - 60000;
      S.db.trainings.vt1 = { id: 'vt1', start: t0, ende: t0 + 3600000, t: t0, uebungen: [{ u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 60, wdh: 10, ok: true }, { kg: 60, wdh: 9, ok: true }, { kg: 60, wdh: 12, ok: true }] }] };
      const x = { u: 'bankdruecken', ziel: 8, bis: 12, saetze: [{ kg: 60, wdh: 11, ok: true }, {}, {}] }, v0 = K.vorschlag({ ...x, saetze: [{}, {}, {}] }, 0), v1 = K.vorschlag(x, 1), v2 = K.vorschlag(x, 2), e = K.empfehlung(x);
      delete S.db.trainings.vt1; return { v0: [v0.kg, v0.wdh], v1: [v1.kg, v1.wdh], v2: [v2.kg, v2.wdh], q: e && e.quelle }; });
    ok(vs.v0.join() === '60,11' && vs.v1.join() === '60,10' && vs.v2.join() === '60,12' && vs.q === 'Plotkin u. a. 2022', 'Vorschlag je Satz: letztes Mal 10, 9, 12 → heute 11, 10, 12 bei 60 kg (' + JSON.stringify(vs) + ')');
    const sync = await p.evaluate(async () => { const K = window.__kb, S = K.S, altFs = K.FB.fs, altDb = K.FB.db, gelesen = [], D = {};
      K.FB.db = {}; K.FB.fs = { doc: (db, ...t) => ({ pfad: t.join('/') }), getDoc: async (r) => { gelesen.push(r.pfad.split('gym-')[1]); return { exists: () => !!D[r.pfad], data: () => D[r.pfad] }; }, setDoc: async (r, v) => { D[r.pfad] = JSON.parse(JSON.stringify(v)); } };
      S.nutzer = { uid: 'syncUid', getIdToken: async () => 'x' }; S.mt = {}; S.sync = 'aus';
      const alt = Date.now() - 400 * 86400000; S.db.trainings.alt1 = { id: 'alt1', start: alt, ende: alt + 1, t: alt, uebungen: [] };
      await K.abgleich(); const erst = gelesen.length; gelesen.length = 0;
      await K.abgleich(); const zweit = gelesen.slice(); gelesen.length = 0;
      const m = Object.keys(D).find((k) => /t-/.test(k) && !k.endsWith(new Date().toISOString().slice(0, 7))); D[m].trainings.fremd = { id: 'fremd', start: alt + 5, ende: alt + 6, t: Date.now(), uebungen: [] }; D[m].t = Date.now(); D['nutzer/syncUid/daten/gym-stamm'].mt[m.split('gym-')[1].slice(2)] = D[m].t;
      await K.abgleich(); const dritt = gelesen.slice(), da = !!S.db.trainings.fremd;
      delete S.db.trainings.alt1; delete S.db.trainings.fremd; K.FB.fs = altFs; K.FB.db = altDb; S.nutzer = null; S.sync = 'aus'; S.offen.clear(); S.mt = {};
      return { erst, zweit, dritt, da }; });
    ok(sync.erst >= 2 && !sync.zweit.some((x) => x.startsWith('t-' + new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 7))) && sync.dritt.length === sync.zweit.length + 1 && sync.da, 'Weniger neu laden: unveränderte Monate werden nicht erneut geholt, geänderte schon (' + JSON.stringify(sync) + ')');
    ok(!fehler.length, '3.17: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    // ab 3.106: Verlauf durchsuchen
    await p.evaluate(() => { const S = window.__kb.S, n = Date.now(); for (let i = 0; i < 40; i++) { const st = n - (i + 2) * 864e5; S.db.trainings['vs' + i] = { id: 'vs' + i, t: st, start: st, ende: st + 36e5, name: i % 2 ? 'Oberkörper' : 'Beine', uebungen: [{ u: i % 2 ? 'bankdruecken' : 'kniebeugen', saetze: [{ kg: 60, wdh: 8, art: 'n', ok: true }] }] }; } window.__kb.zeige('verlauf'); });
    await p.waitForSelector(k('verlauf-suche'));
    ok(await p.locator('.verlauf-karte').count() <= 31, 'Verlauf lädt erst 30 Trainings (ab 3.106)');
    await p.fill(k('verlauf-suche'), 'bankdrücken');
    { const zt = await p.textContent(k('verlauf-zahl')), nz = +(zt.match(/^(\d+) von/) || [])[1]; ok(nz >= 20 && nz < 40 && await p.locator('.verlauf-karte').count() === nz && (await layout(p)).length === 0, 'Verlauf-Suche nach Übung findet die passenden Trainings ' + zt); }
    await p.evaluate(() => { const S = window.__kb.S; for (let i = 0; i < 40; i++) delete S.db.trainings['vs' + i]; S.verlaufSuche = ''; });
    await ctx.close();
  }
  {
    const { ctx, p } = await neueSeite(b, 1280, 'light');
    await p.click(k('tab-uebungen')); await p.waitForSelector(k('ue-liste'));
    ok(await p.evaluate(() => [...document.querySelectorAll('.chips button')].every((e) => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0; })), '1280 px: alle Muskelgruppen ohne Wischen anklickbar');
    await ctx.close();
  }
  // ab 3.32/3.33 (Nachtschicht): Haftnotiz, Kraftrechner, Stagnation
  for (const [breite, schema] of [[360, 'dark'], [390, 'light']]) {
    const { ctx, p, fehler } = await neueSeite(b, breite, schema);
    await p.evaluate(() => { const S = window.__kb.S, T = 864e5, n = Date.now();
      for (let i = 0; i < 7; i++) { const st = n - (40 - i * 5) * T; S.db.trainings['ex' + i] = { id: 'ex' + i, t: st, start: st, ende: st + 3600e3, name: 'Push', uebungen: [{ u: 'bankdruecken', saetze: [{ kg: i < 2 ? 60 + i * 5 : 70, wdh: 8, art: 'n', ok: true }] }] }; } });
    await p.evaluate(() => window.__kb.render());
    ok(/Ziel 3×/.test(await p.textContent(k('wochenziel'))) && /0\/3/.test(await p.textContent(k('woche'))) && await p.locator('.tag-punkt').count() === 7, breite + ' px: Wochenziel-Karte mit Ring und sieben Tagen');
    ok(!!(await p.$(k('neu-karte'))) && (await layout(p)).length === 0, breite + ' px: Karte „Neu im Kraftbuch“ bei vorhandenen Trainings');
    ok(await p.locator('.neu-liste li').count() === 3, breite + ' px: Neu-Karte zeigt erst 3 Punkte'); await p.click(k('neu-alle')); ok(await p.locator('.neu-liste li').count() === 9, breite + ' px: alle 9 Neuerungen aufklappbar');
    await p.click(k('neu-ok'));
    ok(!(await p.$(k('neu-karte'))) && await p.evaluate(() => window.__kb.S.db.einst.neuGesehen) === '3.101', breite + ' px: „Verstanden“ blendet die Neuigkeiten dauerhaft aus');
    await p.evaluate(() => window.__kb.zeige('uebung', { id: 'bankdruecken' })); await p.waitForSelector(k('anleitung-auf'));
    ok(await p.locator('[data-k="anleitung"] ol li').count() === 2 && await p.getAttribute('h1 + p .muskel-chip, .kopf .muskel-chip', 'class') !== null, breite + ' px: Übung schon trainiert: Anleitung kurz, Gruppe im Akzent-Chip (ab 3.103)');
    await p.click(k('anleitung-auf')); ok(await p.locator('[data-k="anleitung"] ol li').count() > 2 && (await layout(p)).length === 0, breite + ' px: Ganze Anleitung aufklappbar');
    await p.evaluate(() => window.__kb.zeige('training'));
    ok(!(await p.$(k('erholung'))), breite + ' px: ohne Training in den letzten Tagen keine Erholungs-Karte');
    ok(/7 Trainings liegen nur auf diesem Handy/.test(await p.textContent(k('sicherung-karte'))) && (await layout(p)).length === 0, breite + ' px: Erinnerung an eine Sicherung ohne Anmeldung');
    const [sich] = await Promise.all([p.waitForEvent('download'), p.click(k('sicherung-datei'))]);
    ok(/Sicherung/.test(sich.suggestedFilename()) && !(await p.$(k('sicherung-karte'))), breite + ' px: Sicherung als Datei, Karte weg');
    await p.evaluate(() => { const S = window.__kb.S, n = Date.now(); S.db.trainings.er1 = { id: 'er1', t: n, start: n - 3 * 36e5, ende: n - 2 * 36e5, name: 'Beine', uebungen: [{ u: 'kniebeugen', saetze: [1, 2, 3, 4].map(() => ({ kg: 60, wdh: 8, art: 'n', ok: true })) }] }; window.__kb.render(); });
    ok(!!(await p.$(k('erholt-quad'))) && /noch/.test(await p.textContent(k('erholt-quad'))) && (await layout(p)).length === 0, breite + ' px: Erholung zeigt den vorderen Oberschenkel nach Kniebeugen vor 2 Stunden');
    await p.evaluate(() => { delete window.__kb.S.db.trainings.er1; window.__kb.render(); });
    await p.click(k('wochenziel'));
    ok(/Ziel 4×/.test(await p.textContent(k('wochenziel'))) && await p.evaluate(() => window.__kb.S.db.einst.wochenziel) === 4 && (await layout(p)).length === 0, breite + ' px: Wochenziel änderbar und gespeichert, Startseite passt ' + JSON.stringify(await layout(p)));
    // ab 3.75: fertige Vorlagen
    await p.click(k('vorlagen-bib')); await p.waitForSelector(k('bib-zuhause'));
    ok(!/Unbekannt/.test(await p.textContent(k('bibliothek'))) && (await layout(p)).length === 0, breite + ' px: Fertige Vorlagen ohne unbekannte Übungen ' + JSON.stringify(await layout(p)));
    await p.click(k('bib-zuhause'));
    const bibV = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).find((v) => v.name === 'Zuhause mit Kurzhanteln'));
    ok(bibV && bibV.uebungen.length === 6 && bibV.uebungen[0].u === 'goblet' && bibV.uebungen[0].ziel > 0, breite + ' px: Fertige Vorlage übernommen');
    await p.evaluate((id) => { delete window.__kb.S.db.vorlagen[id]; window.__kb.render(); }, bibV.id);
    if (!(await p.$(k('bib-kraft-a')))) await p.click(k('vorlagen-bib'));
    await p.click(k('bib-kraft-a'));
    const bib5 = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).find((v) => v.name === 'Kraft 5×5 A'));
    ok(bib5 && bib5.uebungen.every((x) => x.saetze === 5 && x.ziel === 5), breite + ' px: Vorlage Kraft 5×5 mit 5 Wiederholungen ' + JSON.stringify(bib5 && bib5.uebungen));
    await p.evaluate((id) => { delete window.__kb.S.db.vorlagen[id]; window.__kb.S.bibAuf = false; window.__kb.render(); }, bib5.id);
    // ab 3.95: bekannte Programme legen alle Tage an
    await p.click(k('vorlagen-bib')); await p.waitForSelector(k('prog-gzclp'));
    ok((await layout(p)).length === 0, breite + ' px: Programme in der Bibliothek passen ' + JSON.stringify(await layout(p)));
    await p.click(k('prog-gzclp'));
    { const fs = await p.evaluate(() => [...document.querySelectorAll('.kachel.vorlage, .kachel.held[data-k="naechstes"]')].filter((e) => !e.closest('[data-k="mobility"]')).map((e) => (e.className.match(/farbe-(\d)/) || [])[1]));
      const leisten = await p.evaluate(() => [...document.querySelectorAll('.kachel.vorlage, .kachel.held')].filter((e) => !e.closest('[data-k="mobility"]')).map((e) => getComputedStyle(e, '::after').backgroundColor));
      const akzent = await p.evaluate(() => getComputedStyle(document.querySelector('[data-k^="vorlage-bearbeiten-"]')).color);
      ok(fs.length >= 2 && leisten.every((c) => c === akzent), breite + ' px: alle Vorlagen im Akzentton wie „Bearbeiten“ (ab 3.99) ' + JSON.stringify([...new Set(leisten)]) + ' ' + akzent); }
    const gz = await p.evaluate(() => Object.values(window.__kb.S.db.vorlagen).filter((v) => /^GZCLP/.test(v.name)));
    ok(gz.length === 4 && gz.find((v) => v.name === 'GZCLP A1').uebungen.map((x) => x.saetze + 'x' + x.ziel).join() === '5x3,3x10,3x15', breite + ' px: GZCLP legt 4 Vorlagen mit T1 5×3, T2 3×10, T3 3×15 an');
    const gzPlan = await p.evaluate(() => { const P = window.__kb.S.db.plan; return P && !P.weg ? { name: P.name, n: P.tage.length, vorher: P.t } : null; });
    const hatteKeinenPlan = gzPlan && gzPlan.name === 'GZCLP';
    if (hatteKeinenPlan) { await p.waitForSelector(k('naechstes')); ok(/GZCLP A1/.test(await p.textContent(k('naechstes'))) && gzPlan.n === 4 && (await layout(p)).length === 0, breite + ' px: Ohne eigenen Plan wird GZCLP der Plan, A1 ist als Nächstes dran'); }
    else ok(gz.every((v) => !v.plan), breite + ' px: Mit eigenem Plan bleibt der Plan, GZCLP kommt nur zu den Vorlagen');
    await p.evaluate(([ids, weg]) => { const S = window.__kb.S; for (const id of ids) delete S.db.vorlagen[id]; if (weg) delete S.db.plan; window.__kb.render(); }, [gz.map((v) => v.id), hatteKeinenPlan]);
    // ab 3.71: wenig Zeit
    const voll = await p.evaluate(() => window.__kb.S.db.vorlagen['start-push'].uebungen.reduce((a, x) => a + (x.saetze || 3), 0));
    await p.click(k('kurz-start-push')); await p.waitForSelector(k('kurz-30-start-push'));
    ok((await layout(p)).length === 0, breite + ' px: Auswahl „Wenig Zeit“ passt ' + JSON.stringify(await layout(p)));
    await p.click(k('kurz-30-start-push')); await p.waitForSelector(k('ok-0-0'));
    const kurz = await p.evaluate(() => { const A = window.__kb.S.aktiv; return { kurz: A.kurz, n: A.uebungen.reduce((a, x) => a + x.saetze.length, 0), sek: A.uebungen.reduce((a, x) => a + x.saetze.length * (45 + (x.pause || 90)), 0) }; });
    ok(kurz.kurz === 30 && kurz.n < voll, breite + ' px: 30-Minuten-Fassung mit ' + kurz.n + ' statt ' + voll + ' Sätzen');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.zeige('training'); });
    // ab 3.54: leichte Woche halbiert die Arbeitssätze, erster Satz etwa 10 Prozent leichter, Plan bleibt unverändert
    const saetzeNormal = await p.evaluate(() => (window.__kb.S.db.vorlagen['start-push'].uebungen[0].saetze || 3));
    await p.evaluate(() => { const E = window.__kb.S.db.einst; E.leicht = { ab: Date.now(), bis: Date.now() + 7 * 864e5 }; window.__kb.render(); });
    ok(/Noch 7 Tage/.test(await p.textContent(k('leicht-karte'))) && (await layout(p)).length === 0, breite + ' px: Karte „Leichte Woche“ auf der Startseite');
    await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('leicht-band'));
    const leichtKg = Number((await p.getAttribute(k('kg-0-0'), 'placeholder')).replace(',', '.')), leichtN = await p.evaluate(() => window.__kb.S.aktiv.uebungen[0].saetze.filter((s) => s.art !== 'w').length);
    ok(leichtN === Math.ceil(saetzeNormal / 2) && leichtKg > 0 && leichtKg < 70 && (await layout(p)).length === 0, breite + ' px: Leichte Woche: ' + leichtN + ' statt ' + saetzeNormal + ' Sätze, Vorschlag ' + leichtKg + ' statt 70 kg');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.zeige('training'); });
    await p.click(k('leicht-ende')); ok(!(await p.$(k('leicht-karte'))) && await p.evaluate(() => window.__kb.S.db.einst.leicht.bis < Date.now()), breite + ' px: Leichte Woche beenden');
    await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('ok-0-0'));
    ok(!(await p.$(k('notiz-0-zettel'))) && !!(await p.$(k('notiz-0-knopf'))), breite + ' px: Notiz ist zu, das Symbol ist da');
    await p.click(k('tr-notiz-knopf')); await p.fill(k('tr-notiz'), 'Schulter etwas müde');
    ok(await p.evaluate(() => window.__kb.S.aktiv.notiz) === 'Schulter etwas müde' && (await layout(p)).length === 0, breite + ' px: Notiz zum Training im laufenden Training');
    await p.click(k('tr-notiz-zu'));
    await p.click(k('notiz-0-knopf')); await p.waitForSelector(k('notiz-0-zettel'));
    await p.fill(k('notiz-0'), 'Bank auf Stufe 3');
    ok((await layout(p)).length === 0 && !/Sitzposition/.test(await p.getAttribute(k('notiz-0'), 'placeholder')), breite + ' px: Haftnotiz offen, passt, kein Sitzpositions-Beispiel ' + JSON.stringify(await layout(p)));
    await p.click(k('notiz-0-zu'));
    await p.click(k('ok-0-0')); await p.waitForSelector(k('timer'));
    ok(/Als Nächstes: Bankdrücken/.test(await p.textContent(k('timer-naechst'))) && (await layout(p)).length === 0, breite + ' px: Pausenleiste nennt den nächsten Satz ' + (await p.textContent(k('timer-naechst'))));
    await p.evaluate(() => { window.__kb.S.timer = null; window.__kb.S.rirFrage = null; window.__kb.render(); });
    ok(!(await p.$(k('notiz-0-zettel'))) && await p.evaluate(() => /hat/.test(document.querySelector('[data-k="notiz-0-knopf"]').className)) && await p.evaluate(() => window.__kb.S.db.notizen[window.__kb.S.aktiv.uebungen[0].u].text) === 'Bank auf Stufe 3', breite + ' px: Notiz zugeklappt, bleibt gespeichert, Symbol markiert');
    await p.evaluate(() => { window.__kb.S.aktiv = null; window.__kb.zeige('uebung', { id: 'bankdruecken' }); }); await p.waitForSelector(k('kraftrechner'));
    const rechner = await p.textContent(k('kraftrechner'));
    await p.fill(k('ziel-kg'), '100'); await p.click(k('ziel-setzen')); await p.waitForSelector(k('ziel-aendern'));
    ok(await p.evaluate(() => window.__kb.S.db.einst.ziele.bankdruecken) === 100 && /Ziel: 100 kg/.test(await p.textContent(k('ziel'))) && /stagniert/.test(await p.textContent(k('ziel-prognose'))) && (await layout(p)).length === 0, breite + ' px: Ziel je Übung gesetzt, bei Stagnation keine Prognose ' + (await p.textContent(k('ziel-prognose'))));
    ok(/Seit 4 Trainings/.test(await p.textContent(k('stagnation'))) && /Bank auf Stufe 3/.test(await p.inputValue(k('notiz-uebung'))), breite + ' px: Stagnation erkannt (4 Trainings ohne neues Maximum), Notiz in der Übung');
    ok(/1\s*87,5 kg/.test(rechner.replace(/\s+/g, ' ')) && /8\s*70 kg/.test(rechner.replace(/\s+/g, ' ')) && (await layout(p)).length === 0, breite + ' px: Kraftrechner rechnet aus dem Maximum (70×8 → 87,5 kg) und passt ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => window.__kb.zeige('fortschritt')); await p.waitForSelector(k('rueckblick-auf'));
    await p.evaluate(() => { const S = window.__kb.S, n = Date.now() - 60000; S.db.trainings.wv1 = { id: 'wv1', t: n, start: n, ende: n + 1000, name: 'X', uebungen: [{ u: 'bankdruecken', saetze: [{ kg: 50, wdh: 10, art: 'n', ok: true }] }] }; window.__kb.render(); });
    ok(/Trainings\s*1(▲|▼|±)/.test(await p.textContent(k('wv-n'))) && /0,5 t/.test(await p.textContent(k('wv-vol'))), breite + ' px: Woche im Vergleich ' + (await p.textContent(k('wochenvergleich'))));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.wv1; window.__kb.render(); });
    ok(await p.locator('[data-k="mv-raster"] .mv-zelle').count() === 14 * 12 && (await p.textContent(k('mv-zuwenig'))).split(',').length === 4 && !/Brust/.test(await p.textContent(k('mv-zuwenig'))) && Number((await p.textContent(k('mv-brust'))).replace(',', '.')) > 0 && (await layout(p)).length === 0, breite + ' px: Muskeln über 12 Wochen ' + JSON.stringify([await p.textContent(k('mv-brust')), await p.textContent(k('mv-zuwenig')), await layout(p)]));
    await p.evaluate(() => { const K = window.__kb, n = Date.now() - 864e5; K.S.db.trainings.bal1 = { id: 'bal1', t: n, start: n, ende: n + 1000, name: 'X', uebungen: [{ u: 'bankdruecken', saetze: [1, 2, 3, 4, 5, 6].map(() => ({ kg: 50, wdh: 10, art: 'n', ok: true })) }] }; K.render(); });
    ok(/Drücken \d+/.test(await p.textContent(k('balance-oben'))) && /Mehr Drücken als Ziehen/.test(await p.textContent(k('balance-oben'))) && (await layout(p)).length === 0, breite + ' px: Balance Drücken/Ziehen ' + (await p.textContent(k('balance'))));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.bal1; window.__kb.render(); });
    await p.click(k('mv-name-brust')); await p.waitForSelector(k('mv-uebungen'));
    ok(/Bankdrücken/.test(await p.textContent(k('mv-uebungen'))) && /trainiert/.test(await p.textContent(k('mv-ue-bankdruecken'))) && (await layout(p)).length === 0, breite + ' px: Übungen für einen Muskel ' + (await p.textContent(k('mv-uebungen'))).slice(0, 120));
    await p.click(k('mv-name-brust'));
    await p.click(k('sprung-fs-kraft')); await p.waitForTimeout(1200);
    const sprungTop = await p.evaluate(() => Math.round(document.querySelector('[data-k="fs-kraft"]').getBoundingClientRect().top));
    ok(sprungTop > -20 && sprungTop < 220 && (await layout(p)).length === 0, breite + ' px: Sprungleiste springt zur Kraft-Karte ' + sprungTop);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.evaluate(() => { const K = window.__kb, n = Date.now() - 864e5; K.S.db.trainings.bw1 = { id: 'bw1', t: n, start: n, ende: n + 1000, name: 'X', uebungen: [{ u: 'kniebeugen', saetze: [{ kg: 100, wdh: 5, art: 'n', ok: true }] }] }; K.render(); });
    ok(/Kniebeugen/.test(await p.textContent(k('bestwerte'))) && /116,5/.test(await p.textContent(k('best-kniebeugen'))) && /70×8/.test(await p.textContent(k('best-bankdruecken'))) && (await layout(p)).length === 0, breite + ' px: Alle Bestwerte ' + (await p.textContent(k('bestwerte'))).slice(0, 160));
    await p.evaluate(() => { delete window.__kb.S.db.trainings.bw1; window.__kb.render(); });
    await p.evaluate(() => { const K = window.__kb; K.S.dialog = { art: 'wahl', fuer: 'training', gew: [] }; K.render(); }); await p.waitForSelector(k('wahl-zuletzt'));
    await p.click(k('wahl-z-bankdruecken'));
    ok(await p.getAttribute(k('wahl-z-bankdruecken'), 'aria-pressed') === 'true' && /Hinzufügen \(1\)/.test(await p.textContent(k('wahl-los'))) && await p.locator('[data-k^="wahl-z-"]').count() >= 1 && (await layout(p)).length === 0, breite + ' px: Zuletzt benutzt in der Übungswahl ' + await p.locator('[data-k^="wahl-z-"]').count());
    await p.fill(k('wahl-suche'), 'bank'); ok(await p.locator(k('wahl-zuletzt')).count() === 0, breite + ' px: Zuletzt benutzt verschwindet beim Suchen');
    await p.click(k('dialog-zu'));
    await p.evaluate(() => window.__kb.zeige('uebungen')); await p.click(k('gruppe-Gemacht')); await p.waitForTimeout(200);
    const gem = await p.locator('[data-k="ue-liste"] .ue-zeile').allTextContents();
    ok(gem.length >= 1 && gem.every((t) => /× trainiert · zuletzt/.test(t)) && Number(gem[0].match(/(\d+)× trainiert/)[1]) >= Number(gem[gem.length - 1].match(/(\d+)× trainiert/)[1]) && (await layout(p)).length === 0, breite + ' px: Übungen „Gemacht“ nach Häufigkeit ' + gem.slice(0, 2).join(' | '));
    await p.fill(k('suche'), 'bank'); await p.waitForTimeout(100);
    ok((await p.locator('[data-k="ue-liste"] .ue-zeile').allTextContents()).every((t) => /bank/i.test(t)), breite + ' px: Suche im Filter „Gemacht“');
    await p.fill(k('suche'), ''); await p.click(k('gruppe-Alle'));
    await p.evaluate(() => window.__kb.zeige('training')); await p.click(k('heute-auf')); await p.waitForSelector(k('heute'));
    const heuteN = await p.locator('[data-k="heute"] li').count();
    ok(heuteN >= 3 && heuteN <= 5 && /Richtwert/.test(await p.textContent(k('heute'))) && (await layout(p)).length === 0, breite + ' px: Vorschlag für heute ' + heuteN + ' ' + (await p.textContent(k('heute'))).slice(0, 140));
    await p.click(k('heute-start'));
    ok(await p.evaluate(() => window.__kb.S.aktiv && window.__kb.S.aktiv.name === 'Vorschlag für heute' && window.__kb.S.aktiv.uebungen.length >= 3 && window.__kb.S.aktiv.uebungen.every((x) => x.saetze.length >= 2)), breite + ' px: Vorschlag startet ein Training');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.S.heuteAuf = false; K.zeige('fortschritt'); window.scrollTo(0, 0); });
    ok(/88,5 \/ 100 kg/.test(await p.textContent(k('ziel-bankdruecken'))), breite + ' px: Ziele im Fortschritt ' + (await p.textContent(k('ziele'))));
    ok(/Trag unten dein Körpergewicht ein/.test(await p.textContent(k('kraftniveau'))), breite + ' px: Kraftniveau bittet ohne Körpergewicht um einen Eintrag');
    await p.fill(k('gewicht'), '80'); await p.click(k('gewicht-eintragen')); await p.waitForSelector(k('niveau-bankdruecken'));
    const niv = await p.textContent(k('niveau-bankdruecken'));
    await p.click(k('niveau-w')); const nivW = await p.textContent(k('niveau-bankdruecken'));
    ok(/1,11 × Körpergewicht/.test(niv) && /Fortgeschritten/.test(niv) && /Stark/.test(nivW) && (await layout(p)).length === 0, breite + ' px: Kraftniveau (70×8 bei 80 kg = 1,11×, Männer Fortgeschritten, Frauen Stark) ' + JSON.stringify([niv, nivW, await layout(p)]));
    await p.click(k('masse-auf')); await p.fill(k('masse-taille'), '84,5'); await p.fill(k('masse-arm'), '36'); await p.click(k('masse-speichern'));
    await p.waitForSelector(k('mass-taille'));
    const masse = await p.evaluate(() => Object.values(window.__kb.S.db.koerper).find((e) => e.masse));
    ok(masse && masse.masse.taille === 84.5 && masse.masse.arm === 36 && /84,5/.test(await p.textContent(k('mass-taille'))) && /Geglättet 80/.test(await p.textContent(k('gewicht-trend'))) && (await layout(p)).length === 0, breite + ' px: Körpermaße gespeichert und angezeigt, Gewicht unverändert ' + JSON.stringify(await layout(p)));
    // ab 3.51: Fortschrittsfotos nur auf dem Gerät, Vergleich Vorher/Jetzt, Löschen mit zweitem Tippen
    const png = { name: 'ich.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAFCAIAAADtz9qMAAAAEElEQVR4nGM4kWIERwxkcACE0htZfIvpKgAAAABJRU5ErkJggg==', 'base64') };
    await p.setInputFiles(k('bild-datei'), png); await p.waitForSelector(k('bild-erstes foto') + ' img');
    await p.evaluate(() => { const kb = window.__kb, S = kb.S, e = Object.values(S.db.koerper).find((x) => x.bild && !x.weg), alt = Date.now() - 30 * 864e5;
      S.db.koerper['bild-alt'] = { id: 'bild-alt', t: Date.now(), datum: alt, bild: true }; kb.FOTOS.set('koerperbild-bild-alt', kb.FOTOS.get('koerperbild-' + e.id)); kb.render(); });
    await p.waitForSelector(k('bild-vorher') + ' img');
    const bildText = await p.textContent(k('bilder'));
    ok(/30 Tage dazwischen/.test(bildText) && /80 kg/.test(await p.textContent(k('bild-jetzt'))) && !(await p.evaluate(() => JSON.stringify(window.__kb.S.db.koerper))).includes('data:') && (await layout(p)).length === 0, breite + ' px: Fortschrittsfotos Vorher/Jetzt, Bild nicht in den Daten ' + JSON.stringify([bildText, await layout(p)]));
    await p.click(k('bild-weg-bild-alt')); ok(await p.evaluate(() => !window.__kb.S.db.koerper['bild-alt'].weg), breite + ' px: Foto erst nach zweitem Tippen gelöscht');
    await p.click(k('bild-weg-bild-alt')); await p.waitForSelector(k('bild-erstes foto'));
    ok(await p.evaluate(() => !!window.__kb.S.db.koerper['bild-alt'].weg), breite + ' px: Foto gelöscht');
    // ab 3.59: Gewichtstempo und Zielgewicht
    await p.evaluate(() => { const K = window.__kb, S = K.S, T = 864e5, n = Date.now(); for (let i = 1; i <= 8; i++) S.db.koerper['gt' + i] = { id: 'gt' + i, t: n, datum: n - i * 3.5 * T, kg: 80 + i * 0.25 }; K.render(); });
    ok(/Tempo: −/.test(await p.textContent(k('gewicht-tempo'))), breite + ' px: Gewichtstempo ' + (await p.textContent(k('gewicht-tempo'))));
    await p.click(k('gewicht-ziel-auf')); await p.fill(k('gewicht-ziel'), '76'); await p.click(k('gewicht-ziel-ok'));
    ok(/Ziel 76 kg: bei diesem Tempo in etwa \d+ Wochen/.test(await p.textContent(k('gewicht-prognose'))) && await p.evaluate(() => window.__kb.S.db.einst.gewichtZiel) === 76 && (await layout(p)).length === 0, breite + ' px: Zielgewicht mit Prognose ' + (await p.textContent(k('gewicht-prognose'))));
    await p.evaluate(() => { const K = window.__kb; for (let i = 1; i <= 8; i++) delete K.S.db.koerper['gt' + i]; K.render(); });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click(k('rueckblick-auf')); await p.waitForSelector(k('rb-held'));
    ok(/^\D*\d+\s*Trainings/.test((await p.textContent(k('rb-held'))).replace(/^Seit[^0-9]*\d+\.[^0-9]*/, '')) && !!(await p.$(k('rb-liebling'))) && await p.locator('[data-k="rb-raster"] rect').count() >= 365 && (await layout(p)).length === 0, breite + ' px: Jahresrückblick öffnet sich mit Zahlen und passt ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => window.__kb.zeige('tr', { id: 'ex6' })); await p.waitForSelector(k('tr-teilen'));
    await p.evaluate(() => { window.__kopie = null; navigator.clipboard.writeText = (t) => { window.__kopie = t; return Promise.resolve(); }; });
    await p.click(k('tr-text')); await p.waitForFunction(() => !!window.__kopie);
    ok(/^Push · /.test(await p.evaluate(() => window.__kopie)) && /- Bankdrücken: 70 kg × 8/.test(await p.evaluate(() => window.__kopie)), breite + ' px: Training als Text kopiert ' + JSON.stringify(await p.evaluate(() => window.__kopie)).slice(0, 120));
    await p.click(k('tr-notiz-fertig-knopf')); await p.fill(k('tr-notiz-fertig'), 'Gute Einheit');
    ok(await p.evaluate(() => window.__kb.S.db.trainings.ex6.notiz) === 'Gute Einheit', breite + ' px: Notiz zum Training nachträglich in der Trainingsansicht');
    const [bild] = await Promise.all([p.waitForEvent('download'), p.click(k('tr-teilen'))]);
    const groesse = fs.statSync(await bild.path()).size;
    ok(/kraftbuch-.*\.jpg/.test(bild.suggestedFilename()) && groesse > 20000 && (await layout(p)).length === 0, breite + ' px: Training als Bild (ohne Teilen-Menü als Datei, ' + groesse + ' Bytes)');
    await p.evaluate(() => window.__kb.zeige('profil')); await p.waitForSelector(k('erfolge'));
    ok(await p.locator('[data-k="erfolge"] .erfolg').count() === 4 && /Alle 14 zeigen/.test(await p.textContent(k('erfolge-alle'))) && /an/.test(await p.getAttribute('[data-k="erfolge"] .erfolg >> nth=0', 'class')), breite + ' px: Erfolge eingeklappt auf eine Reihe, Geschafftes zuerst (ab 3.98)');
    await p.click(k('erfolge-alle')); await p.waitForSelector(k('erfolg-t50'));
    await p.click(k('erfolg-t10'));
    ok(/an/.test(await p.getAttribute(k('erfolg-erst'), 'class')) && !/\ban\b/.test(await p.getAttribute(k('erfolg-t50'), 'class')) && /10 Trainings/.test(await p.textContent('body')) && (await layout(p)).length === 0, breite + ' px: Erfolge im Profil (erstes Training geschafft, 50 noch nicht) ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => window.__kb.zeige('mehr')); await p.waitForSelector(k('export-csv'));
    const [csv] = await Promise.all([p.waitForEvent('download'), p.click(k('export-csv'))]);
    const csvText = fs.readFileSync(await csv.path(), 'utf8');
    ok(/^\ufeffDatum;Uhrzeit;Training/.test(csvText) && /;Bankdrücken;1;Normaler Satz;70;8;;;88,7\r?$/m.test(csvText) && /\.csv$/.test(csv.suggestedFilename()), breite + ' px: Export als Tabelle (CSV mit Semikolon und Dezimalkomma) ' + csvText.split('\n')[1]);
    // ab 3.64: Sicherung enthält Fortschrittsfotos und Körperwerte, Laden stellt sie wieder her
    const [sd] = await Promise.all([p.waitForEvent('download'), p.click(k('export'))]);
    const sj = JSON.parse(fs.readFileSync(await sd.path(), 'utf8')), bildIds = Object.keys(sj.koerperbilder || {});
    ok(bildIds.length === 1 && /^data:image\/jpeg/.test(sj.koerperbilder[bildIds[0]]) && Object.values(sj.koerper).some((e) => e.masse), breite + ' px: Sicherung mit Foto und Körpermaßen ' + bildIds.join(','));
    await p.evaluate((id) => new Promise((ok) => { const K = window.__kb; delete K.S.db.koerper[id]; K.FOTOS.clear(); Object.keys(K.S.db.koerper).filter((x) => x.startsWith('mass-')).forEach((x) => delete K.S.db.koerper[x]);
      const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const tx = r.result.transaction('fotos', 'readwrite'); tx.objectStore('fotos').delete('koerperbild-' + id); tx.oncomplete = ok; }; }), bildIds[0]);
    await p.setInputFiles(k('import') + ' input', await sd.path());
    await p.waitForFunction((id) => !!window.__kb.S.db.koerper[id] && Object.keys(window.__kb.S.db.koerper).some((x) => x.startsWith('mass-')), bildIds[0]);
    const zurueck = await p.evaluate((id) => new Promise((ok) => setTimeout(() => { const r = indexedDB.open('kb-fotos'); r.onsuccess = () => { const g = r.result.transaction('fotos').objectStore('fotos').get('koerperbild-' + id); g.onsuccess = () => ok(!!g.result); }; }, 300)), bildIds[0]);
    ok(zurueck, breite + ' px: Sicherung laden stellt Foto und Körpermaße wieder her');
    // ab 3.67: Karten ausblenden
    await p.click(k('karte-woche'));
    ok(JSON.stringify(await p.evaluate(() => window.__kb.S.db.einst.aus)) === '["woche"]' && (await layout(p)).length === 0, breite + ' px: Karte in den Einstellungen ausgeblendet');
    await p.evaluate(() => window.__kb.zeige('training')); await p.waitForSelector(k('start-leer'));
    ok(!(await p.$(k('woche'))), breite + ' px: ausgeblendete Wochenziel-Karte fehlt auf der Startseite');
    await p.evaluate(() => window.__kb.zeige('mehr')); await p.waitForSelector(k('karte-woche')); await p.click(k('karte-woche'));
    ok(JSON.stringify(await p.evaluate(() => window.__kb.S.db.einst.aus)) === '[]', breite + ' px: Karte wieder eingeblendet');
    await p.evaluate(() => { window.__kopie = null; navigator.clipboard.writeText = (t) => { window.__kopie = t; return Promise.resolve(); }; });
    await p.click(k('ki-text-kopieren')); await p.waitForFunction(() => !!window.__kopie);
    ok(/letzten 4 Wochen/.test(await p.evaluate(() => window.__kopie)) && /Bankdrücken/.test(await p.evaluate(() => window.__kopie)), breite + ' px: Trainings für eine KI kopiert');
    // ab 3.74: Import aus Strong und Hevy
    const strongCsv = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2025-03-01 18:00:00,"Push Day",1h 5m,"Bench Press (Barbell)",W,40,10,0,0,,,\n2025-03-01 18:00:00,"Push Day",1h 5m,"Bench Press (Barbell)",1,80,8,0,0,,,8\n2025-03-01 18:00:00,"Push Day",1h 5m,"Weird Thing",1,5,5,0,0,,,\n2025-03-03 18:00:00,"Legs",45m,"Squat (Barbell)",1,100,5,0,0,,,\n';
    await p.setInputFiles(k('import-csv-datei'), { name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from(strongCsv) });
    await p.waitForFunction(() => Object.values(window.__kb.S.db.trainings).filter((t) => t.importiert === 'strong').length === 2);
    const imp = await p.evaluate(() => { const S = window.__kb.S, t = Object.values(S.db.trainings).find((x) => x.name === 'Push Day'); return { u: t.uebungen.map((x) => x.u), s: t.uebungen[0].saetze, dauer: (t.ende - t.start) / 60000, eigen: !!S.db.uebungen['eigen-imp-weird-thing'] }; });
    ok(JSON.stringify(imp.u) === '["bankdruecken","eigen-imp-weird-thing"]' && imp.s[0].art === 'w' && imp.s[1].kg === 80 && imp.s[1].rir === 2 && imp.dauer === 65 && imp.eigen && (await layout(p)).length === 0, breite + ' px: Import aus Strong ' + JSON.stringify(imp));
    await p.setInputFiles(k('import-csv-datei'), { name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from(strongCsv) }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => Object.values(window.__kb.S.db.trainings).filter((t) => t.importiert === 'strong').length) === 2, breite + ' px: zweimal importieren legt nichts doppelt an');
    await p.evaluate(() => { const S = window.__kb.S; for (const t of Object.values(S.db.trainings)) if (t.importiert) delete S.db.trainings[t.id]; delete S.db.uebungen['eigen-imp-weird-thing']; window.__kb.render(); });
    // ab 3.90: neue Strong-Fassung (Spalten mit Einheit, als .txt), Pfund, und Strong-Teilen-Text
    // ab 3.98: Fabians echter Strong-Export (Spalten Workout, Exercise, Set, Workout Duration (s), Duration (s) je Satz)
    const echt = await p.evaluate(() => window.__kb.importLesen('Date,Timezone,Workout,Workout Duration (s),Group,Exercise,Set,Weight (kg),Reps,RPE,Distance (m),Duration (s)\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Chest Press (Machine),W,40,12,,,\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Chest Press (Machine),1,50,9,,,\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Pull Up,1,0,4,,,\n2025-04-26 20:35:16,Europe/Berlin (+02:00) [device],Abend-Workout,4098,,Plank,1,,,,,60\n'));
    const et = echt && echt.trainings[0];
    ok(echt.art === 'strong' && echt.trainings.length === 1 && et.name === 'Abend-Workout' && Math.round((et.ende - et.start) / 60000) === 68 && et.uebungen.map((x) => x.u).join() === 'brustpresse,klimmzuege,plank'
      && et.uebungen[0].saetze[0].art === 'w' && et.uebungen[0].saetze[1].kg === 50 && et.uebungen[2].saetze[0].wdh === 60, 'Strong-Export im neuen Format (Workout, Exercise, Set) ' + JSON.stringify(et && et.uebungen));
    const zuord = await p.evaluate(() => { const c = {}; return ['Bicep Curl (Dumbbell)', 'Bench Press (Dumbbell)', 'Triceps Dip', 'Incline Curl (Dumbbell)', 'Pullover (Machine)'].map((n) => window.__kb.importUebung(n, c)); });
    ok(zuord.slice(0, 4).join() === 'kh-curls,kh-bank,dips,incline-db-curl' && /^eigen-imp-/.test(zuord[4]), 'Strong-Namen mit Gerät richtig zugeordnet (ab 3.107) ' + zuord.join());
    await p.evaluate(() => { delete window.__kb.S.db.uebungen['eigen-imp-pullover-machine']; });
    const neuStrong = await p.evaluate(() => window.__kb.importLesen('Workout #;Date;Workout Name;Duration (sec);Exercise Name;Set Order;Weight (lbs);Reps;RPE;Distance (meters);Seconds;Notes;Workout Notes\n1;2025-05-02 17:30:00;Oberkörper;3900;Bench Press (Barbell);1;176,4;8;8;0;0;;\n1;2025-05-02 17:30:00;Oberkörper;3900;Bench Press (Barbell);Rest Timer;0;0;;0;90;;'));
    ok(neuStrong && neuStrong.art === 'strong' && neuStrong.trainings.length === 1 && neuStrong.trainings[0].uebungen[0].saetze.length === 1 && Math.abs(neuStrong.trainings[0].uebungen[0].saetze[0].kg - 80) < 0.5 && (neuStrong.trainings[0].ende - neuStrong.trainings[0].start) / 60000 === 65, breite + ' px: neue Strong-Fassung mit Pfund und Sekunden ' + JSON.stringify(neuStrong && neuStrong.trainings[0]).slice(0, 200));
    const txtEn = await p.evaluate(() => window.__kb.importLesen('Evening Workout\nMonday, March 3, 2025 at 6:02 PM\n\nSquat (Barbell)\nW1: 60 kg × 5\nSet 1: 100 kg × 5\nSet 2: 100 kg × 5 @ 9\n\nPull Up\nSet 1: 10 reps\n'));
    ok(txtEn && txtEn.art === 'text' && txtEn.trainings[0].uebungen.length === 2 && txtEn.trainings[0].uebungen[0].u === 'kniebeugen' && txtEn.trainings[0].uebungen[0].saetze[0].art === 'w' && txtEn.trainings[0].uebungen[0].saetze[2].rir === 1 && txtEn.trainings[0].uebungen[1].saetze[0].wdh === 10 && new Date(txtEn.trainings[0].start).getHours() === 18, breite + ' px: Strong-Text (Englisch) gelesen ' + JSON.stringify(txtEn && txtEn.trainings[0].uebungen));
    await p.click(k('import-text-auf')); await p.fill(k('import-text'), 'Push\nDonnerstag, 4. Dezember 2025 um 18:02\n\nBankdrücken (Langhantel)\nSatz 1: 80 kg × 8\nSatz 2: 80 kg × 7\n');
    await p.click(k('import-text-los')); await p.waitForFunction(() => Object.values(window.__kb.S.db.trainings).some((t) => t.importiert === 'text'));
    const txtDe = await p.evaluate(() => Object.values(window.__kb.S.db.trainings).find((t) => t.importiert === 'text'));
    ok(txtDe.name === 'Push' && txtDe.uebungen[0].u === 'bankdruecken' && txtDe.uebungen[0].saetze.map((x) => x.wdh).join() === '8,7' && new Date(txtDe.start).getDate() === 4 && (await layout(p)).length === 0, breite + ' px: Strong-Text (Deutsch) eingefügt ' + JSON.stringify(txtDe.uebungen));
    await p.evaluate(() => { const S = window.__kb.S; for (const t of Object.values(S.db.trainings)) if (t.importiert) delete S.db.trainings[t.id]; window.__kb.render(); });
    // ab 3.55: Trainingszeiten als .ics
    await p.click(k('kal-tag-2')); await p.click(k('kal-tag-1')); await p.fill(k('kal-zeit'), '07:30'); await p.dispatchEvent(k('kal-zeit'), 'change');
    const [ics] = await Promise.all([p.waitForEvent('download'), p.click(k('kal-speichern'))]);
    const icsText = fs.readFileSync(await ics.path(), 'utf8');
    ok((icsText.match(/BEGIN:VEVENT/g) || []).length === 3 && /DTSTART:\d{8}T073000/.test(icsText) && /RRULE:FREQ=WEEKLY/.test(icsText) && /TRIGGER:-PT30M/.test(icsText) && JSON.stringify(await p.evaluate(() => window.__kb.S.db.einst.kalender.tage)) === '[0,4,1]' && (await layout(p)).length === 0,
      breite + ' px: Trainingszeiten als Kalenderdatei (Mo, Di, Fr um 7:30) ' + JSON.stringify(await layout(p)));
    await p.evaluate(() => { window.__kb.S.db.plan = { id: 'pl', t: Date.now(), name: 'PPL', tage: ['start-push', 'start-pull', 'start-beine'] }; });
    const [ics2] = await Promise.all([p.waitForEvent('download'), p.click(k('kal-speichern'))]);
    const ics2Text = fs.readFileSync(await ics2.path(), 'utf8');
    ok(/SUMMARY:Training: Push/.test(ics2Text) && /SUMMARY:Training: Beine/.test(ics2Text) && /DESCRIPTION:Geplant im Kraftbuch: Bankdrücken/.test(ics2Text), breite + ' px: Kalendertermine tragen die Plantage ' + (ics2Text.match(/SUMMARY:.*/g) || []).join(' | '));
    await p.evaluate(() => { window.__kb.S.db.plan = null; });
    const rang = await p.evaluate(() => { const S = window.__kb.S; S.nutzer = { uid: 'ich1' }; S.freunde = { liste: [{ uid: 'f1', name: 'Lea', woche: 2, saetze: 30, t: Date.now() }, { uid: 'f2', name: 'Tom', woche: 5, saetze: 80, t: Date.now() - 20 * 864e5 }], t: Date.now() };
      const el = window.__kb.wochenRangliste(); document.body.append(el); const r = [...el.querySelectorAll('.rang-zeile')].map((z) => z.textContent); el.remove(); S.nutzer = null; S.freunde = null; return r; });
    ok(/^1.*Lea.*30/.test(rang[0]) && rang.some((z) => /Tom.*0/.test(z)) && rang.length === 3, breite + ' px: Wochen-Rangliste (alter Stand zählt 0) ' + JSON.stringify(rang));
    // ab 3.60: Monatsrückblick (Uhr auf den 3. des Monats gestellt, Trainings im Vormonat)
    const monat = await p.evaluate(() => { const K = window.__kb, S = K.S, d = new Date(); d.setDate(3); d.setHours(10); const echt = Date.now, t0 = d.getTime(); Date.now = () => t0;
      const v = new Date(d.getFullYear(), d.getMonth() - 1, 10).getTime();
      for (let i = 0; i < 3; i++) S.db.trainings['mo' + i] = { id: 'mo' + i, t: v, start: v + i * 864e5, ende: v + i * 864e5 + 3600e3, name: 'X', uebungen: [{ u: 'kniebeugen', saetze: Array.from({ length: 12 }, () => ({ kg: 100, wdh: 10, art: 'n', ok: true })) }] };
      S.db.einst.monatGesehen = null; K.zeige('training'); const el = document.querySelector('[data-k="monat-karte"]'), txt = el ? el.textContent : '';
      Date.now = echt; for (let i = 0; i < 3; i++) delete S.db.trainings['mo' + i]; return txt; });
    ok(/Dein /.test(monat) && /\d+\s*Trainings/.test(monat) && /Tonnen/.test(monat) && /Kniebeugen/.test(monat), breite + ' px: Monatsrückblick ' + monat);
    await p.evaluate(() => window.__kb.render());
    // ab 3.58: Satz per Sprache (Spracherkennung nachgebaut)
    const verstanden = await p.evaluate(() => ['80 Kilo 8 Wiederholungen', '82,5 mal 6', '8 Wiederholungen mit 80 Kilo', 'zwölf Wiederholungen', 'zweiundzwanzig komma 5 Kilo zehn mal', 'Hallo'].map((t) => JSON.stringify(window.__kb.sprachVerstehen(t))));
    ok(JSON.stringify(verstanden) === JSON.stringify(['{"kg":80,"wdh":8}', '{"kg":82.5,"wdh":6}', '{"kg":80,"wdh":8}', '{"kg":null,"wdh":12}', '{"kg":22.5,"wdh":10}', 'null']), breite + ' px: Sprache verstehen ' + JSON.stringify(verstanden));
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.S.dialog = null; const M = function () {}; M.prototype.start = function () { setTimeout(() => this.onresult({ results: [[{ transcript: '77,5 Kilo 9 Wiederholungen' }]] }), 30); }; window.__sprAlt = [window.SpeechRecognition, window.webkitSpeechRecognition]; window.SpeechRecognition = window.webkitSpeechRecognition = M; K.zeige('training'); });
    await p.click(k('vorlage-start-start-push')); await p.waitForSelector(k('sprach-knopf'));
    ok((await layout(p)).length === 0, breite + ' px: Knopf „Satz sagen“ passt ' + JSON.stringify(await layout(p)));
    await p.click(k('sprach-knopf')); await p.waitForFunction(() => window.__kb.S.aktiv.uebungen[0].saetze[0].ok);
    ok(await p.evaluate(() => { const s = window.__kb.S.aktiv.uebungen[0].saetze[0]; return s.kg === 77.5 && s.wdh === 9; }), breite + ' px: Satz per Sprache eingetragen und abgehakt');
    await p.evaluate(() => { const K = window.__kb; K.S.aktiv = null; K.S.timer = null; K.S.rirFrage = null; [window.SpeechRecognition, window.webkitSpeechRecognition] = window.__sprAlt; K.zeige('training'); });
    ok(!fehler.length, breite + ' px Nachtschicht: keine Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close(); server.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Kraftbuch: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
