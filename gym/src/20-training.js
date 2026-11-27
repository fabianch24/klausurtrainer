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
  S.aktiv = { id: neueId(), name: vorlage ? vorlage.name : nameNachZeit(t), start: t, vorlage: vorlage ? vorlage.id : null, mobility: (vorlage && vorlage.mobility) || undefined,
    uebungen: vorlage ? vorlage.uebungen.map((x) => ({ u: x.u, ziel: x.ziel || standardBereich(x.u).ziel, bis: x.ziel ? x.bis || null : standardBereich(x.u).bis, pause: x.pause || null, ss: x.ss || null, saetze: Array.from({ length: x.saetze || 3 }, () => neuerSatz()) })) : [] };
  sichern(); zeige("training");
}
const nameNachZeit = (t) => { const h = new Date(t).getHours(); return h < 11 ? "Training am Morgen" : h < 17 ? "Training am Mittag" : "Training am Abend"; };
// Vorschlag für einen Satz: nach einem fertigen Arbeitssatz dessen Gewicht, sonst die Empfehlung, sonst der gleiche Satz vom letzten Mal
function vorschlag(x, i) {
  const ohne = S.aktiv && S.aktiv.id, l = letzteMit(x.u, ohne), warm = !!(x.saetze[i] && x.saetze[i].art === "w");
  const nr = x.saetze.slice(0, i).filter((s) => (s.art === "w") === warm).length; // Aufwärm- und Arbeitssätze getrennt mit dem letzten Mal vergleichen
  const alt = l ? l.x.saetze.filter((s) => s.ok && (s.art === "w") === warm)[nr] || null : null;
  const oben = i > 0 ? x.saetze[i - 1] : null, emp = empfehlung(x, ohne);
  let kg = null, wdh = null;
  if (oben && oben.ok && oben.art !== "w" && !warm) { kg = oben.kg; wdh = alt ? alt.wdh : oben.wdh; }
  else if (!warm && emp && emp.kg != null) { kg = emp.kg; wdh = emp.mehr && alt ? Math.min(alt.wdh + 1, x.bis || alt.wdh + 1) : emp.wdh || x.ziel || (alt ? alt.wdh : null); }
  else if (alt) { kg = alt.kg; wdh = alt.wdh; }
  else if (oben) { const vo = vorschlag(x, i - 1); kg = zahl(oben.kg); wdh = zahl(oben.wdh); if (!(kg >= 0)) kg = vo.kg; if (!(wdh > 0)) wdh = vo.wdh; }
  if (wdh == null && x.ziel) wdh = x.ziel;
  return { kg, wdh, alt };
}
function satzAbhaken(xi, si) {
  const x = S.aktiv.uebungen[xi], s = x.saetze[si];
  if (s.ok) { s.ok = false; delete s.rekord; S.rirFrage = null; sichern(); return render(); }
  const v = vorschlag(x, si), kg = s.kg != null && s.kg !== "" ? zahl(s.kg) : v.kg, wdh = s.wdh != null && s.wdh !== "" ? zahl(s.wdh) : v.wdh;
  if (!(kg >= 0) || !(wdh > 0)) { S.hinweis = "Trag erst Gewicht und Wiederholungen ein."; return render(); }
  s.kg = kg; s.wdh = wdh; s.ok = true;
  if (s.art !== "w") { // Rekord gegen alle früheren Trainings und die Sätze davor in diesem Training
    const r = rekorde(x.u, S.aktiv.id);
    for (const y of S.aktiv.uebungen) if (y.u === x.u) for (const z of y.saetze) if (z !== s && zaehlt(z)) { r.kg = Math.max(r.kg, z.kg); r.e1rm = Math.max(r.e1rm, e1rm(z.kg, z.wdh)); r.satzVol = Math.max(r.satzVol, z.kg * z.wdh); }
    const hatteDaten = letzteMit(x.u, S.aktiv.id);
    const neu = []; if (s.kg > r.kg) neu.push("Gewicht"); if (e1rm(s.kg, s.wdh) > r.e1rm + 0.01) neu.push("Maximum"); if (s.kg * s.wdh > r.satzVol) neu.push("Volumen");
    if (neu.length && hatteDaten && s.kg > 0) { s.rekord = neu; ton("rekord"); } else delete s.rekord;
  }
  // Supersatz (ab 3.2): nach jeder Übung außer der letzten der Gruppe direkt weiter, danach die längste Pause der Gruppe
  const alle = S.aktiv.uebungen, gruppe = x.ss ? alle.filter((y) => y.ss === x.ss) : [x], naechste = x.ss ? alle.slice(xi + 1).find((y) => y.ss === x.ss) : null;
  if (naechste) { stoppeTimer(); S.hinweis = "Weiter mit " + uebung(naechste.u).name + " (Supersatz)"; } else starteTimer(Math.max(...gruppe.map(pauseVon)));
  S.rirFrage = s.art !== "w" && S.db.einst.reserve !== false ? { xi, si } : null;
  sichern(); render();
}
function satzDazu(xi) { const x = S.aktiv.uebungen[xi]; x.saetze.push(neuerSatz()); sichern(); render(); }
function satzWeg(xi, si) { const x = S.aktiv.uebungen[xi]; x.saetze.splice(si, 1); if (!x.saetze.length) S.aktiv.uebungen.splice(xi, 1); sichern(); render(); }
// Satzart in Worten wählen (ab 2.3, Fabian: „A, D, V“ war verwirrend)
function satzArtSetzen(xi, si, art) { S.aktiv.uebungen[xi].saetze[si].art = art; S.dialog = null; sichern(); render(); }
function artWechseln(xi, si) { const s = S.aktiv.uebungen[xi].saetze[si], f = ["n", "w", "d", "f"]; s.art = f[(f.indexOf(s.art || "n") + 1) % f.length]; sichern(); render(); }
function uebungenDazu(ids) { for (const u of ids) S.aktiv.uebungen.push({ u, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null, saetze: [neuerSatz(), neuerSatz(), neuerSatz()] }); sichern(); render(); }
function uebungWeg(xi) { S.aktiv.uebungen.splice(xi, 1); sichern(); render(); }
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
// Apple Health über die App „Kurzbefehle“ (ab 2.7, Fabian: „Verbindung mit Apple Health“): Das Kraftbuch übergibt Beginn, Dauer und geschätzte
// Kalorien (MET 5 für Krafttraining, Körpergewicht aus dem Kraftbuch oder 75 kg) an den Kurzbefehl „Kraftbuch Health“, der das Workout in Health einträgt.
function healthLink(tr) {
  const min = Math.max(1, Math.round((tr.ende - tr.start) / 60000)), kg = (gewichte().slice(-1)[0] || {}).kg || 75;
  const daten = { start: new Date(tr.start).toISOString(), minuten: min, kcal: Math.round(5 * kg * min / 60) };
  return "shortcuts://run-shortcut?name=" + encodeURIComponent("Kraftbuch Health") + "&input=text&text=" + encodeURIComponent(JSON.stringify(daten));
}
function supersatz(xi, an) { // mit der nächsten Übung verbinden oder lösen (ab 3.2)
  const a = S.aktiv.uebungen, x = a[xi];
  if (an) { const y = a[xi + 1]; if (!y) return; const id = x.ss || y.ss || neueId(); x.ss = id; y.ss = id; }
  else { const id = x.ss; delete x.ss; const rest = a.filter((y) => y.ss === id); if (rest.length < 2) for (const y of rest) delete y.ss; }
  sichern(); render();
}
function trainingVerwerfen() { S.aktiv = null; stoppeTimer(); S.dialog = null; sichern(); render(); }
function trainingBeenden() {
  const tr = S.aktiv; if (!tr) return;
  tr.uebungen = tr.uebungen.map((x) => ({ ...x, saetze: x.saetze.filter((s) => s.ok).map(({ kg, wdh, art, rekord, rir }) => ({ kg, wdh, art: art || "n", ok: true, ...(rekord ? { rekord } : {}), ...(rir != null ? { rir } : {}) })) })).filter((x) => x.saetze.length);
  if (!tr.uebungen.length) { S.dialog = null; S.hinweis = "Noch kein Satz abgehakt. Hake erst Sätze ab oder verwirf das Training."; return render(); }
  tr.ende = jetzt(); tr.t = jetzt();
  S.db.trainings[tr.id] = tr; S.aktiv = null; stoppeTimer(); S.rirFrage = null;
  const P = S.db.plan; if (P && !P.weg && tr.vorlage && (P.tage || []).includes(tr.vorlage)) { P.naechster = (P.tage.indexOf(tr.vorlage) + 1) % P.tage.length; P.t = jetzt(); }
  S.dialog = { art: "fertig", id: tr.id };
  sichern("t-" + monatVon(tr.start)); render();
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
  const schritt = gewichtsSchritt(g), min = g === "lh" ? S.db.einst.stange || 20 : 0, rund = (k) => Math.max(min, Math.round(k / schritt) * schritt);
  const stufen = (w >= 60 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 8], [0.75, 4]]).map(([p, wdh]) => ({ kg: rund(w * p), wdh, art: "w", ok: false }))
    .filter((s, i, a) => s.kg < w && (!i || s.kg > a[i - 1].kg));
  x.saetze = [...x.saetze.filter((s) => s.art === "w" && s.ok), ...stufen, ...x.saetze.filter((s) => s.art !== "w")];
  S.hinweis = stufen.length + " Aufwärmsätze eingefügt."; sichern();
}
// Scheibenrechner: welche Scheiben auf jede Seite der Stange
const SCHEIBEN = [25, 20, 15, 10, 5, 2.5, 1.25];
function scheibenFuer(kg) {
  const stange = S.db.einst.stange || 20; let rest = Math.round(((kg - stange) / 2) * 100) / 100;
  if (!(rest >= 0)) return null;
  const seite = []; for (const p of [...((S.db.einst.scheiben && S.db.einst.scheiben.length) ? S.db.einst.scheiben : SCHEIBEN)].sort((a, b) => b - a)) while (rest >= p - 0.001) { seite.push(p); rest = Math.round((rest - p) * 100) / 100; }
  return { stange, seite, rest: Math.round(rest * 200) / 100 };
}
function tauschen(xi, u) { const x = S.aktiv.uebungen[xi]; x.u = u; for (const s of x.saetze) if (!s.ok) { s.kg = null; s.wdh = null; } S.hinweis = "Getauscht gegen " + uebung(u).name + "."; sichern(); }
function reserveSetzen(xi, si, r) { const s = S.aktiv.uebungen[xi].saetze[si]; if (s) s.rir = r; S.rirFrage = null; sichern(); render(); }
function trainingLoeschen(id) { S.db.trainings[id] = { id, weg: true, t: jetzt(), start: S.db.trainings[id].start }; sichern("t-" + monatVon(S.db.trainings[id].start)); zeige("verlauf"); }

