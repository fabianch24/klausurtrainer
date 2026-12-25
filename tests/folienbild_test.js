// Originalfolien bei „Folie für Folie“ (ab 6.48) mit nachgestelltem Google-Skript. Aufruf: bash tests/start.sh <tmp>, dann node tests/folienbild_test.js [bilderordner]
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const SEITE = 'http://localhost:8770/', OUT = process.argv[2];
let fehler = 0; const ok = (b, t) => { console.log((b ? 'OK   ' : 'FEHLER ') + t); if (!b) fehler++; };
const k = (x) => '[data-k="' + x + '"]';
(async () => {
  const b = await chromium.launch();
  const d = await b.newPage();
  // PDFs kann nur Chromium drucken: Es legt sie in alt/ ab (nur lokal, nicht im Repo), der Lauf mit WebKit nimmt sie von dort. Also vorher einmal mit Chromium laufen lassen.
  const fs = require('fs'), pfad = require('path'), ablage = (l) => pfad.join(__dirname, '..', 'alt', 'test-' + l.join('-') + '.pdf.txt');
  const seitenPdf = async (l) => { if (process.env.KT_BROWSER === 'webkit') return fs.readFileSync(ablage(l), 'utf8'); await d.setContent(l.map((x) => [String(x).replace('+', ''), /\+/.test(x) ? ' Zusatz' : '']).map(([n, dazu]) => '<div style="page-break-after:always;font:60px sans-serif">Originalfolie ' + n + ' Thema' + n + ' Begriff' + n + dazu + '</div>').join('')); const pdf = (await d.pdf({ width: '960px', height: '540px', printBackground: true })).toString('base64'); fs.mkdirSync(pfad.dirname(ablage(l)), { recursive: true }); fs.writeFileSync(ablage(l), pdf); return pdf; };
  let daten = await seitenPdf([1, 2, 3]);
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(require('os').tmpdir() + '/kt-'), { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await ctx.newPage();
  const seitenfehler = [], anfragen = []; let kaputt = true, driveZeit = '2026-12-01T10:00:00Z'; p.on('pageerror', (e) => seitenfehler.push(e.message));
  await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_ausweis = 'test-ausweis'; });
  await ctx.route('https://script.google.com/macros/s/**', (r) => { const q = JSON.parse(r.request().postData() || '{}'); if (q.was === 'folien-pdf') anfragen.push(q);

    const j = q.was === 'suche' ? { ok: true, treffer: [{ name: 'x.pdf', pfad: 'x', url: 'https://drive.google.com/file/d/testpdf/view', zeit: driveZeit }, { name: '10. Vorlesung – Neu.pdf', pfad: 'Studium › FW1 Sprachwissenschaft › Vorlesungen', url: 'https://drive.google.com/file/d/neu10/view', zeit: driveZeit }] } : q.was !== 'folien-pdf' ? { ok: false, fehler: 'was' } : kaputt ? { ok: false, fehler: 'was' } : { ok: true, name: 'x.pdf', daten };
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }); });
  await p.goto(SEITE); await p.waitForSelector(k('weiter'));
  const recap = () => p.evaluate(() => { const S = window.__kt.S, v = S.einheiten['fw1-spr'].find((x) => x.nr === 1).v;
    v.pdf = [{ id: 'testpdf', name: 'x.pdf' }]; v.folienzahl = 3; 
    S.opt.mitlesen = true; S.ansicht = { name: 'recap', pid: 'fw1', mid: 'fw1-spr', nr: 1 }; window.__kt.render(); });
  const anmelden = () => p.evaluate(() => { const S = window.__kt.S; S.cloud = { apiKey: 'x', projectId: 'x', appId: 'x' }; S.uid = 'u'; S.ki.status = { erlaubt: true, stufe: 'voll', modi: [], modelle: [] }; });
  const bild = (n) => p.locator(k('folie-bild-' + n)).scrollIntoViewIfNeeded().then(() => p.waitForSelector(k('folie-bild-' + n) + '[src]', { timeout: 20000 }));
  await recap(); await p.waitForSelector('.md');
  ok(!(await p.$(k('recap-folien'))) && !anfragen.length, 'Ohne Fabians Anmeldung weder „Folie für Folie“ noch Anfragen');
  await anmelden(); await recap(); await p.waitForSelector(k('folienbild-fehler'));
  ok(true, 'Altes Google-Skript: Meldung statt Folien');
  kaputt = false; await p.click(k('folienbild-neu'));
  await p.waitForSelector(k('folie-bild-1') + '[src]', { timeout: 20000 }); await bild(3);
  ok(await p.locator('.folie-bild img').count() === 3 && !/Stichpunkt|eins/.test(await p.textContent(k('mitlesen'))), 'Alle Seiten der PDF, ohne nachgeschriebenen Text');
  ok(anfragen[anfragen.length - 1].id === 'testpdf', 'Richtige PDF angefragt');
  if (OUT) await p.screenshot({ path: OUT + '/folienbild.png' });
  await p.click(k('folie-bild-3')); ok(await p.locator(k('folie-gross')).count() === 1, 'Antippen vergrößert'); await p.click(k('folie-gross-zu'));
  // Notizen: je Folie, am Text der Seite festgemacht
  await p.click(k('notiz-an'));
  await p.evaluate(() => { const c = document.querySelectorAll('[data-k="notiz-canvas"]')[1], r = c.getBoundingClientRect();
    [['pointerdown', 20, 20, 1], ['pointermove', 80, 60, 1], ['pointerup', 80, 60, 0]].forEach(([t, x, y, b]) => c.dispatchEvent(new PointerEvent(t, { pointerId: 3, pointerType: 'pen', clientX: r.left + x, clientY: r.top + y, buttons: b, button: 0 }))); });
  const notizen = () => p.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith('kt-notiz|fw1-spr|1|s')));
  const vorher = await notizen();
  // Die Seite kann gerade neu gezeichnet worden sein: auf die Zeichenfläche warten
  const gemalt = await p.waitForFunction(() => { const c = document.querySelectorAll('[data-k="notiz-canvas"]'); return c[1] && c[1].width > 0 && !c[0].width; }, null, { timeout: 10000 }).then(() => true, () => false);
  ok(vorher.length === 1 && gemalt, 'Stift schreibt auf Folie 2, andere Zeichenflächen bleiben leer (' + vorher.length + ' Notiz, gezeichnet: ' + gemalt + ')');
  const n = anfragen.length;
  await p.reload(); await p.waitForSelector('[data-k="weiter"], .md, ' + k('mitlesen')); await anmelden(); await recap(); await p.waitForSelector(k('folie-bild-1') + '[src]', { timeout: 20000 });
  ok(anfragen.length === n, 'PDF bleibt auf dem Gerät gespeichert (keine zweite Anfrage)');
  // Neue Fassung in Drive (vorn eine Seite mehr): wird nachgeladen, die Notiz bleibt bei ihrer Folie (jetzt 3)
  daten = await seitenPdf(['neu', 1, 2, 3]); driveZeit = '2026-12-09T10:00:00Z';
  await p.reload(); await p.waitForSelector('[data-k="weiter"], .md, ' + k('mitlesen')); await anmelden(); await recap();
  await p.waitForSelector(k('folie-bild-4'), { timeout: 30000, state: 'attached' });
  await p.waitForFunction(() => { const c = [...document.querySelectorAll('.folie-eintrag canvas')]; return c.length === 4 && c.every((x) => x.style.height); }, null, { timeout: 10000 });
  const nach = await notizen(), pos = await p.evaluate(() => [...document.querySelectorAll('.folie-eintrag')].findIndex((e) => e.querySelector('canvas').width > 0) + 1);
  ok(nach.length === 1 && nach[0] === vorher[0] && pos === 3, 'Neue Fassung geladen, Notiz bleibt bei ihrer Folie (Folie ' + pos + ')');
  // Der Text der beschriebenen Folie ändert sich („2+“): Die Notiz erscheint auf ihr, neu Geschriebenes kommt dazu. Ein Gerät mit der alten Fassung
  // zeigt beides weiter auf seiner Folie 2, denn die Notizen behalten ihren Schlüssel (ab 7.54, sonst nähmen sich zwei Geräte die Notizen weg)
  const fassung = async (l, zeit) => { daten = await seitenPdf(l); driveZeit = zeit; await p.reload(); await p.waitForSelector('[data-k="weiter"], .md, ' + k('mitlesen')); await anmelden(); await recap(); await p.waitForFunction((n) => document.querySelectorAll('.folie-eintrag').length === n, l.length, { timeout: 30000 }); await p.waitForTimeout(300); };
  const wo = () => p.evaluate(() => [...document.querySelectorAll('.folie-eintrag')].map((e, i) => (e.querySelector('canvas').width > 0 ? i + 1 : 0)).filter(Boolean).join()), anzahl = async () => (await p.evaluate((n) => n.map((x) => window.__kt.sicher.notizStriche(x).length), await notizen())).join();
  await fassung(['neu', 'vorn', 1, '2+', 3], '2026-12-10T10:00:00Z');
  ok(await wo() === '4', 'Folie leicht geändert: Notiz erscheint auf der geänderten Folie (Folie ' + await wo() + ')');
  if (!(await p.$(k('notiz-stift')))) await p.click(k('notiz-an'));
  await p.waitForFunction(() => { const c = document.querySelectorAll('[data-k="notiz-canvas"]')[3]; return c && c.style.height; });
  await p.evaluate(() => { const c = document.querySelectorAll('[data-k="notiz-canvas"]')[3], r = c.getBoundingClientRect(), y = r.height - 10;
    [['pointerdown', 20, y, 1], ['pointermove', 80, y, 1], ['pointerup', 80, y, 0]].forEach(([t, x, y, b]) => c.dispatchEvent(new PointerEvent(t, { pointerId: 3, pointerType: 'pen', clientX: r.left + x, clientY: r.top + y, buttons: b, button: 0 }))); });
  ok(await anzahl() === '2', 'Neu Geschriebenes kommt zu denselben Notizen (' + await anzahl() + ')');
  await fassung([1, 2], '2026-12-11T10:00:00Z');
  ok(await wo() === '2' && await anzahl() === '2', 'Gerät mit anderer Fassung: beide Striche auf der passenden Folie (Folie ' + await wo() + ')');
  // Am Handy ganz unten im Schreibraum geschrieben: Am breiteren Bildschirm wächst die Fläche mit, nichts ist abgeschnitten
  await p.setViewportSize({ width: 900, height: 1000 }); await p.waitForFunction(() => { const c = document.querySelectorAll('[data-k="notiz-canvas"]')[1]; return c.clientWidth > 500 && c.clientHeight > 545; }, null, { timeout: 8000 }).catch(() => {});
  const platz = await p.evaluate(() => { const c = document.querySelectorAll('[data-k="notiz-canvas"]')[1], S = window.__kt.sicher, n = Object.keys(localStorage).filter((x) => x.startsWith('kt-notiz|fw1-spr|1|s')).flatMap((x) => S.notizStriche(x)); return [Math.max(...n.flatMap((s) => s.p.filter((v, i) => i % 2))) * c.clientWidth / 10000, c.clientHeight]; });
  ok(platz[0] > 550 && platz[0] < platz[1], 'Breiter Bildschirm: tief Geschriebenes bleibt sichtbar (' + platz.map(Math.round).join(' von ') + ')');
  await p.setViewportSize({ width: 390, height: 844 });
  // Neue Vorlesung ohne Lerneinheit: Karte auf der Fachseite öffnet die Folien
  await p.evaluate(() => { window.__kt.S.ansicht = { name: 'pruefung', pid: 'fw1' }; window.__kt.render(); });
  await p.waitForSelector(k('folien-neu'), { timeout: 20000 }); await p.click(k('folien-neu') + ' button');
  await p.waitForSelector(k('folie-bild-1') + '[src]', { timeout: 20000 });
  ok(await p.evaluate(() => window.__kt.S.ansicht.name) === 'folien', 'Neue Vorlesung: Folien zum Mitschreiben ohne Lerneinheit');
  if (OUT) await p.screenshot({ path: OUT + '/folien-neu.png' });
  await recap(); await p.click(k('recap-naechste')); await p.waitForFunction(() => window.__kt.S.ansicht.nr === 2);
  await p.click(k('recap-vorige')); await p.waitForFunction(() => window.__kt.S.ansicht.nr === 1);
  ok(await p.locator(k('recap-vorige') + '[disabled]').count() === 1, 'Zurück zur ersten: kein „vorige“ mehr');
  // Ganz neue Folien unter dem Moodle-Namen (noch nicht umbenannt) und eine ersetzte Datei „(2)“
  const neu = await p.evaluate(() => { const S = window.__kt.S, l = Math.max(...S.einheiten['fw1-spr'].filter((E) => E.v && E.v.pdf && E.v.pdf.length).map((E) => E.nr), 0), e = (name, id) => ({ name, fach: 'FW1 Sprachwissenschaft', url: 'https://drive.google.com/file/d/' + id + '/view', zeit: '2027-01-11T08:00:00Z' });
    S.tag.daten = { stand: new Date().toISOString(), eingang: [e('EV' + (l + 2) + '_Semantik.pdf', 'roh1'), e((l + 3) + '. Tut_Semantik.pdf', 'tut'), e('Aufgabe ' + (l + 1) + '.pdf', 'auf')] };
    S.ansicht = { name: 'pruefung', pid: 'fw1' }; window.__kt.render(); window.__kt.render();
    const n = JSON.parse(localStorage.getItem('kt-folienneu') || '{}'); return { l, roh: n['fw1-spr|' + (l + 2)], alle: JSON.stringify(n) }; });
  ok(neu.roh && neu.roh[0].id === 'roh1' && !/"tut"|"auf"/.test(neu.alle), 'Neue Folien unter Moodle-Namen erscheinen, Tutorium und Aufgabe nicht');
  driveZeit = '2026-12-20T10:00:00Z';
  await p.evaluate(() => { const S = window.__kt.S, v = S.einheiten['fw1-spr'].find((x) => x.nr === 1).v; v.pdf = [{ id: 'alt', name: 'x (2).pdf' }]; S.opt.mitlesen = true; S.ansicht = { name: 'recap', pid: 'fw1', mid: 'fw1-spr', nr: 1 }; window.__kt.render(); });
  await p.waitForFunction(() => document.querySelectorAll('.folie-bild img[src]').length > 0, null, { timeout: 20000 });
  ok(anfragen.some((q) => q.id === 'testpdf'), 'Ersetzte Datei: „x (2).pdf“ und „x.pdf“ gelten als dieselbe, die neueste wird geladen');
  ok(!seitenfehler.length, 'Keine Seitenfehler ' + seitenfehler.join(' | '));
  await b.close(); process.exit(fehler ? 1 : 0);
})();
