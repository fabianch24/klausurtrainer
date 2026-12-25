/* ---------- Wissensleiter (ab 6.07) ----------
   Zehn Stufen, je eine Ankreuzaufgabe mit genau einer richtigen Antwort. Jede richtige Antwort bringt eine Stufe höher,
   die erste falsche beendet den Aufstieg. Einmal pro Runde hilft der 50:50-Joker (zwei falsche Antworten verschwinden).
   Erst ab Stufe 5 zählt der Aufstieg: Wer vorher scheitert, kommt auf 0 (XP gibt es trotzdem je geschaffter Stufe). Ein Spiel wie Blitzrunde und Sprint:
   Richtige ändern den Lernstand nicht, die falsche kommt ab 7.32 beim Wiederholen wieder. Es gibt XP (eine je Stufe) und einen Bestwert je Prüfung (Browser und profil.rek „leiter-<prüfung>“). */
const LEITER_STUFEN = 10, LEITER_SICHER = 5;
S.leiter = null; // { pid, ids, stufe, wahl, joker, weg, vorbei, ergebnis, rekordAlt, rekord, xp, stempel, fehler }
function leiterPool(p) {
  const alle = [], gelernt = [];
  for (const E of spielEinheiten(p)) {
    const ids = ungemeldet(E.fragen).filter((id) => { const x = S.items[id]; return x && x.typ === "f" && !x.d.mehrfach && x.d.richtig.length === 1 && x.d.antworten.length >= 3; });
    alle.push(...ids);
    if (E.lektionen.some((l) => lektFertig(E, l))) gelernt.push(...ids);
  }
  return shuffle(gelernt.length >= 20 ? gelernt : alle);
}
const leiterRekorde = () => { const r = { ...(ls.get("kt-leiter", {}) || {}) }; for (const [k, v] of Object.entries(S.profil.rek || {})) if (k.startsWith("leiter-")) r[k.slice(7)] = Math.max(r[k.slice(7)] || 0, v || 0); return r; };
function leiterStart(p) {
  const ids = leiterPool(p).slice(0, LEITER_STUFEN); if (ids.length < LEITER_STUFEN) return;
  S.leiter = { pid: p.id, key: spielKey(p), ids, order: ids.map((id) => shuffle(S.items[id].d.antworten.map((_, i) => i))), stufe: 0, wahl: null, joker: true, weg: [], vorbei: false, rekordAlt: leiterRekorde()[spielKey(p)] || 0, start: jetzt() };
  geh("leiter", { pid: p.id });
}
function leiterJoker() {
  const T = S.leiter; if (!T || !T.joker || T.wahl != null) return;
  const d = S.items[T.ids[T.stufe]].d, falsche = shuffle(d.antworten.map((_, i) => i).filter((i) => !d.richtig.includes(i)));
  T.weg = falsche.slice(0, d.antworten.length >= 4 ? 2 : 1);
  T.joker = false; ton("klick"); render();
}
function leiterWahl(i) {
  const T = S.leiter; if (!T || T.vorbei || T.wahl != null) return;
  const d = S.items[T.ids[T.stufe]].d; T.wahl = i;
  const ok = d.richtig.includes(i); ton(ok ? "ok" : "falsch"); render();
  setTimeout(() => {
    if (S.leiter !== T) return;
    if (ok) { T.stufe++; T.wahl = null; T.weg = []; if (T.stufe >= LEITER_STUFEN) leiterEnde(true); else render(); }
    else { T.fehler = T.ids[T.stufe]; spielFehler(T.fehler); leiterEnde(false); }
  }, ok ? 650 : 1100);
}
function leiterEnde(geschafft) {
  const T = S.leiter; if (!T || T.vorbei) return;
  T.vorbei = true; T.geschafft = geschafft;
  T.ergebnis = geschafft ? LEITER_STUFEN : T.stufe >= LEITER_SICHER ? T.stufe : 0; // unter der Sicherung zählt der Versuch nicht
  const rek = leiterRekorde(); T.rekord = T.ergebnis > (rek[T.key] || 0);
  if (T.rekord) { rek[T.key] = T.ergebnis; ls.set("kt-leiter", rek); S.profil.rek["leiter-" + T.key] = T.ergebnis; }
  T.xp = T.stufe;
  buche(0, { z: lernSekunden(jetzt() - T.start, 15) });
  buche(T.xp); questPruefen(); T.stempel = sammleStempel(); speichern([], false, true);
  ton(geschafft ? "level" : "fertig"); if (geschafft) konfetti();
  render();
}
function viewLeiter(p) {
  const T = S.leiter;
  if (!T || T.pid !== p.id) return viewLeiterStart(p);
  if (T.vorbei) return viewLeiterEnde(p, T);
  const id = T.ids[T.stufe], d = S.items[id].d;
  const sprossen = h("ol", { class: "leiter-sprossen", "aria-label": "Stufe " + (T.stufe + 1) + " von " + LEITER_STUFEN },
    Array.from({ length: LEITER_STUFEN }, (_, i) => LEITER_STUFEN - 1 - i).map((i) => h("li", { class: (i < T.stufe ? "geschafft" : i === T.stufe ? "jetzt" : "") + (i + 1 === LEITER_SICHER ? " sicher" : "") }, String(i + 1))));
  return [
    h("div", { class: "zeile", style: "justify-content:space-between" }, zurueck("Aufhören", () => { S.leiter = null; geh("pruefung", { pid: p.id }); }),
      h("button", { class: "knopf klein zweit", "data-k": "leiter-joker", disabled: !T.joker || T.wahl != null, onclick: leiterJoker, "aria-label": "Joker 50:50" }, "50:50")),
    h("section", { class: "leiter " + fachKlasse(p), "data-k": "leiter" }, sprossen,
      h("div", { class: "leiter-frage stapel" },
        h("span", { class: "label" }, "Stufe " + (T.stufe + 1) + " von " + LEITER_STUFEN + (T.stufe + 1 === LEITER_SICHER ? " · ab hier zählt es" : "")),
        inline(d.frage, "p", "leiter-text"),
        h("div", { class: "leiter-optionen" }, T.order[T.stufe].map((i, pos) => {
          const weg = T.weg.includes(i), gewaehlt = T.wahl === i, richtig = T.wahl != null && d.richtig.includes(i);
          return h("button", { class: "leiter-opt" + (weg ? " weg" : "") + (gewaehlt ? " gewaehlt" : "") + (richtig ? " richtig" : gewaehlt ? " falsch" : ""), "data-k": "lo-" + pos, "data-r": window.__kt_test && d.richtig.includes(i) ? "1" : null,
            disabled: weg || T.wahl != null, onclick: () => leiterWahl(i) }, h("span", { class: "leiter-buchst" }, "ABCDEF"[pos]), inline(d.antworten[i], "span"));
        })))),
    h("p", { class: "mini leise", style: "text-align:center" }, "Eine falsche Antwort beendet den Aufstieg. Erst ab Stufe " + LEITER_SICHER + " zählt er für den Bestwert.")];
}
function viewLeiterStart(p) {
  const n = leiterPool(p).length, rek = leiterRekorde()[spielKey(p)] || 0;
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "blatt stapel blitz-start " + fachKlasse(p) },
      h("div", { class: "blitz-logo" }, ic("pokal")), h("h1", null, "Wissensleiter"),
      h("p", { class: "leise" }, LEITER_STUFEN + " Stufen, je eine Frage. Jede richtige Antwort bringt dich eine Stufe höher, die erste falsche beendet den Aufstieg. Einmal hilft der 50:50-Joker."),
      h("div", { class: "zeile", style: "gap:8px" }, h("span", { class: "marker leer" }, mehrzahl(n, "Frage", "Fragen") + " im Topf"), rek ? h("span", { class: "marker" }, ic("krone"), "Bestwert Stufe " + rek) : null),
      knopf([ic("pokal"), "Aufsteigen"], () => leiterStart(p), "leiter-los", "gross breit", { disabled: n < LEITER_STUFEN }),
      h("p", { class: "mini leise" }, "Ein Spiel mit einer XP je Stufe. Eine falsche Frage aus gelernten Vorlesungen kommt beim Wiederholen wieder.")),
    fuss()];
}
function viewLeiterEnde(p, T) {
  const f = T.fehler ? S.items[T.fehler].d : null;
  return [zurueck(p.kurz, () => { S.leiter = null; geh("pruefung", { pid: p.id }); }),
    h("section", { class: "blatt stapel blitz-ende " + fachKlasse(p), "data-k": "leiter-ende" },
      h("span", { class: "label" }, T.geschafft ? "Ganz oben!" : T.rekord && T.ergebnis ? "Neuer Bestwert!" : "Abgestürzt"),
      h("div", { class: "blitz-gross" }, T.ergebnis, h("small", null, " von " + LEITER_STUFEN)),
      h("div", { class: "zeile", style: "gap:8px;justify-content:center" }, T.xp ? h("span", { class: "marker" }, "+" + T.xp + " XP") : null,
        !T.geschafft && T.stufe < LEITER_SICHER ? h("span", { class: "marker leer" }, "Bis Stufe " + LEITER_SICHER + " gilt es noch nicht") : null),
      spielStempel(T.stempel),
      !T.rekord && T.rekordAlt ? h("p", { class: "klein leise" }, "Bestwert: Stufe " + T.rekordAlt) : null,
      h("div", { class: "aktionen-zeile", style: "justify-content:center" },
        knopf([ic("wdh"), "Nochmal"], () => leiterStart(p), "leiter-nochmal", "klein"),
        T.ergebnis ? teilenKnopf("Ich bin auf der Wissensleiter " + p.kurz + " bis Stufe " + T.ergebnis + " von " + LEITER_STUFEN + " gekommen. Schaffst du mehr?", "leiter-teilen") : null,
        T.fehler ? knopf("Diese Frage üben", () => { const id = T.fehler; S.leiter = null; starteLektion({ pid: p.id, titel: "Frage von der Wissensleiter", art: "fehler", unter: p.kurz, schritte: [schritt(id, true)] }); }, "leiter-fehler-ueben", "klein zweit") : null)),
    f ? h("section", { class: "blatt flach stapel", style: "gap:4px", "data-k": "leiter-loesung" }, h("span", { class: "label" }, "Hier ging es nicht weiter"), inline(f.frage, "p", "klein fett"),
      h("p", { class: "klein fh-loesung" }, ic("check"), h("span", null, inline(f.antworten[f.richtig[0]]))), warumFalsch(f, [T.wahl]), f.erklaerung ? inline(f.erklaerung, "p", "mini leise") : null) : null,
    fuss()];
}

