// Kraftbuch live: Seite wie ein Besucher laden (mit Firebase-Vorladen und Offline-Hilfe). Geprüft: keine Fehler der eigenen Seite,
// Offline-Hilfe angemeldet, Studien ladbar, interne Dateien nicht erreichbar. Aufruf: node gym/tests/live_check.js https://fabians-kraftbuch.netlify.app/
const { chromium } = require('playwright');
const BASIS = process.argv[2] || 'https://fabians-kraftbuch.netlify.app/', EIGEN = new URL(BASIS).hostname;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(), fehler = []; let horchen = true; // beim Abklopfen interner Pfade sind 404-Meldungen gewollt
  p.on('pageerror', (e) => fehler.push('Seite: ' + e.message));
  p.on('console', (m) => { const u = (m.location() || {}).url || ''; if (horchen && m.type() === 'error' && (!u || new URL(u, BASIS).hostname === EIGEN) && !/not authorized|OAuth/i.test(m.text())) fehler.push('Konsole: ' + m.text()); });
  p.on('requestfailed', (r) => { const u = new URL(r.url()); if (u.hostname === EIGEN) fehler.push('Laden: ' + u.pathname + ' ' + ((r.failure() || {}).errorText || '')); });
  await p.goto(BASIS, { waitUntil: 'load' }); await p.waitForSelector('[data-k="start-leer"]');
  await p.waitForTimeout(5000); // Firebase vorladen, Offline-Hilfe anmelden
  if (!(await p.evaluate(async () => !!(navigator.serviceWorker && await navigator.serviceWorker.getRegistration())))) fehler.push('Offline-Hilfe nicht angemeldet');
  const hole = (pfad) => p.evaluate(async (u) => { const r = await fetch(u, { cache: 'no-store' }); return { status: r.status, text: r.ok ? await r.text() : '' }; }, new URL(pfad, BASIS).href);
  const st = await hole('studien.json'); let d = null; try { d = JSON.parse(st.text); } catch (e) {}
  if (!d || !Array.isArray(d.eintraege)) fehler.push('studien.json fehlt oder ist kaputt'); else console.log('Studien live: ' + d.eintraege.length);
  // Eigene KI (ab 3.18): Funktion antwortet und hat Schlüssel für mindestens ein Modell
  const ki = await p.evaluate(async (u) => { try { const r = await fetch(u, { method: 'POST', body: JSON.stringify({ was: 'status' }) }); return await r.json(); } catch (e) { return null; } }, new URL('.netlify/functions/ki', BASIS).href);
  if (!ki || !ki.ok) fehler.push('Eigene KI nicht erreichbar'); else if (!(ki.modelle || []).length) fehler.push('Eigene KI ohne Schlüssel'); else console.log('Eigene KI live: ' + ki.modelle.join(', '));
  const foto = await hole('abb/bankdruecken-k.webp'); if (foto.status !== 200) fehler.push('Übungsfotos fehlen (' + foto.status + ')');
  horchen = false;
  for (const pfad of ['LIESMICH.md', 'src/10-kern.js', 'bauen.py', 'tests/gym_test.js', 'netlify.toml', 'studien/quellen.json', 'werkzeug/studien.mjs']) {
    const r = await hole(pfad); if (r.status !== 404) fehler.push('öffentlich erreichbar: ' + pfad + ' (' + r.status + ')');
  }
  console.log(fehler.length ? 'FEHLER ' + fehler.join(' | ') : 'Kraftbuch live: alles ok');
  await b.close(); process.exit(fehler.length ? 1 : 0);
})().catch((e) => { console.error('FEHLER', e.message); process.exit(1); });
