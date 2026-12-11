// ab 6.12: Aufgaben merken. In der Rückmeldung (und bei aufgedeckten Karten) setzt ein Stern die Aufgabe auf die Merkliste
// (nur Browser, kt-merk, höchstens 300). Auf der Prüfungsseite steht dann „Gemerkt · n“ mit einer Übungsrunde daraus.
const MERK_MAX = 300;
function merkListe() { const m = ls.get("kt-merk", []); return Array.isArray(m) ? m : []; }
function gemerkt(id) { return merkListe().includes(id); }
function merkUmschalten(id) {
  const m = merkListe(), i = m.indexOf(id);
  if (i >= 0) m.splice(i, 1); else m.push(id);
  ls.set("kt-merk", m.slice(-MERK_MAX));
  toast(i >= 0 ? "Nicht mehr gemerkt" : "Gemerkt. Du findest sie auf der Prüfungsseite.");
}
function merkKnopf(id, neuZeichnen, k) {
  const an = gemerkt(id);
  return h("button", { class: "text-knopf klein merk-knopf" + (an ? " an" : ""), "data-k": k || "merken", "aria-pressed": an ? "true" : "false",
    onclick: () => { merkUmschalten(id); neuZeichnen(); } }, ic("stern"), an ? "Gemerkt" : "Merken");
}
function merkIds(p) {
  const alle = new Set(einheitenVon(p).flatMap((E) => [...E.fragen, ...E.aussagen, ...E.karten, ...(E.reihen || [])]));
  return merkListe().filter((id) => alle.has(id) && S.items[id] && !gemeldet(id));
}
function merkKarte(p) {
  const ids = merkIds(p);
  if (!ids.length) return null;
  return h("section", { class: "blatt merk-karte " + fachKlasse(p), "data-k": "merkliste" },
    h("div", { class: "zeile", style: "gap:12px;flex-wrap:nowrap" }, h("span", { class: "merk-stern" }, ic("stern")),
      h("div", { class: "dehn stapel", style: "gap:2px;min-width:0" }, h("strong", null, "Gemerkt · " + ids.length),
        h("span", { class: "mini leise" }, ids.length > 15 ? "15 davon pro Runde, zufällig gemischt" : mehrzahl(ids.length, "Aufgabe", "Aufgaben") + " mit Stern")),
      knopf("Ansehen", () => geh("merkliste", { pid: p.id }), "merk-ansehen", "klein zweit"), merkUeben(p, ids)));
}
function merkUeben(p, ids) {
  return knopf("Üben", () => starteLektion({ pid: p.id, titel: "Gemerkt", art: "merken", unter: "Deine Aufgaben mit Stern", schritte: shuffle(ids).slice(0, 15).map((id) => schritt(id, true)) }), "merk-ueben", "klein");
}
// ab 6.13: die Merkliste zum Durchlesen, mit Lösung (wie das Fehlerheft), Stern wegnehmen und Drucken
function viewMerkliste(p) {
  const ids = merkIds(p), nr = {};
  for (const E of einheitenVon(p)) for (const id of [...E.fragen, ...E.aussagen, ...E.karten, ...(E.reihen || [])]) if (!(id in nr)) nr[id] = E;
  const sortiert = [...ids].sort((a, b) => nr[a].nr - nr[b].nr);
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel", style: "gap:6px" }, h("span", { class: "label" }, p.kurz), h("h1", null, "Gemerkt"),
      h("p", { class: "klein leise", style: "margin:0" }, ids.length ? mehrzahl(ids.length, "Aufgabe", "Aufgaben") + " mit Stern, mit Lösung." : "Keine Aufgabe mit Stern. Tippe in einer Lektion nach der Antwort auf „Merken“.")),
    ids.length ? h("div", { class: "aktionen-zeile kein-druck" }, merkUeben(p, ids), knopf("Drucken", () => window.print(), "merk-drucken", "klein zweit")) : null,
    ids.length ? h("section", { class: "blatt stapel fehlerheft-vl " + fachKlasse(p), "data-k": "merk-liste" }, sortiert.map((id) => {
      const f = fehlerLoesung(id), typ = S.items[id].typ;
      return h("div", { class: "fh-eintrag", "data-k": "merk-" + id },
        h("span", { class: "mini such-art" }, SUCH_ART[typ] + " · Vorlesung " + nr[id].nr), h("p", { class: "klein fett" }, inline(f.frage)),
        h("p", { class: "klein fh-loesung" }, ic("check"), h("span", null, inline(f.loesung))), f.mehr ? h("p", { class: "mini leise" }, inline(f.mehr)) : null,
        h("button", { class: "text-knopf klein merk-knopf an kein-druck", "data-k": "merk-weg-" + id, onclick: () => { merkUmschalten(id); render(); } }, ic("stern"), "Nicht mehr merken"));
    })) : null,
    fuss()];
}

