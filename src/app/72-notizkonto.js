/* ---------- Notizen im Konto (ab 7.55) ----------
   Fabian (25.12.2026): handschriftliche Notizen auch auf anderen Geräten sehen. Firestore nutzer/<uid>/daten/z-notiz|<modul>|<nr>[|s…][~teil], also unter
   der vorhandenen Regel „nur die eigene Person“: {k Schlüssel, d Striche als Text, w gelöschte Kennungen, t Wörter der Folie, mehr weiterer Teil, nt Serverzeit}.
   - Jeder Strich hat eine Kennung und ändert sich nie. Zusammenführen heißt: alle Striche beider Seiten ohne die gelöschten. So geht bei zwei Geräten nichts verloren.
   - Geschrieben wird je Seite in einer Transaktion (lesen, zusammenführen, schreiben), geholt nur, was seit dem letzten Mal neu ist (nt).
   - Zuerst liegt immer alles auf dem Gerät. „kt-notizoffen“ nennt Seiten, die noch ins Konto müssen, „kt-notizweg|…“ Radiertes, das dort noch steht. */
const NOTIZ_FLAECHEN = new Set(), NOTIZ_KONTO = { teil: 700000, holen: 40, geholt: 0, laeuft: null, nochmal: false, uhr: 0, seit: 0, fehler: null };
const NOTIZ_GERAET = (() => { let g = ls.get("kt-notizgeraet", ""); if (!g) { g = Math.random().toString(36).slice(2).padEnd(3, "0").slice(0, 3); ls.set("kt-notizgeraet", g); } return g; })();
let notizZeit = 0;
const notizNeueId = () => { notizZeit = Math.max(Math.round(jetzt()), notizZeit + 1); return notizZeit.toString(36).padStart(8, "0") + NOTIZ_GERAET; };

/* Striche als Text: „Kennung,Farbe,Breite,Marker,Fläche,Punkte“, getrennt mit „;“. Punkte als Abstände zum vorigen, 5 Bit je Zeichen (etwa ein Viertel so groß wie als Liste) */
const NZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", NZ_WERT = Object.fromEntries([...NZ].map((c, i) => [c, i]));
const NZ_TEXT = new WeakMap(), NZ_TIEFE = new WeakMap();
function punkteText(p) {
  let out = "", x = [0, 0];
  for (let i = 0; i + 1 < p.length; i += 2) for (let a = 0; a < 2; a++) {
    const v = Math.round(Number(p[i + a]) || 0), d = v - x[a]; x[a] = v;
    let n = d < 0 ? -2 * d - 1 : 2 * d;
    do { const r = n % 32; n = (n - r) / 32; out += NZ[r + (n ? 32 : 0)]; } while (n);
  }
  return out;
}
function textPunkte(t) {
  const p = [], x = [0, 0]; let n = 0, f = 1, a = 0;
  for (const c of t) {
    const w = NZ_WERT[c]; n += (w % 32) * f;
    if (w >= 32) { f *= 32; continue; }
    x[a] += n % 2 ? -(n + 1) / 2 : n / 2; p.push(x[a]); a = 1 - a; n = 0; f = 1;
  }
  return p;
}
function strichText(s) {
  let t = NZ_TEXT.get(s);
  if (!t) NZ_TEXT.set(s, (t = [s.i, s.f || 0, s.b || 32, s.m ? 1 : 0, s.w || 0, punkteText(s.p)].join(",")));
  return t;
}
const stricheText = (l) => l.map(strichText).join(";");
const textZuStriche = (t) => (typeof t === "string" && t ? t.split(";") : []).map((x) => {
  const [i, f, b, m, w, p] = x.split(","); if (!i || !p) return null;
  const s = { i, f: +f, b: +b, ...(+m ? { m: 1 } : {}), ...(+w ? { w: +w } : {}), p: textPunkte(p) }; NZ_TEXT.set(s, x); return s;
}).filter(Boolean);
// Notizen von vor 7.55 bekommen Kennungen aus Platz und Inhalt: Jedes Lesen ergibt dieselben, auch bevor sie zum ersten Mal gespeichert sind
const notizAlt = (l) => l.filter((s) => s && Array.isArray(s.p) && s.p.length > 1).map((s, n) => {
  if (s.i) return s;
  let x = 5381; for (const v of s.p) x = ((x * 33) ^ v) >>> 0;
  return { ...s, i: "0" + n.toString(36).padStart(4, "0") + x.toString(36) };
});
// Wie weit ein Strich nach unten reicht. Ab dem Ansetzen zählt nur ein kurzes Stück, sonst verlängert ein Ausrutscher unter den Rand die Seite.
function notizTiefe(s) { let t = NZ_TIEFE.get(s); if (t === undefined) { t = 0; for (let i = 1; i < s.p.length; i += 2) if (s.p[i] > t) t = s.p[i]; NZ_TIEFE.set(s, (t = Math.min(t, s.p[1] + 300))); } return t; }

