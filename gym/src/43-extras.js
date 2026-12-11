/* ---------- Extras (ab 3.33, Nachtschicht 10./11.12.2026: Fabian „die App weiter verbessern, Ideen von anderen Apps, besser machen“) ----------
Kraftrechner und Stagnation in der Übungsansicht. Alles rechnet nur aus vorhandenen Trainings, nichts wird zusätzlich gespeichert.
Wichtig: Diese Datei läuft nach 40-start.js, das schon zeichnet. Deshalb oben keine Werte (const, let oder var), nur Funktionen, sonst gibt es beim ersten Zeichnen einen Fehler. */

// Kraftrechner (wie die Prozenttabelle in Strong, aber mit machbaren Gewichten): aus dem geschätzten Maximum (Epley) rückwärts das Gewicht,
// das für eine Wiederholungszahl ungefähr bis zum Versagen geht. Gerundet auf das nächste machbare Gewicht (Scheiben, Kurzhantelschritt).
function bestwerteJeWdh(uid) { // schwerstes Gewicht, das schon mit mindestens w Wiederholungen geschafft wurde
  const saetze = []; for (const tr of trainingsNeu()) for (const x of tr.uebungen) if (x.u === uid) for (const s of x.saetze) if (zaehlt(s)) saetze.push(s);
  return (w) => saetze.filter((s) => s.wdh >= w).reduce((m, s) => Math.max(m, s.kg), 0);
}
function kraftRechner(u, r) {
  if (!(r.e1rm > 0) || standardBereich(u.id).einheit !== "wdh" || u.geraet === "kg") return null;
  const best = bestwerteJeWdh(u.id);
  const zeilen = [1, 3, 5, 8, 10, 12, 15].map((w) => { const roh = w <= 1 ? r.e1rm : r.e1rm / (1 + w / 30), kg = Math.max(stangeVon(u.geraet), naechstesGewicht(roh, u.geraet, 0)); return { w, kg, p: Math.round((roh / r.e1rm) * 100), bisher: best(w) }; });
  return h("section", { class: "karte", "data-k": "kraftrechner" }, h("h2", null, "Kraftrechner"),
    h("p", { class: "klein leise" }, "Geschätzt aus deinem Maximum (" + kgText(Math.round(r.e1rm * 2) / 2) + " kg): so viel schaffst du etwa bis zum Versagen. Für Arbeitssätze mit 1 bis 3 Wiederholungen Reserve etwas weniger. Rechts dein bestes Gewicht mit mindestens so vielen Wiederholungen."),
    h("div", { class: "rechner", role: "table", "aria-label": "Gewicht je Wiederholungszahl" },
      h("div", { class: "rechner-zeile kopf", role: "row" }, ["Wdh", "Geschätzt", "Bisher geschafft"].map((t) => h("span", { role: "columnheader" }, t))),
      zeilen.map((z) => h("div", { class: "rechner-zeile", role: "row" }, h("span", { role: "cell", class: "zahl" }, String(z.w)),
        h("span", { role: "cell", class: "rechner-balken" }, h("strong", { class: "zahl" }, kgText(z.kg) + " kg"), h("small", { class: "zahl" }, z.p + " %")),
        h("span", { role: "cell", class: "zahl rechner-bisher" + (z.bisher && z.bisher >= z.kg ? " gut" : "") }, z.bisher ? kgText(z.bisher) + " kg" : "–")))));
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
      h("li", null, h("strong", null, "Schlaf und Essen: "), "genug Eiweiß (etwa 1,6 g pro kg Körpergewicht) und 7 bis 9 Stunden Schlaf.")),
    leichteWoche() ? null : knopf("Leichte Woche starten", leichtStarten, "stagnation-leicht", "zweit klein")); /* ab 3.54 */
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
  if (karteAus("woche")) return null; // ab 3.67 ausblendbar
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
  if (karteAus("rueckblick")) return null; // ab 3.67 ausblendbar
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
    jahresRaster(j),
    h("section", { class: "karte stapel" }, h("h2", null, "Trainings pro Monat"), h("p", { class: "klein leise" }, "Stärkster Monat: " + MON[r.monat] + " mit " + r.monate[r.monat] + " Trainings."),
      h("div", { class: "rb-monate", role: "img", "aria-label": "Trainings pro Monat" }, r.monate.map((n, i) => h("div", { class: "rb-monat" + (i === r.monat ? " top" : "") }, h("span", { class: "rb-wert zahl" }, n ? String(n) : ""), h("i", { style: "height:" + Math.round((n / maxM) * 100) + "%" }), h("span", { class: "rb-m" }, MON[i].slice(0, 1)))))),
    h("p", { class: "klein leise mitte" }, "Gerechnet nur aus deinen Trainings im Kraftbuch, ohne Mobility. Gewicht mal Wiederholungen ohne Aufwärmsätze.")];
}

// Training als Bild teilen (ab 3.36, Vorbild: Hevy und Strava teilen ein fertiges Bild für Instagram-Storys). Hochformat 1080 × 1350,
// gezeichnet im Browser (canvas), nichts geht an einen Server. Teilen über das Teilen-Menü des Handys, am PC wird das Bild gespeichert.
function trainingBild(tr) {
  const B = 1080, H = 1350, c = document.createElement("canvas"); c.width = B; c.height = H; const g = c.getContext("2d");
  const blau = getComputedStyle(document.documentElement).getPropertyValue("--blau").trim() || "#2F6BEA", schrift = (gr, st) => st + " " + gr + "px Inter, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const hg = g.createLinearGradient(0, 0, B, H); hg.addColorStop(0, "#0f1430"); hg.addColorStop(1, "#1d1240"); g.fillStyle = hg; g.fillRect(0, 0, B, H);
  const licht = (x, y, r, f) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, f); l.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = l; g.fillRect(0, 0, B, H); };
  licht(120, 80, 700, blau + "88"); licht(B, H, 650, "rgba(234,88,12,.45)");
  const text = (t, x, y, gr, st, f, a) => { g.font = schrift(gr, st); g.fillStyle = f || "#fff"; g.textAlign = a || "left"; g.fillText(t, x, y); };
  const kuerzen = (t, gr, st, max) => { g.font = schrift(gr, st); if (g.measureText(t).width <= max) return t; while (t.length > 1 && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; };
  text("KRAFTBUCH", 80, 120, 30, "700", "rgba(255,255,255,.7)"); text(datumText(tr.start, true), B - 80, 120, 30, "500", "rgba(255,255,255,.7)", "right");
  text(kuerzen(tr.name || "Training", 84, "700", B - 160), 80, 240, 84, "700");
  const saetze = tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0), rek = tr.uebungen.reduce((a, x) => a + x.saetze.filter((s) => s.rekord).length, 0);
  const werte = [[dauerText(tr.ende - tr.start), "Dauer"], [kgText(Math.round(volumen(tr))) + " kg", "bewegt"], [String(saetze), "Sätze"]];
  werte.forEach(([w, t], i) => { const x = 80 + i * 320; text(kuerzen(w, 56, "700", 300), x, 370, 56, "700"); text(t, x, 420, 30, "500", "rgba(255,255,255,.65)"); });
  g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(80, 470, B - 160, 2);
  let y = 545; const liste = tr.uebungen.filter((x) => x.saetze.some(zaehlt)), zeigen = liste.slice(0, rek ? 5 : 6);
  for (const x of zeigen) { const b = besterSatz(x), n = x.saetze.filter(zaehlt).length, istRek = x.saetze.some((s) => s.rekord);
    text(kuerzen(uebung(x.u).name, 40, "600", 640), 80, y, 40, "600"); text(n === 1 ? "1 Satz" : n + " Sätze", 80, y + 40, 28, "500", "rgba(255,255,255,.55)");
    if (b) text((b.kg ? kgText(b.kg) + " kg × " : "") + b.wdh, B - 80, y + 18, 40, "600", istRek ? "#fbbf24" : "rgba(255,255,255,.85)", "right"); y += 102; }
  if (liste.length > zeigen.length) text("und " + (liste.length - zeigen.length) + " weitere Übungen", 80, y, 32, "500", "rgba(255,255,255,.6)");
  if (rek) { g.fillStyle = "rgba(251,191,36,.16)"; const bx = 80, by = H - 220; g.beginPath(); g.roundRect ? g.roundRect(bx, by, B - 160, 90, 45) : g.rect(bx, by, B - 160, 90); g.fill();
    text("★ " + rek + (rek === 1 ? " neuer Rekord" : " neue Rekorde"), B / 2, by + 60, 40, "700", "#fbbf24", "center"); }
  text("Mit dem Kraftbuch getrackt", B / 2, H - 60, 28, "500", "rgba(255,255,255,.5)", "center");
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92));
}
async function trainingTeilen(tr) {
  try {
    const blob = await trainingBild(tr), datei = new File([blob], "kraftbuch-" + new Date(tr.start).toISOString().slice(0, 10) + ".jpg", { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei], title: tr.name }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(datei); a.download = datei.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    S.hinweis = "Bild gespeichert."; render();
  } catch (e) { if (e && e.name !== "AbortError") { S.hinweis = "Teilen hat nicht geklappt."; render(); } }
}

// Kraftniveau (ab 3.37, Vorbild: Strength Level und Symmetric Strength): geschätztes Maximum der vier Grundübungen geteilt durch das
// Körpergewicht, eingeordnet in fünf Stufen. Grobe Richtwerte, angelehnt an verbreitete Kraftstandards; Männer und Frauen getrennt (einst.niveau).
function niveauStufen(w) {
  return w ? { bankdruecken: [0.25, 0.5, 0.75, 1, 1.5], kniebeugen: [0.5, 0.75, 1.25, 1.5, 2], kreuzheben: [0.5, 1, 1.25, 1.75, 2.5], schulterdruecken: [0.2, 0.35, 0.5, 0.75, 1] }
    : { bankdruecken: [0.5, 0.75, 1, 1.5, 2], kniebeugen: [0.75, 1, 1.5, 2, 2.5], kreuzheben: [1, 1.25, 1.75, 2.5, 3], schulterdruecken: [0.35, 0.55, 0.75, 1, 1.25] };
}
function kraftNiveauTeil() {
  if (karteAus("kraftniveau")) return null; // ab 3.67 ausblendbar
  const E = S.db.einst, w = E.niveau === "w", stufen = niveauStufen(w), namen = ["Anfang", "Einsteiger", "Fortgeschritten", "Stark", "Elite"];
  const kg = gewichte(), koerper = kg.length ? kg[kg.length - 1].kg : 0;
  const zeilen = Object.keys(stufen).map((u) => ({ u, max: rekorde(u).e1rm })).filter((z) => z.max > 0);
  if (!zeilen.length) return null;
  const umschalten = h("div", { class: "segment klein-segment", role: "group", "aria-label": "Richtwerte für" }, [["m", "Männer"], ["w", "Frauen"]].map(([k, t]) =>
    h("button", { type: "button", "data-k": "niveau-" + k, "aria-pressed": (k === "w") === w ? "true" : "false", onclick: () => { E.niveau = k; E.t = jetzt(); sichern(); render(); } }, t)));
  return h("section", { class: "karte stapel", "data-k": "kraftniveau" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Kraftniveau"), umschalten),
    !koerper ? h("p", { class: "klein leise" }, "Trag unten dein Körpergewicht ein, dann siehst du hier, wo du bei Bankdrücken, Kniebeugen, Kreuzheben und Schulterdrücken stehst.")
      : [h("p", { class: "klein leise" }, "Geschätztes Maximum im Verhältnis zu deinem Körpergewicht (" + kgText(koerper) + " kg). Grobe Richtwerte, angelehnt an verbreitete Kraftstandards."),
        zeilen.map((z) => { const f = z.max / koerper, st = stufen[z.u], i = st.filter((s) => f >= s).length, naechste = st[Math.min(i, 4)];
          const pos = Math.min(100, i >= 5 ? 100 : ((i + (i === 0 ? f / st[0] : (f - st[i - 1]) / (st[i] - st[i - 1]))) / 5) * 100);
          return h("div", { class: "niveau-zeile", "data-k": "niveau-" + z.u },
            h("div", { class: "zeile" }, h("span", { class: "fett dehn" }, uebung(z.u).name), h("span", { class: "klein niveau-stufe s" + Math.max(1, i) }, i ? namen[i - 1] : "Am Anfang")),
            h("div", { class: "niveau-skala", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map((k) => h("i", { class: k < i ? "an" : "" })), h("b", { style: "left:" + pos.toFixed(1) + "%" })),
            h("span", { class: "klein leise" }, kgText(Math.round(f * 100) / 100) + " × Körpergewicht" + (i < 5 ? " · " + namen[Math.min(i, 4)] + " ab " + kgText(Math.ceil((naechste * koerper) / 2.5) * 2.5) + " kg" : " · Spitzenklasse")));
        })]);
}

// Körpermaße (ab 3.38, stand in „Ideen für später“): Umfänge in cm unter Fortschritt, neben dem Körpergewicht. Gespeichert in S.db.koerper
// als eigener Eintrag je Tag („mass-JJJJ-MM-TT“ mit masse: {…}), also mit demselben Abgleich wie das Gewicht. gewichte() übersieht sie (kein kg).
function masseFelder() { return [["brust", "Brust"], ["taille", "Taille"], ["huefte", "Hüfte"], ["arm", "Oberarm"], ["bein", "Oberschenkel"], ["wade", "Wade"]]; }
function masseListe() { return lebend(S.db.koerper || {}).filter((e) => e.masse).sort((a, b) => a.datum - b.datum); }
function masseSpeichern(werte) {
  const masse = {}; for (const [k] of masseFelder()) { const z = zahl(werte[k]); if (z >= 10 && z <= 250) masse[k] = Math.round(z * 10) / 10; }
  if (!Object.keys(masse).length) { S.hinweis = "Trag mindestens ein Maß zwischen 10 und 250 cm ein."; return render(); }
  const d = new Date(); d.setHours(12, 0, 0, 0); const id = "mass-" + tagSchluessel(d), alt = S.db.koerper[id];
  S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), masse: { ...((alt && !alt.weg && alt.masse) || {}), ...masse } };
  S.masseAuf = false; sichern(); S.hinweis = "Maße für heute gespeichert."; render();
}
function masseTeil() {
  if (karteAus("masse")) return null; // ab 3.67 ausblendbar
  const liste = masseListe(), werte = {}, letzt = {}, erst = {};
  for (const e of liste) for (const [k, v] of Object.entries(e.masse)) { if (!(k in erst)) erst[k] = { v, datum: e.datum }; letzt[k] = { v, datum: e.datum }; }
  const zeilen = masseFelder().filter(([k]) => letzt[k]);
  return h("section", { class: "karte stapel", "data-k": "masse" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Körpermaße"),
      S.masseAuf ? null : h("button", { type: "button", class: "text-knopf", "data-k": "masse-auf", onclick: () => { S.masseAuf = true; render(); } }, ic("plus"), "Messen")),
    !zeilen.length && !S.masseAuf ? h("p", { class: "klein leise" }, "Miss alle paar Wochen deine Umfänge. Gerade beim Muskelaufbau zeigt das Maßband oft mehr als die Waage.") : null,
    zeilen.length ? h("div", { class: "masse-raster" }, zeilen.map(([k, t]) => { const d = Math.round((letzt[k].v - erst[k].v) * 10) / 10;
      return h("div", { class: "masse-wert", "data-k": "mass-" + k }, h("span", { class: "klein leise" }, t), h("strong", { class: "zahl" }, kgText(letzt[k].v), h("small", null, " cm")),
        h("span", { class: "klein " + (d > 0 ? "plus" : d < 0 ? "minus" : "leise") }, erst[k].datum === letzt[k].datum ? "erste Messung" : (d > 0 ? "+" : d < 0 ? "−" : "±") + kgText(Math.abs(d)) + " cm")); })) : null,
    liste.length > 1 ? h("p", { class: "klein leise" }, "Veränderung seit der ersten Messung am " + datumText(liste[0].datum) + ", zuletzt gemessen am " + datumText(liste[liste.length - 1].datum) + ".") : null,
    S.masseAuf ? h("div", { class: "stapel", "data-k": "masse-form" },
      h("div", { class: "masse-raster" }, masseFelder().map(([k, t]) => h("label", { class: "masse-feld" }, h("span", { class: "klein leise" }, t),
        h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "masse-" + k, placeholder: letzt[k] ? kgText(letzt[k].v) : "cm", "aria-label": t + " in cm", oninput: (e) => { werte[k] = e.target.value; } })))),
      h("p", { class: "klein leise" }, "Am besten morgens, entspannt und immer an derselben Stelle messen. Taille auf Höhe des Bauchnabels, Oberarm und Oberschenkel an der dicksten Stelle."),
      h("div", { class: "zeile" }, knopf("Speichern", () => masseSpeichern(werte), "masse-speichern", "haupt dehn"), knopf("Abbrechen", () => { S.masseAuf = false; render(); }, "masse-zu", "zweit"))) : null);
}

// Erholung je Muskel (ab 3.39, Vorbild: Fitbod zeigt „Muscle Recovery“). Faustregel: Ein Muskel braucht nach harten Sätzen etwa 48 bis 72
// Stunden, nach sehr vielen Sätzen länger. Hier: 36 h plus 6 h je Satz der letzten Einheit, mindestens 48 h, höchstens 96 h. Hilfsmuskeln zählen halb.
// Nur ein Hinweis auf der Startseite: welche Muskeln sich noch erholen und wie lange etwa. Ohne Training in den letzten 4 Tagen keine Karte.
function erholung() {
  const jetztT = jetzt(), ab = jetztT - 4 * 864e5, letzt = {};
  for (const tr of trainingsNeu()) { if (tr.start < ab) break; if (tr.mobility) continue; const last = {};
    for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt).length; if (!z) continue; const m = muskelnVon(x.u);
      for (const k of m.haupt) last[k] = (last[k] || 0) + z; for (const k of m.hilf) last[k] = (last[k] || 0) + z / 2; }
    for (const [k, z] of Object.entries(last)) if (!letzt[k] && z >= 2) letzt[k] = { z, t: tr.ende || tr.start }; }
  return Object.entries(letzt).map(([k, v]) => { const dauer = Math.min(96, Math.max(48, 36 + 6 * v.z)), weg = (jetztT - v.t) / 36e5;
    return { k, prozent: Math.min(100, Math.round((weg / dauer) * 100)), rest: Math.max(0, Math.round(dauer - weg)) }; }).filter((e) => e.prozent < 100).sort((a, b) => a.prozent - b.prozent);
}
function erholungKarte() {
  if (karteAus("erholung")) return null; // ab 3.67 ausblendbar
  const liste = erholung(); if (!liste.length) return null;
  const rest = (h) => h >= 30 ? "noch " + kgText(Math.round(h / 12) / 2) + " Tage" : "noch " + h + " h";
  return h("section", { class: "karte stapel eng erholung-karte", "data-k": "erholung" },
    h("div", { class: "zeile" }, h("strong", { class: "dehn" }, "Erholt sich noch"), h("span", { class: "klein leise" }, "alles andere ist bereit")),
    h("div", { class: "erholung-liste" }, liste.map((e) => h("span", { class: "erholung-chip", "data-k": "erholt-" + e.k, title: e.prozent + " % erholt" },
      h("span", { class: "erholung-ring", style: "--p:" + e.prozent }), h("span", { class: "fett" }, MUSKEL_NAME[e.k]), h("span", { class: "leise" }, rest(e.rest))))),
    h("p", { class: "klein leise" }, "Faustregel: 48 bis 72 Stunden zwischen harten Einheiten für denselben Muskel."));
}

