/* ---------- Klausurplan, Baustellen, Stoffsuche und Lernkalender (ab 5.74) ----------
   Ideen aus anderen Lern-Apps, für die Klausuren im Februar zugeschnitten:
   - Klausurplan (wie der Prüfungsplaner von RemNote): Tage bis zur Klausur, offene Lektionen, Pensum pro Tag und eine
     Klausurreife in Prozent. Die letzten PLAN_PUFFER Tage bleiben für Wiederholen und Probeklausur frei.
   - Baustellen: die Vorlesungen mit den meisten zuletzt falschen oder geratenen Aufgaben und oft vergessenen Karten,
     mit einem Knopf, der genau diese Aufgaben übt (zählt normal in den Lernstand).
   - Stoffsuche: findet einen Begriff in allen Karten, Aufgaben, Aussagen und Überblicken aller Prüfungen.
   - Lernkalender (wie die Heatmap in Anki und GitHub): jeder Tag der letzten 26 Wochen als Feld, Farbe nach XP. */
const PLAN_PUFFER = 4; // Standard; ab 5.88 einstellbar (2, 4 oder 7 Tage, nur in diesem Browser)
const PUFFER_WAHL = [2, 4, 7];
function planPuffer() { const v = ls.get("kt-puffer", PLAN_PUFFER); return PUFFER_WAHL.includes(v) ? v : PLAN_PUFFER; }

function klausurPlan(p, roh) { // roh: ohne die Kürzung bei knapper Zeit (für die Zeitschätzung)
  if (!p || p.ohneKlausur || !p.datum) return null;
  const tage = tagNr(keyZuMs(p.datum)) - tagNr(jetzt());
  if (tage < 0) return null;
  const st = standPruefung(p); if (!st.lekt) return null;
  const heute = tagNr(jetzt());
  let heuteFertig = 0;
  for (const E of einheitenVon(p)) for (const l of E.lektionen) { const e = S.prog.lekt[lektKey(E.mid, E.nr, l.lid)]; if (e && e.t && tagNr(e.t) === heute) heuteFertig++; }
  // Ab 7.53: Wird es knapp, zählen die Abschluss-Runden (dieselben Aufgaben noch einmal) nicht zum Pensum.
  const knapp = !roh && knappMinuten() > 0;
  const offen = st.lekt - st.lektFertig - (knapp ? einheitenVon(p).reduce((a, E) => a + E.lektionen.filter((l) => l.typ === "abschluss" && !lektFertig(E, l)).length, 0) : 0);
  // Ab 7.25: Wer im Endspurt noch offene Vorlesungen hat, bekommt sie auf die Resttage verteilt (vorher fielen sie weg).
  const lernTage = Math.max(1, tage > planPuffer() ? tage - planPuffer() : tage);
  // Pensum bleibt über den Tag gleich: heute Geschafftes zählt zum Tagesziel, nicht zu „weniger übrig“
  const proTag = tage && offen + heuteFertig ? Math.ceil((offen + heuteFertig) / lernTage) : 0;
  const pfad = st.lektFertig / st.lekt, frisch = st.ok ? 1 - Math.min(1, st.faellig / st.ok) : 0;
  // Klausurreife: sicher Gewusstes zählt am meisten, dazu der Lernpfad und dass nichts liegen bleibt
  const reife = Math.round(100 * (0.6 * st.anteil + 0.25 * pfad + 0.15 * frisch));
  const phase = tage <= planPuffer() ? "endspurt" : offen === 0 ? "festigen" : "lernen";
  return { tage, offen, proTag, heuteFertig, reife, phase, st, geschafft: proTag > 0 && heuteFertig >= proTag };
}

// Ab 7.54 ist die Klausurreife die einzige Gesamtzahl je Fach. null, wenn keine Klausur mehr ansteht.
const reifeVon = (p) => { const k = klausurPlan(p, true); return k ? k.reife : null; };

/* Zeit, die der Plan heute für alle Klausurfächer braucht (ab 7.53): z. B. nach Lernpausen. Geschätzt 25 Sekunden je Aufgabe und
   4 Minuten je Zusammenfassung. Über KNAPP_AB Minuten sagt die App, dass es knapp wird; neue Lektionen kommen dann zuerst. */
const KNAPP_AB = 150;
function planMinuten() {
  let sek = 0;
  for (const p of S.index.pruefungen || []) {
    const k = klausurPlan(p, true); if (!k) continue;
    const heute = tagNr(jetzt()); let aufg = 0, zus = 0;
    for (const E of einheitenVon(p)) for (const l of E.lektionen) {
      const e = S.prog.lekt[lektKey(E.mid, E.nr, l.lid)];
      if (e && tagNr(e.t) !== heute) continue; // heute Geschafftes zählt mit, damit die Schätzung über den Tag gleich bleibt
      aufg += l.ids.length; if (l.typ === "recap") zus++;
    }
    const lernTage = Math.max(1, k.tage > planPuffer() ? k.tage - planPuffer() : k.tage);
    if (k.tage) sek += (aufg * 25 + zus * 240) / lernTage + wdhHeute(p, k).soll * 25;
  }
  return Math.round(sek / 60);
}
const knappMinuten = () => { const m = planMinuten(); return m > KNAPP_AB ? m : 0; }; // 0 = passt
function knappHinweis() {
  const m = knappMinuten(); if (!m) return null;
  const std = String(Math.round(m / 30) / 2).replace(".", ",");
  const lekt = (S.index.pruefungen || []).some((p) => { const k = klausurPlan(p); return k && k.offen > 0; });
  return h("p", { class: "klein knapp-hinweis", "data-k": "knapp" }, h("strong", null, "Es wird knapp: "), "Alles für heute wären rund " + std + " Stunden. " +
    (lekt ? "Mach zuerst die neuen Lektionen und wiederhole, soweit die Zeit reicht. Abschluss-Runden zählen gerade nicht mit."
      : "Du musst nicht alles schaffen: Was zuletzt falsch war, kommt beim Wiederholen zuerst."));
}

/* Wiederholungen je Tag (ab 7.25): Nach ein paar Wochen sind Hunderte Aufgaben fällig, „nichts fällig“ ist dann nicht mehr
   zu schaffen. Für heute zählt deshalb eine Portion: mindestens WDH_TAG, und so viel, dass bis zur Klausur alles Fällige
   einmal drankommt. e.w = in einer Wiederholung beantwortet (50-lektion.js). */
