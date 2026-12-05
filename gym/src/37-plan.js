/* ---------- Trainingsplan erstellen (nach dem Vorbild von MacroFactor): Ziel, Tage, Zeit, Erfahrung, Ausstattung ---------- */
// Ab 3.6 fragt der Plan nur noch Tage und Dauer (Fabian: Ziel, Erfahrung und Ort unnötig). Muskelaufbau im Studio, 3 Sätze je Übung, Sätze lassen sich danach ändern
const PLAN_STANDARD = { ziel: "muskel", tage: 3, dauer: 60, erfahrung: "fortgeschritten", geraete: "studio" };
// Bewegungsmuster mit passenden Übungen [Fitnessstudio, Kurzhanteln zu Hause]. Tag A nimmt die erste, Tag B die zweite.
const MUSTER = {
  kniebeuge: [["kniebeugen", "beinpresse", "frontkniebeugen", "goblet"], ["goblet", "bulgarisch"]],
  huefte: [["rdl", "kreuzheben", "hipthrust"], ["kh-rdl"]],
  einbeinig: [["bulgarisch", "ausfall"], ["bulgarisch", "ausfall"]],
  druecken: [["bankdruecken", "kh-bank", "brustpresse"], ["kh-bank", "liegestuetze"]],
  schraeg: [["kh-schraeg", "schraegbank"], ["kh-schraeg"]],
  rudern: [["kabelrudern", "lh-rudern", "kh-rudern", "tbar"], ["kh-rudern"]],
  ziehen: [["latziehen", "klimmzuege"], []],
  schulter: [["kh-schulter", "schulterdruecken"], ["kh-schulter", "arnold"]],
  seitlich: [["seitheben-kabel", "seitheben"], ["seitheben"]],
  hinten: [["facepull", "reverse-fly"], ["vorgebeugt-seitheben"]],
  bizeps: [["kabelcurls", "kh-curls", "hammercurls"], ["kh-curls", "hammercurls"]],
  trizeps: [["trizeps-kabel", "trizeps-ueberkopf", "stirndruecken"], ["trizeps-ueberkopf"]],
  beinbeuger: [["beinbeuger"], []],
  beinstrecker: [["beinstrecker"], []],
  waden: [["waden"], ["kh-waden"]],
  bauch: [["kabelcrunch", "beinheben", "crunches"], ["crunches", "beinheben"]],
};
const GRUNDUEBUNG = new Set(["kniebeuge", "huefte", "einbeinig", "druecken", "schraeg", "rudern", "ziehen", "schulter"]);
const TAGESARTEN = {
  ga: ["Ganzkörper A", ["kniebeuge", "druecken", "ziehen", "huefte", "seitlich", "bizeps", "trizeps", "bauch"]],
  gb: ["Ganzkörper B", ["huefte", "schulter", "rudern", "einbeinig", "schraeg", "hinten", "waden", "bauch"]],
  gc: ["Ganzkörper C", ["kniebeuge", "schraeg", "rudern", "einbeinig", "seitlich", "trizeps", "bizeps"]],
  oa: ["Oberkörper A", ["druecken", "rudern", "schulter", "ziehen", "seitlich", "trizeps", "bizeps"]],
  ua: ["Unterkörper A", ["kniebeuge", "huefte", "einbeinig", "beinbeuger", "waden", "bauch", "beinstrecker"]],
  ob: ["Oberkörper B", ["schraeg", "ziehen", "druecken", "rudern", "seitlich", "hinten", "bizeps", "trizeps"]],
  ub: ["Unterkörper B", ["huefte", "kniebeuge", "beinbeuger", "beinstrecker", "einbeinig", "waden", "bauch"]],
  push: ["Push", ["druecken", "schulter", "schraeg", "seitlich", "trizeps", "trizeps"]],
  pull: ["Pull", ["ziehen", "rudern", "rudern", "hinten", "bizeps", "bizeps"]],
  beine: ["Beine", ["kniebeuge", "huefte", "einbeinig", "beinbeuger", "beinstrecker", "waden", "bauch"]],
};
const AUFTEILUNG = { 2: [["ga", 0], ["gb", 0]], 3: [["ga", 0], ["gb", 0], ["gc", 1]], 4: [["oa", 0], ["ua", 0], ["ob", 1], ["ub", 1]],
  5: [["push", 0], ["pull", 0], ["beine", 0], ["oa", 1], ["ua", 1]], 6: [["push", 0], ["pull", 0], ["beine", 0], ["push", 1], ["pull", 1], ["beine", 1]] };