// Export als Tabelle (ab 3.40, wie in Strong und Hevy): alle Sätze als CSV für Excel, Numbers oder Google Tabellen. Semikolon und
// Komma als Dezimalzeichen, damit deutsches Excel die Zahlen erkennt; BOM für Umlaute.
function tabelleSpeichern() {
  const feld = (v) => { const t = v == null ? "" : String(v); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }, zahlD = (v) => (v == null || v === "" ? "" : String(v).replace(".", ","));
  const zeilen = [["Datum", "Uhrzeit", "Training", "Dauer (min)", "Übung", "Satz", "Art", "Gewicht (kg)", "Wiederholungen", "Reserve", "Rekord", "Geschätztes Maximum (kg)"]];
  for (const tr of trainingsNeu().slice().reverse()) { const d = new Date(tr.start), dauer = tr.ende > tr.start ? Math.round((tr.ende - tr.start) / 60000) : "";
    for (const x of tr.uebungen) x.saetze.forEach((s, i) => { if (!s.ok) return;
      zeilen.push([tagSchluessel(d), String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"), tr.name || "", dauer, uebung(x.u).name, i + 1, ART_NAME[s.art || "n"],
        zahlD(s.kg), s.wdh, s.rir != null ? s.rir : "", s.rekord ? "ja" : "", zaehlt(s) ? zahlD(Math.round(e1rm(s.kg, s.wdh) * 10) / 10) : ""]); }); }
  const text = "﻿" + zeilen.map((z) => z.map(feld).join(";")).join("\r\n"), blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const a = h("a", { href: URL.createObjectURL(blob), download: "Kraftbuch-Trainings " + new Date().toISOString().slice(0, 10) + ".csv" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Erfolge (ab 3.41, Vorbild: Abzeichen in Strava, Hevy und Apple Fitness): Medaillen im Profil, alle aus vorhandenen Daten gerechnet.
// Freigeschaltete leuchten, die anderen zeigen den Fortschritt. Antippen nennt die Bedingung.
function erfolge() {
  const alle = trainingsNeu().filter((tr) => !tr.mobility), n = alle.length; let tonnen = 0, rek = 0, frueh = 0, spaet = 0, zus = 0; const ues = new Set();
  for (const tr of alle) { const std = new Date(tr.start).getHours(); if (std < 8) frueh++; if (std >= 20) spaet++; if (tr.mit && tr.mit.length) zus++;
    for (const x of tr.uebungen) for (const s of x.saetze) if (zaehlt(s)) { tonnen += (s.kg * s.wdh) / 1000; ues.add(x.u); if (s.rekord) rek++; } }
  const wochen = [...new Set(alle.map((tr) => tagSchluessel(montag(tr.start))))].sort(); let serie = 0, lauf = 0, vor = null;
  for (const w of wochen) { const t = new Date(w + "T12:00:00").getTime(); lauf = vor != null && Math.round((t - vor) / 6048e5) === 1 ? lauf + 1 : 1; serie = Math.max(serie, lauf); vor = t; }
  const kg = gewichte(), koerper = kg.length ? kg[kg.length - 1].kg : 0, bank = rekorde("bankdruecken").kg;
  const e = (id, icon, name, wert, ziel, text) => ({ id, icon, name, wert: Math.min(wert, ziel), ziel, an: wert >= ziel, text });
  return [e("erst", "hantel", "Erstes Training", n, 1, "Ein Training beenden."), e("t10", "hantel", "10 Trainings", n, 10, "10 Trainings beenden."), e("t50", "hantel", "50 Trainings", n, 50, "50 Trainings beenden."),
    e("t100", "pokal", "100 Trainings", n, 100, "100 Trainings beenden."), e("s4", "kurve", "4 Wochen am Stück", serie, 4, "4 Wochen hintereinander mindestens einmal trainieren."),
    e("s12", "kurve", "12 Wochen am Stück", serie, 12, "12 Wochen hintereinander mindestens einmal trainieren."), e("ton10", "funken", "10 Tonnen", Math.floor(tonnen), 10, "Insgesamt 10 Tonnen bewegen (Gewicht mal Wiederholungen)."),
    e("ton100", "funken", "100 Tonnen", Math.floor(tonnen), 100, "Insgesamt 100 Tonnen bewegen."), e("rek10", "stern", "10 Rekorde", rek, 10, "10 neue Bestwerte in Sätzen aufstellen."),
    e("bank", "pokal", "Körpergewicht auf der Bank", koerper && bank >= koerper ? 1 : 0, 1, "Beim Bankdrücken einmal so viel wie dein Körpergewicht bewegen (Körpergewicht im Fortschritt eintragen)."),
    e("vielfalt", "liste", "25 Übungen", ues.size, 25, "25 verschiedene Übungen trainieren."), e("frueh", "uhr", "Frühaufsteher", frueh, 10, "10 Trainings vor 8 Uhr beginnen."),
    e("spaet", "uhr", "Nachteule", spaet, 10, "10 Trainings nach 20 Uhr beginnen."), e("zusammen", "leute", "Zusammen stark", zus, 5, "5 Trainings mit Freund:innen eintragen („Mit wem trainiert?“).")];
}
function erfolgeTeil() {
  const liste = erfolge(), an = liste.filter((e) => e.an).length; if (!trainingsNeu().length) return null;
  // ab 3.98 (Fabian: „zwischen Erfolge und dem Icon ist wenig Platz, Erfolge kannst du gerne einklappen“): mehr Luft unter der Überschrift,
  // eingeklappt nur eine Reihe: geschaffte zuerst, dann die, die am nächsten dran sind; „Alle zeigen“ klappt auf
  const sortiert = liste.map((e, i) => ({ e, i })).sort((a, b) => (b.e.an - a.e.an) || (b.e.wert / b.e.ziel - a.e.wert / a.e.ziel) || a.i - b.i).map((x) => x.e);
  const zeigen = S.erfolgeAlle ? liste : sortiert.slice(0, 4);
  return h("section", { class: "stapel erfolge-teil", "data-k": "erfolge" }, h("div", { class: "zeile" }, h("h2", { class: "abschnitt dehn" }, "Erfolge"), h("span", { class: "klein leise" }, an + " von " + liste.length)),
    h("div", { class: "erfolge-raster" }, zeigen.map((e) => h("button", { type: "button", class: "erfolg" + (e.an ? " an" : ""), "data-k": "erfolg-" + e.id, "aria-label": e.name + (e.an ? ", geschafft" : ", " + e.wert + " von " + e.ziel),
      onclick: () => { S.hinweis = e.name + ": " + e.text + (e.an ? " Geschafft!" : " Stand: " + e.wert + " von " + e.ziel + "."); render(); } },
      h("span", { class: "medaille" }, ic(e.icon), e.an ? null : h("i", { style: "--p:" + Math.round((e.wert / e.ziel) * 100) })), h("span", { class: "erfolg-name" }, e.name)))),
    h("button", { type: "button", class: "text-knopf klein links", "data-k": "erfolge-alle", "aria-expanded": S.erfolgeAlle ? "true" : "false", onclick: () => { S.erfolgeAlle = !S.erfolgeAlle; render(); } }, S.erfolgeAlle ? "Weniger zeigen" : "Alle " + liste.length + " zeigen"));
}

// Nächster Satz in der Pausenleiste (ab 3.43, wie Hevy): Während der Pause steht über der Zeit, was als Nächstes kommt, mit dem Vorschlag
// für Gewicht und Wiederholungen. Reihenfolge: erst die Übung, in der zuletzt abgehakt wurde, sonst der erste offene Satz.
function naechsterSatz() {
  const A = S.aktiv; if (!A) return null; const offen = (x) => x.saetze.findIndex((s) => !s.ok);
  let xi = A.uebungen.findIndex((x) => x.saetze.some((s) => s.ok) && offen(x) >= 0);
  if (xi < 0) xi = A.uebungen.findIndex((x) => offen(x) >= 0); if (xi < 0) return null;
  const x = A.uebungen[xi], si = offen(x), v = vorschlag(x, si) || {}, e = standardBereich(x.u).einheit;
  const wert = e === "wdh" ? (v.kg ? kgText(v.kg) + " kg × " : "") + (v.wdh || "") : (v.wdh || "") + (e === "s" ? " s" : " min");
  return uebung(x.u).name + (String(wert).trim() ? " · " + wert : "");
}

// Notiz zum ganzen Training (ab 3.44, wie in Strong und Hevy): gleiche Haftnotiz wie je Übung, im laufenden Training unter „Mit wem trainiert?“,
// danach in der Trainingsansicht. Gespeichert als tr.notiz (höchstens 500 Zeichen), geht mit dem Training auf andere Geräte.
function trainingsZettel(k, wert, setzen, zu) {
  return h("div", { class: "notiz-zettel", "data-k": k + "-zettel" },
    zu ? h("button", { type: "button", class: "notiz-zu", "data-k": k + "-zu", "aria-label": "Notiz schließen", onclick: zu }, ic("x")) : null,
    h("textarea", { class: "notiz-feld", rows: "3", maxlength: "500", "data-k": k, "aria-label": "Notiz zum Training", placeholder: "Notiz zum Training …", value: wert || "", oninput: (e) => setzen(e.target.value) }));
}
function trainingsNotizAktiv(A) {
  const offen = S.trNotizAuf != null ? S.trNotizAuf : !!(A.notiz || "").trim();
  const knopfEl = h("button", { type: "button", class: "text-knopf klein notiz-knopf" + ((A.notiz || "").trim() ? " hat" : "") + (offen ? " an" : ""), "data-k": "tr-notiz-knopf", "aria-pressed": offen ? "true" : "false",
    onclick: () => { S.trNotizAuf = !offen; render(); if (!offen) setTimeout(() => { const f = document.querySelector('[data-k="tr-notiz"]'); if (f) f.focus(); }); } }, ic("notiz"), h("span", null, "Notiz"));
  return [knopfEl, offen ? trainingsZettel("tr-notiz", A.notiz, (v) => { A.notiz = v; ls.set("kb-aktiv", A); }, () => { S.trNotizAuf = false; render(); }) : null];
}
function trainingsNotizFertig(tr) {
  if (!(tr.notiz || "").trim() && S.trFertigAuf !== tr.id) /* ab 3.85 (Fabian: Notiz hinter einem Knopf): leer nur als Knopf */
    return h("button", { type: "button", class: "text-knopf links notiz-knopf-fertig", "data-k": "tr-notiz-fertig-knopf", onclick: () => { S.trFertigAuf = tr.id; render(); setTimeout(() => { const f = document.querySelector('[data-k="tr-notiz-fertig"]'); if (f) f.focus(); }); } }, ic("notiz"), "Notiz hinzufügen");
  return h("section", { class: "stapel eng" }, h("h2", null, "Notiz"), trainingsZettel("tr-notiz-fertig", tr.notiz, (v) => { tr.notiz = v.slice(0, 500); tr.t = jetzt(); sichern("t-" + monatVon(tr.start)); }));
}

// Jahres-Raster (ab 3.45, wie die Beitragsgrafik bei GitHub): jede Woche eine Spalte, Montag oben, Farbe nach Arbeitssätzen des Tages.
function jahresRaster(jahr) {
  const proTag = {}; for (const tr of trainingsNeu()) { const d = new Date(tr.start); if (d.getFullYear() !== jahr || tr.mobility) continue; const k = tagSchluessel(d);
    proTag[k] = (proTag[k] || 0) + tr.uebungen.reduce((a, x) => a + x.saetze.filter(zaehlt).length, 0) + 0.01; }
  const z = 11, start = new Date(jahr, 0, 1, 12), versatz = (start.getDay() + 6) % 7, tage = Math.round((new Date(jahr + 1, 0, 1, 12) - start) / 864e5), spalten = Math.ceil((tage + versatz) / 7);
  const svg = svgEl("svg", { viewBox: "0 0 " + (spalten * z + 2) + " " + (7 * z + 14), class: "jahres-raster", role: "img", "aria-label": "Trainingstage " + jahr });
  for (let i = 0; i < tage; i++) { const d = new Date(start); d.setDate(d.getDate() + i); const p = i + versatz, n = proTag[tagSchluessel(d)] || 0, stufe = !n ? 0 : n < 10 ? 1 : n < 18 ? 2 : 3;
    svg.append(svgEl("rect", { x: Math.floor(p / 7) * z + 1, y: (p % 7) * z + 1, width: z - 2, height: z - 2, rx: 2, class: "jr s" + stufe }));
    if (d.getDate() === 1) svg.append(svgEl("text", { x: Math.floor(p / 7) * z + 1, y: 7 * z + 11, class: "jr-monat" }, ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][d.getMonth()])); }
  return h("section", { class: "karte stapel", "data-k": "rb-raster" }, h("h2", null, "Dein Jahr in Tagen"), svg,
    h("div", { class: "zeile klein leise jr-legende" }, "weniger", [0, 1, 2, 3].map((s) => h("i", { class: "jr-punkt s" + s })), "mehr Sätze"));
}

// Ziel je Übung mit Prognose (ab 3.46; Strong und Hevy kennen keine Prognose): Zielgewicht für das geschätzte Maximum (einst.ziele[uid]).
// Die Prognose legt eine Gerade durch das Maximum der letzten 90 Tage (kleinste Quadrate) und rechnet, wann sie das Ziel erreicht.
function zielPrognose(uid, ziel) {
  if (stagnation(uid)) return { text: "Gerade stagniert dein Maximum (siehe oben). Mit neuem Fortschritt erscheint hier wieder eine Prognose." };
  const v = verlaufUebung(uid).filter((d) => d.t >= jetzt() - 90 * 864e5); if (v.length < 3) return { text: "Für eine Prognose braucht es 3 Trainings mit dieser Übung in den letzten 90 Tagen." };
  const n = v.length, mx = v.reduce((a, d) => a + d.t, 0) / n, my = v.reduce((a, d) => a + d.e1rm, 0) / n;
  const steig = v.reduce((a, d) => a + (d.t - mx) * (d.e1rm - my), 0) / (v.reduce((a, d) => a + (d.t - mx) ** 2, 0) || 1), jetztWert = my + steig * (jetzt() - mx);
  const proMonat = steig * 30 * 864e5; if (!(proMonat > 0.05)) return { text: "Gerade geht es nicht nach oben. Mit Fortschritt erscheint hier, wann du das Ziel etwa erreichst.", proMonat };
  const wann = jetzt() + (ziel - jetztWert) / steig; if (wann <= jetzt()) return { text: "Fast geschafft: Nach deinem Trend bist du schon da.", proMonat };
  const d = new Date(wann), monate = (wann - jetzt()) / (30 * 864e5);
  return { text: monate > 24 ? "Nach deinem Trend dauert das noch über zwei Jahre. Kleinere Zwischenziele motivieren oft mehr." : "Nach deinem Trend (+" + kgText(Math.round(proMonat * 10) / 10) + " kg im Monat) etwa im " + ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"][d.getMonth()] + " " + d.getFullYear() + ".", proMonat, wann };
}
function zielTeil(u, r) {
  if (standardBereich(u.id).einheit !== "wdh" || u.geraet === "kg") return null;
  const E = S.db.einst, ziele = E.ziele || {}, ziel = ziele[u.id], aktuell = r.e1rm || 0;
  const setzen = (wert) => { const z = zahl(wert); E.ziele = { ...(E.ziele || {}) }; if (z > 0 && z < 1000) E.ziele[u.id] = z; else delete E.ziele[u.id]; E.t = jetzt(); sichern(); S.zielBearbeiten = false; render(); };
  if (!ziel || S.zielBearbeiten) { const feld = h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "ziel-kg", placeholder: aktuell ? kgText(Math.ceil((aktuell * 1.1) / 2.5) * 2.5) : "kg", "aria-label": "Ziel für das Maximum in kg", value: ziel ? kgText(ziel) : null });
    return h("section", { class: "karte stapel", "data-k": "ziel" }, h("h2", null, "Ziel"), h("p", { class: "klein leise" }, "Welches Maximum (eine Wiederholung) willst du schaffen? Das Kraftbuch zeigt dir den Weg und wann du es nach deinem Trend etwa erreichst."),
      h("div", { class: "zeile" }, feld, h("span", { class: "leise" }, "kg"), knopf("Ziel setzen", () => setzen(feld.value), "ziel-setzen", "klein haupt"), ziel ? knopf("Entfernen", () => setzen(0), "ziel-weg", "klein zweit") : null)); }
  const v = verlaufUebung(u.id), start = v.length ? v[0].e1rm : 0, anteil = Math.max(0, Math.min(1, ziel > start ? (aktuell - start) / (ziel - start) : aktuell >= ziel ? 1 : 0)), p = zielPrognose(u.id, ziel), da = aktuell >= ziel;
  return h("section", { class: "karte stapel", "data-k": "ziel" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Ziel: " + kgText(ziel) + " kg"), h("button", { type: "button", class: "text-knopf klein", "data-k": "ziel-aendern", onclick: () => { S.zielBearbeiten = true; render(); } }, "Ändern")),
    h("div", { class: "ziel-balken" + (da ? " da" : "") }, h("i", { style: "width:" + Math.round(anteil * 100) + "%" })),
    h("div", { class: "zeile klein" }, h("span", { class: "leise dehn" }, "Start " + kgText(Math.round(start * 2) / 2) + " kg"), h("strong", null, "jetzt " + kgText(Math.round(aktuell * 2) / 2) + " kg")),
    h("p", { class: "klein", "data-k": "ziel-prognose" }, da ? "Geschafft! Zeit für ein neues Ziel." : p.text));
}
function zieleUebersicht() { // ab 3.47: alle Ziele im Fortschritt, Antippen öffnet die Übung
  const ziele = Object.entries(S.db.einst.ziele || {}).filter(([, z]) => z > 0); if (!ziele.length) return null;
  return h("section", { class: "karte stapel", "data-k": "ziele" }, h("h2", null, "Deine Ziele"),
    ziele.map(([u, z]) => { const r = rekorde(u), v = verlaufUebung(u), start = v.length ? v[0].e1rm : 0, a = Math.max(0, Math.min(1, z > start ? (r.e1rm - start) / (z - start) : r.e1rm >= z ? 1 : 0));
      return h("button", { type: "button", class: "ziel-zeile", "data-k": "ziel-" + u, onclick: () => zeige("uebung", { id: u }) },
        h("div", { class: "zeile" }, h("span", { class: "fett dehn" }, uebung(u).name), h("span", { class: "klein leise zahl" }, kgText(Math.round(r.e1rm * 2) / 2) + " / " + kgText(z) + " kg")),
        h("div", { class: "ziel-balken klein-balken" + (r.e1rm >= z ? " da" : "") }, h("i", { style: "width:" + Math.round(a * 100) + "%" }))); }));
}

// Woche im Vergleich (ab 3.48, wie der Wochenbericht bei Strava): diese Woche bis jetzt gegen die letzte Woche bis zum gleichen Zeitpunkt.
function wochenZahlen(von, bis) {
  const z = { n: 0, saetze: 0, vol: 0, rek: 0 };
  for (const tr of trainingsNeu()) { if (tr.start < von || tr.start >= bis || tr.mobility) continue; z.n++;
    for (const x of tr.uebungen) for (const s of x.saetze) if (zaehlt(s)) { z.saetze++; z.vol += s.kg * s.wdh; if (s.rekord) z.rek++; } }
  return z;
}
function wochenVergleich() {
  if (karteAus("wochenvergleich")) return null; // ab 3.67 ausblendbar
  const ab = new Date(montag(jetzt())); ab.setHours(0, 0, 0, 0); const jetztT = jetzt(), w = 7 * 864e5, a = wochenZahlen(ab.getTime(), jetztT + 1), b = wochenZahlen(ab.getTime() - w, jetztT - w + 1);
  if (!a.n && !b.n) return null;
  const tag = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][new Date().getDay()];
  const zeile = (k, t, x, y, fmt) => { const d = x - y; return h("div", { class: "vergleich-zeile", "data-k": "wv-" + k }, h("span", { class: "leise dehn" }, t), h("strong", { class: "zahl" }, fmt(x)),
    h("span", { class: "klein vergleich-diff " + (d > 0 ? "plus" : d < 0 ? "minus" : "leise") }, d ? (d > 0 ? "▲ " : "▼ ") + fmt(Math.abs(d)) : "±0")); };
  const t = (v) => kgText(Math.round(v / 100) / 10) + " t";
  return h("section", { class: "karte stapel", "data-k": "wochenvergleich" }, h("h2", null, "Woche im Vergleich"), h("p", { class: "klein leise" }, "Diese Woche bis jetzt gegen die letzte Woche bis " + tag + " zur gleichen Uhrzeit."),
    zeile("n", "Trainings", a.n, b.n, String), zeile("saetze", "Arbeitssätze", a.saetze, b.saetze, String), zeile("vol", "Bewegtes Gewicht", a.vol, b.vol, t), zeile("rek", "Rekorde", a.rek, b.rek, String));
}

// Wochen-Rangliste unter Freunden (ab 3.49, wie die Bestenliste in Strava-Clubs): aus dem Wochenstand, den jede Person ohnehin teilt
// (gym/<uid>: woche, saetze, t). Stände von vor diesem Montag zählen als 0. Nur mit mindestens einem Freund, im Reiter Freunde über dem Feed.
function wochenRangliste() {
  if (karteAus("rangliste")) return null; // ab 3.67 ausblendbar
  const freunde = ((S.freunde || {}).liste || []).filter((f) => !f.leer && !f.gesperrt); if (!freunde.length || !S.nutzer) return null;
  const ab = new Date(montag(jetzt())); ab.setHours(0, 0, 0, 0); const ich = gymStand();
  const alle = [{ uid: S.nutzer.uid, name: meinName(), woche: ich.woche, saetze: ich.saetze, ich: true }, ...freunde.map((f) => ({ uid: f.uid, name: f.name || "Freund", woche: (f.t || 0) >= ab.getTime() ? f.woche || 0 : 0, saetze: (f.t || 0) >= ab.getTime() ? f.saetze || 0 : 0 }))]
    .sort((a, b) => b.saetze - a.saetze || b.woche - a.woche || String(a.name).localeCompare(String(b.name)));
  const max = Math.max(1, ...alle.map((x) => x.saetze));
  return h("section", { class: "karte stapel rangliste", "data-k": "rangliste" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Diese Woche"), h("span", { class: "klein leise" }, "Arbeitssätze")),
    alle.slice(0, 8).map((x, i) => h("div", { class: "rang-zeile" + (x.ich ? " ich" : ""), "data-k": "rang-" + (x.ich ? "ich" : i) },
      h("span", { class: "rang-platz zahl" + (i < 3 && x.saetze ? " p" + (i + 1) : "") }, String(i + 1)), avatarVon(x.name, "", x.uid),
      h("span", { class: "stapel eng dehn rang-mitte" }, h("span", { class: "fett", translate: "no" }, x.ich ? "Du" : x.name), h("span", { class: "rang-balken" }, h("i", { style: "width:" + Math.round((x.saetze / max) * 100) + "%" }))),
      h("span", { class: "rang-wert zahl" }, String(x.saetze), h("small", null, x.woche === 1 ? "1 Training" : x.woche + " Trainings")))));
}

// „Neu im Kraftbuch“ (ab 3.50): einmalige Karte oben auf der Startseite mit den Neuerungen der Nachtschicht. Weg mit „Verstanden“
// (einst.neuGesehen, geht auf andere Geräte mit). Wer das Kraftbuch neu anfängt (noch kein Training), sieht sie nicht.
function neuKarte() {
  const E = S.db.einst, stand = "3.101"; if (E.neuGesehen === stand || !trainingsNeu().length) return null; /* ab 3.101 neuer Stand: das Neue vom 11.12. zuerst */
  const punkte = [["kamera", "Nährwerte mit KI schätzen", "Foto der Mahlzeit, die KI trägt Kalorien und Eiweiß ein"], ["liste", "Programme GZCLP und Push/Pull/Beine", "Vorlagen › Fertige, mit Tag für Tag im Plan"],
    ["plus", "Import aus Strong und Hevy", "auch der neue Strong-Export und kopierter Text, in den Einstellungen"], ["funken", "Reserve zählt", "4+ in Reserve macht den nächsten Satz schwerer"],
    ["notiz", "Notizen als Haftnotiz", "je Übung und fürs ganze Training"], ["funken", "Vorschlag für heute", "passend zu erholten Muskeln, hier auf der Startseite"],
    ["kurve", "Kraftrechner, Ziele, alle Bestwerte", "in jeder Übung und im Fortschritt"], ["uhr", "Wenig Zeit? Kürzere Version jeder Vorlage", "Uhr-Knopf an der Vorlage"],
    ["pokal", "Erfolge, Jahresrückblick, Rangliste", "im Profil, im Fortschritt und bei Freunden"]];
  return h("section", { class: "karte stapel neu-karte", "data-k": "neu-karte" }, h("div", { class: "zeile" }, h("span", { class: "neu-marke" }, "Neu"), h("h2", { class: "dehn" }, "Neu im Kraftbuch")),
    h("ul", { class: "neu-liste" }, (S.neuAlle ? punkte : punkte.slice(0, 3)).map(([i, t, z]) => h("li", null, h("span", { class: "neu-symbol" }, ic(i)), h("span", { class: "stapel eng" }, h("strong", null, t), h("span", { class: "klein leise" }, z))))),
    S.neuAlle ? null : h("button", { type: "button", class: "text-knopf klein links", "data-k": "neu-alle", onclick: () => { S.neuAlle = true; render(); } }, "Und " + (punkte.length - 3) + " weitere zeigen"), /* ab 3.69 kompakt */
    knopf("Verstanden", () => { E.neuGesehen = stand; E.t = jetzt(); sichern(); render(); }, "neu-ok", "zweit breit"));
}

// Fortschrittsfotos (ab 3.51, Ideenliste der Nachtschicht; Vorbild: Fotovergleich in MacroFactor und Hevy). Die Fotos bleiben nur auf diesem
// Gerät (IndexedDB unter "koerperbild-<id>"), sie gehen nie ins Internet. Synchronisiert wird nur der Eintrag S.db.koerper["bild-YYYY-MM-DD"]
// = { id, t, datum, bild: true }, damit ein zweites Gerät sagen kann, dass es ein Foto auf dem anderen Gerät gibt. Vergleich: erstes Foto
// (oder das angetippte) neben dem neuesten, jeweils mit Datum und dem Körpergewicht aus derselben Woche.
function bildListe() { return lebend(S.db.koerper || {}).filter((e) => e.bild).sort((a, b) => a.datum - b.datum); }
function koerperBild(id) {
  const k = "koerperbild-" + id, da = FOTOS.get(k); if (da && da.startsWith("data:")) return da;
  if (!da) { FOTOS.set(k, "laedt"); fotoIdb("get", k).then((d) => { FOTOS.set(k, d || "fehlt"); renderLeise(); }, () => { FOTOS.set(k, "fehlt"); renderLeise(); }); }
  return null;
}
async function bildHinzu(datei) {
  S.bildLaedt = true; render();
  try {
    const daten = await bildVerkleinern(datei); if (!daten) throw new Error("gross");
    const d = new Date(); d.setHours(12, 0, 0, 0); const id = "bild-" + tagSchluessel(d);
    await fotoIdb("put", "koerperbild-" + id, daten); FOTOS.set("koerperbild-" + id, daten);
    S.db.koerper[id] = { id, t: jetzt(), datum: d.getTime(), bild: true }; S.bildVorher = null; sichern(); S.hinweis = "Foto gespeichert. Es bleibt nur auf diesem Gerät.";
  } catch (x) { S.hinweis = "Dieses Foto lässt sich nicht speichern. Nimm ein anderes."; }
  S.bildLaedt = false; render();
}
function bildLoeschen(id) {
  const e = S.db.koerper[id]; if (!e) return;
  if (S.bildWegFrage !== id) { S.bildWegFrage = id; S.hinweis = "Nochmal tippen zum Löschen. Das Foto ist danach weg."; return render(); }
  S.bildWegFrage = null;
  S.db.koerper[id] = { id, t: jetzt(), weg: true }; FOTOS.delete("koerperbild-" + id); fotoIdb("del", "koerperbild-" + id).catch(() => {});
  if (S.bildVorher === id) S.bildVorher = null; sichern(); S.hinweis = "Foto gelöscht."; render();
}
function gewichtUm(datum) {
  let best = null; for (const g of gewichte()) { const ab = Math.abs(g.datum - datum); if (ab <= 7 * 864e5 && (!best || ab < best.ab)) best = { kg: g.kg, ab }; }
  return best ? best.kg : null;
}
function bildKachel(e, titel) {
  const src = koerperBild(e.id), kg = gewichtUm(e.datum);
  return h("figure", { class: "bild-kachel", "data-k": "bild-" + titel.toLowerCase() },
    src ? h("img", { src, alt: titel + " am " + datumText(e.datum) }) : h("div", { class: "bild-leer klein leise" }, FOTOS.get("koerperbild-" + e.id) === "fehlt" ? "Foto liegt auf einem anderen Gerät" : "Foto lädt …"),
    h("figcaption", null, h("strong", null, titel), h("span", { class: "klein leise" }, datumText(e.datum) + (kg ? " · " + kgText(kg) + " kg" : ""))));
}
function bilderTeil() {
  if (karteAus("bilder")) return null; // ab 3.67 ausblendbar
  const liste = bildListe(), neu = liste[liste.length - 1];
  const vorher = liste.find((e) => e.id === S.bildVorher && e !== neu) || (liste.length > 1 ? liste[0] : null);
  const datei = h("input", { type: "file", accept: "image/*", class: "unsichtbar", "aria-label": "Foto wählen", tabindex: "-1", "data-k": "bild-datei", onchange: (ev) => { const f = ev.target.files && ev.target.files[0]; if (f) bildHinzu(f); } });
  const tage = vorher ? Math.round((neu.datum - vorher.datum) / 864e5) : 0;
  return h("section", { class: "karte stapel", "data-k": "bilder" },
    h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Fortschrittsfotos"), datei,
      h("button", { type: "button", class: "text-knopf", "data-k": "bild-neu", disabled: !!S.bildLaedt, onclick: () => datei.click() }, ic("plus"), S.bildLaedt ? "Speichert …" : "Foto")),
    !liste.length ? h("p", { class: "klein leise" }, "Mach alle zwei bis vier Wochen ein Foto, am besten morgens, im selben Licht und in derselben Pose. Die Fotos bleiben nur auf diesem Handy.") : null,
    neu && !vorher ? h("div", { class: "bild-vergleich eins" }, bildKachel(neu, "Erstes Foto")) : null,
    vorher ? h("div", { class: "bild-vergleich" }, bildKachel(vorher, "Vorher"), bildKachel(neu, "Jetzt")) : null,
    vorher ? h("p", { class: "klein leise", "data-k": "bild-abstand" }, tage + " Tage dazwischen" + (liste.length > 2 ? ". Tippe unten ein Foto an, um es als „Vorher“ zu nehmen." : ".")) : null,
    liste.length > 1 ? h("div", { class: "bild-streifen" }, liste.map((e) => { const src = koerperBild(e.id);
      return h("div", { class: "bild-mini" + (vorher && e.id === vorher.id ? " an" : "") },
        h("button", { type: "button", class: "bild-mini-knopf", "data-k": "bild-wahl-" + e.id, "aria-label": "Foto vom " + datumText(e.datum) + " vergleichen", onclick: () => { S.bildVorher = e.id; render(); } },
          src ? h("img", { src, alt: "" }) : h("span", { class: "bild-leer" }), h("span", { class: "klein" }, datumText(e.datum))),
        h("button", { type: "button", class: "bild-weg", "data-k": "bild-weg-" + e.id, "aria-label": "Foto vom " + datumText(e.datum) + " löschen", onclick: () => bildLoeschen(e.id) }, S.bildWegFrage === e.id ? "Weg?" : "×")); })) : null,
    liste.length === 1 ? h("button", { type: "button", class: "text-knopf klein", "data-k": "bild-weg-" + neu.id, onclick: () => bildLoeschen(neu.id) }, S.bildWegFrage === neu.id ? "Wirklich löschen?" : "Foto löschen") : null);
}

// Muskeln über 12 Wochen (ab 3.52, Ideenliste; Vorbild: Hevy „Muscle distribution“ und Fitbod, hier als Wärmekarte). Zeilen = Muskeln,
// Spalten = Wochen (Montag bis Sonntag), Farbe wie die Muskelkarte (stufeVon gegen RICHTWERT). Rechts der Schnitt der abgeschlossenen
// Wochen. Darunter ein Satz, welche Muskeln im Schnitt unter dem Richtwert bleiben. Erst ab Trainings in mindestens drei verschiedenen Wochen.
function muskelWochen(anzahl) {
  const d = montag(jetzt()), wochen = [];
  for (let i = 0; i < anzahl; i++) { const s = new Date(d); s.setHours(0, 0, 0, 0); wochen.unshift({ start: s.getTime(), n: {}, tr: 0 }); d.setDate(d.getDate() - 7); }
  for (const tr of trainingsNeu()) { if (tr.mobility || tr.start < wochen[0].start) continue; const w = [...wochen].reverse().find((x) => tr.start >= x.start); w.tr++;
    for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt).length; if (!z) continue; const m = muskelnVon(x.u);
      for (const k of m.haupt) w.n[k] = (w.n[k] || 0) + z; for (const k of m.hilf) w.n[k] = (w.n[k] || 0) + z / 2; } }
  return wochen;
}
function muskelVerlaufTeil() {
  if (karteAus("muskelverlauf")) return null; // ab 3.67 ausblendbar
  const wochen = muskelWochen(12), aktiv = wochen.filter((w) => w.tr).length; if (aktiv < 3) return null;
  const fertig = wochen.slice(0, -1), erste = fertig.findIndex((w) => w.tr), basis = erste < 0 ? [] : fertig.slice(erste);
  const schnitt = (k) => basis.length ? basis.reduce((s, w) => s + (w.n[k] || 0), 0) / basis.length : 0;
  const anteil = (k) => schnitt(k) / (RICHTWERT[k] || [10, 20])[0];
  const zuWenig = MUSKELN.filter(([k]) => anteil(k) < 0.5).sort((x, y) => anteil(x[0]) - anteil(y[0])).slice(0, 4).map(([, t]) => t);
  const raster = h("div", { class: "mv-raster", "data-k": "mv-raster", style: "--n:" + wochen.length, role: "group", "aria-label": "Sätze pro Muskel und Woche, letzte 12 Wochen" },
    h("span", { class: "mv-kopf" }), wochen.map((w, i) => h("span", { class: "mv-kopf mini leise" }, i % 4 === (wochen.length - 1) % 4 /* ab 3.82: jede 4. Woche, sonst überlappen die Daten */ ? new Date(w.start).toLocaleDateString("de-DE", { day: "numeric", month: "numeric" }) : "")), h("span", { class: "mv-kopf mini leise" }, "Ø"),
    MUSKELN.map(([k, t]) => [h("button", { type: "button", class: "mv-name klein" + (S.mvWahl === k ? " an" : ""), "data-k": "mv-name-" + k, "aria-expanded": S.mvWahl === k ? "true" : "false", onclick: () => { S.mvWahl = S.mvWahl === k ? null : k; render(); } }, t),
      wochen.map((w, i) => { const z = Math.round((w.n[k] || 0) * 2) / 2; return h("span", { class: "mv-zelle stufe-" + stufeVon(k, z) + (i === wochen.length - 1 ? " jetzt" : ""), title: t + ", Woche ab " + datumText(w.start) + ": " + kgText(z) + " Sätze" }); }),
      h("span", { class: "mv-schnitt klein zahl", "data-k": "mv-" + k }, kgText(Math.round(schnitt(k) * 2) / 2))]));
  return h("section", { class: "karte stapel", "data-k": "muskelverlauf" }, h("h2", null, "Muskeln über 12 Wochen"),
    h("p", { class: "klein leise" }, "Jede Spalte eine Woche, ganz rechts die laufende. Farben wie oben bei der Muskelkarte. Ø = Sätze pro Woche im Schnitt seit deinem ersten Training in diesem Zeitraum, ohne die laufende Woche."),
    raster, S.mvWahl ? muskelUebungen(S.mvWahl) : h("p", { class: "mini leise" }, "Tippe auf einen Muskel für passende Übungen."),
    zuWenig.length ? h("p", { class: "klein", "data-k": "mv-zuwenig" }, h("span", { class: "fett" }, "Kommt zu kurz: "), zuWenig.join(", ") + ". Im Schnitt am weitesten unter dem Richtwert.")
      : h("p", { class: "klein", "data-k": "mv-zuwenig" }, "Alle Muskeln bekommen im Schnitt mindestens die Hälfte des Richtwerts. Gut verteilt."));
}

