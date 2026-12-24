// Bildertour durch die App (zum Ansehen, kein Test). Aufruf: node tests/schau.js <Ausgabeordner> [light|dark] [breite] [Muster für Bildnamen]
const chromium = require('playwright')[process.env.KT_BROWSER || 'chromium']; // KT_BROWSER=webkit: iPhone-Technik (tests/webkit.sh)
const [,, OUT, SCHEMA = 'light', W = '390', NUR = ''] = process.argv;
(async () => { const b = await chromium.launch(); const w=+W;
 const ctx = await b.newContext({ viewport: { width: w, height: w<600?844:900 }, isMobile: w<600, hasTouch: w<600, colorScheme: SCHEMA });
 await ctx.addInitScript(() => { window.__kt_test = true; }); const p = await ctx.newPage(); const f=[]; p.on('pageerror',e=>f.push(e.message)); p.on('console',m=>{if(m.type()==='error')f.push(m.text())});
 await p.goto(process.env.KT_URL || 'http://localhost:8770/'); await p.waitForSelector('[data-k=weiter]');
 await p.evaluate(() => { const S=__kt.S, j=Date.now(); S.profil.name='Fabian'; S.opt.karten=false; const d=(n)=>{const x=new Date(j-n*864e5);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
  for (const n of [0,1,2,4]) S.profil.tage[d(n)]={g:{x:[42,75,60,0,90][n]||50}}; 
  for (const mid of ['bwa-sb1','fd1-lit']) S.einheiten[mid].slice(0,3).forEach((E,i)=>{ E.lektionen.slice(0,[99,5,2][i]).forEach(l=>{S.prog.lekt[mid+'|'+E.nr+'|'+l.lid]={t:j,p:100}}); E.fragen.slice(0,[99,8,2][i]).forEach((id,k)=>{S.prog.fragen[id]={n:3,r:k%7?3:0,l:k%7?1:0,s:k%7?2:0,t:j-(k%5?1:9)*864e5}}) }); __kt.render(); });
 const s=async(n,voll)=>{ if (NUR && !n.match(NUR)) return; await p.waitForTimeout(150); await p.screenshot({path:`${OUT}/${n}.png`,fullPage:!!voll}); };
 const g=(n,x)=>p.evaluate(([n,x])=>__kt.geh(n,x),[n,x]); const kl=async k=>p.click(`[data-k="${k}"]`);
 await s('a-start',1); await kl('start-mehr'); await s('b-menue'); await p.keyboard.press('Escape');
 await g('faecher'); await s('c-faecher',1); await kl('fach-mehr-bwa'); await s('d-fachmenue'); await p.keyboard.press('Escape');
 await g('pruefung',{pid:'bwa'}); await s('e-fach',1); await kl('fr-ueben'); await s('f-ueben',1); await kl('fr-plan'); await s('g-plan',1);
 await g('vorlesung',{pid:'bwa',mid:'bwa-sb1',nr:2}); await s('h-vorlesung',1); await kl('vl-mehr'); await s('i-vlmenue'); await p.keyboard.press('Escape');
 await g('erfolge'); await s('j-ich',1); await kl('stempel-alle'); await s('k-stempel'); await kl('blatt-zu'); await kl('statistik'); await s('l-statistik'); await kl('blatt-zu');
 await g('profil'); await s('m-einst',1); await g('freunde'); await s('n-freunde',1);
 await g('start'); await kl('tagesfrage-auf'); await s('o-tagesfrage'); await kl('blatt-zu');
 await g('recap',{pid:'fd1',mid:'fd1-lit',nr:3}); await s('p-recap');
 await g('vorlesung',{pid:'fd1',mid:'fd1-lit',nr:4}); await p.click('[data-k$="-f1"]'); if (await p.locator('[data-k=zeigen]').count()) await kl('zeigen'); 
 if (await p.locator('[data-k=gelesen]').count()) { await kl('gelesen'); if (await p.locator('[data-k=zeigen]').count()) await kl('zeigen'); }
 await s('q-frage'); await p.click('.opt >> nth=0'); await kl('pruefen'); await s('r-antwort'); await kl('l-mehr'); await s('s-fragemenue');
 console.log(f.length?'FEHLER '+f.join('\n'):'ohne Fehler'); await b.close(); })().catch(e=>{console.error('ABBRUCH',e.message.slice(0,400));process.exit(1)});