const WDH_TAG = 20;
function wdhHeute(p, k) {
  const heute = tagNr(jetzt());
  let hat = 0;
  for (const E of einheitenVon(p)) for (const [ids, ort] of [[[...E.fragen, ...E.aussagen], S.prog.fragen], [E.karten, S.prog.karten]])
    for (const id of ids) { const e = ort[id]; if (e && e.w && tagNr(e.t) === heute) hat++; }
  const alle = hat + k.st.faellig, soll = Math.min(alle, Math.max(WDH_TAG, Math.ceil(alle / Math.max(1, k.tage))));
  return { hat: Math.min(hat, soll), soll: k.st.faellig ? soll : Math.min(hat, soll) };
}

// Zahl an den „Wiederholen“-Knöpfen (ab 7.45): was davon heute noch dran ist, wie unter „Heute“. 0 = Portion geschafft.
function wdhRest(p, st) {
  const k = klausurPlan(p); if (!k) return st.faellig;
  const w = wdhHeute(p, k); return Math.max(0, w.soll - w.hat);
}

/* Heute (ab 7.16): was an diesem Tag in allen Klausurfächern dran ist, nach Klausurtermin sortiert. Ein Fach ist fertig,
   wenn das Pensum und die Wiederholungs-Portion geschafft sind. Die Startseite zeigt von selbst das erste offene Fach. */
function heutePlan() {
  return (S.index.pruefungen || []).filter((p) => modsVon(p).length && !p.ohneKlausur)
    .sort((a, b) => a.datum.localeCompare(b.datum)).map((p) => {
      const k = klausurPlan(p); if (!k) return null;
      const soll = k.phase !== "festigen" ? k.proTag : 0, hat = Math.min(k.heuteFertig, soll), wdh = wdhHeute(p, k);
      return { p, k, soll, hat, wdh, fertig: hat >= soll && wdh.hat >= wdh.soll };
    }).filter(Boolean);
}
/* Reihenfolge: heute selbst gewähltes Fach, dann das zuletzt benutzte, solange dort noch etwas offen ist, dann das nächste
   offene nach Klausurtermin. War das gewählte Fach beim Antippen schon fertig (oder hat keinen Plan), bleibt es stehen. */
function heuteFach(plan) {
  const offen = (id) => plan.some((x) => x.p.id === id && !x.fertig);
  const wahl = ls.get("kt-held", null);
  if (wahl && wahl.tag === heuteKey() && (wahl.frei || offen(wahl.pid))) { const p = (S.index.pruefungen || []).find((x) => x.id === wahl.pid && modsVon(x).length); if (p) return p; }
  const zuletzt = aktivePruefung(), gemerkt = zuletzt && ls.get("kt-pid", null) === zuletzt.id;
  if (gemerkt && (zuletzt.ohneKlausur || offen(zuletzt.id))) return zuletzt;
  const x = plan.find((y) => !y.fertig);
  return x ? x.p : zuletzt;
}
function heuteWaehlen(pid, plan) {
  ls.set("kt-held", { tag: heuteKey(), pid, frei: !plan.some((x) => x.p.id === pid && !x.fertig) });
  ls.set("kt-pid", pid); render();
}
function heuteListe(plan, aktiv) {
  if (!plan.length) return null;
  const alles = plan.every((x) => x.fertig);
  return h("div", { class: "heute-liste", role: "group", "aria-label": "Heute dran", "data-k": "heute" },
    h("span", { class: "heute-kopf" }, alles ? "Heute alles geschafft" : "Heute"),
    alles ? null : knappHinweis(),
    plan.map((x) => {
      const teile = [x.soll ? (x.hat >= x.soll ? (x.wdh.hat < x.wdh.soll ? "Lektionen geschafft" : null) : x.hat + " von " + x.soll + (x.soll === 1 ? " Lektion" : " Lektionen")) : null, x.wdh.hat < x.wdh.soll ? x.wdh.hat + " von " + x.wdh.soll + " wiederholt" : null].filter(Boolean);
      const text = teile.length ? teile.join(" · ") : x.k.phase === "endspurt" ? "Probeklausur" : "geschafft";
      return h("button", { type: "button", class: "heute-zeile" + (x.fertig ? " fertig" : ""), "data-k": "heute-" + x.p.id, "aria-pressed": x.p.id === aktiv.id ? "true" : "false", onclick: () => heuteWaehlen(x.p.id, plan) },
        h("span", { class: "heute-haken", "aria-hidden": "true" }, x.fertig ? ic("check") : null),
        h("span", { class: "heute-fach" }, x.p.kurz), h("span", { class: "heute-stand" }, text));
    }));
}

function reifeRing(wert) {
  const r = 26, u = 2 * Math.PI * r, anteil = Math.max(0, Math.min(1, wert / 100));
  return h("div", { class: "ring reife-ring" + (wert >= 80 ? " voll" : ""), role: "img", "aria-label": "Klausurreife " + wert + " Prozent" },
    s("svg", { viewBox: "0 0 64 64" }, s("circle", { class: "spur", cx: 32, cy: 32, r }), s("circle", { class: "wert", cx: 32, cy: 32, r, "stroke-dasharray": u.toFixed(1), "stroke-dashoffset": (u * (1 - anteil)).toFixed(1) })),
    h("div", { class: "mitte" }, wert + "%"));
}

