// „Mein Tag“ (87-tag.js): Ablauf mit nachgestelltem Google-Skript und Layout-Prüfung (360, 390, 1280 px, hell und dunkel).
// Aufruf: bash tests/start.sh <tmp>, dann node tests/tag_test.js [bilderordner]
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { einbauen } = require('./layout');
const SEITE = 'http://localhost:8770/', OUT = process.argv[2];
const BRUECKE = 'https://script.google.com/macros/s/**';
let fehler = 0; const ok = (b, t) => { console.log((b ? 'OK   ' : 'FEHLER ') + t); if (!b) fehler++; };
const tag = (n, h, m) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
const iso = (d) => d.toISOString(), key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const wtag = (d) => ((d.getDay() + 6) % 7) + 1;
// Stundenplan (ab 5.40): morgen zwei Veranstaltungen, die sich überschneiden, übermorgen eine mit langem Namen
const PLAN = { stand: '2026-11-26', quelle: 'Uni-Kalender (Horde)', frei: [], eintraege: [
  { id: 'sb1-v', titel: 'BW-A/Sb1: Einführung in Unterricht sowie Diagnostik und Beratung', kurz: 'Bildungswissenschaften Sb1', fach: 'BW-A Sb1', art: 'Vorlesung', tag: wtag(tag(1, 12, 0)), von: '10:00', bis: '12:00', ort: 'SKW, Raum SKW A', termine: [key(tag(1, 12, 0)), key(tag(8, 12, 0))] },
  { id: 'g1-ue', titel: 'Arithmetik und Diagnose (L1M-G1-A)', kurz: 'Arithmetik', fach: 'G1 Arithmetik', art: 'Übung', tag: wtag(tag(1, 12, 0)), von: '11:00', bis: '12:30', ort: 'Seminarpavillon Westend, SP 0.03', termine: [key(tag(1, 12, 0))] },
  { id: 'fw1-v', titel: 'Einführung in die Sprachwissenschaft', kurz: 'Sprachwissenschaft mit einem sehr langen Namen, der auf dem Handy umbrechen muss', fach: 'FW1 Sprachwissenschaft', art: 'Vorlesung', tag: wtag(tag(2, 12, 0)), von: '12:00', bis: '14:00', ort: 'Hörsaaltrakt Bockenheim, H 12', termine: [key(tag(2, 12, 0))] }] };
