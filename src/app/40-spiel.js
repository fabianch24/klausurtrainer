/* ---------- Spielmechanik: XP, Tagesziel, Serie, Joker, Level, Stempel, Tagesaufgabe ----------
   Gamification wirkt klein, aber messbar positiv auf Lernen, Motivation und Verhalten (Sailer & Homner, 2020).
   Die Serie hängt bewusst nur an einer kurzen Lektion pro Tag (10 XP), nicht am Tagesziel: Eine niedrige Hürde hält die Gewohnheit. */
const SERIE_MIN = 10;
const ZIELE = [[30, "Locker", "eine Lektion"], [60, "Normal", "zwei Lektionen"], [100, "Fleißig", "drei bis vier"], [150, "Intensiv", "fünf und mehr"]];
const XP = { karte: 2, frage: 3, aussage: 2, wdh: 1, geraten: 1, paar: 1, lektion: 5, perfekt: 5, recap: 5, lauf: 2, quest: 15, klausurJe: 2, klausur: 10 };
const tagEintrag = (d) => { const t = S.profil.tage[d] || (S.profil.tage[d] = {}); return t[GID] || (t[GID] = { x: 0 }); };
const tagSumme = (d, feld = "x") => Object.values(S.profil.tage[d] || {}).reduce((a, e) => a + (e[feld] || 0), 0);
const summeAlle = (feld = "x") => Object.keys(S.profil.tage).reduce((a, d) => a + tagSumme(d, feld), 0);
// Lernzeit in Sekunden für profil.tage (Feld z, ab 5.81). Gedeckelt, damit eine offen gelassene Lektion nicht stundenlang zählt.
const lernSekunden = (ms, maxMin = 45) => Math.max(0, Math.min(maxMin * 60, Math.round((ms || 0) / 1000)));
function buche(xp, mehr) {
  const vorher = levelVon(summeAlle()).level;
  if (S.profil.lvG == null) S.profil.lvG = vorher; // ältere Stände: ab jetzt mitzählen, nichts nachfeiern
  const e = tagEintrag(heuteKey());
  e.x = Math.max(0, (e.x || 0) + xp);
  for (const [k, v] of Object.entries(mehr || {})) e[k] = (e[k] || 0) + v;
  // Level-Aufstieg nur, wenn er hier gerade erspielt wurde. lvG geht mit auf alle Geräte, also gibt es kein zweites Popup.
  const nachher = levelVon(summeAlle()).level;
  if (nachher > vorher && nachher > (S.profil.lvG || 0)) { S.profil.lvG = nachher; S.levelUp = nachher; }
}
// Glückwunsch zum neuen Level: erscheint nach der Lektion (nicht mittendrin) und nur einmal.
function zeigeLevelUp() {
  const n = S.levelUp; S.levelUp = null;
  if (!n || document.querySelector(".levelup")) return;
  const lv = levelVon(summeAlle()), vorher = document.activeElement;
  const zu = () => { el.remove(); document.removeEventListener("keydown", taste); if (vorher && vorher.focus) vorher.focus({ preventScroll: true }); };
  const taste = (e) => { if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); zu(); } };
  const ok = h("button", { class: "knopf gross breit", "data-k": "levelup-ok", onclick: zu }, "Weiter");
  const el = h("div", { class: "levelup", role: "dialog", "aria-modal": "true", "aria-labelledby": "levelup-titel", onclick: (e) => { if (e.target === el) zu(); } },
    h("div", { class: "levelup-karte" },
      figur("jubel"),
      h("div", { class: "levelup-abzeichen", "aria-hidden": "true" }, h("span", null, "Level"), h("b", null, n)),
      h("h2", { id: "levelup-titel" }, mitName("Level " + n + " erreicht!")),
      h("p", null, "Neuer Titel: ", h("strong", null, lv.titel)),
      h("p", { class: "klein leise" }, "Noch " + (lv.need - lv.rest) + " XP bis Level " + (n + 1) + "."),
      ok));
  document.body.append(el); document.addEventListener("keydown", taste);
  ok.focus({ preventScroll: true }); konfetti(); ton("level");
}
const TITEL = ["Ersti", "Mensa-Profi", "Folien-Fuchs", "Bib-Stammgast", "Tutoriums-Star", "Karteikarten-Ass", "Hiwi", "Lerngruppen-Leitung", "Examensreif", "Referendariat", "Klassenleitung", "Fachleitung", "Konrektorat", "Schulleitung", "Kultusministerium"];
function levelVon(xp) {
  let level = 1, need = 100, rest = xp;
  while (rest >= need) { rest -= need; level++; need = 100 + 50 * (level - 1); }
  return { level, rest, need, titel: TITEL[Math.min(level, TITEL.length) - 1] + (level > TITEL.length ? " " + (level - TITEL.length + 1) : "") };
}
// Serie: Tage in Folge mit mindestens 10 XP. Alle 7 Serientage gibt es einen Joker (höchstens 2), der einen verpassten Tag überbrückt.
// Alles wird nur aus den Tagen berechnet. So kommen alle Geräte zum selben Ergebnis.
function serieStand() {
  const ok = new Set(Object.keys(S.profil.tage).filter((d) => tagSumme(d) >= SERIE_MIN));
  const heute = heuteKey(), out = { serie: 0, laengste: 0, joker: 0, eis: {}, heuteOk: ok.has(heute), ok };
  if (!ok.size) return out;
  for (let d = [...ok].sort()[0], i = 0; d <= heute && i < 5000; d = tagDanach(d), i++) {
    if (ok.has(d)) { out.serie++; if (out.serie % 7 === 0) out.joker = Math.min(2, out.joker + 1); out.laengste = Math.max(out.laengste, out.serie); }
    else if (d === heute) { /* heute ist noch offen */ }
    else if (out.serie > 0 && out.joker > 0) { out.joker--; out.eis[d] = 1; }
    else out.serie = 0;
  }
  return out;
}
const QUESTS = [
  { id: "karten", feld: "k", ziel: 20, text: "20 Karten abrufen", icon: "karten" },
  { id: "aufgaben", feld: "f", ziel: 12, text: "12 Aufgaben richtig lösen", icon: "ziel" },
  { id: "perfekt", feld: "p", ziel: 1, text: "Eine Lektion ohne Fehler", icon: "stern" },
  { id: "lektionen", feld: "l", ziel: 3, text: "3 Lektionen abschließen", icon: "pokal" },
];
function questHeute() {
  const d = heuteKey(); let hash = 0;
  for (const c of d) hash = (hash * 31 + c.charCodeAt(0)) % 9973;
  const q = QUESTS[hash % QUESTS.length], wert = Math.min(q.ziel, tagSumme(d, q.feld));
  return { ...q, wert, fertig: wert >= q.ziel, belohnt: tagSumme(d, "q") > 0 };
}
function questPruefen() { const q = questHeute(); if (q.fertig && !q.belohnt) { buche(XP.quest, { q: 1 }); return q; } return null; }
const einheitenFertig = () => Object.values(S.einheiten).flat().filter((E) => E.lektionen.length && E.lektionen.every((l) => lektFertig(E, l))).length;
const STEMPEL = [
  { id: "start", name: "Erster Schritt", text: "Erste Lektion geschafft", icon: "stift", farbe: "", wert: () => summeAlle("l"), ziel: 1 },
  { id: "serie3", name: "Dranbleiber", text: "3 Tage in Folge gelernt", icon: "flamme", farbe: "orange", wert: () => serieStand().laengste, ziel: 3 },
  { id: "serie7", name: "Wochenform", text: "7 Tage in Folge gelernt", icon: "flamme", farbe: "orange", wert: () => serieStand().laengste, ziel: 7 },
  { id: "serie14", name: "Zwei Wochen", text: "14 Tage in Folge gelernt", icon: "flamme", farbe: "rot", wert: () => serieStand().laengste, ziel: 14 },
  { id: "serie30", name: "Monatsmensch", text: "30 Tage in Folge gelernt", icon: "krone", farbe: "rot", wert: () => serieStand().laengste, ziel: 30 },
  { id: "perfekt1", name: "Fehlerfrei", text: "Eine Lektion ohne Fehler", icon: "stern", farbe: "gelb", wert: () => summeAlle("p"), ziel: 1 },
  { id: "perfekt10", name: "Präzision", text: "10 Lektionen ohne Fehler", icon: "stern", farbe: "gelb", wert: () => summeAlle("p"), ziel: 10 },
  { id: "karten25", name: "Kartenstapel", text: "25 Karten gelernt", icon: "karten", farbe: "", wert: () => Object.values(S.prog.karten).filter(gelernt).length, ziel: 25 },
  { id: "karten100", name: "Kartenhaus", text: "100 Karten gelernt", icon: "karten", farbe: "", wert: () => Object.values(S.prog.karten).filter(gelernt).length, ziel: 100 },
  { id: "sicher50", name: "Fragenfuchs", text: "50 Aufgaben sicher gelöst", icon: "ziel", farbe: "gruen", wert: () => Object.values(S.prog.fragen).filter(frageSicher).length, ziel: 50 },
  { id: "sicher150", name: "Durchblick", text: "150 Aufgaben sicher gelöst", icon: "auge", farbe: "gruen", wert: () => Object.values(S.prog.fragen).filter(frageSicher).length, ziel: 150 },
  { id: "xp500", name: "500 XP", text: "500 XP gesammelt", icon: "blitz", farbe: "gelb", wert: () => summeAlle(), ziel: 500 },
  { id: "xp2500", name: "2500 XP", text: "2500 XP gesammelt", icon: "blitz", farbe: "gelb", wert: () => summeAlle(), ziel: 2500 },
  { id: "einheit1", name: "Kapitel zu", text: "Eine Vorlesung komplett", icon: "heft", farbe: "gruen", wert: einheitenFertig, ziel: 1 },
  { id: "einheit5", name: "Halbzeit", text: "5 Vorlesungen komplett", icon: "heft", farbe: "gruen", wert: einheitenFertig, ziel: 5 },
  { id: "klausur1", name: "Generalprobe", text: "Einen Test abgegeben", icon: "medaille", farbe: "", wert: () => summeAlle("e"), ziel: 1 },
  { id: "klausur80", name: "Sattelfest", text: "Probeklausur mit 80 %", icon: "pokal", farbe: "rot", wert: () => S.profil.rek.klausur || 0, ziel: 80 },
  { id: "quest5", name: "Tagwerk", text: "5 Tagesaufgaben erledigt", icon: "kalender", farbe: "orange", wert: () => summeAlle("q"), ziel: 5 },
  { id: "frueh", name: "Frühschicht", text: "Vor 8 Uhr gelernt", icon: "sonne", farbe: "orange", wert: () => (S.profil.abz.frueh ? 1 : 0), ziel: 1 },
  { id: "nacht", name: "Nachtschicht", text: "Nach 22 Uhr gelernt", icon: "mond", farbe: "", wert: () => (S.profil.abz.nacht ? 1 : 0), ziel: 1 },
  // ab 5.80: Spiele (Bestwerte liegen im Browser, der Stempel selbst geht mit aufs Konto)
  { id: "blitz20", name: "Blitzmerker", text: "20 Punkte in einer Blitzrunde", icon: "blitz", farbe: "orange", wert: () => Math.max(0, ...Object.values(blitzRekorde())), ziel: 20 },
  { id: "sprint45", name: "Sprinter", text: "Begriffe-Sprint unter 45 Sekunden", icon: "uhr", farbe: "gruen", wert: () => (Object.values(ls.get("kt-sprint", {}) || {}).some((ms) => ms > 0 && ms < 45000) ? 1 : 0), ziel: 1 },
  // ab 6.04
  { id: "leiter10", name: "Gipfelstürmer", text: "Die Wissensleiter ganz hinauf", icon: "pokal", farbe: "gelb", wert: () => Math.max(0, ...Object.values(leiterRekorde())), ziel: 10 },
  { id: "fokus4", name: "Tiefenfokus", text: "4 Fokus-Runden an einem Tag", icon: "uhr", farbe: "", wert: () => Math.max(0, ...Object.values(ls.get("kt-fokus-runden", {}) || {})), ziel: 4 },
  { id: "reife75", name: "Klausurreif", text: "75 % Klausurreife in einer Prüfung", icon: "ziel", farbe: "rot", wert: () => Math.max(0, ...(S.index && S.index.pruefungen || []).map((p) => (klausurPlan(p) || {}).reife || 0)), ziel: 75 },
];
// Vergibt neu verdiente Stempel. still = ohne Feier (z. B. nach dem Abgleich mit einem anderen Gerät).
function pruefeStempel(still) {
  const neu = [];
  for (const st of STEMPEL) if (!S.profil.abz[st.id] && st.wert() >= st.ziel) { S.profil.abz[st.id] = jetzt(); neu.push(st); }
  if (neu.length && still) speichern([], false, true);
  return neu;
}
// Momentaufnahme für den Vorher-nachher-Vergleich am Ende einer Lektion.
function lage() {
  const d = heuteKey(), se = serieStand(), xp = summeAlle();
  return { heute: tagSumme(d), ziel: S.profil.ziel, serie: se.serie, heuteOk: se.heuteOk, joker: se.joker, xp, level: levelVon(xp).level };
}
function setzeZiel(n) { S.profil.ziel = n; S.profil.zielT = jetzt(); speichern([], false, true); render(); }
