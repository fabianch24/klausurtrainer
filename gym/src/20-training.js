/* ---------- Training: starten, Sätze eintragen, Pause, beenden ---------- */
const ART = { n: "", w: "A", d: "D", f: "V" }; // normal, Aufwärmen, Drop, bis zum Versagen
const ART_NAME = { n: "Normaler Satz", w: "Aufwärmsatz", d: "Dropsatz", f: "Bis zum Versagen" };
function neuerSatz() { return { kg: null, wdh: null, art: "n", ok: false }; }
// Bildschirm während des Trainings anlassen (ab 3.1): Ist das iPhone gesperrt, pausiert iOS die Web-App, dann kommt der Pausenton erst beim Entsperren
let wachSperre = null;
async function wachHalten() {
  try {
    const soll = !!S.aktiv && S.db.einst.wach !== false && document.visibilityState === "visible";
    if (soll && !wachSperre && navigator.wakeLock) { wachSperre = await navigator.wakeLock.request("screen"); wachSperre.addEventListener("release", () => { wachSperre = null; }); }
    else if (!soll && wachSperre) { const w = wachSperre; wachSperre = null; await w.release(); }
  } catch (e) { wachSperre = null; }
}
function starteTraining(vorlage) {
  if (S.aktiv) return zeige("training");
  const t = jetzt();
  if (S.tabPos) delete S.tabPos["training:aktiv"]; // neues Training beginnt oben
  S.trNotizAuf = null; // ab 3.44: Notiz zum Training beginnt zu
  S.aktiv = { id: neueId(), name: vorlage ? vorlage.name : nameNachZeit(t), start: t, vorlage: vorlage ? vorlage.id : null, mobility: (vorlage && vorlage.mobility) || undefined,
    uebungen: vorlage ? vorlage.uebungen.map((x, vi) => ({ u: x.u, vi, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.ziel ? x.bis || null : standardBereich(x.u).bis, pause: x.pause || null, ss: x.ss || null, ...(x.kg != null ? { kg: x.kg, kgT: x.kgT || 0 } : {}), saetze: Array.from({ length: x.saetze || 3 }, () => neuerSatz()) })) : [] };
  leichtAnwenden(S.aktiv); // ab 3.54: leichte Woche halbiert die Sätze
  sichern(); zeige("training");
}
const nameNachZeit = (t) => { const h = new Date(t).getHours(); return h < 11 ? "Training am Morgen" : h < 17 ? "Training am Mittag" : "Training am Abend"; };
// Vorschlag für einen Satz: nach einem fertigen Arbeitssatz dessen Gewicht, sonst die Empfehlung, sonst der gleiche Satz vom letzten Mal
function vorschlag(x, i) {
  const ohne = S.aktiv && S.aktiv.id, l = letzteMit(x.u, ohne), warm = !!(x.saetze[i] && x.saetze[i].art === "w");
  const nr = x.saetze.slice(0, i).filter((s) => (s.art === "w") === warm).length; // Aufwärm- und Arbeitssätze getrennt mit dem letzten Mal vergleichen
  const alt = l ? l.x.saetze.filter((s) => s.ok && (s.art === "w") === warm)[nr] || null : null;
  const oben = i > 0 ? x.saetze[i - 1] : null, emp = empfehlung(x, ohne), pk = planKg(x, ohne);
  let kg = null, wdh = null;
  let runter = false, hoch = false;
  // ab 3.26 (Fabian: „den Vorschlag, das Gewicht zu reduzieren, soll es auch geben“): Satz davor am Limit (0 in Reserve oder bis zum Versagen) und unter dem Bereich
  // → nächster Satz etwa 10 Prozent leichter, damit die Wiederholungen wieder in den Bereich kommen (Plotkin u. a. 2022, Refalo u. a. 2023)
  const ziel0 = x.ziel || standardBereich(x.u).ziel;
  if (oben && oben.ok && oben.art !== "w" && !warm && zahl(oben.kg) > 0 && ziel0 && zahl(oben.wdh) < ziel0 && (oben.rir === 0 || oben.art === "f") && standardBereich(x.u).einheit === "wdh") {
    kg = naechstesGewicht(zahl(oben.kg) * 0.9, uebung(x.u).geraet, 0); if (!(kg < zahl(oben.kg))) kg = naechstesGewicht(zahl(oben.kg), uebung(x.u).geraet, -1); wdh = ziel0; runter = kg < zahl(oben.kg); }
  else if (oben && oben.ok && oben.art !== "w" && !warm && zahl(oben.kg) > 0 && ziel0 && oben.rir >= 4 && zahl(oben.wdh) >= ziel0 && standardBereich(x.u).einheit === "wdh") {
    kg = naechstesGewicht(zahl(oben.kg), uebung(x.u).geraet, 1); wdh = ziel0; hoch = kg > zahl(oben.kg); } /* ab 3.91 (Fabian: Reserve soll etwas bringen): 4+ in Reserve im Bereich → nächster Satz schwerer (Helms u. a. 2016) */
  else if (oben && oben.ok && oben.art !== "w" && !warm) { kg = oben.kg; wdh = alt ? alt.wdh : oben.wdh;
    // ab 3.20 (Fabian: „letztes Mal 10, dann 11 vorschlagen“): auch die weiteren Sätze je eine Wiederholung mehr, solange das Gewicht gleich bleibt
    if (alt && emp && emp.mehr && zahl(oben.kg) === zahl(alt.kg)) wdh = Math.min(alt.wdh + 1, x.bis || alt.wdh + 1); }
  else if (!warm && pk != null && !(emp && emp.kg === pk)) { kg = pk; wdh = x.ziel || (alt ? alt.wdh : null); } // ab 3.16: ins Plan übernommenes Gewicht
  else if (!warm && emp && emp.kg != null) { kg = emp.kg; wdh = emp.mehr && alt ? Math.min(alt.wdh + 1, x.bis || alt.wdh + 1) : emp.wdh || x.ziel || (alt ? alt.wdh : null); }
  else if (alt) { kg = alt.kg; wdh = alt.wdh; }
  else if (oben) { const vo = vorschlag(x, i - 1); kg = zahl(oben.kg); wdh = zahl(oben.wdh); if (!(kg >= 0)) kg = vo.kg; if (!(wdh > 0)) wdh = vo.wdh; }
  if (wdh == null && x.ziel) wdh = x.ziel;
  if (S.aktiv && S.aktiv.leicht && !warm && kg > 0 && !(oben && oben.ok && oben.art !== "w")) kg = naechstesGewicht(kg * 0.9, uebung(x.u).geraet, 0); // ab 3.54: leichte Woche 10 Prozent leichter
  return { kg, wdh, alt, runter, hoch };
}
function satzAbhaken(xi, si) {
  const x = S.aktiv.uebungen[xi], s = x.saetze[si];
  if (s.ok) { s.ok = false; delete s.rekord; S.rirFrage = null; sichern(); return render(); }
  const ohneKg = standardBereich(x.u).einheit === "min"; // Ausdauer (ab 3.19): nur Minuten, kein Gewicht
  const v = vorschlag(x, si), kg = ohneKg ? 0 : s.kg != null && s.kg !== "" ? zahl(s.kg) : v.kg, wdh = s.wdh != null && s.wdh !== "" ? zahl(s.wdh) : v.wdh;
  if (!(kg >= 0) || !(wdh > 0)) { S.hinweis = ohneKg ? "Trag erst die Minuten ein." : "Trag erst Gewicht und Wiederholungen ein."; return render(); }
  s.kg = kg; s.wdh = wdh; s.ok = true;
  if (s.art !== "w") { // Rekord gegen alle früheren Trainings und die Sätze davor in diesem Training
    const r = rekorde(x.u, S.aktiv.id);
    for (const y of S.aktiv.uebungen) if (y.u === x.u) for (const z of y.saetze) if (z !== s && zaehlt(z)) { r.kg = Math.max(r.kg, z.kg); r.e1rm = Math.max(r.e1rm, e1rm(z.kg, z.wdh)); r.satzVol = Math.max(r.satzVol, z.kg * z.wdh); }
    const hatteDaten = letzteMit(x.u, S.aktiv.id);
    const neu = []; if (s.kg > r.kg) neu.push("Gewicht"); if (e1rm(s.kg, s.wdh) > r.e1rm + 0.01) neu.push("Maximum"); if (s.kg * s.wdh > r.satzVol) neu.push("Volumen");
    if (neu.length && hatteDaten && s.kg > 0) { s.rekord = neu; ton("rekord"); konfetti(); } else delete s.rekord; // ab 3.61 Konfetti
  }
  // Supersatz (ab 3.2): nach jeder Übung außer der letzten der Gruppe direkt weiter, danach die längste Pause der Gruppe
  const alle = S.aktiv.uebungen, gruppe = x.ss ? alle.filter((y) => y.ss === x.ss) : [x], naechste = x.ss ? alle.slice(xi + 1).find((y) => y.ss === x.ss) : null;
  const einheit = standardBereich(x.u).einheit;
  if (naechste) { stoppeTimer(); S.hinweis = "Weiter mit " + uebung(naechste.u).name + " (Supersatz)"; } else if (einheit !== "min") starteTimer(Math.max(...gruppe.map(pauseVon)));
  // Reserve nur bei Wiederholungen (ab 3.17, Fabian: „bei Ausdauerübungen macht es keinen Sinn, nach Reps in Reserve zu fragen“)
  S.rirFrage = s.art !== "w" && S.db.einst.reserve !== false && einheit === "wdh" && uebung(x.u).gruppe !== "Ausdauer" ? { xi, si } : null;
  S.frisch = xi + "-" + si; if (navigator.vibrate) navigator.vibrate(12);
  sichern(); render();
  if (S.rirFrage) reserveSichtbar(xi, si); // ab 3.104
}
function satzDazu(xi) { const x = S.aktiv.uebungen[xi]; x.saetze.push(neuerSatz()); sichern(); render(); }
function satzWeg(xi, si) { const x = S.aktiv.uebungen[xi]; if (!x || !x.saetze[si]) return; aktivMerken("Satz gelöscht."); /* ab 3.88 Rückgängig */ x.saetze.splice(si, 1); if (!x.saetze.length) S.aktiv.uebungen.splice(xi, 1); if (S.rirFrage && S.rirFrage.xi === xi) S.rirFrage = null; sichern(); render(); }
// Satzart in Worten wählen (ab 2.3, Fabian: „A, D, V“ war verwirrend)
function satzArtSetzen(xi, si, art) { S.aktiv.uebungen[xi].saetze[si].art = art; S.dialog = null; sichern(); render(); }
function artWechseln(xi, si) { const s = S.aktiv.uebungen[xi].saetze[si], f = ["n", "w", "d", "f"]; s.art = f[(f.indexOf(s.art || "n") + 1) % f.length]; sichern(); render(); }
function uebungenDazu(ids) { for (const u of ids) S.aktiv.uebungen.push({ u, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null, saetze: [neuerSatz(), neuerSatz(), neuerSatz()] }); sichern(); render(); }
function uebungWeg(xi) { aktivMerken(uebung(S.aktiv.uebungen[xi].u).name + " entfernt."); /* ab 3.88 */ S.aktiv.uebungen.splice(xi, 1); sichern(); render(); }
function uebungSchieben(xi, d) { const a = S.aktiv.uebungen, j = xi + d; if (j < 0 || j >= a.length) return; [a[xi], a[j]] = [a[j], a[xi]]; sichern(); render(); }
// Rückmeldung nach dem Training (ab 2.4, Fabian: „Feedback nach jedem Training und Tipps, zum Beispiel wenn ich stagniere“).
// Vergleich: bester Satz als geschätztes Maximum (Epley), ohne Zusatzgewicht die meisten Wiederholungen. Stillstand: die letzten 3 Trainings nicht besser als die 3 davor.
function besterWert(saetze) { const z = saetze.filter(zaehlt), mitKg = z.some((s) => s.kg > 0); return { wert: Math.max(0, ...z.map((s) => mitKg ? e1rm(s.kg, s.wdh) : s.wdh)), wdh: !mitKg }; }
function trainingRueckmeldung(tr) {
  return tr.uebungen.map((x) => {
    const jetzt1 = besterWert(x.saetze), vor = letzteMit(x.u, tr.id), alt = vor ? besterWert(vor.x.saetze) : null;
    const reihe = Object.values(S.db.trainings).filter((t) => t.ende && t.start <= tr.start).sort((a, b) => a.start - b.start)
      .map((t) => besterWert(t.uebungen.filter((y) => y.u === x.u).flatMap((y) => y.saetze)).wert).filter((v) => v > 0).slice(-6);
    const e = empfehlung({ u: x.u, ziel: x.ziel, bis: x.bis });
    return { name: uebung(x.u).name, wdh: jetzt1.wdh, diff: alt && alt.wdh === jetzt1.wdh && alt.wert > 0 ? Math.round((jetzt1.wert - alt.wert) * 2) / 2 : null,
      stillstand: reihe.length >= 6 && Math.max(...reihe.slice(3)) <= Math.max(...reihe.slice(0, 3)) * 1.005,
      naechstes: e ? e.text.replace(/^Letztes Mal/, "Heute").replace(/\. Heute /, ". Nächstes Mal ") : null };
  });
}
function supersatz(xi, an) { // mit der nächsten Übung verbinden oder lösen (ab 3.2)
  const a = S.aktiv.uebungen, x = a[xi];
  if (an) { const y = a[xi + 1]; if (!y) return; const id = x.ss || y.ss || neueId(); x.ss = id; y.ss = id; }
  else { const id = x.ss; delete x.ss; const rest = a.filter((y) => y.ss === id); if (rest.length < 2) for (const y of rest) delete y.ss; }
  sichern(); render();
}
// Supersatz mit frei gewählter Übung (ab 3.6, Fabians Wunsch): der Partner rückt direkt hinter die Übung
function supersatzMit(xi, j) {
  const a = S.aktiv.uebungen, x = a[xi], y = a[j]; if (!x || !y || x === y) return;
  a.splice(j, 1); a.splice(a.indexOf(x) + 1, 0, y);
  const id = x.ss || y.ss || neueId(); x.ss = id; y.ss = id; sichern(); render();
}
function trainingVerwerfen() { S.aktiv = null; stoppeTimer(); S.dialog = null; sichern(); render(); }
function trainingBeenden() {
  const tr = S.aktiv; if (!tr) return;
  const aend = tr.leicht || tr.kurz ? null : planAenderungen(tr); // ab 3.54: leichte Woche ändert den Plan nicht. vor dem Aufräumen: auch nicht abgehakte, aber eingestellte Sätze zählen
  tr.uebungen = tr.uebungen.map((x) => ({ ...x, saetze: x.saetze.filter((s) => s.ok).map(({ kg, wdh, art, rekord, rir }) => ({ kg, wdh, art: art || "n", ok: true, ...(rekord ? { rekord } : {}), ...(rir != null ? { rir } : {}) })) })).filter((x) => x.saetze.length);
  if (!tr.uebungen.length) { S.dialog = null; S.hinweis = "Noch kein Satz abgehakt. Hake erst Sätze ab oder verwirf das Training."; return render(); }
  tr.ende = jetzt(); tr.t = jetzt();
  S.db.trainings[tr.id] = tr; S.aktiv = null; stoppeTimer(); S.rirFrage = null;
  const P = S.db.plan; if (P && !P.weg && tr.vorlage && (P.tage || []).includes(tr.vorlage)) { P.naechster = (P.tage.indexOf(tr.vorlage) + 1) % P.tage.length; P.t = jetzt(); }
  S.planAend = aend && aend.liste.length ? { ...aend, tr: tr.id } : null;
  S.dialog = { art: "fertig", id: tr.id }; erfolgePruefen(S.dialog); // ab 3.70: neue Erfolge feiern
  sichern("t-" + monatVon(tr.start)); render();
}
// Änderungen im Training in den Plan übernehmen (ab 3.16, Guide-Wunsch „Änderungen während des Trainings direkt in den Plan übernehmen“).
// Beim Beenden vergleicht planAenderungen() das Training mit seiner Vorlage (Tag im Plan oder eigene Vorlage): Übungen getauscht, dazu, weg oder
// umgestellt, Zahl der Arbeitssätze, Wiederholungsbereich, Pause und Gewicht. Die Zusammenfassung zeigt sie, übernommen wird nur nach Bestätigung.
// Gewicht: Die Vorlage hat kein festes Gewicht, sonst rechnet die Steigerung aus dem letzten Training. Ein übernommenes Gewicht (kg, kgT) gilt
// für das nächste Training dieser Übung, danach rechnet die Steigerung wieder von dort weiter.
function planKg(x, ohne) { if (x.kg == null) return null; const l = letzteMit(x.u, ohne); return !l || (l.tr.ende || l.tr.start) <= (x.kgT || 0) ? x.kg : null; }
function planGewicht(x, ohne) { // Arbeitsgewicht laut Plan für die Anzeige in „Mein Plan“ und den Vergleich beim Beenden
  const pk = planKg(x, ohne); if (pk != null) return pk;
  const e = empfehlung(x, ohne); if (e && e.kg != null) return e.kg;
  const l = letzteMit(x.u, ohne), top = l ? Math.max(0, ...l.x.saetze.filter((s) => s.ok && s.art !== "w").map((s) => s.kg || 0)) : 0;
  return top > 0 ? top : null;
}
function planAenderungen(tr) {
  const v = tr.vorlage && S.db.vorlagen[tr.vorlage]; if (!v || v.weg || !v.uebungen) return null;
  const alt = v.uebungen, liste = [], da = new Set(), name = (u) => uebung(u).name, bereich = (a, b) => (b > a ? a + "–" + b : String(a));
  tr.uebungen.forEach((x, xi) => {
    const p = x.vi != null && alt[x.vi] && !da.has(x.vi) ? alt[x.vi] : null;
    const arbeit = x.saetze.filter((s) => s.art !== "w").length, fertig = x.saetze.filter((s) => s.ok && s.art !== "w" && s.art !== "d" && s.kg != null);
    const kg = fertig.length ? Math.max(...fertig.map((s) => zahl(s.kg) || 0)) : null;
    if (!p) { // neu im Training
      if (!x.saetze.some((s) => s.ok)) return;
      const vor = tr.uebungen.slice(0, xi).reverse().find((y) => y.vi != null && alt[y.vi]);
      liste.push({ typ: "dazu", text: name(x.u) + " dazu", detail: arbeit + " × " + bereich(x.ziel || standardBereich(x.u).ziel, x.bis || standardBereich(x.u).bis) + (kg > 0 ? " · " + kgText(kg) + " kg" : ""),
        neu: { u: x.u, saetze: arbeit || 3, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.bis || standardBereich(x.u).bis, pause: x.pause || null, ...(kg > 0 ? { kg } : {}) }, nach: vor ? vor.vi : -1, xi, an: true });
      return;
    }
    da.add(x.vi); const vi = x.vi, getauscht = x.u !== p.u;
    if (getauscht) liste.push({ typ: "tausch", vi, text: name(x.u) + " statt " + name(p.u), neu: x.u, kg: kg > 0 ? kg : null, an: true });
    if (arbeit && arbeit !== (p.saetze || 3)) liste.push({ typ: "saetze", vi, text: name(x.u) + ": Sätze", alt: String(p.saetze || 3), neu: arbeit, zeigen: String(arbeit), an: true });
    const pz = p.ziel || standardBereich(p.u).ziel, pb = p.ziel ? p.bis || p.ziel : standardBereich(p.u).bis, xz = x.ziel || pz, xb = x.bis || xz;
    if (!getauscht && (xz !== pz || xb !== pb)) liste.push({ typ: "bereich", vi, text: name(x.u) + ": Wiederholungen", alt: bereich(pz, pb), neu: [xz, xb], zeigen: bereich(xz, xb), an: true });
    if ((x.pause || null) !== (p.pause || null) && x.pause) liste.push({ typ: "pause", vi, text: name(x.u) + ": Pause", alt: uhr(pauseVon(p)), neu: x.pause, zeigen: uhr(x.pause), an: true });
    if (!getauscht && kg > 0) { const pg = planGewicht(p, tr.id); if (pg != null && Math.abs(pg - kg) > 0.01) liste.push({ typ: "kg", vi, text: name(x.u) + ": Gewicht", alt: kgText(pg) + " kg", neu: kg, zeigen: kgText(kg) + " kg", an: true }); }
  });
  alt.forEach((p, vi) => { if (!da.has(vi)) liste.push({ typ: "weg", vi, text: name(p.u) + " entfernen", an: true }); });
  const folge = tr.uebungen.map((x) => x.vi).filter((vi) => vi != null && da.has(vi));
  if (folge.some((vi, i) => i && vi < folge[i - 1])) liste.push({ typ: "reihenfolge", text: "Reihenfolge wie im Training", folge, an: true });
  return { vorlage: v.id, name: v.name, plan: !!v.plan, liste };
}
function aenderungenUebernehmen() {
  const A = S.planAend, v = A && S.db.vorlagen[A.vorlage]; if (!v || v.weg) { S.planAend = null; return; }
  const an = A.liste.filter((a) => a.an), t = jetzt();
  let l = v.uebungen.map((p, vi) => ({ p: { ...p }, vi }));
  for (const a of an) {
    const e = a.vi != null ? l.find((q) => q.vi === a.vi) : null; if (!e) continue;
    if (a.typ === "tausch") { e.p.u = a.neu; delete e.p.kg; delete e.p.kgT; if (a.kg) { e.p.kg = a.kg; e.p.kgT = t; } }
    else if (a.typ === "saetze") e.p.saetze = a.neu;
    else if (a.typ === "bereich") { e.p.ziel = a.neu[0]; e.p.bis = a.neu[1]; }
    else if (a.typ === "pause") e.p.pause = a.neu;
    else if (a.typ === "kg") { e.p.kg = a.neu; e.p.kgT = t; }
    else if (a.typ === "weg") e.weg = true;
  }
  const reihe = an.find((a) => a.typ === "reihenfolge");
  if (reihe) { const rang = new Map(reihe.folge.map((vi, i) => [vi, i])); l = [...l.filter((q) => rang.has(q.vi)).sort((a, b) => rang.get(a.vi) - rang.get(b.vi)), ...l.filter((q) => !rang.has(q.vi))]; }
  const zuletzt = new Map(); // mehrere neue Übungen hintereinander behalten ihre Reihenfolge
  for (const a of an.filter((b) => b.typ === "dazu")) { // hinter die Übung, die im Training davor stand
    const n = { p: { ...a.neu, ...(a.neu.kg ? { kgT: t } : {}) }, vi: null }, vor = zuletzt.get(a.nach), j = vor ? l.indexOf(vor) : l.findIndex((q) => q.vi === a.nach);
    l.splice(j >= 0 ? j + 1 : a.nach === -1 ? 0 : l.length, 0, n); zuletzt.set(a.nach, n); }
  const neu = l.filter((q) => !q.weg).map((q) => q.p);
  neu.forEach((p, i) => { if (p.ss && !neu.some((q, j) => j !== i && q.ss === p.ss)) delete p.ss; }); // Supersatz ohne Partner lösen
  v.uebungen = neu; v.t = t; S.planAend = { ...A, fertig: an.length };
  sichern(); S.hinweis = (A.plan ? "Plan" : "Vorlage") + " „" + v.name + "“ aktualisiert.";
}
function alsVorlage(tr) {
  const id = neueId();
  S.db.vorlagen[id] = { id, name: tr.name, t: jetzt(), uebungen: tr.uebungen.map((x) => ({ u: x.u, ss: x.ss || null, saetze: x.saetze.filter((s) => s.art !== "w").length || x.saetze.length, ziel: x.ziel || Math.max(...x.saetze.map((s) => s.wdh || 0)) || 8, pause: x.pause || null })) };
  sichern(); S.hinweis = "Als Vorlage „" + tr.name + "“ gespeichert."; render();
}
// Arbeitsgewicht einer Übung: erster offener Arbeitssatz (eingetragen oder Vorschlag), sonst der letzte fertige
function arbeitsGewicht(x) {
  const i = x.saetze.findIndex((s) => s.art !== "w" && !s.ok);
  if (i >= 0) { const k = zahl(x.saetze[i].kg); return k >= 0 ? k : vorschlag(x, i).kg; }
  const fertig = x.saetze.filter((s) => s.ok && s.art !== "w"); return fertig.length ? fertig[fertig.length - 1].kg : null;
}
// Aufwärmsätze vor den Arbeitssätzen: etwa 40, 60 und 80 Prozent (bei leichten Gewichten 50 und 75 Prozent), gerundet
function aufwaermen(xi) {
  const x = S.aktiv.uebungen[xi], w = arbeitsGewicht(x), g = uebung(x.u).geraet;
  if (!(w > 0)) { S.hinweis = "Trag zuerst das Arbeitsgewicht ein, dann rechnet das Kraftbuch die Aufwärmsätze aus."; return; }
  const schritt = gewichtsSchritt(g), min = g === "lh" || g === "sz" ? stangeVon(g) : 0, rund = (k) => Math.max(min, Math.round(k / schritt) * schritt);
  const stufen = (w >= 60 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 8], [0.75, 4]]).map(([p, wdh]) => ({ kg: rund(w * p), wdh, art: "w", ok: false }))
    .filter((s, i, a) => s.kg < w && (!i || s.kg > a[i - 1].kg));
  // ab 3.26 (Fabian: „wieso kommen gleich drei Aufwärmsätze, wenn man einen hinzufügen möchte“): je Tippen genau ein Satz, die nächste Stufe der Leiter
  const da = x.saetze.filter((s) => s.art === "w"), neu = stufen.length ? stufen[da.length] || { ...stufen[stufen.length - 1] } : null;
  if (!neu) { S.hinweis = "Bei diesem Gewicht brauchst du keinen Aufwärmsatz."; return; }
  const pos = x.saetze.findIndex((s) => s.art !== "w"); x.saetze.splice(pos < 0 ? x.saetze.length : pos, 0, neu);
  S.hinweis = "Aufwärmsatz mit " + kgText(neu.kg) + " kg eingefügt."; sichern();
}
// Scheibenrechner: welche Scheiben auf jede Seite der Stange
const SCHEIBEN = [25, 20, 15, 10, 5, 2.5, 1.25];
function scheibenFuer(kg, g) {
  const stange = g === "sz" ? stangeVon("sz") : S.db.einst.stange || 20; let rest = Math.round(((kg - stange) / 2) * 100) / 100;
  if (!(rest >= 0)) return null;
  const seite = []; for (const p of [...((S.db.einst.scheiben && S.db.einst.scheiben.length) ? S.db.einst.scheiben : SCHEIBEN)].sort((a, b) => b - a)) while (rest >= p - 0.001) { seite.push(p); rest = Math.round((rest - p) * 100) / 100; }
  return { stange, seite, rest: Math.round(rest * 200) / 100 };
}
function tauschen(xi, u) { const x = S.aktiv.uebungen[xi]; x.u = u; delete x.kg; for (const s of x.saetze) if (!s.ok) { s.kg = null; s.wdh = null; } S.hinweis = "Getauscht gegen " + uebung(u).name + "."; sichern(); }
// Stoppuhr für Zeitübungen (ab 3.17, Fabian: „Ausdauerübungen mit einem Timer, den man stoppen kann, wenn man fertig ist, bzw. Stoppuhr bei Plank“).
// Start läuft mit der Startzeit (stimmt auch nach dem Sperren), Stopp trägt die Zeit in Sekunden oder Minuten ein und hakt den Satz ab.
function stoppuhr(xi, si) {
  const A = S.aktiv, l = A.stoppuhr;
  if (l && l.xi === xi && l.si === si) {
    const x = A.uebungen[xi], s = x && x.saetze[si], sek = (jetzt() - l.start) / 1000; A.stoppuhr = null;
    if (!s) { sichern(); return render(); }
    s.wdh = standardBereich(x.u).einheit === "min" ? Math.max(0.1, Math.round(sek / 6) / 10) : Math.max(1, Math.round(sek));
    if (s.kg == null || s.kg === "") s.kg = 0;
    return satzAbhaken(xi, si);
  }
  A.stoppuhr = { xi, si, start: jetzt() }; stoppeTimer(); sichern(); render(); tick();
}
function reserveSetzen(xi, si, r) { const s = S.aktiv.uebungen[xi].saetze[si]; if (s) s.rir = r; S.rirFrage = null; S.hinweis = reserveHinweis(xi, si, r); sichern(); render(); } /* ab 3.91 mit Rückmeldung */
function trainingLoeschen(id) { trainingMerken(id); /* ab 3.88 */ S.db.trainings[id] = { id, weg: true, t: jetzt(), start: S.db.trainings[id].start }; sichern("t-" + monatVon(S.db.trainings[id].start)); zeige("verlauf"); }