const DATEN = {
  ok: true, stand: new Date().toISOString(), stundenplan: PLAN,
  eingang: [{ name: 'G1-A_WiSe26-27_V06_Grundr_Add_Sub_online.pdf', fach: 'G1 Arithmetik', zeit: new Date().toISOString(), url: 'https://drive.google.com/file/d/x' },
    { name: '07 Klassenführung WiSe 2026_27.pdf', fach: 'BW-A Sb1', zeit: new Date().toISOString(), url: 'https://drive.google.com/file/d/z', aktualisiert: true }],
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
    let plan = JSON.parse(JSON.stringify(PLAN));
    const seitenfehler = []; p.on('pageerror', (e) => seitenfehler.push(e.message));
    await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_ausweis = 'test-ausweis'; });
    await ctx.route(BRUECKE, async (route) => {
      const d = JSON.parse(route.request().postData() || '{}'); anfragen.push(d);
      if (route.request().headers()['content-type'] && !/text\/plain/.test(route.request().headers()['content-type'])) return route.fulfill({ status: 400, body: 'Vorabprüfung' });
      if (d.token === 'test-ausweis' && d.was === 'abhaken') { const x = liste.find((y) => y.id === d.id); if (x) x.erledigt = !!d.erledigt; }
      if (d.token === 'test-ausweis' && d.was === 'frist') liste.push({ id: liste.some((y) => y.id === 'e9') ? 'e9-' + liste.length : 'e9', titel: d.titel.trim(), fach: d.fach, faellig: d.datum, eigen: true, erledigt: false });
      if (d.token === 'test-ausweis' && d.was === 'frist-weg') liste.splice(liste.findIndex((y) => y.id === d.id), 1);
      if (d.token === 'test-ausweis' && d.was === 'stundenplan') plan = { ...plan, quelle: 'App', stand: '2026-11-27', eintraege: d.eintraege.map((e, i) => ({ ...e, id: e.id || 'neu' + i, kurz: String(e.kurz).trim() })) };
      const j = d.token !== 'test-ausweis' ? { ok: false, fehler: 'anmeldung' } : d.was === 'tag' ? { ...DATEN, abgaben: abgaben().abgaben, stundenplan: plan } : /^(abhaken|frist|frist-weg)$/.test(d.was) ? abgaben()
        : d.was === 'stundenplan' ? { ok: true, stundenplan: plan } : d.was === 'olat-code' ? { ok: true, code: 'ab'.repeat(32) }
        : d.was === 'suche' && /Vorlesung$/.test(d.q) ? { ok: true, treffer: [{ name: d.q + ' – Testthema.pdf', pfad: 'Studium › BW-A Sb1 › Vorlesungen', url: 'https://drive.google.com/file/d/v', zeit: new Date().toISOString() }, { name: d.q + ' – Anderes Fach.pdf', pfad: 'Studium › FD1 Literaturdidaktik › Vorlesungen', url: 'https://drive.google.com/file/d/w', zeit: new Date().toISOString() }] }
        : d.was === 'suche' && /Übung$/.test(d.q) ? { ok: true, treffer: [{ name: d.q + ' – Lösungsskizze.pdf', pfad: 'Studium › G1 Arithmetik › Übungen › Übung 01', url: 'https://drive.google.com/file/d/u2', zeit: '' }, { name: d.q + ' – Aufgabenblatt.pdf', pfad: 'Studium › G1 Arithmetik › Übungen › Übung 01', url: 'https://drive.google.com/file/d/u1', zeit: '' }, { name: d.q + ' – Fremd.pdf', pfad: 'Studium › BW-A Sb1 › Tutorien', url: 'https://drive.google.com/file/d/x', zeit: '' }] }
        : d.was === 'suche' ? { ok: true, treffer: [{ name: 'Folien zur Sitzung 05.pdf', pfad: 'Studium › FD1 Literaturdidaktik › Vorlesungen', url: 'https://drive.google.com/file/d/y', zeit: new Date().toISOString() }] } : { ok: false, fehler: 'was' };
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    });
    await p.goto(SEITE); await p.waitForSelector('[data-k="weiter"]');
    ok(await p.locator('[data-k="tag-karte"]').count() === 0, 'Ohne Anmeldung keine Karte „Mein Tag“');
    await p.evaluate(() => { const S = window.__kt.S; S.cloud = { apiKey: 'x', projectId: 'prufungstrainer', appId: 'x' }; S.uid = 'u-fabian'; S.ki.status = { erlaubt: true, stufe: 'offen', modi: [], modelle: [] }; S.index.fristen = []; window.__kt.geh('start'); });
    ok(await p.locator('[data-k="tag-karte"]').count() === 0, 'Freund:innen (offener KI-Zugang) sehen „Mein Tag“ nicht');
    await p.evaluate(() => { const S = window.__kt.S; S.ki.status.stufe = 'voll'; window.__kt.geh('start'); });
    await p.waitForSelector('[data-k="nav-tag"]'); ok(await p.locator('[data-k="tag-karte"]').count() === 0, 'Ab 5.70: Mein Tag nicht mehr beim Lernen, nur im eigenen Reiter');
    await p.click('[data-k="nav-tag"]'); await p.waitForSelector('[data-k="tag-stundenplan"] .tag-zeile');
    ok(await p.locator('[data-k="tag-termine"], [data-k="tag-mails"], [data-k="tag-form"]').count() === 0, 'Mein Tag ohne Termine, Mails und Erinnerungen (ab 5.40)');
    const morgen = key(tag(1, 12, 0));
    ok(/Morgen/.test(await p.textContent('[data-k="tag-stundenplan"]')) && await p.locator('.tag-zeile[data-k^="plan-"][data-k$="-' + morgen + '"]').count() === 2, 'Stundenplan: nächster Tag mit Veranstaltungen');
    ok(/Gleichzeitig: Arithmetik \(Übung\)/.test(await p.textContent('[data-k="plan-sb1-v-' + morgen + '"]')), 'Stundenplan: Überschneidung wird genannt');
    ok(await p.locator('[data-k="plan-raster-sb1-v-' + morgen + '"]').count() === 1 && await p.locator('[data-k="plan-raster"] .raster-kopf').count() >= 5, 'Stundenplan: Wochenraster mit Tagen als Spalten');
    await p.click('[data-k="plan-vor"]'); ok(await p.locator('[data-k="plan-raster-sb1-v-' + key(tag(8, 12, 0)) + '"]').count() === 1, 'Wochenraster: nächste Woche blättern');
    await p.click('[data-k="plan-zurueck"]');
    // Mein Tag als eigener Reiter (ab 5.66)
    ok(await p.locator('[data-k="nav-tag"][aria-current="page"]').count() === 1, 'Mein Tag hat einen eigenen Reiter');
    ok(await p.locator('[data-k="tag-woche"], [data-k="tag-eingang"], [data-k="tag-vorlesungen"]').count() === 0, '„Diese Woche“ und „Neu aus Moodle und OLAT“ entfallen (5.66)');
    // Stundenplan antippen öffnet die Folien der Vorlesung (ab 5.66)
    await p.click('[data-k="plan-sb1-v-' + morgen + '"]'); await p.waitForSelector('[data-k="plan-offen-dateien"] a');
    const nrSb1 = await p.evaluate((k) => window.__kt.S.tag.offen.nr, morgen);
    ok(nrSb1 >= 1 && /Vorlesung \d+/.test(await p.textContent('[data-k="plan-offen"]')) && await p.locator('[data-k="plan-offen-dateien"] a').count() === 1 && (/Testthema/.test(await p.textContent('[data-k="plan-offen-dateien"]')) && anfragen.some((a) => a.was === 'suche' && a.q === String(nrSb1).padStart(2, '0') + '. Vorlesung')
        || /drive\.google\.com\/file\/d\//.test(await p.getAttribute('[data-k="plan-offen-dateien"] a', 'href')) && await p.evaluate(() => !window.__kt.S.tag.offen.laedt)) /* ab 5.69: Folien aus der App sofort */ && /1YYoIkxgnJuKMVzBI5mytMH1g5Mud2VXy/.test(await p.getAttribute('[data-k="plan-offen-ordner"]', 'href')), 'Stundenplan: Vorlesung antippen zeigt ihre Folien aus Drive (nur das richtige Fach) und den Ordner');
    await p.click('[data-k="plan-offen-zu"]'); ok(await p.locator('[data-k="plan-offen"]').count() === 0, 'Folien-Feld schließt');
    // ab 6.24: nie ältere Vorlesungen als „aktuell“ zeigen (Fabian, 17.12.): Vorlesungen suchen nur die eigene Nummer, Übungen zusätzlich das letzte Blatt
    ok(await p.evaluate(() => (({ planNummern: f }) => JSON.stringify(f(false, 10)) === '[10]' && JSON.stringify(f(true, 7)) === '[7,6]' && JSON.stringify(f(true, 1)) === '[1]')(window.__kt)), 'Stundenplan: Vorlesung 10 sucht nur Folien 10, keine älteren (6.24)');
    // ab 6.30: ein gemerktes leeres Ergebnis wird nicht gezeigt, ein gemerktes mit Treffern schon
    ok(await p.evaluate(() => { localStorage.setItem('kt-plansuche', JSON.stringify({ '98. Vorlesung': { t: Date.now(), l: [] }, '97. Vorlesung': { t: Date.now(), l: [{ name: 'x' }] } })); const r = window.__kt.planSucheRoh('98. Vorlesung'), r2 = window.__kt.planSucheRoh('97. Vorlesung'); r.frisch.catch(() => {}); r2.frisch.catch(() => {}); return r.gemerkt === null && Array.isArray(r2.gemerkt); }), 'Stundenplan: leeres Suchergebnis wird nicht gemerkt gezeigt (6.30)');
    await p.click('[data-k="plan-raster-g1-ue-' + morgen + '"]').catch(() => {}); await p.waitForTimeout(300);
    if (await p.locator('[data-k="plan-offen-dateien"]').count()) ok(/01\. Übung – Aufgabenblatt[\s\S]*01\. Übung – Lösungsskizze/.test(await p.textContent('[data-k="plan-offen-dateien"]')) && !/Fremd/.test(await p.textContent('[data-k="plan-offen-dateien"]')) && anfragen.some((a) => a.was === 'suche' && a.q === '01. Übung'), 'Mathe-Übung antippen zeigt die Blätter ihrer Nummer aus dem Übungsordner');
    else ok(false, 'Mathe-Übung antippen zeigt die Übungsblätter');
    // ab 5.69: zweites Öffnen zeigt das gemerkte Ergebnis sofort, ohne auf Drive zu warten
    await p.evaluate(() => { window.__kt.S.tag.offen = null; window.__kt.render(); });
    await p.click('[data-k="plan-raster-g1-ue-' + morgen + '"]').catch(() => {});
    ok(await p.evaluate(() => { const o = window.__kt.S.tag.offen; return !!o && !o.laedt && o.treffer.length > 0; }) && !!(await p.locator('[data-k="plan-offen-dateien"] a').count()), 'Stundenplan: zweites Öffnen sofort aus dem Browser (5.69)');
    await p.evaluate(() => { window.__kt.S.tag.offen = null; window.__kt.render(); });
    // Abgaben
    ok(await p.evaluate(() => !!(document.querySelector('[data-k="tag-abgaben"]').compareDocumentPosition(document.querySelector('[data-k="tag-stundenplan"]')) & 4)), 'Abgaben stehen in Mein Tag ganz oben');
    ok(await p.locator('[data-k="tag-abgaben"] > div > .abgabe').count() === 3 && /Erledigt \(2\)/.test(await p.textContent('[data-k="abg-erledigt"]')), 'Abgaben: 3 offen, 2 erledigt eingeklappt');
    ok(/ueber/.test(await p.getAttribute('[data-k="abg-f-fd1-a3"]', 'class')) && /seit gestern überfällig/.test(await p.textContent('[data-k="abg-f-fd1-a3"]')), 'Abgaben: überfällig markiert');
    ok(/in 2 Tagen · abgeben ab Morgen/.test(await p.textContent('[data-k="abg-m101"]')) && /23:59 Uhr/.test(await p.textContent('[data-k="abg-m101"]')), 'Abgaben: Fälligkeit mit Uhrzeit und Freischaltung');
    await p.click('[data-k="abg-m101-mehr"]'); ok(await p.locator('[data-k="abg-m101-m-url"]').count() === 1 && await p.locator('[data-k="abg-m101-weg"]').count() === 0, 'Abgaben: Menü mit „In Moodle öffnen“, Moodle-Aufgaben nicht löschbar'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.menue-grund'));
    ok(await p.isDisabled('[data-k="abg-m102-haken"]'), 'Abgaben: in Moodle Abgegebenes lässt sich nicht abwählen');
    await p.click('[data-k="abg-m101"] label'); await p.waitForFunction(() => /erledigt/.test(document.querySelector('[data-k="abg-m101"]').className) && !document.querySelector('[data-k="abg-m101-haken"]').disabled);
    const hak = anfragen.find((a) => a.was === 'abhaken');
    ok(hak && hak.id === 'm101' && hak.erledigt === true && /Erledigt \(3\)/.test(await p.textContent('[data-k="abg-erledigt"]')) && await p.locator('[data-k="tag-abgaben"] > div > .abgabe').count() === 2, 'Abhaken: Antippen hakt ab, die Abgabe wandert zu „Erledigt“');
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="abg-neu"]'); await p.fill('[data-k="abg-was"]', ' Übungsblatt 5 ');
    await p.click('[data-k="abg-eintragen"]'); await p.waitForSelector('[data-k="abg-e9"]');
    const fr = anfragen.find((a) => a.was === 'frist');
    ok(fr && fr.fach === 'G1 Arithmetik' && /^\d{4}-\d\d-\d\d$/.test(fr.datum) && /Eingetragen/.test(await p.textContent('[data-k="abg-meldung"]')) && /Arithmetik/.test(await p.textContent('[data-k="abg-e9"]')), 'Eigene Frist eintragen');
    await p.click('[data-k="abg-erledigt"]'); await p.click('[data-k="abg-e0-mehr"]'); await p.click('[data-k="abg-e0-weg"]'); await p.waitForFunction(() => !document.querySelector('[data-k="abg-e0"]'));
    ok(anfragen.some((a) => a.was === 'frist-weg' && a.id === 'e0') && await p.locator('[data-k="abg-m102-weg"]').count() === 0, 'Erledigte eigene Frist lässt sich aus der Liste nehmen, Moodle-Aufgaben nicht');
    ok(anfragen.every((a) => a.token === 'test-ausweis'), 'Jede Anfrage trägt den Ausweis');
    // Stundenplan bearbeiten (ab 5.40)
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="plan-bearbeiten"]'); await p.fill('[data-k="plan-ort-0"]', 'SKW, Raum SKW B');
    await p.click('[data-k="plan-neu"]'); await p.fill('[data-k="plan-kurz-3"]', ' Lerngruppe '); await p.selectOption('[data-k="plan-tag-3"]', '3');
    await p.fill('[data-k="plan-von-3"]', '16:00'); await p.fill('[data-k="plan-bis-3"]', '17:30');
    await p.click('[data-k="plan-speichern"]'); await p.waitForSelector('[data-k="plan-meldung"]');
    const sp = anfragen.find((a) => a.was === 'stundenplan');
    ok(sp && sp.eintraege.length === 4 && sp.eintraege[0].ort === 'SKW, Raum SKW B' && sp.eintraege[3].kurz.trim() === 'Lerngruppe' && sp.eintraege[3].tag === 3 && sp.eintraege[3].von === '16:00'
      && sp.eintraege[3].termine.length >= 1 && sp.eintraege[3].termine.every((k) => new Date(k + 'T12:00:00').getDay() === 3) && /gespeichert/.test(await p.textContent('[data-k="plan-meldung"]')) && await p.locator('[data-k="plan-editor"]').count() === 0, 'Stundenplan: ändern, Veranstaltung hinzufügen, speichern');
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="plan-bearbeiten"]'); await p.fill('[data-k="plan-bis-0"]', '09:00'); await p.click('[data-k="plan-speichern"]');
    ok(/Beginn vor Ende/.test(await p.textContent('[data-k="plan-meldung"]')) && anfragen.filter((a) => a.was === 'stundenplan').length === 1, 'Stundenplan: Ende vor Beginn wird nicht gespeichert');
    await p.click('[data-k="plan-abbrechen"]');
    ok(await p.locator('[data-k="plan-editor"]').count() === 0 && /SKW B/.test(await p.textContent('[data-k="tag-stundenplan"]')), 'Stundenplan: Abbrechen verwirft, Gespeichertes bleibt');
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="tag-suche-auf"]'); await p.fill('[data-k="tag-q"]', 'Sitzung'); await p.click('[data-k="tag-suchen"]'); await p.waitForSelector('[data-k="tag-suche"] a');
    ok(/Folien zur Sitzung 05/.test(await p.textContent('[data-k="tag-suche"]')), 'Suche in Drive zeigt Treffer mit Pfad');
    await p.click('[data-k="blatt-zu"]'); await p.waitForSelector('.unten', { state: 'detached' });
    await p.evaluate(() => { window.__kt_ausweis = 'falsch'; });
    await p.click('[data-k="abg-e1-haken"]'); await p.waitForSelector('[data-k="abg-meldung"].fehler');
    ok(!(await p.isChecked('[data-k="abg-e1-haken"]')) && /eigenes Konto/.test(await p.textContent('[data-k="abg-meldung"]')), 'Abhaken abgewiesen: Haken geht zurück, mit Hinweis');
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="tag-neu"]'); await p.waitForSelector('[data-k="tag-fehler"]');
    ok(/eigenes Konto/.test(await p.textContent('[data-k="tag-fehler"]')) && await p.locator('[data-k="tag-stundenplan"] .tag-zeile').count() >= 2, 'Abgewiesen: Hinweis, letzter Stand bleibt sichtbar');
    // Moodle nicht verbunden (ab 5.40): eigene Moodle-Fristen ohne Stand gelten als unklar, nicht als überfällig
    await p.evaluate(() => { const S = window.__kt.S; S.tag.daten = { ...S.tag.daten, abgaben: { hinweis: 'Moodle: Zugang abgelaufen, bitte Moodle neu verbinden', liste: [{ id: 'f-sb2-a3', titel: 'Aufgabe 3', fach: 'BW-A Sb2', faellig: new Date(Date.now() - 864e5).toISOString().slice(0, 10), eigen: true, erledigt: false, unsicher: true }] } }; window.__kt.geh('tag'); });
    ok(/Stand unklar/.test(await p.textContent('[data-k="abg-f-sb2-a3"]')) && !/ueber/.test(await p.getAttribute('[data-k="abg-f-sb2-a3"]', 'class')) && /abgelaufen/.test(await p.textContent('[data-k="moodle-hinweis"]')), 'Ohne Moodle: „Stand unklar“ statt überfällig');
    // Fristen von Folien (ab 5.51): künftige Fristen aus index.json einmal eintragen, mit Vorlesung und Folie; nichts doppelt
    await p.evaluate(([d4, d10, d0]) => { window.__kt_ausweis = 'test-ausweis'; window.__kt.S.index.fristen = [
      { id: 'fd1-v7-a', fach: 'FD1 Literaturdidaktik', vl: 7, folie: '13', was: 'Abgabeaufgaben: Lernziel hochladen', datum: d4, uhrzeit: '12:00' },
      { id: 'fd1-v5-s', fach: 'FD1 Literaturdidaktik', vl: 5, folie: '20', was: 'Selbsteinschätzungsbogen 2 hochladen', datum: d0 },
      { id: 'sb1-v1-b', fach: 'BW-A Sb1', vl: 1, folie: '29', was: 'Aufgabe 3', datum: d10 },
      { id: 'g1-v1-c', fach: 'G1 Arithmetik', vl: 1, folie: '5', was: 'Altes Blatt', datum: '2020-01-02' }]; }, [key(tag(4, 12, 0)), key(tag(10, 12, 0)), key(tag(0, 12, 0))]);
    const fertig = () => p.waitForFunction(() => !window.__kt.S.tag.laedt && !window.__kt.S.tag.folienLaeuft);
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="tag-neu"]'); await fertig();
    const folienFr = () => anfragen.filter((a) => a.was === 'frist' && /Vorlesung/.test(a.titel)), ti = folienFr().map((a) => a.titel);
    ok(folienFr().length === 2 && ti.includes('Folie 13 (Vorlesung 7), bis 12 Uhr: Abgabeaufgaben: Lernziel hochladen') && ti.includes('Selbsteinschätzungsbogen 2 hochladen (Vorlesung 5, Folie 20)')
      && folienFr().every((a) => a.fach === 'FD1 Literaturdidaktik') && folienFr()[0].datum === key(tag(4, 12, 0))
      && /Von den Folien eingetragen/.test(await p.textContent('[data-k="abg-meldung"]')) && /Vorlesung 5, Folie 20/.test(await p.textContent('[data-k="tag-abgaben"]')),
      'Folien-Frist: einmal eingetragen, mit Vorlesung und Folie (vorn, wo sonst eine falsche Nummer entstünde); andere Nummer am Nachbartag zählt nicht als doppelt (' + ti.join(' | ') + ')');
    ok(!anfragen.some((a) => a.was === 'frist' && /Aufgabe 3|Altes Blatt/.test(a.titel)), 'Folien-Frist: gleiche Nummer im Fach (auch an anderem Tag) und Vergangenes nicht');
    await p.click('[data-k="tag-mehr"]'); await p.click('[data-k="tag-neu"]'); await fertig();
    ok(folienFr().length === 2, 'Folien-Frist: beim nächsten Laden nicht noch einmal');
    // Klausuren (ab 5.51): zwei Wochen vorher in Mein Tag ganz oben und auf der Startkarte, spätere und Fächer ohne Klausur nicht
    await p.evaluate(([d9, d20, d3]) => { const S = window.__kt.S; S.index.pruefungen = S.index.pruefungen.map((x) => ({ ...x, datum: x.ohneKlausur ? d3 : x.id === 'fd1' ? d9 : d20 })); window.__kt.geh('tag'); },
      [key(tag(9, 12, 0)), key(tag(20, 12, 0)), key(tag(3, 12, 0))]);
    await p.waitForSelector('[data-k="tag-klausuren"]');
    ok(await p.locator('[data-k="tag-klausuren"] .abgabe').count() === 1 && /Literaturdidaktik/.test(await p.textContent('[data-k="klausur-fd1"]')) && /in 9 Tagen/.test(await p.textContent('[data-k="klausur-fd1"]'))
      && await p.evaluate(() => !!(document.querySelector('[data-k="tag-klausuren"]').compareDocumentPosition(document.querySelector('[data-k="tag-abgaben"]')) & 4)),
      'Klausur zwei Wochen vorher in Mein Tag, ganz oben; spätere und Fächer ohne Klausur nicht');
    await p.evaluate(() => window.__kt.geh('tag')); await p.click('[data-k="klausur-fd1-lernen"]');
    ok(await p.evaluate(() => localStorage.getItem('kt-pid')) === '"fd1"' && await p.locator('[data-k="tag-klausuren"]').count() === 0, '„Lernen“ öffnet die Prüfung');
    ok(!seitenfehler.length, 'Keine Fehler auf der Seite (' + seitenfehler.join(' | ') + ')');
    await ctx.close();
  }
  // 2) Ohne Netz (bis 7.51 lud „Mein Tag“ dann in Dauerschleife neu) und lange Meldungen am schmalen Handy
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 740 } }), p = await ctx.newPage(); let n = 0;
    await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_ausweis = 'test-ausweis'; });
    await ctx.route(BRUECKE, (route) => { n++; route.abort(); });
    await p.goto(SEITE); await p.waitForSelector('[data-k="weiter"]');
    await p.evaluate(() => { const S = window.__kt.S; S.cloud = { apiKey: 'x', projectId: 'prufungstrainer', appId: 'x' }; S.uid = 'u-fabian'; S.ki.status = { erlaubt: true, stufe: 'voll', modi: [], modelle: [] }; window.__kt.geh('tag'); });
    await p.waitForSelector('[data-k="tag-fehler"]'); await p.waitForTimeout(1500);
    ok(n === 1, 'Ohne Netz: ein Versuch statt Dauerschleife (' + n + ' Anfragen)');
    await p.evaluate(() => { window.__kt.S.tag.abMeldung = { fehler: false, text: 'x'.repeat(200) }; window.__kt.S.tag.daten = { abgaben: { liste: [] } }; window.__kt.render(); });
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 360, 'Lange Meldung ohne Leerzeichen verbreitert die Seite nicht');
    await ctx.close();
  }
  // 3) Layout
  const BREITEN = [['360', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }], ['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['1280', { viewport: { width: 1280, height: 900 } }]];
  for (const [name, opts] of BREITEN) for (const thema of ['light', 'dark']) {
    const ctx = await b.newContext({ ...opts, colorScheme: thema }), p = await ctx.newPage();
    await ctx.addInitScript(() => { window.__kt_test = true; window.__kt_ausweis = 'test-ausweis'; });
    await ctx.route(BRUECKE, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATEN) }));
    await p.goto(SEITE); await p.waitForSelector('[data-k="weiter"]'); await einbauen(p);
    for (const ansicht of ['start', 'tag', 'tag-bearbeiten']) {
      const r = await p.evaluate(([ansicht, daten, bald]) => {
        const S = window.__kt.S; S.index.pruefungen = S.index.pruefungen.map((x) => (x.id === 'fd1' ? { ...x, datum: bald } : x)); S.cloud = { apiKey: 'x', projectId: 'prufungstrainer', appId: 'x' }; S.uid = 'u-fabian'; S.ki.status = { erlaubt: true, stufe: 'voll', modi: [], modelle: [] };
        S.tag.daten = { ...daten, stand: new Date().toISOString() }; S.tag.treffer = [{ name: 'Sehr_langer_Dateiname_ohne_Leerzeichen_Vorlesung_Stellenwertsysteme_WiSe2627.pdf', pfad: 'Studium › G1 Arithmetik › Vorlesungen', url: 'https://drive.google.com/x' }];
        S.tag.erledigtAuf = true; S.tag.fristAuf = true; S.tag.wocheAuf = true; S.tag.abMeldung = { fehler: false, text: 'Eingetragen: „Feedbackaufgabe 5“, fällig Montag, 23.11.' };
        S.tag.planEdit = ansicht === 'tag-bearbeiten' ? JSON.parse(JSON.stringify(daten.stundenplan.eintraege)) : null;
        window.__kt.geh(ansicht === 'start' ? 'start' : 'tag');
        return { funde: window.__ueberlauf(), quer: document.documentElement.scrollWidth - innerWidth };
      }, [ansicht, DATEN, key(tag(5, 12, 0))]);
      ok(!r.funde.length && r.quer <= 0, 'Layout ' + ansicht + ' ' + name + ' ' + thema + (r.funde.length ? ': ' + r.funde.slice(0, 3).join(' | ') : '') + (r.quer > 0 ? ' Querscrollen ' + r.quer : ''));
      if (OUT) await p.screenshot({ path: OUT + '/tag-' + ansicht + '-' + name + '-' + thema + '.png', fullPage: true });
    }
    await ctx.close();
  }
  await b.close();
  console.log(fehler ? `Mein Tag: ${fehler} Prüfungen fehlgeschlagen.` : 'Mein Tag: alle Prüfungen bestanden.');
  process.exit(fehler ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e.message.split('\n')[0]); process.exit(2); });