// Eiweiß-Zähler (ab 3.53, Ideenliste; Vorbild: MacroFactor, aber nur das eine Makro, das fürs Krafttraining zählt). Im Blatt „Mahlzeit“
// ein Feld für Gramm Eiweiß mit Schnellknöpfen, gespeichert in e.makros.eiweiss (quelle "hand"). Tagesziel 1,6 g je kg Körpergewicht
// (Morton 2018: Nutzen flacht ab etwa 1,6 g/kg ab), ohne eingetragenes Gewicht 1,6 × 75 kg. Ring im Essen-Tagebuch, Kurzinfo auf der Trainingsseite.
function eiweissZiel() { const g = gewichte(), kg = g.length ? g[g.length - 1].kg : 0; return { g: Math.round(1.6 * (kg || 75) / 5) * 5, geschaetzt: !kg }; }
function eiweissHeute(liste) { return liste.reduce((s, e) => s + (e.makros && e.makros.eiweiss > 0 ? e.makros.eiweiss : 0), 0); }
function eiweissUebernehmen(e, D) {
  if (D.eiweiss == null) return; const roh = String(D.eiweiss).trim(), z = Math.round(zahl(roh));
  if (!roh) { if (e.makros && e.makros.quelle === "hand") { const m = { ...e.makros }; delete m.eiweiss; e.makros = Object.keys(m).filter((k) => k !== "quelle" && k !== "t").length ? m : undefined; if (!e.makros) delete e.makros; } return; }
  if (z >= 0 && z <= 400) e.makros = { ...(e.makros || {}), eiweiss: z, quelle: (e.makros && e.makros.quelle) || "hand", t: jetzt() };
}
function eiweissFeld(D) {
  const feld = h("input", { class: "zahl-eingabe", inputmode: "numeric", "data-k": "essen-eiweiss", placeholder: "g", "aria-label": "Eiweiß in Gramm", oninput: (e) => { D.eiweiss = e.target.value; } });
  feld.value = D.eiweiss || "";
  const plus = (n) => h("button", { type: "button", class: "chip", "data-k": "eiweiss-plus-" + n, onclick: () => { D.eiweiss = String(Math.round(zahl(D.eiweiss || "0") || 0) + n); feld.value = D.eiweiss; } }, "+" + n);
  return h("div", { class: "stapel eng" }, h("span", { class: "klein leise" }, "Eiweiß (freiwillig)"),
    h("div", { class: "zeile umbruch eiweiss-zeile" }, feld, h("span", { class: "klein leise" }, "g"), plus(10), plus(20), plus(30)),
    h("p", { class: "mini leise" }, "Grob reicht: 100 g Hähnchen oder Quark etwa 25 g, 3 Eier etwa 20 g, ein Shake etwa 25 g."));
}
function eiweissKurz(liste) { const n = eiweissHeute(liste), k = tagSumme(liste).kcal; return (n ? " · " + n + " / " + eiweissZiel().g + " g Eiweiß" : "") + (k ? " · " + k.toLocaleString("de-DE") + " kcal" : ""); } /* ab 3.105 mit Kalorien */
function eiweissKarte(alle) {
  const heute = new Date(jetzt()); heute.setHours(0, 0, 0, 0);
  const n = eiweissHeute(alle.filter((e) => e.zeit >= heute.getTime())), ziel = eiweissZiel();
  const tage = []; for (let i = 6; i >= 1; i--) { const ab = heute.getTime() - i * TAG; tage.push(eiweissHeute(alle.filter((e) => e.zeit >= ab && e.zeit < ab + TAG))); }
  const mitWert = tage.filter((x) => x > 0), schnitt = mitWert.length ? Math.round(mitWert.reduce((a, b) => a + b, 0) / mitWert.length) : 0;
  return h("section", { class: "karte zeile eiweiss-karte", "data-k": "eiweiss-karte" },
    h("div", { class: "ring-box", role: "img", "aria-label": n + " von " + ziel.g + " g Eiweiß heute" }, zielRing(n, ziel.g), h("span", { class: "ring-zahl zahl" }, h("b", { class: "eiweiss-zahl" }, String(n)), "g")),
    h("div", { class: "stapel eng dehn" }, h("strong", null, "Eiweiß heute: " + n + " von " + ziel.g + " g"),
      h("span", { class: "klein leise", "data-k": "eiweiss-info" }, n >= ziel.g ? "Ziel erreicht. Mehr bringt für die Muskeln kaum noch etwas." : "Noch " + (ziel.g - n) + " g. " + (ziel.geschaetzt ? "Ziel für 75 kg, trag im Fortschritt dein Gewicht ein." : "Ziel: 1,6 g pro kg Körpergewicht.")),
      schnitt ? h("span", { class: "mini leise" }, "Schnitt der letzten Tage mit Einträgen: " + schnitt + " g") : null,
      (() => { const k = tagSumme(alle.filter((e) => e.zeit >= heute.getTime())); return k.kcal ? h("span", { class: "mini leise", "data-k": "kcal-heute" }, "Kalorien heute: " + k.kcal.toLocaleString("de-DE") + " kcal") : null; })())); /* ab 3.105 */
}

