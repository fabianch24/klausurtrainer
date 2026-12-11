/* ---------- Fokus-Runde (ab 5.89) ----------
   25 Minuten am Stück lernen, dann 5 Minuten Pause (Pomodoro, wie in Forest oder Focus To-Do).
   Eine kleine Uhr unten rechts läuft über alle Seiten und Lektionen mit; das Ende wird mit Konfetti gefeiert.
   Der Stand liegt nur in diesem Browser (kt-fokus), die geschafften Runden pro Tag in kt-fokus-runden. */
const FOKUS_MIN = 25, PAUSE_MIN = 5;
let fokusUhr = null;

function fokusStand() { const f = ls.get("kt-fokus", null); return f && f.ende ? f : null; }
function fokusRundenHeute() { return (ls.get("kt-fokus-runden", {}) || {})[heuteKey()] || 0; }
function fokusStart(art = "fokus") {
  const min = art === "pause" ? PAUSE_MIN : FOKUS_MIN;
  ls.set("kt-fokus", { art, start: jetzt(), ende: jetzt() + min * 60000 });
  toast(art === "pause" ? "Pause: " + PAUSE_MIN + " Minuten" : "Fokus läuft: " + FOKUS_MIN + " Minuten");
  fokusTick(); render();
}
function fokusEnde(fertig) {
  const f = fokusStand(); ls.set("kt-fokus", null);
  if (fertig && f && f.art === "fokus") {
    const r = ls.get("kt-fokus-runden", {}) || {}; r[heuteKey()] = (r[heuteKey()] || 0) + 1;
    // nur die letzten 60 Tage behalten
    const keys = Object.keys(r).sort(); while (keys.length > 60) delete r[keys.shift()];
    ls.set("kt-fokus-runden", r);
    konfetti(); ton("fertig");
    S.fokusPause = true; // bietet die Pause an
  } else if (fertig) { ton("klick"); toast("Pause vorbei. Weiter geht's!"); }
  fokusTick(); render();
}
function fokusZeit(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return pad(Math.floor(s / 60)) + ":" + pad(s % 60); }
function fokusTick() {
  const f = fokusStand();
  let el = document.getElementById("fokus-uhr");
  if (!f) { if (el) el.remove(); clearInterval(fokusUhr); fokusUhr = null; return; }
  const rest = f.ende - jetzt();
  if (rest <= 0) { fokusEnde(true); return; }
  if (!el) {
    el = h("div", { id: "fokus-uhr", class: "fokus-uhr", "data-k": "fokus-uhr", role: "timer" },
      ic("uhr"), h("span", { class: "fokus-zeit" }),
      h("button", { type: "button", class: "fokus-weg", "data-k": "fokus-stopp", "aria-label": "Fokus-Runde beenden", onclick: () => fokusEnde(false) }, ic("x")));
    $lage.append(el);
  }
  el.classList.toggle("pause", f.art === "pause");
  el.querySelector(".fokus-zeit").textContent = (f.art === "pause" ? "Pause " : "Fokus ") + fokusZeit(rest);
  if (!fokusUhr) fokusUhr = setInterval(fokusTick, 1000);
}
// Nach dem Ende einer Runde: Karte auf der Startseite bietet die Pause an
function fokusPauseKarte() {
  const f = fokusStand(), n = fokusRundenHeute();
  if (!S.fokusPause || f) return null;
  return h("section", { class: "blatt fokus-karte fertig", "data-k": "fokus-fertig" },
    h("div", { class: "stapel", style: "gap:3px;flex:1;min-width:0" }, h("strong", null, FOKUS_MIN + " Minuten geschafft!"),
      h("span", { class: "klein leise" }, "Heute " + mehrzahl(n, "Fokus-Runde", "Fokus-Runden") + ". Gönn dir kurz Pause.")),
    h("div", { class: "zeile", style: "gap:6px;flex-wrap:wrap;justify-content:flex-end" },
      knopf(PAUSE_MIN + " Min Pause", () => { S.fokusPause = false; fokusStart("pause"); }, "fokus-pause", "klein"),
      knopf("Weiter", () => { S.fokusPause = false; fokusStart(); }, "fokus-weiter", "klein zweit")));
}
// Knopf neben „Im Stoff suchen“
function fokusKnopf() {
  if (fokusStand()) return null;
  const n = fokusRundenHeute();
  return h("button", { class: "such-knopf", "data-k": "fokus-start", onclick: () => fokusStart(), title: FOKUS_MIN + " Minuten am Stück lernen" },
    ic("uhr"), "Fokus " + FOKUS_MIN + (n ? " · " + n + "×" : ""));
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) fokusTick(); });
setTimeout(fokusTick, 1200); // nach dem ersten Zeichnen der App
if (window.__kt_test) window.__ktFokus = { fokusTick, fokusRundenHeute }; // nur für Tests (tests/fokus_test.js)
