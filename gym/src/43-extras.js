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

// Jahresrückblick (ab 3.35, Vorbild: Spotify Wrapped und Strava „Year in Sport“): eigene Seite „rueckblick“ aus dem Fortschritt. Alles aus den
// Trainings des Jahres gerechnet: Trainings, Stunden, bewegte Tonnen, Sätze, Wiederholungen, Rekorde, Lieblingsübung, größter Kraftzuwachs,
// stärkster Monat, Lieblingstag, Tageszeit, längste Serie in Wochen. Januar und Februar zeigen das Vorjahr.
function rueckblickJahr() { const d = new Date(); return d.getMonth() < 2 ? d.getFullYear() - 1 : d.getFullYear(); }
function rueckblickDaten(jahr) {
  const von = new Date(jahr, 0, 1).getTime(), bis = new Date(jahr + 1, 0, 1).getTime();
  const trs = trainingsNeu().filter((tr) => tr.start >= von && tr.start < bis && !tr.mobility).reverse();
  if (!trs.length) return null;
  let min = 0, saetze = 0, wdh = 0, tonnen = 0, rek = 0, zusammen = 0; const proUe = {}, monate = Array(12).fill(0), tage = Array(7).fill(0), zeit = [0, 0, 0], ueVerlauf = {};
  for (const tr of trs) {
    if (tr.ende > tr.start) min += Math.min(240, (tr.ende - tr.start) / 60000);
    const d = new Date(tr.start); monate[d.getMonth()]++; tage[(d.getDay() + 6) % 7]++; zeit[d.getHours() < 11 ? 0 : d.getHours() < 17 ? 1 : 2]++;
    if (tr.mit && tr.mit.length) zusammen++;
    for (const x of tr.uebungen) { let best = 0; for (const s of x.saetze) if (zaehlt(s)) { saetze++; wdh += s.wdh; tonnen += s.kg * s.wdh; proUe[x.u] = (proUe[x.u] || 0) + 1; best = Math.max(best, e1rm(s.kg, s.wdh)); if (s.rekord) rek++; }
      if (best > 0) (ueVerlauf[x.u] = ueVerlauf[x.u] || []).push(best); }
  }
  const liebling = Object.entries(proUe).sort((a, b) => b[1] - a[1])[0];
  let zuwachs = null; for (const [u, v] of Object.entries(ueVerlauf)) { if (v.length < 3) continue; const a = v[0], b = Math.max(...v.slice(-3)), d = b - a; if (d > 0 && (!zuwachs || d / a > zuwachs.p)) zuwachs = { u, kg: d, p: d / a, von: a, bis: b }; }
  const wochen = [...new Set(trs.map((tr) => tagSchluessel(montag(tr.start))))].sort(); let serie = 0, lauf = 0, vorher = null;
  for (const w of wochen) { const t = new Date(w + "T12:00:00").getTime(); lauf = vorher != null && Math.round((t - vorher) / (7 * 864e5)) === 1 ? lauf + 1 : 1; serie = Math.max(serie, lauf); vorher = t; }
  const maxI = (a) => a.indexOf(Math.max(...a));
  return { jahr, n: trs.length, stunden: Math.round(min / 60), saetze, wdh, tonnen: tonnen / 1000, rek, zusammen, liebling: liebling && { u: liebling[0], n: liebling[1] }, zuwachs, monate, monat: maxI(monate), tag: maxI(tage), zeit: maxI(zeit), serie, erstes: trs[0].start };
}
function tonnenVergleich(t) { // anschaulich: Afrikanischer Elefant etwa 6 t, Auto etwa 1,5 t, Blauwal etwa 150 t
  if (t >= 300) return "so viel wie " + Math.round(t / 150) + " Blauwale";
  if (t >= 12) return "so viel wie " + Math.round(t / 6) + " Elefanten";
  if (t >= 3) return "so viel wie " + Math.round(t / 1.5) + " Autos";
  return "ein guter Anfang";
}
function rueckblickKarte() {
  const j = rueckblickJahr(), r = rueckblickDaten(j); if (!r || r.n < 3) return null;
  return h("button", { type: "button", class: "rueckblick-karte", "data-k": "rueckblick-auf", onclick: () => zeige("rueckblick", { jahr: j }) },
    h("span", { class: "rb-klein" }, "Jahresrückblick"), h("strong", null, "Dein Kraftbuch-Jahr " + j), h("span", { class: "rb-zeile" }, r.n + " Trainings · " + kgText(Math.round(r.tonnen * 10) / 10) + " Tonnen bewegt"), h("span", { class: "rb-pfeil" }, ic("rechts")));
}
function viewRueckblick() {
  const j = S.para.jahr || rueckblickJahr(), r = rueckblickDaten(j);
  const kopf = h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("fortschritt") }, ic("links"), "Fortschritt"), h("h1", null, "Dein Jahr " + j));
  if (!r) return [kopf, leer("In " + j + " gibt es noch keine Trainings.")];
  const MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"], TAG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
  const kachel = (k, zahl, titel, text, farbe) => h("div", { class: "rb-kachel rb-f" + farbe, "data-k": "rb-" + k }, h("span", { class: "rb-titel" }, titel), h("strong", { class: "zahl" + (String(zahl).length > 9 ? " lang" : "") }, zahl), text ? h("span", { class: "rb-text" }, text) : null);
  const tonnen = Math.round(r.tonnen * 10) / 10, maxM = Math.max(...r.monate, 1);
  return [kopf,
    h("section", { class: "rb-held", "data-k": "rb-held" }, h("span", { class: "rb-klein" }, "Seit " + datumText(r.erstes) + " im Kraftbuch"),
      h("strong", { class: "rb-riesig zahl" }, String(r.n)), h("span", { class: "rb-unter" }, r.n === 1 ? "Training" : "Trainings"),
      h("p", null, "Das sind etwa " + r.stunden + " Stunden Training, " + r.saetze + " Arbeitssätze und " + r.wdh.toLocaleString("de-DE") + " Wiederholungen.")),
    h("div", { class: "rb-raster" },
      kachel("tonnen", kgText(tonnen) + " t", "Bewegtes Gewicht", tonnenVergleich(r.tonnen), 1),
      kachel("rekorde", String(r.rek), "Rekorde", r.rek ? "neue Bestwerte in deinen Sätzen" : "kommen mit der Zeit", 2),
      r.liebling ? kachel("liebling", uebung(r.liebling.u).name, "Lieblingsübung", r.liebling.n + " Arbeitssätze", 3) : null,
      r.zuwachs ? kachel("zuwachs", "+" + kgText(Math.round(r.zuwachs.kg * 2) / 2) + " kg", "Größter Kraftzuwachs", uebung(r.zuwachs.u).name + ", geschätztes Maximum von " + kgText(Math.round(r.zuwachs.von * 2) / 2) + " auf " + kgText(Math.round(r.zuwachs.bis * 2) / 2) + " kg", 4) : null,
      kachel("serie", String(r.serie), r.serie === 1 ? "Woche am Stück" : "Wochen am Stück", "deine längste Serie", 5),
      kachel("typ", ["Frühaufsteher", "Mittagstrainer", "Abendmensch"][r.zeit], "Dein Trainingstyp", "am liebsten " + TAG[r.tag] + "s", 6),
      r.zusammen ? kachel("zusammen", String(r.zusammen), "Zusammen trainiert", "Trainings mit Freund:innen", 2) : null),
    h("section", { class: "karte stapel" }, h("h2", null, "Trainings pro Monat"), h("p", { class: "klein leise" }, "Stärkster Monat: " + MON[r.monat] + " mit " + r.monate[r.monat] + " Trainings."),
      h("div", { class: "rb-monate", role: "img", "aria-label": "Trainings pro Monat" }, r.monate.map((n, i) => h("div", { class: "rb-monat" + (i === r.monat ? " top" : "") }, h("span", { class: "rb-wert zahl" }, n ? String(n) : ""), h("i", { style: "height:" + Math.round((n / maxM) * 100) + "%" }), h("span", { class: "rb-m" }, MON[i].slice(0, 1)))))),
    h("p", { class: "klein leise mitte" }, "Gerechnet nur aus deinen Trainings im Kraftbuch, ohne Mobility. Gewicht mal Wiederholungen ohne Aufwärmsätze.")];
}
