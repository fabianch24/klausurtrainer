/* ---------- Begriffe-Sprint (ab 5.79) ----------
   Zuordnen auf Zeit (Idee: „Match“ bei Quizlet): 3 Runden mit je 5 Begriffspaaren aus den Karteikarten der Prüfung (Feld „paar“).
   Die Uhr läuft, jeder Fehlgriff kostet SPRINT_STRAFE Sekunden. Bestzeit je Prüfung in diesem Browser (localStorage „kt-sprint“).
   Wie die Blitzrunde ein Spiel: Der Lernstand der Karten bleibt, es gibt bis zu 15 XP. Paare aus Vorlesungen mit geschaffter Lektion,
   sind das unter 15, alle Paare der Prüfung. */
const SPRINT_RUNDEN = 3, SPRINT_PAARE = 5, SPRINT_STRAFE = 5;
S.sprint = null; // { pid, runden: [[ids]], runde, rechts, l, weg, daneben, fehler, start, ende, vorbei, rekordAlt, rekord, xp, falsch: [] }
let sprintUhr = null;
function sprintPool(p) {
  const alle = [], gelernt = [];
  for (const E of spielEinheiten(p)) {
    const ids = ungemeldet(E.karten).filter((id) => { const d = S.items[id] && S.items[id].d; return d && d.paar && d.paar[0] && d.paar[1]; });
    alle.push(...ids);
    if (E.lektionen.some((l) => lektFertig(E, l))) gelernt.push(...ids);
  }
  // gleiche Begriffe nur einmal, sonst wären zwei Antworten richtig
  const gesehen = new Set(), eindeutig = (ids) => ids.filter((id) => { const [a, b] = S.items[id].d.paar.map((x) => String(x).toLowerCase()); if (gesehen.has("l" + a) || gesehen.has("r" + b)) return false; gesehen.add("l" + a); gesehen.add("r" + b); return true; });
  return eindeutig(shuffle(gelernt.length >= SPRINT_RUNDEN * SPRINT_PAARE ? gelernt : alle));
}
const sprintRekorde = () => ls.get("kt-sprint", {}) || {};
function sprintStart(p) {
  const pool = sprintPool(p), runden = [];
  for (let i = 0; i < SPRINT_RUNDEN && pool.length - i * SPRINT_PAARE >= 3; i++) runden.push(pool.slice(i * SPRINT_PAARE, (i + 1) * SPRINT_PAARE));
  if (!runden.length) return;
  S.sprint = { pid: p.id, key: spielKey(p), runden, runde: 0, rechts: shuffle(runden[0]), l: null, weg: [], daneben: null, fehler: 0, start: jetzt(), vorbei: false, rekordAlt: sprintRekorde()[spielKey(p)] || 0, falsch: [] };
  geh("sprint", { pid: p.id });
  clearInterval(sprintUhr);
  sprintUhr = setInterval(() => {
    const T = S.sprint; if (!T || T.vorbei || (S.ansicht || {}).name !== "sprint") { clearInterval(sprintUhr); return; }
    const el = $app.querySelector("[data-k=sprint-zeit]"); if (el) el.textContent = sprintZeitText(jetzt() - T.start + T.fehler * SPRINT_STRAFE * 1000);
  }, 100);
}
const sprintZeitText = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
function sprintWahl(seite, id) {
  const T = S.sprint; if (!T || T.vorbei || T.weg.includes(id) || T.daneben) return;
  if (seite === "l") { T.l = T.l === id ? null : id; return render(); }
  if (!T.l) { T.l = null; return; } // erst links einen Begriff wählen
  if (T.l === id) {
    T.weg.push(id); T.l = null; ton("ok");
    if (T.weg.length === T.runden[T.runde].length) {
      if (T.runde + 1 < T.runden.length) { T.runde++; T.rechts = shuffle(T.runden[T.runde]); T.weg = []; }
      else return sprintEnde();
    }
    return render();
  }
  T.fehler++; T.daneben = [T.l, id]; if (!T.falsch.includes(T.l)) T.falsch.push(T.l); ton("falsch");
  render();
  setTimeout(() => { if (S.sprint === T) { T.daneben = null; T.l = null; render(); } }, 480);
}
function sprintEnde() {
  const T = S.sprint; if (!T || T.vorbei) return;
  clearInterval(sprintUhr);
  T.vorbei = true; T.ende = jetzt();
  T.zeit = T.ende - T.start + T.fehler * SPRINT_STRAFE * 1000;
  const rek = sprintRekorde();
  T.rekord = !rek[T.key] || T.zeit < rek[T.key];
  if (T.rekord) { rek[T.key] = T.zeit; ls.set("kt-sprint", rek); }
  T.xp = 5 * T.runden.length;
  buche(T.xp, { z: lernSekunden(T.ende - T.start, 10) }); questPruefen(); T.stempel = sammleStempel(); speichern([], false, true);
  ton(T.rekord ? "level" : "fertig"); if (T.rekord && T.rekordAlt) konfetti();
  render();
}
function viewSprint(p) {
  const T = S.sprint;
  if (!T || T.pid !== p.id) return viewSprintStart(p);
  if (T.vorbei) return viewSprintErgebnis(p, T);
  const ids = T.runden[T.runde];
  const paar = (seite, id) => {
    const d = S.items[id].d, weg = T.weg.includes(id), dan = T.daneben && T.daneben[seite === "l" ? 0 : 1] === id;
    return h("button", { class: "paar " + (seite === "l" ? "links" : "rechts") + (weg ? " weg" : dan ? " daneben" : seite === "l" && T.l === id ? " gew" : ""), "data-k": "s" + seite + "-" + id, disabled: weg, onclick: () => sprintWahl(seite, id) }, inline(d.paar[seite === "l" ? 0 : 1]));
  };
  return [
    h("div", { class: "zeile", style: "justify-content:space-between" }, zurueck("Abbrechen", () => { clearInterval(sprintUhr); S.sprint = null; geh("pruefung", { pid: p.id }); }),
      h("span", { class: "blitz-stand mono", "data-k": "sprint-zeit" }, sprintZeitText(jetzt() - T.start + T.fehler * SPRINT_STRAFE * 1000))),
    h("section", { class: "stapel sprint " + fachKlasse(p), "data-k": "sprint", style: "gap:12px" },
      h("div", { class: "zeile", style: "justify-content:space-between;gap:8px" }, h("span", { class: "label" }, "Runde " + (T.runde + 1) + " von " + T.runden.length),
        h("div", { class: "sprint-punkte", "aria-hidden": "true" }, T.runden.map((_, i) => h("i", { class: i < T.runde ? "fertig" : i === T.runde ? "jetzt" : "" })))),
      h("p", { class: "klein leise", style: "margin:0" }, T.l ? "Und jetzt die passende Bedeutung rechts." : "Tippe links einen Begriff an, dann rechts die Bedeutung."),
      h("div", { class: "paare" }, h("div", { class: "spalte" }, ids.map((id) => paar("l", id))), h("div", { class: "spalte" }, T.rechts.map((id) => paar("r", id))))),
    h("p", { class: "mini leise", style: "text-align:center" }, "Jeder Fehlgriff kostet " + SPRINT_STRAFE + " Sekunden.")];
}
function viewSprintStart(p) {
  const pool = sprintPool(p), rek = sprintRekorde()[spielKey(p)];
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "blatt stapel blitz-start " + fachKlasse(p) },
      h("div", { class: "blitz-logo sprint-logo" }, ic("paare")), h("h1", null, "Begriffe-Sprint"),
      h("p", { class: "leise" }, SPRINT_RUNDEN + " Runden mit je " + SPRINT_PAARE + " Paaren: Ordne jedem Begriff seine Bedeutung zu, so schnell du kannst. Jeder Fehlgriff kostet " + SPRINT_STRAFE + " Sekunden."),
      h("div", { class: "zeile", style: "gap:8px" }, h("span", { class: "marker leer" }, mehrzahl(pool.length, "Begriffspaar", "Begriffspaare")), rek ? h("span", { class: "marker" }, ic("krone"), "Bestzeit " + sprintZeitText(rek)) : null),
      knopf([ic("uhr"), "Los geht's"], () => sprintStart(p), "sprint-los", "gross breit", { disabled: pool.length < 3 }),
      h("p", { class: "mini leise" }, "Dein Lernstand ändert sich nicht, du bekommst aber bis zu " + 5 * SPRINT_RUNDEN + " XP.")),
    fuss()];
}
function viewSprintErgebnis(p, T) {
  return [zurueck(p.kurz, () => { S.sprint = null; geh("pruefung", { pid: p.id }); }),
    h("section", { class: "blatt stapel blitz-ende " + fachKlasse(p), "data-k": "sprint-ende" },
      h("span", { class: "label" }, T.rekord ? "Neue Bestzeit!" : "Geschafft"),
      h("div", { class: "blitz-gross" }, sprintZeitText(T.zeit)),
      h("div", { class: "zeile", style: "gap:8px;justify-content:center" },
        h("span", { class: "marker leer" }, mehrzahl(T.fehler, "Fehlgriff", "Fehlgriffe")), h("span", { class: "marker" }, "+" + T.xp + " XP")),
      spielStempel(T.stempel),
      !T.rekord && T.rekordAlt ? h("p", { class: "klein leise" }, "Bestzeit: " + sprintZeitText(T.rekordAlt)) : null,
      h("div", { class: "aktionen-zeile", style: "justify-content:center" },
        knopf([ic("wdh"), "Nochmal"], () => sprintStart(p), "sprint-nochmal", "klein"),
        teilenKnopf("Ich habe den Begriffe-Sprint in " + p.kurz + " in " + sprintZeitText(T.zeit) + " geschafft. Schaffst du das schneller?", "sprint-teilen"))),
    T.falsch.length ? h("section", { class: "stapel", style: "gap:8px" }, h("span", { class: "label" }, "Verwechselt"),
      T.falsch.map((id) => { const d = S.items[id].d; return h("div", { class: "blatt flach stapel", style: "gap:2px" }, h("strong", { class: "klein" }, inline(d.paar[0])), h("span", { class: "klein leise" }, inline(d.paar[1]))); })) : null,
    fuss()];
}
// Ergebnis teilen: über das Teilen-Menü des Geräts, sonst in die Zwischenablage
function teilenKnopf(text, k) {
  const url = location.origin + location.pathname;
  return knopf([ic("teilen"), "Teilen"], async () => {
    try { if (navigator.share) return await navigator.share({ text, url }); } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text + " " + url); toast("Text kopiert"); } catch (e) { toast("Teilen geht hier nicht."); }
  }, k, "klein zweit");
}
// Neu verdiente Stempel im Ergebnis eines Spiels
const spielStempel = (liste) => (liste && liste.length ? h("div", { class: "zeile", style: "gap:10px;justify-content:center", "data-k": "spiel-stempel" }, liste.map((st) => h("div", { class: "zeile", style: "gap:6px" }, stempelBild(st, true), h("span", { class: "klein fett" }, "Neuer Stempel: " + st.name)))) : null);