/* Pausentimer: rechnet mit der Endzeit, stimmt also auch nach dem Sperren des Handys */
function starteTimer(sek) { S.timer = { ende: jetzt() + sek * 1000, dauer: sek * 1000, fertig: false }; tick(); }
function stoppeTimer() { S.timer = null; }
function timerPlus(sek) { if (!S.timer) return; S.timer.ende += sek * 1000; S.timer.dauer = Math.max(1000, S.timer.dauer + sek * 1000); if (S.timer.ende <= jetzt()) stoppeTimer(); render(); }
let tickUhr = null;
function tick() {
  clearTimeout(tickUhr);
  if (S.timer && !S.timer.fertig && S.timer.ende <= jetzt()) { S.timer.fertig = true; ton("pause"); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); setTimeout(() => { if (S.timer && S.timer.fertig) { stoppeTimer(); render(); } }, 4000); }
  zeichneUhren();
  if (S.timer || S.aktiv) tickUhr = setTimeout(tick, 250);
}
function zeichneUhren() {
  const t = document.querySelector("[data-k=timer-zeit]"); if (t && S.timer) { t.textContent = S.timer.fertig ? "Weiter geht's" : uhr((S.timer.ende - jetzt()) / 1000); const b = document.querySelector(".timer-balken i"); if (b) b.style.width = Math.max(0, Math.min(100, 100 * (S.timer.ende - jetzt()) / S.timer.dauer)) + "%"; }
  for (const el of document.querySelectorAll("[data-k=dauer]")) if (S.aktiv) el.textContent = uhr((jetzt() - S.aktiv.start) / 1000);
}
let audio = null;
function ton(art) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const toene = art === "rekord" ? [[660, 0], [880, 0.12], [1320, 0.24]] : [[880, 0], [880, 0.35]];
    for (const [f, ab] of toene) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.18, audio.currentTime + ab); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ab + 0.25); o.connect(g).connect(audio.destination); o.start(audio.currentTime + ab); o.stop(audio.currentTime + ab + 0.26); }
  } catch (e) { /* ohne Ton */ }
}
