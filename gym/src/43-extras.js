/* ---------- Extras (ab 3.33, Nachtschicht 10./11.12.2026: Fabian „die App weiter verbessern, Ideen von anderen Apps, besser machen“) ----------
Kraftrechner und Stagnation in der Übungsansicht. Alles rechnet nur aus vorhandenen Trainings, nichts wird zusätzlich gespeichert. */

// Kraftrechner (wie die Prozenttabelle in Strong, aber mit machbaren Gewichten): aus dem geschätzten Maximum (Epley) rückwärts das Gewicht,
// das für eine Wiederholungszahl ungefähr bis zum Versagen geht. Gerundet auf das nächste machbare Gewicht (Scheiben, Kurzhantelschritt).
const RECHNER_WDH = [1, 3, 5, 8, 10, 12, 15];
function kraftRechner(u, r) {
  if (!(r.e1rm > 0) || standardBereich(u.id).einheit !== "wdh" || u.geraet === "kg") return null;
  const zeilen = RECHNER_WDH.map((w) => { const roh = w <= 1 ? r.e1rm : r.e1rm / (1 + w / 30), kg = Math.max(stangeVon(u.geraet), naechstesGewicht(roh, u.geraet, 0)); return { w, kg, p: Math.round((roh / r.e1rm) * 100) }; });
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
