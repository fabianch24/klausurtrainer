/* ---------- Zurückwischen mit Bewegung (ab 7.56) ----------
   Fabian (26.12.2026): Beim Zurückwischen fehlt die Animation wie bei Apple. In der App vom Home-Bildschirm zeichnet die App sie selbst:
   Die Seite folgt dem Finger, die vorige kommt darunter hervor, beim Loslassen gleitet sie fertig oder zurück.
   Dafür wird jede Seite beim Verlassen als Bild gemerkt (eine Kopie von Kopf und Inhalt, nur im Speicher). */
const WISCH_BILD = []; // je Stelle im Verlauf: die Seite, die dort liegt
let wischStill = false;
function wischKopie() {
  const teil = (el) => {
    const r = el.getBoundingClientRect(); if (!r.height) return null;
    const c = el.cloneNode(true);
    const alt = el.querySelectorAll("canvas"); // handschriftliche Notizen: cloneNode kopiert keine Zeichnung
    c.querySelectorAll("canvas").forEach((z, i) => { if (alt[i].width && alt[i].height) z.getContext("2d").drawImage(alt[i], 0, 0); });
    c.classList.remove("auftritt"); c.inert = true;
    Object.assign(c.style, { position: "absolute", top: r.top + "px", left: r.left + "px", width: r.width + "px", maxWidth: "none", minHeight: "0", margin: "0", boxSizing: "border-box" });
    return c;
  };
  const b = h("div", { class: "wisch-seite", "aria-hidden": "true" }, teil($app), teil($kopf));
  b.style.background = $himmel ? getComputedStyle($himmel).background : "var(--papier)";
  return b;
}
function wischMerken() {
  if (!EIGEN_WISCHEN) return;
  WISCH_BILD.length = wegNr;
  try { WISCH_BILD[wegNr] = { key: seiteKey(wegOben().a), bild: wischKopie() }; } catch (e) {}
}
(() => {
  const app = EIGEN_WISCHEN || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  let g = null; // laufende Geste
  const zurueckKnopf = () => document.querySelector("[data-k=zurueck]");
  const kannZurueck = () => (wegNr > 0 ? EIGEN_WISCHEN : app && !!zurueckKnopf());
  const zurueckGehen = () => {
    if (wegNr > 0) { const n = wegNr - 1; try { history.replaceState({ kt: n }, ""); } catch (e) {} return wegZeigen(n); }
    const b = zurueckKnopf(); wischStill = true; try { if (b) b.click(); } finally { wischStill = false; }
  };
  const stellen = (anteil) => {
    g.vorne.style.transform = "translate3d(" + anteil * 100 + "%,0,0)";
    g.hinten.style.transform = "translate3d(" + (anteil - 1) * 28 + "%,0,0)";
    g.hinten.style.setProperty("--dunkel", (1 - anteil) * 0.14);
  };
  const aufraeumen = () => { if (!g) return; clearTimeout(g.uhr); if (g.vorne) { g.vorne.remove(); g.hinten.remove(); document.body.classList.remove("wischt"); } g = null; };
  const anfangen = () => {
    menueZu(true);
    const unter = WISCH_BILD[wegNr - 1];
    g.vorne = wischKopie(); g.vorne.classList.add("vorne");
    g.hinten = wegNr > 0 && unter && unter.key === seiteKey(WEG[wegNr - 1].a) ? unter.bild.cloneNode(true) : h("div", { class: "wisch-seite", style: "background:var(--papier)" });
    g.hinten.classList.add("hinten");
    uebergangFertig(); document.body.append(g.hinten, g.vorne); document.body.classList.add("wischt"); stellen(0);
  };
  const loslassen = (weiter) => {
    if (!g.vorne) { g = null; return; }
    const dauer = BEWEGUNG_AUS.matches ? 0 : 280;
    g.faellt = true;
    for (const el of [g.vorne, g.hinten]) el.style.transition = "transform " + dauer + "ms var(--schieben)";
    stellen(weiter ? 1 : 0);
    g.uhr = setTimeout(() => { try { if (weiter) zurueckGehen(); } finally { aufraeumen(); } }, dauer);
  };
  document.addEventListener("touchstart", (e) => {
    if (g && g.faellt) return;
    if (g) return loslassen(false); // zweiter Finger: zurück auf Anfang
    const t = e.touches[0];
    if (e.touches.length !== 1 || t.clientX >= 28 || t.touchType === "stylus" || !kannZurueck()) return;
    g = { x0: t.clientX, y0: t.clientY, spur: [[t.clientX, Date.now()]] };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!g || g.faellt) return;
    const t = e.touches[0], dx = t.clientX - g.x0, dy = t.clientY - g.y0;
    if (!g.vorne) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > dx) { g = null; return; } // es wird gescrollt
      if (dx < 10 || dx < Math.abs(dy) * 1.3) return;
      if (wegOben().art === "blatt") { g.blatt = true; if (e.cancelable) e.preventDefault(); if (dx > 60) { g = null; zurueckGehen(); } return; } // Blatt nur schließen
      anfangen();
    }
    if (e.cancelable) e.preventDefault();
    g.spur.push([t.clientX, Date.now()]); if (g.spur.length > 5) g.spur.shift();
    g.breite = window.innerWidth; g.dx = Math.max(0, dx); stellen(Math.min(1, g.dx / g.breite));
  }, { passive: false });
  document.addEventListener("touchend", () => {
    if (!g || g.faellt) return;
    if (!g.vorne) { g = null; return; }
    const [x1, t1] = g.spur[0], [x2] = g.spur[g.spur.length - 1], tempo = (x2 - x1) / Math.max(1, Date.now() - t1); // px je ms
    loslassen(tempo > 0.35 ? g.dx > 30 : tempo > -0.2 && g.dx > g.breite * 0.45);
  }, { passive: true });
  document.addEventListener("touchcancel", () => { if (g && !g.faellt) loslassen(false); }, { passive: true });
  window.addEventListener("pagehide", aufraeumen);
})();