// Leichte Woche (Deload, ab 3.54, Ideenliste). Vorbild: RP Hypertrophy und Juggernaut planen Deloads ein, Strong und Hevy kennen sie nicht.
// einst.leicht = { ab, bis } (7 Tage). In dieser Zeit: jedes Training aus einer Vorlage startet mit der Hälfte der Arbeitssätze (aufgerundet),
// der erste Arbeitssatz schlägt etwa 10 Prozent weniger vor, das Training trägt tr.leicht und zählt weder für die Steigerung (letzteZwei)
// noch für Planänderungen. Vorschlag auf der Startseite nach 6 Wochen am Stück ohne leichte Woche (Bell u. a. 2023: meist alle 4 bis 8 Wochen),
// „Später“ blendet ihn 14 Tage aus (einst.leichtSpaeter). Außerdem ein Knopf im Stagnations-Hinweis der Übung.
function leichteWoche() { const L = S.db.einst.leicht; return L && L.bis > jetzt() ? L : null; }
function leichtAnwenden(A) {
  if (!A || !leichteWoche() || A.mobility) return; A.leicht = true;
  for (const x of A.uebungen) { const arbeit = x.saetze.filter((s) => s.art !== "w").length, weg = arbeit - Math.ceil(arbeit / 2);
    for (let i = 0; i < weg; i++) { const j = x.saetze.map((s) => s.art !== "w").lastIndexOf(true); if (j >= 0) x.saetze.splice(j, 1); } }
}
function leichtStarten() { const E = S.db.einst, t = jetzt(); E.leicht = { ab: t, bis: t + 7 * TAG }; E.t = t; sichern(); S.hinweis = "Leichte Woche läuft 7 Tage: halbe Sätze, etwa 10 Prozent weniger Gewicht."; render(); }
function leichtBeenden() { const E = S.db.einst; E.leicht = { ...(E.leicht || {}), bis: jetzt() - 1 }; E.t = jetzt(); if (S.aktiv) delete S.aktiv.leicht; sichern(); S.hinweis = "Leichte Woche beendet."; render(); }
function leichtFaellig() {
  const E = S.db.einst, letzt = E.leicht ? E.leicht.ab : 0;
  return serieWochen() >= 6 && jetzt() - letzt > 6 * 7 * TAG && !(E.leichtSpaeter > jetzt() - 14 * TAG) && trainingsNeu().length >= 12;
}
function leichtKarte(oben) {
  const L = leichteWoche();
  if (L) { if (!oben) return null; const rest = Math.max(1, Math.ceil((L.bis - jetzt()) / TAG));
    return h("section", { class: "karte zeile leicht-karte", "data-k": "leicht-karte" }, h("span", { class: "neu-symbol" }, ic("uhr")),
      h("div", { class: "stapel eng dehn" }, h("strong", null, "Leichte Woche"), h("span", { class: "klein leise" }, "Noch " + rest + (rest === 1 ? " Tag" : " Tage") + ". Halbe Sätze, etwa 10 Prozent weniger Gewicht.")),
      h("button", { type: "button", class: "text-knopf klein", "data-k": "leicht-ende", onclick: leichtBeenden }, "Beenden")); }
  if (oben || !leichtFaellig()) return null;
  return h("section", { class: "karte stapel eng leicht-karte", "data-k": "leicht-vorschlag" },
    h("strong", null, serieWochen() + " Wochen am Stück trainiert. Zeit für eine leichte Woche?"),
    h("p", { class: "klein leise" }, "Eine Woche mit halben Sätzen und etwas weniger Gewicht lässt Gelenke und Kopf durchatmen. Danach geht es meist mit mehr Schwung weiter. Viele planen das alle 4 bis 8 Wochen ein."),
    h("div", { class: "zeile" }, knopf("Leichte Woche starten", leichtStarten, "leicht-start", "haupt klein dehn"),
      knopf("Später", () => { const E = S.db.einst; E.leichtSpaeter = jetzt(); E.t = jetzt(); sichern(); render(); }, "leicht-spaeter", "zweit klein")));
}
function leichtHinweis(A) { return A && A.leicht ? h("p", { class: "klein leicht-band", "data-k": "leicht-band" }, "Leichte Woche: halbe Sätze, Gewicht etwa 10 Prozent runter. Zählt nicht für die Steigerung.") : null; }

// Trainingszeiten im Kalender (ab 3.55, Ideenliste „Erinnerung“). Eine Web-App kann ohne Server keine verlässlichen Erinnerungen schicken,
// der Kalender des Handys schon: Tage und Uhrzeit wählen, „In den Kalender“ lädt eine .ics-Datei mit je einem wöchentlichen Termin pro Tag und
// einer Erinnerung 30 Minuten vorher (iPhone: „Alle hinzufügen“). Ortszeit ohne Zeitzone, Dauer aus dem Schnitt der letzten Trainings (sonst 60 min).
// Wahl in einst.kalender = { tage: [0..6, Montag = 0], zeit: "18:00" }.
function kalenderWahl() { const K = S.db.einst.kalender || {}; return { tage: Array.isArray(K.tage) ? K.tage : [0, 2, 4], zeit: /^\d\d:\d\d$/.test(K.zeit || "") ? K.zeit : "18:00" }; }
function kalenderSetzen(teil) { const E = S.db.einst; E.kalender = { ...kalenderWahl(), ...teil }; E.t = jetzt(); sichern(); render(); }
function kalenderDauer() {
  const d = trainingsNeu().slice(0, 10).map((tr) => tr.ende - tr.start).filter((ms) => ms >= 15 * 60000 && ms <= 3 * 3600000);
  return d.length ? Math.max(30, Math.round(d.reduce((a, b) => a + b, 0) / d.length / 60000 / 5) * 5) : 60;
}
function kalenderText() {
  const W = kalenderWahl(), [hh, mm] = W.zeit.split(":").map(Number), dauer = kalenderDauer(), zwei = (n) => String(n).padStart(2, "0");
  const fmt = (d) => d.getFullYear() + zwei(d.getMonth() + 1) + zwei(d.getDate()) + "T" + zwei(d.getHours()) + zwei(d.getMinutes()) + "00";
  const stempel = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""), P = aktiverPlan();
  const zeilen = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kraftbuch//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  const tageSortiert = W.tage.slice().sort(), planTage = P && P.tage && P.tage.length === tageSortiert.length ? P.tage.map((id) => S.db.vorlagen[id]).filter((v) => v && !v.weg) : [];
  tageSortiert.forEach((t, ti) => { // ab 3.65: gleich viele Tage wie im Plan → jeder Termin trägt den Namen seines Plantags
    const vorlage = planTage.length === tageSortiert.length ? planTage[ti] : null;
    const d = new Date(jetzt()); d.setHours(hh, mm, 0, 0); const heute = (d.getDay() + 6) % 7; d.setDate(d.getDate() + ((t - heute + 7) % 7)); if (d.getTime() < jetzt()) d.setDate(d.getDate() + 7);
    const ende = new Date(d.getTime() + dauer * 60000);
    zeilen.push("BEGIN:VEVENT", "UID:kraftbuch-" + t + "-" + W.zeit.replace(":", "") + "@kraftbuch", "DTSTAMP:" + stempel, "DTSTART:" + fmt(d), "DTEND:" + fmt(ende),
      "RRULE:FREQ=WEEKLY", "SUMMARY:" + (vorlage ? "Training: " + String(vorlage.name).replace(/[,;\\\n]/g, " ") : "Training" + (P && P.name ? " (" + String(P.name).replace(/[,;\\]/g, " ") + ")" : "")),
      "DESCRIPTION:Geplant im Kraftbuch" + (vorlage ? ": " + vorlage.uebungen.map((x) => uebung(x.u).name).join(" · ").replace(/[,;\\\n]/g, " ").slice(0, 300) : ""),
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Gleich Training", "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT");
  });
  zeilen.push("END:VCALENDAR"); return zeilen.join("\r\n");
}
function kalenderSpeichern() {
  if (!kalenderWahl().tage.length) { S.hinweis = "Wähl mindestens einen Tag."; return render(); }
  const blob = new Blob([kalenderText()], { type: "text/calendar;charset=utf-8" }), a = h("a", { href: URL.createObjectURL(blob), download: "Kraftbuch-Trainingszeiten.ics" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  S.hinweis = "Kalenderdatei gespeichert. Öffne sie, um die Termine hinzuzufügen."; render();
}
function kalenderTeil() {
  const W = kalenderWahl();
  return h("section", { class: "karte stapel", "data-k": "kalender-export" }, h("h2", null, "Trainingszeiten im Kalender"),
    h("p", { class: "klein leise" }, "Wöchentliche Termine mit Erinnerung 30 Minuten vorher, direkt im Kalender deines Handys. So erinnert dich das Handy, auch wenn das Kraftbuch zu ist."),
    h("div", { class: "kal-tage", role: "group", "aria-label": "Trainingstage" }, tagKurz().map((t, i) => h("button", { type: "button", class: "kal-tag", "data-k": "kal-tag-" + i, "aria-pressed": W.tage.includes(i) ? "true" : "false",
      onclick: () => kalenderSetzen({ tage: W.tage.includes(i) ? W.tage.filter((x) => x !== i) : [...W.tage, i] }) }, t))),
    h("div", { class: "stapel eng" } /* ab 3.79: Knopf unter der Uhrzeit, sonst überlappt die 12-Stunden-Anzeige */, h("label", { class: "zeile kal-zeit" }, h("span", { class: "klein leise" }, "Uhrzeit"),
      h("input", { type: "time", class: "suche", "data-k": "kal-zeit", value: W.zeit, onchange: (e) => { if (/^\d\d:\d\d$/.test(e.target.value)) kalenderSetzen({ zeit: e.target.value }); } })),
      knopf("In den Kalender", kalenderSpeichern, "kal-speichern", "haupt breit")),
    h("p", { class: "mini leise" }, "Dauer der Termine: " + kalenderDauer() + " Minuten (Schnitt deiner letzten Trainings)." + (aktiverPlan() ? " Wählst du so viele Tage wie dein Plan hat (" + aktiverPlan().tage.length + "), heißt jeder Termin wie sein Plantag." : "") + " Ändern sich die Zeiten, die alten Termine im Kalender löschen."));
}

// Sprungleiste im Fortschritt (ab 3.57): Die Seite ist mit allen Karten lang geworden. Chips unter den Kennzahlen springen weich zur Karte.
function sprungLeiste() {
  const ziele = [["wochenvergleich", "Woche"], ["fs-muskeln", "Muskeln"], ["fs-kraft", "Kraft"], ["ziele", "Ziele"], ["kraftniveau", "Niveau"], ["fs-koerper", "Körper"], ["bilder", "Fotos"]];
  return h("nav", { class: "sprung-leiste", "aria-label": "Springen zu" }, ziele.map(([k, t]) => h("button", { type: "button", class: "sprung-chip", "data-k": "sprung-" + k,
    onclick: () => { const el = document.querySelector('[data-k="' + k + '"]'); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); else { S.hinweis = "Dafür gibt es noch keine Daten."; render(); } } }, t)));
}

// Sätze per Sprache (ab 3.58, Ideenliste; Vorbild: keine der großen Apps kann das im Browser). Knopf „Satz sagen“ im laufenden Training,
// nur wenn der Browser Spracherkennung hat (Safari und Chrome: webkitSpeechRecognition). „80 Kilo 8 Wiederholungen“, „82,5 mal 6“,
// „8 Wiederholungen mit 80 Kilo“ oder nur „12 Wiederholungen“ füllt den nächsten offenen Satz (erste Übung mit offenem Satz) und hakt ihn ab.
function sprachZahlen(t) {
  const W = { null: 0, eins: 1, ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100 };
  const E = ["", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun"], Z = { zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
  t = t.toLowerCase().replace(/(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)/g, (m, a, b) => String(E.indexOf(a) + Z[b]));
  return t.replace(/[a-zäöüß]+/g, (w) => (w in W ? String(W[w]) : w)).replace(/(\d+)\s*(komma|,|\.)\s*(\d)/g, "$1.$3").replace(/(\d+)\s*und\s*(\d+)/g, (m, a, b) => (+a < 10 && +b >= 20 ? String(+a + +b) : m));
}
function sprachVerstehen(text) {
  const t = sprachZahlen(text), num = "(\\d+(?:\\.\\d)?)";
  const kgM = t.match(new RegExp(num + "\\s*(kilo|kg|kilogramm)")), wdhM = t.match(new RegExp(num + "\\s*(wiederholung|wdh|mal\\b|x\\b|×|stück)"));
  let kg = kgM ? +kgM[1] : null, wdh = wdhM ? +wdhM[1] : null;
  const zahlen = (t.match(/\d+(?:\.\d)?/g) || []).map(Number);
  if (kg == null && wdh == null && zahlen.length === 2) { kg = zahlen[0]; wdh = zahlen[1]; }
  else if (kg == null && wdh != null && zahlen.length === 2 && /mal|x|×/.test(wdhM[2])) { kg = zahlen[0]; wdh = zahlen[1]; }
  else if (kg != null && wdh == null && zahlen.length === 2) wdh = zahlen.find((z) => z !== kg) || null;
  if (wdh != null && !(wdh >= 1 && wdh <= 100 && Number.isInteger(wdh))) wdh = null;
  if (kg != null && !(kg >= 0 && kg <= 500)) kg = null;
  return wdh == null ? null : { kg, wdh };
}
function sprachSatz(text) {
  const A = S.aktiv; if (!A) return; const v = sprachVerstehen(text);
  if (!v) { S.hinweis = "Nicht verstanden: „" + text + "“. Sag zum Beispiel „80 Kilo 8 Wiederholungen“."; return render(); }
  for (let xi = 0; xi < A.uebungen.length; xi++) { const x = A.uebungen[xi], si = x.saetze.findIndex((s) => !s.ok); if (si < 0) continue;
    const s = x.saetze[si]; s.wdh = v.wdh; if (v.kg != null) s.kg = v.kg;
    S.hinweis = "Verstanden: " + (v.kg != null ? kgText(v.kg) + " kg × " : "") + v.wdh + " bei " + uebung(x.u).name + ", Satz " + (si + 1) + ".";
    return satzAbhaken(xi, si); }
  S.hinweis = "Alle Sätze sind abgehakt. Füge erst einen Satz hinzu."; render();
}
function sprachKnopf(A) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!A || !SR) return null;
  return h("button", { type: "button", class: "text-knopf klein sprach-knopf" + (S.sprachAn ? " an" : ""), "data-k": "sprach-knopf", "aria-label": "Satz per Sprache eintragen", onclick: () => {
    if (S.sprachAn) return; let r; try { r = new SR(); } catch (x) { S.hinweis = "Spracherkennung ist hier nicht verfügbar."; return render(); }
    r.lang = "de-DE"; r.interimResults = false; r.maxAlternatives = 3; S.sprachAn = true; render();
    r.onresult = (e) => { S.sprachAn = false; const alt = [...(e.results[0] || [])].map((a) => a.transcript); sprachSatz(alt.find((a) => sprachVerstehen(a)) || alt[0] || ""); };
    r.onerror = (e) => { S.sprachAn = false; const f = e && e.error; S.hinweis = f === "not-allowed" ? "Erlaube das Mikrofon in den Einstellungen des Browsers." : f === "service-not-allowed" ? "Spracheingabe geht hier nicht. Auf dem iPhone klappt sie im Safari-Tab, nicht in der App vom Home-Bildschirm." : "Nichts gehört. Versuch es nochmal."; render(); };
    r.onend = () => { if (S.sprachAn) { S.sprachAn = false; render(); } };
    r.start(); } }, ic("mikro"), S.sprachAn ? "Hört zu …" : "Satz sagen");
}
function kopfKnoepfe(A) { const [notizK, zettel] = trainingsNotizAktiv(A); return [h("div", { class: "kopf-knoepfe" }, mitKnopf(A, "aktiv"), notizK, sprachKnopf(A)), zettel]; }

