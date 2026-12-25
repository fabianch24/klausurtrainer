/* ---------- „Folie für Folie“: die Originalfolien zum Mitschreiben (ab 6.48, ab 6.50 ohne nachgeschriebenen Text) ---------- */
// Fabian (22.12.2026): „kann ich bei folie für folie die richtigen folien aus dem pdfs haben?“ Die Folien sind Material der Lehrenden und kommen
// deshalb NICHT in die Website oder ins Repo: Die App holt die PDF über das Google-Skript aus Fabians Drive (nur sein Konto, wie „Mein Tag“),
// merkt sie auf dem Gerät (Cache „folien-pdf“) und zeichnet die Seiten selbst mit pdf.js. Folie n = Seite n (so liest auch neu.mjs die Folien).
const PDFJS_VERSION = "4.10.38"; // muss zu PDFJS_VERSION in website.py passen
const FOLIENBILD = { vorl: new Map(), schlange: Promise.resolve(), lib: null };
const folienBildMoeglich = (v) => !!(v.pdf && v.pdf.length && tagSichtbar());

async function pdfjs() {
  if (!FOLIENBILD.lib) FOLIENBILD.lib = import(new URL("pdfjs/" + PDFJS_VERSION + "/pdf.min.mjs", location.href).href).then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs/" + PDFJS_VERSION + "/pdf.worker.min.mjs", location.href).href; return lib;
  }).catch((e) => { FOLIENBILD.lib = null; throw { meldung: "Die Folienanzeige ließ sich nicht laden. Bist du online?" }; });
  return FOLIENBILD.lib;
}
// Neueste Fassung (ab 6.50, Fabian: „es soll immer die neueste Fassung da sein“): Moodle (Google-Skript) und OLAT (GitHub-Ablauf) legen neue
// Fassungen selbst in Drive ab. Die App fragt Drive nach Datei und Änderungszeit („suche“) und lädt neu, wenn sich etwas geändert hat.
// Ab 7.38: Ersetzt jemand eine Datei in Moodle, legt das Google-Skript sie als „Name (2).pdf“ daneben. Das ist dieselbe Datei in neuer Fassung.
const folienName = (n) => String(n).replace(/ \(neue Fassung\)| \(\d{1,2}\)(?=\.pdf$)/gi, "");
async function folienNeueste(d) {
  const q = (/^\d{1,2}\.\s*(Vorlesung|Übung)/i.exec(d.name) || [folienName(d.name).replace(/\.pdf$/i, "")])[0];
  const j = await brueckeRuf({ was: "suche", q });
  const gleich = (n) => folienName(n) === folienName(d.name);
  // nur Treffer aus dem Fach dieser Vorlesung: „01. Vorlesung – Einführung.pdf“ gibt es zweimal
  const imFach = (x) => !d.ordner || String(x.pfad || "").split(" › ").includes(d.ordner);
  const t = (j.treffer || []).filter((x) => gleich(x.name) && imFach(x)).sort((a, b) => String(b.zeit).localeCompare(String(a.zeit)));
  const id = t.length && (/\/d\/([\w-]+)/.exec(t[0].url) || [])[1];
  return id ? { id, stand: id + "|" + t[0].zeit } : null;
}
const folienAdresse = (d) => new URL("folien-pdf/" + encodeURIComponent(d.id), location.href).href;
async function folienGemerkt(d) {
  try { const x = await (await caches.open("folien-pdf")).match(folienAdresse(d)); return x ? { bytes: new Uint8Array(await x.arrayBuffer()), stand: x.headers.get("X-Stand") || "" } : null; }
  catch (e) { return null; }
}
async function folienHolen(d, neu) {
  const j = await brueckeRuf({ was: "folien-pdf", id: neu ? neu.id : d.id }, 180000);
  const roh = atob(j.daten), bytes = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
  try { await (await caches.open("folien-pdf")).put(folienAdresse(d), new Response(bytes.slice(), { headers: { "Content-Type": "application/pdf", "X-Stand": neu ? neu.stand : "" } })); }
  catch (e) { /* Speicher voll: dann jedes Mal neu */ }
  return bytes;
}
async function folienSeiten(bytes) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: bytes, isEvalSupported: false }).promise, seiten = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const s = await doc.getPage(n), g = s.getViewport({ scale: 1 });
    seiten.push({ seite: s, breite: g.width, hoehe: g.height, text: (await s.getTextContent()).items.map((i) => i.str).join(" "), url: null, laeuft: null });
  }
  return seiten;
}
// Alle PDFs einer Vorlesung hintereinander (selten zwei). Erst das Gemerkte zeigen, dann nach einer neueren Fassung fragen.
async function folienLaden(v, z) {
  const zeigen = (teile) => { z.seiten = teile.flat(); z.status = "da"; renderWennRuhig(); };
  try {
    const gemerkt = await Promise.all(v.pdf.map(folienGemerkt));
    let teile = null;
    if (gemerkt.every(Boolean)) { teile = await Promise.all(gemerkt.map((g) => folienSeiten(g.bytes.slice()))); zeigen(teile); }
    let neu = false;
    const frisch = [];
    for (let i = 0; i < v.pdf.length; i++) {
      let n = null;
      try { n = await folienNeueste(v.pdf[i]); } catch (e) { /* offline oder Suche gestört: beim Gemerkten bleiben */ }
      if (gemerkt[i] && (!n || n.stand === gemerkt[i].stand)) { frisch.push(teile ? teile[i] : await folienSeiten(gemerkt[i].bytes)); continue; }
      try { frisch.push(await folienSeiten(await folienHolen(v.pdf[i], n))); neu = true; }
      catch (e) { if (!gemerkt[i]) throw e; frisch.push(teile ? teile[i] : await folienSeiten(gemerkt[i].bytes)); }
    }
    if (neu || !teile) zeigen(frisch);
  } catch (e) { if (z.status !== "da") { z.status = "fehler"; z.meldung = (e && e.meldung) || "Die PDF ließ sich nicht öffnen."; renderWennRuhig(); } }
}
function folienStand(v) {
  const key = v.pdf.map((d) => d.id).join("|");
  let z = FOLIENBILD.vorl.get(key);
  // nach einer Stunde neu prüfen (die App bleibt auf dem Handy oft tagelang offen)
  if (!z || (z.status === "da" && jetzt() - z.zeit > 36e5)) { z = { status: "laedt", seiten: [], meldung: "", zeit: jetzt() }; FOLIENBILD.vorl.set(key, z); folienLaden(v, z); }
  return z;
}
// Eine Seite nach der anderen zeichnen (spart Speicher auf dem Handy), als JPEG merken
function folienSeiteBild(x) {
  if (x.url) return Promise.resolve(x.url);
  if (!x.laeuft) x.laeuft = (FOLIENBILD.schlange = FOLIENBILD.schlange.catch(() => null).then(async () => {
    const g = x.seite.getViewport({ scale: Math.min(1400 / x.breite, 4) }), c = document.createElement("canvas");
    c.width = Math.round(g.width); c.height = Math.round(g.height);
    await x.seite.render({ canvasContext: c.getContext("2d"), viewport: g }).promise;
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    c.width = c.height = 0;
    x.url = URL.createObjectURL(blob); return x.url;
  })).catch((e) => { x.laeuft = null; throw e; });
  return x.laeuft;
}
function folieGross(url, nr) {
  const zu = () => { ov.remove(); document.removeEventListener("keydown", taste); };
  const taste = (e) => { if (e.key === "Escape") zu(); };
  const ov = h("div", { class: "folie-gross", "data-k": "folie-gross", role: "dialog", "aria-label": "Folie " + nr, onclick: zu }, h("img", { src: url, alt: "Folie " + nr }),
    h("button", { type: "button", class: "knopf klein zweit", "data-k": "folie-gross-zu" }, "Schließen"));
  document.addEventListener("keydown", taste); document.body.appendChild(ov);
}
function folieBild(x, nr) {
  if (x.rahmen && x.rahmenNr === nr) return x.rahmen; // beim Neuzeichnen dasselbe Bild weiterbenutzen, sonst blitzt es weiß auf (ab 7.2)
  const img = h("img", { alt: "Folie " + nr, "data-k": "folie-bild-" + nr, onclick: () => { if (x.url) folieGross(x.url, nr); } });
  const rahmen = h("div", { class: "folie-bild", style: "aspect-ratio:" + x.breite + "/" + x.hoehe }, img);
  const zeige = () => folienSeiteBild(x).then((url) => { img.src = url; }).catch(() => { x.rahmen = null; rahmen.textContent = "Diese Folie ließ sich nicht zeichnen."; });
  if (x.url) img.src = x.url;
  else if (window.IntersectionObserver) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); zeige(); } }, { rootMargin: "800px" }); io.observe(rahmen); }
  else zeige();
  x.rahmen = rahmen; x.rahmenNr = nr; return rahmen;
}
/* Notizen je Folie: Schlüssel aus dem Text der Seite, nicht aus der Nummer. So bleiben sie an ihrer Folie, wenn eine neue Fassung Seiten einfügt.
   Wurde der Text einer beschriebenen Folie geändert, erscheinen ihre Notizen auf der ähnlichsten Seite. Ab 7.54 werden sie dafür nicht mehr umgelagert:
   Zwei Geräte mit verschiedenen Fassungen würden sie sich sonst gegenseitig wegnehmen. Der Schlüssel bleibt, nur die Anzeige sucht die passende Seite. */
