/* ---------- Lernzettel (ab 5.68, Fabian: „für jedes Fach einen kompletten Überblick, wo ALLES steht“) ----------
   Eine Seite je Prüfung: Klausurinfos, Inhaltsverzeichnis, dann je Vorlesung der Überblick (mit Folienangaben) und alle Begriffe der Karteikarten.
   Nichts ist neu erfunden: Es sind genau die Texte der Vorlesungen, geordnet. Vorlesungen ohne Überblick stehen unter „Lücken“. */
function lernzettelStoff(p) {
  return modsVon(p).map((m) => ({ m, vls: (m.vorlesungen || []).map((v) => ({ v, karten: (m.karten || []).filter((k) => k.vl === v.nr) })) }));
}
// Einfach erklärt (ab 5.71): je Abschnitt des Überblicks eine Erklärung in Alltagssprache, ein Beispiel und die Fachbegriffe in einem Satz.
// Erklärung und Begriffe sind gegen die Folien geprüft, das Beispiel ist eine Veranschaulichung und steht so da.
function einfachBlock(v, offen) {
  if (!(v.einfach && v.einfach.length)) return null;
  return h("details", { class: "lz-einfach", open: !!offen, "data-k": "einfach" }, h("summary", null, "Einfach erklärt (für den Einstieg)"),
    h("div", { class: "lz-einfachliste" }, v.einfach.map((a) => h("section", { class: "lz-einfach-teil" },
      h("h3", null, a.titel), inline(a.kurz, "p"),
      a.beispiel ? h("p", { class: "lz-beispiel" }, h("strong", null, "Beispiel (zur Veranschaulichung, nicht aus den Folien): "), a.beispiel) : null,
      a.begriffe.length ? h("dl", null, a.begriffe.map((b) => h("div", { class: "lz-begriff" }, inline(b.begriff, "dt"), inline(b.einfach, "dd")))) : null))));
}
function lernzettelBegriffe(karten) {
  if (!karten.length) return null;
  return h("details", { class: "lz-begriffe", open: true }, h("summary", null, "Begriffe (" + karten.length + ")"),
    h("dl", null, karten.map((k) => h("div", { class: "lz-begriff" }, inline(k.vorne, "dt"), inline(k.hinten, "dd"), k.folie ? h("span", { class: "mini leise" }, folienAusschreiben(String(k.folie))) : null))));
}
// Alle Folien der Vorlesung im Einzelnen (aus „Folie für Folie“), damit auf dem Lernzettel wirklich nichts fehlt. Zugeklappt, beim Drucken offen.
// Klausurrelevanz je Folie (ab 5.70, Fabian: „überlege dir, welche Inhalte klausurrelevant sind, z. B. KMK-Standards“). Belegt ist nur, was auf der Folie selbst steht
// („Klausuraufgabe“). Alles andere ist eine Einschätzung nach Titel und Art der Folie und steht so da; Fachinhalt bleibt ohne Marke.
const LZ_ORGA = /^(gliederung|übersicht|agenda|organisation|organisatorisches|termine|ablauf|sprechstunde|kontakt|tutorium|evaluation|danke|vielen dank|feedback|rückmeldung|abgabe|aufgabe \d|hausaufgabe)/i;
const LZ_LIT = /(literatur|quellen|lektüre|zum nachlesen|weiterführend|links?\b)/i;
const LZ_ZUSAMMEN = /(zusammenfassung|fazit|merke|take.?home|rückblick|wiederholung|das wichtigste)/i;
const LZ_RAHMEN = /(kmk|kultusminister|bildungsstandards|kerncurricul|rahmenlehrplan|schulgesetz)/i;
function lernzettelRelevanz(x) {
  const alles = x.titel + " " + x.punkte.join(" ");
  if (/klausuraufgabe/i.test(alles)) return ["belegt", "Klausuraufgabe auf der Folie"];
  if (LZ_ORGA.test(x.titel.trim())) return ["orga", "Organisation, vermutlich nicht klausurrelevant (Einschätzung)"];
  if (LZ_LIT.test(x.titel)) return ["orga", "Literaturhinweis, nur zum Nachlesen (Einschätzung)"];
  if (LZ_ZUSAMMEN.test(x.titel)) return ["wichtig", "Zusammenfassung der Lehrenden, vermutlich wichtig (Einschätzung)"];
  if (LZ_RAHMEN.test(x.titel)) return ["rahmen", "Rahmenvorgaben: Grundbegriffe merken, den genauen Wortlaut eher nicht (Einschätzung)"];
  return null;
}
function lernzettelFolien(v) {
  const t = (v.mitlesen || []).filter((x) => x.punkte.length);
  if (!t.length) return null;
  return h("details", { class: "lz-folien" }, h("summary", null, "Alle Folien im Einzelnen (" + t.length + ")"),
    h("div", { class: "lz-folienliste" }, t.map((x) => h("section", { class: "folie-eintrag" },
      h("div", { class: "folie-kopf" }, h("span", { class: "folie-nr" }, x.bis > x.von ? "Folie " + x.von + "–" + x.bis : "Folie " + x.von), h("strong", null, x.titel)),
      (() => { const r = lernzettelRelevanz(x); return r ? h("span", { class: "lz-chip " + r[0] }, r[1]) : null; })(),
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
    h("p", { class: "mini leise" }, "Zur Klausurrelevanz: Als belegt gilt nur, was auf den Folien selbst als Klausuraufgabe steht. Marken mit „Einschätzung“ sind meine Vermutung nach Titel und Art der Folie, keine Aussage der Lehrenden. Ohne Marke bleibt Fachinhalt, den du kennen solltest."),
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
      einfachBlock(v, false), md(folienAusschreiben(v.recap)), lernzettelBegriffe(karten), lernzettelFolien(v),
      v.datei ? h("p", { class: "mini leiser" }, "Quelle: " + v.datei.split("/").pop()) : null));
  }
  if (luecken.length) out.push(h("section", { class: "blatt lz-luecken", "data-k": "lz-luecken" }, h("h2", { class: "lz-titel" }, "Lücken"),
    h("p", { class: "klein" }, "Zu diesen Vorlesungen gibt es noch keinen Überblick in der App. Sie fehlen hier:"),
    h("ul", { class: "klein" }, luecken.map(([m, v]) => h("li", null, (teile.length > 1 ? teilName(m, true) + " · " : "") + "Vorlesung " + v.nr + ": " + v.titel)))));
  out.push(h("p", { class: "mini leiser" }, "Themen, die noch gar nicht als Vorlesung in der App sind, stehen hier nicht. Sobald neue Vorlesungen dazukommen, erscheinen sie automatisch."));
  return out;
}
