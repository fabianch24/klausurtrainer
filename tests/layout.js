// Layout-Prüfung im Browser: Findet Text, der aus seinem Kasten oder dem Bildschirm ragt oder abgeschnitten wird,
// und Wörter, die nur durch einen Notumbruch mitten im Wort passen (Silbentrennung mit hyphens: auto ist erlaubt).
// Wird mit page.evaluate(ueberlauf) oder als window.__ueberlauf (siehe einbauen) benutzt.
// Kasten = nächster Vorfahr mit Rahmen, Hintergrund oder overflow:hidden. Seitlich scrollende Bereiche (Tabellen) sind erlaubt.
function ueberlauf(wurzelSel) {
  const normal = pruefeLayout(wurzelSel);
  const st = document.createElement('style');
  st.textContent = '*, *::before, *::after { overflow-wrap: normal !important; word-break: normal !important; }';
  document.head.append(st);
  const streng = pruefeLayout(wurzelSel).filter((x) => !normal.includes(x)).map((x) => 'Wort passt nur mit Notumbruch (mitten im Wort): ' + x);
  st.remove();
  return [...normal, ...streng];

  function pruefeLayout(wurzelSel) {
  const vw = document.documentElement.clientWidth, raus = [], TOL = 1.5;
  const stil = (el) => getComputedStyle(el);
  // zugeklappte <details>, display:none-Vorfahren, opacity 0 zählen nicht
  const sichtbar = (el) => !el.checkVisibility || el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true, opacityProperty: true });
  const kurz = (el) => {
    const k = el.closest('[data-k]'), t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return (k ? '[' + k.dataset.k + '] ' : '') + el.tagName.toLowerCase() + cls + (t ? ' „' + t + '“' : '');
  };
  const istKasten = (s) => {
    const rand = (parseFloat(s.borderLeftWidth) > 0 && s.borderLeftStyle !== 'none') || (parseFloat(s.borderRightWidth) > 0 && s.borderRightStyle !== 'none');
    const grund = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent' || s.backgroundImage !== 'none';
    return rand || grund || s.overflowX === 'hidden' || s.overflowX === 'clip';
  };
  const kasten = (el) => {
    for (let p = el; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const s = stil(p);
      if (s.overflowX === 'auto' || s.overflowX === 'scroll') return { p, scroll: true };
      if (s.position === 'fixed' && !istKasten(s)) return null;
      if (istKasten(s)) return { p, scroll: false };
    }
    return null;
  };
  const innen = (p) => { const b = p.getBoundingClientRect(), s = stil(p); return { l: b.left + parseFloat(s.borderLeftWidth), r: b.right - parseFloat(s.borderRightWidth), o: b.top + parseFloat(s.borderTopWidth), u: b.bottom - parseFloat(s.borderBottomWidth) }; };
  const wurzeln = wurzelSel ? [...document.querySelectorAll(wurzelSel)] : [document.body];
  for (const w of wurzeln) {
    // 1) Jeder sichtbare Text: im Bildschirm und in seinem Kasten
    const gang = document.createTreeWalker(w, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    for (let n = gang.nextNode(); n; n = gang.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest('svg, script, style, template, noscript, option, .toast')) continue;
      const s = stil(el);
      if (s.visibility === 'hidden' || s.display === 'none' || !el.getClientRects().length || !sichtbar(el)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      const r = [...rg.getClientRects()].filter((x) => x.width > 0.5 && x.height > 0.5);
      if (!r.length) continue;
      const k = kasten(el);
      if (k && k.scroll) continue;
      const L = Math.min(...r.map((x) => x.left)), R = Math.max(...r.map((x) => x.right)), O = Math.min(...r.map((x) => x.top)), U = Math.max(...r.map((x) => x.bottom));
      if (L < -TOL || R > vw + TOL) { raus.push('ragt aus dem Bildschirm: ' + kurz(el)); continue; }
      if (k) {
        const b = innen(k.p);
        if (L < b.l - TOL || R > b.r + TOL) raus.push('ragt seitlich aus ' + kurz(k.p).split(' „')[0] + ': ' + kurz(el));
        else if (O < b.o - TOL || U > b.u + TOL) raus.push('ragt oben/unten aus ' + kurz(k.p).split(' „')[0] + ': ' + kurz(el));
      }
      if (s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) raus.push('mit … gekürzt: ' + kurz(el));
    }
    // 2) Kästen in Kästen (Knöpfe, Marker, Karten): nicht über den äußeren Kasten hinaus
    for (const el of w.querySelectorAll('*')) {
      if (el.closest('svg, .toast, .konfetti, #himmel')) continue; // #himmel: Hintergrund mit Lichtern, die absichtlich über den Rand gehen (abgeschnitten)
      const s = stil(el);
      if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed' || !istKasten(s) || !sichtbar(el)) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1) continue;
      const k = el.parentElement && kasten(el.parentElement);
      if (!k || k.scroll) continue;
      const a = innen(k.p);
      if (b.left < a.l - TOL || b.right > a.r + TOL) raus.push('Kasten ragt seitlich aus ' + kurz(k.p).split(' „')[0] + ': ' + kurz(el));
    }
  }
  return [...new Set(raus)];
  }
}
module.exports = { ueberlauf, einbauen: (page) => page.evaluate('window.__ueberlauf = ' + ueberlauf.toString()) };
