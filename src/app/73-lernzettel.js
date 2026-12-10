/* ---------- Lernzettel (ab 5.68, Fabian: „für jedes Fach einen kompletten Überblick, wo ALLES steht“) ----------
   Eine Seite je Prüfung: Klausurinfos, Inhaltsverzeichnis, dann je Vorlesung der Überblick (mit Folienangaben) und alle Begriffe der Karteikarten.
   Nichts ist neu erfunden: Es sind genau die Texte der Vorlesungen, geordnet. Vorlesungen ohne Überblick stehen unter „Lücken“. */
function lernzettelStoff(p) {
  return modsVon(p).map((m) => ({ m, vls: (m.vorlesungen || []).map((v) => ({ v, karten: (m.karten || []).filter((k) => k.vl === v.nr) })) }));
}
function lernzettelBegriffe(karten) {
  if (!karten.length) return null;
  return h("details", { class: "lz-begriffe", open: true }, h("summary", null, "Begriffe (" + karten.length + ")"),
    h("dl", null, karten.map((k) => h("div", { class: "lz-begriff" }, inline(k.vorne, "dt"), inline(k.hinten, "dd"), k.folie ? h("span", { class: "mini leise" }, folienAusschreiben(String(k.folie))) : null))));
}
// Alle Folien der Vorlesung im Einzelnen (aus „Folie für Folie“), damit auf dem Lernzettel wirklich nichts fehlt. Zugeklappt, beim Drucken offen.
function lernzettelFolien(v) {
  const t = (v.mitlesen || []).filter((x) => x.punkte.length);
  if (!t.length) return null;
  return h("details", { class: "lz-folien" }, h("summary", null, "Alle Folien im Einzelnen (" + t.length + ")"),
    h("div", { class: "lz-folienliste" }, t.map((x) => h("section", { class: "folie-eintrag" },
      h("div", { class: "folie-kopf" }, h("span", { class: "folie-nr" }, x.bis > x.von ? "Folie " + x.von + "–" + x.bis : "Folie " + x.von), h("strong", null, x.titel)),
      h("ul", null, x.punkte.map((y) => inline(y, "li")))))));
}
function lernzettelDrucken() { $app.querySelectorAll("details").forEach((d) => { d.open = true; }); setTimeout(() => window.print(), 50); }
function viewLernzettel(p) {
  const teile = lernzettelStoff(p), out = [zurueck(p.kurz, () => geh("pruefung", { pid: p.id }))];
  out.push(h("section", { class: "stapel " + fachKlasse(p) }, h("span", { class: "label" }, "Lernzettel"), h("h1", null, p.titel)));
  const luecken = [], verz = [];
  for (const { m, vls } of teile) for (const { v } of vls) { if (v.recap) verz.push([m, v]); else luecken.push([m, v]); }
  out.push(h("article", { class: "blatt lz-kopf " + fachKlasse(p) },
    h("p", { class: "klein" }, "Alles zu diesem Fach auf einer Seite: die Überblicke aller Vorlesungen in der Reihenfolge der Vorlesung, mit Folienangaben, dazu alle Begriffe. Der Inhalt stammt aus deinen Vorlesungsunterlagen."),
    h("p", { class: "klein" }, h("strong", null, "Klausur: "), (p.termin || "kein Termin") + (p.format ? " · " + p.format : "")),
    (p.details || []).length ? h("ul", { class: "klein" }, p.details.map((t) => h("li", null, t))) : null,
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" }, knopf([ic("heft"), "Drucken oder als PDF"], lernzettelDrucken, "lz-druck", "klein zweit"))));
  if (verz.length) out.push(h("nav", { class: "blatt lz-verz", "aria-label": "Inhaltsverzeichnis" }, h("strong", null, "Inhalt"),
    h("div", { class: "lz-liste" }, verz.map(([m, v]) => h("button", { class: "text-knopf", type: "button", "data-k": "lz-sprung-" + m.id + "-" + v.nr,
      onclick: () => { const el = $app.querySelector('[data-k="lz-' + m.id + '-' + v.nr + '"]'); if (el) el.scrollIntoView({ behavior: BEWEGUNG_AUS.matches ? "auto" : "smooth", block: "start" }); } },
      (teile.length > 1 ? teilName(m, true) + " · " : "") + v.nr + ". " + v.titel)))));
  for (const { m, vls } of teile) for (const { v, karten } of vls) {
    if (!v.recap) continue;
    out.push(h("section", { class: "blatt lz-vl " + fachKlasse(p), "data-k": "lz-" + m.id + "-" + v.nr },
      h("span", { class: "label" }, (teile.length > 1 ? teilName(m) + " · " : "") + "Vorlesung " + v.nr + (v.datum ? " · " + v.datum : "")),
      h("h2", { class: "lz-titel" }, v.titel),
      md(folienAusschreiben(v.recap)), lernzettelBegriffe(karten), lernzettelFolien(v),
      v.datei ? h("p", { class: "mini leiser" }, "Quelle: " + v.datei.split("/").pop()) : null));
  }
  if (luecken.length) out.push(h("section", { class: "blatt lz-luecken", "data-k": "lz-luecken" }, h("h2", { class: "lz-titel" }, "Lücken"),
    h("p", { class: "klein" }, "Zu diesen Vorlesungen gibt es noch keinen Überblick in der App. Sie fehlen hier:"),
    h("ul", { class: "klein" }, luecken.map(([m, v]) => h("li", null, (teile.length > 1 ? teilName(m, true) + " · " : "") + "Vorlesung " + v.nr + ": " + v.titel)))));
  out.push(h("p", { class: "mini leiser" }, "Themen, die noch gar nicht als Vorlesung in der App sind, stehen hier nicht. Sobald neue Vorlesungen dazukommen, erscheinen sie automatisch."));
  return out;
}