/* ---------- Probeklausur zum Ausdrucken (ab 6.08) ----------
   Ein Testbogen auf Papier: die Aufgaben eines gemischten Tests (oder der Probeklausur) mit Ankreuzkästchen, Platz für Name und Datum,
   am Ende auf eigener Seite der Lösungsschlüssel mit Fundstelle. Die Auswahl bleibt bis „Neue Aufgaben“ gleich, damit Bogen und Schlüssel passen. */
S.druck = null; // { pid, ids }
function druckStart(p) { S.druck = { pid: p.id, ids: klausurIds(p) }; geh("druck", { pid: p.id }); }
function viewDruck(p) {
  if (!S.druck || S.druck.pid !== p.id) S.druck = { pid: p.id, ids: klausurIds(p) };
  const ids = S.druck.ids, abc = "abcdefghij", min = p.klausur ? klausurMinuten(p, ids.length) : testZeitWahl(p);
  const aufgaben = ids.map((id, n) => { const q = alsFrage(id);
    return h("li", { class: "druck-aufgabe" }, inline(q.frage, "p", "druck-frage"), q.mehrfach ? h("p", { class: "mini leise" }, "Mehrere Antworten können richtig sein.") : null,
      h("ul", { class: "druck-opts" }, q.antworten.map((a, i) => h("li", null, h("span", { class: "druck-box", "aria-hidden": "true" }), h("span", { class: "druck-bst" }, abc[i] + ")"), inline(a, "span"))))); });
  const loesung = ids.map((id, n) => { const q = alsFrage(id);
    return h("li", null, h("strong", null, q.richtig.map((j) => abc[j]).join(", ")), " · ", h("span", { class: "leise" }, fundstelle(q).haupt)); });
  return [zurueck("Test", () => geh("test", { pid: p.id })),
    h("div", { class: "aktionen-zeile kein-druck" }, knopf([ic("heft"), "Drucken"], () => window.print(), "druck-drucken", "klein"),
      knopf([ic("wdh"), "Neue Aufgaben"], () => { S.druck = { pid: p.id, ids: klausurIds(p) }; render(); }, "druck-neu", "klein zweit")),
    h("section", { class: "blatt stapel druck-bogen", "data-k": "druck" },
      h("div", { class: "druck-kopf" }, h("div", { class: "stapel", style: "gap:2px" }, h("span", { class: "label" }, p.code || p.kurz), h("h1", null, (p.klausur ? "Probeklausur " : "Übungstest ") + p.titel)),
        h("div", { class: "druck-felder" }, h("span", null, "Name: ______________"), h("span", null, "Datum: __________"))),
      h("p", { class: "klein leise", style: "margin:0" }, mehrzahl(ids.length, "Aufgabe", "Aufgaben") + (min ? " · " + min + " Minuten" : "") + " · Kreuze die richtigen Antworten an. Der Lösungsschlüssel steht auf der letzten Seite."),
      h("ol", { class: "druck-liste" }, aufgaben)),
    h("section", { class: "blatt stapel druck-loesung", "data-k": "druck-loesung" }, h("h2", null, "Lösungsschlüssel"), h("ol", { class: "druck-schluessel" }, loesung),
      h("p", { class: "mini leise", style: "margin:0" }, "Erstellt mit dem Klausurtrainer am " + datumLang(jetzt()) + ".")),
    fuss()];
}
