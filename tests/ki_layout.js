// Layout-Prüfung des KI-Chats (Dauerregel): 360 px, 390 px, 1280 px, hell und dunkel.
// Zeigt den Chat mit nachgestelltem Zustand (leer, mit langen Antworten, Tabelle, Quellen, Prüferhinweis, Fehler, „läuft“, Infobox).
// Aufruf: bash tests/start.sh <tmp>, dann node tests/ki_layout.js [bilderordner]
const { chromium } = require('playwright');
const { einbauen } = require('./layout');
const SEITE = 'http://localhost:8770/', OUT = process.argv[2];
const BREITEN = [
  ['360', { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
  // 390 px als iPhone (ab 5.30): dort gibt es zusätzlich „Als Audio“ (Kurzbefehle-App)
  ['390', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }],
  ['1280', { viewport: { width: 1280, height: 900 } }],
];
const LANG = 'Ein **Phonem** ist die kleinste bedeutungsunterscheidende Einheit der Lautsprache [1]. Phone sind die konkret gesprochenen Laute [2][3].\n\n### Vergleich\n| Begriff | Bedeutung | Beispiel |\n|---|---|---|\n| Phon | konkreter Laut | [k] in Sack |\n| Phonem | abstrakte Klasse | /k/ |\n| Allophon | Variante eines Phonems | [ç] und [x] |\n\n- Minimalpaartest: Dichter – Richter zeigt zwei Phoneme [1].\n- Bedeutungsunterscheidungsfunktion, Kommunikationsfähigkeitsentwicklung und Leseflüssigkeitsförderung sind lange Wörter.\n\nEigene Ergänzung: Das Lautinventar des Deutschen umfasst je nach Zählung etwa 40 Phoneme.';
function zustand({ stufe, art, LANG }) {
  const kt = window.__kt, S = kt.S;
  S.cloud = S.cloud || { test: true }; S.uid = 'qa-konto'; S.nutzer = { name: 'Maximilian-Alexander Mustermann', vorname: 'Maximilian-Alexander' };
  S.ki.status = { erlaubt: true, stufe, modi: stufe === 'voll' ? ['schnell', 'gruendlich', 'rat'] : ['schnell', 'gruendlich'],
    stimmen: [], modelle: [{ id: 'gemini-lite', name: 'Gemini Flash-Lite', familie: 'Google', anbieter: 'Google' }, { id: 'groq-gpt', name: 'GPT-OSS 120B', familie: 'OpenAI (offen)', anbieter: 'Groq' }, { id: 'groq-qwen', name: 'Qwen', familie: 'Alibaba', anbieter: 'Groq' }], t: Date.now(), uid: 'qa-konto', werkstatt: stufe === 'voll', hoeren: stufe === 'voll', allgemein: stufe === 'voll', github: stufe === 'voll', erweiterungen: [{ id: 'rechner', name: 'Rechner' }, { id: 'uhrzeit', name: 'Uhr und Kalender' }, { id: 'unterlagen', name: 'Unterlagen' }, { id: 'webseite', name: 'Webseite lesen' }, { id: 'code', name: 'Code lesen' }] };
  const stellen = [1, 2, 3].map((nr) => ({ nr, i: 'fw1-spr-v3-f' + (19 + nr), m: 'fw1-spr', v: 3, a: 'f', f: 19 + nr, name: 'Sprachwissenschaft · Vorlesung 3 · Folie ' + (19 + nr), auszug: stufe === 'voll' ? 'Phonem: kleinste bedeutungsunterscheidende Einheit; Klasse von Phonen mit derselben Funktion. Minimalpaare: Dichter – Richter, Wald – Wand.' : undefined }));
  const spur = [{ rolle: 'Zentrale', name: 'GPT-OSS 20B', anbieter: 'Groq', ms: 412 }, { rolle: 'Antwort', name: 'Gemini Flash-Lite', anbieter: 'Google', ms: 1834 }, { rolle: 'Prüfung', name: 'GPT-OSS 120B', anbieter: 'Groq', ms: 905 }];
  S.ki.chat = art === 'leer' ? [] : [
    { r: 'n', t: 'Was ist der Unterschied zwischen Phon, Phonem und Allophon? Bitte mit Beispiel und einer Tabelle, damit ich es mir für die Klausur in Sprachwissenschaft gut merken kann.' },
    { r: 'k', modus: 'gruendlich', t: LANG, stellen, spur, urteil: 'ok', hinweise: [] },
    { r: 'n', t: 'Was bedeutet Leseflüssigkeitsförderung und Kommunikationsfähigkeit? Mehr: https://prufungstrainer.netlify.app/' },
    { r: 'k', modus: 'gruendlich', t: 'Kurz: Das stimmt so nicht ganz [2].', stellen: stellen.slice(0, 2), spur, urteil: 'fehler', hinweise: ['Aussage zu [2] steht so nicht im Auszug.', 'Das Beispiel „China“ fehlt.'] },
    { r: 'k', modus: 'rat', t: 'Gemeinsame Antwort aus dem Rat [1].', stellen, spur, rat: 3 },
    { r: 'n', t: 'Und noch eine Frage?' },
    { r: 'f', t: 'Das Tageslimit der kostenlosen Modelle ist gerade erreicht. Versuch es später noch einmal.', frage: 'Und noch eine Frage?' },
    { r: 'k', modus: 'gruendlich', t: '**Lösung:** 4 Grapheme [1].', stellen, spur, urteil: 'ok', hinweise: [], pruefstand: false },
    { r: 's', t: 'Prüfstand: 5 von 6 Aufgaben richtig gelöst.' },
  ];
  S.ki.bwahl = 'auto'; S.ki.mwahl = 'auto'; S.ki.extras = art === 'info' || art === 'allg'; // Einstellungen offen zeigen
  S.ki.gh = { liste: art === 'werk' ? { auftraege: [{ nr: 9, titel: 'Vorlesefunktion für Antworten im KI-Chat mit langem Titel', url: 'https://github.com/x/issues/9' }],
    aenderungen: [{ nr: 21, titel: 'Reiter KI mit Funken-Symbol und neuer Erweiterung „Würfel“', url: 'https://github.com/x/pull/21', auftrag: 7, pruefung: 'gruen', vorschau: 'https://ki-7--prufungstrainer.netlify.app' },
      { nr: 22, titel: 'Rot', url: 'https://github.com/x/pull/22', auftrag: 8, pruefung: 'rot' }] } : null, laedt: false, fehler: null, nach: art === 'werk' ? 21 : null, text: 'Bitte kleiner', t: Date.now() };
  S.ki.websuche = art === 'allg';
  S.ki.allg = art === 'allg' ? [
    { r: 'n', t: 'Was gibt es Neues zur Lehrkräfte-Ausbildung in Hessen?' },
    { r: 'k', modus: 'allgemein', t: 'Laut aktuellen Berichten [1] gibt es Änderungen beim **Vorbereitungsdienst** [2].\n\n```\nnpm run bauen -- --sehr-lange-option-damit-die-zeile-quer-scrollt\n```', stellen: [{ nr: 1, a: 'w', name: 'Hessisches Kultusministerium: Neuigkeiten zur Lehrkräftebildung mit sehr langem Titel', url: 'https://kultusministerium.hessen.de/presse/lehrkraeftebildung-2026' }, { nr: 2, a: 'w', name: 'Frankfurter Rundschau', url: 'https://www.fr.de/rhein-main/x' }], spur, suche: 'ok' },
    { r: 'k', modus: 'allgemein', t: 'Ohne Suche beantwortet.', stellen: [], spur, suche: 'nicht möglich', ged: true },
  ] : [];
  const netz = { v: 1, knoten: {}, kanten: [], t: Date.now(), uid: 'qa-konto' };
  if (art === 'netz') {
    const namen = ['Fabian', 'Goethe-Universität Frankfurt', 'Grundschullehramt', 'Sprachwissenschaft', 'Literaturdidaktik', 'Bildungswissenschaften', 'Klausurtrainer', 'KI-Zentrale', 'Netlify', 'Firebase', 'Groq', 'Gemini', 'Phonem', 'Leseflüssigkeit', 'Februar 2027', 'kurze Antworten', 'Moodle', 'OLAT', 'Tutorium', 'Bildungsmonitoring', 'Werkstatt', 'GitHub', 'Lernplan', 'Karteikarten', 'Freunde-Tab', 'Rangliste', 'Vokaltrapez', 'Minimalpaar', 'Allophon', 'Lautleseverfahren'];
    const slug = (x) => x.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    namen.forEach((n, i) => { netz.knoten[slug(n)] = { n, typ: ['person', 'organisation', 'fach', 'projekt', 'konzept'][i % 5], a: i === 1 ? ['Goethe-Uni'] : [], f: i === 0 ? ['studiert Grundschullehramt', 'mag kurze Antworten'] : ['Fakt ' + i], z: 1, t: Date.now() - i * 1000 }; });
    namen.slice(1).forEach((n, i) => netz.kanten.push({ von: i % 3 ? slug(namen[(i * 7) % namen.length]) : 'fabian', zu: slug(n), rel: ['studiert an', 'baut', 'lernt', 'nutzt'][i % 4], k: ['EXTRACTED', 'INFERRED', 'AMBIGUOUS'][i % 3], t: Date.now(), z: 1 }));
    netz.kanten = netz.kanten.filter((e) => e.von !== e.zu);
  }
  S.gd.netz = netz; S.gd.zeig = art === 'netz' || art === 'netzleer'; S.gd.offen = art === 'netz' ? 'fabian' : null;
  S.ki.werk = art === 'werk' ? [
    { r: 'n', t: 'Der Reiter KI soll ein Symbol mit Funken bekommen.' },
    { r: 'k', modus: 'gruendlich', werk: true, t: '### Ziel\nDer Reiter KI zeigt ein Funken-Symbol [1].\n\n### Betroffene Dateien\n- src/app/10-kern.js (ICONS) [2]\n- src/app/70-ansichten.js (zeichneRahmen)\n\n### Schritte\n1. Neues Symbol funke in ICONS anlegen.\n2. In zeichneRahmen chat durch funke ersetzen.\n\n```\nPOST /access-control/bb-api/api/v1/sites/<site-id>/deploys { files, functions, draft: true, title: \"Version 5.8.1 mit sehr langer Zeile zum Querscrollen\" }\n```\n\n### Prüfen\n- Tests und Layout-Prüfung auf Handy und Desktop, hell und dunkel.',
      stellen: [{ nr: 1, i: 'b1', a: 'b', name: 'Bauplan · Aufbau der App (Version 5)', auszug: 'Plain-JS-App aus src/app/NN-*.js …' }, { nr: 2, i: 'd1', a: 'd', name: 'Datei src/app/10-kern.js', auszug: 'Kern: Hilfsfunktionen, Symbole …' }], spur, urteil: 'ok', hinweise: [] },
  ] : [];
  S.ki.laeuft = art === 'laeuft' ? { text: 'Ein zweites Modell prüft' } : null;
  if (art === 'werk') S.ki.chat = S.ki.werk.map((n) => ({ ...n, bereich: 'website' })); // ein Verlauf für alles (ab 5.13)
  if (art === 'allg') S.ki.chat = S.ki.allg.map((n) => ({ ...n, bereich: 'allgemein' }));
  if (art === 'chat') S.ki.chat.push({ r: 'k', bereich: 'lernen', modus: 'gruendlich', t: 'Antwort mit kaputter Quelle.', stellen: [{ nr: 1, name: '' }], spur: [{ rolle: 'Antwort' }] });
  // Laufende Abfrage mit Bewertung (ab 5.29): Leiste über der Eingabe, Marke an der Antwort, Markierungen unsichtbar
  S.ki.abfrage = art === 'chat' && stufe === 'voll' ? { pid: 'fw1', mid: null, nr: 3, wo: 'Sprachwissenschaft, Vorlesung 3 (Phonologie I)', t: Date.now(), gefragt: [], gebucht: [], stand: { richtig: 2, teilweise: 1, falsch: 1 } } : null;
  if (S.ki.abfrage) S.ki.chat.push({ r: 'k', bereich: 'lernen', modus: 'gruendlich', bewertung: 'teilweise', t: 'Fast: Phoneme unterscheiden Bedeutungen, es fehlt aber das **Minimalpaar** als Nachweis.\n[[bewertung: teilweise; id: fw1-v3-01]]\nNächste Frage: Was ist ein Allophon?\n[[frage: fw1-v3-02]]', stellen: [], spur: [{ rolle: 'Antwort' }] });
  S.ki.info = art === 'info'; S.ki.test = art === 'info' ? { 'gemini-lite': { ok: true, ms: 720 }, 'groq-gpt': { ok: false, fehler: 'limit' } } : null;
  S.ki.entwurf = art === 'leer' ? '' : 'Eine angefangene Frage, die etwas länger ist und in der Eingabe umbrechen muss, damit man sieht, ob alles passt.';
  window.__routing = [];
  // Automatische Wahl des Bereichs (ab 5.13): Website-Wünsche, Folgenachrichten, Fachfragen
  if (art === 'werk') {
    const B = kt.kiBereichFuer, f = [];
    if (B('Das Interface bei KI ist mir zu kompliziert, kann man das benutzerfreundlicher machen?') !== 'website') f.push('Interface-Wunsch');
    if (B('du hast viel Freiraum') !== 'website') f.push('Folgenachricht');
    if (B('Was ist der Unterschied zwischen Phon und Phonem?') !== 'lernen') f.push('Fachfrage nach Website-Gespräch');
    window.__routing = f;
  }
  // Stimme (ab 5.30): Folgenachrichten mit Tippfehler und Ton-Wünsche gehen an die Website, Fachfragen zum Vorlesen nicht
  if (art === 'chat' && stufe === 'voll') {
    const B = kt.kiBereichFuer;
    if (B('schreib jetzt beides als Auftrag für gitbub') !== 'website') window.__routing.push('Auftrag mit Tippfehler');
    if (B('ich würde gerne den Text als MP3 herunterladen und am liebsten meine Stimme aufnehmen') !== 'website') window.__routing.push('Ton-Wunsch');
    if (B('Was bewirkt Vorlesen bei Kindern in der Grundschule?') !== 'lernen') window.__routing.push('Fachfrage zum Vorlesen');
  }
  const antworten = S.ki.chat.filter((n) => n.r === 'k');
  S.stimme.n = art === 'chat' ? antworten[0] || null : null; // ein Knopf zeigt „Stopp“
  S.stimme.tipp = art === 'chat' ? antworten[antworten.length - 1] || null : null; // Einrichtungshinweis für den Kurzbefehl
  S.stimme.auf = art === 'info' ? { rec: { state: 'recording', stop() {} }, start: Date.now() - 7000, uhr: 0 } : null; // Mikrofon nimmt auf
  // Fehler melden (ab 5.59): ein Formular offen, eine Antwort schon gemeldet
  const kAntw = S.ki.chat.filter((n) => n.r === 'k');
  S.ki.meldet = art === 'chat' ? kAntw[1] : null; if (art === 'chat') kAntw[2].gemeldet = true;
  window.__rufe = []; window.__kt_ruf = async (d) => { window.__rufe.push(d); return { ok: true, gemeldet: true }; };
  kt.geh('ki');
  if (art === 'chat') {
    if (!document.querySelector('[data-k="ki-fehler-form"]') || !document.querySelector('[data-k="ki-gemeldet"]') || !document.querySelector('[data-k="ki-fehler"]')) window.__routing.push('Fehler melden: Knopf, Formular oder „Gemeldet“ fehlt');
    if (document.querySelectorAll('[data-k="ki-fehler"]').length !== kAntw.filter((n) => n.pruefstand == null && !n.gemeldet).length - 1) window.__routing.push('Fehler melden: falsche Zahl an Knöpfen');
    if (stufe === 'offen') { // Senden: Meldung mit Frage, Antwort, Notiz und Fundstelle, danach „Gemeldet“
      document.querySelector('[data-k="ki-fehler-text"]').value = 'Laut Folie 21 anders';
      document.querySelector('[data-k="ki-fehler-senden"]').click();
      const d = window.__rufe[0] || {};
      if (d.was !== 'lernen' || d.art !== 'antwort' || d.notiz !== 'Laut Folie 21 anders' || !/Leseflüssigkeit/.test(d.frage) || d.modul !== 'fw1-spr' || d.folie !== 20 || document.querySelectorAll('[data-k="ki-gemeldet"]').length !== 2)
        window.__routing.push('Fehler melden: Senden falsch ' + JSON.stringify(d).slice(0, 200));
    }
  }
  document.querySelectorAll('.ki-fuss').forEach((d) => { d.open = true; });
  const mikro = !!document.querySelector('[data-k="ki-mikro"]'), vor = document.querySelectorAll('[data-k="ki-vorlesen"]').length, audio = document.querySelectorAll('[data-k="ki-audio"]').length;
  if (mikro !== (stufe === 'voll')) window.__routing.push('Mikrofon ' + (mikro ? 'sichtbar ohne Zugang' : 'fehlt'));
  if (antworten.length && vor !== antworten.length) window.__routing.push('Vorlesen fehlt (' + vor + ' von ' + antworten.length + ')');
  if (antworten.length && audio !== (/iPhone/.test(navigator.userAgent) ? antworten.length : 0)) window.__routing.push('Als Audio: ' + audio);
  if (S.ki.abfrage && (!document.querySelector('[data-k="ki-abfrage"]') || !document.querySelector('[data-k="ki-bewertung"]') || document.body.innerText.includes('[['))) window.__routing.push('Abfrage: Leiste, Marke oder versteckte Markierungen fehlen');
  return { routing: window.__routing || [], funde: window.__ueberlauf(), quer: document.documentElement.scrollWidth - innerWidth, reiter: document.querySelectorAll('#tabs .tab').length, aktiv: (document.querySelector('#tabs [aria-current="page"]') || {}).textContent || '' };
}
(async () => {
  const b = await chromium.launch(), alle = [];
  for (const [name, opts] of BREITEN) for (const thema of ['light', 'dark']) {
    const ctx = await b.newContext({ ...opts, colorScheme: thema }), p = await ctx.newPage(), fehler = [];
    p.on('pageerror', (e) => fehler.push(e.message));
    await ctx.addInitScript(() => { window.__kt_test = true; });
    await p.goto(SEITE + '?v=' + Date.now()); await p.waitForSelector('[data-k="weiter"]'); await einbauen(p);
    for (const [stufe, art] of [['voll', 'leer'], ['voll', 'chat'], ['voll', 'info'], ['voll', 'laeuft'], ['voll', 'werk'], ['voll', 'allg'], ['voll', 'netz'], ['voll', 'netzleer'], ['offen', 'chat']]) {
      const r = await p.evaluate(zustand, { stufe, art, LANG }), wo = name + ' ' + thema + ' ' + stufe + '/' + art;
      for (const f of r.funde) alle.push(wo + ' → ' + f);
      for (const f of r.routing) alle.push(wo + ' → Bereichswahl falsch: ' + f);
      if (r.quer > 0) alle.push(wo + ' → Seite scrollt quer (' + r.quer + ' px)');
      if (r.reiter !== (stufe === 'voll' ? 6 : 5) || r.aktiv.trim() !== 'KI') // ab 5.66 mit „Mein Tag“ als Reiter für Fabian (voll) alle.push(wo + ' → Reiter: ' + r.reiter + ', aktiv „' + r.aktiv + '“');
      if (OUT && (art !== 'laeuft')) await p.screenshot({ path: OUT + '/ki-' + name + '-' + thema + '-' + stufe + '-' + art + '.png', fullPage: true });
    }
    for (const f of fehler) alle.push(name + ' ' + thema + ' → Seitenfehler: ' + f);
    await ctx.close();
  }
  await b.close();
  console.log(alle.length ? 'KI-Layout: ' + alle.length + ' Funde\n' + [...new Set(alle)].join('\n') : 'KI-Layout: keine Funde.');
  process.exit(alle.length ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e.message); process.exit(2); });