// Gewichtstempo und Zielgewicht (ab 3.59, Vorbild: MacroFactor zeigt das Tempo des geglätteten Gewichts). Tempo = Änderung des Trends über
// die letzten bis zu 4 Wochen, umgerechnet auf eine Woche (mindestens 14 Tage Abstand). Einordnung nach gängigen Empfehlungen (Helms u. a. 2014:
// Abnehmen etwa 0,5 bis 1 % des Körpergewichts pro Woche, Aufbau eher langsam, etwa 0,25 bis 0,5 %). Zielgewicht in einst.gewichtZiel.
function gewichtTempo(kg) {
  if (kg.length < 3) return null; const letzt = kg[kg.length - 1], ab = letzt.datum - 28 * TAG;
  const start = kg.find((e) => e.datum >= ab) || kg[0]; const tage = (letzt.datum - start.datum) / TAG; if (tage < 14) return null;
  return { proWoche: (letzt.trend - start.trend) / tage * 7, jetzt: letzt.trend };
}
function gewichtTempoTeil(kg) {
  const t = gewichtTempo(kg), E = S.db.einst, ziel = E.gewichtZiel > 0 ? E.gewichtZiel : null; if (!t && !ziel) return gewichtZielEingabe(null);
  const r = t ? Math.round(t.proWoche * 100) / 100 : 0, proz = t ? Math.round((t.proWoche / t.jetzt) * 1000) / 10 : 0;
  const einordnung = !t ? null : proz <= -1.05 ? "Recht schnell. Um Muskeln zu halten, eher 0,5 bis 1 % pro Woche." : proz <= -0.45 ? "Gutes Tempo zum Abnehmen." : proz < -0.15 ? "Langsam nach unten, gut für Muskelerhalt." : proz <= 0.15 ? "Etwa stabil." : proz <= 0.55 ? "Ruhiger Aufbau, gut für wenig Fett dazu." : "Zügiger Aufbau. Für weniger Fett eher 0,25 bis 0,5 % pro Woche.";
  let prognose = null;
  if (ziel && t) { const rest = ziel - t.jetzt;
    prognose = Math.abs(rest) < 0.3 ? "Ziel " + kgText(ziel) + " kg erreicht." : Math.sign(rest) === Math.sign(t.proWoche) && Math.abs(t.proWoche) >= 0.05
      ? "Ziel " + kgText(ziel) + " kg: bei diesem Tempo in etwa " + Math.max(1, Math.round(rest / t.proWoche)) + " Wochen." : "Ziel " + kgText(ziel) + " kg: der Trend geht gerade nicht in diese Richtung."; }
  return h("div", { class: "stapel eng gewicht-tempo", "data-k": "gewicht-tempo" },
    t ? h("p", { class: "klein" }, h("span", { class: "fett" }, "Tempo: " + (r > 0 ? "+" : r < 0 ? "−" : "±") + kgText(Math.abs(r)) + " kg pro Woche"), " (" + (proz > 0 ? "+" : proz < 0 ? "−" : "±") + kgText(Math.abs(proz)) + " %). " + einordnung) : null,
    prognose ? h("p", { class: "klein", "data-k": "gewicht-prognose" }, prognose) : null, gewichtZielEingabe(ziel));
}
function gewichtZielEingabe(ziel) {
  if (!S.gewichtZielAuf) return h("button", { type: "button", class: "text-knopf klein links", "data-k": "gewicht-ziel-auf", onclick: () => { S.gewichtZielAuf = true; render(); } }, ziel ? "Zielgewicht ändern" : "Zielgewicht festlegen");
  const f = h("input", { class: "zahl-eingabe", inputmode: "decimal", "data-k": "gewicht-ziel", placeholder: ziel ? kgText(ziel) : "kg", "aria-label": "Zielgewicht in kg" });
  const setzen = (w) => { const E = S.db.einst; E.gewichtZiel = w; E.t = jetzt(); S.gewichtZielAuf = false; sichern(); render(); };
  return h("div", { class: "zeile" }, f, knopf("Speichern", () => { const z = zahl(f.value); if (!(z >= 30 && z <= 250)) { S.hinweis = "Trag ein Ziel zwischen 30 und 250 kg ein."; return render(); } setzen(Math.round(z * 10) / 10); }, "gewicht-ziel-ok", "klein haupt"),
    ziel ? knopf("Entfernen", () => setzen(null), "gewicht-ziel-weg", "klein text-knopf") : null);
}

// Monatsrückblick (ab 3.60, Vorbild: Strava und Apple Fitness schicken zum Monatsanfang eine Zusammenfassung). In den ersten 7 Tagen eines Monats
// eine kleine Karte auf der Startseite: Trainings, Tonnen, Rekorde, häufigste Übung des Vormonats, Vergleich mit dem Monat davor.
// „Schließen“ merkt sich den Monat (einst.monatGesehen = "YYYY-MM").
function monatZahlen(jahr, monat) {
  const von = new Date(jahr, monat, 1).getTime(), bis = new Date(jahr, monat + 1, 1).getTime();
  const trs = trainingsNeu().filter((tr) => tr.start >= von && tr.start < bis && !tr.mobility), proUe = {}; let rek = 0, tonnen = 0, saetze = 0;
  for (const tr of trs) { tonnen += volumen(tr) / 1000; for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt); saetze += z.length; proUe[x.u] = (proUe[x.u] || 0) + z.length; rek += x.saetze.filter((s) => s.rekord).length; } }
  const top = Object.entries(proUe).sort((a, b) => b[1] - a[1])[0];
  return { n: trs.length, tonnen, rek, saetze, top: top ? top[0] : null };
}
function monatKarte() {
  if (karteAus("monat")) return null; // ab 3.67 ausblendbar
  const d = new Date(jetzt()); if (d.getDate() > 7) return null;
  const v = new Date(d.getFullYear(), d.getMonth() - 1, 1), schl = v.getFullYear() + "-" + String(v.getMonth() + 1).padStart(2, "0"), E = S.db.einst;
  if (E.monatGesehen === schl) return null; const m = monatZahlen(v.getFullYear(), v.getMonth()); if (m.n < 2) return null;
  const vv = monatZahlen(v.getFullYear(), v.getMonth() - 1), name = v.toLocaleDateString("de-DE", { month: "long" }), diff = m.n - vv.n;
  const kachel = (k, z, t) => h("div", { class: "monat-kachel", "data-k": "monat-" + k }, h("strong", { class: "zahl" }, z), h("span", { class: "mini leise" }, t));
  return h("section", { class: "karte stapel monat-karte", "data-k": "monat-karte" },
    h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Dein " + name), h("button", { type: "button", class: "text-knopf klein", "data-k": "monat-zu", onclick: () => { E.monatGesehen = schl; E.t = jetzt(); sichern(); render(); } }, "Schließen")),
    h("div", { class: "monat-raster" }, kachel("n", String(m.n), m.n === 1 ? "Training" : "Trainings"), kachel("t", kgText(Math.round(m.tonnen * 10) / 10), "Tonnen"), kachel("rek", String(m.rek), m.rek === 1 ? "Rekord" : "Rekorde")),
    h("p", { class: "klein" }, (vv.n ? (diff > 0 ? diff + " Trainings mehr als im " : diff < 0 ? -diff + " Trainings weniger als im " : "Genauso viele Trainings wie im ") + new Date(v.getFullYear(), v.getMonth() - 1, 1).toLocaleDateString("de-DE", { month: "long" }) + ". " : "")
      + (m.top ? "Am häufigsten: " + uebung(m.top).name + "." : "")));
}

// Konfetti bei einem Rekord (ab 3.61, Vorbild: Hevy und Duolingo feiern Bestleistungen). Kurzer Regen aus Hantelscheiben-Farben auf einer
// Leinwand über allem (pointer-events: none), nach 1,6 s weg. Nicht bei „Bewegung reduzieren“.
function konfetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector('[data-k="konfetti"]')) return;
  const c = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.className = "konfetti"; c.setAttribute("data-k", "konfetti"); c.setAttribute("aria-hidden", "true"); c.width = W * dpr; c.height = H * dpr; document.body.append(c);
  const g = c.getContext("2d"); if (!g) return c.remove(); g.scale(dpr, dpr);
  const farben = ["#e23b3b", "#2f6fed", "#f2b705", "#1f9d55", "#8b5cf6", "#f97316"], teile = Array.from({ length: 90 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 10 - 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, f: farben[Math.floor(Math.random() * farben.length)] }));
  const start = performance.now();
  const schritt = (t) => { const p = (t - start) / 1600; g.clearRect(0, 0, W, H); if (p >= 1 || !c.isConnected) return c.remove();
    g.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
    for (const q of teile) { q.vy += 0.35; q.vx *= 0.99; q.x += q.vx; q.y += q.vy; q.r += q.vr; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = q.f; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); g.restore(); }
    requestAnimationFrame(schritt); };
  requestAnimationFrame(schritt);
}

// Erinnerung an eine Sicherung (ab 3.63). Ohne Anmeldung liegen alle Trainings nur in diesem Browser; löscht Safari die Website-Daten
// (bei Web-Apps, die lange nicht geöffnet wurden, möglich), sind sie weg. Ab 5 Trainings und wenn die letzte Sicherung länger als 30 Tage
// her ist, eine Karte unter der Hauptaktion: anmelden (dann gleicht die App online ab) oder als Datei sichern. „Später“ = 7 Tage Ruhe.
// Merker nur im Browser (kb-gesichert, kb-sicherung-spaeter), weil es um genau dieses Gerät geht.
function sicherungKarte() {
  if (S.nutzer || ls.get("kb-angemeldet", false) || trainingsNeu().length < 5) return null;
  const t = jetzt(); if (t - (ls.get("kb-gesichert", 0) || 0) < 30 * TAG || t - (ls.get("kb-sicherung-spaeter", 0) || 0) < 7 * TAG) return null;
  return h("section", { class: "karte stapel eng sicherung-karte", "data-k": "sicherung-karte" },
    h("strong", null, trainingsNeu().length + " Trainings liegen nur auf diesem Handy"),
    h("p", { class: "klein leise" }, "Melde dich an, dann sind sie online gesichert und auf jedem Gerät da. Oder speichere eine Sicherung als Datei."),
    h("div", { class: "zeile umbruch" }, knopf("Anmelden", () => anmelden(), "sicherung-anmelden", "haupt klein"), knopf("Als Datei", () => { sicherungSpeichern().then(render); }, "sicherung-datei", "zweit klein"),
      knopf("Später", () => { ls.set("kb-sicherung-spaeter", jetzt()); render(); }, "sicherung-spaeter", "text-knopf klein")));
}

// Fortschrittsfotos in der Sicherungsdatei (ab 3.64): beim Speichern aus IndexedDB gesammelt ({ "bild-YYYY-MM-DD": data:-Adresse }),
// beim Laden zurück in IndexedDB, wenn dort noch keins liegt. Ohne Fotos bleibt die Datei wie vorher.
async function koerperBilderSammeln() {
  const aus = {}; for (const e of bildListe()) { const d = await fotoIdb("get", "koerperbild-" + e.id).catch(() => null); if (d) aus[e.id] = d; }
  return Object.keys(aus).length ? aus : null;
}
function koerperBilderLaden(b) {
  if (!b || typeof b !== "object") return;
  for (const [id, d] of Object.entries(b)) if (/^bild-\d{4}-\d\d-\d\d$/.test(id) && typeof d === "string" && d.startsWith("data:image/") && d.length < 2e6)
    fotoIdb("get", "koerperbild-" + id).then((da) => { if (!da) return fotoIdb("put", "koerperbild-" + id, d).then(() => { FOTOS.delete("koerperbild-" + id); renderLeise(); }); }).catch(() => {});
}

// Übungen für einen Muskel (ab 3.66): unter dem Raster „Muskeln über 12 Wochen“ nach Antippen eines Muskels. Eingebaute und eigene Übungen,
// bei denen der Muskel Hauptmuskel ist; zuerst die, die du schon machst (nach Häufigkeit), dann die übrigen nach Namen. Höchstens 6.
function muskelUebungen(k) {
  const oft = {}; for (const tr of trainingsNeu().slice(0, 60)) for (const x of tr.uebungen) oft[x.u] = (oft[x.u] || 0) + 1;
  const ids = [...new Set([...Object.keys(UEBUNGEN), ...Object.keys(S.db.uebungen || {}).filter((id) => !S.db.uebungen[id].weg), ...Object.keys(oft)])]
    .filter((id) => muskelnVon(id).haupt.includes(k)).sort((a, b) => (oft[b] || 0) - (oft[a] || 0) || uebung(a).name.localeCompare(uebung(b).name, "de")).slice(0, 6);
  return h("div", { class: "stapel eng mv-uebungen", "data-k": "mv-uebungen" }, h("strong", { class: "klein" }, "Übungen für " + MUSKEL_NAME[k]),
    ids.length ? ids.map((id) => h("button", { type: "button", class: "zeile mv-ue", "data-k": "mv-ue-" + id, onclick: () => zeige("uebung", { id }) },
      h("span", { class: "dehn" }, uebung(id).name), h("span", { class: "mini leise" }, oft[id] ? oft[id] + "× trainiert" : "neu"), ic("rechts"))) : h("p", { class: "klein leise" }, "Keine passende Übung gefunden."));
}

// Karten ein- und ausblenden (ab 3.67): Startseite und Fortschritt sind mit der Nachtschicht voll geworden. In den Einstellungen lässt sich
// jede zusätzliche Karte abschalten (einst.aus = ["erholung", …], geht auf andere Geräte mit).
function karteAus(k) { const a = S.db && S.db.einst && S.db.einst.aus; return Array.isArray(a) && a.includes(k); }
function kartenWahlTeil() {
  const E = S.db.einst, liste = [["woche", "Wochenziel-Ring", "Startseite"], ["erholung", "Erholung der Muskeln", "Startseite"], ["monat", "Monatsrückblick", "Startseite"], ["heute", "Vorschlag für heute", "Startseite"],
    ["rueckblick", "Jahresrückblick", "Fortschritt"], ["wochenvergleich", "Woche im Vergleich", "Fortschritt"], ["muskelverlauf", "Muskeln über 12 Wochen", "Fortschritt"], ["balance", "Balance Drücken/Ziehen", "Fortschritt"],
    ["kraftniveau", "Kraftniveau", "Fortschritt"], ["bestwerte", "Alle Bestwerte", "Fortschritt"], ["masse", "Körpermaße", "Fortschritt"], ["bilder", "Fortschrittsfotos", "Fortschritt"], ["rangliste", "Wochen-Rangliste", "Freunde"]];
  return h("section", { class: "karte stapel", "data-k": "karten-wahl" }, h("h2", null, "Karten anzeigen"), h("p", { class: "klein leise" }, "Was du nicht brauchst, blendest du hier aus. Deine Daten bleiben erhalten."),
    liste.map(([k, t, wo]) => h("label", { class: "schalter" }, h("span", { class: "dehn stapel eng" }, h("span", null, t), h("span", { class: "mini leise" }, wo)),
      h("input", { type: "checkbox", "data-k": "karte-" + k, checked: !karteAus(k), onchange: (e) => { const a = new Set(E.aus || []); if (e.target.checked) a.delete(k); else a.add(k); E.aus = [...a]; E.t = jetzt(); sichern(); render(); } }))));
}

// Neue Erfolge feiern (ab 3.70, wie Abzeichen in Apple Fitness): Beim Beenden eines Trainings vergleicht erfolgePruefen die geschafften
// Erfolge mit einst.erfolgeGesehen. Neue erscheinen im Fertig-Dialog als goldene Medaille, dazu Konfetti. Beim ersten Mal (Liste fehlt)
// wird nur gemerkt, damit nicht alle alten Erfolge auf einmal kommen.
function erfolgePruefen(D) {
  const E = S.db.einst, jetztAn = erfolge().filter((e) => e.an);
  if (!Array.isArray(E.erfolgeGesehen)) { const erstes = trainingsNeu().length <= 1; E.erfolgeGesehen = erstes ? [] : jetztAn.map((e) => e.id); E.t = jetzt(); if (!erstes) return; }
  const neu = jetztAn.filter((e) => !E.erfolgeGesehen.includes(e.id)); if (!neu.length) return;
  D.neueErfolge = neu.map((e) => ({ id: e.id, name: e.name, text: e.text, icon: e.icon })); E.erfolgeGesehen = [...E.erfolgeGesehen, ...neu.map((e) => e.id)]; E.t = jetzt();
  setTimeout(konfetti, 350);
}
function neueErfolgeTeil(D) {
  const n = D && D.neueErfolge; if (!n || !n.length) return null;
  return h("div", { class: "neue-erfolge", "data-k": "neue-erfolge" }, n.map((e) => h("div", { class: "zeile neuer-erfolg" }, h("span", { class: "medaille klein-medaille" }, ic(e.icon)),
    h("span", { class: "stapel eng dehn" }, h("strong", null, "Neuer Erfolg: " + e.name), h("span", { class: "klein leise" }, e.text)))));
}

