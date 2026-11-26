/* ---------- Trainingsplan erstellen (nach dem Vorbild von MacroFactor): Ziel, Tage, Zeit, Erfahrung, Ausstattung ---------- */
const PLAN_STANDARD = { ziel: "muskel", tage: 3, dauer: 60, erfahrung: "neu", geraete: "studio" };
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
function planErstellen(o) {
  const nUeb = { 45: 4, 60: 5, 75: 6, 90: 7 }[o.dauer] || 5, studio = o.geraete !== "kurzhantel";
  const tage = AUFTEILUNG[o.tage].map(([art, variante], ti) => {
    const [basis, slots] = TAGESARTEN[art], genommen = new Set(), schon = {}, uebungen = [];
    for (const slot of slots) {
      if (uebungen.length >= nUeb) break;
      const kand = MUSTER[slot][studio ? 0 : 1]; if (!kand.length) continue;
      const k = (schon[slot] = (schon[slot] || 0) + 1) - 1; // gleiches Muster zweimal am Tag: die nächste Übung
      const u = [...kand.slice((variante + k) % kand.length), ...kand].find((x) => !genommen.has(x));
      if (!u) continue; genommen.add(u);
      const grund = GRUNDUEBUNG.has(slot), erste = uebungen.length === 0;
      const [ziel, bis] = o.ziel === "kraft" ? (erste ? [3, 5] : grund ? [5, 8] : [8, 12]) : o.ziel === "beides" ? (erste ? [5, 8] : grund ? [6, 10] : [10, 15]) : (erste ? [6, 10] : grund ? [8, 12] : [10, 15]);
      const saetze = o.erfahrung === "neu" ? (grund ? 3 : 2) : (erste && o.dauer >= 75 ? 4 : 3);
      const pause = erste ? (o.ziel === "kraft" ? 180 : 150) : grund ? 120 : 75;
      uebungen.push({ u, saetze, ziel, bis, pause });
    }
    const name = o.tage === 6 ? basis + (variante ? " B" : " A") : o.tage === 5 && /^(oa|ua)$/.test(art) ? basis.replace(/ [AB]$/, "") : basis;
    return { name, farbe: (ti % 6) + 1, uebungen };
  });
  return { name: PLAN_NAME[o.tage] + ", " + o.tage + " Tage", tage, optionen: { ...o } };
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
  plan.tage.forEach((t, i) => { const id = pid + "-" + (i + 1); ids.push(id); S.db.vorlagen[id] = { id, name: t.name, plan: pid, farbe: t.farbe, t: jetzt(), uebungen: t.uebungen.map((x) => ({ ...x })) }; });
  S.db.plan = { id: pid, name: plan.name, t: jetzt(), tage: ids, naechster: 0, optionen: plan.optionen };
  S.planWahl = null; sichern(); zeige("training"); S.hinweis = "Dein Plan steht. Das erste Training ist oben."; render();
}
function viewPlan() {
  const o = S.planWahl = S.planWahl || { ...PLAN_STANDARD, ...((aktiverPlan() || {}).optionen || {}) };
  const planFrage = (titel, k, werte) => h("div", { class: "stapel eng" }, h("p", { class: "fett" }, titel), h("div", { class: "segment umbruch-segment", role: "group", "aria-label": titel },
    werte.map(([w, t]) => h("button", { type: "button", "data-k": "pw-" + k + "-" + w, "aria-pressed": o[k] === w ? "true" : "false", onclick: () => { o[k] = w; render(); } }, t))));
  const plan = planErstellen(o), mus = planMuskeln(plan);
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zeige("training") }, ic("links"), "Training"), h("h1", null, "Plan erstellen"),
      h("p", { class: "leise" }, "Wähle aus, was zu dir passt. Darunter siehst du sofort deinen Plan.")),
    h("div", { class: "karte stapel" },
      planFrage("Was ist dein Ziel?", "ziel", [["muskel", "Muskelaufbau"], ["kraft", "Kraft"], ["beides", "Beides"]]),
      planFrage("Wie viele Tage pro Woche?", "tage", [[2, "2"], [3, "3"], [4, "4"], [5, "5"], [6, "6"]]),
      planFrage("Wie viele Minuten pro Training?", "dauer", [[45, "45"], [60, "60"], [75, "75"], [90, "90"]]),
      planFrage("Wie lange trainierst du schon?", "erfahrung", [["neu", "Unter einem Jahr"], ["fortgeschritten", "Länger"]]),
      planFrage("Wo trainierst du?", "geraete", [["studio", "Fitnessstudio"], ["kurzhantel", "Kurzhanteln zu Hause"]])),
    h("h2", { "data-k": "plan-name" }, plan.name),
    h("div", { class: "raster" }, plan.tage.map((t, i) => h("article", { class: "kachel farbe-" + t.farbe, "data-k": "plan-tag-" + i }, h("h3", null, "Tag " + (i + 1) + ": " + t.name),
      h("ul", { class: "plan-liste" }, t.uebungen.map((x) => h("li", null, h("span", { class: "zahl" }, x.saetze + " × " + x.ziel + "–" + x.bis), " " + uebung(x.u).name)))))),
    h("section", { class: "karte stapel" }, h("h2", null, "Sätze pro Muskel und Woche"), muskelBalken(mus, {}),
      h("p", { class: "klein leise" }, "Hauptmuskel zählt einen Satz, Hilfsmuskel einen halben. Die Linie markiert 10 Sätze pro Woche."),
      h("button", { type: "button", class: "text-knopf links", onclick: () => zeige("studien", { thema: "volumen" }) }, ic("buch"), "Was Studien zum Trainingsvolumen sagen")),
    h("p", { class: "klein leise" }, "Die Gewichte trägst du beim ersten Training selbst ein. Danach schlägt das Kraftbuch vor, wann du steigerst: erst mehr Wiederholungen, und wenn alle Sätze das obere Ende des Bereichs erreichen, mehr Gewicht."),
    aktiverPlan() ? h("p", { class: "klein fehler" }, "Dein bisheriger Plan „" + aktiverPlan().name + "“ wird dabei ersetzt.") : null,
    knopf("Plan übernehmen", () => planUebernehmen(plan), "plan-uebernehmen", "haupt breit")];
}
