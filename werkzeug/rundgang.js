// Rundgang (ab 7.4): öffnet jede Seite jeder Vorlesung am Handy, Tablet und PC und meldet Fehler, Überstände, „undefined“ und Rohzeichen.
// Aufruf: bash tests/start.sh /tmp/kt, dann node werkzeug/rundgang.js   (<er> und <b> in Sprachwissenschaft sind gewollte Schreibweise)
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
(async () => {
  const b = await chromium.launch(); const funde = new Map(); let n = 0;
  for (const [w, schema] of [[360, 'light'], [820, 'dark'], [1280, 'light']]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 800 }, hasTouch: w < 1000, isMobile: w < 1000, colorScheme: schema, serviceWorkers: 'block' })).newPage();
    let wo = '';
    p.on('pageerror', (e) => funde.set('JS: ' + e.message, wo)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to|ERR_/.test(m.text())) funde.set('Konsole: ' + m.text().slice(0, 200), wo); });
    await p.addInitScript(() => { window.__kt_test = true; }); await p.goto('http://localhost:8770/'); await p.waitForTimeout(900);
    const seiten = await p.evaluate(() => {
      const S = window.__kt.S, out = [];
      for (const pid of ['bwa', 'fd1', 'fw1', 'g1']) {
        const pr = window.__kt.pruefung(pid); if (!pr) continue;
        for (const name of ['pruefung', 'lernzettel', 'ueben', 'test', 'offen', 'blitz', 'leiter', 'felder', 'druck', 'sprint', 'fehlerheft', 'merkliste']) out.push({ name, pid });
        for (const reiter of ['ueben', 'plan']) out.push({ name: 'pruefung', pid, reiter });
        for (const mid of Object.keys(S.module).filter((m) => m === pid || m.startsWith(pid + '-') || (pr.module || []).includes(m))) for (const nr of Object.values(S.einheiten[mid] || {}).map((e) => e.nr)) {
          out.push({ name: 'vorlesung', pid, mid, nr }, { name: 'recap', pid, mid, nr }, { name: 'folien', pid, mid, nr });
        }
      }
      for (const name of ['start', 'suche', 'erfolge', 'profil', 'freunde']) out.push({ name });
      return out;
    });
    console.log(w, 'Seiten:', seiten.length);
    for (const a of seiten) {
      wo = w + ' ' + JSON.stringify(a);
      const r = await p.evaluate((a) => {
        window.__kt.S.ansicht = a; window.__kt.render();
        document.querySelectorAll('#app details').forEach((d) => d.open = true);
        const de = document.documentElement, app = document.getElementById('app'), t = app.innerText;
        const m = t.match(/.{0,40}(\bundefined\b|\bNaN\b|\[object |\$[^\n]{0,30}\\[a-zA-Z]+).{0,40}/);
        const ue = document.scrollingElement.scrollWidth - de.clientWidth; let schuld = '';
        const raus = [...app.querySelectorAll('*')].filter((e) => { const q = e.getBoundingClientRect(); if (!q.width || (q.right <= de.clientWidth + 2 && q.left >= -2)) return false; for (let x = e.parentElement; x && x !== app; x = x.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(x).overflowX)) return false; return true; });
        if (raus.length) schuld = raus.slice(0, 2).map((e) => e.tagName + '.' + e.className + ' „' + e.textContent.slice(0, 60) + '“').join(' | ');
        const kaputt = [...app.querySelectorAll('img')].filter((i) => i.complete && i.src && !i.naturalWidth).length;
        const roh = t.match(/.{0,30}(\*\*[^\s*][^*]*\*\*|&amp;|&lt;|&quot;|<\/?[bip]>|\\n).{0,30}/);
        return { m: m && m[0], ue, schuld, kaputt, roh: roh && roh[0], leer: t.trim().length < 20 };
      }, a); n++;
      const kurz = a.name + (a.mid ? ' ' + a.mid : ' ' + (a.pid || ''));
      if (r.m) funde.set('Text ' + kurz + ': ' + r.m, wo);
      if (r.roh) funde.set('Rohzeichen ' + kurz + ': ' + r.roh, wo);
      if (r.ue > 1 || r.schuld) funde.set(`Überlauf ${w} ${a.name} (${r.ue}px): ${r.schuld}`, wo);
      if (r.kaputt) funde.set('Bild kaputt ' + kurz, wo);
      if (r.leer) funde.set('Leer ' + kurz, wo);
    }
    await p.close();
  }
  await b.close(); console.log(n, 'geprüft, Funde', funde.size); for (const [t, w] of [...funde].slice(0, 50)) console.log('- ' + t.replace(/\n/g, ' ') + '\n    ' + w);
})();