// Wenig Zeit (ab 3.71, Vorbild: Fitbod lässt die Dauer von 15 bis 90 Minuten wählen). Knopf mit Uhr neben „Starten“: 30, 45 oder 60 Minuten.
// kurzVorlage streicht erst Sätze bei den hinteren Übungen (bis 2 je Übung), dann hintere Übungen (mindestens 2 bleiben), bis die grobe
// Dauer (je Satz 45 s plus Pause) passt. Das Training trägt tr.kurz und schlägt keine Planänderungen vor.
function kurzSek(ue) { return ue.reduce((a, x) => a + (x.saetze || 3) * (45 + pauseVon(x)), 0); }
function kurzVorlage(v, min) {
  const ue = v.uebungen.map((x) => ({ ...x, saetze: x.saetze || 3 })), ziel = min * 60;
  while (kurzSek(ue) > ziel) {
    let i = ue.length - 1; while (i >= 0 && ue[i].saetze <= 2) i--;
    if (i >= 0) ue[i].saetze--; else if (ue.length > 2) ue.pop(); else break;
  }
  return { ...v, uebungen: ue };
}
function kurzStarten(v, min) { S.kurzFuer = null; starteTraining(kurzVorlage(v, min)); if (S.aktiv) { S.aktiv.kurz = min; sichern(); } }
function kurzKnopf(v) {
  if (!v || v.mobility || kurzSek(v.uebungen) <= 35 * 60) return null;
  return h("button", { type: "button", class: "text-knopf hell klein kurz-knopf", "data-k": "kurz-" + v.id, "aria-label": "Wenig Zeit: kürzer trainieren", "aria-expanded": S.kurzFuer === v.id ? "true" : "false",
    onclick: () => { S.kurzFuer = S.kurzFuer === v.id ? null : v.id; render(); } }, ic("uhr"));
}
function kurzWahl(v) {
  if (!v || S.kurzFuer !== v.id) return null; const voll = kurzSek(v.uebungen) / 60;
  return h("div", { class: "kurz-wahl", "data-k": "kurz-wahl-" + v.id }, h("span", { class: "klein" }, "Wenig Zeit? Starten mit"),
    [30, 45, 60].filter((m) => m < voll - 5).map((m) => { const k = kurzVorlage(v, m), n = k.uebungen.reduce((a, x) => a + x.saetze, 0);
      return h("button", { type: "button", class: "kurz-chip", "data-k": "kurz-" + m + "-" + v.id, onclick: () => kurzStarten(v, m) }, h("strong", null, m + " min"), h("span", { class: "mini" }, k.uebungen.length + " Übungen, " + n + " Sätze")); }));
}

// Balance (ab 3.72, Vorbild: Jefit „Movement Balance“). Arbeitssätze der letzten 4 Wochen nach Hauptmuskeln: Drücken (Brust, vordere
// Schulter) gegen Ziehen (breiter und oberer Rücken, hintere Schulter), vorderer Oberschenkel gegen Oberschenkelrückseite und Gesäß.
// Faustregel aus der Trainingspraxis (keine harte Studienlage): mindestens so viel Ziehen wie Drücken, die Beinrückseite nicht vergessen.
function balanceDaten() {
  const ab = jetzt() - 28 * TAG, n = {};
  for (const tr of trainingsNeu()) { if (tr.start < ab) break; if (tr.mobility) continue;
    for (const x of tr.uebungen) { const z = x.saetze.filter(zaehlt).length; if (!z) continue; for (const k of muskelnVon(x.u).haupt) n[k] = (n[k] || 0) + z; } }
  const s = (ks) => ks.reduce((a, k) => a + (n[k] || 0), 0);
  return [{ k: "oben", links: ["Drücken", s(["brust", "sv"])], rechts: ["Ziehen", s(["lat", "oben", "sh"])] }, { k: "beine", links: ["Knie", s(["quad"])], rechts: ["Hüfte", s(["ham", "po"])] }];
}
function balanceTeil() {
  if (karteAus("balance")) return null; const d = balanceDaten(); if (d.every((z) => z.links[1] + z.rechts[1] < 6)) return null;
  const zeile = (z) => { const a = z.links[1], b = z.rechts[1], sum = a + b || 1, anteil = Math.round((a / sum) * 100);
    const urteil = a + b < 6 ? "Zu wenig Sätze für eine Aussage." : z.k === "oben" ? (b >= a * 0.9 ? "Ausgewogen." : "Mehr Drücken als Ziehen. Ein, zwei Zugübungen mehr tun den Schultern gut.") : (b >= a * 0.6 ? "Ausgewogen." : "Die Beinrückseite kommt zu kurz. Zum Beispiel Rumänisches Kreuzheben oder Beinbeuger dazu.");
    return h("div", { class: "stapel eng balance-zeile", "data-k": "balance-" + z.k }, h("div", { class: "zeile klein" }, h("span", { class: "dehn" }, z.links[0] + " " + a), h("span", null, b + " " + z.rechts[0])),
      h("div", { class: "balance-balken", role: "img", "aria-label": z.links[0] + " " + a + " Sätze, " + z.rechts[0] + " " + b + " Sätze" }, h("i", { style: "width:" + anteil + "%" })), h("span", { class: "klein leise" }, urteil)); };
  return h("section", { class: "karte stapel", "data-k": "balance" }, h("h2", null, "Balance"), h("p", { class: "klein leise" }, "Arbeitssätze der letzten 4 Wochen, nur Hauptmuskeln. Knie heißt Quadrizeps, Hüfte heißt Beinrückseite und Gesäß."), d.filter((z) => z.links[1] + z.rechts[1] >= 6).map(zeile));
}

// Training als Text (ab 3.73, Vorbild: Hevy schickt Trainings an ChatGPT und Claude). „Als Text kopieren“ in der Trainingsansicht und in den
// Einstellungen „Für eine KI kopieren“: die letzten 4 Wochen als lesbarer Text mit einer Bitte um Rückmeldung, zum Einfügen in einen Chat.
function trainingText(trs) {
  return trs.map((tr) => { const d = new Date(tr.start), min = tr.ende > tr.start ? Math.round((tr.ende - tr.start) / 60000) : null;
    const kopf = (tr.name || "Training") + " · " + d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric", year: "numeric" }) + (min ? " · " + min + " min" : "") + (tr.leicht ? " · leichte Woche" : "");
    const z = tr.uebungen.map((x) => { const e = standardBereich(x.u).einheit, s = x.saetze.filter((y) => y.ok).map((y) => (y.art === "w" ? "Aufwärmen " : y.art === "d" ? "Drop " : "") + (e === "wdh" ? (y.kg ? kgText(y.kg) + " kg × " : "") + y.wdh : y.wdh + (e === "s" ? " s" : " min")) + (y.rir != null ? " (" + y.rir + " in Reserve)" : y.art === "f" ? " (bis zum Versagen)" : "") + (y.rekord ? " Rekord" : ""));
      return s.length ? "- " + uebung(x.u).name + ": " + s.join(", ") : null; }).filter(Boolean);
    return [kopf, ...z, tr.notiz ? "Notiz: " + tr.notiz : null].filter(Boolean).join("\n"); }).join("\n\n");
}
function textKopieren(text, meldung) {
  const fertig = () => { S.hinweis = meldung; render(); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(fertig, () => textFallback(text, meldung)); else textFallback(text, meldung);
}
function textFallback(text, meldung) {
  const f = document.createElement("textarea"); f.value = text; f.setAttribute("readonly", ""); f.style.position = "fixed"; f.style.opacity = "0"; document.body.append(f); f.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} f.remove(); S.hinweis = ok ? meldung : "Kopieren ging nicht. Versuch es in Safari oder Chrome."; render();
}
function kiText() {
  const ab = jetzt() - 28 * TAG, trs = trainingsNeu().filter((tr) => tr.start >= ab && !tr.mobility).slice().reverse(), g = gewichte(), kg = g.length ? g[g.length - 1].kg : null;
  return "Hier sind meine Krafttrainings der letzten 4 Wochen aus meiner App Kraftbuch" + (kg ? " (Körpergewicht etwa " + kgText(kg) + " kg)" : "") + ". Bitte gib mir eine kurze Rückmeldung: Was läuft gut, wo stagniere ich, und was sollte ich in den nächsten Wochen ändern?\n\n" + (trs.length ? trainingText(trs) : "(keine Trainings)");
}
function kiTextTeil() {
  if (!trainingsNeu().length) return null;
  return h("section", { class: "karte stapel", "data-k": "ki-text" }, h("h2", null, "Für eine KI kopieren"),
    h("p", { class: "klein leise" }, "Kopiert deine Trainings der letzten 4 Wochen als Text mit einer Bitte um Rückmeldung. Einfach in ChatGPT, Claude oder Gemini einfügen."),
    h("div", { class: "zeile" }, knopf("Text kopieren", () => textKopieren(kiText(), "Kopiert. Jetzt in einen KI-Chat einfügen."), "ki-text-kopieren", "klein zweit")));
}