/* Auf dem Gerät */
const notizWegKey = (key) => "kt-notizweg|" + key.slice("kt-notiz|".length);
const notizOffen = () => ls.get("kt-notizoffen", {});
const notizAblegen = (key, text) => (text ? ls.set(key, text) : ls.del(key));
// Jede Änderung auf diesem Gerät. weg: Kennungen gelöschter Striche; sie stehen zuerst, damit ein Abbruch dazwischen nichts wiederbringt.
function notizSichern(key, striche, weg) {
  if (weg && weg.length) ls.set(notizWegKey(key), [...ls.get(notizWegKey(key), []), ...weg]);
  notizAblegen(key, stricheText(striche));
  ls.set("kt-notizoffen", { ...notizOffen(), [key]: notizNeueId() }); // die Marke zeigt, ob während des Hochladens etwas dazukam
  notizBald(); notizStandZeigen();
}
// Stand aus dem Konto dazunehmen. Gibt zurück, ob sich auf dem Gerät etwas geändert hat.
function notizDazu(key, text, weg, worte) {
  if (worte) {
    const [, mid, nr, k] = key.split("|"), merk = "kt-seiten|" + mid + "|" + nr, l = ls.get(merk, []);
    if (k && Array.isArray(l) && !l.some((x) => x.k === k)) ls.set(merk, [...l, { k, w: worte.split(" ") }]);
  }
  const da = ls.get(key, ""), tot = new Set([...weg, ...ls.get(notizWegKey(key), [])]);
  let neu = text;
  if (da.length || tot.size) {
    const je = new Map(); for (const s of [...textZuStriche(text), ...notizStriche(key)]) if (!tot.has(s.i)) je.set(s.i, s);
    neu = stricheText([...je.values()].sort((a, b) => (a.i < b.i ? -1 : a.i > b.i ? 1 : 0)));
  }
  if (neu === da) return false;
  if (neu || da.length) notizAblegen(key, neu);
  return !!(neu || da.length);
}
function notizStand() {
  if (!S.notizen) return "Nur auf diesem Gerät gespeichert.";
  if (!Object.keys(notizOffen()).length) return "Auch in deinem Konto gesichert.";
  return navigator.onLine === false || NOTIZ_KONTO.fehler ? "Kommt in dein Konto, sobald es wieder erreichbar ist." : "Wird in deinem Konto gesichert …";
}
function notizStandZeigen() { const el = $app.querySelector('[data-k="notiz-stand"]'), t = notizStand(); if (el && el.textContent !== t) el.textContent = t; }
function notizNeuZeigen(keys) {
  let offen = false;
  for (const f of NOTIZ_FLAECHEN) if (!f.an()) NOTIZ_FLAECHEN.delete(f); else if (f.keys.some((k) => keys.has(k))) f.neu();
  if (keys.size && !NOTIZ.an && ["recap", "folien"].includes((S.ansicht || {}).name)) offen = true;
  if (offen) renderWennRuhig(); // Hinweis über dem Text und Zuordnung zu den Folien
}
addEventListener("storage", (e) => { if (e.key && e.key.startsWith("kt-notiz|")) notizNeuZeigen(new Set([e.key])); });

