/* ---------- Blitzrunde (ab 5.75) ----------
   60 Sekunden Wahr oder falsch aus den Aussagen einer Prüfung (Idee: Zeitspiele wie „Match“ bei Quizlet oder die Speed-Runden
   in Duolingo). Richtig gibt einen Punkt, ab 5 Richtigen in Folge zwei. Falsch kostet 3 Sekunden und die Serie.
   Die Runde ist ein Spiel: Richtige Antworten ändern den Lernstand nicht (unter Zeitdruck oft geraten), falsche kommen ab 7.32 beim Wiederholen
   wieder (spielFehler). Sie bringt XP (höchstens BLITZ_XP_MAX) und zeigt am Ende
   die Fehler mit Erklärung. Bestwert je Prüfung in diesem Browser (localStorage „kt-blitz“).
   Aussagen aus Vorlesungen, in denen schon eine Lektion geschafft ist; sind das unter 15, alle Aussagen der Prüfung. */
const BLITZ_S = 60, BLITZ_STRAFE = 3, BLITZ_XP_MAX = 15;
/* Falsch im Spiel (ab 7.32): Die Aufgabe steht danach bei „Wiederholen“ und im Fehlerheft. Nur, wenn sie schon einen Stand hat oder in der
   Vorlesung eine Lektion geschafft ist. Die Stufe s bleibt: Einmal richtig, und sie steht wieder so da wie vorher (plus eins). */
