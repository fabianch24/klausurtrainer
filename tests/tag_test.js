// „Mein Tag“ (87-tag.js): Ablauf mit nachgestelltem Google-Skript und Layout-Prüfung (360, 390, 1280 px, hell und dunkel).
// Aufruf: bash tests/start.sh <tmp>, dann node tests/tag_test.js [bilderordner]
const { chromium } = require('playwright');
const { einbauen } = require('./layout');
const SEITE = 'http://localhost:8770/', OUT = process.argv[2];
const BRUECKE = 'https://script.google.com/macros/s/**';
let fehler = 0; const ok = (b, t) => { console.log((b ? 'OK   ' : 'FEHLER ') + t); if (!b) fehler++; };
const tag = (n, h, m) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
const iso = (d) => d.toISOString(), key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const DATEN = {
  ok: true, stand: new Date().toISOString(),
  termine: [
    { t: 'Vorlesung Einführung in die Sprachwissenschaft mit einem sehr langen Titel, der umbrechen muss', von: iso(tag(0, 23, 0)), bis: iso(tag(0, 23, 45)), ganz: false, tag: key(tag(0, 12, 0)), ort: 'Hörsaalzentrum HZ 2', kal: 'Uni', farbe: '#2F55D4' },
    { t: 'Übungsblatt Arithmetik abgeben', von: iso(tag(1, 9, 30)), bis: iso(tag(1, 9, 45)), ganz: false, tag: key(tag(1, 12, 0)), ort: '', kal: 'Fabian', farbe: '#1E9E5A' },
    { t: 'Geburtstag', von: iso(tag(3, 0, 0)), bis: iso(tag(4, 0, 0)), ganz: true, tag: key(tag(3, 12, 0)), ort: '', kal: 'Familie', farbe: 'rot; background:url(x)' }],
  mails: { ungelesen: 3, liste: [{ id: 'th1', von: 'Prüfungsamt der Goethe-Universität Frankfurt am Main', betreff: 'Anmeldung zu den Modulprüfungen im Wintersemester 2026/27 ist jetzt freigeschaltet', zeit: new Date().toISOString() }] },
  eingang: [{ name: 'G1-A_WiSe26-27_V06_Grundr_Add_Sub_online.pdf', fach: 'G1 Arithmetik', zeit: new Date().toISOString(), url: 'https://drive.google.com/file/d/x' }],
  // Abgaben (ab 5.21), nach Fälligkeit wie vom Skript
  abgaben: { hinweis: '', liste: [
    { id: 'm102', titel: 'Aufgabe 2', fach: 'BW-A Sb2', faellig: iso(tag(-5, 23, 59)), url: 'https://moodle.test/mod/assign/view.php?id=502', quelle: 'Moodle', abgegeben: true, erledigt: true },
    { id: 'e0', titel: 'Selbsteinschätzungsbogen 1', fach: 'FD1 Literaturdidaktik', faellig: key(tag(-3, 12, 0)), eigen: true, erledigt: true },
    { id: 'f-fd1-a3', titel: 'Abgabeaufgabe 3: Literarisches Lernziel', fach: 'FD1 Literaturdidaktik', faellig: key(tag(-1, 12, 0)), eigen: true, erledigt: false },
    { id: 'm101', titel: 'Aufgabe 3: Diagnostik und Beratung mit einem sehr langen Titel, der auf dem Handy umbrechen muss', fach: 'BW-A Sb1', faellig: iso(tag(2, 23, 59)), url: 'https://moodle.test/mod/assign/view.php?id=501', quelle: 'Moodle', ab: iso(tag(1, 8, 0)), erledigt: false },
    { id: 'e1', titel: 'Feedbackaufgabe 4', fach: 'G1 Arithmetik', faellig: key(tag(6, 12, 0)), eigen: true, erledigt: false }] },
};
(async () => {
  const b = await chromium.launch();
  // 1) Ablauf
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(), anfragen = [];
    const liste = JSON.parse(JSON.stringify(DATEN.abgaben.liste)), abgaben = () => ({ ok: true, abgaben: { hinweis: '', liste } });
    const seitenfehler = []; p.on('pageerror', (e) => seitenfehler.push(e.message));
    await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_ausweis = 'test-ausweis'; });
    await ctx.route(BRUECKE, async (route) => {
      const d = JSON.parse(route.request().postData() || '{}'); anfragen.push(d);
      if (route.request().headers()['content-type'] && !/text\/plain/.test(route.request().headers()['content-type'])) return route.fulfill({ status: 400, body: 'Vorabprüfung' });
      if (d.token === 'test-ausweis' && d.was === 'abhaken') { const x = liste.find((y) => y.id === d.id); if (x) x.erledigt = !!d.erledigt; }
      if (d.token === 'test-ausweis' && d.was === 'frist') liste.push({ id: 'e9', titel: d.titel.trim(), fach: d.fach, faellig: d.datum, eigen: true, erledigt: false });
      if (d.token === 'test-ausweis' && d.was === 'frist-weg') liste.splice(liste.findIndex((y) => y.id === d.id), 1);
      const j = d.token !== 'test-ausweis' ? { ok: false, fehler: 'anmeldung' } : d.was === 'tag' ? { ...DATEN, abgaben: abgaben().abgaben } : /^(abhaken|frist|frist-weg)$/.test(d.was) ? abgaben() : d.was === 'erinnerung' ? { ok: true, id: 'ev1' }
        : d.was === 'olat-code' ? { ok: true, code: 'ab'.repeat(32) } : d.was === 'suche' ? { ok: true, treffer: [{ name: 'Folien zur Sitzung 05.pdf', pfad: 'Studium › FD1 Literaturdidaktik › Vorlesungen', url: 'https://drive.google.com/file/d/y', zeit: new Date().toISOString() }] } : { ok: false, fehler: 'was' };
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    });
    await p.goto(SEITE); await p.waitForSelector('[data-k="weiter"]');
    ok(await p.locator('[data-k="tag-karte"]').count() === 0, 'Ohne Anmeldung keine Karte „Mein Tag“');
    await p.evaluate(() => { const S = window.__kt.S; S.cloud = { apiKey: 'x', projectId: 'prufungstrainer', appId: 'x' }; S.uid = 'u-fabian'; S.ki.status = { erlaubt: true, stufe: 'offen', modi: [], modelle: [] }; window.__kt.geh('start'); });
    ok(await p.locator('[data-k="tag-karte"]').count() === 0, 'Freund:innen (offener KI-Zugang) sehen „Mein Tag“ nicht');
    await p.evaluate(() => { const S = window.__kt.S; S.ki.status.stufe = 'voll'; window.__kt.geh('start'); });
    await p.waitForFunction(() => /Mein Tag/.test((document.querySelector('[data-k="tag-karte"]') || {}).textContent || '') && /Heute|Morgen/.test(document.querySelector('[data-k="tag-karte"]').textContent));
    ok(/3/.test(await p.textContent('[data-k="tag-karte"]')), 'Startseite: Karte mit nächstem Termin und ungelesenen Mails');
    ok(/seit gestern überfällig: Abgabeaufgabe 3/.test(await p.textContent('[data-k="tag-karte-abgabe"]')) && /fehler/.test(await p.getAttribute('[data-k="tag-karte-abgabe"]', 'class')), 'Startseite: nächste offene Abgabe, überfällig in Rot');
    await p.click('[data-k="tag-karte"]'); await p.waitForSelector('[data-k="tag-termine"] .tag-zeile');
    ok(await p.locator('[data-k="tag-termine"] .tag-zeile').count() === 3 && /Morgen/.test(await p.textContent('[data-k="tag-termine"]')), 'Termine nach Tagen gruppiert');
    // Abgaben
    ok(await p.evaluate(() => !!(document.querySelector('[data-k="tag-abgaben"]').compareDocumentPosition(document.querySelector('[data-k="tag-termine"]')) & 4)), 'Abgaben stehen in Mein Tag ganz oben');
    ok(await p.locator('[data-k="tag-abgaben"] > div > .abgabe').count() === 3 && /3 offen/.test(await p.textContent('[data-k="tag-abgaben"] h2')) && /Erledigt \(2\)/.test(await p.textContent('[data-k="abg-erledigt"]')), 'Abgaben: 3 offen, 2 erledigt eingeklappt');
    ok(/ueber/.test(await p.getAttribute('[data-k="abg-f-fd1-a3"]', 'class')) && /seit gestern überfällig/.test(await p.textContent('[data-k="abg-f-fd1-a3"]')), 'Abgaben: überfällig markiert');
    ok(/in 2 Tagen · abgeben ab Morgen/.test(await p.textContent('[data-k="abg-m101"]')) && /23:59 Uhr/.test(await p.textContent('[data-k="abg-m101"]')) && (await p.getAttribute('[data-k="abg-m101"] a', 'href')).startsWith('https://moodle.test/'), 'Abgaben: Fälligkeit mit Uhrzeit, Freischaltung und Link zu Moodle');
    ok(await p.isDisabled('[data-k="abg-m102-haken"]'), 'Abgaben: in Moodle Abgegebenes lässt sich nicht abwählen');
    await p.click('[data-k="abg-m101"] label'); await p.waitForFunction(() => /erledigt/.test(document.querySelector('[data-k="abg-m101"]').className) && !document.querySelector('[data-k="abg-m101-haken"]').disabled);
    const hak = anfragen.find((a) => a.was === 'abhaken');
    ok(hak && hak.id === 'm101' && hak.erledigt === true && /Erledigt \(3\)/.test(await p.textContent('[data-k="abg-erledigt"]')) && /2 offen/.test(await p.textContent('[data-k="tag-abgaben"] h2')), 'Abhaken: Antippen hakt ab, die Abgabe wandert zu „Erledigt“');
    await p.click('[data-k="abg-neu"]'); await p.fill('[data-k="abg-was"]', ' Übungsblatt 5 ');
    await p.click('[data-k="abg-eintragen"]'); await p.waitForSelector('[data-k="abg-e9"]');
    const fr = anfragen.find((a) => a.was === 'frist');
    ok(fr && fr.fach === 'G1 Arithmetik' && /^\d{4}-\d\d-\d\d$/.test(fr.datum) && /Eingetragen/.test(await p.textContent('[data-k="abg-meldung"]')) && /Arithmetik/.test(await p.textContent('[data-k="abg-e9"]')), 'Eigene Frist eintragen');
    await p.click('[data-k="abg-erledigt"]'); await p.click('[data-k="abg-e0-weg"]'); await p.waitForFunction(() => !document.querySelector('[data-k="abg-e0"]'));
    ok(anfragen.some((a) => a.was === 'frist-weg' && a.id === 'e0') && await p.locator('[data-k="abg-m102-weg"]').count() === 0, 'Erledigte eigene Frist lässt sich aus der Liste nehmen, Moodle-Aufgaben nicht');
    ok(await p.evaluate(() => [...document.querySelectorAll('.tag-punkt')].every((x) => !/url\(/.test(x.getAttribute('style')))), 'Kalenderfarbe nur als Farbwert übernommen');
    ok(/Prüfungsamt/.test(await p.textContent('[data-k="tag-mails"]')) && (await p.getAttribute('[data-k="tag-mails"] a', 'href')).startsWith('https://mail.google.com/'), 'Mails mit Absender, Betreff und Link zu Gmail');
    ok(anfragen.every((a) => a.token === 'test-ausweis'), 'Jede Anfrage trägt den Ausweis');
    await p.fill('[data-k="tag-was"]', 'Übungsblatt 5 abgeben'); await p.fill('[data-k="tag-zeit"]', '10:15'); await p.selectOption('[data-k="tag-vorher"]', '60');
    await p.click('[data-k="tag-eintragen"]'); await p.waitForSelector('[data-k="tag-meldung"]');
    const e = anfragen.find((a) => a.was === 'erinnerung');
    ok(e && e.titel === 'Übungsblatt 5 abgeben' && e.zeit === '10:15' && e.vorher === 60 && /^\d{4}-\d\d-\d\d$/.test(e.datum) && /Eingetragen/.test(await p.textContent('[data-k="tag-meldung"]')), 'Erinnerung wird eingetragen und bestätigt');
    ok((await p.inputValue('[data-k="tag-was"]')) === '', 'Nach dem Eintragen ist das Feld leer');
    await p.fill('[data-k="tag-q"]', 'Sitzung'); await p.click('[data-k="tag-suchen"]'); await p.waitForSelector('[data-k="tag-suche"] a');
    ok(/Folien zur Sitzung 05/.test(await p.textContent('[data-k="tag-suche"]')), 'Suche in Drive zeigt Treffer mit Pfad');
    // OLAT-Helfer fürs iPhone (ab 5.31): Code nur über den eigenen Ausweis
    await p.click('[data-k="tag-olat"] summary'); await p.click('[data-k="tag-olat-zeigen"]'); await p.waitForSelector('[data-k="tag-olat-code"]');
    ok((await p.inputValue('[data-k="tag-olat-code"]')) === 'ab'.repeat(32) && anfragen.some((a) => a.was === 'olat-code' && !a.neu), 'OLAT-Helfer fürs iPhone: Code kommt über den eigenen Ausweis');
    await p.evaluate(() => { window.__kt_ausweis = 'falsch'; });
    await p.click('[data-k="abg-e1-haken"]'); await p.waitForSelector('[data-k="abg-meldung"].fehler');
    ok(!(await p.isChecked('[data-k="abg-e1-haken"]')) && /eigenes Konto/.test(await p.textContent('[data-k="abg-meldung"]')), 'Abhaken abgewiesen: Haken geht zurück, mit Hinweis');
    await p.click('[data-k="tag-neu"]'); await p.waitForSelector('[data-k="tag-fehler"]');
    ok(/eigenes Konto/.test(await p.textContent('[data-k="tag-fehler"]')) && await p.locator('[data-k="tag-termine"] .tag-zeile').count() === 3, 'Abgewiesen: Hinweis, letzter Stand bleibt sichtbar');
    ok(!seitenfehler.length, 'Keine Fehler auf der Seite (' + seitenfehler.join(' | ') + ')');
    await ctx.close();
  }
  // 2) Layout
  const BREITEN = [['360', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }], ['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['1280', { viewport: { width: 1280, height: 900 } }]];
  for (const [name, opts] of BREITEN) for (const thema of ['light', 'dark']) {
    const ctx = await b.newContext({ ...opts, colorScheme: thema }), p = await ctx.newPage();
    await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_ausweis = 'test-ausweis'; });
    await ctx.route(BRUECKE, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATEN) }));
    await p.goto(SEITE); await p.waitForSelector('[data-k="weiter"]'); await einbauen(p);
    for (const ansicht of ['start', 'tag']) {
      const r = await p.evaluate(([ansicht, daten]) => {
        const S = window.__kt.S; S.cloud = { apiKey: 'x', projectId: 'prufungstrainer', appId: 'x' }; S.uid = 'u-fabian'; S.ki.status = { erlaubt: true, stufe: 'voll', modi: [], modelle: [] };
        S.tag.daten = { ...daten, stand: new Date().toISOString() }; S.tag.treffer = [{ name: 'Sehr_langer_Dateiname_ohne_Leerzeichen_Vorlesung_Stellenwertsysteme_WiSe2627.pdf', pfad: 'Studium › G1 Arithmetik › Vorlesungen', url: 'https://drive.google.com/x' }];
        S.tag.meldung = { fehler: false, text: 'Eingetragen: „Übungsblatt abgeben“, Morgen um 09:00.' };
        S.tag.erledigtAuf = true; S.tag.fristAuf = true; S.tag.abMeldung = { fehler: false, text: 'Eingetragen: „Feedbackaufgabe 5“, fällig Montag, 23.11.' };
        window.__kt.geh(ansicht);
        return { funde: window.__ueberlauf(), quer: document.documentElement.scrollWidth - innerWidth };
      }, [ansicht, DATEN]);
      ok(!r.funde.length && r.quer <= 0, 'Layout ' + ansicht + ' ' + name + ' ' + thema + (r.funde.length ? ': ' + r.funde.slice(0, 3).join(' | ') : '') + (r.quer > 0 ? ' Querscrollen ' + r.quer : ''));
      if (OUT) await p.screenshot({ path: OUT + '/tag-' + ansicht + '-' + name + '-' + thema + '.png', fullPage: true });
    }
    await ctx.close();
  }
  await b.close();
  console.log(fehler ? `Mein Tag: ${fehler} Prüfungen fehlgeschlagen.` : 'Mein Tag: alle Prüfungen bestanden.');
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e.message.split('\n')[0]); process.exit(2); });
