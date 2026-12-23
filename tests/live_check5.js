// Live-Prüfung Version 5.6: Seite lädt, Handybreite, nur öffentliche Dateien erreichbar, Anmeldeknopf da,
// Firebase-SDK von der eigenen Seite, vor der Anmeldung keine Anfragen außer dem Anmeldedienst von Firebase.
// Aufruf: node tests/live_check5.js [bilderordner]
const { chromium, devices } = require('playwright');
const BASIS = process.env.BASIS || 'https://prufungstrainer.netlify.app/', EIGEN = new URL(BASIS).hostname; // BASIS=<Vorschau-URL> prüft einen Entwurf
const fehler = []; const ok = (bed, txt) => { console.log((bed ? 'OK   ' : 'FEHLER ') + txt); if (!bed) fehler.push(txt); };
// Vor der Anmeldung erlaubt: das Anmelde-Fenster von Firebase, das Handys und Safari vorladen (siehe 30-speicher.js)
// www.google.com: das Anmeldefenster von Firebase (Google) lädt es manchmal selbst nach, nicht die App (Lauf #47 am 25.11.)
const ANMELDEDIENST = /(^|\.)(prufungstrainer\.firebaseapp\.com|apis\.google\.com|gstatic\.com|googleapis\.com|www\.google\.com)$/;
async function seite(b, opts) {
  const ctx = await b.newContext(opts), p = await ctx.newPage(), extern = [];
  p.on('request', (r) => { const u = new URL(r.url()); if (u.hostname !== EIGEN && u.protocol !== 'data:') extern.push(u.hostname + u.pathname.slice(0, 40)); });
  p.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
  const antwort = await p.goto(BASIS + '?v=' + Date.now());
  await p.waitForSelector('[data-k="weiter"]', { timeout: 20000 });
  return { ctx, p, extern, antwort };
}
(async () => {
  const b = await chromium.launch();
  // 1) Handy mit Desktop-Browserkennung: Darstellung, Dateien, Header
  const { ctx, p, extern, antwort } = await seite(b, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const info = await p.evaluate(() => ({ w: innerWidth, sw: document.documentElement.scrollWidth, mode: document.compatMode, lang: document.documentElement.lang, font: getComputedStyle(document.querySelector('h1')).fontFamily, reiter: [...document.querySelectorAll('#tabs .tab')].map((x) => x.textContent).join(', '), bewegt: document.documentElement.classList.contains('bewegt'), stand: window.__kt.S.index.stand, mods: Object.keys(window.__kt.S.module), held: !!document.querySelector('.held'), hy: getComputedStyle(document.body).hyphens, kurz: window.__kt.S.index.pruefungen.map((x) => x.kurz) }));
  ok(antwort.status() === 200 && info.mode === 'CSS1Compat' && info.lang === 'de', 'Seite lädt im Standardmodus (HTTP ' + antwort.status() + ')');
  ok(info.w === 390 && info.sw <= 390, 'Handy 390 px ohne Querscrollen (' + info.sw + ')');
  ok(/Fraunces/.test(info.font) && info.held, 'Design 7.0 ist online (Schrift ' + info.font.split(',')[0] + ', Startkarte da)');
  ok(info.reiter.includes('Lernen') && !info.reiter.includes('Fächer') && !info.bewegt, 'Neuer Aufbau ist online (Reiter ' + info.reiter + ', im Test ohne Bewegung)');
  ok(info.hy === 'auto' && info.kurz.join() === 'Literaturdidaktik,Bildungswissenschaften,Sprachwissenschaft,Arithmetik', 'Version 5.6 ist online (Silbentrennung an, Prüfungen ausgeschrieben)');
  ok(info.mods.includes('fw1-spr'), 'Lerndaten online: ' + info.mods.join(', ') + ' · Stand ' + info.stand);
  await p.waitForSelector('[data-k="anmelden"]', { timeout: 10000 }).catch(() => {});
  ok(await p.locator('[data-k="anmelden"]').count() === 1, 'Anmeldeknopf sichtbar (Firebase-Konfiguration aktiv)');
  await p.waitForTimeout(3500); // Vorladen läuft im Leerlauf
  ok(extern.length === 0, 'Ohne Handy-Kennung keine Anfragen an andere Server vor der Anmeldung (' + [...new Set(extern)].join(', ') + ')');
  const h = antwort.headers();
  ok(/frame-ancestors 'self' https:\/\/fabians-ki-zentrale\.netlify\.app/.test(h['content-security-policy'] || '') && h['x-content-type-options'] === 'nosniff', 'Sicherheits-Header aktiv');
  const dateien = await p.evaluate(async () => {
    const pfade = ['index.html', 'fragen/index.json', 'fragen/fw1-spr.json', 'cloud.json', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'firebase/12.19.0/firebase-app.js', 'firebase/12.19.0/firebase-auth.js', 'firebase/12.19.0/firebase-firestore.js',
      'Bauplan.md', 'ARBEITSSTAND.md', 'src/daten.py', 'src/app/70-ansichten.js', 'src/inhalt/fw1/v01.py', 'src/cloud.json', 'src/firestore.rules', 'firestore.rules', 'src/firebase/firebase-app.js', 'firebase/firebase-app.js',
      'tests/test5.js', 'tests/layout_qa.js', 'website.zip', 'quellen.zip', 'selbsttests/Selbsttests-Sb1.md', 'alt/index_v4.html', '_headers'];
    const z = {}; for (const pf of pfade) { const r = await fetch('/' + pf + '?v=' + Date.now(), { cache: 'no-store' }); z[pf] = r.status; } return z;
  });
  const oeff = ['index.html', 'fragen/index.json', 'fragen/fw1-spr.json', 'cloud.json', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'firebase/12.19.0/firebase-app.js', 'firebase/12.19.0/firebase-auth.js', 'firebase/12.19.0/firebase-firestore.js'];
  ok(oeff.every((x) => dateien[x] === 200), 'Öffentliche Dateien erreichbar (' + oeff.filter((x) => dateien[x] !== 200).join(', ') + ')');
  const intern = Object.keys(dateien).filter((x) => !oeff.includes(x));
  ok(intern.every((x) => dateien[x] === 404), 'Interne Dateien nicht erreichbar (' + intern.filter((x) => dateien[x] !== 404).join(', ') + ')');
  const sdk = await p.evaluate(async () => { const r = await fetch('/firebase/12.19.0/firebase-auth.js?v=' + Date.now()); const t = await r.text(); return { cc: r.headers.get('cache-control'), typ: r.headers.get('content-type'), lokal: t.includes('from"./firebase-app.js"'), cdn: /from\s*"https?:/.test(t) }; });
  ok(sdk.lokal && !sdk.cdn && /javascript/.test(sdk.typ || '') && /immutable/.test(sdk.cc || ''), 'Firebase-SDK liegt auf der eigenen Seite, lange zwischengespeichert (' + sdk.cc + ')');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/live5-start.png', fullPage: true });
  await ctx.close();
  // 2) iPhone: Firebase lädt sein Anmelde-Fenster vor, sonst nichts von außen
  const i = await seite(b, { ...devices['iPhone 13'] });
  await i.p.waitForTimeout(5000);
  const fremd = [...new Set(i.extern)].filter((x) => !ANMELDEDIENST.test(x.split('/')[0]));
  ok(!fremd.length, 'iPhone: vor der Anmeldung nur der Anmeldedienst von Firebase (' + [...new Set(i.extern.map((x) => x.split('/')[0]))].join(', ') + ')');
  ok(!i.extern.some((x) => /firestore\.googleapis|firebasejs/.test(x)), 'iPhone: keine Datenbank und kein SDK von Google vor der Anmeldung');
  await i.ctx.close();
  // 3) Offline-Hilfe (sw.js): Nach dem ersten Besuch startet die App auch ohne Netz
  const o = await seite(b, { viewport: { width: 390, height: 844 } });
  const reg = await o.p.evaluate(() => new Promise((fertig) => { const t = setTimeout(() => fertig(false), 15000); navigator.serviceWorker.ready.then(() => { clearTimeout(t); fertig(true); }); }));
  await o.p.waitForTimeout(1500);
  await o.ctx.setOffline(true);
  let offline = false;
  try { await o.p.reload(); await o.p.waitForSelector('[data-k="weiter"]', { timeout: 15000 }); offline = true; } catch (e) {}
  ok(reg && offline, 'Offline-Hilfe: App startet nach dem ersten Besuch auch ohne Netz (angemeldet: ' + reg + ')');
  await o.ctx.close();
  await b.close();
  console.log(fehler.length ? '\nFEHLER:\n' + fehler.join('\n') : '\nAlle Live-Prüfungen bestanden.');
  process.exit(fehler.length ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e.message.split('\n')[0]); process.exit(2); });
