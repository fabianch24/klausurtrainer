/* ---------- Offene Fragen üben (ab 5.52, Fabians Wunsch für die Literaturdidaktik-Klausur) ----------
   Eine Frage aus den Karteikarten der Prüfung (Antwort mit mindestens 40 Zeichen), Fabian schreibt die Antwort in eigenen Worten.
   Die KI-Zentrale (Schritt „bewerten“, netlify/functions/ki/kern.mjs) vergleicht sie mit der Musterlösung der Karte und den Folien der
   Vorlesung und sagt, was stimmt, was fehlt und was nicht stimmt. Danach zeigt die App die Musterlösung mit Folie. Nur mit Zugang zur KI.
   Der Lernstand der Karteikarten bleibt unberührt; die zuletzt gestellten 15 Fragen kommen nicht gleich wieder. */
S.offeneFragen = null; // { pid, id, antwort, laeuft, erg, fehler, n, voll, zuletzt }
const OFFEN_URTEIL = { voll: ["Vollständig", "gruen"], teilweise: ["Teilweise", "gelb"], falsch: ["Noch nicht richtig", "rot"], unklar: ["Nicht sicher bewertet", "leer"] };
const offenMuster = (d) => (Array.isArray(d.hinten) ? d.hinten.join("; ") : String(d.hinten || ""));
const offenPool = (p) => modsVon(p).flatMap((m) => [...(m.offen || []).map((d) => d.id), ...(S.einheiten[m.id] || []).flatMap((E) => E.karten)]).filter((id) => S.items[id] && offenMuster(S.items[id].d).length >= 40);
function offenNeu(p) {
  const alt = S.offeneFragen && S.offeneFragen.pid === p.id ? S.offeneFragen : { pid: p.id, n: 0, voll: 0, zuletzt: [] };
  // ab 6.37: jede zweite Frage ist eine zum Erklären oder Vergleichen (offen.json), falls es welche gibt
  const pool = offenPool(p), neu = pool.filter((id) => !alt.zuletzt.includes(id) && id !== alt.id), klausurnah = neu.filter((id) => S.items[id].typ === "o");
  const frisch = klausurnah.length && Math.random() < 0.5 ? klausurnah : neu, wahl = frisch.length ? frisch : pool;
  S.offeneFragen = { ...alt, id: wahl.length ? wahl[Math.floor(Math.random() * wahl.length)] : null, antwort: "", laeuft: false, erg: null, fehler: null };
}
async function offenPruefen() {
  const o = S.offeneFragen;
  if (!o || !o.id || o.laeuft) return;
  const antwort = String(o.antwort || "").trim();
  if (antwort.length < 3) { o.fehler = "Schreib zuerst eine Antwort."; return render(); }
  const d = S.items[o.id].d;
  o.laeuft = true; o.fehler = null; render();
  try {
    const j = await kiMitAusweichen({ was: "bewerten", bereich: "lernen", frage: d.vorne, muster: offenMuster(d), antwort, modul: modulVon(o.id),
      ...(Number.isInteger(d.vl) ? { vl: d.vl } : {}), ...(Number.isInteger(d.folie) ? { folie: d.folie } : {}) });
    o.erg = j; o.n++; if (j.urteil === "voll") o.voll++;
    o.zuletzt = [...o.zuletzt.filter((x) => x !== o.id), o.id].slice(-15);
  } catch (e) { o.fehler = (e && e.meldung) || "Die KI ist gerade nicht erreichbar."; }
  o.laeuft = false; render();
}
// Ohne KI-Zugang (ab 6.35): selbst mit der Musterlösung vergleichen und einschätzen. Der Lernstand bleibt unberührt.
function offenSelbst(p, urteil) {
  const o = S.offeneFragen; if (!o || !o.id) return;
  o.n++; if (urteil === "voll") o.voll++;
  o.zuletzt = [...o.zuletzt.filter((x) => x !== o.id), o.id].slice(-15);
  offenNeu(p); render(); window.scrollTo(0, 0);
}
// Prüfungen, deren Format offene Fragen nennt (Literaturdidaktik): nach dem Test dorthin
const offenNachTest = (p) => !p.klausur && /offene Fragen/.test(p.format || "") && offenPool(p).length > 0;
function offenListe(titel, punkte, k, cls) {
  return punkte && punkte.length ? h("div", { class: "stapel", style: "gap:2px", "data-k": k }, h("span", { class: "klein fett " + (cls || "") }, titel),
    h("ul", { class: "klein", style: "margin:0;padding-left:1.1rem" }, punkte.map((x) => h("li", null, umbrechbar(x))))) : null;
}
function viewOffen(p) {
  if (!S.offeneFragen || S.offeneFragen.pid !== p.id || !S.offeneFragen.id) offenNeu(p);
  const o = S.offeneFragen, it = o.id && S.items[o.id];
  const kopf = [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel" }, h("span", { class: "label" }, p.kurz), h("h1", null, "Offene Fragen"),
      h("p", { class: "klein leise" }, kiSichtbar() ? "Antworte in eigenen Worten. Die KI vergleicht mit der Musterlösung und den Folien und sagt dir, was fehlt." : "Antworte in eigenen Worten, dann vergleiche mit der Musterlösung. Mit Anmeldung prüft zusätzlich die KI."),
      o.n ? h("span", { class: "mini leise", "data-k": "offen-stand" }, mehrzahl(o.n, "Antwort", "Antworten") + (kiSichtbar() ? " geprüft, davon " : " eingeschätzt, davon ") + o.voll + " vollständig") : null)];
  if (!it) return [...kopf, h("div", { class: "blatt" }, h("p", { class: "leise" }, "Für diese Prüfung gibt es noch keine passenden Fragen."))];
  const d = it.d, E = (S.einheiten[modulVon(o.id)] || []).find((x) => x.karten.includes(o.id) || (it.typ === "o" && x.nr === d.vl)), e = o.erg, u = e && (OFFEN_URTEIL[e.urteil] || OFFEN_URTEIL.unklar);
  const mitStil = (el, stil) => { el.style.cssText = stil; return el; }, fs = fundstelle(d);
  const frage = h("section", { class: "blatt stapel " + fachKlasse(p), "data-k": "offen-frage" },
    E ? h("span", { class: "mini leise" }, "Vorlesung " + E.nr + " · " + E.titel) : null,
    mitStil(inline(d.vorne, "p", "fett"), "font-size:1.1rem;margin:0"),
    h("textarea", { class: "eingabe", rows: "6", maxlength: "3000", "data-k": "offen-antwort", placeholder: "Deine Antwort in eigenen Worten …", "aria-label": "Deine Antwort",
      disabled: o.laeuft || !!e, oninput: (ev) => { o.antwort = ev.target.value; } }, o.antwort),
    o.fehler ? h("p", { class: "fehler klein", "data-k": "offen-fehler", role: "status" }, o.fehler) : null,
    e ? null : h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" },
      kiSichtbar() ? knopf(o.laeuft ? "Prüft …" : "Antwort prüfen", () => offenPruefen(), "offen-pruefen", "", { disabled: o.laeuft })
        : knopf("Musterlösung zeigen", () => { o.erg = { selbst: true }; render(); }, "offen-zeigen"),
      knopf("Andere Frage", () => { offenNeu(p); render(); }, "offen-andere", "zweit", { disabled: o.laeuft })));
  if (!e) return [...kopf, frage];
  if (e.selbst) return [...kopf, frage, h("section", { class: "blatt stapel", "data-k": "offen-ergebnis" },
    h("div", { class: "stapel", style: "gap:2px", "data-k": "offen-muster" }, h("span", { class: "klein fett" }, it.typ === "o" ? "Musterlösung (Stichpunkte aus den Folien)" : "Musterlösung (Karteikarte)"),
      Array.isArray(d.hinten) ? h("div", { class: "stapel", style: "gap:0", "data-k": "offen-punkte" }, h("span", { class: "mini leise" }, "Hake ab, was in deiner Antwort vorkam."), d.hinten.map((x) => h("label", { class: "klein offen-punkt" }, h("input", { type: "checkbox" }), inline(x, "span")))) : mitStil(inline(d.hinten, "p", "klein"), "margin:0"),
      h("span", { class: "mini leise" }, fs.haupt + (fs.zusatz ? " · " + fs.zusatz : ""))),
    h("span", { class: "klein" }, "Wie gut war deine Antwort?"),
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" },
      knopf("Alles drin", () => offenSelbst(p, "voll"), "offen-selbst-voll", "gruen"),
      knopf("Teilweise", () => offenSelbst(p, "teilweise"), "offen-selbst-teil", "zweit"),
      knopf("Noch nicht", () => offenSelbst(p, "nein"), "offen-selbst-nein", "zweit")))];
  const ergebnis = h("section", { class: "blatt stapel", "data-k": "offen-ergebnis", role: "status" },
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" }, h("span", { class: "marker " + u[1], "data-k": "offen-urteil" }, u[0]),
      e.von && e.von.name ? h("span", { class: "mini leiser" }, "geprüft von " + e.von.name) : null),
    offenListe("Richtig", e.richtig, "offen-richtig", "ok-text"),
    offenListe("Es fehlt", e.fehlt, "offen-fehlt"),
    offenListe("Stimmt so nicht", e.falsch, "offen-falsch", "fehler"),
    e.tipp ? h("p", { class: "klein", "data-k": "offen-tipp" }, h("span", { class: "fett" }, "Tipp: "), umbrechbar(e.tipp)) : null,
    h("div", { class: "stapel", style: "gap:2px", "data-k": "offen-muster" }, h("span", { class: "klein fett" }, it.typ === "o" ? "Musterlösung (Stichpunkte aus den Folien)" : "Musterlösung (Karteikarte)"),
      Array.isArray(d.hinten) ? h("ul", { class: "klein", style: "margin:0;padding-left:1.1rem" }, d.hinten.map((x) => inline(x, "li"))) : mitStil(inline(d.hinten, "p", "klein"), "margin:0"),
      h("span", { class: "mini leise" }, fs.haupt + (fs.zusatz ? " · " + fs.zusatz : ""))),
    h("p", { class: "mini leise" }, "Die Bewertung kommt von einem kostenlosen KI-Modell. Im Zweifel gilt, was auf den Folien steht."),
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" },
      knopf("Nächste Frage", () => { offenNeu(p); render(); window.scrollTo(0, 0); }, "offen-weiter"),
      knopf("Nochmal antworten", () => { o.erg = null; render(); }, "offen-nochmal", "zweit")));
  return [...kopf, frage, ergebnis];
}