/* Pausentimer: rechnet mit der Endzeit, stimmt also auch nach dem Sperren des Handys */
function starteTimer(sek) { S.timer = { ende: jetzt() + sek * 1000, dauer: sek * 1000, fertig: false }; tick(); }
function stoppeTimer() { S.timer = null; }
function timerPlus(sek) { if (!S.timer) return; S.timer.ende += sek * 1000; S.timer.dauer = Math.max(1000, S.timer.dauer + sek * 1000); if (S.timer.ende <= jetzt()) stoppeTimer(); render(); }
let tickUhr = null;
function tick() {
  clearTimeout(tickUhr);
  if (S.timer && !S.timer.fertig && S.timer.ende <= jetzt()) { S.timer.fertig = true; ton("pause"); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); setTimeout(() => { if (S.timer && S.timer.fertig) { stoppeTimer(); renderLeise(); } }, 4000); }
  zeichneUhren();
  if (S.timer || S.aktiv) tickUhr = setTimeout(tick, 250);
}
function zeichneUhren() {
  const t = document.querySelector("[data-k=timer-zeit]"); if (t && S.timer) { t.textContent = S.timer.fertig ? "Weiter geht's" : uhr((S.timer.ende - jetzt()) / 1000); const b = document.querySelector(".timer-balken i"); if (b) b.style.width = Math.max(0, Math.min(100, 100 * (S.timer.ende - jetzt()) / S.timer.dauer)) + "%"; }
  for (const el of document.querySelectorAll("[data-k=dauer]")) if (S.aktiv) el.textContent = uhr((jetzt() - S.aktiv.start) / 1000);
  const su = document.querySelector("[data-k=stoppuhr-zeit]"); if (su && S.aktiv && S.aktiv.stoppuhr) su.textContent = uhr((jetzt() - S.aktiv.stoppuhr.start) / 1000);
}
let audio = null;
function ton(art) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const toene = art === "rekord" ? [[660, 0], [880, 0.12], [1320, 0.24]] : [[880, 0], [880, 0.35]];
    for (const [f, ab] of toene) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.18, audio.currentTime + ab); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ab + 0.25); o.connect(g).connect(audio.destination); o.start(audio.currentTime + ab); o.stop(audio.currentTime + ab + 0.26); }
  } catch (e) { /* ohne Ton */ }
}