const folienWorte = (s) => (String(s).normalize("NFKC").toLowerCase().match(/[a-zäöüß0-9]{4,}/g) || []).slice(0, 60);
function folienSchluessel(seiten) {
  const zaehler = {};
  return seiten.map((x) => {
    let n = 5381; const t = x.text.normalize("NFKC").replace(/\s+/g, "");
    for (let i = 0; i < t.length; i++) n = ((n * 33) ^ t.charCodeAt(i)) >>> 0;
    zaehler[n] = (zaehler[n] || 0) + 1;
    return "s" + n.toString(36) + "-" + zaehler[n];
  });
}
// Gibt je Seite die Schlüssel zurück, deren Notizen dort erscheinen. Auf den ersten kommt neu Geschriebenes.
// „kt-seiten“ merkt sich zu jedem Schlüssel die Wörter der Seite, der Abgleich im Konto bringt sie für Seiten mit, die nur ein anderes Gerät kannte.
function folienNotizenZuordnen(mid, nr, seiten, keys) {
  const merk = "kt-seiten|" + mid + "|" + nr, alt = ls.get(merk, []), worte = seiten.map((x) => folienWorte(x.text)), belegt = keys.map((k) => notizDa(notizKey(mid, nr, k)));
  const ohne = (Array.isArray(alt) ? alt : []).filter((a) => !keys.includes(a.k) && notizDa(notizKey(mid, nr, a.k))), je = keys.map(() => []);
  const paare = ohne.flatMap((a) => { const w = new Set(a.w); return worte.map((n, i) => ({ a, i, q: n.filter((y) => w.has(y)).length / Math.max(w.size, n.length, 1) })); });
  const fertig = new Set();
  // Seiten mit eigenen Notizen nur, wenn es deutlich dieselbe Folie ist
  for (const { a, i, q } of paare.sort((x, y) => y.q - x.q)) if (q > (belegt[i] || je[i].length ? 0.8 : 0.5) && !fertig.has(a)) { fertig.add(a); je[i].push(a.k); }
  ls.set(merk, keys.map((k, i) => ({ k, w: worte[i] })).concat(ohne));
  return keys.map((k, i) => (belegt[i] || !je[i].length ? [k, ...je[i]] : [...je[i], k]));
}
// Das Blatt „Folie für Folie“: jede Seite der PDF mit Platz zum Schreiben darunter
function folienBlatt(p, mid, nr, v) {
  const z = folienStand(v);
  if (z.status === "laedt") return h("p", { class: "klein leise", "data-k": "folienbild-laedt", role: "status" }, "Folien werden geladen …");
  if (z.status === "fehler") return h("p", { class: "klein fehler", "data-k": "folienbild-fehler", role: "alert" }, z.meldung + " ",
    h("button", { type: "button", class: "text-knopf", "data-k": "folienbild-neu", onclick: () => { FOLIENBILD.vorl.delete(v.pdf.map((d) => d.id).join("|")); render(); } }, "Nochmal versuchen"));
  const keys = folienNotizenZuordnen(mid, nr, z.seiten, folienSchluessel(z.seiten));
  return h("article", { class: "blatt mitlesen " + fachKlasse(p), "data-k": "mitlesen" }, z.seiten.map((x, i) => h("section", { class: "folie-eintrag", "data-k": "folie-" + (i + 1) },
    h("div", { class: "folie-kopf" }, h("span", { class: "folie-nr" }, "Folie " + (i + 1))),
    notizFlaeche(mid, nr, h("div", null, folieBild(x, i + 1), h("div", { class: "folie-schreibraum", "aria-hidden": "true" })), keys[i][0], keys[i].slice(1)))));
}