const PLAN_NAME = { 2: "Ganzkörper", 3: "Ganzkörper", 4: "Oberkörper und Unterkörper", 5: "Push, Pull, Beine, Oberkörper, Unterkörper", 6: "Push, Pull, Beine" };
// Plan nach den Studien optimieren (ab 3.18, Fabian: „Planvorschläge sollen optimal sein, von den Studien her, keine Mängel“). Statt fester Listen
// verteilt planErstellen Übungen und Sätze so, dass jeder Muskel möglichst den Richtwert an Sätzen pro Woche erreicht (RICHTWERT; mehr Sätze
// bringen mehr, aber mit abnehmendem Nutzen: Pelland et al. 2026, Schoenfeld et al. 2017), kein Muskel darüber liegt (Baz-Valle et al. 2022),
// die großen Muskeln zweimal pro Woche dran sind (Schoenfeld et al. 2016; bei gleichem Volumen ist die Häufigkeit frei: Schoenfeld et al. 2019),
// Ziehen und Drücken ausgeglichen sind und jeder Tag in die gewählte Zeit passt (Satz etwa 45 Sekunden plus Pause, Pausen ab einer Minute
// reichen für Muskelaufbau: Singer et al. 2024). Schritt für Schritt kommt der Satz oder die Übung dazu, die pro Minute die meisten Mängel behebt.
// Die Tagesart bestimmt, welche Bewegungsmuster an einem Tag erlaubt sind; Grundübungen stehen vorn.
const PLAN_MUSTER_VON = {
  ga: Object.keys(MUSTER), gb: Object.keys(MUSTER), gc: Object.keys(MUSTER),
  oa: ["druecken", "rudern", "ziehen", "schulter", "schraeg", "seitlich", "hinten", "bizeps", "trizeps", "bauch"],
  ob: ["schraeg", "ziehen", "druecken", "rudern", "schulter", "seitlich", "hinten", "bizeps", "trizeps", "bauch"],
  ua: ["kniebeuge", "huefte", "einbeinig", "beinbeuger", "beinstrecker", "waden", "bauch"],
  ub: ["huefte", "kniebeuge", "einbeinig", "beinbeuger", "beinstrecker", "waden", "bauch"],
  push: ["druecken", "schulter", "schraeg", "seitlich", "trizeps", "bauch"],
  pull: ["ziehen", "rudern", "hinten", "bizeps", "bauch"],
  beine: ["kniebeuge", "huefte", "einbeinig", "beinbeuger", "beinstrecker", "waden", "bauch"],
};
const GROSSE_MUSKELN = ["brust", "lat", "quad", "ham", "po"];
function planMaengel(tage, nTage) { // Summe der Mängel, gewichtet; 0 wäre ein Plan ohne jede Schwäche bis zur Mitte der Richtwerte
  const n = {}, tageJe = {};
  for (const [k] of MUSKELN) { n[k] = 0; tageJe[k] = 0; }
  for (const t of tage) { const da = new Set(); for (const x of t.uebungen) { const m = muskelnVon(x.u); for (const k of m.haupt) { n[k] += x.saetze; da.add(k); } for (const k of m.hilf) n[k] += x.saetze / 2; } for (const k of da) tageJe[k]++; }
  let f = 0;
  for (const [k] of MUSKELN) {
    const [lo, hi] = RICHTWERT[k], mitte = (lo + hi) / 2, v = n[k];
    f += 3 * Math.max(0, lo - v) + 0.6 * Math.max(0, mitte - Math.max(v, lo)) + 3 * Math.max(0, v - hi);
  }
  if (nTage >= 2) for (const k of GROSSE_MUSKELN) if (tageJe[k] < 2) f += 4;
  const druck = n.brust + n.sv + n.trizeps, zug = n.lat + n.oben + n.sh + n.bizeps;
  f += 1.5 * Math.max(0, druck * 0.8 - zug);
  const wie = {}; for (const t of tage) for (const u of new Set(t.uebungen.map((x) => x.u))) wie[u] = (wie[u] || 0) + 1;
  for (const u in wie) f += 1.5 * Math.max(0, wie[u] - 2); // dieselbe Übung höchstens zweimal pro Woche, sonst lieber eine Variante
  return f;
}
function planErstellen(o) {
  const studio = o.geraete !== "kurzhantel", budget = (o.dauer || 60) * 60, maxUeb = { 45: 6, 60: 7, 75: 9, 90: 10 }[o.dauer] || 7, maxSaetze = o.erfahrung === "neu" ? 3 : 4;
  const arten = AUFTEILUNG[o.tage], genutzt = {}; // wie oft ein Muster schon an früheren Tagen vorkam: für Abwechslung die nächste Übung
  const tage = arten.map(([art]) => ({ art, uebungen: [] }));
  const pauseFuerSlot = (slot, erste) => (erste ? (o.ziel === "kraft" ? 180 : 150) : GRUNDUEBUNG.has(slot) ? 120 : 60); // Isolation: eine Minute reicht (Singer et al. 2024)
  const sek = (t) => t.uebungen.reduce((a, x) => a + x.saetze * (45 + x.pause), 0);
  // Übungen für ein Muster an diesem Tag, die abwechslungsreichste zuerst (an früheren Tagen schon genutzte rücken nach hinten)
  const wahl = (ti, slot) => { const kand = MUSTER[slot][studio ? 0 : 1], var0 = arten[ti][1] + (genutzt[slot] || 0);
    return [...new Set([...kand.slice(var0 % (kand.length || 1)), ...kand])].filter((u) => !tage[ti].uebungen.some((x) => x.u === u)); };
  for (let runde = 0; runde < 400; runde++) {
    const vorher = planMaengel(tage, o.tage); let best = null;
    const probe = (ti, tun, kosten, abzug = 0) => { // tun() ändert, gibt rückgängig zurück; abzug: kleiner Malus für weniger Abwechslung
      if (sek(tage[ti]) + kosten > budget) return;
      const zurueck = tun(), nutzen = vorher - planMaengel(tage, o.tage) - abzug; zurueck();
      const wert = nutzen / kosten * (1.3 - 0.6 * sek(tage[ti]) / budget); // leerere Tage leicht bevorzugt: Volumen gleichmäßig verteilt
      if (nutzen > 1e-6 && (!best || wert > best.wert)) best = { wert, ti, tun };
    };
    tage.forEach((t, ti) => {
      for (const x of t.uebungen) if (x.saetze < maxSaetze) probe(ti, () => { x.saetze++; return () => { x.saetze--; }; }, 45 + x.pause);
      if (t.uebungen.length >= maxUeb) return;
      for (const slot of PLAN_MUSTER_VON[t.art]) {
        if (t.uebungen.some((x) => x.slot === slot) || (!t.uebungen.length && !GRUNDUEBUNG.has(slot))) continue;
        wahl(ti, slot).forEach((u, i) => { const x = { u, slot, saetze: 2, pause: pauseFuerSlot(slot, false) };
          probe(ti, () => { t.uebungen.push(x); return () => { t.uebungen.pop(); }; }, 2 * (45 + x.pause), i * 0.3); });
      }
    });
    if (!best) break;
    const vorZahl = tage[best.ti].uebungen.length; best.tun();
    const t = tage[best.ti]; if (t.uebungen.length > vorZahl) genutzt[t.uebungen[t.uebungen.length - 1].slot] = (genutzt[t.uebungen[t.uebungen.length - 1].slot] || 0) + 1;
  }
  // Danach verbessern, was der schrittweise Aufbau nicht mehr erreicht: einen Satz von einer Übung zu einer anderen verschieben oder eine
  // Übung durch ein anderes erlaubtes Muster ersetzen, solange das die Mängel senkt und jeder Tag in die Zeit passt.
  for (let runde = 0; runde < 300; runde++) {
    const vorher = planMaengel(tage, o.tage); let best = null;
    const probe = (tun, abzug = 0) => { const zurueck = tun(), ok = tage.every((t) => sek(t) <= budget), nutzen = vorher - planMaengel(tage, o.tage) - abzug; zurueck(); if (ok && nutzen > 1e-6 && (!best || nutzen > best.nutzen)) best = { nutzen, tun }; };
    const alle = tage.flatMap((t, ti) => t.uebungen.map((x) => ({ x, ti })));
    for (const a of alle) for (const b of alle) if (a.x !== b.x && a.x.saetze > 2 && b.x.saetze < maxSaetze) probe(() => { a.x.saetze--; b.x.saetze++; return () => { a.x.saetze++; b.x.saetze--; }; });
    for (const a of alle) for (const slot of PLAN_MUSTER_VON[tage[a.ti].art]) {
      if (tage[a.ti].uebungen.some((y) => y.slot === slot && y !== a.x) || (tage[a.ti].uebungen[0] === a.x && !GRUNDUEBUNG.has(slot) && !tage[a.ti].uebungen.some((y) => y !== a.x && GRUNDUEBUNG.has(y.slot)))) continue;
      wahl(a.ti, slot).forEach((u, i) => probe(() => { const alt = { u: a.x.u, slot: a.x.slot, pause: a.x.pause }; Object.assign(a.x, { u, slot, pause: pauseFuerSlot(slot, false) }); return () => Object.assign(a.x, alt); }, i * 0.3));
    }
    if (!best) break;
    best.tun();
  }
  // Jeder Tag hat mindestens drei Übungen: fehlt etwas, kommt die Übung dazu, die den Plan am wenigsten verschlechtert (mit zwei Sätzen)
  tage.forEach((t, ti) => {
    while (t.uebungen.length < 3) {
      let best = null;
      for (const slot of PLAN_MUSTER_VON[t.art]) {
        if (t.uebungen.some((x) => x.slot === slot) || (!t.uebungen.length && !GRUNDUEBUNG.has(slot))) continue;
        wahl(ti, slot).forEach((u, i) => { const x = { u, slot, saetze: 2, pause: pauseFuerSlot(slot, false) }; t.uebungen.push(x);
          const f = planMaengel(tage, o.tage) + i * 0.3 + (sek(t) > budget ? 1e6 : 0); t.uebungen.pop(); if (!best || f < best.f) best = { f, x }; });
      }
      if (!best) break;
      t.uebungen.push(best.x);
    }
  });
  const aus = tage.map((t, ti) => {
    const [art, variante] = arten[ti], [basis] = TAGESARTEN[art], reihe = PLAN_MUSTER_VON[art];
    t.uebungen.sort((a, b) => (GRUNDUEBUNG.has(b.slot) - GRUNDUEBUNG.has(a.slot)) || (b.saetze - a.saetze) || (reihe.indexOf(a.slot) - reihe.indexOf(b.slot)));
    const uebungen = t.uebungen.map((x, i) => {
      const grund = GRUNDUEBUNG.has(x.slot), erste = i === 0;
      const [ziel, bis] = o.ziel === "kraft" ? (erste ? [3, 5] : grund ? [5, 8] : [8, 12]) : o.ziel === "beides" ? (erste ? [5, 8] : grund ? [6, 10] : [10, 15]) : (erste ? [6, 10] : grund ? [8, 12] : [10, 15]);
      return { u: x.u, saetze: x.saetze, ziel, bis, pause: pauseFuerSlot(x.slot, erste) };
    });
    const name = o.tage === 6 ? basis + (variante ? " B" : " A") : o.tage === 5 && /^(oa|ua)$/.test(art) ? basis.replace(/ [AB]$/, "") : basis;
    return { name, farbe: (ti % 6) + 1, uebungen };
  });
  return { name: PLAN_NAME[o.tage] + ", " + o.tage + " Tage", tage: aus, optionen: { ...o } };
}
// Sätze pro Muskel und Woche, wenn jeder Plantag einmal pro Woche dran ist
function planMuskeln(plan) {
  const n = Object.fromEntries(MUSKELN.map(([k]) => [k, 0]));
  for (const t of plan.tage) for (const x of t.uebungen) { const m = muskelnVon(x.u); for (const k of m.haupt) n[k] += x.saetze; for (const k of m.hilf) n[k] += x.saetze / 2; }
  return n;
}
function planUebernehmen(plan) {
  const alt = aktiverPlan();
  if (alt) for (const id of alt.tage) if (S.db.vorlagen[id] && S.db.vorlagen[id].plan === alt.id) S.db.vorlagen[id] = { id, weg: true, t: jetzt() };
  const pid = "plan-" + neueId(), ids = [];
  plan.tage.forEach((t, i) => { const id = pid + "-" + (i + 1); ids.push(id); S.db.vorlagen[id] = { id, name: t.name, plan: pid, farbe: t.farbe, t: jetzt(), uebungen: t.uebungen.map(({ vorschlag, ...x }) => ({ ...x })) }; });
  S.db.plan = { id: pid, name: plan.name, t: jetzt(), tage: ids, naechster: 0, optionen: plan.optionen };
  S.planWahl = null; sichern(); zeige("training"); S.hinweis = "Dein Plan steht. Das erste Training ist oben."; render();
}
// Plan vor dem Übernehmen anpassen (ab 2.5, Fabian: „eigene Übungen ergänzen statt nur vorgegebene“): tauschen, entfernen, hinzufügen
// Getauschte Übungen bleiben (ab 3.17, Fabian: „beim Ändern der Wochenfrequenz sollen nicht die ganzen Übungstauschungen weggehen“): S.planTausch merkt
// vorgeschlagene Übung → eigene Wahl (null = entfernt). Beim Neuberechnen für andere Tage oder Dauer wird jede Wahl wieder eingesetzt. Zu Beginn kommen
// die Tausche aus dem bisherigen Plan dazu (Vergleich der Plantage mit dem, was der Plan damals vorgeschlagen hätte).
function tauscheAusPlan() {
  const P = aktiverPlan(), t = {}; if (!P || !P.optionen) return t;
  try { const vorschlag = planErstellen({ ...PLAN_STANDARD, ...P.optionen });
    P.tage.forEach((id, ti) => { const v = S.db.vorlagen[id], g = vorschlag.tage[ti]; if (!v || v.weg || !g) return;
      const eigene = new Set(v.uebungen.map((x) => x.u)), vorg = new Set(g.uebungen.map((x) => x.u));
      const neu = v.uebungen.map((x) => x.u).filter((u) => !vorg.has(u)), alt = g.uebungen.map((x) => x.u).filter((u) => !eigene.has(u));
      alt.forEach((u, i) => { if (neu[i] && !(u in t)) t[u] = neu[i]; }); });
  } catch (e) {}
  return t;
}
function tauscheAnwenden(plan) {
  const T = S.planTausch || {};
  for (const t of plan.tage) {
    t.uebungen = t.uebungen.filter((x) => T[x.u] !== null).map((x) => (T[x.u] && T[x.u] !== x.u ? { ...x, u: T[x.u], vorschlag: x.u } : x));
    const da = new Set(); t.uebungen = t.uebungen.filter((x) => (da.has(x.u) ? false : (da.add(x.u), true))); // dieselbe Übung nicht zweimal am Tag
  }
  return plan;
}
function planAktuell(o) {
  if (!S.planTausch) S.planTausch = tauscheAusPlan();
  const key = JSON.stringify(o);
  if (!S.planEntwurf || S.planEntwurf.key !== key) { const vorher = S.planEntwurf; S.planEntwurf = { key, plan: tauscheAnwenden(planErstellen(o)), geaendert: !!(vorher && vorher.geaendert) || Object.keys(S.planTausch).length > 0 }; }
  return S.planEntwurf.plan;
}
function planTauschen(ti, xi, u) { const x = S.planEntwurf.plan.tage[ti].uebungen[xi], von = x.vorschlag || x.u; S.planTausch = S.planTausch || {}; S.planTausch[von] = u; if (u !== von) x.vorschlag = von; else delete x.vorschlag; x.u = u; S.planEntwurf.geaendert = true; }
function planWeg(ti, xi) { const x = S.planEntwurf.plan.tage[ti].uebungen.splice(xi, 1)[0]; if (x && !S.planEntwurf.plan.tage.some((t) => t.uebungen.some((y) => (y.vorschlag || y.u) === (x.vorschlag || x.u)))) { S.planTausch = S.planTausch || {}; S.planTausch[x.vorschlag || x.u] = null; } S.planEntwurf.geaendert = true; render(); }
// Plan besser bearbeiten (ab 3.9, Fabians Wunsch): verschieben, Sätze ändern, Supersatz mit der nächsten Übung
function planVerschieben(ti, xi, d) { if (umstellen(S.planEntwurf.plan.tage[ti].uebungen, xi, xi + d)) { S.planEntwurf.geaendert = true; render(); } }
function planSaetze(ti, xi, d) { const x = S.planEntwurf.plan.tage[ti].uebungen[xi]; x.saetze = Math.min(12, Math.max(1, (x.saetze || 3) + d)); S.planEntwurf.geaendert = true; render(); }
function supersatzUmschalten(a, xi) { // gleiche Regel wie in der Vorlage: mit der nächsten Übung verbinden oder lösen
  const x = a[xi], y = a[xi + 1]; if (!x || !y) return;
  if (x.ss && y.ss === x.ss) { delete y.ss; if (!a.some((z) => z !== x && z.ss === x.ss)) delete x.ss; } else { const id = x.ss || y.ss || neueId(); x.ss = id; y.ss = id; }
}
function planSupersatz(ti, xi) { supersatzUmschalten(S.planEntwurf.plan.tage[ti].uebungen, xi); S.planEntwurf.geaendert = true; render(); }
function planDazu(ti, ids) { const t = S.planEntwurf.plan.tage[ti]; for (const u of ids) t.uebungen.push({ u, saetze: 3, ziel: standardBereich(u).ziel, bis: standardBereich(u).bis, pause: null }); S.planEntwurf.geaendert = true; }
// Rückmeldung zum Plan (ab 2.5, Fabian: „zu jedem Trainingsplan ein wissenschaftlich fundiertes Feedback“)
const PLAN_MEHR = {}; // Zwischenspeicher: kleinste Änderung je Einstellung
function planRueckmeldung(plan, o) {
  const aus = [], mus = planMuskeln(plan), tageJe = Object.fromEntries(MUSKELN.map(([k]) => [k, 0])), name = (k) => MUSKEL_NAME[k];
  for (const t of plan.tage) for (const k of new Set(t.uebungen.flatMap((x) => muskelnVon(x.u).haupt))) tageJe[k]++;
  const wenig = MUSKELN.filter(([k]) => mus[k] < RICHTWERT[k][0]).map(([k]) => name(k) + " (" + kgText(mus[k]) + ")"), viel = MUSKELN.filter(([k]) => mus[k] > RICHTWERT[k][1]).map(([k]) => name(k));
  // Ab 3.18: Reicht die Zeit nicht für alle Richtwerte, nennt die Rückmeldung die kleinste Änderung, mit der der Vorschlag keine Lücke mehr hat
  const reicht = (x) => { const p = planErstellen({ ...o, ...x }); return MUSKELN.every(([k]) => planMuskeln(p)[k] >= RICHTWERT[k][0]); };
  const ck = JSON.stringify([o.tage, o.dauer, o.ziel, o.erfahrung, o.geraete]);
  if (wenig.length && !(ck in PLAN_MEHR)) PLAN_MEHR[ck] = [{ dauer: o.dauer + 15 }, { tage: o.tage + 1 }, { dauer: o.dauer + 30 }, { tage: o.tage + 1, dauer: o.dauer + 15 }, { tage: o.tage + 2 }]
    .find((x) => (x.tage || o.tage) <= 6 && (x.dauer || o.dauer) <= 90 && reicht(x)) || null;
  const mehr = wenig.length ? PLAN_MEHR[ck] : null;
  const mehrText = mehr ? " Mit " + (mehr.tage ? (mehr.tage) + " Tagen" : o.tage + " Tagen") + " zu je " + (mehr.dauer || o.dauer) + " Minuten erreicht der Vorschlag alle Richtwerte." : "";
  aus.push(wenig.length ? { ok: false, text: "Unter dem Richtwert pro Woche: " + wenig.join(", ") + ". Ein bis zwei Sätze mehr für diese Muskeln helfen, zum Beispiel über eine zusätzliche Übung." + mehrText, quelle: "Schoenfeld, Ogborn & Krieger 2017" }
    : { ok: true, text: "Alle Muskeln erreichen den Richtwert an Sätzen pro Woche.", quelle: "Schoenfeld, Ogborn & Krieger 2017" });
  if (viel.length) aus.push({ ok: false, text: "Mehr als der Richtwert: " + viel.join(", ") + ". Zusätzliche Sätze bringen dort wenig und kosten Erholung.", quelle: "Baz-Valle et al. 2022" });
  const einmal = ["brust", "lat", "quad", "ham", "po"].filter((k) => mus[k] > 0 && tageJe[k] < 2);
  if (plan.tage.length >= 2) aus.push(einmal.length ? { ok: false, text: "Nur einmal pro Woche dran: " + einmal.map(name).join(", ") + ". Zweimal pro Woche bringt bei gleichem Wochenvolumen eher mehr Muskelaufbau.", quelle: "Schoenfeld, Ogborn & Krieger 2016" }
    : { ok: true, text: "Die großen Muskeln sind mindestens zweimal pro Woche dran.", quelle: "Schoenfeld, Ogborn & Krieger 2016" });
  const druck = mus.brust + mus.sv + mus.trizeps, zug = mus.lat + mus.oben + mus.sh + mus.bizeps;
  if (druck && zug < druck * 0.8) aus.push({ ok: false, text: "Mehr Drücken als Ziehen (" + kgText(druck) + " zu " + kgText(zug) + " Sätzen). Eine Rudern- oder Zugübung mehr gleicht das aus." });
  const lang = plan.tage.map((t, i) => [i, Math.round(t.uebungen.reduce((a, x) => a + (x.saetze || 3) * (45 + pauseVon(x)), 0) / 60)]).filter(([, m]) => m > o.dauer + 5);
  aus.push(lang.length ? { ok: false, text: lang.map(([i, m]) => "Tag " + (i + 1) + " dauert etwa " + m + " Minuten").join(", ") + ", länger als deine " + o.dauer + ". Eine Übung weniger oder kürzere Pausen bei Isolationsübungen helfen." }
    : { ok: true, text: "Jeder Tag passt in etwa " + o.dauer + " Minuten, geschätzt mit längeren Pausen bei Grundübungen.", quelle: "Schoenfeld et al. 2016" });
  aus.push({ ok: true, text: "Für Muskelaufbau eignen sich leichte und schwere Gewichte ähnlich gut, solange die Sätze nah ans Muskelversagen gehen. Für Maximalkraft helfen schwere Sätze mit wenigen Wiederholungen.", quelle: "Schoenfeld et al. 2017" });
  return aus;
}
function viewPlan() {
  const o = S.planWahl = S.planWahl || { ...PLAN_STANDARD, ...((aktiverPlan() || {}).optionen || {}) };
  const planFrage = (titel, k, werte) => h("div", { class: "stapel eng" }, h("p", { class: "fett" }, titel), h("div", { class: "segment umbruch-segment", role: "group", "aria-label": titel },
    werte.map(([w, t]) => h("button", { type: "button", "data-k": "pw-" + k + "-" + w, "aria-pressed": o[k] === w ? "true" : "false", onclick: () => { o[k] = w; render(); } }, t))));
  const plan = planAktuell(o), mus = planMuskeln(plan);
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("training") }, ic("links"), "Training"), h("h1", null, "Plan erstellen"),
      h("p", { class: "leise" }, "Wähle Tage und Dauer. Darunter siehst du sofort deinen Plan.")),
    h("div", { class: "karte stapel" },
      planFrage("Wie viele Tage pro Woche?", "tage", [[2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]]),
      planFrage("Wie viele Minuten pro Training?", "dauer", [[45, "45"], [60, "60"], [75, "75"], [90, "90"]]),
),
    h("h2", { "data-k": "plan-name" }, plan.name),
    h("div", { class: "raster" }, plan.tage.map((t, i) => h("article", { class: "kachel farbe-" + t.farbe, "data-k": "plan-tag-" + i }, h("h3", null, "Tag " + (i + 1) + ": " + t.name),
      h("ul", { class: "plan-liste" }, t.uebungen.map((x, xi) => { const ss = !!(x.ss && t.uebungen[xi + 1] && t.uebungen[xi + 1].ss === x.ss), name = uebung(x.u).name;
        return h("li", { class: "plan-ue stapel eng" + (x.ss ? " im-supersatz" : "") },
          h("div", { class: "zeile" }, h("span", { class: "zahl" }, x.saetze + " × " + x.ziel + "–" + x.bis),
            h("button", { type: "button", class: "text-knopf dehn links plan-ue-name", "data-k": "plan-tausch-" + i + "-" + xi, title: "Tippen zum Tauschen", onclick: () => { S.dialog = { art: "wahl", fuer: "plan", plan: true, tag: i, xi, gew: [], gruppe: uebung(x.u).gruppe, einzeln: true }; render(); } }, name),
            h("button", { type: "button", class: "text-knopf", "data-k": "plan-weg-" + i + "-" + xi, "aria-label": name + " entfernen", onclick: () => planWeg(i, xi) }, "×")),
          h("div", { class: "zeile plan-werkzeug" }, // ab 3.9: verschieben, Sätze, Supersatz
            h("button", { type: "button", class: "text-knopf klein", "data-k": "plan-hoch-" + i + "-" + xi, "aria-label": name + " nach oben", disabled: xi === 0, onclick: () => planVerschieben(i, xi, -1) }, ic("hoch")),
            h("button", { type: "button", class: "text-knopf klein runter", "data-k": "plan-runter-" + i + "-" + xi, "aria-label": name + " nach unten", disabled: xi === t.uebungen.length - 1, onclick: () => planVerschieben(i, xi, 1) }, ic("hoch")),
            h("button", { type: "button", class: "text-knopf klein", "data-k": "plan-satz-weniger-" + i + "-" + xi, "aria-label": "Ein Satz weniger", disabled: x.saetze <= 1, onclick: () => planSaetze(i, xi, -1) }, "−"),
            h("span", { class: "klein" }, x.saetze + (x.saetze === 1 ? " Satz" : " Sätze")),
            h("button", { type: "button", class: "text-knopf klein", "data-k": "plan-satz-mehr-" + i + "-" + xi, "aria-label": "Ein Satz mehr", disabled: x.saetze >= 12, onclick: () => planSaetze(i, xi, 1) }, "+"),
            xi < t.uebungen.length - 1 ? h("button", { type: "button", class: "text-knopf klein", "data-k": "plan-ss-" + i + "-" + xi, "aria-pressed": ss ? "true" : "false", title: "Mit der nächsten Übung als Supersatz", onclick: () => planSupersatz(i, xi) }, ss ? "Supersatz ✓" : "Supersatz") : null)); })),
      knopf([ic("plus"), "Übung hinzufügen"], () => { S.dialog = { art: "wahl", fuer: "plan", tag: i, gew: [] }; render(); }, "plan-dazu-" + i, "klein zweit")))),
    h("p", { class: "klein leise" }, "Tippe auf eine Übung, um sie zu tauschen. Mit den Pfeilen verschiebst du sie, mit − und + änderst du die Sätze, „Supersatz“ verbindet sie mit der nächsten Übung. Über „Übung hinzufügen“ kommen auch deine eigenen Übungen in den Plan."),
    S.planEntwurf && S.planEntwurf.geaendert ? knopf("Änderungen verwerfen", () => { S.planEntwurf = null; S.planTausch = {}; render(); }, "plan-zuruecksetzen", "klein text-knopf") : null,
    h("section", { class: "karte stapel", "data-k": "plan-rueckmeldung" }, h("h2", null, "Rückmeldung zum Plan"),
      planRueckmeldung(plan, o).map((r, ri) => h("div", { class: "zeile plan-rm", "data-k": "plan-rm-" + ri }, h("span", { class: "rm-zeichen " + (r.ok ? "gut" : "achtung"), "aria-label": r.ok ? "passt" : "Hinweis" }, r.ok ? "✓" : "!"),
        h("span", { class: "dehn klein" }, r.text, r.quelle ? h("span", { class: "leise" }, " (" + r.quelle + ")") : null)))),
    h("section", { class: "karte stapel" }, h("h2", null, "Sätze pro Muskel und Woche"), muskelBalken(mus, {}),
      h("button", { type: "button", class: "text-knopf links", onclick: () => zeige("studien", { thema: "volumen" }) }, ic("buch"), "Was Studien zum Trainingsvolumen sagen")),
    kiPlanTeil(planFuerKi(plan.name, plan.tage, { tage: o.tage, dauer: o.dauer })),
    h("p", { class: "klein leise" }, "Die Gewichte trägst du beim ersten Training selbst ein. Danach schlägt das Kraftbuch vor, wann du steigerst: erst mehr Wiederholungen, und wenn alle Sätze das obere Ende des Bereichs erreichen, mehr Gewicht."),
    aktiverPlan() ? h("p", { class: "klein fehler" }, "Dein bisheriger Plan „" + aktiverPlan().name + "“ wird dabei ersetzt.") : null,
    Object.keys(S.planTausch || {}).length ? h("p", { class: "klein leise", "data-k": "plan-tausch-hinweis" }, "Deine getauschten Übungen bleiben, auch wenn du Tage oder Dauer änderst.") : null,
    knopf("Plan übernehmen", () => { planUebernehmen(plan); S.planEntwurf = null; S.planTausch = null; }, "plan-uebernehmen", "haupt breit")];
}

