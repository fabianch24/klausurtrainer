/* ---------- Extras (ab 3.33, Nachtschicht 10./11.12.2026: Fabian „die App weiter verbessern, Ideen von anderen Apps, besser machen“) ----------
Kraftrechner und Stagnation in der Übungsansicht. Alles rechnet nur aus vorhandenen Trainings, nichts wird zusätzlich gespeichert.
Wichtig: Diese Datei läuft nach 40-start.js, das schon zeichnet. Deshalb oben keine Werte (const, let oder var), nur Funktionen, sonst gibt es beim ersten Zeichnen einen Fehler. */

// Kraftrechner (wie die Prozenttabelle in Strong, aber mit machbaren Gewichten): aus dem geschätzten Maximum (Epley) rückwärts das Gewicht,
// das für eine Wiederholungszahl ungefähr bis zum Versagen geht. Gerundet auf das nächste machbare Gewicht (Scheiben, Kurzhantelschritt).
function kraftRechner(u, r) {
  if (!(r.e1rm > 0) || standardBereich(u.id).einheit !== "wdh" || u.geraet === "kg") return null;
  const zeilen = [1, 3, 5, 8, 10, 12, 15].map((w) => { const roh = w <= 1 ? r.e1rm : r.e1rm / (1 + w / 30), kg = Math.max(stangeVon(u.geraet), naechstesGewicht(roh, u.geraet, 0)); return { w, kg, p: Math.round((roh / r.e1rm) * 100) }; });
  return h("section", { class: "karte", "data-k": "kraftrechner" }, h("h2", null, "Kraftrechner"),
    h("p", { class: "klein leise" }, "So viel schaffst du ungefähr bis zum Versagen, geschätzt aus deinem Maximum von " + kgText(Math.round(r.e1rm * 2) / 2) + " kg. Für Arbeitssätze mit 1 bis 3 Wiederholungen Reserve etwas weniger nehmen."),
    h("div", { class: "rechner", role: "table", "aria-label": "Gewicht je Wiederholungszahl" },
      h("div", { class: "rechner-zeile kopf", role: "row" }, ["Wdh", "Gewicht", "vom Maximum"].map((t) => h("span", { role: "columnheader" }, t))),
      zeilen.map((z) => h("div", { class: "rechner-zeile", role: "row" }, h("span", { role: "cell", class: "zahl" }, String(z.w)), h("strong", { role: "cell", class: "zahl" }, kgText(z.kg) + " kg"),
        h("span", { role: "cell", class: "rechner-balken" }, h("b", { class: "spur" }, h("i", { style: "width:" + z.p + "%" })), h("small", { class: "zahl" }, z.p + " %"))))));
}

// Stagnation (ab 3.33): Hat eine Übung seit mindestens 4 Trainings kein neues geschätztes Maximum, schlägt die App etwas vor. Vorbild: Fitbod und
// Hevy zeigen nur Kurven, sagen aber nicht, was man tun kann. Grundlage: Eine leichtere Woche (Deload) ist unter Trainer:innen üblich und
// wird meist alle 4 bis 8 Wochen eingeplant (Bell u. a. 2023, Befragung); ein anderer Wiederholungsbereich bringt ähnlich viel Muskelaufbau
// (Schoenfeld u. a. 2017, Metaanalyse), kann also ohne Nachteil abgewechselt werden.
function stagnation(uid) {
  const v = verlaufUebung(uid); if (v.length < 5) return null;
  let best = -1, bi = 0; v.forEach((d, i) => { if (d.e1rm > best * 1.005) { best = d.e1rm; bi = i; } });
  const seit = v.length - 1 - bi; return seit >= 4 ? { seit, best, wann: v[bi].t } : null;
}
function stagnationTeil(uid) {
  const s = stagnation(uid); if (!s) return null;
  return h("section", { class: "karte hinweis-karte", "data-k": "stagnation" }, h("h2", null, "Seit " + s.seit + " Trainings kein neues Maximum"),
    h("p", { class: "klein" }, "Dein bestes geschätztes Maximum (" + kgText(Math.round(s.best * 2) / 2) + " kg) war am " + datumText(s.wann) + " erreicht. Das ist normal und kein Grund zur Sorge. Was oft hilft:"),
    h("ul", { class: "tipp-liste klein" },
      h("li", null, h("strong", null, "Eine leichtere Woche: "), "gleiche Übungen, etwa die Hälfte der Sätze, Gewicht 10 Prozent runter. Danach geht es meist weiter."),
      h("li", null, h("strong", null, "Anderer Wiederholungsbereich: "), "zum Beispiel 4 Wochen 5 bis 8 statt 8 bis 12. Für Muskelaufbau wirkt das ähnlich."),
      h("li", null, h("strong", null, "Eine Variante: "), "etwa Kurzhantel statt Langhantel, oben bei den Varianten."),
      h("li", null, h("strong", null, "Schlaf und Essen: "), "genug Eiweiß (etwa 1,6 g pro kg Körpergewicht) und 7 bis 9 Stunden Schlaf.")));
}

