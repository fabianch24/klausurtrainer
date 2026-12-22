/* ---------- Originalfolien bei Folie für Folie (ab 6.48) ---------- */
// Fabian (22.12.2026): „kann ich bei folie für folie die richtigen folien aus dem pdfs haben?“ Die Folien sind Material der Lehrenden und kommen
// deshalb NICHT in die Website oder ins Repo: Die App holt die PDF über das Google-Skript aus Fabians Drive (nur sein Konto, wie „Mein Tag“),
// merkt sie auf dem Gerät (Cache „folien-pdf“) und zeichnet die Seiten selbst mit pdf.js. Folie n = Seite n (so liest auch neu.mjs die Folien).
const PDFJS_VERSION = "4.10.38"; // muss zu PDFJS_VERSION in website.py passen
const FOLIENBILD = { vorl: new Map(), schlange: Promise.resolve(), lib: null };
const folienBildMoeglich = (v) => !!(v.pdf && v.pdf.length && tagSichtbar());
const folienBildAn = (v) => folienBildMoeglich(v) && S.opt.folienbild !== false;

async function pdfjs() {
  if (!FOLIENBILD.lib) FOLIENBILD.lib = import(new URL("pdfjs/" + PDFJS_VERSION + "/pdf.min.mjs", location.href).href).then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs/" + PDFJS_VERSION + "/pdf.worker.min.mjs", location.href).href; return lib;
  }).catch((e) => { FOLIENBILD.lib = null; throw { meldung: "Die Folienanzeige ließ sich nicht laden. Bist du online?" }; });
  return FOLIENBILD.lib;
}
async function folienPdfBytes(d) {
  const adresse = new URL("folien-pdf/" + encodeURIComponent(d.id), location.href).href;
  let speicher = null;
  try { speicher = await caches.open("folien-pdf"); const x = await speicher.match(adresse); if (x) return new Uint8Array(await x.arrayBuffer()); } catch (e) { speicher = null; }
  const j = await brueckeRuf({ was: "folien-pdf", id: d.id }, 180000);
  const roh = atob(j.daten), bytes = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
  if (speicher) try { await speicher.put(adresse, new Response(bytes.slice(), { headers: { "Content-Type": "application/pdf" } })); } catch (e) { /* Speicher voll: dann jedes Mal neu */ }
  return bytes;
}
async function folienSeiten(d) {
  const lib = await pdfjs(), bytes = await folienPdfBytes(d);
  const doc = await lib.getDocument({ data: bytes, isEvalSupported: false }).promise, seiten = [];
  for (let n = 1; n <= doc.numPages; n++) { const s = await doc.getPage(n), g = s.getViewport({ scale: 1 }); seiten.push({ seite: s, breite: g.width, hoehe: g.height, url: null, laeuft: null }); }
  return seiten;
}
// Andere Fassung der PDF (Seitenzahl weicht ab, z. B. Sprachwissenschaft V1: 59 statt 51): Einträge nach ihrem Text den Seiten zuordnen.
// Reihenfolge bleibt erhalten; bei Gleichstand gewinnt die Seite nahe der erwarteten Stelle.
const folienWoerter = (s) => (String(s).normalize("NFKC").toLowerCase().match(/[a-zäöüß0-9]{4,}/g) || []).map((w) => w.slice(0, 5));
function folienZuordnen(eintraege, texte, folienzahl) {
  const seiten = texte.map((t) => new Set(folienWoerter(t))), n = seiten.length;
  let wert = new Array(n).fill(0); const woher = [];
  for (const t of eintraege) {
    const w = folienWoerter(t.titel + " " + t.punkte.join(" ")), soll = (t.bis * n) / (folienzahl || n) - 1, her = new Array(n), neu = new Array(n);
    let best = -Infinity, wo = 0;
    for (let p = 0; p < n; p++) {
      if (wert[p] > best) { best = wert[p]; wo = p; }
      const punkte = w.length ? w.filter((x) => seiten[p].has(x)).length / w.length : 0;
      her[p] = wo; neu[p] = best + punkte - (0.2 * Math.abs(p - soll)) / n;
    }
    woher.push(her); wert = neu;
  }
  let p = wert.indexOf(Math.max(...wert));
  const aus = new Array(eintraege.length);
  for (let i = eintraege.length - 1; i >= 0; i--) { aus[i] = p + 1; p = woher[i][p]; }
  return aus;
}
// Welche PDF passt: die mit genau so vielen Seiten wie die Folientexte; sonst alle hintereinander, wenn die Summe passt; sonst die erste.
async function folienLaden(v, z) {
  try {
    const alle = [];
    for (const d of v.pdf) {
      const s = await folienSeiten(d);
      if (s.length === v.folienzahl) { alle.length = 0; alle.push(s); break; }
      alle.push(s);
      if (!v.folienzahl) break;
    }
    const summe = alle.flat();
    z.seiten = alle.length > 1 && summe.length !== v.folienzahl ? alle[0] : summe;
    z.nummern = null;
    if (v.folienzahl && z.seiten.length !== v.folienzahl) {
      const texte = [];
      for (const x of z.seiten) texte.push((await x.seite.getTextContent()).items.map((i) => i.str).join(" "));
      z.nummern = folienZuordnen(v.mitlesen, texte, v.folienzahl);
    }
    z.status = "da";
  } catch (e) { z.status = "fehler"; z.meldung = (e && e.meldung) || "Die PDF ließ sich nicht öffnen."; }
  renderWennRuhig();
}
function folienStand(v) {
  const key = v.pdf.map((d) => d.id).join("|");
  let z = FOLIENBILD.vorl.get(key);
  if (!z) { z = { status: "laedt", seiten: [], meldung: "" }; FOLIENBILD.vorl.set(key, z); folienLaden(v, z); }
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
// Bild zu einem Eintrag: bei „Folie 2–3“ (schrittweise aufgebaut) die letzte Folie, sie zeigt alles
function folieBild(z, nr) {
  const x = z.seiten[nr - 1];
  if (!x) return null;
  const img = h("img", { alt: "Folie " + nr, "data-k": "folie-bild-" + nr, onclick: () => { if (x.url) folieGross(x.url, nr); } });
  const rahmen = h("div", { class: "folie-bild", style: "aspect-ratio:" + x.breite + "/" + x.hoehe }, img);
  const zeige = () => folienSeiteBild(x).then((url) => { img.src = url; }).catch(() => { rahmen.textContent = "Diese Folie ließ sich nicht zeichnen."; });
  if (x.url) img.src = x.url;
  else if (window.IntersectionObserver) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); zeige(); } }, { rootMargin: "800px" }); io.observe(rahmen); }
  else zeige();
  return rahmen;
}
function folienBildLeiste(v) {
  if (!folienBildMoeglich(v)) return null;
  const an = folienBildAn(v), z = an ? folienStand(v) : null;
  return h("div", { class: "folienbild-leiste stapel", "data-k": "folienbild-leiste" },
    h("button", { type: "button", class: "knopf klein zweit", "data-k": "folienbild", "aria-pressed": an ? "true" : "false", onclick: () => setzeOpt({ folienbild: !an }) }, ic("heft"), an ? "Originalfolien ausblenden" : "Originalfolien zeigen"),
    z && z.status === "laedt" ? h("p", { class: "mini leise", "data-k": "folienbild-laedt", role: "status" }, "Folien werden geladen …") : null,
    z && z.status === "fehler" ? h("p", { class: "mini fehler", "data-k": "folienbild-fehler", role: "alert" }, z.meldung + " ",
      h("button", { type: "button", class: "text-knopf", "data-k": "folienbild-neu", onclick: () => { FOLIENBILD.vorl.delete(v.pdf.map((d) => d.id).join("|")); render(); } }, "Nochmal versuchen")) : null,
    z && z.status === "da" && v.folienzahl && z.seiten.length !== v.folienzahl ? h("p", { class: "mini leise", "data-k": "folienbild-abweichung" }, "Die PDF in Drive ist eine andere Fassung (" + z.seiten.length + " statt " + v.folienzahl + " Seiten). Die Folien sind nach ihrem Text zugeordnet.") : null);
}