// Import aus Strong, Hevy und dem eigenen CSV-Export (ab 3.74, Vorbild: Hevy importiert Strong-Dateien). Wer von einer anderen App kommt,
// nimmt seinen Verlauf mit. Erkannt an den Spaltennamen: Strong („Exercise Name“, „Set Order“), Hevy („exercise_title“, „set_index“),
// Kraftbuch („Übung“, „Satz“). Übungen werden über die Suche zugeordnet (auch englische Namen), unbekannte als eigene Übung angelegt.
// Trainings bekommen eine feste id aus Start und Name: zweimal importieren legt nichts doppelt an; ein Training mit gleichem Start bleibt.
function csvLesen(text) {
  text = String(text || "").replace(/^﻿/, ""); const erste = text.split(/\r?\n/)[0] || "", nT = (erste.match(/\t/g) || []).length, nS = (erste.match(/;/g) || []).length, nK = (erste.match(/,/g) || []).length, trenn = nT > nS && nT > nK ? "\t" : nS > nK ? ";" : ","; /* ab 3.90 auch Tabulator */
  const zeilen = []; let z = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === trenn) { z.push(f); f = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; z.push(f); f = ""; if (z.some((x) => x !== "")) zeilen.push(z); z = []; } else f += c; }
  z.push(f); if (z.some((x) => x !== "")) zeilen.push(z);
  const kopf = (zeilen.shift() || []).map((x) => x.trim()); return zeilen.map((r) => Object.fromEntries(kopf.map((k, i) => [k, (r[i] || "").trim()])));
}
function importDatum(s) {
  const M = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  let m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)[ T]?(\d\d)?:?(\d\d)?/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0)).getTime();
  m = String(s).match(/^(\d{1,2}) ([A-Za-z]{3})\w* (\d{4}),? (\d{1,2}):(\d\d)/); if (m && M[m[2].toLowerCase()] != null) return new Date(+m[3], M[m[2].toLowerCase()], +m[1], +m[4], +m[5]).getTime();
  const t = Date.parse(s); return Number.isFinite(t) ? t : null;
}
// ab 3.107 (Fabians Strong-Export, 54 Übungen geprüft): feste Zuordnung der Strong-Namen, bei denen die Suche das Gerät übersah
// (zum Beispiel „Bicep Curl (Dumbbell)“ landete bei Langhantelcurls). null = als eigene Übung anlegen statt falsch zuordnen.
function strongName(name) {
  const T = { "bicep curl (dumbbell)": "kh-curls", "bicep curl (cable)": "kabelcurls", "bicep curl (machine)": "machine-bicep-curl", "bench press (dumbbell)": "kh-bank",
    "incline bench press (dumbbell)": "kh-schraeg", "incline bench press (smith machine)": "smith-machine-incline-bench-press", "incline curl (dumbbell)": "incline-db-curl",
    "preacher curl (dumbbell)": "db-preacher-curl", "preacher curl (barbell)": "barbell-preacher-curl", "seated overhead press (dumbbell)": "seated-db-press", "arnold press (dumbbell)": "arnold",
    "squat (smith machine)": "smith-machine-squat", "incline chest fly (dumbbell)": "incline-dumbbell-fly", "chest fly (dumbbell)": "db-fly", "chest fly": "butterfly", "chest fly (machine)": "machine-chest-fly",
    "reverse fly (machine)": "reverse-fly", "reverse fly (cable)": "cable-reverse-fly", "lateral raise (cable)": "seitheben-kabel", "lateral raise (machine)": "plate-loaded-lateral-raise",
    "seated row (machine)": "chest-supported-machine-row", "crunch (machine)": "machine-seated-crunch", "triceps dip": "dips", "triceps extension (cable)": "cable-overhead-tricep-extension",
    "lat pulldown (single arm)": "one-arm-lat-pulldown", "incline row (dumbbell)": "chest-supported-db-row", "bent over one arm row (dumbbell)": "kh-rudern",
    "knee raise (captain's chair)": "captains-chair-knee-raise", "hanging knee raise": "hanging-knee-raise", "seated wide-grip row (cable)": "wide-grip-seated-cable-row",
    "standing calf raise (machine)": "machine-calf-raise", "pullover (machine)": null, "chest fly (band)": null, "incline chest press (machine)": null };
  const k = String(name).trim().toLowerCase(); if (!(k in T)) return undefined; const id = T[k]; return id && (KATALOG[id] || UEBUNGEN[id]) ? id : id === null ? null : undefined;
}
function importUebung(name, cache) {
  if (cache[name]) return cache[name];
  const fest = strongName(name); if (fest) return (cache[name] = fest);
  if (fest === null) return (cache[name] = importEigen(name)); const ohne = name.replace(/\s*\(.*?\)\s*/g, " ").trim(), klammer = (name.match(/\((.*?)\)/) || [])[1] || "";
  for (const q of [name, (klammer + " " + ohne).trim(), ohne]) { const t = uebungenTreffer(q, null, true)[0]; if (t && suchPunkte(t, suchForm(q).split(" ").filter(Boolean)) != null) return (cache[name] = t.id); }
  return (cache[name] = importEigen(name));
}
function importEigen(name) {
  const id = "eigen-imp-" + suchForm(name).replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  if (!S.db.uebungen[id]) S.db.uebungen[id] = { id, name: name.slice(0, 60), gruppe: "Ganzkörper", geraet: /dumbbell|kurzhantel/i.test(name) ? "kh" : /barbell|langhantel/i.test(name) ? "lh" : /cable|kabel/i.test(name) ? "ka" : /machine|maschine/i.test(name) ? "ma" : "kg", eigen: true, t: jetzt() };
  return id;
}
function importLesen(text) {
  const rows = csvLesen(text); if (!rows.length) return textLesen(text); const h0 = Object.keys(rows[0]);
  const sp = (re) => h0.find((k) => re.test(k)); /* ab 3.90 (Fabian: Strong exportiert als Textdatei): Spalten tolerant finden, alte und neue Strong-Fassung, Deutsch und Englisch */
  // ab 3.98 (Fabians echter Export vom 11.12.: Spalten „Workout“, „Exercise“, „Set“, „Workout Duration (s)“ und „Duration (s)“ je Satz)
  const trDauer = sp(/workout.?duration|trainingsdauer/i);
  const SP = { datum: sp(/^(date|datum)\b/i), name: sp(/^workout(.?name)?$|^training$/i), ue: sp(/^exercise(.?name)?$|name der übung|^übung$/i), reihe: sp(/^set(.?order)?$|satz.?(reihenfolge|nr)|^satz$/i), kg: sp(/^(weight|gewicht)/i), wdh: sp(/^(reps|wiederh)/i), rpe: sp(/^rpe$/i),
    dauer: trDauer || sp(/^(duration|dauer)/i), sek: sp(/^(seconds|sekunden)$/i) || (trDauer ? sp(/^(duration|dauer)\s*\((s|sec|sek)/i) : null) };
  const art = h0.includes("exercise_title") ? "hevy" : h0.includes("Übung") && h0.includes("Satz") && h0.includes("Gewicht (kg)") ? "kraftbuch" : SP.ue && SP.datum && SP.wdh ? "strong" : null; if (!art) return textLesen(text);
  const lb = SP.kg && /lb/i.test(SP.kg);
  const num = (x) => { const n = zahl(String(x || "").replace(/[^\d,.-]/g, "")); return Number.isFinite(n) ? n : null; }, trs = {}, cache = {};
  for (const r of rows) {
    let start, name, dauer = null, ue, typ = "n", kg, wdh, rir = null;
    if (art === "strong") { start = importDatum(r[SP.datum]); name = SP.name ? r[SP.name] : ""; ue = r[SP.ue]; const d = String(SP.dauer ? r[SP.dauer] : "");
      if (/^\d+$/.test(d.trim())) dauer = /sec|sek|\(s\)/i.test(SP.dauer) ? Math.round(+d / 60) : +d; else { const hh = +(d.match(/(\d+)\s*h/) || [0, 0])[1], mm = +(d.match(/(\d+)\s*m/) || [0, 0])[1]; dauer = (hh * 60 + mm) || null; }
      const so = String(SP.reihe ? r[SP.reihe] : ""); typ = /^w/i.test(so) ? "w" : /^d/i.test(so) ? "d" : /^f/i.test(so) ? "f" : "n"; if (/^rest/i.test(so)) continue;
      kg = num(r[SP.kg]); if (kg != null && lb) kg = Math.round(kg * 0.4536 * 4) / 4; wdh = num(r[SP.wdh]); if (!(wdh > 0) && SP.sek && num(r[SP.sek])) wdh = num(r[SP.sek]); const rpe = SP.rpe ? num(r[SP.rpe]) : null; if (rpe) rir = Math.max(0, Math.round(10 - rpe)); }
    else if (art === "hevy") { start = importDatum(r["start_time"]); name = r["title"]; ue = r["exercise_title"]; const e = importDatum(r["end_time"]); dauer = e && start && e > start ? Math.round((e - start) / 60000) : null;
      typ = { warmup: "w", dropset: "d", failure: "f" }[String(r["set_type"]).toLowerCase()] || "n"; kg = num(r["weight_kg"]); wdh = num(r["reps"]); if (wdh == null && num(r["duration_seconds"])) wdh = num(r["duration_seconds"]); const rpe = num(r["rpe"]); if (rpe) rir = Math.max(0, Math.round(10 - rpe)); }
    else { start = importDatum(r["Datum"] + " " + (r["Uhrzeit"] || "12:00")); name = r["Training"]; ue = r["Übung"]; dauer = num(r["Dauer (min)"]);
      typ = Object.entries(ART_NAME).find(([, t]) => t === r["Art"]) ? Object.entries(ART_NAME).find(([, t]) => t === r["Art"])[0] : "n"; kg = num(r["Gewicht (kg)"]); wdh = num(r["Wiederholungen"]); rir = num(r["Reserve"]); }
    if (!start || !ue || !(wdh > 0)) continue;
    const key = start + "|" + (name || ""), tr = trs[key] || (trs[key] = { id: "imp-" + start.toString(36) + "-" + suchForm(name || "t").replace(/[^a-z0-9]/g, "").slice(0, 12), t: jetzt(), start, ende: start + (dauer || 60) * 60000, name: (name || "Training").slice(0, 60), uebungen: [], importiert: art });
    const uid = importUebung(ue, cache); let x = tr.uebungen[tr.uebungen.length - 1]; if (!x || x.u !== uid) { x = { u: uid, saetze: [] }; tr.uebungen.push(x); }
    x.saetze.push({ kg: kg || 0, wdh, art: typ, ok: true, ...(rir != null ? { rir } : {}) });
  }
  return { art, trainings: Object.values(trs) };
}
function importieren(datei) {
  if (!datei) return; datei.text().then((text) => importText(text)).catch(() => { S.hinweis = "Diese Datei kann das Kraftbuch nicht lesen."; render(); });
}
function importText(text) {
  { const r = importLesen(text);
    if (!r || !r.trainings.length) { S.hinweis = "Darin hat das Kraftbuch keine Trainings gefunden. Nimm die Exportdatei aus Strong oder Hevy oder kopierten Trainingstext."; return render(); }
    const starts = new Set(trainingsNeu().map((tr) => Math.round(tr.start / 60000))); let neu = 0;
    for (const tr of r.trainings) { if (S.db.trainings[tr.id] || starts.has(Math.round(tr.start / 60000))) continue; S.db.trainings[tr.id] = tr; S.offen.add("t-" + monatVon(tr.start)); neu++; }
    sichern(); S.hinweis = neu + (neu === 1 ? " Training" : " Trainings") + " aus " + ({ strong: "Strong", hevy: "Hevy", kraftbuch: "der Tabelle", text: "dem Text" }[r.art]) + " übernommen" + (r.trainings.length > neu ? ", " + (r.trainings.length - neu) + " waren schon da" : "") + "."; S.importAuf = false; render();
  }
}
// ab 3.90: Trainings als Text, so wie Strong sie beim Teilen schreibt („Satz 1: 80 kg × 8“ oder „Set 1: 80 kg × 8“), auch eingefügt.
// Aufbau: Name, Datumszeile, dann je Übung eine Zeile mit dem Namen und darunter die Sätze; Leerzeilen trennen. Mehrere Trainings hintereinander gehen auch.
function textDatum(z) {
  const M = { jan: 0, feb: 1, mär: 2, mar: 2, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dez: 11, dec: 11 };
  let m = z.match(/(\d{1,2})\.\s*([A-Za-zÄäÖöÜü]{3})[a-zäöü]*\.?\s+(\d{4})(?:\D+(\d{1,2}):(\d\d))?/); if (m && M[m[2].toLowerCase()] != null) return new Date(+m[3], M[m[2].toLowerCase()], +m[1], +(m[4] || 12), +(m[5] || 0)).getTime();
  m = z.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:\D+(\d{1,2}):(\d\d)\s*(AM|PM)?)?/i); if (m && M[m[1].toLowerCase()] != null) { let hh = +(m[4] || 12); if (m[6] && /pm/i.test(m[6]) && hh < 12) hh += 12; if (m[6] && /am/i.test(m[6]) && hh === 12) hh = 0; return new Date(+m[3], M[m[1].toLowerCase()], +m[2], hh, +(m[5] || 0)).getTime(); }
  m = z.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\D+(\d{1,2}):(\d\d))?/); if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 12), +(m[5] || 0)).getTime();
  m = z.match(/(\d{4})-(\d\d)-(\d\d)/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  return null;
}
function textLesen(text) {
  const zeilen = String(text || "").replace(/\r/g, "").split("\n").map((z) => z.trim()), trs = [], cache = {};
  const satzRe = /^(?:(?:satz|set|w|d|f)\s*\d*\s*[:.)-]?\s*)?([+]?\d+(?:[.,]\d+)?)\s*(kg|lbs?)?\s*[×x*]\s*(\d+)(?:\s*(?:@|rpe)\s*(\d+(?:[.,]\d)?))?/i, nurWdh = /^(?:(?:satz|set)\s*\d+\s*[:.]?\s*)?(\d+)\s*(?:wdh|wiederholungen|reps)\b/i;
  let tr = null, x = null, name = "", vorher = "";
  for (const z of zeilen) {
    if (!z) { x = null; continue; }
    const d = textDatum(z);
    if (d && !satzRe.test(z)) { tr = { id: "imp-" + d.toString(36) + "-" + suchForm(vorher || "t").replace(/[^a-z0-9]/g, "").slice(0, 12), t: jetzt(), start: d, ende: d + 3600e3, name: (vorher || "Training").slice(0, 60), uebungen: [], importiert: "text" }; trs.push(tr); x = null; vorher = ""; continue; }
    const s1 = z.match(satzRe), s2 = s1 ? null : z.match(nurWdh);
    if ((s1 || s2) && tr && x) { const typ = /^w/i.test(z) || /aufwärm|warm/i.test(z) ? "w" : /^d\b|drop/i.test(z) ? "d" : /^f\b|versagen|failure/i.test(z) ? "f" : "n";
      let kg = s1 ? zahl(s1[1].replace("+", "")) : 0; if (s1 && /lb/i.test(s1[2] || "")) kg = Math.round(kg * 0.4536 * 4) / 4; const rpe = s1 && s1[4] ? zahl(s1[4]) : null;
      x.saetze.push({ kg: kg || 0, wdh: +(s1 ? s1[3] : s2[1]), art: typ, ok: true, ...(rpe ? { rir: Math.max(0, Math.round(10 - rpe)) } : {}) }); continue; }
    if (tr && !(s1 || s2) && !/^(https?:|@|#)/.test(z) && z.length < 80) { const uid = importUebung(z.replace(/^\d+\s*[×x]\s*/, ""), cache); x = { u: uid, saetze: [] }; tr.uebungen.push(x); vorher = z; continue; }
    vorher = z;
  }
  const gut = trs.map((t) => ({ ...t, uebungen: t.uebungen.filter((y) => y.saetze.length) })).filter((t) => t.uebungen.length);
  return gut.length ? { art: "text", trainings: gut } : null;
}
function importTeil() {
  return h("section", { class: "karte stapel", "data-k": "import-csv" }, h("h2", null, "Aus Strong oder Hevy übernehmen"),
    h("p", { class: "klein leise" }, "In Strong: Einstellungen › Daten exportieren, in Hevy: Profil › Einstellungen › Daten exportieren. Die Datei hier laden, egal ob .csv oder .txt. Oder ein geteiltes Training als Text einfügen. Übungen werden zugeordnet, Pfund in kg umgerechnet."),
    h("div", { class: "zeile umbruch" }, h("label", { class: "knopf klein zweit", "data-k": "import-csv-knopf" }, "Datei laden", h("input", { type: "file", accept: ".csv,.txt,text/csv,text/plain,text/*", hidden: true, "data-k": "import-csv-datei", "aria-label": "Exportdatei wählen", onchange: (e) => importieren(e.target.files[0]) })),
      h("button", { type: "button", class: "knopf klein zweit", "data-k": "import-text-auf", "aria-expanded": S.importAuf ? "true" : "false", onclick: () => { S.importAuf = !S.importAuf; render(); } }, "Text einfügen")),
    S.importAuf ? h("div", { class: "stapel eng" }, h("textarea", { class: "suche import-feld", rows: "6", "data-k": "import-text", "aria-label": "Trainingstext", placeholder: "Push\nDonnerstag, 3. Dezember 2026 um 18:02\n\nBankdrücken (Langhantel)\nSatz 1: 80 kg × 8\nSatz 2: 80 kg × 8", oninput: (e) => { S.importTextWert = e.target.value; }, value: S.importTextWert || "" }),
      knopf("Übernehmen", () => importText(S.importTextWert || ""), "import-text-los", "haupt klein")) : null);
}

// Fertige Vorlagen (ab 3.75, Vorbild: Hevy hat 26 fertige Programme, Strong Beispiel-Routinen). Neben „Neue Vorlage“ klappt „Fertige“ eine
// kleine Bibliothek auf; Antippen legt eine eigene Kopie an, die sich danach frei ändern lässt. Bereiche nach der Standardregel der App.
function bibliothek() {
  const v = (u, saetze, ziel, bis) => ({ u, saetze, ziel, bis });
  return [
    { id: "ganz-a", name: "Ganzkörper A", text: "Für 2 bis 3 Tage pro Woche, im Wechsel mit B", uebungen: [v("kniebeugen", 3), v("bankdruecken", 3), v("lh-rudern", 3), v("seitheben", 2), v("kh-curls", 2), v("crunches", 2)] },
    { id: "ganz-b", name: "Ganzkörper B", text: "Im Wechsel mit A", uebungen: [v("rdl", 3), v("schulterdruecken", 3), v("latziehen", 3), v("ausfall", 2), v("trizeps-kabel", 2), v("beinheben", 2)] },
    { id: "oben", name: "Oberkörper", text: "Oberkörper/Unterkörper, 4 Tage pro Woche", uebungen: [v("bankdruecken", 3), v("kabelrudern", 3), v("kh-schulter", 3), v("latziehen", 3), v("hammercurls", 2), v("trizeps-ueberkopf", 2)] },
    { id: "unten", name: "Unterkörper", text: "Im Wechsel mit Oberkörper", uebungen: [v("kniebeugen", 3), v("rdl", 3), v("beinpresse", 3), v("beinbeuger", 3), v("waden", 3), v("abroller", 2)] },
    { id: "zuhause", name: "Zuhause mit Kurzhanteln", text: "Nur Kurzhanteln und eine Bank", uebungen: [v("goblet", 3), v("kh-bank", 3), v("kh-rudern", 3), v("kh-rdl", 3), v("kh-schulter", 2), v("kh-curls", 2)] },
    { id: "kraft-a", name: "Kraft 5×5 A", text: "Klassisch schwer, 3 Tage pro Woche im Wechsel mit B, jedes Mal etwas mehr", uebungen: [v("kniebeugen", 5, 5, 5), v("bankdruecken", 5, 5, 5), v("lh-rudern", 5, 5, 5)] }, /* ab 3.87 */
    { id: "kraft-b", name: "Kraft 5×5 B", text: "Im Wechsel mit A", uebungen: [v("kniebeugen", 5, 5, 5), v("schulterdruecken", 5, 5, 5), v("kreuzheben", 1, 5, 5)] },
    { id: "arme", name: "Arme und Schultern", text: "Als Zusatztag", uebungen: [v("seitheben", 3), v("reverse-fly", 3), v("kh-curls", 3), v("stirndruecken", 3), v("hammercurls", 2), v("trizeps-kabel", 2)] },
  ];
}
// Bekannte Programme (ab 3.95, aus der Ideenliste, Vorbild: Hevy und Boostcamp bieten fertige Programme): ein Antippen legt alle Tage eines
// Programms als eigene Vorlagen an. Feste Wiederholungen (ziel = bis) steigern über die bestehende Empfehlung: alle Sätze geschafft → mehr Gewicht.
// GZCLP nach Cody Lefever: T1 schwer 5×3, T2 3×10, T3 leicht 3×15. Push/Pull/Beine im Bereich der Standardregel. 5/3/1 bewusst nicht, es rechnet mit Prozenten vom Trainingsmaximum.
function programme() {
  const v = (u, saetze, ziel, bis) => ({ u, saetze, ziel, bis });
  return [
    { id: "ppl", name: "Push / Pull / Beine", text: "3 oder 6 Tage pro Woche, jeder Muskel ein- oder zweimal", tage: [
      { name: "Push", uebungen: [v("bankdruecken", 3), v("kh-schraeg", 3), v("kh-schulter", 3), v("seitheben", 3), v("trizeps-kabel", 3)] },
      { name: "Pull", uebungen: [v("latziehen", 3), v("lh-rudern", 3), v("kabelrudern", 3), v("reverse-fly", 3), v("kh-curls", 3)] },
      { name: "Beine", uebungen: [v("kniebeugen", 3), v("rdl", 3), v("beinpresse", 3), v("beinbeuger", 3), v("waden", 3)] }] },
    { id: "gzclp", name: "GZCLP", text: "4 Tage im Wechsel, 3 bis 4 pro Woche: schwer, mittel, leicht in jedem Training", tage: [
      { name: "GZCLP A1", uebungen: [v("kniebeugen", 5, 3, 3), v("bankdruecken", 3, 10, 10), v("latziehen", 3, 15, 15)] },
      { name: "GZCLP B1", uebungen: [v("schulterdruecken", 5, 3, 3), v("kreuzheben", 3, 10, 10), v("kh-rudern", 3, 15, 15)] },
      { name: "GZCLP A2", uebungen: [v("bankdruecken", 5, 3, 3), v("kniebeugen", 3, 10, 10), v("latziehen", 3, 15, 15)] },
      { name: "GZCLP B2", uebungen: [v("kreuzheben", 5, 3, 3), v("schulterdruecken", 3, 10, 10), v("kh-rudern", 3, 15, 15)] }] },
  ];
}
// ab 3.97: ohne eigenen Plan wird das Programm gleich „Mein Plan“, dann zeigt die Startseite, welcher Tag als Nächstes dran ist (Wechsel A1, B1, A2, B2).
// Mit eigenem Plan nur die Vorlagen, damit der Plan nicht ungefragt ersetzt wird.
function programmNehmen(pr) {
  const alsPlan = !aktiverPlan(), pid = alsPlan ? "plan-" + neueId() : null;
  const ids = pr.tage.map((t, i) => vorlageAnlegen(t, pid ? { id: pid + "-" + (i + 1), plan: pid } : null));
  if (alsPlan) S.db.plan = { id: pid, name: pr.name, t: jetzt(), tage: ids, naechster: 0 };
  S.bibAuf = false; sichern();
  S.hinweis = "„" + pr.name + "“: " + pr.tage.length + " Vorlagen angelegt" + (alsPlan ? ", als dein Plan. Oben steht, welcher Tag dran ist." : " (" + pr.tage.map((t) => t.name).join(", ") + ")."); render();
}
function vorlageAnlegen(b, extra) {
  const id = (extra && extra.id) || neueId(); S.db.vorlagen[id] = { id, name: b.name, ...(extra && extra.plan ? { plan: extra.plan } : {}), t: jetzt(), uebungen: b.uebungen.map((x) => ({ u: x.u, saetze: x.saetze, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.ziel ? x.bis || null : standardBereich(x.u).bis })) };
  return id;
}
function bibliothekNehmen(b) {
  vorlageAnlegen(b);
  S.bibAuf = false; sichern(); S.hinweis = "„" + b.name + "“ ist jetzt bei deinen Vorlagen. Du kannst sie frei ändern."; render();
}
function bibliothekTeil() {
  if (!S.bibAuf) return null;
  return h("section", { class: "karte stapel bibliothek", "data-k": "bibliothek" }, h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Fertige Vorlagen"), h("button", { type: "button", class: "text-knopf klein", "data-k": "bib-zu", onclick: () => { S.bibAuf = false; render(); } }, "Schließen")),
    h("h3", { class: "bib-gruppe" }, "Programme"),
    programme().map((pr) => h("button", { type: "button", class: "bib-zeile", "data-k": "prog-" + pr.id, onclick: () => programmNehmen(pr) },
      h("span", { class: "stapel eng dehn" }, h("strong", null, pr.name), h("span", { class: "klein leise" }, pr.text), h("span", { class: "mini leise" }, pr.tage.length + " Vorlagen: " + pr.tage.map((t) => t.name).join(" · "))), ic("plus"))),
    h("h3", { class: "bib-gruppe" }, "Einzelne Vorlagen"),
    bibliothek().map((b) => h("button", { type: "button", class: "bib-zeile", "data-k": "bib-" + b.id, onclick: () => bibliothekNehmen(b) },
      h("span", { class: "stapel eng dehn" }, h("strong", null, b.name), h("span", { class: "klein leise" }, b.text), h("span", { class: "mini leise" }, b.uebungen.map((x) => uebung(x.u).name).join(" · "))), ic("plus"))));
}

// Alle Bestwerte (ab 3.76, Vorbild: der Reiter „Records“ in Strong). Im Fortschritt eine Karte mit den Übungen, nach geschätztem Maximum
// sortiert: Maximum, schwerstes Gewicht, bester Satz und wann das Maximum erreicht wurde. Erst 5, „Alle zeigen“ klappt auf.
function bestwerteListe() {
  const b = {};
  for (const tr of trainingsNeu()) { if (tr.mobility) continue; for (const x of tr.uebungen) { if (standardBereich(x.u).einheit !== "wdh") continue;
    for (const s of x.saetze) if (zaehlt(s) && s.kg > 0) { const e = e1rm(s.kg, s.wdh), r = b[x.u] || (b[x.u] = { u: x.u, e1rm: 0, kg: 0, satz: null, wann: 0, n: 0 });
      if (e > r.e1rm) { r.e1rm = e; r.wann = tr.start; } if (s.kg > r.kg) r.kg = s.kg; if (!r.satz || s.kg * s.wdh > r.satz.kg * r.satz.wdh) r.satz = { kg: s.kg, wdh: s.wdh }; } } }
  return Object.values(b).sort((a, c) => c.e1rm - a.e1rm);
}
function bestwerteTeil() {
  if (karteAus("bestwerte")) return null; const l = bestwerteListe(); if (l.length < 2) return null; const zeigen = S.bestAlle ? l : l.slice(0, 5);
  return h("section", { class: "karte stapel", "data-k": "bestwerte" }, h("h2", null, "Alle Bestwerte"),
    h("div", { class: "best-kopf mini leise" }, h("span", { class: "dehn" }, "Übung"), h("span", null, "Maximum"), h("span", null, "Bester Satz")),
    zeigen.map((r) => h("button", { type: "button", class: "best-zeile", "data-k": "best-" + r.u, onclick: () => zeige("uebung", { id: r.u }) },
      h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, uebung(r.u).name), h("span", { class: "mini leise" }, datumText(r.wann) + " · schwerstes " + kgText(r.kg) + " kg")),
      h("strong", { class: "zahl" }, kgText(Math.round(r.e1rm * 2) / 2)), h("span", { class: "klein zahl" }, satzKurz(r.u, r.satz, true)))),
    l.length > 5 && !S.bestAlle ? h("button", { type: "button", class: "text-knopf klein links", "data-k": "best-alle", onclick: () => { S.bestAlle = true; render(); } }, "Alle " + l.length + " zeigen") : null);
}