// Wochenziel (ab 3.34): Karte oben auf der Trainingsseite statt der Textzeile „Diese Woche …“. Ring mit Trainings dieser Woche gegen das Ziel,
// darunter die sieben Tage (Punkt = trainiert) und die Wochen in Folge. Vorbild: Apple Fitness (Ringe) und Strava (Wochenziel), hier mit der Zahl
// der Trainingstage. Ziel: eigene Wahl (einst.wochenziel), sonst die Tage des Plans, sonst 3. Antippen von „Ziel“ schaltet 1 bis 7 durch.
function tagKurz() { return ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]; }
function wochenziel() { const E = S.db.einst, P = aktiverPlan(); return E.wochenziel || (P && P.tage && P.tage.length) || 3; }
function wocheStand() {
  const m = montag(jetzt()), ab = new Date(m); ab.setHours(0, 0, 0, 0);
  const tage = tagKurz().map((_, i) => { const d = new Date(ab); d.setDate(d.getDate() + i); return tagSchluessel(d); });
  const trainiert = new Set(), heute = tagSchluessel(new Date()); let n = 0;
  for (const tr of trainingsNeu()) { if (tr.start < ab.getTime()) break; if (tr.mobility) continue; n++; trainiert.add(tagSchluessel(new Date(tr.start))); }
  return { n, tage: tage.map((k) => ({ k, an: trainiert.has(k), heute: k === heute })) };
}
function zielRing(n, ziel) {
  const r = 26, u = 2 * Math.PI * r, anteil = Math.min(1, n / ziel), svg = svgEl("svg", { viewBox: "0 0 64 64", class: "ziel-ring" + (n >= ziel ? " voll" : ""), "aria-hidden": "true" });
  svg.append(svgEl("circle", { cx: 32, cy: 32, r, class: "ring-spur" }), svgEl("circle", { cx: 32, cy: 32, r, class: "ring-wert", "stroke-dasharray": (u * anteil).toFixed(1) + " " + u.toFixed(1), transform: "rotate(-90 32 32)" }));
  return svg;
}
function wochenKarte() {
  const { n, tage } = wocheStand(), ziel = wochenziel(), serie = serieWochen(), rest = ziel - n;
  const text = n >= ziel ? (n > ziel ? "Ziel übertroffen. Stark!" : "Wochenziel geschafft. Stark!") : n ? "Noch " + rest + (rest === 1 ? " Training" : " Trainings") + " bis zum Ziel." : "Diese Woche noch kein Training.";
  return h("section", { class: "karte woche-karte", "data-k": "woche" },
    h("div", { class: "ring-box", role: "img", "aria-label": n + " von " + ziel + " Trainings diese Woche" }, zielRing(n, ziel), h("span", { class: "ring-zahl zahl" }, h("b", null, String(n)), "/" + ziel)),
    h("div", { class: "stapel eng dehn" },
      h("div", { class: "zeile" }, h("strong", { class: "dehn" }, "Diese Woche"),
        h("button", { type: "button", class: "text-knopf klein ziel-knopf", "data-k": "wochenziel", "aria-label": "Wochenziel ändern, jetzt " + ziel, onclick: () => { const E = S.db.einst; E.wochenziel = (wochenziel() % 7) + 1; E.t = jetzt(); sichern(); render(); } }, "Ziel " + ziel + "×")),
      h("span", { class: "klein leise", "data-k": "woche-text" }, text),
      h("div", { class: "tage-reihe" }, tage.map((t, i) => h("span", { class: "tag-punkt" + (t.an ? " an" : "") + (t.heute ? " heute" : ""), title: tagKurz()[i] }, h("i", null, t.an ? ic("haken") : null), tagKurz()[i]))),
      serie > 1 ? h("span", { class: "klein serie-text" }, serie + " Wochen in Folge trainiert") : null));
}
