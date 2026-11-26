/* ---------- Training: starten, Sätze eintragen, Pause, beenden ---------- */
const ART = { n: "", w: "A", d: "D", f: "V" }; // normal, Aufwärmen, Drop, bis zum Versagen
const ART_NAME = { n: "Normaler Satz", w: "Aufwärmsatz", d: "Dropsatz", f: "Bis zum Versagen" };
function neuerSatz() { return { kg: null, wdh: null, art: "n", ok: false }; }
function starteTraining(vorlage) {
  if (S.aktiv) return zeige("training");
  const t = jetzt();
  S.aktiv = { id: neueId(), name: vorlage ? vorlage.name : nameNachZeit(t), start: t, vorlage: vorlage ? vorlage.id : null,
    uebungen: vorlage ? vorlage.uebungen.map((x) => ({ u: x.u, ziel: x.ziel || null, pause: x.pause || null, saetze: Array.from({ length: x.saetze || 3 }, () => neuerSatz()) })) : [] };
  sichern(); zeige("training");
}
const nameNachZeit = (t) => { const h = new Date(t).getHours(); return h < 11 ? "Training am Morgen" : h < 17 ? "Training am Mittag" : "Training am Abend"; };
// Vorschlag für einen Satz: nach einem fertigen Arbeitssatz dessen Gewicht, sonst die Empfehlung, sonst der gleiche Satz vom letzten Mal
function vorschlag(x, i) {
  const ohne = S.aktiv && S.aktiv.id, l = letzteMit(x.u, ohne), alt = l ? l.x.saetze.filter((s) => s.ok)[i] || null : null;
  const oben = i > 0 ? x.saetze[i - 1] : null, emp = empfehlung(x, ohne), warm = x.saetze[i] && x.saetze[i].art === "w";
  let kg = null, wdh = null;
  if (oben && oben.ok && oben.art !== "w" && !warm) { kg = oben.kg; wdh = alt && alt.art !== "w" ? alt.wdh : oben.wdh; }
  else if (!warm && emp && emp.kg != null && (!alt || alt.art !== "w")) { kg = emp.kg; wdh = x.ziel || (alt ? alt.wdh : null); }
  else if (alt) { kg = alt.kg; wdh = alt.wdh; }
  else if (oben) { const vo = vorschlag(x, i - 1); kg = zahl(oben.kg); wdh = zahl(oben.wdh); if (!(kg >= 0)) kg = vo.kg; if (!(wdh > 0)) wdh = vo.wdh; }
  if (wdh == null && x.ziel) wdh = x.ziel;
  return { kg, wdh, alt };
}
function satzAbhaken(xi, si) {
  const x = S.aktiv.uebungen[xi], s = x.saetze[si];
  if (s.ok) { s.ok = false; delete s.rekord; sichern(); return render(); }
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
  starteTimer(x.pause || S.db.einst.pause || 90);
  sichern(); render();
}
function satzDazu(xi) { const x = S.aktiv.uebungen[xi]; x.saetze.push(neuerSatz()); sichern(); render(); }
function satzWeg(xi, si) { const x = S.aktiv.uebungen[xi]; x.saetze.splice(si, 1); if (!x.saetze.length) S.aktiv.uebungen.splice(xi, 1); sichern(); render(); }
function artWechseln(xi, si) { const s = S.aktiv.uebungen[xi].saetze[si], f = ["n", "w", "d", "f"]; s.art = f[(f.indexOf(s.art || "n") + 1) % f.length]; sichern(); render(); }
function uebungenDazu(ids) { for (const u of ids) S.aktiv.uebungen.push({ u, ziel: null, pause: null, saetze: [neuerSatz(), neuerSatz(), neuerSatz()] }); sichern(); render(); }
function uebungWeg(xi) { S.aktiv.uebungen.splice(xi, 1); sichern(); render(); }
function uebungSchieben(xi, d) { const a = S.aktiv.uebungen, j = xi + d; if (j < 0 || j >= a.length) return; [a[xi], a[j]] = [a[j], a[xi]]; sichern(); render(); }
function trainingVerwerfen() { S.aktiv = null; stoppeTimer(); S.dialog = null; sichern(); render(); }
function trainingBeenden() {
  const tr = S.aktiv; if (!tr) return;
  tr.uebungen = tr.uebungen.map((x) => ({ ...x, saetze: x.saetze.filter((s) => s.ok).map(({ kg, wdh, art, rekord }) => ({ kg, wdh, art: art || "n", ok: true, ...(rekord ? { rekord } : {}) })) })).filter((x) => x.saetze.length);
  if (!tr.uebungen.length) { S.dialog = null; S.hinweis = "Noch kein Satz abgehakt. Hake erst Sätze ab oder verwirf das Training."; return render(); }
  tr.ende = jetzt(); tr.t = jetzt();
  S.db.trainings[tr.id] = tr; S.aktiv = null; stoppeTimer();
  S.dialog = { art: "fertig", id: tr.id };
  sichern("t-" + monatVon(tr.start)); render();
}
function alsVorlage(tr) {
  const id = neueId();
  S.db.vorlagen[id] = { id, name: tr.name, t: jetzt(), uebungen: tr.uebungen.map((x) => ({ u: x.u, saetze: x.saetze.filter((s) => s.art !== "w").length || x.saetze.length, ziel: x.ziel || Math.max(...x.saetze.map((s) => s.wdh || 0)) || 8, pause: x.pause || null })) };
  sichern(); S.hinweis = "Als Vorlage „" + tr.name + "“ gespeichert."; render();
}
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