function planKarte(p) {
  const k = klausurPlan(p); if (!k) return null;
  reifeMeilenstein(p, k.reife); // ab 5.85
  reifeMerken(p, k.reife); // ab 6.10
  const next = naechsteLektion(p);
  const wdh = wdhHeute(p, k), wdhOffen = wdh.hat < wdh.soll; // dieselbe Portion wie unter „Heute“ auf der Startseite
  const titel = k.phase === "endspurt" ? "Endspurt" : k.phase === "festigen" ? "Alles gelernt, jetzt festigen" : k.geschafft ? (wdhOffen ? "Lektionen geschafft, noch wiederholen" : "Pensum für heute geschafft") : "Dein Plan bis zur Klausur";
  const lektionen = k.phase === "lernen" || (k.phase === "endspurt" && k.offen > 0 && k.tage > 0); // heute sind Lektionen dran
  const text = k.phase === "endspurt"
    ? (k.tage === 0 ? "Heute ist die Klausur. Viel Erfolg!" : k.offen ? "Noch " + mehrzahl(k.offen, "Lektion", "Lektionen") + " offen: heute " + k.proTag + ", dazu wiederholen und eine Probeklausur." : "Jetzt nur noch wiederholen und eine Probeklausur schreiben.")
    : k.phase === "festigen" ? "Jeden Tag die fälligen Wiederholungen, dazu ab und zu ein Test."
    : mehrzahl(k.offen, "Lektion", "Lektionen") + " offen. Mit " + mehrzahl(k.proTag, "Lektion", "Lektionen") + " am Tag bist du " + (k.tage - planPuffer() === 1 ? "morgen" : planPuffer() + " Tage vorher") + " durch.";
  const knoepfe = [];
  if (lektionen && next) knoepfe.push(knopf(k.geschafft ? "Noch eine Lektion" : k.heuteFertig ? "Weiter mit dem Pensum" : "Pensum starten", () => startePfadLektion(p, next.E, next.l), "plan-los", "klein" + (k.geschafft ? " zweit" : "")));
  if (k.st.faellig) knoepfe.push(knopf("Wiederholen" + (wdh.soll > wdh.hat ? " · " + (wdh.soll - wdh.hat) : ""), () => starteWiederholen(p), "plan-wdh", "klein" + (knoepfe.length && !(k.geschafft && wdhOffen) ? " zweit" : "")));
  if (k.st.faellig && stimmeKannVorlesen()) knoepfe.push(faelligAnhoerenKnopf(p, k.st)); // ab 6.05
  if (k.phase === "endspurt") knoepfe.push(knopf("Stoff durchgehen", () => geh("lernzettel", { pid: p.id, art: "kurz" }), "plan-kurz", "klein zweit")); // ab 7.31
  if (k.phase !== "lernen" && k.st.fGesamt) knoepfe.push(knopf(p.klausur ? "Probeklausur" : "Test", () => geh("test", { pid: p.id }), "plan-test", "klein zweit"));
  return h("section", { class: "blatt kplan " + fachKlasse(p), "data-k": "plan" },
    h("div", { class: "kplan-oben" }, reifeRing(k.reife),
      h("div", { class: "stapel dehn", style: "gap:3px;flex:1;min-width:0" },
        h("span", { class: "label" }, "Klausurreife · " + (k.tage === 0 ? "heute" : k.tage === 1 ? "morgen" : "noch " + k.tage + " Tage")),
        h("strong", null, titel), h("span", { class: "klein leise" }, text))),
    lektionen || wdh.soll ? h("div", { class: "kplan-heute" },
      lektionen ? Array.from({ length: Math.min(k.proTag, 12) }, (_, i) => h("i", { class: i < k.heuteFertig ? "an" : "" })) : null,
      h("span", { class: "mini leise" }, "Heute " + [lektionen ? Math.min(k.heuteFertig, k.proTag) + " von " + k.proTag + (k.proTag === 1 ? " Lektion" : " Lektionen") : null,
        wdh.soll ? wdh.hat + " von " + wdh.soll + " wiederholt" : null].filter(Boolean).join(" · "))) : null,
    knoepfe.length ? h("div", { class: "aktionen-zeile" }, knoepfe) : null,
    k.tage ? knappHinweis() : null, // ab 7.53
    vorschauZeile(p), // ab 6.00
    reifeVerlauf(p), // ab 6.10
    k.phase !== "endspurt" ? h("div", { class: "kplan-puffer", role: "group", "aria-label": "Wann der Stoff durch sein soll" },
      h("span", { class: "mini leise" }, "Durch sein"),
      PUFFER_WAHL.map((n) => h("button", { class: "chip", "data-k": "puffer-" + n, "aria-pressed": n === planPuffer() ? "true" : "false",
        onclick: () => { ls.set("kt-puffer", n); render(); } }, n + " Tage vorher"))) : null,
    h("button", { class: "text-knopf klein kplan-kal", "data-k": "plan-kalender", onclick: () => planKalender(p) }, ic("kalender"), "In den Kalender"));
}

/* Lernplan als Kalenderdatei (ab 5.92): Klausurtermin, tägliche Lernzeit bis zum Puffer und die Endspurt-Tage als .ics.
   Das iPhone (und jeder andere Kalender) übernimmt die Termine mit Erinnerung. Uhrzeit 18:00, im Kalender verschiebbar.
   Ohne Server und ohne Google-Skript: die Datei entsteht hier im Browser. */