/* ---------- Neue Vorlesungen: Folien da, Lerneinheit noch nicht (ab 6.50, Fabian: „dass die originalen Folien immer zur Vorlesung selbst erscheinen“) ---------- */
const FOLIEN_ORDNER = { "bwa-sb1": "BW-A Sb1", "bwa-sb2": "BW-A Sb2", "fd1-lit": "FD1 Literaturdidaktik", "fw1-spr": "FW1 Sprachwissenschaft", "g1-ari": "G1 Arithmetik" };
const folienNeu = () => ls.get("kt-folienneu", {});
function folienMerken(mid, nr, dateien) { const n = folienNeu(); n[mid + "|" + nr] = dateien; ls.set("kt-folienneu", n); }
const folienDatei = (t) => ({ id: (/\/d\/([\w-]+)/.exec(t.url) || [])[1], name: t.name });
// Je Datei nur die neueste Fassung
const folienFrischeste = (l) => Object.values([...l].sort((a, b) => String(a.zeit).localeCompare(String(b.zeit))).reduce((o, t) => (o[folienName(t.name)] = t, o), {}));
// Ab 7.38: Ganz neue Folien heißen noch wie in Moodle oder OLAT („EV11_Semantik.pdf“), umbenannt werden sie erst später. Damit sie trotzdem
// gleich zur Vorlesung da sind, liest die App auch die Liste der zuletzt abgelegten Dateien (Nummer aus dem Namen, wie neu.mjs).
function folienNummer(name) {
  if (!/\.pdf$/i.test(name) || /(^|[^a-zäöü])tut(orium|orien)?([^a-zäöü]|$)|aufgabe(?!n?orient)|abgabe|übung|uebung|üb\d|selbst|lösung|loesung|vorlage|protokoll|klausur|handout|literatur|\(zu /i.test(name)) return null;
  for (const m of [/(?:^|[^a-z])ev\s?(\d{1,2})(?!\d)/i, /sitzung\s*(\d{1,2})(?!\d)/i, /(\d{1,2})\.?\s*vorlesung/i, /vorlesung\s*(\d{1,2})(?!\d)/i, /(?:^|[_\s-])v(\d{1,2})(?=[_\s.-]|$)/i, /^(\d{1,2})(?=[\s._-])/]) {
    const t = m.exec(name); if (t && +t[1] >= 1 && +t[1] <= 40) return +t[1];
  }
  return null;
}
const folienLetzte = (mid) => Math.max(0, ...(S.einheiten[mid] || []).filter((E) => E.v && E.v.pdf && E.v.pdf.length).map((E) => E.nr));
function folienAusEingang(m, fach) {
  const letzte = folienLetzte(m.id), je = {};
  for (const x of (S.tag.daten && Array.isArray(S.tag.daten.eingang) ? S.tag.daten.eingang : [])) {
    const nr = x.fach === fach && folienNummer(x.name);
    if (nr && nr > letzte && nr <= letzte + 3) (je[nr] = je[nr] || []).push(x);
  }
  for (const nr in je) {
    const alt = folienNeu()[m.id + "|" + nr];
    if (alt && alt.some((d) => /^\d{1,2}\.\s*Vorlesung/i.test(d.name))) continue; // die einsortierte Fassung gilt
    const da = folienFrischeste(je[nr]).map(folienDatei).filter((d) => d.id);
    if (da.length && JSON.stringify(alt) !== JSON.stringify(da)) folienMerken(m.id, Number(nr), da);
  }
}
// Fragt Drive nach den zwei nächsten Nummern nach der letzten Lerneinheit (höchstens alle 2 Minuten)
function folienNeueSuchen(p) {
  FOLIENBILD.gesucht = FOLIENBILD.gesucht || {};
  for (const m of modsVon(p)) {
    const fach = FOLIEN_ORDNER[m.id];
    if (!fach || jetzt() - (FOLIENBILD.gesucht[m.id] || 0) < 120000) continue;
    FOLIENBILD.gesucht[m.id] = jetzt();
    const letzte = folienLetzte(m.id);
    for (const nr of [letzte + 1, letzte + 2]) planSucheRoh(String(nr).padStart(2, "0") + ". Vorlesung").frisch.then((l) => {
      const da = folienFrischeste(planFilter(l, "Studium › " + fach + " › Vorlesungen", nr)).map(folienDatei).filter((d) => d.id);
      if (da.length && JSON.stringify(folienNeu()[m.id + "|" + nr]) !== JSON.stringify(da)) { folienMerken(m.id, nr, da); renderWennRuhig(); }
    }).catch(() => {});
  }
}
function folienNeueKarte(p) {
  if (!tagSichtbar()) return null;
  if (jetzt() - (FOLIENBILD.tag || 0) > 18e5) { FOLIENBILD.tag = jetzt(); tagFrisch(10); } // gebremst: ohne Netz zeichnet jeder Fehlschlag neu
  for (const m of modsVon(p)) if (FOLIEN_ORDNER[m.id]) folienAusEingang(m, FOLIEN_ORDNER[m.id]);
  folienNeueSuchen(p);
  const n = folienNeu(), neue = [];
  for (const m of modsVon(p)) for (const key of Object.keys(n)) {
    const [mid, nr] = key.split("|");
    if (mid === m.id && !(S.einheiten[m.id] || []).some((E) => E.nr === Number(nr) && E.v && E.v.pdf && E.v.pdf.length)) neue.push({ m, nr: Number(nr) });
  }
  if (!neue.length) return null;
  return h("div", { class: fachKlasse(p), "data-k": "folien-neu" }, liste(neue.sort((a, b) => a.nr - b.nr).map(({ m, nr }) =>
    zeile({ ic: "heft", farbe: "gold", t: (modsVon(p).length > 1 ? m.kurz + " · " : "") + "Vorlesung " + nr, sub: "Neue Folien zum Mitschreiben", k: "folien-neu-" + m.id + "-" + nr, los: () => geh("folien", { pid: p.id, mid: m.id, nr }) }))));
}
function viewFolien(p, m, nr) {
  const E = (S.einheiten[m.id] || []).find((x) => x.nr === nr), pdf = (E && E.v && E.v.pdf && E.v.pdf.length && E.v.pdf) || folienNeu()[m.id + "|" + nr];
  if (!pdf || !tagSichtbar()) return viewPruefung(p);
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel " + fachKlasse(p) }, h("span", { class: "label" }, teilName(m) + " · Vorlesung " + nr + " · Folie für Folie"), h("h1", null, pdf[0].name.replace(/^\d+\.\s*Vorlesung\s*[–-]\s*/i, "").replace(/\.pdf$/i, ""))),
    notizLeiste(m.id, nr, "s"), folienBlatt(p, m.id, nr, { pdf })];
}
