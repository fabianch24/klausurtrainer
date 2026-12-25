// Klausurplan, Baustellen, Stoffsuche und Lernkalender (ab 5.74).
// Aufruf: node tests/plan_test.js (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { ueberlauf } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
const k = (x) => `[data-k="${x}"]`;
const layout = async (p, was) => { const r = (await p.evaluate(ueberlauf, '#app')).filter((x) => !/himmel/.test(x)); ok(!r.length, was + ' ohne Überlauf' + (r.length ? ': ' + r.slice(0, 3).join(' | ') : '')); };
(async () => {
  const b = await chromium.launch();
  for (const [breite, schema] of [[360, 'light'], [390, 'dark'], [1280, 'light'], [1280, 'dark']]) {
    const w = breite + ' px ' + (schema === 'dark' ? 'dunkel' : 'hell');
    const ctx = await b.newContext({ viewport: { width: breite, height: 860 }, deviceScaleFactor: 1, colorScheme: schema });
    await ctx.addInitScript(() => { window.__kt_test = true; });
    const p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(URL); await p.waitForSelector(k('weiter'));
    // Stand vorbereiten: 4 Lektionen geschafft (2 davon heute), 5 Aufgaben zuletzt falsch, XP an vielen Tagen
    const pid = await p.evaluate(() => {
      const S = window.__kt.S, pr = S.index.pruefungen.find((x) => !x.ohneKlausur && x.module.length === 1), es = S.einheiten[pr.module[0]];
      const jetzt = Date.now(), lekt = es.flatMap((E) => E.lektionen.map((l) => E.mid + '|' + E.nr + '|' + l.lid));
      lekt.slice(0, 4).forEach((key, i) => { S.prog.lekt[key] = { t: jetzt - (i < 2 ? 0 : 3 * 86400000), p: 80 }; });
      es.flatMap((E) => E.fragen).slice(0, 5).forEach((id) => { S.prog.fragen[id] = { n: 1, r: 0, l: 0, s: 0, t: jetzt }; });
      for (let i = 0; i < 120; i += (i % 3) + 1) { const d = new Date(jetzt - i * 86400000), key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); S.profil.tage[key] = { test: { x: (i * 17) % 90 + 5 } }; }
      return pr.id;
    });
    await p.evaluate((pid) => window.__kt.geh('pruefung', { pid, reiter: 'plan' }), pid);
    await p.waitForSelector(k('plan'));
    const plan = await p.textContent(k('plan'));
    ok(/Klausurreife/.test(plan) && /\d+%/.test(plan) && /Heute 2 von \d+/.test(plan), w + ': Klausurplan zeigt Reife und „Heute 2 von …“ (' + plan.slice(0, 120) + ')');
    ok(!!(await p.$(k('plan-los'))), w + ': Knopf „Pensum starten“');
    // 5.88: Puffer einstellbar, Pensum pro Tag steigt mit größerem Puffer (oder bleibt gleich)
    ok(await p.getAttribute(k('puffer-4'), 'aria-pressed') === 'true', w + ': Standard „4 Tage vorher“ gewählt');
    await p.click(k('puffer-7')); await p.waitForSelector(k('puffer-7') + '[aria-pressed="true"]');
    ok(/7 Tage vorher durch/.test(await p.textContent(k('plan'))), w + ': nach Wahl „7 Tage vorher“ rechnet der Plan mit 7 Tagen');
    await p.click(k('puffer-4')); await p.waitForSelector(k('puffer-4') + '[aria-pressed="true"]');
    // 5.92: Lernplan als Kalenderdatei
    const ics = await p.evaluate((pid) => window.__ktPlanIcs(window.__kt.S.index.pruefungen.find((x) => x.id === pid)), pid);
    const zeilen = ics.split('\r\n'), datum = await p.evaluate((pid) => window.__kt.S.index.pruefungen.find((x) => x.id === pid).datum.replace(/-/g, ''), pid);
    ok(/^BEGIN:VCALENDAR/.test(ics) && (ics.match(/BEGIN:VEVENT/g) || []).length === 3 && ics.includes('DTSTART;VALUE=DATE:' + datum) && /RRULE:FREQ=DAILY;COUNT=\d+/.test(ics) && /RRULE:FREQ=DAILY;COUNT=4\r\n/.test(ics),
      w + ': Kalenderdatei mit Klausur, täglicher Lernzeit und 4 Endspurt-Tagen');
    ok(zeilen.every((z) => new TextEncoder().encode(z).length <= 75), w + ': Kalenderzeilen höchstens 75 Byte (gefaltet)');
    ok(!!(await p.$(k('plan-kalender'))), w + ': Knopf „In den Kalender“');
    ok(!!(await p.$(k('baustellen'))) && /Fehlerheft · 5/.test(await p.textContent(k('baustellen'))), w + ': Baustellen mit 5 Aufgaben');
    await layout(p, w + ': Prüfungsseite mit Plan und Baustellen');
    await p.click(k('baustellen-los')); await p.waitForSelector('.spiel.lektion');
    const L = await p.evaluate(() => ({ n: window.__kt.S.lektion.queue.length, titel: window.__kt.S.lektion.titel }));
    ok(L.n === 5 && L.titel === 'Baustellen', w + ': „Baustellen üben“ startet genau diese Aufgaben (' + JSON.stringify(L) + ')');
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.render(); });
    // Fehlerheft
    await p.click(k('fehlerheft')); await p.waitForSelector('.fh-eintrag');
    const fh = await p.evaluate(() => ({ n: document.querySelectorAll('.fh-eintrag').length, loes: document.querySelectorAll('.fh-loesung').length }));
    ok(fh.n === 5 && fh.loes === 5, w + ': Fehlerheft zeigt die 5 Stellen mit Lösung (' + JSON.stringify(fh) + ')');
    await layout(p, w + ': Fehlerheft');
    // 5.93: Fehlerheft anhören
    const fht = await p.evaluate((pid) => window.__ktFhText(pid), pid);
    ok((fht.match(/Frage: /g) || []).length === 5 && (fht.match(/ … Antwort: /g) || []).length === 5, w + ': Sprechtext des Fehlerhefts mit 5 Fragen und Antworten');
    ok(!!(await p.$(k('fehlerheft-vorlesen'))) || !(await p.evaluate(() => 'speechSynthesis' in window)), w + ': Knopf „Anhören“ im Fehlerheft');
    // 5.91: Eselsbrücke nur mit KI
    ok(!(await p.$('.fh-esel')), w + ': ohne KI keine Eselsbrücke');
    await p.evaluate(() => { const S = window.__kt.S; window.__kiAlt = [S.cloud, S.ki.status, S.uid]; S.cloud = S.cloud || {}; S.ki.status = { erlaubt: true, uid: 'esel' }; S.uid = 'esel'; window.__kt.render(); });
    ok(await p.evaluate(() => document.querySelectorAll('.fh-esel').length) === 5, w + ': mit KI an jeder Stelle „Eselsbrücke“');
    await layout(p, w + ': Fehlerheft mit Eselsbrücken');
    await p.evaluate(() => { const S = window.__kt.S; [S.cloud, S.ki.status, S.uid] = window.__kiAlt; window.__kt.render(); });
    await p.click(k('fehlerheft-ueben')); await p.waitForSelector('.spiel.lektion');
    ok(await p.evaluate(() => window.__kt.S.lektion.queue.length === 5), w + ': „Jetzt üben“ aus dem Fehlerheft');
    await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.render(); });
    // Endspurt: 2 Tage vor der Klausur
    await p.evaluate((pid) => { const pr = window.__kt.S.index.pruefungen.find((x) => x.id === pid); window.__zeit = new Date(pr.datum + 'T09:00:00').getTime() - 2 * 86400000 - Date.now(); window.__kt.geh('pruefung', { pid, reiter: 'plan' }); }, pid);
    await p.waitForSelector(k('plan'));
    ok(/Endspurt/.test(await p.textContent(k('plan'))) && !!(await p.$(k('plan-test'))), w + ': zwei Tage vorher heißt es „Endspurt“ mit Test-Knopf');
    await p.click(k('plan-kurz')); await p.waitForSelector(k('lz-kurz-info'));
    ok(await p.getAttribute(k('lz-art-kurz'), 'aria-pressed') === 'true', w + ': im Endspurt führt „Stoff durchgehen“ in den Schnelldurchgang');
    await p.evaluate(() => { window.__zeit = 0; });
    // ab 7.45: „Wiederholen“ nennt nur die heutige Portion; ist sie geschafft, steht die Lektion vorn
    await p.evaluate(() => window.__kt.geh('start')); await p.waitForSelector(k('heute'));
    const marke = () => p.evaluate(() => { const e = document.querySelector('[data-k="wdh-start"] .marker'); return e ? Number(e.textContent) : 0; });
    ok((await marke()) <= 20, w + ': „Wiederholen“ zeigt höchstens die heutige Portion');
    const vorher = await p.evaluate(() => {
      const S = window.__kt.S, alt = JSON.stringify(S.prog.fragen), pid = document.querySelector('[data-k="heute"] [aria-pressed="true"]').dataset.k.slice(6);
      const pr = S.index.pruefungen.find((x) => x.id === pid), ids = pr.module.flatMap((m) => S.einheiten[m].flatMap((E) => E.fragen)).slice(0, 40);
      ids.forEach((id) => { S.prog.fragen[id] = { n: 1, r: 1, l: 1, s: 1, w: 1, t: Date.now() }; });
      const x = S.prog.fragen[ids[0]]; x.t = Date.now() - 9 * 86400000; delete x.w; // eines bleibt fällig
      localStorage.setItem('kt-held', JSON.stringify({ tag: new Date().toLocaleDateString('sv'), pid, frei: true })); window.__kt.render();
      return alt;
    });
    const knopfReihe = await p.evaluate(() => [...document.querySelectorAll('[data-k="weiter"], [data-k="wdh-start"]')].map((e) => e.dataset.k));
    ok(knopfReihe.join() === 'weiter,wdh-start' && (await marke()) === 0, w + ': Portion geschafft → Lektion zuerst, Wiederholen ohne Zahl (' + knopfReihe + ')');
    await p.evaluate((alt) => { window.__kt.S.prog.fragen = JSON.parse(alt); localStorage.removeItem('kt-held'); window.__kt.render(); }, vorher);
    // Heute dran: ab 7.16 gesammelt in der oberen Karte der Startseite (vorher eine Zeile je Fach)
    await p.evaluate(() => window.__kt.geh('start')); await p.waitForSelector(k('heute'));
    const hd = await p.evaluate(() => [...document.querySelectorAll('[data-k^="heute-"]')].map((e) => e.textContent));
    ok(hd.length >= 2 && hd.every((t) => /geschafft|\d+ von \d+ Lektion|wiederholt|Probeklausur/.test(t)), w + ': obere Karte zeigt, was heute in jedem Fach dran ist (' + JSON.stringify(hd) + ')');
    // Ist das Pensum des gezeigten Fachs geschafft, rückt die Karte von selbst zum nächsten offenen Fach
    const lauf = await p.evaluate(() => {
      const S = window.__kt.S, ids = [...document.querySelectorAll('[data-k^="heute-"]')].map((e) => e.dataset.k.slice(6));
      const erst = document.querySelector('.held h2').textContent, pid = ids.find((i) => S.index.pruefungen.find((x) => x.id === i).kurz === erst);
      const pr = S.index.pruefungen.find((x) => x.id === pid), jetzt = Date.now(), alt = JSON.stringify(S.prog);
      for (const mid of pr.module) for (const E of S.einheiten[mid]) for (const l of E.lektionen) S.prog.lekt[mid + '|' + E.nr + '|' + l.lid] = { t: jetzt, p: 100 };
      for (const id in S.prog.fragen) S.prog.fragen[id] = { n: 1, r: 1, l: 1, s: 1, t: jetzt };
      window.__kt.render();
      const r = { erst, dann: document.querySelector('.held h2').textContent, zeile: document.querySelector('[data-k="heute-' + pid + '"]').textContent };
      return { ...r, pid, alt };
    });
    ok(lauf.erst !== lauf.dann && /geschafft/.test(lauf.zeile), w + ': nach dem Pensum kommt das nächste Fach (' + lauf.erst + ' → ' + lauf.dann + ')');
    await p.click(k('heute-' + lauf.pid));
    ok(await p.textContent('.held h2') === lauf.erst, w + ': ein fertiges Fach lässt sich antippen und bleibt stehen');
    await p.evaluate((alt) => { window.__kt.S.prog = JSON.parse(alt); localStorage.removeItem('kt-held'); window.__kt.render(); }, lauf.alt);
    await layout(p, w + ': Fächer');
    // 7.25: Wiederholungen als Tagesportion, offene Lektionen auch im Endspurt
    const t = await p.evaluate((pid) => {
      const S = window.__kt.S, pr = S.index.pruefungen.find((x) => x.id === pid), alt = JSON.stringify(S.prog), jetzt = Date.now();
      const ids = pr.module.flatMap((m) => S.einheiten[m]).flatMap((E) => [...E.fragen, ...E.aussagen]);
      for (const id of ids) S.prog.fragen[id] = { n: 1, r: 1, l: 1, s: 1, t: jetzt - 3 * 86400000 };
      window.__kt.render();
      const zeile = () => document.querySelector('[data-k="heute-' + pid + '"]').textContent, vor = zeile();
      for (const id of ids.slice(0, 200)) S.prog.fragen[id] = { n: 2, r: 2, l: 1, s: 2, t: jetzt, w: 1 };
      window.__kt.render(); const nach = zeile();
      S.prog = JSON.parse(alt); window.__zeit = Date.parse(pr.datum + 'T10:00:00') - 2 * 86400000 - jetzt; window.__kt.render();
      const end = zeile(); window.__zeit = 0; S.prog = JSON.parse(alt); window.__kt.render();
      return { vor, nach, end };
    }, lauf.pid);
    ok(/0 von \d+ wiederholt/.test(t.vor) && +t.vor.match(/0 von (\d+) wiederholt/)[1] < 100, w + ': nur eine Portion Wiederholungen für heute (' + t.vor + ')');
    ok(!/wiederholt/.test(t.nach), w + ': Portion geschafft, keine Wiederholungen mehr offen (' + t.nach + ')');
    // 7.30: lange Stände dürfen den Fachnamen nicht zusammenquetschen (stand Buchstabe für Buchstabe untereinander)
    const eng = await p.evaluate((pid) => {
      const S = window.__kt.S, alt = JSON.stringify(S.prog);
      for (const E of window.__kt.pruefung(pid).module.flatMap((m) => S.einheiten[m])) for (const id of E.fragen) S.prog.fragen[id] = { n: 1, r: 1, l: 1, s: 1, t: Date.now() - 3 * 86400000 };
      window.__kt.render();
      const namen = [...document.querySelectorAll('.heute-fach')].map((e) => Math.round(e.getBoundingClientRect().height));
      S.prog = JSON.parse(alt); window.__kt.render(); return namen;
    }, lauf.pid);
    ok(eng.length >= 2 && eng.every((x) => x < 30), w + ': Fachnamen unter „Heute“ stehen in einer Zeile (' + eng + ')');
    ok(/\d+ von \d+ Lektion/.test(t.end), w + ': im Endspurt bleiben offene Lektionen im Tagesplan (' + t.end + ')');
    // 7.53: nach langer Pause sagt die App, dass es knapp wird, und stellt neue Lektionen nach vorn
    ok(!(await p.$(k('knapp'))), w + ': im Dezember kein „Es wird knapp“');
    await p.evaluate(() => { window.__zeit = Date.parse('2027-02-01T10:00:00') - Date.now(); window.__kt.geh('start'); window.__kt.render(); });
    ok(/Es wird knapp.*Stunden/.test(await p.textContent(k('knapp'))), w + ': Einstieg erst im Februar → „Es wird knapp“');
    const reihe = await p.evaluate(() => [...document.querySelectorAll('[data-k="weiter"], [data-k="wdh-start"]')].map((e) => e.dataset.k));
    ok(reihe[0] === 'weiter', w + ': wird es knapp, steht die neue Lektion vorn (' + reihe + ')');
    await layout(p, w + ': Start mit „Es wird knapp“');
    if (process.env.KT_BILD) await p.screenshot({ path: process.env.KT_BILD + '/knapp-' + breite + schema + '.png', fullPage: true });
    await p.evaluate(() => { window.__zeit = 0; window.__kt.render(); });
    // Lernkalender
    await p.evaluate(() => window.__kt.geh('erfolge')); await p.click(k('statistik')); await p.waitForSelector(k('lernkalender'));
    const lk = await p.evaluate(() => ({ felder: document.querySelectorAll('.lk-gitter .lk-tag').length, voll: document.querySelectorAll('.lk-gitter .lk-tag.s1, .lk-gitter .lk-tag.s2, .lk-gitter .lk-tag.s3, .lk-gitter .lk-tag.s4').length, heute: document.querySelectorAll('.lk-gitter .lk-tag.heute').length }));
    ok(lk.felder === 182 && lk.voll > 30 && lk.heute === 1, w + ': Lernkalender mit 26 Wochen, gefüllten Tagen und heute markiert (' + JSON.stringify(lk) + ')');
    await layout(p, w + ': Statistik mit Lernkalender');
    // Stoffsuche
    await p.evaluate(() => window.__kt.geh('start')); await p.waitForSelector(k('suche'));
    await p.click(k('suche')); await p.waitForSelector(k('such-feld'));
    await layout(p, w + ': Suche leer mit Vorschlägen');
    await p.fill(k('such-feld'), 'leseflüssigkeit');
    await p.waitForSelector(k('such-liste'));
    const s1 = await p.evaluate(() => ({ n: document.querySelectorAll('.such-treffer').length, mark: document.querySelectorAll('.such-treffer mark').length, fokus: document.activeElement && document.activeElement.dataset.k }));
    ok(s1.n > 0 && s1.mark > 0, w + ': Suche findet „Leseflüssigkeit“ und markiert den Begriff (' + JSON.stringify(s1) + ')');
    ok(s1.fokus === 'such-feld', w + ': Eingabefeld behält beim Tippen den Fokus');
    await p.fill(k('such-feld'), 'Leseflussigkeit'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelectorAll('.such-treffer').length) > 0, w + ': Suche ohne Umlaut findet dasselbe');
    await p.click(k('treffer-0')); await p.waitForSelector('.such-mehr');
    await layout(p, w + ': Suche mit aufgeklapptem Treffer');
    const kannUeben = !!(await p.$(k('treffer-ueben')));
    if (kannUeben) { await p.click(k('treffer-ueben')); await p.waitForSelector('.spiel.lektion'); ok(await p.evaluate(() => window.__kt.S.lektion.queue.length === 1), w + ': „Jetzt üben“ startet die gefundene Aufgabe'); await p.evaluate(() => { window.__kt.S.lektion = null; window.__kt.render(); }); }
    else { await p.click(k('treffer-recap')); await p.waitForFunction(() => window.__kt.S.ansicht.name === 'recap'); ok(true, w + ': „Zum Überblick“ öffnet den Überblick'); }
    await p.evaluate(() => window.__kt.geh('suche'));
    await p.fill(k('such-feld'), 'xqzvj'); await p.waitForTimeout(400);
    ok(/Nichts gefunden/.test(await p.textContent('#app')), w + ': ohne Treffer ein Hinweis');
    // 5.97: Wissenslandkarte
    await p.evaluate((pid) => { const S = window.__kt.S, pr = S.index.pruefungen.find((x) => x.id === pid), es = S.einheiten[pr.module[0]];
      es[0].karten.slice(0, 8).forEach((id) => { S.prog.karten[id] = { s: 3, n: 3, f: 0, t: Date.now() }; }); es[1].karten.slice(0, 5).forEach((id) => { S.prog.karten[id] = { s: 3, n: 3, f: 0, t: Date.now() }; });
      window.__kt.geh('pruefung', { pid, reiter: 'plan' }); }, pid);
    await p.waitForSelector(k('wissen'));
    const wk = await p.evaluate(() => ({ n: document.querySelectorAll('.wk-saeule').length, voll: [...document.querySelectorAll('.wk-balken i')].filter((i) => parseInt(i.style.height) > 4).length, txt: document.querySelector('[data-k="wissen"]').textContent }));
    ok(wk.n >= 2 && wk.voll >= 2 && /Am wenigsten gelernt: Vorlesung/.test(wk.txt), w + ': Wissenslandkarte mit Säulen je Vorlesung (' + JSON.stringify({ n: wk.n, voll: wk.voll }) + ')');
    await layout(p, w + ': Prüfungsseite mit Wissenslandkarte');
    await p.click('.wk-saeule'); await p.waitForFunction(() => window.__kt.S.ansicht.name === 'vorlesung');
    ok(true, w + ': Säule öffnet die Vorlesung');
    // 6.00: Wiederholungs-Vorschau
    await p.evaluate((pid) => { const S = window.__kt.S, pr = S.index.pruefungen.find((x) => x.id === pid), ka = S.einheiten[pr.module[0]][2].karten;
      ka.slice(0, 3).forEach((id) => { S.prog.karten[id] = { s: 1, n: 3, f: 0, t: Date.now() }; }); ka.slice(3, 5).forEach((id) => { S.prog.karten[id] = { s: 2, n: 3, f: 0, t: Date.now() }; });
      window.__kt.geh('pruefung', { pid, reiter: 'plan' }); }, pid);
    await p.waitForSelector(k('vorschau'));
    const vs = await p.evaluate(() => [...document.querySelectorAll('.vs-zahl')].map((e) => Number(e.textContent || 0)));
    ok(vs.length === 7 && vs[1] >= 3 && vs[3] >= 2, w + ': Vorschau zeigt morgen 3 und in 3 Tagen 2 Wiederholungen (' + vs.join(',') + ')');
    await layout(p, w + ': Klausurplan mit Vorschau');
    // 6.05: Fällige anhören (vorspulen, bis die Karten fällig sind)
    await p.evaluate(() => { window.__zeit = 3 * 86400000; window.__kt.render(); });
    const ft = await p.evaluate((pid) => window.__ktFaelligText(pid), pid);
    ok((ft.match(/Frage: /g) || []).length >= 5, w + ': Sprechtext der fälligen Wiederholungen (' + (ft.match(/Frage: /g) || []).length + ' Fragen)');
    ok(!!(await p.$(k('plan-anhoeren'))) || !(await p.evaluate(() => 'speechSynthesis' in window)), w + ': Knopf „Anhören“ im Klausurplan');
    await layout(p, w + ': Klausurplan mit „Anhören“');
    // 6.10: Reife-Verlauf
    await p.evaluate((pid) => { const d = (n) => { const x = new Date(Date.now() - n * 86400000); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
      const v = JSON.parse(localStorage.getItem('kt-reife-verlauf') || '{}'); v[pid] = Object.assign({ [d(9)]: 0, [d(5)]: 0, [d(2)]: 0 }, v[pid] || {}); localStorage.setItem('kt-reife-verlauf', JSON.stringify(v)); window.__kt.render(); }, pid);
    await p.waitForSelector(k('reife-verlauf'));
    ok(/Klausurreife seit .*: \+\d+ Prozentpunkte/.test(await p.textContent(k('reife-verlauf'))) && !!(await p.$('.rv-linie')), w + ': Reife-Verlauf mit Zuwachs (' + await p.textContent(k('reife-verlauf')) + ')');
    await layout(p, w + ': Klausurplan mit Reife-Verlauf');
    await p.evaluate(() => { window.__zeit = 0; window.__kt.render(); });
    ok(!fehler.length, w + ': keine Fehler auf der Seite' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fehlerZahl ? fehlerZahl + ' Fehler' : 'Plan, Baustellen, Suche, Lernkalender: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
