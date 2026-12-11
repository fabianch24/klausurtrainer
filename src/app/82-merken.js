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
function merkKnopf(id, neuZeichnen) {
  const an = gemerkt(id);
  return h("button", { class: "text-knopf klein merk-knopf" + (an ? " an" : ""), "data-k": "merken", "aria-pressed": an ? "true" : "false",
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