function spielFehler(id) {
  const alt = S.prog.fragen[id];
  if (!alt && !Object.values(S.einheiten).flat().some((E) => (E.fragen.includes(id) || E.aussagen.includes(id)) && E.lektionen.some((l) => lektFertig(E, l)))) return;
  const { w, ...e } = alt || { n: 0, r: 0, s: 0 };
  S.prog.fragen[id] = { ...e, n: e.n + 1, l: 0, t: jetzt() };
  speichern(new Set([modulVon(id)]));
}
S.blitz = null; // { pid, pool, idx, punkte, richtig, falsch, folge, ende, fehler, vorbei, rekordAlt, rekord, fb }
let blitzUhr = null;
function blitzPool(p) {
  const alle = [], gelernt = [];
  for (const E of spielEinheiten(p)) {
    const ids = ungemeldet(E.aussagen).filter((id) => S.items[id] && S.items[id].typ === "a");
    alle.push(...ids);
    if (E.lektionen.some((l) => lektFertig(E, l))) gelernt.push(...ids);
  }
  return shuffle(gelernt.length >= 15 ? gelernt : alle);
}
// Bestwerte: im Browser und in profil.rek („blitz-<prüfung>“, wird mit dem Maximum über alle Geräte abgeglichen)
const blitzRekorde = () => { const r = { ...(ls.get("kt-blitz", {}) || {}) }; for (const [k, v] of Object.entries(S.profil.rek || {})) if (k.startsWith("blitz-")) r[k.slice(6)] = Math.max(r[k.slice(6)] || 0, v || 0); return r; };
function blitzStart(p) {
  const pool = blitzPool(p); if (!pool.length) return;
  S.blitz = { pid: p.id, key: spielKey(p), pool, idx: 0, punkte: 0, richtig: 0, falsch: 0, folge: 0, ende: jetzt() + BLITZ_S * 1000, fehler: [], vorbei: false, fb: null, rekordAlt: blitzRekorde()[spielKey(p)] || 0 };
  geh("blitz", { pid: p.id });
  blitzTakt();
}
function blitzTakt() {
  clearInterval(blitzUhr);
  blitzUhr = setInterval(() => {
    const B = S.blitz;
    if (!B || B.vorbei || !S.ansicht || S.ansicht.name !== "blitz") { clearInterval(blitzUhr); return; }
    const rest = B.ende - jetzt();
    if (rest <= 0) return blitzEnde();
    const balken = $app.querySelector(".blitz-zeit > i"), zahl = $app.querySelector("[data-k=blitz-rest]");
    if (balken) balken.style.width = Math.max(0, (100 * rest) / (BLITZ_S * 1000)).toFixed(1) + "%";
    if (zahl) zahl.textContent = Math.ceil(rest / 1000);
    const z = $app.querySelector(".blitz-zeit"); if (z) z.classList.toggle("knapp", rest < 10000);
  }, 100);
}
function blitzAntwort(wahr) {
  const B = S.blitz; if (!B || B.vorbei) return;
  const id = B.pool[B.idx % B.pool.length], d = S.items[id].d, richtig = d.wahr === wahr;
  if (richtig) { B.richtig++; B.folge++; B.punkte += B.folge >= 5 ? 2 : 1; ton("ok"); }
  else { B.falsch++; B.folge = 0; B.ende -= BLITZ_STRAFE * 1000; if (!B.fehler.includes(id)) { B.fehler.push(id); spielFehler(id); } ton("falsch"); }
  B.fb = { richtig, n: B.idx };
  B.idx++;
  if (B.idx % B.pool.length === 0) B.pool = shuffle(B.pool);
  if (B.ende - jetzt() <= 0) return blitzEnde();
  render();
}
function blitzEnde() {
  const B = S.blitz; if (!B || B.vorbei) return;
  clearInterval(blitzUhr);
  B.vorbei = true;
  const rek = blitzRekorde();
  B.rekord = B.punkte > (rek[B.key] || 0);
  if (B.rekord) { rek[B.key] = B.punkte; ls.set("kt-blitz", rek); S.profil.rek["blitz-" + B.key] = B.punkte; }
  B.xp = Math.min(BLITZ_XP_MAX, B.richtig);
  buche(0, { z: BLITZ_S });
  buche(B.xp); questPruefen(); B.stempel = sammleStempel(); speichern([], false, true);
  ton(B.rekord && B.punkte > 0 ? "level" : "fertig"); if (B.rekord && B.punkte >= 10) konfetti();
  render();
}
function viewBlitz(p) {
  const B = S.blitz;
  if (!B || B.pid !== p.id) return viewBlitzStart(p);
  if (B.vorbei) return viewBlitzErgebnis(p, B);
  const id = B.pool[B.idx % B.pool.length], d = S.items[id].d, rest = Math.max(0, B.ende - jetzt());
  const balken = h("div", { class: "blitz-zeit" + (rest < 10000 ? " knapp" : ""), role: "timer", "aria-label": "Restzeit" }, h("i")); balken.firstChild.style.width = ((100 * rest) / (BLITZ_S * 1000)).toFixed(1) + "%";
  return [
    h("div", { class: "zeile", style: "justify-content:space-between" }, zurueck("Abbrechen", () => { clearInterval(blitzUhr); S.blitz = null; geh("pruefung", { pid: p.id }); }),
      h("span", { class: "blitz-stand" }, h("span", { "data-k": "blitz-rest", class: "mono" }, Math.ceil(rest / 1000)), " s")),
    h("section", { class: "blitz " + fachKlasse(p), "data-k": "blitz" }, balken,
      h("div", { class: "blitz-kopf" },
        h("div", { class: "stapel", style: "gap:0" }, h("span", { class: "label" }, "Punkte"), h("strong", { class: "blitz-punkte", "data-k": "blitz-punkte" }, B.punkte)),
        B.folge >= 3 ? h("span", { class: "marker blitz-folge" }, ic("flamme"), B.folge + " in Folge" + (B.folge >= 5 ? " · ×2" : "")) : null,
        h("div", { class: "stapel", style: "gap:0;text-align:right" }, h("span", { class: "label" }, "Bestwert"), h("strong", null, Math.max(B.rekordAlt, B.punkte)))),
      h("div", { class: "blitz-karte" + (B.fb ? (B.fb.richtig ? " war-richtig" : " war-falsch") : ""), "data-k": "blitz-aussage" },
        h("span", { class: "mini leise" }, "Vorlesung " + d.vl + " · Stimmt das?"), h("p", null, inline(d.text))),
      h("div", { class: "blitz-knoepfe" },
        h("button", { class: "blitz-knopf falsch", "data-k": "blitz-falsch", onclick: () => blitzAntwort(false) }, ic("x"), "Falsch", h("small", null, "← oder F")),
        h("button", { class: "blitz-knopf wahr", "data-k": "blitz-wahr", onclick: () => blitzAntwort(true) }, ic("check"), "Wahr", h("small", null, "→ oder W")))),
    h("p", { class: "mini leise", style: "text-align:center" }, "Falsch kostet " + BLITZ_STRAFE + " Sekunden. Ab 5 Richtigen in Folge zählt jede Antwort doppelt.")];
}
function viewBlitzStart(p) {
  const pool = blitzPool(p), rek = blitzRekorde()[spielKey(p)] || 0;
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "blatt stapel blitz-start " + fachKlasse(p) },
      h("div", { class: "blitz-logo" }, ic("blitz")), h("h1", null, "Blitzrunde"),
      h("p", { class: "leise" }, BLITZ_S + " Sekunden, so viele Aussagen wie möglich: wahr oder falsch? Falsch kostet " + BLITZ_STRAFE + " Sekunden, ab 5 Richtigen in Folge gibt es doppelte Punkte."),
      h("div", { class: "zeile", style: "gap:8px" }, h("span", { class: "marker leer" }, mehrzahl(pool.length, "Aussage", "Aussagen")), rek ? h("span", { class: "marker" }, ic("krone"), "Bestwert " + rek) : null),
      knopf([ic("blitz"), "Los geht's"], () => blitzStart(p), "blitz-los", "gross breit", { disabled: !pool.length }),
      h("p", { class: "mini leise" }, "Ein Spiel zum Aufwärmen mit bis zu " + BLITZ_XP_MAX + " XP. Was du aus gelernten Vorlesungen falsch hast, kommt beim Wiederholen wieder.")),
    fuss()];
}
function viewBlitzErgebnis(p, B) {
  return [zurueck(p.kurz, () => { S.blitz = null; geh("pruefung", { pid: p.id }); }),
    h("section", { class: "blatt stapel blitz-ende " + fachKlasse(p), "data-k": "blitz-ende" },
      h("span", { class: "label" }, B.rekord && B.punkte ? "Neuer Bestwert!" : "Zeit ist um"),
      h("div", { class: "blitz-gross" }, B.punkte, h("small", null, " Punkte")),
      h("div", { class: "zeile", style: "gap:8px;justify-content:center" },
        h("span", { class: "marker gruen" }, B.richtig + " richtig"), h("span", { class: "marker leer" }, B.falsch + " falsch"), B.xp ? h("span", { class: "marker" }, "+" + B.xp + " XP") : null),
      spielStempel(B.stempel),
      !B.rekord && B.rekordAlt ? h("p", { class: "klein leise" }, "Bestwert: " + B.rekordAlt + (B.rekordAlt - B.punkte <= 3 && B.punkte < B.rekordAlt ? " · knapp dran!" : "")) : null,
      h("div", { class: "aktionen-zeile", style: "justify-content:center" },
        knopf([ic("wdh"), "Nochmal"], () => blitzStart(p), "blitz-nochmal", "klein"),
        B.punkte ? teilenKnopf("Ich habe in der Blitzrunde " + p.kurz + " " + B.punkte + " Punkte geschafft. Schaffst du mehr?", "blitz-teilen") : null,
        B.fehler.length ? knopf("Fehler gründlich üben", () => { S.blitz = null; starteLektion({ pid: p.id, titel: "Fehler aus der Blitzrunde", art: "fehler", unter: p.kurz, schritte: B.fehler.slice(0, 12).map((id) => schritt(id, true)) }); }, "blitz-fehler-ueben", "klein zweit") : null)),
    B.fehler.length ? h("section", { class: "stapel", style: "gap:8px" }, h("span", { class: "label" }, "Das war falsch"),
      B.fehler.map((id) => { const d = S.items[id].d; return h("div", { class: "blatt flach stapel", style: "gap:4px" },
        h("span", { class: "mini fett", style: "color:var(--" + (d.wahr ? "gruen" : "rot") + ")" }, d.wahr ? "Stimmt" : "Stimmt nicht"),
        h("p", { class: "klein", style: "margin:0" }, inline(d.text)), d.erklaerung ? h("p", { class: "mini leise", style: "margin:0" }, inline(d.erklaerung)) : null); })) : null,
    fuss()];
}
document.addEventListener("keydown", (e) => {
  const B = S.blitz; if (!B || B.vorbei || !S.ansicht || S.ansicht.name !== "blitz" || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "arrowright" || k === "w" || k === "1") { e.preventDefault(); blitzAntwort(true); }
  else if (k === "arrowleft" || k === "f" || k === "2") { e.preventDefault(); blitzAntwort(false); }
});