// ab 3.77 (Fabian: wie bei Strong und Hevy): Zuletzt benutzte Übungen oben in der Übungswahl
function zuletztUebungen(gruppe, n) {
  const raus = [], gesehen = new Set();
  for (const tr of trainingsNeu()) {
    for (const x of tr.uebungen) {
      const u = uebung(x.u); if (!u || u.name === "Unbekannte Übung") continue;
      const haupt = u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 ? uebung(VARIANTEN[u.v][0]) : u;
      if (gesehen.has(haupt.id) || (gruppe && haupt.gruppe !== gruppe)) continue;
      gesehen.add(haupt.id); raus.push(haupt);
      if (raus.length >= (n || 6)) return raus;
    }
  }
  return raus;
}
function zuletztTeil(D, zeileVon) {
  if (suchForm(D.suche || "")) return [];
  const da = D.einzeln && D.fuer === "tausch" && S.aktiv ? new Set(S.aktiv.uebungen.map((x) => x.u)) : null;
  const liste = zuletztUebungen(D.gruppe, 6).filter((u) => !da || !da.has(u.id));
  if (!liste.length) return [];
  return [h("p", { class: "wahl-titel klein leise fett", "data-k": "wahl-zuletzt" }, "Zuletzt benutzt"), ...liste.map((u) => zeileVon(u, "z-")),
    h("p", { class: "wahl-titel klein leise fett" }, "Alle Übungen")];
}

// ab 3.78 (Fabian: Startseite ruhiger): von mehreren Hinweiskarten nur die wichtigste zeigen, die nächste kommt nach „Später“ oder Erledigen
function einHinweis(...karten) { return karten.find(Boolean) || null; }

// ab 3.80 (Vorbild Fitbod): Vorschlag für heute. Nimmt Muskeln, die erholt sind und in den letzten 7 Tagen unter dem Richtwert liegen,
// und wählt dafür deine meistgenutzten Übungen (sonst Grundübungen aus der Liste), Mehrgelenkübungen zuerst, 3 Sätze je Übung.
function heuteVorschlag() {
  const muede = new Set(erholung().filter((e) => e.prozent < 85).map((e) => e.k)), n = saetzeProMuskel(jetzt() - 7 * TAG).n;
  const muskeln = ["quad", "brust", "lat", "ham", "po", "oben", "ss", "sh", "bizeps", "trizeps", "waden", "bauch"].filter((k) => !muede.has(k) && RICHTWERT[k] && n[k] < RICHTWERT[k][0])
    .sort((a, b) => n[a] / RICHTWERT[a][0] - n[b] / RICHTWERT[b][0]);
  if (!muskeln.length) return { muskeln: [], ids: [] };
  const oft = {}; for (const tr of trainingsNeu().slice(0, 60)) if (!tr.mobility) for (const x of tr.uebungen) oft[x.u] = (oft[x.u] || 0) + 1;
  const pool = [...new Set([...Object.keys(oft), ...Object.keys(UEBUNGEN)])].filter((id) => { const u = uebung(id), m = muskelnVon(id);
    return u.name !== "Unbekannte Übung" && !u.selten && !["Dehnen", "Ausdauer"].includes(u.gruppe) && standardBereich(id).einheit === "wdh" && m.haupt.length && !m.haupt.some((k) => muede.has(k)); });
  const ids = [], gedeckt = {}, je = {};
  for (let runde = 0; runde < 2 && ids.length < 5; runde++) for (const k of muskeln) {
    if (ids.length >= 5 || (runde && (gedeckt[k] || 0) >= 2)) continue; if (!runde && gedeckt[k]) continue;
    const id = pool.filter((i) => !ids.includes(i) && muskelnVon(i).haupt.includes(k)).sort((a, b) => (oft[b] || 0) - (oft[a] || 0) || muskelnVon(b).haupt.length - muskelnVon(a).haupt.length || a.localeCompare(b))[0];
    if (!id) continue; ids.push(id); je[id] = k; for (const m of muskelnVon(id).haupt) gedeckt[m] = (gedeckt[m] || 0) + 1;
  }
  ids.sort((a, b) => muskelnVon(b).haupt.length - muskelnVon(a).haupt.length);
  return { muskeln: muskeln.filter((k) => gedeckt[k]), ids, je };
}
function heuteStarten() {
  const V = heuteVorschlag(); if (!V.ids.length) return;
  S.heuteAuf = false;
  starteTraining({ id: null, name: "Vorschlag für heute", uebungen: V.ids.map((u) => ({ u, saetze: 3, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null })) });
}
function heuteTeil() {
  if (S.aktiv || karteAus("heute")) return null;
  const knopfEl = h("button", { type: "button", class: "text-knopf heute-knopf", "data-k": "heute-auf", "aria-expanded": S.heuteAuf ? "true" : "false", onclick: () => { S.heuteAuf = !S.heuteAuf; render(); } }, ic("funken"), "Vorschlag für heute");
  if (!S.heuteAuf) return knopfEl;
  const V = heuteVorschlag();
  return h("div", { class: "stapel eng" }, knopfEl, h("section", { class: "karte stapel eng heute-karte", "data-k": "heute" },
    V.ids.length ? [h("p", { class: "klein leise" }, "Erholt und diese Woche noch unter dem Richtwert: " + V.muskeln.map((k) => MUSKEL_NAME[k]).join(", ") + "."),
      h("ul", { class: "heute-liste" }, V.ids.map((id) => h("li", { class: "zeile", "data-k": "heute-" + id }, daumen(id), h("span", { class: "dehn stapel eng" }, h("span", { class: "fett" }, uebung(id).name), h("span", { class: "mini leise" }, "3 Sätze · für " + MUSKEL_NAME[V.je[id]])))),
      ),
      knopf("Vorschlag starten", heuteStarten, "heute-start", "haupt breit")]
      : h("p", { class: "klein leise" }, "Alle erholten Muskeln haben diese Woche schon genug Sätze. Gönn dir Pause oder mach Mobility.")));
}

// ab 3.83 (wie „nach Häufigkeit“ in Strong): Filter „Gemacht“ in der Übungsliste, deine Übungen nach Anzahl Trainings, Varianten zusammengefasst
function gemachtZahlen() {
  const z = {};
  for (const tr of trainingsNeu()) { const da = new Set();
    for (const x of tr.uebungen) { if (!x.saetze.some((s) => s.ok)) continue; const u = uebung(x.u); if (u.name === "Unbekannte Übung") continue;
      const id = u.v && VARIANTEN[u.v] && VARIANTEN[u.v].length > 1 ? VARIANTEN[u.v][0] : u.id; if (da.has(id)) continue; da.add(id);
      const e = z[id] || (z[id] = { n: 0, zuletzt: 0 }); e.n++; e.zuletzt = Math.max(e.zuletzt, tr.start); } }
  return z;
}
function gemachtTreffer(suche, z) {
  const ids = Object.keys(z), w = suchForm(suche).split(" ").filter(Boolean);
  const liste = ids.map(uebung).filter((u) => !w.length || w.every((x) => suchForm(listenName(u) + " " + u.name).includes(x)));
  return liste.sort((a, b) => z[b.id].n - z[a.id].n || z[b.id].zuletzt - z[a.id].zuletzt);
}
function gemachtUnter(e) { return e ? e.n + "× trainiert · zuletzt " + datumText(e.zuletzt) : ""; }

// ab 3.84: Satz kurz als Text ohne „0 × 8“ bei Körpergewicht; Sekunden und Minuten mit Einheit
function satzKurz(uid, s, eng) {
  const e = standardBereich(uid).einheit, x = eng ? "×" : " × ";
  if (e === "s") return (s.kg ? kgText(s.kg) + " kg" + x : "") + s.wdh + " s";
  if (e === "min") return s.wdh + " min";
  if (!s.kg) return s.wdh + " Wdh.";
  return (uebung(uid).geraet === "kg" ? "+" : "") + kgText(s.kg) + x + s.wdh;
}

// ab 3.88 (wie in Hevy und Strong): Rückgängig nach Satz löschen, Übung entfernen und Training löschen. Der Hinweis unten bleibt 6 Sekunden.
function rueckMerken(text, fn) { S.rueck = fn; S.hinweis = [text]; }
function rueckgaengig() { const fn = S.rueck; S.rueck = null; S.hinweis = null; if (fn) fn(); render(); }
function aktivMerken(text) {
  if (!S.aktiv) return; const id = S.aktiv.id, vorher = JSON.parse(JSON.stringify(S.aktiv.uebungen));
  rueckMerken(text, () => { if (S.aktiv && S.aktiv.id === id) { S.aktiv.uebungen = vorher; sichern(); } });
}
function trainingMerken(id) {
  const alt = S.db.trainings[id]; if (!alt) return; const kopie = JSON.parse(JSON.stringify(alt));
  rueckMerken("Training gelöscht.", () => { S.db.trainings[id] = { ...kopie, t: jetzt() }; sichern("t-" + monatVon(kopie.start)); zeige("tr", { id }); });
}

// ab 3.91 (Fabian: „bringt das anklicken von RiR etwas?“): sofortige Rückmeldung, was die Angabe bewirkt
function reserveHinweis(xi, si, r) {
  const x = S.aktiv && S.aktiv.uebungen[xi], s = x && x.saetze[si]; if (!s) return null;
  const ziel = x.ziel || standardBereich(x.u).ziel, weiter = x.saetze.slice(si + 1).some((y) => !y.ok);
  if (r === 0) return zahl(s.wdh) < ziel && weiter ? "Am Limit und unter dem Bereich: der nächste Satz ist etwas leichter vorgeschlagen." : "Am Limit. Gut für den letzten Satz, sonst lieber 1 bis 2 in Reserve lassen.";
  if (r >= 4) return zahl(s.wdh) >= ziel && weiter && zahl(s.kg) > 0 ? "Viel Luft: der nächste Satz ist schwerer vorgeschlagen." : "Viel Luft: beim nächsten Mal geht es einen größeren Schritt hoch.";
  return r <= 2 ? "Genau richtig: 1 bis 2 in Reserve bringt am meisten." : "Noch etwas Luft. Bei 3 im Schnitt geht es beim nächsten Mal schneller hoch.";
}

/* ab 3.94 (Fabian, 11.12.: „Ja, mit Foto an die KI“): Nährwerte einer Mahlzeit aus dem Foto schätzen.
   Das Foto geht verkleinert (640 px, JPEG) an die eigene KI (Schritt „essen“ in gym/ki/kern.mjs, nur Gemini versteht Bilder).
   Die Zahlen landen in den Feldern des Blatts und lassen sich vor dem Speichern ändern. Gespeichert in e.makros mit quelle "ki". */
function kiBildKlein(url) {
  return new Promise((ok, nein) => { const i = new Image(); i.onerror = () => nein(new Error("Bild")); i.onload = () => {
    const f = Math.min(1, 640 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(i.naturalWidth * f)); c.height = Math.max(1, Math.round(i.naturalHeight * f));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    ok(c.toDataURL("image/jpeg", 0.72)); }; i.src = url; });
}
async function essenKiSchaetzen(D) {
  if (!S.nutzer || !D.bild || D.kiLaeuft) return;
  D.kiLaeuft = true; D.kiFehler = null; render();
  try {
    const bild = await kiBildKlein(D.bild), token = await S.nutzer.getIdToken();
    const r = await fetch(KI_URL, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ was: "essen", bild, notiz: String(D.notiz || "").slice(0, 300), sprache: S.db.einst.sprache === "en" ? "en" : "de" }) });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) throw { meldung: (j && j.meldung) || "Die KI ist gerade nicht erreichbar." };
    if (j.essen === false) D.kiFehler = "Auf dem Foto erkennt die KI kein Essen.";
    else {
      D.eiweiss = String(j.eiweiss); D.kcal = String(j.kcal); D.kh = String(j.kohlenhydrate); D.fett = String(j.fett); D.kiQuelle = true;
      D.ki = { name: j.name || "", sicher: j.sicher || "mittel", hinweis: j.hinweis || "" };
      if (!String(D.notiz || "").trim() && j.name) D.notiz = j.name;
    }
  } catch (e) { D.kiFehler = (e && e.meldung) || "Keine Verbindung zur KI. Bist du online?"; }
  D.kiLaeuft = false; render();
}
function essenKiTeil(D) {
  if (!D.bild) return null;
  if (D.kcal == null && D.id && S.db.essen[D.id] && S.db.essen[D.id].makros) { const m = S.db.essen[D.id].makros; D.kcal = m.kcal != null ? String(m.kcal) : ""; D.kh = m.kohlenhydrate != null ? String(m.kohlenhydrate) : ""; D.fett = m.fett != null ? String(m.fett) : ""; }
  const zahlFeld = (key, titel, einheit) => { const f = h("input", { class: "zahl-eingabe", inputmode: "numeric", "data-k": "essen-" + key, "aria-label": titel + " in " + einheit, placeholder: einheit, oninput: (e) => { D[key] = e.target.value; } }); f.value = D[key] || "";
    return h("label", { class: "stapel eng makro-feld" }, h("span", { class: "mini leise" }, titel), f); };
  const zeigt = D.ki || [D.kcal, D.kh, D.fett].some((x) => x != null && String(x).trim() !== "");
  return h("div", { class: "stapel eng", "data-k": "essen-ki" },
    !S.nutzer ? h("p", { class: "mini leise", "data-k": "essen-ki-anmelden" }, "Im Profil anmelden, dann schätzt die KI Kalorien und Eiweiß aus dem Foto.")
      : knopf([ic("funken"), D.kiLaeuft ? "Die KI schaut sich das Foto an …" : D.ki ? "Noch einmal schätzen" : "Nährwerte mit KI schätzen"], () => essenKiSchaetzen(D), "essen-ki-los", "zweit breit" + (D.kiLaeuft ? " laedt" : "")),
    D.kiFehler ? h("p", { class: "klein fehler", role: "status", "data-k": "essen-ki-fehler" }, D.kiFehler) : null,
    D.ki ? h("p", { class: "klein", role: "status", "data-k": "essen-ki-ergebnis", translate: "no" }, h("span", { class: "fett" }, D.ki.name || "Geschätzt"),
      " · Sicherheit " + D.ki.sicher + (D.ki.hinweis ? ". " + D.ki.hinweis : "")) : null,
    zeigt ? h("div", { class: "makro-felder" }, zahlFeld("kcal", "Kalorien", "kcal"), zahlFeld("kh", "Kohlenhydrate", "g"), zahlFeld("fett", "Fett", "g")) : null,
    D.ki ? h("p", { class: "mini leise" }, "Nur eine Schätzung aus dem Foto. Öl, Soße und Menge kann sie schlecht sehen, ändere die Zahlen ruhig.") : null);
}
function makrosUebernehmen(e, D) {
  if (D.kcal == null && !D.kiQuelle) return;
  const z = {}; let leer = 0;
  for (const [k, key, max] of [["kcal", "kcal", 5000], ["kohlenhydrate", "kh", 600], ["fett", "fett", 400]]) {
    const roh = String(D[key] == null ? "" : D[key]).trim(), n = Math.round(zahl(roh));
    if (!roh) leer++; else if (n >= 0 && n <= max) z[k] = n;
  }
  const m = { ...(e.makros || {}) }; delete m.kcal; delete m.kohlenhydrate; delete m.fett; Object.assign(m, z);
  if (D.kiQuelle) m.quelle = "ki";
  const werte = Object.keys(m).filter((k) => k !== "quelle" && k !== "t");
  if (werte.length) { m.t = jetzt(); if (!m.quelle) m.quelle = "hand"; e.makros = m; } else delete e.makros;
}

// Tagessumme im Essens-Tagebuch (ab 3.96, Folge der KI-Makros 3.94): Kalorien, Eiweiß, Kohlenhydrate und Fett des Tages unter der Überschrift,
// sobald mindestens eine Mahlzeit Kalorien hat. „etwa“, wenn nicht alle Mahlzeiten des Tages Werte haben.
function tagSumme(liste) {
  const z = { kcal: 0, eiweiss: 0, kohlenhydrate: 0, fett: 0, mit: 0 };
  for (const e of liste) { const m = e.makros; if (!m || !(m.kcal > 0)) continue; z.mit++; for (const k of ["kcal", "eiweiss", "kohlenhydrate", "fett"]) if (m[k] > 0) z[k] += m[k]; }
  return z;
}
function tagSummeTeil(liste, tag) {
  const z = tagSumme(liste); if (!z.mit) return null;
  return h("p", { class: "klein leise", "data-k": "essen-summe-" + tag }, (z.mit < liste.length ? "etwa " : "") + z.kcal.toLocaleString("de-DE") + " kcal · " + z.eiweiss + " g Eiweiß · " + z.kohlenhydrate + " g Kohlenhydrate · " + z.fett + " g Fett");
}

// Eindeutige Farben der Vorlagen (ab 3.98, Fabian: „die Farben sind unterschiedlich bei Training“, Ganzkörper C und Ganzkörper hatten beide Gelb):
// in der Reihenfolge der Startseite (Plan zuerst, dann nach Name) bekommt jede Vorlage ihre gewählte Farbe, wenn sie noch frei ist, sonst die nächste freie.
// Erst ab mehr als 6 Vorlagen wiederholen sich Farben. Zwischengespeichert, bis sich die Vorlagen ändern.
function vorlagenFarben() {
  const liste = lebend(S.db.vorlagen).sort((a, b) => (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || String(a.name).localeCompare(String(b.name), "de"));
  const schluessel = liste.map((v) => v.id + ":" + (v.farbe || "")).join("|"); if (S.farbenCache && S.farbenCache.k === schluessel) return S.farbenCache.m;
  const m = {}, frei = () => [1, 2, 3, 4, 5, 6].filter((f) => !Object.values(m).includes(f));
  for (const v of liste) { const wunsch = v.farbe || (Array.from(String(v.id)).reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + 1, f = frei();
    m[v.id] = !f.length ? wunsch : f.includes(wunsch) ? wunsch : f[0]; }
  S.farbenCache = { k: schluessel, m }; return m;
}

// ab 3.104 (Screenshot-Prüfung): nach dem Abhaken lag die Pausenleiste über der Frage „Wie viele Wiederholungen wären noch gegangen?“.
// Jetzt rückt die Seite so weit hoch, dass die Reserve-Knöpfe über Pausenleiste und Reitern stehen.
function reserveSichtbar(xi, si) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.querySelector('[data-k="reserve-' + xi + '-' + si + '"]'), u = document.querySelector(".unten"); if (!el || !u) return;
    const frei = u.getBoundingClientRect().top - 12, r = el.getBoundingClientRect();
    if (r.bottom > frei) window.scrollBy({ top: Math.min(r.bottom - frei, Math.max(0, r.top - 80)), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
}
