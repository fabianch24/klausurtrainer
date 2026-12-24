// Claude und ChatGPT über Puter im KI-Chat (ab 5.34), mit nachgestelltem Puter und nachgestellter KI-Zentrale.
// Prüft: Auswahl in den Einstellungen, Anfrage mit nurAuftrag, neuestes Claude-Modell, Antwort ohne Prüfer,
// Rückfall auf die Gratis-Modelle bei aufgebrauchtem Kontingent und ohne Anmeldung, sparsamer Modus „Automatisch“ (ab 5.35).
// Aufruf: node tests/puter_test.js   (Testseite auf Port 8770, siehe tests/start.sh)
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const { einbauen } = require('./layout');
const URL = process.env.KT_URL || 'http://localhost:8770/';
let fehlerZahl = 0;
const ok = (b, text) => { console.log((b ? 'ok   ' : 'FEHLT') + ' ' + text); if (!b) fehlerZahl++; };
function vorbereiten({ puter }) {
  const S = window.__kt.S;
  S.cloud = S.cloud || { test: true }; S.uid = 'qa-konto'; S.nutzer = { name: 'Fabian', vorname: 'Fabian' };
  S.ki.status = { erlaubt: true, stufe: 'voll', uid: 'qa-konto', modi: ['schnell', 'gruendlich', 'rat'], stimmen: [], allgemein: true,
    modelle: [{ id: 'gemini-lite', name: 'Gemini Flash-Lite', familie: 'Google', anbieter: 'Google' }, { id: 'groq-gpt', name: 'GPT-OSS 120B', familie: 'OpenAI (offen)', anbieter: 'Groq' }] };
  S.ki.chat = []; S.ki.bwahl = 'auto'; S.ki.mwahl = 'gruendlich'; S.ki.extras = true; S.ki.engine = puter.engine || 'claude';
  window.__rufe = []; window.__puter = [];
  const stellen = [{ nr: 1, i: 'fw1-spr-v3-f20', m: 'fw1-spr', v: 3, a: 'f', f: 20, name: 'Sprachwissenschaft · Vorlesung 3 · Folie 20', auszug: 'Phonem: kleinste bedeutungsunterscheidende Einheit' }];
  window.__kt_ruf = async (d) => {
    window.__rufe.push(d);
    if (d.was === 'plan') return { ok: true, plan: { aufgabe: 'erklaeren', afb: puter.schwer ? 3 : 1, schwer: !!puter.schwer }, stellen: [...stellen, { ...stellen[0], nr: 2, i: 'x2' }, { ...stellen[0], nr: 3, i: 'x3' }, { ...stellen[0], nr: 4, i: 'x4' }] };
    if (d.was === 'antwort' && d.nurAuftrag) return { ok: true, auftrag: { system: 'SYSTEM der Zentrale', max: 900, nachrichten: [{ rolle: 'user', text: 'FRAGE: ' + d.frage }] }, stellen };
    if (d.was === 'antwort' && puter.gratisFaellt) throw { fehler: 'ausfall', meldung: 'Gerade antwortet kein Modell.', versucht: [] };
    if (d.was === 'antwort') return { ok: true, text: 'Antwort der Gratis-KIs [1].', von: { id: 'gemini-lite', name: 'Gemini Flash-Lite', anbieter: 'Google' }, ms: 900, versucht: [] };
    if (d.was === 'pruefung') return { ok: true, urteil: 'ok', hinweise: [], von: { id: 'groq-gpt', name: 'GPT-OSS 120B', anbieter: 'Groq' }, ms: 500 };
    throw { meldung: 'unerwartet: ' + d.was };
  };
  window.puter = {
    auth: { isSignedIn: () => puter.angemeldet, signIn: async () => { window.__puter.push('anmelden'); return {}; } },
    ai: {
      listModels: async () => [{ id: 'claude-sonnet-4-5', provider: 'claude' }, { id: 'claude-sonnet-5-5', provider: 'claude' }, { id: 'claude-sonnet-5-5-20260928', provider: 'claude' }, { id: 'claude-haiku-5-5', provider: 'claude' }, { id: 'gpt-5.4', provider: 'openai' }, { id: 'gpt-5.4-mini', provider: 'openai' }],
      chat: async (nachrichten, test, opt) => {
        window.__puter.push({ nachrichten, opt });
        if (puter.kontingent) throw { success: false, error: { code: 'insufficient_funds', message: 'Insufficient funds' } };
        return (async function* () { yield { text: 'Ein **Phonem** ist ' }; yield { text: 'die kleinste bedeutungsunterscheidende Einheit [1].' }; })();
      },
    },
  };
  window.__kt.geh('ki');
}
async function frage(p, text) {
  await p.fill('[data-k="ki-frage"]', text);
  await p.click('[data-k="ki-senden"]');
  await p.waitForFunction(() => !window.__kt.S.ki.laeuft && window.__kt.S.ki.chat.some((n) => n.r === 'k' || n.r === 'f'), null, { timeout: 15000 });
  return p.evaluate(() => { const n = window.__kt.S.ki.chat.filter((x) => x.r === 'k' || x.r === 'f').pop(); return { n, rufe: window.__rufe, puter: window.__puter, text: document.getElementById('ki-liste').innerText }; });
}
(async () => {
  const b = await chromium.launch(), seitenfehler = [];
  for (const [breite, hoehe] of [[360, 740], [1280, 900]]) {
    const ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1, colorScheme: 'dark' }), p = await ctx.newPage();
    p.on('pageerror', (e) => seitenfehler.push(e.message));
    await ctx.addInitScript(() => { window.__kt_test = true; });
    await p.goto(URL); await p.waitForSelector('[data-k="weiter"]'); await einbauen(p);
    // 1) angemeldet: Claude antwortet
    await p.evaluate(vorbereiten, { puter: { angemeldet: true } });
    const auswahl = await p.evaluate(() => ({ an: document.querySelector('[data-k="ki-engine-claude"]').getAttribute('aria-pressed'), knopf: !!document.querySelector('[data-k="puter-anmelden"]'), funde: window.__ueberlauf() }));
    ok(auswahl.an === 'true' && !auswahl.knopf && !auswahl.funde.length, breite + ' px: Auswahl „Claude“ in den Einstellungen, angemeldet ohne Anmeldeknopf' + (auswahl.funde.length ? ' · ' + auswahl.funde.join(' | ') : ''));
    let r = await frage(p, 'Was ist ein Phonem?');
    const auftrag = r.rufe.find((d) => d.was === 'antwort');
    ok(r.n.r === 'k' && /Phonem/.test(r.n.t) && r.n.puter === 'Claude' && /Von Claude/.test(r.text), breite + ' px: Claude antwortet, Marke „Von Claude“');
    ok(auftrag && auftrag.nurAuftrag === true && auftrag.knapp === true && auftrag.plan && auftrag.stellen.length === 3 && !r.rufe.some((d) => d.was === 'pruefung'), breite + ' px: Zentrale liefert nur die Anfrage, kein Prüfer der Gratis-Modelle');
    const c = r.puter.find((x) => x.opt);
    ok(c && c.opt.model === 'claude-sonnet-5-5' && c.opt.stream === true && c.nachrichten[0].role === 'system' && /FRAGE: Was ist ein Phonem/.test(c.nachrichten[1].content), breite + ' px: neuestes Claude Sonnet, mit System und Frage (' + (c && c.opt.model) + ')');
    ok(r.n.stellen.length === 3 && r.n.spur.some((s) => s.anbieter === 'Puter' && /Claude/.test(s.name)), breite + ' px: Quellen und Spur „über Puter“');
    // 2) Kontingent aufgebraucht: Gratis-KIs übernehmen, mit Hinweis
    await p.evaluate(vorbereiten, { puter: { angemeldet: true, kontingent: true } });
    r = await frage(p, 'Was ist ein Allophon?');
    ok(/Gratis-KIs \[1\]|Antwort der Gratis-KIs/.test(r.n.t) && /Kontingent/.test(r.n.puterHinweis || '') && /Kontingent/.test(r.text), breite + ' px: Kontingent aufgebraucht: Gratis-KIs antworten, mit Hinweis');
    // 3) nicht angemeldet: Anmeldung startet beim Senden, ohne Anmeldung antworten die Gratis-KIs
    await p.evaluate(vorbereiten, { puter: { angemeldet: false } });
    ok(await p.evaluate(() => !!document.querySelector('[data-k="puter-anmelden"]')), breite + ' px: nicht angemeldet: Knopf „Bei Puter anmelden“');
    r = await frage(p, 'Was ist ein Morphem?');
    ok(r.puter[0] === 'anmelden' && /angemeldet/.test(r.n.puterHinweis || '') && /Gratis-KIs/.test(r.n.t), breite + ' px: Senden startet die Anmeldung, bis dahin antworten die Gratis-KIs');
    // 4) Gratis-KIs gewählt: Puter bleibt unberührt
    await p.evaluate(vorbereiten, { puter: { angemeldet: true } });
    await p.click('[data-k="ki-engine-gratis"]');
    r = await frage(p, 'Was ist ein Graphem?');
    ok(!r.puter.length && !r.rufe.some((d) => d.nurAuftrag) && !r.n.puter && await p.evaluate(() => !document.querySelector('[data-k="puter-zeile"]')), breite + ' px: „Gratis-KIs“ fragt Puter nicht');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('kt-ki-engine'))) === 'gratis', breite + ' px: Auswahl bleibt gespeichert');
    // 5) Sparsam (ab 5.35): Kleinkram nie an Puter, „Automatisch“ nur bei schweren Fragen oder als Ersatz
    await p.evaluate(vorbereiten, { puter: { angemeldet: true } });
    r = await frage(p, 'test');
    ok(!r.puter.some((x) => x.opt) && !r.n.puter, breite + ' px: „test“ geht auch bei „Immer Claude“ nicht an Puter');
    await p.evaluate(vorbereiten, { puter: { angemeldet: true, engine: 'auto' } });
    r = await frage(p, 'Was ist ein Phonem?');
    ok(!r.puter.some((x) => x.opt) && !r.n.puter && /Gratis-KIs/.test(r.n.t), breite + ' px: „Automatisch“ bei einer einfachen Frage: Gratis-KIs');
    await p.evaluate(vorbereiten, { puter: { angemeldet: true, engine: 'auto', schwer: true } });
    r = await frage(p, 'Vergleiche Phonem und Graphem und wende beides auf ein Diktat in Klasse 2 an.');
    ok(r.n.puter === 'Claude' && r.rufe.filter((d) => d.was === 'plan').length === 1 && r.puter.some((x) => x.opt && x.opt.model === 'claude-sonnet-5-5'), breite + ' px: „Automatisch“ bei einer schweren Frage: Claude, Plan nur einmal');
    await p.evaluate(vorbereiten, { puter: { angemeldet: true, engine: 'auto', gratisFaellt: true } });
    r = await frage(p, 'Was ist ein Allophon?');
    const m = r.puter.find((x) => x.opt);
    ok(r.n.r === 'k' && r.n.puter === 'ChatGPT' && m && m.opt.model === 'gpt-5.4-mini', breite + ' px: Gratis-KIs fallen aus: ChatGPT mini springt ein (' + (m && m.opt.model) + ')');
    // 6) Laufende Abfrage (ab 5.36): ohne Zentrale, Prüfer und Puter, mit dem Thema der Abfrage
    await p.evaluate(vorbereiten, { puter: { angemeldet: true } });
    await p.evaluate(() => { window.__kt.S.ki.abfrage = { pid: 'bwa', mid: null, nr: null, wo: 'Bildungswissenschaften, Erziehung und Innovation', t: Date.now(), gefragt: [], gebucht: [], stand: { richtig: 0, teilweise: 0, falsch: 0 } }; });
    r = await frage(p, 'das muss ich nicht wissen. nächste frage');
    const q = r.rufe.filter((d) => d.was === 'antwort');
    ok(q.length === 1 && q[0].abfrage === true && /^\(Abfrage: Bildungswissenschaften, Erziehung und Innovation\) das muss/.test(q[0].frage) && !r.rufe.some((d) => d.was === 'plan' || d.was === 'pruefung') && !r.puter.some((x) => x.opt),
      breite + ' px: Abfrage: „nächste Frage“ bleibt in der Abfrage, ohne Prüfer und ohne Puter');
    await ctx.close();
  }
  ok(!seitenfehler.length, 'keine Seitenfehler' + (seitenfehler.length ? ': ' + seitenfehler.join(' | ') : ''));
  await b.close();
  console.log(fehlerZahl ? 'Puter: ' + fehlerZahl + ' Fehler' : 'Puter: alles ok');
  process.exit(fehlerZahl ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
