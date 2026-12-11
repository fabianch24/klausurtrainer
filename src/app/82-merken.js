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
      knopf("Üben", () => starteLektion({ pid: p.id, titel: "Gemerkt", art: "merken", unter: "Deine Aufgaben mit Stern", schritte: shuffle(ids).slice(0, 15).map((id) => schritt(id, true)) }), "merk-ueben", "klein")));
}