// Mein Plan (ab 3.9, Fabians Wunsch „den Trainingsplan immer sehen und bearbeiten können“): alle Tage des Plans mit Übungen, Sätzen und
// Supersätzen. „Bearbeiten“ öffnet den Tag in der Vorlage (verschieben, Sätze, Supersatz, Variante), „Als Nächstes“ legt fest, womit es weitergeht.
function viewMeinPlan() {
  const P = aktiverPlan();
  const kopf = h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("training") }, ic("links"), "Training"), h("h1", null, "Mein Plan"),
    P ? h("p", { class: "leise", "data-k": "mp-name" }, P.name) : null);
  if (!P) return [kopf, leer("Du hast noch keinen Plan."), knopf("Plan erstellen", () => zeige("plan"), "mp-erstellen", "haupt breit")];
  const tage = P.tage.map((id) => S.db.vorlagen[id]).filter((v) => v && !v.weg), naechsteId = P.tage[(P.naechster || 0) % P.tage.length];
  return [kopf,
    ...tage.map((v, i) => h("article", { class: "karte stapel", "data-k": "mp-tag-" + i },
      h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Tag " + (i + 1) + ": " + v.name), v.id === naechsteId ? h("span", { class: "klein fett", "data-k": "mp-als-naechstes" }, "Als Nächstes") : null),
      v.uebungen.length ? h("ul", { class: "plan-liste" }, v.uebungen.map((x, xi) => h("li", { class: "plan-ue" + (x.ss ? " im-supersatz" : "") },
        h("span", { class: "zahl" }, (x.saetze || 3) + " × " + (x.ziel || standardBereich(x.u).ziel) + "–" + (x.bis || standardBereich(x.u).bis)),
        h("span", { class: "dehn" }, uebung(x.u).name, (() => { const g = planGewicht(x); return g > 0 ? h("span", { class: "mini leise zahl", "data-k": "mp-kg-" + i + "-" + xi }, "\u00a0· " + kgText(g) + " kg") : null; })(), x.ss && v.uebungen[xi + 1] && v.uebungen[xi + 1].ss === x.ss ? h("span", { class: "mini leise" }, " · Supersatz mit der nächsten") : null)))) : leer("Noch keine Übungen an diesem Tag."),
      h("div", { class: "zeile umbruch" },
        knopf("Bearbeiten", () => zeige("vorlage", { id: v.id, zurueck: "meinplan" }), "mp-bearbeiten-" + i, "klein zweit"),
        v.id !== naechsteId ? knopf("Als Nächstes", () => { P.naechster = P.tage.indexOf(v.id); P.t = jetzt(); sichern(); render(); }, "mp-naechster-" + i, "klein zweit") : null,
        knopf("Starten", () => starteTraining(v), "mp-start-" + i, "klein")))),
    h("section", { class: "karte stapel" }, h("h2", null, "Sätze pro Muskel und Woche"), muskelBalken(planMuskeln({ tage: tage.map((v) => ({ uebungen: v.uebungen })) }), {})),
    kiPlanTeil(planFuerKi(P.name, tage, P.optionen)),
    knopf("Neuen Plan erstellen", () => zeige("plan"), "mp-neu", "zweit breit")];
}