// ab 6.14: Im Ergebnis einer Lektion „Saß noch nicht“: die Aufgaben, die in dieser Runde falsch waren, mit Lösung,
// Stern zum Merken und (wenn die KI an ist) „Erklären“, das den KI-Chat mit Frage und Lösung öffnet.
function erklaerenLassen(p, id) {
  const f = fehlerLoesung(id), ohne = (t) => String(t || "").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
  S.ergebnis = null; geh("ki");
  kiSenden("Erklär mir kurz und verständlich (höchstens fünf Sätze), warum das die richtige Lösung ist, damit ich es mir für die Klausur " + p.kurz +
    " merke. Frage: " + ohne(f.frage) + " Lösung: " + ohne(f.loesung) + (f.mehr ? " Hinweis aus dem Stoff: " + ohne(f.mehr) : ""));
}
function fehlRueckblick(E, p) {
  const ids = (E.fehlIds || []).filter((id) => S.items[id]);
  if (!ids.length) return null;
  const ki = kiSichtbar();
  return h("details", { class: "blatt fehl-rueck", "data-k": "fehl-rueck", open: !!E.fehlOffen, ontoggle: (e) => { E.fehlOffen = e.target.open; } },
    h("summary", null, ic("liste"), h("span", { class: "dehn" }, mehrzahl(ids.length, "Aufgabe saß", "Aufgaben saßen") + " noch nicht"), h("span", { class: "mini leise" }, "mit Lösung")),
    h("div", { class: "stapel", style: "gap:10px;margin-top:10px" }, ids.slice(0, 8).map((id) => {
      const f = fehlerLoesung(id);
      return h("div", { class: "fh-eintrag", "data-k": "fr-" + id }, h("p", { class: "klein fett" }, inline(f.frage)),
        h("p", { class: "klein fh-loesung" }, ic("check"), h("span", null, inline(f.loesung))),
        h("div", { class: "zeile", style: "gap:12px;flex-wrap:wrap" }, merkKnopf(id, render, "fr-merken-" + id),
          ki ? h("button", { class: "text-knopf klein", "data-k": "fr-erklaeren-" + id, onclick: () => erklaerenLassen(p, id) }, ic("chat"), "Erklären") : null));
    })));
}
// ab 6.15: nach einem Test alle falschen (und geratenen) Aufgaben auf einmal merken
function falscheMerkenKnopf(ids) {
  ids = ids.filter((id) => S.items[id]);
  if (!ids.length) return null;
  const neu = ids.filter((id) => !gemerkt(id));
  if (!neu.length) return h("p", { class: "mini leise", style: "text-align:center;margin:0", "data-k": "falsche-gemerkt" }, ic("stern"), " Alle Fehler sind auf deiner Merkliste.");
  return h("button", { class: "text-knopf klein merk-knopf", "data-k": "falsche-merken", style: "align-self:center",
    onclick: () => { const m = merkListe(); for (const id of neu) if (!m.includes(id)) m.push(id); ls.set("kt-merk", m.slice(-MERK_MAX)); toast(mehrzahl(neu.length, "Aufgabe", "Aufgaben") + " gemerkt."); render(); } },
    ic("stern"), "Fehler merken · " + neu.length);
}