/* Im Konto */
function notizZugriff(fb, uid) {
  const { collection, doc, query, where, orderBy, limit, getDocsFromServer, runTransaction, serverTimestamp, Timestamp } = fb.fsM, pfad = ["nutzer", uid, "daten"];
  const liste = (t) => (t ? String(t).split(",") : []);
  return {
    // Geändertes seit „stand“ ([Sekunden, Nanosekunden]), Ältestes zuerst
    neue: async (stand, n) => (await getDocsFromServer(query(collection(fb.db, ...pfad), where("nt", ">", new Timestamp(...stand)), orderBy("nt"), limit(n)))).docs
      .map((d) => d.data()).map((d) => ({ k: d.k, d: d.d || "", w: liste(d.w), t: d.t || "", nt: [d.nt.seconds, d.nt.nanoseconds] })),
    // Eine Seite zusammenführen. Ein Dokument fasst 1 MB: Wird es zu voll, geht es im nächsten Teil weiter.
    seite: (key, striche, weg, worte) => runTransaction(fb.db, async (tx) => {
      const ort = (n) => doc(fb.db, ...pfad, "z-notiz|" + key.slice("kt-notiz|".length) + (n ? "~" + n : "")), teile = [];
      for (let n = 0; ; n++) {
        const s = await tx.get(ort(n)), d = s.exists() ? s.data() : null;
        teile.push({ l: textZuStriche(d && d.d), w: liste(d && d.w), t: (d && d.t) || "", anders: false });
        if (!d || !d.mehr) break;
      }
      const tot = new Set(teile.flatMap((x) => x.w)), dazu = weg.filter((i) => !tot.has(i)), da = new Set(teile.flatMap((x) => x.l.map((s) => s.i)));
      if (dazu.length) { teile[0].w = [...teile[0].w, ...new Set(dazu)]; teile[0].anders = true; dazu.forEach((i) => tot.add(i)); }
      if (worte && teile[0].t !== worte) { teile[0].t = teile[0].t || worte; if (teile[0].t === worte) teile[0].anders = true; }
      for (const x of teile) { const l = x.l.filter((s) => !tot.has(s.i)); if (l.length !== x.l.length) { x.l = l; x.anders = true; } }
      let letzter = teile[teile.length - 1], voll = stricheText(letzter.l).length;
      for (const s of striche) {
        if (da.has(s.i) || tot.has(s.i)) continue;
        const n = strichText(s).length + 1;
        if (letzter.l.length && voll + n > NOTIZ_KONTO.teil) { letzter.anders = true; teile.push((letzter = { l: [], w: [], t: "" })); voll = 0; }
        letzter.l.push(s); letzter.anders = true; voll += n;
      }
      const leer = !teile.some((x) => x.l.length || x.w.length);
      if (!leer) teile.forEach((x, n) => { if (x.anders) tx.set(ort(n), { k: key, d: stricheText(x.l), w: x.w.join(","), t: x.t, mehr: n < teile.length - 1, nt: serverTimestamp() }); });
      return { d: teile.map((x) => stricheText(x.l)).filter(Boolean).join(";"), w: [...tot] };
    }),
  };
}
// Wem gehören die Notizen auf diesem Gerät? Meldet sich jemand anderes an, werden sie weggelegt und kommen mit der richtigen Person zurück.
// Beim ersten Mal nach 7.55 wird alles Vorhandene zum Hochladen vorgemerkt.
function notizKonto(vorher, uid) {
  const wem = ls.get("kt-notizkonto", null) || vorher || uid, NAMEN = /^kt-(notiz\||notizweg\||notizoffen$|notizstand$)/;
  if (wem !== uid) {
    const zieh = (von, nach) => { const v = ls.get(von, null); if (v != null) ls.set(nach, v); ls.del(von); };
    for (const k of ls.keys()) if (NAMEN.test(k)) zieh(k, "kt-notizalt|" + wem + "|" + k);
    const mein = "kt-notizalt|" + uid + "|";
    for (const k of ls.keys()) if (k.startsWith(mein)) zieh(k, k.slice(mein.length));
  }
  if (ls.get("kt-notizkonto", null) === uid) return;
  const offen = notizOffen(); let geaendert = false;
  if (!ls.get("kt-notizstand", null)) for (const k of ls.keys()) if (k.startsWith("kt-notiz|") && notizDa(k) && !offen[k]) {
    const l = notizStriche(k);
    // Zusammenfassung: die Breite dieses Bildschirms mitgeben, damit ein anderes Gerät die Notizen an der richtigen Zeile zeigt
    if (k.split("|").length === 3 && l.some((s) => !s.w)) notizAblegen(k, stricheText(l.map((s) => (s.w ? s : { ...s, w: notizBreite() }))));
    offen[k] = notizNeueId(); geaendert = true;
  }
  if (geaendert) ls.set("kt-notizoffen", offen);
  ls.set("kt-notizkonto", uid);
}
async function notizLauf() {
  const N = S.notizen, K = NOTIZ_KONTO, neu = new Set(), weiter = () => S.notizen === N;
  if (!N || navigator.onLine === false) return;
  clearTimeout(K.uhr); K.uhr = 0; K.seit = 0;
  try {
    if (Date.now() - K.geholt > 55000) {
      K.geholt = Date.now();
      for (let voll = true; voll;) {
        let l = await mitFrist(N.neue(ls.get("kt-notizstand", [0, 0]), K.holen), 30000); if (!weiter()) return;
        voll = l.length === K.holen;
        const zuletzt = (x) => x.nt.join() === l[l.length - 1].nt.join();
        if (voll && !l.every(zuletzt)) l = l.filter((x) => !zuletzt(x)); // Teile einer Seite haben dieselbe Zeit und dürfen nicht getrennt werden
        for (const x of l) if (/^kt-notiz\|/.test(x.k) && notizDazu(x.k, x.d, x.w, x.t)) neu.add(x.k);
        if (l.length) ls.set("kt-notizstand", l[l.length - 1].nt);
      }
    }
    for (const key of Object.keys(notizOffen())) {
      const marke = notizOffen()[key], weg = ls.get(notizWegKey(key), []), [, mid, nr, k] = key.split("|");
      const seite = k && ls.get("kt-seiten|" + mid + "|" + nr, []).find((x) => x.k === k);
      const r = await mitFrist(N.seite(key, notizStriche(key), weg, seite ? seite.w.join(" ") : ""), 30000); if (!weiter()) return;
      if (notizDazu(key, r.d, r.w)) neu.add(key);
      const im = new Set(weg), rest = ls.get(notizWegKey(key), []).filter((i) => !im.has(i)); if (rest.length) ls.set(notizWegKey(key), rest); else ls.del(notizWegKey(key));
      const offen = notizOffen(); if (offen[key] === marke) { delete offen[key]; ls.set("kt-notizoffen", offen); }
    }
    K.fehler = null;
  } catch (e) {
    K.fehler = (e && e.code) || "unbekannt"; K.geholt = 0; // beim nächsten Mal zuerst wieder lesen
    clearTimeout(K.uhr); K.uhr = setTimeout(notizAbgleich, ohneNetz(e) ? 60000 : 600000);
  } finally { if (neu.size) notizNeuZeigen(neu); notizStandZeigen(); }
}
// Immer nur ein Lauf zur Zeit
function notizAbgleich() {
  const K = NOTIZ_KONTO;
  if (K.laeuft) { K.nochmal = true; return K.laeuft; }
  return (K.laeuft = notizLauf().finally(() => { K.laeuft = null; if (K.nochmal) { K.nochmal = false; if (!K.fehler) return notizAbgleich(); } }));
}
// Beim Schreiben nicht dauernd: zehn Sekunden nach dem letzten Strich, spätestens nach 45 Sekunden, sofort beim Verlassen der App
function notizBald() {
  const K = NOTIZ_KONTO; if (!S.notizen || (K.fehler && K.uhr)) return; // nach einem Fehler läuft schon eine Uhr
  if (!K.seit) K.seit = Date.now();
  clearTimeout(K.uhr); K.uhr = setTimeout(notizAbgleich, Math.max(0, Math.min(10000, K.seit + 45000 - Date.now())));
}
// Beim Öffnen von Notizen nachsehen, ob es Neues gibt (höchstens einmal in der Minute, auch wenn oft neu gezeichnet wird)
function notizAuffrischen() { if (S.notizen && !NOTIZ_KONTO.laeuft && !NOTIZ_KONTO.fehler && Date.now() - NOTIZ_KONTO.geholt > 55000) notizAbgleich(); }
setInterval(() => { if (document.visibilityState === "visible" && !NOTIZ.an && [...NOTIZ_FLAECHEN].some((f) => f.an())) notizAuffrischen(); }, 60000);
document.addEventListener("visibilitychange", () => { if (S.notizen && (document.visibilityState === "visible" ? Date.now() - NOTIZ_KONTO.geholt > 55000 : Object.keys(notizOffen()).length)) notizAbgleich(); });
addEventListener("online", () => { NOTIZ_KONTO.geholt = 0; notizAbgleich(); });