// KI-Rückmeldung zum Plan (ab 3.10, Fabians Wunsch „KI-Feedback für den Plan, wissenschaftlich fundiert“): bewertet den Plan nur mit den Studien
// des Kraftbuchs und nennt sie mit [S…]. Ab 3.18 die eigene KI des Kraftbuchs auf der eigenen Seite (gym/ki/kern.mjs, Funktion /.netlify/functions/ki),
// nicht mehr die KI-Zentrale des Klausurtrainers. Braucht die Anmeldung. Ändert sich der Plan, gilt die alte Rückmeldung nicht mehr (Schlüssel aus den Plandaten).
const KI_URL = location.origin + "/.netlify/functions/ki";
S.kiPlan = null; // { key, laeuft, erg, fehler }
function planFuerKi(name, tage, optionen) {
  const mus = planMuskeln({ tage: tage.map((t) => ({ uebungen: t.uebungen })) });
  return { plan: { name, tage: tage.map((t) => ({ name: t.name, uebungen: t.uebungen.map((x, i) => ({ name: uebung(x.u).name, gruppe: uebung(x.u).gruppe, saetze: x.saetze || 3,
      ziel: x.ziel || standardBereich(x.u).ziel, bis: x.bis || standardBereich(x.u).bis, pause: x.pause || pauseFuer(x.u), ss: !!(x.ss && t.uebungen[i + 1] && t.uebungen[i + 1].ss === x.ss) })) })) },
    wochensaetze: Object.fromEntries(Object.entries(mus).filter(([, n]) => n > 0).map(([k, n]) => [MUSKEL_NAME[k] || k, Math.round(n * 10) / 10])),
    optionen: { tage: (optionen && optionen.tage) || tage.length, dauer: (optionen && optionen.dauer) || null }, sprache: S.db && S.db.einst.sprache === "en" ? "en" : "de" };
}
async function kiPlanFragen(daten, key) {
  if (!S.nutzer || (S.kiPlan && S.kiPlan.laeuft)) return;
  S.kiPlan = { key, laeuft: true }; render();
  try {
    const token = await S.nutzer.getIdToken();
    const r = await fetch(KI_URL, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: JSON.stringify({ was: "trainingsplan", ...daten }) });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) throw { meldung: (j && j.meldung) || "Die KI ist gerade nicht erreichbar." };
    S.kiPlan = { key, erg: j };
  } catch (e) { S.kiPlan = { key, fehler: (e && e.meldung) || "Keine Verbindung zur KI. Bist du online?" }; }
  render();
}
function kiPlanTeil(daten) {
  const key = JSON.stringify(daten), k = S.kiPlan && S.kiPlan.key === key ? S.kiPlan : null, e = k && k.erg;
  const liste = (titel, punkte, dk) => punkte && punkte.length ? h("div", { class: "stapel eng", "data-k": dk }, h("p", { class: "fett" }, titel), h("ul", { class: "ki-plan-liste", translate: "no" }, punkte.map((x) => h("li", null, x)))) : null;
  return h("section", { class: "karte stapel", "data-k": "ki-plan" }, h("h2", null, "Rückmeldung der KI"),
    h("p", { class: "klein leise" }, "Die KI bewertet deinen Plan nur mit den Studien, die im Kraftbuch stehen, und nennt sie als [S1], [S2] und so weiter."),
    !S.nutzer ? h("p", { class: "klein", "data-k": "ki-plan-anmelden" }, "Dafür musst du angemeldet sein (Mehr › Anmelden).")
      // translate="no": die Antwort der KI nicht Wort für Wort übersetzen, sie kommt schon in der eingestellten Sprache
      : e ? [h("p", { "data-k": "ki-plan-urteil", translate: "no" }, e.urteil), liste("Was gut ist", e.gut, "ki-plan-gut"), liste("Was du ändern könntest", e.aendern, "ki-plan-aendern"),
        e.studien && e.studien.length ? h("div", { class: "stapel eng", "data-k": "ki-plan-studien" }, h("p", { class: "fett" }, "Studien"),
          e.studien.map((s) => h("div", { class: "stapel eng" }, h("p", { class: "klein", translate: "no" }, h("span", { class: "fett" }, "[S" + s.nr + "] "), s.titel + " (" + [s.autoren, s.jahr, s.art].filter(Boolean).join(", ") + ")"),
            h("div", { class: "zeile" }, s.thema ? h("button", { type: "button", class: "text-knopf klein", "data-k": "ki-plan-studie-" + s.nr, onclick: () => zeige("studien", { thema: s.thema }) }, "Im Kraftbuch") : null,
              s.doi ? h("a", { class: "klein", href: "https://doi.org/" + s.doi, target: "_blank", rel: "noopener" }, "Zur Studie") : null)))) : null,
        h("p", { class: "klein leise" }, (e.von && e.von.name ? "Von " + e.von.name + ". " : "") + "Ersetzt keine Trainerin und keinen Trainer. Bei Schmerzen ärztlich abklären lassen."),
        knopf("Neu fragen", () => kiPlanFragen(daten, key), "ki-plan-neu", "klein zweit")]
      : knopf(k && k.laeuft ? "Die KI liest die Studien …" : "Rückmeldung holen", () => kiPlanFragen(daten, key), "ki-plan-fragen", "zweit breit" + (k && k.laeuft ? " laedt" : "")),
    k && k.fehler ? h("p", { class: "fehler klein", "data-k": "ki-plan-fehler", role: "status" }, k.fehler) : null);
}