const KAL_UHR = "180000", KAL_ENDE = "183000";
function kalTag(key, plus) { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate() + plus); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
function kalText(t) { return String(t || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1"); }
// Zeilen über 75 Byte werden gefaltet (RFC 5545); 60 Zeichen lassen Platz für Umlaute
function kalFalte(z) { let out = z.slice(0, 60); for (let i = 60; i < z.length; i += 59) out += "\r\n " + z.slice(i, i + 59); return out; }
function planIcs(p) {
  const k = klausurPlan(p); if (!k) return null;
  const heute = heuteKey(), puffer = planPuffer(), stamp = new Date(jetzt()).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ev = [], uid = (art) => "kt-" + p.id + "-" + art + "@klausurtrainer";
  const termin = (art, start, ende, titel, text, mehr = [], alarm = "-PT10M") => ev.push(["BEGIN:VEVENT", "UID:" + uid(art), "DTSTAMP:" + stamp, ...start, ...ende,
    "SUMMARY:" + kalText(titel), "DESCRIPTION:" + kalText(text), ...mehr, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + kalText(titel), "TRIGGER:" + alarm, "END:VALARM", "END:VEVENT"]);
  termin("klausur", ["DTSTART;VALUE=DATE:" + kalTag(p.datum, 0)], ["DTEND;VALUE=DATE:" + kalTag(p.datum, 1)], "Klausur: " + p.titel,
    [p.termin, p.format].filter(Boolean).join("\n"), [], "-PT15H");
  const lernBis = k.tage - puffer; // Tage ab heute, an denen neuer Stoff dran ist
  if (k.phase === "lernen" && lernBis > 0)
    termin("lernen", ["DTSTART:" + kalTag(heute, 0) + "T" + KAL_UHR], ["DTEND:" + kalTag(heute, 0) + "T" + KAL_ENDE], "Lernen: " + p.kurz + " (" + mehrzahl(k.proTag, "Lektion", "Lektionen") + ")",
      "Pensum laut Klausurplan im Klausurtrainer. Fällige Wiederholungen nicht vergessen.", ["RRULE:FREQ=DAILY;COUNT=" + lernBis]);
  const endspurtAb = Math.max(0, k.tage - puffer), endTage = k.tage - endspurtAb;
  if (endTage > 0)
    termin("endspurt", ["DTSTART:" + kalTag(heute, endspurtAb) + "T" + KAL_UHR], ["DTEND:" + kalTag(heute, endspurtAb) + "T" + KAL_ENDE], "Endspurt: " + p.kurz + " wiederholen",
      "Nur noch wiederholen und eine Probeklausur schreiben.", ["RRULE:FREQ=DAILY;COUNT=" + endTage]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Klausurtrainer//Lernplan//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...ev.flat(), "END:VCALENDAR"].map(kalFalte).join("\r\n") + "\r\n";
}
function planKalender(p) {
  const text = planIcs(p); if (!text) return;
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/calendar" })), download: "Lernplan " + p.kurz + ".ics", hidden: true });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast("Kalenderdatei gespeichert. Öffnen, um die Termine zu übernehmen.");
}
if (window.__kt_test) window.__ktPlanIcs = planIcs; // nur für Tests (tests/plan_test.js)

/* Baustellen */
function baustellen(p) {
  const out = [];
  for (const E of einheitenVon(p)) {
    const fr = ungemeldet([...E.fragen, ...E.aussagen]).filter((id) => frageOffen(S.prog.fragen[id]));
    const ka = ungemeldet(E.karten).filter((id) => { const e = S.prog.karten[id]; return e && e.n >= 2 && e.f / e.n >= 0.4; });
    if (fr.length + ka.length) out.push({ E, ids: [...fr, ...ka], n: fr.length + ka.length });
  }
  return out.sort((a, b) => b.n - a.n);
}
function baustellenKarte(p) {
  const b = baustellen(p), alle = b.flatMap((x) => x.ids);
  if (alle.length < 3) return null;
  const max = b[0].n;
  return h("section", { class: "blatt stapel baustellen " + fachKlasse(p), "data-k": "baustellen" },
    h("div", { class: "zeile", style: "justify-content:space-between" }, h("h2", null, "Deine Baustellen"),
      h("button", { class: "such-knopf", "data-k": "fehlerheft", onclick: () => geh("fehlerheft", { pid: p.id }) }, ic("liste"), "Fehlerheft · " + alle.length)),
    h("div", { class: "stapel", style: "gap:8px" }, b.slice(0, 3).map((x) => h("div", { class: "baustelle" },
      h("span", { class: "nr" }, vlZahl(x.E.nr)), h("div", { class: "dehn stapel", style: "gap:4px;min-width:0" }, h("span", { class: "klein fett baustelle-titel" }, x.E.titel), leiste(x.n / max, "rot")),
      h("span", { class: "marker leer" }, x.n)))),
    knopf([ic("ziel"), "Baustellen üben"], () => starteLektion({ pid: p.id, titel: "Baustellen", art: "baustellen", unter: "Was zuletzt nicht saß", schritte: shuffle(alle).slice(0, 12).map((id) => schritt(id, true)) }), "baustellen-los", "breit"));
}

/* Stoffsuche */
const sucheNorm = (x) => String(x || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
// zweite Schreibweise: Umlaut ohne e (wer „Leseflussigkeit“ tippt, findet auch „Leseflüssigkeit“)
const sucheNorm2 = (x) => String(x || "").toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
// beide Schreibweisen je Text nur einmal bilden (ab 7.37), sonst rechnet jeder Buchstabe alles neu
const SUCH_FORM = new Map();
function sucheForm(text) { let f = SUCH_FORM.get(text); if (!f) SUCH_FORM.set(text, (f = [sucheNorm(text), sucheNorm2(text)])); return f; }
S.suche = { q: "", pid: null, offen: null };
function sucheTreffer(q, pid) {
  const woerter = sucheNorm(q).split(/\s+/).filter((w) => w.length > 1);
  if (!woerter.length) return [];
  const ps = (S.index.pruefungen || []).filter((p) => !pid || p.id === pid), treffer = [];
  const passt = (text) => { const [t, t2] = sucheForm(text); return woerter.every((w) => t.includes(w) || t2.includes(w)); };
  for (const p of ps) for (const m of modsVon(p)) {
    for (const v of m.vorlesungen || []) if (v.recap) for (const teil of String(v.recap).split(/\n(?=###\s)/)) {
      const kopf = (teil.match(/^###\s+(.+)/) || [])[1];
      if (kopf && passt(teil)) treffer.push({ art: "ueberblick", p, m, vl: v.nr, titel: kopf, text: teil.replace(/^###.*\n?/, "").replace(/:::[a-z]+[^\n]*\n[\s\S]*?\n:::/g, "").replace(/[*`#|]/g, "").trim(), rang: passt(kopf) ? 0 : 3 });
    }
    for (const [feld, typ] of TYPEN) for (const d of m[feld] || []) {
      if (gemeldet(d.id)) continue;
      const vorn = typ === "k" ? d.vorne : typ === "a" ? d.text : d.frage;
      const hinten = typ === "k" ? [].concat(d.hinten).join("; ") : typ === "f" ? d.richtig.map((j) => d.antworten[j]).join(" / ") : typ === "r" ? d.schritte.join(" → ") : (d.wahr ? "Stimmt. " : "Stimmt nicht. ");
      const alles = vorn + " " + hinten + " " + (d.erklaerung || "");
      if (passt(alles)) treffer.push({ art: typ, p, m, vl: d.vl, id: d.id, titel: vorn, text: hinten + (d.erklaerung && typ !== "k" ? " " + d.erklaerung : ""), rang: typ === "k" ? (passt(vorn) ? 1 : 2) : passt(vorn) ? 2 : 4 });
    }
  }
  return treffer.sort((a, b) => a.rang - b.rang).slice(0, 60);
}
const SUCH_ART = { ueberblick: "Zusammenfassung", k: "Karte", f: "Aufgabe", a: "Aussage", r: "Reihenfolge" };
const sucheAnzeige = (x) => String(x || "").replace(/\s+/g, " ");
// Treffer markieren: jedes Zeichen einzeln normalisieren (ä wird ae), damit die Stellen im Originaltext stimmen
function markiereText(text, q) {
  const t = sucheAnzeige(text), woerter = sucheNorm(q).split(/\s+/).filter((w) => w.length > 1);
  const an = new Array(t.length).fill(false);
  for (const norm of [sucheNorm, sucheNorm2]) {
    let n = ""; const zu = [];
    for (let i = 0; i < t.length; i++) { const c = norm(t[i]); for (let j = 0; j < c.length; j++) zu.push(i); n += c; }
    for (const w of woerter) { let i = n.indexOf(w); while (i >= 0) { for (let j = i; j < i + w.length; j++) an[zu[j]] = true; i = n.indexOf(w, i + w.length); } }
  }
  if (!an.some(Boolean)) return t;
  const out = []; let i = 0;
  while (i < t.length) { let j = i; while (j < t.length && an[j] === an[i]) j++; out.push(an[i] ? h("mark", null, t.slice(i, j)) : t.slice(i, j)); i = j; }
  return out;
}
function viewSuche() {
  const Q = S.suche, ps = (S.index.pruefungen || []).filter((p) => modsVon(p).length);
  const feld = h("input", { type: "search", class: "eingabe such-feld", "data-k": "such-feld", placeholder: "Begriff, Name oder Modell", value: Q.q, "aria-label": "Im Stoff suchen", enterkeyhint: "search", autocomplete: "off" });
  let warte = null;
  feld.addEventListener("input", () => { Q.q = feld.value; Q.offen = null; clearTimeout(warte); warte = setTimeout(() => { const pos = feld.selectionStart; render(); const neu = $app.querySelector("[data-k=such-feld]"); if (neu) { neu.focus({ preventScroll: true }); try { neu.setSelectionRange(pos, pos); } catch (e) {} } }, 180); });
  const treffer = Q.q.trim().length >= 2 ? sucheTreffer(Q.q, Q.pid) : null;
  const liste = treffer && treffer.map((t, i) => {
    const offen = Q.offen === i, kurz = sucheAnzeige(t.text);
    return h("div", { class: "such-treffer " + fachKlasse(t.p) + (offen ? " offen" : "") },
      h("button", { class: "such-kopf", "data-k": "treffer-" + i, "aria-expanded": offen ? "true" : "false", onclick: () => { Q.offen = offen ? null : i; render(); } },
        h("span", { class: "mini such-wo" }, h("span", { class: "such-art" }, SUCH_ART[t.art]), t.p.kurz + " · " + vlName(t.vl)),
        h("span", { class: "such-titel" }, markiereText(t.titel, Q.q)),
        offen ? null : h("span", { class: "klein leise such-vorschau" }, markiereText(kurz.length > 140 ? kurz.slice(0, 140) + " …" : kurz, Q.q))),
      offen ? h("div", { class: "such-mehr stapel" }, h("p", { class: "klein" }, markiereText(kurz, Q.q)),
        h("div", { class: "aktionen-zeile" },
          knopf([ic("buch"), "Zur Zusammenfassung"], () => geh("recap", { pid: t.p.id, mid: t.m.id, nr: t.vl }), "treffer-recap", "klein zweit"),
          t.id ? knopf("Jetzt üben", () => starteLektion({ pid: t.p.id, titel: "Aus der Suche", art: "suche", unter: t.p.kurz + " · " + vlName(t.vl), schritte: [schritt(t.id, true)] }), "treffer-ueben", "klein") : null)) : null);
  });
  return [
    zurueck("Lernen", () => geh("start")),
    h("section", { class: "stapel", style: "gap:10px" }, h("h1", null, "Suchen"),
      feld,
      ps.length > 1 ? h("div", { class: "chips", role: "group", "aria-label": "Prüfung" },
        [null, ...ps].map((p) => h("button", { class: "chip", "data-k": "such-p-" + (p ? p.id : "alle"), "aria-pressed": (Q.pid || null) === (p ? p.id : null) ? "true" : "false", onclick: () => { Q.pid = p ? p.id : null; Q.offen = null; render(); } }, p ? p.kurz : "Alle"))) : null),
    treffer == null ? h("div", { class: "blatt flach stapel such-tipps" }, h("span", { class: "label" }, "Zum Beispiel"),
      h("div", { class: "chips" }, sucheVorschlaege().map((w) => h("button", { class: "chip", onclick: () => { Q.q = w; render(); } }, w))))
      : treffer.length ? h("section", { class: "stapel", style: "gap:8px", "data-k": "such-liste" }, h("span", { class: "label" }, mehrzahl(treffer.length, "Treffer", "Treffer") + (treffer.length >= 60 ? " (die ersten 60)" : "")), liste)
      : h("div", { class: "blatt flach" }, h("p", { class: "leise" }, "Nichts gefunden. Versuch ein kürzeres Wort oder einen Teil des Namens.")),
    fuss()];
}
// Vorschläge: Begriffe aus Karten mit Begriffspaar, über die Prüfungen gemischt, jeden Tag andere
function sucheVorschlaege() {
  const alle = [];
  for (const m of Object.values(S.module)) for (const d of m.karten || []) if (d.paar && d.paar[0] && d.paar[0].length <= 22 && !gemeldet(d.id)) alle.push(d.paar[0]);
  const tag = tagNr(jetzt()), ein = [...new Set(alle)];
  return ein.length <= 6 ? ein : Array.from({ length: 6 }, (_, i) => ein[(tag * 7 + i * Math.floor(ein.length / 6)) % ein.length]);
}

/* Lernkalender */
function lernkalender() {
  const WOCHEN = 26, heute = heuteKey(), wt = (new Date(jetzt()).getDay() + 6) % 7, start = tagDanach(heute, -wt - (WOCHEN - 1) * 7), ziel = Math.max(1, lage().ziel);
  let aktiv = 0, summe = 0, bester = null;
  const spalten = Array.from({ length: WOCHEN }, (_, w) => h("div", { class: "lk-woche" }, Array.from({ length: 7 }, (_, t) => {
    const d = tagDanach(start, w * 7 + t), zukunft = d > heute, xp = zukunft ? 0 : tagSumme(d);
    if (xp > 0) { aktiv++; summe += xp; if (!bester || xp > bester.xp) bester = { d, xp }; }
    const stufe = zukunft ? -1 : xp <= 0 ? 0 : xp < ziel * 0.34 ? 1 : xp < ziel * 0.67 ? 2 : xp < ziel ? 3 : 4;
    return h("i", { class: "lk-tag s" + stufe + (d === heute ? " heute" : ""), title: zukunft ? "" : d.split("-").reverse().join(".") + ": " + xp + " XP" });
  })));
  const monate = Array.from({ length: WOCHEN }, (_, w) => { const d = tagDanach(start, w * 7), vor = w ? tagDanach(start, (w - 1) * 7) : null; return h("span", null, (!vor || d.slice(5, 7) !== vor.slice(5, 7)) && w < WOCHEN - 2 ? new Date(keyZuMs(d)).toLocaleDateString("de-DE", { month: "short" }).replace(".", "") : ""); });
  return h("section", { class: "blatt stapel lernkalender", "data-k": "lernkalender" },
    h("div", { class: "zeile", style: "justify-content:space-between" }, h("h2", null, "Lernkalender"), h("span", { class: "klein leise" }, "letzte 6 Monate")),
    h("div", { class: "lk-rahmen" }, h("div", { class: "lk-monate", style: "--w:" + WOCHEN, "aria-hidden": "true" }, monate),
      h("div", { class: "lk-gitter", style: "--w:" + WOCHEN, role: "img", "aria-label": aktiv + " Lerntage in den letzten 6 Monaten" }, spalten)),
    h("div", { class: "zeile lk-fuss", style: "justify-content:space-between;gap:10px" },
      h("span", { class: "mini leise" }, mehrzahl(aktiv, "Lerntag", "Lerntage") + (aktiv ? " · Ø " + Math.round(summe / aktiv) + " XP" : "") + (bester ? " · Rekord " + bester.xp + " XP am " + bester.d.split("-").reverse().slice(0, 2).join(".") + "." : "")),
      h("span", { class: "lk-legende mini leise", "aria-hidden": "true" }, "wenig", [0, 1, 2, 3, 4].map((x) => h("i", { class: "lk-tag s" + x })), "Ziel")));
}

/* Fehlerheft (ab 5.82): alles, was gerade auf den Baustellen liegt, zum Durchlesen vor der Klausur, je Vorlesung mit Lösung und Erklärung.
   Druckbar (window.print, die Druckansicht blendet Leisten aus). */
function fehlerLoesung(id) {
  const { typ, d } = S.items[id];
  if (typ === "k") return { frage: d.vorne, loesung: [].concat(d.hinten).join("; "), mehr: "" };
  if (typ === "a") return { frage: d.text, loesung: d.wahr ? "Stimmt." : "Stimmt nicht.", mehr: d.erklaerung || "" };
  if (typ === "r") return { frage: d.frage, loesung: d.schritte.join(" → "), mehr: d.erklaerung || "" };
  return { frage: d.frage, loesung: d.richtig.map((j) => d.antworten[j]).join(" / "), mehr: d.erklaerung || "" };
}
/* Fehlerheft anhören (ab 5.93): jede Stelle als „Frage … Antwort …“, zum Wiederholen im Auto oder beim Spazierengehen.
   Vorlesen über die Sprachausgabe des Browsers, auf Apple-Geräten auch „Als Audio“ über den Kurzbefehl (wie beim Überblick). */
const FH_STIMME = {};
function fehlerheftSprechtext(p, b) {
  const teile = ["Fehlerheft " + p.kurz + "."];
  for (const x of b) { teile.push(vlName(x.E.nr) + ": " + x.E.titel + ".");
    for (const id of x.ids) { const f = fehlerLoesung(id); teile.push("Frage: " + f.frage + " … Antwort: " + f.loesung + "." + (f.mehr ? " " + f.mehr : "")); } }
  return teile.join("\n\n");
}
function fehlerheftStimme(p, b) {
  if (!b.length || !(stimmeKannVorlesen() || stimmeApple())) return [];
  const n = (FH_STIMME[p.id] = FH_STIMME[p.id] || { fehlerheft: p.id, t: "" }); n.t = fehlerheftSprechtext(p, b);
  const an = S.stimme.n === n;
  return [stimmeKannVorlesen() ? knopf([ic(an ? "stopp" : "ton"), an ? "Stopp" : "Anhören"], () => { stimmeVorlesen(n); render(); }, "fehlerheft-vorlesen", "klein zweit", { "aria-pressed": an ? "true" : "false" }) : null,
    stimmeApple() ? knopf([ic("kopfhoerer"), "Als Audio"], () => stimmeAudio(n), "fehlerheft-audio", "klein zweit") : null].filter(Boolean);
}
// Eselsbrücke (ab 5.91): öffnet den KI-Chat mit der Stelle aus dem Fehlerheft
function eselsbruecke(p, E, f) {
  const ohne = (t) => String(t || "").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
  geh("ki");
  kiSenden("Gib mir eine kurze, einprägsame Eselsbrücke (höchstens zwei Sätze), damit ich mir das für die Klausur " + p.kurz +
    " merke (" + vlName(E.nr) + ": " + ohne(E.titel) + "). Frage: " + ohne(f.frage) + " Lösung: " + ohne(f.loesung));
}
function viewFehlerheft(p) {
  const b = baustellen(p).sort((x, y) => x.E.nr - y.E.nr || String(x.E.mid).localeCompare(String(y.E.mid))), n = b.reduce((a, x) => a + x.n, 0);
  const ki = kiSichtbar(); // ab 5.91: Eselsbrücke von der KI zu jeder Stelle
  return [zurueck(p.kurz, () => geh("pruefung", { pid: p.id })),
    h("section", { class: "stapel", style: "gap:6px" }, h("span", { class: "label" }, p.kurz), h("h1", null, "Fehlerheft"),
      h("p", { class: "klein leise", style: "margin:0" }, n ? mehrzahl(n, "Stelle", "Stellen") + ", die zuletzt nicht saßen, mit Lösung. Zum Durchlesen vor dem Üben oder kurz vor der Klausur." : "Gerade nichts: Alles, was du zuletzt beantwortet hast, saß.")),
    n ? h("div", { class: "aktionen-zeile kein-druck" },
      knopf([ic("ziel"), "Jetzt üben"], () => starteLektion({ pid: p.id, titel: "Baustellen", art: "baustellen", unter: "Aus dem Fehlerheft", schritte: shuffle(b.flatMap((x) => x.ids)).slice(0, 12).map((id) => schritt(id, true)) }), "fehlerheft-ueben", "klein"),
      knopf("Drucken", () => window.print(), "fehlerheft-drucken", "klein zweit"),
      ...fehlerheftStimme(p, b)) : null,
    b.map((x) => h("section", { class: "blatt stapel fehlerheft-vl " + fachKlasse(p), "data-k": "fh-" + x.E.mid + "-" + x.E.nr },
      h("div", { class: "zeile", style: "justify-content:space-between;gap:8px" }, h("h2", null, vlName(x.E.nr) + ": " + x.E.titel), h("span", { class: "marker leer" }, x.n)),
      x.ids.map((id) => { const f = fehlerLoesung(id), typ = S.items[id].typ; return h("div", { class: "fh-eintrag" },
        h("span", { class: "mini such-art" }, SUCH_ART[typ]), h("p", { class: "klein fett" }, inline(f.frage)),
        h("p", { class: "klein fh-loesung" }, ic("check"), h("span", null, inline(f.loesung))), f.mehr ? h("p", { class: "mini leise" }, inline(f.mehr)) : null,
        ki ? h("button", { class: "text-knopf klein fh-esel kein-druck", "data-k": "fh-esel-" + id, onclick: () => eselsbruecke(p, x.E, f) }, ic("lampe"), "Eselsbrücke") : null); }))),
    fuss()];
}

if (window.__kt_test) window.__ktFhText = (pid) => { const p = S.index.pruefungen.find((x) => x.id === pid); return fehlerheftSprechtext(p, baustellen(p)); }; // nur für Tests

/* Wissenslandkarte (ab 5.97): wie sicher du jede Vorlesung kannst, als Säulen nebeneinander. Rot unter 40 %, gelb bis 75 %, grün darüber.
   Antippen öffnet den Überblick der Vorlesung. Erst sichtbar, wenn schon etwas sitzt. */
function wissenKarte(p) {
  const es = einheitenVon(p); if (es.length < 2) return null;
  const werte = es.map((E) => ({ E, st: standEinheit(E) })).filter((x) => x.st.n);
  if (!werte.some((x) => x.st.ok)) return null;
  const mids = [...new Set(werte.map((x) => x.E.mid))], mehrTeile = mids.length > 1;
  const code = (mid) => { const m = S.module[mid]; return (m && (m.code || m.kurz)) || ""; };
  const stufe = (a) => (a < 0.4 ? "rot" : a < 0.75 ? "gelb" : "gruen");
  const schwach = werte.filter((x) => x.st.anteil < 1).sort((a, b) => a.st.anteil - b.st.anteil)[0];
  const saeule = ({ E, st }) => h("button", { class: "wk-saeule " + stufe(st.anteil), role: "listitem", "data-k": "wk-" + E.mid + "-" + E.nr,
    title: vlName(E.nr) + ": " + E.titel + " · " + st.fest + " von " + st.n + " sitzen", "aria-label": (mehrTeile ? code(E.mid) + ", " : "") + vlName(E.nr) + ", " + st.fest + " von " + st.n + " sitzen, " + (st.ok - st.fest) + " erst an einem Tag richtig",
    onclick: () => geh("vorlesung", { pid: p.id, mid: E.mid, nr: E.nr }) },
    h("span", { class: "wk-balken" }, st.ok > st.fest ? h("i", { class: "einmal", style: "height:" + Math.round(((st.ok - st.fest) / st.n) * 100) + "%" }) : null, h("i", { style: "height:" + Math.max(st.ok > st.fest ? 0 : 4, Math.round((st.fest / st.n) * 100)) + "%" })), h("span", { class: "mini wk-name" }, String(E.nr)));
  return h("section", { class: "blatt stapel wissen-karte " + fachKlasse(p), "data-k": "wissen" },
    h("div", { class: "zeile", style: "justify-content:space-between;gap:8px;flex-wrap:wrap" }, h("h2", null, "Wissenslandkarte"), h("span", { class: "klein leise" }, "je Vorlesung")),
    h("div", { class: "wk-saeulen" }, mids.map((mid) => { const w = werte.filter((x) => x.E.mid === mid);
      return h("div", { class: "wk-gruppe", style: "flex-grow:" + w.length, role: "list", "aria-label": mehrTeile ? code(mid) : "Vorlesungen" },
        mehrTeile ? h("span", { class: "mini leise wk-teil" }, code(mid)) : null, h("div", { class: "wk-reihe" }, w.map(saeule))); })),
    schwach ? h("p", { class: "mini leise", style: "margin:0" }, "Am wenigsten gelernt: " + (mehrTeile ? code(schwach.E.mid) + ", " : "") + vlName(schwach.E.nr) + " (" + schwach.E.titel + ", " + Math.round(schwach.st.anteil * 100) + "\u00a0%).") : null,
    werte.some((x) => x.st.ok > x.st.fest) ? h("p", { class: "mini leise", style: "margin:0", "data-k": "wk-legende" }, "Blass: erst an einem Tag richtig. Kräftig: an zwei Tagen, sitzt.") : null);
}

/* Wiederholungs-Vorschau (ab 6.00): wie viele Karten und Aufgaben an den nächsten 7 Tagen fällig werden (wie die Vorschau in Anki).
   Heute enthält alles Überfällige. Steht im Klausurplan, sobald es überhaupt Wiederholungen gibt. */
function faelligVorschau(p, tage = 7) {
  const heute = tagNr(jetzt()), n = Array(tage).fill(0);
  const zaehle = (tag) => { const i = Math.max(0, tag - heute); if (i < tage) n[i]++; };
  for (const E of einheitenVon(p)) {
    for (const id of ungemeldet(E.karten)) { const e = S.prog.karten[id]; if (gelernt(e)) zaehle(faelligAb(e.t, ABSTAND_KARTEN[Math.min(e.s, 6)], id)); }
    // Wackelnde sind sofort fällig, damit „heute“ zur Zahl auf „Wiederholen“ passt
    for (const id of ungemeldet([...E.fragen, ...E.aussagen])) { const e = S.prog.fragen[id]; if (frageSicher(e)) zaehle(faelligAb(e.t, ABSTAND_FRAGEN[Math.min(folgeF(e), 5)], id)); else if (frageOffen(e)) zaehle(heute); }
  }
  return n;
}
function vorschauZeile(p) {
  const n = faelligVorschau(p); if (!n.some(Boolean)) return null;
  const max = Math.max(...n), wt = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], heute = new Date(jetzt()).getDay();
  return h("div", { class: "vorschau", "data-k": "vorschau", role: "img", "aria-label": "Fällig in den nächsten 7 Tagen: " + n.join(", ") },
    h("span", { class: "mini leise" }, "Wiederholungen der nächsten 7 Tage"),
    h("div", { class: "vs-reihe" }, n.map((x, i) => h("div", { class: "vs-tag" + (i === 0 ? " heute" : "") },
      h("span", { class: "mini vs-zahl" }, x || ""), h("span", { class: "vs-balken" }, h("i", { style: "height:" + (x ? Math.max(8, Math.round((100 * x) / max)) : 0) + "%" })),
      h("span", { class: "mini leise" }, i === 0 ? "heute" : wt[(heute + i) % 7])))));
}

/* Klausurtag (ab 6.03): am Vortag und am Tag selbst steht ganz oben, was ansteht — Termin, Format, die schwächsten Stellen zum
   letzten Durchsehen und ein aufmunternder Satz. Danach (bis 2 Tage nach dem Termin) ein Glückwunsch zum Durchhalten. */
function klausurTagKarte() {
  const heute = tagNr(jetzt());
  const ps = (S.index.pruefungen || []).filter((p) => !p.ohneKlausur && p.datum).map((p) => ({ p, n: tagNr(keyZuMs(p.datum)) - heute })).filter((x) => x.n >= -1 && x.n <= 1).sort((a, b) => a.n - b.n);
  const x = ps.find((y) => y.n >= 0) || ps[0]; if (!x) return null;
  const { p, n } = x;
  if (n < 0) return h("section", { class: "blatt stapel ktag vorbei " + fachKlasse(p), "data-k": "klausurtag" },
    h("span", { class: "label" }, p.kurz + " · geschrieben"), h("strong", null, "Geschafft! Die Klausur liegt hinter dir."), h("span", { class: "klein leise" }, "Gönn dir eine Pause. Alles, was du gelernt hast, bleibt im Lernstand."));
  const b = baustellen(p).reduce((a, y) => a + y.n, 0);
  return h("section", { class: "blatt stapel ktag " + fachKlasse(p), "data-k": "klausurtag" },
    h("span", { class: "label" }, n === 0 ? "Heute ist Klausur" : "Morgen ist Klausur"),
    h("h2", null, p.titel),
    p.termin ? h("p", { class: "klein", style: "margin:0" }, ic("kalender"), " ", p.termin) : null,
    p.format ? h("p", { class: "klein leise", style: "margin:0" }, p.format) : null,
    h("p", { class: "klein", style: "margin:0" }, n === 0 ? "Du hast dich vorbereitet. Ruhig atmen, Aufgaben einmal ganz lesen, mit dem Leichten anfangen. Viel Erfolg!" : "Heute nur noch locker wiederholen und früh schlafen. Ausgeruht bringt mehr als eine Nachtschicht."),
    h("div", { class: "aktionen-zeile" },
      knopf([ic("buch"), "Lernzettel"], () => geh("lernzettel", { pid: p.id }), "ktag-lernzettel", "klein"),
      b ? knopf([ic("liste"), "Fehlerheft · " + b], () => geh("fehlerheft", { pid: p.id }), "ktag-fehlerheft", "klein zweit") : null));
}

/* Fällige anhören (ab 6.05): die fälligen Karten und Aufgaben als „Frage … Antwort …“ vorlesen, zum Wiederholen unterwegs.
   Zählt nicht als Wiederholung; der Lernstand bleibt, bis du sie richtig übst. */
const FAELLIG_STIMME = {};
function faelligAnhoerenKnopf(p, st) {
  const ids = [...st.kFaellig, ...st.fFaellig].slice(0, 40);
  const n = (FAELLIG_STIMME[p.id] = FAELLIG_STIMME[p.id] || { fehlerheft: "faellig-" + p.id, t: "" });
  n.t = ["Fällige Wiederholungen " + p.kurz + "."].concat(ids.map((id) => { const f = fehlerLoesung(id); return "Frage: " + f.frage + " … Antwort: " + f.loesung + "."; })).join("\n\n");
  const an = S.stimme.n === n;
  return knopf([ic(an ? "stopp" : "kopfhoerer"), an ? "Stopp" : "Fällige anhören"], () => { stimmeVorlesen(n); render(); }, "plan-anhoeren", "klein zweit", { "aria-pressed": an ? "true" : "false" });
}
if (window.__kt_test) window.__ktFaelligText = (pid) => { const p = S.index.pruefungen.find((x) => x.id === pid); faelligAnhoerenKnopf(p, standPruefung(p)); return FAELLIG_STIMME[pid].t; };

/* Reife-Verlauf (ab 6.10): die Klausurreife jedes Tages, an dem du die Prüfungsseite geöffnet hast, als kleine Linie.
   Nur in diesem Browser (kt-reife-verlauf), höchstens 120 Tage je Prüfung. Sichtbar ab drei Tagen. */
function reifeMerken(p, reife) {
  const alle = ls.get("kt-reife-verlauf", {}) || {}, v = alle[p.id] || {}, heute = heuteKey();
  if (v[heute] === reife) return;
  v[heute] = reife; const keys = Object.keys(v).sort(); while (keys.length > 120) delete v[keys.shift()];
  alle[p.id] = v; ls.set("kt-reife-verlauf", alle);
}
function reifeVerlauf(p) {
  const v = ((ls.get("kt-reife-verlauf", {}) || {})[p.id]) || {}, keys = Object.keys(v).sort();
  if (keys.length < 3) return null;
  const t0 = tagNr(keyZuMs(keys[0])), t1 = Math.max(t0 + 1, tagNr(keyZuMs(keys[keys.length - 1]))), B = 300, H = 60;
  const pkt = keys.map((k) => [((tagNr(keyZuMs(k)) - t0) / (t1 - t0)) * (B - 8) + 4, H - 4 - (Math.max(0, Math.min(100, v[k])) / 100) * (H - 8)]);
  const linie = pkt.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" ");
  const erst = v[keys[0]], jetztW = v[keys[keys.length - 1]], diff = jetztW - erst;
  return h("div", { class: "reife-verlauf", "data-k": "reife-verlauf" },
    h("span", { class: "mini leise" }, "Klausurreife seit " + new Date(keyZuMs(keys[0])).toLocaleDateString("de-DE", { day: "numeric", month: "numeric" }) + ": " + (diff > 0 ? "+" : "") + diff + " Prozentpunkte"),
    s("svg", { viewBox: "0 0 " + B + " " + H, class: "rv-svg", role: "img", "aria-label": "Klausurreife von " + erst + " auf " + jetztW + " Prozent", preserveAspectRatio: "none" },
      s("line", { x1: 0, x2: B, y1: H - 4 - 0.75 * (H - 8), y2: H - 4 - 0.75 * (H - 8), class: "rv-ziel" }),
      s("path", { d: linie + " L" + pkt[pkt.length - 1][0].toFixed(1) + " " + (H - 4) + " L" + pkt[0][0].toFixed(1) + " " + (H - 4) + " Z", class: "rv-flaeche" }),
      s("path", { d: linie, class: "rv-linie" })));
}
